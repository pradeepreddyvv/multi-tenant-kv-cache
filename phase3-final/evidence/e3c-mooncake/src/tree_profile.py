"""Descriptive prefix-tree structure: distinct hashes by depth, root shares, per-root common prefix."""
import os, sys, collections
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mcsim import load_trace
for path in sys.argv[1:]:
    rows = load_trace(path); n = len(rows)
    print(os.path.basename(path), 'requests', n)
    for d in range(6):
        c = collections.Counter(r[3][d] for r in rows if len(r[3]) > d)
        print(f'  depth {d}: requests reaching {sum(c.values())}, distinct {len(c)}, top share {c.most_common(1)[0][1]/n:.3f}')
    byroot = collections.defaultdict(list)
    for r in rows: byroot[r[3][0]].append(r[3])
    for root, hs in byroot.items():
        k = 0
        while all(len(h) > k for h in hs) and len({h[k] for h in hs}) == 1: k += 1
        print(f'  root {root}: requests {len(hs)}, common-prefix blocks {k}')
