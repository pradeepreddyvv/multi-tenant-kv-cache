# Progress report: LooGLE agreement worker (session "loogle-agreement")

Written 2026-11-29 17:07 MST at the coordinator's (finalize_DIS_ML) request. Labels: [M] measured, [I] inferred, [H] hypothesis.
Work folder: `.local-work/loogle-20261129/agreement/`. All times are MST.

## 1. Role
- **Who launched it:** the overnight LooGLE coordinator, via `loogle-20261129/launch/run-agreement.sh`. The prompt was `PROMPT-agreement.md` plus `SHARED-BRIEF.md`.
- **Later instructions:** Addenda 1–3 and two blocking coordinator messages refined the task. Addendum 4 was addressed to the v3prior worker, not to this one.
- **Task A:** prepare, but do not run, an output-agreement check. Question: does serving KV from LMCache's CPU tier change greedy outputs?
  - Conditions: cache off, cold, warm and after eviction.
  - Schedules: sequential and concurrent (max_num_seqs = 4), with 20 LooGLE-derived prompts.
  - Deliverables: script, sbatch and a test that runs without a GPU.
- **Task B:** write `FREEZE-loogle.md` before any LooGLE run. It holds the design, seeds 801–803 plus 899 for the pilot, gates, pilot pass criteria, endpoints, predictions with falsifiers, and the GPU budget. Then write `STATUS.md`.
- **Limits:** no Sol submission, no git, no publishing. Frozen repos are read-only. The coordinator owns Sol.

## 2. Timeline
- **03:36**: launch prompts written by the coordinator (file mtimes).
- **03:37**: session started (transcript time 10:37Z). Read the brief, the frozen N=32 repo, the rethink endpoints and results, and the workload worker's corpus.
- **03:39 / 03:41 / 03:46**: Addenda 1, 2 and 3 arrived and were applied:
  - Addendum 1: the "LooGLE-derived controlled workload" name, a concurrent condition, the pilot, and characterizing divergences.
  - Addendum 2: Sol facts (corpus inside the repo, offline HF, exact engine args).
  - Addendum 3: the authoritative overnight plan; avoid teammate seeds 811/823/839; the redesign around the teammate's concurrent warm-cache divergence.
- **~03:47–03:55**: two blocking coordinator messages arrived and were applied. Exact arrival times were not recorded; the file mtimes bound them.
  - Message 1: a missing corpus is fatal (CORPUS_MISSING); synthetic prompts need an explicit flag; outputs go outside the source folder.
  - Message 2: no SLURM_SUBMIT_DIR; resolve everything from `$ROOT`.
- **03:52–03:57**: final files written: `endpoints_loogle.py` and `blocks/` at 03:52–03:53, code and sbatch at 03:55, FREEZE and STATUS at 03:57. 24 local tests pass. A read-only deploy rehearsal passed.
- **04:15–04:47**: the coordinator ran the agreement job on Sol, job 2681788 on node sg028, with rc=0 [M].
  - Its `SHA256SUMS` match my STATUS hashes for `output_agreement.py`, the tests and the sbatch, and the corpus sha `eaa54653…` [M].
  - Run times: off-c1 6 min, lmcache-c1 11 min, off-c4 5 min, lmcache-c4 10 min. About 32 min of wall time in all, against the 0.7 A100-h estimate [M].
- **04:52**: context compaction. The session was then idle until this report request at 17:05.
- **Later (other sessions):** LooGLE pilot and matrix jobs ran (`progress-loogle-*`, `progress-lg1-n4-*`, plus fill and retry jobs in the same overnight folder). Their analysis is not this session's work and is not covered here.

## 3. Results produced
**Deliverables** (in `loogle-20261129/agreement/`; hashes in `STATUS.md`):
- `output_agreement.py`: run, plan and analyze.
  - Three schedules: seq, grp (4 together) and stg (fixed 2 s offsets).
  - Each schedule runs cache-off ×2, cold, warm, evict (with fresh fillers), and rewarm.
  - Hits and misses are checked with the frozen `check_request_attribution.classify`.
  - Reports cover exact agreement at 32 and 128 tokens, first divergence, top-2 logprob margin, overlapping requests, TTFT and a mechanical gate line.
