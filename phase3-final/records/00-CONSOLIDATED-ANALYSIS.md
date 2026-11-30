# DIS_ML (CSE 598, Team 11): consolidated progress and direction, as of 2026-11-29 17:10 MST
- **Compiled by:** the coordinator (finalize_DIS_ML) from 7 session reports in this folder, plus PROJECT-TODO.md, PROJECT-CONTEXT.md and RESEARCH-PIVOT.md.
- **Sessions asked that are not DIS_ML:** four other sessions; they wrote no report.
- **Tags:** [M] measured, [I] inferred, [H] hypothesis, [R] reported.
- **Source reports:**
  - `finalize_DIS_ML-coordinator.md`: Sol GPU runs, validation, accounting.
  - `report-session.md`: tracker owner; report draft, outline and deck.
  - `workload-b7.md`: LooGLE workload, research pivot, bridge replay, Sol re-runs.
  - `mooncake-replay-20261129-8a.md`: E3-C Mooncake replay, PIV-01 S3-FIFO.
  - `loogle-agreement.md`: E3-A output agreement, FREEZE-loogle.
  - `v3prior.md`: v3n offline replay and FREEZE-v3n.
  - `asking-questions-dis.md`: reviews, workshop feedback, FairCache advice, fact-checks.

## 1. How far along (three views)
| View | Done | Basis |
|---|---|---|
| Course deliverables, by grade weight | **about 60% delivered + report in progress** | Proposal (20% of the project grade) submitted Sep 19. Presentation (40%) given Nov 25 [R], grade unknown. Technical report (40%) due Dec 5, 23:59. |
| Phase 3 tracker (44 required rows) | **20 verified (45%)**, 7 in progress | PROJECT-TODO.md at 17:05 |
| Phase 3 by work type | Experiments **100%**, analysis **about 90%**, report text **about 55%**, team-owned items **0%** | See §4 |

- **Rough overall estimate [I]:** about 80% of the project by grade weight (60% delivered + 40% × about 55% report progress).
- **Unknowns:** presentation grade unknown; proposal grade is [R].

## 2. History: what happened, in order
| When | Milestone | Direction at that point |
|---|---|---|
| Sep 19 | Proposal "cost-aware" dynamic KV repartitioning, 2 users, 16 GB | Adaptive repartitioning with a cost check |
| Sep 27–28 | Feedback: setting not practical (2 users, 16 GB); explain the cost check; justify the 2 s target | Scale up on ASU Sol |
| Nov 10–17 | Sol feasibility; decision: GPU inference with a 128 GiB CPU-RAM LMCache tier | Qwen2.5-32B on A100-80GB + vLLM + LMCache |
| Nov 14 | Paper survey submitted | — |
| Nov 19–21 | Team PRs (adapter, policies, evidence tools); presentation-readiness milestone | Build the quota mechanism and policies |
| Nov 23 | Workshop 1; Codex picks FairCache as the target paper; advice to keep a fallback | "Reproduce FairCache + extension" (never started) |
| Nov 25 | Phase 2 presentation; deck claims V3 −19.9% median TTFT | "Adaptive V3 wins" |
| Nov 25–26 | **E1, 225 valid runs**, N=4–32, held-out seeds | Turning point: V3 ties equal on held-out seeds (13W/12L/11T); 19.9% came from the tuning seed; shared LRU wins shift/burst but collapses under scan (0/12; harms 44–88% of tenants). Original adaptive lost 9/9 to churn. |
| Nov 28 | **E2**, teammate's 9 runs (PR 9) | V3 faster before the shift, slower after (median TTFT) |
| Nov 29, 03:36–04:05 | E3 workers launched; FREEZE files written before runs; E3 submitted | Test whether E1 holds on real documents; check correctness; test a fix for V3 at N=32 |
| Nov 29, 04:51 | **E3-A agreement** done | Sequential outputs identical; concurrent near-tie divergence |
| Nov 29, 06:24–09:10 | Sol /scratch outage; E3-B 11/18, E3-D 5/9 | Recovery mode |
| Nov 29, ~11:25–12:28 | **Research pivot** proposed, revised twice, **approved** | From "does adaptive beat equal" to "isolation vs admission against scan pollution" |
| Nov 29, 12:44–14:49 | PIV-01 S3-FIFO, PIV-02 bridge replay done; E3-B finished **18/18**; all CPU work re-run on Sol | Evidence complete |
| Nov 29, 17:01–17:03 | E3-D analysis (v3n FALSIFIED on 1 seed); COR-02 decided | Evidence frozen for writing |

