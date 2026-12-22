# usage: python3 leaving.py before.jsonl after.jsonl
# paired by map (after - before, mean +- SE): adults that left ("Dispersed"), and those that left for reasons other than
# hunger or harassment (dispersed - emig), new toms, and tom fights, over the whole run, per 100 adult-years
import json, sys, statistics as st
A, B = [{(r['land'], r['seed']): r['years'][-1] for r in map(json.loads, open(f))} for f in sys.argv[1:3]]
YEAR = 24000
ay = lambda y: y['adT'] / YEAR / 100
M = {
    'left, all': lambda y: y['adD'].get('Dispersed', 0) / ay(y),
    'left, coming of age': lambda y: ((y.get('dispersed') or 0) - (y.get('emig') or 0)) / ay(y),
    'replacement toms': lambda y: (y.get('tomsIn') or 0) / ay(y),
    'fights over queens': lambda y: (y.get('tomFights') or 0) / ay(y),
    'adult deaths in fights': lambda y: y['adD'].get('Fight injury', 0) / ay(y),
}
for land in [None] + sorted({k[0] for k in A}):
    ks = [k for k in A if land in (None, k[0])]
    print(land or 'all', len(ks))
    for n, f in M.items():
        a, b = [f(A[k]) for k in ks], [f(B[k]) for k in ks]
        d = [y - x for x, y in zip(a, b)]
        print(f'  {n:24s} {st.mean(a):8.2f} -> {st.mean(b):8.2f}  {st.mean(d):+.2f} +- {st.stdev(d)/len(d)**.5:.2f}')
