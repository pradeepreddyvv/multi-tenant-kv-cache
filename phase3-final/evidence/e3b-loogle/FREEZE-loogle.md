# FREEZE: LooGLE-derived controlled workload, N = 4 (written 2026-11-29 about 03:55 MST, before any LooGLE GPU run)

Pre-registered plan for tonight's real-document check. It follows the team plan (`.local-work/overnight-plan-20261129/overnight-test-plan.md`, sections A and B) and Addenda 1–3; where they are stricter, they win. Written before any agreement, smoke, pilot or matrix data existed. No LooGLE job had been submitted when this was written (the coordinator confirms this on Sol before the first submission and records the time here).

## 1. What this is and is not
- **Name:** "LooGLE-derived controlled workload". It is not "the LooGLE benchmark", not a LooGLE accuracy evaluation and not FairCache's workload. FairCache is related work only.
- **What is real:** only the prompt content: 4,096-token windows of LooGLE documents plus real LooGLE questions as suffixes.
- **What is still synthetic:** arrivals (Poisson, 0.5 req/s), tenant weights (hot tenant 3×), tenant↔document mapping, the demand shift at 900 s and the scan pattern. Tenants are constructed, not users.
- **Three evidence sets, kept separate everywhere:**
  1. the original 225-run synthetic study;
  2. the teammate's nine-run held-out study (seeds 811/823/839, N=4 shift);
  3. tonight's supplementary tests (this file).

  Nothing here changes sets 1 or 2.
- **The suggested report sentence:** "We first isolated cache-policy behavior using controlled synthetic prefixes, then tested whether the findings persisted with prefixes derived from real documents."

## 2. Fixed inputs (all hashes are checked on Sol before the first job)
| Item | Value |
|---|---|
| Code | `workload/repo/` = frozen `scaling-n32-20261126/repo` + workload flags only (`--workload loogle --corpus PATH`). Policies, metrics, timing and server code are unchanged. 59 files listed in `workload/REPO-SHA256SUMS`. Changed files: `scripts/live_common.py` → `000a692d…`, `scripts/live_adaptive.py` → `c99119ec…` |
| Corpus | `repo/data/loogle-qwen25-4096.json`, SHA256 `eaa54653e0b78c1d7ff450c3769a1d1b978afa45ae1fbf87f6b2fa1e24737145`. Built from `bigai-nlco/LooGLE` @ `4b50b4cb9333b48b3f7ddfd307c1d13369be5d1e` (CC BY-SA 4.0), Qwen2.5-32B tokenizer @ `5ede1c97…`. Rules are in `workload/DATASET-CARD.md` |
| Traces | One trace per (scenario, seed), the same for every policy. Expected `trace_sha256` per cell in `workload/trace-hashes.tsv` (e.g. shift-801 `bc9681ee…`, scan-801 `21ed6d3a…`, pilot shift-899 `7ebc83b8…`). Any mismatch with a run's manifest makes that run invalid |
| Model | Qwen/Qwen2.5-32B-Instruct rev `5ede1c97bbab6ce5cda5812749b4c0bdf79b18dd`, BF16, enforce_eager, native prefix caching off, one A100-SXM4 80 GB |
| Engine | `--max-num-seqs 4 --gpu-utilization .92`, max_model_len 4,352, LMCacheConnectorV1, 256-token chunks, image `/packages/apps/simg/vllm-cu129-nightly-0426.sif`, `HF_HUB_OFFLINE=1`, `PYTHONHASHSEED=0` |
| Cache | 128 GiB LMCache CPU tier (`LIVE_CAPACITY_GIB=128`). KV is 256 KiB/token, so one 4,096-token prefix is 1 GiB |
| Workload | N=4, prefix pool 64/tenant (256 distinct reusable prefixes = 4,096 distinct chunks = 256 GiB = 2× cache, verified on token chunks), 4,096-token prefix + real question suffix (≤ 200 tokens, median 21), 32 output tokens, 0.5 req/s, 1,200 s, warm-up 600 s, shift at 900 s. Scan tenant D uses one-time scan windows from 121 other documents, never recycled (worst cell needs 332 of 783) |
| Endpoint code | `agreement/endpoints_loogle.py` (this folder; SHA256 in `STATUS.md`). Validated before any LooGLE data by reproducing the published synthetic N=4 numbers |
| Agreement code | `agreement/output_agreement.py`, `agreement/agreement.sbatch`, `agreement/test_output_agreement.py`. Deployed read-only at `$ROOT/agreement/`; corpus at `$ROOT/repo/data/loogle-qwen25-4096.json`; all outputs under `$ROOT/agreement-results/` |

