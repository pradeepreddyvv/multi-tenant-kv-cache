# Progress report: v3prior session (v3n controller check)

Written 2026-11-29 17:07 MST. Work folder: `.local-work/v3-prior-20261129/`.
Labels: [M] measured, [I] inferred, [H] hypothesis. "Replayed" = controller logic re-run offline on logged arrivals; it is not a cache or latency measurement.

## 1. Role
- Asked by the coordinator session (launch prompt + `loogle-20261129/launch/SHARED-BRIEF.md`), on the user's behalf.
- Original assignment: offline check (no GPU) of one V3 controller change, "v3n". Implement it as a new policy, prove it equals v3 at N=4, replay logged N=8/16/32 runs through v3 and v3n, propose (not run) a live N=32 mini-matrix, write a go/no-go.
- Scope rules: frozen repos read-only, work only in my folder, no git, no Sol submission.

## 2. Timeline (2026-11-29, MST, from file mtimes and `date`)
- ~03:30: read the shared brief and frozen code (`scaling-n32-20261126/repo/policy/candidates.py`); confirmed from logs that V3 made 0 quota changes in all 13 N=32 runs.
- ~03:40: copied the frozen repo to `repo/`; baseline suite 80/80 OK.
- 03:46: implemented `v3n` (`policy/candidates.py`, `scripts/live_adaptive.py`).
- 03:46: coordinator ADDENDUM-3 (offline only, never use seeds 811-813, future seeds 851-853).
- 03:47: wrote `tests/test_v3n.py`; 4/4 pass; mutation check; full suite 84/84.
- 03:47: coordinator ADDENDUM-4 (user decision: run the live v3n test tonight; coordinator wrote the block file). Byte-copied it to `blocks/v3n-n32.txt`.
- 03:50-03:52: replay of all 42 logged v3 runs, verification, seed-specific predictions, noise analysis, `REPLAY-REPORT.md`.
- 03:53: `FREEZE-v3n.md` and final `STATUS.md` (GO as falsification test).
- 17:07: this report. I have since seen (read-only) that the coordinator ran the block on Sol (see section 6); I did not analyze those results.

## 3. Results produced
- [M] V3 never moved quotas at N=32: `quota_updates.jsonl` has only the init line in all 13 N=32 v3 runs (`sol-recovery-20261125/scaling-n32-20261126/results/*-v3-*`).
- [M] `v3n` implemented; `diff -r` vs frozen repo = 2 changed files + 1 new test file (`v3-prior-20261129/repo/`).
- [M] Test suite 84/84 OK locally (Python 3.11). A deliberately wrong prior (1/4/N) fails 2 of the 4 new tests (`repo/tests/test_v3n.py`). Sol jobs also logged 84/84 OK (`overnight-20261129/v3n-20261129-run-*/tests-*.log`).
- [M] Replay fidelity: 42/42 logged v3 runs (N=4-32) reproduced exactly. Quotas match after every window; 69/69 logged quota changes match (`out/replay.json`, `REPLAY-REPORT.md` §1).
- [M, replayed] v3n moves quotas at N=32: 17-23 moves and 158-207 GiB moved per held-out run, vs 0 for v3 (`REPLAY-REPORT.md` §2).
- [M, replayed] At N=32 only 8.5% of v3n's moved units go to the designed hot tenant; uniform-random would give 3.2% (N=8: 45%, N=16: 21%) (`out/signal_share.json`).
- [M, replayed] v3n lags the shift: new hot tenant B averages 4.6-5.6 units in [900,1200) vs 4 equal, while old hot A keeps 4.7-6.8 units (`REPLAY-REPORT.md` §3).
- [I] Cause: at 0.5 req/s and 32 tenants, each tenant sees about 0.5 arrivals per 30 s window. The new prior (0.006/s per tenant) no longer damps that Poisson noise.
- [M] The trace builder reproduces the logged `trace_sha256` for seeds 602-604. Expected hashes for 851-853 and 898 are in `FREEZE-v3n.md`.
- [I] Predicted live moves for 851/852/853: v3 0, v3n 22/21/21; accurate to about ±2 moves when checked on 602-604 (`out/predict-*.json`).
- [M] Noise level from old N=32 shift runs, where v3 ran with exactly equal quotas: after-shift att@1s differed from equal by 0.0/0.0/−1.2 pts; worst pooled full-window per-tenant difference −4.2 pts (`rethink-20261126/all-runs.json`).
- [M] N=32 run durations: held-out 22.3-25.1 min, smoke 4.0-4.5 min. Estimated ≈3.5 A100-h for the block (`scaling-n32-20261126/progress-*.log`).
- [M] Frozen analysis script `replay/analyze_v3n_live.py`. On old data (with `shared` standing in for v3n) it reproduces the stored after-shift differences 4.17/6.62/−2.42 pts.
- [H] Pre-registered prediction: live v3n will move quotas (F1 not triggered) but will likely not beat v3 by ≥1 pt after the shift (F2 triggered); F3 (harm >5 pts) possible (`FREEZE-v3n.md`).

