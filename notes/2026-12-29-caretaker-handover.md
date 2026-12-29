# Most departing caretakers hand over the feeding

**Why.** In the 200 maps of 2026-12-28, a map had 8.4 ± 3.0 fewer cats at the end
of year 10 than at the end of year 6. Almost all of that came from the 75 maps
whose only caretaker left in those years (-31.6 ± 4.6 cats); the other 125 changed
by +5.5 ± 3.3. A colony lost about half its cats within two seasons of a departure
and took about four years to recover. The house stood empty for about half a year on
average, and in about half of departures (54%) a neighbor put out 60% of a normal
fill meanwhile. The diagnosis is in
`results/caretaker-handover-2026-12-29/why-colonies-shrink-late.md`.

**What changed** (`src/sim/caretaker-lives.js`). When a caretaker moves away, stops
or dies, someone takes over the same day in 2 of 3 cases (`HANDOVER_CHANCE`; Cho,
2026-12-29). They are a new person who doesn't know the cats yet, but they put out
as much food in as many bowls as the last caretaker, until they have done 7 rounds
and go by the cats they have seen themselves. In the other third nothing changes:
the house stands empty. How often caretakers leave is unchanged. The help text and
the dashboard's caretaker counts say so too.

**Sources.** The direction is cited, the 2 in 3 is a guess. Of 289 caretakers in
Kentucky, 67% agreed that someone could cover for them when out of town (Neal &
Wolf 2023), and 39 of 65 in Belgrade (60%) worked in a group (Drašković et al.
2026). Both are about help while the caretaker is still there. No study was found
of who takes over for good. The departure rate, about 10% a year, stays: 8% moving
house fits US census figures (5.8% to 8.3% in 2023). Links, and what was read of
each, are in `docs/SOURCES.md`, area 5, and
`results/caretaker-handover-2026-12-29/caretaker-sources.md`.

**32-map Default test**, 6 years, after minus before, paired by map, mean ±
standard error:

| Measure | Before | After | Difference |
|---|---|---|---|
| Cats, average over the run | 92.9 | 94.9 | +2.1 ± 1.4 |
| Cats at the end | 104 | 101 | -2.7 ± 3.5 |
| Cats, lowest | 31.8 | 32.4 | +0.7 ± 0.6 |

- **No clear change in the averages.** A caretaker left on only 13 of the 32
  maps. The other 19 are identical before and after, as they should be.
- **The crash after a departure is much smaller.** On the 11 maps where the first
  departure was handed over, the yearly average was 19.5 ± 7.2 cats higher in the
  year of leaving and 27.1 ± 9.6 higher in the year after (9 maps). In the year
  after that it was +3.8 ± 13.7 (7 maps), which says nothing either way.
- 11 of the 14 departures were handed over (79%); 2 in 3 would be about 9, so this
  is within chance.
- **Not tested:** whether the late decline goes away. That needs 10-year runs.

**Checks.** Replay check: `traces match`, 33 cases. No caretaker leaves by chance in
those cases, so they show that nothing else moved, not that the handover works. A
short run with departures made far more frequent showed the new caretaker feeding
the same day, with the last one's food and bowl numbers. Smoke test: `errors []`.
Fuzz test: only the known `stalled` kind, 4 flags, as before. Types, format and
build checks pass.

These results were produced with AI help and are under review.
