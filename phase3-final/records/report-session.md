# Progress report: report session (CSE 598 Team 11, DIS_ML)

- **Written:** 2026-11-29 17:08 MST, by the report session at the user's request (relayed by the coordinator `finalize_DIS_ML`).
- **Time sources:** `date`, file mtimes and the change log in `PROJECT-TODO.md`. Times before 11:00 come from mtimes and the tracker log.
- **Paths:** relative to `~/Documents/ChatGPT/DIS_ML_Main/.local-work/`.
- **Tags:**
  - **[M]** measured, checked by this session against the evidence file;
  - **[R]** reported by another session or teammate, not re-checked;
  - **[I]** inferred;
  - **[H]** hypothesis.

## 1. Role
- **Assignment:**
  - The launch prompt `loogle-20261129/launch/PROMPT-report.md` (mtime 03:36) and `SHARED-BRIEF.md` assigned the report workstream.
  - It asked for OUTLINE, related work, changes-and-problems, a contributions template and STATUS in `report-20261129/`.
  - The sentences had to be plain enough for three beginner teammates to explain, with every unverified item marked.
- **Additions:**
  - The coordinator added ADDENDUM-1/2/3: the "LooGLE-derived controlled workload" naming, FairCache as related work only, and evidence sets E1/E2/E3 kept separate.
  - The user then made this session the **sole writer** of the canonical tracker `PROJECT-TODO.md` and of `PROJECT-CONTEXT.md`.
  - After the pivot was approved (12:28), the user's relayed direction added the full report draft and the revised presentation.
- **Constraints followed:**
  - Write only in my folder and the tracker.
  - No Sol submission (the coordinator owns Sol), no git, no publishing.
  - Downloaded data read with `python3 -I`.
  - Never invent numbers; tag every claim.

## 2. Timeline (2026-11-29, MST)
| Time | Event |
|---|---|
| 03:36 | Launch prompt read; brief, addenda, FREEZE files, HANDOFF and the Phase 3 assignment read |
| 03:45–04:05 | `OUTLINE.md`, `related-work.md` (citations checked against arXiv pages), `changes-and-problems.md`, `contributions-template.md`, `STATUS.md` written |
| ~04:04 | `PROJECT-TODO.md` + `PROJECT-CONTEXT.md` created (user request). Rows: pending / in-progress / verified. "Verified" only with an evidence path |
| 04:00–04:01 | TST-01/02 checked once with `squeue` (4 jobs pending) |
| 04:05 | User corrections applied: RPT-04 attribution (Jia Zou = two-user/16 GB comment; cost check = anonymous peers), absolute paths, TST-03 split into 03a/03b |
| 04:07 | Coordinator identified as `finalize_DIS_ML` and told about the canonical files |
| ~06:24–09:10 | (Coordinator) Sol /scratch outage stopped E3-B at 10–11/18 and E3-D at 5/9 [R, later verified via VALIDATION-all.tsv] |
| 11:25–12:02 | `RESEARCH-PIVOT.md` (workload-b7) linked as section PIV; rev 1 and rev 2 tracked; claim wording copied into OUTLINE |
| 12:28 | **User approved the pivot** (relayed by workload-b7): S3-FIFO, bridge replay, analysis, report, presentation; PIV-03 optional; v3n closed at 5/9; E3-B rerun ≤ 15 A100-h |
| 12:35 | Checked workload-b7's tracker edits against my copy; TST-05 → verified (closed at 5/9, failures listed) |
| 12:37 | `DRAFT.md` written (all result-independent sections) |
| 12:44–12:54 | PIV-01 and PIV-02 verified (hashes, freeze-before-run order, recomputed means). Independent bridge review applied. Mechanism wording changed (see §5) |
| 12:48–12:54 | Draft revised deck built (25 slides), validated, rendered via Keynote, layout fixed |
| ~13:00 | Answered the user's "what all did you test?" |
| 14:35–14:38 | E3-B complete (18/18): verified Sol job 2688288 outputs; Table 4 + prediction marking written; deck slides 15/17 updated; ANA-03 → verified. Coordinator timestamps found to run ahead of the clock (coordinator later corrected) |
| 14:39–14:49 | Sol reproductions verified: bridge v1 (2688286), bridge v2 with 18 E3-B runs (2688331, gate on 34 runs), Mooncake/S3-FIFO (2688332). Table 5 + slide 13 updated to v2 |
| 17:03 | ANA-04 (E3-D) verified from Sol job 2703857. COR-02 user decision applied (E3-B/E3-D = evidence for latency metrics only) |
| 17:08 | This report |

