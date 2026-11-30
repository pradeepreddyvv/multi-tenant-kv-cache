"""Report figures (RPT-06). Runs on an ASU Sol CPU node only (user rule), via make_figures.sbatch.

Usage: python3 -I -B make_figures.py <inputs-dir> <out-dir>
Inputs (read-only, validated; their sha256 are checked by the sbatch script before this runs):
  all-runs.json               E1, 225 live runs (rethink-20261126/all-runs.json)
  e3b-summary.json            E3-B, 18 live LooGLE runs, Sol CPU validation job 2688288 (out-2688288/summary.json)
  bridge-predictions.json     PIV-02 bridge replay v2, Sol CPU job 2688331 (predictions.json)
  bridge-gate.json            PIV-02 validity gate, Sol CPU job 2688331 (gate.json)
Outputs: fig1-architecture, fig2-e1-heldout, fig3-e3b-live-and-sim, each as .pdf (vector) and .png (300 dpi),
plus figure-data.txt (every plotted number) for the report's table view.
"""
import collections
import json
import statistics as st
import sys
from pathlib import Path

import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt  # noqa: E402
from matplotlib.patches import FancyBboxPatch, Patch  # noqa: E402

IN, OUT = Path(sys.argv[1]), Path(sys.argv[2])
OUT.mkdir(parents=True, exist_ok=True)
LOG = []


def log(*a):
    s = ' '.join(str(x) for x in a)
    LOG.append(s)
    print(s)


# ---- style: one system across all figures (dataviz reference palette, light mode; color follows the policy) ----
INK, INK2, GRID, SURF = '#191919', '#666666', '#e3e3e3', '#ffffff'
COL = {'equal': '#257de0', 'shared': '#f47230', 'v3': '#00b894',      # slots 1-3 (validated all-pairs)
       'admit2': '#6a4ce2', 's3fifo': '#ec4647'}                      # slots 7-8 (validated adjacent pair)
NAME = {'equal': 'Equal quotas', 'shared': 'Shared pool', 'v3': 'V3 adaptive',
        'admit2': 'Second-sighting admission', 's3fifo': 'S3-FIFO'}
plt.rcParams.update({
    'font.family': 'DejaVu Sans', 'font.size': 7.5, 'axes.titlesize': 7.5, 'axes.labelsize': 7.5,
    'xtick.labelsize': 7, 'ytick.labelsize': 7, 'legend.fontsize': 7,
    'axes.edgecolor': INK2, 'axes.labelcolor': INK, 'xtick.color': INK2, 'ytick.color': INK2, 'text.color': INK,
    'axes.spines.top': False, 'axes.spines.right': False, 'axes.linewidth': 0.6,
    'xtick.major.width': 0.6, 'ytick.major.width': 0.6, 'xtick.major.size': 0, 'ytick.major.size': 2.5,
    'axes.grid': True, 'axes.grid.axis': 'y', 'grid.color': GRID, 'grid.linewidth': 0.5, 'axes.axisbelow': True,
    'figure.facecolor': SURF, 'axes.facecolor': SURF, 'savefig.facecolor': SURF,
    'pdf.fonttype': 42, 'ps.fonttype': 42, 'svg.hashsalt': 'rpt06',
})


def save(fig, stem):
    fig.savefig(OUT / f'{stem}.pdf', metadata={'CreationDate': None, 'ModDate': None, 'Producer': None})
    fig.savefig(OUT / f'{stem}.png', dpi=300, metadata={'Software': None})
    plt.close(fig)
    log('wrote', stem + '.pdf', stem + '.png')


def bars(ax, groups, series, mean, dots=None, width=0.8, labels=False, fmt='{:.1f}'):
    """Grouped thin bars with a 2px-like surface gap; optional per-seed dots and value labels."""
    k = len(series); bw = width / k
    for gi, g in enumerate(groups):
        for si, p in enumerate(series):
            v = mean(g, p)
            x = gi - width / 2 + bw * (si + 0.5)
            ax.bar(x, v, bw * 0.86, color=COL[p], edgecolor=SURF, linewidth=0.6, zorder=2)
            if dots:
                ds = dots(g, p)
                ax.scatter([x] * len(ds), ds, s=7, facecolor=SURF, edgecolor=INK, linewidth=0.5, zorder=3)
            if labels:
                top = max([v] + (dots(g, p) if dots else []))
                ax.text(x, top + 1.2, fmt.format(v), ha='center', va='bottom', fontsize=6, color=INK)
    ax.set_xticks(range(len(groups)))


