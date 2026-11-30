# Coordinator (finalize_DIS_ML, Claude Code): progress and history
Written 2026-11-29 about 17:07 MST (file mtime). Times from `date`, file mtimes, Sol logs or sacct, except where marked "logged stamp", which ran up to about 20 min late from 12:58 to 14:56 (correction in PROJECT-TODO at 14:38).

## 1. Role
- I ran the Sol GPU studies end-to-end: the multi-tenant KV-cache study (E1), the scaling runs, and the Nov 29 supplementary set (E3).
- My jobs: submit or receive jobs, watch them, diagnose failures, collect evidence with checksums, validate, account for GPU-hours, release GPUs, and keep the durable STATUS and tracker rows TST-01..09, COR-01/02 and the ANA inputs.
- Instructions came from the user directly and from Codex relays. From 11:25 on Nov 29, peer sessions also relayed decisions.
- Never allowed: commits, pushes, publication, merges or coursework submission.

## 2. Timeline (key points)
- **Nov 25–26: E1, 225 valid runs.** Phase 3 job 2405393; scaling-all jobs 2413187–94 at N=4/8/16; N=32 block 2413352–56.
  - Held-out: V3 vs equal 13W/12L/11T, mean −0.1 pt (a tie).
  - Shared: +2.4 to +4.7 pts on shift/burst, but 0/12 on scan, harming 44–88% of tenants. [M]
- **Nov 29, 04:05: E3 submitted** (stamp 20261129T105841Z):
  - loogle-a 2681785, loogle-b 2681786, v3n-n32 2681787, agreement 2681788;
  - account grp_jzou22, public partition.
- **04:51:** agreement job COMPLETED (E3-A).
- **06:24 onward:** Sol /scratch (BeeGFS, 90% full) degraded. 4 MB fsync writes took up to 34.9 s, which tripped the runner's 10 s telemetry guard. [M]
  - The three blocks each ended PARTIAL at 5/9: two consecutive failures abort a block.
  - Retries 2682966/67 and 2682970/71 were cancelled before producing any outcome, so they do not count as attempts.
- **08:24–09:10: fill-in.** fill-a2 2684009 gave 1 ok and 1 fail; fill-b2/fill-v2 failed on stalls and were cancelled.
  - Inventory at 09:10: E3-B 11/18, E3-D 5/9, 8.57 A100-h.
  - Final report was blocked on the user's decision.
- **12:28: user approved the RESEARCH-PIVOT.** Option (a): finish the 7 LooGLE cells unchanged, canary first, within the 15 A100-h ceiling. Also decided:
  - v3n closed at 5/9;
  - account rule (12:45): earliest start estimate, fair-share as tie-break.
- **12:58 (logged stamp):** my `--submit canary` was blocked by this session's permission settings. I did not route it through another session.
- **13:16:59: canary 2687701 started**, submitted by workload-b7 on the user's direct approval in that session. Gate passed 13:29:30; COMPLETE 13:42:47; valid.
- **14:03: 6 retries submitted** by workload-b7 on the user's decision; they ran on the class account.
  - Jobs 2687989–94, all COMPLETE by about 14:29.
- **14:32:** collected (547 + 220 files, 0 mismatches) and validated. **E3-B 18/18 valid.** 11.57 A100-h.
- **About 14:20:** user rule: all compute on Sol, including CPU analysis.
  - My local validation and endpoints at 14:32 came after that rule, before I learned of it. Disclosed.
  - Reproduced in Sol CPU job 2688288 at 14:33:55: identical results, except paths and machine-dependent CPU timing.
- **17:01: ANA-04 inputs on Sol** (job 2703857, frozen FREEZE-v3n commands). User COR-02 decision recorded.

## 3. Results produced (evidence paths under .local-work/)
- **[M] E1, 225 runs:** `sol-recovery-20261125/`, `rethink-20261126/`. V3 ≈ equal; shared wins shift/burst and loses scan with broad tenant harm.
- **[M] E3-A agreement, 20 LooGLE prompts:** `sol-recovery-20261125/overnight-20261129/agreement-2681788/`.
  - Sequential: 20/20 identical in every cache condition.
  - Concurrent: divergence at near-tie tokens (top-2 margin 0–0.25).
  - Correctness is NOT established under concurrency.
