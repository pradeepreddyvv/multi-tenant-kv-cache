# 32-tenant extension: frozen 2026-11-26 before any 32-tenant data

Same design, settings, endpoints and selection rule as scaling-all-20261126/FREEZE.md; only N = 32 is new.
Code change (tools/patch32.py, separate repo copy so running 4/8/16 jobs are untouched): tenant_ids accepts 32 (A..Z then a..f); --tenant-count accepts 32; tests extended. 4/8/16 identities and traces unchanged (unit tests pass, 25/25).
Pool = 256/32 = 8 prefixes per tenant; equal share = 4 GiB (4 prefixes) per tenant.
Known limits stated in advance: hot share is 3/34 = 8.8%; after-shift window has about 144 requests, so 2 to 12 per tenant and some tenants get none. Per-tenant harm is therefore judged pooled over seeds and over the full measured window [600, 1200) s, not per seed.
Blocks: screen-n32 (4 smoke + 21 screening on seed 601), heldout-n32-a (3 smoke + equal/v3/shared x shift/scan x 602-604), heldout-n32-b (burst x 602-604), winner-n32 (after screening; runs only if the winner is not equal or v3).
