// Writes the 14-minute PRACTICE script from content14practice.js; its text is also the speaker-note text
// of team11-cache-study-14min-practice.pptx (built by build14.js).
// Part 1 is only the words to say; everything else (timing, cues, evidence) comes after it.
const fs = require("fs");
const PR = require("./content14practice.js");
const WPM = PR.WPM, out = process.argv[2];
const core = PR.core, app = PR.app;
const clock = s => Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
const total = core.reduce((x, c) => x + c.words, 0), end = core[core.length - 1].cum, SLOT = 840;
if (end > SLOT + 15) throw new Error("practice plan runs well past 14:00");
const by = {}; core.forEach(c => { by[c.who] = by[c.who] || { w: 0, s: 0, slides: [] }; by[c.who].w += c.words; by[c.who].s += c.secs; by[c.who].slides.push(c.n); });
const at = n => core.find(c => c.n === n).cum;
const wc = t => PR.spoken(t), sv = t => Math.round(wc(t) / WPM * 60);
const fut = "If time permits, we'll also test admission live, and try tenants that reuse data unevenly.";
if (!core.find(c => c.n === 13).say.includes(fut)) throw new Error("optional sentence missing on slide 13");
const shortC = "To wrap up: sharing helped on average, but under scan it harmed many tenants. V3 gave no consistent gain. In the conditions we tested, equal shares worked well. In Phase III, we'll study why sharing hurts under scan, how quickly V3 reacts, and what causes the output differences. Thank you. We're happy to take questions.";
const latest13 = SLOT - core.find(c => c.n === 13).secs;
const CUE = { 4: "point to each pattern card as you name it", 8: "point to the orange scan bars, then the harm counts",
  9: "point to the paired bars, then the 13 · 12 · 11 card", 10: "point to the scan bars", 11: "point to the left panel, then the right panel",
  12: "point along the 2 rows of the diagram" };
const L = [];
L.push("# Multi-Tenant CPU KV-Cache Sharing: Quotas, Admission and Tenant Harm");
L.push("## Practice script (CSE 598, Team 11): 13 slides, about 14 minutes");
L.push("");
L.push("Practice version, about 14 minutes. Its deck is `team11-cache-study-14min-practice.pptx`, whose speaker notes match this script. The course slot is a 12-minute talk + 3-minute Q&A: use `team11-cache-study-12min-script.md` / `.pdf` and `team11-cache-study-12min.pptx` for that. Part 1 below is only what we say; timing, cues, pronunciation and evidence are in Part 2.");
L.push("");
L.push("## Part 1 · Spoken script (read aloud)");
L.push("");
for (const c of core) { L.push(`### Slide ${c.n} · ${c.title} · ${c.who}`); L.push(""); L.push(c.say); L.push(""); }
L.push("---");
L.push("");
L.push("## Part 2 · Presenter reference (not read aloud)");
L.push("");
L.push("### Timing plan (practice)");
L.push("");
L.push(`- **Pace used for planning:** about ${WPM} spoken words per minute, pauses included, estimated from our second 30 Nov practice recording (698.82 s for the 1,255-word version of this script; from an automatic transcript, so approximate). No separate time is added for slide changes. This is an estimate, not a guarantee; time a full run-through.`);
L.push(`- **Length:** ${total} spoken words on 13 slides (numerals counted as read aloud, so 22.4% counts as 4 words); planned length about ${clock(end)}. For the course slot (12-minute talk + 3-minute Q&A), use the 12-minute script.`);
L.push("- **Appendix slides 14–24** are not presented; open one only if a question needs it.");
L.push("- **Deck:** `team11-cache-study-14min-practice.pptx` (slide PDF `team11-cache-study-14min-practice.pdf`). Its speaker notes hold the speaker, the spoken text above and the evidence line below.");
L.push("");
L.push("| Slide | Title | Speaker | Spoken words | Planned | Finish by |");
L.push("|---|---|---|---|---|---|");
for (const c of core) L.push(`| ${c.n} | ${c.title} | ${c.who} | ${c.words} | ${c.secs} s | ${clock(c.cum)} |`);
L.push(`| | **Total** | | **${total}** | | **${clock(end)}** |`);
L.push("");
L.push("| Speaker | Slides | Spoken words | Planned time |");
L.push("|---|---|---|---|");
for (const [w, v] of Object.entries(by)) L.push(`| ${w} | ${v.slides[0]}–${v.slides[v.slides.length - 1]} | ${v.w} | ${clock(v.s)} |`);
L.push("");
L.push("### Handoffs, checkpoints and running late");
L.push("");
L.push("- **Handoffs:** slide 5 → 6 (\"Now Akshith will walk through the policies.\" → \"Thanks, Pradeep.\"); slide 9 → 10 (\"Now Jauwaad will check whether these results hold up.\" → \"Thanks, Akshith.\").");
L.push(`- **Checkpoints (end of slide):** slide 5 by ${clock(at(5))}; slide 9 by ${clock(at(9))}; slide 12 by ${clock(at(12))}; slide 13 by ${clock(end)}.`);
L.push("- **If you are running late:** slow down rather than speed up, and cut only these:");
L.push(`  1. More than 15 s behind at the slide 9 checkpoint: on slide 13, skip "${fut}" (about ${sv(fut)} s).`);
L.push(`  2. Slide 13 starts after ${clock(latest13)}: read the short conclusion below instead (${wc(shortC)} words, about ${sv(shortC)} s).`);
L.push("- **Never cut:** the on-time and harm definitions (slide 7), the simulation-only caveat (slide 11), the limitation (slide 12).");
L.push("- **Practice target:** about 14 minutes. In the course talk, the thank-you must finish by 12:00.");
L.push("");
L.push("**Short conclusion (slide 13):**");
L.push("");
L.push("> " + shortC);
L.push("");
L.push("### Optional pointing cues (do not read)");
L.push("");
for (const n of Object.keys(CUE)) L.push(`- **Slide ${n}:** ${CUE[n]}.`);
L.push("");
L.push("### Pronunciation");
L.push("");
const P = [["cache", "cash"], ["KV cache", "kay-vee cash"], ["LMCache", "ell-em cash"], ["vLLM", "vee-ell-ell-em"], ["V3", "vee-three"], ["admit2", "admit-two"],
  ["S3-FIFO", "ess-three fye-foh (fee-foh is also common)"], ["A100", "A-one-hundred"], ["Qwen", "chwen; say \"a 32-billion-parameter Qwen model\" rather than the model ID"],
  ["LooGLE", "loo-gull"], ["GiB on slides", "say \"gibibytes\" (a gibibyte is 1,024³ bytes)"], ["numbers", "written as numerals; read them naturally, for example 22.4% = \"twenty-two point four percent\""]];
