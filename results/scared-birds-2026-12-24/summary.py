import json,sys
R=[json.loads(l) for l in open(sys.argv[1])]
def add(o,p):
    for k,v in p.items(): o[k]=o.get(k,0)+v
for L in ['Farmstead','Suburban edge','Industrial lot','Old city','all']:
    g=[d for d in R if L in('all',d['land'])];n=sum(d['birds'] for d in g);print('\n'+L,'birds',n,'per cat-year %.1f'%(sum(d['kills']['bird'] for d in g)/sum(d['adultDays'] for d in g)*365),'mice per cat-year %.0f'%(sum(d['kills']['mouse'] for d in g)/sum(d['adultDays'] for d in g)*365),'birds present %.1f'%(sum(d['birdsPresent'] for d in g)/len(g)))
    for f in('end','stage','scare','instead'):
        o={}
        for d in g: add(o,d[f])
        t=sum(o.values());print(' ',f,', '.join('%s %.1f%%'%(k,100*v/t) for k,v in sorted(o.items(),key=lambda x:-x[1])[:10]))
    p=sum(d['pounces'] for d in g);print('  pounces',p,'caught',sum(d['kills']['bird'] for d in g),'mean chance %.2f'%(sum(d['pounces']*(d['meanChance'] or 0) for d in g)/max(p,1)))
    if L=='all':
        for d in g: print('   ',d['land'],d['seed'],'scared by other %.2f'%(d['end']['scared by another cat']/d['birds']),'killed',d['kills']['bird'],'gone',d['birdsGone'],'cats',d['cats'])