## 3. Seeds
- **Matrix seeds:** held-out 801, 802, 803. **Smoke/pilot seed:** 899.
- **Checked unused (measured, 2026-11-29):**
  - `rethink-20261126/all-runs.json` (225 runs) has seeds {11, 29, 47, 601–606}.
  - Every `manifest.json` under `sol-recovery-20261125/` has seeds {11, 22, 29, 47, 501, 502, 601–606, 701}.
  - The older Desktop results have no 8xx seed.
  - The teammate's study used 811, 823 and 839; these are never reused here.
  - The workload worker independently checked every `manifest.json` under `.local-work`.
  - The coordinator re-checks Sol job history before submitting.
- **No selection step.** equal, shared and V3 are all fixed in advance. Nothing is tuned and nothing is chosen on these seeds; 899 is used only for the timing/pressure pilot and never enters any comparison.

## 4. Gates, in order (each must pass before the next starts)
- **G0. Unit tests (each job runs them first).**
  - workload repo: `python3 -m unittest discover -s tests` (89 tests passed locally);
  - agreement: `test_output_agreement.py` (24 tests passed locally).
- **G1. Output agreement** (`agreement.sbatch`, one A100, ≤ 1:30). See section 6.
  - If a cache-specific divergence remains unexplained, automatic promotion to the matrix stops. The coordinator decides, and the decision is recorded.
- **G2. Smoke + pilot** (`blocks/loogle-pilot.txt`, one A100, `-t 01:00:00`). Pass criteria are in section 5. Pilot results are not part of the matrix.
- **G3. Matrix:** 18 runs in 3 jobs, one per seed (`blocks/loogle-matrix-801/802/803.txt`).
  - Policy order is rotated across seeds, exactly as in `workload/blocks/loogle-heldout-n4.txt`.
  - At most two A100 jobs run at once.

G1 and G2 do not depend on each other and may run at the same time on two GPUs. G3 waits for both.

## 5. Smoke and pilot pass criteria (stated before running)
**Smoke:** `smoke 4 equal scan 899 300 100 200 128 4096 64 .5`. It exercises the scan-unit code path.
- **Pass:** the run completes; `analyze_live.py` reports valid with 0 problems and 0 request errors; `check_request_attribution.py` reports Valid; and the manifest's `trace_sha256` equals a fresh local `build_trace(..., workload='loogle')` for the same arguments.

**Pilot:** `pilot 4 equal shift 899 1200 600 900 128 4096 64 .5`. It must meet **all** of the following:
- **P1. Validity:** as for smoke, and `trace_sha256` = `7ebc83b86e41929fee49a7a5c90596e7ae06e464ea431d914fc450c469997bcf`.
- **P2. Runtime:** wall time from "start" to "end" in the block progress log is ≤ 26 min.
  - Historical synthetic runs took about 23 min.
  - If it is above 26 min, the 3-job split below no longer fits, and the job split is revised before G3 (for example 6 jobs of 3 runs). This changes no settings.
- **P3. Cache pressure:**
  - peak retained bytes in `occupancy.jsonl` ≥ 0.95 × 128 GiB, and first reached before 600 s (synthetic N=4 runs reached 95% at 390–490 s, measured);
  - evicted bytes > 0, where evicted = Σ LMCache "Stored" bytes − retained bytes at the end (`endpoints_loogle.evictions`).
- **P4. Hit and miss latency similar to the synthetic study:** in [900, 1200),
  - the median TTFT of `hit` requests is within 0.10–0.35 s;
  - the median TTFT of `miss` requests is within 1.0–2.6 s.
  - Reference (measured): equal-policy synthetic runs had hit 0.18–0.20 s and miss 1.30–1.73 s (N=4 burst and N=8 shift, seeds 602–604; the N=4 shift engine logs are not stored locally).
  - Hit/miss is as classified by the frozen `check_request_attribution.classify`.
