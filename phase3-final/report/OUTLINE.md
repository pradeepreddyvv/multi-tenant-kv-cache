# Final report outline (Phase 3, due Dec 5, 11:59 pm)

Format: max 6 pages main body, 11-pt, double column recommended. References and nothing else go past page 6.
Rubric total 40 points. Each section below lists the rubric line and checklist items it covers.

Updated Nov 29 for ADDENDUM-1 and ADDENDUM-3 and the team plan `overnight-plan-20261129/overnight-test-plan.md`.

**Status (2026-11-29 18:47 MST):** this file is the planning outline. The report text is `DRAFT.md` (long version) and `DRAFT-6p.md` (the 6-page cut). Where they differ, the drafts win. No placeholder tags remain here.

## Claim wording to use (from RESEARCH-PIVOT.md revision 2, 2026-11-29 12:02 MST; reviewer wording pasted by the user, relayed by workload-b7)
- V3: "V3 showed no consistent advantage over equal in our tested workloads." [M, E1: 13W/12L/11T, −0.08 pts]
- Admission: "Admission improved useful cache hits and reduced modeled writes on the tested traces." [M, E3-C CPU simulation: +0.3 to +1.5 pts in 6/6 trace × capacity pairs; 98.9–99.9% fewer bytes written]. The simulation shows no live latency gain and no real-user fairness result.
- Output agreement: "investigation completed; correctness NOT established." Give it its own visible limitation in the report and the deck. Facts [M, E3-A]: sequential 20/20 in every cache condition; at a fixed concurrent schedule, repeated cache-off runs matched 20/20, so the cache-on differences at that schedule are cache-specific; separately, concurrent cache-off differs from sequential cache-off (10/20 grp, 8/20 stg).
- v3n: stopped for deadline/scope, not because of its predicted result; disclose 5/9 valid runs [proposed in revision 2; user to confirm].
- One-line story (CONFIRMED by the user, relayed by workload-b7 2026-11-29 12:47 MST): "Sharing improves utilization but exposes tenants to cache pollution. Quotas protect cache space; adaptation did not consistently help. Admission improved useful reuse on the tested Mooncake traces and substantially reduced cache writes. On our controlled scan workloads, equal quotas preserved more reuse than either admission or S3-FIFO." Last sentence, written by the user (relayed 2026-11-29 21:47 MST): "On our replayed scan traces, second-sighting admission missed each prefix's first reuse, contributing to lower useful reuse than equal quotas." Protecting tenants and reducing cache writes are different objectives.
- Final RQs (2026-11-29 12:47 MST): RQ1 when does sharing help, and when do equal quotas protect tenants better; RQ2 can adaptive quotas improve on equal; RQ3 how do scan-resistant policies trade useful reuse against cache writes. Feasibility/agreement is a precondition, E3-B an external check. DRAFT.md §6 is reordered to match; OUTLINE §1/§6 RQ text below is superseded by DRAFT.md.
- Simulator validity (2026-11-29 12:53 MST, after independent review): validated against live reuse within 1.5 pts for LRU-family policies (shared, equal, V3-logged); admission and S3-FIFO predictions extrapolate the validated model. Differences < ~1.5 pts are within model error.
- Mechanism (2026-11-29 12:53 MST, measured): admission's loss is structural, one guaranteed miss on each prefix's first reuse; not a too-small history. Replaces the earlier reuse-gap wording. The user's final story sentence says "contributing to", not "accounts for" (21:47 MST).
- PIV-02 bridge replay done (v2 on ASU Sol job 2688331, all 18 E3-B runs; gate PASS on 34 runs, max error 1.48 pts, mean 0.385): under scan neither `admit2` nor S3-FIFO matched equal quotas on our own traces. Do NOT call admission the demonstrated fix for our scan problem. Wording: "In a CPU replay of our live traces (validated within 1.5 pts of live reuse), neither bounded second-sighting admission nor S3-FIFO matched equal quotas' reuse under scan; admission reduced modeled writes." S3-FIFO on Mooncake: "improved useful cache hits on the tested traces but did not reduce modeled writes."

## Three evidence sets — keep them separate in every table and sentence

