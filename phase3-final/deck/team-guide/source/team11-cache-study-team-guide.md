<div class="cover">
<p class="kicker">CSE 598 · Team 11 · internal study guide</p>
<h1>Team Study Guide: Multi-Tenant CPU KV-Cache Sharing</h1>
<p class="sub">Quotas, Admission and Tenant Harm: understanding every slide before we present it</p>
<p class="names">Venkata Pradeep Reddy Venuthurla · Akshith Reddy Ganta · Jauwaad Shams</p>
</div>

**What this guide is.** A study guide for the three of us. It has one section for each of the 23 slides in `team11-cache-study-12min.pdf` (12 core slides and 11 appendix slides). Each section starts with the slide image. It then explains the slide in plain English: the basic ideas, how to read the chart or diagram, what we did, what to say with confidence, what we observed and what we only infer, and one likely question with an answer.

**What it is not.** It is not the spoken script, and it is not longer than the script by accident: it is for understanding, not for reading aloud.

- The spoken text, word counts, timings, overrun rules and the full Q&A list are in `team11-cache-study-12min-script.pdf`. The same text is in `team11-cache-study-12min-script.md` and in the deck's speaker notes (`team11-cache-study-12min.pptx`).
- If this guide and the script seem to disagree, check the evidence cited in the script's evidence lines. One known stale item: the script's slide 12 evidence line says "slides 8–14"; the correct range is slides 7–11.

**Nothing new.** Every number here comes from the slides or the script, which come from our frozen result files. The guide adds explanations, not results. Worked arithmetic examples are labeled as illustrations.

**How to use it.**

1. Read Part A once (about ten minutes). It explains the terms and the exact limits we must keep.
2. Read Part B, the rehearsal guide, and note your own slides and checkpoints.
3. For each of your own core slides, read both pages, then rehearse from the script.
4. Everyone should know when to open each appendix slide (13–23) during Q&A.

## Contents {#toc}

<table class="toc"><thead><tr><th>Section</th><th>Page</th></tr></thead><tbody>
<tr><td><a href="#basics">Part A · Basics before the slides: analogy, glossary, reading numbers, exact limits</a></td><td>{{p:basics}}</td></tr>
<tr><td><a href="#rehearsal">Part B · Rehearsal guide: speakers, timing, handoffs, checkpoints, Q&amp;A drill</a></td><td>{{p:rehearsal}}</td></tr>
<tr><td><a href="#s1">Slide 1 · Title</a> (Pradeep)</td><td>{{p:s1}}</td></tr>
<tr><td><a href="#s2">Slide 2 · Background: reusable work and who keeps it</a> (Pradeep)</td><td>{{p:s2}}</td></tr>
<tr><td><a href="#s3">Slide 3 · Research questions and technical challenges</a> (Pradeep)</td><td>{{p:s3}}</td></tr>
<tr><td><a href="#s4">Slide 4 · System design and implementation</a> (Pradeep)</td><td>{{p:s4}}</td></tr>
<tr><td><a href="#s5">Slide 5 · Policy designs and why V3 should help</a> (Akshith)</td><td>{{p:s5}}</td></tr>
<tr><td><a href="#s6">Slide 6 · Experimental setup</a> (Akshith)</td><td>{{p:s6}}</td></tr>
<tr><td><a href="#s7">Slide 7 · Sharing helps averages, harms under scan</a> (Akshith)</td><td>{{p:s7}}</td></tr>
<tr><td><a href="#s8">Slide 8 · Adaptive quotas: no consistent advantage</a> (Akshith)</td><td>{{p:s8}}</td></tr>
<tr><td><a href="#s9">Slide 9 · Real documents: the same pattern, live</a> (Jauwaad)</td><td>{{p:s9}}</td></tr>
<tr><td><a href="#s10">Slide 10 · Scan-resistant policies in two simulations</a> (Jauwaad)</td><td>{{p:s10}}</td></tr>
<tr><td><a href="#s11">Slide 11 · Why admission lost here, and one limitation</a> (Jauwaad)</td><td>{{p:s11}}</td></tr>
<tr><td><a href="#s12">Slide 12 · Conclusion</a> (Jauwaad)</td><td>{{p:s12}}</td></tr>
<tr><td><a href="#s13">Appendix 13 · Our first adaptive policy lost to churn</a> (Pradeep)</td><td>{{p:s13}}</td></tr>
<tr><td><a href="#s14">Appendix 14 · Main live study (E1): every held-out cell</a> (Akshith)</td><td>{{p:s14}}</td></tr>
<tr><td><a href="#s15">Appendix 15 · Separate nine-run study (E2)</a> (Akshith)</td><td>{{p:s15}}</td></tr>
<tr><td><a href="#s16">Appendix 16 · Adaptive variant at 32 tenants (v3n): incomplete</a> (Pradeep)</td><td>{{p:s16}}</td></tr>
<tr><td><a href="#s17">Appendix 17 · Cautious adaptive (V3) constants</a> (Akshith)</td><td>{{p:s17}}</td></tr>
<tr><td><a href="#s18">Appendix 18 · Replay of our traces: all patterns (CPU simulation)</a> (Jauwaad)</td><td>{{p:s18}}</td></tr>
<tr><td><a href="#s19">Appendix 19 · Recorded-traffic numbers (CPU simulation)</a> (Jauwaad)</td><td>{{p:s19}}</td></tr>
<tr><td><a href="#s20">Appendix 20 · Output agreement details (E3-A)</a> (Jauwaad)</td><td>{{p:s20}}</td></tr>
<tr><td><a href="#s21">Appendix 21 · System details and cache fill</a> (Pradeep)</td><td>{{p:s21}}</td></tr>
<tr><td><a href="#s22">Appendix 22 · Glossary</a> (any presenter)</td><td>{{p:s22}}</td></tr>
<tr><td><a href="#s23">Appendix 23 · References</a> (any presenter)</td><td>{{p:s23}}</td></tr>
</tbody></table>

Owners follow the script: the core speaker presents each core slide, and the named person answers first for each appendix slide.

## Part A · Basics before the slides {#basics}

*Guide part A: basics · read once before rehearsing*

:::analogy Analogy: a shared kitchen cupboard (an analogy, not how the code works)
A kitchen cooks for several restaurants, and they all share one cupboard. Many orders start with the same long preparation, such as chopping vegetables for a house sauce. If the chopped vegetables are already in the cupboard, the cook skips that step and goes straight to the part that is unique to the order. The cupboard is small, so something has to be thrown out when it is full.

Suppose one restaurant sends a stream of one-off orders. Under a "throw out whatever was used longest ago" rule, the cupboard fills with ingredients nobody will use again, and the other restaurants' sauce bases get thrown out. If each restaurant has its own shelf (equal quotas), the damage stays on the shelf of the restaurant causing it.

**Where the analogy stops:** the cupboard holds prepared ingredients, not finished dishes. The KV cache stores calculations the model already did for a prefix (its keys and values), not answers. The model still writes a fresh answer to every question. The cache only lets it skip recomputing the shared opening.
:::

### Short glossary (prerequisites)

| Term | Plain meaning |
|---|---|
| Token | A word piece. The model reads and writes tokens. Our prefixes are 4,096 tokens long. |
| Prefix | The shared opening of many prompts, such as a product manual or a document. |
| Prefill | The model's first pass over the whole prompt, before it writes the first token. A long prefix makes prefill slow. |
| KV cache | The keys and values the model computed during prefill, saved so a later request with the same prefix can skip that work. These are saved calculations, not answers. |
| Hit / miss | The saved KV is found and loaded / not found, so it must be recomputed. |
| TTFT | Time to first token: how long until the answer starts appearing. |
| CPU tier | LMCache keeps saved KV in CPU memory (128 GiB in our runs), because GPU memory is small. |
| GiB, TiB | Gibibyte (1,024³ bytes); 1 TiB = 1,024 GiB. One of our 4,096-token prefixes is 1 GiB of KV. |
| Eviction, LRU | Throwing data out when the cache is full; "least recently used goes first". |
| Tenant, quota | One application or customer sharing the server; the most cache space a tenant may hold. |
| Equal quotas / shared pool / V3 | 1/N of the cache per tenant / no per-tenant limit, LRU eviction / our cautious adaptive quotas. |
| Shift / burst / scan | The busiest tenant changes / a short surge / one tenant sends prefixes that are used only once. |
| Attainment | The share of post-change requests (minutes 15–20) whose first token arrives within 1 s of the request. Higher is better. |
| Harmed tenant | A tenant whose full-window (minutes 10–20) attainment is more than 5 percentage points below its value under equal quotas, pooled over seeds. Equal quotas are the reference, so "harm" is always relative to equal. |
| Seed | A setting that fixes the random request sequence. Policies were chosen on development seed 601 and tested on new (held-out) seeds. |
| Paired comparison; W/L/T | Two policies on the same seed, pattern and tenant count; wins, losses and ties in those pairs. In the E1 live comparisons a tie is an exact zero difference; the simulation replay instead treats gaps under about 1.5 points as ties. |
| admit2, S3-FIFO | Second-sighting admission (stores a block only on its second sighting); a published replacement policy that writes every miss into a small queue. Both ran in CPU simulation only. |

