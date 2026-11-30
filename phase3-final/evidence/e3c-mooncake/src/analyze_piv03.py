"""PIV-03 (EXPLORATORY): reproduction gate, table and figures from results/piv03 (no new simulation).
Usage: python3 -I -B src/analyze_piv03.py <reference_root>
reference_root holds the earlier E3-C/PIV-01 outputs (results/cases, results/piv01) to gate against."""
import json, os, sys
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
REF = os.path.abspath(sys.argv[1])
R, F = os.path.join(ROOT, 'results', 'piv03'), os.path.join(ROOT, 'figures')
GIB, TIB = 2**30, 2**40
TR = ('conversation', 'toolagent'); TRL = dict(conversation='Conversation trace', toolagent='Tool & agent trace')
MS = ('0.5', '1', '2', '4', '8', '16', '32', '64')
TCOL = dict(conversation='#257de0', toolagent='#f47230')
INK, INK2, GREY, GREEN = '#191919', '#666666', '#8a8a8a', '#00b894'
L = lambda *p: json.load(open(os.path.join(*p)))
case = lambda t, p, m=None: L(R, f'{t}-128-{p}' + (f'-m{m}' if m else '') + '.json')

# ---- reproduction gate (FREEZE-piv03 §5) ----
SKIP = {'replay_cpu_s_excl_sampling', 'wall_s_incl_sampling', 'peak_rss_bytes', 'replay_wall_s', 'replay_cpu_s',
        'result_digest', 'tag', 'ghost_multiplier', 'ghost_multiplier_piv03', 'head_mru', 'bins_5min', 'miss_frac',
        'fill_mean', 'fill_below_90pct_share', 'fill_final', 'n_samples', 'chain_invalid_bytes_final',
        'chain_invalid_frac_of_resident_mean', 'resident_bytes_mean'}
pairs = []
for t in TR:
    pairs += [(case(t, 'admit2', '1'), ('results', 'cases', f'primary-{t}-128-admit2.json')),
              (case(t, 'admit2', '4'), ('results', 'cases', f'S1-{t}-128-admit2-g4.json')),
              (case(t, 'admit2', '16'), ('results', 'cases', f'S1-{t}-128-admit2-g16.json')),
              (case(t, 'lru'), ('results', 'piv01', f'{t}-128-lru.json')),
              (case(t, 's3fifo'), ('results', 'piv01', f'{t}-128-s3fifo.json'))]
glines, gate_ok = [], True
for new, refp in pairs:
    ref = L(REF, *refp)
    keys = sorted((set(new) & set(ref)) - SKIP)
    bad = [k for k in keys if new[k] != ref[k]]
    ok = not bad and 'token_hit_rate' in keys and 'bytes_written' in keys and len(keys) >= 15
    gate_ok &= ok
    glines.append(f"{'PASS' if ok else 'FAIL'}  {'/'.join(refp)}  ({len(keys)} shared fields compared){'  differ: ' + ','.join(bad) if bad else ''}")
glines.append('GATE: ' + ('PASS' if gate_ok else 'FAIL'))
open(os.path.join(ROOT, 'results', 'piv03-gate.txt'), 'w').write('\n'.join(glines) + '\n')
print('\n'.join(glines))

# ---- table ----
rows = ['| trace | policy | history (× cache blocks) | ghost entries (peak) | useful hit % | Δ vs LRU pts | mean fill % | samples < 90% fill | final fill % | written GiB/h | metadata peak KiB (MODELED) |',
        '|---|---|---|---|---|---|---|---|---|---|---|']
summ = []
for t in TR:
    lru = case(t, 'lru')
    for p, m in [('admit2', m) for m in MS] + [('lru', None), ('s3fifo', None)]:
        d = case(t, p, m)
        rows.append(f"| {t} | {p} | {m or '–'} | {d['ghost_capacity_entries'] if p == 'admit2' else '–'} ({d['ghost_peak_entries']:,}) | "
                    f"{100*d['token_hit_rate']:.2f} | {100*(d['token_hit_rate']-lru['token_hit_rate']):+.2f} | {100*d['fill_mean']:.1f} | "
                    f"{100*d['fill_below_90pct_share']:.0f}% | {100*d['fill_final']:.1f} | {d['bytes_written']/GIB:,.0f} | "
                    f"{d['metadata_bytes_peak_modeled']/1024:.0f} |")
        summ.append(dict(trace=t, policy=p, mult=m, hit=d['token_hit_rate'], fill_mean=d['fill_mean'],
                         fill_below_90=d['fill_below_90pct_share'], written_gib=d['bytes_written'] / GIB,
                         digest=d['result_digest']))
    rows.append(f"| {t} | infinite-cache bound | | | {100*lru['infinite_cache_token_hit_rate']:.2f} | | | | | | |")