| Set | What | Seeds | Main metric available | Status |
|---|---|---|---|---|
| **E1** | Original study: 225 valid runs, 4–32 tenants, synthetic token-ID prompts | dev 601; held-out 602–604 (602–606 for 4-tenant shift); original 11/29/47 | att@1s, median, nearest-rank p95, reuse, TPOT, joint SLA, per-tenant harm | Complete, verified against `all-runs.json` |
| **E2** | Teammate's follow-up: 9 runs, N=4, equal/V3/shared, shift only, synthetic prompts | 811, 823, 839 | Median TTFT (ms), p95, reuse, per tenant and phase. **No att@1s.** | Complete per teammate; CSV checked; raw logs not in the PR |
| **E3** | Tonight's supplementary tests: (A) output agreement, (B) LooGLE-derived live runs (18), (C) Mooncake trace CPU replay (12 cases) | B: 801–803; A, C: deterministic | A: token agreement; B: same as E1; C: simulated reuse only | A: **complete** (job 2681788). C: **complete** (CPU, gates passed). B: **complete, 18/18 valid** (7 cells lost to the Nov 29 /scratch outage, all recovered with at most one infra retry each, rerun 13:17–14:30). Also E3-D (v3n live, N=32): closed at 5/9 ok (same outage; stopped for deadline and scope). |

Rules:
- Never put E1 and E2 numbers in one average or one win count. E2 uses a different primary metric (median TTFT) and different seeds.
- E3 is supplementary; it is not part of the Nov 29 evidence freeze. Say so.
- E3-C is a CPU simulation: never call its results TTFT, TPOT, answer quality or tenant fairness.
- Never call any tenants in E3-C "users"; the Mooncake traces have no tenant IDs.

Evidence tags: **[M]** measured; **[I]** inferred (our explanation/model); **[H]** hypothesis; **[R]** reported by a teammate, raw logs not verified by us. (The earlier E3 placeholder tags are all filled.)

## Working title

