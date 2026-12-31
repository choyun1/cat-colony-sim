import json,math,sys
L=lambda p:{(r['land'],r['seed']):r for r in map(json.loads,open(p))}
A,B=L(sys.argv[1]),L(sys.argv[2]); OUT=('Adopted','Dispersed','Removed')
def rate(r,lo,hi,c=None):
    y=r['years'];g=lambda k:(lambda e,s:{q:e.get(q,0)-s.get(q,0) for q in e})(y[hi-1][k],y[lo-1][k] if lo else {})
    d=g('adD');t=y[hi-1]['adT']-(y[lo-1]['adT'] if lo else 0)
    n=sum(v for k,v in d.items() if (k==c if c else k not in OUT))
    return 100*n/(t/48000) if t else 0
def pr(n,f):
    x=[(f(A[k]),f(B[k])) for k in A if k in B];d=[b-a for a,b in x];m=sum(d)/len(d)
    print(f"{n:26}{sum(a for a,_ in x)/len(x):8.2f}{sum(b for _,b in x)/len(x):8.2f}{m:+8.2f} ± {math.sqrt(sum((q-m)**2 for q in d)/(len(d)-1)/len(d)):.2f}")
Y=len(next(iter(A.values()))['years'])
pr('all',lambda r:rate(r,0,Y))
for i in range(Y): pr(f'year {i+1}',lambda r:rate(r,i,i+1))
for c in sorted({k for T in(A,B) for r in T.values() for k in r['years'][-1]['adD']}): pr(c,lambda r:rate(r,0,Y,c))
print('pooled',[round(100*sum(sum(v for k,v in r['years'][-1]['adD'].items() if k not in OUT) for r in T.values())/(sum(r['years'][-1]['adT'] for r in T.values())/48000),2) for T in(A,B)])