L.push("| Written | Say |"); L.push("|---|---|"); for (const [a, b] of P) L.push(`| ${a} | ${b} |`);
L.push("");
L.push("### Evidence for each core slide");
L.push("");
L.push("Paths are relative to the project folder (`DIS_ML_Main/`). Exact numbers not read aloud stay on the slides and here.");
L.push("");
for (const c of core) L.push(`- **Slide ${c.n}:** ${c.ev}`);
L.push("");
L.push("### Appendix slides (only if a question needs them)");
L.push("");
for (const c of app) { L.push(`#### Slide ${c.n}: ${c.title.replace(/^Appendix: /, "")}`); L.push(""); L.push("Speaker: " + c.who); L.push(""); L.push(c.say); L.push(""); L.push("Evidence: " + c.ev); L.push(""); }
L.push("### Glossary");
L.push("");
const g = [
  ["Tenant", "One application or customer sharing the server."],
  ["Prefix", "The repeated opening of many prompts, such as a manual or document."],
  ["KV cache", "The model's saved work on a prefix (its keys and values), kept for reuse."],
  ["Hit / miss", "The saved work is found and reused / it must be recomputed."],
  ["Quota", "A tenant's space limit in the cache."],
  ["TTFT", "Time to first token: how long until the answer starts."],
  ["On-time share", "The share of requests after the change (minutes 15–20) that start within one second, that is, whose first token arrives within one second of the request."],
  ["Harmed tenant", "A tenant whose on-time share over minutes 10–20, combined across the 3 request sequences, is more than 5 percentage points below its value under equal quotas."],
  ["Percentage points", "The difference between 2 percentages: 22.4% vs 10.6% is 11.8 percentage points."],
  ["Request sequence / new test sequence", "A repeatable random order of requests (a seed) / one not used for tuning."],
  ["Matched test", "One policy against equal quotas on the same request sequence, pattern and tenant count. 12 = 4 tenant counts × 3 sequences; 36 = 4 tenant counts × 3 patterns × 3 sequences."],
  ["Shift / burst / scan", "The busiest application changes, for example from A to B / one application has a temporary rush / one application sends new prefixes that are used only once."],
  ["Equal quotas / shared pool / V3", "1/N of the cache per tenant / no per-tenant limit, removing the least recently used data / our cautious adaptive quotas."],
  ["LRU", "Least recently used: when the cache is full, the data used longest ago is removed first."],
  ["Equal floor", "In V3, half the cache split equally. Each tenant always keeps this space; it reserves space, not a response time."],
  ["Equal prior", "In V3, a small equal amount (0.05 requests per second) added to every tenant's demand, which pulls the split toward equal."],
  ["Churn", "Moving cache space so often that useful data keeps being removed and reloaded."],
  ["Soft limit", "Data still in use is removed a little after a tenant goes over its share."],
  ["Simulator", "Replays recorded requests through a model of the cache and counts hits and data written. It does not measure response times."],
  ["Useful reuse / useful hit", "Prefix data a request actually loads from the cache. A cached block counts only if every earlier block of the same prompt also hit."],
  ["Data written (writes)", "The volume of data copied into the cache."],
  ["Admission", "A rule that decides whether new data is stored in the cache at all."],
  ["admit2", "Second-sighting admission: stores a block only on its second request within a recent-history window. That second request still misses; a later request can hit if the block is kept."],
  ["S3-FIFO", "\"Simple, Scalable caching with three Static FIFO queues\" (FIFO = first in, first out), a published replacement policy. New data normally starts in a small queue; data reused there moves to a main queue; a ghost list keeps only the IDs of data recently removed from the small queue. Exception: a miss whose ID is in the ghost list goes straight into the main queue."],
  ["Prediction not checked against live runs", "A simulator result for a policy that never ran on the GPU (admission and S3-FIFO)."],
  ["Near-tie token", "A step where the top 2 word choices had almost the same score."],
  ["Evidence IDs", "Codes in the source notes: E1 synthetic-prompt experiment; E2 additional demand-shift experiment; E3-A output agreement; E3-B real documents; E3-C Mooncake simulation; PIV-02 replay of our traces. Each is reported with its own statistics; their numbers are never combined."],
];
L.push("| Term | Meaning |"); L.push("|---|---|"); for (const [t, m] of g) L.push(`| ${t} | ${m} |`);
L.push("");
L.push("### Questions and answers (12:00–15:00)");
L.push("");
L.push("Suggested first answerer in brackets. Keep each answer to about 30 seconds.");
L.push("");
const qa = [
  ["Akshith", "The shared pool is faster on average. Why not just use it?", "On shift and burst it was better, by 2.4 to 4.7 percentage points. But under scan it lost every matched test and harmed many tenants: 3 of 4, 7 of 8, 10 of 16, and 14 of 32. The average hides that (slides 8 and 10)."],
  ["Akshith", "So is V3 the same as equal quotas?", "We can't say that. We didn't run a formal equivalence test. On new sequences it won 13, lost 12 and tied 11, with an average difference near zero. That means no consistent improvement, nothing more (slide 9)."],
  ["Akshith", "How exactly do you measure on time and harm?", "On time means the first token arrives within 1 second, counted after minute 15. A tenant is harmed if its on-time share from minute 10 to 20, combined over 3 request sequences, is more than 5 percentage points below equal quotas (slide 7)."],
  ["Akshith", "What are new test sequences and the equal floor?", "A sequence is a repeatable random order of requests. We tuned V3 on one sequence and tested on others. The equal floor is the half of the cache V3 always splits equally. It reserves space; it does not promise a response time (slides 6–7; appendix 18)."],
  ["Akshith", "Why didn't adaptive quotas help?", "We haven't tested the cause yet; that's a Phase III question. A simple model says there is little to gain when tenants behave alike. We did measure that V3 reacted late after a shift, and that at 32 tenants it never changed shares (slide 9; appendix 18)."],
  ["Jauwaad", "What does reporting GPU and simulated results separately mean?", "We never combine them into one number. GPU experiments measure response times. The simulator only counts hits and data written. Each experiment keeps its own statistics (slide 7)."],
  ["Jauwaad", "What are admit2 and S3-FIFO? Why the name S3?", "Both ran only in the simulator, and both choose which items to keep. Admit2 stores data only on its second request within a recent-history window, so that request still misses. S3-FIFO means Simple, Scalable caching with three Static FIFO queues. New data normally starts in a small queue, reused data moves to a main queue, and a ghost list remembers recently removed IDs (slide 6; glossary)."],
  ["Jauwaad", "Did admit2 or S3-FIFO run on the GPU?", "No. Our simulator matched the cache reuse measured on the GPU within about 1.5 percentage points, but only for the shared pool and equal quotas. For admit2 and S3-FIFO, the numbers are predictions (slide 11)."],
  ["Jauwaad", "Why did admission help on Mooncake but not on your traces?", "In Mooncake's traces, most data is never reused, so filtering it pays off. In ours, most prefixes come back a few times. Admit2 always misses the first reuse, and that measured penalty contributed to its lower reuse (slides 11–12)."],
  ["Jauwaad", "Does the cache change the model's answers?", "One request at a time, cached answers matched fresh ones, 20 out of 20. With 4 at once, some differed, starting where the top 2 word choices nearly tied. Repeated runs with the cache off matched each other. We don't know the cause yet, so it's a Phase III question (slide 12; appendix 21)."],
  ["Pradeep", "What did you build?", "A tenant-quota layer for vLLM and LMCache: tenant labels, a controller that sets shares, and an enforcer that removes extra data. Plus a request generator, test tools and a cache simulator. We used them for 225 GPU runs at 4 to 32 tenants (slides 5–6)."],
  ["Pradeep", "How many runs were there?", "The synthetic-prompt experiment has 225 valid runs, 114 of them on new test sequences. The real-document runs, the 9-run demand-shift experiment and the output test are reported separately (slide 7; appendix 15)."],
  ["Pradeep", "Does this generalize?", "Only as far as we tested: 1 model, 1 load level, and 4 to 32 tenants that reuse data alike. Uneven reuse, other loads and models, and answer quality are open."],
  ["Akshith", "What does V3 cost to run?", "Very little: about 7 milliseconds of CPU time per 20-minute run."],
];
for (const [w, q, a] of qa) { L.push(`**Q: ${q}** [${w}]`); L.push(""); L.push(a); L.push(""); }
fs.writeFileSync(out, L.join("\n"));
console.log("wrote", out, L.length, "lines; words", total, "planned", clock(end), "at", WPM, "wpm");
