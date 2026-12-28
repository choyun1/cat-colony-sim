"""Suburban edge with newcomers, untreated against 50% neutered every half year.

    python3 compare.py > summary.txt

runs.jsonl here has seeds 1007 to 1024 on 3f39e7e. Seeds 1001 to 1006 on the
same version are in ../neutering-three-landscapes-2026-12-27/, and on 60f6c74 in
../neutering-suburbs-farms-2026-12-25/. The new seeds are also shown alone,
because the first six raised the question. Averages are over the last 5 of 20
years of neutering. "% of untreated" is the average over the maps divided by
the average over the same maps untreated, +/- the standard error from leaving
out one map at a time (jackknife); differences are paired by seed.
"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.join(HERE, '../neutering-old-city-2026-12-26'))
from compare import ADULTS, CATS, DAYS, END, INTACT_FEMALES, LEFT, NEUTERED, WARMUP, average, level, mean, ratio  # noqa: E402

MILLER = 67 / 98  # Table S9, small urban, 50% of kittens and adults, year 50
FILES = {
    'now': ('runs.jsonl', '../neutering-three-landscapes-2026-12-27/runs.jsonl'),
    'before': ('../neutering-suburbs-farms-2026-12-25/runs.jsonl',),
}

runs = {}
for version, paths in FILES.items():
    for path in paths:
        with open(os.path.join(HERE, path)) as f:
            for line in f:
                r = json.loads(line)
                if (r['land'], r['condition']) == ('Suburban edge', 'newcomers') and r['rate'] in (0, 50):
                    runs[version, r['rate'], r['seed']] = r

for title, version, seeds in (
    ('all 24 seeds', 'now', range(1001, 1025)),
    ('18 new seeds', 'now', range(1007, 1025)),
    ('first 6 seeds', 'now', range(1001, 1007)),
    ('first 6 seeds, older version 60f6c74', 'before', range(1001, 1007)),
):
    if any((version, q, s) not in runs for q in (0, 50) for s in seeds):
        print(f'== {title}: NOT FINISHED\n')
        continue
    maps = {q: [runs[version, q, s] for s in seeds] for q in (0, 50)}
    print(f'== {title}')
    for name, column in (('all cats', CATS), ('adults', ADULTS)):
        base, treated = ([average(m, column) for m in maps[q]] for q in (0, 50))
        share, se = ratio(treated, base)
        miller = f'; Miller {100 * MILLER:.0f}%, {(share - 100 * MILLER) / se:+.1f} SE away' if column == CATS else ''
        print(f'{name}: untreated {level(base)}, neutered {level(treated)}, paired difference '
              f'{level([t - b for t, b in zip(treated, base)])}; left {share:.0f} +/- {se:.0f}%{miller}; '
              f'fewer than untreated on {sum(t < b for t, b in zip(treated, base))} of {len(base)} maps')
    print('    all cats by map, untreated: ' + ' '.join(f'{average(m, CATS):.0f}' for m in maps[0]))
    print('    all cats by map, neutered:  ' + ' '.join(f'{average(m, CATS):.0f}' for m in maps[50]))
    for q, ms in maps.items():
        def total(read):
            return sum(read(m['years'][END - 1]) - read(m['years'][WARMUP - 1]) for m in ms)

        def per100(keep):
            return 100 * total(lambda y: sum(n for cause, n in y['adD'].items() if keep(cause))) / adult_years

        adult_years = total(lambda y: y['adT']) / 1200 / DAYS
        map_years = len(ms) * (END - WARMUP)
        neutered = 100 * mean([average(m, NEUTERED) for m in ms]) / mean([average(m, ADULTS) for m in ms])
        print(f'{q}%: {neutered:.0f}% of adults neutered; births {total(lambda y: y["births"]) / map_years:.1f} a year, '
              f'reached adulthood {total(lambda y: y["grew"]) / map_years:.1f}; per 100 adult-years: '
              f'died {per100(lambda c: c not in LEFT):.1f}, starved {per100(lambda c: c == "Starved"):.1f}, '
              f'left {per100(lambda c: c == "Dispersed"):.1f}; no intact female on the last day on '
              f'{sum(m["days"][-1][INTACT_FEMALES] == 0 for m in ms)} of {len(ms)} maps')
    print()
