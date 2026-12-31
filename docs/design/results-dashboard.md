# A results dashboard

Status: accepted and built (2026-12-24); see "What came of it". Written with
AI help and under review.

## In short

The old dashboard on claude.ai still opens, but it is out of date: its main
part shows version 40 and its experiments show version 73. The scripts that
filled it are lost.

Proposal: a new page on the live site, next to the simulator, that shows what
usually happens to a colony over ten years. A script builds it from the raw
output of a test batch, so a new batch means running one command. It is built
and tried first with the 32 maps we already have. The 100-map run then fills it.

The dashboard comes first for a reason: some charts need numbers that the
test batches do not save today. Adding them after a long run would mean
running it again.

## Terms

- **Map**: one simulated colony, on one landscape with one seed.
- **Batch**: many maps run with the same settings, by `tools/batch.mjs`. The
  output is one line of data per map.
- **Default**: the page's own starting settings.
- **Middle half**: the range that holds the middle 50% of maps.

This is not the Dashboard tab in the simulator, which shows the one colony
being watched.

## What the old one showed, and what we can show now

Read from the old dashboard's page on 2026-12-24.

| Section | In today's batch output? |
|---|---|
| Cats over time by landscape, with the spread between maps | yes |
| How the maps turned out: grew, shrank, fell under 10 cats, died out | yes |
| Mix of the six personality types by year | yes |
| Causes of adult death; what happens to kittens | yes |
| Cats coming and going | yes |
| Wildlife killed per cat | yes |
| Kitten survival and litters against real-world figures | yes |
| Mice over time | no |
| FeLV and FIV shares, share of toms | no |
| Average temperament, and how it drifts | only tameness and aggression, at the end |
| Coat colors at the start and the end | no |
| Experiments (no TNR, no animal control, and others) | not run on this version |

## Decisions

### 1. Where it lives

- **A. A page on the live site**, at `/results/`, linked from the simulator.
  It is one HTML file built from data in the repo, so it has a history, is
  reviewed in pull requests, and anyone can open it.
- B. The old claude.ai dashboard, refilled. Its link stays the same, but only
  you can open it now, and its data sits outside the repo.

Recommendation: **A**.

### 2. What it shows first

- **A. All sections of the old one except the experiments**, plus food put out
  per cat, since that is new. The top has one plain sentence and four numbers.
- B. A short version: cats over time, how maps turned out, causes of death,
  and the comparison with real colonies.

Recommendation: **A**.

### 3. The experiments section

The old experiments ran on version 73, and version 74 has a batch of 288 maps.
Too much has changed since for either to describe today's simulator.

- **A. Leave it out for now**, and add it when the experiments are run again.
- B. Show the version 74 results, marked as old.

Recommendation: **A**.

### 4. What batches should also save

- **A. Once a season: mice, share of adults with FeLV and FIV, share of toms,
  thin cats, average temperament, coat colors, and food put out.** This only
  reads the simulator and cannot change a run. A test will show that maps
  come out the same as before.
- B. Nothing new. The charts marked "no" above are dropped.

Recommendation: **A**.

### 5. How big the "100-map run" is

The handoff meant 100 maps on each of the four landscapes, so 400 maps, for
10 years each. Times are estimated from the last 32-map test (13.7 seconds of
computing per map per simulated year, 4 maps at a time).

- **A. 25 maps per landscape, 100 in all:** about 1 hour.
- B. 100 maps per landscape, 400 in all: about 4 hours.

The average number of cats differs between maps with a standard deviation of
9 to 27 cats, by landscape (32-map test, years 3 to 6). So the standard error
of a landscape's average would be about 2 to 5 cats with A and 1 to 3 with B.

Recommendation: **A** first. The run can be extended to B later without
repeating a map, since the script skips maps that are done.

## Order of work

1. Batches save the extra numbers. Check that runs do not change.
2. The build script and the page, filled with a new 32-map test (about 11
   minutes for 6 years). The page says how many maps it shows, and from which
   version. Pull request for Cho's review.
3. The 100-map run, on the version that is on the site then. Before it starts,
   Cho gets the exact plan. Then the page is rebuilt with it.

## What came of it

**2026-12-24, Cho's answer: build it as recommended** (option A everywhere).
Built the same day: `dashboard/` holds the page and `tools/build-results.mjs`
fills it. Two things differ from the plan. The four numbers at the top are the
cats at the end on each landscape. And the page checks itself: the script
stops if cats at the start, plus those that joined, minus those that left or
died, do not give the cats at the end on every map (cats away at the clinic
to be neutered are allowed for).

**2026-12-24, the 100-map run:** 25 maps per landscape, 10 years. Cho said to
stop there, because a limit on how many cats share a spot may change the
numbers. The page shows this run until then
(`notes/2026-12-24-100-map-run.md`).

**2026-12-25, the 200-map run:** after the limit on cats sharing a spot and the
bird change, Cho asked for 200 maps: 50 per landscape, 10 years. The page shows
this run (`notes/2026-12-25-200-map-run.md`).

**2026-12-27, the 200 maps again:** the same maps on the simulator with the
limit of 2 litters per nest and mothers that eat first. The page shows this run
(`notes/2026-12-27-200-map-rerun.md`).

**2026-12-28, the 200 maps again:** the same maps on the simulator with calmer
and more numerous birds. The page shows this run
(`notes/2026-12-28-200-map-rerun.md`).

**2026-12-29, the 200 maps again:** the same maps on the simulator where most
departing caretakers hand over the feeding. The page shows this run
(`notes/2026-12-29-200-map-rerun.md`).

**2026-12-30, the 200 maps again:** the same maps on the simulator with 4 bowls on
Industrial lots, hunting for fun and stress. The page shows this run
(`notes/2026-12-30-200-map-rerun.md`).

**2026-12-30, the 200 maps again:** the same maps on the simulator with gradual stress
effects and fewer stress points for seeing a coyote. The page shows this run
(`notes/2026-12-30-200-map-rerun-gradual-stress.md`).

## What a review found

**2026-12-30.** A second Claude, given only this note, its sources, the code, and the saved runs,
tried to break it. This is still Claude checking Claude and does not replace Cho's own review. The
time and spread arithmetic came out the same. The text above is left as it was written, so read it
with these corrections. Scripts: `results/design-note-reviews-2026-12-30/results-dashboard/`.

1. **The page's self-check now has one exception.** On Suburban edge map 1041 a death was counted
   twice, and `dashboard/source.json` lists it so that the build goes on. The cause is fixed
   (`notes/2026-12-30-deaths-counted-twice.md`).
2. **Decision 5 gives the precision of a different number.** "2 to 5 cats" is for the average over
   years 3 to 6. The page leads with cats at the end, which vary more: about 4 to 7 with option A
   and 2 to 3 with B, for the average. Each spread rests on only 8 maps.
3. **A batch can be extended only on the same version.** The script skips a map by landscape and
   seed alone, and no line records the version, so mixed versions would go unnoticed. No mixed batch
   was found. What came of it (2026-12-31): each line now names the version, and the script refuses
   to mix them (#154, `notes/2026-12-31-cat-count-and-batch-version.md`).
4. **The 100-map run took 101 minutes,** not about 1 hour.
5. **Mice over time were partly saved already,** once a year.

**Not verified:** the old dashboard on claude.ai.
