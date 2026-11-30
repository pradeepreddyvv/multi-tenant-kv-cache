# DIS_ML (CSE 598, Team 11): complete end-to-end record
- **As of:** 2026-11-29 21:13 MST (from `date`). Compiled by the coordinator (finalize_DIS_ML).
- **What this is:** one file with everything the project did, from the proposal to tonight. It covers every experiment, every metric, the patterns we saw, the problems and the logs (job IDs, error messages, checksums, file paths).
- **What this is not:** a new analysis. Every number is copied from an existing verified file, named in each section. I computed nothing new except one check in §6 (E2 rounding).
- **Paths** are relative to `~/Documents/ChatGPT/DIS_ML_Main/.local-work/` unless they start with `summary-and-handoff/` or `outputs/` (relative to `DIS_ML_Main/`), or with `/scratch` (Sol).
- **Tags:** [M] measured · [S] CPU simulation · [I] inferred · [R] reported by a teammate or handoff, raw logs not rechecked.
- **Rule kept throughout:** E1, E2 and E3 are separate evidence sets. They never share a table, an average or a win count.

## Contents
1. Project in one page
2. Timeline, Sep 19 to Nov 29
3. System, settings and versions
4. Earlier work, Nov 10–21 (component tests, offline validation, simulation, feasibility)
5. E1: original 225-run live study
6. E2: teammate's 9 runs (PR 9)
7. E3-A: output agreement
8. E3-B: LooGLE real-document live runs
9. E3-C and PIV-01: Mooncake trace replay (LRU, admission, S3-FIFO)
10. PIV-02: bridge replay of our own traces
11. E3-D: v3n at 32 tenants (stopped at 5 of 9)
12. Cache occupancy at the end of warm-up
13. Patterns we saw (observation → explanation → insight)
14. What we can and cannot claim
15. Problems encountered and how we handled them
16. Logs: every Sol job, errors, checksums, compute
17. Files: where everything is
18. Report, presentation and audit state
19. Pending items and decisions

---

## 1. Project in one page
- **Team 11:** Venkata Pradeep Reddy Venuthurla, Akshith Reddy Ganta, Jauwaad Shams.
- **Problem:** several applications (tenants) share one LLM server. Each repeats long prompt prefixes. The server can keep a prefix's KV cache in CPU memory (LMCache) and reuse it, which skips prefill and cuts time to first token (TTFT). The CPU tier is still too small for everyone. **How should it be divided?**
- **Options tested:**
  - equal quotas, C/N per tenant;
  - adaptive quotas: the original policy, then cautious V3;
  - one shared pool with no quotas (LRU);
  - in simulation only, admission filters (`admit2`, second-sighting) and S3-FIFO.
- **Main answer:**
  - equal quotas are the best-supported simple default;
  - adaptation (V3) did not beat them on held-out seeds;
  - sharing helps averages on shift and burst, but collapses under scan and harms most tenants;
  - admission cuts cache writes but, on our scan traces, keeps less reuse than equal quotas.
- **Research questions:**
  - **RQ1:** when does sharing help, and when do equal quotas protect tenants better?
  - **RQ2:** can adaptive quotas improve on equal quotas?
  - **RQ3:** how do scan-resistant filters trade useful reuse against cache writes? (CPU simulation)

## 2. Timeline
| When | What happened | Direction after it |
|---|---|---|
| Sep 19 | Proposal: cost-aware dynamic KV repartitioning, 2 users, 16 GB | Adaptive repartitioning with a cost check |
| Sep 27–28 | Feedback. Professor: 2 users and 16 GB isn't practical; use larger ASU servers. Peers asked how the cost check works, and questioned the 2 s target and the 5 s and 30 s timings | Scale up on ASU Sol |
| Nov 10–17 | Sol feasibility. Component diagnostics on a smaller model: 127.996 GiB retained, tags, manual quotas | GPU inference + 128 GiB CPU LMCache tier |
| Nov 14 | Paper survey submitted | — |
| Nov 19–21 | Team PRs 1–7: adapter, policies, evidence tools. Live 32B feasibility (large32-stress01). Original 9-run comparison. 7-policy screen on seed 601 | Build quotas and policies |
| Nov 23 | Workshop 1. FairCache picked as the target paper; advice to keep a fallback | "Reproduce FairCache + extension" (never started) |
| Nov 25 | Phase 2 presentation. Deck claimed V3 −19.9% median TTFT | "Adaptive V3 wins" |
| Nov 25–26 | **E1, 225 valid runs**, N=4–32, held-out seeds. Finished Nov 26, 09:33 | Turning point: V3 ties equal; the 19.9% came from the tuning seed; shared collapses under scan |
| Nov 28 | **E2:** Akshith's 9 runs (PR 9) | V3 faster before the shift, slower after |
| Nov 29, 04:05 | E3 submitted: 2681785–88. FREEZE files written before any data | Test real documents, correctness, and a V3 fix at N=32 |
| Nov 29, 04:51 | **E3-A agreement** complete | Sequential identical; concurrent near-tie divergence |
| Nov 29, 06:24–09:10 | Sol /scratch (BeeGFS) outage. E3-B at 11/18, E3-D at 5/9 | Recovery mode |
| Nov 29, ~11:25–12:28 | Research pivot proposed, revised twice, **approved by the user** at 12:28 | "Isolation vs admission against scan pollution" |
| Nov 29, 12:44–14:49 | PIV-01 S3-FIFO and PIV-02 bridge replay done. Canary 2687701 plus 6 retries → **E3-B 18/18**. All CPU work re-run on Sol (user rule ~14:20) | Evidence complete |
| Nov 29, 17:01–17:03 | E3-D analysis on Sol (2703857). User decided COR-02 | Evidence frozen for writing |
| Nov 29, 18:47–19:10 | RPT-07 versions and occupancy (2706134). Figures (2706496). REV-02 audit; fixes merged into DRAFT-6p | Report content complete except user and team items |
| Nov 29, 19:10–21:13 | Deck v2 and script; contributions draft; this record | Final deck pending the user's decisions (§19) |

## 3. System, settings and versions
**Hardware and model**
- ASU Sol: one A100-SXM4 80 GB per run, 16 cores, 192 GiB RAM, Apptainer.
- Qwen2.5-32B-Instruct in BF16, revision `5ede1c97bbab6ce5cda5812749b4c0bdf79b18dd`.

**Software** [M; Sol job 2706134, `rpt07-20261129/out-2706134/env.txt`]
- **Image:** `/packages/apps/simg/vllm-cu129-nightly-0426.sif`, sha256 `31421e6384acb3813f1384c9c09e7209ed6454ae84293cde595ccb2e5146de79`.
- **Versions:**

| Component | Version |
|---|---|
| Python | 3.12.13 |
| vLLM | 0.19.2rc1.dev212+g8cd174fa3 (cu129) |
| LMCache | 0.4.4 (logged `0.4.4-g6fbec463e`) |
| PyTorch | 2.11.0+cu129 |
| CUDA | 12.9 |
| cuDNN | 9.17.01 |
| Transformers | 5.6.2 |
| FlashInfer | 0.6.8.post1 |
| Triton | 3.6.0 |
| NumPy | 2.2.6 |

