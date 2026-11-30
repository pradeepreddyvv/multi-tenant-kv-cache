# RPT-07: software versions, V3 constants, eviction policy, occupancy at warm-up end
- **Written by:** the coordinator (finalize_DIS_ML), 2026-11-29; file first written 19:05–19:06 MST (by `date`/mtime; an earlier "about 19:08" stamp was estimated, not read from the clock).
- **Evidence:** all values come from Sol job outputs or frozen code.
- **Sol jobs:**
  - 2706134: rpt07-versions, grp_jzou22, htc, public, 2 CPUs, sc015, 14:27, COMPLETED, no GPU.
  - 2706502: occupancy summary, srun, 1 CPU, 0:11.
- **Outputs:**
  - local copy: `.local-work/rpt07-20261129/out-2706134/`, with OUT-SHA256SUMS verified OK after the copy;
  - Sol copy: `/scratch/<sol-user>/DIS_ML/rpt07-20261129/out-2706134/`.
- **Scripts:** `.local-work/rpt07-20261129/{job.sh,occ600.py}`. Their hashes are in INPUT-SHA256SUMS.

## 1. Software (STATUS open issue 4) [M]
- **Image:** `/packages/apps/simg/vllm-cu129-nightly-0426.sif` (sha256 `31421e63…46de79`).
- **Versions recorded in `env.txt`:**

| Component | Version |
|---|---|
| Python | 3.12.13 |
| vLLM | 0.19.2rc1.dev212+g8cd174fa3 (cu129 build) |
| LMCache | 0.4.4 (logged as `0.4.4-g6fbec463e`) |
| PyTorch | 2.11.0+cu129 |
| CUDA (PyTorch build) | 12.9 |
| cuDNN | 9.17.01 (`91701`) |
| Transformers | 5.6.2 |
| FlashInfer | 0.6.8.post1 (installed) |
| Triton | 3.6.0 |

- **Attention backend:** run logs show vLLM used FLASH_ATTN, FlashAttention version 2. The vLLM build bundles it; the `flash_attn` pip package is not installed.
- **Settings:**
  - `enforce_eager=True`;
  - native prefix caching off;
  - BF16;
  - `max_model_len` 4352;
  - `max_num_seqs` 4;
  - `gpu_memory_utilization` 0.92.

  These come from the run manifest and the engine log, e.g. `loogle-…/results/heldout-loogle-n4-v3-scan-801-2687989/manifest.json`.
- **Consistency across runs:** `logged-versions.txt` holds a single distinct string, logged 286 times: "LMCache … version 0.4.4-g6fbec463e, vllm version 0.19.2rc1.dev212+g8cd174fa3". That string covers every LMCache worker initialization in:
  - E1: phase3-20261125, scaling-all-20261126 and scaling-n32-20261126;
  - E3-B: loogle-20261129;
  - E3-D: v3n-20261129.

  So E1 and E3 ran the same vLLM and LMCache builds.
- **Not covered:** E2, the teammate's PR 9 runs, is not in these folders. Its versions are not verified here.

## 2. Shared-pool eviction (STATUS open issue 5) [M]
- **LRU.** Each engine config line has `'cache_policy': 'LRU'`. LRU is the only value found, in 235 run logs across the same folders (`logged-cache-policy.txt`).
- **Config source:** no LMCache config file is set, so LMCache reads environment variables:
  - `LMCACHE_CHUNK_SIZE=256`;
  - `LMCACHE_LOCAL_CPU=True`;
  - `LMCACHE_MAX_LOCAL_CPU_SIZE` = the cache size in GiB, 128.0 in the evidence runs.

## 3. V3 ("cautious adaptive") constants (STATUS open issue 7) [M, code]
- **Code:** `policy/candidates.py`, sha256 `2fc2e96eb70d42aac593833986f85f7d0498f83f1473fed1ce5c1c09e7a1dbc7`.
- **Byte-identical copies** in the frozen repos for:
  - phase3-20261125, scaling-all-20261126 and scaling-n32-20261126 (E1);
  - the loogle-20261129 run (E3-B).
