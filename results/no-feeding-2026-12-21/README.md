# No-feeding test, 2026-12-21

32-map Default test (`tools/batch.mjs`, 4 landscapes x seeds 1001 to 1008,
6 years), page at the commit that adds the `autoBowls` setting.

- `default.jsonl`: default settings (copied from `results/hunting-2026-12-21/after.jsonl`; same behavior, checked by the golden traces).
- `no-feeding.jsonl`: `--set care=false --set autoBowls=false` (no caretakers, bowls stay empty; TNR, adopters, strays and dumped pets as default).
- `no-feeding-no-people.jsonl`: also `adopt=false tnrMode=Off ac=false imm=0 dump=0 kitadopt=false` (no people at all, no newcomers).
- `no-feeding-no-people-old-prey.jsonl`: as above on a page with `PREY_V` 10 and `dodge` 0.5 (the values before 2026-12-21).
- `compare.txt`: paired comparisons.
