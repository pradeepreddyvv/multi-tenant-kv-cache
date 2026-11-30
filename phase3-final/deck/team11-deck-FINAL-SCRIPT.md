# Team 11 presentation script (final, 2026-11-29 21:47 MST)
- **Deck:** `team11-deck-FINAL.pptx`, with `team11-deck-FINAL.pdf` beside it (25 slides).
- **Basis:**
  - built from `team11-deck-v2-DRAFT.pptx`, which is left unchanged;
  - every number matches the slide and its speaker notes;
  - each speaker's detailed notes stay in the .pptx.
- **User decisions (Nov 29, ~21:45):**
  - **Title:** "Multi-Tenant CPU KV-Cache Sharing: Quotas, Admission and Tenant Harm".
  - **Story sentence:** "On our replayed scan traces, second-sighting admission missed each prefix's first reuse, contributing to lower useful reuse than equal quotas."
  - **No further live talk is scheduled.** The deck only needs to be final and correct, so it shows no presentation date. The script and timings below are kept for reference only.
- **Timing (reference):**
  - the core talk is slides 1–17, about 16 minutes;
  - slides 18–25 are backup for Q&A.
- **Measured vs simulated:** latency results (E1, E2, E3-B) are measured live. Reuse and write results for the filters are CPU simulation, and each slide says so.
- **Speakers** are marked [SPEAKER: TBD], in case the deck is ever presented.

**If the talk must be shorter:**
- **About 12 min:** drop slides 9 and 10. Say one line instead: "the original adaptive policy churned: 205 share changes", and move the slides to backup.
- **About 10 min:** also merge slides 2 and 3 into one minute, and skip slide 16. Its points are already on slides 12–14.

---

## Core talk

### Slide 1: Title (20 s) [SPEAKER: TBD]
> We're Team 11. Our project asks how several applications should share one language model's cache in CPU memory. The short answer: equal quotas protected applications best when one-time traffic floods the cache. Adaptive quotas showed no consistent advantage. In simulation, admission cut writes but did not preserve more reuse.

### Slide 2: The problem (50 s)
> A tenant is one application or customer. Many requests start with the same text, a prefix, such as the same manual followed by different questions. The model can save its intermediate results, the KV cache, and reuse them for a matching prefix. That skips work and makes the first token come back faster. The GPU runs the model; a large CPU-memory tier holds reusable cache data. A quota is how much of that cache one application may keep. When space runs out, something has to be evicted, and that's where applications compete.

### Slide 3: Research questions (40 s)
> We ask three questions.
> - First: when does one shared pool help, and when do equal quotas protect applications better?
> - Second: can adaptive quotas improve on equal quotas? We choose a rule on one request sequence and test it on new ones.
> - Third, in CPU simulation: how do filters against one-time traffic trade useful reuse against cache writes?
>
> Protecting applications and writing less are different goals, so we report them separately.

### Slide 4: System design (55 s)
> Four applications send tagged requests. vLLM runs the Qwen model on the GPU, and LMCache stores KV data in CPU RAM. The teal parts are ours. A controller reads request statistics and picks each application's share. A quota checker enforces those shares about every 0.1 seconds. Enforcement is soft: data that's in active use can delay it.

### Slide 5: Original adaptive policy (55 s)
> Our first policy moved shares with demand. It averaged recent input volume, kept 20% of the cache as an equal floor, and handed out the other 80% by estimated demand. It skipped changes under 5% and moved at most 10% at a time. The baselines are equal, at 25% each, and fixed, which gives A half the cache however demand moves.

### Slide 6: Live test setup (60 s)
> All live tests ran on ASU Sol: one A100 80 GB GPU, Qwen2.5-32B, and a 128 GiB CPU cache. There are 256 prefixes of 4,096 tokens, about twice what the cache holds, so the cache must evict. We test three patterns: demand moves, spikes, and one-time requests, which we call scan. Each run fills the cache for 10 minutes, demand changes at 15 minutes, and the run ends at 20. Most important: we chose the rule on sequence 601 and tested it only on new sequences. The original study has 225 valid live runs.

> The cache was at least 95% full when measurement began in every equal and shared run, and at least 91% full in every V3 run.