## 3. Results produced or verified (evidence paths)
**E1, original study (225 valid runs, 4–32 tenants, synthetic prefixes)** [M, verified earlier from `rethink-20261126/all-runs.json` and the frozen repo]
- V3 vs equal, held-out: 13 wins / 12 losses / 11 ties. The deck's 19.9% gain came from the selection seed 601 and is withdrawn.
- Shared vs equal: +2.4 to +4.7 points on shift/burst, but lost all 12 scan comparisons and harmed 44–88% of tenants under scan.
- The original adaptive policy lost everywhere because of churn: 205 moves, 351 vs 207 GiB evicted.

**E2, teammate's 9 runs (seeds 811/823/839)** [R]
- Median TTFT only. CSV aggregates match the README; raw logs were not in the PR.

**E3-A, output agreement** [M; `sol-recovery-20261125/overnight-20261129/agreement-2681788/agreement-2681788/analysis.txt`]
- Sequential: 20/20 in every cache condition.
- Concurrent fixed group: cold and evicted 20/20, warm 8/20, re-warm 6/20.
- Staggered: cold, warm and evicted 7/20, re-warm 6/20.
- Cache-off repeats: 20/20. But cache-off concurrent vs sequential: 10/20 (group) and 8/20 (staggered).
- First differences fall at near-tie tokens.
- **Correctness NOT established.**

**E3-B, LooGLE-derived live runs** [M; `loogle-20261129/sol/cpu-validate-20261129/out-2688288/summary.json`, hashes checked]
- 18/18 valid. Table 4 is in `report-20261129/DRAFT.md` §6.4.
- Scan: equal 22.4, shared 10.6 (−11.8, 0/3 wins, 3/4 harmed), V3 23.2 (+0.8).
- Shift: equal 54.0, shared 54.6 (+0.5, 2/3 wins, 2/4 harmed), V3 51.1 (−2.9, 1/2).
- Predictions (`loogle-20261129/agreement/FREEZE-loogle.md` §8):
  - H1 held weakly;
  - H2 held;
  - H3 held on scan and missed on shift (−2.9, outside ±2; falsifier not met);
  - H4 held;
  - H5 not assessed.

**E3-C, Mooncake CPU replay** [M; `mooncake-replay-20261129/RESULTS.md`]
- admit2 gave +0.3 to +1.5 points of useful hits with about 99% fewer writes. Reproduced on Sol (job 2688332; all counts identical, timing fields excluded).

**E3-D, v3n at 32 tenants** [M; `v3-prior-20261129/sol-cpu-ana04-20261129/out-2703857/`]
- 5/9 valid. The frozen analysis returns INVALID (seed 852 has no valid equal run), so there is no pre-registered result.
- Seed 851, descriptive only: v3n −2.7 points vs V3 and equal; 22 moves, as predicted. F2 and F3 trigger, near noise at 1 seed.

**PIV-01, S3-FIFO on Mooncake** [M; `mooncake-replay-20261129/RESULTS-PIV01.md`]
- Best useful hits in 6/6 pairs: +0.35 to +2.26 vs LRU.
- Writes only 0.4–2.5% below LRU.
- The algorithm was second-read against the paper, the artifact and libCacheSim.

**PIV-02, bridge replay of our own traces** [M; `loogle-20261129/workload/bridge/sol-evidence/sol-output-v2-2688331/`]
- Gate PASS on 34 runs: max error 1.48 points (threshold 3), mean 0.385. Valid for LRU-family policies only; admit2 and S3-FIFO extrapolate.
- Under scan, equal kept the most reuse on every trace, about 10–15 points above admit2 and S3-FIFO.
- admit2 writes 45–88% less than shared.
- Mechanism [M diagnostics, I interpretation]:
  - Every hit admission lost was a structural second-sighting miss.
  - None were lost to the ghost history being too small.

**Report artifacts**
- `report-20261129/DRAFT.md`, `OUTLINE.md`, `changes-and-problems.md`, `related-work.md`.
- `report-20261129/deck/team11-revised-deck-DRAFT.pptx` + `.pdf`: validate.py PASS; rendered and checked.