- **P5. Mixture:** at least 20% of after-shift requests are hits and at least 20% are misses. Otherwise the cache is not under realistic pressure.

If any criterion fails, the matrix is not started. The failure is recorded and the scope revised; the 18-run matrix never silently changes. P4/P5 failures are reported as findings about the workload, not tuned away.

## 6. Output agreement (gate G1): design and what counts
- **The corpus is mandatory.** If `$ROOT/repo/data/loogle-qwen25-4096.json` is absent, the job prints `CORPUS_MISSING` and exits non-zero; there is no fallback. Random-token prompts run only with the explicit `--diagnostic-synthetic` flag (`DIAGNOSTIC_SYNTHETIC=1` in the sbatch). Such runs are labelled `diagnostic-synthetic` and written to their own directory, and `analyze` marks them as not a LooGLE agreement result.
- **Cache size differs from the study (stated deviation):**
  - The agreement job uses a **32 GiB** LMCache CPU tier (`AGREE_CPU_GIB`), not the study's 128 GiB.
  - Why 32 GiB: it holds all 20 prompts (about 21 GiB) between the cold and warm passes, and 36 one-token filler prompts per filler pass (36 GiB) are enough to force eviction quickly.
  - Capacity decides only which chunks stay resident. It does not change the KV values stored, the retrieval path or the engine settings.
  - The conclusion therefore applies to the served-from-CPU path, not to the 128 GiB eviction pattern of the performance runs.
  - Every other engine setting matches the study, except max_num_seqs = 1 for the sequential schedule.
- **Prompts:** 20 deterministic LooGLE-derived prompts.
  - Each is a reusable 4,096-token window plus a real question from the same document whose evidence lies inside the window (`evidence_in_window = true`).
  - They are a seeded sample (seed 20261129) of units with distinct first chunks.
  - The selected unit/question IDs are printed by `output_agreement.py plan` and stored in `run.json`.
