import json,collections,statistics as st
L='/mnt/project-files/diagnostics/prey-only-2026-12-22/limits/'
R=lambda n:{(x['land'],x['seed']):x for x in map(json.loads,open(L+f'k-{n}.jsonl'))}
c=collections.Counter()
for x in R('src').values():
  for k,v in x['years'][-1]['srcE'].items(): c[k]+=v-x['years'][0]['srcE'].get(k,0)
print({k:round(v/sum(c.values()),3) for k,v in c.items()})
ad=lambda x:(x['years'][-1]['adT']-x['years'][0]['adT'])/600/80
b=R('base')
for n in ['stay','food','nodis','nopred','stayfood','dump3']:
  q=R(n); d=[ad(q[k])-ad(b[k]) for k in b]; e=[q[k]['seas'][12]['cats']-b[k]['seas'][12]['cats'] for k in b]
  s=lambda v:'%+.2f ± %.2f'%(st.mean(v),st.stdev(v)/12**.5)
  print(n,'mean adults, years 2-3',s(d),'| cats at end',s(e),'| maps up',sum(v>0 for v in d),'down',sum(v<0 for v in d))
print('base mean adults',st.mean(ad(x) for x in b.values()))