- `agreement.sbatch`: built on `$ROOT`; CORPUS_MISSING gives exit 5; offline; outputs go to `$ROOT/agreement-results/`.
- `test_output_agreement.py`: 24 tests, OK locally [M]. The Sol job re-ran them and they passed [M] (`progress.log`: "unit tests ok").
- `FREEZE-loogle.md`: the pre-registration (sections 1–10, predictions H1–H6, budget about 9 A100-h, ceiling 12).
- `endpoints_loogle.py`: frozen endpoint code. It reproduces the published synthetic N=4 numbers exactly [M]:
  - shift 41.5 / 40.9 / 44.6, scan 22.4 / 23.7 / 11.2;
  - TPOT and joint SLA match the CSV;
  - the harm table matches.
- `blocks/`: the pilot block plus matrix blocks 801/802/803. Together they equal the workload worker's 18-row block exactly [M].
- `STATUS.md`: hand-off and coordinator steps.

**Agreement result**, from Sol job 2681788 (`.local-work/sol-recovery-20261125/overnight-20261129/loogle-20261129-run-20261129T105841Z/agreement-results/agreement-2681788/analysis.txt` and `agreement-report.json`):
- **Report status [M]:** the report is `valid: true` with no issues.
- **Attribution [M]:** every intended hit, miss and eviction was confirmed.
  - All 20 warm and rewarm requests hit.
  - All 20 cold and evicted requests missed.
  - All fillers missed.
  - Cache-off runs had no LMCache lines.
- **Sequential [M]:** 20/20 prompts are identical over 128 tokens in every condition (floor, cold, warm, evicted and rewarm against cache-off, and warm against cold).
- **Concurrent cache-off repeats [M]:** identical, 20/20, for both grp and stg.
- **Concurrent cache-off vs sequential cache-off [M]:** grp 10/20 identical at 128 tokens and 18/20 at 32; stg 8/20 at 128. Batch shape alone changes outputs without any cache.
- **grp [M]:**

  | Comparison | Identical at 128 tokens | Identical at 32 tokens |
  |---|---|---|
  | cold vs off | 20/20 | — |
  | evicted vs off | 20/20 | — |
  | warm vs off | 8/20 | 14/20 |
  | rewarm vs off | 6/20 | — |

- **stg [M]:** cold vs off 7/20, warm vs off 7/20 (16/20 at 32), evicted vs off 7/20, rewarm vs off 6/20, all at 128 tokens unless noted. In stg, even the cache-miss conditions diverge.
- **Margins [M]:** the top-2 logprob margin at the first divergence is small.
  - grp warm vs off: median 0.06, max 0.25.
  - stg cold vs off: median 0.0, max 0.25. Margins of 0 are exact BF16 ties.
  - grp vs seq, cache off: median 0.125, max 0.25.
- **Speed [M]:** warm is faster than cold in 20/20 prompts under every schedule. The median TTFT ratio is 0.03–0.09.
- **Gate line:** the mechanical gate printed "cache-specific divergence present: coordinator decides". That is literally true: the cache-off repeat at the same schedule was identical.
- **H6 under the frozen rule [I]:** H6 is *not falsified*.
  - Sequential agreement is 20/20.
  - Every concurrent divergence has margin < 0.5.
  - Cache-off grp/stg vs seq also diverge.
  - No divergence has margin > 2.
- **Mechanism [H]:** LMCache changes the prefill batch shape.
  - On a hit, only the suffix is computed.
  - In stg, store and lookup overhead also shifts arrival timing, so batch membership changes even on misses.
  - BF16 then flips near-tie tokens. Nothing suggests corrupted KV.

