"""Tables + PNG figures from results/ (no new simulation).
Usage: .venv/bin/python -I -B src/analyze.py"""
import glob, json, os
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
R, F = os.path.join(ROOT, 'results'), os.path.join(ROOT, 'figures')
os.makedirs(F, exist_ok=True)
GIB = 2**30
TR = ('conversation', 'toolagent'); TRL = dict(conversation='Conversation trace', toolagent='Tool & agent trace')
CAPS = (64, 128, 256)
C1, C2, C3, GRAY, INK, INK2 = '#257de0', '#f47230', '#00b894', '#9a9a9a', '#191919', '#666666'
plt.rcParams.update({'font.size': 10, 'axes.edgecolor': '#cccccc', 'axes.labelcolor': INK, 'xtick.color': INK2,
                     'ytick.color': INK2, 'axes.grid': True, 'grid.color': '#eeeeee', 'grid.linewidth': .8,
                     'axes.spines.top': False, 'axes.spines.right': False, 'legend.frameon': False,
                     'figure.dpi': 150, 'savefig.bbox': 'tight', 'axes.titlesize': 11})

cases = {}
for p in glob.glob(os.path.join(R, 'cases', '*.json')):
    d = json.load(open(p))
    cases[(d['tag'], d['trace'], d['capacity_gib'], d['policy'], d['ghost_multiplier'], d['head_mru'])] = d
prof = {t: json.load(open(os.path.join(R, f'profile-{t}.json'))) for t in TR}


def P(t, c, p, tag='primary', g=None, head=True):
    if p == 'admit2' and g is None:
        g = 1
    return cases[(tag, t, c, p, g, head)]


# ---------- primary table ----------
lines = ['| trace | GiB | policy | token hit % | full / partial / miss req % | admitted GiB written | evicted GiB | rejected blocks | ghost peak entries (modeled MiB) | index peak entries | replay CPU s | peak RSS MiB |',
         '|---|---|---|---|---|---|---|---|---|---|---|---|']
prim = []
for t in TR:
    for c in CAPS:
        for p in ('lru', 'admit2'):
            d = P(t, c, p)
            prim.append(dict(trace=t, cap=c, policy=p, hit=d['token_hit_rate'], written_gib=d['bytes_written'] / GIB,
                             evicted_gib=d['evicted_bytes'] / GIB, full=d['full_hit_frac'], partial=d['partial_hit_frac'],
                             miss=d['miss_frac'], rejected=d['rejected_blocks'], admitted=d['admitted_blocks'],
                             ghost_peak=d['ghost_peak_entries'], index_peak=d['index_peak_entries'],
                             cpu=d['replay_cpu_s'], rss=d['peak_rss_bytes'] / 2**20, offchain=d['offchain_resident_hits'],
                             hit_tokens=d['hit_tokens'], input_tokens=d['input_tokens']))
            lines.append(f"| {t} | {c} | {p} | {100*d['token_hit_rate']:.2f} | {100*d['full_hit_frac']:.1f} / {100*d['partial_hit_frac']:.1f} / {100*d['miss_frac']:.1f} | "
                         f"{d['bytes_written']/GIB:,.0f} | {d['evicted_bytes']/GIB:,.0f} | {d['rejected_blocks']:,} | {d['ghost_peak_entries']:,} ({d['ghost_metadata_bytes_peak_modeled']/2**20:.2f}) | "
                         f"{d['index_peak_entries']:,} | {d['replay_cpu_s']:.2f} | {d['peak_rss_bytes']/2**20:.0f} |")
open(os.path.join(R, 'primary-table.md'), 'w').write('\n'.join(lines) + '\n')
json.dump(prim, open(os.path.join(R, 'primary-summary.json'), 'w'), indent=1)

sens = ['| trace | GiB | LRU | admit2 ghost 1x (primary) | admit2 ghost 4x | admit2 ghost 16x | LRU head-first | admit2 head-first |', '|---|---|---|---|---|---|---|---|']
for t in TR:
    for c in CAPS:
        v = [P(t, c, 'lru'), P(t, c, 'admit2'), P(t, c, 'admit2', 'S1', 4), P(t, c, 'admit2', 'S1', 16),
             P(t, c, 'lru', 'S2', None, False), P(t, c, 'admit2', 'S2', 1, False)]
        sens.append(f'| {t} | {c} | ' + ' | '.join(f"{100*d['token_hit_rate']:.2f}" for d in v) + ' |')
