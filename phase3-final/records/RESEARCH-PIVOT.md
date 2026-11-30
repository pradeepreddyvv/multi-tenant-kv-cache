# Research pivot (APPROVED 2026-11-29 12:28 MST): admission versus quota isolation in a shared CPU KV cache

- History: proposal written 2026-11-29 by the workload session (`workload-b7`) at the user's request.
  - Revised the same day after the user's review: the FairCache facts now come from the local PDF, the agreement summary keeps the staggered-schedule correction, the dataset-switch wording is fixed, and the budget wording is aligned.
  - Revised again after a second review: narrower claims, correctness kept as unresolved, the bridge replay made high priority, a clean launcher for the 7 remaining cells, v3n stopped for scope (not for its predicted result), and a priorities table.
  - Linked from `PROJECT-TODO.md` section PIV by the report session.
- **Approved by the user, 2026-11-29 12:28 MST** (PROJECT-TODO PIV-00).
  - Authorized GPU work: only finishing the 7 E3-B cells (Phase 0), canary first, with a refreshed manifest, within the existing budget (hard ceiling 15 A100-h). The coordinator is the sole Sol submitter. Stop on recurring infrastructure failures.
  - Sol account/partition: earliest `sbatch --test-only` start estimate, fair-share as tie-break (user, 12:45).
  - Priorities: S3-FIFO, bridge replay, analysis, report, presentation. History sizing optional. All correctness limitations kept.
  - Still NOT approved: node-local output, Phase 5 live admission, more v3n spending, any extra budget.
  - Frozen studies, results and FREEZE files stay untouched.
- The plan below corrects an external AI-chat suggestion that the user pasted.
- Basis tags: **[M]** measured from local files (path given), **[I]** inference, **[H]** hypothesis, **[U]** unverified claim (needs a source before it is used).

## 1. Starting point (evidence that exists today)
| Set | What | State | Source |
|---|---|---|---|
| E1 | 225 runs, synthetic prefixes, N=4–32, equal/shared/V3 + screen | frozen | `rethink-20261126/`, `outputs/phase3-status/GEMINI-CONTEXT.md` |
| E2 | teammate's 9 runs, seeds 811/823/839, N=4 shift | frozen | `pr9-review-20261128/` |
| E3-A | output agreement, 20 LooGLE prompts | complete | `sol-recovery-20261125/overnight-20261129/agreement-2681788/` |
| E3-B | LooGLE-derived live runs, N=4, equal/shared/V3 × shift/scan × 801–803 | **11/18 valid** | `OVERNIGHT-STATUS-20261129.md`, `VALIDATION-all.tsv` |
| E3-C | Mooncake trace CPU replay, LRU vs second-sighting admission | complete (CPU only) | `mooncake-replay-20261129/RESULTS.md` |
| E3-D | v3n live, N=32 | 5/9 valid | `OVERNIGHT-STATUS-20261129.md` |

**Status at 09:10 MST [M]:** 8.57 A100-h used, no active jobs.

**Two constraints on any new live claim:**
- **Storage stalls.** The Sol `/scratch` stalls (from 06:24) stopped 7 LooGLE cells through the runner's 10 s telemetry guard. The cause is a degraded filesystem [M]. The harness design makes runs vulnerable to it [I].
- **Concurrent output divergence.**
  - Sequential runs: 20/20 identical in every cache condition.
  - Concurrent cache-off runs repeated: 20/20 identical.
  - Fixed concurrent group of 4 ("grp"), vs cache-off: **cold 20/20 and evicted 20/20**; warm 8/20; re-warm 6/20 [M].
  - Staggered concurrent schedule ("stg"), vs cache-off: **every cache-on condition diverged**, not only hit states: cold 7/20, warm 7/20, evicted 7/20, re-warm 6/20 [M].
  - Concurrent cache-off differs from sequential cache-off: 10/20 (grp) and 8/20 (stg) [M]. But repeated concurrent cache-off runs at the same schedule matched 20/20, so "concurrency alone changes outputs" does **not** explain the cache-on differences.
  - **Status: investigation completed; correctness NOT established.** Report this as an unresolved limitation with its own visible slide or paragraph, not folded into a validation slide.
  - Source: `sol-recovery-20261125/overnight-20261129/agreement-2681788/agreement-2681788/analysis.txt`, as tabulated in `report-20261129/OUTLINE.md` §6.1.
  - Divergences occur at near-ties (top-2 logprob margin 0–0.25) [M]. The mechanism (cache hits change request timing and batch composition) is [I].
  - These 20 prompts cannot establish universal correctness in either direction.

