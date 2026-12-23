# usage: python3 compare-causes.py <a.jsonl> <b.jsonl>, both from record-illness.mjs
import json,sys
from math import sqrt
A=.45;EX={'Adopted','Dispersed','Removed'};ILL=['Disease','Cat flu','FeLV']
def load(f): return {(r['land'],r['seed']):r for r in map(json.loads,open(f))}
def ms(x):
    n=len(x);m=sum(x)/n;s=sqrt(sum((v-m)**2 for v in x)/(n-1)/n) if n>1 else float('nan');return f"{m:+8.2f} ± {s:.2f}{' *' if s>0 and abs(m)/s>=2 else ''}"
a,b=load(sys.argv[1]),load(sys.argv[2]);keys=[k for k in a if k in b]
def bouts(r): return sum(k['a']>=A for k in r['C'])/ay(r)
def ay(r): return sum(d['g'][2][0] for d in r['days'])/40 or 1e9
def adr(ks): return lambda r:100*sum(x['a']>=A and (x['why'] in ks) for x in r['D'])/ay(r)
def kd(ks): return lambda r:100*sum(x['a']<A and x['born'] and x['why'] in ks for x in r['D'])/max(1,r['births'])
allw=set(x['why'] for r in list(a.values())+list(b.values()) for x in r['D'])-EX
M={'cats, average':lambda r:sum(d['n'] for d in r['days'])/len(r['days']),'cats, end':lambda r:r['days'][-1]['n'],'cats, lowest':lambda r:min(d['n'] for d in r['days']),
'adults, average':lambda r:sum(d['g'][2][0] for d in r['days'])/len(r['days']),
'born':lambda r:r['births'],'flu bouts/adult-year':bouts,'grew up share':lambda r:r['summary']['Kittens surviving to adulthood'],
'adult deaths/100ay':adr(allw),'  illness':adr(ILL),'  Disease':adr(['Disease']),'  flu':adr(['Cat flu']),'  FeLV':adr(['FeLV']),'  starved':adr(['Starved']),'  car':adr(['Hit by car']),'  predators+dog':adr(['Coyote','Killed by a dog','Taken by a fox']),'  dispersed (exit)':adr(['Dispersed']),'  adopted (exit)':adr(['Adopted']),
'kitten deaths/100 born':kd(allw),'  k illness':kd(ILL),'  k flu':kd(['Cat flu']),'  k Disease':kd(['Disease']),'  k starved':kd(['Starved']),'  k predators':kd([w for w in allw if w.startswith('Taken') or w in('Coyote','Killed by a raccoon','Killed by a dog')]),
'arrivals':lambda r:r['days'][-1]['arr']+r['days'][-1]['pets'],'thin adults mean':lambda r:sum(d['g'][2][3] for d in r['days'])/40/ay(r)}
for land in ['ALL']+sorted({k[0] for k in keys}):
    ks=[k for k in keys if land in('ALL',k[0])];print('\n',land,len(ks),'pairs')
    for m,f in M.items():
        if land!='ALL' and m not in('cats, average','cats, end'):continue
        x=[f(a[k]) for k in ks];y=[f(b[k]) for k in ks]
        print(f"{m:24s} {sum(x)/len(x):7.2f} {sum(y)/len(y):7.2f} {ms([q-p for p,q in zip(x,y)])}")
