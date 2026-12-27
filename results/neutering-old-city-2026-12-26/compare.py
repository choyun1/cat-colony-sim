"""Compares Old city with Suburban edge and Farmstead, and with its older runs.

    python3 compare.py > summary.txt

Three batches from tools/steady-neutering.mjs: runs.jsonl here (Old city) and
../neutering-suburbs-farms-2026-12-25/runs.jsonl, both on 60f6c74, and
../miller-neutering-2026-12-22/runs.jsonl (Old city on 6c9dea9). Seeds 1001 to
1006 in all of them. Measures are for the last 5 of 20 years of neutering.
"% of untreated" is the average over the maps divided by the average over the
same maps untreated, +/- the standard error from leaving out one map at a time
(jackknife). Gaps between two groups are in percentage points, with the two
standard errors combined as if independent; * marks gaps of 2 or more of them.
"""
import json
import math
import os

HERE = os.path.dirname(os.path.abspath(__file__))
SEEDS = range(1001, 1007)
RATES = (0, 10, 20, 30, 40, 50)
DAYS, WARMUP, END = 40, 4, 24  # days per year; years
LEFT = {'Adopted', 'Dispersed', 'Removed'}  # ways to leave alive, not deaths
CATS, ADULTS, NEUTERED, _, INTACT_FEMALES = range(5)  # columns of "days"
# Table S5, large urban, kittens and adults treated: cats at year 50, % of 193.
MILLER = {
    'isolated': dict(zip(RATES[1:], (87, 10, 0, 0, 0))),
    'newcomers': dict(zip(RATES[1:], (96, 86, 67, 52, 44))),
}
# name: file, landscape, ticks per simulated day
GROUPS = {
    'Old city': ('runs.jsonl', 'Old city', 1200),
    'Suburban edge': ('../neutering-suburbs-farms-2026-12-25/runs.jsonl', 'Suburban edge', 1200),
    'Farmstead': ('../neutering-suburbs-farms-2026-12-25/runs.jsonl', 'Farmstead', 1200),
    'Old city, Dec 22': ('../miller-neutering-2026-12-22/runs.jsonl', 'Old city', 600),
}


def mean(xs):
    return sum(xs) / len(xs)


def average(run, column):
    return mean([day[column] for day in run['days'][(END - 5) * DAYS:END * DAYS]])


def ratio(xs, base):
    """100 * mean(xs) / mean(base), and its jackknife standard error."""
    n = len(xs)
    without = [(sum(xs) - x) / (sum(base) - b) for x, b in zip(xs, base)]
    se = math.sqrt((n - 1) / n * sum((r - mean(without)) ** 2 for r in without))
    return 100 * sum(xs) / sum(base), 100 * se


def level(xs):
    se = math.sqrt(sum((x - mean(xs)) ** 2 for x in xs) / (len(xs) - 1) / len(xs))
    return f'{mean(xs):.1f} +/- {se:.1f}'


def load():
    groups = {}
    for name, (path, land, _) in GROUPS.items():
        with open(os.path.join(HERE, path)) as f:
            runs = [json.loads(line) for line in f]
        groups[name] = {(r['condition'], r['rate'], r['seed']): r for r in runs if r['land'] == land}
    return groups


def main():
    groups = load()
    done = [q for q in RATES if all((c, q, s) in runs for runs in groups.values() for c in MILLER for s in SEEDS)]
    if len(done) < len(RATES):
        print(f'NOT FINISHED: only rates {done}')

    def maps(name, condition, rate):
        return [groups[name][condition, rate, s] for s in SEEDS]

    for condition in ('newcomers', 'isolated'):
        for title, column in (('all cats', CATS), ('adults', ADULTS)):
            print(f'== {condition}: {title} left, % of untreated')
            share = {}
            for name in GROUPS:
                base = [average(m, column) for m in maps(name, condition, 0)]
                share[name] = {q: ratio([average(m, column) for m in maps(name, condition, q)], base) for q in done[1:]}
                print(f'{name:18}' + '  '.join(f'{q}%: {v:3.0f} +/- {se:2.0f}' for q, (v, se) in share[name].items()))
            if column == CATS:
                print(f'{"Miller, year 50":18}' + '  '.join(f'{q}%: {MILLER[condition][q]:3d}       ' for q in done[1:]))
            for other in list(GROUPS)[1:]:
                cells = []
                for q in done[1:]:
                    (a, sa), (b, sb) = share['Old city'][q], share[other][q]
                    se = math.hypot(sa, sb)
                    cells.append(f'{q}%: {a - b:+4.0f} +/- {se:2.0f}{"*" if abs(a - b) >= 2 * se else " "}')
                print(f'  Old city minus {other:17}' + '  '.join(cells))
            print()
    for condition in ('newcomers', 'isolated'):
        for name, (_, _, ticks) in GROUPS.items():
            print(f'== {condition}: {name}')
            for q in done:
                ms = maps(name, condition, q)

                def total(read):
                    return sum(read(m['years'][END - 1]) - read(m['years'][WARMUP - 1]) for m in ms)

                adult_years = total(lambda y: y['adT']) / ticks / DAYS

                def per100(keep):
                    return 100 * total(lambda y: sum(n for cause, n in y['adD'].items() if keep(cause))) / adult_years

                adults = [average(m, ADULTS) for m in ms]
                neutered = 100 * mean([average(m, NEUTERED) for m in ms]) / max(mean(adults), 1e-9)
                print(f'{q}%: all cats {level([average(m, CATS) for m in ms])}, adults {level(adults)}, {neutered:.0f}% of them neutered; '
                      f'births {total(lambda y: y["births"]) / 120:.1f} a year; per 100 adult-years: '
                      f'died {per100(lambda c: c not in LEFT):.1f}, starved {per100(lambda c: c == "Starved"):.1f}, '
                      f'left {per100(lambda c: c == "Dispersed"):.1f}; '
                      f'on the last day {sum(m["days"][-1][INTACT_FEMALES] == 0 for m in ms)} of 6 with no intact female, '
                      f'{sum(m["days"][-1][CATS] < 5 for m in ms)} under 5 cats')
            print()


if __name__ == '__main__':
    main()
