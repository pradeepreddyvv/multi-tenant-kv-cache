# Individual Contributions (template, placeholders only)

The assignment requires a section titled **Individual Contributions** with each member's **actual** completed work (not Phase 1 assignments). Avoid "all members contributed equally". If two people worked on one part, say who did which piece.

Nobody has filled this in yet. Each member writes their own row; then the team checks each row against evidence (commits, PRs, Sol job logs, figures).

## Table for the report

| Team member | Contributions |
|---|---|
| TODO(team): name 1 | TODO(team) |
| TODO(team): name 2 | TODO(team) |
| TODO(team): name 3 | TODO(team) |

## Prompts for each row (answer with concrete items)

For each member, list:
1. **Components built** (file or module names): e.g. tenant tags / quota hook in LMCache, quota enforcer, controller, a policy in `policy/candidates.py` or `policy/allocation.py`, trace generator `scripts/live_common.py`, runner `scripts/live_adaptive.py`, analyzer, `endpoints.py`, `tools/select.py`, LooGLE workload builder, output-agreement script.
2. **Experiments run** (which ones, how many runs, which Sol jobs): e.g. original 9-run comparison, 7-policy dev screen (seed 601), 4-tenant held-out, 8/16/32 scaling, LooGLE replication, agreement check, simulations, offline validation.
3. **Analysis and figures**: which tables/figures in this report, which diagnoses (e.g. churn diagnosis, harm tables, queueing / Che model).
4. **Writing**: which report sections drafted, which reviewed.
5. **Evidence**: PR numbers or commit hashes that show it.

## Evidence the team can check (facts only, no assignment of credit)

- GitHub repo PRs 1–7 are merged; PR 9 (workshop materials + a 9-run results CSV) was open as of Nov 28. Check each PR's author and commits on GitHub.
- Sol job IDs and run folders are listed in `rethink-20261126/HANDOFF.md` §7.
- Earlier role *proposals* exist in the handoff files. They are proposals, not proof of who did the work; do not copy them in without each member confirming.

## Final check before submission

- [ ] Every member wrote or approved their own row.
- [ ] Each row names at least one component, one experiment or analysis, and one report section.
- [ ] Shared work says who did which part.
- [ ] No "contributed equally to everything".
