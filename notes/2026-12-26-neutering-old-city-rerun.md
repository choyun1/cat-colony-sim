# Neutering in Old city, rerun to compare landscapes

**Why.** The neutering runs for Suburban edge and Farmstead
(`notes/2026-12-25-neutering-suburbs-and-farms.md`) were on a newer version than
those for Old city, so a gap between them could have come from the version. Cho
asked for Old city on the same version. The simulator does not change.

**What ran.** 72 Old city maps on commit 60f6c74 with
`tools/steady-neutering.mjs`: 6 rates x 2 conditions x seeds 1001 to 1006, 4
untreated years and then 20 with 0 to 50% of the intact adults neutered every
half year. Settings, terms and measures are as in the note above. Runs and all
numbers: `results/neutering-old-city-2026-12-26/`.

**Landscapes, with newcomers.** All cats in the last 5 years as a percentage of
the same maps untreated (± jackknife standard error, 6 maps):

| Neutered every half year | Old city | Suburban edge | Farmstead | Miller, large urban |
|---|---|---|---|---|
| 10% | 112 ± 4% | 86 ± 10% | 104 ± 20% | 96% |
| 20% | 115 ± 4% | 90 ± 7% | 93 ± 20% | 86% |
| 30% | 111 ± 6% | 87 ± 5% | 99 ± 18% | 67% |
| 40% | 114 ± 4% | 67 ± 14% | 98 ± 16% | 52% |
| 50% | 107 ± 5% | 67 ± 6% | 90 ± 16% | 44% |

- **Old city does respond differently from suburbs.** The gap is 24 to 46
  points, at least 2 standard errors at every rate (40 ± 8 points at 50%). The
  five gaps share the same untreated maps, so they are not five separate proofs.
- **Old city against farms is unclear:** 8 to 22 points, all under 1.1 standard
  errors.
- **Neutering never lowered the number of cats in Old city with newcomers.**
  Adults rose to 129 to 151% of untreated. Births fell from 202 a year to 45 at
  50%, but adult deaths fell from 48.2 to 18.9 per 100 adult-years, and adults
  leaving from 30.4 to 6.0.

**Isolated** (all cats, same measure):

| Neutered every half year | Old city | Suburban edge | Farmstead | Old city, Dec 22 | Miller, large urban |
|---|---|---|---|---|---|
| 10% | 84 ± 4% | 127 ± 37% | 81 ± 23% | 112 ± 5% | 87% |
| 20% | 91 ± 8% | 76 ± 9% | 41 ± 17% | 80 ± 16% | 10% |
| 30% | 77 ± 16% | 67 ± 31% | 78 ± 18% | 56 ± 18% | 0% |
| 40% | 74 ± 15% | 38 ± 20% | 33 ± 11% | 9 ± 3% | 0% |
| 50% | 57 ± 17% | 4 ± 2% | 2 ± 1% | 4 ± 3% | 0% |

At 50%, all 12 suburban and farm colonies ended under 5 cats, but only 1 of 6 in
Old city did.

**The version matters too.** Neutering works less well in Old city now than on
Dec 22 (6c9dea9):

- Isolated, at 40 and 50% every half year, colonies used to be nearly gone (9 ±
  3% and 4 ± 3%). Now 74 ± 15% and 57 ± 17% of the cats are left. The Dec 22
  finding that isolated Old city adults halve at about 35% no longer holds: they
  do not halve at any rate tested.
- With newcomers, all cats at 50% went from 93 ± 5% to 107 ± 5% of untreated.
- Untreated colonies are larger: 137 cats against 112 with newcomers, 158 against
  107 isolated.

Which change did this was not tested. A guess is caretakers feeding by colony
size, since larger colonies now get more food. Days twice as long in ticks,
longer cat flu immunity, the limit on cats sharing a spot and scared birds
landing again also came in between.

**Limits.** As in the note above: 20 years against the paper's 50, 6 maps per
case, and noisy isolated runs. Dec 22 percentages here use seeds 1001 to 1006
and the average of all maps, so they differ slightly from the older note. The
runs do not include PR 112 (at most two litters per nest). Agreement or not, this
compares two models and is not evidence about real cats.

**Checks.** The first 4 years are identical at all 6 rates on every map. The
share neutered per round came out at 10.0, 19.5, 30.3, 39.8 and 50.9%.

These results were produced with AI help and are under review.