### Reading numbers correctly

- **Percentage points vs percent.** Attainment is a percentage, so a difference between two attainments is in *percentage points*.
  - Example: 22.4% vs 10.6% is a gap of 11.8 points.
  - Do not say "11.8% lower". In relative terms the 10.6 is roughly half of the 22.4. That ratio is only an illustration, not a figure to quote.
  - When in doubt, say "points".
- **Observed vs inferred.** Observed means measured in runs or counted in logs. Inferred means our explanation of an observation. The slides mark explanations "Why (inferred)"; introduce them with "our explanation is…".
- **Live vs simulation.**
  - Live means real GPU runs that measure latency.
  - CPU simulation replays request lists through a model of the cache. It counts hits and writes, not latency.
  - The badges are dark for live and dashed for simulation. Never combine the two in one claim.
- **Evidence sets are never pooled.**
  - E1: the main live study (225 runs, 114 held-out).
  - E2: a separate nine-run study (median TTFT).
  - E3-A: output agreement.
  - E3-B: real-document live runs.
  - E3-C: Mooncake simulation.
  - PIV-02: a replay of our own live traces.
- **A look-alike trap.** At 4 tenants under scan, equal quotas reached 22.4% in *both* E1 (shared 11.2%) and E3-B (shared 10.6%). The conclusion's "22.4% vs 10.6%" is the E3-B real-document result.

:::limits Exact limits we always keep
1. **V3 vs equal:** "no consistent advantage" (13 wins, 12 losses, 11 ties; mean −0.08 points), descriptive. Never "equivalent" or "the same".
2. **V3's equal floor:** "each tenant keeps some reserved space". It does not guarantee any latency.
3. **LooGLE (E3-B):** real document text and questions. Tenants, arrivals and patterns stay synthetic; it is not real traffic.
4. **Mooncake (E3-C):** one pool, no tenant IDs, so it gives no per-tenant results.
5. **admit2 and S3-FIFO:** CPU simulation only. Neither ran live.
6. **1.48 points:** the largest discrepancy we observed between the simulator and live runs, on 34 LRU-family runs. It is not a general error bound.
7. **Harm:** say "many tenants" with exact counts. Never "most": 14 of 32 is under half.
8. **Concurrency:** correctness under concurrent cached serving is not established, and the cause was not tested.
9. **FairCache:** related work, not reproduced. We neither confirm nor beat it.
10. **v3n:** incomplete, with one complete seed, descriptive only. No conclusion.
11. **Cost:** we built no cost model, so we make no cost-optimal claim.
12. **0.667 vs 0.50:** a static-model hit-rate upper bound, not a measured latency gain.
:::

## Part B · Rehearsal guide {#rehearsal}

*Guide part B: rehearsal · speakers, timing and the Q&A drill*

**Files.** Present from `team11-cache-study-12min.pptx`. Rehearse wording and timing from `team11-cache-study-12min-script.pdf` (or `.md`). Use this guide for understanding and Q&A.

**Speakers and planned time** (copied from the script; times are estimates at 110 words per minute plus 2 s per slide, not a measured rehearsal):

| Speaker | Slides | Words | Planned | Checkpoint (end of slide) |
|---|---|---|---|---|
| Pradeep | 1–4 | 365 | 3:28 | slide 4 by 3:28 |
| Akshith | 5–8 | 429 | 4:02 | slide 8 by 7:30 |
| Jauwaad | 9–12 | 422 | 3:58 | slide 11 by 10:21; slide 12 by 11:28 |
| **Total** | 12 | **1,216** | **11:28** | thank-you finished by 12:00 |

**Handoffs** (already in the spoken text):

- **Slide 4 → 5:** "Akshith will now cover the designs and results." → "Thanks, Pradeep."
- **Slide 8 → 9:** "Jauwaad will now check robustness." → "Thanks, Akshith."

**Overrun rules** (from the script):

1. If you are more than 15 s behind at the slide 8 checkpoint (7:30), drop slide 12's future-work sentence (about 5 s).
2. If slide 12 starts after 10:50, read the 76-word short conclusion in the script instead.

Results, definitions and caveats are never cut. Q&A runs from 12:00 to 15:00.

**Rehearsal plan.**

1. **Alone:** read your own slide sections here, then read Part A's limits box aloud once.
2. **Together:** do two timed full run-throughs from the script with a stopwatch, and write down the clock at each checkpoint. If a run ends after 11:45, trim the text using the script's rules; don't speak faster.
3. **Q&A drill:**
   - One person reads the "Likely question" from each section.
   - The suggested first answerer replies in about 30 s.
   - Open an appendix slide only if it answers the question directly.

**Who answers first.**

| Topic | First answerer | Slides |
|---|---|---|
| Background, related work, run counts, system, generalization | Pradeep | 2–4, 13, 16, 21 |
| Shared vs equal, adaptive quotas, V3 design | Akshith | 5–8, 14, 15, 17 |
| Real documents, simulations, admission, output agreement | Jauwaad | 9–11, 18–20 |

## Slide 1 · Title {#s1}

*Slide 1 of 23 · Core · Speaker: Pradeep · planned 33 s, finish by 0:33*

![Slide 1: Title](slides/slide-01.png)

:::take Takeaway
In our tests, equal per-tenant quotas protected tenants from scan pollution. Sharing helped averages but harmed many tenants under one-time traffic, and adaptive quotas showed no consistent gain.
:::

### Basics and context
The title names three ideas:

- **Quotas** limit how much shared cache space each tenant may hold.
- **Admission** decides whether new data enters the cache at all.
- **Tenant harm** is our per-tenant check: did a tenant do clearly worse than it would have under equal quotas?

**Scan pollution** is what happens when one tenant sends prefixes that are used only once, and they push out other tenants' reusable data. In the cupboard analogy (an analogy), it is the restaurant whose one-off orders crowd out everyone's sauce bases.

### How to read the slide
- **Middle:** the title, the subtitle, and the takeaway sentence, which is the whole talk in brief.
- **Names:** our three full names.
- **Bottom line:** the setup in one breath. Live runs on ASU's Sol cluster, the Qwen2.5-32B model, vLLM serving with LMCache, and a 128 GiB CPU cache.

<div class="pagebreak"></div>

### What we did
- Added tenant quotas to an existing serving stack.
- Ran 20-minute live experiments on one A100 GPU.
- Replayed request traces in a CPU simulator, to test scan-resistant policies that we did not run live.

:::say Say it confidently
"Our takeaway: in our tests, equal per-tenant quotas protected tenants from scan pollution." Keep "in our tests": that phrase is the honest scope of the claim.
:::

:::limits Observed vs inferred
The takeaway summarizes observed results from slides 7–11. Explanations come later and are labeled as inferred. "Protected" refers to attainment (first token within 1 s), not to answer quality.
:::

**Transition.** Pradeep previews who covers what (motivation and system, then designs and main results, then robustness, simulations and conclusion) and moves to slide 2.

:::qa Likely question
**Q: What do you mean by "protected"?**

A: Harm is measured against equal quotas. Under scan, the shared pool harmed 3 of 4, 7 of 8, 10 of 16 and 14 of 32 tenants, meaning their attainment was more than 5 points below equal quotas. V3, which keeps an equal floor, harmed none under scan. It is about how often the first token arrived within one second, not about answer quality.
:::

## Slide 2 · Background: reusable work and who keeps it {#s2}

*Slide 2 of 23 · Core · Speaker: Pradeep · planned 57 s, finish by 1:30*

![Slide 2: Background](slides/slide-02.png)

:::take Takeaway
Saving a prompt's opening work speeds up the next request, but the cache is shared and limited, and our shared LMCache baseline has no tenant quotas.
:::

