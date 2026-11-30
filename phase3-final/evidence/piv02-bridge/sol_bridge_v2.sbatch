#!/bin/bash
# PIV-02 bridge replay v2 on ASU Sol CPU: all E3-B runs that pass validation (18/18 after the fill-in), per FREEZE-bridge.md
# ("the 7 fill-in cells are added only if they pass validation"). Same frozen code as the reproduced v1.
#SBATCH -N 1
#SBATCH -c 1
#SBATCH --mem=6G
#SBATCH -t 00:15:00
#SBATCH -J cpu-bridge-v2
set -euo pipefail
S=/scratch/<sol-user>/DIS_ML/cpu-replay-20261129
B=$S/ws2/loogle-20261129/workload/bridge
IMG=/packages/apps/simg/vllm-cu129-nightly-0426.sif
OUT=$S/sol-output-v2-$SLURM_JOB_ID
mkdir -p "$OUT"
export S3FIFO_SRC=$S/ws/mooncake-replay-20261129/src/s3fifo.py PYTHONDONTWRITEBYTECODE=1
py(){ apptainer exec --bind /scratch/<sol-user>/DIS_ML "$IMG" python3 "$@"; }
log(){ echo "$(date -Iseconds) $*" | tee -a "$OUT/progress.log"; }
cd "$B"
log "node $(hostname) job $SLURM_JOB_ID python $(py -c 'import sys;print(sys.version.split()[0])')"
sha256sum -c freeze-hashes-A2.txt > "$OUT/freeze-check.txt" 2>&1 && log "freeze hashes OK" || { log "FREEZE HASH MISMATCH"; exit 3; }
log "validation input sha256 $(sha256sum ../../../sol-recovery-20261125/overnight-20261129/VALIDATION-all.tsv | cut -c1-16)"
py -I -B test_bridge_sim.py -v > "$OUT/tests.log" 2>&1 && log "unit tests OK ($(grep -c ' ok$' "$OUT/tests.log") passed)" || { log "TESTS FAILED"; exit 4; }
py -I -B run_bridge.py > run.log 2>&1 && log "run_bridge done: $(grep '^GATE ' run.log | cut -c1-200)"
grep -q 'GATE FAILED' run.log && log "GATE FAILED: no Phase 2 policy claims" || true
py -I -B summarize_bridge.py > "$OUT/summarize.log" 2>&1 && log "summaries done"
py -I -B diagnose_bridge.py > "$OUT/diagnose.log" 2>&1 && log "diagnostics done"
PYTHONPATH=$S/pylib py -B -s plot_bridge.py > "$OUT/plot.log" 2>&1 && log "figures done"
cp gate.tsv gate.json predictions.tsv predictions.json summary.txt summary-tie1p5.txt mechanism.txt diagnostics.json run.log "$OUT/" 2>/dev/null || true
[ -d figures ] && cp -r figures "$OUT/figures"
cd "$OUT" && sha256sum $(find . -type f ! -name SHA256SUMS | sort) > SHA256SUMS
log "DONE"
