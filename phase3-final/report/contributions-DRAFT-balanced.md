# Individual Contributions: draft (CON-01/02), balanced version
- **Written by:** the coordinator (finalize_DIS_ML), 2026-11-29 20:20 MST (from `date`), at the user's request for an "equal contribution" section.
- **Status:** DRAFT. Each member must read, correct and approve their own row before it goes into `DRAFT-6p.md`. The report session owns `DRAFT-6p.md`; this file does not change it.
- **Assignment rule** (`summary-and-handoff/phase-3-assignment.txt`, lines 340–359):
  - describe actual work completed, not Phase 1 roles;
  - avoid generic statements such as "All members contributed equally to everything";
  - individual grades may depend on this section.

  So the draft does not use the generic sentence by itself. It shows equal shares by giving every member a row of the same weight, with concrete work and evidence.
- **Sources:**
  - `summary-and-handoff/03-history-and-team.md`: workstreams, PRs 1–7, review rotation;
  - `.local-work/pr9-review-20261128/README.md`: PR 9, prepared by Akshith;
  - Sol job records in `rethink-20261126/HANDOFF.md` §7.
- **[CONFIRM] marks** are items I could not verify from the files. The member decides each one.

---

## Text for the report (paste after approval)

## Individual Contributions

The three members shared the work in roughly equal parts, split by workstream. Each person's concrete work is listed below. Where two people worked on one part, the list says who did which piece.

| Team member | Contributions |
|---|---|
| Venkata Pradeep Reddy Venuthurla | **Built** the system architecture and the GPU/CPU integration: tenant-tagged requests through vLLM to the LMCache CPU tier, the quota enforcer, and the live controller and runner. **Ran** the live experiments on ASU Sol: the original equal/fixed/adaptive comparison, the 225-run held-out study at 4–32 tenants (E1), and the supplementary real-document, output-agreement and v3n runs (E3). **Analyzed** the original adaptive policy's failure (the churn diagnosis) and designed and screened the cautious adaptive policy (V3). **Prepared** the presentation integration and drafted report sections [CONFIRM which]. |
| Akshith Reddy Ganta | **Built** the allocation-policy contract and the baseline and allocation policies, with offline validation of those policies (PRs 4–5). **Ran** a separate set of 9 live runs comparing V3 with equal quotas (E2, PR 9) and analyzed their median first-token latency before and after the demand shift. **Prepared** the policy presentation material and the PR 9 workshop materials. Reviewed Pradeep's work under the team's review rotation [CONFIRM done]. Drafted report sections [CONFIRM which]. |
| Jauwaad Shams | **Built** the evidence and metric layer: curated evidence claims, metric definitions and saved-log checks (PR 1). **Produced** the historical evidence figures (PR 2). **Wrote** the controlled HTTP evaluation specification (PR 3). **Prepared** the evidence presentation material. Reviewed Akshith's work under the team's review rotation [CONFIRM done]. Drafted report sections [CONFIRM which]. |

---

## What each member should check before approving
1. **Pradeep:** confirm which implementation pieces were yours alone and which were shared. `03-history-and-team.md` says to "confirm exact individual implementation ownership against commits". Name your report sections.
2. **Akshith:** confirm PR 9 is yours alone, and say whether you also worked on V3, the scaling runs or the report figures. Name your report sections.
3. **Jauwaad:** confirm PRs 1–3, and add any Phase 3 work not in those PRs: figures, review or writing. Name your report sections.
4. **All three:**
   - **Balance:** if any row is clearly thinner, add that member's real Phase 3 work. Don't pad a row with work they didn't do.
   - **Opening sentence:** keep "roughly equal parts" only if all three agree it's true. Otherwise delete it; the table alone meets the rule.
   - **Review rotation:** Pradeep reviews Jauwaad. Add that to Pradeep's row once it's done (REV-01).

## Checklist (from `contributions-template.md`)
- [ ] Every member wrote or approved their own row.
- [ ] Each row names at least one component, one experiment or analysis, and one report section.
- [ ] Shared work says who did which part.
- [ ] No sentence that says only "contributed equally to everything".
