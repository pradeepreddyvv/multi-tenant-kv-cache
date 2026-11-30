#!/bin/bash
# Reproduce E3-C (Mooncake replay) and PIV-01 (S3-FIFO) on ASU Sol CPU, following the mooncake-replay worker's spec;
# compare with its reference manifest via its repro_check.py. Main results first, exploratory tenant runs last.
#SBATCH -N 1
#SBATCH -c 1
#SBATCH --mem=4G
#SBATCH -t 00:15:00
#SBATCH -J cpu-mooncake-repro
set -uo pipefail
S=/scratch/<sol-user>/DIS_ML/cpu-replay-20261129
M=$S/ws/mooncake-replay-20261129
OUT=$S/sol-output-mooncake-$SLURM_JOB_ID
mkdir -p "$OUT"
export PYTHONDONTWRITEBYTECODE=1
log(){ echo "$(date -Iseconds) $*" | tee -a "$OUT/progress.log"; }
cd "$M"
P=".venv/bin/python -I -B"; T=data-raw/mooncake-repo/FAST25-release/traces
log "node $(hostname) job $SLURM_JOB_ID versions $($P -c 'import sys,numpy;print(sys.version.split()[0], "numpy", numpy.__version__)' 2>&1) matplotlib $(PYTHONPATH=$S/pylib .venv/bin/python -B -s -c 'import matplotlib;print(matplotlib.__version__)' 2>&1)"
mkdir -p results figures
for t in test_mcsim test_s3fifo test_tenantsim; do $P tests/$t.py > "$OUT/$t.log" 2>&1; log "$t rc=$? $(grep -E '^(Ran|OK|FAILED)' "$OUT/$t.log" | tr '\n' ' ')"; done
$P src/validate_blocks.py $T/conversation_trace.jsonl $T/toolagent_trace.jsonl > "$OUT/validate_blocks.log" 2>&1; log "validate_blocks rc=$?"
$P src/profile_trace.py $T/conversation_trace.jsonl conversation results/profile-conversation.json > "$OUT/profile.log" 2>&1
$P src/profile_trace.py $T/toolagent_trace.jsonl toolagent results/profile-toolagent.json >> "$OUT/profile.log" 2>&1
$P src/tree_profile.py $T/conversation_trace.jsonl $T/toolagent_trace.jsonl > results/tree-profile.txt 2>> "$OUT/profile.log"; log "profiles done"
./src/run_matrix.sh > results/run_matrix.log 2>&1; log "run_matrix rc=$?"
./src/run_piv01.sh > results/run_piv01.log 2>&1; log "run_piv01 rc=$?"
PYTHONPATH=$S/pylib .venv/bin/python -B -s src/analyze_piv01.py > "$OUT/analyze_piv01.log" 2>&1; log "analyze_piv01 rc=$?"
# pass 1: E3-C tables with the LOCAL tenants.jsonl (so the main results exist even if the tenant runs time out)
cp "$S/mooncake-local-ref/tenants.jsonl" results/tenants.jsonl
PYTHONPATH=$S/pylib .venv/bin/python -B -s src/analyze.py > "$OUT/analyze-pass1.log" 2>&1; log "analyze pass1 rc=$?"
$P src/repro_check.py check results/repro-manifest.json . > "$OUT/check-pass1.txt" 2>&1; log "check pass1: $(tail -1 "$OUT/check-pass1.txt")"
# pass 2: reproduce the exploratory tenant runs too
$P src/run_tenants.py $T results/tenants.jsonl > results/run_tenants.log 2>&1; log "run_tenants rc=$?"
PYTHONPATH=$S/pylib .venv/bin/python -B -s src/analyze.py > "$OUT/analyze-pass2.log" 2>&1; log "analyze pass2 rc=$?"
$P src/repro_check.py check results/repro-manifest.json . > "$OUT/check-final.txt" 2>&1; log "check final: $(tail -1 "$OUT/check-final.txt")"
cp -r results figures "$OUT/" && cd "$OUT" && sha256sum $(find . -type f ! -name SHA256SUMS | sort) > SHA256SUMS
log "DONE"