### Basics and context
A support bot answers many questions about one product manual, so every prompt starts with that manual: the prefix.

1. **The first time:** the model must prefill the whole 4,096-token manual, and it saves the resulting keys and values (the KV).
2. **The next request:** it loads that saved KV and computes only the new question.

The saved data are calculations, not answers. The model still writes a fresh answer to every question. Each application or customer using the server is a tenant.

### How to read the slide
- **Left:** two requests with the same green prefix box. The italic lines say what happens:
  - not cached: compute everything, then save the prefix KV;
  - cached: load the saved KV and compute only the question.
- **The two big numbers** are median TTFT when the prefix was cached (0.18 s) and when it was missing (1.77 s). They come from one 614-request run (288 hits, 326 misses).
- **Right:** a table of existing approaches and the limit each has for our question.

<div class="pagebreak"></div>

### What we did
We used LMCache as our shared baseline: it keeps KV in CPU memory and evicts with LRU, but it has no tenant quotas. That gap, who gets how much space, is what we study.

The other rows of the table:
- **vLLM and SGLang** reuse prefixes in GPU memory, which is small.
- **VTC and DLPM** are fair schedulers: they decide request order, not cache space.

:::say Say it confidently
"In our system, the median time to first token was 0.18 seconds with the prefix cached and 1.77 without." Then add the boundary: "those are observed groups, not a controlled test."
:::

:::limits Observed vs inferred
- Both medians are observed.
- Do not turn them into "ten times faster". The two groups were not controlled to differ only in caching.
- FairCache is related work that we did not reproduce.
:::

**Transition.** "So the cache helps, but it is too small for everyone," which leads to the research questions on slide 3.

:::qa Likely question
**Q: How does this relate to FairCache?** (Pradeep)

A: FairCache is the closest related work. It studies cache-induced unfairness on vLLM with LMCache, and we did not reproduce it. Our result supports its premise that unmanaged sharing can harm tenants. Our tenants reuse equally, which is the setting where static quotas should lose least.
:::

## Slide 3 · Research questions and technical challenges {#s3}

*Slide 3 of 23 · Core · Speaker: Pradeep · planned 59 s, finish by 2:29*

![Slide 3: Research questions and challenges](slides/slide-03.png)

:::take Takeaway
Tenants want twice the space the cache has. So we ask when to share, whether to adapt, and how scan-resistant policies trade reuse against writes.
:::

### Basics and context
Our tenants together want 256 prefixes of 1 GiB each, 256 GiB in total, but the CPU cache holds 128 GiB, so only half fits. Something has to decide who keeps what.

- **RQ1** asks when one shared pool helps and when equal quotas protect tenants better.
- **RQ2** asks whether quotas that follow demand can beat equal quotas on new traffic.
- **RQ3** (CPU simulation only) asks how scan-resistant policies trade useful reuse against cache writes.

Two RQ3 terms:
- **Useful reuse:** cached data that a request can actually use.
- **Writes:** data copied into the cache. Writing costs memory traffic and pushes other data out.

### How to read the slide
- **Top row:** three question cards.
- **Bottom row:** three challenges, each card in the same order: why it is hard, why the naive approach fails, and our design response.
- Read each challenge card top to bottom. C1 matches RQ1 and RQ3, C2 matches RQ2, and C3 is how we judge every result.

<div class="pagebreak"></div>

### What we did
- **C1, scan pollution:** per-tenant quotas confine the damage. Scan-resistant policies were tested in simulation.
- **C2, shifting demand vs refill cost:** our first adaptive policy churned, changing quotas 205 times in one run (appendix 13). So V3 uses an equal floor, slow decisions and capped steps.
- **C3, averages hide harm:** we use a per-tenant harm metric (more than 5 points below equal) and held-out seeds.

:::say Say it confidently
"An average can improve while individual tenants lose, so we measure harm per tenant."
:::

:::limits Observed vs inferred
- The 205 quota changes are counted from run logs (observed).
- The "why hard" lines are design reasoning.
- RQ3 is labeled CPU simulation on the slide. Keep that label when you say it.
:::

**Transition.** "Here is the system we built to answer these questions."

:::qa Likely question
**Q: Why test on held-out seeds?**

A: We chose policies on one development seed (601) and tested them on new seeds, so a policy cannot look good just because it was tuned to one request sequence. V3 shows why this matters: it looked better on seed 601, but not on the new seeds (slide 8).
:::

## Slide 4 · System design and implementation {#s4}

*Slide 4 of 23 · Core · Speaker: Pradeep · planned 59 s, finish by 3:28*

![Slide 4: System design](slides/slide-04.png)

:::take Takeaway
We added tenant quotas to vLLM with LMCache and built the tools to measure them. Teal boxes are ours; white boxes are reused.
:::

### Basics and context
- **vLLM** is the serving engine that runs the model on the GPU.
- **LMCache** stores saved KV in CPU memory and hands it back when a prefix repeats. By default it keeps one pool for everyone.

Dividing that pool among tenants takes three pieces:
1. tenant tags in the cache keys, so the cache knows which tenant owns each block;
2. a controller that decides each tenant's share;
3. an enforcer that evicts a tenant's data down to its share.

### How to read the slide
There are two paths.

- **Request path (top):** the trace generator sends requests to vLLM. vLLM saves KV to the LMCache CPU tier and loads it back (the two arrows).
- **Quota path (bottom):** per-tenant request statistics feed the controller (the policy), which sets the shares. The enforcer applies them about every 0.1 s.

Teal means ours, white means reused. The three cards at the bottom say what we built, what we reused, and our current scope.

<div class="pagebreak"></div>

### What we did
- **Built:**
  - tenant-tagged cache keys, the quota hook and the enforcer;
  - the controller and its policies;
  - a seeded trace generator, with a LooGLE option;
  - the measurement harness and analyzer, and a CPU replay simulator.
- **Reused:** vLLM, LMCache, Qwen2.5-32B-Instruct, CUDA and PyTorch, and the ASU Sol cluster.

vLLM's own prefix caching was off, so every hit came from the CPU tier (appendix 21).

:::say Say it confidently
"Quotas are soft: data in use can delay eviction." And: "Our scope is latency and tenant isolation; we built no cost model, so we make no cost-optimal claim."
:::

:::limits Boundaries
- "Soft" means a tenant can briefly hold more than its share while its data is in active use.
- The 0.1 s interval is a code setting, not a measured result.
- The project's scope grew from the proposal's 2 users and 16 GB to 4–32 tenants and a 128 GiB tier, without a cost model.
:::

**Transition (handoff).** Pradeep: "Akshith will now cover the designs and results." Akshith: "Thanks, Pradeep."

:::qa Likely question
**Q: What changed from your proposal?**

A: We scaled up from two users and 16 GB to 4–32 tenants on a 128 GiB CPU tier, and we focused on latency and tenant isolation. We did not build a cost model, so we make no claim about cost-optimal allocation.
:::

## Slide 5 · Policy designs and why V3 should help {#s5}

*Slide 5 of 23 · Core · Speaker: Akshith · planned 67 s, finish by 4:35*

![Slide 5: Policy designs](slides/slide-05.png)

:::take Takeaway
We compare three ways to divide the cache live: equal quotas, a shared pool, and our cautious adaptive V3. Two scan-resistant policies were tested in CPU simulation only.
:::

### Basics and context
- **Equal quotas:** every tenant gets 1/N of the cache, 32 GiB each at 4 tenants. Simple and protective, but no space can move to a busier tenant.
- **Shared pool:** no per-tenant limits and LRU eviction. Space follows demand at once, but nothing is reserved for anyone.
- **V3** tries to get both. It keeps half the cache as an equal floor and divides the other half by demand, slowly.

In the analogy (an analogy), each restaurant keeps half a shelf for sure. The rest of the cupboard is lent to whoever reuses the most, and the lending changes only occasionally and in small steps.

### How to read the slide
The top row is one V3 decision, read left to right:
1. **Measure** repeat arrivals per tenant: requests whose prefix that tenant sent recently, which is where extra space helps.
2. **Smooth:** 0.3 × new + 0.7 × previous.
3. **Divide:** half the cache is an equal floor; the other half goes by smoothed demand plus an equal prior.
4. **Act slowly:** only after at least 30 s and 20 arrivals; skip moves under 5%; move at most 10%.

The middle row has the baseline, the comparison, and the reasons V3 should help. The dashed box holds the simulation-only policies.

