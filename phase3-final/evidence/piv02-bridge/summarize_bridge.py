"""Regenerate summary.txt, summary-tie1p5.txt and mechanism.txt (the same code that was first run inline, now saved
as a file so the outputs can be reproduced on Sol). Run: python3 -I -B summarize_bridge.py"""
import io
import json
import statistics as st
import sys
from contextlib import redirect_stdout
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))


def cells():
    P = json.load(open(HERE / 'predictions.json'))
    c = {}
    for r in P:
        c.setdefault((r['set'], r['scenario'], r['seed']), {})[r['policy']] = r
    return c


def summary():
    cs_all = cells()
    print('Paired CPU-replay reuse (timing from each trace\'s equal run). Values = mean over traces; W/L/T vs equal and vs shared (after window, tie = |diff| < 0.5 pt)')
    for sset in ('E1', 'E3-B'):
        for sc in ('shift', 'scan', 'burst'):
            cs = [v for k, v in cs_all.items() if k[0] == sset and k[1] == sc]
            if not cs:
                continue
            line = f'{sset:5} {sc:5} n={len(cs)} |'
            for pol in ('shared', 'equal', 'admit2', 's3fifo'):
                a = st.mean(c[pol]['reuse_after'] for c in cs); f = st.mean(c[pol]['reuse_full'] for c in cs)
                w = st.mean(c[pol]['chunks_written'] for c in cs)
                line += f' {pol} after {100*a:5.1f} full {100*f:5.1f} wr {w:6.0f} |'
            print(line)
            for pol in ('admit2', 's3fifo', 'shared'):
                for base in ('equal', 'shared'):
                    if pol == base:
                        continue
                    d = [100*(c[pol]['reuse_after'] - c[base]['reuse_after']) for c in cs]
                    W = sum(x >= .5 for x in d); L = sum(x <= -.5 for x in d); T = len(d) - W - L
                    print(f'      {pol:6} vs {base:6}: mean {st.mean(d):+5.1f} pts  W/L/T {W}/{L}/{T}')


def summary_tie():
    cs_all = cells()
    print('Paired after-shift reuse differences; tie = |diff| < 1.5 pts (the gate max error). Post-review reporting rule; gate unchanged.')
    for sset in ('E1', 'E3-B'):
        for sc in ('shift', 'scan', 'burst'):
            cs = [v for k, v in cs_all.items() if k[0] == sset and k[1] == sc]
            if not cs:
                continue
            for pol, base in (('shared', 'equal'), ('admit2', 'equal'), ('s3fifo', 'equal'), ('admit2', 'shared'), ('s3fifo', 'shared')):
                d = [100*(c[pol]['reuse_after'] - c[base]['reuse_after']) for c in cs]
                W = sum(x >= 1.5 for x in d); L = sum(x <= -1.5 for x in d); T = len(d)-W-L
                print(f'{sset:5} {sc:5} n={len(cs)}  {pol:6} vs {base:6}: mean {st.mean(d):+5.1f}  W/L/T {W}/{L}/{T}  per-trace {[round(x,1) for x in d]}')


def mechanism():
    import run_bridge as rb
    for run in [r for r in rb.E1 + rb.e3b_runs() if '-equal-' in r.name]:
        t = json.loads((run/'trace.json').read_text()); m = json.loads((run/'manifest.json').read_text())
        sc = m.get('scenario'); last = {}; gaps = []
        for r in t:
            if sc == 'scan' and r['tenant'] == m['tenants'][-1]:
                continue
            k = (r['tenant'], r['variant'])
            if k in last and r['scheduled_at_s'] >= 600:
                gaps.append(r['scheduled_at_s'] - last[k])
            last[k] = r['scheduled_at_s']
        dur = t[-1]['scheduled_at_s'] - t[0]['scheduled_at_s']
        chunk_rate = 16 * len(t) / dur
        print(f"{run.name[:44]:44} median reuse gap {st.median(gaps):6.0f}s  p25 {sorted(gaps)[len(gaps)//4]:5.0f}s | "
              f"ghost(2048 chunks) spans ~{2048/chunk_rate:4.0f}s | S3-FIFO S(205 chunks) ~{205/chunk_rate:3.0f}s, G(~1843) ~{1843/chunk_rate:4.0f}s")


if __name__ == '__main__':
    for name, fn in (('summary.txt', summary), ('summary-tie1p5.txt', summary_tie), ('mechanism.txt', mechanism)):
        buf = io.StringIO()
        with redirect_stdout(buf):
            fn()
        (HERE / name).write_text(buf.getvalue())
        print('wrote', name)
