"""Neutering in three landscapes on 3f39e7e, beside 60f6c74 and Miller 2014.

    python3 compare.py > summary.txt

"now" is runs.jsonl here (3f39e7e). "before" is the same maps on 60f6c74, in
../neutering-old-city-2026-12-26/ and ../neutering-suburbs-farms-2026-12-25/.
Averages are over the last 5 of 20 years of neutering. "% of untreated" is the
average over the 6 maps divided by the average over the same maps untreated,
+/- the standard error from leaving out one map at a time (jackknife). Gaps are
in percentage points, with the two standard errors combined as if independent;
* marks gaps of 2 or more of them.
"""
import json
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.join(HERE, '../neutering-old-city-2026-12-26'))
from compare import ADULTS, CATS, DAYS, END, INTACT_FEMALES, LEFT, NEUTERED, RATES, SEEDS, WARMUP, average, level, mean, ratio  # noqa: E402

LANDS = ('Old city', 'Suburban edge', 'Farmstead')
TICKS = 1200  # per simulated day
FILES = {
    'now': ['runs.jsonl'],
    'before': ['../neutering-old-city-2026-12-26/runs.jsonl', '../neutering-suburbs-farms-2026-12-25/runs.jsonl'],
}
# Kittens and adults both treated: cats at year 50, % of the table's untreated
# count. Tables S5 (large urban), S9 (small urban) and S13 (rural).
MILLER = {
    ('Old city', 'newcomers'): (96, 86, 67, 52, 44),
    ('Old city', 'isolated'): (87, 10, 0, 0, 0),
    ('Suburban edge', 'newcomers'): (97, 93, 86, 77, 68),
    ('Suburban edge', 'isolated'): ('not given', 'not given', 0, 0, 0),
    ('Farmstead', 'newcomers'): ('no such population',),
    ('Farmstead', 'isolated'): (0, 0, 0, 0, 0),
}

runs = {}
for version, paths in FILES.items():
    for path in paths:
        with open(os.path.join(HERE, path)) as f:
            for line in f:
                r = json.loads(line)
                runs[version, r['land'], r['condition'], r['rate'], r['seed']] = r
done = [q for q in RATES if all((v, l, c, q, s) in runs for v in FILES for l in LANDS for c in ('newcomers', 'isolated') for s in SEEDS)]
if len(done) < len(RATES):
    print(f'NOT FINISHED: only rates {done}')


def maps(version, land, condition, rate):
    return [runs[version, land, condition, rate, s] for s in SEEDS]


def gaps(a, b):
    cells = []
    for q in done[1:]:
        se = math.hypot(a[q][1], b[q][1])
        d = a[q][0] - b[q][0]
        cells.append(f'{q}%: {d:+4.0f} +/- {se:2.0f}{"*" if abs(d) >= 2 * se else " "}')
    return '  '.join(cells)


for condition in ('newcomers', 'isolated'):
    for title, column in (('all cats', CATS), ('adults', ADULTS)):
        print(f'== {condition}: {title} left, % of untreated')
        share = {}
        for land in LANDS:
            for version in FILES:
                base = [average(m, column) for m in maps(version, land, condition, 0)]
                share[land, version] = {q: ratio([average(m, column) for m in maps(version, land, condition, q)], base) for q in done[1:]}
                print(f'{land + ", " + version:24}' + '  '.join(f'{q}%: {v:4.0f} +/- {se:2.0f} ' for q, (v, se) in share[land, version].items()))
            print(f'{"  now minus before":24}' + gaps(share[land, 'now'], share[land, 'before']))
            if column == CATS:
                print(f'{"  Miller, year 50":24}' + ', '.join(str(x) for x in MILLER[land, condition]))
        for a, b in (('Old city', 'Suburban edge'), ('Old city', 'Farmstead'), ('Suburban edge', 'Farmstead')):
            print(f'{a} minus {b}, now: ' + gaps(share[a, 'now'], share[b, 'now']))
        print()

# One figure per landscape: each map's average over the five neutering rates,
# against the same map untreated. Steadier than single rates, whose maps swing.
print('== newcomers: all five neutering rates together, % of untreated')
for title, column in (('all cats', CATS), ('adults', ADULTS)):
    pooled = {}
    for land in LANDS:
        for version in FILES:
            treated = [mean([average(runs[version, land, 'newcomers', q, s], column) for q in RATES[1:]]) for s in SEEDS]
            base = [average(m, column) for m in maps(version, land, 'newcomers', 0)]
            pooled[land, version] = ratio(treated, base)
            change = level([x - b for x, b in zip(treated, base)])
            print(f'{title}, {land}, {version}: {pooled[land, version][0]:.0f} +/- {pooled[land, version][1]:.0f}; '
                  f'cats {level(base)} untreated, {level(treated)} neutered, paired difference {change}')
        d = pooled[land, 'now'][0] - pooled[land, 'before'][0]
        print(f'  now minus before: {d:+.0f} +/- {math.hypot(pooled[land, "now"][1], pooled[land, "before"][1]):.0f} points')
    for a, b in (('Old city', 'Suburban edge'), ('Old city', 'Farmstead'), ('Suburban edge', 'Farmstead')):
        d = pooled[a, 'now'][0] - pooled[b, 'now'][0]
        print(f'  {a} minus {b}, now: {d:+.0f} +/- {math.hypot(pooled[a, "now"][1], pooled[b, "now"][1]):.0f} points')
print()

for condition in ('newcomers', 'isolated'):
    for land in LANDS:
        for version in FILES:
            print(f'== {land}, {condition}, {version}')
            for q in done:
                ms = maps(version, land, condition, q)

                def total(read):
                    return sum(read(m['years'][END - 1]) - read(m['years'][WARMUP - 1]) for m in ms)

                adult_years = total(lambda y: y['adT']) / TICKS / DAYS

                def per100(keep):
                    return 100 * total(lambda y: sum(n for cause, n in y['adD'].items() if keep(cause))) / adult_years

                births = total(lambda y: y['births'])
                adults = [average(m, ADULTS) for m in ms]
                cats = [average(m, CATS) for m in ms]
                neutered = 100 * mean([average(m, NEUTERED) for m in ms]) / max(mean(adults), 1e-9)
                print(f'{q}%: all cats {level(cats)}, adults {level(adults)}, {neutered:.0f}% of them neutered; '
                      f'births {births / 120:.1f} a year, reached adulthood {total(lambda y: y["grew"]) / 120:.1f}; '
                      f'per 100 adult-years: died {per100(lambda c: c not in LEFT):.1f}, '
                      f'starved {per100(lambda c: c == "Starved"):.1f}, left {per100(lambda c: c == "Dispersed"):.1f}; '
                      f'on the last day {sum(m["days"][-1][INTACT_FEMALES] == 0 for m in ms)} of 6 with no intact female, '
                      f'{sum(m["days"][-1][CATS] < 5 for m in ms)} under 5 cats; all cats by map: ' + ' '.join(f'{x:.0f}' for x in cats))
            print()
