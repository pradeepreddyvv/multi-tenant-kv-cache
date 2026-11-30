# REV-02 numbers audit of DRAFT-6p.md (first pass)

`date`: Sun Nov 29 19:01:38 MST 2026 (audit started 18:53:03 MST)

- Draft audited: `report-20261129/DRAFT-6p.md` (222 lines, mtime 18:51).
- Paths below are relative to `DIS_ML_Main/.local-work/`.
- Method: read-only. Each value was looked up in the cited file. Where a more primary file exists (JSON/CSV/TSV/JSONL), that file was checked too. Small recounts on `all-runs.json`, `summary.json`, `diagnostics.json`, `gate.tsv`, `piv01-summary.json` and the `quota_updates.jsonl` / `occupancy.jsonl` files were done with inline Python; these are lookups and recounts over saved per-run summaries, not recomputation from raw request logs.
- Status key: OK = matches. ROUNDING = matches after the stated rounding. MISMATCH = the value or its attribution is wrong. SECONDARY-ONLY = only a summary file found. NOT FOUND = no source found. NEEDS SOL RECOMPUTE = a raw-log recompute is needed.

## Table

| # | Line | Claim | Cited source | Primary source checked | Status | Note |
|---|---|---|---|---|---|---|
| 1 | 15 | 128 GiB CPU KV tier on one A100 | rethink-20261126/all-runs.json | sol-recovery-20261125/*/results/*/manifest.json (`budget_bytes` 137438953472); hardware.txt (A100-SXM4-80GB) | OK | |
| 2 | 15 | 225 valid runs | rethink-20261126/all-runs.json | same | OK | 225 entries; all `valid`, 0 problems, 0 errors. |
| 3 | 15 | 4 to 32 tenants | all-runs.json | same | OK | |
| 4 | 15 | V3 vs equal 13 W / 12 L / 11 T | all-runs.json | same (recounted) | OK | 36 held-out comparisons (602–604); ties are exact 0 differences (same result for any tie threshold up to 0.5 pt). Wording: the sentence reads as if W/L/T covers all 225 runs. It covers the 36 balanced held-out pairs. |
| 5 | 15 | Shared gained 2.4–4.7 pts on shift and burst | all-runs.json | same (recounted) | ROUNDING | Cell means minus equal: 2.38 (N=32 shift) to 4.74 (N=32 burst). |
| 6 | 15 | Shared lost every scan comparison | all-runs.json | same | OK | 12/12 (4 N × 3 seeds). |
| 7 | 15 | Shared harmed up to 14 of 32 tenants | all-runs.json | same (recounted) | OK | Full window, pooled over 602–604, >5 pts worse than equal. |
| 8 | 20 | Qwen2.5-32B: one 4,096-token prefix = 1 GiB of KV | inferred (256 KiB/token) | sol-recovery-20261125/overnight-20261129/agreement-2681788/agreement-2681788/agreement-report.json snapshot (16 chunks = 1,073,741,824 bytes) | OK | 2 × 64 layers × 8 KV heads × 128 × 2 B = 256 KiB/token. Measured on the 32B stack. |
| 9 | 23 | Hit median TTFT 0.18 s, miss 1.77 s | rethink-20261126/CODEX_PROMPT.md:41 (secondary) | today-integration/supplemental-review/stress-supplement.json `conditional_all_run` (run large32-stress01) | OK | 0.1764 s (n=288) and 1.7726 s (n=326). Run: sol-recovery-20261125/live-20261121/results/large32-stress01 (Qwen2.5-32B, 4 tenants, equal, seed 22, 614 requests). Replace the citation with this file. |
| 10 | 50 | C = 128 GiB; working set 256 GiB = 2C | — | block rows (cap 128, prefix 4096, pool × N = 256); manifests | OK | 256 prefixes × 1 GiB. |
| 11 | 50 | Attainment = TTFT ≤ 1 s | — | rethink-20261126/endpoints.py, tools/select.py | OK | Definition. |
| 12 | 54 | Eviction pass about every 100 ms | — | sol-recovery-20261125/scaling-n32-20261126/repo/scripts/live_adaptive.py:130 (`interval_s: .1`) | OK | |
| 13 | 55 | First adaptive policy changed quotas 205 times in one run | handoff-20261126/phase3-sol-chat.md (secondary) | sol-recovery-20261125/live-20261121/results/large32-adaptive-11/quota_updates.jsonl (206 lines = 1 `initialized` + 205); adaptive-diagnosis/diagnosis.json `quota_updates` 205 | OK | E1 orig4, seed 11, 4 tenants, shift. Replace the citation. |
| 14 | 55 | Evicted 351 GiB vs 207 GiB under equal | phase3-sol-chat.md (secondary) | adaptive-diagnosis/diagnosis.json (`quota_evicted_gib` 351.4375 vs 207.0) | OK | Full-run totals, including warm-up. |
| 15 | 55 | Held only 74–76 GiB of 128 GiB | phase3-sol-chat.md (secondary) | adaptive-diagnosis/diagnosis.json (mean sampled occupancy 73.95 GiB in 600–900 s, 76.10 GiB in 900–1200 s; equal 127.63) | OK | |
| 16 | 63 | Phase 2 deck's 19.9% V3 gain came from seed 601 | changes-and-problems.md "item 2" | all-runs.json screen4, shift, after window: median V3 0.9301 s vs equal 1.1605 s | OK | 19.85% faster, so 19.9%. The comment cites the wrong item: it is item 1, not 2. |
| 17 | 67 | Outage stopped 7 of 18 LooGLE cells via the telemetry check; all 7 were rerun with at most one retry each | changes-and-problems.md "items 7–8c"; OVERNIGHT-STATUS-20261129.md | OVERNIGHT-STATUS-20261129.md final inventory (09:10) and the 14:40 section; VALIDATION-all.tsv | MISMATCH | Only 6 cells failed the telemetry check (801 v3 scan, 802 shared shift, 802 equal shift, 803 shared shift, 803 v3 scan, 803 equal scan). The 7th, 803 shared scan, never started (loogle-b aborted after two failures). It ran as a first attempt (canary 2687701), not as a rerun. Suggested wording: "stopped 6 of 18 cells and kept a 7th from starting; all 7 completed that day, the 6 as their single retry". Also, changes-and-problems.md has no items 7–8c about the outage (items 7 and 8 cover simulation and test counts). |
| 18 | 67 | 18 of 18 LooGLE runs valid | OVERNIGHT-STATUS | loogle-20261129/sol/cpu-validate-20261129/out-2688288/summary.json (18 runs, all valid, 0 problems, 0 errors) | OK | |
| 19 | 67 | v3n stopped at 5 of 9 | OVERNIGHT-STATUS | v3-prior-20261129/sol-cpu-ana04-20261129/out-2703857/A-valid5.stdout.txt; OVERNIGHT 14:40 "closed at 5/9" | OK | |
| 20 | 70 | Professor: two users, 16 GB impractical | PROJECT-CONTEXT.md §3 | PROJECT-CONTEXT.md:37 | OK | |
| 21 | 70 | Moved to 128 GiB on Sol, 4 to 32 tenants | PROJECT-CONTEXT.md | manifests; all-runs.json | OK | |
| 22 | 70 | 2 s target; we use 1 s plus a joint SLA at 2 s | PROJECT-CONTEXT.md | PROJECT-CONTEXT.md:41,48; tpot-and-joint-sla.csv header | OK | |
| 23 | 75 | 128 GiB tier, 256-token chunks, enforcer every ~100 ms | — | agreement-report.json (16 chunks per 4,096 tokens); live_adaptive.py:130 | OK | |
| 24 | 85 | S3-FIFO small FIFO 10% | — | mooncake-replay-20261129/RESULTS-PIV01.md §3 | OK | |
| 25 | 87 | V3: half-cache floor, prior 0.05/s, ≤ every 30 s, ≥ 20 arrivals, ignore < 5%, move ≤ 10%, 1 GiB units | TODO(team) | sol-recovery-20261125/scaling-n32-20261126/repo/policy/candidates.py:26–43 | OK | `now-self.last<30 or self.n<20`; floor `Fraction(1,2)`; prior `Fraction(1,20)`; `movement*20<units` (5%); `units//10` (10%). The TODO can cite this file. |
| 26 | 93 | A100-SXM4 80 GB, 16 cores, 192 GiB RAM, BF16 | TODO(team) | hardware.txt; overnight-20261129/SACCT.txt (cpu=16); scaling-n32 repo/scripts/gpu_job.sbatch (`--mem=192G`, `--cpus-per-task=16`) | OK | |
| 27 | 93 | At most 4 concurrent sequences; max length 4,352 | — | scaling-n32-20261126/run-block.sh (`--max-num-seqs 4`); live_adaptive.py:60 (prefix + 256) | OK | |
| 28 | 99 | E1 seeds: dev 601; held-out 602–604 (602–606 for 4-tenant shift) | all-runs.json | same | OK | |
| 29 | 100 | E2: 9 runs, 4 tenants, shift, seeds 811/823/839 | pr9-review-20261128/pressure-results.csv | same; README.md | OK | 3 seeds × 3 policies. |
| 30 | 101 | E3-A: 20 LooGLE-derived prompts | analysis.txt | agreement-report.json | OK | |
| 31 | 102 | E3-B: seeds 801–803, 18/18 valid | out-2688288 | summary.json | OK | |
| 32 | 103 | E3-C: 2 Mooncake traces | mooncake-replay-20261129/RESULTS.md | results/piv01-summary.json | OK | |
| 33 | 104 | E3-D: seeds 851–853, 5/9 valid | out-2703857 | A-valid5.stdout.txt; OVERNIGHT | OK | |
| 34 | 107 | E1/E2 workload: 4,096 + 64 tokens, 32 greedy tokens with EOS ignored, 256 prefixes, Poisson 0.5 req/s, 1,200 s, 600 s warm-up, change at 900 s | — | block rows in scaling-n32-20261126/blocks/*.txt; repo/scripts/live_common.py:48 (64 suffix tokens); live_adaptive.py:81 (`max_tokens=32, ignore_eos=True`); manifests | OK | |
| 35 | 107 | E3-B: questions ≤ 200 tokens (median 21); scan windows from 121 other documents, never repeated | loogle-20261129/workload/DATASET-CARD.md | same (lines 29, 35) | OK | |
| 36 | 107 | 39–49 effective prefixes of 64 | DATASET-CARD.md | same (table at line 52) | ROUNDING | 38.8–49.4. |
| 37 | 107 | Mooncake conversation 12,031 and toolagent 23,608 requests; 64/128/256 GiB | RESULTS.md | RESULTS.md §0–1; piv01-summary.json | OK | |
| 38 | 110 | Harm > 5 pts; joint SLA = TTFT ≤ 2 s and TPOT ≤ 100 ms | — | FREEZE files; tpot-and-joint-sla.csv header | OK | |
| 39 | 118 | "the feasibility run held 127.996 GiB. It reached 99% occupancy at about 727 s" | today-integration/repo/docs/evaluation/CLAIMS.md K02 | jawed-review/raw-replay/results/gpu-scale-976316/occupancy-analysis.json (`peak_retained_GiB` 127.99609375) | MISMATCH | The value is right, but it comes from a different run. 127.996 GiB is job 976316: an offline 600-request fill (154 s), one tenant, no quotas, 14 MiB per 256-token chunk (the Qwen2.5-7B KV layout, per METRICS.md "Units"). The 727 s value and the 0.18/1.77 s values come from large32-stress01 (live, Qwen2.5-32B, 4 tenants). Stress01 itself peaked at 128.0 GiB retained (sum of `retained_bytes` in occupancy.jsonl). Fix: cite stress01's 128 GiB peak, or present 127.996 GiB as a separate 7B offline check. |
| 40 | 118 | 99% occupancy at about 727 s | OUTLINE.md §6.1 (secondary) | sol-recovery-20261125/live-20261121/results/large32-stress01/occupancy.jsonl | OK | First sample ≥ 0.99 × 128 GiB at 726.96 s. Also in today-integration/review-claude-2026-11-21/REVIEW.md:105. Replace the citation. |
| 41 | 121 | E3-A: 20 prompts, 128 greedy tokens, 3 schedules; sequential 20/20 in every condition | analysis.txt | agreement-report.json `comparisons[*].horizons.128` | OK | |
| 42 | 121 | Fixed group of 4: warm 8/20, re-warm 6/20 | analysis.txt | agreement-report.json (`concurrency` 4) | OK | grp cold and evicted are 20/20. |
| 43 | 121 | Staggered: cold, warm and evicted 7/20; re-warm 6/20 | analysis.txt | agreement-report.json | OK | |
| 44 | 121 | Repeated cache-off at the same schedule 20/20 | analysis.txt | agreement-report.json (`*_floor`) | OK | |
| 45 | 121 | "Every first differing token was a near tie (top-2 log-probability margin 0.0–0.25)" | analysis.txt | agreement-report.json `divergent[].ref_top2_margin / cand_top2_margin` | MISMATCH | Scope problem. The claim holds for every cache-vs-off and cross-schedule comparison (max 0.25). One cache-vs-cache divergence breaks it: stg warm vs cold, prompt 7, position 79, at the 128-token horizon, has candidate margin 0.75. Fix: "every divergence from the cache-off output". |
| 46 | 121 | Latency runs produce a fixed 32 tokens | OVERNIGHT line 215 | live_adaptive.py:81 | OK | |
| 47 | 126 | Shared gained 2.4–4.7 pts on shift and burst at every tenant count | all-runs.json | same | ROUNDING | Same as #5. |
| 48 | 126 | Shared lost all 12 scan comparisons | all-runs.json | same | OK | |
| 49 | 126 | Scan harm: shared 3/4, 7/8, 10/16, 14/32; V3 none | all-runs.json | same (recounted) | OK | |
| 50 | 126 | Sharing's worst-off shift tenant lost 6 (N=4) to 20 pts (N=32) | all-runs.json | same (recounted) | ROUNDING | −6.4 and −20.0 (3 seeds, full window). |
| 51 | 133 | Table 3: tenants harmed 3/7/10/14 vs 0/0/0/0 | all-runs.json | same | OK | |
| 52 | 134–135 | Median TPOT 80.3 / 69.4 / 53.2 ms (N=4) and 68.8 / 52.6 / 52.8 ms (N=8) | rethink-20261126/tpot-and-joint-sla.csv | same | OK | The CSV is derived from logs, and no more primary file sits next to it. Optional raw check in the list below. |
| 53 | 136 | Joint SLA, N=4: 36.9 / 49.1 / 53.1% | tpot-and-joint-sla.csv | same | OK | Same note as #52. |
| 54 | 139 | Che: one-time prefixes hold about 70 / 45 / 26 / 15 GiB | OUTLINE.md §6.3–6.4 | research-ideas-20261126/analysis/che_model.out.txt | ROUNDING | 69.611 / 44.665 / 26.417 / 14.657. Cite this file, not OUTLINE. |
| 55 | 139 | Predicted shared scan reuse at N=4 is 0.15 vs 0.17 observed | OUTLINE.md | che_model.out.txt (`shared_che` 0.152); all-runs.json (mean `reuse_after` 0.169) | OK | |
| 56 | 139 | Equal at N=4: 22.4% under scan vs 41.5% under shift | all-runs.json | same | OK | Values match, but the seed sets differ. 22.4 is 3 seeds, 41.5 is the 5-seed shift mean, and the 3-seed shift mean is 41.2 (Fig. 2 and OUTLINE use 41.2). Use 41.2 or label the seed sets. 22.4 also equals E3-B equal scan (22.4) by coincidence, so label this E1. |
| 57 | 139 | M/G/1 predicts about 38% on time vs about 41% observed | OUTLINE.md | research-ideas-20261126/analysis/mg1.out.txt (λ = 0.5, h = 0.52: att 0.38) | OK | Model input is the stress01 hit/miss times. |
| 58 | 142 | E2: tenant D after shift, V3 − equal = 970 / 449 / 683 ms; 27–28 D requests per run | pressure-results.csv | same | OK | 970.16 / 448.80 / 682.52. README.md truncates these to 448 and 682; the draft's rounding is correct. Raw E2 logs are not on this Mac. |
| 59 | 147 | Original adaptive lost 9 of 9 vs equal | phase3-sol-chat.md (secondary) | all-runs.json orig4 + scale_orig (recounted: 9/9 lower att@1s after) | OK | Replace the citation. |
| 60 | 147 | Dev seed 601: V3 35.4 vs equal 32.0 (N=4); 36.1 vs 32.1 (N=8) | all-runs.json | same | OK | These are the selection score: mean after-change att@1s over shift, scan and burst (35.43 / 32.00; 36.08 / 32.10). Say "mean of three workloads". |
| 61 | 147 | Held-out 13 / 12 / 11 of 36; mean −0.08 pts | all-runs.json | same | OK | −0.079. |
| 62 | 150 | V3 never changed a quota at 32 tenants (9 of 9 runs) | OUTLINE.md §6.2 (secondary) | sol-recovery-20261125/scaling-n32-20261126/results/heldout-n32-v3-*/quota_updates.jsonl | OK | All 9 held-out runs have only the `initialized` line. Screening (3) and smoke (1) also have 0. |
| 63 | 150 | First 100 s after the shift: new hot tenant 31% vs 37% on time, then 44% vs 41% | OUTLINE.md only (secondary) | research-ideas-20261126/analysis/lag.out.txt (from lag.py over raw requests.jsonl) | OK | These are N=4 numbers only: tenant B, seeds 602–606 pooled, n = 126 then 276. The sentence says "At 4 and 8 tenants"; N=8 is 37% vs 41%, then 43% vs 37%. Label it N=4 or give both. lag.py uses `scheduled_at_s`, not the frozen `submitted_at_s`, and is exploratory. |
| 64 | 150 | Best static split 0.667 vs 0.50 at N=4 | OUTLINE.md | che_model.out.txt (`static_opt` 0.667, `equal` 0.5) | OK | |
| 65 | 150 | Exploratory before-change window: V3 beat equal on all shift and burst seeds (+7.3, +6.4) | all-runs.json | same (recounted) | OK | +7.346 (5 shift seeds, all positive) and +6.40 (3 burst seeds, all positive). |
| 66 | 153 | E2 before shift: 1,196 vs 1,240; 1,149 vs 1,267; 1,154 vs 1,243 ms | pressure-results.csv | same (ALL rows) | OK | |
| 67 | 153 | E2 after shift: 1,159 vs 892; 1,277 vs 1,275; 1,159 vs 1,154 ms; two gaps only 2–5 ms | pressure-results.csv | same | OK | Gaps 2.38 and 5.02 ms. |
| 68 | 156 | E3-D: 5 of 9 valid; seed 852 has no valid equal run; frozen verdict "invalid" | out-2703857 | A-valid5.stdout.txt (`seed 852 incomplete: ['v3','v3n']`, verdict INVALID) | OK | |
| 69 | 156 | v3n made the 22 moves the offline replay predicted | out-2703857 | B-seed851.stdout.txt (22); v3-prior-20261129/FREEZE-v3n.md:44 (predicted 22/21/21) | OK | |
| 70 | 156 | v3n 2.7 pts below V3 and equal | out-2703857 | B-seed851.stdout.txt (−2.7027 both) | OK | |
| 71 | 163 | All 18 runs valid; seeds 801–803 | summary.json | same | OK | |
| 72 | 169–171 | Table 4 scan: equal 22.4, 1.63/4.32, 0.318; shared 10.6, −11.8 (0/3/0), 2.17/5.54, 0.192, 3 of 4; V3 23.2, +0.8 (2/0/1), 1.68/4.67, 0.331, 0 | summary.json; endpoints.stdout.txt | both | OK | All values match after rounding to the printed precision. |
| 73 | 172–174 | Table 4 shift: equal 54.0, 0.71/2.73, 0.644; shared 54.6, +0.5 (2/1/0), 0.59/2.63, 0.649, 2 of 4, A +21.6; V3 51.1, −2.9 (1/2/0), 0.86/2.80, 0.631, 2 of 4, A +15.1 | summary.json; endpoints.stdout.txt | both | OK | +0.5499 and p95 2.7349 round down correctly. |
| 74 | 175 | Per-tenant n under equal 138–452 | summary.json | `tenant_change_vs_equal` n_equal | OK | |
| 75 | 177 | Shared collapsed under scan on all 3 seeds; on shift it harmed 2 of 4 | summary.json | same | OK | |
| 76 | 177 | V3 −2.9 on shift, outside the ±2 band but short of the falsifier | loogle-20261129/agreement/FREEZE-loogle.md §8 | same (H3: falsified only if \|diff\| > 3 with all seeds on one side) | OK | −2.86 with seeds split 1/2. It is also short of the falsifier because 2.86 < 3. |
| 77 | 177 | Equal alone ranged from 50.0 to 61.1 across seeds | summary.json | same | OK | 50.00 / 50.94 / 61.07. |
| 78 | 184 | admit2 +0.3–1.5 pts useful hit rate over LRU | RESULTS.md | results/piv01-summary.json | ROUNDING | +0.28 to +1.47. |
| 79 | 184 | Conversation at 128 GiB: 4.59% to 5.32% | RESULTS.md | piv01-summary.json | OK | |
| 80 | 184 | admit2 wrote 98.9–99.9% fewer bytes | RESULTS.md | piv01-summary.json `written_tib` | ROUNDING | 98.91% to 99.95%. The top end rounds to 100.0% at one decimal; the source and draft truncate to 99.9. Acceptable, or write "about 99–100%". |
| 81 | 184 | S3-FIFO highest useful hit rate in all 6 cases, +0.35 to +2.26 over LRU | RESULTS-PIV01.md | piv01-summary.json | OK | |
| 82 | 184 | S3-FIFO wrote only 0.4–2.5% less than LRU | RESULTS-PIV01.md | piv01-summary.json | OK | 0.40% to 2.53%. |
| 83 | 184 | Traces carry 20–27× our live load of new KV | RESULTS.md §1 | RESULTS.md (10.0 and 14.0 GiB/s vs 0.51 GiB/s) | ROUNDING | 19.6× to 27.5×. |
| 84 | 184 | Three-quarters of unique tokens never reused | RESULTS.md §1 | results/profile-*.json via RESULTS.md | OK | 75.1% and 76.9%. |
| 85 | 187 | Simulator matched live reuse within 1.48 pts on all 34 shared/equal runs (22 E1, 12 E3-B; threshold 3.0) | RESULTS-bridge.md §0 | loogle-20261129/workload/bridge/sol-evidence/sol-output-v2-2688331/gate.tsv (recounted) | OK | Max 1.48, mean 0.385. |
| 86 | 187 | E1 scan reuse: equal 29.0, shared 16.9, admit2 13.5, S3-FIFO 17.6 | RESULTS-bridge.md §0 | predictions.tsv (v2) | OK | |
| 87 | 187 | E3-B scan reuse: equal 31.8, shared 19.2, admit2 21.8, S3-FIFO 22.1 | RESULTS-bridge.md §0 | predictions.tsv (v2) | OK | |
| 88 | 187 | Smallest single-trace scan gap between equal and any alternative: 5.8 pts | RESULTS-bridge.md | predictions.tsv (recounted) | OK | 5.85 (E3-B seed 801, S3-FIFO). |
| 89 | 187 | admit2 cut written bytes by 45–88% vs shared | RESULTS-bridge.md §0 | predictions.tsv `chunks_written` | ROUNDING | Set means by GiB: 45.2–88.3%. Per trace, the range is 42.2–90.3%. Say "on average". |
| 90 | 187 | Example: 59 vs 506 GiB per run on E3-B scan | RESULTS-bridge.md §0 | same | OK | |
| 91 | 190 | Structural misses: E1 11–25 per run; E3-B 8–22 per run | diagnostics.json (v2) | sol-output-v2-2688331/diagnostics.json (`lru_only_hit_admitted_now`) | OK | `lru_only_hit_rejected` + `other` = 0 in all 17 traces, so the "none from a too-small history" claim holds. |
| 92 | 190 | E3-B scan: protective hits 8–17 vs structural misses 8–10 | diagnostics.json (v2) | same (`admit_only_hit`) | OK | E1 scan: misses 11–19, protective hits 9–11. |
| 93 | 198 | Admission cut writes about 99% on Mooncake and 45–88% on our traces | as #80, #89 | as #80, #89 | ROUNDING | As #80 and #89. |
| 94 | 6 | Budget: about 3,300 words of body text, ≤ 3 figures, ≤ 4 tables | — | DRAFT-6p.md itself | OK | Figures 1–3 and Tables 1–4 only. From the Abstract to Section 8, without comments: about 3,470 words excluding table rows, about 3,900 including them. That is 5–18% over "about 3,300". Page count needs LaTeX on Sol (RPT-05/08). |

