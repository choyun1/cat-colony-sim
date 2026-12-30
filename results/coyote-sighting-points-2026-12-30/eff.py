# usage: python3 eff.py before.jsonl after.jsonl   (6-year runs; a year is 40 sim days)
import json,sys,statistics as st
rd=lambda n:{(d['land'],d['seed']):d for d in map(json.loads,open(n))}
A,B=rd(sys.argv[1]),rd(sys.argv[2]);K=sorted(k for k in B if k in A)
e=lambda d:d['years'][-1]; b=lambda d:d['beh'][-1]
AY=lambda d:e(d)['adT']/48000; CY=lambda d:b(d)['n']/8/40   # adult-years; weaned cat-years
OUT=('Adopted','Dispersed','Removed')
sh=lambda k,o='n':lambda d:100*b(d)[k]/b(d)[o]
ad=lambda f:lambda d:100*sum(v for k,v in e(d)['adD'].items() if f(k))/AY(d)
kd=lambda f:lambda d:100*sum(v for k,v in e(d)['kD'].items() if f(k))/max(1,e(d)['births'])
kl=lambda *q:lambda d:sum(e(d)['kills'][k] for k in q)/CY(d)
M=[('average stress',lambda d:b(d)['level']/b(d)['n']),
('stress points from coyotes',lambda d:b(d)['coyote']/b(d)['n']),('stress points from crowding',lambda d:b(d)['crowd']/b(d)['n']),('% time stressed (50+)',lambda d:100*b(d)['ge50']/b(d)['n']),
('adults killed by coyotes/100 ad-yr',ad(lambda k:k=='Coyote')),
('% of rest out of sight',sh('hidden','rest')),('% time out of sight',sh('outside')),('% time playing',sh('play')),
('tag games per cat-yr',lambda d:e(d).get('plays',0)/CY(d)),('meals per cat-day',lambda d:b(d)['meals']/(b(d)['n']/8)),
('energy',lambda d:b(d)['E']/b(d)['n']),('body condition, adults',lambda d:b(d)['bcAdults']/b(d)['nAdults']),('% adult time thin',sh('thinAdults','nAdults')),
('flu cases per weaned cat-yr',lambda d:e(d).get('uriCases',0)/CY(d)),
('mammals per cat-yr',kl('mouse','rat','rabbit')),('birds per cat-yr',kl('bird')),('fights per cat-yr',lambda d:e(d)['fights']/CY(d)),
('adult deaths/100 ad-yr',ad(lambda k:k not in OUT)),('adults starved/100 ad-yr',ad(lambda k:k=='Starved')),('adults left/100 ad-yr',ad(lambda k:k=='Dispersed')),
('births per adult-yr',lambda d:e(d)['births']/AY(d)),('kitten deaths/100 born',kd(lambda k:k not in OUT)),('kittens starved/100 born',kd(lambda k:k=='Starved')),
('cats, average',lambda d:d['summary']['Cats, average over the run']),('cats, end',lambda d:d['summary']['Cats at the end'])]
def row(n,f,k):
    D=[f(B[x])-f(A[x]) for x in k];m,s=st.mean(D),st.stdev(D)/len(D)**.5
    print('  %-30s%9.2f%9.2f   %+.3f ± %.3f%s'%(n,st.mean(f(A[x]) for x in k),st.mean(f(B[x]) for x in k),m,s,' *' if s and abs(m)>=2*s else ''))
print(len(K),'maps; before, after, after minus before (mean ± standard error, paired by map); * 2 or more SE')
for n,f in M: row(n,f,K)
for L in('Farmstead','Suburban edge','Industrial lot','Old city'):
    k=[x for x in K if x[0]==L]
    if len(k)>1:
        print(L)
        for n,f in M:
            if n in('average stress','stress points from coyotes','% time stressed (50+)','% time playing','flu cases per weaned cat-yr','adult deaths/100 ad-yr','% of rest out of sight','energy','% adult time thin','adults starved/100 ad-yr','cats, average','cats, end'): row(n,f,k)
print('By stress level (pooled over maps, no standard error)')
for t,X in(('before',A),('after',B)):
    print(' ',t)
    for i,g in enumerate(('under 20','20 to 35','35 to 50','50 to 70','70 and up')):
        a=[sum(d['levels'][i][j] for d in X.values()) for j in range(8)];T=sum(sum(d['levels'][q][0] for q in range(5)) for d in X.values())
        print('    %-10s %4.1f%% of time | of rest out of sight %4.1f%% | playing %.2f%% | energy %.1f | thin %.1f%%'%(g,100*a[0]/T,100*a[2]/a[1],100*a[3]/a[0],a[4]/a[0],100*a[5]/a[0]))
print('By stress level, after minus before, paired by map (mean ± standard error)')
for i,g in ((2,'35 to 50'),(3,'50 to 70')):
    for n,f in (('% playing',lambda a:100*a[3]/a[0]),('% of rest out of sight',lambda a:100*a[2]/a[1]),('energy',lambda a:a[4]/a[0])):
        D=[f(B[k]['levels'][i])-f(A[k]['levels'][i]) for k in K if A[k]['levels'][i][1] and B[k]['levels'][i][1]]
        print('    %-10s %-24s %+.3f ± %.3f (%d maps)'%(g,n,st.mean(D),st.stdev(D)/len(D)**.5,len(D)))
