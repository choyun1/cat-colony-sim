# Each change gets its own notes file

- **What changed:** new notes go in `notes/`, one file per change, instead of
  at the end of `notes/NOTES.md`. How to name and write one is in
  `notes/README.md`. `NOTES.md` stays as it was, apart from its opening
  lines, and gets no new entries.
- **Why:** every pull request added to the end of the same file, so any two
  that were open together conflicted there.
- **Why the old entries were not split up:** about 50 code comments and
  documents point at `NOTES.md` by date, and those still work.
- **What this does not fix:** two open changes to the simulator can still
  conflict in the built page (`sim/colony.html`) and in the recorded traces
  (`tests/golden/traces.json`).
- **Behavior:** unchanged. Only text files changed.