- **Attention:** FlashAttention-2 backend, bundled with vLLM; the `flash_attn` pip package is not installed.
- **Same builds across sets:** the same vLLM/LMCache string appears in all **286** LMCache worker inits across E1, E3-B and E3-D. E2's versions are not verified.

**Engine settings**
- `enforce_eager=True`, BF16;
- `max_model_len` 4352, `max_num_seqs` 4, `gpu_memory_utilization` 0.92;
- vLLM's own prefix cache off, so every hit comes from the CPU tier.

**Cache**
- LMCache CPU tier of 128 GiB, set through the environment: `LMCACHE_CHUNK_SIZE=256`, `LMCACHE_LOCAL_CPU=True`, `LMCACHE_MAX_LOCAL_CPU_SIZE=128`.
- Eviction is **LRU** (`'cache_policy': 'LRU'` in all **235** run logs).
- KV per token is 256 KiB (2 × 64 layers × 8 KV heads × 128 × 2 B). So one 4,096-token prefix is exactly **1 GiB**, and the cache holds 128 prefixes.

**Workload (E1)**
- **Requests:** a seeded random 4,096-token prefix plus a 64-token suffix; 32 output tokens, greedy, ignoring end-of-sequence.
- **Load:** 256 prefixes in total (256/N per tenant), so the working set is twice the cache. Poisson arrivals at 0.5 req/s.
- **Timeline:** 1,200 s per run, with 600 s warm-up and the pattern change at 900 s. About 23 minutes per run including model load.
- **Patterns:**
  - *shift:* the hot tenant moves from A to B at 900 s;
  - *scan:* the last tenant sends one-time prefixes;
  - *burst:* the rate doubles for part of the run.
  - The hot tenant has weight 3; every other tenant has weight 1.

**Our components**
- tenant tags in cache keys;
- quota hook and enforcer (soft, a pass every ~100 ms; `live_adaptive.py:130`, `interval_s: .1`);
- controller and policies;
- seeded, hashed trace generator, with a LooGLE option;
- HTTP/SSE harness, analyzer (`endpoints.py`), selection rule (`tools/select.py`), agreement script, replay simulator.

**Reused:** vLLM, LMCache, Qwen2.5, CUDA/PyTorch and Sol.

**Policies**
| Policy | Definition |
|---|---|
| equal | Each tenant gets C/N (32 GiB at N=4) |
| fixed | Tenant A gets 3× weight (half the cache at N=4) |
| original adaptive (`policy/controller.py`) | Averages recent input volume; 20% equal floor; the other 80% by estimated demand; skip if under 5%; move at most 10% |
| slow | Counts all arrivals, 1/5 floor, no prior |
| reuse | Counts repeat arrivals, 1/5 floor, no prior |
| **V3** (cautious adaptive) | See the constants below |
| shared | Quota enforcement off; LMCache LRU |
| v3n (E3-D) | V3 with a weaker equal-share prior, so it moves quotas at N=32 (`c9ece842…`) |
| `admit2` [S] | Shared pool; store a block only on its second sighting within a bounded ghost history (1× cache blocks) |
| S3-FIFO [S] | Algorithm 1 of the SOSP '23 paper: 10% small FIFO, main FIFO, ghost of keys, frequency capped at 3, promote if frequency > 1 |

