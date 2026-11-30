"""Bridge replay (PIV-02): replay live request traces through a chunk-level CPU model of the LMCache tier.

Model and gate are fixed in FREEZE-bridge.md. Run dirs are read-only inputs; nothing in them is modified.
"""
import hashlib
import json
from collections import OrderedDict
from pathlib import Path

CHUNK = 256
CAPACITY = 2048            # 128 GiB / (256 tokens * 256 KiB/token)


def chunk_keys(prompt, n):
    """Prefix-chained keys of the first n 256-token chunks."""
    keys, h = [], b''
    for i in range(n):
        h = hashlib.sha1(h + json.dumps(prompt[i * CHUNK:(i + 1) * CHUNK]).encode()).digest()
        keys.append(h)
    return keys


class LRU:
    def __init__(self, capacity):
        self.cap, self.d = capacity, OrderedDict()
        self.written = 0

    def lookup(self, keys):
        hit = 0
        for k in keys:
            if k not in self.d:
                break
            hit += 1
        for k in keys[:hit]:
            self.d.move_to_end(k)
        return hit

    def insert(self, k):
        if k in self.d:
            self.d.move_to_end(k)
            return
        self.d[k] = None
        self.written += 1
        while len(self.d) > self.cap:
            self.d.popitem(last=False)

    def store(self, keys):
        for k in keys:
            self.insert(k)

    def resize(self, capacity):
        self.cap = capacity
        while len(self.d) > self.cap:
            self.d.popitem(last=False)

    def resident(self):
        return set(self.d)


class Shared:
    def __init__(self, tenants, capacity=CAPACITY):
        self.c = LRU(capacity)

    def lookup(self, tenant, keys):
        return self.c.lookup(keys)

    def store(self, tenant, keys):
        self.c.store(keys)

    def written(self):
        return self.c.written

    def resident(self):
        return self.c.resident()


