"""Gates for the S3-FIFO baseline (toy traces only; no production trace).
Run: .venv/bin/python -I -B tests/test_s3fifo.py"""
import os, sys, random, unittest
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src'))
from s3fifo import S3FIFOCache, chain_invalid_tokens, BLOCK as B
from mcsim import replay, Cache


def one(c, k):
    """Single-block request for object k; returns hit tokens."""
    return c.access(B, (k,))


def state(c):
    return list(c.S), list(c.M), list(c.G)   # each listed tail -> head


class Algorithm1Walkthrough(unittest.TestCase):
    """Hand-checked trace. Capacity 4 blocks: S share 0.4 block (any non-empty S is
    'at share'), M share 3.6 blocks (M over share at 4 blocks), G holds <= 3.6 blocks."""

    def test_walkthrough(self):
        c = S3FIFOCache(4 * B)
        one(c, 'A')                                       # 1 miss -> S
        self.assertEqual(state(c), (['A'], [], []))
        self.assertEqual(one(c, 'A'), B); self.assertEqual(one(c, 'A'), B)   # 2,3 hits
        self.assertEqual(c.freq['A'], 2)
        for k in 'BCD':
            one(c, k)                                     # 4,5,6 fill S
        self.assertEqual(state(c), (['A', 'B', 'C', 'D'], [], []))
        one(c, 'E')   # 7: full -> evictS: A freq2>1 -> M (freq 0); B freq0 -> G, evicted
        self.assertEqual(state(c), (['C', 'D', 'E'], ['A'], ['B']))
        self.assertEqual(c.freq['A'], 0)
        one(c, 'B')   # 8: full -> evictS: C -> G; B found in G -> head of M, removed from G
        self.assertEqual(state(c), (['D', 'E'], ['A', 'B'], ['C']))
        self.assertEqual(one(c, 'A'), B)                  # 9 hit in M, freq 1
        one(c, 'F')   # 10: D -> G
        self.assertEqual(state(c), (['E', 'F'], ['A', 'B'], ['C', 'D']))
        one(c, 'X')   # 11: E -> G (3 blocks <= 3.6)
        self.assertEqual(state(c), (['F', 'X'], ['A', 'B'], ['C', 'D', 'E']))
        one(c, 'Y')   # 12: F -> G; G = 4 blocks > 3.6 -> oldest C dropped
        self.assertEqual(state(c), (['X', 'Y'], ['A', 'B'], ['D', 'E', 'F']))
        for k in 'XXYY':
            one(c, k)                                     # 13-16: X,Y freq 2
        self.assertEqual(c.freq['A'], 1)
        # 17: D (in G). full -> evictS: X freq2 -> M [A,B,X]; Y freq2 -> M [A,B,X,Y] = 4 > 3.6
        #     -> evictM: A freq1 -> reinsert head freq0; B freq0 -> evicted. S now empty, loop
        #     ends; used 3 + 1 <= 4 -> insert D from G into M.
        one(c, 'D')
        self.assertEqual(state(c), ([], ['X', 'Y', 'A', 'D'], ['E', 'F']))
        self.assertEqual({k: c.freq[k] for k in 'XYAD'}, {'X': 0, 'Y': 0, 'A': 0, 'D': 0})
        one(c, 'Z')   # 18: full, S empty (< share) -> evictM: X freq0 evicted; Z -> S
        self.assertEqual(state(c), (['Z'], ['Y', 'A', 'D'], ['E', 'F']))
        s = c.st
        self.assertEqual(s['admitted_blocks'], 11)       # A B C D E B F X Y D Z
        self.assertEqual(s['evicted_blocks'], 7)         # B C D E F (S->G), B X (from M)
        self.assertEqual((s['evicted_from_S'], s['evicted_from_M']), (5, 2))
        self.assertEqual((s['promoted_S_to_M'], s['reinserted_M'], s['admitted_to_M_from_ghost']), (3, 1, 2))
        self.assertEqual(s['ghost_dropped'], 1)
        self.assertEqual(s['hit_tokens'], 7 * B)         # requests 2,3,9,13,14,15,16
        self.assertEqual(c.used, 4 * B)
        self.assertEqual(s['admitted_tokens'] - s['evicted_tokens'], c.used)


