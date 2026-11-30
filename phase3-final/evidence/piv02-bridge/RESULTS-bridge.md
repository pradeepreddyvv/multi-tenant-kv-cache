# RESULTS: bridge replay (PIV-02), CPU simulation of our own live traces

- **Labels:** evidence set E3, supplementary. CPU simulation of cache hits only: no latency, fairness or accuracy claims.
- **Design:** frozen in `FREEZE-bridge.md` (with amendment A1) before any replay. Code hashes are in `freeze-hashes.txt`; 11/11 unit tests pass.
- **Independent review:** read-only review by the mooncake-replay worker after the results. No correctness bugs in the 5 priority areas; 3 medium and 3 low findings, all addressed below (diagnostics: `diagnose_bridge.py` → `diagnostics.json`).
- **Run:** `python3 -I -B run_bridge.py`, about 27 s CPU. Outputs: `gate.tsv`/`gate.json`, `predictions.tsv`/`predictions.json`, `summary.txt`, `mechanism.txt`, `run.log`.

## 0. CURRENT RESULTS: v2 on ASU Sol, all 18 E3-B runs (supersedes the E3-B rows below)
- **Produced on ASU Sol (CPU):** Sol job **2688331** (debug QoS, node sc003, Python 3.12.13), with the same frozen code (`freeze-hashes-A2.txt`).
  - Inputs: the 33 E1 runs, plus the 18 E3-B runs validated on Sol by the coordinator (job 2688288, `VALIDATION-all.tsv` sha256 `c756f116…`).
  - Evidence: `sol-evidence/sol-output-v2-2688331/` (all outputs + SHA256SUMS). Figures: `figures-sol-v2/` (+ SHA256SUMS).
- **v1 reproduction:** the earlier local run (v1, 11 E3-B runs) was reproduced on Sol by job **2688286**: all 9 data outputs byte-identical, PNGs visually identical (`sol-evidence/sol-output-2688286/compare.txt`).
- **Gate (34 runs = 22 E1 + 12 E3-B shared/equal): PASS**, max |error| 1.48 pts, mean 0.385. V3-logged secondary max 1.48.

| Set / scenario | n | shared | equal | admit2 | S3-FIFO | admit2 GiB written vs shared |
|---|---|---|---|---|---|---|
| E1 shift | 5 | **53.5** | 50.3 | 49.2 | 50.4 | 161 vs 299 |
| E1 burst | 3 | **53.1** | 51.6 | 49.9 | 50.7 | 170 vs 319 |
| E1 scan | 3 | 16.9 | **29.0** | 13.5 | 17.6 | 64 vs 507 |
| E3-B shift | 3 | 64.9 | 64.4 | 61.7 | 65.0 | 138 vs 252 |
| E3-B scan | 3 | 19.2 | **31.8** | 21.8 | 22.1 | 59 vs 506 |

- **Paired, 1.5-pt tie (`summary-tie1p5.txt`):**
  - E3-B scan: equal above shared, admit2 and S3-FIFO on all 3 traces (−12.6, −10.0, −9.7 pts).
  - E3-B scan: admit2 and S3-FIFO beat shared on 2 of 3 traces (+2.6, +2.9 pts; 2/0/1).
  - E3-B shift: shared, equal and S3-FIFO are within model error of each other; admit2 is −2.7 vs equal (0/1/2) and −3.2 vs shared (0/2/1).
- **Mechanism (`diagnostics.json`, all 34 runs):** every LRU hit that admit2 lost was a second-sighting miss; 0 were lost to ghost ageing.
  - Ghost median ages under scan: 318–382 s.
  - On E3-B scan, admit2's protective hits (8–17 per run) slightly exceed its structural misses (8–10), which is why it beats shared there. On E1 scan, the misses (11–19) exceed the protective hits (9–11).
  - On E3-B shift, admit2's −2.7 pts vs equal is not a consistent loss: W/L/T 0/1/2, with one trace at −8.7 pts. Hit at lookup but gone before store: 0 for LRU/admit2, 0–48 chunks per run for S3-FIFO.
