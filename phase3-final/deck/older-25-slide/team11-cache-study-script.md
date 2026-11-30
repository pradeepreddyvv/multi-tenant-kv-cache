# Multi-Tenant CPU KV-Cache Sharing: Quotas, Admission and Tenant Harm
## Presentation script (CSE 598, Team 11)

- **Deck:** `team11-cache-study.pptx` (PDF: `team11-cache-study-final.pdf`, exported from PowerPoint). 16 core slides, then 9 appendix slides for questions.
- **Length:** about 15½ minutes for slides 1–16 at the times shown.
- **Speakers:** three presenters, about 5 minutes each. The split follows each person's workstream and is a proposal: swap names freely, but keep the handoff sentences, which are part of the spoken text.

| Presenter | Slides | Topic | Time |
|---|---|---|---|
| Pradeep | 1–5 | Opening, background, the problem, research questions, the system we built | ~4 min 15 s |
| Akshith | 6–9 | Policies compared, setup and metrics, main live results (sharing and adaptive quotas) | ~4 min 25 s |
| Jauwaad | 10–14 | Real-document check, the two simulations, the admission mechanism, the concurrency limitation | ~5 min 15 s |
| Akshith | 15 | Insights and future work | ~50 s |
| Pradeep | 16 | Conclusion, then invites questions | ~40 s |

**Handoffs (already written into the spoken text):**

- **Slide 5 → 6:** Pradeep: "Now Akshith will explain the policies…" → Akshith: "Thanks, Pradeep."
- **Slide 9 → 10:** Akshith: "…and Jauwaad will walk you through that." → Jauwaad: "Thanks, Akshith."
- **Slide 14 → 15:** Jauwaad: "Akshith will now pull together what we learned." → Akshith: "Thanks, Jauwaad."
- **Slide 15 → 16:** Akshith: "Pradeep will close." → Pradeep: "Thanks, Akshith."
- **Speaker notes:** each slide's notes contain exactly the spoken text and the evidence line below.
- **Evidence lines:** these are for the presenters, not to read aloud. Paths are relative to the project folder (`DIS_ML_Main/`).
- **Units:** "GiB" is read as "gibibytes" (2^30 bytes). The GPU's "80 GB" is its product memory size.
- **Badges on the slides:**
  - "LIVE GPU RUNS" marks measured results;
  - "CPU SIMULATION" marks simulated ones. Never combine the two in one sentence.

---

## Core talk

### Slide 1: Title (30 s)

Speaker: Pradeep

Hi, we're Team 11: Venkata Pradeep Reddy Venuthurla, Akshith Reddy Ganta and Jauwaad Shams. Our project looks at a practical question in large-language-model serving. When several applications share one model server, how should they share the memory that stores reusable work? I'll start with some background and the system we built. Akshith will then cover the policies we compared, how we measured them and our main live results. Jauwaad will cover the real-document check, the simulations and our main limitation.

Evidence: Title and framing: .local-work/report-20261129/DRAFT-6p.md (title, abstract).

### Slide 2: Background: reusing work across requests (65 s)

Speaker: Pradeep

First, some vocabulary, using an example. Picture a support bot that answers questions about one long product manual. Every request starts with the same manual, which we call the prefix, followed by a short question. Before answering, the model processes the whole prompt and produces intermediate results called keys and values, the KV cache. If we save the KV for the manual, the next question about the same manual can skip that work. We call each application or customer a tenant. The number we care about is time to first token: how long a user waits before the answer starts. In our system, when the prefix was found in the cache, the median wait was 0.18 seconds. When it was missing, it was 1.77 seconds. Those are two groups of requests from one run, not a controlled speed-up test, but they show why cache space matters.

Evidence: Hit vs miss median TTFT 0.1764 s (n=288) vs 1.7726 s (n=326), run large32-stress01 (614 requests): .local-work/today-integration/supplemental-review/stress-supplement.json. 1 GiB per 4,096-token prefix (256 KiB/token): .local-work/report-20261129/versions-and-constants.md §3.

