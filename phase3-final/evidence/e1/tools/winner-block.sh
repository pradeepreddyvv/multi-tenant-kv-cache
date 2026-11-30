#!/usr/bin/env bash
# Stage C: apply the frozen rule to this tenant count's screening, then test the winner on held-out seeds if it is new.
set -uo pipefail
root=/scratch/<sol-user>/DIS_ML/scaling-all-20261126; n=$1
sel="$root/SELECTION-n$n.json"
python3 "$root/tools/select.py" "$root/results/screen-n$n-{p}-{s}-601-*" > "$sel" 2>&1 || { echo "selection failed" >> "$sel"; exit 5; }
w=$(python3 -c "import json;print(json.load(open('$sel'))['winner'])")
if [[ $w == equal || $w == v3 ]]; then echo "winner $w already in held-out matrix; nothing to run" >> "$sel"; exit 0; fi
pool=$((256/n)); b="$root/blocks/winner-n$n.txt"; : > "$b"
for sc in shift scan burst; do for s in 602 603 604; do echo "heldout $n $w $sc $s 1200 600 900 128 4096 $pool .5" >> "$b"; done; done
exec bash "$root/run-block.sh" "winner-n$n" "$b"
