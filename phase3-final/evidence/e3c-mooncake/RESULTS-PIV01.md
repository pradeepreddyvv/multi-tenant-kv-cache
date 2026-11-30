# PIV-01: faithful S3-FIFO baseline on Mooncake traces (results)

**CPU simulation, DESCRIPTIVE.** Both traces were inspected earlier (E3-C), so these are not held-out tests. No latency, fairness or accuracy claims.
- Design: `FREEZE-s3fifo.md`, frozen before the first S3-FIFO production replay; hashes in `results/freeze-hashes.txt`.
- Code: `src/s3fifo.py` (sha256 `8a19d5f9…615d`).
- Gates: tests/test_s3fifo.py 11/11, including a hand-checked 18-request Algorithm 1 walk-through. tests/test_mcsim.py 16/16 and tests/test_tenantsim.py 7/7 still pass.
- Reproduction gate: PASS. LRU and admit2 re-run through the new harness reproduce E3-C exactly (hit, admitted and evicted tokens, rejections, request mix).

Labels: [measured] = computed exactly by the simulator; [inferred] = interpretation.

## 1. Primary 18 cases [measured] — `results/piv01-table.md`, `figures/fig7-piv01-hits.png`, `figures/fig8-piv01-writes.png`
| trace | GiB | LRU hit % | admit2 (1×) hit % | S3-FIFO hit % | written per hour: LRU / admit2 / S3-FIFO | S3-FIFO chain-invalid resident, mean (max) |
|---|---|---|---|---|---|---|
| conversation | 64 | 4.30 | 4.60 (+0.30) | **4.69 (+0.38)** | 33.0 TiB / 17 GiB / 32.9 TiB | 4.8 GiB (27.1), 7.5% of resident |
| conversation | 128 | 4.59 | 5.32 (+0.73) | **5.82 (+1.23)** | 32.9 TiB / 93 GiB / 32.5 TiB | 6.0 GiB (22.0), 4.7% |
| conversation | 256 | 5.64 | 7.11 (+1.47) | **7.90 (+2.26)** | 32.6 TiB / 332 GiB / 31.8 TiB | 4.9 GiB (28.6), 1.9% |
| toolagent | 64 | 34.94 | 35.23 (+0.28) | **35.29 (+0.35)** | 31.5 TiB / 21 GiB / 31.3 TiB | 3.9 GiB (27.3), 6.1% |
| toolagent | 128 | 35.24 | 35.78 (+0.53) | **36.04 (+0.80)** | 31.3 TiB / 103 GiB / 31.0 TiB | 4.8 GiB (28.2), 3.8% |
| toolagent | 256 | 36.01 | 37.03 (+1.02) | **37.63 (+1.62)** | 31.0 TiB / 345 GiB / 30.2 TiB | 5.1 GiB (29.2), 2.0% |
| infinite-cache bound | | conversation 37.36 · toolagent 57.06 | | | | |

(Parentheses in the hit columns show points vs LRU.)

Other measured facts:
- LRU and admit2 hold 0 chain-invalid bytes: they pin a request's blocks and use tail-first order.
- Metadata (MODELED, 64 B/entry): peak ≤ 4,198 entries (≤ 262 KiB) for every policy.
- Replay CPU: about 1.1 s per S3-FIFO case vs 0.10–0.16 s for LRU/admit2. This reflects the Python simulator, not the algorithms' production cost.

**Observation.**
1. **Useful hits:** S3-FIFO had the highest useful (chain-valid) hit rate in all 6 trace × capacity pairs. It is ahead of LRU by +0.35 to +2.26 points and ahead of admit2 by +0.06 to +0.79 points. The margins are smallest at 64 GiB (0.06–0.09 pts over admit2).
2. **Writes:** S3-FIFO wrote only 0.4–2.5% less than LRU. Bounded second-sighting admission wrote 98.9–99.9% less than both.
3. **Chain-invalid space:** S3-FIFO kept on average 3.9–6.0 GiB of chain-invalid KV resident (blocks whose prefix had been evicted), 2–7.5% of resident bytes, with peaks of 22–29 GiB.

**Explanation.** [inferred]
- S3-FIFO is not an admission filter. Every miss is written into the small queue S (10% of capacity, 6.4–25.6 GiB). At 10–14 GiB/s of new KV, a block stays in S for only about 0.5–2.5 s.
- Over the whole hour, S→M promotion (freq > 1) happened only 1 time (conversation) or 18 times (tool/agent), essentially the shared system-prompt blocks.
- S3-FIFO's extra hits come from two places:
  - the ghost path: a block evicted S→G and requested again goes straight into M (303–3,527 times);
  - very short-range reuse served while a block is still in S, which admit2 gives up by rejecting every first sighting.
- The chain-invalid bytes come from S3-FIFO having no pinning and evicting from S in FIFO order. A long request's own later blocks push its head blocks out of S, which leaves orphaned tails (see gate test `test_long_request_self_eviction_creates_orphans`).

**Insight.** [inferred]
- On these traces, the two scan-resistant designs trade off differently:
  - S3-FIFO gains more useful hits but keeps LRU's write volume and wastes a few GiB on chain-invalid KV;
  - bounded second-sighting admission gains slightly fewer hits but cuts modeled writes by about 99%.
- Neither approaches the infinite-cache bound at 64–256 GiB.
- Claim wording: "Admission improved useful cache hits and reduced modeled writes on the tested traces." For S3-FIFO specifically: "S3-FIFO improved useful cache hits on the tested traces but did not reduce modeled writes." Do not write "fixes scan collapse".

## 2. Predeclared sensitivity (not substituted for primary) [measured]
- **S3a, prose threshold** (move S→M if freq > 0): within −0.13 to +0.13 points of primary. S→M promotions rise to 119–208 per hour.
- **S3b, freq kept on S→M move:** bit-identical to primary in all 6 cases. With only 1 or 18 promotions per hour, the clearing rule never changes an outcome.

## 3. Limits
- Cluster-level traces replayed into one cache, cold start, no write-bandwidth or tier cost, no GPU tier (as in E3-C, see `RESULTS.md` §5).
- Bytes written counts admissions only. S3-FIFO's in-DRAM queue moves are not counted as writes.
- One S3-FIFO configuration (10% S, paper default). No tuning was done; PIV-03 history sizing was not run.
