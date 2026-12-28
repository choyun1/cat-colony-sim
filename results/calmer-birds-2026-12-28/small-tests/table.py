# usage: python3 table.py <folder> name...   paired by map against "now"
import json,sys,statistics as s
F=sys.argv[1]
def read(n): return {(d['land'],d['seed']):d for d in map(json.loads,open(f'{F}/{n}.jsonl'))}
M={'birds/cat-yr':lambda d:d['kills']['bird']/d['adultDays']*365,'birds/map-yr':lambda d:d['kills']['bird']/d['days']*40,
'mice/cat-yr':lambda d:d['kills']['mouse']/d['adultDays']*365,'adults':lambda d:d['adultDays']/d['days'],'energy':lambda d:d['meanEnergy'],
'under35 %':lambda d:100*(d['under10']+d['from10to35']),'hunting %':lambda d:100*d['hunting'],'birds arriving/yr':lambda d:d['birds']/d['days']*40,
'never sensed %':lambda d:100*d['stage'].get('0 never sensed',0)/d['birds'],'sensed, not by hungry %':lambda d:100*d['stage'].get('1 sensed',0)/d['birds'],
'hungry sensed, not chosen %':lambda d:100*d['stage'].get('2 sensed by a hungry cat',0)/d['birds'],'chosen, no pounce %':lambda d:100*d['stage'].get('3 chosen',0)/d['birds'],
'pounced %':lambda d:100*(d['stage'].get('4 pounced on',0)+d['stage'].get('5 caught',0))/d['birds'],'caught %':lambda d:100*d['stage'].get('5 caught',0)/d['birds'],
'scared off map %':lambda d:100*d['end'].get('scared by another cat',0)/d['birds'],'left alone %':lambda d:100*d['end'].get('left by itself',0)/d['birds']}
now=read('now')
def se(v): return s.stdev(v)/len(v)**.5
for n in sys.argv[2:]:
    a=read(n);k=[x for x in now if x in a];print(f'\n== {n} ({len(k)} maps)')
    for m,f in M.items():
        d=[f(a[x])-f(now[x]) for x in k];print(f'  {m:30s}{s.mean(f(a[x]) for x in k):8.1f}  vs now {s.mean(d):+.1f} +- {se(d):.1f}')
    print('   birds/cat by land:',', '.join('%s %.1f'%(L,s.mean(M['birds/cat-yr'](a[x]) for x in k if x[0]==L)) for L in sorted({x[0] for x in k})))
    print('   mice/cat by land:',', '.join('%s %.0f'%(L,s.mean(M['mice/cat-yr'](a[x]) for x in k if x[0]==L)) for L in sorted({x[0] for x in k})))
