# A cat that dies on its way to the vet is counted once

**The bug.** When a caretaker takes a cat to the vet or to be neutered, the cat stays on the
map until the next tick. If it died in that moment, it still came "back from the vet" up to 3
days later. Two things could go wrong:

- **It was counted twice.** On Suburban edge 1041 in the 200 maps of 2026-12-30, a cat ran
  out of energy on the tick it was taken to the vet. It was counted as starved then, and
  again on its return. The results page's bookkeeping check found it
  (`notes/2026-12-30-200-map-rerun.md`).
- **It was counted late.** A cat killed at the start of the next tick, for example by a
  coyote, was only counted when it came back. This was seen only by forcing it in a test.

**What changed.** In `checkTraps` (`src/sim/step.js`), a cat that has died is taken off the
list of cats that are away, so it does not come back. If its death is not counted yet, it
stays on the map until the end of that tick, when all deaths are counted. This is a bug fix,
so there is no source for it.

**Result.**

- **Suburban edge 1041, first 260 days:** 14 adults starved before the fix, 13 after, and
  every cat is accounted for (before, one was not). Cat numbers are the same until day 253,
  just after the dead cat would have come back. After that the two runs drift apart by
  chance, because later random draws change.
- **A forced death** (a cat killed by a coyote just after being taken to be neutered): counted
  on the next tick after the fix, and only later before it. Counted once both times.
- **32-map Default test**, 6 years: all 32 maps are identical to
  `results/cat-stress-effects-2026-12-30/default-after.jsonl.gz`, which stays the baseline. Every
  difference is exactly 0.
- **How rare it is:** 1 map of 200 over 10 years, 1 extra death among about 124,000. No earlier
  result needs to be rerun. The results page keeps its batch, so
  `dashboard/source.json` still names that one map.

**Checks.** Replay check: 33 cases match, every checkpoint identical. Smoke test: `errors []`.
Fuzz test: only the known `stalled` kind, 3 flags (3 before). Types, format and build checks
pass.

These results were produced with AI help and are under review.
