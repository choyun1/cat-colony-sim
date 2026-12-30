# usage: python3 levels.py before.jsonl after.jsonl : by-band shares, paired by map
import json,sys,statistics as st
rd=lambda n:{(d['land'],d['seed']):d for d in map(json.loads,open(n))}
A,B=map(rd,sys.argv[1:3]);K=sorted(A)
def ms(D): return '%.3f ± %.3f'%(st.mean(D),st.stdev(D)/len(D)**.5)
for t,X in(('before',A),('after',B)):
    p=[sum(d['levels'][i][0] for d in X.values()) for i in range(5)]
    print(t,'pooled share>=50 %.2f'%(100*sum(p[3:])/sum(p)),'map mean',ms([100*sum(x[0] for x in d['levels'][3:])/sum(x[0] for x in d['levels']) for d in X.values()]))
    h=sum(d['beh'][-1]['hide'] for d in X.values());hid=sum(d['beh'][-1]['hidden'] for d in X.values());n=sum(d['beh'][-1]['n'] for d in X.values())
    print('  % time with goal hide',100*h/n,' resting out of sight % time',100*hid/n,' asleep map mean',ms([100*d['beh'][-1]['asleep']/d['beh'][-1]['n'] for d in X.values()]))
f=lambda k,q:lambda d:100*d['beh'][-1][k]/d['beh'][-1][q]
for k in('asleep','rest','hide','perch','food','thin','E15'): print('diff %',k,ms([f(k,'n')(B[x])-f(k,'n')(A[x]) for x in K]))
for i,g in enumerate(('<20','20-35','35-50','50-70','70+')):
    for n,h in(('play%',lambda a:100*a[3]/a[0]),('hidden%rest',lambda a:100*a[2]/a[1]),('E',lambda a:a[4]/a[0]),('flu/100 samples',lambda a:100*a[7]/a[6])):
        D=[h(B[k]['levels'][i])-h(A[k]['levels'][i]) for k in K if A[k]['levels'][i][1] and B[k]['levels'][i][1] and A[k]['levels'][i][6] and B[k]['levels'][i][6]]
        print(g,n,ms(D),len(D))
