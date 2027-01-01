//# What a cat, a bowl, and a caretaker are made of: every field, its type,
//# its unit and what it means.
//#
//# This file holds only comments. It is not listed in src/parts.txt, so
//# nothing here reaches the built page or can change a run. The comments
//# are JSDoc type definitions, which TypeScript's checker can read. The file
//# has no import or export on purpose: that makes the types visible to the
//# checker in every file, so a function can say
//#   /** @param {Cat} cat */
//# without importing anything.
//#
//# How to read an entry:
//#   {number | null} name   the field always exists; null means "none"
//#   {... | undefined} name  created with the value undefined (cats only)
//#   {number} [name]        missing until some code first sets it
//# "Tick" fields hold the tick at which something happened or will end;
//# "ticks" fields hold a length of time. A day is 1200 ticks (DAY), a year
//# 48000 at the default season length (YEAR). Positions are in px on the
//# whole map. Settings (P) and other short names are in docs/GLOSSARY.md.
//#
//# When you add, rename, or remove a field, change it here too.

// @ts-check
// ---------- small shapes the main objects share ----------

/**
 * A place on the map: [x, y], px.
 * @typedef {[number, number]} Point
 */

/**
 * A rectangle on a patch, such as a shed: its top-left corner, measured from
 * the patch's own corner, and its size, px.
 * @typedef {object} Box
 * @property {number} x
 * @property {number} y
 * @property {number} w
 * @property {number} h
 */

/**
 * One value per heritable trait (sim/genetics.js, TRAITS). Used for a cat's
 * genes (G) and for the traits it shows (tr).
 * @typedef {object} Traits
 * @property {number} esc how readily it escalates a fight, 0 to 1
 * @property {number} cau caution, 0 to 1
 * @property {number} soc sociability, -1 (avoids other cats) to 1
 * @property {number} tame tameness toward people, 0 to 1
 * @property {number} spd walking speed, px per tick, 1.3 to 2.9
 * @property {number} sen keenness of the senses, 0.6 to 1.5
 * @property {number} learn how fast it learns, 0.02 to 0.6
 * @property {number} play playfulness, 0 to 1.3
 * @property {number} ab fighting ability, a strength multiplier, 0.45 to 1.9
 */

/**
 * Coat genes: a list of alleles, each 0 or 1, for each gene. Two alleles
 * each, except that a male has one O (it is on the X chromosome).
 * @typedef {object} CoatGenes
 * @property {number[]} O orange (1 = orange)
 * @property {number[]} A agouti (1 = tabby)
 * @property {number[]} D dense color (two 0s = dilute)
 * @property {number[]} S white spotting (more 1s, more white)
 * @property {number[]} T tabby pattern (1 = mackerel)
 */

/**
 * The coat those genes give (coatOf in sim/genetics.js). Colors are CSS
 * color strings.
 * @typedef {object} Coat
 * @property {string} base main color
 * @property {string | null} stripe color of the tabby stripes
 * @property {string | null} patch color of a tortie's orange patches
 * @property {number} white copies of the white-spotting gene, 0 to 2
 * @property {boolean} mack mackerel stripes (false: classic blotches)
 * @property {string} name in words, such as "brown mackerel tabby and white"
 */

/**
 * Why a cat is gone. The last three are exits, not deaths: leave them out
 * when working out mortality.
 * @typedef {'Starved' | 'Dehydration' | 'Hit by car' | 'Coyote'
 *   | 'Killed by a raccoon' | 'Taken by a fox' | 'Taken by a hawk or owl'
 *   | 'Killed by a dog' | 'Killed by a rat' | 'Killed by a tom'
 *   | 'Fight injury' | 'Disease' | 'Cat flu' | 'FeLV' | 'Old age'
 *   | 'Adopted' | 'Dispersed' | 'Removed'} CauseOfDeath
 */

/**
 * A mouse, bird, rat, or rabbit (S.prey). Made by newPrey in sim/cats.js; rat
 * and rabbit fields are added by sim/rats.js and sim/rabbits.js. In one of
 * those, use Rat or Rabbit, where these extra fields always exist.
 * @typedef {object} Prey
 * @property {number} x
 * @property {number} y
 * @property {number} id
 * @property {number} h heading, radians
 * @property {number} stam stamina left for running, up to 60
 * @property {number} wx where it is walking to
 * @property {number} wy
 * @property {number} fear how wary cats have made it, 0 to 1
 * @property {number} [pauseT] mouse or rabbit: tick until which it stands
 *   still after running
 * @property {number} run 1 while running away, else 0
 * @property {boolean} hid hidden: a mouse in a brush pile, a rat in its burrow
 * @property {boolean} hedge mouse: in a hedge
 * @property {boolean} nest sitting tight in its nest, burrow, or cover
 * @property {number | null} z mouse: habitat it is in: 0 meadow, 1 woods or
 *   cover, 2 open, 3 crop; null until worked out
 * @property {number} gone 1 once dead or off the map, else 0
 * @property {boolean} bird
 * @property {number} life bird: ticks until it flies off
 *
 * Rats
 * @property {true} [rat]
 * @property {boolean} [big] grown
 * @property {number} [born] rats and rabbits: tick of birth or arrival
 * @property {number} [rl] ticks left to live
 * @property {number | undefined} [waryT] tick until which it stays wary
 * @property {boolean | undefined} [stand] standing its ground against a cat
 * @property {number} [hx] its burrow
 * @property {number} [hy]
 *
 * Rabbits
 * @property {true} [rabbit]
 * @property {boolean} [grown]
 * @property {number} [weight] grams
 * @property {number} [safeUntil] tick until which foxes and coyotes cannot
 *   reach it
 * @property {number} [homeX] its resting place
 * @property {number} [homeY]
 * @property {boolean} [runHome] whether it runs home from this scare
 */

/**
 * @typedef {Prey & { rat: true, big: boolean, born: number, rl: number,
 *   hx: number, hy: number }} Rat
 * @typedef {Prey & { rabbit: true, grown: boolean, born: number,
 *   weight: number, safeUntil: number, homeX: number, homeY: number }} Rabbit
 */

