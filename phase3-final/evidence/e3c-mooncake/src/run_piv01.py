"""PIV-01: one replay case (LRU / admit2 from frozen mcsim, or S3-FIFO) with chain-invalid
resident sampling. Usage:
  .venv/bin/python -I -B src/run_piv01.py <trace.jsonl> <sha256> <name> <cap_gib> <policy> <out.json>
policy in: lru | admit2 | s3fifo | s3fifo_prose (move if freq>0) | s3fifo_keepfreq (no clear on S->M)"""
import hashlib, json, os, resource, sys, time
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mcsim import load_trace, Cache, infinite_cache_hits, KV_BYTES_PER_TOKEN, digest
from s3fifo import S3FIFOCache, chain_invalid_tokens

SAMPLE_EVERY = 100  # requests (frozen)
path, sha, name, cap_gib, policy, out = sys.argv[1:7]
got = hashlib.sha256(open(path, 'rb').read()).hexdigest()
if got != sha:
    raise SystemExit('checksum mismatch')
rows = load_trace(path)
parent = {}
for _, _, _, h in rows:
    for i, x in enumerate(h):
        parent.setdefault(x, h[i - 1] if i else None)
cap = int(cap_gib) * 2**30 // KV_BYTES_PER_TOKEN
if policy in ('lru', 'admit2'):
    c = Cache(cap, policy); resident = lambda: c.res
else:
    c = S3FIFOCache(cap, move_gt={'s3fifo': 1, 's3fifo_prose': 0, 's3fifo_keepfreq': 1}[policy],
                    clear_on_move=policy != 's3fifo_keepfreq')
    resident = lambda: c.size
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
           replay_cpu_s_excl_sampling=cpu, wall_s_incl_sampling=wall,
           peak_rss_bytes=resource.getrusage(resource.RUSAGE_SELF).ru_maxrss,
           infinite_cache_token_hit_rate=ih / it,
           chain_invalid_bytes_mean=sum(inv) / len(inv) * KV_BYTES_PER_TOKEN,
           chain_invalid_bytes_max=max(inv) * KV_BYTES_PER_TOKEN,
           chain_invalid_bytes_final=inv[-1] * KV_BYTES_PER_TOKEN,
           chain_invalid_frac_of_resident_mean=sum(inv) / max(1, sum(res_t)),
           resident_bytes_mean=sum(res_t) / len(res_t) * KV_BYTES_PER_TOKEN,
           n_samples=len(samples), **s)
res['full_hit_frac'] = s['full_hit_requests'] / s['requests']
res['partial_hit_frac'] = s['partial_hit_requests'] / s['requests']
res['metadata_bytes_peak_modeled'] = s['ghost_metadata_bytes_peak_modeled'] + s['index_metadata_bytes_peak_modeled']
res['result_digest'] = digest({k: v for k, v in res.items() if k not in
                              ('replay_cpu_s_excl_sampling', 'wall_s_incl_sampling', 'peak_rss_bytes')})
json.dump(res, open(out, 'w'), indent=1)
print(name, cap_gib, policy, f"hit={res['token_hit_rate']:.4f}", f"written={res['bytes_written']/2**40:.2f}TiB",
      f"invalid_mean={res['chain_invalid_bytes_mean']/2**30:.1f}GiB", f"cpu={cpu:.2f}s")
