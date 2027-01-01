# Glossary of short names

The simulator keeps a few short names that the whole code, the batch output,
the CSV export, `results/exp5`, and the notes all use (design note
`docs/design/refactor-and-pages.md`, decision 5, option C). This page says
what each one means and, where it has one, its unit. Unclear function and
local names are renamed in the code instead.

How the meanings were found: from the settings panel labels, the cat
inspector, `docs/HANDOFF.md` section 4 and the code that reads each name.
An entry marked "(from its use)" was worked out from the code alone; one
marked "not yet described" still needs a reading.

## Time and space

| Name | Meaning | Unit |
|---|---|---|
| tick | one simulation step | |
| `DAY` | ticks per day: 1,200 (600 until 2026-12-22) | ticks |
| season | `P.slen` days | days |
| `YEAR` | ticks per year: 4 seasons x `P.slen` days x `DAY` | ticks |
| `TW`, `TH` | width and height of one map patch (one colony's ground): 1000 x 650 | px |
| `K` | patches per side of the map (`P.k`); the map is K x K patches | |
| `W`, `H` | world width and height | px |
| `RW` | default road width: 40 | px |
| `MRES` | cell size of the map grids (`RM`, `MM`, `WM`, `FM`): 10 | px |
| `MW`, `MH` | map grid size | cells |
| `CELL` | cell size of the spatial grid used to find nearby animals: 100 | px |
| `ROUTE_CELL` | cell size of the route grid used by A* around water: 16 | px |

Distances in the code are in px. A cat walks about 2 px per tick (its `spd`
trait).

## Main objects

| Name | Meaning |
|---|---|
| `P` | every setting (parameters), with defaults in `sim/constants.js`; see below |
| `S` | the state of the running simulation: animals, people, counters (set by `reset()`) |
| `TY` | the six personality types, in order Bully, Gremlin, Bold, Mellow, Loner, Hider; `c.t` is an index into it |
| `TOG` | the on/off switches shown in the panel: `[key in P, label, group]` |
| `SR()` | the seeded random generator; `rnd(a, b)` is uniform in a to b, `gauss()` a standard normal draw; all sim randomness goes through these |
| `LY` | the map's patches and their layers (house, yard, water, woods, stations, fields) |
| `RM`, `MM`, `WM`, `FM` | map grids: road number, meadow, water, field (one value per `MRES` cell) |
| `DG` | danger grid: where mice were killed or cats hunted, which mice avoid; +1 per kill, fades by 1.5% 60 times a day (`DGW` x `DGH` cells of 50 px) |
| `LANDS` | landscapes: Farmstead, Suburban edge, Industrial lot, Old city, Mix, Classic |

## Personality traits (`TY[i]` means, and each cat's `c.tr`)

Each cat's traits `c.tr` are drawn from its genes `c.G` (heritability 0.45,
`sim/genetics.js`); `TY` holds the type means.

| Name | Meaning | Range |
|---|---|---|
| `tame` | tameness: how readily the cat accepts people | 0 to 1 |
| `esc` | escalation: how readily it fights (the "Average aggression" measure) | 0 to 1 |
| `cau` | caution | 0 to 1 |
| `soc` | sociability: negative avoids other cats | -1 to 1 |
| `spd` | walking speed | 1.3 to 2.9 px per tick |
| `sen` | senses: scales how far the cat sees and hears (from its use) | 0.6 to 1.5 |
| `learn` | learning rate | 0.02 to 0.6 |
| `play` | playfulness | 0 to 1.3 |
| `ab` | fighting ability, a strength multiplier | 0.45 to 1.7 (toms x 1.15, up to 1.9) |
| `k`, `col` | (`TY` only) type name and its color | |

## Settings (`P`)

