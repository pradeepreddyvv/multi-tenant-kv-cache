"""Frozen selection rule. Usage: select.py PATTERN  (PATTERN has {p} and {s} for policy and scenario)."""
import sys, json, glob
sys.path.insert(0, sys.path[0]); from endpoints import load
ISOLATING=["equal","fixed","adaptive","slow","reuse","v3"]; SCEN=["shift","scan","burst"]
pat=sys.argv[1]; out={}
for p in ISOLATING+["shared"]:
    row={}
    for s in SCEN:
        g=glob.glob(pat.format(p=p,s=s)); assert len(g)==1,(p,s,g)
        x=load(g[0]); assert x["valid"] and x["problems"]==0 and x["errors"]==0,(g[0],x["problems"],x["errors"])
        row[s]=round(100*x["after"]["att"][1.0],1)
    row["mean"]=round(sum(row[s] for s in SCEN)/3,2); out[p]=row
best=max(ISOLATING,key=lambda p:(out[p]["mean"],p=="equal"))
winner=best if out[best]["mean"]-out["equal"]["mean"]>=1.0 else "equal"
print(json.dumps(dict(scores=out,best_isolating=best,winner=winner,rule="max mean after-shift att@1s over shift/scan/burst on seed 601 among isolating policies; must beat equal by >=1.0 pt else equal"),indent=1))
