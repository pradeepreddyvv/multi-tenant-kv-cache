# Report figures (RPT-06)

- **Built by:** workload-b7, 2026-11-29 19:02 MST, at the coordinator's request.
- **Where it ran:** every figure was generated on ASU Sol in **one CPU Slurm job, 2706496** (node sc003, 2 CPUs, Python 3.12.13, matplotlib 3.11.2, no GPU), elapsed 00:00:12.
- **Earlier runs:** two layout iterations ran before it, with identical plotted data (`figure-data.txt` diff empty):
  - 2706214, 00:09:22, most of it building the matplotlib font cache;
  - 2706465, 00:00:15.
  - Their local copies were deleted; the Sol copies remain under `/scratch/<sol-user>/DIS_ML/figures-20261129/`.
- **Account:** grp_jzou22, htc partition, debug QoS, `-t 00:15:00`.
  - This differs from the requested public QoS / 20 min. By `sbatch --test-only`, htc/public would not start until 23:12, and debug started at once (user rule: earliest start).
  - The debug QoS caps jobs at 15 minutes.
- **Evidence:** `sol-out-2706496/` holds all outputs, `progress.log`, `input-check.txt` (input and script hashes checked on the node before plotting), `make_figures.log` and SHA256SUMS. All are verified OK after the copy back.
- **Top-level files:** the six figure files below are byte-copies of `sol-out-2706496/`.

## Inputs (read-only; staged on Sol as `inputs/<name>`, sha256 checked in the job)
| Staged name | Original file (validated) | sha256 |
|---|---|---|
| all-runs.json | `rethink-20261126/all-runs.json` (E1, 225 valid live runs; = `outputs/phase3-status/all-runs.json`) | `533a3fe83ba3cb31bdf98dd0b706dc3db67ddc634a4ef47cb8fa2d197d344c17` |
| e3b-summary.json | `loogle-20261129/sol/cpu-validate-20261129/out-2688288/summary.json` (E3-B, 18/18 valid; Sol CPU job 2688288; matches its OUT-SHA256SUMS) | `b2ff2a4a04e6d931de4fb9296516d87cc879bc4306da7407dd18144d548aa361` |
| bridge-predictions.json | `loogle-20261129/workload/bridge/sol-evidence/sol-output-v2-2688331/predictions.json` (PIV-02 v2; Sol CPU job 2688331; matches its SHA256SUMS) | `87140f62a6a4104b55f29bc888f8b6c3fd0f9911386127eaa79fdc0f1c5190c5` |
| bridge-gate.json | same folder, `gate.json` | `5982ee43c126c29b9f8ac389b92dfbcd3ffe95a2854727d533e5e04a2584b933` |

## Scripts
| File | sha256 |
|---|---|
| `src/make_figures.py` | `ec95daab38e7f3d207af99833cf515aebfa1d00f56f091b70649eda77de99527` |
| `src/make_figures.sbatch` | `a969d75f1480a2d70cf13e07e95fae590c7885beb86993cb484ec5cdf8c26051` |

Rerun with: `sbatch -A grp_jzou22 -p htc -q debug -t 00:15:00 src/make_figures.sbatch`, from `/scratch/<sol-user>/DIS_ML/figures-20261129`.

**Built-in cross-checks:** the script stops with an error if the plotted values disagree with numbers already in the report:
- E1 4-tenant shift 41.2/40.1/44.1;
- scan harm 3, 7, 10, 14 for shared and 0 for V3;
- E3-B live 22.4/10.6/23.2 and 54.0/54.6/51.1;
- bridge 19.2/31.8/21.8/22.1 and 64.9/64.4/61.7/65.0;
- gate PASS on 34 runs.

All passed. Every plotted number is in `figure-data.txt` (use it for a table view or an appendix).

