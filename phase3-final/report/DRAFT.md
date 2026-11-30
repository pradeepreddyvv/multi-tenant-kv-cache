# Final report draft

- **Status:** first draft, written 2026-11-29 by the report session after the user approved `RESEARCH-PIVOT.md` (12:28 MST).
- **Covered here:** every section except E3-B. PIV-01 (S3-FIFO) and PIV-02 (bridge replay) were filled at 12:44 MST from their verified RESULTS files.
- **E3-B filled 2026-11-29 (report session):** 18/18 runs valid. Source: `loogle-20261129/sol/cpu-validate-20261129/out-2688288/summary.json` and `endpoints.stdout.txt`, from Sol CPU job 2688288, with SHA-256 verified against OUT-SHA256SUMS. The output is identical to the superseded local `analysis-E3B-20261129/`. Predictions are marked against `agreement/FREEZE-loogle.md` §8. Table 5 was updated to bridge v2 (all 18 E3-B runs; Sol job 2688331), recomputed by the report session from `predictions.tsv` and `diagnostics.json`.
- **Sources:** numbers come from `OUTLINE.md` (which cites the evidence files) and, for §6.5, from `mooncake-replay-20261129/RESULTS-PIV01.md` and `loogle-20261129/workload/bridge/RESULTS-bridge.md`. The bridge replay (PIV-02) was reproduced byte-for-byte on ASU Sol (CPU job 2688286; checked by the report session), so it may be cited as produced on Sol. E3-C and PIV-01 were re-run on ASU Sol (CPU job 2688332) and reproduced the local results exactly, all simulation counts included. Only timing fields differ, plus one exploratory summary (`tenant-summary.json`, 7 values) that differs in the 16th significant digit, because Python 3.12 changed float `sum()` to compensated summation (re-derived by the mooncake worker in 12/12 rows; `mooncake-replay-20261129/STATUS.md`).
- **Tags:** delete them in LaTeX, but keep the meaning.
  - **[M]** measured;
  - **[I]** inferred;
  - **[H]** hypothesis;
  - **[R]** reported by a teammate;
  - (No placeholder tags remain as of 2026-11-29 18:47 MST. The title and the story sentence were decided by the user (relayed by the coordinator 2026-11-29 21:47 MST). Open team items are marked **TODO(team)**.)
- **Evidence sets:** E1, E2 and E3 never share a table, an average or a win count.
- **Word budget:** about 3,300 words of body text plus 3 figures and 4 tables, about 6 pages at 11-pt double column. Check this in LaTeX (RPT-08).
- **Title (RPT-09, decided by the user 2026-11-29 21:47 MST):** "Multi-Tenant CPU KV-Cache Sharing: Quotas, Admission and Tenant Harm". The earlier proposal was "…Allocation: Latency and Isolation Trade-offs". PIV-04 (a calibrated cost model) was not done, so "cost-aware" stays dropped.

---

## Abstract (≈150 words)

Several tenants often share one LLM server and reuse long prompt prefixes. Keeping the prefix KV cache in CPU memory lets a repeated prefix skip prefill, but the CPU tier is still too small for every tenant. We built per-tenant quotas into vLLM with LMCache and measured three ways to share a 128 GiB CPU KV tier on one A100: equal quotas, a cautious demand-following quota policy (V3), and one shared pool. The study has 225 valid runs with 4 to 32 tenants and held-out seeds. V3 showed no consistent advantage over equal in our tested workloads (13 wins, 12 losses, 11 ties in 36 held-out comparisons). The shared pool gained 2.4–4.7 points on shift and burst workloads but lost every scan comparison and harmed up to 14 of 32 tenants. In CPU simulation of recorded Mooncake traffic, second-sighting admission and S3-FIFO both improved useful cache hits slightly, and admission cut modeled writes by about 99%. On our controlled scan workloads, in a CPU replay validated against live reuse for LRU-family policies, equal quotas preserved more reuse than either admission or S3-FIFO. In simulation, admission missed each prefix's first reuse, which contributed to its lower reuse than equal quotas. Protecting tenants and reducing cache writes are different objectives. We report an output-agreement investigation; correctness is not established under concurrency. With real-document prompts (18 LooGLE-derived runs), the shared pool again lost every scan comparison (−11.8 points, 3 of 4 tenants harmed), and V3 stayed within 3 points of equal.

## 1. Introduction

**Problem.**
- Many applications share one LLM server: chat assistants, RAG pipelines and agents. Each sends long prompts that start with the same prefix again and again, such as a system prompt, a document or a tool list.
- The server can save the prefix's key-value (KV) cache and reuse it, so a repeated request skips prefill.
- GPU memory is small, so systems such as LMCache and Mooncake keep this KV in CPU memory.
- CPU memory is bigger, but it is still too small for every tenant. For Qwen2.5-32B, one 4,096-token prefix needs 1 GiB of KV (256 KiB per token) [I, from the model config]. So the question is: **how should a shared CPU KV tier be divided among tenants?**

**Why it matters.**
- In a 4-tenant live stress run (large32-stress01), a cache hit had a median time to first token (TTFT) of 0.18 s, against 1.77 s for a miss [M; `today-integration/supplemental-review/stress-supplement.json`]. That is an association between two groups of requests, not a controlled experiment.
- Who holds cache space therefore decides who waits.

**Gap.**
- Fair schedulers such as VTC and DLPM decide which request runs next, not how cache space is split.
- KV-tiering systems make reuse faster but do not isolate tenants.
- FairCache studies cache-induced unfairness with host-memory caching on vLLM and LMCache. We did not reproduce it (§2).

**Research questions.**
- **RQ1:** When does sharing help, and when do equal quotas protect tenants better?
- **RQ2:** Can adaptive quotas improve on equal quotas?
- **RQ3:** How do scan-resistant policies trade useful reuse against cache writes?
- **Precondition (not an RQ):** the 128 GiB CPU cache must work on one GPU, and we check whether serving from it changes outputs (§6.1).
- **External check:** whether the RQ1/RQ2 answers hold with prefixes derived from real documents (§6.4).
- Protecting tenants and reducing cache writes are **different objectives**; we report them separately.

