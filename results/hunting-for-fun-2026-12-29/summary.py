import gzip,json,sys,statistics as st
rd=lambda n:{(d['land'],d['seed']):d for d in map(json.loads,gzip.open(n+'.jsonl.gz','rt'))}
base=rd('base')
def K(*ks): return lambda d:sum(d['years'][-1].get(k,0) for k in ks)/(d['years'][-1]['adT']/1200)*365
kk=lambda *a:lambda d:sum(d['years'][-1]['kills'][k] for k in a)/(d['years'][-1]['adT']/1200)*365
M={'birds':kk('bird'),'mammals':kk('mouse','rat','rabbit'),'cats':lambda d:st.mean(s['cats'] for s in d['seas']),'fun birds':K('funBird'),'fun mam':K('funMam'),'fed birds':K('fedBird'),'fed mam':K('fedMam'),'tries/d':lambda d:K('funTries')(d)/365,'mice left':lambda d:st.mean(s['mice'] for s in d['seas'][1:])}
for n in sys.argv[1:]:
    a=rd(n);print('\n'+n,len(a))
    for L in('Farmstead','Suburban edge','Industrial lot','Old city','all'):
        k=[x for x in a if x in base and L in(x[0],'all')]
        if len(k)<2: continue
        o=[]
        for m,f in M.items():
            D=[f(a[x])-f(base[x]) for x in k];o.append('%s %.4g (%+.3g±%.2g)'%(m,st.mean(f(a[x]) for x in k),st.mean(D),st.stdev(D)/len(D)**.5))
        print('  %-14s'%L,', '.join(o))
