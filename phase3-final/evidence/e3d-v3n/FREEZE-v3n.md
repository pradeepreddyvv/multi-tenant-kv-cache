# FREEZE: live v3n test at N=32 (frozen 2026-11-29, before any v3n live data)

Evidence set: tonight's supplementary tests (set 3). Synthetic random-token prefixes, same as the original N=32 study. Not LooGLE.

## Question
V3 never moved quotas at N=32 (measured: 0 quota changes in all 13 logged N=32 v3 runs). Diagnosis: V3 adds a fixed prior of 1/20 arrivals/s **per tenant**. At N=32 that is 1.6 arrivals/s in total against 0.5 req/s offered, so targets stay near equal and the 5% movement gate blocks every decision.
Candidate **v3n**: the same controller with a fixed **total** prior of 1/5 arrivals/s split equally (1/5/N per tenant; exactly 1/20 at N=4, so v3n = v3 at N=4). Everything else unchanged: floor 1/2, smoothing 0.3/0.7, 30 s interval, 20-arrival minimum, 5% movement gate, 10% step.
Live question: at N=32 shift, does v3n move quotas, and does it improve after-shift att@1s over v3 without harming any tenant?

## Code (repo copy `v3-prior-20261129/repo/`, deploy to `/scratch/<sol-user>/DIS_ML/v3n-20261129/repo/`)
- `diff -r` against the frozen N=32 repo changes only `policy/candidates.py` (new `v3n` branch, `v3` path untouched) and `scripts/live_adaptive.py` (`v3n` in argparse choices and in the candidate-controller tuple). New file: `tests/test_v3n.py`.
- sha256: candidates.py `c9ece842…f6476`, live_adaptive.py `72fae68d…d2473`, test_v3n.py `038961a2…8ed8ba`.
- Tests (measured locally, Python 3.11): 84/84 pass (80 existing + 4 new). The new tests show v3n == v3 exactly at N=4 (decisions, quotas, demand) on 24 streams. At N=8/16/32 they show all non-quota state is identical and every decision of each controller equals one reference V3 rule that differs only in the prior. A mutation (prior 1/4/N) fails 2 of the 4 tests.

