# How the change in starving from d87a149 to e20ba48 is spread over the 64 maps.
#   python3 results/starving-baseline-2026-12-31/spread.py
import contextlib
import io
import statistics

with contextlib.redirect_stdout(io.StringIO()):
    from rates import MEASURES, YEARS, after, average, before, end

starved = MEASURES["starved per 100 cat-years"]


def by_car(run):
    return 100 * end(run)["deaths"].get("Hit by car", 0) / average(run, "cats") / YEARS


maps = list(before)
start = [starved(before[m]) for m in maps]
rise = [starved(after[m]) - starved(before[m]) for m in maps]
cars = [by_car(after[m]) - by_car(before[m]) for m in maps]
first = [gap for m, gap in zip(maps, rise) if m[1] <= 1008]
other = [gap for m, gap in zip(maps, rise) if m[1] > 1008]
error = ((statistics.variance(first) + statistics.variance(other)) / 32) ** 0.5
print(f"rise in starving and its level before: correlation {statistics.correlation(rise, start):.2f}")
print(f"rise in starving and change in deaths by car: correlation {statistics.correlation(rise, cars):.2f}")
print(f"the two sets of maps differ by {(statistics.mean(first) - statistics.mean(other)) / error:.1f} standard errors")
