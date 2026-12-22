"""Adults left with single effects of neutering turned off, paired by seed.

    python3 summarize.py > summary.txt

"All effects on" and "untreated" come from ../miller-neutering-2026-12-22/.
Averages are over the last 5 of 20 years of neutering; +/- is the standard
error over the maps.
"""
import json
import math
import os

HERE = os.path.dirname(os.path.abspath(__file__))
END, WARMUP = 24, 4
LEFT = {'Adopted', 'Dispersed', 'Removed'}


def load(path):
    with open(os.path.join(HERE, path)) as f:
        return {(r['condition'], r['rate'], r['seed']): r for r in map(json.loads, f)}


def mean(xs):
    return sum(xs) / len(xs)


def show(xs, digits=1):
    if len(xs) < 2:
        return f'{mean(xs):.{digits}f}'
    se = math.sqrt(sum((x - mean(xs)) ** 2 for x in xs) / (len(xs) - 1) / len(xs))
    return f'{mean(xs):.{digits}f} +/- {se:.{digits}f}'


def last5(run, column):
    return mean([day[column] for day in run['days'][(END - 5) * 40:]])


def per100(runs, keep):
    total = years = 0
    for r in runs:
        a, b = r['years'][WARMUP - 1], r['years'][END - 1]
        years += (b['adT'] - a['adT']) / 24000
        total += sum(n for c, n in b['adD'].items() if keep(c)) - sum(n for c, n in a['adD'].items() if keep(c))
    return total / years * 100


base = load('../miller-neutering-2026-12-22/runs.jsonl')
versions = {'all effects on': base}
for name in ('energy', 'leaving', 'fighting', 'all'):
    path = f'{name}-off.jsonl'
    if os.path.exists(os.path.join(HERE, path)):
        versions[('all three' if name == 'all' else name) + ' off'] = load(path)

for condition, rate, miller in (('newcomers', 0, None), ('newcomers', 30, 67), ('isolated', 20, 10)):
    print(f'== {condition}, {rate}% every half year' + (f' (Miller 2014: {miller}% of cats left at year 50)' if miller else ''))
    for name, runs in versions.items():
        seeds = [s for s in range(1001, 1009) if (condition, rate, s) in runs]
        if not seeds:
            continue
        maps = [runs[condition, rate, s] for s in seeds]
        line = f'{name} ({len(maps)} maps): adults {show([last5(m, 1) for m in maps])}, all cats {show([last5(m, 0) for m in maps])}'
        if rate:
            # "all three off" is set against its own untreated maps where they exist
            own = runs if (condition, 0, seeds[0]) in runs else base
            for label, column in (('adults', 1), ('all cats', 0)):
                line += f'; {label} left {show([100 * last5(m, column) / last5(own[condition, 0, s], column) for m, s in zip(maps, seeds)], 0)}%'
        print(line)
        if runs is not base:
            print(f'    minus all effects on: adults {show([last5(m, 1) - last5(base[condition, rate, s], 1) for m, s in zip(maps, seeds)])}'
                  f', all cats {show([last5(m, 0) - last5(base[condition, rate, s], 0) for m, s in zip(maps, seeds)])}')
        print(f'    per 100 adult-years: died {per100(maps, lambda c: c not in LEFT):.1f}, starved {per100(maps, lambda c: c == "Starved"):.1f}'
              f', left {per100(maps, lambda c: c == "Dispersed"):.1f}'
              f'; births per year {mean([m["years"][END - 1]["births"] - m["years"][WARMUP - 1]["births"] for m in maps]) / 20:.0f}'
              f'; adults neutered {100 * sum(last5(m, 2) for m in maps) / sum(last5(m, 1) for m in maps):.0f}%'
              f'; no intact female at the end {sum(m["days"][-1][4] == 0 for m in maps)}')
        print('    adults each map: ' + ' '.join(f'{last5(m, 1):.0f}' for m in maps))
    print()
