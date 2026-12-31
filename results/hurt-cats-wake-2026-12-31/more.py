import json,sys,math
L=lambda p:{(r['land'],r['seed']):r for r in map(json.loads,open(p))}
A,B=L(sys.argv[1]),L(sys.argv[2])
def d(r,k): return r['years'][-1]['deaths'].get(k,0)
def ex(t): return sum(v for k,v in t.items() if k not in('Adopted','Dispersed','Removed'))
M={'avg cats':lambda r:r['summary']['Cats, average over the run'],
'raccoon deaths':lambda r:d(r,'Killed by a raccoon'),'dog deaths':lambda r:d(r,'Killed by a dog'),'fight injury':lambda r:d(r,'Fight injury'),
'adult deaths/100 adult-yr':lambda r:100*ex(r['years'][-1]['adD'])/(r['years'][-1]['adT']/48000),
'kitten deaths/100 born':lambda r:100*ex(r['years'][-1]['kD'])/r['years'][-1]['births'],
'starved':lambda r:d(r,'Starved'),'litters':lambda r:r['years'][-1].get('litters',0),
'vet/100ay':lambda r:100*(r['years'][-1].get('vetTrips') or 0)/(r['years'][-1]['adT']/48000)}
def pr(n,f,ks):
    a=[f(A[k]) for k in ks];b=[f(B[k]) for k in ks];x=[q-p for p,q in zip(a,b)];n_=len(x);m=sum(x)/n_
    print(f"{n:28} {sum(a)/n_:8.2f} {sum(b)/n_:8.2f} {m:+7.2f} ± {math.sqrt(sum((q-m)**2 for q in x)/(n_-1)/n_):.2f}")
ks=sorted(A)
for n,f in M.items(): pr(n,f,ks)
for l in sorted({k[0] for k in ks}): pr(l,M['avg cats'],[k for k in ks if k[0]==l])
