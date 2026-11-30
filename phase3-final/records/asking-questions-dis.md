# Progress report: session "asking questions dis"

Claude Code session `8fc5e2cc-d0cf-4bd8-ab87-d05766164bdf`. It was branched from `9a29f69b`, and the branch carries that session's history from 2026-11-19. Written 2026-11-29 17:06 MST at the request of the coordinator session finalize_DIS_ML.

This session ran no experiments, used no Sol or GPU time, and changed no project code or branches. It reviewed, analysed and wrote. Every number below was read from files other sessions or teammates produced; this session reproduced only the PR #2 figure numbers.

## 1. Role

All requests came from Pradeep, apart from this report.
- **Independent pre-merge review** of Jawed's PR #2, pradeepreddyvv/multi-tenant-kv-cache, head `28aaddc`. Codex wrote the review prompt and Pradeep relayed it. The prompt's limits: no commits, pushes, GitHub comments or approval, and the dirty clone stays untouched.
- **Interpreting the Codex Phase 3 handoff** (`summary-and-handoff/`).
- **Workshop 1 (Nov 23):** judge from the transcript and 19 screenshots how ready our project is to present, and what to fix.
- **Meeting notes for the professor:** the meeting and the presentations only. A later instruction said no team or presenter details and the same section format for every group.
- **FairCache questions:** did we replicate it, what is missing, and is a study of one component valid?
- **Chat export:** export this chat for another AI and say where the files are.
- **Fact-check** a pasted plan for the revised presentation (Nov 29).
- **This progress report**, requested by the coordinator session finalize_DIS_ML.

## 2. Timeline (MST, from transcript timestamps and file mtimes)

