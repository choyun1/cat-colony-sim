# How many cats share one spot today

8 maps (4 landscapes x seeds 1001 and 1002) for 6 years at the default
settings, main at f1b8480. For `docs/design/cats-sharing-a-spot.md`.

- `measure-piles.mjs`: 20 times a day, counts the cats within 16 px of each
  cat (itself included) and notes what is there: a perch, tree, building,
  bowl and so on. It only reads the state. Final cat counts and biggest piles
  match the same 8 maps of the feeding test
  (`results/feeding-by-colony-size-2026-12-24/`).
- `summarize-piles.py`, `summary.txt`: mean ± standard error over the 8 maps,
  with the lowest and highest map in brackets. For sleeping cats a group is
  the sleepers only; for awake cats it is every cat nearby. "shed" is any
  building except a cat house: sheds, houses, barns and warehouses.
- Kittens in the nest are not measured themselves, but count as neighbors.
- The per-map counts are not kept here; run the script to get them again.