/**
 * A raccoon, opossum, skunk, fox, or stray dog (S.wild), or a coyote (S.coys).
 * Not described yet: only the position is checked.
 * @typedef {{ x: number, y: number } & Record<string, any>} WildAnimal
 */

/**
 * Someone living near a colony, who may complain (S.nbrs). Made by
 * makeNeighbors in sim/people.js.
 * @typedef {object} Neighbor
 * @property {number} ti patch (index into LY)
 * @property {number} x
 * @property {number} y
 * @property {number} id
 * @property {string} name
 * @property {boolean} biz a business, not a home
 * @property {number} tol tolerance: 1 is average for a suburb
 * @property {number} grudge how far past complaints lower it, 0 to 0.6
 * @property {Record<string, number>} c annoyance by cause: body, noise, mess,
 *   crowd
 * @property {number} lastC day of the last complaint; -99 if none
 * @property {number} complaints
 * @property {number} talked times the caretaker talked them out of calling
 */

/**
 * A point on a curve over the year (sim/season-looks.js): time of year, 0 to
 * 1, and the value there, a number or a color '#rrggbb'.
 * @typedef {[number, number | string]} LookPoint
 */

/**
 * How the land looks through the year in one climate (LOOKS).
 * @typedef {object} Look
 * @property {number} ever share of trees that keep their leaves, 0 to 1
 * @property {string} evc their color
 * @property {number} [sand] 1 for a desert floor instead of grass
 * @property {LookPoint[]} grass color of the ground
 * @property {LookPoint[]} leaf color of the other trees' leaves
 * @property {LookPoint[]} den how full those leaves are, 0 to 1
 * @property {LookPoint[]} aut how far into autumn color, 0 to 1
 * @property {LookPoint[]} flw wildflowers in the meadows, 0 to 1
 */

/**
 * A cat trap (S.traps), set for TNR or by animal control.
 * @typedef {object} Trap
 * @property {number} id
 * @property {number} x
 * @property {number} y
 * @property {number} ti patch (index into LY)
 * @property {'tnr' | 'ac'} kind set by the TNR program or by animal control
 * @property {'std' | 'remove' | 'rtf'} pol animal control's policy on this
 *   patch: standard, remove, or return to field
 * @property {number} until tick when it is checked and taken away
 * @property {Cat} [caught] the cat inside
 * @property {number} [done] 1 once it has been checked
 */

// ---------- settings ----------

/**
 * All settings (P in sim/constants.js). docs/GLOSSARY.md ("Settings") gives
 * each one's label on the page.
 * @typedef {object} Settings
 * @property {number} k map size, patches per side
 * @property {boolean} rmap random maps; false: the fixed farm patch
 * @property {string} land landscape (LANDS in sim/map/terrain.js)
 * @property {number} seed map seed
 * @property {number} n0 cats per colony at the start
 * @property {number} food food supply, times the default
 * @property {number} share share of food from bowls, 0 to 1
 * @property {number} st bowls in use per patch
 * @property {number} cost fight cost, times the prize
 * @property {number} dodge base chance that prey escapes a pounce, 0 to 1
 * @property {number} traf traffic, times the default
 * @property {boolean} wx weather
 * @property {number} rain wetness, 0 to 1
 * @property {boolean} seasons
 * @property {number} slen season length, days
 * @property {boolean} hier hierarchy
 * @property {boolean} ally alliances
 * @property {boolean} road traffic
 * @property {boolean} coyote coyotes
 * @property {boolean} gens kittens
 * @property {boolean} care caretakers and passers-by
 * @property {boolean} autoBowls bowls refill without caretakers
 * @property {boolean} adopt adopters
 * @property {number} rate adopters' visits per week
 * @property {number} tnr traps set per week per colony
 * @property {string} tnrMode Off, Steady, or Campaign
 * @property {number} tgt campaign target, share of adults neutered, 0 to 1
 * @property {boolean} kitadopt adopt out tame kittens
 * @property {boolean} ac animal control
 * @property {number} dump abandoned pets per season per colony
 * @property {number} imm newcomers per week
 * @property {string} prior newcomers' likely type (PRIOR)
 * @property {boolean} mc include Noki and Meko
 * @property {boolean} armor plot armor
 * @property {boolean} birds
 * @property {boolean} scraps
 * @property {string} pref which cats people favor (PREF)
 * @property {string} preset starting mix of types (PRESETS)
 * @property {number} bruns batch panel: runs
 * @property {number} bdays batch panel: days per run
 * @property {boolean} dis contagious disease
 * @property {boolean} raid bowl raiders
 * @property {boolean} pred other predators
 * @property {boolean} life caretaker life events
 * @property {boolean} heat summer heat and thirst
 * @property {boolean} rats
 * @property {boolean} rabbits
 * @property {boolean} voc cat calls
 * @property {boolean} dust fight clouds
 * @property {string} season0 starting season
 * @property {string} climate a name in CLIMS, or 'Match landscape'
 * @property {number} [rix] batch runs: run number, so that runs on one map
 *   differ
 * @property {number} [mealTicks] how long a cat stays at a bowl or scrap pile to eat, in ticks; left out or
 *   0: it eats in passing. Clowder City sets 16, so that eating can be seen (docs/design/longer-meals.md).
 *   It is not among the defaults, so that the golden traces, which hold all settings, stay the same
 * @property {number} [crQuit] test runs: the year in which caretakers quit
 * @property {number} [crRel] test runs: caretakers' reliability, times theirs
 */

// ---------- the map ----------

/**
 * The kind of a patch: farmstead, suburban edge, industrial lot, or old city.
 * @typedef {'farm' | 'suburb' | 'ind' | 'city'} LandKind
 */

/**
 * An ellipse, such as woods or a pond: its center and half-widths, px.
 * @typedef {object} Ellipse
 * @property {number} cx
 * @property {number} cy
 * @property {number} rx
 * @property {number} ry
 */

/**
 * A fence or wall: its points, and what it is made of.
 * @typedef {Point[] & { k?: 'stone' | 'fence' | 'chain' }} Wall
 */

/**
 * A building: barn, garden shed, neighbor's house, warehouse, or cat house.
 * col is the color of a neighbor's house's roof, 0 to 7.
 * @typedef {Box & { k: 'barn' | 'shed' | 'house' | 'wh' | 'cathouse',
 *   col?: number }} Shed
 */

