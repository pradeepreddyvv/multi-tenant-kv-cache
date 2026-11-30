# DIS_ML (CSE 598, Team 11): progress, results and pending items
- **As of:** 2026-11-29 18:55 MST, from `date`.
- **Compiled by:** the coordinator (finalize_DIS_ML).
- **Sources:**
  - `PROJECT-TODO.md`, read at 18:54;
  - `00-CONSOLIDATED-ANALYSIS.md` (17:10);
  - the evidence folders listed in §3;
  - messages from the report, workload-b7, asking-questions and mooncake sessions this evening.
- **Tags:**
  - [M] measured;
  - [S] CPU simulation;
  - [I] inferred.

## 1. Progress in one view
| Area | Status |
|---|---|
| Experiments (GPU and CPU) | **100% done.** All validated, checksummed and reproduced on Sol |
| Analysis | **Done.** ANA-01..06 verified |
| Report text | 6-page version `DRAFT-6p.md` ready at 18:52. About 3,500 words, about 200 over target; the long version is kept |
| Report figures, versions, LaTeX | In progress (figures and versions jobs running on Sol); LaTeX not started |
| Presentation | 25-slide revised draft exists; corrections listed in §4.3 |
| Team-only items | 0% (contributions, cross-review, upload) |
| Tracker (47 rows) | **27 verified**, 1 done pending team review, 1 not applicable, 4 in progress, 14 pending |
| Overall, by grade weight [I] | **About 85%.** Proposal and presentation are delivered (60% of the project grade); the report (40%) is about 65% done |

**Compute used:**
- GPU: 11.57 of the 15 A100-hour ceiling for the Nov 29 set. All GPUs are released.
- CPU: about 10.5 core-minutes on Sol before tonight, plus tonight's two small CPU jobs. No GPU is in use now.

## 2. History (short)
| Date | What happened |
|---|---|
| Sep 19 | Proposal: cost-aware adaptive cache partitioning |
| Nov 10–21 | Moved to ASU Sol: Qwen2.5-32B on an A100-80GB, vLLM, and a 128 GiB LMCache CPU tier. Team built the quota mechanism and policies |
| Nov 25 | Presentation. It claimed V3 cut median TTFT by 19.9%; this was later shown to be a tuning-seed artifact |
| Nov 25–26 | E1, 225 live runs: on held-out seeds V3 ties with equal quotas, and a shared pool collapses under scan |
| Nov 28 | E2: a teammate's 9 runs |
| Nov 29 | E3 supplementary set, a Sol storage outage, recovery, research pivot (isolation vs admission), all evidence completed |
| Nov 29 evening | Report cut to 6 pages; figures, versions and citations being finalized |

## 3. Results so far
### 3.1 E1: original live study (225 valid runs, 4–32 tenants, held-out seeds) [M]
- **V3 vs equal quotas:** 13 wins / 12 losses / 11 ties. Mean −0.08 points, which is a tie.
- **Shared pool:**
  - shift and burst: +2.4 to +4.7 points over equal at every size;
  - scan: lost all 12 comparisons, and harmed 3/4, 7/8, 10/16 and 14/32 tenants.
- **Original adaptive policy:** lost because of churn: 205 quota changes, 351 vs 207 GiB evicted, only 74–76 of 128 GiB stored. These numbers come from a summary file; the audit is checking the primary file.
- **The presentation's 19.9% claim:** it came from the seed used to tune the rule and did not replicate.

### 3.2 E2: teammate's 9 runs [M, reported separately]
- Median TTFT, V3 minus equal: −44 / −118 / −89 ms before the shift, +267 / +2 / +5 ms after it.
- Tenant D after the shift: +970 / +449 / +683 ms.

### 3.3 E3-A: output agreement (20 LooGLE prompts, 128 greedy tokens) [M]
- **One request at a time:** cached outputs are token-identical to recomputation, 20/20 in every condition.
- **Concurrent requests:** outputs diverge at near-tie tokens.
- **Conclusion:** correctness under concurrency is not established. Agreement is not answer accuracy.

### 3.4 E3-B: real-document (LooGLE) live runs, 18/18 valid [M]
After-shift attainment at 1 s:

| Pattern | equal | shared | V3 |
|---|---|---|---|
| Scan | 22.4 | 10.6 (−11.8; 0/3; 3 of 4 tenants harmed) | 23.2 (+0.8) |
| Shift | 54.0 | 54.6 (+0.5; tenants C −5.5, D −7.2) | 51.1 (−2.9) |

E3-B reproduces E1's pattern with real document text.

### 3.5 E3-C and PIV-01: Mooncake trace replay [S]
- **Second-sighting admission vs LRU:** +0.29 to +1.47 points in hit rate, with about 99% fewer modeled writes.
- **S3-FIFO:** best hit rate in 6 of 6 cases, +0.35 to +2.26 points over LRU, but only 0.4–2.5% fewer writes.

### 3.6 PIV-02: replay of our own traces (bridge) [S]
- **Simulator check:** within 1.48 points of live reuse over 34 runs.
- **Under scan:** equal quotas keep the most reuse, about 10–12 points above every filter.
- **Why the filters fall behind:** admission misses each prefix's first reuse.
- **Writes are not latency:** fewer writes does not mean faster responses.

