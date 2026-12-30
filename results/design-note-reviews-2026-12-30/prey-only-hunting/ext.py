import json
def L(f): return {(r['land'],r['seed']):r for r in map(json.loads,open(f))}
R='results/'
F={'before':R+'no-feeding-2026-12-21/no-feeding-no-people.jsonl','after':R+'prey-only-fixes-2026-12-22/prey-only-after.jsonl','final':R+'prey-only-fixes-2026-12-22/prey-only-final.jsonl','main':R+'prey-only-fixes-2026-12-22/prey-only-main.jsonl','merged':R+'prey-only-fixes-2026-12-22/prey-only-merged.jsonl'}
from math import comb
D={k:L(f) for k,f in F.items()}
for k,d in D.items():
  ex=[r for r in d.values() if r['extinct'] is not None]
  print(k,len(d),'extinct',len(ex),'mean cats',sum(r['summary']['Cats, average over the run'] for r in d.values())/len(d))
  for land in ('Suburban edge','Farmstead','Industrial lot','Old city'):
    g=[r for r in d.values() if r['land']==land]
    print('  ',land,'ext days',[r['extinct'] for r in g],'end',[r['summary']['Cats at the end'] for r in g], 'mean', round(sum(r['summary']['Cats, average over the run'] for r in g)/8,2))
for a,b in(('before','after'),('before','final'),('main','merged')):
  x=sum(D[a][k]['extinct'] is not None and D[b][k]['extinct'] is None for k in D[a]);y=sum(D[a][k]['extinct'] is None and D[b][k]['extinct'] is not None for k in D[a]);n=x+y
  print(a,b,x,y,'p',min(1,2*sum(comb(n,i) for i in range(min(x,y)+1))/2**n) if n else 1)
r=D['before'][('Farmstead',1001)]; print(r['years'][5].keys())