<div class="pagebreak"></div>

### What we did
We implemented V3 as a controller policy; the exact constants are in appendix 17. In CPU simulation, on one shared pool:
- **admit2** stores a block only when it has been seen a second time within a bounded history;
- **S3-FIFO** is a published replacement policy. It writes every miss into a small queue and keeps reused data.

:::say Say it confidently
"We expected it to follow real reuse without a naive policy's churn." This is the hypothesis, and slide 8 tests it.
:::

:::limits Observed vs inferred
- "Why V3 should help" is a design expectation, not a result.
- The floor reserves space; say "each tenant keeps some space", not "each tenant keeps its latency".
- admit2 and S3-FIFO never ran live.
:::

**Transition.** "Next, how we tested these policies": slide 6.

:::qa Likely question
**Q: Why measure repeated prefixes instead of total requests?**

A: Extra space helps only a tenant whose prefixes come back. Our first adaptive policy followed raw input volume and lost to churn (appendix 13). V3 measures repeat arrivals, which is where more space can pay off.
:::

## Slide 6 · Experimental setup {#s6}

*Slide 6 of 23 · Core · Speaker: Akshith · planned 71 s, finish by 5:46*

![Slide 6: Experimental setup](slides/slide-06.png)

:::take Takeaway
Live latency runs (E1, E3-B) share one setup and one 20-minute timeline; the E3-A agreement test is a separate protocol. Live runs and simulations are separate evidence sets that are never pooled.
:::

### Basics and context
Each live latency run lasts 20 minutes:
- minutes 0–10 fill the cache;
- minutes 10–15 are the "before" period;
- at minute 15 the demand pattern changes (shift, burst or scan), and minutes 15–20 are the "after" period.

Each run has about one request every two seconds and 256 prefixes, twice what the cache holds.

The two definitions use different windows:
- **Attainment** counts only the post-change requests (minutes 15–20).
- **The harm test** uses the full measured window (minutes 10–20).

### How to read the slide
- **Left card:** hardware, model and load.
- **Table:** one row per evidence set, with its name and live/sim label, its data, its size and its metric. For example, E1 live uses synthetic prompts with a 4,096-token prefix and a 64-token random suffix, at 4–32 tenants, with 225 runs (114 held-out), and is measured by attainment.
- **Bottom left:** the timeline of one run.
- **Bottom right:** the two definitions.
- **Footnote:** E2 is reported separately in the appendix.

<div class="pagebreak"></div>

### What we did
- **Live sets:** E1 (synthetic prompts), E3-B (LooGLE document windows with real questions, 4 tenants, seeds 801–803) and E3-A (output agreement, 20 prompts).
- **Simulation sets:** E3-C (released Mooncake traces, one pool, 64–256 GiB) and PIV-02 (our live traces replayed, kept apart).
- Policies were chosen on seed 601 and tested on new seeds.

:::say Say it confidently
Say both definitions exactly; they are on the never-cut list:
- "Attainment is the share of post-change requests whose first token arrives within one second of the request."
- "A tenant is harmed if its attainment over minutes 10 to 20 is more than 5 percentage points below equal quotas."
:::

:::limits Boundaries
- Harm is pooled over seeds.
- The two windows differ on purpose: 15–20 for attainment, 10–20 for harm.
- One prefix = 4,096 tokens = 1 GiB of KV.
:::

**Transition.** "First question: sharing." That is slide 7.

:::qa Likely question
**Q: Why are E1, E3 and the simulations never combined?**

A: They use different data and seeds, and in some cases different metrics. The simulations count hits and writes, not latency. Pooling them would mix different questions, so each set answers its own question and is reported apart.
:::

## Slide 7 · Sharing helps averages, harms under scan {#s7}

*Slide 7 of 23 · Core · Speaker: Akshith · planned 51 s, finish by 6:37 · badge LIVE · E1 · RQ1*

![Slide 7: Sharing helps averages, harms under scan](slides/slide-07.png)

:::take Takeaway
On new seeds, sharing beat equal quotas under shift and burst. Under scan it lost every comparison and harmed many tenants, while V3 harmed none under scan.
:::

### Basics and context
Under scan, one tenant sends one-time prefixes. In a shared LRU pool those prefixes are always the "most recent", so they push out other tenants' reusable prefixes. Equal quotas keep the scanning tenant inside its own share.

### How to read the slide
- **Left chart:** scan attainment after the change, with three bars per tenant count: teal for equal, orange for shared, indigo for V3. Higher is better.
  - Example: at 4 tenants, equal 22.4%, shared 11.2%, V3 23.7%.
  - The orange bar is lowest at every size. The gap is largest at 4 and 8 tenants and smaller at 16 and 32.
- **Right chart:** how many tenants each policy harmed. The orange bars are shared; the indigo bars are V3, all zero.
- **Subtitle:** gives the shift and burst result, which is not charted here. Every cell is in appendix 14.

<div class="pagebreak"></div>

### What we did
We used E1's held-out seeds 602–604: 108 runs, compared in pairs by seed, tenant count and pattern.

:::say Say it confidently
"Under scan it lost all 12 paired comparisons, and it harmed 3 of 4 tenants, 7 of 8, 10 of 16 and 14 of 32: many tenants, though under half at 32."
:::

:::limits Observed vs inferred
- **Observed:** the bars, the 12 scan losses, the harm counts, and shared's 2.4–4.7 point gains under shift and burst.
- **Inferred:** the reason, that a recency pool keeps every one-time prefix.
- **V3:** it harmed no tenant under scan, but it harmed one or two tenants in a few shift and burst cells (appendix 14). Never say "V3 never harms".
:::

**Transition.** "Second question: adaptive quotas." That is slide 8.

:::qa Likely question
**Q: The shared pool is faster on average. Why not just use it?** (Akshith)

A: Under shift and burst it was better, by 2.4 to 4.7 points. Under scan it lost all 12 paired comparisons and harmed 3 of 4, 7 of 8, 10 of 16 and 14 of 32 tenants. With real documents it harmed 3 of 4. The average hides that risk.
:::

## Slide 8 · Adaptive quotas: no consistent advantage {#s8}

*Slide 8 of 23 · Core · Speaker: Akshith · planned 53 s, finish by 7:30 · badge LIVE · E1 · RQ2*

![Slide 8: Adaptive quotas](slides/slide-08.png)

:::take Takeaway
V3 looked better on the seed used to choose it, but on new seeds it showed no consistent advantage over equal quotas: 13 wins, 12 losses and 11 ties.
:::

### Basics and context
We picked V3 on development seed 601, where at 4 tenants it averaged 35.4% against 32.0% for equal (mean of shift, burst and scan). A fair test uses new seeds, 602–604.

- **Paired comparison:** one seed × pattern × tenant count, V3 against equal. That gives 12 cells × 3 seeds = 36 pairs.
- **Tie:** in these E1 live comparisons, an exact zero difference.
- **Mean −0.08 points:** averaged over the 36 pairs, V3 was 0.08 percentage points below equal.

### How to read the slide
- **Bars in pairs:** teal for equal and indigo for V3, for shift, burst and scan at 4, 8, 16 and 32 tenants. Each pair is almost the same height; that is the result.
- **Right, top:** the wins · losses · ties count and the mean.
- **Right, bottom:** the reasons, marked inferred.

<div class="pagebreak"></div>

### What we did
- Counted wins, losses and ties and the mean difference over the 36 held-out pairs.
- Looked at what happened right after a shift.
- Checked whether V3 moved any quota at 32 tenants.

:::say Say it confidently
"It won 13, lost 12 and tied 11 of 36 comparisons, with a mean difference of minus 0.08 points. That is descriptive, not a formal equivalence test, but it shows no consistent advantage."
:::

:::limits Observed vs inferred
- **Observed:**
  - the 13 · 12 · 11 count and the −0.08 mean;
  - at 4 tenants, in the first 100 s after a shift, the new busiest tenant was on time 31% of the time under V3, against 37% under equal;
  - no quota changes at 32 tenants.
- **Inferred:** that these explain the result.
- **0.667 vs 0.50** is a static-model hit-rate upper bound: a model of the best possible gain when tenants reuse alike, not a measured latency gain.
- Never say "V3 is equivalent to equal quotas".
:::

**Transition (handoff).** Akshith: "Jauwaad will now check robustness." Jauwaad: "Thanks, Akshith."

:::qa Likely question
**Q: Is V3 equivalent to equal quotas?** (Akshith)