/**
 * A city building. c is its color, 0 to 5; gap, the space to leave around
 * it, px, is there only while a place is being looked for.
 * @typedef {Box & { c: number, gap?: number }} Block
 */

/**
 * What one patch holds (LY, one per patch; made by genTile in
 * sim/map/tiles.js). All positions are measured from the patch's top left
 * corner, px.
 * @typedef {object} Layout
 * @property {LandKind} kind
 * @property {Ellipse} woods woods; in the old city, a park
 * @property {Point} house the caretaker's house: its middle
 * @property {Point[]} stn where the four bowls can be
 * @property {Point} dump the scrap pile
 * @property {Point} den where predators come from, in the woods
 * @property {Ellipse | null} pond
 * @property {Point[]} trees
 * @property {Shed[]} sheds
 * @property {Point[][]} hedges each hedge's points
 * @property {(Box & { rect: true })[]} meadows
 * @property {(Box & { ang: number }) | null} crop ang: 0 if wider than tall,
 *   else 1
 * @property {[number, number, number][]} piles brush, rubble, or pallets:
 *   x, y, radius
 * @property {Wall[]} walls
 * @property {(Box & { k?: 'square' })[]} lots parking lots; square: the
 *   market square
 * @property {(Box & { k: 'lawn' | 'pasture' })[]} lawns
 * @property {Point[][]} drives each driveway's two ends
 * @property {[number, number, 'stall' | 'cafe' | 'bowl'][]} [scraps] old city
 *   only: x, y, what it is
 * @property {Block[]} [blocks] old city only
 * @property {LandKind | null} [_cm] first patch only: the map's most common
 *   kind, kept by climMain
 */

/**
 * A line of points with the distance along it at each one (cum) and its
 * length, px.
 * @typedef {{ pts: Point[], cum: number[], len: number }} MeasuredLine
 */

/**
 * A road's kind, as first drawn: w its width, px; tm how often cars come,
 * times a main road's.
 * @typedef {object} RoadSketch
 * @property {Point[]} pts
 * @property {'main' | 'access' | 'street' | 'lane' | 'alley'} k
 * @property {number} w
 * @property {number} tm
 */

/**
 * A road (ROADS); cds are the middles of its turnarounds.
 * @typedef {RoadSketch & MeasuredLine & { cds: Point[] }} Road
 */

/**
 * A stream (STREAMS); br are its footbridges, and ditch marks a drainage
 * ditch.
 * @typedef {{ pts: Point[], br: Point[], ditch?: boolean }} Stream
 */

/**
 * A point on a road, in patch px: a is the road's heading, ri its index in
 * ROADS, s the distance along it, px.
 * @typedef {{ x: number, y: number, a: number, ri: number, s: number }} RoadPoint
 */

/**
 * A walk around water: the points after the start, and its length, px.
 * @typedef {{ pts: Point[], len: number }} Route
 */

/**
 * The route grid (sim/routing.js): 1 for each 16 px square in water. _eb
 * marks the steps between squares that water blocks; _wm is the water grid
 * it was made from. _price is what a px of walking costs in each square, in
 * px of open ground, and _road whether roads were on.
 * @typedef {Uint8Array & { _eb: Uint8Array, _wm: Uint8Array, _price: Float32Array, _road: boolean }} RouteGrid
 */

/**
 * One climate (CLIMS in sim/weather.js, which says what each value does).
 * Lists give spring, summer, autumn, and winter.
 * @typedef {object} Climate
 * @property {number[]} cold
 * @property {number[]} heat
 * @property {number[]} rain
 * @property {number} snow
 * @property {number[]} breed
 * @property {number[]} mB
 * @property {number[]} mD
 * @property {number[]} birds
 * @property {number[]} rats
 * @property {number[]} torpor
 * @property {number[]} pred
 * @property {string} note
 */

// ---------- places: bowls, scraps, and water ----------

/**
 * A feeding station (S.stn). S.act holds the ones in use, the first bowlsInUse() on
 * each patch. The same objects are in both lists, and cats use them as keys
 * in what they know (Cat.kn, Cat.mem). Made by reset().
 * @typedef {object} Bowl
 * @property {number} x
 * @property {number} y
 * @property {number} q number within its patch, from 0; in use if below bowlsInUse()
 * @property {number} ti patch (index into LY)
 * @property {number} stock food in it, in energy points (a cat's E)
 * @property {number} water water in it: 1 full, 0 dry
 * @property {number} clk ticks since it was last looked at for a meal; a
 *   meal is shared out every 2 to 6 ticks, sooner when there is more food
 * @property {number} [mealT] tick of the last meal eaten here; other cats
 *   can see it
 * @property {number} [raid] tick when a raccoon, opossum, or skunk last ate here
 * @property {'raccoon' | 'opossum' | 'skunk'} [raidK] which animal that was
 * @property {number} [stash] food the caretaker took in at dusk, put back in
 *   the morning
 * @property {number} [skip] last day the caretaker skipped it; written but
 *   never read
 * @property {undefined} [dump] never set: tells a bowl from a scrap pile
 */

/**
 * A place with scraps (S.dumps): a patch's garbage pile, or a scrap spot in
 * the old city. It refills by itself.
 * @typedef {object} ScrapPile
 * @property {number} x
 * @property {number} y
 * @property {number} ti patch (index into LY)
 * @property {number} stock food in it, in energy points, at most 30
 * @property {number} clk as for a bowl
 * @property {true} dump marks a scrap pile
 * @property {'bowl' | 'stall' | 'cafe'} [city] old city only: what kind of spot
 * @property {number} [mealT] as for a bowl
 * @property {number} [raid] as for a bowl
 * @property {'raccoon' | 'opossum' | 'skunk'} [raidK] as for a bowl
 */

/**
 * Anywhere a cat can eat that is not prey.
 * @typedef {Bowl | ScrapPile} FoodSpot
 */

/**
 * A small water source, such as a dripping tap or a saucer (S.drips).
 * @typedef {object} WaterSpot
 * @property {number} x
 * @property {number} y
 * @property {number} ti patch (index into LY)
 * @property {string} kind what it is, such as 'drip' or 'saucer'
 * @property {number} water water in it: 1 full, 0 dry
 */

