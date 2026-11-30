# Multi-Tenant CPU KV-Cache Sharing: Quotas, Admission and Tenant Harm
## Practice script (CSE 598, Team 11): 13 slides, about 13 minutes

Practice version for the same 13-slide deck. The deck's speaker notes and the course script (`team11-cache-study-12min-script.md` / `.pdf`, 12-minute talk + 3-minute Q&A) keep the shorter 938-word text. Part 1 below is only what we say; timing, cues, pronunciation and evidence are in Part 2.

## Part 1 · Spoken script (read aloud)

### Slide 1 · Title · Pradeep

Hi, we're Team 11. I'm Pradeep, and with me are Akshith and Jauwaad.

Many applications can share one AI server. When they do, they also share a cache of saved work. One busy application can fill that cache and slow down everyone else. Our project asks how to share that limited cache space well.

### Slide 2 · Background: reusable work and who keeps it · Pradeep

Picture a support bot for one product manual. Every prompt starts with the same manual, and we call that repeated opening the prefix.

The model does some work to read that manual. We save that work in memory, called the KV cache, so later questions can reuse it. If the saved work is there, that's a hit. If it's missing, that's a miss.

In one run, the median wait before the answer started was zero point one eight seconds on a hit, and one point seven seven seconds on a miss.

Each application or customer is a tenant. LMCache, the cache we started from, has no limit per tenant. So we added quotas, which are space limits for each tenant.

### Slide 3 · Research questions and technical challenges · Pradeep

Our tenants want about two hundred fifty-six gibibytes of prefixes, but the cache holds only one hundred twenty-eight.

That gives us three questions. First, when does sharing one pool help, and when do equal quotas protect tenants better? Second, can quotas that follow demand do better? Third, using a simulator, can smarter policies keep more useful data while writing less?

Three things make this hard. One tenant can flood the cache with one-time data. Moving space throws away saved work. The system may look faster overall, even while some applications become slower. That’s why we check each application separately.

### Slide 4 · Traffic patterns we test · Pradeep

Here are the three traffic patterns we test.

In a shift, the busiest application changes. Here, A is busy first, and then B takes over. In a burst, one application gets a short rush of requests. In a scan, one application keeps sending new prefixes that are each used only once.

### Slide 5 · System design and implementation · Pradeep

Here is our system. vLLM runs a 32-billion-parameter Qwen model on one A100 GPU. LMCache stores the saved work in CPU memory.

The teal parts are what we built. We added tenant labels to the cache. A controller decides each tenant's share, and an enforcer removes data when a tenant goes over. The limits are soft. Data that is still in use gets removed a little later.

We also built a request generator that produces repeatable traffic, tools to run the tests and measure response times, and a cache simulator. Now Akshith will walk through the policies.

### Slide 6 · Cache policies: what they do and how they differ · Akshith

Thanks, Pradeep. Equal quotas give every tenant the same share. The shared pool has no per-tenant limits. When full, it removes what was used longest ago, a rule called LRU.

Our policy, V3, splits half the cache equally, so every tenant always keeps some space. The other half goes to tenants whose prompts keep coming back. It waits at least thirty seconds and twenty requests before changing anything, and it moves at most ten percent of the cache at a time.

We also tested two policies only in the simulator. V3 divides space between applications, while these two decide which items to keep. Admit2 stores data only on its second request, so that second request still misses. S3-FIFO stores new data briefly in a small queue and keeps reused data longer.

### Slide 7 · Experimental setup · Akshith

Our GPU experiments measure real response times. The simulator only counts hits and how much data gets written. We report the two separately.

The main experiment uses synthetic prompts, with four to thirty-two tenants. A second one uses real documents and questions. Each run lasts twenty minutes, and the traffic pattern changes at minute fifteen.

Our main measure: after minute fifteen, what share of requests start answering within one second? We call that the on-time share. A tenant is harmed if, from minute ten to twenty, its on-time share is more than five percentage points below what it gets with equal quotas, combined over three request sequences. We tuned our policy on one request sequence, and tested everything on new ones.

### Slide 8 · Equal quotas protect tenants under scan · Akshith

Our first question: should tenants share one pool, or get equal quotas?

Under shift and burst, sharing helped. The shared pool beat equal quotas by two point four to four point seven percentage points.

