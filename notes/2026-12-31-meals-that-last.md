# A setting for meals that last

Requested by Cho for Clowder City, the game built on this simulator
([ticket 44](https://github.com/choyun1/clowder-city/issues/44) there). The reasons and the trials are in
`docs/design/longer-meals.md`. Nothing changes while the setting is left out, which is the default. Written with AI
help and under review.

## What changed

With `P.mealTicks` set, a cat that gets food at a bowl or scrap pile goes up to it and eats there for that many ticks.
It is served for as long as it stands there. Clowder City will use 16 ticks, which are 1.2 seconds at its Normal speed.

- The meal starts with the first bout. The cat has 12 ticks to come within 14 px of the bowl, and otherwise eats where it stands.
- A scare, another task, an empty bowl, or a bowl that is taken in ends the meal. What the cat has eaten stays eaten.
- During a meal, a cat does not choose anything else, wash, or get washed, and it does not walk up to a caretaker.
- It may wash 12 ticks after its meal ends. Without the setting, it is 12 ticks after its last bout.
- On the map, a cat lowers its head and chews for exactly as long as it stands at the bowl to eat.

The setting is not on the page. It is not among the defaults in `P` either, because the golden traces hold all of
those, and they would have had to be recorded again for no change in behavior.

## Checks

- Replay test (`trace.mjs check`), with the setting left out: all 33 golden traces match, with no new recordings.
- Smoke test: no errors. A new step (13) checks on one map and one day that cats stay still at the bowl for up to 16
  ticks with the setting, and that none do without it.
- Fuzz test, with the setting left out: `stalled` four times. The page from `main` gives the same output.
- Fuzz test, with 16 ticks in every run: `stalled` eight times and `off-map` once. The second is a cat 2 px below the
  bottom edge. I followed that run, and each time a cat left the map it had just leapt 18 px away from a car, without
  a meal. The leap does not stop at the edge of the map, with or without the setting ([ticket 187](https://github.com/choyun1/cat-colony-sim/issues/187)).
- The 32-map test was not run again. The trials in the design note had it for an earlier form of the rule, without the end at an
  empty bowl.
