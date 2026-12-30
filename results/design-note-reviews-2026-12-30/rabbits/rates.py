import json,sys,collections,statistics as st
def load(f): return [json.loads(l) for l in open(f)]
for name in ['default','prey-only']:
  rows=load(f'results/rabbits-2026-12-22/{name}.jsonl')
  if name=='default': print({k:(str(v)[:300]) for k,v in rows[0]['years'][-1].items()})
  g=collections.defaultdict(list)
  for r in rows: g[r['land']].append(r)
  for l,rs in g.items():
    k=a=0; per=[];rc=collections.Counter();mice=0
    for r in rs:
      y=r['years'][-1]
      kk=y['kills'].get('rabbit',0); ad=y['adT']/600; k+=kk;a+=ad;mice+=y['kills']['mouse']; per.append(kk/ad*365)
      for c,v in y['rabbitCount'].items(): rc[c]+=v
    d=6*len(rs); died=sum(v for c,v in rc.items() if c.endswith('Grown'))
    print(name,l,'pooled %.2f'%(k/a*365),'mean %.2f se %.2f range %.1f-%.1f'%(st.mean(per),st.stdev(per)/len(per)**.5,min(per),max(per)),'mice %.0f'%(mice/a*365),'young/yr %.1f'%(rc['young']/d),'cat/yr %.1f'%(rc['cat']/d),'grown by cat/yr %.2f'%(rc['catGrown']/d),'grown life yr %.2f'%(rc['grownTicks']/died/24000 if died else 0), 'adults avg %.1f'%(a/(d*40)),dict(rc))
b=load('results/prey-only-fixes-2026-12-22/prey-only-merged.jsonl');a=load('results/rabbits-2026-12-22/prey-only.jsonl')
key=lambda r:(r['land'],r['seed'])
B={key(r):r for r in b}
print('extinct',sum(r['extinct'] is not None for r in b),sum(r['extinct'] is not None for r in a),[(key(r),B[key(r)]['extinct'],r['extinct']) for r in a if (r['extinct'] is None)!=(B[key(r)]['extinct'] is None)])