open(os.path.join(R, 'sensitivity-table.md'), 'w').write('\n'.join(sens) + '\n')

# ---------- Fig 1: hit rate vs capacity ----------
fig, axs = plt.subplots(1, 2, figsize=(10, 3.8), sharey=False)
for ax, t in zip(axs, TR):
    for p, col, lab in (('lru', C1, 'Aggregate LRU'), ('admit2', C2, 'Second-sighting admission')):
        y = [100 * P(t, c, p)['token_hit_rate'] for c in CAPS]
        ax.plot(CAPS, y, '-o', color=col, lw=2, ms=7, label=lab, mec='white', mew=1.5)
        ax.annotate(f'{y[-1]:.1f}%', (CAPS[-1], y[-1]), xytext=(6, 0), textcoords='offset points', va='center', color=INK, fontsize=9)
    inf = 100 * prof[t]['infinite_cache_token_hit_rate']
    ax.set_title(f"{TRL[t]}  (infinite-cache bound {inf:.1f}%)", loc='left')
    ax.set_xscale('log', base=2); ax.set_xticks(CAPS); ax.set_xticklabels([f'{c} GiB' for c in CAPS])
    ax.set_xlim(55, 330); ax.set_ylabel('Token hit rate (%)')
    lo = min(100 * P(t, c, 'lru')['token_hit_rate'] for c in CAPS)
    hi = max(100 * P(t, c, 'admit2')['token_hit_rate'] for c in CAPS)
    ax.set_ylim(max(0, lo - 2), hi + 2)
axs[0].legend(loc='upper left')
fig.suptitle('Prefix-chain token hit rate vs modeled CPU cache capacity (CPU simulation, recorded Mooncake traffic)', x=0.01, ha='left', fontsize=11)
fig.savefig(os.path.join(F, 'fig1-hit-vs-capacity.png')); plt.close(fig)

# ---------- Fig 2: bytes written ----------
fig, axs = plt.subplots(1, 2, figsize=(10, 3.6))
for ax, t in zip(axs, TR):
    x = np.arange(len(CAPS)); w = .36
    for k, (p, col, lab) in enumerate((('lru', C1, 'Aggregate LRU'), ('admit2', C2, 'Second-sighting admission'))):
        y = [P(t, c, p)['bytes_written'] / 2**40 for c in CAPS]
        ax.bar(x + (k - .5) * (w + .02), y, w, color=col, label=lab)
        for xi, yi in zip(x, y):
            ax.text(xi + (k - .5) * (w + .02), yi, f'{yi:.1f} TiB' if yi >= 1 else f'{yi*1024:.0f} GiB', ha='center', va='bottom', fontsize=8, color=INK)
    ax.set_xticks(x); ax.set_xticklabels([f'{c} GiB' for c in CAPS]); ax.set_ylabel('KV bytes written to cache (TiB)')
    ax.set_title(TRL[t], loc='left'); ax.grid(axis='x', visible=False); ax.set_axisbelow(True); ax.set_ylim(0, 40)
h_, l_ = axs[0].get_legend_handles_labels()
fig.legend(h_, l_, loc='upper center', ncol=2, bbox_to_anchor=(0.5, 0.0))
fig.suptitle('Cache write volume over the 1-hour trace (CPU simulation)', x=0.01, ha='left', fontsize=11)
fig.savefig(os.path.join(F, 'fig2-bytes-written.png')); plt.close(fig)

# ---------- Fig 3: reuse-distance CDF ----------
fig, ax = plt.subplots(figsize=(7.5, 3.8))
for t, col in zip(TR, (C1, C2)):
    d, w = np.load(os.path.join(R, f'profile-{t}-reusedist.npy'))
    o = np.argsort(d); cdf = np.cumsum(w[o]) / prof[t]['total_input_tokens'] * 100
    ax.plot(np.maximum(d[o], 1 / 8), cdf, color=col, lw=2, label=TRL[t])
for c in CAPS:
    ax.axvline(c, color=GRAY, lw=1, ls='--'); ax.text(c, 1, f' {c}', color=INK2, fontsize=8, rotation=90, va='bottom')
