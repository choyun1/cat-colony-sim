# usage: python3 compare.py   (from the repo root)
# This run (simulator 3f06f86) against the earlier 200-map run of 2026-12-30
# (simulator 7608b53), from before gradual stress effects (PR 135) and fewer
# stress points for seeing a coyote (PR 137), paired by landscape and seed. Mean +- standard
# error over maps.
import gzip, json, os, statistics as st

HERE = 'results/default-200-maps-2026-12-30-gradual-stress/runs.jsonl'
OLD = 'results/default-200-maps-2026-12-30/runs.jsonl.gz'
LANDS = ['Farmstead', 'Suburban edge', 'Industrial lot', 'Old city', None]
DAY = 1200


def read(path):
    path = path if os.path.exists(path) else path + '.gz'
    opener = gzip.open if path.endswith('.gz') else open
    with opener(path, 'rt') as lines:
        return {(m['land'], m['seed']): m for m in map(json.loads, lines)}


def mean_se(values):
    return st.mean(values), st.stdev(values) / len(values) ** 0.5


# a cat-year here is one adult for 365 days of behavior, as on the results page
def kills(*kinds):
    return lambda m: sum(m['years'][-1]['kills'].get(kind, 0) for kind in kinds) / (m['years'][-1]['adT'] / DAY) * 365


MEASURES = {
    'cats at the end': lambda m: m['seas'][-1]['cats'],
    'cats, average over the run': lambda m: st.mean(s['cats'] for s in m['seas'][1:]),
    'birds killed per cat-year': kills('bird'),
    'mice killed per cat-year': kills('mouse'),
    'mammals killed per cat-year': kills('mouse', 'rat', 'rabbit'),
    'adults starved per 100 adult-years': lambda m: 100 * m['years'][-1]['adD'].get('Starved', 0) / (m['years'][-1]['adT'] / DAY / 40),
    'adults that left per 100 adult-years': lambda m: 100 * m['years'][-1]['adD'].get('Dispersed', 0) / (m['years'][-1]['adT'] / DAY / 40),
    'adult deaths per 100 adult-years': lambda m: 100 * sum(n for cause, n in m['years'][-1]['adD'].items() if cause not in ('Adopted', 'Dispersed', 'Removed')) / (m['years'][-1]['adT'] / DAY / 40),
    'caretaker departures': lambda m: m['years'][-1].get('crMoved', 0) + m['years'][-1].get('crStopped', 0),
    'year 6 to 10 change in cats': lambda m: m['seas'][40]['cats'] - m['seas'][24]['cats'],
    'kittens born a year': lambda m: m['years'][-1]['births'] / m['years_run'],
    'kittens surviving to adulthood, %': lambda m: 100 * m['summary']['Kittens surviving to adulthood'],
    'kittens dead per 100 born': lambda m: 100 * sum(n for cause, n in m['years'][-1]['kD'].items() if cause not in ('Adopted', 'Dispersed', 'Removed')) / m['years'][-1]['births'],
    'kittens starved per 100 born': lambda m: 100 * m['years'][-1]['kD'].get('Starved', 0) / m['years'][-1]['births'],
    'thin adults at the season ends, %': lambda m: 100 * sum(s['thin'] for s in m['seas'][1:]) / max(1, sum(s['adults'] for s in m['seas'][1:])),
    'adults with FeLV at the end, %': lambda m: 100 * m['seas'][-1]['felv'] / max(1, m['seas'][-1]['adults']),
}
for index, kind in enumerate(['Bully', 'Gremlin', 'Bold', 'Mellow', 'Loner', 'Hider']):
    MEASURES[f'{kind} cats at the end, % of cats'] = lambda m, index=index: 100 * m['seas'][-1]['ty'][index] / max(1, m['seas'][-1]['cats'])

new, old = read(HERE), read(OLD)
print(f'{len(new)} maps in the new run, {len(old)} in the old one')
for land in LANDS:
    keys = [k for k in new if land in (None, k[0])]
    pairs = [k for k in keys if k in old]
    ends = [new[k]['seas'][-1]['cats'] for k in keys]
    starts = [new[k]['seas'][0]['cats'] for k in keys]
    late = [new[k]['seas'][40]['cats'] - new[k]['seas'][24]['cats'] for k in keys]
    print(f"\n{land or 'All'}: {len(keys)} maps, median end {st.median(ends)}, "
          f"grew {sum(e > 1.25 * s for e, s in zip(ends, starts))}, shrank {sum(e < 0.75 * s for e, s in zip(ends, starts))}, "
          f"ever under 10 {sum(new[k]['minC'] < 10 for k in keys)}, ever at 0 {sum(new[k]['minC'] == 0 for k in keys)}, "
          f"year 6 to 10 {mean_se(late)[0]:+.1f} +- {mean_se(late)[1]:.1f}")
    for name, measure in MEASURES.items():
        value = mean_se([measure(new[k]) for k in keys])
        change = mean_se([measure(new[k]) - measure(old[k]) for k in pairs])
        before = st.mean(measure(old[k]) for k in pairs)
        print(f'  {name}: {value[0]:.1f} +- {value[1]:.1f}; on the {len(pairs)} shared maps, was {before:.1f}, change {change[0]:+.1f} +- {change[1]:.1f}')
