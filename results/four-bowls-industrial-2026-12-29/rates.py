# usage: python3 rates.py   (in this folder)
# Kills per adult cat per year (daily rate x 365), deaths and leaving per 100
# adult-years, after minus before, paired by map, mean +- standard error.
import gzip, json, statistics as st

DAY, YEAR = 1200, 40  # ticks a day, days a sim year


def read(name):
    with gzip.open(name, 'rt') as lines:
        return {(m['land'], m['seed']): m for m in map(json.loads, lines)}


def end(m):
    return m['years'][-1]


def kills(*kinds):
    return lambda m: sum(end(m)['kills'][k] for k in kinds) / (end(m)['adT'] / DAY) * 365


def per_100(*causes):
    return lambda m: 100 * sum(end(m)['adD'].get(c, 0) for c in causes) / (end(m)['adT'] / DAY / YEAR)


def deaths(m):
    causes = [c for c in end(m)['adD'] if c not in ('Adopted', 'Dispersed', 'Removed')]
    return per_100(*causes)(m)


MEASURES = {
    'birds killed per cat': kills('bird'),
    'mammals killed per cat': kills('mouse', 'rat', 'rabbit'),
    'cats, average': lambda m: st.mean(s['cats'] for s in m['seas']),
    'cats at the end': lambda m: m['seas'][-1]['cats'],
    'adult deaths per 100': deaths,
    'adults starved per 100': per_100('Starved'),
    'adults left per 100': per_100('Dispersed'),
    'food put out per year': lambda m: m['seas'][-1]['foodOut'] / m['years_run'],
}
for title, before, after in (
    ('Industrial lot, 16 maps', 'industrial-before.jsonl.gz', 'industrial-after.jsonl.gz'),
    ('32-map Default', '../caretaker-handover-2026-12-29/default-after.jsonl.gz', 'default-after.jsonl.gz'),
):
    a, b = read(before), read(after)
    print(title)
    for name, f in MEASURES.items():
        d = [f(b[k]) - f(a[k]) for k in a]
        print(f'  {name:24s}{st.mean(map(f, a.values())):10.1f}{st.mean(map(f, b.values())):10.1f}  {st.mean(d):+.1f} +- {st.stdev(d) / len(d) ** 0.5:.1f}')