A: We didn't run a formal equivalence test. Descriptively, on new seeds V3 won 13, lost 12 and tied 11 of 36 comparisons, with a mean difference of −0.08 points. It shows no consistent advantage, and that is all we claim.
:::

## Slide 9 · Real documents: the same pattern, live {#s9}

*Slide 9 of 23 · Core · Speaker: Jauwaad · planned 46 s, finish by 8:16 · badge LIVE · E3-B · robustness*

![Slide 9: Real documents](slides/slide-09.png)

:::take Takeaway
With real document text, the scan result held live: the shared pool lost on every seed and harmed 3 of 4 tenants, while V3 stayed close to equal.
:::

### Basics and context
E1 used synthetic prompts, so a skeptic could ask whether the result comes from random text. LooGLE is a long-document benchmark; we built prompts from its document windows and its real questions.

- **Real:** only the prompt content.
- **Synthetic:** tenants, arrivals and patterns, still controlled.
- **Size:** 4 tenants, new seeds 801–803, 18 runs, all 18 valid.

### How to read the slide
- **Bars:** mean attainment over 3 seeds, scan on the left and shift on the right.
  - Scan: equal 22.4%, shared 10.6%, V3 23.2%.
  - Shift: equal 54.0%, shared 54.6%, V3 51.1%.
- **Right cards:** paired differences against equal and the harm counts. Under scan, tenants A, B and C lost 25.0, 15.5 and 20.3 points under shared.

<div class="pagebreak"></div>

### What we did
We reran the key comparison (equal, shared and V3), under scan and under shift, using LooGLE content. This is evidence set E3-B, reported apart from E1.

:::say Say it confidently
"Under scan, the shared pool reached 10.6 percent attainment against 22.4 for equal quotas, lost on every seed and harmed three of the four tenants."

If asked for the difference, say "11.8 percentage points", not "11.8 percent".
:::

:::limits Observed vs inferred
- All numbers here are observed.
- **Shift:** the differences are small and the seeds split (shared +0.5, V3 −2.9 points), so don't over-read shift. Sharing still helped tenant A (+21.6) while harming C (−5.5) and D (−7.2).
- Never call E3-B "real traffic".
:::

**Transition.** "The third question is CPU simulation only." That is slide 10.

:::qa Likely question
**Q: Your prompts are synthetic. Does that matter?** (Jauwaad)

A: Synthetic prompts let us control cache behavior. We repeated the key comparison with real LooGLE documents and questions; arrivals and tenants stayed synthetic. Under scan, the shared pool still lost on every seed and harmed 3 of 4 tenants.
:::

## Slide 10 · Scan-resistant policies in two simulations {#s10}

*Slide 10 of 23 · Core · Speaker: Jauwaad · planned 65 s, finish by 9:21 · badge CPU SIMULATION · RQ3*

![Slide 10: Scan-resistant policies in two simulations](slides/slide-10.png)

:::take Takeaway
In simulation, scan-resistant policies beat plain LRU on recorded Mooncake traffic. On our own replayed scan traces, equal quotas kept the most reuse.
:::

### Basics and context
A CPU simulation replays a list of requests through a model of the cache and counts hits and writes. It does not measure latency. There are two separate evidence sets:

- **Left, Mooncake (E3-C):** request traces released with the Mooncake paper, replayed into one pool. The traces carry no tenant IDs, so there is no per-tenant result.
- **Right, PIV-02:** a replay of our own E3-B real-document live traces.

A **useful hit** counts only if every earlier block of that request also hit, because a request can use a cached prefix only from the start.

### How to read the slide
- **Left chart:** useful hit rate on Mooncake's conversation trace at 64, 128 and 256 GiB. Orange is LRU, purple admit2 and blue S3-FIFO. The rates are small (4–8%) because most tokens in that trace are never reused.
- **Right chart:** one cluster, scan useful reuse after the change over 3 traces: shared 19.2%, equal 31.8%, admit2 21.8%, S3-FIFO 22.1%.
- **Text under each chart:** writes and the simulator check.

<div class="pagebreak"></div>

### What we did
- Ran LRU, admit2 and S3-FIFO on two Mooncake traces at three cache sizes.
- Replayed our live traces under four policies.
- Checked the simulator against live runs on 34 shared and equal runs.

:::say Say it confidently
"The simulator matched live reuse within 1.48 points, but only for LRU-style setups, so the admission and S3-FIFO numbers are extrapolations, and gaps under about 1.5 points count as ties."
:::

:::limits Boundaries
- **1.48 points** is the largest discrepancy observed on those 34 runs, not a general error bound.
- **Writes on Mooncake:** admit2 wrote about 99% less than LRU; S3-FIFO only 0.4–2.5% less, because it writes every miss.
- **Writes on our scan traces:** admit2 wrote 59 GiB per run against shared's 506, but it kept less reuse than equal. Fewer writes do not mean more reuse.
- The E1 replay is in appendix 18, kept apart.
:::

**Transition.** "Why did admission fall short on our traces?" That is slide 11.

:::qa Likely question
**Q: Why did admission help on Mooncake but not on your traces?** (Jauwaad)

A: In the Mooncake traces most tokens are never reused, so filtering them out pays off. In our traces every non-scan prefix is reusable but reused only a few times. Admission's guaranteed miss on each prefix's first reuse contributed to its lower reuse.
:::

## Slide 11 · Why admission lost here, and one limitation {#s11}

*Slide 11 of 23 · Core · Speaker: Jauwaad · planned 60 s, finish by 10:21 · badges CPU SIMULATION · PIV-02 and LIVE GPU RUN · E3-A*

![Slide 11: Why admission lost here](slides/slide-11.png)

:::take Takeaway
Admission always misses a prefix's first reuse, which contributed to lower reuse on our scan traces. Separately, whether cached outputs stay correct under concurrency is an open question.
:::

### Basics and context
- **Second-sighting admission** stores a block only the second time it is seen. That filters out one-time data, but the price is a guaranteed miss on the first reuse.
  - In the analogy (an analogy), the cupboard keeper shelves an ingredient only the second time it is ordered, so the second order always starts from scratch.
  - The "ghost" history remembers keys that were seen but not stored.
- **Output agreement (live):** does the model write exactly the same tokens after a cache hit as when it recomputes?

### How to read the slide
- **Top lanes (simulation):**
  - LRU: the first use misses and is stored; the second use hits.
  - admit2: the first use misses and is only remembered; the second use misses and is now stored; the third use can hit if the data is retained.
  - Side box: every hit admit2 lost against LRU was this kind of miss.
- **Green band:** the story sentence.
- **Bottom (live, E3-A):** three icons. Outputs matched when served one at a time; some differed with four together; the cause was not tested.

<div class="pagebreak"></div>

### What we did
- **Simulation:** counted, per run, the first-reuse misses against the hits the rule protected (appendix 18).
- **Live:** ran 20 prompts × 5 cache states × 3 schedules (appendix 20).

:::say Say it confidently
- The story sentence, word for word: "On our replayed scan traces, second-sighting admission missed each prefix's first reuse, contributing to lower useful reuse than equal quotas."
- Then: "Correctness under concurrency is not established; our results describe latency, not answer correctness."
:::

:::limits Observed vs inferred
- **Observed in simulation:** the mechanism counts. No lost hit came from a too-short history; the scan median ghost age was 318–382 s.
- Say "contributing to", not "the only cause".
- **Observed live:** some outputs differed under concurrency, while repeated cache-off runs matched 20 of 20. Batch numerics as the cause is a hypothesis we did not test.
:::

**Transition.** "To conclude…" That is slide 12.

:::qa Likely question
**Q: Does the cache change the model's answers?** (Jauwaad)

A: One at a time, cached outputs were identical to recomputation. With four requests together, some differed, starting at near-tie tokens. Correctness under concurrent cached serving is not established, and we have no answer-accuracy metric.
:::

## Slide 12 · Conclusion {#s12}

*Slide 12 of 23 · Core · Speaker: Jauwaad · planned 67 s, finish by 11:28 · thank-you by 12:00*

![Slide 12: Conclusion](slides/slide-12.png)

:::take Takeaway
Equal quotas are a strong default when tenants reuse alike. Judge policies per tenant, and remember that fewer writes do not mean more reuse.
:::

### Basics and context
The slide is built to stand on its own: problem, idea, result and insight, then the remaining work, future work and limits. "Reuse alike" means our tenants had similar reuse patterns. Skewed reuse, where some tenants reuse far more than others, was not tested; it is listed as future work.

