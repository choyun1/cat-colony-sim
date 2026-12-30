import json,statistics as s
def L(f):return {(r['land'],r['seed']):r for r in map(json.loads,open(f))}
D='results/longer-days-switch-2026-12-22/'
X={'before':L(D+'default-before.jsonl'),'after':L(D+'default-after.jsonl'),'rounds':L('results/caretaker-rounds-2026-12-22/default-after.jsonl')}
def g(r,k):return r['years'][5].get(k) or 0
M={'socialized/100 births':lambda r:100*g(r,'socialized')/g(r,'births'),
'pounce success':lambda r:sum(g(r,'kills').values())/(sum(g(r,'kills').values())+g(r,'dodges')),
'litters':lambda r:r['summary']['Litters per breeding queen per year'],
'cats':lambda r:r['summary']['Cats, average over the run'],
'explores/yr':lambda r:g(r,'explores')/6,'secs':lambda r:r['secs'],'vet/yr':lambda r:g(r,'vetTrips')/6,
'tame':lambda r:r['summary']['Average tameness']}
for m,f in M.items():
  v={x:{k:f(r) for k,r in R.items()} for x,R in X.items()}
  o=[]
  for a,b in(('before','after'),('after','rounds')):
    d=[v[b][k]-v[a][k] for k in v[a]];o.append('%+.3f +- %.3f'%(s.mean(d),s.stdev(d)/len(d)**.5))
  print(m,{x:round(s.mean(q.values()),3) for x,q in v.items()},o)
P=[L(D+'prey-only-%s.jsonl'%x) for x in('before','after')]
print('extinct',[sum(r['seas'][-1]['cats']==0 for r in p.values()) for p in P])
