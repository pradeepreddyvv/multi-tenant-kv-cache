"""Implementation gates for the replay simulator, on tiny hand-checked toy traces only
(no production trace is used here). Run: .venv/bin/python -I tests/test_mcsim.py"""
import os, sys, unittest
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src'))
from mcsim import Cache, BLOCK, KV_BYTES_PER_TOKEN, replay, infinite_cache_hits, block_sizes, digest

B = BLOCK


def req(*hashes, tail=B):
    return (B * (len(hashes) - 1) + tail, tuple(hashes))


class Gates(unittest.TestCase):
    # --- block interpretation -------------------------------------------------
    def test_partial_tail_sizes(self):
        self.assertEqual(block_sizes(1, 1), [1])
        self.assertEqual(block_sizes(512, 1), [512])
        self.assertEqual(block_sizes(513, 2), [512, 1])
        with self.assertRaises(ValueError):
            block_sizes(1024, 3)

    # --- repeated vs new prefix -----------------------------------------------
    def test_repeated_vs_new_prefix_lru(self):
        c = Cache(10 * B, 'lru')
        self.assertEqual(c.access(*req(1, 2, 3, tail=100)), 0)          # new
        self.assertEqual(c.access(*req(1, 2, 3, tail=100)), 2 * B + 100)  # repeated: full hit
        self.assertEqual(c.access(*req(1, 2, 9)), 2 * B)                 # shared 2-block prefix
        self.assertEqual(c.access(*req(7, 2, 3)), 0)                     # new root: no hit
        s = c.summary()
        self.assertEqual((s['full_hit_requests'], s['partial_hit_requests'], s['miss_requests']), (1, 1, 2))

    def test_repeated_prefix_admit2_needs_second_sighting(self):
        c = Cache(10 * B, 'admit2')
        self.assertEqual(c.access(*req(1, 2)), 0)   # 1st sighting: rejected, ghosted
        self.assertEqual(c.used, 0)
        self.assertEqual(c.access(*req(1, 2)), 0)   # 2nd sighting: admitted
        self.assertEqual(c.used, 2 * B)
        self.assertEqual(c.access(*req(1, 2)), 2 * B)  # 3rd: hit
        s = c.summary()
        self.assertEqual((s['rejected_blocks'], s['admitted_blocks']), (2, 2))
        self.assertEqual(len(c.ghost), 0)  # admitted blocks leave the ghost

    # --- prefix-chain validity ------------------------------------------------
    def test_prefix_chain_validity(self):
        c = Cache(10 * B, 'lru')
        c.access(*req(1, 2, 3))
        del c.res[1]; c.used -= B          # evict the head by hand
        self.assertEqual(c.access(*req(1, 2, 3)), 0)  # 2,3 resident but unreachable
        self.assertEqual(c.st['offchain_resident_hits'], 2)
        self.assertEqual(c.access(*req(1, 2, 3)), 3 * B)  # head refilled -> chain whole

    def test_admit2_stops_at_first_rejected_block(self):
        c = Cache(10 * B, 'admit2')
        c.access(*req(5))            # ghost {5}
        c.access(*req(1, 5))         # 1 rejected -> 5 must not be admitted (orphan)
        self.assertNotIn(5, c.res)
        self.assertIn(5, c.ghost)
        c.access(*req(1, 5))         # both now in ghost -> both admitted
        self.assertEqual(set(c.res), {1, 5})

    def test_tail_evicted_before_head(self):
        c = Cache(4 * B, 'lru')
        c.access(*req(1, 2, 3))
        c.access(*req(9))            # cache full: 1,2,3,9
        c.access(*req(8))            # evict one: must be the oldest chain's TAIL (3)
        self.assertEqual(set(c.res), {1, 2, 9, 8})
        self.assertEqual(c.access(*req(1, 2, 3)), 2 * B)

    def test_head_first_order_sensitivity(self):
        c = Cache(4 * B, 'lru', head_mru=False)   # LMCache-like: head is evicted first
        c.access(*req(1, 2, 3)); c.access(*req(9)); c.access(*req(8))
        self.assertEqual(set(c.res), {2, 3, 9, 8})
        self.assertEqual(c.access(*req(1, 2, 3)), 0)  # whole chain lost by one eviction

    # --- full-cache insertion + exact byte accounting -------------------------
    def test_full_cache_insertion_exact_bytes(self):
        c = Cache(3 * B, 'lru')
        c.access(*req(1, 2, 3))
        self.assertEqual(c.used, 3 * B)           # exactly full, nothing evicted
        self.assertEqual(c.st['evicted_tokens'], 0)
        c.access(*req(4, tail=10))                # needs 10 tokens -> evicts one 512 block
        self.assertEqual(c.st['evicted_tokens'], B)
        self.assertEqual(c.used, 2 * B + 10)
        s = c.summary()
        self.assertEqual(s['bytes_written'], (3 * B + 10) * KV_BYTES_PER_TOKEN)
        self.assertEqual(s['evicted_bytes'], B * KV_BYTES_PER_TOKEN)
        self.assertEqual(s['final_resident_bytes'], sum(c.res.values()) * KV_BYTES_PER_TOKEN)
        self.assertEqual(s['admitted_tokens'] - s['evicted_tokens'], c.used)

    def test_partial_tail_fits_without_eviction(self):
        c = Cache(B + 100, 'lru')
        c.access(*req(1, 2, tail=100))
        self.assertEqual((c.used, c.st['evicted_tokens']), (B + 100, 0))

    def test_request_larger_than_cache_raises(self):
        c = Cache(2 * B, 'lru')
        with self.assertRaises(RuntimeError):
            c.access(*req(1, 2, 3))

    # --- looping scan ---------------------------------------------------------
    def test_looping_scan_larger_than_cache(self):
        loop = [req(k) for k in range(1, 6)] * 4     # 5 one-block requests, cache holds 4
        lru, _ = replay([(0, il, 0, h) for il, h in loop], 4 * B, 'lru')
        self.assertEqual(lru.st['hit_tokens'], 0)    # classic LRU thrash
        adm, _ = replay([(0, il, 0, h) for il, h in loop], 4 * B, 'admit2')
        self.assertEqual(adm.st['hit_tokens'], 0)    # ghost (4) shorter than loop (5)
        self.assertEqual(adm.st['admitted_tokens'], 0)  # ...but writes nothing

    def test_scan_resistance_hot_set(self):
        rows, scan = [], 1000
        for _ in range(20):
            rows.append(req(1, 2))
            for _ in range(4):
                rows.append(req(scan)); scan += 1
        rows = [(0, il, 0, h) for il, h in rows]
        lru, _ = replay(rows, 4 * B, 'lru')
        adm, _ = replay(rows, 4 * B, 'admit2', ghost_capacity=8)
        self.assertEqual(lru.st['hit_tokens'], 0)             # scans flush the hot pair
        self.assertEqual(adm.st['hit_tokens'], 18 * 2 * B)    # admitted on 2nd, hit 3rd..20th

    # --- bounded history ------------------------------------------------------
    def test_bounded_ghost_history(self):
        c = Cache(3 * B, 'admit2')                 # ghost capacity 3 entries
        for k in range(1, 11):
            c.access(*req(k))
        self.assertEqual(list(c.ghost), [8, 9, 10])  # oldest aged out
        self.assertEqual(c.ghost_peak, 3)
        c.access(*req(1))                          # aged out -> rejected again
        self.assertEqual(c.used, 0)
        c.access(*req(10))                         # in ghost -> admitted
        self.assertEqual(set(c.res), {10})

    # --- disabled-filter equivalence + reproducibility -----------------------
    def _toy(self, n=400, seed=7):
        import random
        rnd = random.Random(seed); rows = []
        for i in range(n):
            root = rnd.randrange(12); depth = rnd.randrange(1, 6)
            h = tuple(root * 100 + d for d in range(depth)) + ((10**6 + i,) if rnd.random() < .5 else ())
            rows.append((i, B * (len(h) - 1) + rnd.randrange(1, B + 1), 1, h))
        return rows

    def test_disabled_filter_equals_lru(self):
        rows = self._toy()
        for cap in (6 * B, 20 * B, 60 * B):
            a, _ = replay(rows, cap, 'lru')
            b, _ = replay(rows, cap, 'admit2', filter_enabled=False)
            self.assertEqual(a.st, b.st)
            self.assertEqual(list(a.res.items()), list(b.res.items()))
            a2, _ = replay(rows, cap, 'lru', head_mru=False)
            b2, _ = replay(rows, cap, 'admit2', filter_enabled=False, head_mru=False)
            self.assertEqual(a2.st, b2.st)

    def test_reproducible(self):
        rows = self._toy()
        d = [digest(replay(rows, 20 * B, p)[0].summary()) for p in ('lru', 'admit2', 'lru', 'admit2')]
        self.assertEqual(d[0], d[2]); self.assertEqual(d[1], d[3])

    def test_infinite_cache_bound(self):
        rows = self._toy()
        hit, tot = infinite_cache_hits(rows)
        big, _ = replay(rows, 10**9, 'lru')
        self.assertEqual(big.st['hit_tokens'], hit)
        for cap in (6 * B, 20 * B):
            for p in ('lru', 'admit2'):
                self.assertLessEqual(replay(rows, cap, p)[0].st['hit_tokens'], hit)


if __name__ == '__main__':
    unittest.main(verbosity=2)
