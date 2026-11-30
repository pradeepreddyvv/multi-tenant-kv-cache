<!--
DRAFT-6p.md: the 6-page cut of DRAFT.md (report session, started 2026-11-29 18:47 MST).
- DRAFT.md stays the long version. Every number here is copied from DRAFT.md, which was checked against the files named in the comments.
- Source paths are relative to DIS_ML_Main/.local-work/. Comments are for the REV-02 numbers audit; delete them in LaTeX.
- REV-02 first pass (coordinator, `report-20261129/REV02-numbers-audit.md`, 94 claims) applied 19:07: all 3 mismatches fixed, secondary citations replaced by the primary files the audit found.
- Budget: about 3,300 words of body text, at most 3 figures (Fig. 1–3) and 4 tables (Tables 1–4). Check the page count in LaTeX on Sol (RPT-05, RPT-08).
- Evidence sets: E1 (225 runs), E2 (teammate's 9 runs) and E3 (supplementary) never share a table, an average or a win count.
- Title and story sentence decided by the user (relayed by the coordinator 2026-11-29 21:47 MST). Open: TODO(team).
-->

# Multi-Tenant CPU KV-Cache Sharing: Quotas, Admission and Tenant Harm

## Abstract

Tenants sharing one LLM server reuse long prompt prefixes, and a CPU KV tier lets a repeated prefix skip prefill, but the tier is too small for everyone. We added per-tenant quotas to vLLM with LMCache and compared three ways to share a 128 GiB CPU KV tier on one A100: equal quotas, a cautious demand-following policy (V3) and one shared pool. In 225 valid runs with 4 to 32 tenants, V3 showed no consistent advantage over equal on held-out seeds (13 wins, 12 losses, 11 ties in 36 comparisons). The shared pool gained 2.4–4.7 points on shift and burst workloads but lost every scan comparison and harmed up to 14 of 32 tenants. The scan result held with prompts built from real documents. In CPU simulation, admission cut cache writes sharply, but in replays of our scan traces equal quotas kept more useful reuse than second-sighting admission or S3-FIFO. Output correctness under concurrent cached serving is not established.
<!-- src: E1 rethink-20261126/all-runs.json (225 valid; 13/12/11; shared +2.4..+4.7, 0/12 scan, 14/32). E3-B loogle-20261129/sol/cpu-validate-20261129/out-2688288/summary.json. Simulation: loogle-20261129/workload/bridge/RESULTS-bridge.md; mooncake-replay-20261129/RESULTS.md, RESULTS-PIV01.md. Correctness: sol-recovery-20261125/overnight-20261129/agreement-2681788/agreement-2681788/analysis.txt -->

## 1. Introduction

**Problem.** Chat assistants, RAG pipelines and agents often share one LLM server and repeat long prompt prefixes such as a system prompt, a document or a tool list. Reusing a prefix's key-value (KV) cache lets a repeated request skip prefill. Systems such as LMCache and Mooncake keep this KV in CPU memory, which is bigger than GPU memory but still too small for every tenant: for Qwen2.5-32B, one 4,096-token prefix needs 1 GiB of KV. How should a shared CPU KV tier be divided among tenants?
<!-- 1 GiB per 4,096 tokens: inferred from the model config (256 KiB/token); OUTLINE.md §1 -->

**Why it matters.** In a 4-tenant live stress run, a cache hit had a median time to first token (TTFT) of 0.18 s, against 1.77 s for a miss (two groups of requests, not a controlled experiment). Whoever holds cache space decides who waits.
<!-- src: today-integration/supplemental-review/stress-supplement.json (run large32-stress01, live, Qwen2.5-32B, 4 tenants; median 0.1764 s hit / 1.7726 s miss per REV02-numbers-audit.md) -->

**Gap.** Fair schedulers decide which request runs next, not how cache space is split, and KV-tiering systems do not isolate tenants (§2).

**Research questions.**
- **RQ1:** When does sharing help, and when do equal quotas protect tenants better?
- **RQ2:** Can adaptive quotas improve on equal quotas?
- **RQ3:** How do scan-resistant policies trade useful reuse against cache writes?

As a precondition we check whether serving from the 128 GiB tier changes outputs (§6.1). We first isolated cache-policy behavior with controlled synthetic prefixes, then tested whether the findings persisted with prefixes derived from real documents (§6.4).

**Contributions.** (1) A tenant-quota layer for vLLM + LMCache and a harness with seeded, hashed traces. (2) A pre-registered study (E1, 225 valid runs) with the policy chosen on a development seed and tested on held-out seeds. (3) Per-tenant findings and simple models that explain them. (4) Supplementary checks, each labeled with its limits.

## 2. Background and related work

**Prefix reuse and KV tiers.** vLLM shares fixed-size KV blocks across requests [vLLM], and SGLang keeps KV in a radix tree with LRU eviction [SGLang]; both cache in GPU memory. CachedAttention saves KV in host memory and disk [CachedAttention], Mooncake pools CPU, DRAM and SSD across a cluster [Mooncake], and LMCache, our CPU tier, plugs into vLLM [LMCache]. CacheBlend reuses non-prefix KV [CacheBlend]. These systems make reuse faster; they do not split a shared tier between tenants.

**Fairness.** VTC [VTC], DLPM [DLPM] and Preble [Preble] decide which request runs next. FairCache is the closest work [FairCache]: it manages host-memory KV on vLLM + LMCache with max-min fair allocation and a reuse-value model. It argues that static partitions waste memory when tenants differ in reuse; our tenants reuse equally, the case where equal quotas lose least, so this limits our study rather than contradicting FairCache. We did not run FairCache and claim no novelty for CPU-tier caching.

**Cache admission.** S3-FIFO promotes new objects from a small FIFO only if they are accessed again [S3-FIFO]; TinyLFU admits an item only if it is more frequent than the victim [TinyLFU]. Our second-sighting filter (`admit2`) is a simpler baseline that admits a block only when its hash is already in a bounded history. Admission is established, not our novelty.

**Data.** We use the LooGLE long-document QA dataset [LooGLE] and Mooncake's released request traces, which have block hashes but no prompt text or tenant IDs [Mooncake traces].

## 3. Problem, challenges and problems encountered

**Problem.** N tenants with private prefixes share a CPU KV budget C = 128 GiB; their working set is 256 GiB. The goal is high attainment (share of requests with TTFT ≤ 1 s) without large harm to any tenant. Reusable prefixes can be protected from one-time traffic by *isolation* (per-tenant quotas) or *admission* (one pool that refuses items unlikely to be reused).

**Technical challenges.**
- *C1. Tenant identity.* A per-request cache salt did not separate tenants on the legacy connector, so we added tested tenant tags to the cache keys.
- *C2. Quotas on a live, asynchronous cache.* Stores happen inside the engine and some entries are pinned; we use soft quotas with an eviction pass about every 100 ms.
- *C3. Moving cache space is not free.* Our first adaptive policy changed quotas 205 times in one run, evicted 351 GiB against 207 GiB under equal, and held only 74–76 of 128 GiB. V3 adds a floor, a prior, a slow cadence and capped moves.
- *C4. Scan pollution.* One-time prefixes fill an LRU pool and push out reusable ones. Quotas confine the damage to one tenant; admission filters by sightings (§6.5).
- *C5. Noisy measurement.* Seeded, hashed traces, paired comparisons, a development/held-out split and frozen endpoints.
- *C6. Does caching change outputs?* Under concurrency, BF16 results can differ even without a cache, so we compare cache-on with cache-off under the same schedule (§6.1).
<!-- C1 [R, Nov 10 diagnostic]. C3 src: sol-recovery-20261125/live-20261121/results/large32-adaptive-11/quota_updates.jsonl (205 accepted changes) and adaptive-diagnosis/diagnosis.json (E1 original comparison, 4 tenants, shift, seed 11) -->

**Problems encountered and how we handled them.**
- We did not reproduce FairCache as planned; equal quotas are our baseline.
- Our Phase 2 presentation reported a 19.9% gain for V3. It came from seed 601, the seed used to pick V3: a tuning-seed artifact, withdrawn.
- Our prompts were random tokens, so we repeated the key comparison with LooGLE-derived prompts (E3-B).
- A teammate's follow-up (E2) saw concurrent warm-cache runs produce different tokens; our agreement test (E3-A) investigated it (§6.1).
- p95 depended on the formula, so we froze nearest-rank.
- A Sol storage outage on Nov 29 stopped 6 of 18 LooGLE-derived cells through our telemetry check and kept a 7th from starting; all 7 completed that day (the 6 as their single retry). The v3n runs (E3-D) stopped at 5 of 9 for deadline and scope, not because of their results.
<!-- 19.9%: report-20261129/changes-and-problems.md lines 14 and 31. Outage: OVERNIGHT-STATUS-20261129.md lines 116 and 191–199 (6 failed cells retried as jobs 2687989–2687994; shared/scan/803 first attempt = canary 2687701); per-cell list in REV02-numbers-audit.md row 17 -->

**Answers to the Phase 1 feedback.** The professor found two users and 16 GB impractical; we moved to a 128 GiB CPU tier on ASU Sol with 4 to 32 tenants. A peer asked how a cost check would decide whether a quota change is worth its eviction cost. We built no cost model: C3 shows the cost is real and V3 limits it, so we dropped "cost-aware". Other peers asked about novelty (RQ2 gives a negative answer), only two applications (now up to 32 tenants), timing constants (§4) and the 2 s target (we use 1 s, plus a joint SLA at 2 s).
<!-- Feedback text: PROJECT-CONTEXT.md §3 (Jia Zou Sep 27; anonymous peer reviews Sep 26/28). PIV-04 not done -->

## 4. Method and system design

**Fig. 1 (architecture; `report-20261129/figures/fig1-architecture.pdf`).** Seeded traces go per tenant to vLLM, which stores KV in LMCache's 128 GiB CPU tier under tenant-tagged keys; a controller sets quotas and an enforcer applies them every 100 ms. **Ours** (blue): tenant tags, quota hook and enforcer, controller and policies, trace generator (with the LooGLE option), harness, analyzer, agreement script and replay simulators. **Reused** (grey): vLLM, LMCache, Qwen2.5, CUDA/PyTorch and ASU Sol. The dashed box is the offline CPU simulator; admission and S3-FIFO exist only there.

**Table 1. Policies.**

| Policy | What it does | Where |
|---|---|---|
| equal | Each tenant gets C/N | Live; baseline |
| shared | Same stack, quota enforcement off; LMCache's LRU eviction | Live |
| V3 | Cautious demand-following quotas (below) | Live; ours |
| `admit2` | One pool; admit a block on its second sighting within a bounded history | CPU simulation |
| S3-FIFO | Algorithm 1 of the S3-FIFO paper: small FIFO (10%), main FIFO, ghost keys | CPU simulation |

**V3.** Demand is each tenant's rate of repeat arrivals (prefixes found in its ghost LRU list), smoothed as 0.3 × new + 0.7 × previous. Half of the 128 one-GiB units are a floor split equally; the rest are split in proportion to demand plus an equal prior of 0.05 arrivals/s. It decides at most every 30 s and after at least 20 arrivals, skips moves under 5% of the units, and moves at most 10% per decision.

**Design choices.** vLLM's own prefix cache is off, so every hit comes from the CPU tier, and prefixes are private per tenant. We compare a static partition (equal), a dynamic one (V3) and none (shared); screening variants ran on the development seed only.

## 5. Experimental methodology

**Setup.** ASU Sol, one A100-SXM4 80 GB, 16 cores, 192 GiB RAM; Qwen2.5-32B-Instruct in BF16, at most 4 concurrent sequences, maximum length 4,352, eager mode. Software: vLLM 0.19.2rc1.dev212, LMCache 0.4.4, PyTorch 2.11.0 with CUDA 12.9, FlashAttention-2 backend; E1, E3-B and E3-D ran the same vLLM and LMCache builds.

**Table 2. Evidence sets (kept separate).**

| Set | What | Seeds | Main metric |
|---|---|---|---|
| E1 | Main study: 225 valid runs, 4–32 tenants, synthetic prefixes | dev 601; held-out 602–604 (602–606 for 4-tenant shift) | attainment@1s |
| E2 | Teammate's follow-up: 9 runs, 4 tenants, shift | 811, 823, 839 | median TTFT |
| E3-A | Output agreement, 20 LooGLE-derived prompts | deterministic | token agreement |
| E3-B | LooGLE-derived live runs, 4 tenants, shift and scan | 801–803 | attainment@1s (18/18 valid) |
| E3-C | CPU replay of 2 Mooncake traces | deterministic | simulated useful hits, writes |
| E3-D | v3n live runs, 32 tenants | 851–853 | 5/9 valid; descriptive only |
<!-- E1: rethink-20261126/all-runs.json. E2: pr9-review-20261128/pressure-results.csv. E3-A: .../agreement-2681788/analysis.txt. E3-B: loogle-20261129/sol/cpu-validate-20261129/out-2688288/. E3-C: mooncake-replay-20261129/RESULTS.md. E3-D: v3-prior-20261129/sol-cpu-ana04-20261129/out-2703857/ -->

**Workloads.** In E1 and E2, each prompt is one of 256 seeded random 4,096-token prefixes plus a 64-token suffix, with 32 greedy output tokens (end-of-sequence ignored). Arrivals are Poisson at 0.5 requests/s; each 1,200 s run has 600 s of warm-up and a pattern change at 900 s. Patterns: *shift* (the hot tenant changes), *scan* (one-time prefixes stream in) and *burst* (a short surge). E3-B keeps arrivals, tenants, patterns and lengths but uses real content: 4,096-token LooGLE document windows plus real questions (median 21 tokens). Scan windows come from 121 other documents and never repeat; popularity inside a tenant is skewed (39–49 effective prefixes of 64). E3-C replays the Mooncake `conversation` (12,031 requests) and `toolagent` (23,608 requests) traces at modeled capacities of 64, 128 and 256 GiB; a block counts as a hit only if every earlier block of the request also hit.
<!-- E3-B dataset facts: loogle-20261129/workload/DATASET-CARD.md (121 docs; 332 of 783 windows worst cell; questions ≤ 200, median 21; 39–49 effective of 64, Gini 0.30–0.39). E3-C: mooncake-replay-20261129/RESULTS.md (commit d936855e, SHA-256 pinned) -->

**Metrics.** The primary metric (E1, E3-B) is attainment@1s, the share of requests with TTFT ≤ 1 s, in the after-change window [900, 1200) s. We also report median and nearest-rank p95 TTFT, reuse fraction, time per output token (TPOT), a joint SLA (TTFT ≤ 2 s and TPOT ≤ 100 ms) and per-tenant harm (more than 5 points worse than under equal, pooled over seeds, full window). E3-A measures exact token agreement, which is not answer accuracy. Simulations report useful (chain-valid) hits and bytes written only. We did not measure answer accuracy, peak throughput or cost.

**Protocol.** Runs are paired by seed with an identical trace hash per cell, and policy order is rotated. The selection rule and endpoints were frozen before data. A run counts only if it has 0 problems and 0 errors.

## 6. Results and analysis

### 6.1 Precondition: feasibility and output agreement

The 128 GiB tier filled and served requests: the 4-tenant stress run peaked at 128.0 GiB retained and first reached 99% at about 727 s. In the held-out runs, the tier was at least 95% full when measurement began (600 s) in every equal and shared run and at least 91% full in every V3 run.
<!-- 128.0 GiB peak and 99% at 726.9 s: sol-recovery-20261125/live-20261121/results/large32-stress01/occupancy.jsonl (recomputed by the report session 19:07). Occupancy-at-600 s rows were not cross-checked against all-runs.json (versions-and-constants.md §4 caveat). 127.996 GiB (job 976316) is a separate offline 7B-layout fill and is NOT used here. Occupancy at 600 s: rpt07-20261129/out-2706134/occ-summary-by-policy.txt, versions-and-constants.md §4 -->

**Output agreement (E3-A).** We served 20 fixed prompts (128 greedy tokens) with the cache off, cold, warm, evicted-and-refilled and re-warmed. Served one at a time, cached outputs matched cache-off outputs on all 20 prompts in every condition. Under concurrency they did not: in a fixed group of 4, warm and re-warm runs matched in 8 and 6 of 20; with staggered arrivals, cold, warm and evicted matched in 7 and re-warm in 6. Repeated cache-off runs at the same schedule matched 20 of 20, so concurrency alone does not explain this. Every divergence from the cache-off output began at a near tie (top-2 log-probability margin 0.0–0.25). Likely, a hit skips prefill, so the request joins different batches and BF16 reduction order changes; we did not instrument this. **Correctness is not established under concurrent cached serving.** Latency runs produce a fixed 32 tokens, so E3-B and E3-D are evidence for latency metrics only.
<!-- src: sol-recovery-20261125/overnight-20261129/agreement-2681788/agreement-2681788/analysis.txt (Sol job 2681788). COR-02 user decision 2026-11-29 17:03: OVERNIGHT-STATUS-20261129.md line 215 -->

### 6.2 RQ1: when does sharing help, and when do equal quotas protect tenants better?

In E1 the shared pool gained 2.4–4.7 points of attainment on shift and burst at every tenant count (**Fig. 2**). It lost all 12 scan comparisons. Under scan it harmed 3 of 4, 7 of 8, 10 of 16 and 14 of 32 tenants, while V3 harmed none. Even under shift, sharing's worst-off tenant lost 6 (4 tenants) to 20 points (32 tenants). V3 also harms some tenants on shift and burst.
<!-- src: rethink-20261126/all-runs.json. Fig. 2: report-20261129/figures/fig2-e1-heldout.pdf (E1 only, seeds 602–604; Sol CPU job 2706496; plotted values in figures/figure-data.txt; provenance in figures/FIGURES.md). -->

**Fig. 2.** E1 held-out live results (synthetic prompts, seeds 602–604). (a–c) Share of requests with TTFT ≤ 1 s after the change, by tenant count; bars are means, dots are seeds. (d) Tenants harmed under scan (more than 5 points below equal, full window, pooled over seeds); V3 harms none.

**Table 3. E1 under scan, held-out seeds.** Harm: full window, pooled over seeds; TPOT and joint SLA: after-change window.

| | shared | equal | V3 |
|---|---|---|---|
| Tenants harmed, N = 4 / 8 / 16 / 32 | 3 / 7 / 10 / 14 | — | 0 / 0 / 0 / 0 |
| Median TPOT, 4 tenants (ms) | 80.3 | 69.4 | 53.2 |
| Median TPOT, 8 tenants (ms) | 68.8 | 52.6 | 52.8 |
| Joint SLA, 4 tenants (%) | 36.9 | 49.1 | 53.1 |
<!-- src: harm rethink-20261126/all-runs.json; TPOT and joint SLA rethink-20261126/tpot-and-joint-sla.csv -->

**Why.** LRU is not scan-resistant. By the Che approximation, one-time prefixes occupy about λ_scan × T_cache, roughly 70, 45, 26 and 15 GiB at 4, 8, 16 and 32 tenants; the predicted shared scan reuse at 4 tenants is 0.15, against 0.17 observed. Miss prefills slow decoding, so TPOT rises. Sharing wins on shift because LRU follows demand with no lag. Equal quotas isolate cache space, not the GPU queue, so scan still lowers equal's attainment (E1 held-out, 4 tenants: 22.4% under scan against 41.2% under shift). An M/G/1 model with the measured hit and miss times predicts about 38% on time, against about 41% observed.
<!-- Che and M/G/1 [I]: research-ideas-20261126/analysis/che_model.out.txt (69.6/44.7/26.4/14.7 GiB) and mg1.out.txt. 22.4 / 41.2 (3 seeds, as Fig. 2): report-20261129/figures/figure-data.txt from rethink-20261126/all-runs.json -->

**E2 (separate).** Tenant D's after-shift median TTFT under V3 was 970, 449 and 683 ms higher than under equal (27–28 requests per run), a cost the aggregate hides.
<!-- src: pr9-review-20261128/pressure-results.csv (after-shift V3 − equal, tenant D: 970.16 / 448.80 / 682.52 ms, rounded; checked 18:49 MST by the report session) -->

### 6.3 RQ2: can adaptive quotas improve on equal quotas?

Not in our workloads. Our original adaptive policy lost 9 of 9 comparisons with equal because of churn (C3). V3 won on development seed 601 (mean over the three patterns: 35.4 against 32.0 at 4 tenants; 36.1 against 32.1 at 8), but on held-out seeds it won 13, lost 12 and tied 11 of 36 comparisons, with a mean difference of −0.08 points (Fig. 2). **V3 showed no consistent advantage over equal in our tested workloads.**
<!-- src: rethink-20261126/all-runs.json (dev seed 601; held-out 13/12/11, −0.08); original adaptive 9/9 also rethink-20261126/all-runs.json -->

**Why.** At 32 tenants V3 never changed a quota (9 of 9 runs). At 4 tenants it lags after the shift: in the first 100 s the new hot tenant was on time for 31% of requests against 37% under equal, then 44% against 41% (8 tenants: 37% against 41%, then 43% against 37%). With uniform prefix choice, hit rate ≈ space held ÷ pool, so even the best static split gains little (0.667 against 0.50 at 4 tenants). Exploratory (not pre-registered): in the settled before-change window, V3 beat equal at 4 tenants on all shift and burst seeds (+7.3 and +6.4 points).
<!-- 32-tenant 0 changes: sol-recovery-20261125/scaling-n32-20261126/results/heldout-n32-v3-*/quota_updates.jsonl. Lag: research-ideas-20261126/analysis/lag.out.txt (checked 19:07). Exploratory +7.3/+6.4: rethink-20261126/all-runs.json -->

**E2 (separate, median TTFT).** Before the shift, V3 was faster than equal on 3 of 3 seeds (by 44–118 ms); after it, slower on 3 of 3 (by 267, 2 and 5 ms), consistent with the E1 lag.
<!-- src: pr9-review-20261128/pressure-results.csv (ALL rows): before 1,196 vs 1,240; 1,149 vs 1,267; 1,154 vs 1,243 ms; after 1,159 vs 892; 1,277 vs 1,275; 1,159 vs 1,154 ms -->

**E3-D (incomplete, descriptive only).** v3n, a V3 variant with a weaker prior, was meant to move quotas at 32 tenants. Only 5 of 9 runs are valid, and the frozen analysis returns "invalid" (seed 852 lacks a valid equal run): there is no pre-registered result. On the one complete seed, v3n made the 22 moves an offline replay predicted and was 2.7 points below V3 and equal, which one seed cannot separate from noise.
<!-- src: v3-prior-20261129/sol-cpu-ana04-20261129/out-2703857/ (Sol CPU job 2703857); frozen rules v3-prior-20261129/FREEZE-v3n.md -->

Adaptive quotas pay off only when an imbalance lasts much longer than detection lag plus refill time.

### 6.4 External check: LooGLE-derived live runs (E3-B)

All 18 runs are valid (4 tenants, shift and scan, seeds 801–803; **Fig. 3a**). Analysis and predictions were frozen before any LooGLE data was seen.

**Table 4. E3-B, mean over 3 seeds.** Δ is the paired difference from equal (wins/losses/ties of 3). Harm uses the full window, pooled over seeds.

| Pattern | Policy | att@1s after | Δ vs equal (W/L/T) | median / p95 TTFT after (s) | reuse after | Tenants harmed |
|---|---|---|---|---|---|---|
| scan | equal | 22.4 | — | 1.63 / 4.32 | 0.318 | — |
| scan | shared | 10.6 | −11.8 (0/3/0) | 2.17 / 5.54 | 0.192 | 3 of 4 |
| scan | V3 | 23.2 | +0.8 (2/0/1) | 1.68 / 4.67 | 0.331 | 0 |
| shift | equal | 54.0 | — | 0.71 / 2.73 | 0.644 | — |
| shift | shared | 54.6 | +0.5 (2/1/0) | 0.59 / 2.63 | 0.649 | 2 of 4 (A gains 21.6) |
| shift | V3 | 51.1 | −2.9 (1/2/0) | 0.86 / 2.80 | 0.631 | 2 of 4 (A gains 15.1) |
<!-- src: loogle-20261129/sol/cpu-validate-20261129/out-2688288/summary.json and endpoints.stdout.txt (Sol CPU job 2688288; SHA-256 checked against OUT-SHA256SUMS). Per-tenant n under equal 138–452 -->

The frozen predictions mostly held. Shared collapsed under scan on all 3 seeds; on shift it gained weakly while harming 2 of 4 tenants. V3 matched equal on scan but was −2.9 on shift, outside our predicted ±2-point band but short of the falsifier, since seeds split (equal alone ranged 50.0–61.1). The scan collapse and the one-sided harm of sharing do not depend on synthetic prompt content.
<!-- predictions: loogle-20261129/agreement/FREEZE-loogle.md §8 (H1 held weakly; H2 held; H3 held on scan, not met on shift; H4 held, 0.644 > 0.52; H5 not assessed) -->

### 6.5 RQ3: how do scan-resistant policies trade useful reuse against cache writes? (CPU simulation)

All results here are CPU simulation, not latency results.

**Recorded traffic (E3-C).** On both Mooncake traces at all three capacities, `admit2` raised the useful hit rate by 0.3–1.5 points over LRU (for example 4.59% to 5.32% on `conversation` at 128 GiB) and wrote 98.9–99.9% fewer bytes. S3-FIFO had the highest useful hit rate in all 6 cases (+0.35 to +2.26 points over LRU) but wrote only 0.4–2.5% less than LRU, because every miss enters its small queue. The traces carry 20–27 times our live load of new KV, three-quarters of unique tokens are never reused, and with no tenant IDs this is one aggregate pool.
<!-- src: mooncake-replay-20261129/RESULTS.md (admit2 vs LRU, writes, load); mooncake-replay-20261129/RESULTS-PIV01.md (S3-FIFO). Reproduced on Sol CPU job 2688332 (mooncake-replay-20261129/STATUS.md) -->

**Our own traces (bridge replay).** We replayed our live runs' requests through the simulator. As a check of the simulator (not a result), it matched live after-change reuse within 1.48 points on all 34 shared and equal runs (22 E1, 12 E3-B), so differences under about 1.5 points are model error. This covers LRU-family policies only; `admit2` and S3-FIFO extrapolate the model. Under scan, equal quotas kept the most reuse on every trace. On E1 traces, equal kept 29.0% against 16.9% for shared, 13.5% for `admit2` and 17.6% for S3-FIFO. On E3-B traces (**Fig. 3b**) it kept 31.8% against 19.2%, 21.8% and 22.1%. The smallest single-trace scan gap was 5.8 points. `admit2` still cut written bytes by 45–88% on average against shared (59 against 506 GiB per run on E3-B scan); S3-FIFO wrote about as much as LRU. On shift and burst, most differences are within model error.
<!-- src: loogle-20261129/workload/bridge/RESULTS-bridge.md §0; sol-evidence/sol-output-v2-2688331/ (predictions.tsv, diagnostics.json; Sol CPU job 2688331). Fig. 3b: report-20261129/figures/fig3-e3b-live-and-sim.pdf panel (b), E3-B traces only. The deck's bridge plots (figures-sol-v2/fig-bridge-reuse.png and fig-bridge-writes.png) are not used in the report, to keep E1 and E3 in separate figures and to stay at 3 figures. -->

**Fig. 3.** E3-B, LooGLE-derived controlled workload (4 tenants, seeds 801–803). (a) Live share of requests with TTFT ≤ 1 s after the change. (b) CPU simulation of the same 18 traces: cache reuse after the change. The simulator matches live reuse within 1.48 points for the LRU family (34 runs); admission and S3-FIFO are extrapolations and never ran live.
<!-- src: report-20261129/figures/fig3-e3b-live-and-sim.pdf (Sol CPU job 2706496); inputs out-2688288/summary.json and sol-output-v2-2688331/predictions.json + gate.json, sha256 in figures/FIGURES.md -->

**Why.** Under `admit2`, a prefix's first reuse is always a miss: the first sighting is rejected, the second admitted, the third hits. These structural misses account for every hit that LRU got and admission missed; none came from a too-small history. On E1 traces there were 11–25 per run, and on E1 scan admission's protective hits did not repay them. On E3-B traces there were 8–22 per run; on E3-B scan the protective hits (8–17) slightly exceeded the structural misses (8–10), so admission beat shared there but not equal. Admission pays off when most inserted blocks are never reused, as in Mooncake; in our workload every non-scan prefix is reused a few times, and equal quotas get scan protection from tenant identity without that toll.
<!-- src: loogle-20261129/workload/bridge/sol-evidence/sol-output-v2-2688331/diagnostics.json (structural misses, protective hits 8–18, ghost ages); interpretation [I] -->

## 7. Key findings (Observation → Explanation → Insight)

1. **Sharing wins on average but collapses under scan and harms most tenants (E1; E3-B showed the same scan collapse).** LRU admits every one-time prefix. Protect reusable prefixes before sharing, and report per-tenant metrics.
2. **V3 showed no consistent advantage over equal (E1); E2 shows a post-shift lag.** Under uniform reuse the possible gain is small and lag cancels it. Adapt only when an imbalance outlasts detection plus refill time.
3. **The original adaptive policy lost every comparison (E1).** Churn forces refills. Count the cost of moving cache space before moving it.
4. **In simulation, admission cut writes sharply (about 99% on Mooncake, 45–88% on our traces) without keeping the most reuse.** Its miss on each prefix's first reuse contributed to its lower reuse than equal quotas in our few-reuse workload. Reducing writes and protecting tenants are different objectives.
5. **The development-seed winner did not replicate (E1).** Tune and test on separate data.
6. **Correctness under concurrency is not established (E3-A).** Concurrent cache-on outputs diverged at near ties. Claim latency effects, not output identity.

## 8. Conclusions and future work

Sharing improves utilization but exposes tenants to cache pollution. Quotas protect cache space; adaptation did not consistently help. Admission improved useful reuse on the tested Mooncake traces and substantially reduced cache writes. On our controlled scan workloads, equal quotas preserved more reuse than either admission or S3-FIFO. Both admission results come from CPU simulation. On our replayed scan traces, second-sighting admission missed each prefix's first reuse, contributing to lower useful reuse than equal quotas. Equal quotas are the best-supported simple default in our setting.
<!-- Story sentence written by the user (relayed 2026-11-29 21:47 MST). "Contributing to" is deliberate: the misses are not claimed to explain the whole gap. Mechanism counts: §6.5 "Why". -->

**Limitations.** One model and one load level; tenant count and skew are confounded; per-tenant samples are small at 32 tenants; no answer-accuracy metric; correctness under concurrency is not established; admission and S3-FIFO were tested only in CPU simulation; E3-D is one seed and descriptive.

**Future work.** Admission that uses tenant identity, then a live version gated on correctness checks; a calibrated cost model for quota moves; skewed, heterogeneous reuse, where FairCache argues static quotas lose; a load sweep, more models and answer quality.

## Individual Contributions

<!-- Template only (CON-01/02). The team writes these rows from contributions-template.md. Describe each member's actual work; do not write "equal contribution". -->

<!-- Written as a list, not a table, to stay within the 4-table limit. -->
- **TODO(team): name 1.** TODO(team): components built, experiments run, analysis and figures, sections written.
- **TODO(team): name 2.** TODO(team).
- **TODO(team): name 3.** TODO(team).

## References

<!-- Merged 2026-11-29 18:53 MST from related-work.md, with venues from related-work-venues.md (RPT-02). Preble: venue from the authors' BibTeX only, confirm in a browser. FairCache and S3-FIFO author lists still TODO in related-work.md. -->

- [vLLM] W. Kwon et al. Efficient Memory Management for Large Language Model Serving with PagedAttention. SOSP 2023. arXiv 2309.06180.
- [SGLang] L. Zheng, L. Yin, Z. Xie, C. Sun, J. Huang, C. H. Yu, S. Cao, C. Kozyrakis, I. Stoica, J. E. Gonzalez, C. Barrett, Y. Sheng. SGLang: Efficient Execution of Structured Language Model Programs. In *NeurIPS 2024*.
- [CachedAttention] B. Gao, Z. He, P. Sharma, Q. Kang, D. Jevdjic, J. Deng, X. Yang, Z. Yu, P. Zuo. Cost-Efficient Large Language Model Serving for Multi-turn Conversations with CachedAttention. In *USENIX ATC 2024*, pp. 111–126.
- [Mooncake] R. Qin, Z. Li, W. He, J. Cui, F. Ren, M. Zhang, Y. Wu, W. Zheng, X. Xu. Mooncake: Trading More Storage for Less Computation — A KVCache-centric Architecture for Serving LLM Chatbot. In *FAST 2025*, pp. 155–170.
- [LMCache] Y. Liu et al. LMCache: An Efficient KV Cache Layer for Enterprise-Scale LLM Inference. arXiv 2510.09665.
- [CacheBlend] J. Yao et al. CacheBlend: Fast Large Language Model Serving for RAG with Cached Knowledge Fusion. EuroSys 2025. arXiv 2405.16444.
- [VTC] Y. Sheng, S. Cao, D. Li, B. Zhu, Z. Li, D. Zhuo, J. E. Gonzalez, I. Stoica. Fairness in Serving Large Language Models. In *OSDI 2024*, pp. 965–988.
- [DLPM] S. Cao et al. Locality-aware Fair Scheduling in LLM Serving. arXiv 2501.14312.
- [Preble] V. Srivatsa, Z. He, R. Abhyankar, D. Li, Y. Zhang. Preble: Efficient Distributed Prompt Scheduling for LLM Serving. In *ICLR 2025*. (Venue from the authors' own BibTeX only; confirm on OpenReview/ICLR proceedings in a browser before submission.)
- [FairCache] FairCache: Demystifying Cache-Induced Unfairness in Multi-Tenant Large Language Model Serving. IEEE TPDS 37(11):2390–2406, 2026. DOI 10.1109/TPDS.2026.3729988. Code: github.com/icloud-ecnu/FairCache. (authors and details TODO: re-check on the IEEE page by hand)
- [S3-FIFO] J. Yang et al. FIFO Queues Are All You Need for Cache Eviction. SOSP 2023. DOI 10.1145/3600006.3613147. (author list TODO)
- [TinyLFU] G. Einziger, R. Friedman, B. Manes. TinyLFU: A Highly Efficient Cache Admission Policy. *ACM Transactions on Storage* 13(4), 2017. DOI 10.1145/3149371.
- [LooGLE] J. Li, M. Wang, Z. Zheng, M. Zhang. LooGLE: Can Long-Context Language Models Understand Long Contexts? In *ACL 2024 (Long Papers)*, pp. 16304–16333.
- [Mooncake traces] Mooncake FAST25-release request traces (`conversation_trace.jsonl`, `toolagent_trace.jsonl`), github.com/kvcache-ai/Mooncake, `FAST25-release/`, commit `d936855e`.
<!-- repo + full commit d936855e3ae087cd013bf75855fb85c38b87875f: mooncake-replay-20261129/RESULTS.md line 12 -->
- [Qwen2.5] TODO(team): verified citation for the Qwen2.5 technical report or model card (not yet checked).
- Acknowledgement: ASU Research Computing (Sol). TODO(team): use ASU's required acknowledgement wording.
