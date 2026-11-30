"""Post-review diagnostics for PIV-02 (review by mooncake-replay worker, findings MEDIUM-3 and LOW-6).
Instrumented subclasses only; the frozen bridge_sim.py is unchanged. Same traces/timing as the predictions
(each trace's equal run). Run: python3 -I -B diagnose_bridge.py -> diagnostics.json
"""
import json
import statistics as st
import sys
from collections import OrderedDict
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import bridge_sim as b  # noqa: E402
import run_bridge as rb  # noqa: E402


class TimedAdmit2(b.Admit2):
    """Admit2 that records ghost residence time and classifies each store."""
    def __init__(self, tenants):
        super().__init__(tenants)
        self.now = 0.0
        self.gtime = {}
        self.ghost_ages = []          # seconds a key spent in the ghost before ageing out
        self.lost_before_store = 0    # chunks hit at lookup but no longer resident at store

    def store(self, tenant, keys):
        for k in keys:
            if k not in self.c.d and k in self.ghost:
                pass
        before = set(self.ghost)
        super().store(tenant, keys)
        for k in keys:
            if k in self.ghost and k not in before:
                self.gtime[k] = self.now
            elif k in self.ghost:
                self.gtime[k] = self.now          # refreshed as MRU
        for k in list(self.gtime):
            if k not in self.ghost:
                if k not in self.c.d:              # aged out (not admitted)
                    self.ghost_ages.append(self.now - self.gtime[k])
                del self.gtime[k]


def replay_diag(trace, rows, policy, lru):
    """Replay admit2 and a shadow shared-LRU side by side; classify after-window requests."""
    events, keys = [], {}
    for i, req in enumerate(trace):
        r = rows.get(req['request_id'])
        if r is None or r.get('submitted_at_s') is None:
            continue
        keys[req['request_id']] = b.chunk_keys(req['prompt'], len(req['prompt']) // b.CHUNK)
        events.append((r['submitted_at_s'], 0, i))
        if r.get('status') == 'ok' and r.get('first_token_at_s') is not None:
            events.append((r['first_token_at_s'], 1, i))
    events.sort()
    hit_at_lookup = {}
    cls = dict(both_hit=0, lru_only_hit_admitted_now=0, lru_only_hit_rejected=0, lru_only_hit_other=0,
               admit_only_hit=0, both_miss=0)
    lost_lru = 0
    for at, kind, i in events:
        req = trace[i]
        rid = req['request_id']
        k = keys[rid]
        policy.now = at
        r = rows[rid]
        if kind == 0:
            ha, hl = policy.lookup(req['tenant'], k), lru.lookup(req['tenant'], k)
            hit_at_lookup[rid] = (ha, hl)
            if 900 <= r['submitted_at_s'] < 1200 and r.get('status') == 'ok' and r.get('first_token_at_s') is not None:
                full = len(k)
                if ha == full and hl == full:
                    cls['both_hit'] += 1
                elif hl == full and ha < full:
                    in_ghost = k[ha] in policy.ghost
                    cls['lru_only_hit_admitted_now' if in_ghost else 'lru_only_hit_rejected'] += 1
                elif ha == full:
                    cls['admit_only_hit'] += 1
                else:
                    cls['both_miss'] += 1
        else:
            ha, hl = hit_at_lookup.get(rid, (0, 0))
            policy.lost_before_store += sum(1 for x in k[:ha] if x not in policy.c.d)
            lost_lru += sum(1 for x in k[:hl] if x not in lru.c.d)
            policy.store(req['tenant'], k)
            lru.store(req['tenant'], k)
    return cls, lost_lru


def main():
    out = []
    runs = [r for r in rb.E1 + rb.e3b_runs() if rb.info(r)['policy'] == 'equal']
    for run in runs:
        i = rb.info(run)
        trace, rows, _, _ = b.load_run(run)
        a2, lru = TimedAdmit2(i['tenants']), b.Shared(i['tenants'])
        cls, lost_lru = replay_diag(trace, rows, a2, lru)
        s3 = b.make('s3fifo', i['tenants'])
        hits = {}
        lost_s3 = 0
        ev, keys = [], {}
        for j, req in enumerate(trace):
            r = rows.get(req['request_id'])
            if r is None or r.get('submitted_at_s') is None:
                continue
            keys[req['request_id']] = b.chunk_keys(req['prompt'], len(req['prompt']) // b.CHUNK)
            ev.append((r['submitted_at_s'], 0, j))
            if r.get('status') == 'ok' and r.get('first_token_at_s') is not None:
                ev.append((r['first_token_at_s'], 1, j))
        for at, kind, j in sorted(ev):
            req = trace[j]
            k = keys[req['request_id']]
            if kind == 0:
                hits[req['request_id']] = s3.lookup(req['tenant'], k)
            else:
                lost_s3 += sum(1 for x in k[:hits[req['request_id']]] if x not in s3.c.size)
                s3.store(req['tenant'], k)
        lru_hits = sum(v for kk, v in cls.items() if kk.startswith('both_hit') or kk.startswith('lru_only'))
        row = dict(set=i['set'], scenario=i['scenario'], seed=i['seed'], after_requests=sum(cls.values()), **cls,
                   share_of_lru_full_hits_lost_to_admission_on_this_sighting=round(
                       cls['lru_only_hit_admitted_now'] / lru_hits, 3) if lru_hits else None,
                   share_of_lru_full_hits_lost_rejected=round(cls['lru_only_hit_rejected'] / lru_hits, 3) if lru_hits else None,
                   ghost_age_median_s=round(st.median(a2.ghost_ages), 1) if a2.ghost_ages else None,
                   ghost_age_p90_s=round(sorted(a2.ghost_ages)[int(.9 * (len(a2.ghost_ages) - 1))], 1) if a2.ghost_ages else None,
                   lost_before_store_chunks=dict(admit2=a2.lost_before_store, shared=lost_lru, s3fifo=lost_s3))
        out.append(row)
        print(json.dumps(row))
    (HERE / 'diagnostics.json').write_text(json.dumps(out, indent=1))


if __name__ == '__main__':
    main()
