"""Shared endpoint code for the scaling-all study (frozen 2026-11-26 before any 8/16-tenant screening data)."""
import json, math, statistics as st, sys, glob, os
TH=[0.5,1.0,1.5,2.0,3.0]
def nr95(v): v=sorted(v); return v[math.ceil(.95*len(v))-1]
def load(d):
    m=json.load(open(d+"/manifest.json")); a=json.load(open(d+"/live-analysis.json"))
    rows=[json.loads(l) for l in open(d+"/requests.jsonl")]
    ok=[r for r in rows if r.get("status")=="ok" and r.get("first_token_at_s") is not None]
    t=lambda rs:[r["first_token_at_s"]-r["submitted_at_s"] for r in rs]
    def summ(lo,hi):
        w=[r for r in ok if lo<=r["submitted_at_s"]<hi]; v=t(w)
        if not v: return None
        ten={}
        for k in m["tenants"]:
            tv=t([r for r in w if r["tenant"]==k]); ten[k]=dict(n=len(tv),ok1=sum(x<=1.0 for x in tv))
        return dict(n=len(v),med=st.median(v),p95=nr95(v),att={x:sum(y<=x for y in v)/len(v) for x in TH},ten=ten)
    return dict(dir=d,valid=a.get("valid"),problems=len(a.get("problems",[])),trace=a.get("trace_sha256"),
                tenants=m["tenants"],policy=m["policy"],seed=m["seed"],
                after=summ(m["shift_at_s"],m["measured_end_s"]),full=summ(m["warmup_end_s"],m["measured_end_s"]),
                errors=sum(1 for r in rows if r.get("status")!="ok"))
