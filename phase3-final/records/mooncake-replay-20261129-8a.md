# Progress report: mooncake-replay-20261129-8a (Mooncake trace replay worker)

Written 2026-11-29 17:07 MST at the coordinator's relayed request (finalize_DIS_ML).
- Work folder: `.local-work/mooncake-replay-20261129/`. All paths below are relative to it unless they start with `.local-work/`.
- Labels: [M] measured (computed exactly by code, or checked by me from files); [I] inferred; [H] hypothesis.
- All results are CPU simulation; no GPU, no latency.

## 1. Role
- **Assigned by:** the user, through the loogle-20261129 launch (`.local-work/loogle-20261129/launch/SHARED-BRIEF.md`, `ADDENDUM-1.md`).
  - Task: offline cache-policy replay on the real Mooncake (FAST '25) traces, CPU only, no Sol.
  - Required wording: "We evaluate cache policies using real request-arrival and prefix-reuse traces, with controlled tenant assignments." No real-user fairness or accuracy claims.
- **Re-scoped by the coordinator** (`ADDENDUM-3.md`, overrides earlier instructions):
  - PRIMARY: team plan section C (`.local-work/overnight-plan-20261129/overnight-test-plan.md`).
    - Traces: conversation and tool/agent only.
    - Policies: aggregate LRU vs bounded second-sighting admission.
    - 64/128/256 GiB, 12 deterministic cases, prefix-chain validity, no tuning.
  - Constructed tenants became SECONDARY/EXPLORATORY.
  - Seeds 811/823/839 are reserved and were never reused.
- **Later work requested by teammate workload-b7**, under user decision PIV-00 (12:28 MST, PROJECT-TODO):
  - PIV-01: a faithful S3-FIFO baseline.
  - A read-only review of PIV-02 (bridge replay).
  - Input for the Sol re-run, after the user's ~14:20 MST rule that all compute runs on Sol.
- **Constraints I kept:**
  - Write only my own folder. No git, no Sol submission.
  - Downloaded data is untrusted and read with `python3 -I`.
  - Frozen repos are read-only.

## 2. Timeline (2026-11-29, MST; from file mtimes and `date`)
- **03:36–03:47:** read SHARED-BRIEF, ADDENDUM-1, then ADDENDUM-3 (the coordinator update arrived mid-turn).
- **03:46:** sparse clone of the Mooncake repo at commit `d936855e3ae0…875f` into `data-raw/` (Apache-2.0).
  - Real traces: conversation (12,031 rows) and toolagent (23,608 rows).
  - `synthetic_trace` identified as NOT real and not used.
  - SHA256s recorded in `FREEZE-mooncake.md`.
- **03:48:** `src/validate_blocks.py`.
  - Every row satisfies `len(hash_ids) == ceil(input_length/512)`.
  - Tail sizes are consistent and timestamps are sorted.
- **03:50:** simulator `src/mcsim.py` with 16 gate tests (`tests/test_mcsim.py`, 16/16).
- **03:50–03:51:** froze the design and hashes (`FREEZE-mooncake.md`, `results/freeze-hashes.txt`, 10:50:54Z) before any production replay. Profiled both traces right after (03:51).
- **03:51:** 12 primary + 24 predeclared sensitivity cases (`src/run_matrix.sh`), about 8 s of CPU.
- **03:52–03:53:** found the frozen root-level tenant rule degenerate.
  - The conversation trace has 1 root; the tool/agent trace has 4.
  - Appended amendment §6a (session-level constructed tenants) to the freeze before any tenant outcome. Frozen at 10:52:53Z.
- **03:53–03:54:** `src/tenantsim.py`, which imports the frozen V3 `Candidate` read-only.
  - 7 tests pass.
  - 216 constructed-tenant runs.
- **03:56–03:58:** `src/analyze.py`, `figures/fig1`–`fig6`, `RESULTS.md`, `STATUS.md` (E3-C DONE).
- **12:28:** user decision PIV-00 (recorded by workload-b7). PIV-01 assigned to me.
- **12:35–12:39:** downloaded the S3-FIFO paper PDF, the authors' artifact (Thesys-lab/sosp23-s3fifo @6bc49d9) and libCacheSim @4b66d97.
  - Checked Algorithm 1 independently.
  - Wrote `src/s3fifo.py` and 11 gates, including a hand-checked 18-request walk-through.
- **12:39:44:** `FREEZE-s3fifo.md` frozen before the first S3-FIFO replay (12:40).
- **12:40–12:42:** 18 primary + 12 sensitivity cases (about 27 s CPU), `fig7`/`fig8`, `RESULTS-PIV01.md`.
- **~12:49–12:54:** read-only review of PIV-02 (`.local-work/loogle-20261129/workload/bridge/`): 3 medium + 3 low findings, no correctness bugs.
  - workload-b7 addressed all six.
  - I spot-checked the fixes: `bridge_sim.py` hash unchanged, `diagnostics.json` present. Review closed.
- **~14:20:** new user rule: all project compute runs on Sol. The user chose to re-run E3-C and PIV-01 on Sol, with workload-b7 as submitter.
- **14:33:** added `src/repro_check.py` and `results/repro-manifest.json` (87 files; canonical hashes ignore only CPU/wall/RSS fields).
  - Self-test: two local re-runs give different raw bytes and the same canonical hash.
  - Sent the command order, file list and dependencies to workload-b7.
- **14:38–14:44:** Sol job 2688332 (sc003, debug QoS) ran, submitted by workload-b7.
- **14:46:** I verified the evidence read-only and recorded the result in `STATUS.md`.
- **17:07:** this report.

## 3. Results produced
### 3a. Trace facts [M] (`results/profile-*.json`, `results/tree-profile.txt`)
| | conversation | tool/agent |
|---|---|---|
| requests/s | 3.40 | 6.67 |
| mean input tokens | 12,035 | 8,596 |
| new KV per second | 10.0 GiB/s | 14.0 GiB/s |
| working set | 22,142 GiB | 21,275 GiB |
| share of unique tokens seen only once | 75% | 77% |
| infinite-cache chain-valid hit rate | 37.36% (paper ≈40%) | 57.06% (paper ≈59%) |

- KV is modeled at 256 KiB/token (Qwen2.5-32B BF16), with 512-token blocks.

### 3b. E3-C primary: aggregate LRU vs bounded second-sighting admission (1× ghost) [M]
Evidence: `results/primary-table.md`, `results/cases/primary-*.json`, `figures/fig1`, `fig2`.

| trace | 64 GiB | 128 GiB | 256 GiB |
|---|---|---|---|
| conversation hit %, LRU → admit2 | 4.30 → 4.60 | 4.59 → 5.32 | 5.64 → 7.11 |
| tool/agent hit %, LRU → admit2 | 34.94 → 35.23 | 35.24 → 35.78 | 36.01 → 37.03 |

- Admission won in 6/6 pairs (+0.29 to +1.47 pts).
- Modeled writes: about 31–33 TiB/h with LRU vs 17–345 GiB/h with admission, a reduction of about 99%.
- Both policies are far below the infinite-cache bound.
- [I] The cause: 10–14 GiB/s of new KV, while most multi-turn reuse sits 0.5–4 TiB away (`figures/fig3`).
- Cross-check [M]: LRU hit rates equal an independent reuse-distance computation.

### 3c. E3-C sensitivity [M] (`results/sensitivity-table.md`, `figures/fig5`)
- A 4× ghost does best, up to +6.0 pts over primary admission. This is NOT the primary result.
- Chain re-touch order changes hits by ≤ 0.02 pts.
- [M] 1× admission underfills the cache at 64/128 GiB.

### 3d. Secondary, constructed tenants: EXPLORATORY [M] (`results/tenant-table.md`, `figures/fig6`)
- 216 runs, with tenants built from session prefixes (FREEZE §6a), not real users.
- V3 ≈ equal (±0.1 pt); shared vs equal is −1.01 to +0.74 pts; no constructed tenant was harmed by more than 5 pts.
- Not fairness evidence.

### 3e. PIV-01: faithful S3-FIFO [M]
Evidence: `RESULTS-PIV01.md`, `results/piv01-table.md`, `results/piv01/*.json`, `figures/fig7`, `fig8`.
- S3-FIFO had the highest useful hits in 6/6 pairs:
  - conversation 4.69 / 5.82 / 7.90%;
  - tool/agent 35.29 / 36.04 / 37.63%;
  - +0.35 to +2.26 pts vs LRU and +0.06 to +0.79 vs admit2.
- Writes: only 0.4–2.5% below LRU, while admission cut writes by about 99%.
- Chain-invalid resident KV: 3.9–6.0 GiB on average (2–7.5% of resident bytes).
- Queue activity: S→M promotions happened only 1 time (conversation) or 18 times (tool/agent); ghost→M 303–3,527 times.
- [I] The gain comes via the ghost path and very short-range reuse, not via S→M promotion.
- Sensitivity:
  - prose threshold within ±0.13 pts;
  - keeping freq on the S→M move is bit-identical.
- Gate: LRU and admit2 re-run through the new harness reproduce E3-C exactly.

### 3f. PIV-02 review (workload-b7's bridge replay) [M]
- Six findings: 3 medium (gate resolution, admit2/S3-FIFO outside the validated model, mechanism) and 3 low.
- All six were addressed in `.local-work/loogle-20261129/workload/bridge/RESULTS-bridge.md`.
- The frozen `bridge_sim.py` is unchanged (hash checked).

### 3g. Sol reproduction, job 2688332 [M]
- Evidence: `.local-work/loogle-20261129/workload/bridge/sol-evidence/sol-output-mooncake-2688332/`, `STATUS.md`.
- Environment: Python 3.12.13, numpy 2.2.6, matplotlib 3.11.2.
- Matches: 78 of the 79 non-PNG outputs are canonically identical to local, including all 36 E3-C cases, all 30 PIV-01 cases and `tenants.jsonl`.
- The one DIFFER: `results/tenant-summary.json`, where 7 values differ by at most 3.5e-16 relative.
  - Cause [M]: Python 3.12 changed float `sum()` to Neumaier summation (`src/analyze.py:150`). Recomputing with Neumaier in 3.11 reproduces Sol in 12/12 rows.
- Gate tests on Sol: 16/16, 11/11, 6/7.
  - The failing test is environmental: the Sol copy of the frozen scaling-n32 repo already had `policy/__pycache__`.
- PNGs differ in raw bytes, as expected; I did not compare them visually.

## 4. Decisions
**User and coordinator decisions:**
- ADDENDUM-3 scope: section C is primary and tenants are secondary.
- PIV-00 approved S3-FIFO (PIV-01) and the bridge replay (PIV-02); PIV-03 history sizing is optional.
- ~14:20 rule: all compute on Sol; my E3-C and PIV-01 re-run there and checked against local results.

**My judgment calls:**
- **Froze before running:**
  - FREEZE-mooncake (03:50) came before the first production replay.
  - FREEZE-s3fifo (12:39:44) came before the first S3-FIFO replay.
  - Reason: both traces would otherwise be "tuned on".
- **Dropped the dev/confirm split** in favour of "no tuning on either trace", per section C / ADDENDUM-3. Every case ran once.
- **Amended the tenant rule (§6a) before seeing any tenant outcome.** Reason: the root-level rule produced 1–4 non-empty tenants, so it would only measure an empty-tenant artifact. Recorded, not hidden.
- **Seeds {1,2,3}** to avoid the reserved 811/823/839.
- **Chain-aware LRU: tail-first re-touch (vLLM-like) as primary**; head-first (LMCache-like) as sensitivity.
- **S3-FIFO details the paper leaves open:**
  - freq cleared on the S→M move (prose + code);
  - ghost key removed on a ghost hit (code);
  - libCacheSim's 2024 warm-up change excluded (not in the paper).
- **S3-FIFO without pinning, faithful to the paper.** Reason: this is what produces chain-invalid resident KV, which I report as a metric.
- **Sol comparison design:** a canonical hash that drops only timing/RSS, written as a script so pass/fail is mechanical, not judged.

## 5. Direction changes
- **Original prompt → ADDENDUM-3:**
  - from working-set-fraction capacities, dev/confirm split and tenants-first;
  - to 64/128/256 GiB, two real traces, aggregate LRU vs admission as primary.
  - Dropped: the working-set fractions and the dev/confirm split.
- **Tenant rule:** root-level → session-level (§6a). Dropped: the root-level runs, which were never run.
- **Project pivot (PIV-00):** from isolation (V3 vs equal) as the story to admission and scan resistance, with S3-FIFO as the strong, fair baseline. I added PIV-01 and the PIV-02 review.
- **Compute location:** local CPU → Sol for every reported number. Local results are now backed by a Sol re-run.

## 6. Open items, blockers, risks (before Dec 5)
- **PROJECT-TODO:** PIV-01 already reads "verified". I did not edit PROJECT-TODO (not my folder). The Sol reproduction (job 2688332) should be added to the PIV-01 and E3-C rows by the report/coordinator session.
- **PIV-03 (history sizing):** optional and not started.
  - It would show whether 4× admission history keeps its +6 pt sensitivity gain.
  - It can only be EXPLORATORY now, since both traces were inspected.
  - If wanted, it must run on Sol.
- **Model limits:**
  - one aggregate cache for a cluster-level trace (no node IDs);
  - cold start, no warm-up exclusion;
  - no write-bandwidth or tier cost, no GPU tier;
  - S3-FIFO queue moves are not counted as writes.
- **Risk: overclaiming.**
  - Hit gains are small in absolute terms (+0.3 to +2.3 pts).
  - "~99% fewer writes" is MODELED admission bytes, not measured device writes.
- **Risk: the 1× history underfills the cache.** The headline admission numbers understate what a sized history could do, which is a design weakness to state.
- **Risk: tenant results misused.** fig6 and the tenant numbers must not be cited as fairness evidence.
- **Figures:** the Sol PNGs were not compared by eye. If the report uses Sol-generated figures, someone should view them once.

## 7. Honest view
**Can claim** [M, CPU simulation, on the two real Mooncake traces]:
- "We evaluate cache policies using real request-arrival and prefix-reuse traces, with controlled tenant assignments."
- Bounded second-sighting admission improved useful (chain-valid) cache hits over aggregate LRU at 64–256 GiB, and reduced modeled writes by about 99%.
- A faithful S3-FIFO improved useful hits the most, but did not reduce modeled writes and held a few GiB of chain-invalid KV.
- The results are deterministic and reproduced on ASU Sol (job 2688332).
- At these capacities every policy stays far below the infinite-cache bound. [I] The traces carry too much new KV per second for 64–256 GiB to capture multi-turn reuse.

**Cannot claim:**
- Latency or throughput gains: prefill time is MODELED only.
- Real-user fairness: tenants are constructed.
- Answer accuracy.
- Held-out or confirmatory status: both traces were inspected, so the S3-FIFO and sensitivity results are descriptive.
- "Fixes scan collapse."
- Benefits at other capacities or on other workloads.
- That 4× admission history is better in general: that is sensitivity only, not pre-registered.

**Overall [I]:** the Mooncake evidence supports a modest, honest story.
- On real traces, scan-resistant designs beat LRU by a little on hits.
- Admission's real advantage is write volume, not hits.
- Isolation (V3 vs equal) shows no measurable effect here, on constructed tenants.
