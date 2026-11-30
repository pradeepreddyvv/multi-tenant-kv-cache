# FREEZE: bridge replay (PIV-02), written before any simulated-vs-live comparison

- **Written:** 2026-11-29 by workload-b7.
- **Approved plan:** `RESEARCH-PIVOT.md` §4 Phase 2, approved by the user at 12:28 MST.
- **Purpose:** put the live quota study and the admission study on the **same traces**. We replay the exact request sequences of our own live runs through a CPU model of the LMCache tier, then compare cache policies on hit rate. **No latency or fairness claims come from this replay.**

## Inputs (read-only)
- **Original study (E1), N=4 held-out runs, 33 runs on 11 traces** (equal/shared/V3 each):
  - `sol-recovery-20261125/phase3-20261125/results/heldout-{equal,shared,v3}-{shift-602..606,scan-602..604}-2405393/`
  - `sol-recovery-20261125/scaling-all-20261126/results/heldout-n4-{equal,shared,v3}-burst-602..604-2413192/`
- **E3-B (LooGLE):** every run marked PASS in `sol-recovery-20261125/overnight-20261129/VALIDATION-all.tsv` at analysis time (11 now; the 7 fill-in cells are added only if they pass validation).
- **Per run:** `trace.json` (prompt token IDs) and `requests.jsonl` (submitted_at_s, first_token_at_s, status). Live reuse comes from `live-analysis.json` → `phase_tenant.{before_shift,after_shift}.ALL.reuse_fraction`, computed by the frozen `analyze_live.py` as retrieved tokens / Σ(prompt_tokens // 256 × 256) over valid requests submitted in the window.

## Cache model (fixed)
- **Capacity:** 128 GiB at 256 KiB/token = 524,288 tokens = **2,048 chunks of 256 tokens**.
- **Chunk identity:** a chained hash of 256-token chunks (prefix chain). A request's eligible chunks are the first `prompt_tokens // 256`. A request hits its longest cached **contiguous prefix** of chunks (prefix-chain validity). Reuse tokens = hit chunks × 256.
- **Timing (reference timing):**
  - lookup at the request's `submitted_at_s`;
  - store of all eligible chunks at its `first_token_at_s` (prefill done);
  - requests that are not `status == ok` are looked up but not stored;
  - events are processed in time order, a lookup before a store at an equal timestamp.
  - For the validity gate, each live run is replayed with **its own** timing. For cross-policy predictions on a trace, the timing comes from **that trace's equal run**.
- **Hits** refresh recency (LRU touch). A store inserts the request's missing chunks head to tail as most recently used, then evicts least recently used chunks while over capacity. Eviction is chunk-wise, so tail chunks can outlive head chunks; those are counted as chain-invalid resident chunks.

## Policies
- **`shared`:** one LRU pool of 2,048 chunks (LMCache default with quotas off).
- **`equal`:** per-tenant LRU partitions of 2,048 / N chunks (N=4: 512 chunks = 32 GiB).
- **`admit2`:** shared LRU plus a ghost LRU set of chunk keys with capacity 2,048 entries (1× cache in chunks), the same rule as E3-C `admit2`:
  - a missing chunk is admitted only if its key is in the ghost; admitted chunks leave the ghost;
  - admission for a request stops at its first rejected chunk;
  - every non-admitted missing chunk is recorded or refreshed in the ghost as most recently used;
  - evicted chunks are not added to the ghost.
- **`s3fifo`:** S3-FIFO at chunk granularity, imported read-only from the PIV-01 implementation once that is frozen (module path and hash recorded in RESULTS). The column stays empty until then.
- **`v3_logged`** (secondary validation only): per-tenant LRU partitions whose capacities follow that live V3 run's own `quota_updates.jsonl` over time (bytes → chunks, floor). Partitions shrink by evicting LRU chunks.

## Validity gate (PRE-REGISTERED; decides whether Phase 2 claims are allowed)
- **Runs:** every live run with policy `shared` or `equal` among the inputs: 22 E1 runs plus the E3-B shared/equal runs that pass validation.
- **Error:** simulated − live reuse fraction in the **after-shift window [900, 1200)**, in percentage points.
- **PASS if and only if** max |error| ≤ **3.0 points** over all those runs.
- **On FAIL:** report "simulator not predictive", show the errors, and make **no** Phase 2 policy claims. Admission then stays a separate supplementary study.
- **Also reported, not part of the gate:** errors in [600, 900) and [600, 1200); `v3_logged` vs live V3; mean and max absolute error per scenario and evidence set.

## Outputs after the gate (only if PASS)
- Per trace: simulated reuse for shared / equal / admit2 / s3fifo in all three windows, per tenant and overall, plus chain-invalid resident chunks and chunks written.
- Paired comparisons on the same trace and timing only; E1 and E3-B shown separately.
- Wording: "in a CPU replay of our live traces, admission … reuse". Never latency, fairness or "fixes".

## Known limits (stated in advance)
- Timing is borrowed from one live run. A different policy changes TTFT and therefore store times slightly.
- The quota enforcer's 100-ms lag and LMCache internals (piecewise 2,048-token stores, any non-LRU details) are approximated.
- No GPU prefix cache (vLLM prefix caching is off in the study).

## Amendment A1 (2026-11-29 12:40 MST, before any replay of real run data)
- **`s3fifo` column:** uses the frozen PIV-01 module `mooncake-replay-20261129/src/s3fifo.py` (sha256 `8a19d5f9…0615d`, spec `FREEZE-s3fifo.md` sha256 `9d2489d4…a146`), imported read-only, hash-checked, with no bytecode written.
- **Primary settings:** `move_gt=1` (Algorithm 1 `freq > 1`) and the counter cleared on the S→M move, per the module's frozen primary.
- **Timing adaptation:** the lookup at submit only counts the contiguous resident prefix, with no state change. The store at first token calls Algorithm 1 `read()` once per chunk (hit → freq+1, miss → insert). That is one access per chunk per request, the same as the module's `access_blocks()`.
- **Capacity:** 2,048 chunks × 256 tokens.
- **Code freeze:** `bridge_sim.py` and `test_bridge_sim.py` hashes are recorded in `freeze-hashes.txt`; 11/11 tests pass.

## Amendment A2 (2026-11-29 14:23 MST, path only, for reproduction on ASU Sol)
- The user ruled that all compute, including CPU work, runs on Sol, and that the local CPU results are to be reproduced there.
- `bridge_sim.py`: `S3FIFO_SRC` may be overridden by the environment variable `S3FIFO_SRC`. The default is unchanged, the hash check on the imported module is unchanged, and no logic changed.
- `summarize_bridge.py` added. It saves, as a file, the exact code that first produced `summary.txt`, `summary-tie1p5.txt` and `mechanism.txt` inline, so Sol can regenerate them.
- Acceptance: the Sol reproduction must give byte-identical gate/prediction/diagnostic/summary outputs on the same inputs (the same 11 E3-B runs listed in `gate.tsv`). Any difference is reported, not hidden.
