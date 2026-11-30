#!/bin/bash
# RPT-06 report figures on an ASU Sol CPU node (user rule: no compute on the Mac or the login node). No GPU.
# Account/partition/QoS are given on the sbatch command line (earliest test-only start).
#SBATCH -N 1
#SBATCH -c 2
#SBATCH --mem=8G
#SBATCH -t 00:20:00
#SBATCH -J rpt06-figures
set -euo pipefail
W=/scratch/<sol-user>/DIS_ML/figures-20261129
PYLIB=/scratch/<sol-user>/DIS_ML/cpu-replay-20261129/pylib
IMG=/packages/apps/simg/vllm-cu129-nightly-0426.sif
OUT=$W/out-$SLURM_JOB_ID
mkdir -p "$OUT"
export PYTHONDONTWRITEBYTECODE=1 MPLCONFIGDIR=$W/.mplconfig SOURCE_DATE_EPOCH=1764374400
log(){ echo "$(date -Iseconds) $*" | tee -a "$OUT/progress.log"; }
cd "$W"
log "node $(hostname) job $SLURM_JOB_ID cpus ${SLURM_CPUS_ON_NODE:-?}"
sha256sum -c INPUT-SHA256SUMS > "$OUT/input-check.txt" 2>&1 && log "input + script hashes OK" || { log "INPUT HASH MISMATCH"; cat "$OUT/input-check.txt"; exit 3; }
apptainer exec --bind /scratch/<sol-user>/DIS_ML "$IMG" env PYTHONPATH=$PYLIB python3 -B -s src/make_figures.py inputs "$OUT" > "$OUT/make_figures.log" 2>&1 \
  && log "figures done" || { log "FIGURE SCRIPT FAILED"; tail -20 "$OUT/make_figures.log"; exit 4; }
if command -v node >/dev/null 2>&1; then
  node src/validate_palette.js "#257de0,#f47230,#00b894" --mode light > "$OUT/palette-check.txt" 2>&1 || true
  node src/validate_palette.js "#257de0,#f47230,#6a4ce2,#ec4647" --mode light >> "$OUT/palette-check.txt" 2>&1 || true
  log "palette validator run (palette-check.txt)"
else
  log "palette validator not run: no node on this host"
fi
:
cd "$OUT" && sha256sum $(find . -type f ! -name SHA256SUMS ! -name progress.log | sort) > SHA256SUMS
log "DONE"
