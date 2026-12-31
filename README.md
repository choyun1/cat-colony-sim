# Feral cat colony simulator

This is a simulation of a community cat colony that runs in your browser. Cats
with their own personalities hunt, eat, fight, make friends, and raise kittens
on a generated map, while people feed them, neuter them, and adopt them.

**[Run the simulator](https://choyun1.github.io/cat-colony-sim/)** in your
browser. There is nothing to install, and the live page updates itself when the
code here changes.

| Farmstead | Suburban edge |
|---|---|
| ![The map shows a farm in summer, with a barn and farmhouse, a gravel lane, a golden grain field, hay meadows, hedgerows, and woods](docs/images/farmstead.jpg) | ![The map shows a suburban street in spring, with two rows of houses with driveways and mowed lawns, and a strip of woods](docs/images/suburban-edge.jpg) |
| **Industrial lot** | **Old city** |
| ![The map shows an industrial lot in autumn, with three warehouses with parking lots, pallets, and orange scrub woods beside a road](docs/images/industrial-lot.jpg) | ![The map shows an old city in winter, with dense buildings, a market, a park with bare trees, and people walking among the cats](docs/images/old-city.jpg) |

Each picture shows one of the four landscapes on day 7 of a run, in a different
season. They were taken on 2026-12-22, so the current page looks somewhat
different.

## What the simulator includes

Each cat has one of six personality types, from bully to hider. Traits pass from
parents to kittens, so the mix of types can shift over generations. When two or
more cats want the same food, each one either fights or backs down, which game
theory calls a hawk–dove game. Rank, grudges, and friendships affect the choice.

People feed the cats, adopt them, complain about them, and call animal control.
They also trap cats, neuter them, and return them to the colony, which is called
trap-neuter-return (TNR). The cats hunt mice, birds, rats, and rabbits, and
avoid coyotes, foxes, hawks, and owls. Disease, traffic, the seasons, and the
weather in seven climates also affect how many survive.

You can follow one cat, trace its family tree, change the rules while the
colony runs, and compare two setups over many runs on the page itself.

## What the results can and cannot tell you

The simulator is meant for exploring ideas. It does not predict what a real
colony will do. [docs/SOURCES.md](docs/SOURCES.md) lists about 120 of its rates
and outcomes, such as how often cats fall ill, and says where each value comes
from. About 60 of them are guesses. For about 30 more, a study supports the
direction of the effect, but we guessed its size. The rest take at least part of
their value from a published study. These counts were made on 2026-12-30. The
same page lists where the simulator and the studies disagree.

AI helped to write the code and to produce the results, and the results are still
under review.

### Example: a colony without caretakers

This test asked how many cats a map supports when they live mostly on what they
hunt and scavenge. We turned off caretakers, neutering, adoption, animal control,
and the arrival of new cats, and compared the colonies with ones on the default
settings. Each number of cats is the average over 6 simulated years on 8 maps. A
simulated year is 40 days long by default. The change is the mean difference
between the two settings on the same 8 maps, ± its standard error.

| Landscape | Cats with default settings | Cats without caretakers or newcomers | Change | Colonies without caretakers that died out |
|---|---|---|---|---|
| Farmstead | 42.7 | 4.9 | -37.7 ± 4.1 | 1 of 8 |
| Suburban edge | 35.4 | 3.5 | -31.8 ± 2.2 | 5 of 8 |
| Industrial lot | 46.5 | 7.0 | -39.5 ± 2.8 | 1 of 8 |
| Old city | 83.0 | 54.0 | -29.1 ± 3.3 | 0 of 8 |

No colony died out with the default settings. The old city kept the most cats
without caretakers. Its food stalls, cafés, and doorstep bowls stay on in this
test, which is probably the reason, but we have not tested that.

**These numbers come from an older version of the simulator.** The runs were made
on 2026-12-22 and are in
[results/rabbits-2026-12-22](results/rabbits-2026-12-22). Colonies are larger
now. On the same maps and years, the version of 2026-12-31 averages 88 cats on the
farmstead, 82 on the suburban edge, 83 on the industrial lot, and 144 in the old
city with the default settings
([results/simulation-bugs-2026-12-31](results/simulation-bugs-2026-12-31)). The
test without caretakers has not been repeated, so the size of the change may be
different today.

## Related projects

We found no other simulator that lets you watch and steer a cat colony in the
browser, but other projects have modeled similar questions.

- [Ireland & Miller Neilan 2016](https://doi.org/10.1016/j.ecolmodel.2016.06.014)
  follows individual feral cats on a map and compares TNR with another
  sterilization surgery. Of the models we found, it is the closest to this one.
- [Miller et al. 2014](https://pmc.ncbi.nlm.nih.gov/articles/PMC4245120/)
  compares removal, TNR, and temporary contraception over 50 years.
- [FeralCatEradication](https://github.com/KathrynVenning/FeralCatEradication)
  (Venning et al. 2021) estimates culling targets and costs for Kangaroo Island,
  Australia.
- [Feline-Simulation-GAMA-Env](https://github.com/razyrick/Feline-Simulation-GAMA-Env)
  models stray cats, and
  [Urban Stray Dog Populations](https://github.com/HudaF/Urban-Stray-Dog-Populations-Agent-Based-Modeling)
  models stray dogs. Both are agent-based, which means that they simulate each
  animal separately.
- [ALIEN](https://github.com/chrxh/alien) simulates artificial life, and
  [ClanGen](https://github.com/ClanGenOfficial/clangen) is a game about clans of
  cats.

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

## What is in this repository

| Where | What it holds |
|---|---|
| [src/](src/README.md) | The simulator's source code and how it fits together |
| [sim/colony.html](sim/colony.html) | The built page, which is never edited by hand |
| [docs/SOURCES.md](docs/SOURCES.md) | Where each rate comes from |
| [docs/GLOSSARY.md](docs/GLOSSARY.md) | Short names used in the code |
| [docs/design/](docs/design) | Design notes for the larger changes |
| [notes/](notes/README.md) | The lab notebook, with a note for each change in behavior, its test, and its result |
| [results/](results) | Data from the test batches |
| [dashboard/](dashboard) | The [results page](https://choyun1.github.io/cat-colony-sim/results/), which shows what usually happened to colonies in one batch of runs; `tools/build-results.mjs` builds it |
| [tools/](tools) and [tests/](tests) | Build, test, and batch scripts, and the recorded runs they check against |
| [docs/HANDOFF.md](docs/HANDOFF.md) | Project history up to 2026-12-19, and [what was lost](docs/MISSING.md) from that time |

## Contributing

Read [AGENTS.md](AGENTS.md) first. Its rules apply to people and AI agents. Work
on a branch, log changes in behavior in a new file in [notes/](notes/README.md),
and open a pull request. Cho reviews and merges.

## License

[MIT](LICENSE)
