#!/usr/bin/env python3
"""RPT-07 (read-only): cache occupancy at the end of warm-up, and first time occupancy reaches 95%.
Usage: python3 -I occ600.py OUT_TSV ROOT [ROOT ...]  -- scans ROOT recursively for run dirs (manifest.json + occupancy.jsonl)."""
import json, os, sys
out, roots = sys.argv[1], sys.argv[2:]
cols = ["path", "job", "policy", "scenario", "seed", "tenants", "kind", "status", "warmup_end_s", "occ_at_warmup", "t_first95_s", "peak_occ"]
rows = []
for root in roots:
    for d, _, files in os.walk(root):
        if "manifest.json" not in files or "occupancy.jsonl" not in files:
            continue
        try:
            m = json.load(open(os.path.join(d, "manifest.json")))
        except Exception:
            continue
        b = m.get("budget_bytes"); w = m.get("warmup_end_s")
        if not b or w is None:
            continue
        at_w = None; t95 = None; peak = 0.0
        for line in open(os.path.join(d, "occupancy.jsonl")):
            try:
                o = json.loads(line)
            except Exception:
                continue
            t = o.get("observed_at_s"); occ = sum((o.get("retained_bytes") or {}).values()) / b
            if t is None:
                continue
            peak = max(peak, occ)
            if t <= w:
                at_w = occ
            if t95 is None and occ >= 0.95:
                t95 = t
        rows.append([d, m.get("job"), m.get("policy"), m.get("scenario"), m.get("seed"), len(m.get("tenants", [])),
                     m.get("workload_kind", "synthetic"), m.get("status"), w,
                     "" if at_w is None else f"{at_w:.4f}", "" if t95 is None else f"{t95:.1f}", f"{peak:.4f}"])
with open(out, "w") as f:
    f.write("\t".join(cols) + "\n")
    for r in sorted(rows, key=lambda r: r[0]):
        f.write("\t".join(str(x) for x in r) + "\n")
print(f"{len(rows)} run dirs -> {out}")
