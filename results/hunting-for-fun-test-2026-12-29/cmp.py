# usage: python3 cmp.py before.jsonl after.jsonl
import json,sys,statistics as st
rd=lambda n:{(d['land'],d['seed']):d for d in map(json.loads,open(n))}
a,b=rd(sys.argv[1]),rd(sys.argv[2]);K=[k for k in b if k in a]
e=lambda d:d['years'][-1];AD=lambda d:e(d)['adT']/1200
kills=lambda *q:lambda d:sum(e(d)['kills'][k] for k in q)/AD(d)*365
p=lambda *c:lambda d:4000*sum(e(d)['adD'].get(x,0) for x in c)/AD(d)
dth=lambda d:p(*[c for c in e(d)['adD'] if c not in('Adopted','Dispersed','Removed')])(d)
S=lambda k:lambda d:e(d).get(k,0)/AD(d)*365
M={'birds':kills('bird'),'mammals':kills('mouse','rat','rabbit'),'cats avg':lambda d:st.mean(s['cats'] for s in d['seas']),'cats end':lambda d:d['seas'][-1]['cats'],'adult deaths/100':dth,'starved/100':p('Starved'),'cars/100':p('Hit by car'),'left/100':p('Dispersed'),'mice':lambda d:st.mean(s['mice'] for s in d['seas'][1:]),'fun birds':S('funBird'),'fun mammals':S('funMam'),'tries/day':lambda d:S('funTries')(d)/365}
def row(n,f,k):
    D=[f(b[x])-f(a[x]) for x in k];m,s=st.mean(D),st.stdev(D)/len(D)**.5
    print('  %-18s%9.1f%9.1f  %+.1f ± %.1f%s'%(n,st.mean(f(a[x]) for x in k),st.mean(f(b[x]) for x in k),m,s,' *' if s and abs(m)>=2*s else ''))
print('all',len(K));[row(n,f,K) for n,f in M.items()]
for L in('Farmstead','Suburban edge','Industrial lot','Old city'):
    k=[x for x in K if x[0]==L];print(L,len(k));[row(n,M[n],k) for n in('birds','mammals','cats avg','adult deaths/100','starved/100','fun birds','fun mammals')]
N=['Bully','Gremlin','Bold','Mellow','Loner','Hider']
for t,n in enumerate(N):
    days=sum(st.mean(s['ty'][t] for s in b[x]['seas'])*b[x]['years_run']*40 for x in K)
    print('%-8s fun hunts per cat-day %.2f, fun kills per cat a year %.0f'%(n,sum(e(b[x])['funByType'][t] for x in K)/days,365*sum(e(b[x])['funKillsByType'][t] for x in K)/days))
print('share by type, before/after:',*[ '%s %.1f/%.1f'%(n,*[100*st.mean(d[x]['seas'][-1]['ty'][t]/max(1,sum(d[x]['seas'][-1]['ty'])) for x in K) for d in(a,b)]) for t,n in enumerate(N)])