/**
 * A raised spot to sit and watch from (S.perch, one list per patch). Made by
 * buildPerches in sim/knowledge.js.
 * @typedef {object} Perch
 * @property {number} x
 * @property {number} y
 * @property {string} k what it is: 'fence post', 'fence', 'wall', 'roof',
 *   'pallets', or 'ledge'
 * @property {number} [bad] 1 if in water or on a road; those are dropped
 */

/**
 * A place a cat can know (the keys of Cat.kn). A Point is a stretch of
 * water's edge (S.wpts).
 * @typedef {FoodSpot | WaterSpot | Point} Place
 */

/**
 * The map overlay counts (overlayGrids in sim/overlays-and-records.js): one
 * number per 20 px cell, row by row.
 * @typedef {object} OverlayGrids
 * @property {number} w cells across
 * @property {number} h cells down
 * @property {Float32Array} eat meals eaten there
 * @property {Float32Array} sleep times a cat was seen asleep there
 * @property {Float32Array[]} home times a cat was seen there, by personality
 *   type
 * @property {any[]} deaths where and why cats died
 */

// ---------- a cat ----------

/**
 * What a cat is doing or heading for (Cat.tgt). k says which kind of goal it
 * is; the other fields are there only for the kinds named.
 *
 * Kinds: stn go and eat at a bowl or scraps; prey hunt; patrol go back to a
 * good hunting spot; drink; trap walk into a baited trap; bed go and sleep;
 * rest; hide while stressed; shelter from rain; shade from heat; perch climb up; home; wander;
 * explore; breakfast wait where the caretaker will come; play; follow its
 * mother; nurse her kittens; fetch a kitten to move it; den carry it to the
 * new nest; defend her kittens; carry prey to a kitten; court a queen; leave
 * the map.
 * @typedef {object} Goal
 * @property {'stn' | 'prey' | 'patrol' | 'drink' | 'trap' | 'bed' | 'rest'
 *   | 'hide' | 'shelter' | 'shade' | 'perch' | 'home' | 'wander' | 'explore'
 *   | 'breakfast' | 'play' | 'follow' | 'nurse' | 'fetch' | 'den' | 'defend'
 *   | 'carry' | 'court' | 'leave'} k
 * @property {number} x where to go
 * @property {number} y
 * @property {FoodSpot | null} [s] stn: the bowl or scraps. drink: the bowl
 *   it will drink from; null for other water
 * @property {Prey} [p] prey: the animal hunted
 * @property {Trap | number} [t] trap: the trap. defend: a number, the ticks
 *   spent so far
 * @property {Cat | WildAnimal} [o] play: the playmate. fetch: the kitten.
 *   defend: the tom or animal being driven off
 * @property {Cat | null} [with] bed: the cat it will sleep beside
 * @property {number} [t0] bed, explore: tick when chosen
 * @property {number} [nap] bed: 1 for a short catnap
 * @property {boolean} [room] bed: a picked place, given up if it fills first
 * @property {number} [urgent] drink: 1 when badly thirsty
 * @property {number} [bd] drink: closest it has come so far, px
 * @property {number} [bt] drink: tick when it last got closer
 * @property {number} [ft] drink: ticks since then spent fleeing something
 * @property {boolean} [chase] play: whether it is the one chasing
 * @property {boolean} [toy] play: alone, with something it found
 * @property {number} [kx] defend: where the threatened kitten is
 * @property {number} [ky]
 * @property {Bowl | ScrapPile} [wait] perch: the food it is waiting for while
 *   a stronger cat eats
 */

/**
 * What a cat remembers of one bowl or scrap pile, as last seen.
 * @typedef {object} FoodMemory
 * @property {number} crowd other cats within 45 px
 * @property {number} mxd rank (dom) of the highest-ranked of them; -1e9 if none
 * @property {number} stock food in it
 * @property {number} t tick when seen
 * @property {boolean} bully a cat it is avoiding (Cat.avoid) was there
 * @property {boolean} fed it has seen food there at least once, or seen
 *   another cat eating there
 */

/**
 * A cat's contests with one other cat. A loss counts 1 for a lost fight and
 * 0.5 for backing down.
 * @typedef {object} ContestRecord
 * @property {number} w points won
 * @property {number} l points lost
 * @property {number} t tick of the last contest
 */

/**
 * A move of the kittens to a new nest. First it is only planned (pending),
 * then it has a destination.
 * @typedef {object} NestMove
 * @property {string} why 'routine', or what scared her
 * @property {boolean} [pending] no new nest found yet
 * @property {Point} [to] the new nest
 * @property {boolean} [hid] whether foxes will miss the kittens there
 * @property {number} [t0] tick when the move began
 */

/**
 * Extra record kept only for Noki and Meko (makeMC in sim/cats.js).
 * @typedef {object} NamedCatRecord
 * @property {string} name
 * @property {string} coat color, a CSS color string
 * @property {Record<string, number>} st counts of what happened to it
 * @property {Record<string, number>} last day each kind of event was last logged
 * @property {{ d: number, text: string }[]} log diary by day, newest first
 * @property {{ d: number, why: CauseOfDeath } | null} end how it ended
 */

/**
 * Something that happens to a cat and stresses it (sim/stress.js).
 * @typedef {'trap' | 'vet' | 'dog' | 'coyote' | 'fight' | 'friend' | 'food'
 *   | 'person'} StressEvent
 * @typedef {StressEvent | 'arrival' | 'crowd'} StressCause arrival: new to the
 *   map; crowd: resting among cats that are not its friends
 */

/**
 * A cat's stress (sim/stress.js).
 * @typedef {object} Stress
 * @property {number} level 0 fully relaxed to 100: the resting level, plus
 *   from, less ease; the resting level until the cat is weaned
 * @property {Record<StressCause, number>} from points above the resting
 *   level, by cause
 * @property {{ hidden: number, friend: number }} ease points below the resting
 *   level, from resting out of sight and from resting beside a friend or family
 * @property {number} nerve 0 to 1, drawn anew every quarter of a day; the cat
 *   keeps out of sight while the effect of its stress is above it
 * @property {Partial<Record<StressEvent | 'coyoteChase', number>>} last
 *   tick when each kind of event last counted; coyoteChase is the tick of the
 *   last coyote event that was a chase
 */

