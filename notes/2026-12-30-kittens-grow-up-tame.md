# Caretakers tame kittens as much as before their rounds got shorter

Fixes issue 140, at Cho's go. Made with AI help and under review.

**How kittens grow up tame.** Every 10 ticks, the sim checks whether a person is near each kitten that is not yet
weaned: a caretaker or adopter within 70 px, or a passer-by within 50 px once it is out of the nest. Each time
adds one count of handling. At weaning (8.3 weeks) the kitten's tameness, from 0 to 1, goes up by 0.3 x counts / 40,
and by 0.3 at most. The sim says a kitten "grew up tamer" if it gained more than 0.05, which takes 7 counts.

**What was wrong.** On 2026-12-22 caretakers began to walk 6 px a tick instead of 2.4 and to wait 10 to 30
ticks at a bowl instead of 30 to 90. The checks for treats and trust were made about 3 times as frequent to make
up for it, but the check for handling was not.

**What changed.** A caretaker near a kitten now gives 3 counts per check. Adopters and passers-by, whose pace did
not change on that day, still give 1. The code is `handlingNear` in `src/sim/step.js`.

**Is that the cause?** Yes, tested by putting the old, slow rounds back into today's sim (16 maps x 2 years):

| Version | Checks with a caretaker near, per 100 kitten-days | Average gain in tameness | Grew up tamer, per 100 born |
|---|---|---|---|
| Today | 45.5 | 0.131 | 36.2 |
| Today with the old, slow rounds | 135.5 | 0.150 | 41.0 |
| With the fix | 47.3 (x 3 counts = 142) | 0.165 | 42.7 |

These figures pool all kittens. Paired by map, the slow rounds give +6.7 ± 2.8 per 100 born over today, and the
fix gives +8.4 ± 1.8. The slow rounds give 3.0 times as many checks, which is where the 3 comes from. About 4 in 5
checks with a caretaker near come while the caretaker walks past, not while they wait at a bowl, so the faster walk mattered
more than the shorter wait named in the issue.

**Result**, 32 maps x 6 years (4 landscapes x seeds 1001 to 1008), paired by map, mean ± standard error. A year
is 40 sim days.

| Measure | Before | After | Difference |
|---|---|---|---|
| Kittens that grew up tamer, per 100 born | 29.5 | 39.5 | +10.0 ± 1.7 |
| Average tameness of adults at the end, 0 to 1 | 0.54 | 0.54 | -0.00 ± 0.01 |
| Adopted in any way, per 100 adult-years | 12.3 | 12.7 | +0.4 ± 0.6 |
| Adult deaths per 100 adult-years | 21.7 | 20.2 | -1.6 ± 0.9 |
| Adults that left, per 100 adult-years | 23.6 | 20.3 | -3.3 ± 1.8 |
| Kitten deaths per 100 born | 61.6 | 61.2 | -0.4 ± 0.9 |
| Adults neutered at the end | 59.2% | 58.6% | -0.6 ± 2.9 points |
| Cats, average over the run | 95.4 | 94.2 | -1.3 ± 2.7 |
| Cats at the end | 98.2 | 104.2 | +6.0 ± 7.9 |

**What it means.** The fix does what it should where caretakers do most of the taming: Farmstead 22.0 to 35.1,
Suburban edge 19.6 to 32.4, and Industrial lot 19.2 to 34.9 per 100 born. Old city does not change clearly
(57.4 to 55.7, -1.7 ± 1.4), because passers-by already tame nearly every kitten that lives to weaning there. For the colony as a whole,
nothing else changed clearly. The average adult is no tamer; why was not checked.

**What limits it.**

- Old city had fewer cats: -6.0 ± 2.8 on average over the run, and -31 ± 12 at the end (8 maps). No reason was found,
  and handling there hardly changed. `compare.txt` has 14 measures for all maps and 6 for each landscape, so one or two
  differences past 2 standard errors are expected by chance, but the second is 2.7 standard errors, so a real effect is not ruled out.
- The issue gives 31.2 before the shorter rounds and 24.4 after. Today's sim was already back at 29.5, from other
  changes since then. The fix brings back the caretakers' share of the handling, not the old total.
- How much handling it takes (40 counts, up to +0.3) is still a guess. Studies support the direction: kittens
  handled 40 minutes a day went to people sooner than those handled 15 minutes (Karsh 1984, known here only
  from search summaries of later papers), and McCune 1995 is cited in `docs/SOURCES.md`. No number was found for a caretaker
  who only walks past.

**Checks.** A behavior change, so the replay check cannot match and new traces were recorded (33 cases). The smoke test
reports no errors. The fuzz test reports only `stalled`, the known kind, 4 times. The type, format, and build checks
pass.

Files: `results/kitten-handling-2026-12-30/`. Its `default-after.jsonl.gz` is the newest 32-map baseline.
