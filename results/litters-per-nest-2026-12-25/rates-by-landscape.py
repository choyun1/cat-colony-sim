# usage: python3 rates.py before.jsonl after.jsonl (both unzipped)
import json,sys,statistics as st
L=lambda f:{(m['land'],m['seed']):m for m in map(json.loads,open(f))}
A,B=L(sys.argv[1]),L(sys.argv[2]);AY=48000
y=lambda m:m['years'][-1];ay=lambda m:y(m)['adT']/AY
EXIT=('Adopted','Dispersed','Removed')
ad=lambda *k:lambda m:100*sum(y(m)['adD'].get(x,0) for x in k)/ay(m)
kd=lambda *k:lambda m:100*sum(y(m)['kD'].get(x,0) for x in k)/y(m)['births']
M={'adult-years per map':ay,
'adult deaths /100 adult-yr':lambda m:100*sum(v for k,v in y(m)['adD'].items() if k not in EXIT)/ay(m),
'adults starved /100 adult-yr':ad('Starved'),'adults ill /100 adult-yr':ad('Disease','Cat flu','FeLV','FIV'),'adults left /100 adult-yr':ad('Dispersed'),
'kittens starved /100 born':kd('Starved'),'kittens ill /100 born':kd('Disease','Cat flu','FeLV','FIV'),'kittens killed by predators /100 born':kd('Taken by a fox','Coyote','Taken by a hawk or owl','Killed by a raccoon','Killed by a dog'),
'kittens killed by toms /100 born':kd('Killed by a tom'),'kittens killed by rats /100 born':kd('Killed by a rat'),
'FeLV cases /adult-yr':lambda m:y(m).get('felvCases',0)/ay(m),'flu cases /adult-yr':lambda m:y(m).get('uriCases',0)/ay(m),
'milk to other litters /litter':lambda m:y(m).get('communal',0)/y(m)['litters'],
'nest moves /litter':lambda m:y(m)['nestMoves']/y(m)['litters'],'litters':lambda m:y(m)['litters'],
'cats end':lambda m:m['seas'][-1]['cats'],'cats mean':lambda m:st.mean(s['cats'] for s in m['seas'])}
for n,f in M.items():
  for l in [None]+sorted({k[0] for k in A}):
    ks=[k for k in A if l in(None,k[0])];a=[f(A[k]) for k in ks];b=[f(B[k]) for k in ks];d=[q-p for p,q in zip(a,b)]
    print(f"{n:40}{l or 'All':15}{st.mean(a):8.2f}{st.mean(b):8.2f}{st.mean(d):+8.2f} ± {st.stdev(d)/len(d)**.5:.2f}")