class Gates(unittest.TestCase):
    def test_freq_cap_and_main_decrement(self):
        c = S3FIFOCache(10 * B)
        for _ in range(6):
            one(c, 'A')
        self.assertEqual(c.freq['A'], 3)                 # capped at 3
        c2 = S3FIFOCache(10 * B)
        c2.M['k'] = None; c2.size['k'] = B; c2.freq['k'] = 3; c2.m_used = B
        c2._evict_m()                                    # reinserted 3->2->1->0 then evicted
        self.assertEqual(c2.st['reinserted_M'], 3)
        self.assertNotIn('k', c2.size)

    def test_threshold_sensitivity_prose_reading(self):
        for move_gt, expect_in_M in ((1, False), (0, True)):
            c = S3FIFOCache(4 * B, move_gt=move_gt)
            one(c, 'A'); one(c, 'A')                     # freq 1: 'accessed more than once'
            for k in 'BCDE':
                one(c, k)
            self.assertEqual('A' in c.M, expect_in_M)

    def test_clear_on_move_sensitivity(self):
        c = S3FIFOCache(4 * B, clear_on_move=False)
        for k in 'AAA':
            one(c, k)
        for k in 'BCDE':
            one(c, k)
        self.assertEqual(c.freq['A'], 2)

    def test_scan_resistance(self):
        rows, scan = [], 10**6
        for _ in range(60):
            for hot in range(3):
                rows.append((0, B, 0, (hot,)))
            for _ in range(8):
                rows.append((0, B, 0, (scan,))); scan += 1
        s3 = S3FIFOCache(10 * B)
        for _, il, _, h in rows:
            s3.access(il, h)
        lru, _ = replay(rows, 10 * B, 'lru')
        self.assertEqual(lru.st['hit_tokens'], 0)        # 11 distinct per round > 10
        self.assertGreaterEqual(s3.st['hit_tokens'], 3 * B * 55)  # hot set protected in M

    def test_chain_validity_and_invalid_bytes(self):
        c = S3FIFOCache(100 * B)
        c.access(3 * B, (1, 2, 3))
        # force-remove the head by hand
        del c.S[1]; c.s_used -= B; c.size.pop(1); c.freq.pop(1)
        parent = {1: None, 2: 1, 3: 2}
        self.assertEqual(chain_invalid_tokens(c.resident(), parent), 2 * B)
        self.assertEqual(c.access(3 * B, (1, 2, 3)), 0)  # 2,3 resident but unreachable
        self.assertEqual(c.st['offchain_resident_hits'], 2)
        self.assertEqual(chain_invalid_tokens(c.resident(), parent), 0)
        self.assertEqual(c.access(3 * B, (1, 2, 3)), 3 * B)

    def test_chain_invalid_function(self):
        parent = {1: None, 2: 1, 3: 2, 4: 3, 9: None, 10: 9}
        self.assertEqual(chain_invalid_tokens({1: B, 2: B, 4: 7, 10: 5}, parent), 12)
        self.assertEqual(chain_invalid_tokens({1: B, 2: B, 3: B, 4: 7}, parent), 0)

    def test_long_request_self_eviction_creates_orphans(self):
        c = S3FIFOCache(20 * B)                          # S share = 2 blocks, M share 18
        for f in range(100, 120):                        # 20 fillers, freq 2 each, fill cache
            for _ in range(3):
                one(c, f)
        hs = tuple(range(1, 11))
        c.access(10 * B, hs)
        # fillers promoted to M (M capped near 18); then the request's own later blocks
        # push its earlier blocks out of the 2-block S (freq 0 -> G): only 9, 10 remain
        self.assertEqual(list(c.S), [9, 10])
        parent = {k: (k - 1 if k > 1 else None) for k in hs}
        parent.update({f: None for f in range(100, 120)})
        self.assertEqual(chain_invalid_tokens(c.resident(), parent), 2 * B)
        self.assertEqual(c.access(10 * B, hs), 0)        # head gone -> no useful hit

    def test_exact_accounting_partial_tail(self):
        rnd = random.Random(5); c = S3FIFOCache(12 * B + 100)
        for i in range(800):
            root = rnd.randrange(15); d = rnd.randrange(1, 5)
            hs = tuple(root * 100 + j for j in range(d))
            il = B * (d - 1) + rnd.randrange(1, B + 1)
            # consistent tail size per hash: tail key distinct per length
            hs = hs[:-1] + ((hs[-1], il % B),)
            c.access(il, hs)
            self.assertLessEqual(c.used, c.cap)
            self.assertEqual(c.s_used, sum(c.size[k] for k in c.S))
            self.assertEqual(c.m_used, sum(c.size[k] for k in c.M))
            self.assertEqual(c.g_used, sum(c.G.values()))
            self.assertLessEqual(10 * c.g_used, 9 * c.cap)
            self.assertTrue(not (set(c.S) & set(c.M)) and not (set(c.size) & set(c.G)))
        s = c.st
        self.assertEqual(s['admitted_tokens'] - s['evicted_tokens'], c.used)

    def test_reproducible(self):
        rnd = random.Random(9)
        rows = [(i, B * 2, 0, (rnd.randrange(30), 1000 + rnd.randrange(200))) for i in range(2000)]
        out = []
        for _ in range(2):
            c = S3FIFOCache(40 * B)
            for _, il, _, h in rows:
                c.access(il, h)
            out.append((c.summary(), list(c.S), list(c.M), list(c.G)))
        self.assertEqual(out[0], out[1])

    def test_mcsim_lru_unchanged_import(self):
        # importing s3fifo does not alter mcsim behavior (frozen primary)
        c = Cache(4 * B, 'lru'); c.access(B, (1,))
        self.assertEqual(c.access(B, (1,)), B)


if __name__ == '__main__':
    unittest.main(verbosity=2)
