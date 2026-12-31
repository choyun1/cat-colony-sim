# Compares starving on main before and after the changes of 2026-12-31.
#   python3 results/starving-baseline-2026-12-31/rates.py
import gzip
import json
import statistics

BUGS = "results/smaller-bugs-2026-12-31/"
WATER = "results/stuck-at-water-2026-12-31/"
HERE = "results/starving-baseline-2026-12-31/"
YEARS = 6
EXITS = ("Adopted", "Dispersed", "Removed")  # not deaths


def load(*paths):
    maps = {}
    for path in paths:
        with gzip.open(path, "rt") as lines:
            for run in map(json.loads, lines):
                maps[run["land"], run["seed"]] = run
    return maps


def end(run):
    return run["years"][-1]  # the counts are totals since the start


def average(run, kind):
    return statistics.mean(season[kind] for season in run["seas"])


MEASURES = {
    "starved per 100 cat-years": lambda r: 100 * end(r)["deaths"]["Starved"] / average(r, "cats") / YEARS,
    "adults starved per 100 adult-years": lambda r: 100 * end(r)["adD"].get("Starved", 0) / average(r, "adults") / YEARS,
    "adult deaths per 100 adult-years": lambda r: 100
    * sum(n for cause, n in end(r)["adD"].items() if cause not in EXITS)
    / average(r, "adults")
    / YEARS,
    "killed by cars, per map": lambda r: end(r)["deaths"].get("Hit by car", 0),
    "cats, average": lambda r: average(r, "cats"),
}
before = load(WATER + "default-before.jsonl.gz", BUGS + "seeds-1009-1016-before.jsonl.gz")
after = load(
    HERE + "main-before-thirst-seeds-1001-1008.jsonl.gz",
    HERE + "main-before-thirst-seeds-1009-1016.jsonl.gz",
)
thirst = load(HERE + "main-with-thirst-seeds-1001-1008.jsonl.gz")


def compare(title, a, b, first, last):
    print(f"\n{title}, seeds {first} to {last}")
    maps = [m for m in a if first <= m[1] <= last]
    for name, measure in MEASURES.items():
        old, new = [measure(a[m]) for m in maps], [measure(b[m]) for m in maps]
        gaps = [y - x for x, y in zip(old, new)]
        error = statistics.stdev(gaps) / len(gaps) ** 0.5
        print(
            f"  {name:36}{statistics.mean(old):7.2f}{statistics.mean(new):7.2f}"
            f"{statistics.mean(gaps):+7.2f} ± {error:.2f}   ({len(maps)} maps)"
        )


for seeds in (1001, 1008), (1009, 1016), (1001, 1016):
    compare("d87a149 to e20ba48", before, after, *seeds)
compare("e20ba48 to drinking in passing", after, thirst, 1001, 1008)
