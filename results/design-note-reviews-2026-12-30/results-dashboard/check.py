import json,gzip,glob,sys,statistics as st
def L(p):
    o=gzip.open if p.endswith('gz') else open
    return [json.loads(l) for l in o(p,'rt') if l.strip()]
for p in sorted(glob.glob('results/feeding-by-colony-size-2026-12-24/*jsonl*')+glob.glob('results/default-*/*jsonl*')):
    m=L(p); n=sum(x['years_run'] for x in m)
    print('\n',p,len(m),m[0]['years_run'],'sec/map-yr %.2f'%(sum(x['secs'] for x in m)/n),'hours/4 %.2f'%(sum(x['secs'] for x in m)/4/3600))
    for l in ['Farmstead','Suburban edge','Industrial lot','Old city']:
        g=[x for x in m if x['land']==l]
        s=lambda f:st.stdev([f(x) for x in g])
        a=s(lambda x:st.mean(q['cats'] for q in x['seas'][9:25])); a2=s(lambda x:st.mean(q['cats'] for q in x['seas'][8:25])); a3=s(lambda x:st.mean(q['cats'] for q in x['seas'][12:25]))
        e=[x['seas'][-1]['cats'] for x in g]
        print('  %-15s n=%d sd yr3-6 %.1f/%.1f/%.1f  end mean %.1f sd %.1f se %.1f med %.0f'%(l,len(g),a,a2,a3,st.mean(e),st.stdev(e),st.stdev(e)/len(e)**.5,st.median(e)))
