# Shorter caretakers' rounds, before and after

Before: commit 235ee6a (1,200-tick day). After: caretakers walk 6 px a tick
instead of 2.4 and wait 10 to 30 ticks at a bowl instead of 30 to 90. The
note is `notes/2026-12-22-shorter-caretaker-rounds.md`.

- `default-after.jsonl`, `compare-default.txt`: the 32-map Default test
  (4 landscapes x seeds 1001 to 1008 x 6 years). Its "before" is
  `results/longer-days-switch-2026-12-22/default-after.jsonl`; the golden
  traces show that the simulation had not changed since.
- `one-year.jsonl`, `compare-one-year.txt`: 16 maps x 1 year (seeds 1001 to
  1004) with rounds, treats and trust measured. `a` is before, `b` after.
  Made with `probe.mjs` (copy it to `tools/` to run it) and
  `compare-probe.py`.
