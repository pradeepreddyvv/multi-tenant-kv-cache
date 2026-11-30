// 14-minute PRACTICE set: script AND speaker notes for team11-cache-study-14min-practice.pptx (same 13-core / 24-slide deck).
// No Phase III wording before slide 13; follow-up research appears only in the conclusion.
// Appendix notes and evidence lines are reused from content12min.js, except slide 13's evidence line.
const base = require("./content12min.js");
const SAY = {
1: `Hi, we're Team 11. I'm Pradeep, and with me are Akshith and Jauwaad.

Many applications can share one AI server. When they do, they also share a cache of saved work. One busy application can fill that cache and slow down everyone else. Our project asks how to share that limited cache space well.`,
2: `Picture a support bot for one product manual. Every prompt starts with the same manual, and we call that repeated opening the prefix.

The model does some work to read that manual. We save that work in memory, called the KV cache, so later questions can reuse it. If the saved work is there, that's a hit. If it's missing, that's a miss.

In one run, the median wait before the answer started was 0.18 seconds on a hit, and 1.77 seconds on a miss.

Each application or customer is a tenant. LMCache, the cache we started from, has no limit per tenant. So we added quotas, which are space limits for each tenant.`,
3: `Our tenants want about 256 GiB of prefixes, but the cache holds only 128 GiB.

That gives us 3 questions. First, when does sharing one pool help, and when do equal quotas protect tenants better? Second, can quotas that follow demand do better? Third, using a simulator, can smarter policies keep more useful data while writing less?

3 things make this hard. One tenant can flood the cache with one-time data. Moving space throws away saved work. The system may look faster overall, even while some applications become slower. That’s why we check each application separately.`,
4: `Here are the 3 traffic patterns we test.

In a shift, the busiest application changes. Here, A is busy first, and then B takes over. In a burst, one application gets a short rush of requests. In a scan, one application keeps sending new prefixes that are each used only once. Each pattern starts at minute 15 of a 20-minute run.`,
5: `Here is our system. vLLM runs a 32-billion-parameter Qwen model on one A100 GPU. LMCache stores the saved work in CPU memory.

The teal parts are what we built. We added tenant labels to the cache. A controller decides each tenant's share, and an enforcer removes data when a tenant goes over. The limits are soft. Data that is still in use gets removed a little later.

We also built a request generator that produces repeatable traffic, tools to run the tests and measure response times, and a cache simulator. Now Akshith will walk through the policies.`,
6: `Thanks, Pradeep. Equal quotas give every tenant the same share. The shared pool has no per-tenant limits. When full, it removes what was used longest ago, a rule called LRU.

Our policy, V3, splits half the cache equally, so every tenant always keeps some space. The other half goes to tenants whose prompts keep coming back. It waits at least 30 seconds and 20 requests before changing anything, and it moves at most 10% of the cache at a time.

Here is an example with 4 tenants. The cache holds 128 GiB. Half of it, 64 GiB, is the floor, so each tenant always keeps 16 GiB. The other 64 GiB follows demand. So a busy tenant can end up with more than an equal 32 GiB, and a quiet tenant with less.

We also tested 2 policies only in the simulator. V3 divides space between applications, while these 2 decide which items to keep. Admit2 stores data only on its second request, so that second request still misses. S3-FIFO stores new data briefly in a small queue and keeps reused data longer. It also remembers the names of data it recently removed from that small queue. If one of those comes back, it goes straight into the main queue.`,
7: `Our GPU experiments measure real response times. The simulator only counts hits and how much data gets written.

The main experiment uses synthetic prompts, with 4 to 32 tenants. Synthetic prompts let us control exactly which prefixes repeat and when. Later, real documents check that the results still hold with real text. Each run lasts 20 minutes, and the traffic pattern changes at minute 15.

Our main measure: after minute 15, what share of requests start answering within 1 second? We call that the on-time share. A tenant is harmed if, from minute 10 to 20, its on-time share is more than 5 percentage points below what it gets with equal quotas, combined over 3 request sequences. Every policy sees the same request sequences, so each matched test compares policies on identical traffic. We tuned our policy on one request sequence, and tested everything on new ones.`,
8: `Our first question: should tenants share one pool, or get equal quotas?

In the chart on the left, taller bars mean more requests started on time.

Under shift and burst, sharing helped. The shared pool beat equal quotas by 2.4 to 4.7 percentage points. Percentage points are not the same as percent. For example, under shift at 32 tenants, the shared pool reached 43.4% and equal quotas reached 41.0%. That is a gap of 2.4 percentage points.

Under scan, the picture flips. On the left, the shared pool falls behind and loses all 12 matched tests. The chart on the right counts harmed tenants. Sharing harmed many of them, up to 14 of 32. V3 harmed none.

So sharing helps the average, but it can hurt individual tenants. With equal quotas, a scanning tenant can only fill its own share.`,
9: `Second, can quotas that follow demand beat equal quotas?

Each pair of bars compares V3 and equal quotas on the same pattern and tenant count. On new sequences, the paired bars are nearly the same height. V3 won 13, lost 12, and tied 11 against equal quotas. So we see no consistent improvement. That does not prove the 2 policies are the same.

In the first 100 seconds after a shift, with 4 tenants, the new busiest tenant was on time 31% of the time with V3, against 37% with equal quotas. And at 32 tenants, V3 never changed any shares.

Now Jauwaad will check whether these results hold up.`,
10: `Thanks, Akshith. Those tests used synthetic prompts. So we repeated the key tests with real LooGLE documents and questions, while still controlling request timing. The text the model reads is real, but the traffic is the same for every policy.

The scan result held. With the shared pool, only 10.6% of requests started within 1 second. With equal quotas, it was 22.4%. Sharing harmed 3 of the 4 tenants, and V3 stayed close to equal. Under shift, the differences were small.`,
11: `So far, we compared ways to divide space. Next, we used a simulator to compare what to keep. We measure useful reuse, which is saved data that a request can actually use.

On the left are recorded requests from Mooncake. Higher bars mean more useful reuse. Admit2 and S3-FIFO had more useful hits than LRU, and admit2 wrote about 99% less data.

On our own real-document traces, under scan, equal quotas kept the most useful data, about 32%, against about 19% to 22% for the others.

We checked the simulator against measured cache reuse, and it matched within about 1.5 percentage points, but only for the shared pool and equal quotas. Admit2 and S3-FIFO never ran on the GPU, so their numbers are predictions.`,
12: `Why did admit2 keep less? Follow one prefix through it. On the first request, it misses, and admit2 only remembers that it saw it. On the second request, it misses again, and now admit2 stores it. Only the third request can hit, if the data is still there. So the first reuse is always a miss. In our replay, every hit admit2 lost compared with LRU was one of those missed first reuses. That helps explain why it kept less than equal quotas.

We also found one limitation. One request at a time, cached answers matched fresh ones, 20 out of 20. With 4 at once, some answers differed. We don't know why yet. So our results are about speed, not answer quality.`,
13: `To wrap up: we built a tenant-quota layer for a shared model cache.

Sharing helped on average, but under scan it harmed many tenants, with both synthetic and real documents. V3 gave no consistent gain over equal quotas. In the simulator, on our scan traces, admit2 wrote less data but kept less useful data. In the conditions we tested, equal shares worked well.

In Phase III, we'll dig into a few research questions: why sharing hurts under scan, whether V3 reacts too slowly, and what causes the output differences. If time permits, we'll also test admission live, and try tenants that reuse data unevenly.

Thank you. We're happy to take questions.`,
};

