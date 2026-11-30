# FREEZE: PIV-03 admission-history sizing sweep (EXPLORATORY, CPU simulation)

Frozen 2026-11-29 before any PIV-03 replay. Requested by the coordinator (finalize_DIS_ML, relaying the user's 18:41 MST request to finish every open item). PIV-03 was marked OPTIONAL in PIV-00.

**Label: EXPLORATORY, CPU simulation.** Both traces were inspected in E3-C and PIV-01, and E3-C already reported a 4× sensitivity. Nothing here is confirmatory, and the primary E3-C/PIV-01 results are not replaced. No latency, fairness or accuracy claims.

## 1. Question
How do useful hits, cache fill (underfill) and modeled writes of bounded second-sighting admission (`admit2`) change with the size of its admission history (ghost)? How does that compare with aggregate LRU and S3-FIFO at the same capacity?

## 2. Code and data (unchanged, frozen)
- Simulator: `src/mcsim.py` (sha256 `840525…3006`); `Cache(cap, 'admit2', ghost_capacity=G)`. Ghost semantics are exactly as frozen in FREEZE-mooncake.md.
- S3-FIFO: `src/s3fifo.py` (sha256 `8a19d5…615d`), primary configuration.
- Traces: the two pinned real traces; sha256 is checked on every run.
- New harness: `src/run_piv03.py`.
  - Copied from `run_piv01.py`, plus a ghost multiplier argument and cache-fill sampling.
  - The cache rules are unchanged.

## 3. Matrix (20 deterministic cases, no seeds)
- Capacity: 128 GiB only (524,288 tokens = 1,024 full blocks).
- `admit2` ghost size `G = round(m × 1,024)` entries, with m ∈ {0.5, 1, 2, 4, 8, 16, 32, 64}. That is 8 sizes × 2 traces.
- References at 128 GiB: `lru` and `s3fifo`, × 2 traces.
- Every case is reported; no size is picked as "best" for any later confirmatory use.

## 4. Metrics (per case)
- Useful (chain-valid) token hit rate, the same rule as E3-C.
- Bytes written (admissions).
- Ghost peak entries and MODELED metadata (64 B/entry).
- **Underfill**, from resident tokens sampled after every 100th request and at the end. Cold start is included, the same as E3-C.
  - mean fill = mean(resident) / capacity;
  - share of samples with fill < 90%;
  - final fill.
- Chain-invalid resident bytes, as in PIV-01.

## 5. Gates (checked on Sol inside the same job, before results are used)
- `tests/test_mcsim.py` 16/16 and `tests/test_s3fifo.py` 11/11.
- Reproduction gate: every simulation field shared with an earlier result must match exactly.
  - m=1 must equal E3-C `results/cases/primary-*-128-admit2.json`.
  - m=4 and m=16 must equal E3-C S1 `results/cases/S1-*-128-admit2-g{4,16}.json`.
  - `lru` and `s3fifo` must equal PIV-01 `results/piv01/*-128-{lru,s3fifo}.json`.
- If any gate fails, the sweep is reported as FAILED and no curve is interpreted.

## 6. Compute
- Sol CPU Slurm job: account grp_jzou22, partition htc, QoS public, ≤2 CPU, ≤30 min. No GPU, no Mac or login-node compute.
- Container Python as in Sol job 2688332.
- Outputs: `results/piv03/*.json`, `results/piv03-table.md`, `results/piv03-gate.txt`, `figures/fig9-piv03-hits.png`, `figures/fig10-piv03-fill-writes.png`, SHA256SUMS.
