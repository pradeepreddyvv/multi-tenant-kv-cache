#!/bin/bash
#SBATCH -J rpt07-versions
#SBATCH -A grp_jzou22
#SBATCH -p htc
#SBATCH -q public
#SBATCH -c 2
#SBATCH --mem=8G
#SBATCH -t 00:20:00
#SBATCH -o /scratch/<sol-user>/DIS_ML/rpt07-20261129/slurm-%j.out
set -uo pipefail
W=/scratch/<sol-user>/DIS_ML/rpt07-20261129; O=$W/out-$SLURM_JOB_ID; mkdir -p $O; cd $W
IMG=/packages/apps/simg/vllm-cu129-nightly-0426.sif; D=/scratch/<sol-user>/DIS_ML
{ echo "job $SLURM_JOB_ID host $(hostname) date $(date -Is)"; echo "image $IMG sha256 $(sha256sum $IMG | cut -c1-64)"; } > $O/env.txt
apptainer exec $IMG python3 -I -c '
import importlib.metadata as md, platform
print("python", platform.python_version())
for p in ["vllm","lmcache","torch","transformers","flash_attn","flashinfer-python","triton","numpy"]:
    try: print(p, md.version(p))
    except Exception as e: print(p, "NOT_INSTALLED")
import torch
print("torch.version.cuda", torch.version.cuda); print("cudnn", torch.backends.cudnn.version())
' >> $O/env.txt 2>$O/env.err
# Versions and cache policy actually logged by every run (E1 + E3), counted per distinct string
grep -rhoE "LMCache initialized for role KVConnectorRole.WORKER with version [^ ,]+, vllm version [^ ]+" --include=run.log $D/phase3-20261125 $D/scaling-all-20261126 $D/scaling-n32-20261126 $D/loogle-20261129 $D/v3n-20261129 $D/algorithm-suite-20261121 $D/tenant-scaling-20261121 2>/dev/null | sort | uniq -c > $O/logged-versions.txt
grep -rhoE "'cache_policy': '[A-Za-z0-9_]+'" --include=run.log $D/phase3-20261125 $D/scaling-all-20261126 $D/scaling-n32-20261126 $D/loogle-20261129 $D/v3n-20261129 2>/dev/null | sort | uniq -c > $O/logged-cache-policy.txt
for x in phase3-20261125 scaling-all-20261126 scaling-n32-20261126 loogle-20261129 v3n-20261129; do echo "$x $(grep -rlE 'engine \(v' --include=run.log $D/$x 2>/dev/null | wc -l) run.logs"; done > $O/logged-counts.txt
apptainer exec --bind $D $IMG python3 -I $W/occ600.py $O/occupancy-at-warmup.tsv $D/phase3-20261125 $D/scaling-all-20261126 $D/scaling-n32-20261126 $D/loogle-20261129 $D/v3n-20261129 > $O/occ.stdout.txt 2>&1
sha256sum $W/occ600.py $W/job.sh > $O/INPUT-SHA256SUMS; (cd $O && sha256sum *.txt *.tsv > OUT-SHA256SUMS)
echo done