- **[M] E3-B LooGLE, 18/18 valid:**
  - Reference: `loogle-20261129/sol/cpu-validate-20261129/out-2688288/` (summary.json, endpoints.stdout.txt, VALIDATION-all.tsv).
  - After-shift att@1s:

    | Pattern | equal | shared | v3 |
    |---|---|---|---|
    | Scan | 22.4 | 10.6 (−11.8; W/L/T 0/3/0; harms 3/4 tenants) | 23.2 (+0.8; 2/0/1; harms 0/4) |
    | Shift | 54.0 | 54.6 (+0.5; 2/1/0; harms C −5.5 and D −7.2) | 51.1 (−2.9; 1/2/0) |

  - V3 decide() CPU: 6.6–7.1 ms per run, on Sol.
- **[M] E3-D v3n at N=32: 5/9 valid, closed by the user.** `v3-prior-20261129/sol-cpu-ana04-20261129/out-2703857/`.
  - The frozen command on 5 runs returns INVALID (seed 852 has no equal run).
  - Seed 851 alone (descriptive): v3n −2.7 pts vs v3 and vs equal; 22 moves (predicted 22).
  - F2 and F3 triggered; script verdict FALSIFIED. This was the pre-registered expectation.
  - Replay fidelity is exact on all 4 valid v3/v3n runs plus smoke.
- **[M] Validator:** `loogle-20261129/sol/validate_e3.py` checks status, analysis, trace hash, corpus hash, ≥95% cache pressure, evictions and GPU model (A100-SXM4-80GB).
- **[M] Accounting:** `sol-recovery-20261125/overnight-20261129/SACCT.txt` gives 11.57 A100-h over 18 job IDs, ceiling 15. CPU jobs total about 10.5 core-minutes. GPUs released.

## 4. Decisions
- **User:**
  - run E3 overnight with no cross-job dependency;
  - one infrastructure retry per cell, original attempt kept;
  - pivot approved (12:28): option (a), canary first; v3n closed at 5/9;
  - account rule (12:45);
  - canary without the submit-time probe (about 13:15);
  - automatic retries plus a softer probe rule (about 13:25);
  - all compute on Sol (about 14:20);
  - COR-02 (about 17:03): E3-B/E3-D results are evidence for latency metrics only, with no output-identity claim.
- **Mine:**
  - cancelled retries during the outage before they produced any outcome, to keep each cell's retry allowance;
  - stayed on grp_jzou22 overnight because of the earlier no-class-account instruction;
  - fixed the validator's false negative on evictions;
  - recommended the canary and a longer probe window;
  - added the GPU-model check;
  - marked the local analysis superseded once the Sol copy existed.

## 5. Direction changes
- **Overnight plan to recovery:** the /scratch outage turned the overnight plan into a recovery job.
- **No node-local output:** never approved. Results stay comparable because the I/O path is unchanged.
- **Pivot:** the focus moved from "can adaptive quotas beat equal?" (answer: no consistent advantage) to "isolation versus admission" as ways to stop scan pollution.
- **v3n stopped:** for scope and deadline reasons, not because of its result.
- **Compute location:** all compute moved to Sol, including CPU analysis.

## 6. Open items and risks before Dec 5, 23:59
- **Tracker state:** all coordinator rows are verified.
- **Report-side rows still open:**
  - ANA-05 (E3-C summary);
  - ANA-06 (fill all slots);
  - PIV-06 (framing);
  - RPT-02..09 (template, figures, versions, title, format);
  - CON-01/02 (each member's own contribution row);
  - REV-01..03;
  - SUB-01/02 (who uploads; upload).
- **Risks:**
  - The report body is ≤6 pages, so there is far more evidence than space.
  - Individual Contributions must be written by each member.
  - The Phase 2 rubric is missing locally.
  - Late penalty is 20% per day.

## 7. Honest view
- **Can claim:**
  - Equal quotas are a strong baseline: V3 showed no consistent advantage across E1, E2 and E3-B.
  - Shared LRU helps shift/burst but collapses under scan, harming most tenants. LooGLE-derived real-document prefixes reproduce this (scan −11.8 pts, 0/3).
  - Sequential cached outputs are token-identical.
  - The infrastructure is reproducible: frozen code, hashes, replay fidelity.
- **Cannot claim:**
  - output identity under concurrent cached serving;
  - answer accuracy;
  - any improvement over FairCache (not reproduced);
  - generality beyond one model at one load;
  - any v3n effect (1 complete seed);
  - live latency gains from admission (simulation only).
