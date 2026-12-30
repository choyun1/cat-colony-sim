# Four bowls on industrial lots

**Why.** In the 200 maps of 2026-12-29, Industrial lot cats killed 49.6 ± 3.4 birds each
per year, above the 23 to 46 for unowned cats in Loss et al. 2013. (Per adult cat, daily
rate x 365; ± is a standard error over maps.) Measured on Industrial lot and Farmstead:

- **It is not a shortage of food.** The average cat gets as much energy from bowls as on
  Farmstead (33.4 and 32.4 a day). Doubling the bowl food changed birds by +3.1 ± 4.3
  (6 maps x 2 years).
- **Some cats live far from the bowls.** The bowls are near the office, but many cats sleep
  by the warehouses. Industrial adults spend 21% of their waking time over 350 px from a
  bowl, Farmstead adults 8%.
- **Those cats do most of the hunting.** That far out they kill birds at a rate of about
  240 a year, within 150 px of a bowl about 12. Farmstead's kill rates by distance, applied
  to where Industrial cats spend their time, more than cover the gap.

**What changed.** An industrial patch always has at least 4 bowls (`INDUSTRIAL_BOWLS` in
`src/sim/caretaker-lives.js`); before, it had 2 and got more only as the colony grew. The
same food is split over them. This also holds for industrial patches on mixed maps and when
bowls refill without caretakers. The help text and the setting's label say so.

**Source.** The target is cited (Loss et al. 2013). The 4 is not: it was tuned to reach it,
and no source was found for bowls per cat.

**Not chosen.** Moving the bowls so that fewer cats were far away gave -9.2 ± 4.7 birds,
against -18.3 ± 3.6 for 4 bowls (16 maps x 2 years). So distance is not the whole reason
4 bowls works; the rest was not pinned down.

**Industrial lot, 16 maps x 6 years**, paired by map, mean ± standard error:

| Measure | Before | After | Difference |
|---|---|---|---|
| Birds killed per cat per year | 51.3 | 39.6 | -11.7 ± 2.0 |
| Mammals killed per cat per year | 311 | 248 | -63 ± 12 |
| Cats, average over the run | 69.7 | 86.1 | +16.4 ± 4.3 |
| Cats at the end | 69.6 | 87.6 | +18.0 ± 9.8 |
| Adult deaths per 100 adult-years | 20.0 | 20.1 | +0.1 ± 1.2 |
| Adults starved per 100 adult-years | 4.3 | 4.1 | -0.2 ± 0.8 |

Birds and mammals (139 to 329 in Loss et al.) both land inside the real ranges. Colonies
grow, and caretakers put out about 32% more food in all, because food follows the number of
cats. Deaths and starvation show no clear change.

**32-map Default test**, 6 years: cats +4.7 ± 2.3 on average (94.3 to 99.0), birds per cat
32.1 to 29.2 (-3.0 ± 1.2). All of it comes from the 8 Industrial maps; the other
landscapes are unchanged.

**What is left.** The results page still shows the 200 maps from before this change. Old
city stays at 10.5 ± 0.3 birds and 8.5 ± 0.4 mammals per cat, because its food scraps keep
cats fed. Fed cats hardly hunt in the simulator, while real ones often do; that is a
separate question.

Results: `results/four-bowls-industrial-2026-12-29/`.

**Checks.** New replay traces recorded and checked (33 cases match). 4 cases changed: the 3
on Industrial lot and `lean-food`, a mixed map. Smoke test: `errors []`. Fuzz test: only
the known `stalled` kind, 6 flags (4 before). Types, format and build checks pass.

These results were produced with AI help and are under review.