- **v3n** (E3-D) uses a different file, `c9ece842…`, by design.
- **Constructed in** `scripts/live_adaptive.py:114` as `Candidate(policy, TENANTS, budget, 4096*kv_bytes_per_token)`.
- **Allocation unit:** one whole 4,096-token prefix = 4096 × 262,144 B = **1 GiB**. The 128 GiB budget gives 128 units.

| Constant | Value | Code |
|---|---|---|
| Decision gate | at least 30 s since the last decision **and** at least 20 arrivals | `if now-self.last<30 or self.n<20: return None` |
| Demand signal | arrivals whose prefix is in the tenant's ghost LRU list (repeat arrivals). The list size = the number of units | `arrival()` |
| Smoothing (EWMA) | demand = 0.3 × (repeat arrivals / elapsed s) + 0.7 × previous | `Fraction(3,10)…+Fraction(7,10)…` |
| Equal floor | 1/2 of the units, split equally (16 GiB per tenant at N=4) | `fraction=Fraction(1,2) if v3` |
| Prior | +0.05 arrivals/s added to each tenant's weight | `v+Fraction(1,20)` |
| Remaining units | proportional to the weights | `proportional_allocation` |
| Hysteresis | skip if total movement < 5% of units (`movement*20 < units`) | |
| Step cap | move at most max(1, units/10), i.e. 10%, per decision | `_transfer(…, max(1,self.units//10))` |

- **The same class's other modes:**
  - "slow": counts all arrivals, 1/5 floor, no prior;
  - "reuse": counts repeat arrivals, 1/5 floor, no prior.
- **The original adaptive policy** lives in `policy/controller.py` and is not described here.

## 4. Occupancy at the end of warm-up (STATUS open issue 6) [M]
- **Method:** for every completed run directory on Sol in the five folders, `occ600.py` takes the last occupancy sample at or before `warmup_end_s` (600 s). Occupancy = Σ retained_bytes / budget.
- **Output:** 232 run directories: `occupancy-at-warmup.tsv`, summarized in `occ-summary-by-policy.txt`.
- **Threshold:** "full" means ≥95%.
- **Held-out (evidence) runs:**

| Set | Policy | Runs | ≥95% full at 600 s | Lowest at 600 s | Peak reached |
|---|---|---|---|---|---|
| E1 phase3 (N=4) | equal / shared / V3 | 8 / 8 / 8 | 8 / 8 / **6** | 95.3% / 100% / **91.4%** | 100% in all |
| E1 scaling-all (N=4/8/16) | equal / shared / V3 | 21 / 21 / 21 | 21 / 21 / **20** | 98.4% / 100% / 94.5% | 100% in all |
| E1 scaling-n32 (N=32) | equal / shared / V3 | 9 / 9 / 9 | 9 / 9 / 9 | 96.5% / 100% / 96.5% | 100% in all |
| E3-B LooGLE (N=4) | equal / shared / V3 | 6 / 6 / 6 | 6 / 6 / **4** | 95.3% / 100% / **91.4%** | 100% in all |
| E3-D v3n (N=32) | equal / V3 / v3n | 1 / 2 / 2 | 1 / 2 / **0** | 97.7% / 96.9% / **88.3%** | v3n peak 96.4% |

- **Reading [I]:**
  - **Equal and shared:** every held-out equal and shared run was ≥95% full when measurement began at 600 s.
  - **V3:** 5 held-out V3 runs were 91–95% full at 600 s and reached 95% later. All reached 100%.
  - **v3n:** both v3n runs were below 95% at 600 s.
  - **Report wording:** "the cache was full (≥95%) at the start of measurement in every equal and shared run, and ≥91% in every V3 run".
  - **Earlier result:** the older feasibility-run statement (99% at about 727 s, large32-stress01) still stands for that run only.
- **Screening and smoke runs** are not evidence, but they support the churn diagnosis:
  - The original adaptive, reuse and slow policies often never reached 95%. Adaptive peaked at 61–63% in the N=8/16 and N=32 screens.
  - This matches "original adaptive stored less".
- **Caveat:** whether a given row is one of the 225 valid E1 runs was not cross-checked against `all-runs.json`. The rows are grouped by folder and run type, `heldout-*` / `screen-*` / `smoke-*`. The held-out counts above are completed runs.

## 5. Still open
- **E2's** software versions.
- **Exact GPU driver version:** `hardware.txt` holds only the GPU name and memory. Probably not needed.
