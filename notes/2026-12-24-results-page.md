# A results page on the live site

**What changed.** The live site has a second page,
https://choyun1.github.io/cat-colony-sim/results/, that shows what usually
happens to a colony: cats over time, how maps turned out, causes of death,
kittens, traits, food, prey, and a comparison with real colonies.
`tools/build-results.mjs` builds it from the raw output of one batch. The
simulator links to it. It replaces the old claude.ai dashboard, whose main part
showed version 40. Design note: `docs/design/results-dashboard.md`.

`tools/batch.mjs` saves more per season: adult toms, adults with FeLV or FIV,
thin adults, cats at the clinic, mice, average traits, coat colors and food put
out.

**The simulator does not change.** The 32-map test with the new batch tool
gave the same results as the last one on all 32 maps
(`results/default-2026-12-24/`).

**The page checks its numbers.** The build stops if cats at the start, plus
those that joined, minus those that left or died, do not give the cats at the
end on every map. At first it failed on several maps, by 1 to 3 cats.
Those cats were at the clinic to be neutered, off the map for a while. The check
now allows for them.

**What the first page shows** (32 maps, 6 years): the middle map ends with
68.5 cats, 26 maps grew by more than a quarter, and 1 shrank by more than a
quarter. That one (Industrial lot, seed 1006) ran out of cats after its
caretaker left, and strays moved in again. All but one of the eight real-world measures fall in their
plausible range. Birds are the exception: a cat kills about 4 a year,
against 23 to 46 in studies (Loss et al. 2013).

These results were produced with AI help and are under review.