## 4. Decisions
**User decisions (source in the tracker or OVERNIGHT-STATUS):**
- One canonical tracker; gaps stay visible.
- RPT-04 attribution, path base and TST-03 split (04:05).
- Pivot approved, 12:28. Priorities: S3-FIFO, bridge, analysis, report, presentation. PIV-03 optional.
- v3n: no more spending; disclose 5/9.
- E3-B: rerun the 7 cells, canary first, ceiling 15 A100-h. Final cost 11.57 A100-h [R].
- Story ending confirmed, RQ1–RQ3 final, presentation update to start now.
- All compute on Sol (afternoon).
- COR-02 (17:03): E3-B/E3-D count as evidence for latency metrics only; no output-identity claims.

**My judgment calls:**
- Kept E1/E2/E3 in separate tables, averages and win counts. Reason: different seeds, metrics and workloads; mixing them would inflate counts.
- Treated peer messages as reports until I checked the files myself. This caught:
  - my own earlier wrong statement that concurrent runs agreed 20/20 (corrected to the user);
  - the coordinator's future timestamps;
  - the shared-on-shift harm missing from the coordinator's summary;
  - a stale "2 traces / 7 pending" deck subtitle;
  - one overstated claim: admit2's −2.7 on LooGLE shift rests on one trace.
- Replaced the user-confirmed story sentence "Reuse timing is a plausible explanation…" with "admission's guaranteed miss on each prefix's first reuse accounts for this difference". Reason: the reviewed diagnostics measured that mechanism and contradict the history-length explanation. Marked "user to confirm"; **still unconfirmed**.
- Marked H3 on shift as "not met, not falsified" rather than "held". Reason: the frozen band is ±2 points and the result was −2.9.
- Reported E3-D as descriptive only. Reason: the frozen command returned INVALID.
- Dropped "Cost-Aware" from the deck and report title. Reason: no calibrated cost model exists (PIV-04 not done).

## 5. Direction changes
1. **FairCache: reproduction target → related work.** It was never installed. Equal quotas became the baseline.
2. **V3 19.9% headline → withdrawn.** It came from the selection seed; held-out it ties equal.
3. **Research questions (pivot, 12:28):**
   - Old: is V3 better?
   - Now: RQ1, when does sharing help and when do equal quotas protect tenants better? RQ2, can adaptive quotas improve on equal? RQ3, how do scan-resistant policies trade useful reuse against cache writes?
4. **Admission framing:**
   - Before: "admission fixes scan pollution", based on Mooncake.
   - After: on our own scan traces, equal quotas beat both filters. Protecting tenants and reducing writes are different objectives.
5. **Mechanism wording:**
   - Before: "reuse gap longer than the filter's history".
   - After: "structural second-sighting miss", per the independent review and diagnostics.
6. **Output agreement:**
   - Before: "explained".
   - After: "investigated; correctness not established".
7. **All compute moved to Sol.** Local analyses were reproduced there and the local copies superseded.

**Dropped or deferred:** v3n completion, live admission hook (plan only, PIV-05), admission-history sweep (PIV-03, optional), cost model (PIV-04), load sweep, FairCache run.

## 6. Open items, blockers and risks (deadline Dec 5 2026, 23:59; 6 body pages, 11-pt)
**Owned by the report session:**
- DRAFT is about 6,650 words (abstract through §8). The target is about 3,300 words plus 3 figures and 4 tables. **Must cut roughly in half** (RPT-08).
- DRAFT §6.5 still has a "[PENDING: plot paths]" tag. The Sol v2 figures now exist (`loogle-20261129/workload/bridge/figures-sol-v2/fig-bridge-reuse.png`, `fig-bridge-writes.png`). Fill it next turn; not done here because this task allows only this file.
- OUTLINE is behind DRAFT:
  - its §6 headings use the pre-pivot RQ numbering;
  - lines 67–68 keep stale [PENDING-E3C/E3A] figure tags.
  - DRAFT is the current source; sync OUTLINE or mark it superseded.
- Tracker rows ANA-05, ANA-06 and PIV-06 are still marked pending, although most of their content is now in DRAFT. Re-check and close them with evidence.

**Waiting on the user:**
- Confirm the revised story sentence (§4).
- PRS-05: confirm whether any further presentation is scheduled. The Nov 25 vs "November 30 workshop" date conflict is unresolved.

