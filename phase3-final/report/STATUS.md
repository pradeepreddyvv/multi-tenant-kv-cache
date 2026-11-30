# STATUS: report workstream (Nov 29, 2026; updated for ADDENDUM-3)

## What I did
- Read SHARED-BRIEF, PROMPT-report, ADDENDUM-1/2/3, the team plan `overnight-plan-20261129/overnight-test-plan.md`, the Phase 3 assignment (all), workshop-context, HANDOFF, the three FREEZE files, second-reviewer results, GEMINI-CONTEXT, summary-and-handoff 01–06, and the teammate PR 9 review copy.
- ADDENDUM-1: framing sentence; "LooGLE-derived controlled workload"; FairCache datasets unconfirmed; shared = same stack with `enforce` off.
- ADDENDUM-3: the outline now keeps **three evidence sets separate** everywhere: E1 = original 225 runs; E2 = teammate's 9 runs (seeds 811/823/839); E3 = tonight's supplementary tests (A agreement, B LooGLE 18 runs, C Mooncake trace replay, CPU simulation only). The teammate's concurrent warm-cache token difference is stated as a correctness limitation in §6.1 and §3.3 until E3-A resolves it. Added slots for E3-C, rewrote the metric list to match the team plan, and added v3n and live admission as future work only.
- Checked citations against each paper's own arXiv page (through fetch agents). Each paper is marked with whether its venue was confirmed.

## Files (all in this folder)
- `OUTLINE.md`: rewritten. It has the evidence-set table, a page budget that adds up to 6.00, the rubric and checklist mapping, where each figure and table goes, `[PENDING-E3A/B/C]` placeholders, and the open team decisions.
- `related-work.md`: ~430-word draft, compact table, full verified comparison table, reference list. Adds a Mooncake-trace sentence and notes that admission is tested only in simulation.
- `changes-and-problems.md`: "What changed" (now includes E2, E3-C and what is deliberately out of scope) and "Problems" (concurrent divergence as an open limitation; seed collisions resolved). The short version for §3.3 is updated.
- `contributions-template.md`: unchanged. It has TODO(team) placeholders only.
- `STATUS.md`: this file.

## Checks run (all read-only)
- `all-runs.json` (E1): 225 runs, all valid with 0 problems and 0 errors. V3 vs equal on held-out seeds: **13 W / 12 L / 11 T, mean −0.08 pts**. Shared vs equal under scan: **0 of 12 wins**. No 8xx seeds are in this file.
- `pressure-results.csv` (E2): 90 rows, which includes 18 ALL rows. Its aggregate medians match the PR 9 README table. V3 minus equal median TTFT: **before the shift** −44 / −118 / −89 ms; **after the shift** +267 / +2 / +5 ms. Tenant D after the shift under V3: +970 / +449 / +683 ms, from only 27–28 requests per run. E2 has **no att@1s**, so it cannot be merged with E1.
- `endpoints.py` uses nearest-rank p95. `scripts/live_adaptive.py:130` turns quota enforcement off for shared, and line 158 is the 10 s telemetry-gap check.

## Citation status
- Venue confirmed: vLLM (SOSP 2023), CacheBlend (EuroSys 2025), S3-FIFO (SOSP 2023).
- Venue not confirmed: SGLang, VTC, Preble, CachedAttention, Mooncake, LooGLE, and TinyLFU's journal version. DLPM and LMCache show no venue.
- FairCache: the IEEE page refused automated access. Its journal details come only from the Nov 23 team notes. Its README doesn't name datasets or baselines.

## Open issues
1. ~~Seed collision~~ **Resolved by the coordinator:** 801–803 are unused; 811/823/839 must never be reused; 851–853 are reserved for any future v3n live test.
2. Concurrent output divergence is an open correctness limitation until E3-A reports.
3. I didn't find the Phase 1 proposal on this machine. "What changed" is based on the Nov 23 handoff and the Phase 2 deck.
4. Exact vLLM / LMCache / CUDA / PyTorch versions are still unknown. They are in the `evidence-*.tar.gz` run logs.
5. Shared-pool eviction is believed to be LRU. This needs confirming in the LMCache version used.
6. The feasibility run reached 99% occupancy at ~727 s, after the 600 s warm-up. Check occupancy at 600 s in E1, and in the E3-B pilot.
7. The exact V3 constants for the algorithm box are still to be copied from `policy/candidates.py`.
8. The Mooncake trace field description comes from the team plan. I haven't checked it against the trace README myself.
9. E2 B-quota crossover times (264/177/235 s) and the sequential-match result come from the README only. They are not in the CSV.

## What the coordinator must do next
1. When each E3 part finishes and passes its gate, fill its `[PENDING-E3A/B/C]` slots in `OUTLINE.md` (§1, §5, §6.1, §6.5, §6.6, §7) and the clause marked "update this clause" in `changes-and-problems.md`. If a part fails its gate, use the one-sentence fallback described in the outline.
2. Ask the team to decide the 7 open items at the end of `OUTLINE.md` and to fill in `contributions-template.md`.
3. Before submission, check the unconfirmed venues by hand and look at the FairCache IEEE page in a browser.
