# A dog can no longer reach a cat that is away at the vet

Ticket #159. Made with AI help and under review.

**The bug.** When a caretaker takes a cat to the vet or to be neutered, or a trap catches it for neutering, the
cat leaves the map for 0.6 to 3 days. A dog that was already chasing it kept running to where the cat had been,
and could bite or kill it there. A cat killed that way never came back, and its death was not counted, because
`checkTraps` drops dead cats from the list of cats that are away (`notes/2026-12-30-deaths-counted-twice.md`).

**Who could do it.** From reading the code:

- **Dogs** remember the cat they chase from tick to tick. This is the case that was seen.
- **A mother driving a tom away from her kittens** remembers him in the same way, and could hurt him while he
  was away. Seen once as a mother heading for a tom that was away, never as an injury.
- **Other cats and adopters** could still meet a cat in the tick it left the map, because the grid used to find
  who is near was filled before it left. They could fight it or adopt it. This was not seen.
- **Coyotes, foxes, raccoons, skunks, and birds of prey** pick a cat anew each tick from those on the map, so they
  could not.

**What changed** (`src/sim/step.js`). A dog gives up the chase, and a mother stops driving a tom away, when the
cat is taken away. A cat that leaves the map is also taken out of the grid at once (`removeFromGrid` in
`src/sim/spatial-grid.js`). It is a bug fix, so there is no source for it.

A cat stays on the map until the tick after a caretaker picks it up. It can still be hurt in that moment, as
before, and a death then is counted once.

**Result: the bug.**

- **The map from the ticket** (Old city 1035, 160 days, on the version where it was found, 3f06f86): 1 cat missing
  from the records without the fix, 0 with it.
- **How rare it is.** On current main without the fix, 16 maps (4 landscapes x seeds 1001 to 1004) x 2 years had
  449 stays away and no cat hurt. Old city 1035 x 4 years had 122 stays and one bite, by a dog. With the fix there
  were 470 and 129 stays, and no cat hurt. In the 200 maps of 10 years, 1 death was missing. Bites there were not
  counted.
- **New test in `tools/smoke.mjs`:** it puts a dog in mid-chase on a cat that is away, every tick until the cat
  returns. Without the fix the cat is wounded on the first tick. With it the cat comes back unhurt after 720.

**Result: main with the kitten fix and the back-and-forth fix together.** #157 and #158 had each been tested on 32 maps,
but not together. This is the 32-map Default test (4 landscapes x seeds 1001 to 1008, 6 years of 40 days), paired
by map, mean ± standard error. "Neither" is `results/coyote-sighting-points-2026-12-30/default-after.jsonl.gz`,
"Both" is main at 6741610, and "Fixed" adds this fix.

| Measure | Neither | Both | Both minus neither | Fixed | Fixed minus both |
|---|---|---|---|---|---|
| Cats, average over the run | 95.4 | 94.0 | -1.5 ± 3.4 | 93.2 | -0.8 ± 3.8 |
| Cats at the end | 98.2 | 95.4 | -2.8 ± 8.4 | 99.2 | +3.8 ± 7.0 |
| Adult deaths per 100 adult-years | 21.7 | 21.8 | +0.1 ± 1.2 | 20.2 | -1.7 ± 0.9 |
| Adults that left, per 100 adult-years | 23.6 | 23.8 | +0.2 ± 2.0 | 22.7 | -1.1 ± 2.1 |
| Kitten deaths per 100 born | 61.6 | 62.5 | +0.9 ± 0.9 | 61.4 | -1.1 ± 0.9 |
| Kittens that grew up tamer, per 100 born | 29.5 | 37.7 | +8.2 ± 1.7 | 39.6 | +1.9 ± 0.9 |
| Vet trips per 100 adult-years | 1.43 | 1.35 | -0.08 ± 0.15 | 1.89 | +0.54 ± 0.15 |

Cats on average over the run, by landscape (8 maps each):

| Landscape | Neither | Both | Both minus neither | Fixed | Fixed minus both |
|---|---|---|---|---|---|
| Farmstead | 82.8 | 77.5 | -5.3 ± 6.2 | 77.7 | +0.2 ± 7.6 |
| Suburban edge | 83.3 | 73.3 | -10.0 ± 4.6 | 76.0 | +2.8 ± 8.7 |
| Industrial lot | 71.0 | 77.3 | +6.3 ± 9.7 | 70.8 | -6.6 ± 10.2 |
| Old city | 144.7 | 147.8 | +3.1 ± 5.0 | 148.2 | +0.4 ± 3.5 |

**What it means.** The two changes together do not measurably change the number of cats, and the kitten fix still
works. Old city's drop in the test of #157 (-6.0 ± 2.8) is gone, which fits chance. This fix does not measurably
change the number of cats either.

**What limits it.**

- A change of about 7 cats on average either way is not ruled out.
- Suburban edge has fewer cats with both changes, at 2.2 standard errors. With four landscapes compared, that can be chance,
  but it was not tested further.
- With the fix, vet trips rose by 3.6 standard errors, and neuterings by hand by 2.5. No way was found for this fix to cause
  either: it changes only who is near for one tick, and rare chases. Vet trips also moved by about 2 standard errors
  between the last few versions (1.43, 1.89, 1.35, and 1.89 per 100 adult-years). It is probably chance, but it is
  worth a look in the next large run.

**Checks.** The fix changes which cats are near in the tick a cat leaves, so runs drift apart after the first such
tick. New traces were recorded (33 cases) and match when checked again. The smoke test reports `errors []`. The fuzz test
reports only `stalled`, the known kind, 8 times (6 before). The type, format, and build checks pass.

Files: `results/cats-away-are-safe-2026-12-30/`. Its `default-after.jsonl.gz` is the newest 32-map baseline.
