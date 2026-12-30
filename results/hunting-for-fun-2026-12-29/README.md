# Trials of cats hunting for fun

For `docs/design/hunting-for-fun.md`. 16 maps each: 4 landscapes x seeds 1001 to
1004, 2 years, on copies of the simulator at 2e991f1. The simulator is unchanged.

- `make-copies.py`: writes the test copies from `sim/colony.html`.
- `base` the current version, `urge1` a daily urge to hunt, `urge1low` the same with
  `FED_HUNTING` 0.03, `fed02` `FED_HUNTING` 0.2 and no urge (`tools/batch.mjs run`).
- `summary.txt`, from `summary.py`: kills per adult cat per year (daily rate x 365),
  with the difference from `base`, paired by map, ± standard error. "Fun" kills come
  from the urge, "fed" ones from other cats at 35 or more energy.