const WPM = 108, TRANSITION = 0;   // ~108 spoken words/min incl. pauses, from the 30 Nov second recording (698.82 s for the 1,255-word 14-minute script; ASR-based, approximate)
const core = base.filter(c => c.core).map(c => ({ n: c.n, who: c.who, title: c.title, ev: c.ev, core: true, say: SAY[c.n] }));
core[1].ev = core[1].ev.replace("two observed groups", "2 observed groups");
core[12].ev = "Summary of slides 8–12; limitations .local-work/report-20261129/DRAFT-6p.md §8. Follow-up research items: V3 timing and thresholds, the concurrent-output differences (agreement follow-up), live admission and uneven reuse (optional): .local-work/PROJECT-TODO.md (PIV-03 and the agreement follow-up).";
const APP14 = {
  14: "Before V3, we tried a simpler adaptive policy. It followed recent request volume and moved space often. It lost all 9 matched tests against equal quotas. In one run it changed shares 205 times and threw away much more data than equal quotas. The logs point to that churn as the reason, but they are not proof.",
  15: "This table shows every test cell of the synthetic-prompt experiment. Each value is the share of requests on time after the change, averaged over 3 new sequences. It also shows V3's wins, losses and ties, and how many tenants each policy harmed.",
  16: "This is a separate 9-run experiment with a demand shift. It measures the median wait instead of the on-time share, so we report it on its own. V3 was a bit faster before the shift and slower after it. The new busiest tenant took 177 to 264 seconds to get the larger share.",
  17: "At 32 tenants, V3 never changed any shares. We tried a variant that could move more easily. Only 5 of 9 planned runs finished, so the planned analysis could not run. That does not make the finished runs wrong. One finished sequence is not enough to conclude anything.",
  18: "These are V3's exact settings. The note at the bottom is a simple model, not a measurement. If every prefix is equally likely, equal quotas already reach a hit rate of about 0.50, and the best fixed split reaches about 0.667. So there is little room to gain.",
  19: "This is the full replay of our own traces in the simulator, with synthetic and real-document traces kept apart. It shows useful reuse and data written for each pattern. Gaps under about 1.5 points count as ties.",
  20: "These are the full numbers for the recorded Mooncake traffic. Slide 11 shows the 3 conversation cases; the tool-and-agent cases complete the 6. Admission's memory size was set to the cache size, and we did not try other sizes.",
  21: "This is the full output test: 20 prompts, 5 cache states and 3 schedules. Repeated runs with the cache off matched each other. We have not tested why some cached runs differed, so a cache bug is not ruled out.",
  22: "These are the exact software versions. On the right, the cache was nearly full when measurement started, and every run in this table reached 100%.",
};
const app = base.filter(c => !c.core).map(c => Object.assign({}, c, APP14[c.n] ? { say: APP14[c.n] } : {}));

