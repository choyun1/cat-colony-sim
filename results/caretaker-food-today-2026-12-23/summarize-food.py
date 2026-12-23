# usage: python3 summarize-food.py <out.jsonl of measure-food.mjs>
import json,sys
R=[json.loads(l) for l in open(sys.argv[1])]
print(len(R),'maps, food',R[0]['food'],'share',R[0]['share'],'st',R[0]['st'])
def row(name,ds):
    n=len(ds)
    if not n:return
    N=sum(d['n'] for d in ds)/n;s=lambda k:sum(d[k] for d in ds)/n
    fed=[d for d in ds if d['before'] is not None]
    eat=s('add')-s('raid')-s('rats')-s('spoil')-s('d')
    lb=sum(d['before'] for d in fed)/max(1,len(fed))
    print(f"{name:26s} days {n:4d} cats {N:5.1f} bowls {s('bowls'):.1f} fed days {len(fed)/n:.2f} put out/day {s('add'):6.0f} per cat {s('add')/N:5.1f} | raiders {s('raid'):4.0f} rats {s('rats'):4.0f} rain {s('spoil'):4.0f} cats ate {eat:5.0f} = {eat/N:4.1f}/cat | left before refill {lb:5.0f} | bowls empty {100*s('empty'):4.1f}% of time | thin {100*s('thin')/N:4.1f}%")
for l in ['Farmstead','Suburban edge','Industrial lot','Old city']:
    ds=[d for r in R if r['land']==l for d in r['days']]
    row(l,ds)
    for q,nm in enumerate(['spring','summer','fall','winter']): row('   '+nm,[d for d in ds if d['seas']==q])
print()
al=[d for r in R for d in r['days']]
for lo,hi in((0,30),(30,45),(45,60),(60,80),(80,110),(110,300)): row(f'{lo}-{hi-1} cats',[d for d in al if lo<=d['n']<hi])
for l in ['Farmstead','Suburban edge','Industrial lot','Old city']:
    for r in R:
        if r['land']==l: print(l,r['seed'],'gen',r['days'][0]['gen'],'->',r['days'][-1]['gen'],'cats',[r['days'][i]['n'] for i in(0,39,79,119)],'starved',r['days'][-1]['starved'],'left',r['days'][-1]['disp'])
