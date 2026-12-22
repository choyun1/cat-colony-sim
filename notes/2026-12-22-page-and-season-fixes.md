# Page, season length and help text fixes

The last part of the bug hunt of 2026-12-22. At the default settings the
simulation does not change: the golden traces match.

**What changed**

1. **Season length is now a map option.** The slider changed the calendar at
   once, but how fast cats grow up, age and carry kittens only at the next
   restart, so the two disagreed in between. It now waits for Generate map,
   like the starting season.
2. **Rabbits follow the season length.** How long a young rabbit can be
   caught, and how soon a missing grown rabbit is replaced, were worked out
   once, when the page loaded, for 10-day seasons. This changes the
   simulation at other season lengths.
3. **Settings are locked during a batch run.** A batch swaps settings in and
   out, so a change made while it ran was lost, or leaked into the runs,
   while the controls still showed it.
4. **The personality chart has the right days.** Older samples are thinned
   out after 80 days, but the chart spread them evenly, so events in the
   first part of a long run were drawn too early. Each sample now carries
   its day.
5. **Kitten survival** (Reality check and the batch table) counts kittens
   born here that grew up, out of those that grew up or died. Before,
   kittens that were adopted or taken away counted as survivors, and the
   deaths of kittens not born here were subtracted too. In one 90-day
   run: 25.9% now, 26.9% by the old formula. The "Kittens surviving to
   adulthood" row of older batch files uses the old formula, so do not
   compare that row between a page before this change and one after it.
6. **A cat's panel and card** list bowls, scrap spots and water spots
   separately (scrap spots counted as bowls), say "At the vet" for a cat at
   the vet, and have texts for a mother defending her kittens and for a cat
   that keeps away from wild animals or takes food from a passer-by.
7. **Help text**: old names (Random map, New map, Climate slider, Stats
   panel) and the old "3% switch type at random" are gone, and the second
   Sleep section is now "Naps and sleep debt".

**Checks.** The golden traces compare the whole state, and each personality
sample now has a day in it, so they had to be re-recorded. With that one
number taken out again, all 33 old traces match at every checkpoint. Smoke
test: `errors []`. Fuzz test (16 runs x 20 days): only the known `stalled`
kind, 36 flags against 16 before. The fuzz test draws its settings in the
order of the sliders on the page, so moving a slider gave every run new
settings. 35 of the flags are in one crowded run (about 300 cats), and the
old simulation gives the same 35 with those settings. Season length, the lock
during a batch, Cancel and the cat panel were also tried in a browser.
