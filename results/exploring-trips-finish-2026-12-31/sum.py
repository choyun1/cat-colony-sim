import json,sys,collections
for f in sys.argv[1:]:
    R=[json.loads(l) for l in open(f)];n=len(R);Y=R[0]['years_run']
    t=collections.Counter()
    for r in R:
        y=r['years'][-1]
        t['explores']+=y.get('explores',0); t['adyr']+=y['adT']/(48000 if '600' not in f else 24000)
        for g in('exWhy','exT','exNext'):
            for k,v in y.get(g,{}).items(): t[g+'.'+k]+=v
    per=lambda k: round(t[k]/n/Y,1)
    print(f,n,'maps',Y,'yr | per map-yr:',per('explores'),'| per adult-yr',round(t['explores']/t['adyr'],1))
    print('   why',{k[6:]:per(k) for k in sorted(t) if k.startswith('exWhy')})
    T=max(1,t['exT.trips']); print('   trip: ticks',round(t['exT.ticks']/T),'px',round(t['exT.px']/T),'arrive%',round(100*t['exT.arrived']/T),'<=30ticks%',round(100*t['exT.under30']/T),'| meanE',round(t['exT.Esum']/max(1,t['exT.adults']),1),'share E15-50',round(t['exT.lowE']/max(1,t['exT.adults']),3),'next',{k[7:]:round(v/T,2) for k,v in t.most_common() if k.startswith('exNext') and v/T>.03})