### Slide 3: The cache is too small for everyone (60 s)

Speaker: Pradeep

The catch is that this memory is limited. GPU memory is small, so systems like LMCache keep saved KV in the server's CPU memory. That is bigger, but still not enough. In our setup, the tenants together have 256 GiB of prefixes they would like to keep, and the CPU cache holds 128 GiB. So something must be evicted, and that is where tenants compete. It gets worse with what we call scan traffic: one tenant sends prefixes that are used only once, for example a new document with every request. In one shared pool that keeps the most recently used data, those one-time prefixes push out prefixes that other tenants would have reused. With equal quotas, each tenant's one-time data can only fill that tenant's own share. So the question is: who should get the space?

Evidence: 256 prefixes of 1 GiB vs 128 GiB budget (manifests budget_bytes 137438953472): .local-work/report-20261129/REV02-numbers-audit.md rows 1 and 10. Shared-pool eviction is LRU ('cache_policy': 'LRU' in 235 run logs): .local-work/rpt07-20261129/out-2706134/logged-cache-policy.txt.

### Slide 4: Three research questions (40 s)

Speaker: Pradeep

That gives us three questions. One: when does a single shared pool help, and when do equal per-tenant quotas protect tenants better? Two: can quotas that follow demand beat equal quotas on traffic they were not tuned on? Three, studied in CPU simulation: how do scan-resistant cache policies for one shared pool trade useful reuse against how much data gets written into the cache? Throughout, we report the average and every individual tenant, because an average can hide a tenant that is being hurt.

Evidence: Research questions: .local-work/report-20261129/DRAFT-6p.md §1.

### Slide 5: What we built (60 s)

Speaker: Pradeep

Here is the system. The parts in teal are ours; the gray parts are existing software we reused. A seeded trace generator produces tagged requests for each tenant. vLLM runs the Qwen2.5 32-billion-parameter model on one A100 GPU, and LMCache stores saved KV in 128 GiB of CPU memory. We added tenant tags to the cache keys so each tenant's entries are kept apart. A controller reads request statistics and chooses each tenant's share, and a quota enforcer evicts data down to those shares about every tenth of a second. Enforcement is soft: data that is in active use can delay it. Telemetry flows into our analyzer, and the same traces can be replayed through a CPU cache simulator. Now Akshith will explain the policies we compared and how we measured them.

Evidence: Architecture and ours-vs-reused split: .local-work/report-20261129/DRAFT-6p.md §4; Fig. 1 .local-work/report-20261129/figures/fig1-architecture.pdf. Enforcement interval 0.1 s: scripts/live_adaptive.py (interval_s: .1), cited in .local-work/report-20261129/REV02-numbers-audit.md row 12.

### Slide 6: Ways to share the cache (60 s)

Speaker: Akshith

Thanks, Pradeep. We compare three ways to divide the space. Equal quotas give each tenant the same share, a quarter each with four tenants. The shared pool has no per-tenant limit; LMCache simply evicts the least recently used data. Our cautious adaptive policy, which we call V3, keeps half the cache as an equal floor and moves the other half toward tenants whose prefixes are being reused, slowly and in small steps. Separately, we studied two scan-resistant cache policies for a shared pool, only in simulation. Second-sighting admission stores data only when it is seen a second time within a bounded history. S3-FIFO is a published replacement policy: every miss is written into a small queue, and data moves to the main queue only if it is reused. The key distinction: quotas decide how much space each tenant gets; scan-resistant policies decide what one shared pool keeps.

Evidence: Policy definitions and V3 constants: .local-work/report-20261129/versions-and-constants.md §2–§3 (policy/candidates.py sha256 2fc2e96e…). Filters: .local-work/mooncake-replay-20261129/FREEZE-mooncake.md, FREEZE-s3fifo.md.

### Slide 7: Experimental setup and metrics (70 s)

Speaker: Akshith

