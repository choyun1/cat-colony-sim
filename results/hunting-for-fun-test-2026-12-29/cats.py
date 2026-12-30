# cats per colony, by landscape and year; usage: cats.py before after
import json,sys,statistics as st
rd=lambda n:{(d['land'],d['seed']):d for d in map(json.loads,open(n))}
a,b=rd(sys.argv[1]),rd(sys.argv[2]);K=[k for k in b if k in a]
def r(n,f,k=K):
    D=[f(b[x])-f(a[x]) for x in k];print('  %-26s%8.1f%8.1f  %+.1f ± %.1f'%(n,st.mean(f(a[x]) for x in k),st.mean(f(b[x]) for x in k),st.mean(D),st.stdev(D)/len(D)**.5))
avg=lambda d:st.mean(s['cats'] for s in d['seas']);e=lambda d:d['years'][-1]
print(len(K),'maps');r('cats avg',avg)
for L in sorted({k[0] for k in K}): r('cats avg '+L,avg,[k for k in K if k[0]==L])
n=len(b[K[0]]['seas'])//6
for y in range(6): r('cats year %d'%(y+1),lambda d:st.mean(s['cats'] for s in d['seas'][y*n:(y+1)*n]))
r('maps with crMoved/crQuit',lambda d:float(bool(e(d).get('crMoved',0)+e(d).get('crQuit',0))))
r('litters/intact female-yr',lambda d:e(d).get('litters',0)/max(1,e(d)['queenT'])*48000)
r('intact share of adults %',lambda d:100*e(d)['queenT']/e(d)['adT'])
r('kitten deaths/100 born',lambda d:100*sum(v for c,v in e(d)['kD'].items() if c not in('Adopted','Dispersed','Removed'))/max(1,e(d)['births']))
r('adopted per 100 ad-yr',lambda d:4000*(e(d)['adD'].get('Adopted',0)+e(d)['kD'].get('Adopted',0))/(e(d)['adT']/1200))
r('extinct',lambda d:float(bool(d['extinct'])))
