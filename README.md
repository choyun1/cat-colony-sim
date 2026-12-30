# Feral cat colony simulator

A simulation of a community cat colony that runs in your browser. Cats with
their own personalities hunt, eat, fight, make friends, and raise kittens on a
generated map, while people feed them, neuter them, and adopt them.

**[Run the simulator](https://choyun1.github.io/cat-colony-sim/)** (nothing to
install; the live page updates itself when the code here changes)

| Farmstead | Suburban edge |
|---|---|
| ![Map of a farm in summer: a barn and farmhouse, a gravel lane, a golden grain field, hay meadows, hedgerows, and woods](docs/images/farmstead.jpg) | ![Map of a suburban street in spring: two rows of houses with driveways and mowed lawns, and a strip of woods](docs/images/suburban-edge.jpg) |
| **Industrial lot** | **Old city** |
| ![Map of an industrial lot in autumn: three warehouses with parking lots, pallets, and orange scrub woods beside a road](docs/images/industrial-lot.jpg) | ![Map of an old city in winter: dense buildings, a market, a park with bare trees, and people walking among the cats](docs/images/old-city.jpg) |

The pictures were taken on 2026-12-22, on day 7 of a run, each in a different
season: summer, spring, autumn, and winter.

## What it simulates

Each cat has one of six personality types, from bully to hider. Traits pass from
parents to kittens, so the mix of types can shift over generations. When two or
more cats want the same food, each one fights or backs down (a hawk–dove game),
and rank, grudges, and friendships shape the choice.

People feed the cats, trap and neuter them and return them to the colony
(trap-neuter-return, TNR), adopt them, complain about them, and call animal
control. The cats hunt mice, birds, rats, and rabbits, and avoid coyotes,
foxes, hawks, and owls. Disease, traffic, the seasons, and the weather in seven
climates also affect how many survive.

You can follow one cat, trace its family tree, change the rules while the
colony runs, and compare two setups over many runs on the page itself.

## How far to trust it

It is a model for exploring ideas, not a forecast for a real colony. Of the
roughly 120 rates and outcomes listed in [docs/SOURCES.md](docs/SOURCES.md),
about 60 are guesses, and about 30 follow the direction a study found with a
guessed size (counted on 2026-12-30). The rest take at least part of their value
from a published study. That page also lists where the model and the studies
disagree.

**An example result, from an older version (2026-12-22).** This test had no
caretakers, neutering, adoption, animal control, or newcomers, so that the cats
lived on what they hunted and scavenged. The table gives the number of cats on a
map, averaged over 6 simulated years, on 8 maps per landscape. A simulated year is 40 days long by
default. The change is the mean ± standard error over the same 8 maps.

| Landscape | Default settings | No people or newcomers | Change | Colonies that died out |
|---|---|---|---|---|
| Farmstead | 42.7 | 4.9 | -37.7 ± 4.1 | 1 of 8 |
| Suburban edge | 35.4 | 3.5 | -31.8 ± 2.2 | 5 of 8 |
| Industrial lot | 46.5 | 7.0 | -39.5 ± 2.8 | 1 of 8 |
| Old city | 83.0 | 54.0 | -29.1 ± 3.3 | 0 of 8 |

No colony died out with the default settings. The old city keeps its food
stalls, cafés, and doorstep bowls in this test, which is probably why it holds up
best. The runs are in [results/rabbits-2026-12-22](results/rabbits-2026-12-22)
and predate the longer simulated day and most later changes, so today's numbers
differ. On the same maps and years, colonies with the default settings now
average 84, 84, 72, and 147 cats, in the order of the table (from
[results/default-200-maps-2026-12-30-gradual-stress](results/default-200-maps-2026-12-30-gradual-stress)). The
test without people has not been repeated on today's version. The code and
results were produced with AI help, and the results are still under review.

## Related projects

We know of no other simulator that lets you watch and steer a cat colony in the
browser, but others have modeled similar questions:

- [Ireland & Miller Neilan 2016](https://doi.org/10.1016/j.ecolmodel.2016.06.014):
  a map-based model of individual feral cats that compares TNR with another
  sterilization surgery. Of the models we found, it is the closest to this one.
- [Miller et al. 2014](https://pmc.ncbi.nlm.nih.gov/articles/PMC4245120/):
  a model that compares removal, TNR, and temporary contraception over 50 years.
- [FeralCatEradication](https://github.com/KathrynVenning/FeralCatEradication)
  (Venning et al. 2021): a model of culling targets and costs on Kangaroo Island.
- [Feline-Simulation-GAMA-Env](https://github.com/razyrick/Feline-Simulation-GAMA-Env)
  and [Urban Stray Dog Populations](https://github.com/HudaF/Urban-Stray-Dog-Populations-Agent-Based-Modeling):
  agent-based models of stray cats and stray dogs.
- [ALIEN](https://github.com/chrxh/alien) and
  [ClanGen](https://github.com/ClanGenOfficial/clangen): an artificial life
  simulator and a cat clan game.

[docs/SOURCES.md](docs/SOURCES.md) says what each cat and dog model found and
how it relates to this one.

## Run it on your computer

Download [sim/colony.html](sim/colony.html) and open it in a browser. The whole
simulator is that one file.

To change the code, edit `src/` and rebuild the page (needs Node.js):

```
npm ci
node tools/build.mjs
```

## Find your way around

| Where | What |
|---|---|
| [src/](src/README.md) | The simulator's source code and how it fits together |
| [sim/colony.html](sim/colony.html) | The built page; never edited by hand |
| [docs/SOURCES.md](docs/SOURCES.md) | Where each rate comes from |
| [docs/GLOSSARY.md](docs/GLOSSARY.md) | Short names used in the code |
| [docs/design/](docs/design) | Design notes for the larger changes |
| [notes/](notes/README.md) | Lab notebook: every change, test, and result |
| [results/](results) | Data from the test batches |
| [dashboard/](dashboard) | The [results page](https://choyun1.github.io/cat-colony-sim/results/): what usually happens to a colony, built from one batch by `tools/build-results.mjs` |
| [tools/](tools) and [tests/](tests) | Build, test, and batch scripts, and the recorded runs they check against |
| [docs/HANDOFF.md](docs/HANDOFF.md) | Project history up to 2026-12-19, and [what was lost](docs/MISSING.md) from that time |

## Contributing

Read [AGENTS.md](AGENTS.md) first: it has the rules for people and AI agents
alike. Work on a branch, log changes in behavior in a new file in
[notes/](notes/README.md), and open a pull request. Cho reviews and merges.

## License

[MIT](LICENSE)
