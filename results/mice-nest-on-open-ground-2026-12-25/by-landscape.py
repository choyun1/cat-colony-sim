import json,sys,statistics as st
def L(f): return {(m['land'],m['seed']):m for m in map(json.loads,open(f))}
# usage: python3 by-landscape.py before.jsonl after.jsonl (both unzipped)
A,B=L(sys.argv[1]),L(sys.argv[2])
D=1200;AY=40*D
last=lambda m:m['years'][-1]
ay=lambda m:last(m)['adT']/AY
kill=lambda k:lambda m:sum(last(m)['kills'][x] for x in k)/(ay(m)*40)*365
M={'mice killed/cat/yr':kill(['mouse']),'rats':kill(['rat']),'rabbits':kill(['rabbit']),'birds':kill(['bird']),
'mice on map':lambda m:st.mean(s['mice'] for s in m['seas']),
'adults mean':lambda m:st.mean(s['adults'] for s in m['seas']),
'cats mean(season)':lambda m:st.mean(s['cats'] for s in m['seas']),
'cats yr6 mean':lambda m:st.mean(s['cats'] for s in m['seas'][-4:]),
'cats end':lambda m:m['seas'][-1]['cats']}
lands=sorted({k[0] for k in A})
for n,f in M.items():
  for l in [None]+lands:
    ks=[k for k in A if l in(None,k[0])]
    try: a=[f(A[k]) for k in ks];b=[f(B[k]) for k in ks]
    except KeyError as e: print(n,'missing',e);break
    d=[y-x for x,y in zip(a,b)]
    print(f"{n:20}{l or 'All':15}{st.mean(a):8.1f}{st.mean(b):8.1f}{st.mean(d):+8.2f} ± {st.stdev(d)/len(d)**.5:.2f}")
