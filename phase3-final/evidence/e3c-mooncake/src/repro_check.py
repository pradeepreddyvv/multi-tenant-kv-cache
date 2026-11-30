"""Reproduction check for E3-C + PIV-01 (+ secondary) outputs. No simulation; reads results only.

  python3 -I -B src/repro_check.py manifest <root> <out.json>   # record raw + canonical sha256 of every output
  python3 -I -B src/repro_check.py check <manifest.json> <root>  # compare a re-run against a manifest

raw sha256       = bytes of the file as written.
canonical sha256 = volatile measurement fields removed (CPU/wall time, peak RSS), JSON re-dumped with
                   sorted keys; Markdown tables lose their CPU/RSS columns. Everything else is kept.
Expected: canonical identical for every file; raw identical for all files without timing fields.
PNG figures are listed raw only and are NOT expected to be byte-identical (matplotlib/freetype/platform)."""
import glob, hashlib, json, os, sys

VOLATILE = {'replay_wall_s', 'replay_cpu_s', 'peak_rss_bytes', 'replay_cpu_s_excl_sampling',
            'wall_s_incl_sampling', 'wall_s', 'cpu', 'rss'}
PATTERNS = ['results/cases/*.json', 'results/piv01/*.json', 'results/tenants.jsonl',
            'results/profile-*.json', 'results/profile-*-reusedist.npy', 'results/tree-profile.txt',
            'results/primary-table.md', 'results/primary-summary.json', 'results/sensitivity-table.md',
            'results/tenant-table.md', 'results/tenant-summary.json',
            'results/piv01-table.md', 'results/piv01-summary.json', 'figures/*.png']


def strip(o):
    if isinstance(o, dict):
        return {k: strip(v) for k, v in o.items() if k not in VOLATILE}
    if isinstance(o, list):
        return [strip(v) for v in o]
    return o


def canon(path, b):
    if path.endswith('.json'):
        return json.dumps(strip(json.loads(b)), sort_keys=True).encode()
    if path.endswith('.jsonl'):
        return b'\n'.join(json.dumps(strip(json.loads(l)), sort_keys=True).encode() for l in b.splitlines() if l.strip())
    if path.endswith('.md'):
        out, drop = [], set()
        for line in b.decode().splitlines():
            if line.startswith('|'):
                cells = line.split('|')
                if any('CPU' in c or 'RSS' in c for c in cells):
                    drop = {i for i, c in enumerate(cells) if 'CPU' in c or 'RSS' in c}
                line = '|'.join(c for i, c in enumerate(cells) if i not in drop)
            else:
                drop = set()
            out.append(line)
        return '\n'.join(out).encode()
    return b


def manifest(root):
    m = {}
    for pat in PATTERNS:
        for p in sorted(glob.glob(os.path.join(root, pat))):
            rel = os.path.relpath(p, root); b = open(p, 'rb').read()
            m[rel] = dict(raw=hashlib.sha256(b).hexdigest(),
                          canonical=None if rel.endswith('.png') else hashlib.sha256(canon(rel, b)).hexdigest())
    return m


if __name__ == '__main__':
    if sys.argv[1] == 'manifest':
        json.dump(manifest(sys.argv[2]), open(sys.argv[3], 'w'), indent=1, sort_keys=True)
    else:
        ref, got = json.load(open(sys.argv[2])), manifest(sys.argv[3])
        bad = 0
        for rel in sorted(set(ref) | set(got)):
            a, b = ref.get(rel), got.get(rel)
            if a is None or b is None:
                print('MISSING ', rel, 'in re-run' if b is None else 'in reference'); bad += 1; continue
            if rel.endswith('.png'):
                print('png     ', rel, 'raw-identical' if a['raw'] == b['raw'] else 'raw differs (expected; inspect visually)')
                continue
            ok = a['canonical'] == b['canonical']; bad += not ok
            print('OK      ' if ok else 'DIFFER  ', rel, '' if a['raw'] == b['raw'] else '(raw differs: timing fields only)' if ok else '')
        print('RESULT:', 'PASS' if bad == 0 else f'FAIL ({bad} files)')
        sys.exit(bad != 0)
