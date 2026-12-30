# Checks made for the review of the cat stress note

For `docs/design/cat-stress.md`, "What a review found". Simulator at 30a26db. Made with AI help
and under review.

- `causes-by-map.py`, `.txt`: stress points from chases and from resting among cats that are not
  friends, averaged over the 32 maps of `results/cat-stress-levels-2026-12-30/`.
- `coyote-events.mjs`, `.txt`: coyote stress events, and how many were followed by a coyote going
  for that cat. 4 landscapes, seed 1001, the first 60 days, so one map each.
- `fixed-80-minus-20.txt`: every weaned cat held at stress 80 or 20, 32 maps x 2 years. The
  script, patch and runs are in the project folder, `diagnostics/cat-stress-fixed-2026-12-30/`.
