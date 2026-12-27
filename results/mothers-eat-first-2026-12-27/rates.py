"""python3 rates.py before.jsonl after.jsonl: rates over the whole run, by landscape; paired by map, mean +/- standard error."""
import json,sys,math
rd=lambda p:{(r['land'],r['seed']):r for r in map(json.loads,open(p))}
A,B=rd(sys.argv[1]),rd(sys.argv[2]); EX={'Dispersed','Adopted','Removed'}
def m(r):
    y=r['years'][-1]; ay=y['adT']/1200/40; s=lambda t,f:sum(v for k,v in y[t].items() if f(k)); born=max(1,y['births'])
    return {'cats, average':r['summary']['Average cats'] if 'Average cats' in r['summary'] else sum(x['cats'] for x in r['seas'])/len(r['seas']),
     'cats, at the end':r['seas'][-1]['cats'],'adults, average':ay/len(r['years']),
     'adults starved /100':100*s('adD',lambda k:k=='Starved')/ay,'adult deaths /100':100*s('adD',lambda k:k not in EX)/ay,'adults left /100':100*s('adD',lambda k:k=='Dispersed')/ay,
     'born':born,'kitten deaths /100 born':100*s('kD',lambda k:k not in EX)/born,'kittens starved /100 born':100*s('kD',lambda k:k=='Starved')/born,
     'thin share of adults %':100*sum(x['thin'] for x in r['seas'])/max(1,sum(x['adults'] for x in r['seas']))}
for land in ['ALL']+sorted({k[0] for k in A}):
    ks=[k for k in A if k in B and land in('ALL',k[0])]; print('\n%s, %d pairs'%(land,len(ks)))
    for q in m(A[ks[0]]):
        a=[m(A[k])[q] for k in ks]; b=[m(B[k])[q] for k in ks]; d=[y-x for x,y in zip(a,b)]; n=len(d); M=sum(d)/n; se=math.sqrt(sum((x-M)**2 for x in d)/(n-1)/n)
        print('  %-26s %7.1f -> %7.1f  %+6.1f +/- %.1f%s'%(q,sum(a)/n,sum(b)/n,M,se,' *' if se and abs(M)>=2*se else ''))
