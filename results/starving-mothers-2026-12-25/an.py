"""python3 an.py base.jsonl [variant.jsonl ...]: tables for the first file, then each variant against it, paired by map."""
import json,sys,math,collections as C
rd=lambda p:{(r['land'],r['seed']):r for r in map(json.loads,open(p))}
def ms(x):
    m=sum(x)/len(x); return m,(math.sqrt(sum((v-m)**2 for v in x)/(len(x)-1)/len(x)) if len(x)>1 else 0)
B=rd(sys.argv[1]); R=list(B.values()); Y=R[0]['Y']
EX={'Dispersed','Adopted','Removed'}
G=['male','no litter','pregnant','kittens in nest','kittens weaning','just after a litter','neutered female']
print(len(R),'maps')
tot=sum(q['n'] for r in R for q in r['groups'].values())
D=[d for r in R for d in r['deaths']]
print('%-20s %6s %7s %7s %7s %7s %7s %7s %8s %6s'%('state','%time','starve*','%starv','reserve','%<70%','Edelta','in','out','nurse'))
for g in G:
    q=[r['groups'][g] for r in R if g in r['groups']]; n=sum(x['n'] for x in q)
    if not n: continue
    s=lambda k:sum(x[k] for x in q)/n
    io=lambda k:sum(sum(x[k].values()) for x in q)/n
    dd=[d for d in D if d['g']==g]
    print('%-20s %6.1f %7.1f %7.1f %7.2f %7.1f %+7.4f %7.1f %7.1f %7.1f'%(g,100*n/tot,100*len(dd)/(n/Y),100*len(dd)/len(D),s('bc'),100*s('lt70'),s('db'),io('in'),io('out'),sum(x['out'].get('nursing',0) for x in q)/n))
print('* starvation deaths per 100 cat-years spent in that state; reserve = mean body reserve (max 1); Edelta = change in reserve per day')
fem=[d for d in D if d['fem'] and not d['neut']]
print('\nstarved intact females',len(fem),'of',len(D)); 
print('state when reserves last fell below 90%',{k:round(100*v/len(fem)) for k,v in C.Counter(d.get('start') for d in fem).most_common()})
print('state at death',{k:round(100*v/len(fem)) for k,v in C.Counter(d['g'] for d in fem).most_common()})
dr=C.Counter()
for d in fem:
    t=sum(d['drop'].values()) or 1
    for k,v in d['drop'].items(): dr[k]+=v/t
print('reserve lost, by state (average share)',{k:round(100*v/len(fem)) for k,v in dr.most_common()})
L=sorted(d['day']-(d.get('startDay') or d['day']) for d in fem); print('days from <90% to death, median',L[len(L)//2],'; never had a litter/pregnancy %',round(100*sum(d['lits']==0 for d in fem)/len(fem)), '; FeLV %',round(100*sum(d['felv'] for d in fem)/len(fem)))
for g in ['no litter','pregnant','kittens in nest','kittens weaning','just after a litter']:
    n=sum(r['groups'][g]['n'] for r in R); print('\n'+g)
    for k in ['in','out','t']:
        t=C.Counter()
        for r in R:
            for a,b in r['groups'][g][k].items(): t[a]+=b
        print('  ',k,{a:round((24 if k=='t' else 1)*b/n,1) for a,b in t.most_common(11)})
def m(r):
    a,b=r['k0'],r['k1']; ay=(b['adT']-a['adT'])/r['DAY']/Y; h=100/ay
    dd=lambda t,f:sum(v-a[t].get(k,0) for k,v in b[t].items() if f(k))
    f=sum(q['n'] for g,q in r['groups'].items() if g!='male')/Y
    br=b['births']-a['births']; yrs=r['years']-2
    return {'adults':r['adults'],'died /100 ay':h*dd('adD',lambda k:k not in EX),'starved /100 ay':h*dd('adD',lambda k:k=='Starved'),'illness /100 ay':h*dd('adD',lambda k:k in('Disease','Cat flu','FeLV')),'left /100 ay':h*dd('adD',lambda k:k=='Dispersed'),
     'female starved /100':100*sum(d['fem'] for d in r['deaths'])/f,'male starved /100':100*sum(1-d['fem'] for d in r['deaths'])/(r['groups']['male']['n']/Y),
     'births a year':br/yrs,'litters a year':(b['litters']-a['litters'])/yrs,'litters /intact fem-yr':(b['litters']-a['litters'])/(sum(q['n'] for g,q in r['groups'].items() if g not in('male','neutered female'))/Y),
     'kittens died /100 born':100*dd('kD',lambda k:k not in EX)/br,'kittens starved /100 born':100*dd('kD',lambda k:k=='Starved')/br}
print('\nbase'); 
for k in m(R[0]): print('  %-26s %7.1f +/- %.1f'%((k,)+ms([m(r)[k] for r in R])))
for p in sys.argv[2:]:
    V=rd(p); ks=[k for k in B if k in V]; print('\n'+p.split('/')[-1],len(ks),'pairs')
    for k in m(R[0]):
        a=[m(B[x])[k] for x in ks]; b=[m(V[x])[k] for x in ks]; d=ms([y-x for x,y in zip(a,b)])
        print('  %-26s %7.1f -> %7.1f  %+7.1f +/- %.1f%s'%(k,ms(a)[0],ms(b)[0],*d,' *' if d[1] and abs(d[0])>=2*d[1] else ''))
