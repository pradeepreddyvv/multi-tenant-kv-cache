#!/usr/bin/env bash
# Usage (inside an allocation): run-block.sh NAME BLOCKFILE
set -uo pipefail
root=/scratch/<sol-user>/DIS_ML/scaling-all-20261126
name=$1; block=$2; J=$SLURM_JOB_ID
cd "$root/repo"
export HF_HOME=/scratch/<sol-user>/DIS_ML/huggingface XDG_CACHE_HOME=/scratch/<sol-user>/DIS_ML/cache
export GPU_IMAGE=/packages/apps/simg/vllm-cu129-nightly-0426.sif PYTHONPATH="$PWD/scripts:$PWD"
log="$root/progress-$name-$J.log"; status="$root/status-$name-$J.tsv"
say(){ echo "$(date -Iseconds) $*" >> "$log"; }
finish(){ say "BLOCK_FINISHED $name"; tar -czf "$root/evidence-$name-$J.tar.gz" -C "$root" repo tools blocks FREEZE.md "progress-$name-$J.log" "status-$name-$J.tsv" $(cd "$root" && ls -d results/*-"$J" 2>/dev/null) 2>/dev/null || true; }
trap finish EXIT
mkdir -p "$root/results"; touch "$status"
say "node $(hostname) gpu $(nvidia-smi --query-gpu=name --format=csv,noheader | head -1) block $block"
apptainer exec --bind "$root" "$GPU_IMAGE" python3 -m unittest discover -s tests -q > "$root/tests-$name-$J.log" 2>&1 || { say "TESTS_FAILED"; exit 3; }
say "tests ok"
model=(--model Qwen/Qwen2.5-32B-Instruct --revision 5ede1c97bbab6ce5cda5812749b4c0bdf79b18dd --max-num-seqs 4 --gpu-utilization .92)
start=$(date +%s); limit=$((9*3600+20*60)); fails=0
while read -r label tenants policy scenario seed duration warmup shift cap prefix pool rate; do
  [[ -z ${label:-} || $label == \#* ]] && continue
  need=$(( duration < 600 ? 480 : 1500 ))
  if (( $(date +%s) - start + need > limit )); then say "DEADLINE_SKIP $label $tenants $policy $scenario $seed"; printf '%s\t%s\t%s\t%s\t%s\tSKIPPED\n' "$label" "$tenants" "$policy" "$scenario" "$seed" >> "$status"; continue; fi
  out="$root/results/${label}-n${tenants}-${policy}-${scenario}-${seed}-$J"
  export LIVE_CAPACITY_GIB=$cap DIS_ML_RESULT_DIR=$out
  say "start $label n$tenants $policy $scenario $seed"; rc=0
  bash scripts/run_live.sh "${model[@]}" --tenant-count "$tenants" --policy "$policy" --scenario "$scenario" --seed "$seed" --duration "$duration" --warmup "$warmup" --shift "$shift" --budget-gib "$cap" --prefix-tokens "$prefix" --prefix-pool "$pool" --rate "$rate" < /dev/null || rc=$?
  if [[ $rc == 0 ]]; then python3 scripts/analyze_live.py "$out" > "$out/analysis.stdout.json" 2>&1 || rc=$?; fi
  say "end $label n$tenants $policy $scenario $seed rc=$rc"
  printf '%s\t%s\t%s\t%s\t%s\t%s\n' "$label" "$tenants" "$policy" "$scenario" "$seed" "$rc" >> "$status"
  if [[ $rc != 0 ]]; then fails=$((fails+1)); (( fails >= 2 )) && { say "ABORT two consecutive failures"; exit 4; }; else fails=0; fi
done < "$block"
