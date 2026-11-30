# FREEZE — PIV-01: faithful S3-FIFO CPU baseline on Mooncake traces

Frozen 2026-11-29 before the first S3-FIFO production replay. Requested by workload-b7 and approved by the user (PROJECT-TODO PIV-00, 12:28 MST); plan in `RESEARCH-PIVOT.md` §4 Phase 1. `FREEZE-mooncake.md` stays unchanged: trace pins, chain-validity rule, capacities and the frozen `lru`/`admit2` code (`src/mcsim.py`, sha256 `840525…3006`) all apply as written there.

**Label: CPU simulation, DESCRIPTIVE.** Both traces were already inspected (E3-C), so these are not held-out tests. No latency, fairness or accuracy claims. Claim wording: "improved useful cache hits and reduced modeled writes on the tested traces"; never "fixes scan collapse".

## 1. Source check (done by this worker, independently of workload-b7's extraction)
Sources (downloaded into `data-raw/`, untrusted, read only):
- Paper: `s3fifo-paper/sosp23-s3fifo.pdf` from juncheng.seas.harvard.edu, sha256 `56e4419d9709aca891aec97b8630c4f2b53de089eac32270eb52679baf795e0e`, §4.1 and Algorithm 1.
- Paper artifact: github.com/Thesys-lab/sosp23-s3fifo @ `6bc49d9630572721b41cd08adfa982775f3cb1de`, `libCacheSim/libCacheSim/cache/eviction/S3FIFO.c`.
- Current reference: github.com/1a1a11a/libCacheSim @ `4b66d9779f93ca9a9ead72b484fdaf754cbfd809`, `libCacheSim/cache/eviction/S3FIFO.c` (Apache-2.0).

| rule | Algorithm 1 (paper) | artifact / libCacheSim | PINNED (primary) |
|---|---|---|---|
| queue sizes | S 10%, M 90%, G same number of entries as M | S `cache_size·0.1`, M rest, G `0.9·cache_size` bytes | S 10%, M 90%, G ≤ 90% of capacity in tokens (= entry count for full 512-token blocks) |
| hit | freq = min(freq+1, 3), nothing moves | freq += 1, uncapped; `MIN(freq,3)` applied on M reinsertion | paper (equivalent behaviour) |
| miss | insert; freq ← 0 | same | same |
| insert | `while cache full: evict()`; x in G → head of M, else head of S | same; ghost key **removed** on hit; current libCacheSim also inserts into M while S is full during warm-up (2024 change, not in paper) | paper; ghost key removed on hit (code; paper silent); **no** warm-up change |
| evict() choice | S.size ≥ 0.1·capacity → evictS, else evictM | M > M cap or S empty → evictM, else evictS (same as paper once the cache is full, up to rounding) | paper, exact: `10·S ≥ C`; fallback to the non-empty queue |
| evictS threshold | `t.freq > 1` → M; prose: "accessed more than once" | `freq ≥ move_to_main_threshold`, default **2** (= `> 1`) | **freq > 1** (pseudocode + code). Prose reading (freq > 0: one hit after insert = two accesses) is sensitivity **S3a** |
| freq on S→M move | not stated in pseudocode; prose: "access bits are cleared during the move" | new object in M, freq 0 | **cleared** (prose + code). Keeping freq is sensitivity **S3b** |
| "M is full" after a move | `if M is full then evictM()` | M may exceed its share; the next evict() picks M | evictM when M > 0.9·C (over its share) |
| evictS loop | repeat until one object goes to G or S empty | same | same |
| evictM | freq > 0 → reinsert at head, freq−1; else evict | `MIN(freq,3)−1`; else evict | same |
| object size | main evaluation ignores size | byte sizes | sizes in tokens; all blocks are 512 tokens except a request's partial tail |

## 2. KV adaptation
- A request is a sequence of `read()` calls on its blocks in prefix order.
- The useful hit is chain-valid: the leading run of resident blocks, measured before any insertion. This is the same rule as E3-C.
- Resident blocks after the first miss are counted as `offchain_resident_hits` (diagnostic); they still get freq+1, since they are read.
- **No pinning.** A request's later blocks may evict its own earlier blocks: S is only 10% of capacity (6.4 GiB at 64 GiB) and long requests exceed it. This is faithful to S3-FIFO and produces chain-invalid residents. (The frozen `mcsim` LRU and admit2 do pin, which never binds at these capacities.)
- **Chain-invalid resident bytes:** resident blocks with any non-resident ancestor. The parent map comes from the trace, and every hash has exactly one parent (verified, 0 conflicts). Sampled after every 100th request and at the end, for all policies. Reported as mean, max and final, plus the mean fraction of resident bytes.
- **Bytes written:** tokens inserted into S or M (admissions). S→M promotions and M reinsertions are queue moves in place and are not counted as writes; they are reported separately.
- **Metadata:** peak ghost entries and peak resident entries × 64 B (MODELED, same as E3-C).
- **CPU time:** replay process CPU time excluding the chain-invalid sampling, one process per case.

## 3. Matrix (18 primary + 12 predeclared sensitivity cases, deterministic)
- Primary: {lru, admit2 (1× ghost, frozen), s3fifo} × {conversation, toolagent} × {64, 128, 256} GiB. lru and admit2 are re-run through the same harness to get chain-invalid bytes; their hit and write numbers must reproduce E3-C exactly (gate).
- Sensitivity (reported separately, never substituted): S3a `s3fifo_prose` (move if freq > 0); S3b `s3fifo_keepfreq` (no clear on move). Each × 2 traces × 3 capacities.
- Reference row: infinite-cache chain-valid hit rate.
- Optional PIV-03 (history sizing) is NOT part of this freeze.

## 4. Gates (tests/test_s3fifo.py; toy traces only) — status at freeze: 11/11 pass
- Hand-checked 18-request Algorithm 1 walk-through at capacity 4 blocks. Every queue state and counter is asserted: S→G eviction, S→M promotion with freq cleared, ghost hit into M with the key removed, ghost FIFO drop, evictM reinsertion with freq−1, M eviction, and evict() choice when S is empty.
- Freq cap 3 and M decrement.
- S3a and S3b switches.
- Scan resistance: the hot set survives a scan that flushes LRU.
- Prefix-chain validity and the chain-invalid function.
- Long-request self-eviction creates orphans (exact 2 blocks).
- Exact token accounting with partial tails, queue disjointness and ghost bound, asserted at every step.
- Reproducibility; frozen mcsim unchanged.
- Also still passing: tests/test_mcsim.py 16/16, tests/test_tenantsim.py 7/7.
