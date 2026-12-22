import json,sys,math
f,a,b=sys.argv[1:4];thr=float(sys.argv[4]) if len(sys.argv)>4 else 2
R={}
for l in open(f):
    r=json.loads(l);days=r['years']*40;x=r['acc'];n=x['adT'];o={'cats':x['catT']/(60*days),'adults':n/(60*days),'secs':r['secs'],'end':r['end']}
    for k,v in x.items():
        if k[:2] in('x_','g_'):o[k]=v/n
        elif k[:2]=='m_':o[k]=v/(60*days)
        elif k=='dist60':o[k]=v/n*60
        rr=x['r_rounds'];o.update(round_len=(x['r_wait']+x['r_walk'])/rr,round_wait=x['r_wait']/rr,round_walk=x['r_walk']/rr,walk_px=x['r_px']/rr,trust_day=x['r_trust']/days,seen80=x['r_seen80']/rr,seen250=x['r_seen250']/rr,treats_out=x.get('r_out',0)/rr,rounds=rr/days,median_len=sorted(x['durs'])[len(x['durs'])//2],p90_len=sorted(x['durs'])[len(x['durs'])*9//10])
    for k,v in r['cnt'].items():o[k]=v/days
    R[r['v'],r['land'],r['seed']]=o
keys=sorted({k for o in R.values() for k in o});ms=[k[1:] for k in R if k[0]==a and (b,)+k[1:] in R]
print(len(ms),'pairs')
for k in keys:
    A=[R[(a,)+m].get(k,0) for m in ms];B=[R[(b,)+m].get(k,0) for m in ms];d=[y-x for x,y in zip(A,B)];n=len(d);m=sum(d)/n;se=math.sqrt(sum((x-m)**2 for x in d)/(n-1)/n)
    z=m/se if se else 0
    if abs(z)>=thr or k in('cats','secs','dist60','c_births') : print(f'{k:22}{sum(A)/n:12.4f}{sum(B)/n:12.4f}  x{(sum(B)/sum(A) if sum(A) else 0):5.2f} diff {m:+.4f} ± {se:.4f} z {z:+.1f}')
