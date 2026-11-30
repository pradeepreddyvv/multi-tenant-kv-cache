"""S3-FIFO (Yang et al., SOSP '23, Algorithm 1) as a block-level KV-cache baseline.

Faithful to Algorithm 1 of the paper; rules pinned in FREEZE-s3fifo.md:
- Queues: small FIFO S (10% of capacity), main FIFO M (90%), ghost FIFO G (keys only,
  sized like M). Sizes are in tokens; for full 512-token blocks this is the same as
  entry counts (the paper's main evaluation ignores object size).
- read(x): if x in S or M -> freq = min(freq+1, 3) (hit, nothing moves);
           else insert(x), freq = 0.
- insert(x): while cache is full (used + size(x) > capacity): evict();
             if x in G -> remove from G, insert at head of M; else insert at head of S.
- evict(): if S.size >= 0.1*capacity -> evictS() else evictM().
- evictS(): loop until one object leaves the cache or S is empty:
     t = tail of S; if t.freq > MOVE_GT (primary: >1) -> move t to head of M
     (freq cleared to 0 on the move: prose + reference code), and if M is over its 90%
     share -> evictM(); else -> t's key to G (G drops its oldest keys while over its
     size), t is evicted.
- evictM(): loop until one object leaves: t = tail of M; if t.freq > 0 -> reinsert at
     head with freq-1; else evict t.

KV adaptation: a request is a sequence of block reads in prefix order. The useful
(chain-valid) hit is the leading run of resident blocks, measured BEFORE any insertion;
every block is then read() in order (resident -> freq+1, else insert). Unlike mcsim's
LRU there is no pinning: inserting a request's later blocks may evict its earlier ones
(S3-FIFO has no pinning; the hit KV is assumed loaded before new blocks are stored).

Public API (importable read-only by other workers):
    S3FIFOCache(capacity_tokens, move_gt=1, clear_on_move=True)
    .access(input_length, hashes)        # 512-token blocks, partial tail
    .access_blocks(hashes, sizes)        # any block/chunk size, sizes in tokens
    .resident()                          # dict key -> tokens (S and M)
    .summary()
"""
from collections import OrderedDict
from fractions import Fraction

BLOCK = 512
KV_BYTES_PER_TOKEN = 256 * 1024
ENTRY_BYTES_MODELED = 64          # same modeled per-entry metadata cost as mcsim
SMALL_FRACTION = Fraction(1, 10)  # S share


