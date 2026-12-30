import json,math,statistics as st
R=json.load(open('/mnt/project-files/diagnostics/longer-days-2026-12-22/probe.json'))
k=lambda r:(r['land'],r['seed'])
A={k(r):r for r in R if r['day']==600};B={k(r):r for r in R if r['day']==1200}
print(len(A),len(B))
for f in ['catsMean','catsEnd','births','micePer365','pxPerAdultDay','movingShare','sleepShare','secs']:
  d=[B[m][f]-A[m][f] for m in A];print(f,st.mean(A[m][f] for m in A),st.mean(B[m][f] for m in A),'diff',st.mean(d),st.stdev(d)/len(d)**.5)
for n,X in(('600',A),('1200',B)):
  for g in('rounds','adopters'):
    v=[x[1] for r in X.values() for x in r[g]];print(n,g,len(v),st.median(v),'map-median',st.median(st.median([x[1] for x in r[g]]) for r in X.values() if r[g]))
for m in A: print(m,A[m]['micePer365'],B[m]['micePer365'],A[m]['catsMean'],B[m]['catsMean'])
