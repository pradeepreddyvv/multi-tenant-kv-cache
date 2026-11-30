# Phase 3 final set (CSE 598, Team 11), 2026-11-29

Curated copy of the Phase 3 final report material, the final presentation and small evidence summaries for the multi-tenant CPU KV-cache study.

- **Title:** "Multi-Tenant CPU KV-Cache Sharing: Quotas, Admission and Tenant Harm".
- **Start here:** `records/COMPLETE-RECORD-20261129.md`, the end-to-end record of every experiment, metric, pattern, problem and Sol job.

## Layout
| Folder | Contents |
|---|---|
| `report/` | 6-page report draft (`DRAFT-6p.md`), long draft, outline, versions and constants, numbers audit (REV-02), changes and problems, related work, contributions template and draft |
| `report/figures/` | Fig. 1–3 (PDF/PNG), `figure-data.txt` and the script that built them on Sol (CPU job 2706496) |
| `deck/` | Presentation: `team11-cache-study.pptx` and its PowerPoint PDF (25 slides: 16 core + 9 appendix), the three-speaker script `team11-cache-study-script.md`, and the generator in `deck/source/`. See `deck/README.md` |
| `records/` | Progress reports, session reports, research pivot and tracker (`PROJECT-TODO.md`) |
| `evidence/e1/` | E1, the 225 valid live runs (`all-runs.json`), FREEZE plans, `endpoints.py`, selection tools, reviewer results, TPOT/joint-SLA table |
| `evidence/e2/` | E2, the teammate's 9-run study (PR 9 README and CSV); median TTFT only |
| `evidence/e3a-agreement/` | E3-A output-agreement report and analysis (Sol GPU job 2681788) |
| `evidence/e3b-loogle/` | E3-B LooGLE real-document runs, 18/18 valid (Sol CPU job 2688288), FREEZE-loogle, validator |
| `evidence/piv02-bridge/` | PIV-02 replay of our own traces: code, FREEZE, gate, predictions, diagnostics, Sol v2 output (job 2688331), figures |
| `evidence/e3c-mooncake/` | E3-C and PIV-01 Mooncake replay: code, tests, FREEZE plans, results (`outputs/`), figures |
| `evidence/e3d-v3n/` | E3-D v3n at 32 tenants (5 of 9 runs; descriptive only), FREEZE-v3n, Sol analysis (job 2703857) |
| `evidence/rpt07-versions-occupancy/` | Software versions, LRU policy and occupancy at the end of warm-up (Sol CPU job 2706134) |
| `evidence/sol-accounting/` | `SACCT.txt` for the Nov 29 GPU jobs (11.57 A100-hours) |

## Rules this set follows
- **Separate evidence sets:** E1, E2 and E3 are never pooled.
- **Simulation is labelled:** PIV-01, PIV-02 and E3-C are CPU simulation. They support no latency claims.
- **Correctness:** it is not established under concurrent cached serving (E3-A), so E3-B and E3-D count only as evidence for latency metrics.
- **Not included:**
  - engine logs, raw per-request logs, evidence tarballs, the Mooncake raw traces (public at the Mooncake repository, commit `d936855e`);
  - model files, chat transcripts and downloaded papers;
  - the course assignment text.
  - The full raw records stay outside Git.

## Redactions
For publication, this copy replaces:
- the Sol username with `<sol-user>`;
- local home paths with `~`;
- local transcript folder names with `<transcript-dir>`.

It also removes grade details and one mention of an unrelated project. Because of these changes, the following files no longer match their listed checksums. Every other file matches the original byte for byte:
- `evidence/e3b-loogle/out-2688288/env.txt`, `summary.json`;
- `evidence/e3d-v3n/out-2703857/env.txt`;
- `evidence/rpt07-versions-occupancy/out-2706134/occ.stdout.txt`, `occupancy-at-warmup.tsv` (plus two script paths listed in `INPUT-SHA256SUMS`);
- `evidence/piv02-bridge/sol-output-v2-2688331/progress.log`.

Several FREEZE plans, scripts and records also had paths redacted.

## Still open (as of 2026-11-29 21:49 MST)
- **Each member:** write and approve their own Individual Contributions row.
- **Team:** cross-review and sign off the numbers audit.
- **Report:** LaTeX compile and page check on Sol.
- **Upload:** before Dec 5, 23:59 MST.
