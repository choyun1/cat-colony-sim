"""Summarizes runs.jsonl (from tools/steady-neutering.mjs) beside Miller et al. 2014.

    python3 summarize.py > summary.txt

The same measures as ../miller-neutering-2026-12-22/summarize.py, for
Suburban edge and Farmstead. "Last 5 years" is years 16 to 20 of neutering.
"% of untreated" is the average over the maps divided by the average over the
same maps untreated, with a standard error from leaving out one map at a time
(jackknife). The average of each map's own share is not used, because some
untreated colonies die out and a share of zero cats has no value.
"""
import json
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
DAYS = 40  # simulated days per year
WARMUP, END = 4, 24  # years
LEFT = {'Adopted', 'Dispersed', 'Removed'}  # ways to leave alive, not deaths
CATS, ADULTS, NEUTERED, _, INTACT_FEMALES = range(5)  # columns of "days"
# Mean cats at year 50, kittens and adults treated ("Both"), divided by the
# table's untreated count. Suburban edge: Table S9, small urban, untreated 98;
# newcomers are its "Abandon/Dispersal" rows. Farmstead: Table S13, rural,
# untreated 19; the paper has only an isolated rural population. None: the
# paper leaves the count blank although some of its colonies survive. 0: every
# one of its colonies was gone.
MILLER = {
    ('Suburban edge', 'isolated'): {10: None, 20: None, 30: 0, 40: 0, 50: 0},
    ('Suburban edge', 'newcomers'): {10: 95 / 98, 20: 91 / 98, 30: 84 / 98, 40: 75 / 98, 50: 67 / 98},
    ('Farmstead', 'isolated'): {10: 0, 20: 0, 30: 0, 40: 0, 50: 0},
}


def mean(xs):
    return sum(xs) / len(xs)


def show(xs, digits=0):
    se = math.sqrt(sum((x - mean(xs)) ** 2 for x in xs) / (len(xs) - 1) / len(xs))
    return f'{mean(xs):.{digits}f} +/- {se:.{digits}f}'


def ratio(xs, base):
    """100 * mean(xs) / mean(base), with its jackknife standard error."""
    n = len(xs)
    without = [(sum(xs) - x) / (sum(base) - b) for x, b in zip(xs, base)]
    se = math.sqrt((n - 1) / n * sum((r - mean(without)) ** 2 for r in without))
    return f'{100 * sum(xs) / sum(base):.0f} +/- {100 * se:.0f}'


def average(run, column, first=END - 5, last=END):
    return mean([day[column] for day in run['days'][first * DAYS:last * DAYS]])


def main():
    runs = {}
    with open(os.path.join(HERE, 'runs.jsonl')) as f:
        for line in f:
            r = json.loads(line)
            runs[r['land'], r['condition'], r['rate'], r['seed']] = r
    for land in ('Suburban edge', 'Farmstead'):
        for condition in ('isolated', 'newcomers'):
            seeds = sorted(s for (l, c, rate, s) in runs if (l, c, rate) == (land, condition, 0))
            base = [runs[land, condition, 0, s] for s in seeds]
            print(f'== {land}, {condition}, {len(seeds)} maps')
            for rate in (0, 10, 20, 30, 40, 50):
                if any((land, condition, rate, s) not in runs for s in seeds):
                    print(f'{rate}%: not finished')
                    continue
                maps = [runs[land, condition, rate, s] for s in seeds]

                def total(read):
                    return sum(read(m['years'][END - 1]) - read(m['years'][WARMUP - 1]) for m in maps)

                map_years = len(maps) * (END - WARMUP)
                adult_years = total(lambda y: y['adT']) / 1200 / DAYS  # adT is adult-ticks

                def per100(keep):
                    deaths = total(lambda y: sum(n for cause, n in y['adD'].items() if keep(cause)))
                    return 100 * deaths / adult_years

                adults = [average(m, ADULTS) for m in maps]
                cats = [average(m, CATS) for m in maps]
                neutered = mean([average(m, NEUTERED) for m in maps]) / max(mean(adults), 1e-9)
                print(f'{rate}% every half year: adults, last 5 years {show(adults, 1)}, all cats {show(cats, 1)}'
                      f'; adults neutered {100 * neutered:.0f}%')
                if rate:
                    for name, column, now in (('adults', ADULTS, adults), ('all cats', CATS, cats)):
                        before = [average(b, column) for b in base]
                        print(f'    {name} left, % of untreated: {ratio(now, before)}; '
                              f'difference {show([x - b for x, b in zip(now, before)], 1)}')
                    paper = MILLER.get((land, condition), {}).get(rate, 'no such population')
                    text = paper if isinstance(paper, str) else 'not given' if paper is None else f'{100 * paper:.0f}%'
                    print(f'    Miller 2014, cats left at year 50: {text}')
                print(f'    per year: births {total(lambda y: y["births"]) / map_years:.1f}, '
                      f'reached adulthood {total(lambda y: y["grew"]) / map_years:.1f}, '
                      f'pets abandoned {total(lambda y: y["petsIn"]) / map_years:.1f}, '
                      f'strays and toms arriving {total(lambda y: y["arrived"]) / map_years:.1f}')
                print(f'    adults per 100 adult-years: died {per100(lambda c: c not in LEFT):.1f} '
                      f'(starved {per100(lambda c: c == "Starved"):.1f}), '
                      f'left the area {per100(lambda c: c == "Dispersed"):.1f}')
                print(f'    maps with no intact female on the last day: '
                      f'{sum(m["days"][-1][INTACT_FEMALES] == 0 for m in maps)}; '
                      f'under 5 cats on the last day: {sum(m["days"][-1][CATS] < 5 for m in maps)}')
                print('    adults by map, last 5 years: ' + ' '.join(f'{x:.0f}' for x in adults))
                print('    adults by year: '
                      + ' '.join(f'{mean([average(m, ADULTS, y, y + 1) for m in maps]):.0f}' for y in range(END)))
            print()


if __name__ == '__main__':
    sys.exit(main())