## 3. Direction: the arc of the research question
1. **Proposal:** a cost-aware adaptive policy will beat static partitioning.
2. **Presentation, Nov 25:** "V3 cuts median TTFT 19.9%". Withdrawn: tuning-seed artifact.
3. **E1 held-out:** equal quotas are a strong default. Adaptation (V3) shows no consistent advantage. Sharing improves averages but harms most tenants under scan. The original adaptive policy's failure is diagnosed (churn).
4. **E3:**
   - The same pattern on real-document prefixes (E3-B).
   - V3 is inert at N=32 by design. The fix (v3n) moves quotas but chases noise and did not help (E3-D, 1 seed).
   - Cached KV is output-identical when requests run sequentially (E3-A).
5. **Pivot:** the question becomes "how do you stop scan pollution: isolation (quotas) or admission/eviction in a shared pool?"
   - On real Mooncake traces, admission and S3-FIFO beat LRU slightly on hits; admission cuts modeled writes by about 99%.
   - On our own scan traces, equal quotas keep the most reuse, about 10–12 pts above every filter.
   - Admission pays a structural miss on each prefix's first reuse.

**Net effect:**
- **Before:** "our adaptive policy wins".
- **Now:** a narrower, well-evidenced systems lesson. Simple equal quotas are a strong, safe default. Judge sharing and adaptation per tenant, not on averages. Protecting tenants and reducing writes are different objectives, served by different mechanisms.
- **Consistency:** every report independently converged on this story.
- **Dropped:** "Cost-Aware" in the title; FairCache reproduction (related work only); claiming any winner.

## 4. Evidence inventory (final)
| Set | What | State | Key numbers | Path |
|---|---|---|---|---|
| E1 | 225 live runs, synthetic, N=4–32 | frozen [M] | V3 vs equal 13W/12L/11T (−0.08 pts); shared +2.4 to +4.7 on shift/burst, 0/12 scan | `rethink-20261126/` |
| E2 | teammate's 9 runs | frozen [R] | median TTFT only | `pr9-review-20261128/` |
| E3-A | output agreement, 20 prompts | complete [M] | sequential 20/20; concurrent divergence at near-ties; **correctness NOT established** | `sol-recovery-20261125/overnight-20261129/agreement-2681788/` |
| E3-B | LooGLE live, N=4, 3 policies × 2 patterns × 3 seeds | **18/18** [M] | scan: equal 22.4, shared 10.6 (0/3, 3/4 harmed), V3 23.2; shift: 54.0 / 54.6 / 51.1 | `loogle-20261129/sol/cpu-validate-20261129/out-2688288/` |
| E3-C | Mooncake CPU replay | complete, reproduced on Sol [M] | admit2 +0.29 to +1.47 pts hits, about 99% fewer modeled writes | `mooncake-replay-20261129/` |
| E3-D | v3n live, N=32 | **5/9**, closed [M] | seed 851 only: v3n −2.7 pts, 22 moves (as predicted), F2/F3 trigger | `v3-prior-20261129/sol-cpu-ana04-20261129/out-2703857/` |
| PIV-01 | S3-FIFO on Mooncake | verified [M] | best hits 6/6 (+0.35 to +2.26 vs LRU); writes only 0.4–2.5% lower | `mooncake-replay-20261129/RESULTS-PIV01.md` |
| PIV-02 | bridge replay of our traces | verified [M] | gate PASS on 34 runs (max error 1.48 pts); under scan, equal beats all filters | `loogle-20261129/workload/bridge/sol-evidence/sol-output-v2-2688331/` |

**Compute used:**
- GPU: 11.57 of 15 A100-h for the Nov 29 set.
- CPU: about 10.5 core-minutes on Sol.
- Everything reported has been reproduced on Sol, per the user rule at about 14:20.

