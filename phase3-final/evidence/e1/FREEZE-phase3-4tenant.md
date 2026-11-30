# Phase 3 held-out replication: frozen before any run (written 2026-11-25, before allocation 2405393 started)

Code: byte-identical copy of /scratch/<sol-user>/DIS_ML/algorithm-suite-20261121/repo (the code that produced the seed-601 screen). SHA256 of the copied tree is in REPO-SHA256SUMS. No policy or analyzer change.

Selection seed: 601 (used to pick V3; now treated as development data, NOT as evidence).
Held-out seeds: 602, 603, 604, 605, 606 (never used before; earlier seeds were 11, 29, 47, 501, 601, 701).
Policies: equal (reference), v3 (frozen cautious adaptive), shared (no quotas). Order rotated per seed.
Block 1 (primary): demand-shift scenario, 1,200 s, warm-up 600 s, shift at 900 s, 128 GiB, 64 prefixes/tenant, 0.5 req/s, Qwen2.5-32B rev 5ede1c97.
Block 2 (secondary, only if time remains): scan scenario, seeds 602-604, same settings.

Primary endpoints, per seed, paired against equal on the same trace:
1. After-shift aggregate median TTFT and the TTFT distribution (CDF).
2. After-shift SLO attainment at fixed thresholds 0.5, 1.0, 1.5, 2.0 and 3.0 s (curve, not one cherry-picked cutoff).
3. Per-tenant after-shift median TTFT change versus equal (tenant harm).
4. After-shift reuse fraction; p95 reported with one documented quantile convention.
Report wins out of 5 seeds and per-seed paired differences. Any run with problems or request errors is kept in the inventory but excluded from summaries.
