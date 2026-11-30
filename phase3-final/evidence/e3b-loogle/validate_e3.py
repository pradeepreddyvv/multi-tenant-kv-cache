#!/usr/bin/env python3
"""Validate tonight's E3 performance run directories (read-only).

Usage: python3 -I validate_e3.py TRACE_HASHES_TSV OUT_TSV RUN_DIR [RUN_DIR ...]

Per run, checks (each column is PASS/FAIL/NA, never silently skipped):
  status      manifest status == completed and no errors
  analysis    analysis.stdout.json valid == true and problems == []
  trace       LooGLE rows: manifest trace_sha256 == trace-hashes.tsv for (scenario, seed); requests == tsv count
  corpus      LooGLE rows: corpus_sha256 == frozen corpus hash
  pressure    peak_retained_bytes >= 95% of budget_bytes (cache was full)
  evictions   some evicted_bytes_quota value > 0 in occupancy.jsonl
Prints one row per run plus an overall line; exit 1 if any run fails a check that applies to it.
"""
import json, os, sys

CORPUS = "eaa54653e0b78c1d7ff450c3769a1d1b978afa45ae1fbf87f6b2fa1e24737145"
GPU_MODEL = "NVIDIA A100-SXM4-80GB"


def any_positive(obj, key):
    if isinstance(obj, dict):
        for k, v in obj.items():
            if k == key:
                vals = v.values() if isinstance(v, dict) else [v]
                if any(isinstance(x, (int, float)) and x > 0 for x in vals):
                    return True
            if any_positive(v, key):
                return True
    elif isinstance(obj, list):
        return any(any_positive(x, key) for x in obj)
    return False


def main():
    tsv, out, dirs = sys.argv[1], sys.argv[2], sys.argv[3:]
    expect = {}
    with open(tsv) as f:
        hdr = f.readline().rstrip("\n").split("\t")
        for line in f:
            r = dict(zip(hdr, line.rstrip("\n").split("\t")))
            expect[(r["scenario"], int(r["seed"]))] = r
    rows, bad = [], 0
    for d in dirs:
        res = {"run": os.path.basename(d.rstrip("/"))}
        try:
            m = json.load(open(os.path.join(d, "manifest.json")))
        except Exception as e:  # noqa: BLE001
            res.update(status=f"FAIL(no manifest: {e})")
            rows.append(res); bad += 1; continue
        res["status"] = "PASS" if m.get("status") == "completed" and not m.get("errors") else f"FAIL({m.get('status')}: {m.get('errors')})"
        try:
            a = json.load(open(os.path.join(d, "analysis.stdout.json")))
            res["analysis"] = "PASS" if a.get("valid") is True and not a.get("problems") else f"FAIL(valid={a.get('valid')} problems={a.get('problems')})"
        except Exception as e:  # noqa: BLE001
            a = {}; res["analysis"] = f"FAIL(no analysis: {type(e).__name__})"
        if m.get("workload_kind") == "loogle":
            e = expect.get((m.get("scenario"), m.get("seed")))
            if e is None:
                res["trace"] = "FAIL(no expected hash)"
            else:
                ok = m.get("trace_sha256") == e["trace_sha256"] and str(a.get("requests")) == e["requests"]
                res["trace"] = "PASS" if ok else f"FAIL(hash {m.get('trace_sha256','')[:8]} vs {e['trace_sha256'][:8]}; req {a.get('requests')} vs {e['requests']})"
            res["corpus"] = "PASS" if m.get("corpus_sha256") == CORPUS else "FAIL"
        else:
            res["trace"] = res["corpus"] = "NA(synthetic)"
        peak, budget = a.get("peak_retained_bytes"), m.get("budget_bytes")
        res["pressure"] = ("PASS" if peak and budget and peak >= 0.95 * budget else f"FAIL(peak {peak} budget {budget})")
        # Evictions: quota evictions are logged (evicted_bytes_quota); LRU capacity evictions (e.g. 'shared') are not,
        # so also count any drop in a tenant's retained_bytes between consecutive samples while the cache is >=95% full.
        try:
            qev = cap_drops = 0; prev = None
            with open(os.path.join(d, "occupancy.jsonl")) as f:
                for line in f:
                    o = json.loads(line)
                    if any_positive(o, "evicted_bytes_quota"):
                        qev += 1
                    rb = o.get("retained_bytes") or {}
                    if prev is not None and budget and sum(prev.values()) >= 0.95 * budget:
                        if any(rb.get(t, 0) < v for t, v in prev.items()):
                            cap_drops += 1
                    prev = rb
            res["evictions"] = "PASS" if (qev or cap_drops) else "FAIL(no eviction observed)"
            res["evict_detail"] = f"quota_samples={qev} drops_when_full={cap_drops}"
        except Exception as e:  # noqa: BLE001
            res["evictions"] = f"FAIL({type(e).__name__})"
        # GPU model (added 2026-11-29 12:55 at the user's rule): every valid run must be on NVIDIA A100-SXM4-80GB,
        # the model of all earlier valid runs. hardware.txt is nvidia-smi CSV: a header line, then one line per GPU.
        try:
            gpus = [ln.split(",")[0].strip() for ln in open(os.path.join(d, "hardware.txt")).read().splitlines()[1:] if ln.strip()]
            res["gpu"] = "PASS" if gpus and all(g == GPU_MODEL for g in gpus) else f"FAIL({';'.join(gpus) or 'no GPU line'})"
        except Exception as e:  # noqa: BLE001
            res["gpu"] = f"FAIL(no hardware.txt: {type(e).__name__})"
        res.update(policy=m.get("policy"), scenario=m.get("scenario"), seed=m.get("seed"), tenants=len(m.get("tenants", [])),
                   job=m.get("job"), host=m.get("host"), requests=a.get("requests"))
        if any(str(res.get(k, "")).startswith("FAIL") for k in ("status", "analysis", "trace", "corpus", "pressure", "evictions", "gpu")):
            bad += 1
        rows.append(res)
    cols = ["run", "job", "host", "tenants", "policy", "scenario", "seed", "requests", "status", "analysis", "trace", "corpus", "pressure", "evictions", "gpu", "evict_detail"]
    with open(out, "w") as f:
        f.write("\t".join(cols) + "\n")
        for r in rows:
            f.write("\t".join(str(r.get(c, "")) for c in cols) + "\n")
    for r in rows:
        print("\t".join(str(r.get(c, "")) for c in cols))
    print(f"overall: {len(rows) - bad}/{len(rows)} runs pass all applicable checks")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
