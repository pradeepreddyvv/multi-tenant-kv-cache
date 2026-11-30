"""Validate block interpretation: len(hash_ids) vs ceil(input_length/512); hash size consistency."""
import json, sys, collections
B = 512
for path in sys.argv[1:]:
    n = 0; mism = collections.Counter(); keys = collections.Counter(); sizes = {}; incons = 0; ts_dec = 0; prev = -1
    tail_hash_then_full = 0
    for line in open(path):
        r = json.loads(line); n += 1
        keys[tuple(sorted(r))] += 1
        il, h = r['input_length'], r['hash_ids']
        d = len(h) - (-(-il // B)); mism[d] += 1
        if r['timestamp'] < prev: ts_dec += 1
        prev = r['timestamp']
        for i, x in enumerate(h):
            s = B if i < len(h) - 1 else il - B * (len(h) - 1)
            if x in sizes and sizes[x] != s: incons += 1
            sizes.setdefault(x, s)
    print(path.split('/')[-1], 'rows', n, 'keys', dict(keys), 'len(hash)-ceil(il/512):', dict(mism),
          'timestamp decreases', ts_dec, 'hash size inconsistencies', incons, 'unique hashes', len(sizes))