## 4. Decisions taken
User / coordinator decisions:
- ADDENDUM-3: offline replay only; never use seeds 811/823/839 (teammate study) or 811-813; future live seeds 851-853.
- ADDENDUM-4 (user): run the live v3n test tonight; the coordinator owns the block (smoke 898 + equal/v3/v3n × 851-853, rotated) and the runner. This superseded the "no live run" rule and my own proposal of seeds 811-813.

My judgment calls:
- Implemented v3n as a separate branch so `v3` code is untouched. The tests check both controllers against one independent reference rule, which proves the prior is the only difference.
- Replayed every logged v3 run (42), not just the 27 held-out N=8/16/32 runs. N=32 runs have 0 moves, so they cannot positively verify the replay; the N=4/8/16 runs with moves can.
- F3 harm is judged on the full window [600,1200) pooled over seeds, following FREEZE-32. Reason: under identical quotas the after-shift window already flags 2 tenants >5 pts by noise alone.
- Recommended GO only as a falsification test, stating up front that F2 will likely trigger. Reason: the replay shows movement (necessary) but mostly noise-chasing (not sufficient).
- Byte-copied the coordinator's block file rather than writing my own, as instructed.

## 5. Direction changes
- Proposal → live run: originally "propose, do not run"; ADDENDUM-4 made it a live run tonight.
- Seeds: 811-813 dropped (collision with the teammate's study seeds 811/823/839) → 851-853.
- Block format: my planned 13-column block with a `synthetic` column became the coordinator's file, which uses the same format.
- Dropped: nothing substantive. A better future controller that handles demand sparsity at large N is noted as an idea only, not implemented.

## 6. Open items, blockers, risks (before Dec 5)
- Live block status (read-only look at `sol-recovery-20261125/overnight-20261129/v3n-20261129-run-20261129T105841Z/`; not analyzed by me):
  - Job 2681787: smoke OK. OK runs: equal 851, v3 851, v3n 851, v3 852, v3n 852. Failed (rc=1): equal 852, v3n 853. The block then aborted on two consecutive failures.
  - Retry job 2682971 (equal 852) and fill job 2684011: equal 853 rc=1, v3 853 started.
  - A `CANCELLED-fill-2684010-2684011.txt` file exists.
  - Result dirs exist for all 9 cells across jobs, but I have not verified which completed cleanly.
- To do: confirm which runs are valid (status completed, 0 errors). Then run the two FREEZE analysis commands, including the replay check on the live v3n runs, and report the verdict exactly as the script prints it. If seed 853 is incomplete, say so; do not substitute seeds.
- Risk: the 1-pt and 5-pt thresholds sit near measured run-to-run noise with 3 seeds; any outcome is pilot-level.
- Risk: failures (rc=1) at N=32 need a cause before rerunning; I have not looked at their logs.
- Pre-existing: `tests/test_candidates.py` only passes under `discover` (it depends on another module setting `sys.path`).

## 7. Honest view
Can claim:
- V3 is inert at N=32 in the original study [M]. So "V3 ties equal at N=32" means "V3 was equal quotas" there, not that adaptation was tested.
- The cause is the per-tenant prior scaling with N [M, replayed + code].
- A total-prior fix (v3n) makes the controller move at N=32 [M, replayed]. But at N=32 most movement follows noise rather than the shifted demand, and it lags the shift by most of the measured window [M, replayed].

Cannot claim (yet):
- Any latency or att@1s benefit from v3n. Replay measures only controller decisions.
- Any live result before the coordinator's runs are validated and analyzed with the frozen script.
- Even a pass on 3 seeds would be pilot-level only.

My expectation [H]: the live result will show v3n moving quotas without a ≥1 pt after-shift gain. The better report framing is "adaptive quotas need demand signals that stay informative as N grows". v3n is a diagnosed future-work candidate, not a fix.
