"""PIV-02 bridge replay: validity gate first (FREEZE-bridge.md); policy predictions only if the gate passes.
Run: python3 -I -B run_bridge.py   (reads run dirs read-only; writes gate.tsv, gate.json, predictions.tsv/.json here)
"""
import csv
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import bridge_sim as b  # noqa: E402

LW = HERE.parents[2]
E1 = sorted(list((LW / 'sol-recovery-20261125/phase3-20261125/results').glob('heldout-*-*-6*-2405393'))
            + list((LW / 'sol-recovery-20261125/scaling-all-20261126/results').glob('heldout-n4-*-burst-60[234]-2413192')))
EV = LW / 'sol-recovery-20261125/overnight-20261129'
WINDOWS = {'before': (600, 900), 'after': (900, 1200), 'full': (600, 1200)}
GATE_PTS = 3.0


def e3b_runs():
    out = []
    for r in csv.DictReader((EV / 'VALIDATION-all.tsv').open(), delimiter='\t'):
        if r['run'].startswith('heldout-loogle-') and all(r[c] == 'PASS' for c in
                                                         ('status', 'analysis', 'trace', 'corpus', 'pressure', 'evictions')):
            hits = list(EV.glob('*/results/' + r['run']))
            assert len(hits) == 1, r['run']
            out.append(hits[0])
    return sorted(out)


def info(run):
    m = json.loads((run / 'manifest.json').read_text())
    return dict(run=run.name, set='E3-B' if 'loogle' in run.name else 'E1', policy=m['policy'],
                scenario=m.get('scenario', 'shift'), seed=m['seed'], tenants=m['tenants'], trace=m['trace_sha256'])


def live_reuse(analysis, window):
    pt = analysis['phase_tenant']
    if window == 'full':
        return None
    return (pt['before_shift' if window == 'before' else 'after_shift']['ALL'] or {}).get('reuse_fraction')


def main():
    runs = E1 + e3b_runs()
    gate_rows = []
    for run in runs:
        i = info(run)
        trace, rows, manifest, analysis = b.load_run(run)
        pol = {'shared': 'shared', 'equal': 'equal', 'v3': 'v3_logged'}.get(i['policy'])
        if pol is None:
            continue
        hits = b.replay(trace, rows, b.make(pol, i['tenants'], run))
        row = dict(i, sim_policy=pol, gate=pol != 'v3_logged')
        for w, (s, e) in WINDOWS.items():
            sim = b.reuse(trace, rows, hits, s, e)
            live = live_reuse(analysis, w)
            row['sim_' + w] = sim
            row['live_' + w] = live
            row['err_pts_' + w] = None if live is None or sim is None else round(100 * (sim - live), 2)
        gate_rows.append(row)
        print('%-48s %-9s sim_after %.4f live_after %.4f err %+.2f pts' % (
            i['run'], pol, row['sim_after'], row['live_after'], row['err_pts_after']), flush=True)
    gated = [r for r in gate_rows if r['gate']]
    worst = max(abs(r['err_pts_after']) for r in gated)
    passed = worst <= GATE_PTS
    summary = dict(gate_runs=len(gated), max_abs_err_pts_after=worst, threshold_pts=GATE_PTS, PASS=passed,
                   mean_abs_err_pts_after=round(sum(abs(r['err_pts_after']) for r in gated) / len(gated), 3),
                   by_set={s: max((abs(r['err_pts_after']) for r in gated if r['set'] == s), default=None) for s in ('E1', 'E3-B')},
                   v3_logged_max_abs_err_pts_after=max((abs(r['err_pts_after']) for r in gate_rows if not r['gate']), default=None))
    keys = list(gate_rows[0])
    with (HERE / 'gate.tsv').open('w') as f:
        w = csv.DictWriter(f, fieldnames=keys, delimiter='\t', lineterminator='\n', extrasaction='ignore')
        w.writeheader()
        w.writerows(gate_rows)
    (HERE / 'gate.json').write_text(json.dumps(dict(summary=summary, runs=gate_rows), indent=1, default=str))
    print('GATE', json.dumps(summary))
    if not passed:
        print('GATE FAILED: simulator not predictive; no Phase 2 policy claims (FREEZE-bridge.md).')
        return
    preds = []
    for run in runs:
        i = info(run)
        if i['policy'] != 'equal':
            continue
        trace, rows, _, _ = b.load_run(run)
        for pol in ('shared', 'equal', 'admit2', 's3fifo'):
            p = b.make(pol, i['tenants'])
            hits = b.replay(trace, rows, p)
            row = dict(set=i['set'], scenario=i['scenario'], seed=i['seed'], trace=i['trace'][:12], timing_from=i['run'],
                       policy=pol, chunks_written=p.written(), chain_invalid_resident=b.chain_invalid(p, trace))
            for w, (s, e) in WINDOWS.items():
                row['reuse_' + w] = b.reuse(trace, rows, hits, s, e)
                for t in i['tenants']:
                    row['reuse_%s_%s' % (w, t)] = b.reuse(trace, rows, hits, s, e, t)
            preds.append(row)
            print('%-5s %-5s %d %-7s after %.4f full %.4f written %d' % (
                row['set'], row['scenario'], row['seed'], pol, row['reuse_after'], row['reuse_full'], row['chunks_written']), flush=True)
    keys = sorted({k for r in preds for k in r}, key=lambda k: (not k[0].isalpha(), list(preds[0]).index(k) if k in preds[0] else 99, k))
    with (HERE / 'predictions.tsv').open('w') as f:
        w = csv.DictWriter(f, fieldnames=keys, delimiter='\t', lineterminator='\n')
        w.writeheader()
        w.writerows(preds)
    (HERE / 'predictions.json').write_text(json.dumps(preds, indent=1))


if __name__ == '__main__':
    main()
