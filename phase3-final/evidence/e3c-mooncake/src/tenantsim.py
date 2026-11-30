"""SECONDARY / EXPLORATORY: constructed-tenant replay (shared vs equal vs V3 quotas).
Tenants are CONSTRUCTED from prefix structure (FREEZE §6a); the traces carry no tenant IDs.
Cache semantics follow mcsim (prefix-chain validity, chain-aware LRU, exact token accounting),
with keys namespaced per tenant and optional per-tenant byte quotas."""
import hashlib, os, random, sys
from collections import OrderedDict

sys.dont_write_bytecode = True  # never write __pycache__ into the frozen repo
FROZEN_REPO = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..',
                              'sol-recovery-20261125', 'scaling-n32-20261126', 'repo'))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
if FROZEN_REPO not in sys.path:
    sys.path.append(FROZEN_REPO)
from policy.candidates import Candidate            # frozen, unmodified
from policy.allocation import equal_allocation      # frozen, unmodified
from mcsim import block_sizes, BLOCK, KV_BYTES_PER_TOKEN

PREFIX_UNIT_TOKENS = 4096
MISS_S_PER_4096, HIT_S_PER_4096 = 1.77, 0.18  # live-study measured TTFT per 4,096 tokens -> MODELED here


def root_common_prefix(rows):
    by = {}
    for r in rows:
        by.setdefault(r[3][0], []).append(r[3])
    k = {}
    for root, hs in by.items():
        d = 0
        while all(len(h) > d for h in hs) and len({h[d] for h in hs}) == 1:
            d += 1
        k[root] = d
    return k


def session_key(h, kroot):
    return h[min(kroot[h[0]], len(h) - 1)]


def assign(rows, rule, seed, n):
    kroot = root_common_prefix(rows)
    tenants = [f'T{i}' for i in range(n)]
    rnd = random.Random(seed); memo = {}; out = []
    for r in rows:
        key = session_key(r[3], kroot)
        if key not in memo:
            if rule == 'A':
                memo[key] = int(hashlib.sha256(f'A:{seed}:{key}'.encode()).hexdigest(), 16) % n
            elif rule == 'B':
                memo[key] = rnd.randrange(n)
            else:
                raise ValueError(rule)
        out.append(tenants[memo[key]])
    return out, tenants


class TenantCache:
    def __init__(self, tenants, capacity_tokens, policy):
        if policy not in ('shared', 'equal', 'v3'):
            raise ValueError(policy)
        self.tenants = tuple(tenants); self.policy = policy
        self.cap = capacity_tokens
        self.budget = capacity_tokens * KV_BYTES_PER_TOKEN
        if policy == 'shared':
            self.lists = {None: OrderedDict()}
            self.quota = None
        else:
            self.lists = {t: OrderedDict() for t in self.tenants}
            self.set_quotas(equal_allocation(self.tenants, self.budget))
        self.used = {t: 0 for t in self.tenants}
        self.total = 0
        z = lambda: {t: 0 for t in self.tenants}
        self.st = dict(input=z(), hit=z(), admitted=z(), evicted=z(), rejected=z(), requests=z(),
                       modeled_prefill_s=z())
        self.quota_changes = 0

    def _list(self, t):
        return self.lists[None] if self.policy == 'shared' else self.lists[t]

    def set_quotas(self, qbytes):
        if any(v % KV_BYTES_PER_TOKEN for v in qbytes.values()):
            raise ValueError('quota not a whole number of tokens')
        self.quota = {t: qbytes[t] // KV_BYTES_PER_TOKEN for t in self.tenants}
        assert sum(self.quota.values()) <= self.cap

    def apply_quotas(self, qbytes):
        self.set_quotas(qbytes); self.quota_changes += 1
        for t in self.tenants:  # immediate sweep: evict own LRU until within quota
            lst = self.lists[t]
            while self.used[t] > self.quota[t]:
                k, tok = lst.popitem(last=False)
                self._drop(k[0], tok)

    def _drop(self, t, tok):
        self.used[t] -= tok; self.total -= tok; self.st['evicted'][t] += tok

    def _make_room(self, t, need, pinned):
        lst = self._list(t)
        if self.policy == 'shared':
            over = lambda: self.total + need > self.cap
        else:
            over = lambda: self.used[t] + need > self.quota[t]
        while over():
            for k in lst:
                if k not in pinned:
                    break
            else:
                return False
            tok = lst.pop(k); self._drop(k[0], tok)
        return True

    def access(self, t, il, hashes):
        sizes = block_sizes(il, len(hashes)); lst = self._list(t); st = self.st
        keys = [(t, x) for x in hashes]
        h = 0
        while h < len(keys) and keys[h] in lst:
            h += 1
        hit = sum(sizes[:h])
        st['requests'][t] += 1; st['input'][t] += il; st['hit'][t] += hit
        st['modeled_prefill_s'][t] += (MISS_S_PER_4096 * (il - hit) + HIT_S_PER_4096 * hit) / PREFIX_UNIT_TOKENS
        for k in keys[:h]:
            lst.move_to_end(k)
        pinned = set(keys[:h]); admitting = True
        for i in range(h, len(keys)):
            k, tok = keys[i], sizes[i]
            if k in lst:
                pinned.add(k); continue
            if admitting and self._make_room(t, tok, pinned):
                lst[k] = tok; self.used[t] += tok; self.total += tok
                pinned.add(k); st['admitted'][t] += tok
            else:
                admitting = False; st['rejected'][t] += tok
        for k in reversed(keys):
            if k in lst:
                lst.move_to_end(k)
        assert self.total <= self.cap
        return hit


def replay_tenants(rows, owners, tenants, capacity_tokens, policy):
    c = TenantCache(tenants, capacity_tokens, policy)
    cand = None
    if policy == 'v3':
        cand = Candidate('v3', tenants, c.budget, PREFIX_UNIT_TOKENS * KV_BYTES_PER_TOKEN)
    t0 = rows[0][0]; next_window = 5.0; quota_log = []
    for (ts, il, _, h), t in zip(rows, owners):
        now = (ts - t0) / 1000
        if cand is not None:
            while next_window <= now:
                q = cand.decide(next_window)
                if q is not None:
                    c.apply_quotas(q); quota_log.append((next_window, dict(q)))
                next_window += 5.0
            cand.arrival(t, tuple(h[:PREFIX_UNIT_TOKENS // BLOCK]))
        c.access(t, il, h)
    return c, quota_log
