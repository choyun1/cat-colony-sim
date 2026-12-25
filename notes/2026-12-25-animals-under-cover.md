# Animals under cover are hidden or faint on the map

**Why.** The map drew every mouse, so the fields looked like they were
swarming. The number of mice is plausible, but a person would rarely see most
of them. Cho then asked for the same for the other animals, cats included.

**What changed.** Only the drawing (`mouseOutOfSight`, `coverAt` and the
functions beside them in `src/ui/draw.js`), zoomed in and zoomed out:

- A mouse in a brush pile, or sitting in its nest, is not drawn and cannot be
  clicked. Rats in their burrows were already left out.
- Mice, rats, rabbits and birds in cover are faint, down to 35% solid, and
  solid while running.
- Cats, coyotes, dogs, foxes, raccoons, opossums and skunks in cover are a
  little faint, down to 55% solid, so that they can still be followed. A
  followed cat, the selected cat and a cat up on a perch stay solid.
- Full cover is a brush pile, a hedgerow or wall, or a shed. Grain gives full
  cover until it is cut. Meadow gives most in summer, less in autumn and none
  in winter. Woods give less as the leaves fall. Grass and grain hide the
  large animals half as well.

Which cover counts follows the rules the sim already uses for how well cats see
mice (`stillPreyRange` in `src/sim/cats.js`, `woodsCover` in
`src/sim/season-looks.js`). The 35%, the 55%, the halving for large animals and
the seasonal steps for the meadow are choices by eye, not measurements.

**What did not change.** The number of animals, what they can see and every
result. The dashboard still counts them all.

**How much it does for the mice.** Share of mice, one map per landscape (seed
1001), days 5 to 20 of the first spring and summer:

| Landscape | Day: not drawn | Day: in the open | Night: not drawn | Night: in the open |
|---|---|---|---|---|
| Farmstead | 11% | 72% | 1% | 76% |
| Suburban edge | 16% | 51% | 1% | 54% |
| Industrial lot | 18% | 62% | 1% | 68% |
| Old city | 30% | 0% | 0% | 0% |

The rest are in cover or running. Outside the old city most mice are on open
ground, where the sim has them forage by day as well as by night and never
nest, so the farm still looks busy.