All live runs used ASU's Sol cluster: one A100 GPU with 80 GB of memory, the Qwen2.5-32B model and a 128 GiB CPU cache. Each prefix is 4,096 tokens, exactly one GiB of KV. In the main study, each request is a prefix plus a 64-token random suffix; the real-document runs use real questions instead. Requests arrive about once every two seconds, and each run lasts 20 minutes: the first 10 fill the cache, demand changes at minute 15, and we measure until minute 20. We test three traffic patterns: shift, where the busiest tenant changes; burst, a short surge; and scan, where one tenant sends one-time prefixes. Our main metric is attainment: the share of requests whose first token arrives within one second, measured after the change. A tenant counts as harmed if, over the full measured window from minute 10 to 20, its attainment is more than 5 percentage points below what it gets under equal quotas. Every policy replays the same request sequence, and we chose our policy on one development sequence and tested it on new ones.

Evidence: Settings: .local-work/report-20261129/versions-and-constants.md §1; .local-work/rethink-20261126/second-reviewer-final-results.md (setup, windows, harm definition). Selection rule: .local-work/rethink-20261126/tools/select.py; FREEZE plans .local-work/rethink-20261126/FREEZE-*.md.

### Slide 8: Sharing helps averages, harms under scan (70 s)

Speaker: Akshith

Our first result, from the main live study on new test sequences. When demand shifted or burst, the shared pool beat equal quotas by 2.4 to 4.7 points at every size, because space simply follows demand. Under scan, it was the opposite. On the left, shared, in orange, falls well below equal at every size, and it lost all 12 paired comparisons. On the right is the per-tenant view: under scan the shared pool harmed 3 of 4 tenants, 7 of 8, 10 of 16 and 14 of 32. That is many tenants, though at 32 it is under half. Cautious adaptive harmed none under scan. So an average gain can hide real harm to individual tenants.

Evidence: E1 held-out, seeds 602–604, 108 runs: .local-work/rethink-20261126/all-runs.json; cell means and harm counts in .local-work/report-20261129/figures/figure-data.txt (Fig 2 data) and .local-work/rethink-20261126/second-reviewer-final-results.md (balanced table). Shift/burst gains 2.38–4.74 pts: REV02-numbers-audit.md row 5.

### Slide 9: Adaptive quotas: no consistent advantage (65 s)

Speaker: Akshith

Second question: can adaptive quotas do better? We chose V3 on a development sequence, where, averaged over the three traffic patterns, it looked better than equal at four and eight tenants. Then we tested it on new sequences. Across 36 paired comparisons, V3 won 13, lost 12 and tied 11, with a mean difference of minus 0.08 points. In the chart, the indigo and teal bars track each other in every cell. This is a descriptive comparison, not a formal equivalence test, but it shows no consistent advantage. Next, we checked whether these findings depend on our synthetic prompts, and Jauwaad will walk you through that.

Evidence: Development seed 601 screen: .local-work/rethink-20261126/HANDOFF.md §4.2. Held-out 13W/12L/11T, mean −0.08: .local-work/report-20261129/figures/figure-data.txt ('36 held-out comparisons'); REV02-numbers-audit.md row 4.

### Slide 10: Real documents: the same pattern, live (70 s)

Speaker: Jauwaad

Thanks, Akshith. For this check, the prompts used real text: 4,096-token windows of documents from the LooGLE long-document dataset, with real questions. Tenants, arrival times and patterns stayed synthetic, so only the content changed. All 18 runs were valid, on three new seeds. Under scan, the shared pool reached only 10.6 percent attainment against 22.4 for equal quotas. It lost on all three seeds and harmed three of the four tenants, by 15 to 25 points. Cautious adaptive was close to equal, at 23.2. Under shift, the differences were small: on paired seeds, shared was 0.5 points above equal and V3 was 2.9 points below. Even so, sharing helped one tenant while hurting two others. So the scan problem is not an artifact of random prompts.

Evidence: E3-B (18/18 valid, seeds 801–803), Sol CPU job 2688288: .local-work/loogle-20261129/sol/cpu-validate-20261129/out-2688288/summary.json and endpoints.stdout.txt; frozen predictions .local-work/loogle-20261129/agreement/FREEZE-loogle.md §8.

