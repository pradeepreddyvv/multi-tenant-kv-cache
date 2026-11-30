"""Descriptive profile of a Mooncake trace (no policy outcomes).
Usage: .venv/bin/python -I src/profile_trace.py <trace.jsonl> <name> <out.json>"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from mcsim import load_trace, block_sizes, infinite_cache_hits, KV_BYTES_PER_TOKEN, BLOCK

GIB = 2**30


class Fenwick:
    def __init__(self, n):
        self.n = n; self.t = [0] * (n + 1)
    def add(self, i, v):
        i += 1
        while i <= self.n:
            self.t[i] += v; i += i & -i
    def pre(self, i):  # sum of [0, i]
        i += 1; s = 0
        while i > 0:
            s += self.t[i]; i -= i & -i
        return s


def pct(a, qs=(50, 90, 99, 100)):
    return {f'p{q}': float(np.percentile(a, q)) for q in qs}


def main(path, name, out):
    rows = load_trace(path)
    ts = np.array([r[0] for r in rows], dtype=np.int64)
    il = np.array([r[1] for r in rows]); ol = np.array([r[2] for r in rows])
    dur_s = (ts[-1] - ts[0]) / 1000
    sizes = {}; parents = {}; parent_conflicts = 0; roots = {}
    access = []  # (hash, tokens) block access stream in request order
    for _, L, _, h in rows:
        for i, (x, s) in enumerate(zip(h, block_sizes(L, len(h)))):
            sizes[x] = s
            p = h[i - 1] if i else None
            if x in parents and parents[x] != p:
                parent_conflicts += 1
            parents.setdefault(x, p)
            access.append((x, s))
        roots[h[0]] = roots.get(h[0], 0) + 1
    uniq_tokens = sum(sizes.values())
    hit, tot = infinite_cache_hits(rows)
    # reuse (LRU stack) distance in unique tokens between consecutive accesses of a block
    fw = Fenwick(len(access)); last = {}; dists = []; reused_tokens = []
    for i, (x, s) in enumerate(access):
        if x in last:
            j = last[x]
            dists.append(fw.pre(i - 1) - fw.pre(j))
            reused_tokens.append(s)
            fw.add(j, -s)
        fw.add(i, s); last[x] = i
    d = np.array(dists, dtype=np.float64) * KV_BYTES_PER_TOKEN / GIB
    w = np.array(reused_tokens, dtype=np.float64)
    # block access counts
    cnt = {}
    for x, _ in access:
        cnt[x] = cnt.get(x, 0) + 1
    once_tokens = sum(sizes[x] for x, c in cnt.items() if c == 1)
    gaps = np.diff(ts) / 1000
    per_min = np.bincount(((ts - ts[0]) // 60000).astype(int))
    rs = sorted(roots.values(), reverse=True)
    prof = dict(
        trace=name, requests=len(rows), duration_s=dur_s,
        mean_rate_req_s=len(rows) / dur_s if dur_s else None,
        per_minute_requests=dict(min=int(per_min.min()), max=int(per_min.max()), mean=float(per_min.mean())),
        interarrival_s=dict(mean=float(gaps.mean()), cv=float(gaps.std() / gaps.mean())),
        input_length=dict(mean=float(il.mean()), **pct(il)), output_length=dict(mean=float(ol.mean()), **pct(ol)),
        total_input_tokens=int(il.sum()),
        unique_blocks=len(sizes), unique_block_tokens=uniq_tokens,
        working_set_bytes=uniq_tokens * KV_BYTES_PER_TOKEN,
        working_set_gib=uniq_tokens * KV_BYTES_PER_TOKEN / GIB,
        tokens_in_blocks_seen_once=once_tokens, frac_unique_tokens_seen_once=once_tokens / uniq_tokens,
        distinct_roots=len(roots), top_root_request_share=rs[0] / len(rows),
        top5_root_request_share=sum(rs[:5]) / len(rows),
        parent_conflicts=parent_conflicts,
        infinite_cache_chain_valid_hit_tokens=hit, infinite_cache_token_hit_rate=hit / tot,
        reuse_accesses=len(dists),
        reuse_distance_gib_token_weighted=({f'p{q}': float(np.interp(q / 100, np.cumsum(w[np.argsort(d)]) / w.sum(), np.sort(d)))
                                             for q in (10, 25, 50, 75, 90, 99)} if len(d) else {}),
        reuse_within_gib={str(c): float(w[d <= c].sum() / tot) for c in (64, 128, 256, 512, 1024)},
        note='reuse_within_gib = block-reuse tokens whose LRU stack distance <= C GiB, as a fraction of all input tokens; '
             'not chain-checked, so an approximation to LRU at capacity C (the simulator is authoritative).',
        arrival_per_minute=per_min.tolist(),
    )
    json.dump(prof, open(out, 'w'), indent=1)
    np.save(out.replace('.json', '-reusedist.npy'), np.stack([d, w]))
    print(json.dumps({k: v for k, v in prof.items() if k != 'arrival_per_minute'}, indent=1))


if __name__ == '__main__':
    main(*sys.argv[1:4])
