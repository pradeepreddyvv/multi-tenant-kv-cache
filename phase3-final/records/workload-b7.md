# Progress report: workload-b7 (cmux "SIDE 2 · LooGLE workload + bridge replay")

Written 2026-11-29 17:07 MST at the coordinator's request (finalize_DIS_ML). Times are MST, from file mtimes and the PROJECT-TODO change log unless marked otherwise.
Labels: [M] measured, [I] inferred, [H] hypothesis.

## 1. Role
- **Original assignment (coordinator launch, 03:36):** `loogle-20261129/launch/PROMPT-workload.md` after `SHARED-BRIEF.md`.
  - Build a LooGLE-based workload as a drop-in replacement for the synthetic prompts: same arrivals, tenants, scan, 4096-token prefixes, same runner.
  - ADDENDUM-1/2/3 (03:39–03:46) added:
    - the name "LooGLE-derived controlled workload";
    - an `evidence_in_window` flag;
    - the corpus kept inside the repo;
    - distinctness checked on token chunks;
    - a trace hash per cell.
- **Added later by the user, in this session:**
  - write and correct the research pivot (`.local-work/RESEARCH-PIVOT.md`) and notify the report session and coordinator;
  - after approval, update PIV-00;
  - prepare and (with the user's explicit approval) submit the 7 remaining E3-B LooGLE cells on Sol (canary, then retries);
  - own PIV-02 (bridge replay);
  - re-run all CPU work on ASU Sol (user rule: all compute on Sol, never locally);
  - rename the cmux workspaces by role, with colors.
- **Standing constraints:**
  - frozen repos and other workers' folders read-only;
  - no commit, push or publishing;
  - the coordinator is the sole Sol submitter, except the LooGLE canary/retries and Sol CPU jobs, which the user approved for this session;
  - hard GPU ceiling 15 A100-h;
  - correctness limitations kept.

## 2. Timeline (2026-11-29)
- 03:36–03:51: the workload was built and verified, with STATUS.md at 03:51. This covers the frozen-repo copy and the 56/56 hash check, the LooGLE @4b50b4c and Qwen2.5 tokenizer downloads, the corpus build, `build_trace(workload=...)`, unit tests, chunk-level verification and DATASET-CARD.md.
- Overnight (coordinator): E3-B LooGLE cells ran on Sol; at 09:10, E3-B was 11/18 valid and E3-D 5/9, with 8.57 A100-h used. The user reported an earlier attempt where nothing started (Sol email); the coordinator handled the resubmission.
- ~10:30–11:25: the user asked for a pivot. RESEARCH-PIVOT.md was drafted, then revised after the user's review (11:25): FairCache facts from the PDF, a dataset switch does not discard runs, the staggered-agreement correction kept, budget wording "12–13 expected / 15 hard".
- 12:00: revision 2, after a second pasted review: narrower claims, correctness unresolved, the bridge is critical, v3n not dropped for its predicted result.
- 12:28: **the user approved the plan**, and I marked PIV-00 verified in PROJECT-TODO.md.
- 11:58–13:18: fill-remaining tooling written (`build_remaining.py`, `launch_remaining.sh`). The coordinator reviewed it read-only at 12:08 and raised 2 risks, both addressed.
- 12:40–12:51: bridge replay v1 written, frozen and run (FREEZE-bridge.md, 11 unit tests). This first run was **local**, before the all-on-Sol rule, and was later reproduced on Sol.
- 12:45–12:50: independent read-only review by the mooncake-replay worker; its findings were addressed (diagnose_bridge.py, 1.5-pt tie rule, scope statement).
- 13:01 and 13:10: two canary submissions aborted by the disk probe (2.66 s, then 8.5 s). The user chose canary-without-probe.
- 13:16: **canary 2687701** (n4-shared-scan-803) submitted (grp_jzou22 htc). It completed valid by 13:50 (coordinator).
- 13:29: a retry submission aborted by the probe. The user chose the softer rule (at most 1 of 4 probes ≥2 s, none ≥5 s).
- 13:54–14:03: **6 retries 2687989–2687994** submitted (class account, earliest start), all RUNNING at 14:03. All completed valid; E3-B 18/18; 11.57 A100-h total (coordinator, 14:40).
- 14:22–14:24: amendment A2 to the freeze (S3-FIFO source path set by environment variable, logic unchanged), with freeze-hashes-A2.txt.
- 14:32–14:44: Sol CPU jobs:
  - 2688286: bridge v1 reproduction, byte-identical;
  - 2688331: bridge v2, all 18 E3-B runs;
  - 2688332: Mooncake/S3-FIFO reproduction.
  - The coordinator ran 2688288, a validation reproduction.
- 14:45–14:48: figures-sol-v2 and RESULTS-bridge.md §0 updated to the Sol v2 results. The report session verified PIV-02 v2 (14:48).
- Afternoon: cmux workspaces renamed (MAIN 1 coordinator; SIDE 2–6 workers) with colors. Story-sentence options sent to the user.
- 17:07: this report.

## 3. Results produced
### 3a. LooGLE-derived controlled workload (E3-B input)
- [M] Corpus `workload/loogle-qwen25-4096.json` (copy inside `workload/repo/data/`). The rebuild is byte-identical.
  - 256 reusable 4096-token units (64 documents × 4 windows) and 783 one-time scan units from 121 other documents.
  - Real LooGLE questions are the suffixes (≤200 tokens), each with an `evidence_in_window` flag.
- [M] Chunk distinctness (`workload/corpus-verification.json`):
  - 16,624 raw 256-token chunks, all distinct;
  - reusable set = 4,096 chunks = 256 GiB = 2× the 128 GiB cache;
  - reusable and scan units share 0 chunks;
  - longest common prefix between units: 19 tokens.
- [M] Runner change: `repo/scripts/live_common.py` and `live_adaptive.py` (`--workload loogle --corpus`). Arrivals, tenants and scan are unchanged versus synthetic (the frozen-generator fixture test passes). Per-cell trace hashes are in `workload/trace-hashes.tsv`.
- Disclosure: my import once created a `__pycache__` in the frozen repo. I removed it, and REPO-SHA256SUMS was 56/56 OK afterwards.

### 3b. E3-B completion (live GPU, Sol)
- [M] Remaining 7 cells: canary 2687701 + retries 2687989–94 → **E3-B 18/18 valid**.
  - Job lists: `workload/fill-remaining/JOBS-remaining-*.txt`. Validation: `sol-recovery-20261125/overnight-20261129/VALIDATION-all.tsv` (coordinator).
  - GPU total: 11.57 A100-h of the 15 ceiling (`SACCT.txt`, coordinator).
- [M] Live attainment@1s, E3-B mean of 3 seeds:
  - scan: equal 22.4, shared 10.6, V3 23.2;
  - shift: equal 54.0, shared 54.6, V3 51.1.
  - These are coordinator/report-session analysis numbers, which I relayed.

### 3c. PIV-02 bridge replay (CPU simulation of our own live traces)
- [M] Validity gate on Sol (job 2688331): 34 runs (22 E1 + 12 E3-B shared/equal), **PASS**, max |error| 1.48 pts, mean 0.385 pts (threshold 3.0). Evidence: `workload/bridge/sol-evidence/sol-output-v2-2688331/gate.json`, `progress.log`.
- [M] Mean after-shift reuse % (shared / equal / admit2 / S3-FIFO), from RESULTS-bridge.md §0:

  | Set / scenario | shared | equal | admit2 | S3-FIFO |
  |---|---|---|---|---|
  | E1 shift | 53.5 | 50.3 | 49.2 | 50.4 |
  | E1 burst | 53.1 | 51.6 | 49.9 | 50.7 |
  | E1 scan | 16.9 | 29.0 | 13.5 | 17.6 |
  | E3-B shift | 64.9 | 64.4 | 61.7 | 65.0 |
  | E3-B scan | 19.2 | 31.8 | 21.8 | 22.1 |

- [M] Scan:
  - Equal quotas beat every other policy on every trace, by about 10–12 pts.
  - On E3-B scan, admit2 and S3-FIFO beat shared on 2 of 3 traces (+2.6, +2.9).
  - Admit2 writes far fewer GiB (E3-B scan: 59 vs 506 for shared).
- [M] Mechanism (`diagnostics.json`): every LRU hit admit2 lost was a structural second-sighting miss; 0 were lost to ghost ageing.
  - On E3-B scan, its protective hits (8–17 per run) slightly exceed those misses (8–10).
  - On E1 scan, the misses (11–19) exceed the protective hits (9–11).
- [M] Reproducibility on Sol:
  - 2688286 reproduced local v1 byte-identically (9/9 data outputs; PNGs visually identical; `sol-output-2688286/compare.txt`).
  - Figures: `workload/bridge/figures-sol-v2/` with SHA256SUMS.
- [I] Admit2/S3-FIFO numbers extrapolate the validated LRU model: the gate exercises only the LRU family, and their timing is borrowed from the equal run.

### 3d. Sol CPU reproduction of other workers' CPU work (submitted by me, user rule)
- [M] 2688332 (Mooncake E3-C + PIV-01 S3-FIFO):
  - main results reproduce;
  - `repro_check` flags only `results/tenant-summary.json`, a 16th-digit difference from Python 3.12's Neumaier `sum()` (cause measured by the mooncake worker);
  - `test_tenantsim` failed once due to a pre-existing Sol `__pycache__`.
  - Evidence: `workload/bridge/sol-evidence/sol-output-mooncake-2688332/`.
- [M] CPU cost: about 10.5 core-minutes for all 4 CPU jobs (coordinator sacct, 14:46).

### 3e. Planning documents
- [M] `.local-work/RESEARCH-PIVOT.md` (approved 12:28): scope, three RQs, Phase 0–3, priorities, claim wording, budget wording.
- [M] PROJECT-TODO.md PIV-00 → verified (12:28); backup of the earlier version kept in the session scratchpad.

## 4. Decisions taken
**The user's decisions:**
- Adopt the pivot (12:28). E3-B: finish the 7 cells unchanged, canary first, refreshed manifest, existing budget, stop on recurring infrastructure failures. Node-local output NOT approved; no further v3n spending (closed at 5/9).
- Priorities: S3-FIFO, bridge replay, analysis, report, presentation. PIV-03 history sizing optional. All correctness limitations kept.
- Sol account rule: the earliest `sbatch --test-only` start wins, fair-share breaks ties, A100-SXM4-80GB only (saved to memory).
- Canary submitted without the disk probe. Retries auto-submitted under the softer probe rule.
- All compute on Sol, including CPU; past local CPU work re-run on Sol, with this session as the CPU submitter.
- Final story wording: cautious causal language ("reuse timing is a plausible explanation"); protecting tenants and reducing writes treated as different objectives.

**My judgment calls:**
- 4 windows per reusable document (783 scan windows), because 2 windows gave only 372, too few for the worst cell. Documents need ≥4 full windows. Evidence strings are kept whole, with ≥20 normalized characters.
- Content rng kept separate (`loogle-content:<seed>`), so arrivals/tenants stay byte-identical to synthetic and runs stay paired.
- The canary cell was n4-shared-scan-803, following the coordinator's suggestion: one failure costs one job, not a shared stall across 6 last retries.
- Account choice per job by earliest test-only start: grp htc for the canary, class for the retries.
- The bridge design was frozen with hashes before any replay; amendments A1 (S3-FIFO) and A2 (path only) were recorded, not silent.
- Post-review reporting tie set at 1.5 pts (the gate's max error), with the original 0.5-pt table kept. `chain_invalid` relabeled; lost-before-store counted.
- I did not retry the `--submit` test after auto mode denied it; I waited for explicit user approval.

## 5. Direction changes
- **Morning:** "LooGLE as a drop-in workload" → after the 09:10 results, the user asked to pivot. V3 adaptive quotas showed no consistent advantage over equal quotas.
  - The project moved from "V3 wins" to "which cache-management mechanism protects reuse under scan/shift, and why".
  - Second-sighting admission is a baseline, S3-FIFO is a literature baseline, and the bridge replay links simulation to live runs.
- **Dropped or not pursued:**
  - a new GPU campaign;
  - node-local output;
  - the live admission pilot;
  - more v3n cells (closed 5/9, disclosed);
  - promising a winner;
  - "CPU vs GPU novelty" framing;
  - "shared LRU is an upper bound" framing;
  - cost-aware claims without a cost model.
- **Kept:** Qwen2.5-32B, the current corpus, the existing metrics (attainment@1s in [900,1200), p95 TTFT, >5-pt harm), and all prior runs (a dataset switch would be a separate study, not a discard).
- **Afternoon:** compute location changed to Sol-only. The local bridge v1 and other workers' local CPU results were reproduced on Sol, and the report now cites the Sol outputs.

## 6. Open items, blockers, risks (deadline Dec 5 23:59)
- **Open, user decisions:**
  1. The final one-line story sentence (the report session's version, or mine with the LooGLE-scan nuance: admission's protection slightly outweighs its miss there).
  2. Whether another presentation is scheduled (PRS-05); if not, the deck needs only corrections.
  3. Teammates' contributions for the contributions table.
- **Open, report session:** trim DRAFT.md to 6 pages, deck corrections, submission.
- **Optional:** PIV-03 history sizing (needs Sol CPU; not started).
- **Risks:**
  - n = 3 traces per E3-B cell. The admit2/S3-FIFO conclusions are simulation extrapolations outside the validated LRU family.
  - E3 performance runs are exploratory (COR-02 default).
  - Output-agreement correctness is NOT established.
  - v3n is incomplete (5/9).
  - The six Mooncake PNGs not used in the report were not viewed (noted in the tracker).
  - `progress.log` checksum mismatches in the Sol outputs come from lines appended after the sha step (harmless, but worth a footnote).
- **No blockers on my side.** No jobs of mine are queued or running.

## 7. Honest view
**Can claim:**
- [M] A LooGLE-derived controlled workload, paired with synthetic arrivals, completed 18/18 live runs on A100s within budget.
- [M] On both workloads, equal quotas give the best live attainment and the best simulated reuse under a scan tenant. V3 shows no consistent advantage over equal.
- [M] A chunk-level LRU replay matches live LMCache reuse within 1.48 pts on 34 runs. This makes simulated policy comparisons credible for the LRU family.
- [M] In simulation, second-sighting admission and S3-FIFO cut writes sharply. They do not recover equal-quota reuse under scan, and admission pays a structural miss on each prefix's first reuse.
- [M] Every CPU result in the report reproduces on Sol, byte-identical or within float-summation rounding.

**Cannot claim:**
- that admission or S3-FIFO improve live latency or attainment (never run live);
- that any policy is generally better (small n, two workloads, one model and cache size);
- that V3 is worse than equal (differences mostly within noise);
- output correctness under KV reuse;
- anything about v3n at N=32 beyond 5/9 cells.

**[H]:** reuse timing relative to the scan's write volume explains why isolation beats admission here. This is plausible and supported by the mechanism counts, but not tested causally.
