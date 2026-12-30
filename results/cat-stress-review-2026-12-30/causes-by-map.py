# usage: python3 results/cat-stress-review-2026-12-30/causes-by-map.py   (from the repo root)
# Average stress points from chases (dog and coyote) and from resting among cats
# that are not friends, averaged over maps, paired, mean +- standard error.
import gzip, json, statistics as st

with gzip.open('results/cat-stress-levels-2026-12-30/levels.jsonl.gz', 'rt') as lines:
    maps = [json.loads(line) for line in lines]


def points(one_map, causes):
    stress = one_map['stress']
    return sum(stress['from'][cause] for cause in causes) / stress['groups']['all'][0]


for land in ('Farmstead', 'Suburban edge', 'Industrial lot', 'Old city', None):
    chosen = [m for m in maps if land in (None, m['land'])]
    chase = [points(m, ('dog', 'coyote')) for m in chosen]
    crowd = [points(m, ('crowd',)) for m in chosen]
    gap = [a - b for a, b in zip(chase, crowd)]
    print(f"{land or 'All':15} chase {st.mean(chase):.2f}  crowd {st.mean(crowd):.2f}  chase - crowd {st.mean(gap):+.2f} +- {st.stdev(gap) / len(gap) ** 0.5:.2f}")
