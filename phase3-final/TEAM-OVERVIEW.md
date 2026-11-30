# Team overview: Multi-Tenant CPU KV-Cache Sharing (CSE 598, Team 11)

A single handoff page for the team: what we studied, what we built, what we found, what is still open, and where every artifact is. Last updated 2026-11-30.

- **Team:** Venkata Pradeep Reddy Venuthurla, Akshith Reddy Ganta, Jauwaad Shams.
- **Full detail:** [`records/COMPLETE-RECORD-20261129.md`](records/COMPLETE-RECORD-20261129.md) is the end-to-end record of every experiment, metric, pattern, problem and Sol job. The report draft is [`report/DRAFT-6p.md`](report/DRAFT-6p.md), and every number is audited in [`report/REV02-numbers-audit.md`](report/REV02-numbers-audit.md).
- **Rule used everywhere:** the experiments below are separate evidence sets. Their numbers are never pooled into one table, average or win count. GPU experiments measure response times; CPU simulations count cache hits and data written only.

## 1. Problem
- **Setting:** several applications (tenants) share one LLM server. Many prompts start with the same long opening (the prefix). Saving the model's work on that prefix, the KV cache, lets later requests skip it.
- **The cache is too small:** in our setup, tenants want 256 GiB of prefixes, but the CPU cache holds 128 GiB.
- **The risk:** one tenant can fill the shared cache and slow the others down.
- **Example:** in one run, the median time to first token was 0.18 s for cache hits and 1.77 s for misses. These are two observed groups in one run, not a controlled comparison.

## 2. What we built and what we reused
| Ours | Reused |
|---|---|
| Tenant labels on cache entries | vLLM serving engine |
| Controller that sets each tenant's share | LMCache CPU KV tier (128 GiB, LRU) |
| Enforcer that removes data above a share (soft limits: data in use is removed a little later) | Qwen2.5-32B-Instruct on one A100 (ASU Sol) |
| Policies: equal quotas, shared pool (LRU), cautious adaptive V3 | CUDA, PyTorch |
| Repeatable request generator (synthetic and LooGLE prompts) | LooGLE documents, Mooncake traces |
| Test and measurement tools | |
| CPU replay simulator (LRU, equal, admit2, S3-FIFO) | |

**Scope:** we built no cost model, so we make no claim of cost-optimal allocation.

## 3. Research questions
1. When does one shared pool help, and when do equal quotas protect tenants better?
2. Can quotas that follow demand beat equal quotas on new request sequences?
3. In CPU simulation, how do scan-resistant policies trade useful cache hits against data written?

## 4. Policies in one paragraph each
- **Equal quotas:** each tenant gets 1/N of the cache.
- **Shared pool:** no per-tenant limit, LRU eviction.
- **V3 (ours, cautious adaptive):**
  - half the cache is an equal floor, so with 4 tenants each keeps 16 GiB of the 128 GiB;
  - the other half follows each tenant's averaged repeat demand, plus a small equal prior;
  - it changes shares only after 30 s and 20 requests, skips moves under 5% and moves at most 10% per step.
  - Exact settings: [`report/versions-and-constants.md`](report/versions-and-constants.md).
- **admit2 (simulation only):** stores a block only on its second request within a recent-history window. The second request still misses; a later one can hit.
- **S3-FIFO (simulation only):** "Simple, Scalable caching with three Static FIFO queues".
  - New data normally starts in a small queue, and data reused there moves to a main queue.
  - A ghost list keeps the IDs of data recently removed from the small queue; a miss whose ID is in that list goes straight to the main queue.
  - **Correction:** some earlier records say "every miss enters the small queue"; the ghost-list exception above is the accurate description.
- **The difference:** V3 decides how much space each application gets; admit2 and S3-FIFO decide which items to keep.

## 5. Experiments and results (each set reported separately)
Measure used in the GPU experiments: the **on-time share**, the share of requests after the change (minutes 15–20) whose first token arrives within 1 s. A tenant is **harmed** if its on-time share over minutes 10–20, combined across 3 request sequences, is more than 5 percentage points below its value under equal quotas. Policies were tuned on one request sequence (601) and tested on new ones.