### Slide 7: Precondition (55 s)
> First we checked that the system really stores and reuses 128 GiB. In a feasibility run with 614 validated requests, the median first-token wait was 0.18 seconds when the prefix was found and 1.77 seconds when it was missing. That shows reuse matters. These are observed groups, not a controlled speedup estimate.

Verified: 0.1764 / 1.7726 s in `stress-supplement.json` (REV-02).

### Slide 8: Original adaptive lost (70 s)
> The original adaptive policy lost on all three test sequences. Its median first-token wait was about 13% higher than equal, both before and after demand changed. The direction held on every sequence.

### Slide 9: Why: it stored less (55 s)
> The reason is churn. In seed 11, equal kept about 128 GiB of useful data, but adaptive averaged only 74 to 76. Adaptive made 205 share changes and its quotas evicted 351 GiB, against 207 for equal. It kept throwing away data it would need again.

Verified: 205 in `quota_updates.jsonl`; 351.44 vs 207.00 GiB and 73.95–76.10 GiB in `diagnosis.json` (REV-02).

### Slide 10: Cautious adaptive, V3 (65 s)
> So we built a cautious version, which we call V3 in our logs:
> - Half the cache becomes an equal floor of 16 GiB per application.
> - It counts only repeated prefixes, which shows where extra space can actually help.
> - It waits at least 30 seconds and 20 requests before changing anything.
>
> On the selection sequence, 601, it made 4 share changes, where the original made 204.

Verified (REV-02): 204 and 4 are both from the seed-601 screen; slide 9's 205 is seed 11.

### Slide 11: RQ2: V3 tied equal (70 s)
> On new sequences, V3 tied equal: 13 better, 12 worse and 11 ties, a mean change of −0.08 points. This is our main correction. The 19.9% gain we showed at the workshop came from the very sequence we used to choose the rule, and it did not replicate. We withdraw it. A teammate's 9 separate runs use a different metric, and we report them separately: V3 was faster before the shift and slower after it.

### Slide 12: RQ1: sharing helps on average, harms under scan (70 s)
> One shared pool beat equal by 2.4 to 4.7 points when demand moved or spiked, at every size. Under one-time requests it lost all 12 comparisons, and it harmed most applications: 3 of 4, 7 of 8, 10 of 16 and 14 of 32. Cautious adaptive harmed none under scan. So averages can hide one-sided harm, and we report every application.

### Slide 13: RQ3: filters vs equal quotas (80 s)
> Next we replayed our own live traces in a CPU simulator. It matched live reuse within 1.5 points for shared and equal, so we trust it for those two. Under scan, equal quotas kept the most useful reuse on every trace: 29% against 13 to 18% on synthetic traces, and 32% against 19 to 22% on real-document traces. Second-sighting admission cut cache writes a lot. But fewer writes don't mean faster responses. On our replayed scan traces, second-sighting admission missed each prefix's first reuse, contributing to lower useful reuse than equal quotas. This is simulation only; the filters never ran live.

### Slide 14: Limitation: correctness (60 s)
> We also checked whether cached outputs match recomputation. Served one at a time, they matched in every case, 20 of 20. Under concurrency, cache hits changed some tokens, even though repeated cache-off runs matched each other. Where they differed from cache-off, the first differing token was a near-tie. So correctness under concurrency is not established. We claim latency effects only, and agreement is not answer accuracy.

### Slide 15: Supplementary checks (45 s)
> Three supplementary checks:
> - **Real documents:** LooGLE-derived live runs, all 18 valid. Sharing again lost every scan comparison, −11.8 points with 3 of 4 applications harmed. Cautious adaptive stayed within 3 points of equal.
> - **Real traffic:** recorded Mooncake traffic and the filter simulations are complete, CPU only.
> - **V3 variant at 32 applications:** we stopped it at 5 of 9 runs for deadline and scope. On the one complete seed, the variant was 2.7 points below V3 and equal. That's descriptive only, and we draw no conclusion.

### Slide 16: Why (55 s)
> - Original adaptive lost to churn.
> - Cautious adaptive reacts late, and when every application reuses equally, the best possible gain is small.
> - A recency-based shared pool keeps every one-time prefix and pushes out ones that would be reused.
> - On replayed scan traces, admission missed each prefix's first reuse, which contributed to its lower reuse. That's simulation only.
>
> Equal quotas use who sent the request, a signal the filters don't have. The numbers are measured; these explanations are our inference.