**Status counts (94 rows):** OK 81, ROUNDING 10, MISMATCH 3, SECONDARY-ONLY 0, NOT FOUND 0, NEEDS SOL RECOMPUTE 0.

**GPU-hours:** DRAFT-6p makes no GPU-hour claim. For reference, `sol-recovery-20261125/overnight-20261129/SACCT.txt` ends with "A100-hours used: 11.57".

## Deck inconsistency: 205 vs 204 share changes

Both numbers are correct, but they come from different runs:
- **205** is the original adaptive policy on **E1 original comparison, 4 tenants, shift, seed 11**. Source: `sol-recovery-20261125/live-20261121/results/large32-adaptive-11/quota_updates.jsonl` (1 init + 205 accepted) and `adaptive-diagnosis/diagnosis.json`. Slides 9 and 16 and notes 9 and 12 use this number.
- **204** is the original adaptive policy on **dev seed 601, 4 tenants, shift screening** (job 2202045). Source: `sol-recovery-20261125/algorithm-suite-20261121/results/screening-adaptive-shift-601-2202045/quota_updates.jsonl` (204 accepted).
- **4** is **V3 on the same seed-601, 4-tenant shift screening**. Source: `screening-v3-shift-601-2202045/quota_updates.jsonl` (4 accepted). V3 burst on seed 601 also has 4, and scan has 1.
- Slide 10 ("In the new test: 4 ... versus 204") is therefore the seed-601 shift screen. Label slide 10 "seed 601, shift, 4 tenants" and slides 9 and 16 "seed 11", or use the seed-601 pair (4 vs 204) on both slides. Files: `report-20261129/deck/team11-revised-deck-DRAFT.pptx` slides 9, 10, 16; `base-final-submission-COPY.pptx` slides 9, 10.