Under scan, the picture flips. On the left, the shared pool falls behind and loses all twelve matched tests. The chart on the right counts harmed tenants. Sharing harmed many of them, up to fourteen of thirty-two. V3 harmed none.

So sharing helps the average, but it can hurt individual tenants. We'll study why in Phase Three.

### Slide 9 · Adaptive quotas: no consistent advantage · Akshith

Second, can quotas that follow demand beat equal quotas?

V3 looked better on the sequence we tuned it on. But on new sequences, the paired bars are nearly the same height. V3 won thirteen, lost twelve, and tied eleven against equal quotas, and the average difference was close to zero. So we see no consistent improvement. That does not prove the two policies are the same.

In Phase Three, we'll check whether there is little to gain here, and whether V3 reacts too late. Now Jauwaad will check whether these results hold up.

### Slide 10 · Real documents: the same pattern, live · Jauwaad

Thanks, Akshith. Those tests used synthetic prompts. So we repeated the key tests with real LooGLE documents and questions, while still controlling request timing.

The scan result held. With the shared pool, only ten point six percent of requests started within one second. With equal quotas, it was twenty-two point four percent. Sharing harmed three of the four tenants, and V3 stayed close to equal. Under shift, the differences were small.

### Slide 11 · Scan-resistant policies in two simulations · Jauwaad

So far, we compared ways to divide space. Next, we used a simulator to compare what to keep. It counts hits and data written, not response times. We measure useful reuse, which is saved data that a request can actually use.

On the left are recorded requests from Mooncake, with no tenant labels. Admit2 and S3-FIFO had more useful hits than LRU, and admit2 wrote about ninety-nine percent less data.

On our own real-document traces, under scan, equal quotas kept the most useful data, about thirty-two percent, against about nineteen to twenty-two for the others.

We checked the simulator against measured cache reuse, and it matched within about one and a half percentage points, but only for the shared pool and equal quotas. Admit2 and S3-FIFO never ran on the GPU, so their numbers are predictions.

### Slide 12 · Why admission lost here, and one limitation · Jauwaad

Why did admit2 keep less? It skips data the first time it appears. So the first time that data is reused, it's always a miss. In our replay, every hit admit2 lost compared with LRU was one of those missed first reuses. That helps explain why it kept less than equal quotas.

We also found one limitation. One request at a time, cached answers matched fresh ones, twenty out of twenty. With four at once, some answers differed. We don't know why yet; that's for Phase Three. So our results are about speed, not answer quality.

### Slide 13 · Conclusion · Jauwaad

To wrap up: sharing helped on average, but under scan it harmed many tenants, with both synthetic and real documents. V3 gave no consistent gain over equal quotas. In the simulator, on our scan traces, admit2 wrote less data but kept less useful data. In the conditions we tested, equal shares worked well.

In Phase Three, we'll finish the report, the team review and contribution statements, and investigate the output differences. If time allows, we'll test admission live, and try tenants that reuse data unevenly.

Thank you. We're happy to take questions.

---

## Part 2 · Presenter reference (not read aloud)

### Timing plan (practice)

- **Assumed pace:** 100 words per minute, plus about 30 s in total for slide changes. This is a planning assumption for practice, not a measured or guaranteed pace; time a full run-through.
- **Length:** 1252 spoken words on 13 slides; planned length about 13:01. For the course slot (12-minute talk + 3-minute Q&A), use the 12-minute script.
- **Appendix slides 14–24** are not presented; open one only if a question needs it.
- **Deck:** `team11-cache-study-12min.pptx` (same slides). Its speaker notes hold the 12-minute text, not this practice text; the evidence lines below are the same.

| Slide | Title | Speaker | Words | Planned | Finish by |
|---|---|---|---|---|---|
| 1 | Title | Pradeep | 54 | 32 s | 0:32 |
| 2 | Background: reusable work and who keeps it | Pradeep | 120 | 75 s | 1:47 |
| 3 | Research questions and technical challenges | Pradeep | 99 | 62 s | 2:49 |
| 4 | Traffic patterns we test | Pradeep | 51 | 33 s | 3:22 |
| 5 | System design and implementation | Pradeep | 97 | 61 s | 4:23 |
| 6 | Cache policies: what they do and how they differ | Akshith | 131 | 81 s | 5:44 |
| 7 | Experimental setup | Akshith | 121 | 75 s | 6:59 |
| 8 | Equal quotas protect tenants under scan | Akshith | 91 | 57 s | 7:56 |
| 9 | Adaptive quotas: no consistent advantage | Akshith | 93 | 58 s | 8:54 |
| 10 | Real documents: the same pattern, live | Jauwaad | 71 | 45 s | 9:39 |
| 11 | Scan-resistant policies in two simulations | Jauwaad | 136 | 84 s | 11:03 |
| 12 | Why admission lost here, and one limitation | Jauwaad | 96 | 60 s | 12:03 |
| 13 | Conclusion | Jauwaad | 92 | 58 s | 13:01 |
| | **Total** | | **1252** | | **13:01** |