- **Decoding:** greedy, `ignore_eos`, 128 tokens generated. Agreement is judged at 32 (the study's output length) and at 128 tokens.
- **Schedules:** identical prompts, order and offsets in every condition.
  - `seq`: one request at a time, max_num_seqs = 1.
  - `grp`: groups of 4 submitted together, max_num_seqs = 4.
  - `stg`: fixed 2 s offsets, max_num_seqs = 4; this mixes prefill and decode the way the study did.
- **Conditions per schedule:**
  - cache off ×2 (repeat);
  - LMCache cold;
  - warm;
  - after forced eviction (fillers past capacity) = recompute + refill;
  - warm again after the refill.
- **Checks:**
  - Every intended hit, miss and eviction is checked with the frozen `classify`.
  - Cache-off runs must have no LMCache log lines.
  - Fillers never share a 256-token chunk with a test prompt.
- **Reported per condition and schedule:**
  - exact-sequence agreement (x/20);
  - the affected prompts and the first differing positions;
  - the top-2 logprob margin at the first differing position;
  - which requests overlapped in time;
  - TTFT per condition.
- **Interpretation rules (fixed now):**
  - A divergence that also appears cache-off vs cache-off at the same schedule, or cache-off across schedules (batch shape), is consistent with BF16 execution nondeterminism. It is not by itself a caching bug.
  - A divergence seen only with the cache (the cache-off repeat is identical) is labelled **cache-specific**, with its margin and overlap facts. The coordinator then decides on G3.
  - Agreement is never reported as answer accuracy. No answer is scored tonight.

## 7. Endpoints (`endpoints_loogle.py`; identical for every method)
**Validity:**
- A run counts only if `analyze_live` reports valid with 0 problems and 0 request errors, and its `trace_sha256` equals the cell's expected hash.
- Failed runs are listed, never silently replaced.
- **Retry rule (team plan):** only a documented infrastructure failure, under identical settings, at most once per cell, keeping the original attempt. Never retry to improve a result.

**Primary:** attainment at 1 s TTFT in the after-shift window [900, 1200), per run.
- Each policy is paired against equal on the same seed and trace.
- Reported as the mean difference in points plus wins/losses/ties out of 3. A tie is an exactly equal attainment.
- Scan uses the same window, as before.

**Secondary (all methods, all reported):**
- **Windows:** before-shift [600, 900), full [600, 1200) and after-shift; attainment at 0.5/1/1.5/2/3 s.
- **TTFT:** median, and nearest-rank p95 (labelled small-sample below 100 requests).
- **TPOT:** (finish − first token)/(output tokens − 1) per request; median per run, averaged over seeds. This estimator reproduces `tpot-and-joint-sla.csv`.
- **Joint SLA:** share of requests with TTFT ≤ 2 s and TPOT ≤ 100 ms.
- **Reuse:** retrieved tokens / eligible prefix tokens, before and after the shift.
- **Hit/miss:** counts and median TTFT.
- **Occupancy:** peak and after-shift mean.
- **Evictions:** total = stored − retained at end, split into the quota-enforced part (from `quota-final.json`) and the LMCache capacity (LRU) part; per tenant.
- **Controller overhead:**
  - accepted quota updates;
  - the logged controller CPU time, which times the hypothetical V1 controller and is identical across policies, so it is labelled as such;
  - V3 `decide()` CPU time, from an offline replay on the recorded arrivals and decision times (the live runner does not time V3; this is stated);
  - equal and shared have no controller.

**Per-tenant harm/gain:**
- Attainment at 1 s per tenant over the full window [600, 1200), pooled over the 3 seeds, vs equal.
- Harmed = more than 5 points worse; gained = more than 5 points better.
- Sample counts are reported with every tenant.

**Validation of the endpoint code (measured, before LooGLE data):** on the saved synthetic N=4 runs it reproduces the published values exactly:

| Scenario | Seeds | equal / v3 / shared att@1s | Wins vs equal | TPOT (ms) | Joint SLA (%) |
|---|---|---|---|---|---|
| shift | 602–606 | 41.5 / 40.9 / 44.6 | shared 5/5, v3 2/5 | 47.2 / 47.5 / 47.0 | 66.5 / 66.1 / 69.2 |
| scan | 602–604 | 22.4 / 23.7 / 11.2 | shared 0/3, v3 2/3 | 69.4 / 53.2 / 80.3 | 49.1 / 53.1 / 36.9 |

Harm (602–604): shared 1/4 on shift and 3/4 on scan; v3 1/4 and 0/4.

## 8. Pre-registered predictions (hypotheses), reasons and falsifiers
Synthetic N=4 reference, seeds 602–604 (measured):

| Scenario | equal | v3 | shared |
|---|---|---|---|
| shift | 41.2 | 40.1 (−1.0, 1W/2L) | 44.1 (+2.9, 3/3 wins) |
| scan | 22.4 | 23.7 (+1.4, 2W/0L/1T) | 11.2 (−11.2, 0/3 wins) |

The shared harm count under scan was 3/4.

The first-principles basis for expecting the ranking to persist:
- LMCache keys chunks by token-prefix hash and stores 256 KiB/token whatever the token values.
- Prefill cost for 4,096 tokens hardly depends on content.
- The arrival process, tenants, shift and scan are unchanged.

So cache mechanics depend on prefix bytes and the reuse pattern, not on token content. The known difference is real popularity skew inside tenants: uniform sampling over LooGLE QA pairs gives 39–49 effective units of 64 (Gini 0.30–0.39), against uniform in the synthetic study (measured, DATASET-CARD).

- **H1. Shift: shared ≥ equal.** Shared mean difference > 0 with ≥ 2/3 wins.
  - *Reason:* after the shift, hot tenant B needs more than its 32 GiB equal quota; one LRU pool lets B borrow idle space.
  - *Falsified if:* shared wins ≤ 1/3 and the mean difference is ≤ 0. A reversal is a meaningful result.
- **H2. Scan: shared collapses.** Shared loses 3/3 with mean difference ≤ −5 points, and harms ≥ 2 of 4 tenants.
  - *Reason:* each one-time 1 GiB scan prefix is inserted at the MRU end and pushes out other tenants' reusable prefixes; quotas confine the scanner to 32 GiB.
  - *Falsified if:* shared wins or ties any seed, or the mean difference is > −2 points.
- **H3. V3 ≈ equal.** In each scenario, |mean difference| ≤ 2 points and the losses are not 3/3 in one direction.
  - *Reason:* V3's 50% floor, its equal-share prior and limited moves keep quotas near equal (2–6 updates per run in the synthetic study).
  - *Falsified if:* |mean difference| > 3 points with all 3 seeds on the same side.
  - Competing evidence (set 2): the teammate's study found equal beat V3 after the shift on all three seeds by median TTFT. A V3 loss on shift therefore would not be surprising.
- **H4. Higher reuse for every policy than in the synthetic study** (inferred from the skew).
  - Expected: after-shift reuse for equal on shift > 0.52 (synthetic, seeds 602–604), and likewise for v3 and shared.
  - *Falsified if:* equal's shift reuse ≤ 0.50.
  - Absolute numbers are not directly comparable with the synthetic study. The policy comparison is the result.
- **H5. Hit/miss TTFT matches the synthetic study.** This is checked by pilot P4.
  - *Falsified if:* P4 fails, which would mean content-dependent compute and would be reported.
- **H6. Output agreement.**
  - Sequential cold, warm, evicted and re-warm are identical to cache-off for 20/20 prompts at 32 and 128 tokens.
  - Any concurrent divergence occurs at a small top-2 margin (< 0.5 nats) and comes with cache-off batch-shape sensitivity (cache-off grp/stg vs seq also diverge).
  - *Reason:* retrieved KV is a bit-exact copy of BF16 KV the same kernels computed. Only the suffix computation's batch shape changes, which can flip near-ties.
  - *Falsified (cache correctness in doubt) if:* any divergence at the first generated token with margin > 2 nats; or sequential divergences in several prompts; or warm divergences under a schedule whose cache-off repeat and cross-schedule cache-off comparisons are all identical.

## 9. GPU budget and job split
| Job | Contents | Expected | Slurm limit |
|---|---|---|---|
| agreement | 4 engine loads + 508 requests (20 prompts × 128 tokens; fillers 1 token), 32 GiB CPU tier | about 0.7 A100-h | 1:30 |
| pilot | tests + 300 s smoke + 1,200 s pilot | about 0.6 A100-h | 1:00 |
| matrix-801 / 802 / 803 | 6 runs each (3 policies × 2 scenarios), tests first | about 2.4 A100-h each (6 × 23 min + setup) | 2:50 each |
| retry allowance | ≤ 2 single-run retries of documented infrastructure failures | about 0.8 A100-h | — |

- **Expected total:** about 9 A100-h. **Ceiling** from the limits plus retries: 1.5 + 1.0 + 3 × 2.83 + 1.0 = 12.0 A100-h, which is the team plan's cap.
- **Wall time** with two GPUs: agreement ∥ pilot (about 1 h), then 801 ∥ 802 (about 2.5 h), then 803 (about 2.5 h), plus queue time.
- Every job exits when its block ends; no allocation idles.
- The coordinator's block runner must:
  - pass `--workload loogle --corpus data/loogle-qwen25-4096.json`;
  - use `LIVE_CAPACITY_GIB=128`;
  - set its "stop launching new runs" deadline from this job's limit (the old `run-block.sh` assumes 9 h 20 m).
- Account `grp_jzou22`, partition/QoS `public`, `-c 16 --mem=192G --gres=gpu:a100:1`.

## 10. Known limits, stated in advance
- **Truncation:** each window is 4,096 tokens, and questions often depend on evidence elsewhere in the document. Only about 8–12% of trace requests have their evidence in the window. Performance runs use any question; no QA-accuracy claim is made from them.
- **Output length:** 32 output tokens is a systems setting, not enough for QA evaluation.
- **Small sample:** 3 seeds, so wins out of 3 are descriptive, not a significance test. Per-tenant samples are about 40–110 requests per tenant pooled over seeds.
- **V3 overhead:** V3's decide() CPU time comes from an offline replay, not from the live run.
- **Content domain:** two document types only (Wikipedia, screenplays), all English. Windows 1–3 start mid-document.