### Slide 11: Recorded traffic: filters help a little (60 s)

Speaker: Jauwaad

Now the third question, and this part is CPU simulation, not live serving. We replayed two traces of real request traffic released by Mooncake: about 12,000 conversation requests and 23,600 tool-and-agent requests, at cache sizes of 64, 128 and 256 GiB. These traces have no tenant IDs, so this models one shared pool. Both scan-resistant policies beat plain LRU in every case. Second-sighting admission gained 0.3 to 1.5 points of useful hits and wrote about 99 percent less data into the cache, because three quarters of the tokens in these traces are never reused. S3-FIFO had the highest hit rate in all six cases, but wrote only 0.4 to 2.5 percent less, because S3-FIFO writes every miss into its small queue.

Evidence: E3-C and PIV-01, reproduced on Sol CPU job 2688332: .local-work/mooncake-replay-20261129/RESULTS.md §1–§2 and RESULTS-PIV01.md §1 (table of 6 cases). Infinite-cache bound 37.4% / 57.1%.

### Slide 12: Our traces: equal quotas kept most reuse (70 s)

Speaker: Jauwaad

Does the same hold on our own workloads? We replayed our live traces through the simulator. First, a check: on 34 live runs with the shared pool or equal quotas, simulated reuse was within 1.48 points of what we measured live. That check covers only these LRU-style configurations; admission and S3-FIFO never ran live, so their numbers are extrapolations, and we treat differences under about one and a half points as ties. Under scan, equal quotas kept the most useful reuse on both evidence sets, which we show separately. On the real-document traces: 31.8 percent for equal, 19.2 for shared, 21.8 for second-sighting admission and 22.1 for S3-FIFO. Admission still wrote far less, 59 versus 506 GiB per run. Under shift and burst, the gaps were small, a few points at most. Why did admission fall short here, when it helped on Mooncake?

Evidence: PIV-02 bridge replay v2, Sol CPU job 2688331 (supersedes older tables in the same file): .local-work/loogle-20261129/workload/bridge/RESULTS-bridge.md §0; outputs .local-work/loogle-20261129/workload/bridge/sol-evidence/sol-output-v2-2688331/ (gate.json, predictions.json).

### Slide 13: Why admission lost on our scan traces (60 s)

Speaker: Jauwaad

We measured the mechanism in the replay. With second-sighting admission, a prefix is not stored the first time it is seen, so its first reuse is always a miss; the third use can hit if the prefix is still retained. Every hit that LRU got and admission missed was exactly this kind of miss, and none came from the history being too short: under scan, remembered entries lived a median of five to six minutes. On our synthetic scan traces, these misses outnumbered the hits admission protected, so it fell below even the shared pool. On the real-document traces, the two were closer, so admission beat shared on two of three traces, but stayed about ten points below equal. In short: on our replayed scan traces, second-sighting admission missed each prefix's first reuse, contributing to lower useful reuse than equal quotas. Equal quotas protect space using who sent the request, a signal these shared-pool policies don't use.

Evidence: Mechanism: .local-work/loogle-20261129/workload/bridge/RESULTS-bridge.md §0 'Mechanism' and diagnostics.json (all 34 runs; ghost median ages 318–382 s; E1 scan misses 11–19 vs protective hits 9–11; E3-B scan misses 8–10 vs protective hits 8–17).

### Slide 14: Limitation: outputs under concurrency (55 s)

Speaker: Jauwaad

We also checked whether serving from the cache changes the generated text. We ran 20 real-document prompts, 128 tokens each, with the cache off, cold, warm, after eviction, and re-warmed. Served one at a time, cached outputs matched recomputation exactly, 20 of 20 in every state. With four requests running together, some cached outputs differed, even though repeating the cache-off run matched itself 20 of 20. The differences began at near-tie tokens, where the top two choices were almost equally likely. One hypothesis is that a cache hit changes batch composition and therefore the floating-point numerics; we did not test that, so it does not rule out a cache bug. So correctness under concurrent cached serving is not established. Every latency run generates exactly 32 tokens, which controls generation length, so our results characterize latency in the tested configurations; they do not establish answer correctness. And agreement is not the same as answer accuracy. Akshith will now pull together what we learned.

