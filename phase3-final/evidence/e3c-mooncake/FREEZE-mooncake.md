# FREEZE — Mooncake recorded-traffic CPU cache replay

Frozen 2026-11-29, **before any replay of a production trace**. At freeze time, nothing from either production trace had been seen except the structural validation in §1 (field names, block counts against input lengths, hash-size consistency, timestamp order). No profile statistics, hit rates or policy outcomes had been computed. Nothing in this file may change after replays start. Any deviation goes in RESULTS.md as a labeled deviation.

Governing documents: team plan section C (`.local-work/overnight-plan-20261129/overnight-test-plan.md`) plus coordinator ADDENDUM-3. These override the original worker prompt. Changes from that prompt: the conversation/tool-agent dev/confirm split is replaced by "no tuning on either trace". Everything is frozen up front and each trace is run once. The capacities are 64/128/256 GiB instead of working-set fractions. The constructed-tenant analysis is SECONDARY and EXPLORATORY.

## 1. Data (pinned)
- Repo: github.com/kvcache-ai/Mooncake, commit `d936855e3ae087cd013bf75855fb85c38b87875f` (2026-11-28). License: Apache-2.0 (`LICENSE-APACHE`, sha256 `58d1e17f…99d8bd`). No trace-specific license is stated in `FAST25-release/README.md`.
- REAL online traffic (Kimi, each sampled from 1 hour; FAST'25 paper §5.2.1 and appendix A):
  - `FAST25-release/traces/conversation_trace.jsonl`: 12,031 rows, sha256 `b8cbb061a85206d729d91cdc2981f43c9e0d99209dce588d3af5f7934408b9df`
  - `FAST25-release/traces/toolagent_trace.jsonl`: 23,608 rows, sha256 `48a2db1a13d3bc05e6330140c64f604ba366df20d3c9e128b5c35a01c1fa5f71`
- NOT real, NOT used: `traces/synthetic_trace.jsonl` (3,993 rows, sha256 `bd070915…c111ec131`), built from public datasets with Poisson arrivals. Also not used: `arxiv-trace/mooncake_trace.jsonl` (23,608 rows, sha256 `b434f181…e711`), the historical arXiv release, superseded by `traces/`.
- Fields: `timestamp` (ms), `input_length`, `output_length`, `hash_ids`. Block = 512 tokens. Hash IDs are chained prefix hashes: an identical ID means an identical block together with its whole preceding prefix.
- Structural validation (done at freeze, all four files): every row has exactly `ceil(input_length/512)` hashes. Each hash always maps to the same token count. Timestamps are non-decreasing. Field set is exact.
- No prompt text, no answers, no tenant/user IDs.

## 2. Simulator semantics (src/mcsim.py)
- Block size = 512 tokens. Tail block = `input_length − 512·(n−1)` tokens (1..512). Memory is accounted exactly in tokens. Bytes = tokens × 262,144 (256 KiB/token, Qwen2.5-32B BF16 assumption).
- **Prefix-chain validity**: hit = the longest leading run of a request's blocks that are resident. A resident block after the first missing block does not count. It is reported only as the diagnostic `offchain_resident_hits`.
- Processing per request: (1) compute the hit run; (2) refresh hit blocks to MRU; (3) offer miss blocks in order to the admission policy, evicting LRU blocks (never this request's own blocks) until each admitted block fits; (4) re-touch all of the request's resident blocks **tail-first, head-last** (chain-aware LRU: tails evict before heads).
- Policies:
  - `lru`: aggregate LRU, admit every miss block.
  - `admit2`: bounded second-sighting admission. A miss block is admitted only if its hash is in the ghost history. Admission for a request stops at its first rejected block, so later blocks would be unreachable suffixes. Every non-admitted miss block is recorded or refreshed in the ghost as MRU. Admitted blocks leave the ghost. Evicted blocks are NOT added to the ghost. Ghost = LRU-ordered set of hashes, **capacity = cache capacity in blocks (capacity_tokens // 512)**. Ageing = drop the least-recently-sighted entry. Metadata only.
- Cold start at trace time 0. No warm-up exclusion. Whole-trace metrics. Timestamps and order are preserved exactly. A replay is order-driven; timestamps are only used for the 5-minute time-series bins.
- Metadata memory is MODELED at 64 B per ghost entry and 64 B per resident-block index entry (peak counts are exact; the bytes are a model).

## 3. Primary matrix (12 deterministic cases, no seeds)
2 traces (conversation, toolagent) × 2 policies (lru, admit2) × 3 capacities: **64, 128, 256 GiB**, i.e. 262,144 / 524,288 / 1,048,576 tokens, or 512 / 1,024 / 2,048 full blocks. These are modeled capacities, not the source service.

Metrics: hit (reusable prefix) tokens and token hit rate; full/partial/miss request fractions; admitted and rejected blocks/tokens; evicted bytes; bytes written; peak ghost and index entries plus modeled metadata bytes; CPU replay wall time and peak RSS; 5-minute token-hit-rate series. Reference row: infinite-cache chain-valid hit rate (upper bound).

Reporting rule: report each trace separately; report every case, losses as well as gains. An admission gain that appears in only one trace or capacity is stated as such. No label of measured TTFT/TPOT, answer quality or real-tenant fairness.

## 4. Predeclared sensitivity (reported separately; never substituted for primary)
- S1 ghost history size: 4× and 16× cache blocks (admit2 only).
- S2 chain order: LMCache-like head-first eviction (`head_mru=False`), lru and admit2.
Both are run for every trace × capacity. The primary result is §3 whatever S1/S2 show.

## 5. Implementation gates (tests/test_mcsim.py, toy traces only, must all pass before replay)
Partial-tail sizes; repeated vs new prefix; second-sighting admission; prefix-chain validity; admission stops at first rejection; tail-before-head eviction; head-first sensitivity; full-cache insertion and exact byte accounting; partial tail fits; oversize request raises; looping scan; scan resistance on hot set; bounded ghost history; disabled-filter equivalence to LRU (both orders); reproducibility; infinite-cache upper bound. **Status at freeze: 16/16 pass.**

## 6. SECONDARY, EXPLORATORY: constructed tenants (equal vs shared vs V3)
Tenants are CONSTRUCTED. The traces contain no tenant or user IDs. Results describe controlled tenant assignments only, never real users.
- Assignment works at root level: root = `hash_ids[0]`, so every request sharing a root prefix gets the same tenant and no reuse crosses tenants.
  - Rule A: tenant = int(sha256(f"A:{seed}:{root}")) mod N.
  - Rule B: Python `random.Random(seed)` draws `randrange(N)` per new root, in first-appearance order.
  - Seeds {1, 2, 3} for each rule. N ∈ {4, 8}. Rules A and B are both random functions of the root, so their spread measures assignment sensitivity, not a different grouping principle.
- Capacities 64/128/256 GiB (as §3).
- Policies (aggregate cache semantics as §2, head-first-last order, all blocks admitted):
  - `shared`: one aggregate LRU, no quotas (same as primary `lru`).
  - `equal`: static per-tenant byte quotas from frozen `policy.allocation.equal_allocation(tenants, budget)`. Each tenant has its own chain-aware LRU and evicts only its own blocks.
  - `v3`: quotas from the frozen `policy.candidates.Candidate('v3', tenants, budget, unit)`, imported read-only from `.local-work/sol-recovery-20261125/scaling-n32-20261126/repo/`, code unmodified.
- V3 observation-feed adaptation (the only change; the controller is untouched):
  - unit = 4,096 tokens × 256 KiB = 1 GiB, as in the live study, so 64/128/256 units.
  - `arrival(tenant, key)` is called once per request at its trace time, with key = `tuple(hash_ids[:8])` (the first 4,096 tokens, matching the live study's 4,096-token prefix identity).
  - `decide(now)` is called at every 5 s boundary of trace time (now = seconds since trace start), mirroring the live 5 s window loop; the controller's own ≥30 s / ≥20-arrival gates apply.
  - A non-None result is applied immediately. A tenant over its new quota evicts its own LRU blocks at once (models the live 0.1 s sweep).
- Quota semantics: a block insertion that would exceed the tenant's quota first evicts that tenant's LRU blocks. If the quota cannot fit it because the request's own blocks are pinned, the block is not admitted and admission for that request stops. (The live soft quota would briefly overshoot instead. This is a documented approximation.)
- Metrics: token hit rate overall and per tenant; tenants harmed vs equal (> 5 pts lower token hit rate, among tenants with ≥ 1% of trace input tokens); evictions; bytes written. MODELED prefill time per request = 1.77 s × miss_tokens/4096 + 0.18 s × hit_tokens/4096 (from the live study's measured per-4,096-token miss/hit TTFT), labeled MODELED, no queueing.
- Matrix: 2 traces × 2 rules × 3 seeds × 2 N × 3 capacities × 3 policies = 216 runs, all reported.

## 7. Wording
"We evaluate cache policies using real request-arrival and prefix-reuse traces, with controlled tenant assignments." No claims of real-user fairness, answer accuracy, or measured latency.

---
## 6a. AMENDMENT to §6 (2026-11-29, written after the descriptive profile, BEFORE any secondary/tenant outcome was computed)
Primary §1–§5 are unchanged; the 36 primary/S1/S2 cases had already run when this was written, and none of their results feed this amendment.

Reason: the descriptive profile (`results/tree-profile.txt`) shows the frozen root-level assignment is degenerate. In the conversation trace, all 12,031 requests share ONE root block, so every N/seed puts 100% of traffic in one tenant. The tool/agent trace has 4 roots, so at most 4 tenants are non-empty and one root carries 46% of requests. Under that assignment, equal/V3 would only measure an empty-tenant artifact. The frozen §6 is therefore **not run**.

Amended assignment key ("session key"; still CONSTRUCTED, never users):
- For each root r, k_r = the number of leading blocks shared by ALL requests with that root (a whole-trace descriptive constant: conversation 1; tool/agent roots 0→1, 46→12, 74→5, 24318→3).
- session key = `hash_ids[min(k_r, len−1)]`, the first block after the root's common system prompt. A request that is entirely the common prefix maps to its last block.
- Rule A = int(sha256(f"A:{seed}:{key}")) mod N; Rule B = `random.Random(seed).randrange(N)` per new key in first-appearance order; seeds {1,2,3}; N ∈ {4,8}.
- **Tenant isolation**: under ALL three policies, cache keys are (tenant, hash), so tenants never share KV. Each tenant holds its own copy of a common system prompt, as in the live study where tenants never shared prefixes. As a result, shared/equal/V3 at a given assignment differ only in quota policy.
- Everything else in §6 is unchanged: policies, V3 feed, quota semantics, metrics, harm rule, MODELED prefill time, capacities, and 216 runs. The frozen repo is imported with bytecode writing disabled so the frozen folder is not touched.