const ONES = ["zero","one","two","three","four","five","six","seven","eight","nine","ten","eleven","twelve","thirteen","fourteen","fifteen","sixteen","seventeen","eighteen","nineteen"];
function intWords(n) { if (n < 20) return 1; if (n < 100) return 1; if (n < 1000) return 2 + (n % 100 ? intWords(n % 100) : 0);
  return intWords(Math.floor(n / 1000)) + 1 + (n % 1000 ? intWords(n % 1000) : 0); }
function numWords(t) { const [i, d] = t.replace(/,/g, "").split("."); return intWords(parseInt(i, 10)) + (d ? 1 + d.length : 0); }
function spoken(text) {   // words as read aloud: 22.4% -> "twenty-two point four percent" = 4 words
  let n = 0;
  for (let tok of text.split(/\s+/)) {
    if (!tok) continue;
    tok = tok.replace(/^[^\w]+|[^\w%]+$/g, "");
    const m = tok.match(/^(\d[\d,]*(?:\.\d+)?)(%)?$/);
    if (m) { n += numWords(m[1]) + (m[2] ? 1 : 0); continue; }
    const r = tok.match(/^(\d[\d,]*(?:\.\d+)?)[–-](\d[\d,]*(?:\.\d+)?)(%)?$/);
    if (r) { n += numWords(r[1]) + 1 + numWords(r[2]) + (r[3] ? 1 : 0); continue; }
    const h = tok.match(/^(\d+)-([A-Za-z].*)$/);   // 20-minute, 32-billion-parameter
    if (h) { n += numWords(h[1]); continue; }
    if (tok === "A100") { n += 3; continue; }
    n += 1;
  }
  return n;
}
let cum = 0;
core.forEach((c, i) => { c.typed = c.say.trim().split(/\s+/).length; c.words = spoken(c.say); c.trans = i === 0 ? 0 : TRANSITION / (core.length - 1);
  c.secs = Math.round(c.words / WPM * 60 + c.trans); cum += c.secs; c.cum = cum; });
for (const c of core.slice(0, 12)) if (/Phase/.test(c.say + c.ev)) throw new Error("Phase III wording before the conclusion on slide " + c.n);
module.exports = core.concat(app);
Object.assign(module.exports, { core, app, WPM, TRANSITION, spoken });
