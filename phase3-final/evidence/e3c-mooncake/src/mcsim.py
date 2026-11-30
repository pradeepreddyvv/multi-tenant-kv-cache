"""Block-level prefix KV-cache replay simulator (CPU tier only, deterministic).

Semantics (frozen in FREEZE-mooncake.md):
- A request is a chain of prefix-block hashes (512 tokens/block; the last block may be
  a partial tail of input_length - 512*(n-1) tokens).
- Prefix-chain validity: a request's hit is the LONGEST LEADING RUN of its blocks that
  are resident. A resident block after the first missing block is NOT a hit.
- Memory accounting is exact in tokens; bytes = tokens * KV_BYTES_PER_TOKEN.
- Request processing order:
    1. h = leading resident run.
    2. Hit blocks 0..h-1 are refreshed to MRU (so this request never evicts them).
    3. Miss blocks h..n-1 are offered for insertion in order (admission policy decides).
       Insertion evicts LRU blocks until the new block fits.
    4. All of the request's resident blocks are re-touched tail-first, head-last, so the
       head of a chain is most recent and the tail is evicted first ("chain-aware LRU",
       same idea as vLLM's reverse-order free list).
- Policies:
    'lru'       aggregate LRU; every miss block is admitted.
    'admit2'    bounded second-sighting admission. A miss block is admitted only if its
                hash is in the ghost history (seen as a miss before, within the history
                bound). Admission of a request's miss blocks stops at the first rejected
                block (later blocks would be unreachable suffixes); every non-admitted
                miss block is recorded in the ghost history (MRU). Admitted blocks are
                removed from the ghost. Evicted blocks are NOT added to the ghost.
                Ghost = LRU-ordered set of hashes, capacity = cache capacity in blocks
                (capacity_tokens // 512), ageing = drop least-recently-sighted entry.
    'admit2' with filter_enabled=False must be identical to 'lru' (gate test).
"""
from collections import OrderedDict
import hashlib, json

BLOCK = 512
KV_BYTES_PER_TOKEN = 256 * 1024  # Qwen2.5-32B BF16: 64 layers * 8 KV heads * 128 dim * 2 (K,V) * 2 B
GHOST_ENTRY_BYTES = 64           # MODELED metadata cost per ghost entry (hash key + list links)
INDEX_ENTRY_BYTES = 64           # MODELED metadata cost per resident-block index entry