class Partitioned:
    """Per-tenant LRU partitions; capacities may change over time (v3_logged)."""
    def __init__(self, tenants, capacity=CAPACITY, schedule=None):
        self.p = {t: LRU(capacity // len(tenants)) for t in tenants}
        self.schedule = sorted(schedule or [], key=lambda x: x[0])   # [(at_s, {tenant: chunks})]

    def advance(self, now):
        while self.schedule and self.schedule[0][0] <= now:
            _, caps = self.schedule.pop(0)
            for t, c in caps.items():
                self.p[t].resize(c)

    def lookup(self, tenant, keys):
        return self.p[tenant].lookup(keys)

    def store(self, tenant, keys):
        self.p[tenant].store(keys)

    def written(self):
        return sum(p.written for p in self.p.values())

    def resident(self):
        return set().union(*(p.resident() for p in self.p.values()))


class Admit2(Shared):
    """Shared LRU + bounded second-sighting admission (same rule as E3-C admit2)."""
    def __init__(self, tenants, capacity=CAPACITY, ghost=CAPACITY):
        super().__init__(tenants, capacity)
        self.ghost, self.gcap = OrderedDict(), ghost

    def store(self, tenant, keys):
        admitting = True
        for k in keys:
            if k in self.c.d:
                self.c.d.move_to_end(k)
                continue
            if admitting and k in self.ghost:
                del self.ghost[k]
                self.c.insert(k)
                continue
            admitting = False
            self.ghost[k] = None
            self.ghost.move_to_end(k)
            while len(self.ghost) > self.gcap:
                self.ghost.popitem(last=False)


def load_run(run):
    run = Path(run)
    trace = json.loads((run / 'trace.json').read_text())
    rows = {r['request_id']: r for r in map(json.loads, (run / 'requests.jsonl').read_text().splitlines())}
    manifest = json.loads((run / 'manifest.json').read_text())
    analysis = json.loads((run / 'live-analysis.json').read_text())
    return trace, rows, manifest, analysis


def quota_schedule(run, tenants):
    out = []
    p = Path(run) / 'quota_updates.jsonl'
    for line in p.read_text().splitlines() if p.exists() else []:
        u = json.loads(line)
        if u.get('status') in ('initialized', 'accepted'):
            out.append((float(u['at_s']), {t: int(b) // (CHUNK * 256 * 1024) for t, b in u['quotas'].items() if t in tenants}))
    return out


def replay(trace, timing_rows, policy):
    """Return per-request hit tokens and eligible tokens. timing_rows supplies submitted/first-token times and status."""
    events = []
    keys = {}
    for i, req in enumerate(trace):
        r = timing_rows.get(req['request_id'])
        if r is None or r.get('submitted_at_s') is None:
            continue
        n = len(req['prompt']) // CHUNK
        keys[req['request_id']] = chunk_keys(req['prompt'], n)
        events.append((r['submitted_at_s'], 0, i, 'lookup'))
        if r.get('status') == 'ok' and r.get('first_token_at_s') is not None:
            events.append((r['first_token_at_s'], 1, i, 'store'))
    events.sort()
    hits = {}
    for at, _, i, kind in events:
        req = trace[i]
        if hasattr(policy, 'advance'):
            policy.advance(at)
        k = keys[req['request_id']]
        if kind == 'lookup':
            hits[req['request_id']] = policy.lookup(req['tenant'], k) * CHUNK
        else:
            policy.store(req['tenant'], k)
    return hits


def reuse(trace, timing_rows, hits, start, end, tenant=None):
    num = den = 0
    for req in trace:
        r = timing_rows.get(req['request_id'])
        if not r or r.get('status') != 'ok' or r.get('first_token_at_s') is None:
            continue
        if not start <= r['submitted_at_s'] < end or (tenant and req['tenant'] != tenant):
            continue
        num += hits.get(req['request_id'], 0)
        den += r['prompt_tokens'] // CHUNK * CHUNK
    return num / den if den else None


def chain_invalid(policy, trace):
    """Resident chunks whose predecessor chunk (same prefix chain) is not resident."""
    res = policy.resident()
    bad = 0
    seen = set()
    for req in trace:
        k = chunk_keys(req['prompt'], len(req['prompt']) // CHUNK)
        if k[0] in seen:
            continue
        seen.add(k[0])
        for a, b in zip(k, k[1:]):
            if b in res and a not in res:
                bad += 1
    return bad


def make(policy, tenants, run=None):
    if policy == 'shared':
        return Shared(tenants)
    if policy == 'equal':
        return Partitioned(tenants)
    if policy == 'admit2':
        return Admit2(tenants)
    if policy == 'v3_logged':
        return Partitioned(tenants, schedule=quota_schedule(run, tenants))
    raise ValueError(policy)


import os  # noqa: E402  (amendment A2: path only; logic unchanged)
S3FIFO_SRC = Path(os.environ.get('S3FIFO_SRC',
                  '~/Documents/ChatGPT/DIS_ML_Main/.local-work/mooncake-replay-20261129/src/s3fifo.py'))
S3FIFO_SHA256 = '8a19d5f92d3583ca2ee188247fe95f68a986cc9c522406aa1a20e51b1c20615d'


def _s3fifo_module():
    """Import the frozen PIV-01 S3-FIFO read-only (hash-checked, no bytecode written)."""
    import importlib.util
    import sys
    if hashlib.sha256(S3FIFO_SRC.read_bytes()).hexdigest() != S3FIFO_SHA256:
        raise RuntimeError('frozen s3fifo.py hash mismatch')
    prev = sys.dont_write_bytecode
    sys.dont_write_bytecode = True
    try:
        spec = importlib.util.spec_from_file_location('frozen_s3fifo', S3FIFO_SRC)
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)
    finally:
        sys.dont_write_bytecode = prev
    return mod


class S3FIFO:
    """Shared pool managed by the frozen S3-FIFO (PIV-01). Lookup at submit counts the contiguous resident
    prefix without changing state; store at first token calls Algorithm 1 read() once per chunk (hit -> freq+1,
    miss -> insert), i.e. one access per chunk per request, as in the frozen access_blocks()."""
    def __init__(self, tenants, capacity=CAPACITY, move_gt=1):
        self.c = _s3fifo_module().S3FIFOCache(capacity * CHUNK, move_gt=move_gt)
        self.n_written = 0

    def lookup(self, tenant, keys):
        h = 0
        while h < len(keys) and keys[h] in self.c.size:
            h += 1
        return h

    def store(self, tenant, keys):
        for k in keys:
            if k not in self.c.size:
                self.n_written += 1
            self.c.read(k, CHUNK)

    def written(self):
        return self.n_written

    def resident(self):
        return set(self.c.resident())


_make_base = make


def make(policy, tenants, run=None):   # noqa: F811
    if policy == 's3fifo':
        return S3FIFO(tenants)
    return _make_base(policy, tenants, run)
