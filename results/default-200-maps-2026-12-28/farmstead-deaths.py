# usage: python3 farmstead-deaths.py   (from the repo root)
# Adult deaths per 100 adult-years, new run minus the 2026-12-27 run, paired by
# map. The rise in Farmstead was first seen on seeds 1001 to 1008 over 6 years,
# so seeds 1009 to 1050 are the independent check.
import gzip, json, statistics as st


def read(path):
    with gzip.open(path, 'rt') as lines:
        return {(m['land'], m['seed']): m for m in map(json.loads, lines)}


new = read('results/default-200-maps-2026-12-28/runs.jsonl.gz')
old = read('results/default-200-maps-2026-12-27/runs.jsonl.gz')
LEFT_ALIVE = ('Adopted', 'Dispersed', 'Removed')


def rate(m, year, cause=None):
    y = m['years'][year - 1]
    deaths = sum(n for c, n in y['adD'].items() if (c == cause if cause else c not in LEFT_ALIVE))
    return 100 * deaths / (y['adT'] / 1200 / 40)


def show(label, keys, year, cause=None):
    was, now = [rate(old[k], year, cause) for k in keys], [rate(new[k], year, cause) for k in keys]
    change = [b - a for a, b in zip(was, now)]
    print(f'{label}: {st.mean(was):.1f} to {st.mean(now):.1f}, {st.mean(change):+.1f} +- {st.stdev(change) / len(change) ** 0.5:.1f}')


for land in ['Farmstead', 'Suburban edge', 'Industrial lot', 'Old city']:
    keys = [k for k in new if k[0] == land]
    for name, some in [('seeds 1001-1008', [k for k in keys if k[1] < 1009]), ('seeds 1009-1050', [k for k in keys if k[1] > 1008]), ('all 50', keys)]:
        for year in (6, 10):
            show(f'{land}, {name}, {year} years', some, year)
farm = [k for k in new if k[0] == 'Farmstead']
for cause in sorted({c for k in farm for m in (new[k], old[k]) for c in m['years'][-1]['adD']} - set(LEFT_ALIVE)):
    show(f'Farmstead, all 50, 10 years, {cause}', farm, 10, cause)