# =====================================================================================================
# Fig. 1: architecture (drawing; no data)
# =====================================================================================================
def fig1():
    fig, ax = plt.subplots(figsize=(7.0, 2.75))
    ax.set_xlim(0, 100); ax.set_ylim(0, 40); ax.axis('off')
    OURS_F, OURS_E, REUSED_F, REUSED_E = '#e3eefb', COL['equal'], '#f2f2f2', '#9c9c9c'

    def box(x, y, w, h, title, lines, ours=True, dashed=False):
        ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle='round,pad=0.25,rounding_size=0.8',
                                    facecolor=OURS_F if ours else REUSED_F, edgecolor=OURS_E if ours else REUSED_E,
                                    linewidth=0.9, linestyle='--' if dashed else '-'))
        ax.text(x + w / 2, y + h - 1.6, title, ha='center', va='top', fontsize=7.2, fontweight='bold', color=INK)
        ax.text(x + w / 2, y + h - 4.6, '\n'.join(lines), ha='center', va='top', fontsize=6.2, color=INK2, linespacing=1.25)

    def arrow(x0, y0, x1, y1, text=None, tx=None, ty=None, both=False, dashed=False):
        ax.annotate('', xy=(x1, y1), xytext=(x0, y0),
                    arrowprops=dict(arrowstyle='<|-|>' if both else '-|>', color=INK2, lw=0.8, shrinkA=0, shrinkB=0,
                                    mutation_scale=7, linestyle='--' if dashed else '-'))
        if text:
            ax.text(tx if tx is not None else (x0 + x1) / 2, ty if ty is not None else (y0 + y1) / 2 + 1.0, text,
                    ha='center', va='bottom', fontsize=5.9, color=INK2)

    # live serving path (top row)
    box(0.5, 25, 15, 13.5, 'Trace generator', ['seeded arrivals', 'N tenants', 'shift / burst / scan', 'prompts: synthetic', 'or LooGLE-derived'])
    box(19, 25, 14, 13.5, 'Load client', ['HTTP/SSE streams', 'one tag per tenant', 'records TTFT, TPOT'])
    box(39.5, 25, 16, 13.5, 'vLLM server', ['A100-SXM4-80GB GPU', 'Qwen2.5-32B-Instruct', 'native prefix cache off'], ours=False)
    box(62, 25, 18, 13.5, 'LMCache CPU KV tier', ['128 GiB host memory', '256-token chunks', '4,096 tokens = 1 GiB', 'tenant-tagged keys (ours)'], ours=False)
    arrow(16.2, 31.7, 18.7, 31.7)
    arrow(33.7, 31.7, 39.2, 31.7, 'requests', ty=32.4)
    arrow(56.2, 31.7, 61.7, 31.7, both=True)
    ax.text(58.95, 33.0, 'store /\nreuse KV', ha='center', va='bottom', fontsize=5.6, color=INK2)

    # control loop (bottom row, live)
    box(62, 3, 18, 13.5, 'Quota enforcer', ['per-tenant byte limits', 'checked every 100 ms', 'off for the shared pool'])
    box(39.5, 3, 16, 13.5, 'Controller (policy)', ['equal quotas', 'shared pool (no limits)', 'V3 adaptive quotas'])
    box(19, 3, 14, 13.5, 'Analyzer', ['att@1 s, p95 TTFT', 'per-tenant harm', 'reuse, occupancy'])
    arrow(71, 16.8, 71, 24.7, both=True)
    ax.text(72, 20.3, 'occupancy /\neviction', ha='left', va='center', fontsize=5.6, color=INK2)
    arrow(56.0, 9.7, 61.7, 9.7, 'quotas', ty=10.4)
    arrow(26.0, 24.7, 26.0, 16.8, 'telemetry', tx=29.6, ty=20.0)
    arrow(32.0, 24.7, 41.0, 16.8)
    ax.text(38.0, 21.5, 'arrivals\nper tenant', ha='left', va='center', fontsize=5.6, color=INK2)

    # offline replay (CPU simulation)
    box(84.3, 3, 15.4, 35.5, 'Replay simulator', ['CPU simulation,', 'offline; input:', 'recorded request', 'traces', '', 'LRU (shared),', 'per-tenant LRU,', 'second-sighting', 'admission,', 'S3-FIFO', '', 'gate: LRU family', 'within 3 pts of', 'live reuse'], dashed=True)

    ax.legend(handles=[Patch(facecolor=OURS_F, edgecolor=OURS_E, label='built by us'),
                       Patch(facecolor=REUSED_F, edgecolor=REUSED_E, label='reused (extended where marked)'),
                       Patch(facecolor=OURS_F, edgecolor=OURS_E, linestyle='--', label='offline CPU simulation (not live)')],
              loc='lower left', bbox_to_anchor=(0.0, -0.02), ncol=3, frameon=False, fontsize=6.3, handlelength=1.6)
    fig.subplots_adjust(left=0.01, right=0.99, top=0.99, bottom=0.04)
    save(fig, 'fig1-architecture')


