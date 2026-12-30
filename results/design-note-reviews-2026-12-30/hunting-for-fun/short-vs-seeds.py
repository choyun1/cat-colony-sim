exec(open('scratch/check.py').read().split("print('low-urge1")[0])
b=rd('results/four-bowls-industrial-2026-12-29/default-after.jsonl.gz',T+'more-maps-before.jsonl.gz')
def r(d,y,q):y=d['years'][y-1];return sum(y['kills'][i] for i in q)/(y['adT']/1200)*365
for L in('Farmstead','Suburban edge','Industrial lot','Old city','all'):
  for nm,lo,hi in(('trial seeds 1001-4',1001,1004),('1005-8',1005,1008),('1001-1024',1001,1024)):
    K=[x for x in b if(L in(x[0],'all'))and lo<=x[1]<=hi]
    print(L,nm,*['y%d birds %.1f mam %.0f;'%(y,st.mean(r(b[x],y,['bird']) for x in K),st.mean(r(b[x],y,['mouse','rat','rabbit']) for x in K)) for y in(2,6)])
print('identical base/four-bowl y2:',all(b[x]['years'][1]['kills']==A['base'][x]['years'][-1]['kills'] for x in A['base']))
