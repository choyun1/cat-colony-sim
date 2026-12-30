import json,statistics as st,sys
R=[json.loads(l) for l in open(sys.argv[1])]
for v in dict.fromkeys(r['v'] for r in R):
  for L in [None]+sorted({r['land'] for r in R}):
    x=[r for r in R if r['v']==v and L in(None,r['land'])]; kd=sum(r['kitDays'] for r in x); w=[h for r in x for h,_ in r['weaned']]
    print(v,L,'checks/100 kitten-days',{k:round(100*sum(r['con'][k] for r in x)/kd,1) for k in x[0]['con']},'weaned',len(w),'mean hc %.1f'%st.mean(w),'mean boost %.3f'%st.mean(.3*min(1,h/40) for h in w),'share>=7 %.2f'%st.mean(h>=7 for h in w),'soc/100born %.1f'%(100*sum(r['soc'] for r in x)/sum(r['births'] for r in x)))
def per(r): return st.mean(.3*min(1,h/40) for h,_ in r['weaned']) if r['weaned'] else None
M={(r['v'],r['land'],r['seed']):r for r in R}
for v in('slow','fix'):
  for n,f in(('boost',per),('soc/100born',lambda r:100*r['soc']/r['births'])):
    d=[f(M[v,l,s])-f(M['main',l,s]) for (q,l,s) in M if q=='main' and f(M[v,l,s]) is not None and f(M['main',l,s]) is not None]
    print(v,'-main',n,'%.3f +- %.3f'%(st.mean(d),st.stdev(d)/len(d)**.5),len(d))
