import json,sys,statistics as st
def load(f): return {(r['land'],r['seed']):r for r in map(json.loads,open(f))}
fs=sys.argv[1:];D=[load(f) for f in fs];ks=set(D[0]);[ks.intersection_update(d) for d in D]
EX=('Adopted','Dispersed','Removed')
def m(r,scale,yr):
    y=r['years'];o={};n=len(y);hi=y[min(yr,n)-1];Y=scale*600*40
    ay=hi['adT']/Y;qy=hi['queenT']/Y
    o['adult-years']=ay;o['queen-years share']=qy/ay;o['births/adult-yr']=hi['births']/ay
    for k,v in (hi.get('adD')or{}).items(): o['AD '+k+' /100ay']=100*v/ay
    for k,v in (hi.get('kD')or{}).items(): o['K '+k+' /100births']=100*v/hi['births']
    for k in('petsIn','immig','dumped','boxKits','kitAdopted','trapCaught','handNeut','vetTrips','trapsSet','moved','acRemoved'):
        if k in hi:o[k+'/yr']=hi[k]/min(yr,n)
    if isinstance(hi.get('neutered'),list):o['neutered/100ay']=100*sum(hi['neutered'])/ay
    if isinstance(hi.get('adopted'),list):o['adopted/yr']=sum(hi['adopted'])/min(yr,n)
    if isinstance(hi.get('kills'),dict):o['mammals/ay365']=(hi['kills']['mouse']+hi['kills']['rat']+hi['kills'].get('rabbit',0))/(ay*40)*365
    return o
yr=6
R=[]
for f,d in zip(fs,D):
    sc=1 if 'before' in f else 2  # ticks a day / 600
    ms=[m(d[k],sc,yr) for k in ks];R.append({q:sum(x.get(q,0) for x in ms)/len(ms) for q in set().union(*ms)})
print(len(ks))
for q in sorted(set().union(*R)): print(f'{q:42}'+''.join(f'{r.get(q,0):10.2f}' for r in R))
