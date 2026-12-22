"""Summarizes runs.jsonl (from tools/steady-neutering.mjs) beside Miller et al. 2014.

    python3 summarize.py > summary.txt

"Last 5 years" is years 16 to 20 of neutering. Shares are of the same seed's
untreated map. The +/- is the standard error over the 8 maps.
"""
import json
import math
import os

HERE = os.path.dirname(os.path.abspath(__file__))
DAYS = 40  # simulated days per year
WARMUP, END = 4, 24  # years
LEFT = {'Adopted', 'Dispersed', 'Removed'}  # ways to leave alive, not deaths
CATS, ADULTS, NEUTERED, _, INTACT_FEMALES = range(5)  # columns of "days"
# Table S5, large urban, kittens and adults treated: mean cats at year 50.
# 193 is the table's one untreated count. Blank cells (all colonies gone) are 0.
MILLER = {
    'isolated': {10: 168, 20: 19, 30: 0, 40: 0, 50: 0},
    'newcomers': {10: 186, 20: 166, 30: 129, 40: 100, 50: 85},
}

runs = {}
with open(os.path.join(HERE, 'runs.jsonl')) as f:
    for line in f:
        r = json.loads(line)
        runs[r['condition'], r['rate'], r['seed']] = r


def mean(xs):
    return sum(xs) / len(xs)


def show(xs, digits=0):
    se = math.sqrt(sum((x - mean(xs)) ** 2 for x in xs) / (len(xs) - 1) / len(xs))
    return f'{mean(xs):.{digits}f} +/- {se:.{digits}f}'


def average(run, column, first=END - 5, last=END):
    return mean([day[column] for day in run['days'][first * DAYS:last * DAYS]])


for condition in ('isolated', 'newcomers'):
    print(f'== {condition}')
    for rate in (0, 10, 20, 30, 40, 50):
        maps = [runs[condition, rate, s] for s in range(1001, 1009)]
        base = [runs[condition, 0, s] for s in range(1001, 1009)]
        diff = lambda key: sum(m['years'][END - 1][key] - m['years'][WARMUP - 1][key] for m in maps)
        adult_years = diff('adT') / 24000

        def per100(keep):
            total = 0
            for m in maps:
                for sign, y in ((1, END - 1), (-1, WARMUP - 1)):
                    total += sign * sum(n for cause, n in m['years'][y]['adD'].items() if keep(cause))
            return 100 * total / adult_years

        print(f'{rate}% every half year: adults, last 5 years {show([average(m, ADULTS) for m in maps], 1)}'
              f', all cats {show([average(m, CATS) for m in maps], 1)}'
              f'; adults neutered {100 * mean([average(m, NEUTERED) for m in maps]) / mean([average(m, ADULTS) for m in maps]):.0f}%')
        if rate:
            for name, column in (('adults', ADULTS), ('all cats', CATS)):
                share = [100 * average(m, column) / average(b, column) for m, b in zip(maps, base)]
                change = [average(m, column) - average(b, column) for m, b in zip(maps, base)]
                print(f'    {name} left, % of untreated: {show(share)}; difference {show(change, 1)}')
            print(f'    Miller 2014, cats left at year 50: {100 * MILLER[condition][rate] / 193:.0f}%')
        print(f'    per year: births {diff("births") / 160:.1f}, reached adulthood {diff("grew") / 160:.1f}, '
              f'pets abandoned {diff("petsIn") / 160:.1f}, strays and toms arriving {diff("arrived") / 160:.1f}')
        print(f'    adults per 100 adult-years: died {per100(lambda c: c not in LEFT):.1f} '
              f'(starved {per100(lambda c: c == "Starved"):.1f}), left the area {per100(lambda c: c == "Dispersed"):.1f}')
        print(f'    maps with no intact female on the last day: {sum(m["days"][-1][INTACT_FEMALES] == 0 for m in maps)} of 8; '
              f'with no cats: {sum(m["days"][-1][CATS] == 0 for m in maps)} of 8')
        print('    adults by year: ' + ' '.join(f'{mean([average(m, ADULTS, y, y + 1) for m in maps]):.0f}' for y in range(END)))
    print()
