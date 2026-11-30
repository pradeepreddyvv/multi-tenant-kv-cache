#!/bin/bash
# PIV-03 (EXPLORATORY): admit2 history sizes x 2 traces at 128 GiB + LRU/S3-FIFO references (FREEZE-piv03.md).
# PY may be overridden (Sol: container python); default matches the other run scripts.
set -euo pipefail
cd "$(dirname "$0")/.."
T=data-raw/mooncake-repo/FAST25-release/traces
PY=${PY:-.venv/bin/python}
sha() { case $1 in conversation) echo b8cbb061a85206d729d91cdc2981f43c9e0d99209dce588d3af5f7934408b9df;; toolagent) echo 48a2db1a13d3bc05e6330140c64f604ba366df20d3c9e128b5c35a01c1fa5f71;; esac; }
mkdir -p results/piv03
for n in conversation toolagent; do
  for m in 0.5 1 2 4 8 16 32 64; do
    $PY -I -B src/run_piv03.py $T/${n}_trace.jsonl $(sha $n) $n 128 admit2 $m results/piv03/$n-128-admit2-m$m.json
  done
  for p in lru s3fifo; do
    $PY -I -B src/run_piv03.py $T/${n}_trace.jsonl $(sha $n) $n 128 $p - results/piv03/$n-128-$p.json
  done
done