## 4. Decisions
**Coordinator and user decisions, as relayed:**
- the name "LooGLE-derived controlled workload";
- agreement ≠ accuracy;
- concurrency must be tested;
- teammate seeds are excluded;
- a missing corpus is fatal;
- everything resolves from `$ROOT`;
- the coordinator, not this worker, decides the matrix after a cache-specific gate.

**My own judgment calls:**
- **32 GiB agreement cache instead of 128.** It holds all 20 prompts (about 21 GiB), and 36 one-token fillers can force eviction quickly. This is recorded as a deviation in FREEZE section 6.
- **Fresh, unique fillers in every filler pass.** Reusing fillers would produce hits and fail to evict.
- **Fixed-offset staggered schedule (stg) in addition to grouped.** It is closer to the study's arrival pattern, and it later showed timing-driven divergence even on misses.
- **Request IDs without '-', and warm-up rows keyed per run.** Both are needed to match the frozen parser.
- **Pilot pass criteria P1–P5 fixed before any run.** They use synthetic-study reference values: hit TTFT 0.18–0.20 s, miss 1.30–1.73 s, 95% occupancy at 390–490 s.
- **Did not delete another worker's `__pycache__`** inside the frozen repo; flagged it instead.

## 5. Direction changes
- **Simple to concurrent design.** Initially: simple sequential cold/warm/evict comparisons. After Addendum 3 the design centred on the teammate's concurrent warm-cache divergence: identical fixed schedules, two cache-off repeats as a floor, and cross-schedule cache-off comparisons. The single sequential-only design was dropped.
- **Synthetic fallback removed.** Initially, a synthetic-prompt fallback when the corpus was missing. Removed on the coordinator's blocking request; it is now an explicit `--diagnostic-synthetic` with its own label.
- **Code lookup moved to `$ROOT`.** Initially, code was found via the submit directory. Changed to `$ROOT`-only with a read-only source folder.
- **Broader evidence scope.** Prompts now require a question whose evidence lies in the window, and all LooGLE runs are kept separate from the synthetic evidence sets.

## 6. Open items, blockers and risks before the Dec 5 deadline
- **The agreement result needs a written interpretation in the report.** State "output-equivalent when sequential; under concurrency, outputs differ on near-ties, and batch shape alone does the same without cache". Do not claim "bit-identical under load".
- **Possible follow-up (not run):** concurrent cache-off vs warm with batch composition pinned. This would separate "suffix-only prefill shape" from "timing changed the batch". It is optional, about 0.5 A100-h [I].
- **Matrix and pilot evidence** from other jobs must be checked against FREEZE P1–P5 and H1–H5 with `endpoints_loogle.py`. I have not seen those results. Retries and fill jobs exist in the folder; whether every one matched the frozen block rows needs checking.
- **Stray `__pycache__`** in `sol-recovery-20261125/scaling-n32-20261126/repo/scripts/`, not created by me. It is still unresolved.
- **Small sample:** 20 prompts and one model. The agreement claim does not generalize beyond Qwen2.5-32B BF16 with this vLLM/LMCache image.

## 7. Honest view
**What the project can claim now:**
- On this stack, serving prefixes from LMCache's CPU tier gives token-identical greedy outputs to recomputation when requests run one at a time. This holds for cold, warm, evicted and refilled caches: 20/20 prompts, 128 tokens [M].
- Cache hits cut TTFT by about 10–30× in these runs [M].

**What it cannot claim:**
- That outputs are unchanged under concurrent serving. With max_num_seqs 4, 30–70% of prompts differ somewhere within 128 tokens when the cache is on [M].
- Batching alone without the cache causes the same scale of change (50–60%) [M]. The divergences sit at near-tie tokens [M]. So the evidence points to BF16 batch-shape nondeterminism, not cache corruption. That is still [I]/[H]: no experiment yet isolates it.
- Anything about answer accuracy. Agreement is not accuracy, and no task scoring was done.
- Anything about the 128 GiB eviction pattern from this check. It used 32 GiB.