/**
 * A cat (S.cats). Made by newCat in sim/cats.js, which creates every field
 * at birth: a cat never gains a field later.
 * @typedef {object} Cat
 *
 * Who it is
 * @property {number} id
 * @property {number} t personality type, 0 to 5 (index into TY)
 * @property {boolean} fem female
 * @property {boolean} neut neutered
 * @property {Traits} G its genes for personality and body
 * @property {Traits} tr the traits it shows: genes plus chance
 * @property {number} ab fighting ability at birth (same as tr.ab)
 * @property {number} tame0 tameness at birth; written but never read
 * @property {CoatGenes} cg
 * @property {Coat} coat
 * @property {number} line founding mother's id, passed from mother to kitten
 * @property {boolean} pet came as an abandoned pet
 * @property {boolean} hero Noki or Meko
 * @property {NamedCatRecord | null} mc record kept for Noki and Meko
 * @property {number | null} kin Noki and Meko: the brother's id
 * @property {string | null} nick name a caretaker gave it
 * @property {{ d: number, k: string, text: string }[] | undefined} lg its last
 *   3 life events, newest first: day, kind, text
 *
 * Age and life
 * @property {number} age ticks
 * @property {number} life age at which it dies of old age, ticks
 * @property {number} old 0 until 70% of its life, rising to 1 at the end
 * @property {number} joinT tick when it was born or arrived
 * @property {number} leaveHomeAge males: age at which it may leave home, ticks
 * @property {CauseOfDeath | null} dead null while in the colony; once set,
 *   the cat is taken out of S.cats at the end of the tick
 *
 * Where it is and how it moves
 * @property {number} x
 * @property {number} y
 * @property {number} head direction it faces, radians
 * @property {number} v speed this tick, px per tick
 * @property {boolean} moving
 * @property {number} hx home spot
 * @property {number} hy
 * @property {{ p: Point[], i: number } | null | undefined} rt route around
 *   water: its points, and the index of the next one
 * @property {Point | null} via bridge to head for when there is no route
 * @property {number} av side it is going around water on: 1 or -1; 0 none
 * @property {number} avN steps blocked by water on that side
 * @property {number} avL blocked steps allowed before trying the other
 *   side; 0 counts as 250
 * @property {number} avT steps left before it forgets the side, or loses
 *   the shore
 * @property {number | null} [avH] heading along the shore; null when not
 *   following one
 * @property {number} [avD] distance to the goal where it met the water, px
 * @property {number} [avX] that goal
 * @property {number} [avY]
 * @property {number} [pauseT] tick until which it stands still after running
 *   from something
 * @property {number | null} ux position at the last check for being stuck
 * @property {number | null} uy
 *
 * What it is doing
 * @property {Goal | null} tgt current goal
 * @property {number} dec ticks until it chooses again
 * @property {'hum' | 'care' | 'walk' | 'coy' | 'wild' | 'road' | null} fl what
 *   overrides the goal this tick: fleeing a person (hum), coyote (coy) or
 *   other animal (wild), going to a caretaker (care) or passer-by (walk) for
 *   food, or held up by traffic (road)
 * @property {number} ref 1 while hiding from a coyote, so it counts once
 * @property {number} ref2 the same for a dog or fox
 * @property {number | undefined} commitT ticks it has stuck to the trip to a bowl
 * @property {number | undefined} hungryT the last tick it had less than HUNGRY_AT
 *   energy when it chose what to do
 * @property {number | undefined} pace how fast it goes this tick, times its walking
 *   speed: over 1 on a trip to food, water, or bed
 * @property {number | undefined} drinkT ticks it has stuck to an urgent trip to
 *   water
 *
 * Body
 * @property {number} E energy, 0 to 100
 * @property {number} bc body condition: 1 normal, below 1 thin, up to 1.5
 *   fat; it starves at 0
 * @property {boolean} starving living off its body reserves
 * @property {number | undefined} hungT rises 1 a tick while energy is under
 *   15, falls 2 a tick otherwise
 * @property {number | undefined} hyd water in the body, 0 to 1; undefined
 *   until its first tick, and always if heat is switched off
 * @property {number | undefined} dryT ticks with hyd at 0
 * @property {number} wc how wet its coat is, 0 to 1
 * @property {number} wetT ticks spent out in the rain; written but never read
 * @property {{ s: FoodSpot, left: number, walk: number, last: boolean } | null} [meal] its meal
 *   at a bowl or scrap pile (P.mealTicks): where, the ticks left of it, the ticks it may still
 *   take to get there, and whether it has had its last share
 * @property {number} ateT tick of its last meal
 * @property {number[] | undefined} eh its energy every 25 ticks, last 72
 *   values, for the chart in the inspector
 *
 * Sleep
 * @property {boolean} sleep asleep
 * @property {number} sp sleep pressure: 0 rested to 1
 * @property {number | undefined} sd sleep owed, days, at most 2
 * @property {number | undefined} napT tick when a catnap ends; 0 if not napping
 * @property {number} naps times it has gone to sleep; shown nowhere
 * @property {number} woke tick when it last woke
 * @property {number} pile other cats asleep within 16 px
 * @property {'curl' | 'loaf' | 'sprawl' | null} pose sleeping position
 *
 * Grooming and play
 * @property {number} gr ticks of grooming left; 0 if not grooming
 * @property {Cat | null} grO the cat it grooms or is groomed by; null: itself
 * @property {'give' | 'get' | null} grRole which of the two it is
 * @property {'wake' | 'tense' | 'allo' | null} grq a reason to groom soon: just
 *   woken, after a fright, or woken in a pile (allo: groom a pile-mate)
 * @property {number} para parasites, 0 to 1; grooming lowers it
 * @property {number} pl ticks of play left
 * @property {number} pcool ticks until it may play again
 *
 * Health
 * @property {number} wound 0 none to 1
 * @property {boolean} abscess a wound has turned into an abscess
 * @property {number} uri cat flu: ticks of illness left; 0 if well
 * @property {number} uriImm immune to cat flu until this tick, and partly
 *   protected after it; 0 if it never got over cat flu
 * @property {number} felv FeLV: tick when infected (below 0 if before the
 *   run); 0 if not
 * @property {number} felvEnd tick when it will die of FeLV
 * @property {boolean} felvImm fought FeLV off; immune
 * @property {number} fiv FIV: tick when infected, as for felv; 0 if not
 * @property {boolean} vacc vaccinated
 * @property {boolean | null} shel its home gives shelter
 *
 * Stress
 * @property {Stress} stress
 *
 * Hunting
 * @property {number} sk hunting skill, 0 to 1
 * @property {number} chase ticks into the current chase
 * @property {boolean | null} amb whether it got close without being noticed;
 *   null while farther than 24 px from the prey
 * @property {Prey | null} ign prey it gave up on
 * @property {{ prey: Prey, until: number } | undefined} funHunt the hunt for
 *   fun it is on, and the tick when it gives up
 * @property {number | undefined} nextFunHunt tick when it next feels like
 *   hunting for fun
 * @property {[number, number, number] | undefined} huntSpot where it last
 *   caught a mouse or rat: x, y, and how good the spot is, up to 3
 *
 * What it knows
 * @property {Map<FoodSpot | WaterSpot | Point, number>} kn places it knows,
 *   with the tick when last seen. A Point is a stretch of water's edge
 * @property {Map<FoodSpot, FoodMemory>} mem what it saw at each food spot
 * @property {Map<string, number> | undefined} badW water it could not reach,
 *   as "x/8,y/8" rounded, with the tick until which it stays away
 *
 * Other cats
 * @property {number} dom rank: rises with contests won, falls with lost ones
 * @property {Map<number, number>} fr friendship with each cat, by id, 0 to 1
 * @property {Map<number, ContestRecord>} rec contests with each cat, by id
 * @property {{ id: number, until: number } | undefined} avoid cat that beat it
 *   in a fight, and the tick until which it keeps away
 * @property {number | undefined} avoidT tom: stays off nests until this tick,
 *   after a mother chased him away
 * @property {number | null} hs harassment score: contests lost, fading over
 *   about 10 days; null if it never lost one
 * @property {number | undefined} hsT tick of the last loss
 * @property {number | undefined} hsM highest score so far; written but never
 *   read
 * @property {number | undefined} hwx where the cats that beat it were, on
 *   average
 * @property {number | undefined} hwy
 * @property {Cat | null | undefined} pushedOut cat that has just pushed it out
 *   of its range; cleared once it has reacted
 * @property {number | undefined} moveOffT not pushed out again until this tick
 * @property {number | undefined} movedIn 1 once it has moved its home closer
 *   to a bowl
 *
 * Leaving the map
 * @property {boolean} leaving on its way off the map
 * @property {number} leaveX where it is heading
 * @property {number} leaveY
 * @property {number} emi 1 if it leaves because of hunger or harassment
 *
 * People
 * @property {number} hc counts of handling as a kitten (handlingNear in
 *   step.js, checked every 10 ticks); makes it tamer
 * @property {boolean} held away at the vet or for neutering (in S.held)
 * @property {Trap | null} inTrap trap it is caught in
 * @property {boolean} trapShy has been trapped, so avoids traps
 *
 * Roads
 * @property {number} rf fear of roads, 0 to 1; close calls raise it
 * @property {number} nm tick of its last close call with a car; -1e9 if none
 * @property {number} wait ticks it has waited at the curb
 * @property {boolean | null} looked whether it looked before crossing; null
 *   when not crossing
 * @property {number | null} margin how careful it is this time: how much
 *   longer than the crossing takes the gap to the next car must be
 * @property {number} froze ticks frozen in front of a car; -1: did not freeze
 * @property {Point | null} crossFrom where it stepped onto the road
 *
 * Other animals and perches
 * @property {number} sprayed smells of skunk until this tick
 * @property {Map<number, number> | undefined} dogFear dogs that chased it, by
 *   id, with the tick until which it gives them more room
 * @property {number | undefined} perchOn 1 while up on a perch
 * @property {number | undefined} perchT ticks left to stay there
 *
 * Mating (queens and toms)
 * @property {number} estrus queen: ticks left in heat; 0 if not
 * @property {Map<Cat, number> | null} suitors queen in heat: toms courting
 *   her, with how much of the mating each has had
 * @property {[Cat, number][] | null} dads pregnant queen: the toms she mated
 *   with, and how much
 * @property {number} preg ticks until she gives birth; 0 if not pregnant
 * @property {number} cool ticks until she can come into heat again
 * @property {Cat | null} court tom: the queen he is courting
 * @property {number} courtCool tom: courts nobody until this tick
 *
 * A mother and her litter
 * @property {Cat[] | null} litter her latest litter, dead kittens included
 * @property {Point | null} nestPos where her nest is
 * @property {number} nurseT ticks left of nursing
 * @property {number} lastNurse tick when she last nursed; -1e9 right after
 *   a birth
 * @property {NestMove | null | undefined} moveNest move to a new nest under way
 * @property {number | undefined} lastMove tick when she last decided to move
 * @property {Cat | null | undefined} carryKit kitten in her mouth
 * @property {number | undefined} onGuard 1 while standing guard at the nest
 * @property {Cat | null} carryK kitten she is bringing prey to
 * @property {number} carryV energy in that prey
 * @property {number | undefined} carryP how palatable it is
 * @property {string | undefined} carryKind what it is: 'mouse', 'rat', 'rabbit'
 * @property {number} carryT ticks spent carrying it; she eats it after 400
 *
 * A kitten
 * @property {Cat | null} mom mother, or foster mother; null once adult, or if
 *   it came from outside
 * @property {number | null} dadId father's id; null if unknown or not from
 *   this map
 * @property {string | null} dadName
 * @property {string | null} momName
 * @property {undefined} [outside] never set; there so that code can tell a cat
 *   from an OutsideTom
 * @property {Set<number> | null} mates ids of the toms its mother mated with;
 *   they leave it alone
 * @property {Point | null} nest its nest; null once old enough to leave it
 * @property {Point | null} nOff where in the nest it lies, from the center
 * @property {boolean} nestHid the nest is hidden: foxes miss it
 * @property {number} fedT tick when it last nursed
 * @property {Cat | null | undefined} carriedBy its mother, while she carries it
 *
 * Cached for a few ticks, to save time
 * @property {number | null} _et tick when the next six were worked out
 * @property {number} _ex where it was then
 * @property {number} _ey
 * @property {boolean} _sh in a shed
 * @property {boolean} _tr at a tree
 * @property {boolean} _wd in the woods
 * @property {boolean | undefined} _pe at a perch
 * @property {boolean} inH in a hedge (checked every 10 ticks)
 * @property {{ t: number, x: number, y: number,
 *   r: [number, number, Bowl | null, number] | null } | null | undefined} _wf last
 *   search for water: tick, where it was, and the water found (x, y, and the
 *   bowl if it is one)
 * @property {number | undefined} _hw tick when, very thirsty, it last sniffed
 *   around for water
 * @property {Goal | null} _vt the goal its route was worked out for
 * @property {number | undefined} vocT for the page only: when its last speech
 *   bubble was drawn, ms
 */

