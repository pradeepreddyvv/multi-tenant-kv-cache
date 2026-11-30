"""Run one replay case in its own process (so peak RSS is per case).
Usage: .venv/bin/python -I src/run_case.py <trace.jsonl> <expected_sha256> <trace_name> <cap_gib> <policy>
          <ghost_mult|-> <head_mru 1|0> <tag> <out.json>"""
import hashlib, json, os, resource, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mcsim import load_trace, replay, infinite_cache_hits, KV_BYTES_PER_TOKEN, BLOCK, digest

path, sha, name, cap_gib, policy, gm, head, tag, out = sys.argv[1:10]
got = hashlib.sha256(open(path, 'rb').read()).hexdigest()
if got != sha:
    raise SystemExit(f'checksum mismatch for {path}: {got}')
rows = load_trace(path)
cap_tokens = int(cap_gib) * 2**30 // KV_BYTES_PER_TOKEN
ghost = None if gm == '-' else int(gm) * (cap_tokens // BLOCK)
t0 = time.perf_counter(); c0 = time.process_time()
cache, bins = replay(rows, cap_tokens, policy, bin_ms=300_000, ghost_capacity=ghost, head_mru=head == '1')
wall = time.perf_counter() - t0; cpu = time.process_time() - c0
s = cache.summary()
ih, it = infinite_cache_hits(rows)
res = dict(tag=tag, trace=name, trace_sha256=got, capacity_gib=int(cap_gib), capacity_tokens=cap_tokens,
           policy=policy, ghost_multiplier=(1 if gm == '-' and policy == 'admit2' else (int(gm) if gm != '-' else None)),
           head_mru=head == '1', replay_wall_s=wall, replay_cpu_s=cpu,
           peak_rss_bytes=resource.getrusage(resource.RUSAGE_SELF).ru_maxrss,  # bytes on macOS
           infinite_cache_token_hit_rate=ih / it,
           bins_5min={str(k): v for k, v in sorted(bins.items())}, **s)
res['full_hit_frac'] = s['full_hit_requests'] / s['requests']
res['partial_hit_frac'] = s['partial_hit_requests'] / s['requests']
res['miss_frac'] = s['miss_requests'] / s['requests']
res['result_digest'] = digest({k: v for k, v in res.items() if k not in ('replay_wall_s', 'replay_cpu_s', 'peak_rss_bytes')})
json.dump(res, open(out, 'w'), indent=1)
print(tag, name, cap_gib, policy, gm, head, f"hit={res['token_hit_rate']:.4f}", f"wall={wall:.1f}s")
