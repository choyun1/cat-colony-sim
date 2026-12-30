# usage: python3 an.py fixed80.jsonl fixed20.jsonl  (B minus A = 80 minus 20)
import json,sys,statistics as st
rd=lambda n:{(d['land'],d['seed']):d for d in map(json.loads,open(n))}
hi,lo=rd(sys.argv[1]),rd(sys.argv[2]);K=sorted(k for k in hi if k in lo)
e=lambda d:d['years'][-1]; b=lambda d:d['beh'][-1]
YT=48000
AY=lambda d:e(d)['adT']/YT; CY=lambda d:b(d)['n']/8/40
OUT=('Adopted','Dispersed','Removed')
sh=lambda k,o='n':lambda d:100*b(d)[k]/b(d)[o]
ad=lambda f:lambda d:100*sum(v for k,v in e(d)['adD'].items() if f(k))/AY(d)
kl=lambda *q:lambda d:sum(e(d)['kills'][k] for k in q)/CY(d)
M=[('BEHAVIOR (weaned cats)',None),
('level (check)',lambda d:b(d)['level']/b(d)['n']),
('% time out of sight',sh('outside')),('% of rest out of sight',sh('hidden','rest')),('% time going to hide/hiding',sh('hide')),
('% time on perch',sh('perch')),('% time asleep',sh('asleep')),('% time resting',sh('rest')),
('% time playing',sh('play')),('tag games per cat-yr',lambda d:e(d).get('plays',0)/CY(d)),
('% time at/going to food',sh('food')),('meals per cat-day',lambda d:b(d)['meals']/(b(d)['n']/8)),
('energy 0-100',lambda d:b(d)['E']/b(d)['n']),('% time energy<15',sh('E15')),
('% time hunting',sh('hunt')),('prey per cat-yr',kl('mouse','rat','rabbit','bird')),('birds per cat-yr',kl('bird')),
('fun hunts per cat-yr',lambda d:e(d).get('funHunts',0)/CY(d)),('fights per cat-yr',lambda d:e(d)['fights']/CY(d)),
('CONDITION',None),('body condition, adults',lambda d:b(d)['bcAdults']/b(d)['nAdults']),('% adult time thin',sh('thinAdults','nAdults')),
('% time with cat flu',sh('ill')),('flu cases per weaned cat-yr*',lambda d:e(d).get('uriCases',0)/CY(d)),
('COLONY',None),('adult deaths/100 ad-yr',ad(lambda k:k not in OUT)),('adults starved/100 ad-yr',ad(lambda k:k=='Starved')),
('adult flu deaths/100',ad(lambda k:k=='Cat flu')),('coyote deaths/100',ad(lambda k:'oyote' in k)),('car deaths/100',ad(lambda k:'car' in k)),
('adults left/100 ad-yr',ad(lambda k:k=='Dispersed')),
('births per adult-yr',lambda d:e(d)['births']/AY(d)),
('kitten deaths/100 born',lambda d:100*sum(v for k,v in e(d)['kD'].items() if k not in OUT)/max(1,e(d)['births'])),
('kittens starved/100 born',lambda d:100*e(d)['kD'].get('Starved',0)/max(1,e(d)['births'])),
('cats, average',lambda d:d['summary']['Cats, average over the run']),('cats, end',lambda d:d['summary']['Cats at the end'])]
def row(n,f,k):
    D=[f(hi[x])-f(lo[x]) for x in k];m,s=st.mean(D),st.stdev(D)/len(D)**.5
    print('  %-32s 20:%8.2f  80:%8.2f   %+.2f ± %.2f%s  (%d of %d up)'%(n,st.mean(f(lo[x]) for x in k),st.mean(f(hi[x]) for x in k),m,s,' *' if s and abs(m)>=2*s else '',sum(x>0 for x in D),len(D)))
print(len(K),'maps, 80 minus 20')
for n,f in M:
    if f: row(n,f,K)
    else: print(n)
if len(K)>8:
  for L in('Farmstead','Suburban edge','Industrial lot','Old city'):
    print(L)
    for n,f in M:
      if n in('energy 0-100','% adult time thin','adult deaths/100 ad-yr','cats, average','cats, end'): row(n,f,[k for k in K if k[0]==L])