- **What changed from v1:** on LooGLE scan, admission and S3-FIFO now beat shared on 2 of 3 traces (v1 with 2 traces: +1.2/+2.3, within error). They still stay about 10 pts below equal quotas. The conclusions in §4 are unchanged.

## 1. Validity gate: PASS [M]
- **What was compared:** 29 live shared/equal runs (22 E1 N=4 held-out, 7 E3-B LooGLE), each replayed with its own request timing, against the live after-shift reuse fraction.
- **Result:** max |error| **1.48 pts** (threshold 3.0); mean 0.41 pts; E1 max 1.48, E3-B max 0.76. Many runs match exactly.
- **Secondary:** replaying V3's logged quota timeline also matches its live runs within 1.48 pts.
- So the chunk-level LRU / per-tenant LRU model reproduces live LMCache reuse closely on these traces.

## 2. Policies on the same traces [M, CPU simulation]
- **Validity scope (review MEDIUM-2):** the gate validates the LRU family only (shared, equal, V3-logged partitions). The admit2 and S3-FIFO predictions **extrapolate** the validated model: recency order, timing borrowed from the equal run, and the lookup/store gap are never exercised by the gate.
- **Resolution (review MEDIUM-1):** differences smaller than about 1.5 pts (the gate's max error) are reported as **within model error**. `summary-tie1p5.txt` repeats every paired comparison with that tie rule; `summary.txt` keeps the original 0.5-pt tie. This is a post-review reporting rule, and the gate itself is unchanged.
Timing comes from each trace's equal run. Values are the mean reuse % after the shift; W/L/T counts paired traces, with a tie meaning |diff| < 0.5 pt.

| Set / scenario | n | shared | equal | admit2 (1× ghost) | S3-FIFO |
|---|---|---|---|---|---|
| E1 shift | 5 | **53.5** | 50.3 | 49.2 | 50.4 |
| E1 scan | 3 | 16.9 | **29.0** | 13.5 | 17.6 |
| E1 burst | 3 | **53.1** | 51.6 | 49.9 | 50.7 |
| E3-B shift | 2 | 64.4 | 63.9 | 59.9 | **65.7** |
| E3-B scan | 2 | 18.8 | **29.9** | 20.0 | 21.1 |

**Scan:**
- Equal quotas give the highest reuse on every trace: about 11–12 pts above shared (E1 0/3, E3-B 0/2 for shared vs equal).
- Neither admission policy recovers that:
  - admit2 vs equal: −15.5 pts (E1, 0/3) and −9.9 pts (E3-B, 0/2);
  - S3-FIFO vs equal: −11.4 pts (0/3) and −8.7 pts (0/2).
- Against shared: admit2 −3.4 pts on E1 and +1.2 pts on E3-B; S3-FIFO +0.7 and +2.3 pts.

**Shift and burst:**
- Shared is highest on E1 (+3.2 and +1.5 pts over equal).
- admit2 is below both on E1 (vs shared 0/5 shift, 0/3 burst).
- S3-FIFO is within model error of equal on E1 shift (+0.1 pts). On E3-B shift (2 traces) its +1.3 and +1.9 pt differences from shared and equal are not resolvable.

**Robust to the review:** the scan gap (equal above every alternative by 8.7–15.5 pts on every trace), admit2 below shared on E1 shift and burst (0/5 and 0/3 at the 1.5-pt tie), and the write reductions.

**Writes:**
- admit2 writes far fewer chunks: about 1,000 vs about 8,000 under scan (−87%), and about 2,600 vs about 4,800 under shift (−46%).
- S3-FIFO writes about as much as LRU.

## 3. Why (mechanism, revised after the independent review; measured in `diagnostics.json`, interpretation [I])
- **Admission's loss is structural.** In every trace, **all** after-shift requests that hit fully under shared LRU but missed under admit2 were second-sighting misses: the prefix's key was in the ghost, so it was admitted on this sighting, and LRU would already have hit it.
  - That is 11–25 such requests per run in E1 and 8–22 in E3-B.
  - **None** were lost because a key had aged out of the ghost. Under admit2, a prefix's first reuse is always a miss: sighting 1 is rejected, sighting 2 is admitted, sighting 3 is the first hit.
- **Admission's protective gain** (hits under admit2 that LRU missed) is 8–18 requests per run. Under scan on E1 it does not offset the structural misses (admit2 −3.4 pts vs shared). On E3-B scan the two roughly cancel (+1.2 pts, inside model error).
- **Ghost history is not the main limit.** Only rejected chunks enter the ghost.
  - In shift and burst, no ghost entry aged out at all.
  - Under scan, entries lived a median of 318–345 s (p90 353–429 s) before ageing out. That is comparable to the median reuse gap of reusable prefixes (225–391 s under scan; `mechanism.txt`).
  - The earlier rate-based "ghost spans ~230–270 s" in `mechanism.txt` is a crude estimate (2,048 / (16 chunks × request rate)), now superseded by these measured ages.
- **S3-FIFO [I]:** every miss enters the small queue S (205 chunks). By a rate-based estimate, S turns over in about 25 s, much shorter than reuse gaps of minutes. So a reusable prefix rarely gets the two hits in S it needs to move to M, and S3-FIFO behaves much like FIFO/LRU on this traffic. This is an estimate, not instrumented.
- **Equal quotas** use information neither filter has: *which tenant* sent the request. That confines the scan tenant's one-time prefixes to its own 32 GiB, whatever the reuse timing.
- **Hit at lookup but gone before store** (review LOW-6): 0 chunks for LRU and admit2 in every trace; 0–32 chunks per run for S3-FIFO, which is negligible.
- **Insight [I]:** second-sighting admission trades one guaranteed miss per (re)admission for scan protection. That pays off when most inserted blocks are never reused and the reused ones recur within the history window, as in the Mooncake traces (PIV-01/E3-C). There the small gain (+0.3 to +1.5 pts) came mostly from not churning about 31–33 TiB/h of one-time blocks through the cache [I, per the PIV-01 reviewer]. It does not pay off in our workload, where every non-scan prefix is reusable and is reused only a few times within a cache lifetime. Tenant quotas get scan protection without that per-prefix toll.

## 4. What this does and does not support
- **Supported:** "In a CPU replay of our live traces (validated against live reuse within 1.5 pts for LRU-family policies; admission predictions extrapolate the validated model), neither bounded second-sighting admission nor S3-FIFO matched equal quotas' reuse under scan. Admission did reduce modeled writes."
- **Not supported:** any latency claim; that admission "fixes" scan pollution in our setting; a claim about larger history windows.
- **Follow-up (optional, exploratory, PIV-03):** sizing the ghost history to the reuse gap (for example 4–8×, about 15–35 min of traffic). Treat it as a hypothesis until it is tested.

## 5. Limits
- `chain_invalid_resident` in `predictions.tsv` is an **end-state immediate-break count** (resident chunks whose immediate predecessor is missing, at the end of the run). It is not comparable to PIV-01's time-averaged chain-invalid bytes (review LOW-4).
- admit2 here shares the head→tail, LMCache-like recency order with the gate-validated LRU. E3-C's admit2 re-touched tail-first. The admission rule is the same; the recency order differs. E3-C's order sensitivity was ≤ 0.02 pts on Mooncake (review LOW-5).
- Timing is borrowed from the equal run of each trace.
- E3-B has only 2 traces per scenario, because only traces with a valid equal run are used. The 7 fill-in cells will add traces if they pass validation; rerun `run_bridge.py` then.
- The quota-enforcer lag and LMCache internals are approximated (see FREEZE).
