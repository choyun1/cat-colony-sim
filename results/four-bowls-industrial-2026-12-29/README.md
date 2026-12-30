# Four bowls on industrial lots, before and after

The note is `notes/2026-12-29-four-bowls-on-industrial-lots.md`. "Before" is `main`
at 18bdb9c, whose simulation is the same as in
`results/caretaker-handover-2026-12-29/default-after.jsonl.gz`.

- `industrial-before.jsonl.gz`, `industrial-after.jsonl.gz`: 16 Industrial lot maps
  (seeds 1001 to 1016), 6 years, from `tools/batch.mjs`. Seeds 1001 to 1008 of
  "before" are copied from the file above.
- `default-after.jsonl.gz`: the 32-map Default test of the new version.
- `compare-industrial.txt`, `compare-default.txt`: `tools/batch.mjs compare`.
- `rates.txt`: kills per cat and deaths, from `rates.py`.
- `diagnosis-probe.mjs`: the script behind the diagnosis in the note.

**How the "after" maps were made.** They were run on the old simulator with the
Number of stations setting at 4, which does the same thing on an Industrial lot. 4 of
them (seeds 1001, 1004, 1007, 1012) were rerun on the new version and are identical.
The other three landscapes should not change, so their 24 maps are copied; one of each
(seed 1003) was rerun and is identical.
