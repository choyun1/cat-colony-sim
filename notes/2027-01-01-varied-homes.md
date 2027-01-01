# Homes differ in shape and size, and the caretaker's house is the size of a home

**What changed.** The neighbors' homes on Suburban edge maps were all alike. Cho asked for more variation in shapes and
sizes, and for the caretaker's house to be about as large as a home and to stand out in another way. The design and its
options are in `docs/design/varied-homes.md`. Made with AI help and under review.

- Homes are 60 to 106 px along the road and 48 to 70 px the other way, where they were 80 to 96 by 54 to 62. Where
  another building is close they are made smaller, down to 44 px.
- They are drawn in ten shapes, such as a cottage, a house with two floors, and a house with a garage, with more colors.
- On farms and suburban edges the caretaker's house is drawn 96 x 66 px instead of 140 x 86, with a bright blue roof and
  a small sign with a paw print.
- A building that is added after the map has been drawn now shows. The list of buildings was kept for good, so a cat
  house bought in Clowder City was never painted.

All sizes and colors are choices by eye.

**What can move the results.** Only the sizes of homes, on maps with a Suburban edge patch. The rest is drawing. Golden
traces were recorded again: 10 of the 33 cases changed, all of them on Suburban edge or Mix maps.

**The 32-map test.** Both versions ran on 4 landscapes with seeds 1001 to 1008, for 6 years of 40 days. The 24 maps of
the other landscapes came out identical. These are the 8 Suburban edge maps, as mean ± standard error of the differences
paired by seed:

| Measure | Before | After | Difference |
|---|---|---|---|
| Cats, average over the run | 93.8 | 89.0 | -4.7 ± 10.5 |
| Cats at the end | 84.8 | 108 | +23 ± 23 |
| Kittens born, per map | 478 | 426 | -52 ± 66 |
| Kittens that grow up, share | 36.9% | 38.8% | +1.9 ± 3.1 points |
| Starved, share of all deaths | 16.6% | 18.3% | +1.7 ± 3.6 points |
| Killed by predators, share of all deaths | 29.1% | 26.2% | -2.9 ± 3.4 points |
| Average age at death, adults | 2.81 years | 2.51 years | -0.29 ± 0.15 years |

No measure changed by 2 standard errors. Eight maps are few: a true change of up to about 20 cats in either direction
would fit these numbers. Every one of the 8 maps plays out differently as soon as one home has another size, so much of
the spread is chance. The data are in `results/varied-homes-2027-01-01/`.
