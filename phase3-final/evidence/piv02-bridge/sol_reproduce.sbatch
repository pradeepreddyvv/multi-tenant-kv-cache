#!/bin/bash
# Reproduce the bridge replay (PIV-02) on ASU Sol CPU, on the same inputs as the local run (user rule: all compute on Sol).
# Account/partition are given on the sbatch command line (earliest test-only start). CPU only; no GPU.
#SBATCH -N 1
#SBATCH -c 4
#SBATCH --mem=16G
#SBATCH -t 00:45:00
#SBATCH -J cpu-bridge-repro
set -euo pipefail
S=/scratch/<sol-user>/DIS_ML/cpu-replay-20261129
WS=$S/ws
B=$WS/loogle-20261129/workload/bridge
IMG=/packages/apps/simg/vllm-cu129-nightly-0426.sif
OUT=$S/sol-output-$SLURM_JOB_ID
mkdir -p "$OUT"
export S3FIFO_SRC=$WS/mooncake-replay-20261129/src/s3fifo.py PYTHONDONTWRITEBYTECODE=1
py(){ apptainer exec --bind /scratch/<sol-user>/DIS_ML "$IMG" python3 "$@"; }
log(){ echo "$(date -Iseconds) $*" | tee -a "$OUT/progress.log"; }
cd "$B"
log "node $(hostname) job $SLURM_JOB_ID cpus $SLURM_CPUS_ON_NODE python $(py -c 'import sys;print(sys.version.split()[0])')"
sha256sum -c freeze-hashes-A2.txt > "$OUT/freeze-check.txt" 2>&1 && log "freeze hashes OK" || { log "FREEZE HASH MISMATCH"; exit 3; }
py -I -B test_bridge_sim.py -v > "$OUT/tests.log" 2>&1 && log "unit tests OK ($(grep -c ' ok$' "$OUT/tests.log") passed)" || { log "TESTS FAILED"; exit 4; }
py -I -B run_bridge.py > run.log 2>&1 && log "run_bridge done: $(grep '^GATE ' run.log | cut -c1-160)"
py -I -B summarize_bridge.py > "$OUT/summarize.log" 2>&1 && log "summaries done"
py -I -B diagnose_bridge.py > "$OUT/diagnose.log" 2>&1 && log "diagnostics done"
PYTHONPATH=$S/pylib py -B -s plot_bridge.py > "$OUT/plot.log" 2>&1 && log "figures done"
cp gate.tsv gate.json predictions.tsv predictions.json summary.txt summary-tie1p5.txt mechanism.txt diagnostics.json run.log "$OUT/"
cp -r figures "$OUT/figures"
# Byte comparison against the local reference
cd "$OUT"
: > compare.txt
for f in gate.tsv gate.json predictions.tsv predictions.json summary.txt summary-tie1p5.txt mechanism.txt diagnostics.json run.log; do
  if cmp -s "$f" "$S/local-reference/$f"; then echo "IDENTICAL $f" >> compare.txt; else echo "DIFFERENT $f" >> compare.txt; fi
done
for f in fig-bridge-reuse.png fig-bridge-writes.png fig-bridge-rq3.png; do
  if cmp -s "figures/$f" "$S/local-reference/figures/$f"; then echo "IDENTICAL figures/$f" >> compare.txt; else echo "DIFFERENT figures/$f (PNG bytes; check visually)" >> compare.txt; fi
done
sha256sum $(find . -type f ! -name SHA256SUMS | sort) > SHA256SUMS
log "compare: $(grep -c IDENTICAL compare.txt) identical, $(grep -c DIFFERENT compare.txt) different"
log "DONE"