| Set | What | Key results | Evidence |
|---|---|---|---|
| **E1** (GPU) | Synthetic prompts, 4–32 tenants, shift / burst / scan; 225 valid runs, 114 on new test sequences | **RQ1:** under shift and burst, the shared pool beat equal quotas by 2.4–4.7 percentage points. Under scan it lost all 12 matched tests (4 tenant counts × 3 sequences) and harmed 3 of 4, 7 of 8, 10 of 16 and 14 of 32 tenants; V3 harmed none under scan. **RQ2:** V3 against equal won 13, lost 12, tied 11 of 36 matched tests (4 × 3 × 3), mean −0.08 percentage points: no consistent improvement, which does not prove the two are the same. Measured: after a shift (4 tenants, first 100 s) the new busiest tenant was on time 31% with V3 vs 37% with equal; at 32 tenants V3 made no quota changes | [`evidence/e1/`](evidence/e1/), [`report/figures/`](report/figures/) |
| **E2** (GPU) | Additional 9-run demand-shift experiment, 4 tenants, median TTFT | V3 faster than equal before the shift on 3 of 3 sequences, slower after on 3 of 3 (two gaps only 2–5 ms); the new busiest tenant's share overtook the old one 177–264 s into the 300 s window | [`evidence/e2/`](evidence/e2/) |
| **E3-A** (GPU) | Output agreement: 20 LooGLE prompts, 128 tokens, 5 cache states × 3 schedules | One at a time, cached outputs matched recomputation 20 of 20. With 4 requests together, some differed, starting at near-tie tokens; repeated cache-off runs at the same schedule matched 20 of 20. Cause not tested | [`evidence/e3a-agreement/`](evidence/e3a-agreement/) |
| **E3-B** (GPU) | Real LooGLE documents and questions, controlled synthetic arrivals, 4 tenants, 18 of 18 runs valid | Scan: 22.4% on time with equal, 10.6% shared, 23.2% V3; shared lost on every sequence and harmed 3 of 4 tenants. Shift: small differences (shared +0.5, V3 −2.9 percentage points) | [`evidence/e3b-loogle/`](evidence/e3b-loogle/) |
| **E3-C** (simulation) | Released Mooncake traces, one pool, no tenant labels, 64–256 GiB | admit2 and S3-FIFO had more useful hits than LRU in all 6 cases; admit2 wrote 98.9–99.9% fewer bytes; S3-FIFO only 0.4–2.5% fewer | [`evidence/e3c-mooncake/`](evidence/e3c-mooncake/) |
| **PIV-02** (simulation) | Replay of our own E1 and E3-B traces, kept apart | The simulator matched live reuse within 1.48 percentage points (mean 0.39) on 34 shared/equal runs; admit2 and S3-FIFO are predictions not checked against live runs. Under scan, equal kept the most useful reuse (E3-B traces 31.8% vs 19.2 shared, 21.8 admit2, 22.1 S3-FIFO; E1 traces 29.0% vs 16.9, 13.5, 17.6). Measured mechanism: every hit admit2 lost against LRU was a missed first reuse | [`evidence/piv02-bridge/`](evidence/piv02-bridge/) |
| **E3-D** (GPU) | V3 variant at 32 tenants | Incomplete: 5 of 9 planned runs; the pre-set analysis needs every run, so it reports "invalid". One complete sequence is descriptive only | [`evidence/e3d-v3n/`](evidence/e3d-v3n/) |

Supporting evidence: software versions and cache fill ([`evidence/rpt07-versions-occupancy/`](evidence/rpt07-versions-occupancy/)); GPU accounting, 11.57 A100-hours for the Nov 29 jobs ([`evidence/sol-accounting/`](evidence/sol-accounting/)).

**Bottom line:** within one model and one load level, equal shares worked well in the conditions we tested. Sharing helped averages but harmed many tenants under scan. V3 showed no consistent gain. In simulation, admission cut data written but kept less useful reuse than equal quotas on our scan traces.

## 6. Current limitations
- **Scope:** one model, one load level, and tenants that reuse data alike.
- **Simulation:** admission and S3-FIFO ran only in simulation, which measures hits and data written, not response times.
- **Concurrency:** correctness under concurrent cached serving is not established, because the cause of the output differences is unknown. There is no answer-accuracy metric.
- **Other limits:**
  - E3-D is incomplete;
  - the simple model of possible gain (0.50 vs about 0.667) is a model, not a measurement;
  - related work (FairCache) was not reproduced.

## 7. Phase III research plans
- why sharing hurts under scan (whether one-time data pushes out data that other tenants reuse);
- whether V3 reacts too slowly, and whether its thresholds are set well;
- what causes the concurrent-output differences;
- **if time permits:**
  - test admission live, after a concurrency correctness check;
  - try workloads where tenants reuse data unevenly.

## 8. Presentation and rehearsal
- **Course talk (12-minute talk + 3-minute Q&A):** [`deck/team11-cache-study-12min.pptx`](deck/team11-cache-study-12min.pptx), PDF and script (938 spoken words). Notes match the script on all 24 slides.
- **About 14-minute rehearsal version:** [`deck/practice/team11-cache-study-14min-practice.pptx`](deck/practice/team11-cache-study-14min-practice.pptx), PDF and script (1,510 spoken words). Notes match this script on all 24 slides, and Phase III appears only on the conclusion slide.
  - Its timing is an estimate (about 108 spoken words per minute from a timed practice run).
- **Also available:**
  - a 13-minute practice script;
  - the team study guide (older 23-slide numbering);
  - the earlier 25-slide deck.
  - See [`deck/README.md`](deck/README.md).
- **Speakers:** Pradeep slides 1–5, Akshith 6–9, Jauwaad 10–13 (a proposed split).

## 9. Status (not complete)
- **Each member:** write and approve their own contribution statement ([`report/contributions-template.md`](report/contributions-template.md); a balanced draft is in [`report/contributions-DRAFT-balanced.md`](report/contributions-DRAFT-balanced.md)).
- **Team:** cross-review the report and sign off the numbers audit.
- **Report:** LaTeX build and 6-page check.
- **Submission:** before Dec 5, 23:59 MST.
- **Rehearsal:** time the talk with a stopwatch, and confirm the speaker split.
- **References:** verify the S3-FIFO and FairCache author lists.

## 10. Artifact map
| Folder | Contents |
|---|---|
| [`records/`](records/) | End-to-end record, progress reports, research pivot, tracker (`PROJECT-TODO.md`) |
| [`report/`](report/) | 6-page draft, long draft, outline, versions and constants, numbers audit, related work, changes and problems, figures |
| [`deck/`](deck/) | Decks, scripts, practice set, team guide, generators |
| [`evidence/`](evidence/) | Small evidence summaries for E1, E2, E3-A, E3-B, E3-C, PIV-02, E3-D, versions and accounting |

**Not in Git:**
- raw engine and per-request logs, evidence tarballs, the Mooncake raw traces (public at the Mooncake repository) and model files;
- practice recordings and transcripts, chat logs, downloaded papers, the course assignment text and private QA notes.

Redactions applied to this copy are listed in [`README.md`](README.md).
