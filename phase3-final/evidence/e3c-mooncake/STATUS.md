# STATUS: Mooncake replay workstream (Nov 29, CPU only, no Sol)

**State: DONE.** Primary (team plan section C) is complete and passed all gates. The secondary constructed-tenant analysis is complete and labeled EXPLORATORY.

## What I did
1. Downloaded Mooncake `FAST25-release` at commit `d936855e…875f` into `data-raw/`. It is read only with `python3 -I`. I recorded sha256 hashes, row counts, the license (Apache-2.0) and the block size (512 tokens).
   - REAL traces: `conversation_trace.jsonl` (12,031 rows) and `toolagent_trace.jsonl` (23,608 rows).
   - `synthetic_trace.jsonl` is NOT real and was not used.
2. Validated the block interpretation on all files (hash count = ceil(input_length/512), consistent tail sizes, sorted timestamps).
3. Wrote the simulator (`src/mcsim.py`) and gate tests on toy traces, then froze all choices in `FREEZE-mooncake.md` **before** any production replay. Hashes are in `results/freeze-hashes.txt`.
4. Profiled both traces, then ran 12 primary + 24 predeclared sensitivity cases (8 s total CPU).
5. Secondary: the frozen root-level tenant rule was degenerate (1 root in conversation, 4 in tool/agent). I amended it (FREEZE §6a) before any tenant outcome, then ran 216 constructed-tenant runs (shared/equal/V3) using the frozen V3 `Candidate`, read-only. The frozen repo is untouched: no `__pycache__`, and file hashes are recorded.

## Headline [measured, CPU simulation]
Second-sighting admission beat aggregate LRU in **all 6** trace × capacity pairs:

| trace | 64 GiB | 128 GiB | 256 GiB |
|---|---|---|---|
| conversation | +0.30 | +0.73 | +1.47 |
| tool/agent | +0.29 | +0.54 | +1.02 |

Admission also cut cache writes by about 99% (≈ 31–33 TiB down to 17–345 GiB per hour).

Both policies are far below the infinite-cache bound (37.4% / 57.1%), because the streams carry 10–14 GiB/s of new KV and most multi-turn reuse is 0.5–4 TiB away.

In the constructed-tenant analysis, V3 ≈ equal (±0.1 pt), shared vs equal is within ±1 pt, and no constructed tenant was harmed by more than 5 pts.

## Files
- `FREEZE-mooncake.md`: design, data pins, gates, amendment §6a.
- `RESULTS.md`: observation, explanation and insight, with limits and deviations.
- `src/`: `mcsim.py` (simulator), `tenantsim.py`, `profile_trace.py`, `tree_profile.py`, `validate_blocks.py`, `run_case.py`, `run_matrix.sh`, `run_tenants.py`, `analyze.py`.
- `tests/`: `test_mcsim.py` (16 gates), `test_tenantsim.py` (7).
- `results/`:
  - `profile-*.json`, `tree-profile.txt`
  - `cases/*.json` (36 cases), `primary-table.md`, `sensitivity-table.md`
  - `tenants.jsonl` (216 runs), `tenant-table.md`, `tenant-summary.json`
  - `freeze-hashes.txt`, run logs
- `figures/`: `fig1-hit-vs-capacity`, `fig2-bytes-written`, `fig3-reuse-distance-cdf`, `fig4-timeseries-128gib`, `fig5-sensitivity-ghost`, `fig6-constructed-tenants` (PNG).

## Tests
- `.venv/bin/python -I -B tests/test_mcsim.py`: 16/16 OK.
- `.venv/bin/python -I -B tests/test_tenantsim.py`: 7/7 OK.
- Reproducibility: reruns give identical hit and eviction counts.
- Cross-check: LRU hit rates match an independent reuse-distance computation.

## Open issues
- The primary admission history (1× cache blocks) underfills the cache at 64/128 GiB. The predeclared 4× sensitivity does much better (up to +6 pts), but it is NOT the primary result. Testing it properly needs a new pre-registered run.
- The trace is cluster-level with no node IDs: one aggregate cache serves the entire stream.
- Cold start, no warm-up exclusion. No write-bandwidth cost, no GPU tier.

## For the coordinator
1. For the report's real-traffic panel, use `figures/fig1` + `fig2` + `fig3`, with the sentence: "We evaluate cache policies using real request-arrival and prefix-reuse traces, with controlled tenant assignments." Label it CPU simulation, evidence set 3 (tonight's supplementary tests).
2. Do not cite fig6 or the tenant numbers as fairness evidence; they are exploratory, on constructed tenants.
3. No Sol action is needed. To reproduce: `./src/run_matrix.sh`, then `.venv/bin/python -I -B src/run_tenants.py data-raw/mooncake-repo/FAST25-release/traces results/tenants.jsonl`, then `.venv/bin/python -I -B src/analyze.py`.

