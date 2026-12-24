import json,sys,statistics as s
R=[json.loads(l) for l in open(sys.argv[1])]
def f(name,v):print('%-34s %.3f ± %.3f  (%.3f to %.3f)'%(name,s.mean(v),s.stdev(v)/len(v)**.5,min(v),max(v)))
def sh(r,g,k,pl=None):
    H={a:h for a,h in r['H'].items() if a.startswith(g)};n=sum(map(sum,H.values()))
    return sum(sum(h[k:]) for h in H.values())/n
def spot(r,k):
    H={a:h for a,h in r['H'].items() if a.startswith('sleep:')};n=sum(sum(h[k:]) for h in H.values())
    return {a[6:]:sum(h[k:])/n for a,h in H.items()}
for g in('sleep:','awake:'):
    for k in(5,10,20):f(g+' share in %d+'%k,[sh(r,g,k) for r in R])
for k in(5,10):
    for pl in('perch','tree','shed','cathouse','open','bowl'):f('of sleepers in %d+, at %s'%(k,pl),[spot(r,k).get(pl,0) for r in R])
f('daily biggest, median',[s.median(r['dayBig']) for r in R]);f('within 1 px',[r['exact']/r['catObs'] for r in R])
f('days with 10+',[sum(x>=10 for x in r['dayBig'])/240 for r in R]);f('days with 20+',[sum(x>=20 for x in r['dayBig'])/240 for r in R])
