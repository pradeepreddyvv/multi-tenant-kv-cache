"""PIV-01 tables + figures from results/piv01 (no new simulation)."""
import json, os
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
R, F = os.path.join(ROOT, 'results', 'piv01'), os.path.join(ROOT, 'figures')
GIB, TIB = 2**30, 2**40
TR = ('conversation', 'toolagent'); TRL = dict(conversation='Conversation trace', toolagent='Tool & agent trace')
CAPS = (64, 128, 256)
POL = (('lru', '#257de0', 'Aggregate LRU'), ('admit2', '#f47230', 'Second-sighting admission (1x)'),
       ('s3fifo', '#00b894', 'S3-FIFO (Algorithm 1)'))
INK, INK2 = '#191919', '#666666'
plt.rcParams.update({'font.size': 10, 'axes.edgecolor': '#cccccc', 'xtick.color': INK2, 'ytick.color': INK2,
                     'axes.grid': True, 'grid.color': '#eeeeee', 'axes.spines.top': False, 'axes.spines.right': False,
                     'legend.frameon': False, 'figure.dpi': 150, 'savefig.bbox': 'tight', 'axes.titlesize': 11})
L = lambda t, c, p: json.load(open(os.path.join(R, f'{t}-{c}-{p}.json')))

rows = ['| trace | GiB | policy | useful (chain-valid) hit % | Δ vs LRU pts | written TiB | evicted TiB | chain-invalid resident GiB mean / max (share of resident) | ghost→M | S→M | M reinserts | metadata peak entries (MODELED KiB) | CPU s |',
        '|---|---|---|---|---|---|---|---|---|---|---|---|---|']
summ = []
for t in TR:
    for c in CAPS:
        base = L(t, c, 'lru')['token_hit_rate']
        for p in ('lru', 'admit2', 's3fifo', 's3fifo_prose', 's3fifo_keepfreq'):
            d = L(t, c, p)
            ent = d['ghost_peak_entries'] + d['index_peak_entries']
            rows.append(f"| {t} | {c} | {p}{' (sens.)' if p.count('_') else ''} | {100*d['token_hit_rate']:.2f} | {100*(d['token_hit_rate']-base):+.2f} | "
                        f"{d['bytes_written']/TIB:.2f} | {d['evicted_bytes']/TIB:.2f} | "
                        f"{d['chain_invalid_bytes_mean']/GIB:.1f} / {d['chain_invalid_bytes_max']/GIB:.1f} ({100*d['chain_invalid_frac_of_resident_mean']:.1f}%) | "
                        f"{d.get('admitted_to_M_from_ghost', '–')} | {d.get('promoted_S_to_M', '–')} | {d.get('reinserted_M', '–')} | "
                        f"{ent:,} ({d['metadata_bytes_peak_modeled']/1024:.0f}) | {d['replay_cpu_s_excl_sampling']:.2f} |")
            summ.append(dict(trace=t, cap=c, policy=p, hit=d['token_hit_rate'], written_tib=d['bytes_written'] / TIB,
                             invalid_gib_mean=d['chain_invalid_bytes_mean'] / GIB, digest=d['result_digest']))
    rows.append(f"| {t} | – | infinite-cache bound | {100*L(t, 64, 'lru')['infinite_cache_token_hit_rate']:.2f} | | | | | | | | | |")
open(os.path.join(ROOT, 'results', 'piv01-table.md'), 'w').write('\n'.join(rows) + '\n')
json.dump(summ, open(os.path.join(ROOT, 'results', 'piv01-summary.json'), 'w'), indent=1)

fig, axs = plt.subplots(1, 2, figsize=(10, 3.9))
for ax, t in zip(axs, TR):
    for p, col, lab in POL:
        y = [100 * L(t, c, p)['token_hit_rate'] for c in CAPS]
        ax.plot(CAPS, y, '-o', color=col, lw=2, ms=7, mec='white', mew=1.5, label=lab)
        ax.annotate(f'{y[-1]:.1f}', (CAPS[-1], y[-1]), xytext=(6, 0), textcoords='offset points', va='center', fontsize=9, color=INK)
    ax.set_xscale('log', base=2); ax.set_xticks(CAPS); ax.set_xticklabels([f'{c} GiB' for c in CAPS]); ax.set_xlim(55, 330)
    ax.set_ylabel('Useful (chain-valid) token hit rate (%)')
    ax.set_title(f"{TRL[t]}  (infinite-cache bound {100*L(t, 64, 'lru')['infinite_cache_token_hit_rate']:.1f}%)", loc='left')
h, l = axs[0].get_legend_handles_labels()
fig.legend(h, l, loc='upper center', ncol=3, bbox_to_anchor=(0.5, 0.0))
fig.suptitle('PIV-01: useful hits vs modeled capacity (CPU simulation, descriptive; traces previously inspected)', x=0.01, ha='left', fontsize=11)
fig.savefig(os.path.join(F, 'fig7-piv01-hits.png')); plt.close(fig)

fig, axs = plt.subplots(1, 2, figsize=(10, 3.9))
for ax, t in zip(axs, TR):
    for p, col, lab in POL:
        y = [L(t, c, p)['bytes_written'] / GIB for c in CAPS]
        ax.plot(CAPS, y, '-o', color=col, lw=2, ms=7, mec='white', mew=1.5, label=lab)
    ax.set_xscale('log', base=2); ax.set_yscale('log'); ax.set_xticks(CAPS); ax.set_xticklabels([f'{c} GiB' for c in CAPS])
    ax.set_xlim(55, 330); ax.set_ylabel('KV bytes written per hour (GiB, log scale)'); ax.set_title(TRL[t], loc='left')
    lo = min(L(t, c, 's3fifo')['bytes_written'] for c in CAPS) / TIB; hi = max(L(t, c, 'lru')['bytes_written'] for c in CAPS) / TIB
    ax.annotate(f'LRU and S3-FIFO overlap ({lo:.0f}–{hi:.0f} TiB)', (90, L(t, 128, 'lru')['bytes_written'] / GIB),
                xytext=(0, -18), textcoords='offset points', fontsize=9, color=INK)
h, l = axs[0].get_legend_handles_labels()
fig.legend(h, l, loc='upper center', ncol=3, bbox_to_anchor=(0.5, 0.0))
fig.suptitle('PIV-01: modeled cache write volume (CPU simulation)', x=0.01, ha='left', fontsize=11)
fig.savefig(os.path.join(F, 'fig8-piv01-writes.png')); plt.close(fig)
print(open(os.path.join(ROOT, 'results', 'piv01-table.md')).read())