### 3.7 E3-D: v3n at 32 tenants, 5 of 9 runs; stopped by the user [M]
- **Frozen script verdict:** INVALID, because seed 852 is incomplete.
- **Seed 851 only (descriptive):**
  - v3n is −2.7 points vs V3 and vs equal;
  - it made 22 quota moves, as predicted;
  - falsifiers F2 and F3 triggered.
- No conclusion is drawn.

### 3.8 Software and settings (RPT-07, partial) [M]
- **Software:** vLLM `0.19.2rc1.dev212+g8cd174fa3`; LMCache `0.4.4-g6fbec463e`.
- **Shared-pool eviction:** LRU (`cache_policy: 'LRU'`).
- **V3 code:** E1 and E3-B use byte-identical V3 code (`policy/candidates.py`, SHA256 `2fc2e96e…`).
- **V3 constants:**
  - decisions at most every 30 s, and only after at least 20 arrivals;
  - demand = 0.3 × new reuse rate + 0.7 × old;
  - half the cache is an equal floor;
  - prior of +0.05 arrivals/s per tenant;
  - skip a change if under 5% would move; move at most 10% per step;
  - unit = 1 GiB.
- **Still to come from Sol job 2706134:** PyTorch, CUDA and cuDNN versions, plus cache occupancy at 600 s.

### 3.9 What we can and cannot claim
- **Can claim:**
  - Equal quotas are a strong, safe default.
  - Adaptation (V3) showed no consistent gain.
  - Sharing helps averages but harms most tenants under scan, also on real documents.
  - Protecting tenants and reducing writes are different goals.
- **Cannot claim:**
  - output identity under concurrency;
  - answer accuracy;
  - any gain over FairCache (not reproduced);
  - generality beyond one model at one load;
  - any v3n effect;
  - live latency gains from admission (simulation only).

## 4. Pending items
### 4.1 Running now
| Item | Who | State |
|---|---|---|
| RPT-06 figures | workload-b7 | Sol CPU job 2706214, running |
| RPT-07 versions and occupancy | coordinator | Sol CPU job 2706134, running; then `versions-and-constants.md` |
| REV-02 numbers audit (first pass) | coordinator (background check) | Running on `DRAFT-6p.md`; output `REV02-numbers-audit.md` |

### 4.2 Report, next steps
- **Merge into the drafts (report session):**
  - `related-work-venues.md`: 6 of 7 venues confirmed; Preble ICLR'25 needs a browser check;
  - the figures and the versions file, when they arrive.
- **Length:** cut about 200 more words.
- **RPT-05:** LaTeX template and compile, which must run on Sol in a Slurm job.
- **RPT-08:** final check of ≤6 body pages at 11-pt.
- **Fig. 1:** the architecture diagram still has to be drawn.

### 4.3 Presentation (PRS-01..04 in progress; PRS-05 open)
Deck: `report-20261129/deck/team11-revised-deck-DRAFT.pptx`. Fixes found:
- **Slide 1:** remove "Title proposed; team to confirm" once the title is decided.
- **Slide 15:** add the E3-D seed-851 result, labeled descriptive and 1 seed.
- **Slides 9 and 10:** "205" vs "204" share changes. Check which is right; the audit is checking.
- **Slide 12:** the footer "No rule is harmless" conflicts with the chart, which shows V3 harmed 0 tenants. Reword it.
- **Slide 19:** add the software versions.

### 4.4 Waiting on the user
1. **PRS-05:** is another presentation scheduled (date and length), or does the deck just need to be correct?
2. **RPT-09:** confirm the title, "Multi-Tenant CPU KV-Cache Sharing: Quotas, Admission and Tenant Harm".
3. **Story sentence:** choose between the two wordings marked [USER CHOOSES] in the drafts.
4. **PIV-03:** run the optional history-size sweep (CPU, ready, on hold in the mooncake session) or skip it.
5. **Optional:** a 0.5 A100-hour agreement follow-up. It is not needed for the report and has not been approved.

### 4.5 Waiting on the team (agents cannot do these)
- **CON-01/02:** each member writes and approves their own Individual Contributions row.
- **REV-01:** cross-review by section.
- **REV-02:** final numbers audit sign-off.
- **REV-03:** review of PR 9.
- **SUB-01/02:** decide who uploads, then upload the PDF to Canvas **before Dec 5, 23:59 MST** (late penalty 20% per day).

### 4.6 Hygiene
- Pre-existing `__pycache__` folders sit inside frozen repo copies.
- They are harmless, but worth one line in the reproducibility note.
- Do not delete them without the user's approval.

## 5. Suggested timeline
| By | Step |
|---|---|
| Nov 30 | User decisions (§4.4). Merge figures, versions and venues. Fix the numbers audit findings. Deck fixes |
| Dec 1 | LaTeX compile on Sol; page check. Each member's contribution row |
| Dec 2–3 | Team cross-review and final numbers sign-off |
| Dec 4 | Final PDF, choose the uploader, upload (one day of margin) |
