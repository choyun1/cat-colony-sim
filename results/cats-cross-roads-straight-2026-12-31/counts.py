# Counts from two batches unpacked beside this file as before.jsonl and after.jsonl.
import json,statistics as st
L=lambda f:{(d['land'],d['seed']):d['years'][-1] for d in map(json.loads,open(f))}
b,a=L('./before.jsonl'),L('./after.jsonl')
q=lambda k:(lambda y:(y.get(k) or 0) if isinstance(y.get(k) or 0,(int,float)) else 0)
F={k:q(k) for k in('waterGiveUps','rescues','leftN','starveEp','carInjured','cross','near','dispersed','births','kills','litters','shyDrinkN')}
F['adult car']=lambda y:y['adD'].get('Hit by car',0);F['kit car']=lambda y:y['kD'].get('Hit by car',0)
F['adult starved']=lambda y:y['adD'].get('Starved',0);F['kit starved']=lambda y:y['kD'].get('Starved',0)
F['adult-yrs']=lambda y:y['adT']/48000*1 if isinstance(y['adT'],(int,float)) else 0
for land in ('all','Farmstead','Suburban edge','Industrial lot','Old city'):
    K=[k for k in a if land in('all',k[0])]
    print(land,len(K))
    for n,f in F.items():
        d=[f(a[k])-f(b[k]) for k in K]
        print('  ',n.ljust(14),round(st.mean(f(b[k]) for k in K),1),round(st.mean(f(a[k]) for k in K),1),f'{st.mean(d):+.1f} ± {st.stdev(d)/len(d)**.5:.1f}')