**Approach.** We first isolated cache-policy behavior using controlled synthetic prefixes, then tested whether the findings persisted with prefixes derived from real documents.

**Contributions.**
1. A tenant-quota layer for vLLM + LMCache and a measurement harness with seeded, hashed traces.
2. A pre-registered measurement study (E1): 225 valid runs, 4–32 tenants, policy chosen on a development seed and confirmed on held-out seeds. A teammate's 9-run follow-up (E2) is reported separately.
3. Findings:
   - V3 showed no consistent advantage over equal (13W/12L/11T, mean −0.08 pts) [M, E1];
   - a shared pool gains on average but loses all 12 scan comparisons and harms 44–88% of tenants under scan [M, E1];
   - re-allocating cache space has a measurable refill cost [M, E1].
4. Simple models that explain the measurements: hit rate ≈ space held ÷ pool, the Che approximation, and M/G/1 [I].
5. Supplementary checks (E3), each labeled with its limits:
   - an output-agreement investigation;
   - 18 LooGLE-derived live runs with real document prefixes;
   - a CPU replay of recorded Mooncake traffic comparing LRU, second-sighting admission and S3-FIFO;
   - a validated CPU replay of our own live traces comparing the same filters with equal quotas.

## 2. Background and related work

**Prefix reuse.**
- vLLM stores KV in fixed-size blocks (PagedAttention) and can share blocks across requests [vLLM].
- SGLang keeps KV in a radix tree, evicts the least recently used leaf, and runs requests with longer matched prefixes first [SGLang].
- Both keep the cache in GPU memory.

**Larger KV tiers.**
- CachedAttention saves multi-turn KV in host memory and disk [CachedAttention].
- Mooncake pools CPU, DRAM and SSD across a cluster into one KV cache [Mooncake].
- LMCache stores KV in CPU DRAM, disk and remote stores, and plugs into vLLM through a connector [LMCache]. It is our CPU tier.
- CacheBlend reuses KV for non-prefix chunks [CacheBlend].
- These systems make reuse faster. They do not split a shared tier between tenants.

**Fairness.**
- VTC serves the client with the least weighted token service first [VTC].
- DLPM adds a deficit counter to longest-prefix-match scheduling [DLPM].
- Preble balances shared-prefix reuse against load across GPUs [Preble].
- All three decide which request runs next; we study how cache space is split.
- **FairCache** is the closest work [FairCache]:
  - It caches KV off the GPU (host memory) on vLLM + LMCache.
  - It folds compute, memory and I/O cost into one metric and spreads the cost of shared prefixes over the tenants that reuse them.
  - It manages the cache with max-min fair allocation plus a reuse-value model, evaluated mainly on LEval with 5 tenants.
  - It argues that static partitioning wastes memory when tenants differ in reuse. In our workloads every tenant reuses its prefixes equally. That is the case where equal quotas lose least, so it limits our study rather than contradicting FairCache.
  - We did not install or run FairCache, and we claim no novelty for CPU-tier caching.

**Cache admission.**
- Classic caches defend against one-time items:
  - S3-FIFO puts new objects in a small FIFO and promotes only those accessed again [S3-FIFO];
  - TinyLFU admits an item only if its recent frequency beats the victim's [TinyLFU].
- Our second-sighting filter (`admit2`) is a simpler baseline, not S3-FIFO or 2Q. It stores nothing on a block's first sighting and admits the block only when its hash is in a bounded history.
- Admission is an established mechanism, not our novelty. We implement S3-FIFO faithfully from Algorithm 1 of its paper as a literature baseline, in simulation only.

**Datasets and traces.**
- LooGLE is a long-document QA dataset (776 documents, 6,448 questions) [LooGLE]. DLPM and Preble also evaluate on it.
- Mooncake released anonymized request traces with arrival times, lengths and hashes of 512-token prefix blocks, but no prompt text and no tenant IDs [Mooncake traces, commit `d936855e`].

**Our position.** We contribute a controlled measurement of quota and admission choices for a shared CPU KV tier under demand shifts, scans and bursts, with held-out seeds and per-tenant harm. Our scan result supports, on a different stack, the premise behind FairCache and DLPM: unmanaged sharing harms some tenants.

*(Compact table: use the 7-row table in `related-work.md`. Change the S3-FIFO/TinyLFU row to "Admission | Generic cache | No | Baseline mechanism; tested in CPU simulation".)*

## 3. Problem definition, challenges and problems encountered

### 3.1 Problem
- There are N tenants, each with private prefixes, and one CPU KV budget C = 128 GiB.
- The total working set is 256 GiB, twice C.
- **Goal:** high attainment (share of requests with TTFT ≤ 1 s) overall, without large harm to any one tenant.
- **Two ways to protect reusable prefixes from one-time traffic:**
  - *isolation*, which gives each tenant its own quota;
  - *admission*, which keeps one shared pool but refuses items unlikely to be reused.

### 3.2 Technical challenges
- **C1. Tenant identity in an external cache.**
  - A per-request cache salt alone did not separate tenants on the legacy connector [R, Nov 10 diagnostic].
  - *Fix:* tenant tags in the cache keys, with a test.
- **C2. Enforcing quotas on a live, asynchronous cache.**
  - Stores happen inside the engine, and some entries are pinned.
  - *Fix:* soft quotas with an eviction pass every ~100 ms.
- **C3. Moving cache space is not free.**
  - Our first adaptive policy changed quotas 205 times in one run. It evicted 351 GiB versus 207 GiB under equal and held only 74–76 GiB of the 128 GiB [M, E1 seed 11].
  - *Fix:* V3 adds a floor, a prior, a slow cadence and capped moves.
- **C4. Scan pollution.**
  - One-time prefixes fill an LRU pool and push out prefixes that would be reused.
  - *Response:* quotas confine the damage by tenant. Admission filters by sightings, which costs one guaranteed miss on each prefix's first reuse (§6.5).