**V3 constants** [M, code]
- **Code:** `policy/candidates.py`, sha256 `2fc2e96eb70d42aac593833986f85f7d0498f83f1473fed1ce5c1c09e7a1dbc7`. It is byte-identical in phase3, scaling-all, scaling-n32 and loogle.
- **Rules:**
  - **Gate:** decide only if at least 30 s have passed since the last decision **and** there have been at least 20 arrivals.
  - **Demand:** repeat arrivals (prefix in the tenant's ghost LRU, of size = units) per second, smoothed as EWMA 0.3 new + 0.7 old.
  - **Floor:** 1/2 of the units, split equally (16 GiB per tenant at N=4).
  - **Prior:** +0.05 arrivals/s per tenant.
  - **Remaining units:** proportional to demand.
  - **Damping:** skip if the total movement is under 5% of units; move at most max(1, units/10) per decision.
  - **Unit:** 1 GiB, so 128 units.

**Metrics** (`endpoints.py`)
- **Primary:** attainment@1s, the share of requests with TTFT ≤ 1 s, in the after-shift window [900, 1200) s.
- **Secondary:**
  - before-shift and full windows;
  - median TTFT and p95 (nearest-rank, `ceil(0.95 n) − 1`);
  - reuse fraction (a cache metric, not accuracy);
  - TPOT, and a joint SLA of TTFT ≤ 2 s and TPOT ≤ 100 ms.
- **Per-tenant harm:** more than 5 points worse than equal, full window [600, 1200), pooled over seeds.
- **Not measured:** answer accuracy, peak throughput, dollar cost.

**Protocol**
- Runs are paired by seed with an identical trace hash per cell; policy order is rotated.
- The selection rule and endpoints were frozen before data (`FREEZE-*.md`).
- A run is valid only with 0 problems and 0 errors.
- Each supplementary cell gets at most one infrastructure retry.

## 4. Earlier work (Nov 10–21) [source: `summary-and-handoff/02-results.md`]
**4.1 Component diagnostics, Nov 10 (smaller model; don't pool with the 32B results)** [R]
- **Large cache:** 127.996 GiB of KV retained in 9,362 chunks, with 270 allocator-full warnings. The job's memory high-water was ~145.2 GiB, ~14.6 GiB of it reclaimable file cache.
- **Tagged identity:** 16 sequential identities over two fresh processes. First requests missed; repeated requests retrieved 768 tokens.
- **`cache_salt`:** on its own, it did **not** isolate cache identity on the legacy connector. So we added tenant tags.
- **4-tenant manual quota test:** 184 requests. A's occupancy went 42 → 0 → 126 MiB while the peers stayed at 42 MiB. All 15 of A's requests in the low-quota interval missed. A's prefix was stored and evicted 17 times (51 chunks).

**4.2 Offline policy validation (Akshith)** [R]
- **Scope:** N = 4/8/16 × seeds 11, 22, 33 × 3 policies = 27 cases, giving 3,240 windows and 30,240 tenant records.
- **Where:** Sol CPU job 2138912 (sc003, Python 3.11.18, commit 503e6b3).
- **Tests:** 23 tests, which overlap later suites; don't add them up.

**4.3 Exploratory simulation: 1,560 cases** [S]
- **Scope:** 13 policies × 6 workloads × 20 seeds (200–219).
- **Results:** best median hit gains over equal LRU, with the worst single-tenant change:

| Workload | Leading family | Gain | Worst tenant |
|---|---|---|---|
| shift | shared second-chance | +6.07 | −22.64 |
| churn | shared LRU | +11.66 | −19.51 |
| burst | shared probation | +9.47 | −18.75 |
| scan | shared LFU/probation | +11.05 | −17.02 |
| skewed reuse | shared second-chance | +5.06 | −8.70 |
| low reuse | shared LFU/probation | +0.35 | −2.27 |

- These cases are hypotheses only, not live performance.

**4.4 Live 32B feasibility, large32-stress01** [M]
- **Run:** seed 22, 4 tenants, equal, 614 valid requests.
- **Cache:** peaked at 128.0 GiB; first reached 99% at about 727 s; 233 allocation warnings.
- **Hits vs misses:** 288 full-hit and 326 miss requests. Median TTFT was **0.1764 s** for hits vs **1.7726 s** for misses (`today-integration/supplemental-review/stress-supplement.json`). This is an association between groups, not a controlled speedup.

**4.5 Original live comparison: 9 runs (part of E1)** [M]
- **Design:** equal, fixed and original adaptive; seeds 11, 29, 47. Each policy handled 621, 582 and 567 requests by seed.
- **Attainment@1s after the shift:**

| N | equal | fixed | original adaptive |
|---|---|---|---|
| 4 | 42.4 | 34.5 | 24.8 |
| 8 | 37.6 | 38.4 | 22.4 |
| 16 | 41.9 | 39.2 | 18.4 |

- **Win counts:** original adaptive lost **9/9** to equal.
- **Median TTFT vs equal** (positive = slower): +13.34% before the shift (seed range +7.44 to +50.26%) and +13.61% after (+9.15 to +17.25%).
- **Fixed:** it beat equal before the shift, and equal beat it after the shift on all 3 seeds. Against fixed, original adaptive's median change was +91.65% before and +5.13% after.

**4.6 Churn diagnosis, seed 11** [M]
| Metric | equal | original adaptive |
|---|---|---|
| reuse before / after | 40.49% / 49.32% | 26.69% / 28.72% |
| mean occupied GiB before / after | 127.63 / 127.63 | 73.95 / 76.10 |
| evicted GiB (full run) | 207 | 351.44 |
| quota updates | 0 | **205** |
| hits / first touches / repeat misses | 139 / 61 / 111 | 87 / 61 / 163 |

- The summed quota changes (~2,550 GiB) are changes to assigned limits, not bytes moved.
- An analysis process overlapped the last minute of this run.

**4.7 Seven-policy screen, seed 601 (development only)** [M]
- 622 requests per run; trace hash `89aba29a…bb20f7`.
- **Median and p95 TTFT (s):**

| Policy | median before | median after | p95 before | p95 after |
|---|---|---|---|---|
| equal | 1.152 | 1.161 | 3.038 | 3.446 |
| fixed | 0.191 | 1.225 | 2.318 | 3.424 |
| adaptive | 1.178 | 1.261 | 3.378 | 4.321 |
| slow | 0.202 | 1.155 | 2.305 | 3.320 |
| reuse | 0.246 | 1.184 | 2.984 | 3.740 |
| v3 | 0.202 | 0.930 | 2.542 | 3.725 |
| shared | 0.225 | 1.001 | 2.295 | 3.327 |

- **The 19.9% figure:** V3 had −19.85% post-shift median vs equal (~230 ms) with **4** quota updates, against original adaptive's **204**. This is the deck's 19.9%; it is from the tuning seed only. V3's p95 rose, and tenant C's post-shift median rose ~3.3%.
- **p95 caution:** that table uses the old formula, `int(0.95(n−1))`. Nearest-rank gives equal 3.914 s, v3 3.937 s and shared 3.362 s.

## 5. E1: original live study, 225 valid runs [M; `rethink-20261126/all-runs.json`, `second-reviewer-final-results.md`, `HANDOFF.md`]
**Run inventory:** every run is valid with 0 problems and 0 errors.
| Block | Runs |
|---|---|
| Original comparison (3 policies × N=4/8/16 × seeds 11/29/47) | 27 |
| Development screen (7 policies × 3 patterns × N=4/8/16/32, seed 601) | 84 |
| Held-out, balanced (3 policies × 4 N × 3 patterns × seeds 602–604) | 108 |
| Held-out extension (4-tenant shift, seeds 605–606) | 6 |
| **Total** | **225** |

- One 32-tenant smoke run failed (job 2413353) and is not among the 225.

**5.1 Development screen, seed 601** (mean attainment@1s over shift, scan and burst; selection rule in `tools/select.py`: must beat equal by ≥1.0 pt)
| N | equal | fixed | adaptive | slow | reuse | V3 | shared | pick |
|---|---|---|---|---|---|---|---|---|
| 4 | 32.0 | 26.7 | 22.3 | 31.5 | 34.1 | **35.4** | 34.3 | V3 |
| 8 | 32.1 | 28.9 | 14.9 | 32.0 | 30.2 | **36.1** | 33.3 | V3 |
| 16 | 28.0 | 25.5 | 10.6 | 24.7 | 24.3 | 26.9 | 27.2 | equal |
| 32 | 30.1 | 24.9 | 8.9 | 25.6 | 24.8 | 29.8 | 30.6 | equal |

**5.2 Held-out results, seeds 602–604** (attainment@1s after the shift; V3 W/L/T vs equal; harm = tenants more than 5 pts worse than equal, full window, pooled)
| N | Pattern | equal | V3 | shared | V3 W/L/T | shared harmed | V3 harmed |
|---|---|---|---|---|---|---|---|
| 4 | shift | 41.2 | 40.1 | 44.1 | 1/2/0 | 1/4 | 1/4 |
| 4 | scan | 22.4 | 23.7 | 11.2 | 2/0/1 | **3/4** | 0/4 |
| 4 | burst | 41.1 | 40.2 | 44.4 | 0/2/1 | 0/4 | 0/4 |
| 8 | shift | 40.8 | 40.8 | 45.4 | 2/1/0 | 1/8 | 2/8 |
| 8 | scan | 30.4 | 29.9 | 19.0 | 0/2/1 | **7/8** | 0/8 |
| 8 | burst | 40.2 | 40.9 | 44.0 | 2/1/0 | 1/8 | 2/8 |
| 16 | shift | 40.3 | 40.6 | 43.7 | 1/0/2 | 2/16 | 0/16 |
| 16 | scan | 35.2 | 35.3 | 30.9 | 1/1/1 | **10/16** | 0/16 |
| 16 | burst | 41.9 | 40.4 | 46.2 | 1/2/0 | 2/16 | 2/16 |
| 32 | shift | 41.0 | 40.6 | 43.4 | 0/1/2 | 8/32 | 0/32 |
| 32 | scan | 36.7 | 37.1 | 33.1 | 2/0/1 | **14/32** | 0/32 |
| 32 | burst | 44.1 | 44.6 | 48.8 | 1/0/2 | 6/32 | 0/32 |

- **V3 vs equal over the 36 balanced comparisons: 13 W / 12 L / 11 T, mean −0.08 pts.** Ties are exact zeros.
- **Shared vs equal:**
  - +2.4 to +4.7 pts on shift and burst at every N (exact range 2.38 to 4.74);
  - lost **12/12** scan comparisons.
- **Shared, worst single tenant on shift:** −6 (N=4), −10 (8), −18 (16), −20 (32). V3's worst on shift: −6, −6, −2, −4.
- **Scan harm** is not monotone in N: 75%, 88%, 62% and 44%.
- **Reuse under scan** (equal / V3 / shared): 29/30/17% at N=4; 38/38/27% at 8; 45/45/41% at 16; 48/48/43% at 32.
- **4-tenant shift over 5 seeds (602–606):** equal 41.5, V3 40.9 (2/5 wins), shared 44.6 (5/5). Never mix this row with the 3-seed table.
- **4-tenant shift median TTFT, V3 vs equal, 5 seeds:** +3.23%, −1.42%, −2.37%, +1.24%, −14.00%. V3 was faster on 3 of 5.

**5.3 TPOT and joint SLA under scan** (`rethink-20261126/tpot-and-joint-sla.csv`)
| | shared | equal | V3 |
|---|---|---|---|
| median TPOT, N=4 | 80.3 ms | 69.4 ms | 53.2 ms |
| median TPOT, N=8 | 68.8 ms | 52.6 ms | 52.8 ms |
| joint SLA, N=4 | 36.9% | 49.1% | 53.1% |

**5.4 V3 lag after the shift** (`research-ideas-20261126/analysis/lag.out.txt`) [M]
- **N=4:** the new hot tenant was on time 31% (V3) vs 37% (equal) in the first 100 s, then 44% vs 41%.
- **N=8:** 37% vs 41%, then 43% vs 37%.
- **At N=32**, V3 changed no quota in 9/9 held-out runs.

**5.5 Exploratory (not pre-registered):** in the settled before-shift window at N=4, V3 beat equal on 5/5 shift seeds (+7.3) and 3/3 burst seeds (+6.4).

**5.6 Simple models** [I]
- **Hit rate:** with uniform prefix choice, hit rate ≈ space held ÷ pool. The best static gain at N=4 is 0.667 vs 0.50.
- **Che approximation:** under scan, LRU holds λ_scan × T_cache of one-time data, about 70, 45, 26 and 15 GiB at N = 4/8/16/32. It predicts shared scan reuse of 0.15 at N=4; we observed 0.17.
- **M/G/1:** service 0.18/1.77 s, hit ≈ 0.52 and λ = 0.5 give ρ ≈ 0.47 and a mean wait ~0.7 s. It predicts ~38% on time; we observed ~41%.

## 6. E2: teammate's 9 runs, PR 9 (Akshith) [M/R; `pr9-review-20261128/README.md`, `pressure-results.csv`]
- **Design:** N=4, shift, equal / V3 / shared, seeds 811, 823, 839. 637, 650 and 605 successful requests per policy by seed. All 9 runs reached 128 GiB.
- **Metric:** median TTFT, not attainment, so E2 stays separate from E1.
- **Median TTFT (ms):**

| Seed | Phase | equal | V3 | shared |
|---|---|---|---|---|
| 811 | before | 1240 | 1196 | 1156 |
| 823 | before | 1267 | 1149 | 793 |
| 839 | before | 1243 | 1154 | 1153 |
| 811 | after | 892 | 1159 | 1159 |
| 823 | after | 1275 | 1277 | 1270 |
| 839 | after | 1154 | 1159 | 1155 |

- **Pattern:** V3 was faster than equal before the shift on 3/3 seeds, and slower after it on 3/3. Two of those after-shift gaps are only 2–5 ms.
- **Tenant D after the shift, V3 minus equal:** +970, +449 and +683 ms, with only 27–28 D requests per run.
  - **Rounding check (tonight):** from the CSV, 1162.68−192.52 = 970.16, 1735.45−1286.65 = 448.80 and 1183.17−500.65 = 682.52. So 449 and 683 are correct rounding. The README's 448 and 682 are truncated.
- **Tenant B vs equal:** 6 ms sooner (811), and 36 and 33 ms later (823, 839).
- **Quota lag:** B's quota first passed A's at 264, 177 and 235 s into the 300 s post-shift window [R].
- **Evictions:** V3 cut quota-driven evicted bytes by 11–17% on every seed. Fewer evictions did not mean shorter waits.
- **Correctness note in PR 9:** "Seven selected prompts matched in sequential tests, including forced eviction and refill. Concurrent warm-cache runs sometimes produced different tokens." This led to E3-A.
- **Not verified:** E2's software versions. The raw logs are not in the PR.

## 7. E3-A: output agreement [M; `sol-recovery-20261125/overnight-20261129/agreement-2681788/`, Sol GPU job 2681788, 00:32:10]
- **Design:**
  - 20 fixed LooGLE-derived prompts, 128 greedy tokens each;
  - cache states: cache-off (twice), cold, warm, evicted then refilled, re-warmed;
  - schedules: sequential, fixed concurrent group of 4, staggered.
- **Prompts identical to cache-off at the same schedule (out of 20):**

| Schedule | cache-off repeat | cold | warm | evicted | re-warm |
|---|---|---|---|---|---|
| Sequential | 20 | 20 | 20 | 20 | 20 |
| Concurrent, fixed group of 4 | 20 | 20 | 8 | 20 | 6 |
| Concurrent, staggered | 20 | 7 | 7 | 7 | 6 |

- **Concurrent vs sequential, both cache-off:** 10 of 20 prompts differed with the fixed group, 12 of 20 with staggered. So batch shape alone changes outputs.
- **Near ties:** every divergence from cache-off began at a near tie, with a top-2 log-prob margin of 0.0–0.25. One cache-vs-cache divergence (staggered warm vs cold, prompt 7, position 79) had a margin of 0.75.
- **Speed:** warm was faster than cold for 20/20 prompts in every schedule (median TTFT ratio 0.03–0.09).
- **Reading [I]:** a hit skips prefill, so the request lands in different batches, and BF16 reduction order changes. Batch composition was not instrumented. The causal test (pinned batches, ~0.5 A100-h) was never run.
- **Conclusion:** **correctness under concurrency is not established.** Sequential cached outputs are token-identical. Agreement is not answer accuracy.
- **COR-02 (user decision, ~17:03 Nov 29):** E3-B and E3-D count only as evidence for latency metrics, because outputs are a fixed 32 tokens. We make no claim of identical outputs under concurrency.

## 8. E3-B: LooGLE real-document live runs, 18/18 valid [M; `loogle-20261129/sol/cpu-validate-20261129/out-2688288/`, Sol CPU job 2688288]
- **Design:**
  - N=4, shift and scan, equal / V3 / shared, held-out seeds 801–803;
  - only the prompt content is real: 4,096-token LooGLE document windows plus real questions;
  - tenants, arrivals, shift and scan stay synthetic.
- **Corpus:**
  - pinned by hash;
  - scan windows come from 121 other documents and never repeat (the worst cell uses 332 of 783);
  - questions are at most 200 tokens (median 21);
  - popularity inside a tenant is skewed: 39–49 effective prefixes out of 64 (Gini 0.30–0.39).
- **Results:** mean of 3 seeds; Δ is paired vs equal; harm uses the full window, pooled.

| Pattern | Policy | att@1s after (before / full) | Δ vs equal (W/L/T) | median / p95 TTFT after (s) | reuse after | tenants harmed (gained) |
|---|---|---|---|---|---|---|
| scan | equal | 22.4 (19.2 / 20.4) | — | 1.63 / 4.32 | 0.318 | — |
| scan | shared | 10.6 (9.9 / 10.1) | **−11.8 (0/3/0)** | 2.17 / 5.54 | 0.192 | **3 of 4:** A −25.0, B −15.5, C −20.3 |
| scan | V3 | 23.2 (20.2 / 21.4) | +0.8 (2/0/1) | 1.68 / 4.67 | 0.331 | 0 |
| shift | equal | 54.0 (48.4 / 51.1) | — | 0.71 / 2.73 | 0.644 | — |
| shift | shared | 54.6 (58.7 / 56.7) | +0.5 (2/1/0) | 0.59 / 2.63 | 0.649 | 2 of 4: C −5.5, D −7.2 (A +21.6) |
| shift | V3 | 51.1 (56.2 / 53.7) | −2.9 (1/2/0) | 0.86 / 2.80 | 0.631 | 2 of 4: C −6.1, D −6.5 (A +15.1) |

- **Also measured:**
  - the cache reached 128 GiB in every run;
  - V3 made 2.3 quota updates per run on scan and 5.7 on shift;
  - V3's decide() used 6.56 ms (scan) and 7.10 ms (shift) of CPU per run on Sol;
  - equal alone ranged 50.0–61.1 on shift across seeds.
- **Predictions, frozen in `FREEZE-loogle.md` §8:**
  - **H1** (shift, shared ≥ equal): held, weakly.
  - **H2** (scan collapse): held.
  - **H3** (V3 ≈ equal): held on scan; not met on shift (−2.9 is outside ±2), but the falsifier was not reached either, since the seeds split.
  - **H4** (reuse higher than synthetic): held (0.644 > 0.52).
  - **H5:** not assessed.
- **Recovery:** 7 cells were rerun Nov 29, 13:17–14:30, with the same image, code, request rows and GPU model:
  - 6 were single infrastructure retries (2687989–94);
  - 1 was a first attempt (canary 2687701, shared/scan/803).
  - Jobs 2687993 and 2687994 shared a node.

## 9. E3-C and PIV-01: Mooncake trace replay [S; `mooncake-replay-20261129/RESULTS.md`, `RESULTS-PIV01.md`; reproduced on Sol CPU job 2688332]
**Trace profile**
| | conversation | tool & agent |
|---|---|---|
| requests / duration | 12,031 / 3,537 s | 23,608 / 3,537 s |
| arrival rate; inter-arrival CV | 3.40 req/s; 3.0 | 6.67 req/s; 4.4 |
| input tokens mean (p50/p90/p99) | 12,035 (6,909/27,367/85,400) | 8,596 (6,346/16,806/61,661) |
| new KV rate | **10.0 GiB/s** | **14.0 GiB/s** |
| working set | 22,142 GiB | 21,275 GiB |
| unique tokens used only once | 75.1% | 76.9% |
| distinct root blocks | 1 | 4 (largest = 46% of requests) |
| infinite-cache hit rate | 37.4% (paper ~40%) | 57.1% (paper 59%) |

- Our live load was ~0.51 GiB/s, so the traces carry **20–27× more new KV per second**.
- The traces have no tenant IDs, so this models one aggregate pool.

**Primary: LRU vs `admit2` (1× history), chain-valid token hit %**
| trace | GiB | LRU | admit2 | Δ | LRU writes | admit2 writes | admit2 resident |
|---|---|---|---|---|---|---|---|
| conversation | 64 | 4.30 | 4.60 | +0.30 | 33.0 TiB | 17 GiB | 16.6/64 |
| conversation | 128 | 4.59 | 5.32 | +0.73 | 32.9 TiB | 93 GiB | 93/128 |
| conversation | 256 | 5.64 | 7.11 | +1.47 | 32.6 TiB | 332 GiB | 256/256 |
| toolagent | 64 | 34.94 | 35.23 | +0.29 | 31.5 TiB | 21 GiB | 21/64 |
| toolagent | 128 | 35.24 | 35.78 | +0.54 | 31.3 TiB | 103 GiB | 103/128 |
| toolagent | 256 | 36.01 | 37.03 | +1.02 | 31.0 TiB | 345 GiB | 256/256 |

- **Result:** admission won all 6 pairs and wrote **98.9–99.9% fewer bytes**.
- **Caveat:** with the 1× history, the admission cache never filled at 64 or 128 GiB, so this result is conservative.
- **Checks:** LRU matches an independent reuse-distance computation exactly; reruns are identical; replay costs 0.10–0.16 s of CPU per case.

**Sensitivity (pre-declared; not substituted for the primary)**
- **History size:** a 4× history gave up to +6.0 pts (conversation) and +4.2 pts (tool/agent) at 256 GiB. 16× did worse than 4×, so the effect is not monotone.
- **Head-first eviction:** changes hit rates by ≤0.02 pts.

**PIV-01: S3-FIFO**
- Best hit rate in **6/6** pairs: +0.35 to +2.26 pts over LRU, and +0.06 to +0.79 over `admit2`.
- But only 0.4–2.5% fewer writes than LRU, because every miss enters its small queue.
- It kept 3.9–6.0 GiB of chain-invalid KV resident on average.
- Descriptive only, because the traces had been inspected before.

**Constructed-tenant analysis (exploratory)**
- The root-level tenant assignment was degenerate, so it was replaced by a session-key rule before any outcome was computed.
- It is secondary and not used for claims.

## 10. PIV-02: bridge replay of our own live traces [S; `loogle-20261129/workload/bridge/RESULTS-bridge.md`; v2 on Sol CPU job 2688331 (v1 2688286)]
- **Validity gate: PASS.**
  - 34 live shared and equal runs (22 E1, 12 E3-B), each replayed with its own timing.
  - Simulated after-shift reuse matched live within **1.48 pts** (threshold 3.0; mean 0.385).
  - Replaying V3's logged quotas also matched within 1.48.
  - The gate validates LRU-family policies only. `admit2` and S3-FIFO extrapolate the model; neither ever ran live.
- **Mean after-shift reuse %:**

| Set / pattern | n | shared | equal | admit2 | S3-FIFO |
|---|---|---|---|---|---|
| E1 shift | 5 | **53.5** | 50.3 | 49.2 | 50.4 |
| E1 scan | 3 | 16.9 | **29.0** | 13.5 | 17.6 |
| E1 burst | 3 | **53.1** | 51.6 | 49.9 | 50.7 |
| E3-B shift | 3 | 64.9 | 64.4 | 61.7 | 65.0 |
| E3-B scan | 3 | 19.2 | **31.8** | 21.8 | 22.1 |

- **Under scan, equal was best on every trace:**
  - `admit2` was 15.5 (E1) and 10.0 (E3-B) pts below equal; S3-FIFO 11.4 and 9.7 below;
  - the smallest single-trace gap was 5.8.
- **E3-B scan:** both filters beat shared on 2/3 traces (+2.6 and +2.9) but stayed ~10 pts below equal.
- **Writes:** `admit2` wrote 45–88% fewer chunks than shared (e.g. 59 vs 506 GiB per run on E3-B scan). S3-FIFO wrote about as much as LRU.
- **Why admission loses here** [M from `diagnostics.json`; I for the reading]:
  - Every hit that LRU got and admission missed was a **structural second-sighting miss**. The first sighting is rejected, the second is admitted, and the third is the first hit. That is 11–25 such misses per run in E1 and 8–22 in E3-B.
  - None came from too small a history: ghost entries never aged out on shift or burst, and under scan they lived a median of 318–382 s.
  - Protective hits (8–18 per run) don't repay this on E1 scan. On E3-B scan they slightly exceed it (8–17 vs 8–10), which is why admission beat shared there, but not equal.
- **Within model error (not resolvable):** S3-FIFO vs equal on E1 shift; all of shift on E3-B.
- **Review:** an independent read-only review by the mooncake worker found no correctness bugs in its 5 priority areas. Its 3 medium and 3 low findings were addressed.

## 11. E3-D: v3n at 32 tenants, 5 of 9 valid [M; `v3-prior-20261129/sol-cpu-ana04-20261129/out-2703857/`, Sol CPU job 2703857]
- **Design:** v3n is V3 with a weaker equal-share prior, so it moves quotas at N=32. Seeds 851–853.
- **Why it stopped at 5/9:** first the storage outage, then the user stopped it for deadline and scope, not because of its results.
- **Frozen script verdict:** **INVALID**, because seed 852 has no valid equal run. No pre-registered result exists.
- **Seed 851 only (descriptive):**
  - v3n made **22** quota moves, as the offline replay predicted; V3 made 0, also as predicted;
  - after the shift, v3n was **−2.7 pts** vs both V3 and equal (~4 requests);
  - falsifiers F2 (gain under 1 pt) and F3 (harms a tenant by more than 5 pts; 15 of 32 tenants, worst −25) both triggered;
  - with one seed, the harm count is near run-to-run noise.
- **Replay fidelity:** exact on every valid v3/v3n run: 0 / 22 / 0 / 21 moves, plus 3 in the smoke run.

## 12. Cache occupancy at the end of warm-up [M; Sol job 2706134, `rpt07-20261129/out-2706134/occupancy-at-warmup.tsv`, 232 run dirs]
| Set | Policy | Runs | ≥95% full at 600 s | Lowest at 600 s | Peak |
|---|---|---|---|---|---|
| E1 phase3 (N=4) | equal / shared / V3 | 8/8/8 | 8 / 8 / **6** | 95.3 / 100 / **91.4%** | 100% in all |
| E1 scaling-all (N=4/8/16) | equal / shared / V3 | 21/21/21 | 21 / 21 / **20** | 98.4 / 100 / 94.5% | 100% in all |
| E1 scaling-n32 (N=32) | equal / shared / V3 | 9/9/9 | 9 / 9 / 9 | 96.5 / 100 / 96.5% | 100% in all |
| E3-B LooGLE (N=4) | equal / shared / V3 | 6/6/6 | 6 / 6 / **4** | 95.3 / 100 / **91.4%** | 100% in all |
| E3-D v3n (N=32) | equal / V3 / v3n | 1/2/2 | 1 / 2 / **0** | 97.7 / 96.9 / **88.3%** | v3n peak 96.4% |

- **Wording for the report:** "the cache was ≥95% full at the start of measurement in every equal and shared run, and ≥91% in every V3 run". The 5 V3 runs below 95% reached it later.
- **Screens and smoke runs:** original adaptive, reuse and slow often never reached 95%. Adaptive peaked at 61–63% in the N=8/16/32 screens, consistent with "original adaptive stored less".
- **Caveat:** these rows were not cross-checked against `all-runs.json`.

## 13. Patterns we saw (observation → explanation → insight)
1. **Adaptation didn't beat equal.**
   - *Observation:* E1 13W/12L/11T, mean −0.08. E2: faster before the shift, slower after. E3-B: within 3 pts.
   - *Explanation:* with uniform reuse the best possible gain is small (0.667 vs 0.50), and the lag plus the prior eat it.
   - *Insight:* adaptive quotas pay off only when an imbalance lasts much longer than detection plus refill time.
2. **Moving cache space costs refills.**
   - *Observation:* original adaptive lost 9/9, with 205 quota changes, 351 vs 207 GiB evicted and 74–76 of 128 GiB held.
   - *Insight:* count the cost of a move before making it.
3. **Averages hide one-sided harm.**
   - *Observation:* shared gains 2.4–4.7 pts on shift and burst, but loses 12/12 on scan and harms 3/4, 7/8, 10/16 and 14/32 tenants. On E3-B shift its +0.5 average hides C −5.5 and D −7.2 while A gains +21.6.
   - *Insight:* report every tenant.
4. **Scan pollution is a property of the cache policy, not of the prompts.**
   - *Observation:* LooGLE gives the same collapse (−11.8, 0/3, 3 of 4 harmed).
   - *Explanation:* LRU stores every one-time prefix.
5. **Equal quotas isolate cache space, not the GPU queue.**
   - *Observation:* scan also lowers equal's own attainment (22.4 vs 41.2 at N=4). Misses are 4,096-token prefills that raise everyone's TPOT.
6. **Fewer writes ≠ more reuse ≠ lower latency.**
   - *Observation:* admission cuts writes by ~99% on Mooncake and 45–88% on our traces. But under our scan it keeps ~10–15 pts less reuse than equal.
   - *Explanation:* the structural first-reuse miss.
   - *Insight:* protecting tenants and reducing writes are different objectives.
7. **Workload shape decides whether admission wins.**
   - *Observation:* on Mooncake (75% one-time tokens, short-range reuse) admission and S3-FIFO win slightly. On our workload, where every non-scan prefix is reusable but reused only a few times, equal wins.
8. **A tuning-seed winner can vanish.**
   - *Observation:* the deck's 19.9% came from seed 601 and did not replicate.
   - *Insight:* tune and test on separate data, and freeze endpoints first.
9. **Caching can change tokens under concurrency.**
   - *Observation:* outputs diverge at near-tie tokens.
   - *Insight:* claim latency effects only.
10. **Every hit matters a lot for latency.**
    - *Observation:* median TTFT 0.18 s for a hit vs 1.77 s for a miss; warm/cold median TTFT ratio 0.03–0.09.

## 14. What we can and cannot claim
- **Can claim:**
  - equal quotas are a strong, safe default;
  - V3 showed no consistent advantage (E1, E2 and E3-B, each read separately);
  - sharing helps averages but harms most tenants under scan, also with real documents;
  - in simulation, admission cuts writes but keeps less reuse than equal on our scan traces;
  - sequential cached outputs are token-identical;
  - the pipeline is reproducible: frozen code, hashes, exact replay fidelity, everything re-run on Sol.
- **Cannot claim:**
  - output identity under concurrency;
  - answer accuracy;
  - any gain over FairCache (not reproduced);
  - generality beyond one model at one load;
  - any v3n effect;
  - live latency gains from admission;
  - a "cost-aware" design (PIV-04 was not done).

## 15. Problems encountered and how we handled them [source: `report-20261129/changes-and-problems.md`, plus tonight]
| # | Problem | What we did | Status |
|---|---|---|---|
| 1 | The 19.9% came from the tuning seed (601) | Selection rule frozen; held-out seeds 602–604; claim withdrawn; "Cost-Aware" dropped | Resolved |
| 2 | Original adaptive lost 9/9 | Churn diagnosis; designed slow, reuse and V3 | Resolved (mechanism, not an ablation) |
| 3 | Critique of the synthetic prompts | E3-B LooGLE runs; E3-A agreement | Resolved, 18/18 |
| 4 | p95 depended on the formula | Froze nearest-rank in `endpoints.py`; old values kept separate | Resolved |
| 5 | Tenant count and skew are confounded (hot share 50→30→16→9%) | Stated in the FREEZE files; fixed-skew test is future work (~10+ GPU-h) | Stated limit |
| 6 | Small per-tenant samples at N=32 (~28 requests per tenant over 3 seeds) | Pooled harm; V3 as a noise reference | Stated limit |
| 7 | Simulation ≠ live | Kept out of the main claims; the bridge replay is gated against live | Resolved |
| 8 | Overlapping test counts (71/79/87/23) | Never added; quote only the frozen suite (25/25 for patch32) | Resolved |
| 9 | `cache_salt` didn't isolate tenants | Tenant tags in cache keys, with tests | Resolved |
| 10 | Quotas can't be instant (pins, async stores) | Soft quotas with a ~100 ms pass | Stated |
| 11 | Warm-up may be too short (99% at ~727 s) | Measured occupancy at 600 s (§12) | Resolved tonight |
| 12 | 32-tenant smoke failed: `RuntimeError('telemetry gap exceeded 10 seconds')` (job 2413353, `live_adaptive.py:158`) | Reported; all 225 full runs valid | Disclosed |
| 13 | More than 26 tenant IDs needed | `tools/patch32.py` (IDs A..Z, a..f), 25/25 tests | Resolved |
| 14 | Sol fair-share and idle GPUs | Each job runs its block and exits; login-node watchdog `gpu-guard.sh` | Resolved |
| 15 | Scratch 90% full and purgeable | Everything copied to the Mac with SHA-256 checks (2,369 scaling files matched) | Resolved |
| 16 | Concurrent token differences (E2) | E3-A agreement test; COR-02 decision | Limitation stated |
| 16a | Seed collisions | 801–803 for LooGLE, 851–853 for v3n; 811/823/839 never reused | Resolved |
| 17 | **Nov 29 /scratch outage:** BeeGFS degraded from 06:24; 4 MB fsync writes took up to **34.9 s** and tripped the 10 s telemetry guard | Blocks ended PARTIAL at 5/9 (two consecutive failures abort a block). Retries cancelled before any outcome to keep each cell's retry allowance. After the pivot: canary, then 6 retries | E3-B 18/18; E3-D closed at 5/9 |
| 18 | Validator false negative on evictions | Fixed; added a GPU-model check (A100-SXM4-80GB) | Resolved |
| 19 | Local CPU analysis ran before the user's "all compute on Sol" rule (~14:20) | Disclosed; reproduced on Sol (2688288, 2688286/2688331, 2688332): identical apart from timing fields and one 16th-digit float sum (Python 3.12 compensated `sum()`) | Resolved |
| 20 | My `--submit canary` was blocked by this session's permissions (12:58) | Not routed around; workload-b7 submitted it on the user's direct approval | Disclosed |
| 21 | Degenerate Mooncake tenant assignment (1 and 4 roots) | Replaced by a session-key rule before any outcome was computed | Resolved |
| 22 | REV-02 audit: 3 mismatches (job 976316 mixed with large32-stress01; "near ties" scope; "7 reruns" was really 6 + 1) | Fixed in DRAFT-6p and deck v2 | Resolved |
| 23 | Estimated timestamps in files | Corrected; all stamps now come from `date` | Resolved |
| 24 | Pre-existing `__pycache__` in frozen repo copies | Left in place (user approval needed to delete); one line in the reproducibility note | Open, harmless |

## 16. Logs
**16.1 GPU jobs, Nov 29 set** (`sol-recovery-20261125/overnight-20261129/SACCT.txt`)
| Job | Name | Account | State | Elapsed | Exit |
|---|---|---|---|---|---|
| 2681785 | loogle-a | grp_jzou22 | FAILED (storage stalls) | 02:24:17 | 7:0 |
| 2681786 | loogle-b | grp_jzou22 | FAILED (storage stalls) | 02:23:35 | 7:0 |
| 2681787 | v3n-n32 | grp_jzou22 | FAILED (storage stalls) | 02:16:29 | 7:0 |
| 2681788 | agreement (E3-A) | grp_jzou22 | COMPLETED | 00:32:10 | 0:0 |
| 2682966 / 67 | loogle-retry / v3n-retry | grp_jzou22 | CANCELLED before any outcome | 00:00:13 / 00:00:00 | 0:0 |
| 2682970 / 71 | loogle-retry / v3n-retry | grp_jzou22 | CANCELLED before any outcome | 00:06:22 / 00:06:12 | 0:0 |
| 2684009 | fill-a2 | grp_jzou22 | FAILED (1 ok, 1 fail) | 00:28:00 | 7:0 |
| 2684010 / 11 | fill-b2 / fill-v2 | grp_jzou22 | CANCELLED (stalls) | 00:09:30 / 00:07:07 | 0:0 |
| 2687701 | canary, shared/scan/803 | grp_jzou22 | COMPLETED, valid | 00:25:48 | 0:0 |
| 2687989–94 | 6 LooGLE retries | class account | COMPLETED, valid | 00:25:33–00:25:55 | 0:0 |

- **Total: 11.57 A100-h** of the 15 A100-h ceiling. No jobs left in the queue. All GPUs released.
- **Canary 2687701:** started 13:16:59; gate passed 13:29:30; complete 13:42:47.
- **Retries:** submitted 14:03, all complete by ~14:29.
- **Collection:** at 14:32, 547 + 220 files with 0 mismatches.

**16.2 E1 GPU jobs (Nov 21–26)**
| Job | What |
|---|---|
| 2195962 | original 4-tenant 32B runs (`live-20261121/`) |
| 2202045 | 4-tenant 7-policy screen (`algorithm-suite-20261121/`) |
| 2221040 | original 8/16 runs (`tenant-scaling-20261121/`) |
| 2405393 | phase3 4-tenant held-out shift and scan (489 files match Sol) |
| 2413187–2413194 | scaling-all: 4-tenant burst, 8 and 16 tenants (1,572 files match) |
| 2413352/53/55/56 | N=32 block (797 files match); 2413353 is the failed smoke |

- GPU request: `-c 16 --mem=192G --gres=gpu:a100:1 -t 10:00:00`, account `grp_jzou22`, public partition.

**16.3 CPU jobs on Sol (all analysis and figures)**
| Job | What | Notes |
|---|---|---|
| 2138912 | Akshith's offline policy validation (Nov) | sc003 |
| 2688286 | bridge replay v1 (PIV-02) | byte-identical to local |
| 2688288 | E3-B validation and endpoints | reference output |
| 2688331 | bridge replay v2, all 18 E3-B runs | `sol-output-v2-2688331/` |
| 2688332 | E3-C + PIV-01 re-run | identical counts |
| 2703857 | E3-D analysis (ANA-04), frozen FREEZE-v3n commands | 17:01 |
| 2706134 | RPT-07 versions, LRU policy, occupancy | sc015, 14:27 elapsed, 2 CPUs |
| 2706502 | occupancy summary (srun) | 0:11 |
| 2706214 / 2706465 / 2706496 | figures (two layout passes, then final) | 2706496: sc003, 12 s, htc/debug |

- CPU: about 10.5 core-minutes before tonight, plus tonight's small jobs.

**16.4 Key error and log lines**
- `RuntimeError('telemetry gap exceeded 10 seconds')`: the runner's safety guard (`scripts/live_adaptive.py:158`). It fired for the N=32 smoke (2413353) and for the Nov 29 outage cells.
- **Outage:** 4 MB fsync writes up to 34.9 s on BeeGFS /scratch (~90% full) from 06:24 Nov 29.
- **LMCache init line**, logged 286 times: `LMCache initialized for role KVConnectorRole.WORKER with version 0.4.4-g6fbec463e, vllm version 0.19.2rc1.dev212+g8cd174fa3`.
- **Engine config:** `'cache_policy': 'LRU'` in 235 run logs. Log counts per folder: phase3 27, scaling-all 113, scaling-n32 55, loogle 32, v3n 11.

**16.5 Checksums and integrity**
- **E1:** `SHA256SUMS.<folder>.local` and `.sol` in `sol-recovery-20261125/`; 2,369 scaling files matched. Engine `run.log` files are inside each `evidence-*.tar.gz`.
- **Tonight's outputs:** every one has OUT-SHA256SUMS verified after copying back (2706134, 2706496, 2688288, 2688331).
- **Figure inputs:** hashes checked on the node (`all-runs.json` `533a3fe8…`, E3-B `summary.json` `b2ff2a4a…`, bridge `predictions.json` `87140f62…`, `gate.json` `5982ee43…`).
- **E1 verification:** all 225 runs' request counts, median TTFT, attainment and tenant counts match the saved aggregates in all 3 windows.

## 17. Files: where everything is
| What | Path |
|---|---|
| E1 runs (compact) | `rethink-20261126/all-runs.json`; chart report `CSE598-Team11-Tests-and-Plan.html` |
| E1 raw results | `sol-recovery-20261125/{phase3-20261125,scaling-all-20261126,scaling-n32-20261126,live-20261121,algorithm-suite-20261121,tenant-scaling-20261121}/` |
| Frozen plans | `rethink-20261126/FREEZE-{phase3-4tenant,scaling-4-8-16,32}.md`; `loogle-20261129/agreement/FREEZE-loogle.md`; `FREEZE-v3n.md`; `mooncake-replay-20261129/FREEZE-{mooncake,s3fifo,piv03}.md`; `bridge/FREEZE-bridge.md` |
| E2 | `pr9-review-20261128/` (README, `pressure-results.csv`) |
| E3-A | `sol-recovery-20261125/overnight-20261129/agreement-2681788/` |
| E3-B | `loogle-20261129/sol/cpu-validate-20261129/out-2688288/` |
| E3-C / PIV-01 | `mooncake-replay-20261129/` |
| PIV-02 | `loogle-20261129/workload/bridge/` |
| E3-D | `v3-prior-20261129/sol-cpu-ana04-20261129/out-2703857/` |
| Versions and occupancy | `rpt07-20261129/out-2706134/`; `report-20261129/versions-and-constants.md` |
| Figures | `report-20261129/figures/` (fig1 architecture, fig2 E1 held-out, fig3 E3-B live + simulation, `figure-data.txt`) |
| Report | `report-20261129/DRAFT-6p.md` (6-page version), `DRAFT.md` (long), `OUTLINE.md` |
| Audit | `report-20261129/REV02-numbers-audit.md` |
| Deck and script | `report-20261129/deck/team11-deck-v2-DRAFT.{pptx,pdf}`, `team11-deck-v2-SCRIPT.md` |
| Contributions draft | `report-20261129/contributions-DRAFT-balanced.md` |
| Progress reports | `progress-reports-20261129/` (this file, FINAL-PROGRESS, 00-CONSOLIDATED-ANALYSIS, session reports) |
| Tracker | `PROJECT-TODO.md` (owned by the report session) |
| Sol copies | `/scratch/<sol-user>/DIS_ML/` (purgeable; the Mac copy is primary) |

## 18. Report, presentation and audit state
- **Report:**
  - `DRAFT-6p.md` is ~3,300 words of body text. Figures, versions, constants, occupancy and audit fixes are all merged.
  - Still open: [TITLE PENDING USER], [USER CHOOSES], TODO(team) contributions.
  - Not started: the LaTeX compile and page check (both on Sol).
- **Audit (REV-02, first pass):** 94 claims; 81 OK, 10 rounding, 3 mismatches, all fixed. Team sign-off is still needed.
- **Deck: FINAL** (21:46): `report-20261129/deck/team11-deck-FINAL.{pptx,pdf}`, 25 slides (17 core + 8 backup). It carries the user's title and story sentence, has no presentation date, and keeps measured and simulated results separate. validate.py passed. v2 is kept unchanged.
- **Script: FINAL** (21:47): `team11-deck-FINAL-SCRIPT.md`, kept for reference only, since no talk is scheduled.

## 19. Pending items and decisions
**User: decided at ~21:45 Nov 29**
- No further presentation; the deck just needs to be correct.
- Title: "Multi-Tenant CPU KV-Cache Sharing: Quotas, Admission and Tenant Harm".
- Story sentence: "On our replayed scan traces, second-sighting admission missed each prefix's first reuse, contributing to lower useful reuse than equal quotas."

**User: still open**
1. PIV-03 history-size sweep: run or skip? (Optional, CPU, on hold.)
2. Optional 0.5 A100-h agreement follow-up (not approved; not needed).

**Team (agents can't do these):**
- CON-01/02: each member approves their own row;
- REV-01 cross-review;
- REV-02 sign-off;
- REV-03 PR 9 review;
- SUB-01/02: choose the uploader and upload **before Dec 5, 23:59 MST** (late penalty 20% per day).

**Report session:** LaTeX template and compile on Sol (RPT-05); page check (RPT-08); Preble venue browser check; E2 versions.
