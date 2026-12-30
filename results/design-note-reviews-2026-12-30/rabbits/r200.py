import json,gzip,collections,statistics as st
g=collections.defaultdict(list)
for l in gzip.open('results/default-200-maps-2026-12-30/runs.jsonl.gz','rt'):
  r=json.loads(l);y=r['years'][-1];g[r['land']].append((y['kills'].get('rabbit',0),y['adT']/600,y['rabbitCount'],r['years_run'],y['kills']))
for l,x in g.items():
  a=sum(i[1] for i in x);p=[i[0]/i[1]*730 for i in x];c=collections.Counter()
  for i in x: c.update({k:v for k,v in i[2].items()})
  d=sum(v for k,v in c.items() if k.endswith('Grown'))
  print(l,len(x),'pooled %.2f mean %.2f se %.2f'%(sum(i[0] for i in x)/a*730,st.mean(p),st.stdev(p)/len(p)**.5),'below2: %d'%sum(q<2 for q in p),'young/map-yr %.1f'%(c['young']/sum(i[3] for i in x)),'caught frac %.2f'%(c['cat']/max(1,c['young'])),'grownlife %.2f'%(c['grownTicks']/max(d,1)/48000),'mice %.0f'%(sum(i[4]['mouse'] for i in x)/a*730))
