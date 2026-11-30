# Mooncake recorded-traffic CPU cache replay: results

Evidence set: **tonight's supplementary tests (Nov 29)**. This is separate from the original 225-run study and from the teammate's nine-run held-out study.
Wording: *We evaluate cache policies using real request-arrival and prefix-reuse traces, with controlled tenant assignments.*
Everything below is a **CPU simulation** of a KV cache. Nothing here is measured TTFT/TPOT, answer quality, or real-user fairness. Labels: **[measured]** = computed exactly from the trace by the simulator; **[inferred]** = my reasoning from those numbers; **[hypothesis]** = untested.

Design: frozen in `FREEZE-mooncake.md` (primary = team plan section C via ADDENDUM-3) before any production replay. File hashes are in `results/freeze-hashes.txt`. Gates: 16/16 core + 7/7 tenant tests pass. Each trace was run once, with no tuning.

## 0. Data provenance
| item | value |
|---|---|
| source | github.com/kvcache-ai/Mooncake, commit `d936855e3ae087cd013bf75855fb85c38b87875f`, `FAST25-release/` |
| license | Apache-2.0 (repo `LICENSE-APACHE`); no trace-specific license stated |
| REAL (Kimi online traffic, each sampled from 1 h; FAST'25 §5.2.1 + appendix A) | `traces/conversation_trace.jsonl` 12,031 rows, sha256 `b8cbb061…39d8c`; `traces/toolagent_trace.jsonl` 23,608 rows, sha256 `48a2db1a…f71` |
| NOT real, not used | `traces/synthetic_trace.jsonl` (3,993 rows, public datasets + Poisson arrivals); `arxiv-trace/mooncake_trace.jsonl` (older release) |
| block size | 512 tokens per hash_id (README + paper appendix); chained prefix hashes |
| validation [measured] | all rows: `len(hash_ids) == ceil(input_length/512)`; every hash always has the same token count; timestamps non-decreasing; 0 parent conflicts (each hash always has the same predecessor) |
| not in data | prompt text, answers, tenant/user IDs, serving-node IDs |

## 1. Trace profile [measured; `results/profile-*.json`, `fig3`]
| | Conversation | Tool & agent |
|---|---|---|
| requests / duration | 12,031 / 3,537 s | 23,608 / 3,537 s |
| mean arrival rate; inter-arrival CV | 3.40 req/s; 3.0 (bursty; Poisson = 1) | 6.67 req/s; 4.4 |
| input tokens mean (p50 / p90 / p99 / max) | 12,035 (6,909 / 27,367 / 85,400 / 126,195) | 8,596 (6,346 / 16,806 / 61,661 / 126,195) |
| new-input rate | 40.9k tok/s ≈ **10.0 GiB/s of KV** | 57.4k tok/s ≈ **14.0 GiB/s** |
| unique blocks; working set at 256 KiB/token | 182,790; **22,142 GiB** | 183,300; **21,275 GiB** |
| unique tokens in blocks used only once | 75.1% | 76.9% |
| distinct root (first) blocks | **1** (all requests share it) | **4** (largest = 46% of requests) |
| infinite-cache chain-valid token hit rate (cold start) | **37.4%** (paper Table 2: ~40%) | **57.1%** (paper: 59%) |
| reuse (LRU stack) distance, token-weighted p10 / p25 / p50 / p90 | 5.9 / 525 / 1,021 / 3,837 GiB | 1.4 / 2.0 / 8.7 / 1,896 GiB |

The infinite-cache rates are close to, but not identical with, the paper's cache ratios. The definitions may differ (cold start, chain rule). [inferred]

For comparison, our live study's offered load was 0.5 req/s × 4,160 tokens ≈ 0.51 GiB/s of KV, so the Mooncake streams carry **about 20–27× more new KV per second**. The traces are **cluster-level** traffic with no node IDs, so replaying a whole trace into one 64–256 GiB cache models a single small aggregate pool serving the entire sampled stream. It is not a per-node cache. [inferred]

## 2. Primary: aggregate LRU vs bounded second-sighting admission (12 cases) [measured; `results/primary-table.md`, `fig1`, `fig2`, `fig4`]
| trace | GiB | LRU hit % | admit2 hit % | Δ pts | LRU writes | admit2 writes | admit2 resident at end |
|---|---|---|---|---|---|---|---|
| conversation | 64 | 4.30 | 4.60 | **+0.30** | 33.0 TiB | 17 GiB | 16.6 / 64 GiB |
| conversation | 128 | 4.59 | 5.32 | **+0.73** | 32.9 TiB | 93 GiB | 93 / 128 GiB |
| conversation | 256 | 5.64 | 7.11 | **+1.47** | 32.6 TiB | 332 GiB | 256 / 256 GiB |
| toolagent | 64 | 34.94 | 35.23 | **+0.29** | 31.5 TiB | 21 GiB | 21 / 64 GiB |
| toolagent | 128 | 35.24 | 35.78 | **+0.54** | 31.3 TiB | 103 GiB | 103 / 128 GiB |
| toolagent | 256 | 36.01 | 37.03 | **+1.02** | 31.0 TiB | 345 GiB | 256 / 256 GiB |

Other primary metrics (full table in `results/primary-table.md`):
- **Request mix:** in the conversation trace, effectively every request is a partial hit, because the shared root block is always resident. Full hits are ≤ 0.2% of requests.
- **Off-chain resident blocks:** 0 in all primary cases.
- **Metadata:** peak ghost size is 512 / 1,024 / 2,048 entries (≤ 0.12 MiB at a MODELED 64 B per entry).
- **Replay cost:** 0.10–0.16 s CPU per case, about 47 MiB peak RSS per process.
- **Reproducibility:** reruns give identical hit and eviction counts.
- **Cross-check:** LRU results match the independent reuse-distance computation (conversation 64 GiB: 4.30% vs 4.30%; tool/agent: 34.94% vs 34.94%).

**Observation.**
- Second-sighting admission beat LRU in **all 6 trace × capacity pairs**, by +0.3 to +1.5 points. The gain grows with capacity in both traces.
- Admission wrote 98.9–99.9% fewer bytes to the cache.
- Both policies stay far below the infinite-cache bound: at 256 GiB, 7.1% vs 37.4% (conversation) and 37.0% vs 57.1% (tool/agent).

**Explanation.** [inferred]
- At 10–14 GiB/s of new KV, LRU turns a 64–256 GiB cache over in roughly 5–25 s.
- The only reuse that survives is very short-range: the shared system-prompt blocks (the conversation root block alone is 4.25% of input tokens, which is almost exactly LRU's 4.30% at 64 GiB) plus quick follow-ups.
- Real multi-turn conversation reuse sits at stack distances of 0.5–4 TiB (fig3), out of reach of any capacity tested.
- Three-quarters of unique tokens are never reused. LRU spends its space admitting them, and admission filters them out.

**Caveat on the primary admission setting.** With the frozen ghost size of 1× cache blocks, the admission cache **never filled at 64 or 128 GiB** (16.6–103 GiB resident). The history covers only about 20–120 requests (≈ 5–25 s of traffic), so most legitimately reused blocks are rejected before their second sighting. [inferred] The primary admission result is therefore conservative.

## 3. Predeclared sensitivity (not substituted for primary) [measured; `results/sensitivity-table.md`, `fig5`]
| trace | GiB | LRU | admit2 1× (primary) | 4× | 16× | LRU head-first | admit2 head-first |
|---|---|---|---|---|---|---|---|
| conversation | 64 / 128 / 256 | 4.30 / 4.59 / 5.64 | 4.60 / 5.32 / 7.11 | 6.55 / 8.56 / 11.67 | 5.65 / 7.09 / 10.26 | 4.30 / 4.57 / 5.64 | 4.60 / 5.32 / 7.11 |
| toolagent | 64 / 128 / 256 | 34.94 / 35.24 / 36.01 | 35.23 / 35.78 / 37.03 | 36.59 / 38.05 / 40.18 | 35.90 / 36.93 / 39.42 | 34.94 / 35.23 / 36.01 | 35.23 / 35.78 / 37.03 |

- **S1, ghost history size.** A 4× history roughly triples to quadruples the admission gain (up to +6.0 pts conversation, +4.2 pts tool/agent at 256 GiB). 16× is better than 1× but worse than 4×, so the effect is not monotone. These are sensitivity results; I did not pick a "best" setting. A properly pre-registered history-size study would be future work. [hypothesis: a history sized to the reuse-distance knee helps more]
- **S2, chain eviction order.** LMCache-like head-first eviction changes hit rates by ≤ 0.02 pts and creates at most 55 off-chain resident sightings. At these capacities, chain order is not what limits hit rate. [inferred]

## 4. SECONDARY, EXPLORATORY: constructed tenants (equal vs shared vs V3) [measured on constructed tenants; `results/tenant-table.md`, `fig6`]
Tenants are **constructed**, not users.
- **Assignment.** The frozen root-level assignment turned out to be degenerate: the conversation trace has 1 root, tool/agent has 4. It was replaced **before any tenant outcome was computed** (FREEZE §6a). The new rule assigns by "session key", the first block after each root's common system prompt. Rules A and B each use seeds 1–3; N ∈ {4, 8}.
- **Isolation.** Cache keys are per-tenant, so tenants never share KV and each one holds its own copy of a common system prompt.
- **V3.** Uses the frozen `Candidate('v3')`, unmodified. Only the observation feed is adapted: one arrival per request, keyed by the first 4,096 tokens; `decide` every 5 s of trace time; 1 GiB units.
- **Scale.** 216 runs, all reported.

Results summary (6 assignments per cell):
- **V3 vs equal:** within **−0.03…+0.10 pts** in every cell.
- **Shared vs equal:** within **−1.01…+0.74 pts**. The sign depends on trace, N and capacity (e.g. tool/agent N=8: −0.6 to −1.0 at 64 GiB, +0.5 to +0.7 at 128 GiB).
- **Per-tenant harm:** no tenant was >5 pts worse than equal, or >5 pts better, under shared or V3, in any cell (0 of 24 / 0 of 48 eligible tenant-cases per cell).
- **V3 quota changes:** 0–17 per hour.
- **MODELED mean prefill per request** (1.77 s miss / 0.18 s hit per 4,096 tokens, linear, no queueing): about 4.9–5.0 s for conversation and 2.5–2.8 s for tool/agent, with policy differences ≤ 0.03 s. This is MODELED, not measured; the linear scaling beyond 4,096 tokens is an assumption.

**Insight.** [inferred]
- The V3 ≈ equal result is consistent with the live study's "V3 ties equal" (evidence set 1). It is not new evidence about real tenants.
- When capacity is far below the trace's reuse distances, partitioning (who gets space) has little to work with. Admission (what deserves space) moves the hit rate more, and it is the only policy here that changed write volume materially.
- This is in the same direction as the live finding that shared LRU loses under scan: real traffic is scan-heavy (about 76% of unique tokens are single-use).

## 5. Limits (state these with any use of these numbers)
- No prompt text, answers, tenant IDs or node IDs. Tenants are constructed. Capacities are modeled, using Qwen2.5-32B KV size; this is not the source service's model or hardware.
- Cluster-level trace replayed into one cache (see §1). Cold start at t=0 with no warm-up exclusion: the first 5-minute bin is lower (fig4).
- Simulator abstractions:
  - instant, unlimited-bandwidth cache writes, with no write-bandwidth or tier-transfer cost;
  - no GPU tier;
  - immediate quota enforcement rather than the live 0.1 s sweep;
  - an oversize write under quota is rejected instead of briefly overshooting.
- The primary admission design uses one predeclared history size, which underfills the cache at 64/128 GiB (see §2 caveat).

## 6. Deviations from the original worker prompt
1. ADDENDUM-3 / team-plan section C replaced the dev/confirm split, the working-set-fraction capacities, and equal/V3 as the primary comparison. Instead, both traces were frozen up front and run once at 64/128/256 GiB with LRU vs admission. (Working-set fractions of 0.25–1.0 would have meant 5–22 TiB caches.)
2. FREEZE §6 tenant assignment was amended (§6a) after the descriptive profile, before any tenant outcome. The original root-level rule was not run because it is degenerate.
3. One tenant-test expectation was corrected before the secondary runs: the test's own arithmetic had miscounted rejected blocks, and the simulator code was unchanged. Figure layout tweaks were made after viewing the figures (cosmetic only).