Evidence: E3-A agreement, Sol GPU job 2681788: .local-work/sol-recovery-20261125/overnight-20261129/agreement-2681788/agreement-2681788/agreement-report.json and analysis.txt. Near-tie margin 0.0–0.25 for divergences from cache-off.

### Slide 15: Insights and future work (50 s)

Speaker: Akshith

Thanks, Jauwaad. What do we take away? Equal quotas are a strong default when tenants reuse their data similarly. Averages are not enough: report every tenant. Moving cache space has a cost, because evicted data must be refilled; in our tests, how long a demand change lasts compared with the time to detect it and refill was a key design consideration for adaptive quotas. And fewer writes, more reuse and lower latency are different goals. For future work, we would test admission live, but only after resolving the concurrency question; try workloads where tenants reuse very differently, where equal quotas may lose; size admission history to how far apart reuses are, or make it tenant-aware; and add more load levels, more models and an answer-quality metric. Pradeep will close.

Evidence: Insights and future work: .local-work/report-20261129/DRAFT-6p.md §7–§8. Refill cost: appendix slide on the first adaptive policy.

### Slide 16: Conclusion (40 s)

Speaker: Pradeep

Thanks, Akshith. To conclude: sharing one pool helps averages under shifting demand, but under scan it harmed many tenants, in synthetic and real-document runs. Cautious adaptive quotas showed no consistent advantage over equal quotas on new traffic. In simulation, admission cut writes sharply and helped slightly on recorded traffic, but on our scan traces equal quotas kept more reuse. The limits: one model and one load level, admission only in simulation, no reproduction of FairCache, no answer-accuracy metric, and output agreement under concurrency still open. Thank you. All three of us are happy to take questions.

Evidence: Summary of slides 8–14; limitations .local-work/report-20261129/DRAFT-6p.md §8.

---

## Appendix slides (use only when asked)

### Slide 17: our first adaptive policy and churn

Speaker: Pradeep

Before V3, our first adaptive policy moved quotas with recent request volume, keeping only 20 percent as an equal floor. It lost to equal quotas in all 9 paired comparisons. The reason was churn: in one run it changed shares 205 times, its quotas evicted 351 GiB against 207 for equal, and it held only 74 to 76 of 128 GiB on average. It kept throwing away data it needed again. This is a mechanism explanation, not a controlled ablation.

Evidence: Original comparison (seeds 11/29/47) and seed-11 diagnosis: summary-and-handoff/02-results.md §4; .local-work/report-20261129/REV02-numbers-audit.md (205 from quota_updates.jsonl; 351.44 vs 207.00 GiB and 73.95–76.10 GiB from diagnosis.json).

### Slide 18: main live study, every cell

Speaker: Akshith

This table lists every held-out cell of the main live study: attainment after the change for equal, V3 and shared, V3's wins, losses and ties against equal over three seeds, and the number of harmed tenants. The main study has 225 valid runs in total; 114 of them are on held-out seeds, and this balanced table uses 108. The four-tenant shift cell was also run on two extra seeds, which we report separately and do not mix into this table.

Evidence: .local-work/rethink-20261126/second-reviewer-final-results.md (balanced held-out table); .local-work/rethink-20261126/all-runs.json (225 valid runs: 27 original, 84 development screen, 108 balanced held-out, 6 held-out extension).

### Slide 19: separate nine-run study

Speaker: Akshith

Akshith ran a separate nine-run study on three other seeds with four tenants and a demand shift. It measures median time to first token rather than attainment, so we keep it separate from the main study. Cautious adaptive was faster than equal before the shift on all three seeds and slower after it on all three, though two of those gaps were only a few milliseconds. The new busiest tenant's quota took 177 to 264 seconds to overtake the old one's, and tenant D waited 449 to 970 milliseconds longer after the shift.

