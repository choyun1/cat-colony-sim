# Cats that are away at the vet are safe, before and after

The result is in `notes/2026-12-30-dog-bites-cat-at-vet.md`. Made with AI help and under review.

- `default-before.jsonl.gz`, `default-after.jsonl.gz`: `tools/batch.mjs run`, 4 landscapes x seeds 1001 to 1008, 6 years,
  default settings. "Before" is main at 6741610, and "after" adds the fix.
- `compare-both-changes.txt`: `python3 -I compare.py` on
  `results/coyote-sighting-points-2026-12-30/default-after.jsonl.gz` (before #157 and #158) and `default-before.jsonl.gz`,
  both unzipped. It shows the two changes together.
- `compare-fix.txt`: the same for `default-before.jsonl.gz` and `default-after.jsonl.gz`.
- `away-hurt.mjs`: counts, on each map, the stays away at the vet or clinic, the wounds and deaths during them, and the cats
  missing from the records at the end. It lists a death in the tick a cat comes back too, such as the one from FeLV on
  Industrial lot 1002, which the records do count.
- `away-hurt-before.jsonl`, `away-hurt-after.jsonl`: its output for seeds 1001 to 1004 on 4 landscapes, 2 years, and
  for Old city 1035, 4 years, on the same two versions.
- `ticket-map-before.jsonl`, `ticket-map-after.jsonl`: its output for Old city 1035, 4 years, on 3f06f86 without and
  with the fix.
- `who-bit.mjs`: shows that a dog was behind the one bite on Old city 1035 without the fix.
