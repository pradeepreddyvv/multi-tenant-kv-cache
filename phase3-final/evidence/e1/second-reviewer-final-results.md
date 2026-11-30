# Multi-Tenant CPU KV-Cache Allocation: Final Results and Project Status

Evidence reviewed November 26, 2026. This consolidates completed work; it is not the final course submission.

## Project in plain language

Several applications share one language model. Repeated prompt prefixes can reuse saved attention keys and values, avoiding repeated computation. The GPU runs inference; LMCache retains reusable KV data in CPU RAM. The experiment asks how to divide that limited CPU cache: equal fixed quotas, quotas adjusted to demand, or a shared pool without tenant quotas.

The implemented contribution is a controlled quota-policy study on vLLM and LMCache, including isolation diagnostics, controller variants, paired workload evaluation and per-tenant analysis. It does not demonstrate a new cost model or a reproduced FairCache extension.

## What was completed

- Earlier component diagnostics demonstrated approximately 128 GiB of retained KV data, tagged cache identities, and quota enforcement affecting the targeted tenant. These are separate feasibility runs; do not claim every later run filled the entire cache.
- Offline allocation validation and 1,560 exploratory simulation cases informed the live hypotheses. Simulation cache-hit gains are not live latency gains. Historical logic-test totals overlap and must not be added together.
- Original live comparisons: 27 runs, three policies at 4/8/16 tenants on three seeds.
- Development screening: 84 runs, seven policies across three workloads at 4/8/16/32 tenants, seed 601.
- Held-out evaluation: 114 runs. The balanced comparison uses three policies × four tenant counts × three workloads × three seeds = 108 runs. Six additional runs extend the four-tenant shift experiment from three to five seeds.
- Total: 225 full runs marked valid, with zero recorded request errors or analysis problems. A separate 32-tenant smoke test failed on a telemetry gap; it is not one of these 225 full runs.

## Experimental setup

Qwen2.5-32B-Instruct on one A100 80 GB per run; 128 GiB CPU-cache budget; 4,096-token prefixes plus 64-token suffixes; 32 generated tokens; baseline arrival rate 0.5 requests/second; 256 prefixes across tenants. Each run lasts 1,200 seconds, with 600 seconds warm-up and a shift at 900 seconds. Workloads are moving demand, one-time-prefix scanning, and bursts.

For the scaling comparison, the main endpoint is the percentage of requests receiving their first token within one second in [900,1200). Tenant harm uses the full measured window [600,1200), pooled across seeds 602–604, with a loss greater than five percentage points against equal. Those are different windows and estimands.

## Final research answers

**Q1: Can the system retain a large CPU cache while serving?** Yes in this setup. The earlier occupancy experiment directly demonstrated approximately 128 GiB retained; the subsequent 225 full runs support operation with a 128 GiB configured budget. Valid execution does not establish answer quality or maximum sustainable throughput.

**Q2: Does adaptive repartitioning help?** No reliable advantage was demonstrated. The original adaptive policy lost all nine original paired comparisons against equal on the selected post-shift attainment metric. V3 was selected at four and eight tenants on the development seed, but across the 36 balanced held-out comparisons it had 13 wins, 12 losses and 11 ties, averaging about −0.08 percentage points against equal. This is descriptive evidence of similar observed attainment, not a statistical equivalence test.

The original four-tenant frozen plan also designated median TTFT, its distribution and tenant medians as endpoints. For its five held-out shift seeds, V3 had a lower aggregate median TTFT on three of five seeds; paired changes were +3.23%, −1.42%, −2.37%, +1.24%, and −14.00% (negative means faster). These mixed results must remain visible: the one-second attainment result does not mean every latency endpoint is identical. The earlier 19.9% median improvement remains a historical tuning-seed observation, not a general performance claim.

**Q3: Can aggregate gains hide tenant harm?** Yes. Sharing improves mean attainment by about 2.4–4.7 percentage points on shift and burst workloads, but loses all 12 paired scan comparisons. Under scan, the number of tenants losing more than five points is 3/4, 7/8, 10/16 and 14/32. V3 has zero such scan harms, but does have harmed tenants in some shift and burst cells. No policy is proven universally harmless.

**Practical interpretation:** Equal fixed quotas are the best-supported simple default among the tested choices when predictable tenant protection matters. Unrestricted sharing can benefit aggregate performance, but exposes tenants to interference. Dynamic quotas did not demonstrate a consistent advantage sufficient to justify their complexity here.

## Balanced held-out results

Values are mean percentages of requests with first token within one second over seeds 602–604. Counts are V3 wins/losses/ties against equal. This table consistently uses three seeds, including four-tenant shift.