Verified (REV-02): the 31 vs 37% lag is for 4 tenants (`lag.out.txt`); V3 made 0 quota changes in 9 of 9 held-out runs at 32 tenants.

### Slide 17: Conclusion (45 s)
> Our contribution is tenant quotas on vLLM plus LMCache, a measurement harness, and 225 live runs tested on held-out sequences. Sharing helps when demand moves but harms most applications under one-time requests, with real documents too. Cautious adaptation tied equal. In simulation, filters cut writes but kept less reuse. On our replayed scan traces, second-sighting admission missed each prefix's first reuse, contributing to lower useful reuse than equal quotas. Next, we'd test admission live only after correctness checks, and try uneven reuse, where equal quotas may lose. Quotas protect space; adaptation showed no consistent gain. Thank you.

---

## Backup slides: one-line answers for Q&A
| Slide | Likely question | Answer |
|---|---|---|
| 18 | "Were all apps slower under original adaptive?" | Yes: all four had a longer median wait in seed 11 after the shift. The samples are too small for tail claims |
| 19 | "Which versions? What are the limits?" | vLLM 0.19.2rc1, LMCache 0.4.4 with LRU eviction, PyTorch 2.11, CUDA 12.9; the same builds for E1 and E3. One model, one load level, no accuracy metric |
| 20 | "What do you build on?" | vLLM/PagedAttention (SOSP'23) and LMCache (arXiv). We use them; we don't reproduce their papers |
| 21 | "Are tenants really isolated?" | Earlier component tests: tags kept entries separate, and peers kept 42 MiB while A's limit changed. Not a security guarantee |
| 22 | "What do the policy names mean?" | Glossary: V3 = cautious adaptive; shared = no per-tenant quota |
| 23 | "Didn't simulation show big gains?" | Exploratory only. Overall winners still cut single apps' hit rates by 17–23 points |
| 24 | "Where did 19.9% come from?" | Selection sequence 601 only. The held-out result on slide 11 is the evidence |
| 25 | "Is this realistic?" | It's motivated by document Q&A and Mooncake (FAST'25). Real customer traffic and answer quality are unproven |

## Final changes (v2 → FINAL, 21:46 MST)
- **Slide 1:**
  - footer is now "Final version, revised after the workshop to match the final report." The [PENDING] list is removed, and there is no presentation date;
  - second tagline is now "Adaptive quotas showed no consistent advantage. In simulation, admission cut writes but did not preserve more reuse." It separates measured from simulated results.
- **Slide 13:** the key line is now "Missing each prefix's first reuse contributed to admission's lower reuse". It was "a toll our workload cannot repay".
- **Slide 16:** "On replayed scan traces, admission missed each prefix's first reuse, contributing to lower reuse. Simulation only."
- **Slide 17:**
  - evidence ends "In simulation, filters cut writes but kept less reuse.";
  - closing line is "Quotas protect space; adaptation showed no consistent gain.";
  - the notes now carry the chosen story sentence.
- **Notes on slide 1:** the draft marker is replaced; the title is confirmed and no talk is scheduled.
- **Checks:** validate.py passed. The Keynote PDF has 25 pages. Slides 1, 13, 16 and 17 were checked visually; slide 17 was shortened once to stop text overlapping.

## Changes from the previous draft deck (v1 → v2)
- **Slide 1:** the footer now lists the pending decisions.
- **Slide 6:** the occupancy fact is added: ≥95% full at 10 min in every equal and shared run.
- **Slide 10:** "204" is labeled as selection sequence 601.
- **Slide 14:** "near-ties" is limited to differences from cache-off.
- **Slide 15:** the footer now reads "six reruns, one first attempt" (it said seven reruns).
- **Slide 12:** the footer no longer contradicts the chart. Old text: "No rule is harmless".
- **Slide 15:** the E3-D one-seed result is added, marked descriptive.
- **Slide 19:** software versions added: vLLM, LMCache, PyTorch and CUDA.
- **Speaker notes:** [PENDING]/[v2] notes added on slides 1, 7, 9, 10, 15 and 19.
- **Checks:** validate.py passed; the Keynote PDF export was checked visually on the changed slides.
