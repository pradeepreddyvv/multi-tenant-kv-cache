"""PIV-03 (EXPLORATORY): one replay case for the admission-history sizing sweep (FREEZE-piv03.md).
Usage:
  python3 -I -B src/run_piv03.py <trace.jsonl> <sha256> <name> <cap_gib> <policy> <ghost_mult|-> <out.json>
policy in: admit2 (ghost = round(mult * capacity blocks)) | lru | s3fifo (ghost_mult must be '-')"""
import hashlib, json, os, resource, sys, time
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mcsim import load_trace, Cache, infinite_cache_hits, KV_BYTES_PER_TOKEN, BLOCK, digest
from s3fifo import S3FIFOCache, chain_invalid_tokens

SAMPLE_EVERY = 100  # requests (frozen, same as PIV-01)
path, sha, name, cap_gib, policy, gm, out = sys.argv[1:8]
got = hashlib.sha256(open(path, 'rb').read()).hexdigest()
if got != sha:
    raise SystemExit('checksum mismatch')
rows = load_trace(path)
parent = {}
for _, _, _, h in rows:
    for i, x in enumerate(h):
        parent.setdefault(x, h[i - 1] if i else None)
cap = int(cap_gib) * 2**30 // KV_BYTES_PER_TOKEN
mult = None
if policy == 'admit2':
    mult = float(gm)
    ghost = int(round(mult * (cap // BLOCK)))
    c = Cache(cap, 'admit2', ghost_capacity=ghost); resident = lambda: c.res
elif policy == 'lru':
    assert gm == '-'
    c = Cache(cap, 'lru'); resident = lambda: c.res
elif policy == 's3fifo':
    assert gm == '-'
    c = S3FIFOCache(cap); resident = lambda: c.size
else:
    raise SystemExit('unknown policy ' + policy)
samples, sample_cpu = [], 0.0
c0 = time.process_time(); w0 = time.perf_counter()
for i, (_, il, _, h) in enumerate(rows, 1):
    c.access(il, h)
    if i % SAMPLE_EVERY == 0 or i == len(rows):
        s0 = time.process_time()
        r = resident(); inv = chain_invalid_tokens(r, parent)
        samples.append((inv, sum(r.values())))
        sample_cpu += time.process_time() - s0
cpu = time.process_time() - c0 - sample_cpu; wall = time.perf_counter() - w0
s = c.summary()
ih, it = infinite_cache_hits(rows)
inv = [a for a, _ in samples]; res_t = [b for _, b in samples]
res = dict(trace=name, trace_sha256=got, capacity_gib=int(cap_gib), capacity_tokens=cap, policy=policy,
           ghost_multiplier_piv03=mult, replay_cpu_s_excl_sampling=cpu, wall_s_incl_sampling=wall,
           peak_rss_bytes=resource.getrusage(resource.RUSAGE_SELF).ru_maxrss,
           infinite_cache_token_hit_rate=ih / it,
           chain_invalid_bytes_mean=sum(inv) / len(inv) * KV_BYTES_PER_TOKEN,
           chain_invalid_bytes_max=max(inv) * KV_BYTES_PER_TOKEN,
           fill_mean=sum(res_t) / len(res_t) / cap,
           fill_below_90pct_share=sum(1 for b in res_t if b < 0.9 * cap) / len(res_t),
           fill_final=res_t[-1] / cap,
           n_samples=len(samples), **s)
res['full_hit_frac'] = s['full_hit_requests'] / s['requests']
res['partial_hit_frac'] = s['partial_hit_requests'] / s['requests']
res['metadata_bytes_peak_modeled'] = s['ghost_metadata_bytes_peak_modeled'] + s['index_metadata_bytes_peak_modeled']
res['result_digest'] = digest({k: v for k, v in res.items() if k not in
                              ('replay_cpu_s_excl_sampling', 'wall_s_incl_sampling', 'peak_rss_bytes')})
json.dump(res, open(out, 'w'), indent=1)
print(name, cap_gib, policy, gm, f"hit={res['token_hit_rate']:.4f}", f"fill_mean={res['fill_mean']:.3f}",
      f"written={res['bytes_written']/2**30:.0f}GiB", f"cpu={cpu:.2f}s")