| Tenants | Workload | Equal | V3 | Shared | V3 W/L/T | Shared harmed | V3 harmed |
|---|---|---:|---:|---:|---|---:|---:|
| 4 | shift | 41.2 | 40.1 | 44.1 | 1/2/0 | 1/4 | 1/4 |
| 4 | scan | 22.4 | 23.7 | 11.2 | 2/0/1 | 3/4 | 0/4 |
| 4 | burst | 41.1 | 40.2 | 44.4 | 0/2/1 | 0/4 | 0/4 |
| 8 | shift | 40.8 | 40.8 | 45.4 | 2/1/0 | 1/8 | 2/8 |
| 8 | scan | 30.4 | 29.9 | 19.0 | 0/2/1 | 7/8 | 0/8 |
| 8 | burst | 40.2 | 40.9 | 44.0 | 2/1/0 | 1/8 | 2/8 |
| 16 | shift | 40.3 | 40.6 | 43.7 | 1/0/2 | 2/16 | 0/16 |
| 16 | scan | 35.2 | 35.3 | 30.9 | 1/1/1 | 10/16 | 0/16 |
| 16 | burst | 41.9 | 40.4 | 46.2 | 1/2/0 | 2/16 | 2/16 |
| 32 | shift | 41.0 | 40.6 | 43.4 | 0/1/2 | 8/32 | 0/32 |
| 32 | scan | 36.7 | 37.1 | 33.1 | 2/0/1 | 14/32 | 0/32 |
| 32 | burst | 44.1 | 44.6 | 48.8 | 1/0/2 | 6/32 | 0/32 |

The separate five-seed four-tenant shift result is approximately equal 41.5%, V3 40.9%, shared 44.6%. Do not combine that row with the 36-comparison balanced summary without explaining the different seed set.

## Corrections to older summaries

- “13 wins and 23 losses” is incorrect: the remaining 23 comparisons contain 12 losses and 11 ties.
- “V3 harmed none” applies to the scan harm endpoint, not all workloads.
- “V3's earlier win was luck” overstates the evidence. Say the development-seed benefit did not consistently replicate.
- “Shared harm grows with tenant count” is not generally supported. The worst shift-tenant loss grows in this sample, but the scan harmed fraction is nonmonotonic and ends lower at 32 tenants.
- “128 GiB worked in every run” should distinguish configured capacity from measured retained occupancy.
- The earlier FairCache reproduction and cost-aware extension were proposals. They were not completed experimental baselines. Use equal quotas as the actual baseline and retain FairCache as related work.
- Proposed final title: “Multi-Tenant CPU KV-Cache Allocation: Latency and Isolation Trade-offs.” Remove “Cost-Aware” unless an actual cost model is implemented and evaluated.

## Evidence limits

Increasing tenant count also reduces the hot tenant's share from 50% to about 9%; scale and skew are confounded. High-tenant-count per-tenant samples are small. Workloads use synthetic token IDs, not production traffic or an answer-quality dataset. Three common held-out seeds are limited evidence. These experiments establish neither universal superiority nor a formal latency or fairness guarantee. Churn and lost reuse support a mechanism explanation for original adaptive's poor behavior, but are not a controlled causal ablation.

## Completion boundary

Experiments are complete for the recorded test matrix. The November 26 handoff reports all GPUs released; current remote queue state was not independently rechecked in this consolidation.

The final course deliverables remain distinct: write and render the final report, replace stale performance claims in the deck, confirm actual individual contributions, complete team review, and submit. The local project plan records a main body of at most six pages at 11-point font, references on additional pages, with a December 5 deadline; verify against the current course instructions before submission. No final submission or teammate approval is asserted here. Further fixed-skew testing is optional future work, not a result of this study.

## Verification and sources

Current local verification matched all 225 runs' request counts, median TTFT, attainment@1s and tenant counts to the saved aggregates in all three windows. The scaling recovery folders contained 2,369 files whose hashes matched their saved manifests; those manifests also matched the saved Sol manifests. This is a local integrity check against saved records, not a fresh remote comparison. Existing result files and reports were preserved.

- [Final run dataset](../../outputs/phase3-status/all-runs.json)
- [Existing chart report and full inventory](../../outputs/phase3-status/CSE598-Team11-Tests-and-Plan.html)
- [November 26 handoff](../handoff-20261126/HANDOFF.md)
- [Four-tenant frozen plan](../handoff-20261126/FREEZE-phase3-4tenant.md)
- [Scaling frozen plan](../handoff-20261126/FREEZE-scaling-4-8-16.md)
- [32-tenant frozen plan](../handoff-20261126/FREEZE-32.md)
- [Earlier component and simulation evidence](../../summary-and-handoff/02-results.md)
- [Verification scope](verification.json)
- [Balanced result table](held-out-results.csv)