**What E1 already shows [M]:**
- Shared LRU beats equal on shift/burst by +2.4 to +4.7 pts, but loses all 12 scan comparisons. Under scan it harms 3/4, 7/8, 10/16 and 14/32 tenants.
- V3 ties equal: 13 wins / 12 losses / 11 ties, −0.08 pts.

**What the 11 valid E3-B runs show so far [M]** (preliminary, paired cells only; not a conclusion):
- Scan: shared 9.9 vs equal 19.3 (seed 801); shared 11.0 vs equal 19.9 (seed 802).
- Shift 801: shared 54.5 vs equal 50.0.

## 2. Corrections to the pasted plan
1. **Second-sighting admission is a baseline. It is not 2Q or S3-FIFO, and it is not "cost-aware".**
   - Our `admit2` (E3-C) stores no data on the first sighting. It admits a block only when its hash is already in a bounded ghost history.
   - S3-FIFO (Algorithm 1 of Yang et al., SOSP '23) admits on the first miss into a small FIFO S holding 10% of capacity, with data. Objects move to the main FIFO M only if `freq > 1` when they reach S's tail. A miss whose key is in the ghost queue G goes straight into M. G holds as many entries as M, keys only. A 2-bit counter is capped at 3. M uses lazy reinsertion with the counter decremented.
   - The paper (§3.2) explicitly criticizes filters that reject all never-seen objects, "since it causes the second requests to all objects to be cache misses". Our `admit2` is in that family.
   - 2Q is a different algorithm again (cited in S3-FIFO as [79]). We implement neither 2Q nor S3-FIFO today.
   - "Cost-aware" may be used only for a policy with the explicit, calibrated cost model in §5.
2. **Shared LRU is not an upper bound.**
   - In E3-C, admission beat LRU in 6/6 trace × capacity cases [M].
   - The real upper bound is the chain-valid infinite cache: 37.4% conversation, 57.1% tool/agent [M].
3. **Equal quotas isolate cache capacity, not the shared GPU queue.**
   - All tenants share one engine (max_num_seqs 4). Another tenant's misses still delay everyone through prefill queueing.
   - That is why scan lowers equal's attainment too: 22.4% vs 41.5% on shift, E1 N=4 [M].
4. **No universal correctness claims from 20 greedy prompts.** Agreement is not accuracy. Cache-specific divergence under concurrency is an open limitation (§1).
5. **No promised winner and no publication claim.** Every hypothesis below lists its failure outcome.
6. **No CPU-vs-GPU novelty.** FairCache already targets off-GPU (host-memory) KV caching on vLLM + LMCache [M].
   - Source: the local PDF `~/Documents/Courses/DIS for ML/Project/FairCache_Demystifying_Cache-Induced_Unfairness_in_Multi-Tenant_Large_Language_Model_Serving.pdf` (IEEE TPDS 37(11), 2026), read Nov 29.
   - Abstract and §I: context caching in an "off-GPU KV caching system (e.g., host memory, hard disk)".
   - §VII.A Experimental Setup: 4× A10 24 GB, Mistral-7B-instruct-v0.2, cache 40–120 GB. Baselines are dynaCC (LMCache context caching + LRU + FCFS) and VTC-CC, both on the same vLLM + LMCache stack.
   - §VII.B: the main workload is LEval, with 5 tenants and a 120 GB cache.
   - These facts are also recorded in `PROJECT-CONTEXT.md` (FairCache entry) and `report-20261129/related-work.md` (table row and the [FairCache] reference).
   - FairCache stays related work only; it was not installed or reproduced.
7. **Keep Qwen2.5-32B and the current LooGLE corpus.** Do not restart with a padded ShareGPT/LongBench mix:
   - ShareGPT prompts would have to be padded or concatenated to 4,096 tokens, which reintroduces synthetic content.
   - Switching datasets would not delete the 11 valid E3-B runs or the pinned corpus (sha256 `eaa54653…7145`). It would add a separate study that cannot be compared with them (different content, prompt shapes and padding), competing for the same remaining time and GPU budget.
   - The pasted text's claims about LongBench reuse structure are [U].
8. **Factual fixes to the pasted text.**
   - The model is 32B, at 256 KiB of KV per token (not 7B at 56 KB).
   - Seeds 602–604 are already used by E1, so they cannot be "fresh".
   - The budget figure "16–17 GPU-h" is not approved. The overnight budget in `OVERNIGHT-STATUS-20261129.md` is about 12–13 A100-h expected use with a hard ceiling of 15 A100-h (set by job time limits). 8.57 A100-h are already used. This plan sets no new cap.
   - The claim that agreement will be 100% is contradicted by E3-A.

## 3. Research question and hypotheses
- **RQ:** In a CPU-tier KV cache shared by several tenants, which mechanism protects reusable prefixes from one-time (scan) traffic, and at what cost to normal-traffic efficiency? The candidates:
  - (a) per-tenant capacity quotas (equal, V3);
  - (b) scan-resistant admission or eviction in one shared pool (`admit2`, S3-FIFO);
  - (c) neither (shared LRU).
- **H1 [H]:** On recorded traffic (Mooncake), S3-FIFO and `admit2` each give more chain-valid useful token hits than LRU at 64/128/256 GiB, with fewer bytes written.
  - *Failure outcome:* S3-FIFO is no better than LRU on one or both traces. Then report the literature baseline as not transferring to chain-valid KV blocks, and explain why (§4 caveats).
- **H2 [H]:** In CPU replay of the study's own live traces (E1 synthetic and E3-B LooGLE), admission in a shared pool keeps most of shared's shift advantage over equal and removes most of its scan loss in hit rate.
  - *Failure outcome:* the scan gain requires losing the shift gain. Then report a genuine trade-off, not a free lunch.
- **H3 [H, exploratory only]:** admission-history size, set independently of payload capacity, changes useful hits non-monotonically.
  - Existing data [M]: on conversation at 128 GiB, 1× gives 5.32%, 4× gives 8.56% and 16× gives 7.09%. At 64/128 GiB the cache never fills under 1×.
  - *Status:* both Mooncake traces and the 1×/4×/16× settings have already been inspected, so any sizing result on them is exploratory.
  - Running new seeds does not make these traces unseen; they are deterministic replays. A time split is not clean either, because the inspected tables cover whole traces.
  - A confirmatory claim needs a genuinely untouched real trace, identified and pinned before looking. Candidate traces are [U].

## 4. Plan in phases (CPU first; no GPU in phases 0–3)

### Phase 0: finish or explicitly close what exists (decision pending with the user)
- **E3-B (LooGLE), 7 cells left:** 6 on their single infrastructure retry, 1 never attempted. The user picks (a) rerun them unchanged when `/scratch` is healthy, (b) node-local output (a logging-I/O change; NOT approved), or (c) close the study as partial (11/18).
  - `sol/submit-fill.sh` still describes the earlier 12-cell fill-in, including blocks already submitted. **Do not use it for these 7 cells.**
  - Use instead `loogle-20261129/workload/fill-remaining/`:
    - `build_remaining.py` rebuilds the list from the frozen blocks, every status file and `VALIDATION-all.tsv`, and keeps every failed attempt (`attempts.tsv`).
    - `launch_remaining.sh` launches one single-cell GPU job per cell. It defaults to a dry run. It works in two stages, following the coordinator's review:
      - **canary:** the first-attempt cell alone (803 shared scan), whose loss would cost no retry;
      - **retries:** the six retry cells in parallel, allowed only after the canary has run at least 10 min with no failure line, or finished with rc=0. One stall therefore cannot exhaust all six retries at once.
    - Before submitting anything it re-checks live Sol state: 4 consecutive /scratch probes under 2 s, 180 s apart (the sol/fs-probe.sh criterion; a 20-s window missed the 08:57 stalls), no other LooGLE job already queued, no completed run for the cell, failed-attempt count equal to the local count (at most one retry), and the row byte-identical to the frozen block.
    - Read-only dry run on 2026-11-29: all 7 cells pass. The live /scratch probe failed (one write took 2.008 s), so nothing would have been submitted.
  - More GPUs do not solve the shared `/scratch` stalls: a stall would hit all parallel jobs at once.
  - Cost: expected about 3.3 A100-h (7 × ~0.47 including per-job tests and model load), for a total of about 11.9 of the 15 A100-h hard ceiling. The worst case is 7 × 50-min limits = 5.83 A100-h, for a total of 14.4; no v3n cells fit on top.
  - Wall-clock: about 10 min of canary gate, then about 30–40 min once the retry jobs start. Queue time is not guaranteed.
- **E3-D (v3n):** stop further spending because of the deadline and scope, **not** because the replay predicts a negative result. Disclose the completed partial results (5/9 valid) and why the experiment stopped.
- Nothing in this pivot changes E1–E3 or their analysis code.

### Phase 1: faithful S3-FIFO as a CPU literature baseline (mooncake-replay worker or a new CPU worker)
- **Sources:** paper https://juncheng.seas.harvard.edu/publication/sosp23-s3fifo.pdf (Algorithm 1, §4.1) and site https://s3fifo.com/. Implement Algorithm 1 literally:
  - S = 10% of capacity, M = 90%, `evict()` picks S when S.size ≥ 0.1·capacity;
  - G = as many entries as M, keys only;
  - freq capped at 3 and set to 0 on insert;
  - S tail goes to M only if `freq > 1`, otherwise to G;
  - M tail is reinserted with freq − 1 if freq > 0, otherwise evicted.
- **Before freezing,** check against the reference implementation (https://github.com/Thesys-lab/sosp23-s3fifo / libCacheSim). Record two things:
  - Any difference from Algorithm 1. The prose says "accessed more than once", which is ambiguous next to `freq > 1`. Pin the pseudocode reading as primary and record the other reading as a sensitivity case only.
  - That the paper's main evaluation ignores object size. Our objects are fixed 512-token blocks, so entry-count queues are faithful.
- **KV adaptation, stated explicitly:**
  - Prefix-chain validity: a block counts as a hit only if all earlier blocks of the request hit, the same rule as E3-C.
  - S3-FIFO may keep a later block while evicting an earlier one; report the wasted (chain-invalid) resident bytes.
- **Matrix:** LRU, `admit2` (1× primary, frozen), S3-FIFO × conversation/tool-agent × 64/128/256 GiB = 18 deterministic cases. Freeze the code and tests before the first production replay. Add gate tests on toy traces, including S3-FIFO's scan resistance and a hand-checked trace that walks through Algorithm 1.
- **Metrics (CPU simulation):**
  - chain-valid useful token hits and hit rate;
  - bytes written (admissions);
  - evicted bytes;
  - chain-invalid resident bytes;
  - metadata entries and modeled bytes;
  - replay CPU time;
  - the infinite-cache bound row.
- **Labels:** E3-C-style CPU simulation. No TTFT, fairness or accuracy claims. The traces have been inspected before, so describe results as descriptive comparisons, not held-out tests.

### Phase 2: bridge to the live study via CPU replay of our own traces (HIGH priority)
- Why it matters: the live quota experiments and the Mooncake admission experiments use different workloads and execution models. Only this replay puts LRU, equal quotas, second-sighting admission and S3-FIFO on the **same** traces.
- **If it is not done (or its validity gate fails), present admission as a separate supplementary study, not as the demonstrated solution to our live scan problem.**
- Replay the exact `trace.json` request sequences of the E1 N=4 held-out runs and the 11 valid E3-B runs through the simulator, at chunk level (256-token chunks, LMCache-style, 4,096-token prefixes, 128 GiB).
- Policies: equal per-tenant partitions (LRU inside each), shared LRU, `admit2`, S3-FIFO.
- **Validity gate** (pre-register the tolerance before comparing): simulated reuse for shared and equal must match the measured live reuse fraction within ±3 pts on the existing runs.
  - Example [M]: E3-B scan reuse after the shift is shared 0.17–0.21 vs equal 0.29–0.31.
  - If the gate fails, report the simulator as not predictive and stop Phase 2 claims.
- Output: hit-rate predictions per tenant (H2). There is still no latency claim, because latency needs the live system (§1 shared GPU queue).

### Phase 3: exploratory extension (bounded admission-history sizing)
- Sweep the ghost history independently of payload capacity, on both Mooncake traces and all three capacities: 0.5×, 1×, 2×, 4×, 8×, 16×, 32× cache blocks for `admit2`, plus the G size for S3-FIFO.
- Report the curves and the underfill (index peak vs capacity).
- Label everything EXPLORATORY. Do not pick a "best" multiplier from these traces and then claim it as a result.
- Confirmatory follow-up only on an untouched real trace pinned in advance (§3 H3).

### Phase 4 (optional): an explicit cost model; only this may be called "cost-aware"
- Benefit of admitting block *b* at time *t*, in one unit (GPU-seconds of service saved, or TTFT seconds), each term counted once:
  - **(+)** expected number of additional chain-valid hits on *b* within horizon *H* × (miss service time per block − hit load time per block);
  - **(−)** write cost (store bandwidth × bytes);
  - **(−)** lookup/metadata cost;
  - **(−)** victim opportunity cost = expected chain-valid hits the displaced block would have received within *H* × the same per-hit saving.

  Do not count savings for blocks that cannot hit because an earlier block of the same request missed.
- **Calibration** comes from measured constants: hit/miss TTFT 0.18 s / 1.77 s per 4,096-token request in a feasibility run [M]; store and lookup costs from LMCache logs. Validate predictions on held-out replay before use.
- "Second-sighting × a constant multiplier" is NOT cost-aware.
- If Phase 4 is not done, the title and text do not say "cost-aware". The report outline already drops it.

### Phase 5: bounded live admission pilot (PLAN ONLY; not approved, no budget)
- **Prerequisites, all required before any request for GPU time:**
  1. Phases 1–2 complete, with the Phase 2 validity gate passed.
  2. An admission hook in the LMCache store path, implemented in a new repo copy and unit-tested. Whether LMCache 0.x exposes a store-time hook usable from `tenant_quota.TenantQuotaExtension` is [U] and must be checked in code first.
  3. An integration correctness check on CPU: admitted, rejected and evicted chunks are logged and reconciled against the simulator for one replayed trace.
  4. Output agreement repeated with the hook enabled: sequential, plus the same concurrent schedules as E3-A, including the cache-off × 2 reference.
  5. The storage-stall issue resolved without an unapproved I/O-path change, or that change explicitly approved and disclosed.
- **Design if approved:**
  - N=4, LooGLE corpus `eaa54653…`, scan and shift;
  - shared vs admission vs equal;
  - one fresh seed per scenario (proposal: 871/872; check against all Sol and local manifests first);
  - same runner flags as E3-B, at most about 3 A100-h;
  - the primary metric unchanged.
  - Pilot results are not part of any matrix.

## 5. Metrics (unchanged where frozen)
- **Live (E1/E3-B and any future live run):**
  - Primary (frozen): attainment@1s in [900, 1200).
  - Secondary: median and nearest-rank p95 TTFT (small-sample flag), per-tenant harm (> 5 pts worse than equal, pooled, full window) with gains and sample counts, before-shift and full windows, reuse fraction, occupancy and evictions.
  - Use TPOT/joint SLA only with the verified estimator.
- **CPU simulation:** chain-valid useful token hits, bytes written, evicted bytes, metadata, and the infinite-cache bound.
  - No latency or fairness claims from simulation.

## 6. Report framing (for the report session; it owns the text)
- **Claim wording** (use these, not stronger forms):
  - "V3 showed no consistent advantage over equal in our tested workloads." Not: "dynamic quotas cannot beat equal".
  - "Admission improved useful cache hits and reduced modeled writes on the tested traces." Not: "admission fixes scan collapse".
  - The Mooncake simulation cannot establish live latency improvements or fairness for real users.
  - Output agreement: "investigation completed; correctness not established" (§1).
- **One story for the report and the deck:** "Sharing improves utilization but exposes tenants to cache pollution. Quotas protect cache space; adaptation did not consistently help. Admission is a promising alternative, with simulation evidence and clear remaining limitations."
- **Deck:** keep about 10–11 slides. Give output agreement its own visible limitation slide. Emphasize technical design, experiments and explanations, not everything we tried.
  - The Phase 2 presentation rubric is NOT in `~/Documents/Courses/DIS for ML/all DIS_ML project needs.md`, and the workload session has not seen it. Whoever has it should add it to `PROJECT-CONTEXT.md`.
- Foundation is unchanged: the controlled synthetic study (E1). Suggested sentence: "We first isolated cache-policy behavior using controlled synthetic prefixes, then tested whether the findings persisted with prefixes derived from real documents."
- New framing: **isolation versus admission** as two ways to stop scan pollution, with E1/E3-B for quotas and shared LRU (live), and E3-C plus Phases 1–3 for admission (CPU simulation).
  - Admission is an established mechanism (S3-FIFO, TinyLFU and others), not our novelty.
  - Our contribution: measuring the trade-off in a CPU KV tier with chain-valid hits, and the history-sizing observation (exploratory).
- Keep E1, E2 and E3 separate in every table and sentence.

## 7. Priorities, owners and order (deadline Dec 5, 23:59)
| Priority | Work |
|---|---|
| 1 | Finish or explicitly close the incomplete LooGLE study (Phase 0) |
| 2 | Implement and validate S3-FIFO in CPU replay (Phase 1) |
| 3 | Connect the admission and quota findings on the same traces (Phase 2) |
| 4 | Finish figures, report, contributions and deck corrections |
| Defer | New cost model, FairCache reproduction, broad live-admission campaign, more v3n spending |

No winning policy and no particular grade is promised.

1. User: Phase 0 decision (a/b/c).
2. CPU worker: Phase 1 S3-FIFO, frozen and tested. Then Phase 2 replay with its validity gate. Then Phase 3, labeled exploratory.
3. Report session: link this file from PROJECT-TODO and update OUTLINE §5/§7 only after results exist.
4. Coordinator: no new Sol jobs from this file. Phase 5 needs an explicit user approval with a budget.
