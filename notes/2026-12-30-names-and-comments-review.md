# Names and comments in the code, checked against the working rules (2026-12-30)

Under review: this was done with AI help and Cho has not audited it.

**What changed.**

- Two comments in `src/sim/stress.js` still described the average cat before the points for coyote
  sightings changed. The average cat has a stress of 31, not 34, and stress has 22% of its full effect
  on it, not 28%.
- Unclear names of one to three letters inside functions were replaced with words, most of them in
  `src/sim/decisions.js` (for example `cr` became `carer`, `hv` became `hazardCost`) and
  `src/ui/draw.js`, and a few in `dashboard/charts.js` and the tools. Names that are usual for their job
  stay: `x`, `y`, `i`, `g` for the canvas, `P`, `S`, and the short fields of a cat.
- About 165 lists in comments got the comma before "and" or "or".

Comments that name a decision by its number were looked for. The two found, in `src/sim/decisions.js`
and `src/sim/step.js`, already give the reason in words.

**How it was checked.** With every local name replaced by a number and the comments removed, the code of
`sim/colony.html` and of the results page is the same, character for character, as before. The golden
traces match in all 33 cases. So the simulation is unchanged.