- **C5. Noisy, confounded measurement.**
  - One seed misled us: the 19.9% gain shown in our Phase 2 deck came from the tuning seed.
  - *Fix:* seeded traces with hashes, paired comparisons, a development/held-out split, and endpoints frozen before data.
- **C6. Does caching change outputs?**
  - Under concurrency, batch shapes change, so BF16 results can differ even without a cache.
  - *Response:* compare cache-on with cache-off under the same schedule, and compare cache-off with itself (§6.1).

### 3.3 Problems encountered and how we handled them
- We planned to reproduce FairCache but did not. Equal quotas are our baseline, and FairCache is related work.
- The deck's 19.9% gain came from the seed used to pick V3. On held-out seeds V3 ties equal, so we withdrew the claim and dropped "Cost-Aware" from the title.
- Reviewers noted that our prompts were random tokens. We repeated the key comparison with prompts derived from LooGLE documents (E3-B) and added an output-agreement test (E3-A). These are reported separately from the original 225 runs and from a teammate's 9-run follow-up.
- The follow-up found that concurrent warm-cache runs sometimes produced different tokens.
  - Our agreement test investigated this. Served one at a time, cached outputs matched recomputation in every condition.
  - Under concurrency, cache-on outputs differed even though repeated cache-off runs at the same schedule matched.
  - Correctness is therefore not established; we report latency effects only.
- Smaller problems:
  - Tenant isolation needed explicit tags.
  - p95 depended on the formula, so we froze nearest-rank.
  - One 32-tenant smoke run stopped on a telemetry gap; all full runs were valid.
  - A storage outage on Sol stopped several supplementary runs through the same 10-second telemetry safety check.
    - LooGLE-derived runs: the outage stopped 6 of the 18 cells through the telemetry check and kept a 7th (shared/scan/803) from starting. All 7 completed: the 6 as their single infrastructure retry (jobs 2687989–2687994) and the 7th as its first attempt (canary 2687701), so 18 of 18 are valid. The 7 fill-in cells ran on Nov 29, 13:17–14:30, with the same image, code, request rows and GPU model.
    - v3n runs: stopped at 5 of 9 for deadline and scope, not because of their results.

**Answers to the Phase 1 feedback.**
- *Professor (Sep 27): two users and 16 GB of CPU memory is not practical; use larger CPU servers on ASU Research Computing.* We moved to ASU Sol: a 128 GiB CPU KV tier on one A100, with 4 to 32 tenants (§5).
- *Peer review (Sep 28): how will the cost-check rule tell whether a quota change is worth its eviction and restoration cost?* We did not build a cost model. Our churn measurement (§3.2, C3) shows the cost is real. V3 limits it with a floor, a slow cadence and capped moves, but it does not estimate cost. A calibrated cost model was planned as an optional phase (PIV-04) and not done, so the report does not use the word "cost-aware". A cost-gated move rule is future work (§8).
- *Other peer comments:*
  - novelty of dynamic repartitioning: RQ2 gives a negative held-out answer (§6.3);
  - only two applications: now 4 to 32 tenants;
  - the 5 s and 30 s timing choices: V3 decides at most every 30 s and after at least 20 arrivals (§4);
  - the 2 s TTFT target: the primary metric is attainment at 1 s, and we also report a joint SLA at 2 s (§5);
  - the offline-replay fallback: the main results are live runs; every replay is labeled CPU simulation.

## 4. Method and system design

**Fig. 1 (architecture and data flow): `report-20261129/figures/fig1-architecture.pdf`** (RPT-06, workload-b7, Sol CPU job 2706496; provenance in `figures/FIGURES.md`).
- Request path: a seeded trace generator → an HTTP/SSE client → vLLM on the GPU (Qwen2.5-32B) → the LMCache CPU tier (128 GiB, 256-token chunks) with tenant-tagged keys.
- Quota path: a quota enforcer runs every ~100 ms and takes targets from a controller (the policy), which reads demand observations.
- Telemetry flows to an analyzer.
- **Ours:**
  - tenant tags, the quota hook and enforcer;
  - the controller and policies;
  - the trace generator, including the LooGLE option;
  - the harness, the analyzer, the agreement script and the replay simulator.
- **Reused:** vLLM, LMCache, Qwen2.5, CUDA/PyTorch and the ASU Sol cluster.

**Table 1 (policies).**
| Policy | What it does | Role |
|---|---|---|
| equal | Each tenant gets C/N | Baseline |
| shared | Same stack with quota enforcement off; LMCache eviction is LRU (`'cache_policy': 'LRU'` in all 235 run logs; `versions-and-constants.md` §2) | Shared-pool comparison |
| V3 | Cautious demand-following quotas (box below) | Our adaptive policy |
| fixed, original adaptive, slow, reuse | Screening variants | Development seed only |
| `admit2` (simulation) | Shared pool; admit a block on its second sighting within a bounded history | Admission baseline (E3-C) |
| S3-FIFO (simulation) | Faithful Algorithm 1 of the SOSP '23 paper: small FIFO (10%), main FIFO, ghost of keys, freq capped at 3, promote if freq > 1 | Literature baseline |