| Speaker | Slides | Words | Planned time |
|---|---|---|---|
| Pradeep | 1–5 | 421 | 4:23 |
| Akshith | 6–9 | 436 | 4:31 |
| Jauwaad | 10–13 | 395 | 4:07 |

### Handoffs, checkpoints and running late

- **Handoffs:** slide 5 → 6 ("Now Akshith will walk through the policies." → "Thanks, Pradeep."); slide 9 → 10 ("Now Jauwaad will check whether these results hold up." → "Thanks, Akshith.").
- **Checkpoints (end of slide):** slide 5 by 4:23; slide 9 by 8:54; slide 12 by 12:03; slide 13 by 13:01.
- **If you are running late:** slow down rather than speed up, and cut only these:
  1. More than 15 s behind at the slide 9 checkpoint: on slide 13, skip "If time allows, we'll test admission live, and try tenants that reuse data unevenly." (about 8 s).
  2. Slide 13 starts after 12:02: read the short conclusion below instead (51 words, about 31 s).
- **Never cut:** the on-time and harm definitions (slide 7), the simulation-only caveat (slide 11), the limitation (slide 12).
- **Practice target:** about 13 minutes. In the course talk, the thank-you must finish by 12:00.

**Short conclusion (slide 13):**

> To wrap up: sharing helped on average, but under scan it harmed many tenants. V3 gave no consistent gain. In the conditions we tested, equal shares worked well. In Phase Three, we'll finish the report, reviews and contribution statements, and investigate the output differences. Thank you. We're happy to take questions.

### Optional pointing cues (do not read)

- **Slide 4:** point to each pattern card as you name it.
- **Slide 8:** point to the orange scan bars, then the harm counts.
- **Slide 9:** point to the paired bars, then the 13 · 12 · 11 card.
- **Slide 10:** point to the scan bars.
- **Slide 11:** point to the left panel, then the right panel.
- **Slide 12:** point along the two rows of the diagram.

### Pronunciation

| Written | Say |
|---|---|
| cache | cash |
| KV cache | kay-vee cash |
| LMCache | ell-em cash |
| vLLM | vee-ell-ell-em |
| V3 | vee-three |
| admit2 | admit-two |
| S3-FIFO | ess-three fye-foh (fee-foh is also common) |
| A100 | A-one-hundred |
| Qwen | chwen; say "a 32-billion-parameter Qwen model" rather than the model ID |
| LooGLE | loo-gull |
| GiB on slides | say "gibibytes" (a gibibyte is 1,024³ bytes) |
| decimals | say them in full, for example "twenty-two point four percent" |

### Evidence for each core slide

Paths are relative to the project folder (`DIS_ML_Main/`). Exact numbers not read aloud stay on the slides and here.