- **2026-11-19 15:36:** started the PR #2 review. Regenerated the figures into `.local-work/jawed-review/claude-figures/` (15:37) and the renders into `claude-render/` (15:41).
- **2026-11-19 15:42:** wrote `.local-work/jawed-review/claude-feedback.md`.
- **2026-11-23 16:00:** explained my reading of the Codex handoff (files 01–07 and the evidence CSV).
- **2026-11-23 16:26:** read the Workshop 1 transcript and 19 screenshots; assessed readiness and gave a priority list.
- **2026-11-23 ~16:30:** created the Claude Doc "CSE 598 Workshop 1 Notes — November 23, 2026" (https://claude.ai/artifact/2pWGDU2M9QaZVpozPNM7qQ), then restructured it on Pradeep's feedback (no names; fixed sections).
- **2026-11-23 16:31–16:37:** recapped the discussion; answered "did we replicate FairCache?" (no) and "is a one-component study valid?" (yes, with conditions).
- **2026-11-25 15:31:** exported this chat to `.local-work/chat-export-2026-11-25/`: `chat-conversation-only.md`, `chat-full.md` and 31 images.
- **2026-11-25:** gave Pradeep a short bullet summary of the context.
- **2026-11-29 (afternoon):** fact-checked the pasted plan for the revised presentation against `outputs/phase3-status/GEMINI-CONTEXT.md` and `.local-work/pr9-review-20261128/README.md`.
- **2026-11-29 17:06:** this report.

## 3. Results produced (with evidence)

Labels: **[M]** measured (by this session, or read directly from measured data files); **[I]** inferred; **[H]** hypothesis.

**PR #2 review** (`.local-work/jawed-review/claude-feedback.md`)
- [M] Verdict "ready with non-blocking notes". Every plotted number traces to the curated pack and the raw logs; the replays matched.
- [M] N1: the quota figure hides tenant A's 42 MiB segments (script lines 202–206).
- [M] N2: the "post-enforcement" sampling wording is imprecise. `primary_quota_probe.py:34–56` evicts and then samples in the same locked tick.
- [I] N3: "needed about 145 GiB" overstates the need. The 145.2 GiB peak includes about 14.6 GiB of file cache.
- [M] N4: the `OUT_DIR` guard is narrower in the code than the docs say. Nothing gets overwritten.

**Workshop 1 readiness** (in chat; see the export)
- [I] The project is competitive: it has a real mechanism and a replicated negative result.
- [I] Gaps:
  - no visible rubric headings (technical challenges, related work, what we built vs reused);
  - a one-line dataset description;
  - V3 rested on one seed;
  - no SLO metric.
- [I] Professor's asks, taken from the transcript: 17 minutes per group including Q&A; every baseline on every metric; full dataset detail.

**Meeting notes** (the Claude Doc above)
- [M] Three groups recorded under ten fixed sections each.
- One open comment asks Pradeep to confirm Group 2's exact title.

**FairCache assessment** (chat; sources: `summary-and-handoff/08-faircache-baseline-and-extension-plan.md` and `.local-work/handoff-2026-11-23/faircache-note.md`)
- [M] Not replicated, installed or benchmarked. No local clone of the FairCache code exists.
- [I] Mismatches:
  - our tenants share no prefixes, and shared-prefix attribution is FairCache's key mechanism;
  - we don't compute their fairness metric;
  - engine versions differ (vLLM 0.6.2 vs our 0.19).
- [I] A labelled component study is valid: port FairEvictor's eviction scoring into our LMCache quota hook. Conditions:
  - faithfulness to the paper;
  - an offline check that the port makes the same eviction decisions as their code;
  - reporting their fairness metric;
  - disclosing unused features;
  - no claim of reproduction or of their guarantees.
- [H] Cost estimate: 1–2 days to port, plus about 3–4 GPU hours. I never read FairEvictor's code myself.

**Presentation plan fact-check (Nov 29)**

Confirmed against `outputs/phase3-status/GEMINI-CONTEXT.md` and status.json:
- [M] 225 valid full runs.
- [M] Shared pool lost all 12 of 12 scan comparisons with equal, and gained 2.4–4.7 points on shift and burst.
- [M] Tenants harmed by the shared pool under scan (more than 5 points worse than equal): 3/4, 7/8, 10/16, 14/32. V3 harmed 0 under scan.
- [M] V3 vs equal on held-out seeds: 13 wins, 12 losses, 11 ties; mean −0.08 points, i.e. a tie.
- [M] Original adaptive lost 9 of 9 to equal.
- [M] Joint SLA under scan, 4 tenants: shared 36.9% vs equal 49.1%.

Confirmed against `.local-work/pr9-review-20261128/README.md` (Akshith; seeds 811/823/839):
- [M] Before the shift, V3 beat equal on all 3 seeds.
- [M] After the shift, equal was faster on all 3, by 267, 2 and 5 ms. Only one seed shows a real gap.
- [M] Correctness: 7 prompts matched when run one at a time. Some concurrent warm-cache runs produced different tokens; this is unresolved.

Corrections given to Pradeep [I]:
- fix the slide 10 wording;
- add the original adaptive 9/9 failure;
- present the model-vs-observed matches (hit rate 50% predicted vs 51–52% observed; scan reuse 0.15 vs 0.17; queueing about 38% vs 41%; V3 changed no quota at 32 tenants in 9 of 9 runs);
- add the joint SLA;
- never mix "% within 1 s" and "median ms" on one chart;
- assume 17 minutes including Q&A.

**Chat export**
- [M] `.local-work/chat-export-2026-11-25/` (written by `scratchpad/export_chat.py`, a temporary location).

## 4. Decisions taken

**Pradeep's decisions**
- Meeting notes carry no team or presenter details, and use one fixed section set for every group.
- The PR review stays private (from the prompt): no GitHub posts and no branch changes.

**My judgment calls**
- **Renders went into the private review folder** because the scratchpad became unavailable, and the prompt allowed that folder.
- **Advised against new Sol runs before the Nov 25 talk.** Sol was unreachable then, and rehearsal was worth more.
- **Advised not claiming FairCache at the Nov 25 talk,** with a go/no-go around Nov 26. Nothing had been run.
- **Recommended FairEvictor's eviction scoring as the one component to study.** It fits our quota and eviction hook and targets the churn we diagnosed. Shared-prefix attribution needs a workload we don't have.
- **Fact-check:** treated the pre-shift V3 gain (+7.3 points, 4 tenants) as exploratory, because the frozen plan didn't include it.

## 5. Direction changes (as seen from this session)

- **Nov 19 → 23:** the focus moved from evidence figures (PR #2) to presentation readiness and Phase 3 planning.
- **Nov 23:** Codex picked FairCache as the target paper for reproduction plus an extension. Given the time and compute available, this session argued for a fallback: a labelled component study, or related work only.
- **Nov 23 → 29:** the story moved from "adaptive V3 improves latency" (tuning seed 601, −19.85% median) to "V3 ties equal on held-out seeds; the shared pool is efficient but unsafe under scan". The 19.9% figure is now appendix or historical only.
- **Nov 29:** the proposed title drops "Cost-Aware", since no policy models cost. The proposal comes from the plan Pradeep pasted; I confirmed the reasoning.
- **Dropped or deferred:** a FairCache reproduction (not started, as far as this session knows) and new runs before the talk.

## 6. Open items, blockers and risks before Dec 5

- **FairCache:** still not reproduced. The report may cite it only as related work unless a labelled component study is finished and verified.
- **Output correctness:** concurrent warm-cache runs sometimes produce different tokens. This is unresolved and limits any serving-quality claim.
- **Synthetic workload:** random token IDs and no named dataset. The professor asked for dataset detail.
- **Narrow scope:** one model, one load level (0.5 req/s), one cache-to-data ratio.
- **Confound:** the hot tenant's share shrinks as the tenant count grows.
- **Few seeds:** 3–5 held-out seeds per cell; per-tenant samples are small at 32 tenants.
- **Mixed metrics:** "% within 1 s" (main study) and median ms (Akshith) must stay separate and clearly labelled.
- **Title:** "Cost-Aware" in the official project title doesn't match what was built. Decide before the report.
- **Meeting-notes doc:** Group 2's title is still unconfirmed.
- **FairEvictor code:** never inspected by this session. Any port estimate is unverified.
- **Evidence freeze** was Nov 29, per the frozen plan. Any new run after it needs explicit labelling.

## 7. Honest view

**The project can claim**
- A working tenant-aware quota mechanism on vLLM + LMCache, holding about 128 GiB of CPU KV cache while serving [M].
- A diagnosed negative result: the original adaptive policy lost 9 of 9. Quota churn cut occupancy (about 75 vs 128 GiB) and raised evictions (351 vs 207 GiB) [M].
- On held-out seeds, cautious adaptive V3 ties equal quotas [M]. Simple models explain why: hit rate ≈ space held / pool size, and the fixed prior means V3 never moves at 32 tenants [I, with matching numbers].
- An unrestricted shared LRU pool gains 2.4–4.7 points on shift and burst but fails under scan. It harmed 44–88% of tenants and lost the joint SLA [M]. The scan collapse matches an LRU-pollution model [I].
- The lesson: judge cache policies per tenant and by workload timing, not by averages [I].

**The project cannot claim**
- Any improvement over FairCache, or a reproduction of it.
- That adaptive allocation generally beats equal quotas. The pre-shift gain is exploratory, at 4–8 tenants only.
- Output equivalence, or answer quality.
- Generality beyond one model, one load level and a synthetic workload.
- A cost-aware policy.
