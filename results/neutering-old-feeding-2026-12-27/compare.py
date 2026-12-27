"""Isolated Old city: does the old feeding rule bring back the Dec 22 result?

    python3 compare.py > summary.txt

Uses the measures of ../neutering-old-city-2026-12-26/compare.py (all averages
are over the last 5 of 20 years of neutering; +/- is a standard error over the
6 maps, seeds 1001 to 1006). Gaps between groups combine the two standard
errors as if independent; * marks gaps of 2 or more of them.
"""
import json
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.join(HERE, '../neutering-old-city-2026-12-26'))
from compare import ADULTS, CATS, DAYS, END, INTACT_FEMALES, LEFT, NEUTERED, SEEDS, WARMUP, average, level, mean, ratio  # noqa: E402

RATES = (0, 40, 50)
# name: file, ticks per simulated day
GROUPS = {
    'old feeding rule': ('runs.jsonl', 1200),
    'today (60f6c74)': ('../neutering-old-city-2026-12-26/runs.jsonl', 1200),
    'Dec 22 (6c9dea9)': ('../miller-neutering-2026-12-22/runs.jsonl', 600),
}

groups = {}
for name, (path, _) in GROUPS.items():
    with open(os.path.join(HERE, path)) as f:
        runs = [json.loads(line) for line in f]
    groups[name] = {(r['rate'], r['seed']): r for r in runs if r['condition'] == 'isolated'}

for title, column in (('all cats', CATS), ('adults', ADULTS)):
    values = {name: {q: [average(runs[q, s], column) for s in SEEDS] for q in RATES} for name, runs in groups.items()}
    share = {name: {q: ratio(v[q], v[0]) for q in RATES[1:]} for name, v in values.items()}
    print(f'== {title}')
    for name in GROUPS:
        print(f'{name:18}' + '; '.join(f'{q}%: {level(values[name][q])}' for q in RATES)
              + '; left, % of untreated: ' + ', '.join(f'{q}%: {v:.0f} +/- {se:.0f}' for q, (v, se) in share[name].items()))
        print('    by map: ' + '; '.join(f'{q}%: ' + ' '.join(f'{x:.0f}' for x in values[name][q]) for q in RATES))
    for other in list(GROUPS)[1:]:
        cells = []
        for q in RATES[1:]:
            (a, sa), (b, sb) = share['old feeding rule'][q], share[other][q]
            se = math.hypot(sa, sb)
            cells.append(f'{q}%: {a - b:+.0f} +/- {se:.0f}{"*" if abs(a - b) >= 2 * se else ""}')
        print(f'  old feeding rule minus {other}, points: ' + ', '.join(cells))
    print()

for name, (_, ticks) in GROUPS.items():
    print(f'== {name}')
    for q in RATES:
        maps = [groups[name][q, s] for s in SEEDS]

        def total(read):
            return sum(read(m['years'][END - 1]) - read(m['years'][WARMUP - 1]) for m in maps)

        def deaths(keep):
            return 100 * total(lambda y: sum(n for cause, n in y['adD'].items() if keep(cause))) / adult_years

        adult_years = total(lambda y: y['adT']) / ticks / DAYS
        neutered = 100 * mean([average(m, NEUTERED) for m in maps]) / max(mean([average(m, ADULTS) for m in maps]), 1e-9)
        print(f'{q}%: {neutered:.0f}% of adults neutered; births {total(lambda y: y["births"]) / 120:.1f} a year, '
              f'reached adulthood {total(lambda y: y["grew"]) / 120:.1f}; per 100 adult-years: '
              f'died {deaths(lambda c: c not in LEFT):.1f}, starved {deaths(lambda c: c == "Starved"):.1f}, '
              f'left {deaths(lambda c: c == "Dispersed"):.1f}; on the last day '
              f'{sum(m["days"][-1][INTACT_FEMALES] == 0 for m in maps)} of 6 with no intact female, '
              f'{sum(m["days"][-1][CATS] < 5 for m in maps)} under 5 cats')
        print('    adults by year: ' + ' '.join(
            f'{mean([mean([d[ADULTS] for d in m["days"][y * DAYS:(y + 1) * DAYS]]) for m in maps]):.0f}' for y in range(END)))
    print()
