# Scripts from the reviews of the design notes

For the sections "What a review found" in `docs/design/`, except `cat-stress.md`, whose review is in
`results/cat-stress-review-2026-12-30/`. One folder per note. Repository at 3f06f86. Made with AI help
and under review.

The scripts are kept as they were run. Each ran from the top of its own clone with the script in a
folder named `scratch/`, and some name that clone's path (`/tmp/rev/<note>/`), so change the paths
to run one again. They read the saved batches in `results/`, except these, which open a page of the
simulator in a browser:

- `caretaker-food/scale.mjs`: how much food caretakers put out by season, 8 maps for a year.
- `cats-sharing-a-spot/`: `spots.mjs` recounts the resting spots, `piles-sleep.mjs` the groups of sleeping cats.
- `prey-only-hunting/hunts-check.mjs`: how each hunt ends and which ones are kills, 6 maps for 10 days.
- `refactor-and-pages/`: `exp5-check.mjs` compares the recovered v74 with the saved v74 runs, and
  `refactor-traces.mjs` compares versions on the Classic map.
- `webpage-redesign/`: heights and widths of the page, and how far apart the collar colors are.