**V3 box.**
- **Demand signal:** demand counts repeats only.
- **Floor:** half of the cache is a floor, split equally among tenants.
- **Prior:** an equal prior of 0.05 arrivals/s per tenant smooths noisy estimates.
- **Cadence:** the controller decides at most every 30 s, and only after at least 20 arrivals.
- **Damping:** a 5% deadband and a 10% maximum move per decision.
- **Units:** quotas are rounded to whole prefixes.
- **Exact constants** (`policy/candidates.py`, sha256 `2fc2e96e…`, identical in E1 and E3-B; `versions-and-constants.md` §3): demand = repeat arrivals (prefix in the tenant's ghost LRU list, size = units) per second, EWMA 0.3 new / 0.7 old; floor 1/2 of 128 one-GiB units split equally; prior +0.05 arrivals/s; remaining units proportional; skip if movement < 5% of units; move at most max(1, units/10).

**Design choices.**
- vLLM's own prefix cache is off, so every hit comes from the CPU tier.
- Quotas count whole 1 GiB prefixes.
- Prefixes are private per tenant.
- We compare three execution plans: a static partition (equal), a dynamic partition (V3) and no partition (shared).
- In simulation, the shared pool runs with LRU, `admit2` or S3-FIFO.

## 5. Experimental methodology

**Table 2 (setup).**
- **Hardware:** ASU Sol, 1× A100-SXM4 80 GB, 16 cores, 192 GiB RAM, Apptainer image `vllm-cu129-nightly-0426.sif`.
- **Model:** Qwen2.5-32B-Instruct BF16 (revision `5ede1c97…`), max-num-seqs 4, GPU memory utilization 0.92, max model length 4,352.
- **Cache:** LMCache CPU tier of 128 GiB, 256-token chunks.
- **Versions** [M; Sol job 2706134, `rpt07-20261129/out-2706134/env.txt`, `logged-versions.txt`]: vLLM 0.19.2rc1.dev212+g8cd174fa3; LMCache 0.4.4-g6fbec463e; PyTorch 2.11.0+cu129; CUDA 12.9; cuDNN 9.17.01; FlashAttention-2 backend; `enforce_eager=True`. The same vLLM/LMCache string is logged in all 286 LMCache worker inits of E1, E3-B and E3-D. E2's versions are not verified.
- **Why this setup:** each prefix is 1 GiB of KV, so cache pressure is real, and the model fits on one A100.

**Evidence sets (kept separate).**
| Set | What | Seeds | Main metric |
|---|---|---|---|
| E1 | Original study: 225 valid runs, 4–32 tenants, synthetic prefixes | dev 601; held-out 602–604 (602–606 for 4-tenant shift) | attainment@1s |
| E2 | Teammate's follow-up: 9 runs, 4 tenants, shift | 811, 823, 839 | median TTFT (no attainment) |
| E3-A | Output agreement, 20 LooGLE-derived prompts | deterministic | token agreement |
| E3-B | LooGLE-derived live runs, 4 tenants, shift and scan | 801–803 | attainment@1s (18/18 valid) |
| E3-C | CPU replay of 2 Mooncake traces | deterministic | simulated chain-valid hits |
| E3-D | v3n live runs, 32 tenants | 851–853 | stopped at 5/9 valid (scope); frozen analysis incomplete; seed 851 descriptive only |

**Data flow and workloads.**
- **Synthetic prompts (E1, E2):**
  - Each prompt is a seeded, random 4,096-token prefix plus a 64-token suffix.
  - The model produces 32 output tokens, greedy, ignoring end-of-sequence.
  - There are 256 prefixes in total. Arrivals are Poisson at 0.5 requests/s. Each run lasts 1,200 s: a 600 s warm-up and a pattern change at 900 s.
- **Patterns:**
  - *shift:* the hot tenant changes;
  - *scan:* one-time prefixes stream in;
  - *burst:* a short surge.
- **LooGLE-derived controlled workload (E3-B):**
  - Arrivals, tenants, patterns and lengths are the same as E1. Only the prompt content is real: 4,096-token document windows plus real questions.
  - Tenant assignment, arrivals, the shift and the scan stay synthetic.
  - The corpus is pinned by hash. Scan windows come from 121 other documents and never repeat; the worst cell uses 332 of 783.
  - Questions are at most 200 tokens (median 21).
  - Popularity inside a tenant is skewed, unlike the uniform synthetic study: 39–49 effective prefixes out of 64 (Gini 0.30–0.39) [M, dataset card].
- **Agreement (E3-A):**
  - 20 fixed prompts, 128 greedy tokens each.
  - Conditions: cache off (twice), cold, warm, evicted then refilled, and re-warmed.
  - Schedules: sequential, a fixed concurrent group of 4, and staggered.
- **Recorded traffic (E3-C):**
  - The Mooncake `conversation` (12,031 requests) and `toolagent` (23,608 requests) traces, pinned by SHA-256.
  - Modeled capacities: 64, 128 and 256 GiB.
  - Prefix-chain rule: a block counts as a hit only if every earlier block of that request also hit.

**Baselines.**
- Equal is the real baseline, shared is the unmanaged pool, and V3 is ours.
- In simulation: LRU, `admit2` and S3-FIFO; in the bridge replay also equal (per-tenant LRU).
- FairCache is not a baseline.
- Every core metric is reported for every baseline. The 7-policy screen is labeled "development seed only".

**Metrics.**
- **Primary (E1, E3-B):** attainment@1s, the share of requests with TTFT ≤ 1 s, in the after-shift window [900, 1200) s.
- **Secondary:**
  - before-shift and full windows;
  - median and nearest-rank p95 TTFT;
  - reuse fraction, a cache metric, not accuracy;
  - TPOT and a joint SLA (TTFT ≤ 2 s and TPOT ≤ 100 ms);
  - per-tenant harm: more than 5 points worse than equal, pooled over seeds, full window, reported with gains and sample counts.
- **E3-A:** exact token agreement. Agreement is not answer accuracy.
- **E3-C:** chain-valid useful token hits, bytes written, evicted bytes and the infinite-cache bound. No latency or fairness claims come from simulation.
- **Not measured:** answer accuracy, peak throughput, dollar cost.

**Protocol.**
- Runs are paired by seed, with an identical trace hash per cell, and policy order is rotated.
- The selection rule and endpoints were frozen before data.
- A run counts only if it is valid with 0 problems and 0 errors. Failures are reported. Each supplementary cell gets at most one documented infrastructure retry.

## 6. Results and analysis

### 6.1 Precondition: feasibility and output agreement
- The 128 GiB cache filled and served requests: the 4-tenant live stress run (large32-stress01) peaked at 128.0 GiB retained and first reached 99% at about 727 s [M, `sol-recovery-20261125/live-20261121/results/large32-stress01/occupancy.jsonl`]. (The 127.996 GiB figure elsewhere is a separate offline single-tenant 7B-layout fill, job 976316; not used.)
- A hit took 0.18 s median TTFT against 1.77 s for a miss in that run.
- In the held-out runs, the tier was ≥ 95% full at the start of measurement (600 s) in every equal and shared run and ≥ 91% in every V3 run; five V3 runs reached 95% after 600 s [M, `versions-and-constants.md` §4; rows not cross-checked against `all-runs.json`].

**Output agreement (E3-A)**, prompts identical out of 20 against cache-off with the same schedule [M]:

| Schedule | cache-off repeat | cold | warm | evicted | re-warm |
|---|---|---|---|---|---|
| Sequential | 20 | 20 | 20 | 20 | 20 |
| Concurrent, fixed group of 4 | 20 | 20 | 8 | 20 | 6 |
| Concurrent, staggered | 20 | 7 | 7 | 7 | 6 |

- **Served one at a time**, outputs from the cache were token-identical to recomputation in every condition, including after eviction and refill [M].
- **Repeated cache-off runs at the same concurrent schedule** matched 20/20. So the cache-on differences at that schedule are not explained by concurrency alone [M].
- **Separately**, concurrent cache-off outputs differed from sequential cache-off on 10 (fixed group) and 12 (staggered) of 20 prompts [M].
- Every divergence from the cache-off output began at a near tie: the top-2 log-probability margin was 0.0–0.25 [M]. (One cache-vs-cache divergence, staggered warm vs cold, prompt 7, position 79, had margin 0.75; `agreement-report.json`.)
- **Likely explanation [I]:** a hit skips prefill, so the request joins different batches, and different batch shapes change BF16 reduction order. We did not instrument batch composition.
- **Limitation (stated on its own):** we completed the investigation, but correctness is **not** established. The test used 20 greedy prompts, and the concurrent cache-on differences are not explained by measurement. We do not claim output identity under concurrent cached serving. Agreement is not answer accuracy.
- Outputs in the latency runs are a fixed 32 tokens, so the latency metrics do not depend on which tokens were produced. By the user's COR-02 decision (2026-11-29), E3-B and E3-D therefore count as evidence for latency metrics only. No claim of identical outputs under concurrent cached serving is made.
- Warm requests were faster than cold for 20 of 20 prompts in every schedule (median TTFT ratio 0.03–0.09) [M].

### 6.2 RQ1: when does sharing help, and when do equal quotas protect tenants better?
**Answer:** sharing helps on shift and burst; under our scan workloads equal quotas preserve more reuse and harm fewer tenants. Averages hide this.

- **Average gains:** the shared pool gained 2.4–4.7 points on shift and burst at every tenant count [M, E1].
- **Scan losses:** it lost all 12 scan comparisons. Under scan it harmed 3 of 4, 7 of 8, 10 of 16 and 14 of 32 tenants; V3 harmed none.
- **Worst tenant:** under shift, the worst-off tenant under sharing lost 6 points (4 tenants) to 20 points (32 tenants).
- No policy is harmless: V3 also harms some tenants on shift and burst.
- **Table 3 (scan, E1):**

  | | shared | equal | V3 |
  |---|---|---|---|
  | Median TPOT, 4 tenants | 80.3 ms | 69.4 ms | 53.2 ms |
  | Median TPOT, 8 tenants | 68.8 ms | 52.6 ms | 52.8 ms |
  | Joint SLA, 4 tenants | 36.9% | 49.1% | 53.1% |

  Add the harm counts and gains per N in the final table.
- **E2, separate:** under V3, tenant D's post-shift median TTFT was 970, 449 and 683 ms higher than under equal (only 27–28 requests from D per run) [M, E2 CSV]. A per-tenant cost the aggregate hides.
- **Why [I]:**
  - LRU is not scan-resistant. One-time prefixes occupy about λ_scan × T_cache (Che approximation): roughly 70, 45, 26 and 15 GiB at 4, 8, 16 and 32 tenants.
  - The predicted shared scan reuse at 4 tenants is 0.15, against 0.17 observed.
  - Misses are 4,096-token prefills mixed with decoding, so TPOT rises.
  - Sharing wins on shift because LRU follows demand with no lag.
  - Equal quotas isolate cache capacity, not the shared GPU queue: scan also lowers equal's attainment (held-out 3-seed means at 4 tenants: 22.4% under scan vs 41.2% under shift; 41.5% over 5 seeds) [M, E1, `all-runs.json`].
- **Queueing check [I]:** M/G/1 with service times 0.18/1.77 s, hit rate ≈ 0.52 and λ = 0.5 gives ρ ≈ 0.47 and a mean wait of about 0.7 s. It predicts about 38% on time, against about 41% observed.
- **Lesson:** report per-tenant metrics; averages hide one-sided harm.

### 6.3 RQ2: can adaptive quotas improve on equal quotas?
**Answer:** V3 has not shown a consistent advantage over equal; adaptation delay and churn help explain its limits.

- **Original adaptive (E1):**
  - It lost all 9 of 9 comparisons with equal [M, E1].
  - The cause was churn. On seed 11 it made 205 quota changes, evicted 351 GiB versus 207 GiB, held 74–76 GiB of 128 GiB, and had 163 versus 111 repeat misses.
  - Lesson: moving space costs refills.
- **V3 (E1):**
  - V3 was chosen on development seed 601: 35.4 vs 32.0 at 4 tenants and 36.1 vs 32.1 at 8 tenants.
  - On held-out seeds it won 13, lost 12 and tied 11 of 36 comparisons, mean −0.08 points (**Fig. 2**, `report-20261129/figures/fig2-e1-heldout.pdf`, E1 only) [M, E1].
  - **V3 showed no consistent advantage over equal in our tested workloads.**
- **Teammate's follow-up (E2, reported separately; median TTFT, not attainment):**
  - Before the shift, V3 was faster than equal on 3 of 3 seeds: 1,196 vs 1,240, 1,149 vs 1,267 and 1,154 vs 1,243 ms [M, E2 CSV].
  - After the shift, V3 was slower on 3 of 3: 1,159 vs 892, 1,277 vs 1,275 and 1,159 vs 1,154 ms. Two of those gaps are only 2–5 ms.
  - The new hot tenant's quota first passed the old one's 264, 177 and 235 s into the 300 s window [R].
- **Why V3 ties [I]:**
  - At 32 tenants it never changed a quota (9 of 9 runs).
  - At 4 tenants it lags after the shift. The new hot tenant was on time for 31% of requests vs 37% under equal in the first 100 s, then 44% vs 41%. At 8 tenants: 37% vs 41%, then 43% vs 37% [`research-ideas-20261126/analysis/lag.out.txt`].
  - Prefixes are chosen uniformly, so hit rate ≈ space held ÷ pool, and the best possible static gain is small: 0.667 vs 0.50 at 4 tenants.
- **Exploratory (E1, not pre-registered):**
  - In the settled before-shift window, V3 beat equal at 4 tenants on 5/5 shift seeds and 3/3 burst seeds (+7.3 and +6.4 points).
  - E2's before-shift medians are consistent with this. They use independent seeds and a different metric.
- **v3n pilot at 32 tenants (E3-D; incomplete, descriptive only)** [M; `v3-prior-20261129/sol-cpu-ana04-20261129/out-2703857/`, Sol CPU job 2703857, frozen `FREEZE-v3n.md` scripts]:
  - v3n is a V3 variant with a weaker equal-share prior, so that it moves quotas at 32 tenants.
  - Only 5 of 9 runs are valid (storage outage, then stopped for deadline and scope). The frozen analysis on all valid runs returns **"invalid"**, because seed 852 has no valid equal run. **There is no pre-registered result.**
  - The one complete seed (851), reported descriptively:
    - v3n made 22 quota moves, as the offline replay predicted. V3 made none, also as predicted.
    - After the shift, v3n was 2.7 points below both V3 and equal (about 4 requests).
    - Under the frozen rules, both "gain under 1 point" and "harms a tenant by more than 5 points" trigger: 15 of 32 tenants, worst −25.
    - With one seed and small per-tenant samples, the harm count is near run-to-run noise. FREEZE-v3n says this even for 3 seeds.
  - Replaying each valid v3/v3n run from its logs reproduced the logged moves exactly (0/22/0/21, and 3 in the smoke run), so the live controller was the frozen one.
  - Reading: consistent with the main result. Moving quotas among 32 small tenants did not help here.
- **Lesson:** adaptive quotas pay off only when an imbalance lasts much longer than detection lag plus refill time.

### 6.4 External check: LooGLE-derived live runs (E3-B; RQ1 and RQ2 with real-document prefixes)
- **Setup:** 18 of 18 runs valid: 4 tenants, shift and scan, held-out seeds 801–803, equal / V3 / shared. The analysis code and predictions were frozen before any LooGLE data was seen. These are E3 results; they are never averaged with E1.
- **Table 4 [M, E3-B].** Mean over 3 seeds. Attainment@1s after the change is shown, with before-change and full-window values in brackets. Δ is the paired difference from equal on the same seed and trace, with W/L/T out of 3. Harm uses the full window, pooled over seeds: more than 5 points worse than equal, against equal's per-tenant n of 138–452.

| Pattern | Policy | att@1s after (before / full) | Δ vs equal (W/L/T) | median / p95 TTFT after (s) | reuse after | Tenants harmed (gained) |
|---|---|---|---|---|---|---|
| scan | equal | 22.4 (19.2 / 20.4) | — | 1.63 / 4.32 | 0.318 | — |
| scan | shared | 10.6 (9.9 / 10.1) | −11.8 (0/3/0) | 2.17 / 5.54 | 0.192 | 3 of 4: A −25.0, B −15.5, C −20.3 (none) |
| scan | V3 | 23.2 (20.2 / 21.4) | +0.8 (2/0/1) | 1.68 / 4.67 | 0.331 | 0 (none) |
| shift | equal | 54.0 (48.4 / 51.1) | — | 0.71 / 2.73 | 0.644 | — |
| shift | shared | 54.6 (58.7 / 56.7) | +0.5 (2/1/0) | 0.59 / 2.63 | 0.649 | 2 of 4: C −5.5, D −7.2 (A +21.6) |
| shift | V3 | 51.1 (56.2 / 53.7) | −2.9 (1/2/0) | 0.86 / 2.80 | 0.631 | 2 of 4: C −6.1, D −6.5 (A +15.1) |

- **Also measured:**
  - The CPU tier reached 128 GiB in every run.
  - V3 made 2.3 quota updates per run on scan and 5.7 on shift.
  - V3's decision code used about 7 ms of CPU per run (6.56 ms scan, 7.10 ms shift, Sol CPU node; machine-dependent).
- **Predictions, frozen before data (`FREEZE-loogle.md` §8):**
  - *H1, shift, shared ≥ equal:* **held, weakly.** The mean is +0.5 with 2 of 3 wins (falsifier: ≤ 1 win and mean ≤ 0). Even so, the gain is one-sided: tenant A gains while C and D are harmed.
  - *H2, scan, shared collapses:* **held.** Shared lost all 3 seeds, with a mean of −11.8 points (threshold ≤ −5) and 3 of 4 tenants harmed (threshold ≥ 2).
  - *H3, V3 ≈ equal:* **held on scan** (+0.8). **Not met on shift:** −2.9 points is outside the ±2 band. It does not reach the falsifier (more than 3 points with all 3 seeds on one side) either, since the seeds split 1 win and 2 losses. This matches the direction of the teammate's E2 finding, a post-shift lag, without proving it.
  - *H4, reuse higher than the synthetic study:* **held.** Equal's shift reuse is 0.644, above the 0.52 threshold. Absolute attainment is not comparable with E1.
  - *H5, hit/miss TTFT matches the synthetic study:* not assessed here; no pilot P4 record was found.
- **Reading:** the scan collapse and the one-sided harm of sharing do not depend on synthetic prompt content. With 3 seeds, the shift differences (+0.5 and −2.9) are small compared with the seed-to-seed spread: equal alone ranged from 50.0 to 61.1 on shift.
- **Disclosure:** 7 cells were lost to Sol storage stalls and rerun on Nov 29, 13:17–14:30. Each needed at most one infrastructure retry and used the same image, code, request rows and GPU model. Jobs 2687993 and 2687994 shared a node.
- **Status (COR-02, user decision 2026-11-29):** these results are evidence for the latency metrics (TTFT, TPOT, attainment, hit/reuse), because every request makes a fixed 32 tokens. They say nothing about output identity under concurrency, where correctness is not established (§6.1).

### 6.5 RQ3: how do scan-resistant policies trade useful reuse against cache writes? (CPU simulation)
**Answer:** admission greatly reduces writes, but does not consistently preserve the most reuse. Fewer writes is a different objective from protecting tenants, and it says nothing about latency.
- **Plots:** in the 6-page version (`DRAFT-6p.md`), Fig. 3 is `report-20261129/figures/fig3-e3b-live-and-sim.pdf`: (a) E3-B live, (b) CPU simulation of the same E3-B traces. In this long version and the deck, useful reuse and bytes written are two separate figures (Fig. 4a, 4b), so "fewer writes" is not read as "better latency". Files: `loogle-20261129/workload/bridge/figures-sol-v2/fig-bridge-reuse.png` (4a) and `fig-bridge-writes.png` (4b), built from the Sol v2 outputs (SHA256SUMS in the same folder). Mooncake panels: `mooncake-replay-20261129/figures/fig7-piv01-hits.png` and `fig8-piv01-writes.png`.

**Recorded traffic (E3-C, Mooncake)**
- **Fig. 3 / table** [M, CPU simulation], chain-valid token hit rate (%), LRU → `admit2`:

  | Trace | 64 GiB | 128 GiB | 256 GiB |
  |---|---|---|---|
  | conversation | 4.30 → 4.60 | 4.59 → 5.32 | 5.64 → 7.11 |
  | tool/agent | 34.94 → 35.23 | 35.24 → 35.78 | 36.01 → 37.03 |

- **Admission improved useful cache hits and reduced modeled writes on the tested traces.**
  - It won all 6 trace × capacity pairs by 0.3–1.5 points.
  - It wrote 98.9–99.9% fewer bytes.
  - Both policies stay far below the infinite-cache bound: 37.4% (conversation) and 57.1% (tool/agent).
- **Why [I]:**
  - The traces carry 10–14 GiB/s of new KV, 20–27 times our live load, so LRU turns the cache over every 5–25 s.
  - Three-quarters of unique tokens are never reused, and admission filters them out.
- **Caveats:**
  - The 1× history is conservative: the cache never filled at 64 or 128 GiB.
  - A 4× history gave larger gains but is a sensitivity result, not a chosen setting.
  - The traces have no tenant IDs, so this models one aggregate pool.
  - This is CPU simulation only: no TTFT, fairness or accuracy claims.
- **S3-FIFO on the same traces (PIV-01)** [M, CPU simulation; `mooncake-replay-20261129/RESULTS-PIV01.md`]:
  - S3-FIFO had the highest useful hit rate in all 6 pairs: +0.35 to +2.26 points over LRU, and +0.06 to +0.79 over `admit2`.
  - It wrote only 0.4–2.5% less than LRU, because every miss enters its small queue.
  - It kept 3.9–6.0 GiB of chain-invalid KV resident on average.
  - Wording: "S3-FIFO improved useful cache hits on the tested traces but did not reduce modeled writes."
  - Descriptive only: these traces were inspected before (E3-C).

**Bridge replay of our own live traces (PIV-02)** [M, CPU simulation; `loogle-20261129/workload/bridge/RESULTS-bridge.md` §0, v2 produced on ASU Sol CPU job 2688331 with all 18 E3-B runs; design frozen in `FREEZE-bridge.md` before any replay]:
- **Validity gate: PASS.** We replayed 34 live shared and equal runs (22 E1, 12 E3-B), each with its own timing. Simulated after-shift reuse matched live reuse within 1.48 points (threshold 3.0; mean 0.385). Replaying V3's logged quotas also matched within 1.48.
- **Scope of that check:** validated against live reuse within 1.5 points for LRU-family policies (shared, equal, V3-logged); admission and S3-FIFO predictions extrapolate the validated model. They never ran live.
- **Resolution:** differences under about 1.5 points are within model error. Paired wins/losses/ties with a 1.5-point tie are in `bridge/summary-tie1p5.txt`.
- **Table 5** (mean after-shift reuse %, same traces; E1 and E3-B rows kept separate):

  | Set / pattern | n | shared | equal | `admit2` | S3-FIFO |
  |---|---|---|---|---|---|
  | E1 shift | 5 | **53.5** | 50.3 | 49.2 | 50.4 |
  | E1 scan | 3 | 16.9 | **29.0** | 13.5 | 17.6 |
  | E1 burst | 3 | **53.1** | 51.6 | 49.9 | 50.7 |
  | E3-B shift | 3 | 64.9 | 64.4 | 61.7 | 65.0 |
  | E3-B scan | 3 | 19.2 | **31.8** | 21.8 | 22.1 |

- **Under scan, equal quotas gave the highest reuse on every trace.** Neither filter matched them:
  - `admit2` was 15.5 (E1) and 10.0 (E3-B) points below equal;
  - S3-FIFO was 11.4 and 9.7 points below.
  - On E3-B scan, both filters beat shared on 2 of 3 traces (+2.6 and +2.9 points; 1 tie each), but stayed about 10 points below equal.
- `admit2` still cut written chunks by 45–88% against shared (for example, 59 vs 506 GiB per run on E3-B scan). S3-FIFO wrote about as much as LRU.
- **Robust to the independent review:** the scan gap (equal above every alternative on every scan trace: mean gaps 9.7–15.5 points, smallest single-trace gap 5.8), `admit2` below shared on E1 shift and burst, and the write reductions.
- **Not resolvable:** S3-FIFO vs equal on E1 shift (within model error); shared, equal and S3-FIFO on E3-B shift (all within model error). On E3-B shift `admit2` was below shared on 2 of 3 traces (mean −3.2), and below equal on only 1 of 3 (mean −2.7, driven by one trace).
- **Wording:** "In a CPU replay of our live traces (validated against live reuse within 1.5 points for LRU-family policies; admission predictions extrapolate the validated model), neither bounded second-sighting admission nor S3-FIFO matched equal quotas' reuse under scan; admission reduced modeled writes."
- **Why** [M, `bridge/diagnostics.json`; interpretation I]:
  - Every hit that LRU got and admission missed was a structural second-sighting miss. Under `admit2`, a prefix's first reuse is always a miss: the first sighting is rejected, the second admitted, the third is the first hit. That is 11–25 requests per run in E1 and 8–22 in E3-B (all 34 runs; v2).
  - None were lost because the history was too small. Ghost entries never aged out in shift or burst; under scan they lived a median of 318–382 s.
  - Admission's protective hits (8–18 per run) do not offset the structural misses on E1 scan. On E3-B scan they slightly exceed them (8–17 vs 8–10), which is why admission beat shared there, though not equal.
  - **Insight [I]:** Second-sighting admission pays one guaranteed miss per (re)admission in exchange for scan protection. That pays off when most inserted blocks are never reused and the reused ones recur within the history window, as in the Mooncake traces, where the small gain came mostly from not churning one-time blocks through the cache. It does not pay off in our workload, where every non-scan prefix is reusable and is reused only a few times within a cache lifetime. Equal quotas obtain scan protection from tenant identity without that toll.
  - S3-FIFO: its small queue turns over in about 25 s (an estimate, not instrumented), so reusable prefixes rarely get promoted and it behaves much like LRU here.
- **Limits:**
  - simulation only, so no latency claims;
  - timing borrowed from each trace's equal run;
  - only 3 E3-B traces per pattern;
  - independently reviewed (read-only) by the mooncake-replay worker after the results: no correctness bugs in 5 priority areas; 3 medium and 3 low findings addressed in `RESULTS-bridge.md`;
  - the bridge's chain-invalid count is an end-state count, not comparable to PIV-01's time-averaged bytes;
  - history sizing (PIV-03, optional) is untested; the diagnostics suggest the history size is not the main limit.

## 7. Key findings and insights (Observation → Explanation → Insight)
1. **V3 showed no consistent advantage over equal (E1); E2 shows a post-shift lag.**
   - *Explanation:* under uniform reuse the possible gain is small, and lag plus the prior cancel it.
   - *Insight:* adaptive quotas pay off only when an imbalance outlasts detection plus refill time.
2. **The original adaptive policy lost everywhere.**
   - *Explanation:* churn.
   - *Insight:* count the cost of moving cache space before moving it.
3. **Sharing wins on average, collapses under scan and harms most tenants (E1).**
   - *Explanation:* LRU admits every one-time prefix.
   - *Insight:* protect reusable prefixes before sharing. On our controlled scan workloads, equal quotas preserved more reuse than `admit2` or S3-FIFO in the replay. Admission pays a guaranteed miss on each prefix's first reuse, which contributed to its lower reuse in our few-reuse workload [M/I, simulation].
4. **In CPU simulation, admission cut cache writes sharply (about 99% on Mooncake, 45–88% on our traces) without preserving the most reuse.**
   - *Insight:* reducing writes and protecting tenants are different objectives; pick the policy for the objective, and do not read fewer writes as lower latency.
5. **The development-seed winner did not replicate.**
   - *Insight:* tune and test on separate data, and freeze endpoints first.
6. **Output agreement was investigated, but correctness is not established.**
   - *Evidence:* sequential outputs matched in every condition; concurrent cache-on outputs differed at near-tie tokens (E3-A).
   - *Insight:* claim latency effects, not output identity, for concurrent cached serving.
7. **The ranking held with real-document prompts (E3-B, 18 of 18 valid).**
   - *Evidence:* under scan, shared lost all 3 seeds (−11.8 points) and harmed 3 of 4 tenants. On shift, shared (+0.5) and V3 (−2.9) stayed within 3 points of equal, with seeds split. Shared still harmed 2 of 4 tenants on shift.
   - *Insight:* pollution under scan is a property of the cache policy, not of random prompts.

## 8. Conclusions and future work
- **One-line story (first four sentences confirmed by the user):** sharing improves utilization but exposes tenants to cache pollution. Quotas protect cache space; adaptation did not consistently help. Admission improved useful reuse on the tested Mooncake traces and substantially reduced cache writes. On our controlled scan workloads, equal quotas preserved more reuse than either admission or S3-FIFO. Last sentence, written by the user (relayed 2026-11-29 21:47 MST): "On our replayed scan traces, second-sighting admission missed each prefix's first reuse, contributing to lower useful reuse than equal quotas." ("Contributing to" is deliberate: the misses are not claimed to explain the whole gap.)
- Equal quotas are the best-supported simple default here.
- **Limitations:**
  - one model and one load level;
  - tenant count and skew are confounded;
  - per-tenant samples are small at 32 tenants;
  - no answer-accuracy metric;
  - correctness under concurrency is not established;
  - admission is tested only in simulation.
- **Future work:**
  - admission whose history is sized to the reuse gap, or that uses tenant identity (PIV-03, untested hypothesis), and only then a live hook gated on correctness checks;
  - a calibrated cost model (the only design that could be called "cost-aware");
  - admission-history sizing on an untouched trace;
  - workloads with skewed and heterogeneous reuse, where FairCache argues static quotas lose;
  - FairCache on the same harness;
  - a load sweep, more models, and answer-quality evaluation.

## 9. Individual contributions
TODO(team): fill from `contributions-template.md`. Describe actual work per person, and do not write "equal contribution" (CON-01/02).

## References
Use the reference list in `related-work.md`. Also add Qwen2.5, LooGLE, the Mooncake trace repository with its commit, vLLM, LMCache, the S3-FIFO paper and an ASU Sol acknowledgement. Check every unconfirmed venue before submission (RPT-02).
