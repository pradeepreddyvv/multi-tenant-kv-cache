// 13-core-slide, 12-minute version: single source for speaker notes AND the script.
// Plain-language pass. Evidence IDs (E1, E2, E3-A/B/C, PIV-02) stay in the evidence lines.
// Evidence paths are relative to the project folder (DIS_ML_Main/).
const old = require("./content.js");                       // 25-slide version (evidence lines reused)
const O = n => old.find(c => c.n === n);
const core = [
{ n: 1, who: "Pradeep", title: "Title", say:
`Hi, we're Team 11. I'm Pradeep, and with me are Akshith and Jauwaad.

Many applications can share one AI server. Then one application can fill the shared cache and slow down the others. We study how to share that limited cache space.`,
  ev: O(1).ev },
{ n: 2, who: "Pradeep", title: "Background: reusable work and who keeps it", say:
`Picture a support bot for one product manual. Every prompt starts with that manual. We call it the prefix.

The model does some work to read that manual. We save that work in memory, called the KV cache. Later questions can reuse it.

In one run, the median wait before the answer starts was zero point one eight seconds with saved work, and one point seven seven seconds without it.

Each application is a tenant. Our starting cache has no limit per tenant, so we added quotas: a space limit for each tenant.`,
  ev: O(2).ev + " Caveat: hits and misses are two observed groups in one run, not a controlled comparison; do not state a causal speed-up (for example \"10× faster\")." + " Related work and positioning: .local-work/report-20261129/DRAFT-6p.md §2; .local-work/report-20261129/related-work.md." },
{ n: 3, who: "Pradeep", title: "Research questions and technical challenges", say:
`Our tenants want twice the space the cache has. That gives us three questions.

First: when does sharing help, and when do equal quotas protect tenants better? Second: can quotas that follow demand do better? Third, in a simulator: can smarter policies keep more useful data while writing less?

The hard parts: one-time data can flood the cache, moving space wastes saved work, and an average can hide tenants who lose.`,
  ev: O(3).ev + " Challenges C1–C6: .local-work/report-20261129/DRAFT-6p.md §3.2." },
{ n: 4, who: "Pradeep", title: "Traffic patterns we test", say:
`We test three traffic patterns. In a shift, the busiest application changes, here from A to B. In a burst, one application gets a short rush. In a scan, one application keeps sending new prefixes that are used only once.`,
  ev: "Workload patterns and the minute-15 change: .local-work/report-20261129/DRAFT-6p.md §5; settings: .local-work/report-20261129/versions-and-constants.md §1." },
{ n: 5, who: "Pradeep", title: "System design and implementation", say:
`Here is our system. vLLM runs a 32-billion-parameter Qwen model on one A100 GPU. LMCache stores reusable data in CPU memory.

We added tenant labels, a controller that sets each tenant's share, and an enforcer that removes extra data. The limits are soft: data still in use is removed a little later.

Akshith will now walk through the policies.`,
  ev: O(5).ev + " Scope change from the proposal (2 users / 16 GB to 4–32 tenants / 128 GiB; no cost model): .local-work/report-20261129/DRAFT-6p.md §3.3." },
{ n: 6, who: "Akshith", title: "Cache policies: what they do and how they differ", say:
`Thanks, Pradeep. Equal quotas give every tenant the same share. The shared pool has no per-tenant limits; it removes whatever was used longest ago, a rule called LRU.

Our policy, V3, splits half the cache equally, so every tenant keeps some space. The other half goes to tenants whose prompts keep coming back, in small, slow steps.

Two more policies ran only in the simulator. V3 divides space between applications; these two choose which items to keep. Admit2 waits until it sees data a second time before storing it. S3-FIFO stores new data briefly and keeps reused data longer.`,
  ev: O(6).ev },
{ n: 7, who: "Akshith", title: "Experimental setup", say:
`GPU experiments measure real response times. The simulator only counts hits and data written. We report them separately.

The main experiment uses synthetic prompts and four to thirty-two tenants; a second uses real documents. Each run lasts twenty minutes, and traffic changes at minute fifteen.

Our measure: after minute fifteen, what share of requests start within one second? A tenant is harmed if, from minute ten to twenty, its on-time request percentage is more than five percentage points below equal quotas, combined over three request sequences.`,
  ev: O(7).ev + " Evidence sets (E1 synthetic prompts, E3-B real documents, E3-A output agreement, E3-C Mooncake simulation, PIV-02 replay): .local-work/report-20261129/DRAFT-6p.md §5." },
{ n: 8, who: "Akshith", title: "Equal quotas protect tenants under scan", say:
`First question: one shared pool, or equal quotas? Under shift and burst, sharing helped, by two point four to four point seven percentage points.

Under scan, it was the opposite. The shared pool lost all twelve matched tests. It harmed many tenants, up to fourteen of thirty-two. V3 harmed none.

In Phase Three, we'll check why.`,
  ev: O(8).ev + " Evidence ID E1. Shift/burst differences on the slide are differences of the displayed 3-sequence means (full cells: appendix 15)." },
{ n: 9, who: "Akshith", title: "Adaptive quotas: no consistent advantage", say:
`Second question: can quotas that follow demand do better? V3 looked good on the sequence we tuned it on. On new sequences, it won thirteen, lost twelve, and tied eleven against equal quotas. So there is no consistent improvement. That does not prove they are the same.

In Phase Three, we'll test why. Jauwaad will now check whether this holds up.`,
  ev: O(9).ev + " Evidence ID E1. Lag after the shift: .local-work/research-ideas-20261126/analysis/lag.out.txt. Simple-model bound (0.667 vs 0.50; inferred, not a measured latency gain), shown in appendix 18: .local-work/report-20261129/DRAFT-6p.md §6.3." },
{ n: 10, who: "Jauwaad", title: "Real documents: the same pattern, live", say:
`Thanks, Akshith. Those tests used synthetic prompts. We repeated the key tests with real LooGLE documents and questions, while still controlling request timing.

Under scan, sharing did much worse. Only ten point six percent of requests started within one second, against twenty-two point four percent with equal quotas. Sharing harmed three of four tenants. V3 stayed close to equal. Under shift, the differences were small.`,
  ev: O(10).ev + " Evidence ID E3-B. Differences are computed from unrounded per-sequence values before rounding (shift bars 54.6 vs 54.0; the matched difference rounds to +0.5)." },
{ n: 11, who: "Jauwaad", title: "Scan-resistant policies in two simulations", say:
`So far, we compared ways to divide space. Next, we used a simulator to compare what to keep.

On the left are recorded requests from Mooncake. Admit2 and S3-FIFO had more useful hits than LRU, and admit2 wrote about ninety-nine percent less data. On our own real-document traces, under scan, equal quotas kept the most useful data, about thirty-two percent, against about nineteen to twenty-two for the others.

The simulator matched measured cache reuse within about one and a half percentage points, but only for the shared pool and equal quotas. Admit2 and S3-FIFO never ran on the GPU, so their numbers are predictions.`,
  ev: O(11).ev + " " + O(12).ev + " Evidence IDs: E3-C (left), PIV-02 replay of E3-B traces (right). The left chart shows the 3 conversation-trace cases; the 3 tool-and-agent cases are in appendix 20." },
{ n: 12, who: "Jauwaad", title: "Why admission lost here, and one limitation", say:
`Why did admit2 keep less? It skips data the first time it appears, so the first reuse is always a miss. In our replay, every hit it lost compared with LRU was one of those missed first reuses. That helps explain why it kept less than equal quotas.

One limitation: one request at a time, cached answers matched fresh ones, twenty out of twenty. With four at once, some answers differed. We don't know why yet. Our results are about speed, not answer quality.`,
  ev: O(13).ev + " " + O(14).ev + " Evidence IDs: PIV-02 (mechanism), E3-A (agreement). The diagram explains admission's first-reuse penalty against LRU; the comparison with equal quotas is the replay result on slide 11." },
{ n: 13, who: "Jauwaad", title: "Conclusion", say:
`To wrap up: sharing helped on average, but under scan it harmed many tenants. V3 gave no consistent gain. On our scan traces, admit2 wrote less data but kept less useful data. In the conditions we tested, equal shares worked well.

In Phase Three, we'll finish the report, team review and contribution statements, and investigate the output differences. If time allows, we'll test admission live, and tenants that reuse data unevenly.

Thank you. We're happy to take questions.`,
  ev: O(16).ev.replace("Summary of slides 8–14", "Summary of slides 8–12") + " Phase III tasks: .local-work/PROJECT-TODO.md rows RPT-05, RPT-08, REV-01, REV-02, CON-01/02, SUB-01/02 (PIV-03 and the agreement follow-up are optional)." },
];
const app = [
  [14, 17, "Pradeep", "Appendix: Our first adaptive policy lost to churn"],
  [15, 18, "Akshith", "Appendix: Synthetic-prompt experiment: every test cell"],
  [16, 19, "Akshith", "Appendix: Additional demand-shift experiment (9 runs)"],
  [17, 20, "Pradeep", "Appendix: A V3 variant at 32 tenants: incomplete"],
  [18, 21, "Akshith", "Appendix: Cautious adaptive (V3) settings"],
  [19, 12, "Jauwaad", "Appendix: Replay of our traces: all patterns (CPU simulation)"],
  [20, 23, "Jauwaad", "Appendix: Recorded-traffic numbers (CPU simulation)"],
  [21, 14, "Jauwaad", "Appendix: Output agreement details"],
  [22, 22, "Pradeep", "Appendix: System details and cache fill"],
  [23, 24, "Any presenter", "Appendix: Glossary"],
  [24, 25, "Any presenter", "Appendix: References"],
].map(([n, o, who, title]) => ({ n, who, title, core: false, say: "", ev: O(o).ev }));
const APP_SAY = {
  14: `Before V3, we tried a simpler adaptive policy. It followed recent request volume and moved space often. It lost all nine matched tests against equal quotas. In one run it changed shares 205 times and threw away much more data than equal quotas. The logs point to that churn as the reason, but they are not proof.`,
  15: `This table shows every test cell of the synthetic-prompt experiment. Each value is the share of requests on time after the change, averaged over three new sequences. It also shows V3's wins, losses and ties, and how many tenants each policy harmed.`,
  16: `This is a separate nine-run experiment with a demand shift. It measures the median wait instead of the on-time share, so we report it on its own. V3 was a bit faster before the shift and slower after it. The new busiest tenant took three to four and a half minutes to get the larger share.`,
  17: `At 32 tenants, V3 never changed any shares. We tried a variant that could move more easily. Only five of nine planned runs finished, so the planned analysis could not run. That does not make the finished runs wrong. One finished sequence is not enough to conclude anything.`,
  18: `These are V3's exact settings. The note at the bottom is a simple model, not a measurement. If every prefix is equally likely, equal quotas already get about half the possible hits, and the best fixed split gets about two thirds. So there is little room to gain.`,
  19: `This is the full replay of our own traces in the simulator, with synthetic and real-document traces kept apart. It shows useful reuse and data written for each pattern. Gaps under about one and a half points count as ties.`,
  20: `These are the full numbers for the recorded Mooncake traffic. Slide 11 shows the three conversation cases; the tool-and-agent cases complete the six. Admission's memory size was set to the cache size, and we did not try other sizes.`,
  21: `This is the full output test: twenty prompts, five cache states and three schedules. Repeated runs with the cache off matched each other. We have not tested why some cached runs differed, so a cache bug is not ruled out.`,
  22: `These are the exact software versions. On the right, the cache was nearly full when measurement started, and every run in this table reached one hundred percent.`,
  23: `A short glossary of the terms we use.`,
  24: `The systems, datasets and traces we build on, plus the cache policies we simulated.`,
};
for (const a of app) { a.say = APP_SAY[a.n]; if (!a.say) throw new Error("missing appendix text for slide " + a.n); }
const WPM = 83;   // estimated from the reported 30 Nov rehearsal (1,240 words in about 15 min); planning only
let cum = 0;
for (const c of core) { c.core = true; c.words = c.say.trim().split(/\s+/).length; c.secs = Math.round(c.words / WPM * 60); /* effective pace already includes slide changes */ cum += c.secs; c.cum = cum; c.time = c.secs + " s"; }
module.exports = core.concat(app);
module.exports.WPM = WPM;
