"""RQ3 figures from the bridge replay (CPU simulation): useful reuse and bytes written, as two separate charts.
Run: ../.venv/bin/python -I plot_bridge.py   -> figures/fig-bridge-reuse.png, fig-bridge-writes.png, fig-bridge-rq3.png
"""
import json
import statistics as st
from pathlib import Path

import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt  # noqa: E402

HERE = Path(__file__).resolve().parent
OUT = HERE / 'figures'
OUT.mkdir(exist_ok=True)
POLICIES = [('shared', 'Shared LRU', '#257de0'), ('equal', 'Equal quotas', '#f47230'),
            ('admit2', 'Second-sighting admission', '#00b894'), ('s3fifo', 'S3-FIFO', '#f2a600')]
GROUPS = [('E1', 'shift'), ('E1', 'burst'), ('E1', 'scan'), ('E3-B', 'shift'), ('E3-B', 'scan')]
TEXT, TEXT2, GRID = '#191919', '#666666', '#e6e6e6'
CHUNK_GIB = 256 * 256 / 1024 / 1024          # 256 tokens x 256 KiB = 64 MiB = 1/16 GiB

preds = json.loads((HERE / 'predictions.json').read_text())
cells = {}
for r in preds:
    cells.setdefault((r['set'], r['scenario']), {}).setdefault(r['policy'], []).append(r)


def value(group, pol, metric):
    rows = cells[group][pol]
    if metric == 'reuse':
        return 100 * st.mean(r['reuse_after'] for r in rows)
    return st.mean(r['chunks_written'] for r in rows) * CHUNK_GIB


def label(group):
    n = len(cells[group]['equal'])
    name = {'E1': 'Synthetic', 'E3-B': 'LooGLE'}[group[0]]
    return f'{name}\n{group[1]} (n={n})'


def panel(ax, metric, ylabel, fmt):
    width, gap = 0.19, 0.012
    for gi, g in enumerate(GROUPS):
        for pi, (pol, _, color) in enumerate(POLICIES):
            x = gi + (pi - 1.5) * width
            v = value(g, pol, metric)
            ax.bar(x, v, width - 2 * gap, color=color, zorder=3)
            ax.text(x, v, fmt(v), ha='center', va='bottom', fontsize=7.5, color=TEXT, zorder=4)
    ax.set_xticks(range(len(GROUPS)), [label(g) for g in GROUPS], fontsize=9, color=TEXT)
    ax.set_ylabel(ylabel, fontsize=10, color=TEXT)
    ax.grid(axis='y', color=GRID, linewidth=0.8, zorder=0)
    ax.axvline(2.5, color=TEXT2, linewidth=0.8, linestyle=(0, (2, 3)), zorder=1)
    for s in ('top', 'right', 'left'):
        ax.spines[s].set_visible(False)
    ax.spines['bottom'].set_color(TEXT2)
    ax.tick_params(axis='y', colors=TEXT2, labelsize=9, length=0)
    ax.tick_params(axis='x', length=0)
    ax.set_ylim(0, ax.get_ylim()[1] * 1.08)


def legend(fig):
    handles = [plt.Rectangle((0, 0), 1, 1, color=c) for _, _, c in POLICIES]
    fig.legend(handles, [n for _, n, _ in POLICIES], loc='upper center', ncol=4, frameon=False,
               fontsize=9, bbox_to_anchor=(0.5, 0.955), labelcolor=TEXT)


NOTE = ('CPU replay of our live traces; timing from each trace\'s equal-quota run. Simulator validated against live reuse '
        'within 1.5 pts for shared/equal. No latency claim.')
specs = [('reuse', 'Useful reuse after the shift (%)', lambda v: f'{v:.0f}',
          'Useful cache reuse: equal quotas keep the most under scan'),
         ('writes', 'Data written to the CPU cache (GiB per run)', lambda v: f'{v:.0f}',
          'Cache writes: second-sighting admission writes far less')]
for metric, ylabel, fmt, title in specs:
    fig, ax = plt.subplots(figsize=(9, 4.6), dpi=200)
    panel(ax, metric, ylabel, fmt)
    fig.suptitle(title, x=0.06, ha='left', fontsize=12, color=TEXT, y=0.995)
    legend(fig)
    fig.text(0.06, 0.01, NOTE, fontsize=7, color=TEXT2)
    fig.tight_layout(rect=(0, 0.04, 1, 0.88))
    fig.savefig(OUT / f'fig-bridge-{metric}.png', facecolor='white')
    plt.close(fig)

fig, axes = plt.subplots(1, 2, figsize=(14, 4.8), dpi=200)
for ax, (metric, ylabel, fmt, title) in zip(axes, specs):
    panel(ax, metric, ylabel, fmt)
    ax.set_title(title, loc='left', fontsize=11, color=TEXT)
legend(fig)
fig.suptitle('RQ3: scan-resistant policies trade useful reuse against cache writes (CPU simulation)',
             x=0.03, ha='left', fontsize=13, color=TEXT, y=0.995)
fig.text(0.03, 0.01, NOTE, fontsize=7.5, color=TEXT2)
fig.tight_layout(rect=(0, 0.04, 1, 0.90))
fig.savefig(OUT / 'fig-bridge-rq3.png', facecolor='white')
print('wrote', sorted(p.name for p in OUT.iterdir()))
