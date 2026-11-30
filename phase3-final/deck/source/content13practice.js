// 13-minute PRACTICE script: longer, conversational spoken text for the same 13-core / 24-slide deck.
// Appendix notes and evidence lines are reused from content12min.js (the deck's speaker-note source).
const base = require("./content12min.js");
const B = n => base.find(c => c.n === n);
const SAY = {
1: `Hi, we're Team 11. I'm Pradeep, and with me are Akshith and Jauwaad.

Many applications can share one AI server. When they do, they also share a cache of saved work. One busy application can fill that cache and slow down everyone else. Our project asks how to share that limited cache space well.`,
2: `Picture a support bot for one product manual. Every prompt starts with the same manual, and we call that repeated opening the prefix.

The model does some work to read that manual. We save that work in memory, called the KV cache, so later questions can reuse it. If the saved work is there, that's a hit. If it's missing, that's a miss.

In one run, the median wait before the answer started was zero point one eight seconds on a hit, and one point seven seven seconds on a miss.

Each application or customer is a tenant. LMCache, the cache we started from, has no limit per tenant. So we added quotas, which are space limits for each tenant.`,
3: `Our tenants want about two hundred fifty-six gibibytes of prefixes, but the cache holds only one hundred twenty-eight.

That gives us three questions. First, when does sharing one pool help, and when do equal quotas protect tenants better? Second, can quotas that follow demand do better? Third, using a simulator, can smarter policies keep more useful data while writing less?

Three things make this hard. One tenant can flood the cache with one-time data. Moving space throws away saved work. The system may look faster overall, even while some applications become slower. That’s why we check each application separately.`,
4: `Here are the three traffic patterns we test.

In a shift, the busiest application changes. Here, A is busy first, and then B takes over. In a burst, one application gets a short rush of requests. In a scan, one application keeps sending new prefixes that are each used only once.`,
5: `Here is our system. vLLM runs a 32-billion-parameter Qwen model on one A100 GPU. LMCache stores the saved work in CPU memory.

The teal parts are what we built. We added tenant labels to the cache. A controller decides each tenant's share, and an enforcer removes data when a tenant goes over. The limits are soft. Data that is still in use gets removed a little later.

We also built a request generator that produces repeatable traffic, tools to run the tests and measure response times, and a cache simulator. Now Akshith will walk through the policies.`,
6: `Thanks, Pradeep. Equal quotas give every tenant the same share. The shared pool has no per-tenant limits. When full, it removes what was used longest ago, a rule called LRU.

Our policy, V3, splits half the cache equally, so every tenant always keeps some space. The other half goes to tenants whose prompts keep coming back. It waits at least thirty seconds and twenty requests before changing anything, and it moves at most ten percent of the cache at a time.

We also tested two policies only in the simulator. V3 divides space between applications, while these two decide which items to keep. Admit2 stores data only on its second request, so that second request still misses. S3-FIFO stores new data briefly in a small queue and keeps reused data longer.`,
7: `Our GPU experiments measure real response times. The simulator only counts hits and how much data gets written. We report the two separately.

The main experiment uses synthetic prompts, with four to thirty-two tenants. A second one uses real documents and questions. Each run lasts twenty minutes, and the traffic pattern changes at minute fifteen.

Our main measure: after minute fifteen, what share of requests start answering within one second? We call that the on-time share. A tenant is harmed if, from minute ten to twenty, its on-time share is more than five percentage points below what it gets with equal quotas, combined over three request sequences. We tuned our policy on one request sequence, and tested everything on new ones.`,
8: `Our first question: should tenants share one pool, or get equal quotas?

Under shift and burst, sharing helped. The shared pool beat equal quotas by two point four to four point seven percentage points.

Under scan, the picture flips. On the left, the shared pool falls behind and loses all twelve matched tests. The chart on the right counts harmed tenants. Sharing harmed many of them, up to fourteen of thirty-two. V3 harmed none.

So sharing helps the average, but it can hurt individual tenants. We'll study why in Phase Three.`,
9: `Second, can quotas that follow demand beat equal quotas?

V3 looked better on the sequence we tuned it on. But on new sequences, the paired bars are nearly the same height. V3 won thirteen, lost twelve, and tied eleven against equal quotas, and the average difference was close to zero. So we see no consistent improvement. That does not prove the two policies are the same.

In Phase Three, we'll check whether there is little to gain here, and whether V3 reacts too late. Now Jauwaad will check whether these results hold up.`,
10: `Thanks, Akshith. Those tests used synthetic prompts. So we repeated the key tests with real LooGLE documents and questions, while still controlling request timing.

The scan result held. With the shared pool, only ten point six percent of requests started within one second. With equal quotas, it was twenty-two point four percent. Sharing harmed three of the four tenants, and V3 stayed close to equal. Under shift, the differences were small.`,
11: `So far, we compared ways to divide space. Next, we used a simulator to compare what to keep. It counts hits and data written, not response times. We measure useful reuse, which is saved data that a request can actually use.

On the left are recorded requests from Mooncake, with no tenant labels. Admit2 and S3-FIFO had more useful hits than LRU, and admit2 wrote about ninety-nine percent less data.

On our own real-document traces, under scan, equal quotas kept the most useful data, about thirty-two percent, against about nineteen to twenty-two for the others.

We checked the simulator against measured cache reuse, and it matched within about one and a half percentage points, but only for the shared pool and equal quotas. Admit2 and S3-FIFO never ran on the GPU, so their numbers are predictions.`,
12: `Why did admit2 keep less? It skips data the first time it appears. So the first time that data is reused, it's always a miss. In our replay, every hit admit2 lost compared with LRU was one of those missed first reuses. That helps explain why it kept less than equal quotas.

We also found one limitation. One request at a time, cached answers matched fresh ones, twenty out of twenty. With four at once, some answers differed. We don't know why yet; that's for Phase Three. So our results are about speed, not answer quality.`,
13: `To wrap up: sharing helped on average, but under scan it harmed many tenants, with both synthetic and real documents. V3 gave no consistent gain over equal quotas. In the simulator, on our scan traces, admit2 wrote less data but kept less useful data. In the conditions we tested, equal shares worked well.

In Phase Three, we'll finish the report, the team review and contribution statements, and investigate the output differences. If time allows, we'll test admission live, and try tenants that reuse data unevenly.

Thank you. We're happy to take questions.`,
};
const WPM = 100, TRANSITION = 30;   // assumed practice pace and total for slide changes (planning only)
const core = base.filter(c => c.core).map(c => ({ n: c.n, who: c.who, title: c.title, ev: c.ev, core: true, say: SAY[c.n] }));
const app = base.filter(c => !c.core);
let cum = 0;
core.forEach((c, i) => { c.words = c.say.trim().split(/\s+/).length; c.trans = i === 0 ? 0 : TRANSITION / (core.length - 1);
  c.secs = Math.round(c.words / WPM * 60 + c.trans); cum += c.secs; c.cum = cum; });
module.exports = { core, app, WPM, TRANSITION };
