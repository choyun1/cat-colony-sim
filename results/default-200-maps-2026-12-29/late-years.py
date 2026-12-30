# usage: python3 late-years.py   (from the repo root)
# Cats at the end of year 10 minus the end of year 6, before and after most
# departing caretakers handed over the feeding, by whether one left in years 7
# to 10. Mean +- standard error over maps.
import gzip, json, statistics as st


def read(day):
    with gzip.open(f'results/default-200-maps-{day}/runs.jsonl.gz', 'rt') as lines:
        return {(m['land'], m['seed']): m for m in map(json.loads, lines)}


def show(values):
    if len(values) < 2:
        return f'{values}'
    return f'{st.mean(values):+.1f} +- {st.stdev(values) / len(values) ** 0.5:.1f} (n={len(values)})'


def total(m, year, *names):
    return sum(m['years'][year - 1].get(name, 0) for name in names)


def left(m, first, last):  # departures in years first to last
    return total(m, last, 'crMoved', 'crStopped') - (total(m, first - 1, 'crMoved', 'crStopped') if first > 1 else 0)


def late(m):
    return m['seas'][40]['cats'] - m['seas'][24]['cats']


def year_mean(m, year):
    return st.mean(s['cats'] for s in m['seas'][4 * year - 3 : 4 * year + 1])


old, new = read('2026-12-28'), read('2026-12-29')
for name, runs in (('before', old), ('after', new)):
    maps = list(runs.values())
    print(f'{name}: year 6 to 10, all {show([late(m) for m in maps])}')
    print(f'  a caretaker left in years 7 to 10: {show([late(m) for m in maps if left(m, 7, 10)])}')
    print(f'  none left in years 7 to 10: {show([late(m) for m in maps if not left(m, 7, 10)])}')
    print(f'  none left in the whole run: {show([late(m) for m in maps if not left(m, 1, 10)])}')
    print('  yearly average cats, years 1 to 10:', ' '.join(f'{st.mean(year_mean(m, y) for m in maps):.0f}' for y in range(1, 11)))
    print(f"  departures {sum(left(m, 1, 10) for m in maps)}, handed over {sum(total(m, 10, 'crTook') for m in maps)}, maps ever under 10 cats {sum(m['minC'] < 10 for m in maps)}, at 0 {sum(m['minC'] == 0 for m in maps)}")
print(f'change in the year 6 to 10 difference, paired: {show([late(new[k]) - late(old[k]) for k in old])}')
for y in range(1, 11):
    print(f'  cats in year {y}, after minus before: {show([year_mean(new[k], y) - year_mean(old[k], y) for k in old])}')
for land in ('Farmstead', 'Suburban edge', 'Industrial lot', 'Old city'):
    keys = [k for k in old if k[0] == land]
    print(f'{land}: year 6 to 10 before {show([late(old[k]) for k in keys])}, after {show([late(new[k]) for k in keys])}')

# around the first departure: the draw is random, so handed-over and other
# maps can be compared; the change is after minus before on the same map
for offset in range(5):
    for name, handed in (('handed over', True), ('not handed over', False)):
        changes = []
        for k in old:
            first = next((y for y in range(1, 11) if left(old[k], y, y)), None)
            if first and first + offset <= 10 and (total(new[k], first, 'crTook') > 0) == handed:
                changes.append(year_mean(new[k], first + offset) - year_mean(old[k], first + offset))
        print(f'{offset} years after the first departure, {name}: {show(changes)}')
