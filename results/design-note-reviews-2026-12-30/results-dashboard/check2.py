import json,gzip,statistics as st,os
def L(p):
    o=gzip.open if p.endswith('gz') else open
    return [json.loads(l) for l in o(p,'rt') if l.strip()]
a=L('results/feeding-by-colony-size-2026-12-24/default-after.jsonl'); b=L('results/default-2026-12-24/runs.jsonl')
print(sorted(a[0]['years'][0])); print({k:v for k,v in a[0]['years'][3].items() if k in('mice','rats','day','tick')}); print(a[0]['seas'][0], list(a[0]['summary']))
B={(x['land'],x['seed']):x for x in b}; bad=0
for x in a:
    y=B[x['land'],x['seed']]
    if x['summary']!=y['summary'] or any(x['years'][i]!=y['years'][i] for i in range(6)) or any(q[k]!=r[k] for q,r in zip(x['seas'],y['seas']) for k in q): bad+=1
print('maps differing old/new batch tool',bad)
print('yearly mice==seas mice', all(x['years'][i].get('mice')==B[x['land'],x['seed']]['seas'][4*i+4]['mice'] for x in a for i in range(6)))
for p in ['default-2026-12-24/runs.jsonl','default-100-maps-2026-12-24/runs.jsonl.gz','default-200-maps-2026-12-25/runs.jsonl.gz','default-200-maps-2026-12-27/runs.jsonl.gz','default-200-maps-2026-12-28/runs.jsonl.gz','default-200-maps-2026-12-29/runs.jsonl.gz','default-200-maps-2026-12-30/runs.jsonl.gz']:
    miss=[]
    for m in L('results/'+p):
        e=m['years'][-1]; s=m['seas'][-1]
        exp=m['seas'][0]['cats']+e['births']+sum(e['arrived'])+e['petsIn']-sum(e['adD'].values())-sum(e['kD'].values())
        d=exp-s['cats']-(s['atClinic'] or 0) if s.get('atClinic') is not None else None
        if d: miss.append((m['land'],m['seed'],d))
    print(p,'unbalanced:',miss)