// ---------- a caretaker ----------

/**
 * What a caretaker remembers of one cat.
 * @typedef {object} CatMemory
 * @property {number} aff how fond they are of it, 0 to 1
 * @property {number} tr how much the cat trusts them, 0 to 1
 * @property {number} seen days they have seen it close by
 * @property {number} lastDay last such day
 * @property {number} t the cat's personality type
 * @property {string} [name] name they gave it
 * @property {number} [vet] day they last took it to the vet
 */

/**
 * The caretaker of one patch (S.carers, by patch). Made by makeCarer in
 * sim/people.js, which gives the ranges of the personality fields. Unlike a
 * cat, a caretaker does gain fields later: the ones in [brackets]. While out
 * on a feeding round they are also in S.hum, with the other people.
 * @typedef {object} Caretaker
 *
 * Who they are
 * @property {number} id
 * @property {'care'} kind tells them from adopters in S.hum
 * @property {string} name
 * @property {number} ti their patch (index into LY)
 * @property {number} gnum how many caretakers lived in the house before
 * @property {number} age0 age when they started, years
 * @property {number} [yrs] age now, years (the simulated year is shorter)
 * @property {Point} home their front door
 * @property {{ d: number, text: string }[]} log diary by day, newest first, 7
 *   entries
 *
 * Personality
 * @property {number} gen generosity: multiplies the food they put out
 * @property {number} hardy goes out in the rain anyway, 0 to 1
 * @property {number} rel reliability: chance of doing the round, 0.75 to 1
 * @property {number} start usual start of the round, as a share of the day
 * @property {number} punct punctuality, 0 to 1
 * @property {number} pat ticks they wait at each bowl
 * @property {number} fav how much they favor the cats they are fond of, 0 to 1
 * @property {number[]} taste liking for each personality type (6 values)
 *
 * The cats
 * @property {Map<number, CatMemory>} mem cats they know, by id
 * @property {number} fed treats given by hand, in all
 * @property {number} named cats named, in all; shown nowhere
 * @property {number} [rehomeT] finds no more homes for cats until this tick
 *
 * Today
 * @property {number} today day these fields were last reset
 * @property {number} todayStart start of today's round, as a share of the day
 * @property {boolean} [went] today's round is decided: done, under way, or
 *   skipped
 * @property {boolean} [went2] today's evening look at the bowls is done
 * @property {number} rounds rounds done, in all
 * @property {number} missed rounds skipped, in all
 *
 * On a round
 * @property {boolean} inside at home, not on a round
 * @property {boolean} [done] the round is over
 * @property {number} x
 * @property {number} y
 * @property {number} [h] direction they face, radians
 * @property {[number, number, Bowl | null][]} route stops left: x, y, and the
 *   bowl there; the last is home, with null
 * @property {number} wait ticks left at this stop
 * @property {number} [age] ticks since the round began (not their age)
 * @property {number} [clk] ticks spent waiting at stops this round
 * @property {number} [treats] treats left in their pocket
 * @property {Set<number>} [seenToday] ids of cats met within 80 px
 * @property {Set<number>} [seen2] ids of cats seen within 250 px
 * @property {Map<number, number>} [lastSeen] number of the round when each
 *   cat was last seen within 250 px, by cat id; only the last 7 rounds
 * @property {number} [foodScale] food put out, as a multiple of a normal
 *   fill (updateFoodScale)
 * @property {number} [bowls] bowls set out for the colony's size (updateBowls)
 * @property {number | null} [best] closest they have come to this stop, px
 * @property {number} [bt] ticks since they last got closer
 * @property {number} [av] going around water, as for a cat
 * @property {number} [avN]
 * @property {number} [avL]
 * @property {number} [avT]
 * @property {number} [ux] position at the last check for being stuck
 * @property {number} [uy]
 *
 * Away, or gone for good
 * @property {number} [away] last day of a trip or illness
 * @property {boolean} [sub] a friend feeds the cats meanwhile
 * @property {number} [fill2] last day that a friend or neighbor filled the bowls
 * @property {boolean} [vacant] the caretaker has gone and the house is empty
 * @property {string} [why] why they went
 * @property {boolean} [noRepl] nobody will take over
 * @property {string} [nbFeed] name of the neighbor who puts food out instead
 *
 * Habits picked up during the run
 * @property {boolean} [pickup] takes the bowls in at dusk, because of raiders
 * @property {number} [clean] after a complaint: buries dead cats quickly
 *   through this day
 */