## Figures
| Figure | Files (vector PDF + 300-dpi PNG) | sha256 (PDF / PNG) | Data | Evidence set / label |
|---|---|---|---|---|
| **Fig. 1** Architecture | `fig1-architecture.pdf/.png` | `535f38c4…5478` / `d4f3b274…e932` | none (drawing) | live system plus offline CPU simulator (dashed box, labeled "not live") |
| **Fig. 2** E1 held-out | `fig2-e1-heldout.pdf/.png` | `6410b163…285f` / `17cfe5a5…b81b` | all-runs.json | E1 only, live, synthetic prompts, seeds 602–604 |
| **Fig. 3** E3-B live + simulation | `fig3-e3b-live-and-sim.pdf/.png` | `d675bb54…d93` / `653ad15c…81b` | e3b-summary.json; bridge-predictions.json + bridge-gate.json | E3-B only: (a) live, (b) labeled "CPU simulation … (not live)" |

Full sha256 values are in `sol-out-2706496/SHA256SUMS`.

## Suggested captions
- **Fig. 1.**
  - System and data flow. Seeded traces (synthetic or LooGLE-derived prompts) are sent per tenant to vLLM (Qwen2.5-32B-Instruct, A100-80GB, native prefix cache off). KV is stored in and reused from an LMCache CPU tier (128 GiB, 256-token chunks), with tenant-tagged keys.
  - A controller sets per-tenant quotas (equal, shared = no limits, V3 adaptive); an enforcer applies them every 100 ms (`scripts/live_adaptive.py:135`, `interval_s: .1`).
  - Blue boxes are built by us; grey boxes are reused. The dashed box is an offline CPU simulator of the recorded traces. Admission and S3-FIFO exist only there, not in the live system.
- **Fig. 2.** E1 held-out live results (synthetic prompts, seeds 602–604).
  - (a–c) Share of requests with TTFT ≤ 1 s in the post-shift window, by tenant count and traffic pattern; bars are means, dots are seeds.
  - (d) Under scan traffic, the share of tenants whose on-time rate is more than 5 points below equal quotas (pooled over the 3 seeds, full measured window); labels give harmed/total.
  - V3 harms no tenant under scan (0/N).
  - Not shown: V3 vs equal over all 36 comparisons is 13 wins, 12 losses, 11 ties (also printed in `figure-data.txt`).
- **Fig. 3.** E3-B, LooGLE-derived controlled workload (4 tenants, seeds 801–803).
  - (a) Live on-time share after the shift, on A100.
  - (b) CPU simulation (bridge replay) of the same 18 recorded traces: cache reuse after the shift under four policies.
  - The simulator's LRU family matches live reuse within 1.48 pts over 34 runs. Second-sighting admission and S3-FIFO are extrapolations of that model and were never run live.

## Notes and choices
- **Fig. 3 choice:** I combined the two candidates as two labeled panels instead of picking one.
  - (a) is the live replication, which also appears in Table 4.
  - (b) is the only figure that shows why admission does not recover equal-quota reuse under scan, the story sentence's claim.
  - **Alternative if space is short:** keep only panel (a), and leave the bridge to Table 5 and its text.
  - **Alternative if the bridge needs more:** the bytes-written view (DRAFT §6.5's planned Fig. 4b; admit2 59 vs shared 506 GiB on E3-B scan, `bridge/RESULTS-bridge.md` §0). Not generated, because of the 3-figure limit.
- **E2** (the teammate's 9 runs) appears in no figure. It stays in the text or a table, separate from E1/E3, as OUTLINE §6.2 decides.
- **Colors** follow the policy across all figures: equal blue, shared orange, V3 aqua, admission violet, S3-FIFO red.
  - They come from the dataviz skill's reference palette, slots 1–3 and the 7–8 pair, each documented there as validated.
  - The palette validator itself was **not run**: there is no `node` on the Sol node, and the rule forbids running it on the Mac.
  - Values are printed on the bars in Fig. 3 and on panel (d) of Fig. 2, and `figure-data.txt` gives every value.
- **Correctness limitation:** none of these figures speaks to output correctness, which remains NOT established. The E3-B panels are latency/reuse evidence only (COR-02).