def block_sizes(input_length, n_blocks):
    if n_blocks != -(-input_length // BLOCK):
        raise ValueError('hash_ids length does not match ceil(input_length/512)')
    return [BLOCK] * (n_blocks - 1) + [input_length - BLOCK * (n_blocks - 1)]


class S3FIFOCache:
    def __init__(self, capacity_tokens, move_gt=1, clear_on_move=True):
        self.cap = int(capacity_tokens)
        if self.cap <= 0:
            raise ValueError('capacity must be positive')
        self.move_gt = move_gt            # S->M if freq > move_gt (primary 1, paper Algo 1 line 23)
        self.clear_on_move = clear_on_move
        self.S, self.M, self.G = OrderedDict(), OrderedDict(), OrderedDict()  # first = tail, last = head
        self.size, self.freq = {}, {}
        self.s_used = self.m_used = self.g_used = 0
        self.ghost_peak = self.index_peak = 0
        self.st = dict(requests=0, input_tokens=0, hit_tokens=0, full_hit_requests=0,
                       partial_hit_requests=0, miss_requests=0, admitted_blocks=0, admitted_tokens=0,
                       admitted_to_M_from_ghost=0, evicted_blocks=0, evicted_tokens=0,
                       evicted_from_S=0, evicted_from_M=0, promoted_S_to_M=0, reinserted_M=0,
                       ghost_dropped=0, offchain_resident_hits=0, rejected_blocks=0)

    # ---- capacity predicates (exact rational comparisons) ----
    def _s_at_share(self):     # S.size >= 0.1 * capacity
        return self.s_used >= SMALL_FRACTION * self.cap

    def _m_over_share(self):   # M.size > 0.9 * capacity  ("M is full", Algo 1 line 25)
        return self.m_used > (1 - SMALL_FRACTION) * self.cap

    def _g_over(self):         # G holds as much as M's share (keys only)
        return self.g_used > (1 - SMALL_FRACTION) * self.cap

    @property
    def used(self):
        return self.s_used + self.m_used

    def resident(self):
        return dict(self.size)  # size holds exactly the S and M members

    def __contains__(self, k):
        return k in self.S or k in self.M

    # ---- Algorithm 1 ----
    def _ghost_add(self, k, tok):
        if k in self.G:
            self.g_used -= self.G.pop(k)
        self.G[k] = tok; self.g_used += tok
        while self._g_over():
            _, t = self.G.popitem(last=False); self.g_used -= t; self.st['ghost_dropped'] += 1
        self.ghost_peak = max(self.ghost_peak, len(self.G))

    def _drop(self, k):
        tok = self.size.pop(k); self.freq.pop(k)
        self.st['evicted_blocks'] += 1; self.st['evicted_tokens'] += tok
        return tok

    def _evict_s(self):
        evicted = False
        while not evicted and self.S:
            t = next(iter(self.S))
            if self.freq[t] > self.move_gt:
                del self.S[t]; tok = self.size[t]; self.s_used -= tok
                self.M[t] = None; self.m_used += tok
                if self.clear_on_move:
                    self.freq[t] = 0
                self.st['promoted_S_to_M'] += 1
                if self._m_over_share():
                    self._evict_m()
            else:
                del self.S[t]
                tok = self._drop(t); self.s_used -= tok
                self._ghost_add(t, tok)
                self.st['evicted_from_S'] += 1
                evicted = True

    def _evict_m(self):
        evicted = False
        while not evicted and self.M:
            t = next(iter(self.M))
            if self.freq[t] > 0:
                self.M.move_to_end(t); self.freq[t] -= 1; self.st['reinserted_M'] += 1
            else:
                del self.M[t]
                self.m_used -= self._drop(t)
                self.st['evicted_from_M'] += 1
                evicted = True

    def _evict(self):
        if (self._s_at_share() and self.S) or not self.M:
            self._evict_s()
        else:
            self._evict_m()

    def _insert(self, k, tok):
        if tok > self.cap:
            raise RuntimeError('object larger than cache')
        while self.used + tok > self.cap:
            self._evict()
        self.size[k] = tok; self.freq[k] = 0
        if k in self.G:
            self.g_used -= self.G.pop(k)
            self.M[k] = None; self.m_used += tok; self.st['admitted_to_M_from_ghost'] += 1
        else:
            self.S[k] = None; self.s_used += tok
        self.st['admitted_blocks'] += 1; self.st['admitted_tokens'] += tok
        self.index_peak = max(self.index_peak, len(self.size))

    def read(self, k, tok):
        """Algorithm 1 read(x). Returns True on a (per-object) hit."""
        if k in self.size:
            self.freq[k] = min(self.freq[k] + 1, 3)
            return True
        self._insert(k, tok)
        return False

    # ---- KV adaptation ----
    def access_blocks(self, hashes, sizes):
        st = self.st
        st['requests'] += 1; n_in = sum(sizes); st['input_tokens'] += n_in
        h = 0
        while h < len(hashes) and hashes[h] in self.size:
            h += 1
        st['offchain_resident_hits'] += sum(1 for x in hashes[h:] if x in self.size)
        hit = sum(sizes[:h]); st['hit_tokens'] += hit
        if h == len(hashes):
            st['full_hit_requests'] += 1
        elif h:
            st['partial_hit_requests'] += 1
        else:
            st['miss_requests'] += 1
        for x, tok in zip(hashes, sizes):
            self.read(x, tok)
        assert self.used <= self.cap
        return hit

    def access(self, input_length, hashes):
        return self.access_blocks(hashes, block_sizes(input_length, len(hashes)))

    def summary(self):
        s = dict(self.st)
        s['token_hit_rate'] = s['hit_tokens'] / s['input_tokens'] if s['input_tokens'] else 0.0
        s['bytes_written'] = s['admitted_tokens'] * KV_BYTES_PER_TOKEN
        s['evicted_bytes'] = s['evicted_tokens'] * KV_BYTES_PER_TOKEN
        s['final_resident_bytes'] = self.used * KV_BYTES_PER_TOKEN
        s['final_S_bytes'] = self.s_used * KV_BYTES_PER_TOKEN
        s['final_M_bytes'] = self.m_used * KV_BYTES_PER_TOKEN
        s['capacity_bytes'] = self.cap * KV_BYTES_PER_TOKEN
        s['ghost_peak_entries'] = self.ghost_peak
        s['ghost_metadata_bytes_peak_modeled'] = self.ghost_peak * ENTRY_BYTES_MODELED
        s['index_peak_entries'] = self.index_peak
        s['index_metadata_bytes_peak_modeled'] = self.index_peak * ENTRY_BYTES_MODELED
        s['move_gt'] = self.move_gt; s['clear_on_move'] = self.clear_on_move
        return s


def chain_invalid_tokens(resident, parent):
    """Tokens of resident blocks that cannot be reached by a prefix-chain lookup
    (some ancestor is not resident). resident: key->tokens; parent: key->parent key|None."""
    valid = {}
    def ok(k):
        stack = []
        while k not in valid:
            p = parent[k]
            if p is None:
                valid[k] = True; break
            if p not in resident:
                valid[k] = False; break
            stack.append(k); k = p
        v = valid[k]
        for s in stack:
            valid[s] = v
        return v
    return sum(t for k, t in resident.items() if not ok(k))