// ---------- small shapes used by a few functions ----------

/**
 * Traits that can also be read by a name held in a variable, for the loops
 * over all traits in sim/genetics.js.
 * @typedef {Traits & Record<string, number>} TraitsByName
 */

/**
 * The unseen father from outside the map (pickDadFrom in
 * sim/toms-and-queens.js).
 * @typedef {object} OutsideTom
 * @property {Traits} G
 * @property {CoatGenes} cg
 * @property {true} outside tells it from a cat on the map (Cat.outside)
 */

/**
 * Anything a spatial grid can hold (sim/spatial-grid.js). Items that are
 * dead or gone are skipped.
 * @typedef {object} GridItem
 * @property {number} x
 * @property {number} y
 * @property {unknown} [dead]
 * @property {unknown} [gone]
 */

/**
 * A cat's movement this tick, handed from one part of step.js to the next:
 * where it is heading, px, and how far it can go, px.
 * @typedef {{ x: number, y: number, speed: number }} Move
 */

/**
 * A cat after chooseWhenDue, which makes sure it has somewhere to go.
 * @typedef {Cat & { tgt: Goal }} CatWithGoal
 */

/**
 * A car (S.cars): on road ri, s px along it, driving in direction dir (1 or
 * -1); hx and hy are its heading, and it is placed on its first tick.
 * @typedef {object} Car
 * @property {number} ri
 * @property {number} s
 * @property {number} dir
 * @property {string} col
 * @property {number} x
 * @property {number} y
 * @property {number} hx
 * @property {number} hy
 */