# =====================================================================================================
# Fig. 2: E1 held-out (live, synthetic prompts): att@1s by tenant count; tenants harmed under scan
# =====================================================================================================
def fig2():
    D = json.load(open(IN / 'all-runs.json'))
    assert len(D) == 225 and all(x['valid'] for x in D), 'E1 input changed'
    NS, SEEDS3, H3 = (4, 8, 16, 32), (602, 603, 604), ('equal', 'shared', 'v3')

    def hg(n, p, sc, s):
        r = [x for x in D if x['group'] in ('held4', 'heldN') and x['tenants'] == n and x['policy'] == p
             and x['scenario'] == sc and x['seed'] == s]
        assert len(r) == 1, (n, p, sc, s, len(r))
        return r[0]

    att = lambda x: 100 * x['after']['att']['1.0']
    seeds = lambda n, p, sc: [att(hg(n, p, sc, s)) for s in SEEDS3]
    mean = lambda n, p, sc: st.mean(seeds(n, p, sc))

    def tpool(n, p, sc):  # same definition as the Phase 3 status report (rethink-20261126/gen_report.py, harm())
        ok, nn = collections.Counter(), collections.Counter()
        for s in SEEDS3:
            for k, (a, b) in hg(n, p, sc, s)['full']['ten'].items():
                ok[k] += a; nn[k] += b
        return {k: 100 * ok[k] / nn[k] for k in nn if nn[k]}

    def harm(n, p, sc):
        e, x = tpool(n, 'equal', sc), tpool(n, p, sc)
        d = [x[k] - e[k] for k in e]
        return sum(v < -5 for v in d), len(d), min(d)

    log('== Fig 2 data: E1 held-out, att@1s after the shift (%), mean of seeds 602-604 [per-seed]')
    for sc in ('shift', 'burst', 'scan'):
        for n in NS:
            log(f'  {sc:5} N={n:2} ' + '  '.join(f'{p} {mean(n, p, sc):5.1f} {[round(v, 1) for v in seeds(n, p, sc)]}' for p in H3))
    log('== Fig 2 data: tenants harmed under scan (>5 pts below equal; pooled over seeds 602-604, full window)')
    for n in NS:
        log(f'  N={n:2} shared {harm(n, "shared", "scan")[:2]} worst {harm(n, "shared", "scan")[2]:+.1f}   '
            f'v3 {harm(n, "v3", "scan")[:2]} worst {harm(n, "v3", "scan")[2]:+.1f}')
    # cross-checks against numbers already in the report (OUTLINE §6.2/6.3); stop if they disagree
    assert [round(mean(4, p, 'shift'), 1) for p in ('equal', 'v3', 'shared')] == [41.2, 40.1, 44.1]
    assert [harm(n, 'shared', 'scan')[0] for n in NS] == [3, 7, 10, 14]
    assert [harm(n, 'v3', 'scan')[0] for n in NS] == [0, 0, 0, 0]
    wins = collections.Counter()
    for n in NS:
        for sc in ('shift', 'burst', 'scan'):
            for s in SEEDS3:
                d = att(hg(n, 'v3', sc, s)) - att(hg(n, 'equal', sc, s))
                wins['W' if d > 0 else 'L' if d < 0 else 'T'] += 1
    log('  V3 vs equal, 36 held-out comparisons (strict sign):', dict(wins))

    fig, axs = plt.subplots(1, 4, figsize=(7.0, 2.35), gridspec_kw={'width_ratios': [1, 1, 1, 0.82], 'wspace': 0.48})
    for ax, sc, tag in zip(axs[:3], ('shift', 'burst', 'scan'), 'abc'):
        bars(ax, NS, H3, lambda n, p: mean(n, p, sc), dots=lambda n, p: seeds(n, p, sc))
        ax.set_xticklabels([str(n) for n in NS]); ax.set_xlabel('Tenants')
        ax.set_ylim(0, 70); ax.set_yticks([0, 20, 40, 60])
        ax.set_title(f'({tag}) {sc.capitalize()}', loc='left', fontweight='bold')
    axs[0].set_ylabel('On time ≤ 1 s after the shift (%)')
    ax = axs[3]
    for i, n in enumerate(NS):
        for j, p in enumerate(('shared', 'v3')):
            k, tot, _ = harm(n, p, 'scan')
            x = i + (j - 0.5) * 0.4
            ax.bar(x, 100 * k / tot, 0.4 * 0.86, color=COL[p], edgecolor=SURF, linewidth=0.6, zorder=2)
            ax.text(x, 100 * k / tot + 2, f'{k}/{tot}', ha='center', va='bottom', fontsize=5.6, color=INK)
    ax.set_xticks(range(len(NS))); ax.set_xticklabels([str(n) for n in NS]); ax.set_xlabel('Tenants')
    ax.set_ylim(0, 100); ax.set_yticks([0, 25, 50, 75, 100])
    ax.set_ylabel('Tenants harmed (%)')
    ax.set_title('(d) Scan harm', loc='left', fontweight='bold')
    handles = [Patch(color=COL[p], label=NAME[p]) for p in H3] + [
        plt.Line2D([], [], marker='o', ls='', markersize=3, markerfacecolor=SURF, markeredgecolor=INK, markeredgewidth=0.5, label='one seed')]
    fig.legend(handles=handles, loc='upper center', ncol=4, frameon=False, bbox_to_anchor=(0.5, 1.0))
    fig.subplots_adjust(left=0.07, right=0.995, top=0.82, bottom=0.17)
    save(fig, 'fig2-e1-heldout')


