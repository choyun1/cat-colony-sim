# usage: python3 compare-food.py <before.jsonl> <after.jsonl>, both from tools/batch.mjs run
import json,sys
from math import sqrt
from statistics import mean,stdev
EX={'Adopted','Dispersed','Removed'}
def load(f): return {(r['land'],r['seed']):r for r in map(json.loads,open(f))}
a,b=load(sys.argv[1]),load(sys.argv[2]);K=[k for k in a if k in b]
Y=lambda r:r['years'][-1]
ay=lambda r:Y(r)['adT']/48000   # ticks in a year at 1,200 a day x 40 days
late=lambda r:[s['cats'] for s in r['seas'][8:]]   # season ends from year 3 on
def worst(r):
    top=0;w=0
    for s in r['seas'][4:]:
        top=max(top,s['cats']);w=max(w,1-s['cats']/top if top else 0)
    return 100*w
M={'cats, average':lambda r:r['summary']['Cats, average over the run'],
'cats, years 3-6':lambda r:mean(late(r)),'cats, end':lambda r:r['summary']['Cats at the end'],
'cats, highest':lambda r:r['maxC'],'cats, lowest':lambda r:r['minC'],
'swing: SD/mean yr 3-6 %':lambda r:100*stdev(late(r))/mean(late(r)),'worst drop from peak %':worst,
'adult deaths/100ay':lambda r:100*sum(v for k,v in Y(r)['adD'].items() if k not in EX)/ay(r),
'  adults starved':lambda r:100*Y(r)['adD'].get('Starved',0)/ay(r),
'  adults ill':lambda r:100*sum(Y(r)['adD'].get(k,0) for k in('Disease','Cat flu','FeLV'))/ay(r),
'  left (exit)':lambda r:100*Y(r)['adD'].get('Dispersed',0)/ay(r),
'kittens born':lambda r:Y(r)['births'],
'kittens starved/100 born':lambda r:100*Y(r)['kD'].get('Starved',0)/max(1,Y(r)['births']),
'grew up share %':lambda r:100*r['summary']['Kittens surviving to adulthood'],
'eaten by raiders':lambda r:Y(r)['raided'],'eaten by rats':lambda r:Y(r).get('ratAte',0)}
for land in ['ALL']+sorted({k[0] for k in K}):
    ks=[k for k in K if land in('ALL',k[0])];print('\n',land,len(ks),'pairs')
    for m,f in M.items():
        x=[f(a[k]) for k in ks];y=[f(b[k]) for k in ks];d=[q-p for p,q in zip(x,y)];s=stdev(d)/sqrt(len(d))
        print(f"{m:26s} {mean(x):8.2f} {mean(y):8.2f} {mean(d):+8.2f} ± {s:.2f}{' *' if s and abs(mean(d))/s>=2 else ''}")
print('\nyear means');[print(y+1,round(mean(s['cats'] for k in K for s in a[k]['seas'][y*4:y*4+4]),1),round(mean(s['cats'] for k in K for s in b[k]['seas'][y*4:y*4+4]),1)) for y in range(6)]
print('\nmap by map (yr 3-6 mean)');[print(k,round(mean(late(a[k]))),round(mean(late(b[k])))) for k in K]