### How to read the slide
Read the four labeled rows top to bottom. The Result row packs three findings:

- **RQ1:** shared gained 2.4–4.7 points on shift and burst, but harmed 3/4, 7/8, 10/16 and 14/32 tenants under scan. Real-document scan attainment was 22.4% with equal against 10.6% shared (E3-B).
- **RQ2:** V3 against equal was 13 W / 12 L / 11 T.
- **RQ3:** in simulation, equal kept the most scan reuse.

The three lines below the rows are the work before the final report, the optional future work, and the limits.

<div class="pagebreak"></div>

### What we did
This slide summarizes slides 7–11. Remaining before the final report:
- the LaTeX write-up and the 6-page check;
- cross-review and numbers sign-off;
- contribution statements;
- upload by Dec 5.

:::say Say it confidently
"So, within one model and one load level, equal quotas are a strong default when tenants reuse alike." The qualifier is part of the claim; don't drop it.
:::

:::limits Boundaries
- **Limits:** one model and one load level; admission only simulated; FairCache not reproduced; no answer-accuracy metric.
- **Future work (optional):** admission live after a concurrency correctness check, skewed tenant reuse, admission history sizing, more loads and models, and answer quality.
- **Observed vs inferred:** the Result row is observed; the Insight row is our interpretation.
- **Overrun:** if slide 12 starts after 10:50, read the short conclusion in the script.
:::

**Transition.** "Thank you; we're happy to take questions." Q&A runs from 12:00 to 15:00.

:::qa Likely question
**Q: Does this generalize?** (Pradeep)

A: Only within what we tested: one model, one load level, and 4 to 32 tenants that reuse alike. Tenant count and the busiest tenant's share also change together. Skewed reuse, more loads and models, and answer quality are future work.
:::

## Appendix 13 · Our first adaptive policy lost to churn {#s13}

*Slide 13 of 23 · Appendix · first answerer: Pradeep · not presented; open only for a question*

![Slide 13: First adaptive policy](slides/slide-13.png)

:::take Takeaway
Following demand too eagerly backfired: our first adaptive policy lost all 9 paired comparisons with equal quotas.
:::

### What this slide shows
Before V3, we tried a simple adaptive policy. It averaged recent input volume, kept only a 20% equal floor, and gave the other 80% by demand.

**Churn** means moving space back and forth so often that the cache keeps evicting data it will soon need, then refilling it. In the analogy (an analogy), it is rearranging the cupboard every few minutes and throwing out ingredients that will be needed again soon.

### How to read it, with an example
- **Left chart:** attainment after the change on the original comparison seeds 11, 29 and 47, at 4, 8 and 16 tenants.
  - Teal is equal, gray is a fixed policy in which tenant A gets 3× the share, and red is the first adaptive policy.
  - Example: at 4 tenants, equal 42.4%, fixed 34.5%, first adaptive 24.8%.
- **Right table:** the seed 11 diagnosis.
  - Example row: quota changes, 0 under equal against 205 under the first adaptive policy.
  - It also evicted 351 GiB against 207, and held only 74–76 of 128 GiB on average, against 127.6.

<div class="pagebreak"></div>

### When to use it in Q&A
- "Why not just follow demand?"
- "Where did V3's floor and slow steps come from?"
- "What was the naive policy?"

Slide 3 (challenge C2) and slide 8 point here.

:::limits Boundaries
- Seeds 11/29/47 are the original comparison, reported apart from E1's held-out seeds.
- The diagnosis comes from one seed and is a mechanism explanation, not a controlled ablation: we did not change one factor at a time to prove which caused the loss.
- Don't generalize to "adaptation never works".
:::

:::say Say it confidently
"In one run it changed shares 205 times and held only 74 to 76 of 128 GiB on average. It kept throwing away data it needed again."
:::

:::qa Likely question
**Q: So is adaptation a bad idea?**

A: Not in general. Our naive version churned. V3 fixed the churn but showed no consistent advantage when tenants reuse alike. Our reading, which is an inference and not a tested rule, is to adapt only when an imbalance lasts longer than detection plus refill time.
:::

## Appendix 14 · Main live study (E1): every held-out cell {#s14}

*Slide 14 of 23 · Appendix · first answerer: Akshith · not presented; open only for a question*

![Slide 14: E1 every held-out cell](slides/slide-14.png)

:::take Takeaway
This is the full grid behind slides 7 and 8: every tenant count and pattern, on held-out seeds 602–604.
:::

### What this slide shows
E1 is the main live study, with 225 valid runs in total:
- 27 in the original comparison;
- 84 in the development screen (seed 601);
- 108 balanced held-out runs, which are this table;
- 6 extra held-out runs (4-tenant shift, seeds 605–606), reported separately.

Each row is one cell (a tenant count and a pattern), and each value is mean attainment after the change over the three seeds.

### How to read it, with an example
- **Columns:** attainment for equal, V3 and shared; V3's wins/losses/ties against equal over the 3 seeds; and the number of tenants harmed under shared and under V3.
- **Example row, 4 tenants, scan:**
  - equal 22.4, V3 23.7, shared 11.2;
  - V3 2/0/1 (W/L/T);
  - shared harmed 3 of 4, V3 0 of 4.
- Adding the W/L/T column over all 12 rows gives 13 · 12 · 11.

<div class="pagebreak"></div>

### When to use it in Q&A
- Someone asks for a specific cell.
- Someone asks for the shift and burst numbers, which are not charted in the core.
- Someone asks whether 13 · 12 · 11 hides a pattern.

:::limits Boundaries
- **Shared:** it beat equal in every shift and burst row (by 2.4–4.7 points), yet it still harmed some tenants there; for example, 8 of 32 under shift at 32 tenants. Averages and per-tenant views differ.
- **V3:** it harmed none under scan, but 1–2 tenants in a few shift and burst cells; for example, 2 of 8 at 8 tenants.
- In these E1 live comparisons, a tie is an exact zero difference (the simulation replay uses a ~1.5-point tie tolerance instead).
:::

:::say Say it confidently
"On new seeds, V3 won 13, lost 12 and tied 11 of these 36 pairs."
:::

:::qa Likely question
**Q: How many runs were there, and were they all held-out?** (Pradeep)

A: The main live study has 225 valid runs. 114 of them are on held-out seeds: 108 in this table and 6 extra. The 18 real-document runs, a separate nine-run study and the 20-prompt agreement test are reported separately.
:::

## Appendix 15 · Separate nine-run study (E2) {#s15}

*Slide 15 of 23 · Appendix · first answerer: Akshith · not presented; open only for a question*

![Slide 15: E2](slides/slide-15.png)

:::take Takeaway
A separate nine-run study by Akshith, measured in median TTFT, shows that V3 lags after a shift.
:::

### What this slide shows
E2 differs from E1 in seeds and in metric:
- three other seeds (811, 823 and 839);
- 4 tenants, with a demand shift at minute 15;
- median TTFT in milliseconds (lower is better).

That makes 3 policies × 3 seeds = 9 runs. Because the seeds and the metric differ, E2 is never pooled with E1.

### How to read it, with an example
- **Rows:** one per seed and phase, before or after the shift.
- **Columns:** median TTFT under equal, V3 and shared.
- **Example row, seed 811 after the shift:** equal 892 ms, V3 1159 ms, shared 1159 ms. V3 is slower than equal here.
- **The pattern:**
  - before the shift, V3 was faster than equal on all 3 seeds (for example 1196 against 1240 ms on seed 811);
  - after it, V3 was slower on all 3, though two of those gaps are only 2–5 ms (823: 1277 against 1275; 839: 1159 against 1154).

<div class="pagebreak"></div>

### When to use it in Q&A
"How fast does V3 react?", "Why didn't V3 win?", or anything about lag. It supports slide 8's "reacts late after a shift".

:::limits Boundaries
- Nine runs, one tenant count and one pattern: descriptive only.
- The metric is milliseconds, so never compare these numbers with E1's percentages.
- **Lag:** the new busiest tenant's quota passed the old one's only 177–264 s into the 300-s after-shift window.
- **Tenant D:** under V3 its median wait rose by 449–970 ms after the shift, with 27–28 requests per run.
:::

:::say Say it confidently
"The new busiest tenant's quota only overtook the old one 177 to 264 seconds into the five-minute window."
:::

:::qa Likely question
**Q: Why is V3 slow to react?**