**Waiting on the team:**
- LaTeX template and draft compile (RPT-05).
- Title (RPT-09).
- Versions of vLLM/LMCache/CUDA/PyTorch and the exact V3 constants (RPT-07).
- Individual contributions (CON-01/02; §9 is empty).
- Cross-review (REV-01).
- Numbers audit (REV-02).
- PR 9 review (REV-03).
- Who uploads (SUB-01/02).

**Risks:**
- Page budget: cutting may drop needed caveats; the evidence-set separation must survive.
- Single model and single load level; tenant count confounded with skew.
- Admission and S3-FIFO results are simulation only and extrapolate the validated model.
- 3 seeds per E3-B cell; shift differences sit inside the seed spread (equal alone 50.0–61.1).
- Sol copy of the frozen repo has a `policy/__pycache__` folder from earlier GPU runs (preservation note) [R, test log].

## 7. Report, outline and deck state
| DRAFT section | State | Rubric item (points) |
|---|---|---|
| Abstract | draft, all numbers filled; over length | Writing (2) |
| 1 Introduction, RQs | draft | Problem/RQs (4) |
| 2 Background + related work | draft; `related-work.md` citations checked on arXiv pages, some venues unconfirmed | Related work (3) |
| 3 Problem, challenges, problems encountered | draft (includes "problems encountered and how resolved") | Challenges (3) |
| 4 Method and system design | draft; versions and V3 constants missing (RPT-07); "ours vs reused" split present | Method/design (7), Implementation (3) |
| 5 Methodology | draft; evidence-set table; dataset facts filled | Setup/data/baselines (4) |
| 6.1–6.5 Results | draft, all numbers filled from verified files; Fig 4a/4b paths to add | Results (6) |
| 7 Findings (Observation → Explanation → Insight) | draft, 7 findings | Analysis/insights (5) |
| 8 Conclusions + future work | draft; story sentence awaits user | Conclusions (2) |
| 9 Individual Contributions | **missing** (team) | Contributions (1) |
| References | **missing** as a list; sources named in `related-work.md` | — |

- **Required extras** (assignment): problems encountered and how resolved (§3.3, present); our components vs reused (§4, present); Observation/Explanation/Insight (§7, present); "Individual Contributions" with actual work and no "equal contribution" (missing).
- **OUTLINE:** complete as a plan; behind DRAFT on RQ numbering (see §6).
- **Deck** (`report-20261129/deck/team11-revised-deck-DRAFT.pptx`, 25 slides): **draft**.
  - New or changed: 1 title, 3 RQs, 11 RQ2 held-out, 12 RQ1 harm chart, 13 RQ3 figure (Sol v2), 14 agreement limitation, 15 supplementary status (LooGLE 18/18), 16 why, 17 conclusion, 19 limits, 24 appendix label.
  - Speaker notes rewritten on the changed slides.
  - Still needed: team review in PowerPoint (rendered only in Keynote); title confirmation; story-sentence confirmation.

## 8. Honest view: what the project can and cannot claim now
**Can claim (measured, held-out, for this model, load and workload):**
- Per-tenant quotas on vLLM + LMCache work.
- A shared CPU KV pool helps on average when demand shifts. It collapses under one-time scan traffic and harms most tenants. This replicated with real-document prompts (E3-B).
- The cautious adaptive policy (V3) showed no consistent advantage over equal quotas. The development-seed gain did not replicate.
- In CPU simulation:
  - second-sighting admission cuts cache writes sharply;
  - on recorded Mooncake traffic, admission and S3-FIFO slightly improve useful hits;
  - on our own scan traces (simulator validated for LRU-family policies), equal quotas keep more reuse than either filter.

**Cannot claim:**
- Any latency benefit from admission or S3-FIFO: they never ran live.
- Output correctness under concurrent cached serving.
- Answer accuracy.
- Generality across models, loads or skewed-reuse workloads, where FairCache argues static quotas lose.
- Any v3n result.
- Anything "cost-aware".

**Overall:** the project has moved from "our adaptive policy wins" to a better-supported, narrower result: equal quotas are a strong simple default, and sharing or adaptation must be judged per tenant, not on averages. The evidence is in good shape. The remaining risk is writing: cutting to 6 pages without losing the caveats, and finishing the team-owned sections in time.
