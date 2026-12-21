import json,math
def load(f):
    return {(d['land'],d['seed']):d for d in map(json.loads,open(f))}
A=load('results/cat-flu-length-2026-12-21/before.jsonl');B=load('results/cat-flu-length-2026-12-21/after.jsonl')
def stat(name,fn):
    ds=[];a=[];b=[]
    for k in A:
        x,y=fn(A[k]),fn(B[k]);a.append(x);b.append(y);ds.append(y-x)
    n=len(ds);m=sum(ds)/n;se=math.sqrt(sum((d-m)**2 for d in ds)/(n-1)/n)
    print(f"{name:40s} {sum(a)/n:9.1f} {sum(b)/n:9.1f} {m:+9.2f} ± {se:.2f}")
last=lambda d:d['years'][-1]
stat('cat flu cases (6 yr)',lambda d:last(d).get('uriCases',0))
stat('cat flu deaths, all',lambda d:last(d)['deaths'].get('Cat flu',0))
stat('cat flu deaths, kittens',lambda d:last(d)['kD'].get('Cat flu',0))
stat('cat flu deaths, adults',lambda d:last(d)['adD'].get('Cat flu',0))
stat('Disease deaths',lambda d:last(d)['deaths'].get('Disease',0))
stat('FeLV deaths',lambda d:last(d)['deaths'].get('FeLV',0))
stat('births',lambda d:last(d)['births'])
stat('starved',lambda d:last(d)['deaths'].get('Starved',0))
stat('FeLV infections',lambda d:last(d).get('felvCases',0))
