# Longer-lasting cat flu immunity, before and after

The note is `notes/2026-12-22-lasting-cat-flu-immunity.md`. All files are the
32-map Default test (4 landscapes x seeds 1001 to 1008 x 6 years).

- `default-after.jsonl`: the new version, from `tools/batch.mjs`.
- `default-before.jsonl`: the version before it (commit ff4a6ba), summary and
  death counts only. Its births and deaths equal
  `results/simulation-bug-fixes-2026-12-22/default-after.jsonl` on all 32
  maps. It was run again because "Kittens surviving to adulthood" uses a
  newer formula since then.
- `compare-default.txt`: `tools/batch.mjs compare` of the two.
- `record-illness.mjs`, `compare-causes.py`, `compare-causes.txt`: every cat
  flu bout and death with the cat's age, for the per-adult-year numbers. The
  script's variants (no cat flu, no illness deaths, `lasting`) patch a
  temporary copy of the page before this change; `lasting` gives the same
  births and deaths as `default-after.jsonl` on all 32 maps.