---
# PIV-01 update (Nov 29, ~19:45 UTC): faithful S3-FIFO baseline, DONE

Requested by workload-b7; the user approved it (PROJECT-TODO PIV-00, 12:28 MST).

**What I did**
- Checked Algorithm 1 myself against the paper PDF, the paper artifact (Thesys-lab/sosp23-s3fifo @6bc49d9) and libCacheSim @4b66d97. workload-b7's extraction was correct. I pinned three details the paper leaves open:
  - freq is cleared on the S→M move (prose + code);
  - a ghost key is removed on a ghost hit (code);
  - libCacheSim's 2024 warm-up change is excluded.
- Froze the code and tests before any production replay: `FREEZE-s3fifo.md`, `src/s3fifo.py` sha256 `8a19d5f92d3583ca2ee188247fe95f68a986cc9c522406aa1a20e51b1c20615d`.
- Ran 18 primary + 12 sensitivity cases in 27 s of CPU.

**Tests**
- test_s3fifo 11/11 (includes a hand-checked 18-request Algorithm 1 walk-through).
- test_mcsim 16/16, test_tenantsim 7/7.
- LRU/admit2 reproduction of E3-C: PASS (exact).

**Result** [measured, CPU simulation, descriptive]
- S3-FIFO had the highest useful hit rate in all 6 cases: +0.35 to +2.26 pts over LRU, +0.06 to +0.79 over admit2.
- It wrote about as much as LRU (30–33 TiB/h), while admit2 cut writes by about 99%.
- It held 3.9–6.0 GiB of chain-invalid KV on average (2–7.5% of resident bytes).
- Details: `RESULTS-PIV01.md`, `results/piv01-table.md`, `results/piv01/*.json`, `figures/fig7-piv01-hits.png`, `figures/fig8-piv01-writes.png`.

**Notes**
- The module path and hash went to workload-b7 for PIV-02 (read-only import).
- I did not edit PROJECT-TODO.md (not my folder). The report/coordinator session should set PIV-01 → done with evidence `RESULTS-PIV01.md`.
- PIV-03 (history sizing, optional) was not started.

Reproduce: `./src/run_piv01.sh`, then `.venv/bin/python -I -B src/analyze_piv01.py`.

---
# Sol re-run support (Nov 29, after the 14:20 MST all-compute-on-Sol rule)
workload-b7 is re-running E3-C, PIV-01 and the secondary on Sol (CPU job) and checking the outputs against my local results. I submitted nothing to Sol.
- Added `src/repro_check.py` (sha256 `fd2cf8b2…c07c43`) and `results/repro-manifest.json` (`25a3bd5b…7647`). The manifest holds raw and canonical sha256 for 87 output files; canonical drops only CPU/wall/RSS fields. No frozen file changed.
- Self-test [measured]: two cases re-run locally gave different raw bytes and the same canonical hash. The manifest self-check passes.
- Sent workload-b7 the command order, the file list, dependencies, and which files are expected byte-identical, canonical-identical (timing only), or not identical (PNGs).
- **Sol result (job 2688332, node sc003, debug QoS, ~6 min; Python 3.12.13, numpy 2.2.6, matplotlib 3.11.2): REPRODUCED.** [measured; evidence `../loogle-20261129/workload/bridge/sol-evidence/sol-output-mooncake-2688332/`, I read it read-only]
  - repro_check: 78/79 non-PNG files canonically identical. That covers all 36 E3-C cases, all 30 PIV-01 cases, `tenants.jsonl`, profiles, `.npy`, tree profile and every table/summary except one. The numpy version difference changed nothing.
  - The one DIFFER is `results/tenant-summary.json` (exploratory secondary). Only 7 `modeled_prefill_s` averages differ, by at most 3.5e-16 relative (the last float digit). Cause [measured]: `analyze.py:150` uses built-in `sum()` over floats, and Python 3.12 changed `sum()` to Neumaier compensated summation. Re-deriving with Neumaier summation in Python 3.11 from my local `tenants.jsonl` reproduces Sol's values in 12/12 rows; plain 3.11 `sum()` matches only 6/12. `tenant-table.md` (2 decimals) is identical.
  - Gate tests on Sol: test_mcsim 16/16, test_s3fifo 11/11, test_tenantsim 6/7. The failing test is `test_frozen_repo_untouched`: the Sol copy of the frozen scaling-n32 repo already had `policy/__pycache__` from earlier Sol GPU runs. That is environmental. The tenant replays themselves reproduce canonically.
  - PNG figures differ in raw bytes, as expected; not compared visually by me.
