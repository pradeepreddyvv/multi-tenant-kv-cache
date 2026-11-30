#!/bin/bash
# Primary (12) + S1 ghost-size (12) + S2 head-first order (12) cases. Deterministic.
set -euo pipefail
cd "$(dirname "$0")/.."
T=data-raw/mooncake-repo/FAST25-release/traces
PY=".venv/bin/python -I"
sha() { case $1 in conversation) echo b8cbb061a85206d729d91cdc2981f43c9e0d99209dce588d3af5f7934408b9df;; toolagent) echo 48a2db1a13d3bc05e6330140c64f604ba366df20d3c9e128b5c35a01c1fa5f71;; esac; }
mkdir -p results/cases
for n in conversation toolagent; do for c in 64 128 256; do
  for p in lru admit2; do $PY src/run_case.py $T/${n}_trace.jsonl $(sha $n) $n $c $p - 1 primary results/cases/primary-$n-$c-$p.json; done
  for g in 4 16; do $PY src/run_case.py $T/${n}_trace.jsonl $(sha $n) $n $c admit2 $g 1 S1 results/cases/S1-$n-$c-admit2-g$g.json; done
  for p in lru admit2; do $PY src/run_case.py $T/${n}_trace.jsonl $(sha $n) $n $c $p - 0 S2 results/cases/S2-$n-$c-$p-headfirst.json; done
done; done