def block_sizes(input_length, n_blocks):
    if n_blocks != -(-input_length // BLOCK):
        raise ValueError('hash_ids length does not match ceil(input_length/512)')
    tail = input_length - BLOCK * (n_blocks - 1)
    return [BLOCK] * (n_blocks - 1) + [tail]


def load_trace(path):
    """Read a Mooncake JSONL trace (untrusted): validate fields and types strictly."""
    rows = []
    prev = None
    with open(path) as f:
        for line in f:
            r = json.loads(line)
            if set(r) != {'timestamp', 'input_length', 'output_length', 'hash_ids'}:
                raise ValueError('unexpected fields')
            ts, il, ol, h = r['timestamp'], r['input_length'], r['output_length'], r['hash_ids']
            if not all(type(v) is int and v >= 0 for v in (ts, il, ol)) or il < 1:
                raise ValueError('bad scalar field')
            if not isinstance(h, list) or not h or not all(type(x) is int for x in h):
                raise ValueError('bad hash_ids')
            if prev is not None and ts < prev:
                raise ValueError('timestamps not sorted')
            prev = ts
            rows.append((ts, il, ol, tuple(h)))
    return rows


class Cache:
    def __init__(self, capacity_tokens, policy='lru', filter_enabled=True, ghost_capacity=None,
                 head_mru=True):
        if policy not in ('lru', 'admit2'):
            raise ValueError(policy)
        self.cap = int(capacity_tokens)
        self.policy = policy
        self.head_mru = head_mru  # False = LMCache-like order: head inserted/touched first = evicted first
        self.filter = policy == 'admit2' and filter_enabled
        self.ghost_cap = self.cap // BLOCK if ghost_capacity is None else int(ghost_capacity)
        self.res = OrderedDict()      # hash -> tokens (LRU first, MRU last)
        self.used = 0
        self.ghost = OrderedDict()    # hash -> None
        self.ghost_peak = 0
        self.index_peak = 0
        self.st = dict(requests=0, input_tokens=0, hit_tokens=0, full_hit_requests=0,
                       partial_hit_requests=0, miss_requests=0, admitted_blocks=0,
                       admitted_tokens=0, rejected_blocks=0, rejected_tokens=0,
                       evicted_blocks=0, evicted_tokens=0, offchain_resident_hits=0)

    def _evict_until(self, need, pinned):
        while self.used + need > self.cap:
            for k in self.res:  # LRU end first
                if k not in pinned:
                    break
            else:
                raise RuntimeError('request larger than cache; cannot pin')
            t = self.res.pop(k)
            self.used -= t
            self.st['evicted_blocks'] += 1
            self.st['evicted_tokens'] += t

    def _ghost_touch(self, k):
        g = self.ghost
        g[k] = None
        g.move_to_end(k)
        while len(g) > self.ghost_cap:
            g.popitem(last=False)
        if len(g) > self.ghost_peak:
            self.ghost_peak = len(g)

    def access(self, input_length, hashes):
        """Process one request; return number of hit tokens (prefix-chain valid)."""
        sizes = block_sizes(input_length, len(hashes))
        st = self.st
        st['requests'] += 1
        st['input_tokens'] += input_length
        res = self.res
        h = 0
        while h < len(hashes) and hashes[h] in res:
            h += 1
        # blocks resident after the first miss are not usable (diagnostic only)
        st['offchain_resident_hits'] += sum(1 for x in hashes[h:] if x in res)
        hit = sum(sizes[:h])
        st['hit_tokens'] += hit
        if h == len(hashes):
            st['full_hit_requests'] += 1
        elif h > 0:
            st['partial_hit_requests'] += 1
        else:
            st['miss_requests'] += 1
        for x in hashes[:h]:
            res.move_to_end(x)
        pinned = set(hashes[:h])
        admitting = True
        for i in range(h, len(hashes)):
            x, t = hashes[i], sizes[i]
            if x in res:          # off-chain resident block: recomputed, just refreshed
                pinned.add(x)
                continue
            ok = admitting and (not self.filter or x in self.ghost)
            if ok:
                self._evict_until(t, pinned)
                res[x] = t
                self.used += t
                pinned.add(x)
                if self.filter:
                    self.ghost.pop(x, None)
                st['admitted_blocks'] += 1
                st['admitted_tokens'] += t
            else:
                admitting = False
                self._ghost_touch(x)
                st['rejected_blocks'] += 1
                st['rejected_tokens'] += t
        for x in (reversed(hashes) if self.head_mru else hashes):
            if x in res:
                res.move_to_end(x)
        if len(res) > self.index_peak:
            self.index_peak = len(res)
        assert self.used <= self.cap
        return hit

    def summary(self):
        s = dict(self.st)
        s['token_hit_rate'] = s['hit_tokens'] / s['input_tokens'] if s['input_tokens'] else 0.0
        s['bytes_written'] = s['admitted_tokens'] * KV_BYTES_PER_TOKEN
        s['evicted_bytes'] = s['evicted_tokens'] * KV_BYTES_PER_TOKEN
        s['final_resident_bytes'] = self.used * KV_BYTES_PER_TOKEN
        s['capacity_bytes'] = self.cap * KV_BYTES_PER_TOKEN
        s['ghost_capacity_entries'] = self.ghost_cap if self.filter else 0
        s['ghost_peak_entries'] = self.ghost_peak
        s['ghost_metadata_bytes_peak_modeled'] = self.ghost_peak * GHOST_ENTRY_BYTES
        s['index_peak_entries'] = self.index_peak
        s['index_metadata_bytes_peak_modeled'] = self.index_peak * INDEX_ENTRY_BYTES
        return s


def infinite_cache_hits(rows):
    """Upper bound: chain-valid hit tokens with unbounded capacity (every block kept)."""
    seen = set(); hit = 0; tot = 0
    for _, il, _, h in rows:
        sizes = block_sizes(il, len(h))
        k = 0
        while k < len(h) and h[k] in seen:
            k += 1
        hit += sum(sizes[:k]); tot += il
        seen.update(h)
    return hit, tot


def replay(rows, capacity_tokens, policy, filter_enabled=True, bin_ms=None, ghost_capacity=None,
           head_mru=True):
    c = Cache(capacity_tokens, policy, filter_enabled, ghost_capacity, head_mru)
    bins = {}
    for ts, il, _, h in rows:
        hit = c.access(il, h)
        if bin_ms:
            b = bins.setdefault(ts // bin_ms, [0, 0])
            b[0] += hit; b[1] += il
    return c, bins


def digest(obj):
    return hashlib.sha256(json.dumps(obj, sort_keys=True).encode()).hexdigest()