ax.set_xscale('log', base=2); ax.set_xlabel('LRU stack distance since previous use of the block (GiB at 256 KiB/token)')
ax.set_ylabel('% of all input tokens (cumulative)'); ax.legend(loc='upper left')
ax.set_title('Block-reuse distance: share of input tokens re-used within a given cache size', loc='left')
fig.savefig(os.path.join(F, 'fig3-reuse-distance-cdf.png')); plt.close(fig)

# ---------- Fig 4: time series at 128 GiB ----------
fig, axs = plt.subplots(1, 2, figsize=(10, 3.6))
for ax, t in zip(axs, TR):
    for p, col, lab in (('lru', C1, 'Aggregate LRU'), ('admit2', C2, 'Second-sighting admission')):
        b = P(t, 128, p)['bins_5min']; ks = sorted(b, key=int)
        ax.plot([5 * int(k) + 2.5 for k in ks], [100 * b[k][0] / b[k][1] for k in ks], '-o', color=col, lw=2, ms=5, label=lab)
    ax.set_xlabel('Trace time (min, 5-min bins)'); ax.set_ylabel('Token hit rate (%)'); ax.set_title(f'{TRL[t]}, 128 GiB', loc='left')
axs[0].legend(loc='upper left')
fig.suptitle('Hit rate over time, cold start at t = 0 (CPU simulation)', x=0.01, ha='left', fontsize=11)
fig.savefig(os.path.join(F, 'fig4-timeseries-128gib.png')); plt.close(fig)

# ---------- Fig 5: sensitivity ----------
fig, axs = plt.subplots(1, 2, figsize=(10, 3.6))
for ax, t in zip(axs, TR):
    base = np.array([P(t, c, 'lru')['token_hit_rate'] for c in CAPS])
    for (lab, tag, g, col) in (('ghost 1x (primary)', 'primary', 1, C2), ('ghost 4x', 'S1', 4, C1), ('ghost 16x', 'S1', 16, C3)):
        y = 100 * (np.array([P(t, c, 'admit2', tag, g)['token_hit_rate'] for c in CAPS]) - base)
        ax.plot(CAPS, y, '-o', color=col, lw=2, ms=7, label=lab, mec='white', mew=1.5)
    ax.axhline(0, color=GRAY, lw=1)
    ax.set_xscale('log', base=2); ax.set_xticks(CAPS); ax.set_xticklabels([f'{c} GiB' for c in CAPS])
    ax.set_ylabel('Admission minus LRU (pts)'); ax.set_title(TRL[t], loc='left')
axs[0].legend(loc='upper left')
fig.suptitle('Predeclared sensitivity S1: ghost-history size (primary = 1x cache blocks)', x=0.01, ha='left', fontsize=11)
fig.savefig(os.path.join(F, 'fig5-sensitivity-ghost.png')); plt.close(fig)

# ---------- secondary: constructed tenants ----------
rows = [json.loads(l) for l in open(os.path.join(R, 'tenants.jsonl'))]
idx = {(r['trace'], r['rule'], r['seed'], r['n'], r['capacity_gib'], r['policy']): r for r in rows}
sec = []
for t in TR:
    for n in (4, 8):
        for c in CAPS:
            agg = {p: [] for p in ('shared', 'equal', 'v3')}; harm = {'shared': [0, 0], 'v3': [0, 0]}
            mp = {p: [] for p in agg}; qch = []; gain = {'shared': [0, 0], 'v3': [0, 0]}
            for rule in 'AB':
                for s in (1, 2, 3):
                    e = idx[(t, rule, s, n, c, 'equal')]
                    tot_in = sum(e['input'].values())
                    for p in agg:
                        r = idx[(t, rule, s, n, c, p)]
                        agg[p].append(sum(r['hit'].values()) / tot_in)
                        mp[p].append(sum(r['modeled_prefill_s'].values()) / sum(r['requests'].values()))
                        if p == 'v3':
                            qch.append(r['quota_changes'])
                        if p == 'equal':
                            continue
                        for tn in r['input']:
                            if e['input'][tn] < .01 * tot_in:
                                continue
                            dlt = r['hit'][tn] / r['input'][tn] - e['hit'][tn] / e['input'][tn]
                            harm[p][1] += 1; gain[p][1] += 1
                            harm[p][0] += dlt < -.05; gain[p][0] += dlt > .05
            share = []
            for rule in 'AB':
                for s in (1, 2, 3):
                    e = idx[(t, rule, s, n, c, 'equal')]; tot = sum(e['input'].values())
                    share.append(max(e['input'].values()) / tot)
            sec.append(dict(trace=t, n=n, cap=c, **{f'{p}_hit_mean': float(np.mean(v)) for p, v in agg.items()},
                            **{f'{p}_hit_min': float(np.min(v)) for p, v in agg.items()},
                            **{f'{p}_hit_max': float(np.max(v)) for p, v in agg.items()},
                            shared_minus_equal=[float(a - b) for a, b in zip(agg['shared'], agg['equal'])],
                            v3_minus_equal=[float(a - b) for a, b in zip(agg['v3'], agg['equal'])],
                            shared_harmed=harm['shared'], v3_harmed=harm['v3'], shared_helped=gain['shared'], v3_helped=gain['v3'],
                            modeled_prefill_s={p: float(np.mean(v)) for p, v in mp.items()},
                            v3_quota_changes=qch, max_tenant_token_share=[float(x) for x in share]))