- **Slide 1:** Title and framing: .local-work/report-20261129/DRAFT-6p.md (title, abstract).
- **Slide 2:** Hit vs miss median TTFT 0.1764 s (n=288) vs 1.7726 s (n=326), run large32-stress01 (614 requests): .local-work/today-integration/supplemental-review/stress-supplement.json. 1 GiB per 4,096-token prefix (256 KiB/token): .local-work/report-20261129/versions-and-constants.md §3. Caveat: hits and misses are two observed groups in one run, not a controlled comparison; do not state a causal speed-up (for example "10× faster"). Related work and positioning: .local-work/report-20261129/DRAFT-6p.md §2; .local-work/report-20261129/related-work.md.
- **Slide 3:** 256 prefixes of 1 GiB vs 128 GiB budget (manifests budget_bytes 137438953472): .local-work/report-20261129/REV02-numbers-audit.md rows 1 and 10. Shared-pool eviction is LRU ('cache_policy': 'LRU' in 235 run logs): .local-work/rpt07-20261129/out-2706134/logged-cache-policy.txt. Challenges C1–C6: .local-work/report-20261129/DRAFT-6p.md §3.2.
- **Slide 4:** Workload patterns and the minute-15 change: .local-work/report-20261129/DRAFT-6p.md §5; settings: .local-work/report-20261129/versions-and-constants.md §1.
- **Slide 5:** Architecture and ours-vs-reused split: .local-work/report-20261129/DRAFT-6p.md §4; Fig. 1 .local-work/report-20261129/figures/fig1-architecture.pdf. Enforcement interval 0.1 s: scripts/live_adaptive.py (interval_s: .1), cited in .local-work/report-20261129/REV02-numbers-audit.md row 12. Scope change from the proposal (2 users / 16 GB to 4–32 tenants / 128 GiB; no cost model): .local-work/report-20261129/DRAFT-6p.md §3.3.
- **Slide 6:** Policy definitions and V3 constants: .local-work/report-20261129/versions-and-constants.md §2–§3 (policy/candidates.py sha256 2fc2e96e…). Filters: .local-work/mooncake-replay-20261129/FREEZE-mooncake.md, FREEZE-s3fifo.md.
- **Slide 7:** Settings: .local-work/report-20261129/versions-and-constants.md §1; .local-work/rethink-20261126/second-reviewer-final-results.md (setup, windows, harm definition). Selection rule: .local-work/rethink-20261126/tools/select.py; FREEZE plans .local-work/rethink-20261126/FREEZE-*.md. Evidence sets (E1 synthetic prompts, E3-B real documents, E3-A output agreement, E3-C Mooncake simulation, PIV-02 replay): .local-work/report-20261129/DRAFT-6p.md §5.
- **Slide 8:** E1 held-out, seeds 602–604, 108 runs: .local-work/rethink-20261126/all-runs.json; cell means and harm counts in .local-work/report-20261129/figures/figure-data.txt (Fig 2 data) and .local-work/rethink-20261126/second-reviewer-final-results.md (balanced table). Shift/burst gains 2.38–4.74 pts: REV02-numbers-audit.md row 5. Evidence ID E1. Shift/burst differences on the slide are differences of the displayed 3-sequence means (full cells: appendix 15).
- **Slide 9:** Development seed 601 screen: .local-work/rethink-20261126/HANDOFF.md §4.2. Held-out 13W/12L/11T, mean −0.08: .local-work/report-20261129/figures/figure-data.txt ('36 held-out comparisons'); REV02-numbers-audit.md row 4. Evidence ID E1. Lag after the shift: .local-work/research-ideas-20261126/analysis/lag.out.txt. Simple-model bound (0.667 vs 0.50; inferred, not a measured latency gain), shown in appendix 18: .local-work/report-20261129/DRAFT-6p.md §6.3.
- **Slide 10:** E3-B (18/18 valid, seeds 801–803), Sol CPU job 2688288: .local-work/loogle-20261129/sol/cpu-validate-20261129/out-2688288/summary.json and endpoints.stdout.txt; frozen predictions .local-work/loogle-20261129/agreement/FREEZE-loogle.md §8. Evidence ID E3-B. Differences are computed from unrounded per-sequence values before rounding (shift bars 54.6 vs 54.0; the matched difference rounds to +0.5).
- **Slide 11:** E3-C and PIV-01, reproduced on Sol CPU job 2688332: .local-work/mooncake-replay-20261129/RESULTS.md §1–§2 and RESULTS-PIV01.md §1 (table of 6 cases). Infinite-cache bound 37.4% / 57.1%. PIV-02 bridge replay v2, Sol CPU job 2688331 (supersedes older tables in the same file): .local-work/loogle-20261129/workload/bridge/RESULTS-bridge.md §0; outputs .local-work/loogle-20261129/workload/bridge/sol-evidence/sol-output-v2-2688331/ (gate.json, predictions.json). Evidence IDs: E3-C (left), PIV-02 replay of E3-B traces (right). The left chart shows the 3 conversation-trace cases; the 3 tool-and-agent cases are in appendix 20.
- **Slide 12:** Mechanism: .local-work/loogle-20261129/workload/bridge/RESULTS-bridge.md §0 'Mechanism' and diagnostics.json (all 34 runs; ghost median ages 318–382 s; E1 scan misses 11–19 vs protective hits 9–11; E3-B scan misses 8–10 vs protective hits 8–17). E3-A agreement, Sol GPU job 2681788: .local-work/sol-recovery-20261125/overnight-20261129/agreement-2681788/agreement-2681788/agreement-report.json and analysis.txt. Near-tie margin 0.0–0.25 for divergences from cache-off. Evidence IDs: PIV-02 (mechanism), E3-A (agreement). The diagram explains admission's first-reuse penalty against LRU; the comparison with equal quotas is the replay result on slide 11.
- **Slide 13:** Summary of slides 8–12; limitations .local-work/report-20261129/DRAFT-6p.md §8. Phase III tasks: .local-work/PROJECT-TODO.md rows RPT-05, RPT-08, REV-01, REV-02, CON-01/02, SUB-01/02 (PIV-03 and the agreement follow-up are optional).