/**
 * Anyone who walks around water (unstick and moveAround in
 * sim/movement.js): cats, people, and wild animals.
 * @typedef {object} Walker
 * @property {number} x
 * @property {number} y
 * @property {number} [id]
 * @property {number | null} [ux] position at the last check for being stuck; null
 *   before the first
 * @property {number | null} [uy]
 * @property {number} [av] side taken around water: 1, -1, or 0 for none
 * @property {number} [avN] wet steps taken on this side
 * @property {number} [avL] wet steps before turning back
 * @property {number} [avT] steps left before the side is forgotten, or the
 *   shore counts as lost
 * @property {number | null} [avH] heading along the shore; null when not
 *   following one
 * @property {number} [avD] distance to the goal where it met the water, px
 * @property {number} [avX] that goal
 * @property {number} [avY]
 */

/**
 * Someone in S.hum (an adopter, or a caretaker on a round) or a dog walker
 * (S.walk), and what is left of a dead cat or prey (S.bodies, S.left).
 * Not described yet: only the fields named here are checked.
 * @typedef {{ x: number, y: number } & Record<string, any>} Person
 * @typedef {{ x: number, y: number, ti: number, food: number } & Record<string, any>} Remains
 */

// ---------- the archive and the colony state ----------

/**
 * One cat's entry in the archive (S.arch), kept after the cat is gone, for
 * the family tree and the CSV export. Made by archiveAdd in sim/archive.js.
 * @typedef {object} ArchivedCat
 * @property {number} id
 * @property {number} t personality type (index into TY)
 * @property {boolean} fem
 * @property {string} coat the coat's name
 * @property {string} col color of its personality type
 * @property {number | null} momId
 * @property {number | null} dadId
 * @property {number} line female line (Cat.line)
 * @property {number} born tick of birth; negative if before the run
 * @property {number} seen tick when it was first archived
 * @property {'born here' | 'founder' | 'dumped pet' | 'moved in'} origin
 * @property {number | null} died tick when it died or left
 * @property {CauseOfDeath | null} cause
 * @property {number[]} kids ids of its kittens
 * @property {string | null} name story name, for Noki and Meko
 * @property {string | null} nick nickname from a caretaker
 * @property {Traits} tr
 * @property {boolean} neut neutered
 * @property {number} age ticks
 * @property {ArchivedState} [last] its state when it died or left
 * @property {NamedCatRecord['log']} [log] Noki and Meko only: latest diary lines
 * @property {NamedCatRecord['st']} [st] Noki and Meko only: diary counters
 */

/**
 * A cat's last state, for the export. Fields are as in Cat, except health.
 * @typedef {object} ArchivedState
 * @property {number} bc
 * @property {number} E
 * @property {number} sk
 * @property {number} rf
 * @property {Traits} tr
 * @property {string} health in words, such as "FIV+, wounded"
 */

/**
 * A cat that is away from the map for a while (S.held): at the vet, or
 * being neutered.
 * @typedef {object} HeldCat
 * @property {Cat} c
 * @property {number} until tick when it comes back
 * @property {number} x where it is put back
 * @property {number} y
 * @property {string} [why] 'vet', or 'hand' for neutering by a caretaker;
 *   missing when it came from a trap
 * @property {boolean} [away] it is off the map, and the cats it was with know
 * @property {number} [done] 1 once it is back
 */

/**
 * The colony state (S), made by reset(). Only the lists below are
 * described. S also holds about 200 counters and histories, which the
 * checker lets through without a look: a misspelled S.something that is
 * not in this list is NOT caught.
 * @typedef {StateLists & Record<string, any>} State
 *
 * @typedef {object} StateLists
 * @property {number} tick ticks since the start
 * @property {number} nid next free id, for cats, traps, and wild animals
 * @property {Cat[]} cats
 * @property {Cat[]} mcs Noki and Meko, when they are on
 * @property {HeldCat[]} held
 * @property {Prey[]} prey
 * @property {WildAnimal[]} wild
 * @property {WildAnimal[]} coys coyotes
 * @property {Person[]} hum adopters, and caretakers on a round
 * @property {Bowl[]} stn all bowls
 * @property {Bowl[]} act bowls in use
 * @property {ScrapPile[]} dumps
 * @property {WaterSpot[]} drips
 * @property {Trap[]} traps
 * @property {Car[]} cars
 * @property {{ x: number, y: number, t: number, owl: boolean }[]} swoops
 *   where a hawk or owl struck, and when
 * @property {Remains[]} bodies dead cats
 * @property {Caretaker[]} carers one per patch
 * @property {Neighbor[]} nbrs
 * @property {number[]} neutered cats neutered, by personality type
 * @property {number[]} adopted cats adopted, by personality type
 * @property {Record<string, number>} deaths by cause (CauseOfDeath)
 * @property {Perch[][]} perch perches, by patch
 * @property {Point[][]} wpts water's edge, by patch
 * @property {number[][]} hist history for the charts: cats of each type
 * @property {number[]} mhist history: mice
 * @property {(number | null)[][]} thist history: adults' average tameness,
 *   escalation, caution, and playfulness (null when there are no adults), then
 *   the day
 * @property {[number, number][]} nhist history: share of adults neutered, and
 *   number of cats
 * @property {Map<number, ArchivedCat>} arch every cat so far, by id
 */
