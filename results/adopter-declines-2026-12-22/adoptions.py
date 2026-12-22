# usage: python3 adoptions.py before.jsonl after.jsonl
# Adoptions over the whole run, paired by map (after - before, mean +- SE).
# "Share adopted" is docs/SOURCES.md's comparison with real programs:
# adoptions / (adoptions + adults that died or left another way), so kitten
# deaths are left out. It is given both over all maps added up and by map.
import json, sys, statistics as st
A, B = [{(r['land'], r['seed']): r['years'][-1] for r in map(json.loads, open(f))} for f in sys.argv[1:3]]
TYPES = ['Bully', 'Gremlin', 'Bold', 'Mellow', 'Loner', 'Hider']
kittens = lambda y: y['kD'].get('Adopted', 0)
adopted = lambda y: y['adD'].get('Adopted', 0) + kittens(y)
left = lambda y: sum(y['adD'].values()) + kittens(y)
ks = [k for k in A if k in B]
print(len(ks), 'maps')
def row(name, f):
    a, b = [f(A[k]) for k in ks], [f(B[k]) for k in ks]
    d = [y - x for x, y in zip(a, b)]
    print(f'{name:32s} {st.mean(a):8.2f} -> {st.mean(b):8.2f}  {st.mean(d):+.2f} +- {st.stdev(d)/len(d)**.5:.2f}')
row('adopted, all kinds', adopted)
row('  of them kittens', kittens)
for i, t in enumerate(TYPES): row('  ' + t, lambda y: y['adopted'][i])
row('adopted from traps (kittens)', lambda y: y.get('kitAdopted', 0))
row('rehomed by caretakers', lambda y: y.get('rehomed', 0))
row('adopters who decided against it', lambda y: y.get('adoptDeclined', 0))
row('share adopted by map, %', lambda y: 100 * adopted(y) / left(y))
row('kittens tamed by people', lambda y: y.get('socialized', 0))
for name, X in (('before', A), ('after', B)):
    n, d = sum(adopted(X[k]) for k in ks), sum(left(X[k]) for k in ks)
    print(f'share adopted, all maps added up, {name}: {n} of {d} = {100*n/d:.1f}%')
