# Hunting for fun, before and after

The note is `notes/2026-12-29-hunting-for-fun.md`. "Before" is `main` at 61ca3e0. All
runs are 6 years, from `tools/batch.mjs`, on the four landscapes.

- `default-after.jsonl.gz`: the 32-map Default test (seeds 1001 to 1008). Its "before" is
  `results/four-bowls-industrial-2026-12-29/default-after.jsonl.gz`.
- `more-maps-before.jsonl.gz`, `more-maps-after.jsonl.gz`: 64 more maps (seeds 1009 to
  1024), run because the first 32 showed fewer cats.
- `summary-32-maps.txt`, `summary-96-maps.txt`: kills, cats and deaths, from `cmp.py`.
- `cats-64-new-maps.txt`, `cats-96-maps.txt`: cat numbers by landscape and year, from
  `cats.py`. Its row "maps with crMoved/crQuit" counts maps where a caretaker moved away.
- `make.py`: makes the tested copy (`rec.html`) from the built page at 61ca3e0.

**How the "after" maps were made.** They were run on that copy, before the change was
written into `src/`. The new version was then run on 6 of the same maps, listed in the
note, and gave the same cats, kills and deaths.
