import json,gzip,statistics as st
R='results/hunting-for-fun-2026-12-29/';T='results/hunting-for-fun-test-2026-12-29/'
def rd(*f):
    o={}
    for x in f:
        for l in gzip.open(x,'rt'):
            d=json.loads(l);o[d['land'],d['seed']]=d
    return o
def k(d,*q):y=d['years'][-1];return sum(y['kills'][i] for i in q)/(y['adT']/1200)*365
def S(d,q):y=d['years'][-1];return y.get(q,0)/(y['adT']/1200)*365
B=lambda d:k(d,'bird');M=lambda d:k(d,'mouse','rat','rabbit')
A={n:rd(R+n+'.jsonl.gz') for n in('base','fed02','urge1','urge1low')}
def cmp(a,b,f,K=None):
    K=K or list(a);D=[f(b[x])-f(a[x]) for x in K];return '%.1f -> %.1f  %+.1f ± %.1f'%(st.mean(f(a[x]) for x in K),st.mean(f(b[x]) for x in K),st.mean(D),st.stdev(D)/len(D)**.5)
print('low-urge1 birds',cmp(A['urge1'],A['urge1low'],B),'mam',cmp(A['urge1'],A['urge1low'],M))
print('low vs fed02 birds',cmp(A['fed02'],A['urge1low'],B),'mam',cmp(A['fed02'],A['urge1low'],M))
for n in('base','urge1low'):
    s={q:sum(d['years'][-1].get(q,0) for d in A[n].values()) for q in('fedMam','hungryMam','fedBird','hungryBird','funMam','funBird')};print(n,s,s['fedMam']/(s['fedMam']+s['hungryMam']+s['funMam']),s['fedBird']/(s['fedBird']+s['hungryBird']+s['funBird']))
b=rd('results/four-bowls-industrial-2026-12-29/default-after.jsonl.gz',T+'more-maps-before.jsonl.gz');a=rd(T+'default-after.jsonl.gz',T+'more-maps-after.jsonl.gz')
print(len(a),len(b),'96 birds',cmp(b,a,B),'mam',cmp(b,a,M))
for q in('fedMam','hungryMam','fedBird','hungryBird','funMam','funBird'):print(q,'before has',any(q in d['years'][-1] for d in b.values()))
O=[x for x in a if x[0]=='Old city'];print('oldcity',cmp(b,a,B,O))
C=lambda d:st.mean(s['cats'] for s in d['seas'])
for nm,K in(('32',[x for x in a if x[1]<=1008]),('64',[x for x in a if x[1]>1008]),('96',list(a))):print(nm,'cats',cmp(b,a,C,K))
for y in(2,6):print('year',y,'base birds first 16 maps',st.mean(b[x]['years'][y-1]['kills']['bird']/(b[x]['years'][y-1]['adT']/1200)*365 for x in A['base']),'mam',st.mean(sum(b[x]['years'][y-1]['kills'][i] for i in('mouse','rat','rabbit'))/(b[x]['years'][y-1]['adT']/1200)*365 for x in A['base']))
P=[.25,1,.6,.45,.2,.15];Q=[.35,.08,.3,.5,.6,.95];N=['Bully','Gremlin','Bold','Mellow','Loner','Hider']
m=sum((.5+p)*(1.25-c) for p,c in zip(P,Q))/6;print('mean',m)
w=[sum(st.mean(s['ty'][t] for s in d['seas']) for d in a.values()) for t in range(6)];dr=[(.5+p)*(1.25-c)/m for p,c in zip(P,Q)]
print('drives',[(n,round(x,2),round(1/x,2)) for n,x in zip(N,dr)],'pop-weighted drive',sum(x*y for x,y in zip(w,dr))/sum(w))
h=[.32,.75,.42,.42,.24,.18]
print('gap beyond the urge wait, days',[round(1/r-1/x,2) for r,x in zip(h,dr)])