### Appendix slides (only if a question needs them)

#### Slide 14: Our first adaptive policy lost to churn

Speaker: Pradeep

Before V3, we tried a simpler adaptive policy. It followed recent request volume and moved space often. It lost all nine matched tests against equal quotas. In one run it changed shares 205 times and threw away much more data than equal quotas. The logs point to that churn as the reason, but they are not proof.

Evidence: Original comparison (seeds 11/29/47) and seed-11 diagnosis: summary-and-handoff/02-results.md §4; .local-work/report-20261129/REV02-numbers-audit.md (205 from quota_updates.jsonl; 351.44 vs 207.00 GiB and 73.95–76.10 GiB from diagnosis.json).

#### Slide 15: Synthetic-prompt experiment: every test cell

Speaker: Akshith

This table shows every test cell of the synthetic-prompt experiment. Each value is the share of requests on time after the change, averaged over three new sequences. It also shows V3's wins, losses and ties, and how many tenants each policy harmed.

Evidence: .local-work/rethink-20261126/second-reviewer-final-results.md (balanced held-out table); .local-work/rethink-20261126/all-runs.json (225 valid runs: 27 original, 84 development screen, 108 balanced held-out, 6 held-out extension).

#### Slide 16: Additional demand-shift experiment (9 runs)

Speaker: Akshith

This is a separate nine-run experiment with a demand shift. It measures the median wait instead of the on-time share, so we report it on its own. V3 was a bit faster before the shift and slower after it. The new busiest tenant took three to four and a half minutes to get the larger share.

Evidence: .local-work/pr9-review-20261128/README.md and pressure-results.csv (tenant D: 1162.68−192.52, 1735.45−1286.65, 1183.17−500.65 ms).

#### Slide 17: A V3 variant at 32 tenants: incomplete

Speaker: Pradeep

At 32 tenants, V3 never changed any shares. We tried a variant that could move more easily. Only five of nine planned runs finished, so the planned analysis could not run. That does not make the finished runs wrong. One finished sequence is not enough to conclude anything.

Evidence: E3-D, Sol CPU job 2703857: .local-work/v3-prior-20261129/sol-cpu-ana04-20261129/out-2703857/ (live-v3n-analysis-valid5.json, live-v3n-analysis-seed851.json, live-v3n-replay.json); plan .local-work/v3-prior-20261129/FREEZE-v3n.md.

#### Slide 18: Cautious adaptive (V3) settings

Speaker: Akshith

These are V3's exact settings. The note at the bottom is a simple model, not a measurement. If every prefix is equally likely, equal quotas already get about half the possible hits, and the best fixed split gets about two thirds. So there is little room to gain.

Evidence: policy/candidates.py sha256 2fc2e96eb70d42aac593833986f85f7d0498f83f1473fed1ce5c1c09e7a1dbc7; .local-work/report-20261129/versions-and-constants.md §3.

#### Slide 19: Replay of our traces: all patterns (CPU simulation)

Speaker: Jauwaad

This is the full replay of our own traces in the simulator, with synthetic and real-document traces kept apart. It shows useful reuse and data written for each pattern. Gaps under about one and a half points count as ties.

Evidence: PIV-02 bridge replay v2, Sol CPU job 2688331 (supersedes older tables in the same file): .local-work/loogle-20261129/workload/bridge/RESULTS-bridge.md §0; outputs .local-work/loogle-20261129/workload/bridge/sol-evidence/sol-output-v2-2688331/ (gate.json, predictions.json).

#### Slide 20: Recorded-traffic numbers (CPU simulation)

Speaker: Jauwaad

