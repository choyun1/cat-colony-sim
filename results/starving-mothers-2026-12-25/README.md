# Why mothers starve in untreated Old city (2026-12-25)

Data behind `docs/design/starving-mothers.md`. The simulator was not changed: each idea ran on a
patched copy of the page at 60f6c74. Produced with AI help, under review.

- `mothers.mjs`: the runs. Old city, maps 1001 to 1008, 6 years, the first 2 not counted; newcomers on;
  neutering program, adoption, animal control and rehoming off. `VARIANT=name` picks the change; the
  file says what each one does. More food and more bowls are the settings `--set food=2` and `--set st=4`.
- `runs.jsonl.gz`: every run, with the name in `variant` ("all" ran with `st=4 food=2`).
- `an.py`: the tables. It takes one uncompressed file per variant, the unchanged runs first.
- `summary.txt`: its output. Differences are paired by map, mean ± standard error; `*` is 2 or more standard errors.
- `queue.mjs`: how hungry cats spend a day looking for food (2 maps, 3 years each, the last 2 counted).

`mothers.mjs` and `queue.mjs` need `REPO=<repo root with npm ci done>/`.
