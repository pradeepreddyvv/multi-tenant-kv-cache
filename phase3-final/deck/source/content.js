// Single source for speaker notes AND the script file (12-minute version).
// Evidence paths are relative to the project folder (DIS_ML_Main/).
// words/secs/cum: planning model 110 words per minute + 2 s per slide.
module.exports = [
 {
  "n": 1,
  "who": "Pradeep",
  "title": "Title",
  "time": "27 s",
  "core": true,
  "say": "Hi, we're Team 11: Pradeep, Akshith and Jauwaad. When several applications share one language-model server, how should they share the memory that stores reusable work? I'll cover background and our system; Akshith, the policies and live results; Jauwaad, real documents, simulations, limits and the conclusion.",
  "ev": "Title and framing: .local-work/report-20261129/DRAFT-6p.md (title, abstract).",
  "words": 45,
  "secs": 27,
  "cum": 27
 },
 {
  "n": 2,
  "who": "Pradeep",
  "title": "Background: reusing work across requests",
  "time": "59 s",
  "core": true,
  "say": "An example: a support bot answers questions about one product manual. Every prompt starts with that manual, the prefix, followed by a short question. The model turns the prefix into keys and values, the KV cache; saving them lets the next question about the same manual skip that work. Each application or customer is a tenant. We care about time to first token: how long a user waits before the answer starts. In one run, the median wait was 0.18 seconds with the prefix cached and 1.77 seconds without. Those are observed groups, not a controlled test, but they show why cache space matters.",
  "ev": "Hit vs miss median TTFT 0.1764 s (n=288) vs 1.7726 s (n=326), run large32-stress01 (614 requests): .local-work/today-integration/supplemental-review/stress-supplement.json. 1 GiB per 4,096-token prefix (256 KiB/token): .local-work/report-20261129/versions-and-constants.md §3.",
  "words": 104,
  "secs": 59,
  "cum": 86
 },
 {
  "n": 3,
  "who": "Pradeep",
  "title": "The cache is too small for everyone",
  "time": "45 s",
  "core": true,
  "say": "The problem is space. Saved KV lives in CPU memory. Our tenants want to keep 256 GiB of prefixes, but the cache holds 128 GiB, so something must be evicted. Scan traffic makes this worse: one tenant sends prefixes used only once. In a shared pool that keeps the most recently used data, those prefixes push out ones other tenants would reuse. With equal quotas, they only fill that tenant's own share. So who should get the space?",
  "ev": "256 prefixes of 1 GiB vs 128 GiB budget (manifests budget_bytes 137438953472): .local-work/report-20261129/REV02-numbers-audit.md rows 1 and 10. Shared-pool eviction is LRU ('cache_policy': 'LRU' in 235 run logs): .local-work/rpt07-20261129/out-2706134/logged-cache-policy.txt.",
  "words": 78,
  "secs": 45,
  "cum": 131
 },
 {
  "n": 4,
  "who": "Pradeep",
  "title": "Three research questions",
  "time": "33 s",
  "core": true,
  "say": "We ask three questions. First, when does one shared pool help, and when do equal quotas protect tenants better? Second, can quotas that follow demand beat equal quotas on traffic they were not tuned on? Third, in CPU simulation only, how do scan-resistant policies trade useful reuse against cache writes? We report averages and every tenant.",
  "ev": "Research questions: .local-work/report-20261129/DRAFT-6p.md §1.",
  "words": 56,
  "secs": 33,
  "cum": 164
 },
 {
  "n": 5,
  "who": "Pradeep",
  "title": "What we built",
  "time": "44 s",
  "core": true,
  "say": "Here is the system: teal parts are ours, gray parts are reused. vLLM runs Qwen2.5-32B on one A100 GPU, and LMCache keeps saved KV in 128 GiB of CPU memory. We added tenant tags to the cache keys, a controller that sets each tenant's share, and an enforcer that evicts down to those shares about every tenth of a second. Quotas are soft: data in use can delay eviction. Akshith will now cover the policies and results.",
  "ev": "Architecture and ours-vs-reused split: .local-work/report-20261129/DRAFT-6p.md §4; Fig. 1 .local-work/report-20261129/figures/fig1-architecture.pdf. Enforcement interval 0.1 s: scripts/live_adaptive.py (interval_s: .1), cited in .local-work/report-20261129/REV02-numbers-audit.md row 12.",
  "words": 77,
  "secs": 44,
  "cum": 208
 },
 {
  "n": 6,
  "who": "Akshith",
  "title": "Ways to share the cache",
  "time": "52 s",
  "core": true,
  "say": "Thanks, Pradeep. We compare three ways to divide the cache. Equal quotas give every tenant the same share. The shared pool has no per-tenant limit and evicts the least recently used data. Our cautious adaptive policy, V3, keeps half the cache as an equal floor and slowly moves the other half toward tenants whose prefixes are reused. Only in simulation, we also test two scan-resistant policies: second-sighting admission, which stores data only when it is seen twice, and S3-FIFO, a published replacement policy that writes every miss into a small queue.",
  "ev": "Policy definitions and V3 constants: .local-work/report-20261129/versions-and-constants.md §2–§3 (policy/candidates.py sha256 2fc2e96e…). Filters: .local-work/mooncake-replay-20261129/FREEZE-mooncake.md, FREEZE-s3fifo.md.",
  "words": 91,
  "secs": 52,
  "cum": 260
 },
 {
  "n": 7,
  "who": "Akshith",
  "title": "Experimental setup and metrics",
  "time": "62 s",
  "core": true,
  "say": "Every live run uses one A100 GPU, a 128 GiB cache and 4,096-token prefixes of one GiB each. In the main study, a request is a prefix plus a 64-token random suffix; the real-document runs use real questions. A run lasts 20 minutes: ten to fill the cache, then demand changes at minute 15. We test shift, burst and scan. Attainment is the share of post-change requests whose first token arrives within one second of the request. A tenant is harmed if its attainment over minutes 10 to 20 is more than 5 percentage points below equal quotas. We chose policies on one sequence and tested them on new ones.",
  "ev": "Settings: .local-work/report-20261129/versions-and-constants.md §1; .local-work/rethink-20261126/second-reviewer-final-results.md (setup, windows, harm definition). Selection rule: .local-work/rethink-20261126/tools/select.py; FREEZE plans .local-work/rethink-20261126/FREEZE-*.md.",
  "words": 110,
  "secs": 62,
  "cum": 322
 },
 {
  "n": 8,
  "who": "Akshith",
  "title": "Sharing helps averages, harms under scan",
  "time": "44 s",
  "core": true,
  "say": "First result, on new test sequences. Under shift and burst, the shared pool beat equal quotas by 2.4 to 4.7 points at every size. Under scan, it lost all 12 paired comparisons. Per tenant, the shared pool harmed 3 of 4 tenants, 7 of 8, 10 of 16 and 14 of 32. That is many tenants, though under half at 32. Cautious adaptive harmed none under scan. An average gain can hide real harm to individual tenants.",
  "ev": "E1 held-out, seeds 602–604, 108 runs: .local-work/rethink-20261126/all-runs.json; cell means and harm counts in .local-work/report-20261129/figures/figure-data.txt (Fig 2 data) and .local-work/rethink-20261126/second-reviewer-final-results.md (balanced table). Shift/burst gains 2.38–4.74 pts: REV02-numbers-audit.md row 5.",
  "words": 77,
  "secs": 44,
  "cum": 366
 },
 {
  "n": 9,
  "who": "Akshith",
  "title": "Adaptive quotas: no consistent advantage",
  "time": "42 s",
  "core": true,
  "say": "Second, adaptive quotas. V3 looked better on the sequence we used to choose it. On new sequences, across 36 paired comparisons, it won 13, lost 12 and tied 11, with a mean difference of minus 0.08 points; the bars track each other in every cell. That is a descriptive comparison, not a formal equivalence test, but it shows no consistent advantage. Jauwaad will now check whether these results depend on our synthetic prompts.",
  "ev": "Development seed 601 screen: .local-work/rethink-20261126/HANDOFF.md §4.2. Held-out 13W/12L/11T, mean −0.08: .local-work/report-20261129/figures/figure-data.txt ('36 held-out comparisons'); REV02-numbers-audit.md row 4.",
  "words": 73,
  "secs": 42,
  "cum": 408
 },
 {
  "n": 10,
  "who": "Jauwaad",
  "title": "Real documents: the same pattern, live",
  "time": "47 s",
  "core": true,
  "say": "Thanks, Akshith. Here the prompts are real text: 4,096-token windows of LooGLE documents with real questions; tenants, arrivals and patterns stayed synthetic. All 18 runs were valid. Under scan, the shared pool reached 10.6 percent attainment against 22.4 for equal quotas, lost on every seed and harmed three of four tenants. V3 was close to equal, at 23.2. Under shift, paired differences were small: shared plus 0.5 points, V3 minus 2.9. So the scan problem is not an artifact of random prompts.",
  "ev": "E3-B (18/18 valid, seeds 801–803), Sol CPU job 2688288: .local-work/loogle-20261129/sol/cpu-validate-20261129/out-2688288/summary.json and endpoints.stdout.txt; frozen predictions .local-work/loogle-20261129/agreement/FREEZE-loogle.md §8.",
  "words": 82,
  "secs": 47,
  "cum": 455
 },
 {
  "n": 11,
  "who": "Jauwaad",
  "title": "Recorded traffic: small gains over LRU",
  "time": "40 s",
  "core": true,
  "say": "Now CPU simulation, not live serving. We replayed Mooncake's released request traces into one shared pool; they have no tenant IDs. Both scan-resistant policies beat plain LRU. Admission gained 0.3 to 1.5 points of useful hits and wrote about 99 percent less, because most tokens in these traces are never reused. S3-FIFO had the best hit rate but wrote almost as much as LRU, since it writes every miss.",
  "ev": "E3-C and PIV-01, reproduced on Sol CPU job 2688332: .local-work/mooncake-replay-20261129/RESULTS.md §1–§2 and RESULTS-PIV01.md §1 (table of 6 cases). Infinite-cache bound 37.4% / 57.1%.",
  "words": 69,
  "secs": 40,
  "cum": 495
 },
 {
  "n": 12,
  "who": "Jauwaad",
  "title": "Our traces: equal quotas kept most reuse",
  "time": "43 s",
  "core": true,
  "say": "Next, we replayed our own live traces. On 34 live shared and equal runs, simulated reuse was within 1.48 points of measured reuse. That check covers only these LRU-style setups, so the admission and S3-FIFO numbers are extrapolations, and gaps under about 1.5 points count as ties. Under scan, equal quotas kept the most reuse: on real-document traces, 31.8 percent, against 19.2 for shared, 21.8 for admission and 22.1 for S3-FIFO. Admission still wrote far less.",
  "ev": "PIV-02 bridge replay v2, Sol CPU job 2688331 (supersedes older tables in the same file): .local-work/loogle-20261129/workload/bridge/RESULTS-bridge.md §0; outputs .local-work/loogle-20261129/workload/bridge/sol-evidence/sol-output-v2-2688331/ (gate.json, predictions.json).",
  "words": 76,
  "secs": 43,
  "cum": 538
 },
 {
  "n": 13,
  "who": "Jauwaad",
  "title": "Why admission lost on our scan traces",
  "time": "40 s",
  "core": true,
  "say": "Why? Admission skips a prefix the first time it is seen, so its first reuse is always a miss; a later use hits only if the prefix is still retained. Every hit it lost relative to LRU was this kind of miss, not a history that was too short. So, on our replayed scan traces, second-sighting admission missed each prefix's first reuse, contributing to lower useful reuse than equal quotas.",
  "ev": "Mechanism: .local-work/loogle-20261129/workload/bridge/RESULTS-bridge.md §0 'Mechanism' and diagnostics.json (all 34 runs; ghost median ages 318–382 s; E1 scan misses 11–19 vs protective hits 9–11; E3-B scan misses 8–10 vs protective hits 8–17).",
  "words": 70,
  "secs": 40,
  "cum": 578
 },
 {
  "n": 14,
  "who": "Jauwaad",
  "title": "Limitation: outputs under concurrency",
  "time": "41 s",
  "core": true,
  "say": "One limitation. Served one at a time, cached outputs matched recomputation exactly, 20 of 20. With four requests together, some cached outputs differed, starting at near-tie tokens, while repeated cache-off runs matched each other. Batching may change the numerics, but we did not test that, so we cannot rule out a cache bug. Every latency run generates exactly 32 tokens, so our results describe latency in the tested setups, not answer correctness.",
  "ev": "E3-A agreement, Sol GPU job 2681788: .local-work/sol-recovery-20261125/overnight-20261129/agreement-2681788/agreement-2681788/agreement-report.json and analysis.txt. Near-tie margin 0.0–0.25 for divergences from cache-off.",
  "words": 72,
  "secs": 41,
  "cum": 619
 },
 {
  "n": 15,
  "who": "Jauwaad",
  "title": "Insights and future work",
  "time": "31 s",
  "core": true,
  "say": "What we learned: equal quotas are a strong default when tenants reuse alike; report every tenant, not just averages; moving cache space costs refills; and fewer writes is not the same as more reuse or lower latency. Next: test admission live after resolving the concurrency question, and try tenants whose reuse differs widely.",
  "ev": "Insights and future work: .local-work/report-20261129/DRAFT-6p.md §7–§8. Refill cost: appendix slide on the first adaptive policy.",
  "words": 53,
  "secs": 31,
  "cum": 650
 },
 {
  "n": 16,
  "who": "Jauwaad",
  "title": "Conclusion",
  "time": "40 s",
  "core": true,
  "say": "To conclude: sharing helped averages but harmed many tenants under scan, with synthetic and real documents. Adaptive quotas showed no consistent advantage. In simulation, admission cut writes sharply, but on our scan traces equal quotas kept more reuse. Our limits: one model and one load level, admission only simulated, no FairCache reproduction, no answer-accuracy metric, and output agreement under concurrency still open. Thank you; we're happy to take questions.",
  "ev": "Summary of slides 8–14; limitations .local-work/report-20261129/DRAFT-6p.md §8.",
  "words": 69,
  "secs": 40,
  "cum": 690
 },
 {
  "n": 17,
  "who": "Pradeep",
  "title": "Appendix: Our first adaptive policy lost to churn",
  "time": "backup",
  "core": false,
  "say": "Before V3, our first adaptive policy moved quotas with recent request volume, keeping only 20 percent as an equal floor. It lost to equal quotas in all 9 paired comparisons. The reason was churn: in one run it changed shares 205 times, its quotas evicted 351 GiB against 207 for equal, and it held only 74 to 76 of 128 GiB on average. It kept throwing away data it needed again. This is a mechanism explanation, not a controlled ablation.",
  "ev": "Original comparison (seeds 11/29/47) and seed-11 diagnosis: summary-and-handoff/02-results.md §4; .local-work/report-20261129/REV02-numbers-audit.md (205 from quota_updates.jsonl; 351.44 vs 207.00 GiB and 73.95–76.10 GiB from diagnosis.json)."
 },
 {
  "n": 18,
  "who": "Akshith",
  "title": "Appendix: Main live study (E1): every held-out cell",
  "time": "backup",
  "core": false,
  "say": "This table lists every held-out cell of the main live study: attainment over minutes 15 to 20 for equal, V3 and shared, V3's wins, losses and ties against equal over three seeds, and the number of harmed tenants. The main study has 225 valid runs in total; 114 of them are on held-out seeds, and this balanced table uses 108. The four-tenant shift cell was also run on two extra seeds, which we report separately and do not mix into this table.",
  "ev": ".local-work/rethink-20261126/second-reviewer-final-results.md (balanced held-out table); .local-work/rethink-20261126/all-runs.json (225 valid runs: 27 original, 84 development screen, 108 balanced held-out, 6 held-out extension)."
 },
 {
  "n": 19,
  "who": "Akshith",
  "title": "Appendix: Separate nine-run study (E2, Akshith)",
  "time": "backup",
  "core": false,
  "say": "Akshith ran a separate nine-run study on three other seeds with four tenants and a demand shift. It measures median time to first token rather than attainment, so we keep it separate from the main study. Cautious adaptive was faster than equal before the shift on all three seeds and slower after it on all three, though two of those gaps were only a few milliseconds. The new busiest tenant's quota took 177 to 264 seconds to overtake the old one's, and tenant D waited 449 to 970 milliseconds longer after the shift.",
  "ev": ".local-work/pr9-review-20261128/README.md and pressure-results.csv (tenant D: 1162.68−192.52, 1735.45−1286.65, 1183.17−500.65 ms)."
 },
 {
  "n": 20,
  "who": "Pradeep",
  "title": "Appendix: Adaptive variant at 32 tenants (v3n): incomplete",
  "time": "backup",
  "core": false,
  "say": "At 32 tenants, we observed V3 making no quota changes; its fixed prior and its movement threshold are possible contributors. We built a variant, v3n, with a weaker prior, and pre-registered predictions for it. Only five of nine planned runs completed, so the frozen analysis reports the set as invalid. On the one complete seed, v3n made 22 quota moves, as predicted, and was 2.7 points below both V3 and equal. With one seed, this is descriptive only, and we draw no conclusion.",
  "ev": "E3-D, Sol CPU job 2703857: .local-work/v3-prior-20261129/sol-cpu-ana04-20261129/out-2703857/ (live-v3n-analysis-valid5.json, live-v3n-analysis-seed851.json, live-v3n-replay.json); plan .local-work/v3-prior-20261129/FREEZE-v3n.md."
 },
 {
  "n": 21,
  "who": "Akshith",
  "title": "Appendix: Cautious adaptive (V3) constants",
  "time": "backup",
  "core": false,
  "say": "These are V3's exact settings, taken from the code used in every run. The same file is byte-identical in the main study and the real-document study.",
  "ev": "policy/candidates.py sha256 2fc2e96eb70d42aac593833986f85f7d0498f83f1473fed1ce5c1c09e7a1dbc7; .local-work/report-20261129/versions-and-constants.md §3."
 },
 {
  "n": 22,
  "who": "Pradeep",
  "title": "Appendix: System details and cache fill",
  "time": "backup",
  "core": false,
  "say": "Software versions come from the container used for every live run, and the same vLLM and LMCache build string appears in every LMCache start-up log across the main and real-document studies. On the right: how full the cache was when measurement began, at minute 10. It was at least 95 percent full in every equal and shared run, and at least 91 percent in every V3 run; every run in that table peaked at 100 percent.",
  "ev": "Sol CPU job 2706134: .local-work/rpt07-20261129/out-2706134/env.txt, logged-versions.txt (286 inits), logged-cache-policy.txt (235 logs), occupancy-at-warmup.tsv, occ-summary-by-policy.txt."
 },
 {
  "n": 23,
  "who": "Jauwaad",
  "title": "Appendix: Recorded-traffic numbers (CPU simulation)",
  "time": "backup",
  "core": false,
  "say": "The full simulation table for the recorded Mooncake traffic: useful token hit rate and data written per hour for LRU, second-sighting admission and S3-FIFO. A hit counts only if every earlier block of that request also hit. This admission configuration underfilled the cache at 64 and 128 GiB, and history-size sensitivity remains a limitation.",
  "ev": ".local-work/mooncake-replay-20261129/RESULTS-PIV01.md §1; .local-work/mooncake-replay-20261129/RESULTS.md §2."
 },
 {
  "n": 24,
  "who": "Any presenter",
  "title": "Appendix: Glossary",
  "time": "backup",
  "core": false,
  "say": "A short glossary of the terms we use.",
  "ev": "Definitions: .local-work/report-20261129/DRAFT-6p.md §2–§5."
 },
 {
  "n": 25,
  "who": "Any presenter",
  "title": "Appendix: References",
  "time": "backup",
  "core": false,
  "say": "The systems, datasets and traces we build on or compare against. We use vLLM and LMCache as components; we did not reproduce their papers or FairCache.",
  "ev": ".local-work/report-20261129/DRAFT-6p.md References."
 }
];