Evidence: .local-work/pr9-review-20261128/README.md and pressure-results.csv (tenant D: 1162.68−192.52, 1735.45−1286.65, 1183.17−500.65 ms).

### Slide 20: adaptive variant at 32 tenants

Speaker: Pradeep

At 32 tenants, we observed V3 making no quota changes; its fixed prior and its movement threshold are possible contributors. We built a variant, v3n, with a weaker prior, and pre-registered predictions for it. Only five of nine planned runs completed, so the frozen analysis reports the set as invalid. On the one complete seed, v3n made 22 quota moves, as predicted, and was 2.7 points below both V3 and equal. With one seed, this is descriptive only, and we draw no conclusion.

Evidence: E3-D, Sol CPU job 2703857: .local-work/v3-prior-20261129/sol-cpu-ana04-20261129/out-2703857/ (live-v3n-analysis-valid5.json, live-v3n-analysis-seed851.json, live-v3n-replay.json); plan .local-work/v3-prior-20261129/FREEZE-v3n.md.

### Slide 21: cautious adaptive (V3) constants

Speaker: Akshith

These are V3's exact settings, taken from the code used in every run. The same file is byte-identical in the main study and the real-document study.

Evidence: policy/candidates.py sha256 2fc2e96eb70d42aac593833986f85f7d0498f83f1473fed1ce5c1c09e7a1dbc7; .local-work/report-20261129/versions-and-constants.md §3.

### Slide 22: system details and cache fill

Speaker: Pradeep

Software versions come from the container used for every live run, and the same vLLM and LMCache build string appears in every LMCache start-up log across the main and real-document studies. On the right: how full the cache was when measurement began, at minute 10. It was at least 95 percent full in every equal and shared run, and at least 91 percent in every V3 run; every run in that table peaked at 100 percent.

Evidence: Sol CPU job 2706134: .local-work/rpt07-20261129/out-2706134/env.txt, logged-versions.txt (286 inits), logged-cache-policy.txt (235 logs), occupancy-at-warmup.tsv, occ-summary-by-policy.txt.

### Slide 23: recorded-traffic numbers

Speaker: Jauwaad

The full simulation table for the recorded Mooncake traffic: useful token hit rate and data written per hour for LRU, second-sighting admission and S3-FIFO. A hit counts only if every earlier block of that request also hit. This admission configuration underfilled the cache at 64 and 128 GiB, and history-size sensitivity remains a limitation.

Evidence: .local-work/mooncake-replay-20261129/RESULTS-PIV01.md §1; .local-work/mooncake-replay-20261129/RESULTS.md §2.

### Slide 24: glossary

Speaker: Any presenter

A short glossary of the terms we use.

Evidence: Definitions: .local-work/report-20261129/DRAFT-6p.md §2–§5.

### Slide 25: references

Speaker: Any presenter

The systems, datasets and traces we build on or compare against. We use vLLM and LMCache as components; we did not reproduce their papers or FairCache.

Evidence: .local-work/report-20261129/DRAFT-6p.md References.

---

## Short glossary

| Term | Meaning |
|---|---|
| Tenant | One application or customer sharing the server. |
| Prefix | The shared opening text of many prompts, such as a manual or document. |
| KV cache | The keys and values the model computed for a prefix, saved for reuse. |
| TTFT | Time to first token: how long until the answer starts. |
| Attainment | The share of requests whose first token arrives within 1 second. It is measured after the change, from minute 15 to minute 20. |
| Harmed tenant | A tenant whose attainment over the full measured window (minutes 10–20) is more than 5 percentage points below its value under equal quotas, pooled over seeds. |
| Shift / burst / scan | The busiest tenant changes / a short surge / one tenant sends prefixes used only once. |
| Equal quotas / shared pool / V3 | 1/N of the cache per tenant / no per-tenant limit, with LRU eviction / our cautious adaptive quotas. |
| admit2 | An admission filter that stores a block only on its second sighting within a bounded history. |
| S3-FIFO | A published replacement policy. Every miss is written into a small FIFO queue, and reused data moves to a main FIFO queue. |
| Held-out seed | A request sequence that was not used to choose the policy. |
| E1 / E2 / E3 | The main live study / a separate nine-run study / the supplementary checks (real documents, output agreement, simulations, a 32-tenant variant). They are never pooled. |