## Step 3: separation and labeling checks

- **E1/E2/E3 never mixed without labels:** passes, with one exception at line 139. In the tables and in §6.2–6.5, each paragraph is labeled (E1, "E2 (separate)", E3-B, E3-C, E3-D, bridge with "22 E1, 12 E3-B"). At line 139, "22.4% … 41.5%" mixes a 3-seed value with a 5-seed value inside E1 (see #56).
- **Simulation labeled as simulation:** fails at line 204. The §6.5 header, Key finding 4 and the abstract are labeled. Conclusions line 204 says "Admission improved useful reuse on the tested Mooncake traces … On our controlled scan workloads, equal quotas preserved more reuse than either admission or S3-FIFO" with no "in CPU simulation". Those are E3-C and bridge-replay simulation results. Line 207 (Limitations) does say admission was only simulated.
- **"Agreement" never called "accuracy":** passes. Every mention keeps them apart (lines 110, 121, 207).
- Minor: Key findings 3 and 5 (lines 197, 199) are E1 results with no E1 label. "Lost everywhere" (line 197) means 9/9 original comparisons plus the dev-seed screen.

## Problems to fix (most serious first)

1. **Line 118: two runs presented as one feasibility run (#39).** 127.996 GiB is job 976316, an offline single-tenant fill with Qwen2.5-7B KV sizing. The 727 s value (and the 0.18/1.77 s values at line 23) come from large32-stress01, which is live and uses Qwen2.5-32B. Use stress01's measured 128 GiB peak (occupancy.jsonl), or label 127.996 GiB as a separate 7B offline check.
2. **Line 204: unlabeled simulation in the Conclusions.** Add "in CPU simulation" to the Mooncake and controlled-scan sentences.
3. **Line 121: near-tie claim is too broad (#45).** One warm-vs-cold divergence has margin 0.75. Limit "every" to divergences from the cache-off output.
4. **Line 67: outage cell count (#17).** 6 cells failed the telemetry check and 1 never started; that 1 was a first attempt, not a rerun. The source comment cites nonexistent "items 7–8c", and line 68 cites item 2 instead of item 1 for 19.9%.
5. **Line 150: lag numbers labeled "4 and 8 tenants" but are N=4 only (#63).** Add "at 4 tenants" or give the N=8 pair (37% vs 41%, then 43% vs 37%).
6. **Line 139: seed-set mix (#56).** 41.5 is the 5-seed value; use the 3-seed 41.2 (as in Fig. 2) or label both. Mark it E1, since 22.4 is also the E3-B equal-scan value.
7. **Line 15: W/L/T scope.** The 13/12/11 record covers 36 held-out comparisons, not "225 valid runs".
8. **Replace secondary citations with the primary files found:**
   - line 24: `today-integration/supplemental-review/stress-supplement.json` (run large32-stress01);
   - line 59: `sol-recovery-20261125/live-20261121/results/large32-adaptive-11/quota_updates.jsonl` and `adaptive-diagnosis/diagnosis.json`;
   - line 119 (727 s): `sol-recovery-20261125/live-20261121/results/large32-stress01/occupancy.jsonl`;
   - line 140: `research-ideas-20261126/analysis/che_model.out.txt` and `mg1.out.txt`;
   - line 148 (9/9): `rethink-20261126/all-runs.json`;
   - line 151: `sol-recovery-20261125/scaling-n32-20261126/results/heldout-n32-v3-*/quota_updates.jsonl` and `research-ideas-20261126/analysis/lag.out.txt`.
9. **Small wording fixes:**
   - Line 147: say the dev-seed scores are means over three workloads.
   - Line 187: say "on average" for 45–88%; per trace it is 42–90%.
   - Line 184: 99.95% truncated to 99.9% (optional).
   - Close TODO(team) at lines 87 and 93: the constants and setup match `policy/candidates.py`, `run-block.sh`, `gpu_job.sbatch` and `SACCT.txt` (versions are still open).
10. **Length:** the body is about 3,470 words without tables, against a budget of about 3,300. Check the page count in LaTeX on Sol.

## Optional raw-log checks (not required by any row above; do on Sol if wanted)

- E1 TPOT and joint SLA (#52–53). For each held-out run in `sol-recovery-20261125/{phase3-20261125,scaling-all-20261126,scaling-n32-20261126}/results/heldout-*`, compute per-request TPOT = (last_token_at − first_token_at)/31 for requests submitted in [900, 1200). Then compute the median TPOT and the share with TTFT ≤ 2 s and TPOT ≤ 0.1 s. Aggregate over seeds 602–604 the same way `tpot-and-joint-sla.csv` was built, and compare.
- Stress01 hit/miss medians (#9). Classify large32-stress01 requests as full hit or miss from LMCache retrieval logs, as `analyze_supplement.py` does. Take median(first_token_at_s − submitted_at_s) per class and expect 0.1764 / 1.7726 s.
- Lag table (#63). Rerun `research-ideas-20261126/analysis/lag.py` with `submitted_at_s` (the frozen endpoint time base) in place of `scheduled_at_s`, and confirm 31/37 and 44/41 at N=4.
