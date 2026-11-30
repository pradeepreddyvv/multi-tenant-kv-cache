// Writes the standalone script from content.js (same text as the speaker notes).
const fs = require("fs");
const C = require("./content.js");
const out = process.argv[2];
const core = C.filter(c => c.core), app = C.filter(c => !c.core);
const L = [];
L.push("# Multi-Tenant CPU KV-Cache Sharing: Quotas, Admission and Tenant Harm");
L.push("## Presentation script (CSE 598, Team 11)");
L.push("");
L.push("- **Deck:** `team11-cache-study.pptx` (PDF: `team11-cache-study-final.pdf`, exported from PowerPoint). 16 core slides, then 9 appendix slides for questions.");
L.push("- **Length:** about 15½ minutes for slides 1–16 at the times shown.");
L.push("- **Speakers:** three presenters, about 5 minutes each. The split follows each person's workstream and is a proposal: swap names freely, but keep the handoff sentences, which are part of the spoken text.");
L.push("");
L.push("| Presenter | Slides | Topic | Time |");
L.push("|---|---|---|---|");
L.push("| Pradeep | 1–5 | Opening, background, the problem, research questions, the system we built | ~4 min 15 s |");
L.push("| Akshith | 6–9 | Policies compared, setup and metrics, main live results (sharing and adaptive quotas) | ~4 min 25 s |");
L.push("| Jauwaad | 10–14 | Real-document check, the two simulations, the admission mechanism, the concurrency limitation | ~5 min 15 s |");
L.push("| Akshith | 15 | Insights and future work | ~50 s |");
L.push("| Pradeep | 16 | Conclusion, then invites questions | ~40 s |");
L.push("");
L.push("**Handoffs (already written into the spoken text):**");
L.push("");
L.push("- **Slide 5 → 6:** Pradeep: \"Now Akshith will explain the policies…\" → Akshith: \"Thanks, Pradeep.\"");
L.push("- **Slide 9 → 10:** Akshith: \"…and Jauwaad will walk you through that.\" → Jauwaad: \"Thanks, Akshith.\"");
L.push("- **Slide 14 → 15:** Jauwaad: \"Akshith will now pull together what we learned.\" → Akshith: \"Thanks, Jauwaad.\"");
L.push("- **Slide 15 → 16:** Akshith: \"Pradeep will close.\" → Pradeep: \"Thanks, Akshith.\"");
L.push("- **Speaker notes:** each slide's notes contain exactly the spoken text and the evidence line below.");
L.push("- **Evidence lines:** these are for the presenters, not to read aloud. Paths are relative to the project folder (`DIS_ML_Main/`).");
L.push("- **Units:** \"GiB\" is read as \"gibibytes\" (2^30 bytes). The GPU's \"80 GB\" is its product memory size.");
L.push("- **Badges on the slides:**");
L.push("  - \"LIVE GPU RUNS\" marks measured results;");
L.push("  - \"CPU SIMULATION\" marks simulated ones. Never combine the two in one sentence.");
L.push("");
L.push("---");
L.push("");
L.push("## Core talk");
L.push("");
for (const c of core) {
  L.push(`### Slide ${c.n}: ${c.title} (${c.time})`);
  L.push("");
  L.push("Speaker: " + c.who);
  L.push("");
  L.push(c.say);
  L.push("");
  L.push("Evidence: " + c.ev);
  L.push("");
}
L.push("---");
L.push("");
L.push("## Appendix slides (use only when asked)");
L.push("");
for (const c of app) {
  L.push(`### Slide ${c.n}: ${c.title.replace(/^Appendix: /, "")}`);
  L.push("");
  L.push("Speaker: " + c.who);
  L.push("");
  L.push(c.say);
  L.push("");
  L.push("Evidence: " + c.ev);
  L.push("");
}
L.push("---");
L.push("");
L.push("## Short glossary");
L.push("");
const g = [
  ["Tenant", "One application or customer sharing the server."],
  ["Prefix", "The shared opening text of many prompts, such as a manual or document."],
  ["KV cache", "The keys and values the model computed for a prefix, saved for reuse."],
  ["TTFT", "Time to first token: how long until the answer starts."],
  ["Attainment", "The share of requests whose first token arrives within 1 second. It is measured after the change, from minute 15 to minute 20."],
  ["Harmed tenant", "A tenant whose attainment over the full measured window (minutes 10–20) is more than 5 percentage points below its value under equal quotas, pooled over seeds."],
  ["Shift / burst / scan", "The busiest tenant changes / a short surge / one tenant sends prefixes used only once."],
  ["Equal quotas / shared pool / V3", "1/N of the cache per tenant / no per-tenant limit, with LRU eviction / our cautious adaptive quotas."],
  ["admit2", "An admission filter that stores a block only on its second sighting within a bounded history."],
  ["S3-FIFO", "A published replacement policy. Every miss is written into a small FIFO queue, and reused data moves to a main FIFO queue."],
  ["Held-out seed", "A request sequence that was not used to choose the policy."],
  ["E1 / E2 / E3", "The main live study / a separate nine-run study / the supplementary checks (real documents, output agreement, simulations, a 32-tenant variant). They are never pooled."],
];
L.push("| Term | Meaning |");
L.push("|---|---|");
for (const [t, m] of g) L.push(`| ${t} | ${m} |`);
L.push("");
L.push("## Questions and answers");
L.push("");
const qa = [
  ["Akshith|The shared pool is faster on average. Why not just use it?",
   "When demand shifted or burst, it was better, by 2.4 to 4.7 points. But under scan it lost all 12 paired comparisons. It harmed 3 of 4, 7 of 8, 10 of 16 and 14 of 32 tenants, and 3 of 4 with real documents. If a provider must protect every tenant, the average hides that risk (slides 8 and 10)."],
  ["Akshith|Is V3 equivalent to equal quotas?",
   "We didn't run a formal equivalence test. Descriptively, on new seeds V3 won 13, lost 12 and tied 11 of 36 comparisons, with a mean difference of −0.08 points. So it showed no consistent advantage (slide 9)."],
  ["Akshith|Why didn't adaptive quotas help?",
   "Our explanation is an inference. When every tenant reuses its data similarly, the best possible gain from moving space is small. V3 also reacts late: at four tenants, the new busiest tenant was on time for 31% of requests against 37% under equal in the first 100 s after the shift. At 32 tenants, we observed no quota changes. Our first adaptive policy lost to churn: it made 205 changes and evicted 351 GiB against 207 (slide 17)."],
  ["Jauwaad|Your prompts are synthetic. Does that matter?",
   "Synthetic prompts let us control cache behavior exactly. We repeated the key comparison with real LooGLE documents and questions: 18 of 18 runs were valid. Under scan, the shared pool still lost every seed (−11.8 points) and harmed 3 of 4 tenants (slide 10)."],
  ["Jauwaad|Did you run admission or S3-FIFO live?",
   "No, both were CPU simulation only. The simulator matched live reuse within 1.48 points on 34 live runs, but only for the shared pool and equal quotas. The admission and S3-FIFO numbers are extrapolations. We'd test admission live only after resolving the output-agreement question (slides 12 and 14)."],
  ["Jauwaad|Why did admission help on Mooncake but not on your traces?",
   "In the Mooncake traces, about three quarters of the tokens are never reused, so filtering them out pays off. In our traces, every non-scan prefix is reusable but reused only a few times. Admission's guaranteed miss on each prefix's first reuse contributed to its lower reuse there. Equal quotas protect space using tenant identity instead (slides 11 and 13)."],
  ["Jauwaad|Does the cache change the model's answers?",
   "Served one at a time, cached outputs were identical to recomputation in every state. With four requests running together, some outputs differed, starting at near-tie tokens. Correctness under concurrent cached serving is therefore not established, and we measured no answer-accuracy metric (slide 14)."],
  ["Pradeep|How does this relate to FairCache?",
   "FairCache is the closest related work: it studies cache-induced unfairness on vLLM with LMCache. We didn't install or reproduce it. Our result supports its premise that unmanaged sharing can harm tenants. Our tenants reuse their data equally, which is the setting where static quotas should lose least."],
  ["Pradeep|How many runs were there, and were they all held-out?",
   "The main live study has 225 valid runs. 114 of them are on held-out seeds: 108 in the balanced comparison plus 6 extra. The rest were the original comparison and the development screen. The 18 real-document runs, the separate nine-run study and the 20-prompt agreement test are reported apart."],
  ["Pradeep|Does this generalize?",
   "Only within what we tested: one model (Qwen2.5-32B), one load level, 4 to 32 tenants, and tenants that reuse alike. Tenant count and the busiest tenant's share also change together. Skewed reuse, more loads, more models and answer quality are future work (slide 15)."],
  ["Akshith|What does V3 cost to run?",
   "In the real-document runs, its decision code used about 7 ms of CPU per 20-minute run."],
];
L.push("Suggested first answerer in brackets; anyone may add to an answer.");
L.push("");
for (const [wq, a] of qa) { const [w, q] = wq.split("|"); L.push(`**Q: ${q}** [${w}]`); L.push(""); L.push(a); L.push(""); }
fs.writeFileSync(out, L.join("\n"));
console.log("wrote", out, L.length, "lines");
