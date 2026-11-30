import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import bridge_sim as b  # noqa: E402


def req(rid, tenant, base, n=4, extra=10):
    return dict(request_id=rid, tenant=tenant, prompt=[base * 1000 + i for i in range(n * b.CHUNK)] + [7] * extra)


def rows(trace, gap=10.0, ttft=1.0):
    return {r['request_id']: dict(submitted_at_s=i * gap, first_token_at_s=i * gap + ttft, status='ok',
                                  prompt_tokens=len(r['prompt'])) for i, r in enumerate(trace)}


class BridgeTests(unittest.TestCase):
    def test_repeat_hits_and_partial_chunk_not_eligible(self):
        t = [req('a', 'A', 1), req('b', 'A', 1)]
        h = b.replay(t, rows(t), b.Shared(['A', 'B']))
        self.assertEqual(h, {'a': 0, 'b': 4 * b.CHUNK})
        self.assertAlmostEqual(b.reuse(t, rows(t), h, 0, 100), 0.5)

    def test_store_after_first_token_means_overlap_misses(self):
        t = [req('a', 'A', 1), req('b', 'A', 1)]
        r = rows(t, gap=1.0, ttft=5.0)          # second lookup before the first store
        self.assertEqual(b.replay(t, r, b.Shared(['A']))['b'], 0)

    def test_failed_request_not_stored(self):
        t = [req('a', 'A', 1), req('b', 'A', 1)]
        r = rows(t)
        r['a']['status'] = 'error'
        self.assertEqual(b.replay(t, r, b.Shared(['A']))['b'], 0)

    def test_lru_eviction_and_prefix_chain(self):
        t = [req('a', 'A', 1, n=2), req('b', 'A', 2, n=2), req('c', 'A', 1, n=2)]
        h = b.replay(t, rows(t), b.Shared(['A'], capacity=3))
        self.assertEqual(h['c'], 0)               # head chunk of 'a' evicted first -> no contiguous hit

    def test_equal_partitions_isolate(self):
        t = [req('a', 'A', 1, n=2), req('b', 'B', 2, n=2), req('c', 'B', 3, n=2), req('d', 'A', 1, n=2)]
        shared = b.replay(t, rows(t), b.Shared(['A', 'B'], capacity=4))
        equal = b.replay(t, rows(t), b.Partitioned(['A', 'B'], capacity=4))
        self.assertEqual(shared['d'], 0)          # B's two prefixes pushed A out of the shared pool
        self.assertEqual(equal['d'], 2 * b.CHUNK)

    def test_admit2_needs_second_sighting_and_resists_scan(self):
        t = [req('a', 'A', 1, n=2), req('b', 'A', 1, n=2), req('c', 'A', 1, n=2)]
        h = b.replay(t, rows(t), b.Admit2(['A']))
        self.assertEqual((h['a'], h['b'], h['c']), (0, 0, 2 * b.CHUNK))
        hot = [req('h%d' % i, 'A', 1, n=2) for i in range(3)]
        scan = [req('s%d' % i, 'B', 100 + i, n=2) for i in range(20)]
        t = hot + scan + [req('z', 'A', 1, n=2)]
        self.assertEqual(b.replay(t, rows(t), b.Admit2(['A', 'B'], capacity=4))['z'], 2 * b.CHUNK)
        self.assertEqual(b.replay(t, rows(t), b.Shared(['A', 'B'], capacity=4))['z'], 0)

    def test_admission_stops_at_first_rejected_chunk(self):
        p = b.Admit2(['A'], capacity=10)
        k = [b'k1', b'k2', b'k3']
        p.ghost.update({b'k1': None, b'k3': None})
        p.store('A', k)
        self.assertEqual(set(p.c.d), {b'k1'})     # k2 rejected -> k3 not admitted though seen before
        self.assertIn(b'k2', p.ghost)

    def test_resize_schedule(self):
        p = b.Partitioned(['A', 'B'], capacity=8, schedule=[(5.0, {'A': 1, 'B': 7})])
        p.store('A', [b'x', b'y'])
        p.advance(6.0)
        self.assertEqual(len(p.p['A'].d), 1)

    def test_deterministic(self):
        t = [req('r%d' % i, 'AB'[i % 2], i % 3, n=2) for i in range(12)]
        self.assertEqual(b.replay(t, rows(t), b.Shared(['A', 'B'], capacity=5)),
                         b.replay(t, rows(t), b.Shared(['A', 'B'], capacity=5)))

    def test_s3fifo_wrapper_filters_one_hit_wonders(self):
        hot = [req('h%d' % i, 'A', 1, n=2) for i in range(4)]
        scan = [req('s%d' % i, 'B', 100 + i, n=2) for i in range(30)]
        t = hot + scan + [req('z', 'A', 1, n=2)]
        h = b.replay(t, rows(t), b.make('s3fifo', ['A', 'B']))
        self.assertEqual(h['h1'], 2 * b.CHUNK)            # inserted into S at first store, hit next time
        lru = b.replay(t, rows(t), b.Shared(['A', 'B'], capacity=20))
        s3 = b.replay(t, rows(t), b.S3FIFO(['A', 'B'], capacity=20))
        self.assertEqual(lru['z'], 0)                      # 30 one-time prefixes flushed the LRU pool
        self.assertEqual(s3['z'], 2 * b.CHUNK)             # S3-FIFO kept the hot prefix in M

    def test_s3fifo_lookup_does_not_mutate(self):
        p = b.S3FIFO(['A'], capacity=20)
        p.store('A', [b'a', b'b'])
        before = dict(p.c.freq)
        self.assertEqual(p.lookup('A', [b'a', b'b', b'c']), 2)
        self.assertEqual(dict(p.c.freq), before)


if __name__ == '__main__':
    unittest.main()