## Questions and answers

Suggested first answerer in brackets; anyone may add to an answer.

**Q: The shared pool is faster on average. Why not just use it?** [Akshith]

When demand shifted or burst, it was better, by 2.4 to 4.7 points. But under scan it lost all 12 paired comparisons. It harmed 3 of 4, 7 of 8, 10 of 16 and 14 of 32 tenants, and 3 of 4 with real documents. If a provider must protect every tenant, the average hides that risk (slides 8 and 10).

**Q: Is V3 equivalent to equal quotas?** [Akshith]

We didn't run a formal equivalence test. Descriptively, on new seeds V3 won 13, lost 12 and tied 11 of 36 comparisons, with a mean difference of −0.08 points. So it showed no consistent advantage (slide 9).

**Q: Why didn't adaptive quotas help?** [Akshith]

Our explanation is an inference. When every tenant reuses its data similarly, the best possible gain from moving space is small. V3 also reacts late: at four tenants, the new busiest tenant was on time for 31% of requests against 37% under equal in the first 100 s after the shift. At 32 tenants, we observed no quota changes. Our first adaptive policy lost to churn: it made 205 changes and evicted 351 GiB against 207 (slide 17).

**Q: Your prompts are synthetic. Does that matter?** [Jauwaad]

Synthetic prompts let us control cache behavior exactly. We repeated the key comparison with real LooGLE documents and questions: 18 of 18 runs were valid. Under scan, the shared pool still lost every seed (−11.8 points) and harmed 3 of 4 tenants (slide 10).

**Q: Did you run admission or S3-FIFO live?** [Jauwaad]

No, both were CPU simulation only. The simulator matched live reuse within 1.48 points on 34 live runs, but only for the shared pool and equal quotas. The admission and S3-FIFO numbers are extrapolations. We'd test admission live only after resolving the output-agreement question (slides 12 and 14).

**Q: Why did admission help on Mooncake but not on your traces?** [Jauwaad]

In the Mooncake traces, about three quarters of the tokens are never reused, so filtering them out pays off. In our traces, every non-scan prefix is reusable but reused only a few times. Admission's guaranteed miss on each prefix's first reuse contributed to its lower reuse there. Equal quotas protect space using tenant identity instead (slides 11 and 13).

**Q: Does the cache change the model's answers?** [Jauwaad]

Served one at a time, cached outputs were identical to recomputation in every state. With four requests running together, some outputs differed, starting at near-tie tokens. Correctness under concurrent cached serving is therefore not established, and we measured no answer-accuracy metric (slide 14).

**Q: How does this relate to FairCache?** [Pradeep]

FairCache is the closest related work: it studies cache-induced unfairness on vLLM with LMCache. We didn't install or reproduce it. Our result supports its premise that unmanaged sharing can harm tenants. Our tenants reuse their data equally, which is the setting where static quotas should lose least.

**Q: How many runs were there, and were they all held-out?** [Pradeep]

The main live study has 225 valid runs. 114 of them are on held-out seeds: 108 in the balanced comparison plus 6 extra. The rest were the original comparison and the development screen. The 18 real-document runs, the separate nine-run study and the 20-prompt agreement test are reported apart.

**Q: Does this generalize?** [Pradeep]

Only within what we tested: one model (Qwen2.5-32B), one load level, 4 to 32 tenants, and tenants that reuse alike. Tenant count and the busiest tenant's share also change together. Skewed reuse, more loads, more models and answer quality are future work (slide 15).

**Q: What does V3 cost to run?** [Akshith]

In the real-document runs, its decision code used about 7 ms of CPU per 20-minute run.
