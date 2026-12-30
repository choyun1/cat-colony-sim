# usage: python3 eff.py before.jsonl after.jsonl
import json,sys,statistics as st
rd=lambda n:{(d['land'],d['seed']):d for d in map(json.loads,open(n))}
a,b=rd(sys.argv[1]),rd(sys.argv[2]);K=[k for k in b if k in a]
e=lambda d:d['years'][-1];AD=lambda d:e(d)['adT']/1200
OUT=('Adopted','Dispersed','Removed')
p=lambda f:lambda d:4000*sum(v for k,v in e(d)['adD'].items() if f(k))/AD(d)   # per 100 adult-years (40-day years)
kills=lambda *q:lambda d:sum(e(d)['kills'][k] for k in q)/AD(d)*365
catdays=lambda d:st.mean(s['cats'] for s in d['seas'])*240
M={'cats, average':lambda d:st.mean(s['cats'] for s in d['seas']),
'cats, end':lambda d:d['seas'][-1]['cats'],
'adult deaths':p(lambda k:k not in OUT),'adults starved':p(lambda k:k=='Starved'),
'adults left':p(lambda k:k=='Dispersed'),
'coyote':p(lambda k:'oyote' in k),'illness':p(lambda k:'flu' in k.lower() or 'FeLV' in k),
'kitten deaths/100 born':lambda d:100*sum(v for k,v in e(d)['kD'].items() if k not in OUT)/max(1,e(d)['births']),
'kittens starved/100 born':lambda d:100*e(d)['kD'].get('Starved',0)/max(1,e(d)['births']),
'births per adult-year':lambda d:e(d)['births']/AD(d)*40,
'flu cases per cat-year':lambda d:e(d)['uriCases']/catdays(d)*40,
'birds/cat/yr':kills('bird'),'mammals/cat/yr':kills('mouse','rat','rabbit'),
'play tags/cat-year':lambda d:e(d).get('plays',0)/catdays(d)*40,
'stress avg':lambda d:d['stress']['groups']['all'][1]/d['stress']['groups']['all'][0],
'% stressed':lambda d:100*d['stress']['groups']['all'][2]/d['stress']['groups']['all'][0]}
def row(n,f,k):
    D=[f(b[x])-f(a[x]) for x in k];m,s=st.mean(D),st.stdev(D)/len(D)**.5
    print('  %-26s%9.2f%9.2f  %+.2f ± %.2f%s'%(n,st.mean(f(a[x]) for x in k),st.mean(f(b[x]) for x in k),m,s,' *' if s and abs(m)>=2*s else ''))
print('all',len(K));[row(n,f,K) for n,f in M.items()]
for L in('Farmstead','Suburban edge','Industrial lot','Old city'):
    k=[x for x in K if x[0]==L]
    if len(k)>1: print(L,len(k));[row(n,M[n],k) for n in('cats, average','adult deaths','adults starved','flu cases per cat-year','stress avg')]
