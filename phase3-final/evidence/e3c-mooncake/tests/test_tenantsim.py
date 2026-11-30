"""Gates for the SECONDARY constructed-tenant simulator (toy traces only)."""
import os, sys, unittest, random
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src'))
from tenantsim import (TenantCache, replay_tenants, assign, root_common_prefix, session_key,
                       FROZEN_REPO, KV_BYTES_PER_TOKEN)
from mcsim import replay, BLOCK as B


def toy(n=500, seed=3):
    rnd = random.Random(seed); rows = []
    for i in range(n):
        root = rnd.randrange(2); sess = rnd.randrange(30); depth = rnd.randrange(0, 5)
        h = (root, 1000 + root) + tuple(10**4 * sess + 10 * root + d for d in range(depth))
        rows.append((i * 700, B * (len(h) - 1) + rnd.randrange(1, B + 1), 1, h))
    return rows


class TenantGates(unittest.TestCase):
    def test_shared_single_tenant_equals_mcsim_lru(self):
        rows = toy()
        for cap in (8 * B, 40 * B):
            c, _ = replay_tenants(rows, ['T0'] * len(rows), ('T0',), cap, 'shared')
            ref, _ = replay(rows, cap, 'lru')
            self.assertEqual(c.st['hit']['T0'], ref.st['hit_tokens'])
            self.assertEqual(c.st['evicted']['T0'], ref.st['evicted_tokens'])

    def test_equal_isolates_tenants(self):
        c = TenantCache(('A', 'B'), 4 * B, 'equal')    # 2 blocks each
        c.access('B', B, (1,))
        for k in range(10, 30):
            c.access('A', B, (k,))                        # A floods
        self.assertEqual(c.access('B', B, (1,)), B)      # B untouched
        s = TenantCache(('A', 'B'), 4 * B, 'shared')
        s.access('B', B, (1,))
        for k in range(10, 30):
            s.access('A', B, (k,))
        self.assertEqual(s.access('B', B, (1,)), 0)      # shared: flushed

    def test_no_cross_tenant_sharing(self):
        c = TenantCache(('A', 'B'), 8 * B, 'shared')
        c.access('A', B, (1,))
        self.assertEqual(c.access('B', B, (1,)), 0)
        self.assertEqual(c.access('A', B, (1,)), B)

    def test_quota_sweep_and_oversize_rejection(self):
        c = TenantCache(('A', 'B'), 4 * B, 'equal')
        c.access('A', 2 * B, (1, 2))
        c.apply_quotas({'A': B * KV_BYTES_PER_TOKEN, 'B': 3 * B * KV_BYTES_PER_TOKEN})
        self.assertEqual(c.used['A'], B)
        self.assertEqual(c.access('A', 2 * B, (1, 2)), B)  # tail evicted, head kept
        c.access('A', 3 * B, (7, 8, 9))                    # quota 1 block: admits 7 only
        self.assertEqual(c.used['A'], B)
        self.assertEqual(c.st['rejected']['A'], 3 * B)  # block 2 earlier + blocks 8, 9

    def test_v3_quotas_valid(self):
        rows = toy(3000)
        owners, tenants = assign(rows, 'A', 1, 4)
        cap = 64 * 2**30 // KV_BYTES_PER_TOKEN
        c, log = replay_tenants(rows, owners, tenants, cap, 'v3')
        for _, q in log:
            self.assertEqual(sum(q.values()), 64 * 2**30)
            self.assertTrue(all(v % 2**30 == 0 for v in q.values()))
        self.assertLessEqual(c.total, cap)

    def test_session_assignment(self):
        rows = toy()
        k = root_common_prefix(rows)
        self.assertEqual(k, {0: 2, 1: 2})
        for rule in 'AB':
            owners, _ = assign(rows, rule, 2, 4)
            seen = {}
            for r, t in zip(rows, owners):
                key = session_key(r[3], k)
                self.assertEqual(seen.setdefault(key, t), t)
            self.assertEqual(owners, assign(rows, rule, 2, 4)[0])   # reproducible

    def test_frozen_repo_untouched(self):
        self.assertFalse(os.path.exists(os.path.join(FROZEN_REPO, 'policy', '__pycache__')))


if __name__ == '__main__':
    unittest.main(verbosity=2)