| Name | Panel label or meaning | Unit |
|---|---|---|
| `land` | Landscape | |
| `seed` | Map seed | |
| `k` | Map size (patches per side) | |
| `n0` | Cats per colony at start | cats |
| `preset` | Starting mix (`PRESETS`) | |
| `mc` | Include Noki & Meko | |
| `season0`, `climate` | Starting season, climate | |
| `rmap` | random map (from its use) | |
| `food` | Food supply, x the default | |
| `share` | Share of food from stations (the rest is mice) | 0 to 1 |
| `st` | Number of stations | per colony; the fewest, as big colonies get up to 4 (`bowlsInUse`) |
| `cost` | Fight cost, x the prize | |
| `dodge` | Mouse dodge chance | 0 to 1 |
| `traf` | Traffic, x the default | |
| `rain` | Wetness | 0 to 1 |
| `slen` | Season length | days |
| `mealTicks` | how long a cat stays at a bowl or scrap pile to eat; left out or 0, it eats in passing (not on the page; for Clowder City) | ticks |
| `rate` | Adoptions, visits per week | |
| `tnr`, `tnrMode` | TNR program: traps set per week per colony; Off, Steady, or Campaign | traps per week |
| `tgt` | Campaign target, share of adults neutered | 0 to 1 |
| `imm` | Newcomers per week | cats per week |
| `dump` | Abandoned pets per season, per colony | cats |
| `prior` | Newcomers' likely type (`PRIOR`) | |
| `pref` | Which cats people favor (`PREF`) | |
| `bruns`, `bdays` | batch panel: runs, days per run | |
| `wx`, `raid`, `pred`, `seasons`, `road`, `coyote`, `heat`, `rats`, `birds`, `scraps`, `hier`, `ally`, `gens`, `voc`, `dust`, `care`, `adopt`, `kitadopt`, `ac`, `dis`, `life`, `armor` | on/off switches; labels in `TOG` and the panel | |

## A cat (`c`, made by `newCat` in `sim/cats.js`)

The names met most often. Every field of a cat, a bowl, and a caretaker, with
its type and meaning, is in `src/sim/types.js`.

| Name | Meaning | Unit |
|---|---|---|
| `id`, `t` | id number; personality type (index into `TY`) | |
| `x`, `y` | position | px |
| `E` | energy | 0 to 100 |
| `hyd` | hydration (the inspector's Water bar) | 0 to 1 |
| `bc` | body condition: 1 normal, below 1 thin, above 1 fat | |
| `age`, `life` | age; drawn life span | ticks |
| `fem`, `neut` | female; neutered | |
| `G`, `tr` | genes; expressed traits (see above) | |
| `cg`, `coat` | coat genes; coat | |
| `ab` | fighting ability in use | |
| `dom` | rank score (the inspector's Rank) | |
| `kn` | places the cat knows (bowls and water), a Map | |
| `mem` | what it remembers of each station: crowding, stock, bullies, when | |
| `fr` | friendships: cat id to strength | |
| `rec` | record of contests against each other cat (from its use) | |
| `tgt` | current goal: `{k: kind, x, y, ...}`, for example `home`, `wander`, `drink`, `den` | |
| `dec` | ticks until the cat next chooses a goal | ticks |
| `hx`, `hy` | home spot | px |
| `sleep`, `pile` | asleep; other sleeping cats within 16 px (counted 10 times a day) | |
| `sp`, `sd` | sleep pressure; sleep debt (from their use) | |
| `sk` | hunting skill | 0 to 1 |
| `rf` | road fear | 0 to 1 |
| `para` | parasite load (from its use) | 0 to 1 |
| `wc` | wet coat (from its use) | 0 to 1 |
| `old` | elderly: above 0 once old age starts | |
| `uri`, `felv`, `fiv` | cat flu (upper respiratory infection), FeLV, FIV status | |
| `preg`, `litter`, `estrus` | pregnant, litter, in heat | |
| `mom`, `dadId`, `line` | mother, father id, founding line | |
| `hs` | harassment score | |
| `stress` | stress: `level`, the points `from` each cause above the resting level, `ease` below it, `nerve` (it hides while its stress effect is above this), and when each kind of event `last` counted (`sim/stress.js`) | 0 to 100 |
| `huntSpot` | hunting spot | |
| `head` | facing direction | radians |
| `v` | current speed | px per tick |
| `dead` | cause of death or exit ("Adopted", "Dispersed", "Removed"), or null | |
| `hero`, `mc` | Noki & Meko (with Cat armor on) | |
| `pet` | came as a dumped pet | |
| `emi` | left the map as an emigrant | |
| fields starting with `_` | values cached for one tick or a few (for example `_sh` in a shed, `_tr` at a tree, `_wd` in the woods) | |

## State counters (`S`)

| Name | Meaning |
|---|---|
| `tick` | ticks since the start |
| `cats`, `prey`, `cars`, `coys`, `hum` | living cats, prey, cars, coyotes, people |
| `stn`, `act` | feeding stations; stations in use |
| `deaths` | deaths by cause (cats of every age) |
| `births`, `kdead` | kittens born; kittens that died |
| `adopted`, `neutered`, `arrived` | counts per personality type |
| `adD`, `kD` | adult and kitten deaths and exits by cause; they include "Adopted", "Dispersed" and "Removed", so leave those out for mortality |
| `adAge`, `adDied` | summed age at death and number of adult deaths (for average age at death) |
| `queenT`, `litters` | breeding-queen time and litters (for litters per queen per year) |
| `wet` | how wet it is now (from its use) |