# =====================================================================================================
# Fig. 3: E3-B (LooGLE-derived, N=4): (a) live att@1s; (b) CPU simulation (bridge replay) of reuse on the same traces
# =====================================================================================================
def fig3():
    S = json.load(open(IN / 'e3b-summary.json'))['runs']
    assert len(S) == 18 and all(r['valid'] for r in S), 'E3-B input changed'
    P = json.load(open(IN / 'bridge-predictions.json'))
    G = json.load(open(IN / 'bridge-gate.json'))['summary']
    assert G['PASS'] is True and G['gate_runs'] == 34, G
    SC, SEEDS = ('shift', 'scan'), (801, 802, 803)

    def live(p, sc):
        r = sorted((x for x in S if x['policy'] == p and x['scenario'] == sc), key=lambda x: x['seed'])
        assert [x['seed'] for x in r] == list(SEEDS)
        return [100 * x['after']['att']['1.0'] for x in r]

    def sim(p, sc):
        r = sorted((x for x in P if x['set'] == 'E3-B' and x['policy'] == p and x['scenario'] == sc), key=lambda x: x['seed'])
        assert [x['seed'] for x in r] == list(SEEDS)
        return [100 * x['reuse_after'] for x in r]

    log('== Fig 3a data: E3-B live att@1s after the shift (%), mean [per-seed 801-803]')
    for sc in SC:
        log(f'  {sc:5} ' + '  '.join(f'{p} {st.mean(live(p, sc)):5.1f} {[round(v, 1) for v in live(p, sc)]}' for p in ('equal', 'shared', 'v3')))
    log('== Fig 3b data: CPU simulation (bridge v2, Sol job 2688331), after-shift reuse (%) on the E3-B traces')
    for sc in SC:
        log(f'  {sc:5} ' + '  '.join(f'{p} {st.mean(sim(p, sc)):5.1f} {[round(v, 1) for v in sim(p, sc)]}' for p in ('equal', 'shared', 'admit2', 's3fifo')))
    log(f"  gate: {G['gate_runs']} runs, max |err| {G['max_abs_err_pts_after']} pts, mean {G['mean_abs_err_pts_after']}, PASS {G['PASS']}")
    # cross-checks against the report (DRAFT §6.4/6.5, RESULTS-bridge.md §0)
    assert [round(st.mean(live(p, 'scan')), 1) for p in ('equal', 'shared', 'v3')] == [22.4, 10.6, 23.2]
    assert [round(st.mean(live(p, 'shift')), 1) for p in ('equal', 'shared', 'v3')] == [54.0, 54.6, 51.1]
    assert [round(st.mean(sim(p, 'scan')), 1) for p in ('shared', 'equal', 'admit2', 's3fifo')] == [19.2, 31.8, 21.8, 22.1]
    assert [round(st.mean(sim(p, 'shift')), 1) for p in ('shared', 'equal', 'admit2', 's3fifo')] == [64.9, 64.4, 61.7, 65.0]

    fig, axs = plt.subplots(1, 2, figsize=(7.0, 2.55), gridspec_kw={'width_ratios': [1, 1.25], 'wspace': 0.25})
    ax = axs[0]
    L3 = ('equal', 'shared', 'v3')
    bars(ax, SC, L3, lambda sc, p: st.mean(live(p, sc)), dots=lambda sc, p: live(p, sc), labels=True)
    ax.set_xticklabels(['Shift', 'Scan']); ax.set_ylim(0, 100); ax.set_yticks([0, 20, 40, 60, 80, 100])
    ax.set_ylabel('On time ≤ 1 s after the shift (%)')
    ax.set_title('(a) Live runs on A100 (18 runs)', loc='left', fontweight='bold')
    ax.legend(handles=[Patch(color=COL[p], label=NAME[p]) for p in L3], loc='upper right', frameon=False, fontsize=6.3)
    ax = axs[1]
    L4 = ('equal', 'shared', 'admit2', 's3fifo')
    bars(ax, SC, L4, lambda sc, p: st.mean(sim(p, sc)), dots=lambda sc, p: sim(p, sc), labels=True)
    ax.set_xticklabels(['Shift', 'Scan']); ax.set_ylim(0, 100); ax.set_yticks([0, 20, 40, 60, 80, 100])
    ax.set_ylabel('Cache reuse after the shift (%)')
    ax.set_title('(b) CPU simulation of the same traces (not live)', loc='left', fontweight='bold')
    ax.legend(handles=[Patch(color=COL[p], label=NAME[p]) for p in L4], loc='upper right', frameon=False, fontsize=6.3)
    ax.text(0.02, 0.99, f"Model checked against live reuse\n(LRU family): max error {G['max_abs_err_pts_after']} pts,\n{G['gate_runs']} runs. Admission and S3-FIFO\nare extrapolated.", transform=ax.transAxes, ha='left', va='top', fontsize=5.8, color=INK2)
    fig.text(0.5, 0.005, 'E3-B: LooGLE-derived controlled workload, 4 tenants, seeds 801–803; bars = mean, dots = seeds.',
             ha='center', va='bottom', fontsize=6.2, color=INK2)
    fig.subplots_adjust(left=0.07, right=0.995, top=0.91, bottom=0.17)
    save(fig, 'fig3-e3b-live-and-sim')


if __name__ == '__main__':
    log('matplotlib', matplotlib.__version__, 'python', sys.version.split()[0])
    fig1(); fig2(); fig3()
    (OUT / 'figure-data.txt').write_text('\n'.join(LOG) + '\n')
