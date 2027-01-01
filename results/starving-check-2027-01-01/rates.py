# Compares starving on main of 2027-01-01 with earlier versions, paired by map.
#   python3 results/starving-check-2027-01-01/rates.py
import gzip
import json
import statistics

BUGS = "results/smaller-bugs-2026-12-31/"
WATER = "results/stuck-at-water-2026-12-31/"
BASELINE = "results/starving-baseline-2026-12-31/"
PACE = "results/pace-of-needs-2026-12-31/"
HERE = "results/starving-check-2027-01-01/"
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


def deaths(counts):
    return sum(n for cause, n in counts.items() if cause not in EXITS)


def per_100_adult_years(run, count):
    return 100 * count / average(run, "adults") / YEARS


MEASURES = {
    "starved, % of all deaths": lambda r: 100 * end(r)["deaths"]["Starved"] / deaths(end(r)["deaths"]),
    "starved per 100 cat-years": lambda r: 100 * end(r)["deaths"]["Starved"] / average(r, "cats") / YEARS,
    "adults starved per 100 adult-years": lambda r: per_100_adult_years(r, end(r)["adD"].get("Starved", 0)),
    "adult deaths per 100 adult-years": lambda r: per_100_adult_years(r, deaths(end(r)["adD"])),
    "kittens starved per 100 born": lambda r: 100 * end(r)["kD"].get("Starved", 0) / end(r)["births"],
    "kittens born, per map": lambda r: end(r)["births"],
    "cats, average": lambda r: average(r, "cats"),
}


def compare(title, a, b, first, last, land=None):
    maps = [m for m in a if first <= m[1] <= last and land in (None, m[0])]
    print(f"\n{title}, seeds {first} to {last}{', ' + land if land else ''} ({len(maps)} maps)")
    for name, measure in MEASURES.items():
        old, new = [measure(a[m]) for m in maps], [measure(b[m]) for m in maps]
        gaps = [y - x for x, y in zip(old, new)]
        error = statistics.stdev(gaps) / len(gaps) ** 0.5
        print(
            f"  {name:36}{statistics.mean(old):7.2f}{statistics.mean(new):7.2f}"
            f"{statistics.mean(gaps):+7.2f} ± {error:.2f}"
        )


before = load(WATER + "default-before.jsonl.gz", BUGS + "seeds-1009-1016-before.jsonl.gz")
bug_fixes = load(BUGS + "seeds-1009-1016-after.jsonl.gz")
crossings = load(BASELINE + "main-before-thirst-seeds-1009-1016.jsonl.gz")
newest = load(PACE + "default-after.jsonl.gz", HERE + "main-seeds-1009-1016.jsonl.gz")

for seeds in (1001, 1008), (1009, 1016), (1001, 1016):
    compare("Before to newest", before, newest, *seeds)
compare("Step 1, the five smaller fixes", before, bug_fixes, 1009, 1016)
compare("Step 2, stuck at water and road crossings", bug_fixes, crossings, 1009, 1016)
compare("Step 3, drinking, rain, and quicker trips", crossings, newest, 1009, 1016)
for land in sorted({m[0] for m in before}):
    compare("Before to newest", before, newest, 1009, 1016, land)