open(os.path.join(ROOT, 'results', 'piv03-table.md'), 'w').write('\n'.join(rows) + '\n')
json.dump(dict(gate=gate_ok, cases=summ), open(os.path.join(ROOT, 'results', 'piv03-summary.json'), 'w'), indent=1)
print('\n'.join(rows))

# ---- figures ----
plt.rcParams.update({'font.size': 10, 'axes.edgecolor': '#cccccc', 'xtick.color': INK2, 'ytick.color': INK2,
                     'axes.grid': True, 'grid.color': '#eeeeee', 'axes.spines.top': False, 'axes.spines.right': False,
                     'legend.frameon': False, 'figure.dpi': 150, 'savefig.bbox': 'tight', 'axes.titlesize': 11})
X = [float(m) for m in MS]
fig, axs = plt.subplots(1, 2, figsize=(10, 3.9))
for ax, t in zip(axs, TR):
    y = [100 * case(t, 'admit2', m)['token_hit_rate'] for m in MS]
    ax.plot(X, y, '-o', color=TCOL[t], lw=2, ms=7, mec='white', mew=1.5, label='Second-sighting admission')
    for p, col, lab in (('lru', GREY, 'Aggregate LRU'), ('s3fifo', GREEN, 'S3-FIFO')):
        v = 100 * case(t, p)['token_hit_rate']
        ax.axhline(v, color=col, lw=2, ls='--', label=lab)
        ax.annotate(f'{lab} {v:.2f}', (X[0], v), xytext=(0, 4), textcoords='offset points', fontsize=9, color=INK)
    ax.set_xscale('log', base=2); ax.set_xticks(X); ax.set_xticklabels(MS)
    ax.set_xlabel('Admission history size (× cache blocks)'); ax.set_ylabel('Useful (chain-valid) token hit rate (%)')
    ax.set_title(f'{TRL[t]}, 128 GiB', loc='left')
h, l = axs[0].get_legend_handles_labels()
fig.legend(h, l, loc='upper center', ncol=3, bbox_to_anchor=(0.5, 0.0))
fig.suptitle('PIV-03 (EXPLORATORY, CPU simulation): useful hits vs admission history size', x=0.01, ha='left', fontsize=11)
fig.savefig(os.path.join(F, 'fig9-piv03-hits.png')); plt.close(fig)

fig, axs = plt.subplots(1, 2, figsize=(10, 3.9))
for t in TR:
    axs[0].plot(X, [100 * case(t, 'admit2', m)['fill_mean'] for m in MS], '-o', color=TCOL[t], lw=2, ms=7,
                mec='white', mew=1.5, label=f'{TRL[t]} (admission)')
    axs[1].plot(X, [case(t, 'admit2', m)['bytes_written'] / GIB for m in MS], '-o', color=TCOL[t], lw=2, ms=7,
                mec='white', mew=1.5, label=f'{TRL[t]} (admission)')
for ax in axs:
    ax.set_xscale('log', base=2); ax.set_xticks(X); ax.set_xticklabels(MS); ax.set_xlabel('Admission history size (× cache blocks)')
axs[0].set_ylabel('Mean cache fill (% of 128 GiB)'); axs[0].set_ylim(0, 105); axs[0].set_title('Underfill', loc='left')
axs[1].set_yscale('log'); axs[1].set_ylabel('KV bytes written per hour (GiB, log scale)')
lw = min(case(t, 'lru')['bytes_written'] for t in TR) / TIB; hw = max(case(t, 'lru')['bytes_written'] for t in TR) / TIB
axs[1].set_title(f'Modeled writes (LRU: {lw:.0f}–{hw:.0f} TiB/h, off scale)', loc='left')
h, l = axs[0].get_legend_handles_labels()
fig.legend(h, l, loc='upper center', ncol=2, bbox_to_anchor=(0.5, 0.0))
fig.suptitle('PIV-03 (EXPLORATORY, CPU simulation): cache fill and writes vs admission history size', x=0.01, ha='left', fontsize=11)
fig.savefig(os.path.join(F, 'fig10-piv03-fill-writes.png')); plt.close(fig)
