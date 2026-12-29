import json,statistics as st,sys
def L(p): return {(r['land'],r['seed']):r for r in map(json.loads,open(p))}
B,A=L(sys.argv[1]),L(sys.argv[2])
ms=lambda x:'%+.1f ± %.1f (n=%d)'%(st.mean(x),st.stdev(x)/len(x)**.5,len(x)) if len(x)>1 else str(x)
def dep(r):
  p=0
  for y,Y in enumerate(r['years']):
    if Y.get('crMoved',0)+Y.get('crStopped',0)>p: return y
am=lambda r:[st.mean(s['cats'] for s in r['seas'][4*y+1:4*y+5]) for y in range(len(r['years']))]
same=[k for k in B if B[k]['seas']==A[k]['seas']]
nod=[k for k in B if dep(B[k]) is None]
print('maps without a departure before:',len(nod),'identical now:',len(same),'sets equal:',set(nod)==set(same))
D=[k for k in B if dep(B[k]) is not None]
f=lambda r,k:r['years'][-1].get(k,0)
for n,R in(('before',B),('after',A)): print(n,{k:sum(f(r,k) for r in R.values()) for k in('crMoved','crStopped','crTook','crNew','nbFeeds')},'maps under 10 cats',sum(r['minC']<10 for r in R.values()),'mean cats %.1f'%st.mean(r['summary']['Cats, average over the run'] for r in R.values()))
print('departed maps: avg cats after-before',ms([A[k]['summary']['Cats, average over the run']-B[k]['summary']['Cats, average over the run'] for k in D]))
for o in range(3):
  # first departure is the same event in both; the handover draw decides what follows
  for name,g in(('handed over at first departure',1),('not handed over',0)):
    S=[k for k in D if (sum(A[k]['years'][dep(B[k])].get(x,0) for x in['crTook'])>0)==bool(g) and dep(B[k])+o<6]
    if len(S)>1: print('year +%d'%o,name,'before %.0f after %.0f'%(st.mean(am(B[k])[dep(B[k])+o] for k in S),st.mean(am(A[k])[dep(B[k])+o] for k in S)),ms([am(A[k])[dep(B[k])+o]-am(B[k])[dep(B[k])+o] for k in S]))