## Design (block `blocks/v3n-n32.txt`, written by the coordinator, unchanged; sha256 `1eb7f7fd…a77f11`)
```
smoke 32 v3n shift 898 180 30 105 4 256 4 2 synthetic
heldout 32 {equal,v3,v3n} shift {851,852,853} 1200 600 900 128 4096 8 .5 synthetic   (9 rows, order rotated per seed)
```
- Parameters are identical to the earlier N=32 held-out shift runs (`heldout 32 * shift 602..604 1200 600 900 128 4096 8 .5`). Engine: Qwen2.5-32B BF16, max-num-seqs 4, gpu-util .92, LMCache CPU 128 GiB, 256-token chunks.
- Seeds 851-853 and 898 do not appear in any local result folder (checked). Seeds 811/823/839 (teammate study) and 801-803 (LooGLE) are not used. Coordinator: confirm on Sol before submitting.
- Same trace for every arm of a seed. Expected manifest `trace_sha256` (computed offline with the repo's `build_trace`; the same method reproduces the logged hashes for seeds 602-604):
  - 851 `23bc970d882c68ddf681a2c7d5da085ad739462bc875447f950142fbb54c5098` (596 requests)
  - 852 `8d8ce373dd2cc9cb8b35c69a12e8d16fa623fab35b4bb465d7949de2d2e7da7c` (614)
  - 853 `5358cc601700ffe2801e0a40630d1d1537912f5bd8caab556e08452e3b764bb6` (587)
  - smoke 898 `cc71becfefbcfbfbcc26b873c2ae17039e651499e9fb8b52b1c88e426c2c4b31` (346)

## Endpoints (definitions follow `rethink-20261126/collect.py`)
TTFT = `first_token_at_s - submitted_at_s` over `status == ok` rows; windows by `submitted_at_s`.
- **Primary:** after-shift att@1s, window [900, 1200) s, N=32: the % of requests with TTFT <= 1 s. Effect = mean over seeds 851-853 of the paired difference **v3n − v3** (in pts).
- Secondary: v3n − equal (same window); v3 − equal; after-shift median and p95 TTFT (nearest rank); after-shift reuse (`live-analysis.json` `phase_tenant.after_shift.ALL.reuse_fraction`); quota moves and GiB moved per run (`quota_updates.jsonl`); per-tenant att@1s harm of v3n vs equal.
- Exploratory only: before-shift att@1s [600, 900). Replay predicts most of v3n's useful movement happens before the shift (tenant A).

## Falsifiers (any one = hypothesis falsified)
- **F1** v3n makes no quota moves on the live runs (`quota_updates.jsonl` has only the initial line in all 3 v3n held-out runs).
- **F2** mean after-shift att@1s gain of v3n over v3 is < 1.0 pt.
- **F3** v3n harms any tenant by > 5 pts vs equal. Per-tenant att@1s is pooled over the 3 seeds in the full measured window [600, 1200) s, the FREEZE-32 convention, because per-tenant after-shift counts are 7-42 requests. After-shift per-tenant harm is reported but does not decide F3.

## Validity (any failure = run invalid, not a result)
All 10 rows complete with rc=0, 0 request errors and `valid: true`. `trace_sha256` is identical across arms per seed and equals the values above. Replaying each live v3n run from its own logs (`replay/replay_v3n.py`) reproduces its logged quota updates exactly. A mismatch means the controller in the job is not the one frozen here. Smoke row: completes; `quota_updates.jsonl` is expected to show >= 1 move (offline prediction: 3). This is checked after the run; it does not gate the block.

## Pre-run expectation (offline replay, whatever it shows; replayed, not measured)
- Replay fidelity: on all 42 logged v3 runs (N=4-32), replayed v3 reproduces the logged quotas after every window and all 69 logged quota changes exactly.
- On the logged N=32 held-out runs, v3n moves quotas 17-23 times per run (about 160-210 GiB moved per 1,200 s run); v3 moves 0 times. Predicted for 851/852/853: v3 0 moves; v3n 22/21/21 moves, 6/6/6 after the shift, about 190-197 GiB moved. Expect ±2-3 live, because window timing varies.
- **Movement is mostly noise at N=32.** Only 8.5% of the units v3n moves go to the designed hot tenant (A before 900 s, B after); uniform-random would give 3.2% (N=8: 45%; N=16: 21%). About 0.5 req/s over 32 tenants gives each tenant about 0.5 arrivals per 30 s window. The new prior (0.006/s per tenant) no longer damps that noise, so v3n reshuffles 1-2 units among cold tenants at most decisions.
- It lags the shift. Time-averaged quotas in [900, 1200) for 851-853: B (new hot) 4.5-5.0 units vs 4 equal; A (old hot) still holds 4.7-6.8. Before the shift, A averages 6.4-7.7.
- 9-13 cold tenants end below equal (minimum 3 units of an 8-prefix working set).
- **Prediction (hypothesis):** F1 not triggered; F2 likely triggered (expected v3n − v3 within about ±1 pt after the shift); F3 possible. Measured noise level: at N=32 shift seeds 602-604, v3 ran with exactly equal quotas and its after-shift att@1s differed from equal by 0.0/0.0/−1.2 pts. Its worst pooled full-window per-tenant difference was −4.2 pts. So a 1-pt effect and a 5-pt harm are both close to run-to-run noise with 3 seeds.

## Known limits
3 seeds; about 144-165 after-shift requests per run (1 request ≈ 0.6-0.7 pts); hot share 3/34 = 8.8%; synthetic workload; v3 is predicted to make 0 moves, so the v3 arm is effectively a second equal-quota arm. This is a pilot: a pass is "supported at pilot level", not a general performance claim.

## GPU budget
Measured on the earlier N=32 blocks: held-out runs 22.3-25.1 min (mean 22.7), smoke 4.0-4.5 min. 1 smoke + 9 held-out ≈ 3.5 A100-h (worst case about 3.9 h plus tests and startup). The runner skips a row if fewer than 1,500 s + 600 s margin remain: request **4:30:00**.

## Analysis (frozen commands, run after the block)
```
python3 -I replay/analyze_v3n_live.py out/live-v3n-analysis.json RESULTS/heldout-synthetic-n32-{equal,v3,v3n}-shift-85[123]-JOB
python3 -I replay/replay_v3n.py repo out/live-v3n-replay.json RESULTS/heldout-synthetic-n32-v3*-shift-85[123]-JOB RESULTS/smoke-synthetic-n32-v3n-shift-898-JOB
```
`analyze_v3n_live.py` was checked on the old N=32 data (seeds 602-604) with `shared` standing in for v3n. It reproduces the stored after-shift att@1s differences (4.17 / 6.62 / −2.42 pts).