"Multi-Tenant CPU KV-Cache Sharing: Quotas, Admission and Tenant Harm" (decided by the user, relayed 2026-11-29 21:47 MST). Earlier option: "Multi-Tenant CPU KV-Cache Allocation: Latency and Isolation Trade-offs" (second reviewer's suggestion). "Cost-Aware" stays dropped because PIV-04 (a calibrated cost model) was not done.

## Framing sentence (ADDENDUM-1)

"We first isolated cache-policy behavior using controlled synthetic prefixes, then tested whether the findings persisted with prefixes derived from real documents."

E1 is the foundation. E3-B (LooGLE-derived controlled workload, never "the LooGLE benchmark") and E3-C (recorded-traffic replay) are external-validity checks. FairCache is related work only.

## Page budget (sums to 6.0)

| # | Section | Pages | Rubric line (points) |
|---|---|---:|---|
| 1 | Introduction | 0.55 | Problem, motivation and RQs (4) |
| 2 | Background and related work | 0.55 | Background and related work (3) |
| 3 | Problem definition, technical challenges, problems encountered | 0.55 | Technical challenges (3); part of (4) |
| 4 | Method and system design | 0.95 | Proposed method and system design (7); Implementation (3) |
| 5 | Experimental methodology | 0.80 | Setup, data and baselines (4); Implementation (3) |
| 6 | Results and analysis | 1.80 | Evaluation results (6); Analysis (5) |
| 7 | Key findings and research insights | 0.40 | Analysis, findings and insights (5) |
| 8 | Conclusions and future work | 0.25 | Conclusions and future work (2) |
| 9 | Individual contributions | 0.15 | Individual contribution statement (1) |
| | **Total** | **6.00** | Writing and presentation (2): whole report |

Figures and tables:
- **Fig. 1** Architecture and data flow (§4). New drawing.
- **Table 1** Policy summary (§4).
- **Table 2** Setup card + evidence-set table E1/E2/E3 (§5).
- **Fig. 2** E1 held-out att@1s, equal vs V3 vs shared, by N and pattern (§6.2/6.3).
- **Table 3** E1 per-tenant harm + TPOT + joint SLA under scan (§6.3).
- **Table 4** E3-B LooGLE-derived replication, every metric for every method [filled; DRAFT.md §6.4] (§6.5).
- **Panel/Fig. 3** E3-C reuse vs modeled capacity, 2 traces × 2 policies (§6.6). E3-C passed its gates; files `mooncake-replay-20261129/figures/fig1-hit-vs-capacity.png`, and with S3-FIFO `fig7-piv01-hits.png` / `fig8-piv01-writes.png`.
- **Fig. 4a/4b** bridge replay: useful reuse and bytes written as two separate plots (user decision), `loogle-20261129/workload/bridge/figures-sol-v2/fig-bridge-reuse.png` and `fig-bridge-writes.png`.
- Small inline table in §6.1 for E3-A agreement (filled below, from `sol-recovery-20261125/overnight-20261129/agreement-2681788/agreement-2681788/analysis.txt`).

The team plan says to add E3 panels **only when complete**. If an E3 part fails its gate, replace its slot with one sentence ("we attempted X; it failed gate Y; see appendix/repo") and give the space to E1 analysis.

---

## 1. Introduction (0.55 page)

Rubric: Problem, motivation and research questions (4). Checklist: "problem, motivation and RQs clearly stated".

- **Problem.** Several tenants share one LLM server, each repeating long prompt prefixes. Saving prefix KV in CPU RAM lets a repeat skip prefill. The CPU cache is too small for everyone. How should it be divided?
- **Why it matters.** Hit vs miss median TTFT 0.18 s vs 1.77 s [M, E1 feasibility run; an association between groups, not a controlled experiment]. 256 KiB of KV per token for Qwen2.5-32B, so a 4,096-token prefix is 1 GiB [I, from model config].
- **Motivating systems.** LMCache and Mooncake keep KV in CPU/DRAM tiers; RAG and agents reuse long documents; one model serves many tenants.
- **Gap.** Fair schedulers (VTC, DLPM) decide which request runs next, not how cache space is split. Tiering systems do not isolate tenants with quotas. FairCache targets cache fairness; we did not reproduce it.
- **Research questions** (final, user-confirmed 2026-11-29 12:47 MST):
  - RQ1: When does sharing help, and when do equal quotas protect tenants better?
  - RQ2: Can adaptive quotas improve on equal quotas?
  - RQ3: How do scan-resistant policies trade useful reuse against cache writes?
  - Precondition (not an RQ): feasibility of the 128 GiB tier and output agreement (§6.1). External check: E3-B with real-document prefixes.
- **Contributions:**
  1. Tenant-quota layer on vLLM + LMCache and a measurement harness.
  2. Pre-registered measurement study (E1): 225 valid runs, dev-seed selection, held-out confirmation, 4–32 tenants; plus a teammate's 9-run follow-up (E2).
  3. Findings: V3 ties equal (13W/12L/11T, −0.08 pts) [M, E1]; shared +2.4 to +4.7 pts on shift/burst but 0/12 scan wins and 44–88% of tenants harmed under scan [M, E1].
  4. Simple models (hit rate = space held / pool; Che approximation; M/G/1) that predict the measurements [I].
  5. Supplementary checks: output agreement, LooGLE-derived replication, recorded-traffic replay.

## 2. Background and related work (0.55 page)

Rubric: (3). Use `related-work.md` (prose + compact table). Add one sentence on the Mooncake traces as the E3-C data source.

## 3. Problem definition, technical challenges, problems encountered (0.55 page)

Rubric: Technical challenges (3); problems encountered (assignment §3.1).

### 3.1 Problem definition
N tenants, private prefixes, CPU KV budget C = 128 GiB, working set 256 GiB (2x C). Goal: high attainment@1s overall without large per-tenant harm.

### 3.2 Technical challenges (why it occurs / why hard / why naive fails / our approach)
- **C1. Tenant identity in an external cache.** `cache_salt` alone did not isolate identities on the legacy connector [R, Nov 10 diagnostic]. → Tenant tags in cache keys, tested.
- **C2. Enforcing quotas on a live, asynchronous cache** (pinned entries, stores inside the engine). → Soft quotas, ~100 ms eviction pass.
- **C3. Re-allocation is not free (churn).** Original adaptive: 205 quota updates, 351 vs 207 GiB evicted, 74–76 vs 127.6 GiB occupied [M, E1 seed 11]. → V3 (floor, prior, slow cadence, capped moves).
- **C4. Scan pollution.** One-time prefixes fill an LRU pool. Two ways to protect reusable prefixes: *isolation* (per-tenant quotas) and *admission* (one shared pool that refuses blocks unlikely to be reused). → Measured live for isolation; admission (`admit2`, S3-FIFO) tested in CPU simulation only (§6.6).
- **C5. Noisy, confounded measurement.** One seed misled us (19.9%). → Seeded traces with hashes, paired comparisons, dev/held-out split, frozen endpoints.
- **C6. Is caching output-preserving?** Under concurrency, BF16 batch shapes change, so tokens can differ even without a cache. → E3-A compares cache-off vs cache-off under the same concurrent schedule before blaming the cache.

### 3.3 Problems encountered (short; full list in `changes-and-problems.md`)
Tuning-seed headline withdrawn; synthetic-workload critique → E3-B; concurrent warm-cache token differences (E2) → E3-A (investigated; near-tie flips; correctness not established, §6.1); Sol /scratch outage on Nov 29 stopped 6 of 18 E3-B cells (failed safely on the 10 s telemetry-gap guard) and kept a 7th from starting; all 7 completed (6 single retries, 1 first attempt; REV-02 row 17) and E3-D (closed at 5/9 valid for deadline and scope); 32-tenant smoke failed on a telemetry gap (full runs valid); p95 convention fixed to nearest-rank.

## 4. Method and system design (0.95 page)

Rubric: (7) + Implementation (3).

- **Fig. 1.** Seeded trace generator → HTTP/SSE client → vLLM (GPU, Qwen2.5-32B) → LMCache CPU tier (128 GiB, 256-token chunks) with tenant-tagged keys → quota enforcer (100 ms) ← controller (policy) ← demand observations. Telemetry → analyzer. Mark **ours** (tenant tags, quota hook/enforcer, controller and policies, trace generator incl. LooGLE option, harness, analyzer, agreement script, replay simulator) vs **reused** (vLLM, LMCache, Qwen2.5, CUDA/PyTorch, Sol).
- **Table 1.** equal; shared (same stack, quota enforcement off: `enforce: args.policy != 'shared'`, `scripts/live_adaptive.py:130`; LMCache default eviction, believed LRU — TODO verify); V3; dev-only: fixed, original adaptive, slow, reuse.
- **V3 box** (~10 lines): repeat-aware demand; 50% floor split equally; equal prior 0.05 arrivals/s; decide ≥ 30 s apart and after ≥ 20 arrivals; 5% deadband; 10% max move; whole-prefix rounding. TODO(team): copy exact constants from `policy/candidates.py`.
- **Design decisions:** native vLLM prefix caching off; whole-prefix units; private prefixes per tenant.
- **Execution plans compared:** static partition (equal), dynamic partition (V3), no partition (shared). In CPU simulation: no partition with LRU, bounded second-sighting admission (`admit2`) or S3-FIFO; the bridge replay also runs equal (per-tenant LRU) on the same traces.

## 5. Experimental methodology (0.80 page)

Rubric: Setup, data and baselines (4); Implementation (3).

- **Table 2 (setup card).** ASU Sol, 1x A100-SXM4 80 GB, 16 cores, 192 GiB RAM; Apptainer `vllm-cu129-nightly-0426.sif`; vLLM + LMCache (`LMCACHE_CHUNK_SIZE=256`, `LMCACHE_LOCAL_CPU=True`, `LIVE_CAPACITY_GIB=128`, `PYTHONHASHSEED=0`). TODO(team): exact vLLM/LMCache/CUDA/PyTorch versions from the run logs. Model: Qwen2.5-32B-Instruct BF16, revision `5ede1c97…`, max-num-seqs 4, gpu-utilization 0.92, max-model-len 4,352. Why: KV is 1 GiB per prefix, so cache pressure is real; fits one A100.
- **Evidence-set table** (E1/E2/E3, from the top of this file, shortened).
- **Data and workload** (spell out the data flow — the professor called this "very important"):
  - E1/E2 synthetic: seeded random token IDs (100–19,999), 4,096-token prefix + 64-token suffix, 32 output tokens, greedy, `ignore_eos`; 256 prefixes total; Poisson 0.5 req/s; hot weight 3; shift/scan/burst; 1,200 s, warm-up 600 s, shift 900 s.
  - E3-B LooGLE-derived controlled workload: same arrivals, tenants, patterns, lengths; only prompt content is real (4,096-token document windows + real questions). Tenant assignment, arrivals, shift and scan are synthetic. Disclose truncation; disclose any synthetic suffix. 256 distinct reusable prefixes verified by token/chunk identity; scan windows disjoint and never recycled. Dataset card facts [M, `loogle-20261129/workload/DATASET-CARD.md`]: scan windows from 121 other documents, worst cell uses 332 of 783; questions ≤ 200 tokens (median 21); skewed popularity inside a tenant, 39–49 effective prefixes of 64 (Gini 0.30–0.39). LooGLE itself: 776 documents, 6,448 questions [M, arXiv 2311.04939 v2].
  - E3-A: 20 deterministic LooGLE prompts with evidence retained; sequential and fixed concurrent schedules (max_num_seqs=4); conditions cache-off x2, cold, warm, eviction/refill, re-warm; three schedules (sequential, fixed group of 4, staggered); LMCache 32 GiB in this job; hit/miss/eviction confirmed per condition [M, E3-A].
  - E3-C: Mooncake FAST25-release `conversation_trace.jsonl` and `toolagent_trace.jsonl` (never `synthetic_trace.jsonl` as real); arrival times, lengths and chained 512-token block hashes, no prompts, no tenant IDs; modeled capacities 64/128/256 GiB at 256 KiB/token; prefix-chain validity (a block hits only if all earlier blocks of that request hit). Commit `d936855e`; sha256 `b8cbb061…` (conversation), `48a2db1a…` (tool/agent) [M].
- **Baselines.** Equal (real baseline), shared (LMCache default, no quotas), V3 (ours). CPU simulation: aggregate LRU, bounded second-sighting admission and S3-FIFO (E3-C, PIV-01); plus equal in the bridge replay (PIV-02). Framing: isolation vs admission are two answers to C4; we compare them on the same traces only in simulation. FairCache is not a baseline. Professor's rule: every core metric for every baseline, or drop it. Held-out tables: equal/V3/shared only; the 7-policy screen is labeled "dev seed only".
- **Metrics** (exact labels; "on time" ≠ hit rate):
  - Primary (E1, E3-B): attainment@1s, after-shift window [900, 1200) s.
  - Secondary: before-shift [600, 900) and full [600, 1200) windows; median and nearest-rank p95 TTFT; all attainment thresholds; reuse fraction (cache metric, not accuracy); occupied bytes and evictions (E3-B); TPOT and joint SLA (TTFT ≤ 2 s and TPOT ≤ 100 ms) — for E3-B only after the estimator is verified and used identically for all methods; per-tenant harm (> 5 pts worse than equal, pooled, full window) plus gains and sample counts.
  - E2: median TTFT per phase and tenant, p95 (aggregate only; per-tenant p95 withheld < 100 requests), reuse.
  - E3-A: exact sequence agreement, number of affected prompts, first differing position, per condition. Agreement is NOT answer accuracy.
  - E3-C: reusable prefix tokens, full/partial-hit fractions, evicted bytes, admissions/rejections, data + metadata memory, replay CPU cost. Simulated only.
  - Not measured: answer accuracy, max throughput, dollar cost.
- **Protocol.** Paired by seed (identical trace hash per cell). Policy order rotated. Selection rule frozen in advance (`tools/select.py`). Runs count only if valid, 0 problems, 0 errors; failures reported; at most one documented infrastructure retry per cell in E3-B.

## 6. Results and analysis (1.80 pages)

For each experiment: which RQ, main observation, why, lesson.

### 6.1 RQ1: feasibility and output agreement (0.25 page)
- [M] The 128 GiB cache filled and served: the 4-tenant live stress run large32-stress01 peaked at 128.0 GiB, reached 99% at ~727 s, hit 0.18 s vs miss 1.77 s. (127.996 GiB is a separate offline 7B-layout fill, job 976316; do not merge the two runs.) Held-out runs at 600 s: every equal/shared run ≥ 95% full, every V3 run ≥ 91% (`versions-and-constants.md` §4).
- **Correctness limitation (E3-A investigated it but did not establish correctness)** [R, E2]: "Seven selected prompts matched in sequential tests, including forced eviction and refill. Concurrent warm-cache runs sometimes produced different tokens." We therefore make no claim that cached serving is output-identical under concurrency.
- E3-A result [M, E3-A, Sol job 2681788, 20 LooGLE-derived prompts, 128 greedy tokens; evidence `sol-recovery-20261125/overnight-20261129/agreement-2681788/`, `analysis.txt`]. Inline table (prompts identical / 20 vs cache-off, same schedule):

  | Schedule | off repeat | cold | warm | evicted | re-warm |
  |---|---|---|---|---|---|
  | Sequential | 20 | 20 | 20 | 20 | 20 |
  | Concurrent, fixed group of 4 ("grp") | 20 | 20 | 8 | 20 | 6 |
  | Concurrent, staggered ("stg") | 20 | 7 | 7 | 7 | 6 |

  Also [M]: concurrent cache-off vs sequential cache-off 10/20 (grp) and 8/20 (stg). Warm TTFT faster than cold on 20/20 prompts in every schedule (median ratio 0.03–0.09). At each divergence from the cache-off output, the top-2 log-probability margin was 0.0–0.25 (near ties).
- Text: "Served one at a time, outputs from the cache were token-identical to recomputation in every condition, including after eviction and refill. Under concurrency, outputs already depend on the batch schedule without any cache (cache-off concurrent vs sequential: 8–10/20 identical), while a fixed concurrent schedule is repeatable (20/20). With the cache on, divergence appears where cache hits change request timing (warm/re-warm in the fixed group; all conditions in the staggered schedule), and only at near-tie tokens."
- Explanation [I]: a hit skips prefill, so the request joins different batches; a different batch composition changes BF16 reduction order, which flips near-tie argmax tokens. We did not instrument batch composition, so this is an inference.
- Claim boundary: sequential agreement was 20/20 in every cache condition [M], but correctness is NOT established (20 greedy prompts; concurrent cache-on divergence unexplained by measurement). Do not claim "cached KV is correct" or "output-identical under concurrent cached serving". Agreement is not answer accuracy. State this as its own limitation.
- Consequence for E3-B/E3-D (COR-02, USER DECISION 2026-11-29 17:03, `OVERNIGHT-STATUS-20261129.md`): their performance results count as evidence for latency metrics only (TTFT, TPOT, att@thresholds, hit/reuse), because outputs are a fixed 32 tokens with `ignore_eos`. Still forbidden: any claim of identical outputs under concurrent cached serving. E3-D stays descriptive for a separate reason: only 1 complete seed.

### 6.2 RQ2: can adaptive quotas improve on equal quotas? (0.50 page)
- [M, E1] Original adaptive lost 9/9 vs equal. Why: churn (seed 11: 205 updates, 351 vs 207 GiB evicted, 74–76 vs 127.6 GiB occupied, 163 vs 111 repeat misses). Lesson: moving space costs refills.
- [M, E1] V3 selected on dev seed 601 at N=4 and 8 (35.4 vs 32.0; 36.1 vs 32.1). Held-out: 13 wins, 12 losses, 11 ties of 36; mean −0.08 pts (**Fig. 2**).
- [M, E2, separate paragraph or table] Teammate's 9 runs (seeds 811/823/839, N=4, shift), median TTFT: **before the shift V3 was faster than equal on 3/3 seeds** (1,196 vs 1,240; 1,149 vs 1,267; 1,154 vs 1,243 ms); **after the shift V3 was slower on 3/3** (1,159 vs 892; 1,277 vs 1,275; 1,159 vs 1,154 ms) — but two of those three gaps are only 2–5 ms; only seed 811 (+267 ms) is large. B's quota first exceeded A's 264/177/235 s into the 300 s post-shift window [R]. Checked: the ALL rows of `pressure-results.csv` match these numbers.
- Why V3 ties [I]: at N=32 it never changed a quota (9/9 runs); at N=4/8 it lags after the shift (new hot tenant 31% vs 37% on time in the first 100 s, then 44% vs 41%). E2's late quota crossover is the same lag seen directly. Uniform prefix choice means hit rate = space held / pool, so the best static gain is small (corner solution 0.667 vs 0.50 at N=4).
- Exploratory [M, E1, not pre-registered]: settled pre-shift window, V3 beat equal at N=4 on 5/5 shift and 3/3 burst seeds (+7.3, +6.4 pts). E2's pre-shift medians point the same way — independent seeds, different metric; say "consistent with", not "confirms".
- Lesson: adaptation pays only if imbalance lasts much longer than detection lag + refill time.
- Team decision: Fig. 2 uses balanced 3-seed E1 numbers (4-tenant shift 41.2/40.1/44.1); 5-seed row (41.5/40.9/44.6) in a footnote.
- E3-D (v3n live, N=32) [M; `v3-prior-20261129/sol-cpu-ana04-20261129/out-2703857/`, frozen `v3-prior-20261129/FREEZE-v3n.md`]: **incomplete**, 5/9 valid (outage, then stopped for deadline and scope). Frozen analysis returns "invalid" (seed 852 has no valid equal run); no pre-registered result. Seed 851, descriptive only: v3n made 22 moves (as predicted), V3 none; after the shift v3n was 2.7 pts below V3 and equal; both frozen flags trigger (15/32 harmed, worst −25), near noise with one seed. Replay of logged moves exact (0/22/0/21; smoke 3).

### 6.3 RQ1: when does sharing help, and when do equal quotas protect tenants better? (0.45 page)
- [M, E1] Shared +2.4 to +4.7 pts on shift and burst at every N; 0/12 scan wins. Scan harm: 3/4, 7/8, 10/16, 14/32 tenants; V3 0 at every N. Worst shift tenant under sharing −6 (N=4) to −20 (N=32). V3 has some harmed tenants on shift/burst — no policy is harmless. Scan harm fraction is not monotonic (75/88/62/44%).
- **Table 3**: harm + TPOT + joint SLA under scan. TPOT median shared/equal/V3: 80.3/69.4/53.2 ms (N=4), 68.8/52.6/52.8 (N=8); joint SLA N=4: 36.9/49.1/53.1% [M, E1].
- [M, E2] Shared had the lowest pre-shift median on 3/3 seeds; under V3, tenant D's post-shift median was 970/449/683 ms higher than under equal [M from the E2 CSV; only 27–28 D requests per run] — a per-tenant cost that the aggregate hides.
- Why [I]: LRU is not scan-resistant; one-time prefixes occupy ≈ λ_scan × T_cache (Che): ~70/45/26/15 GiB at N=4/8/16/32; predicted shared scan reuse 0.15 vs 0.17 observed at N=4. Misses are 4,096-token prefills interleaved with decode, so TPOT rises. Shared wins on shift because LRU follows demand with zero lag, taking space from quiet tenants.
- Lesson: per-tenant metrics are required; averages hide one-sided harm.

### 6.4 Queueing sanity check (0.05 page, may fold into 6.2)
M/G/1, service 0.18/1.77 s, h ≈ 0.52, λ = 0.5: ρ ≈ 0.47, mean wait ≈ 0.7 s, predicts ~38% on time vs ~41% observed [I]. Confound: hot share 50/30/16/9% at N=4/8/16/32 [M].

### 6.5 External check: LooGLE-derived controlled workload (0.35 page; full Table 4 in DRAFT.md §6.4)
- **Table 4**: N=4, shift and scan, seeds 801–803, equal/V3/shared; att@1s (after, before, full), median, p95, reuse, occupied GiB, evictions, harmed tenants (with gains and n), TPOT/joint SLA if estimator verified. Wins out of 3 vs equal.
- Predictions (from `agreement/FREEZE-loogle.md`): ranking reproduces (shared ≥ equal on shift; shared collapses on scan; V3 ≈ equal) [H]. A reversal is a meaningful result; do not insist on replication.
- Result [M, E3-B, 18/18 valid; `loogle-20261129/sol/cpu-validate-20261129/out-2688288/summary.json`]:
  - **scan:** equal 22.4; shared 10.6 (−11.8, W/L/T 0/3/0, 3/4 harmed); V3 23.2 (+0.8, 2/0/1, 0/4 harmed).
  - **shift:** equal 54.0; shared 54.6 (+0.5, 2/1/0, 2/4 harmed, A gains +21.6); V3 51.1 (−2.9, 1/2/0, 2/4 harmed).
  - The tier reached 128 GiB in every run.
- Predictions: H1 held weakly. H2 held. H3 held on scan; on shift it missed the ±2 band (−2.9) without meeting the falsifier. H4 held (equal shift reuse 0.644 > 0.52). H5 not assessed (no pilot P4 record).
- Disclosure: 7 cells were rerun on Nov 29, 13:17–14:30, each with at most one infrastructure retry; same image, code, rows and GPU model.

### 6.6 RQ3: scan-resistant policies, reuse vs writes (CPU simulation) (0.20 page)
E3-C passed its gates (16/16 + 7/7 tests; coordinator re-ran the 12 primary cases from the pinned traces: identical). Source: `mooncake-replay-20261129/RESULTS.md`, figures in `figures/`.
- **Fig. 3** [M, CPU simulation]: chain-valid token hit rate vs modeled capacity, LRU vs second-sighting admission (ghost history = 1x cache blocks, frozen):

  | Trace | 64 GiB | 128 GiB | 256 GiB |
  |---|---|---|---|
  | conversation, LRU → admit | 4.30 → 4.60 (+0.30) | 4.59 → 5.32 (+0.73) | 5.64 → 7.11 (+1.47) |
  | tool/agent, LRU → admit | 34.94 → 35.23 (+0.29) | 35.24 → 35.78 (+0.54) | 36.01 → 37.03 (+1.02) |

  Admission won all 6 trace × capacity pairs and wrote 98.9–99.9% fewer bytes. Both stay far below the infinite-cache bound (37.4% conversation, 57.1% tool/agent).
- Why [I]: the traces carry 10–14 GiB/s of new KV (20–27× our live load), so LRU turns the cache over every 5–25 s; 75–77% of unique tokens are never reused, and admission filters them out. Most multi-turn reuse sits at 0.5–4 TiB stack distance, out of reach at any tested size.
- Caveats: the primary admission setting is conservative (the cache never filled at 64/128 GiB); the 4× history sensitivity raised gains to +4 to +6 pts but is a sensitivity result, not a selected setting. The traces are cluster-level with no node or tenant IDs, so this models one small aggregate pool. Admission is an established mechanism (S3-FIFO/TinyLFU), not our novelty. CPU simulation only: no TTFT, TPOT, answer quality or tenant fairness.
- S3-FIFO on the same traces [M, CPU simulation; `mooncake-replay-20261129/RESULTS-PIV01.md`]: highest useful hits in 6/6 pairs (+0.35 to +2.26 over LRU, +0.06 to +0.79 over `admit2`), but only 0.4–2.5% fewer writes than LRU.
- Bridge replay of our own live traces [M, CPU simulation; `loogle-20261129/workload/bridge/RESULTS-bridge.md`, Sol job 2688331; validated within 1.5 pts for LRU-family policies only]: under scan equal quotas had the highest reuse on every trace (E1 29.0 vs shared 16.9 / `admit2` 13.5 / S3-FIFO 17.6; E3-B 31.8 vs 19.2 / 21.8 / 22.1); `admit2` cut writes 45–88% vs shared. Mechanism [M, `bridge/diagnostics.json`]: one structural miss on each prefix's first reuse (11–25 per run E1, 8–22 E3-B), not a too-small history.
- Data facts for §5: Mooncake commit `d936855e`, `FAST25-release/traces/conversation_trace.jsonl` (12,031 rows, sha256 `b8cbb061…`) and `toolagent_trace.jsonl` (23,608 rows, sha256 `48a2db1a…`); 512-token block hashes; Apache-2.0 repo license.

## 7. Key findings and research insights (0.40 page)

Observation / Explanation / Insight for each.
1. V3 ties equal on held-out seeds (E1); E2 shows the same post-shift lag. → Gains are small under uniform reuse; lag and prior cancel them. → Adaptive quotas pay only when imbalance lasts much longer than detection + refill time.
2. Original adaptive loses everywhere. → Churn. → Count the cost of moving cache space.
3. Shared wins on average, collapses under scan, harms most tenants. → LRU not scan-resistant. → Protect reusable prefixes before sharing, by isolation or admission. On recorded Mooncake traffic, admission beat LRU in 6/6 cases (+0.3 to +1.5 pts) and wrote ~99% fewer bytes [M, simulation, `mooncake-replay-20261129/RESULTS.md`]. On our own scan traces, isolation (equal quotas) kept more reuse than `admit2` or S3-FIFO; admission pays one guaranteed miss on each prefix's first reuse [M/I, simulation, `loogle-20261129/workload/bridge/RESULTS-bridge.md`].
3b. Admission cut writes sharply (≈99% Mooncake; 45–88% our traces) without keeping the most reuse. → Reducing writes and protecting tenants are different objectives.
4. The dev-seed winner did not replicate. → Separate tuning and test data.
5. Output agreement investigated, correctness NOT established: sequential outputs were 20/20 identical in every cache condition, but concurrent serving is schedule-dependent even without a cache, and cache hits shift the schedule; divergence occurs only at near-tie tokens [M/I, E3-A]. → Claim latency effects, not output identity, under concurrency.
6. Real-document check (E3-B, 18/18): ranking held. Shared collapsed on scan (−11.8, 0/3, 3/4 harmed); V3 and shared stayed within 3 points of equal on shift [M]. → Scan pollution is a property of the cache policy, not of random prompts.

## 8. Conclusions and future work (0.25 page)

- Equal quotas are the best-supported simple default at 4–32 tenants here; dynamic quotas gave no held-out gain; sharing trades a small average gain for large losses under scan.
- Future work: admission whose history fits the reuse gap or uses tenant identity, then a live hook gated on correctness checks [H]; a calibrated cost model (PIV-04 not done); v3n with more seeds (E3-D incomplete) [H]; fixed-skew workload; cache as large as the working set; FairCache on the same harness; skewed popularity and cross-tenant shared prefixes; load sweep; more seeds and models; answer-quality evaluation with longer outputs.

## 9. Individual contributions (0.15 page)

Use `contributions-template.md`. TODO(team) fills it.

## References (extra pages)

All papers in `related-work.md` + Qwen2.5, LooGLE, Mooncake traces (repo + commit), vLLM, LMCache, ASU Sol acknowledgement. Check every "unverified" venue before submission.

---

## Checklist mapping (assignment §11)

| Checklist item | Where |
|---|---|
| 11-pt, ≤ 6 pages excl. references | Budget above |
| Problem, motivation, RQs | §1 |
| Papers and systems cited | §2, references |
| Queries/tasks/workloads described and motivated | §5 data; §4 execution plans |
| Technical challenges | §3.2 |
| Problems encountered and how addressed | §3.3 + `changes-and-problems.md` |
| Method in sufficient detail | §4, Fig. 1, Table 1, V3 box |
| Our work vs existing systems | §4 Fig. 1 labels; §1 |
| Environment, models, datasets, workloads | §5, Table 2 |
| Baselines and metrics | §5 |
| Results address RQs | §6.1–6.6 (RQ1 §6.3, RQ2 §6.2, RQ3 §6.6) |
| Analyzed, not just reported | §6 "why" text, §7 |
| Conclusions, observations, insights | §7 |
| Future directions | §8 |
| Individual contributions | §9 |
| All external resources cited | References |

## Open decisions for the team

1. Title: "Multi-Tenant CPU KV-Cache Sharing: Quotas, Admission and Tenant Harm" (decided); "Cost-Aware" dropped.
2. 4-tenant shift: 3-seed balanced row in Fig. 2, 5-seed row in a footnote (proposed).
3. E2 presentation: separate small table or one paragraph in §6.2 (proposed: paragraph + numbers, no merged table).
4. Whether the 7-policy dev screen gets a table or one sentence.
5. Which E3 parts go in, decided only after their gates pass.
6. LaTeX template (IEEE or ACM double column).
7. Deck fixes (team plan): remove the tuning-only 19.9% headline, the "Cost-Aware" title, and the obsolete "larger scale unverified" statement.