## 5. Corrections to the individual reports (things that changed after they were written or that they did not know)
- `v3prior.md` says the live v3n results are "not analyzed". They were: ANA-04, Sol job 2703857 (frozen script; seed 851 FALSIFIED; replay fidelity exact).
- `workload-b7.md` says E3 performance runs are "exploratory (COR-02 default)". **The user decided COR-02 at about 17:03:** evidence for latency metrics only, with no output-identity claim.
- `loogle-agreement.md` says it has not seen the matrix results. E3-B is 18/18, and FREEZE-loogle H1–H5 are marked (H1 weak, H2 held, H3 scan held / shift not met, H4 held, H5 not assessed).
- `asking-questions-dis.md` lists "synthetic workload, no named dataset" as a risk. Partly addressed: E3-B uses LooGLE-derived real-document prefixes and real questions. E1 is still synthetic.
- **Two readings of the agreement result need one sentence in the report:**
  - agreement-12: batch shape alone changes outputs (cache-off concurrent vs sequential 8–10/20), so the cause is BF16 batch nondeterminism.
  - workload-b7/report: repeated cache-off runs on the same schedule match 20/20, so the cache-on differences are not run-to-run noise.
  - **Both are measured and they are consistent [I]:** outputs depend on batch shape and timing, which the cache changes. The causal test (pinned batch composition, about 0.5 A100-h) was never run. Wording: "investigated; correctness not established".

## 6. What remains before Dec 5, 23:59 (6 days; late penalty 20% per day)
**Writing (report session plus the team), highest risk:**
- DRAFT is about **7,000 words**. The limit is ≤6 body pages, 11-pt (about 3,300 words plus 3 figures and 4 tables). **It must be cut roughly in half** without losing caveats or the E1/E2/E3 separation.
- LaTeX template and compile (RPT-05), references list, figures (RPT-06: §6.5 plot paths now exist in `workload/bridge/figures-sol-v2/`).
- Exact vLLM/LMCache/CUDA/PyTorch versions and V3 constants (RPT-07). Title (RPT-09); proposed: "Multi-Tenant CPU KV-Cache Sharing: Quotas, Admission and Tenant Harm".
- Close ANA-05, ANA-06 and PIV-06 (mostly written in DRAFT already); sync or retire OUTLINE.

**Team-only items (0% done):**
- **Individual Contributions** (CON-01/02): each member writes their own row; "equal contribution" phrasing is not allowed.
- Cross-review (REV-01).
- Numbers audit (REV-02): every number in the PDF traces to an E1/E2/E3 file.
- PR 9 review (REV-03).
- Who uploads, then upload (SUB-01/02).

**User decisions still open:**
1. The final story sentence: the report session's "structural first-reuse miss" wording or workload-b7's LooGLE-scan nuance. Still unconfirmed.
2. PRS-05: is another presentation scheduled? The Nov 25 vs "Nov 30 workshop" conflict is unresolved. If none, the 25-slide deck needs corrections only.
3. Title confirmation.
4. Optional: PIV-03 (history sizing, exploratory, Sol CPU) and the 0.5 A100-h agreement follow-up. Neither is needed for the report.

**Hygiene flagged by several sessions:**
- A pre-existing `__pycache__` sits inside frozen repo copies: Sol scaling-n32 `policy/__pycache__`, and the local `sol-recovery-20261125/scaling-n32-20261126/repo/scripts/__pycache__`.
- It is harmless to results, but worth one line in the reproducibility note. Do not delete it without the user's approval.

## 7. Bottom line
- **Progress:** every experiment is done, validated, reproduced on Sol and inside budget. The analysis is essentially done. The project has gone from an unsupported headline (19.9%) to a defensible, multi-workload result set with pre-registered predictions and honest negative findings. That suits the rubric's Results (6), Analysis/insights (5) and "problems encountered" items.
- **Direction:** from "build a winning adaptive policy" to "measure when sharing, isolation and admission help or harm tenants in a CPU KV tier". The contribution is the measurement and diagnosis, not a new policy.
- **The remaining risk is writing, not research:** halving the draft, the team-written sections, and the final format check, all within 6 days.