These are the full numbers for the recorded Mooncake traffic. Slide 11 shows the three conversation cases; the tool-and-agent cases complete the six. Admission's memory size was set to the cache size, and we did not try other sizes.

Evidence: .local-work/mooncake-replay-20261129/RESULTS-PIV01.md §1; .local-work/mooncake-replay-20261129/RESULTS.md §2.

#### Slide 21: Output agreement details

Speaker: Jauwaad

This is the full output test: twenty prompts, five cache states and three schedules. Repeated runs with the cache off matched each other. We have not tested why some cached runs differed, so a cache bug is not ruled out.

Evidence: E3-A agreement, Sol GPU job 2681788: .local-work/sol-recovery-20261125/overnight-20261129/agreement-2681788/agreement-2681788/agreement-report.json and analysis.txt. Near-tie margin 0.0–0.25 for divergences from cache-off.

#### Slide 22: System details and cache fill

Speaker: Pradeep

These are the exact software versions. On the right, the cache was nearly full when measurement started, and every run in this table reached one hundred percent.

Evidence: Sol CPU job 2706134: .local-work/rpt07-20261129/out-2706134/env.txt, logged-versions.txt (286 inits), logged-cache-policy.txt (235 logs), occupancy-at-warmup.tsv, occ-summary-by-policy.txt.

#### Slide 23: Glossary

Speaker: Any presenter

A short glossary of the terms we use.

Evidence: Definitions: .local-work/report-20261129/DRAFT-6p.md §2–§5.

#### Slide 24: References

Speaker: Any presenter

The systems, datasets and traces we build on, plus the cache policies we simulated.

Evidence: .local-work/report-20261129/DRAFT-6p.md References.

### Glossary

| Term | Meaning |
|---|---|
| Tenant | One application or customer sharing the server. |
| Prefix | The repeated opening of many prompts, such as a manual or document. |
| KV cache | The model's saved work on a prefix (its keys and values), kept for reuse. |
| Hit / miss | The saved work is found and reused / it must be recomputed. |
| Quota | A tenant's space limit in the cache. |
| TTFT | Time to first token: how long until the answer starts. |
| On-time share | The share of requests after the change (minutes 15–20) that start within one second, that is, whose first token arrives within one second of the request. |
| Harmed tenant | A tenant whose on-time share over minutes 10–20, combined across the three request sequences, is more than 5 percentage points below its value under equal quotas. |
| Percentage points | The difference between two percentages: 22.4% vs 10.6% is 11.8 percentage points. |
| Request sequence / new test sequence | A repeatable random order of requests (a seed) / one not used for tuning. |
| Matched test | One policy against equal quotas on the same request sequence, pattern and tenant count. 12 = 4 tenant counts × 3 sequences; 36 = 4 tenant counts × 3 patterns × 3 sequences. |
| Shift / burst / scan | The busiest application changes, for example from A to B / one application has a temporary rush / one application sends new prefixes that are used only once. |
| Equal quotas / shared pool / V3 | 1/N of the cache per tenant / no per-tenant limit, removing the least recently used data / our cautious adaptive quotas. |
| LRU | Least recently used: when the cache is full, the data used longest ago is removed first. |
| Equal floor | In V3, half the cache split equally. Each tenant always keeps this space; it reserves space, not a response time. |
| Equal prior | In V3, a small equal amount (0.05 requests per second) added to every tenant's demand, which pulls the split toward equal. |
| Churn | Moving cache space so often that useful data keeps being removed and reloaded. |
| Soft limit | Data still in use is removed a little after a tenant goes over its share. |
| Simulator | Replays recorded requests through a model of the cache and counts hits and data written. It does not measure response times. |
| Useful reuse / useful hit | Prefix data a request actually loads from the cache. A cached block counts only if every earlier block of the same prompt also hit. |
| Data written (writes) | The volume of data copied into the cache. |
| Admission | A rule that decides whether new data is stored in the cache at all. |
| admit2 | Second-sighting admission: stores a block only on its second request within a recent-history window. That second request still misses; a later request can hit if the block is kept. |
| S3-FIFO | "Simple, Scalable caching with three Static FIFO queues" (FIFO = first in, first out), a published replacement policy. New data normally starts in a small queue; data reused there moves to a main queue; a ghost list keeps only the IDs of data recently removed from the small queue. Exception: a miss whose ID is in the ghost list goes straight into the main queue. |
| Prediction not checked against live runs | A simulator result for a policy that never ran on the GPU (admission and S3-FIFO). |
| Near-tie token | A step where the top two word choices had almost the same score. |
| Evidence IDs | Codes in the source notes: E1 synthetic-prompt experiment; E2 additional demand-shift experiment; E3-A output agreement; E3-B real documents; E3-C Mooncake simulation; PIV-02 replay of our traces. Each is reported with its own statistics; their numbers are never combined. |