json.dump(sec, open(os.path.join(R, 'tenant-summary.json'), 'w'), indent=1)
tl = ['| trace | N | GiB | equal % | shared % (Δ min..max pts) | V3 % (Δ min..max pts) | tenants >5 pts worse than equal: shared / V3 | >5 pts better: shared / V3 | MODELED mean prefill s: equal / shared / V3 | V3 quota changes | largest tenant token share |',
      '|---|---|---|---|---|---|---|---|---|---|---|']
for s in sec:
    sm, vm = s['shared_minus_equal'], s['v3_minus_equal']
    tl.append(f"| {s['trace']} | {s['n']} | {s['cap']} | {100*s['equal_hit_mean']:.2f} | {100*s['shared_hit_mean']:.2f} ({100*min(sm):+.2f}..{100*max(sm):+.2f}) | "
              f"{100*s['v3_hit_mean']:.2f} ({100*min(vm):+.2f}..{100*max(vm):+.2f}) | {s['shared_harmed'][0]}/{s['shared_harmed'][1]} / {s['v3_harmed'][0]}/{s['v3_harmed'][1]} | "
              f"{s['shared_helped'][0]}/{s['shared_helped'][1]} / {s['v3_helped'][0]}/{s['v3_helped'][1]} | "
              f"{s['modeled_prefill_s']['equal']:.2f} / {s['modeled_prefill_s']['shared']:.2f} / {s['modeled_prefill_s']['v3']:.2f} | "
              f"{min(s['v3_quota_changes'])}..{max(s['v3_quota_changes'])} | {min(s['max_tenant_token_share']):.2f}..{max(s['max_tenant_token_share']):.2f} |")
open(os.path.join(R, 'tenant-table.md'), 'w').write('\n'.join(tl) + '\n')

fig, axs = plt.subplots(1, 2, figsize=(10, 3.8))
for ax, t in zip(axs, TR):
    labels, k = [], 0
    for n in (4, 8):
        for c in CAPS:
            s = next(x for x in sec if x['trace'] == t and x['n'] == n and x['cap'] == c)
            for j, (key, col, lab) in enumerate((('shared_minus_equal', C1, 'Shared LRU − equal'), ('v3_minus_equal', C3, 'V3 − equal'))):
                v = 100 * np.array(s[key]); xx = k + (j - .5) * .3
                ax.plot([xx] * len(v), v, 'o', color=col, ms=6, alpha=.85, mec='white', mew=1, label=lab if k == 0 else None)
            labels.append(f'N={n}\n{c}G'); k += 1
    ax.axhline(0, color=GRAY, lw=1); ax.set_xticks(range(k)); ax.set_xticklabels(labels, fontsize=8)
    ax.set_ylabel('Overall token hit rate minus equal (pts)'); ax.set_title(TRL[t], loc='left'); ax.grid(axis='x', visible=False)
axs[0].legend(loc='upper left')
fig.suptitle('EXPLORATORY, constructed tenants (6 assignments per point): policy minus equal quotas', x=0.01, ha='left', fontsize=11)
fig.savefig(os.path.join(F, 'fig6-constructed-tenants.png')); plt.close(fig)
print(open(os.path.join(R, 'primary-table.md')).read()); print(open(os.path.join(R, 'sensitivity-table.md')).read())
print(open(os.path.join(R, 'tenant-table.md')).read())
