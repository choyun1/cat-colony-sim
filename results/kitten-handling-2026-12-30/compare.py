# usage: python3 -I compare.py before.jsonl after.jsonl
# Paired by map (landscape and seed): before, after, after minus before (mean ± standard error).
# A year is 40 sim days of 1,200 ticks. "Adopted", "Dispersed", and "Removed" are exits, not deaths.
import json, sys, statistics as st
load = lambda name: {(r['land'], r['seed']): r for r in map(json.loads, open(name))}
before, after = load(sys.argv[1]), load(sys.argv[2])
maps = sorted(k for k in after if k in before)
last = lambda r: r['years'][-1]
adult_years = lambda r: last(r)['adT'] / 48000
OUT = ('Adopted', 'Dispersed', 'Removed')
died = lambda table: sum(n for cause, n in table.items() if cause not in OUT)
MEASURES = [
    ('kittens grown tamer / 100 born', lambda r: 100 * last(r).get('socialized', 0) / last(r)['births']),
    ('average tameness, adults at end', lambda r: r['summary']['Average tameness']),
    ('adopted, all ways / 100 ad-yr', lambda r: 100 * (last(r)['adD'].get('Adopted', 0) + last(r)['kD'].get('Adopted', 0)) / adult_years(r)),
    ('homes found by caretakers / 100 ad-yr', lambda r: 100 * last(r).get('rehomed', 0) / adult_years(r)),
    ('adult deaths / 100 ad-yr', lambda r: 100 * died(last(r)['adD']) / adult_years(r)),
    ('adults left / 100 ad-yr', lambda r: 100 * last(r)['adD'].get('Dispersed', 0) / adult_years(r)),
    ('kitten deaths / 100 born', lambda r: 100 * died(last(r)['kD']) / last(r)['births']),
    ('births / adult-yr', lambda r: last(r)['births'] / adult_years(r)),
    ('neutered by hand / 100 ad-yr', lambda r: 100 * last(r).get('handTNR', 0) / adult_years(r)),
    ('share of adults neutered at end, %', lambda r: 100 * r['summary']['Adults neutered at the end']),
    ('vet trips / 100 ad-yr', lambda r: 100 * last(r).get('vetTrips', 0) / adult_years(r)),
    ('treats / adult-yr', lambda r: last(r)['treats'] / adult_years(r)),
    ('cats, average over the run', lambda r: r['summary']['Cats, average over the run']),
    ('cats at the end', lambda r: r['summary']['Cats at the end']),
]
def row(name, f, keys):
    d = [f(after[k]) - f(before[k]) for k in keys]
    m, se = st.mean(d), st.stdev(d) / len(d) ** 0.5
    print('  %-38s %8.2f %8.2f   %+.2f ± %.2f%s' % (name, st.mean(f(before[k]) for k in keys), st.mean(f(after[k]) for k in keys), m, se, ' *' if abs(m) >= 2 * se else ''))
print(len(maps), 'maps; * marks 2 standard errors or more')
for name, f in MEASURES: row(name, f, maps)
for land in ('Farmstead', 'Suburban edge', 'Industrial lot', 'Old city'):
    keys = [k for k in maps if k[0] == land]
    if len(keys) < 2: continue
    print(land)
    for name, f in MEASURES[:4] + MEASURES[-2:]: row(name, f, keys)
