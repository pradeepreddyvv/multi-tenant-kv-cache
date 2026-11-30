#!/bin/bash
# PIV-01: 18 primary + 12 sensitivity cases (FREEZE-s3fifo.md). Deterministic.
set -euo pipefail
cd "$(dirname "$0")/.."
T=data-raw/mooncake-repo/FAST25-release/traces
sha() { case $1 in conversation) echo b8cbb061a85206d729d91cdc2981f43c9e0d99209dce588d3af5f7934408b9df;; toolagent) echo 48a2db1a13d3bc05e6330140c64f604ba366df20d3c9e128b5c35a01c1fa5f71;; esac; }
mkdir -p results/piv01
for n in conversation toolagent; do for c in 64 128 256; do
  for p in lru admit2 s3fifo s3fifo_prose s3fifo_keepfreq; do
    .venv/bin/python -I -B src/run_piv01.py $T/${n}_trace.jsonl $(sha $n) $n $c $p results/piv01/$n-$c-$p.json
  done
done; done