A: By design, V3 decides only after 30 s and 20 arrivals, smooths demand, and moves at most 10% per step. Those choices avoid the churn shown in appendix 13. E2 shows the price: a lag of minutes after a shift. That trade-off is our reading of these runs.
:::

## Appendix 16 · Adaptive variant at 32 tenants (v3n): incomplete {#s16}

*Slide 16 of 23 · Appendix · first answerer: Pradeep · not presented; open only for a question*

![Slide 16: v3n](slides/slide-16.png)

:::take Takeaway
An attempt to make V3 move at 32 tenants is incomplete. Its one complete seed is descriptive only.
:::

### What this slide shows
At 32 tenants V3 made no quota changes in 9 of 9 held-out runs, so it behaved like equal quotas. Possible contributors are its fixed prior and its movement threshold. v3n is a variant with a weaker prior, so that quotas can move. Its predictions were written down before running.

### How to read it, with an example
- **Left:** what we observed and the run status.
  - Example: on the one complete seed (851), v3n made 22 quota moves, as predicted.
  - It was 2.7 points below both V3 and equal after the change.
- **Right:** a log replay check. Replaying each valid run from its logs reproduced the logged quota moves exactly (0, 22, 0, 21). So the live controller matched the frozen code.

<div class="pagebreak"></div>

### When to use it in Q&A
"Why did V3 do nothing at 32 tenants?", "Did you try to fix it?", or "Is your controller implemented correctly?" (for that last one, use the replay check).

:::limits Boundaries
- Only 5 of 9 planned runs are valid, and the frozen analysis marks the set as invalid (seed 852 is incomplete).
- One complete seed is descriptive only, and we draw no conclusion. Don't say "v3n is worse".
- "Possible contributors" are not proven causes.
:::

:::say Say it confidently
"We built a variant with a weaker prior; only one seed completed, so we draw no conclusion."
:::

:::qa Likely question
**Q: So V3 is useless at large scale?**

A: At 32 tenants we observed no quota changes, so it acted like equal quotas, and its results were close to equal (appendix 14). Our attempt to make it move is incomplete: one complete seed, descriptive only.
:::

## Appendix 17 · Cautious adaptive (V3) constants {#s17}

*Slide 17 of 23 · Appendix · first answerer: Akshith · not presented; open only for a question*

![Slide 17: V3 constants](slides/slide-17.png)

:::take Takeaway
These are V3's exact settings. The same V3 policy implementation was used in its E1 and E3-B runs.
:::

### What this slide shows
It defines every setting from slide 5.

- **Arrivals/s** means requests per second.
- **Prior:** a small constant, 0.05 arrivals/s, added to every tenant's weight. It pulls the split toward equal when measured demand is small.
- **Dead band:** a decision is skipped if the total movement would be under 5% of the cache.
- **Step cap:** at most 10% of the cache moves in one decision.

### How to read it, with an example
Each row is a setting and its value.

**Example row, equal floor:** "half the cache, split equally (16 GiB per tenant at 4 tenants)". Half of 128 GiB is 64 GiB, and 64 / 4 = 16 GiB each. The other 64 GiB is split in proportion to smoothed demand plus the prior.

**Illustration (made-up demand values, not a measured case).**
- Smoothed demand: one tenant at 0.45 arrivals/s, three at 0.05.
- Weights after the prior: 0.50, 0.10, 0.10 and 0.10.
- Flexible half: 40, 8, 8 and 8 GiB.
- Total target with the floor: 56, 24, 24 and 24 GiB, reached over several capped steps.

<div class="pagebreak"></div>

### When to use it in Q&A
"What exactly are V3's parameters?", "How much can it move at once?", or "What is the prior for?". Slide 5 points here.

:::limits Boundaries
- The constants were fixed on development seed 601, before held-out testing.
- The V3 policy code is byte-identical between its E1 and E3-B runs; its hash is in the evidence line.
- The floor reserves space. It does not guarantee latency.
:::

:::say Say it confidently
"Half the cache is an equal floor; the other half follows smoothed repeat demand, moving at most ten percent per decision."
:::

:::qa Likely question
**Q: What does V3 cost to run?** (Akshith)

A: In the real-document runs, its decision code used about 7 ms of CPU per 20-minute run.
:::

## Appendix 18 · Replay of our traces: all patterns (CPU simulation) {#s18}

*Slide 18 of 23 · Appendix · first answerer: Jauwaad · not presented; open only for a question*

![Slide 18: Replay of our traces](slides/slide-18.png)

:::take Takeaway
In the full replay of our live traces, equal quotas kept the most reuse under scan on both evidence sets, and admission wrote far less.
:::

### What this slide shows
PIV-02 replays the request lists from our live runs through the CPU simulator under four policies. It measures useful reuse after the change and the GiB written into the cache.

E1 (synthetic) and E3-B (real-document) traces are in separate panels and are never averaged together. "n" is the number of traces.

### How to read it, with an example
- **Each panel:** rows are patterns. The columns are reuse (%) under shared, equal, admit2 and S3-FIFO, and admit2's writes against shared's (GiB per run).
- **Example row, E1 scan (n = 3):** shared 16.9, equal 29.0, admit2 13.5, S3-FIFO 17.6. admit2 wrote 64 GiB per run against shared's 507.
- **Mechanism boxes:** first-reuse misses caused by the rule, against hits the rule protected.
  - E1 scan: 11–19 misses against 9–11 protected hits, so admit2 fell below shared.
  - E3-B scan: 8–10 against 8–17, so it was above shared on 2 of 3 traces, but still about 10 points below equal.

<div class="pagebreak"></div>

### When to use it in Q&A
- "What about shift and burst in simulation?"
- "What happened on the synthetic traces?"
- "Show the mechanism counts."
- "How much did admission save in writes?"

:::limits Boundaries
- These are the current replay numbers (bridge results §0, which supersedes the older tables).
- Simulation only. The simulator check covers LRU-family setups only: within 1.48 points of live on 34 shared and equal runs, mean 0.39. admit2 and S3-FIFO are extrapolations.
- Comparisons with gaps under about 1.5 points are treated as unresolved (within model error).
- Fewer writes do not mean more reuse.
:::

:::say Say it confidently
"Admission cut writes, from 507 to 64 GiB per run on synthetic scan traces, but it kept less reuse than equal quotas."
:::

:::qa Likely question
**Q: Why does admission beat shared on real documents but not on synthetic traces?**

A: In the replay, it depends on the balance between the misses the rule causes and the hits it protects. On E3-B scan, the protected hits (8–17) roughly matched or exceeded the misses (8–10). On E1 scan they did not (9–11 against 11–19). Either way, admission stayed below equal quotas.
:::

## Appendix 19 · Recorded-traffic numbers (CPU simulation) {#s19}

*Slide 19 of 23 · Appendix · first answerer: Jauwaad · not presented; open only for a question*

![Slide 19: Recorded-traffic numbers](slides/slide-19.png)

:::take Takeaway
These are the numbers behind slide 10's left chart, for both Mooncake traces at all three cache sizes.
:::

### What this slide shows
The Mooncake traces are recorded requests released with the Mooncake paper: a conversation trace and a tool & agent trace, with 12,031 and 23,608 requests over about an hour. They carry no tenant IDs, so everything is one pool.

- **Useful hit %:** a hit counts only if every earlier block of that request also hit.
- **Written per hour:** the data copied into the cache.

### How to read it, with an example
Each row is one trace at one cache size.

**Example row, conversation trace at 128 GiB:**
- useful hit rate: LRU 4.59%, admit2 5.32%, S3-FIFO 5.82%;
- written per hour: LRU 32.9 TiB, admit2 93 GiB, S3-FIFO 32.5 TiB.

So admit2 wrote well under 1% of what LRU wrote (the "~99% fewer"), and S3-FIFO wrote about the same as LRU. The tool & agent trace has much higher hit rates, about 35–38%.

<div class="pagebreak"></div>

### When to use it in Q&A
"What are the exact Mooncake numbers?", "Does cache size matter?", or "Why are the hit rates so low?" (because most tokens in these traces are never reused).

:::limits Boundaries
- One pool with no tenant IDs, so these numbers say nothing about per-tenant fairness. Simulation only.
- Admission's history was 1× the cache's block count. This configuration underfilled the cache at 64 and 128 GiB, and sensitivity to history size remains a limitation.
- The gains are small in percentage points; for example, +0.73 points for admit2 at 128 GiB on the conversation trace.
:::

