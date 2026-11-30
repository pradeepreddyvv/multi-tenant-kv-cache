# Scaling-all study: frozen before any 8- or 16-tenant screening data (2026-11-26, about 00:50 MST)

Code: copy of tenant-scaling-20261121/repo. Policy files are byte-identical to phase3-20261125/repo; scripts differ only by the tenant-count generalization (4-tenant traces unchanged). See REPO-SHA256SUMS.
Fixed settings: Qwen2.5-32B-Instruct rev 5ede1c97, A100 80 GB, 128 GiB LMCache CPU cache, 4096+64-token prompts, 32 output tokens, 0.5 req/s total, 1200 s run, warm-up 600 s, shift at 900 s, prefix pool 256/N per tenant (256 prefixes in total).

## Questions
- Q-scale: do the 4-tenant conclusions (V3 roughly equals equal; shared sharing raises the average but harms some tenants) hold at 8 and 16 tenants?
- Q-best: which isolating policy is best at each tenant count, chosen on the dev seed only and then confirmed on held-out seeds?

## Stage A: screening (dev seed 601 only)
All 7 policies x shift/scan/burst at N = 8 and 16 (21 runs each). 4 tenants already screened (algorithm-suite-20261121).
Selection rule (tools/select.py): among isolating policies {equal, fixed, adaptive, slow, reuse, v3}, the highest mean after-shift attainment@1s over the three scenarios; it must beat equal by at least 1.0 point, otherwise equal. Shared is reported but never selected (it has no isolation).
Applied to 4 tenants now: v3 (35.4 vs equal 32.0), so there is no extra 4-tenant stage C.

## Stage B: held-out confirmation (seeds 602-604)
equal, v3, shared x shift/scan/burst x N = 8 and 16 (54 runs), plus N = 4 burst (9 runs). Policy order rotated per seed.
## Stage C: winner confirmation
If the N = 8 or N = 16 winner is not equal or v3, it runs on the same held-out cells (9 runs per N).

## Endpoints (tools/endpoints.py, identical to phase 3)
Primary: after-shift window [900, 1200) s, attainment@1s. Secondary: median TTFT, nearest-rank p95, attainment at 0.5/1/1.5/2/3 s, reuse, the full measured window [600, 1200) s.
Paired comparisons by seed, reported as wins out of 3. Per-tenant harm is reported as the att@1s change, pooled over seeds at 16 tenants (about 10 requests per tenant per run).
Runs count only if analyze_live validity passes, there are 0 problems and 0 errors. Failed runs are reported, never silently replaced.

## Known confound (stated, not fixed)
The hot tenant has weight 3 and the others 1, so the hot share falls from 50% (N=4) to 30% (N=8) to about 16% (N=16). Tenant count and skew therefore change together.