### Questions and answers (12:00–15:00)

Suggested first answerer in brackets. Keep each answer to about 30 seconds.

**Q: The shared pool is faster on average. Why not just use it?** [Akshith]

On shift and burst it was better, by two point four to four point seven percentage points. But under scan it lost every matched test and harmed many tenants: three of four, seven of eight, ten of sixteen, and fourteen of thirty-two. The average hides that (slides 8 and 10).

**Q: So is V3 the same as equal quotas?** [Akshith]

We can't say that. We didn't run a formal equivalence test. On new sequences it won thirteen, lost twelve and tied eleven, with an average difference near zero. That means no consistent improvement, nothing more (slide 9).

**Q: How exactly do you measure on time and harm?** [Akshith]

On time means the first token arrives within one second, counted after minute fifteen. A tenant is harmed if its on-time share from minute ten to twenty, combined over three request sequences, is more than five percentage points below equal quotas (slide 7).

**Q: What are new test sequences and the equal floor?** [Akshith]

A sequence is a repeatable random order of requests. We tuned V3 on one sequence and tested on others. The equal floor is the half of the cache V3 always splits equally. It reserves space; it does not promise a response time (slides 6–7; appendix 18).

**Q: Why didn't adaptive quotas help?** [Akshith]

We haven't tested the cause yet; that's Phase Three. A simple model says there is little to gain when tenants behave alike. We did measure that V3 reacted late after a shift, and that at thirty-two tenants it never changed shares (slide 9; appendix 18).

**Q: What does reporting GPU and simulated results separately mean?** [Jauwaad]

We never combine them into one number. GPU experiments measure response times. The simulator only counts hits and data written. Each experiment keeps its own statistics (slide 7).

**Q: What are admit2 and S3-FIFO? Why the name S3?** [Jauwaad]

Both ran only in the simulator, and both choose which items to keep. Admit2 stores data only on its second request within a recent-history window, so that request still misses. S3-FIFO means Simple, Scalable caching with three Static FIFO queues. New data normally starts in a small queue, reused data moves to a main queue, and a ghost list remembers recently removed IDs (slide 6; glossary).

**Q: Did admit2 or S3-FIFO run on the GPU?** [Jauwaad]

No. Our simulator matched the cache reuse measured on the GPU within about one and a half percentage points, but only for the shared pool and equal quotas. For admit2 and S3-FIFO, the numbers are predictions (slide 11).

**Q: Why did admission help on Mooncake but not on your traces?** [Jauwaad]

In Mooncake's traces, most data is never reused, so filtering it pays off. In ours, most prefixes come back a few times. Admit2 always misses the first reuse, and that measured penalty contributed to its lower reuse (slides 11–12).

**Q: Does the cache change the model's answers?** [Jauwaad]

One request at a time, cached answers matched fresh ones, twenty out of twenty. With four at once, some differed, starting where the top two word choices nearly tied. Repeated runs with the cache off matched each other. We don't know the cause yet, so it's a Phase Three question (slide 12; appendix 21).

**Q: What did you build?** [Pradeep]

A tenant-quota layer for vLLM and LMCache: tenant labels, a controller that sets shares, and an enforcer that removes extra data. Plus a request generator, test tools and a cache simulator. We used them for 225 GPU runs at four to thirty-two tenants (slides 5–6).

**Q: How many runs were there?** [Pradeep]

The synthetic-prompt experiment has 225 valid runs, 114 of them on new test sequences. The real-document runs, the nine-run demand-shift experiment and the output test are reported separately (slide 7; appendix 15).

**Q: Does this generalize?** [Pradeep]

Only as far as we tested: one model, one load level, four to thirty-two tenants that reuse data alike. Uneven reuse, other loads and models, and answer quality are open.

**Q: What does V3 cost to run?** [Akshith]

Very little: about seven milliseconds of CPU time per twenty-minute run.
