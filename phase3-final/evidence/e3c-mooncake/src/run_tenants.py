"""SECONDARY/EXPLORATORY: 216 constructed-tenant runs (FREEZE §6 as amended by §6a).
Usage: .venv/bin/python -I -B src/run_tenants.py <traces_dir> <out.jsonl>"""
import hashlib, json, os, sys, time
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mcsim import load_trace, KV_BYTES_PER_TOKEN
from tenantsim import assign, replay_tenants

SHA = dict(conversation='b8cbb061a85206d729d91cdc2981f43c9e0d99209dce588d3af5f7934408b9df',
           toolagent='48a2db1a13d3bc05e6330140c64f604ba366df20d3c9e128b5c35a01c1fa5f71')
tdir, out = sys.argv[1:3]
with open(out, 'w') as f:
    for name, sha in SHA.items():
        p = os.path.join(tdir, f'{name}_trace.jsonl')
        if hashlib.sha256(open(p, 'rb').read()).hexdigest() != sha:
            raise SystemExit('checksum mismatch ' + p)
        rows = load_trace(p)
        for rule in 'AB':
            for seed in (1, 2, 3):
                for n in (4, 8):
                    owners, tenants = assign(rows, rule, seed, n)
                    for cap_gib in (64, 128, 256):
                        cap = cap_gib * 2**30 // KV_BYTES_PER_TOKEN
                        for pol in ('shared', 'equal', 'v3'):
                            t0 = time.perf_counter()
                            c, qlog = replay_tenants(rows, owners, tenants, cap, pol)
                            rec = dict(trace=name, rule=rule, seed=seed, n=n, capacity_gib=cap_gib, policy=pol,
                                       wall_s=time.perf_counter() - t0, quota_changes=c.quota_changes,
                                       final_quota_gib=({t: v * KV_BYTES_PER_TOKEN / 2**30 for t, v in c.quota.items()}
                                                        if c.quota else None),
                                       **{k: v for k, v in c.st.items()})
                            f.write(json.dumps(rec) + '\n'); f.flush()
                            tot_in = sum(c.st['input'].values()); tot_hit = sum(c.st['hit'].values())
                            print(name, rule, seed, n, cap_gib, pol, f'{tot_hit / tot_in:.4f}', c.quota_changes,
                                  f'{rec["wall_s"]:.1f}s', flush=True)