:::say Say it confidently
"On recorded traffic, both scan-resistant policies beat LRU in all six cases, and admission wrote about 99 percent less."
:::

:::qa Likely question
**Q: If admission beats LRU here, why not recommend it?**

A: Here most tokens are never reused, so filtering them out pays off. On our tenant workloads, equal quotas kept more reuse. Admission never ran live, and running it live comes only after a concurrency correctness check.
:::

## Appendix 20 · Output agreement details (E3-A) {#s20}

*Slide 20 of 23 · Appendix · first answerer: Jauwaad · not presented; open only for a question*

![Slide 20: Output agreement](slides/slide-20.png)

:::take Takeaway
This is the full output-agreement table behind slide 11's limitation.
:::

### What this slide shows
Greedy decoding always picks the most likely next token, so identical computation should produce identical output. We ran 20 real-document prompts for 128 tokens each, under 5 cache states and 3 schedules, and counted the prompts whose output was identical to cache-off at the same schedule.

- **Cache states:** cache off, repeated (the control); cold; warm; after eviction; re-warmed.
- **Schedules:** one at a time; four together in a fixed group; four together, staggered.

### How to read it, with an example
Rows are schedules, columns are cache states, and each cell is a count out of 20.

- **Example row, four together in a fixed group:** cache off repeated 20, cold 20, warm 8, after eviction 20, re-warmed 6.
- **One at a time:** 20 everywhere.

A **near-tie token** is a step where the two leading candidate tokens had log-probability scores within 0.0–0.25 of each other; other tokens may still hold some probability. At such a step, a tiny numeric difference can change which of the two is chosen.

<div class="pagebreak"></div>

### When to use it in Q&A
"Does caching change answers?", "Is the cache safe to use?", or "What is a near-tie?".

:::limits Boundaries
- **Same-schedule baseline:** each cell compares cache-on output with cache-off output at the *same* schedule. Repeated cache-off runs at the same schedule matched each other 20 of 20.
- **Batch shape:** separately, concurrent and sequential cache-off runs differed for 10 (fixed group) and 12 (staggered) of 20 prompts. That is why we compare only within one schedule.
- **Near-ties:** every divergence from the matching cache-off baseline began at a near-tie token. This describes those divergences, not all concurrent-vs-sequential differences.
- **Not explained:** batch composition was not instrumented, and the causal mechanism was not tested. A cache defect is not ruled out.
- **Not established:** correctness under concurrent cached serving. Agreement is not answer accuracy.
- **Speed (observed):** warm requests were faster than cold for 20 of 20 prompts in every schedule (median TTFT ratio 0.03–0.09).
:::

:::say Say it confidently
"One at a time, cached outputs matched recomputation 20 of 20; under concurrency some differed, and we did not test why."
:::

:::qa Likely question
**Q: So is the cache causing errors?**

A: We can't say. Repeated cache-off runs at the same schedule matched each other 20 of 20, so concurrency alone does not explain the cache-on differences. Every divergence from that same-schedule baseline began at a near-tie token. We did not test the cause: batch numerics is a hypothesis, and a cache defect is not ruled out. We report it as an open limitation.
:::

## Appendix 21 · System details and cache fill {#s21}

*Slide 21 of 23 · Appendix · first answerer: Pradeep · not presented; open only for a question*

![Slide 21: System details](slides/slide-21.png)

:::take Takeaway
The exact software versions, and evidence that the caches were nearly full when measurement began (at least 95% in most runs, lowest 91.4%) and that every run peaked at 100%.
:::

### What this slide shows
A fair comparison needs a full cache when measuring starts; otherwise there is no competition for space. We filled the cache for 10 minutes before measuring. The version table lets others reproduce the setup.

### How to read it, with an example
- **Left table:** each component with its version or setting.
  - Example: LMCache 0.4.4, with LRU eviction and 256-token chunks.
  - Engine: at most 4 sequences at once, maximum length 4,352 tokens, GPU memory fraction 0.92.
  - vLLM's own prefix caching was off.
- **Right table:** runs that were at least 95% full at minute 10, per policy.
  - Example row, E1 at 4 tenants: equal 8/8, shared 8/8, V3 6/8.
  - The lowest V3 value was 91.4%, and every run in the table peaked at 100%.

<div class="pagebreak"></div>

### When to use it in Q&A
"Which versions did you use?", "Was the cache full?", or "Did vLLM's GPU prefix cache interfere?".

:::limits Boundaries
- The same vLLM and LMCache build string appears in every LMCache start-up log, across the main and real-document studies.
- A few V3 runs were just under 95% full at minute 10 (lowest 91.4%). State that fact, don't explain it.
:::

:::say Say it confidently
"vLLM's own prefix caching was off, so all hits came from the CPU tier, and every run in this table peaked at 100 percent full."
:::

:::qa Likely question
**Q: Could GPU prefix caching have hidden the effect?**

A: No. vLLM's own prefix caching was off, so every hit came from the CPU tier whose quotas we controlled.
:::

## Appendix 22 · Glossary {#s22}

*Slide 22 of 23 · Appendix · any presenter · not presented; open only for a question*

![Slide 22: Glossary](slides/slide-22.png)

:::take Takeaway
The deck's term list, for a quick, exact definition during Q&A.
:::

### What this slide shows
Fourteen terms in two column pairs, matching Part A of this guide. The two that matter most in Q&A:
- **Attainment:** the share of post-change requests (minutes 15–20) whose first token arrives within 1 s.
- **Harmed tenant:** full-window (minutes 10–20) attainment more than 5 points below equal quotas.

### How to read it, with an example
Read the term on the left and its meaning on the right.

**Example row, S3-FIFO:** "replacement policy: every miss enters a small FIFO; reused data moves to a main FIFO". Here FIFO means first in, first out: a queue that drops its oldest item first.

<div class="pagebreak"></div>

### When to use it in Q&A
Use it when a questioner uses a term differently from us, or when a definition has to be exact.

Terms people mix up:
- **Admission vs replacement:** admit2 decides what enters the cache; S3-FIFO and LRU decide what leaves.
- **Equal quotas vs shared pool:** fixed shares against no limits at all.
- **E1, E2, E3:** the main live study; a separate nine-run study; the supplementary checks.

:::limits Boundaries
- Harm is always measured against equal quotas and pooled over seeds.
- "Points" are percentage points, not relative percent.
:::

:::say Say it confidently
"Attainment is the share of post-change requests whose first token arrives within one second."
:::

:::qa Likely question
**Q: What is the difference between attainment and TTFT?**

A: TTFT is a time measured for each request. Attainment is the share of requests, after the change, whose TTFT was within one second.
:::

## Appendix 23 · References {#s23}

*Slide 23 of 23 · Appendix · any presenter · not presented; open only for a question*

![Slide 23: References](slides/slide-23.png)

:::take Takeaway
The systems, datasets, traces and related work we build on or compare against.
:::

### What this slide shows
The references fall into five groups:

| Group | References |
|---|---|
| Systems we used | vLLM (PagedAttention), LMCache, the Qwen2.5-32B-Instruct model card, ASU Sol |
| Data and traces | LooGLE (documents and questions), Mooncake (recorded traces) |
| Cache policies | S3-FIFO; TinyLFU, a known cache admission policy |
| Fairness work | VTC and DLPM (fair schedulers), FairCache (cache-induced unfairness) |
| Other KV reuse systems | SGLang, CachedAttention |

### How to read it, with an example
Each bullet is one source, or two joined by "·".

**Example:** "FairCache … IEEE TPDS 37(11), 2026 (related work; not reproduced)". The label in brackets is the boundary to repeat aloud.

<div class="pagebreak"></div>

### When to use it in Q&A
- "Which paper is closest to yours?" → FairCache.
- "Where does the data come from?" → LooGLE and Mooncake.
- "Isn't this just fair scheduling?" → VTC and DLPM.

:::limits Boundaries
- We used vLLM and LMCache as components. We did not reproduce any of these papers' results, including FairCache's.
- **Team open item:** Qwen2.5 is cited as its model card, and the FairCache and S3-FIFO author lists are still to be verified. Don't quote authors from memory.
:::

:::say Say it confidently
"We use vLLM and LMCache as components; we did not reproduce their papers or FairCache."
:::

:::qa Likely question
**Q: How is this different from VTC?**

A: VTC and DLPM are fair schedulers: they decide the order in which requests are served. We study cache space: how much saved KV each tenant keeps.
:::
