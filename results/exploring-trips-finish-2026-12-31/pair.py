import json,sys,statistics as st
def L(f): return {(r['land'],r['seed']):r for r in map(json.loads,open(f))}
def ex(r): return r['years'][-1].get('explores',0)/r['years_run']
def tk(r): return r['years'][-1]['exT']['ticks']/(r['years'][-1]['adT'])*100
for a,b in [x.split(':') for x in sys.argv[1:]]:
    A,B=L(a+'.jsonl'),L(b+'.jsonl');k=[x for x in A if x in B]
    for n,f in(('trips/yr',ex),('% adult time',tk)):
        d=[f(B[x])-f(A[x]) for x in k]
        print(a,'->',b,n,len(k),round(st.mean(f(A[x]) for x in k),2),round(st.mean(f(B[x]) for x in k),2),'diff %+.2f ± %.2f'%(st.mean(d),st.stdev(d)/len(d)**.5))
