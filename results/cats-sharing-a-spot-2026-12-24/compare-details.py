# usage (repo root): python3 results/cats-sharing-a-spot-2026-12-24/compare-details.py
import gzip,json,statistics as s
rd=lambda f:{(r['land'],r['seed']):r for r in map(json.loads,(gzip.open if f.endswith('gz') else open)(f,'rt'))}
A=rd('results/feeding-by-colony-size-2026-12-24/default-after.jsonl');B=rd('results/cats-sharing-a-spot-2026-12-24/default-after.jsonl.gz')
K=sorted(A)
y=lambda r,k:(r['years'][-1].get(k) or 0)
rate=lambda v,r:v/(r['years'][-1]['adT']/48000)*100
M={'adult-years':lambda r:r['years'][-1]['adT']/48000,'extinct':lambda r:float(r['extinct'] is not None),'lowest':lambda r:r['minC']}
for k in('uriCases','felvCases','coalWin','refuges','fights','contests','dispersed','catnaps','plays','alloGr','cross','nestMoves','spotsFull','perchWaits','soak'):M[k+' per adult-yr']=lambda r,k=k:y(r,k)/(r['years'][-1]['adT']/48000)
for t in('adD','kD'):
    ks={c for r in list(A.values())+list(B.values()) for c in r['years'][-1].get(t,{})}
    for c in sorted(ks):M[t+' '+c+' /100 ad-yr']=lambda r,t=t,c=c:rate(r['years'][-1].get(t,{}).get(c,0),r)
def p(n,a,b):
    d=[x-z for x,z in zip(b,a)];se=s.stdev(d)/len(d)**.5
    print('%-34s %9.3f %9.3f  %+8.3f ± %.3f %s'%(n,s.mean(a),s.mean(b),s.mean(d),se,'*' if se and abs(s.mean(d))>=2*se else ''))
for n,f in M.items():p(n,[f(A[k]) for k in K],[f(B[k]) for k in K])
g='Cats, average over the run'
for l in sorted({k[0] for k in K}):
    q=[k for k in K if k[0]==l]
    for m in(g,'Cats at the end'):p(l+' '+m[:15],[A[k]['summary'][m] for k in q],[B[k]['summary'][m] for k in q])
print([round(s.mean(r['years'][i]['adT']/48000 -(r['years'][i-1]['adT']/48000 if i else 0) for r in X.values()),1) for X in(A,B) for i in range(6)])
print('---')
for k in('emig','pushLeft','famLeft','pushMoves','homeMoves','cmpCrowd','adoptDeclined'):p(k+' /100 ad-yr',[rate(y(A[q],k),A[q]) for q in K],[rate(y(B[q],k),B[q]) for q in K])
for i in(2,5):p('adults present, year %d'%(i+1),*[[ (X[q]['years'][i]['adT']-X[q]['years'][i-1]['adT'])/48000 for q in K] for X in(A,B)])
