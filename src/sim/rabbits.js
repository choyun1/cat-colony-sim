//# Rabbits: arrivals, daily life, what one is worth, and what becomes of
//# them (rabbitStep, addRabbits).
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

// @ts-check
import { DAY, P, PAUSE, PREY_V, SR, rnd, clamp } from './constants.js';
import { S } from './shared-state.js';
import { LY, W, H, K } from './map/tiles.js';
import { tileOf, tileOrigin, inRoad, inMeadow, inWoods, water, crossesRoad } from './routing.js';
import { inHedge, inPile, fieldSpot, nightStart, seasonValue } from './weather.js';
import { catGrid, wildGrid, coyoteGrid, near } from './spatial-grid.js';
import { newPrey } from './cats.js';
import { YEAR } from './disease-and-life-cycle.js';
import { nearestDry } from './movement.js';

// Cottontails, in every landscape but the old city: a few grown rabbits per
// patch and, from spring to early fall, young ones just out of the nest.
// Cats bring in young rabbits up to about 220 g and rarely heavier ones
// (Paul & Friend 2020, J. Wildl. Dis. 56:965). Young ones leave the nest at
// about 2 weeks (Animal Diversity Web, Sylvilagus floridanus). Sources and
// guesses: docs/design/rabbits.md and docs/SOURCES.md, area 3.

// grown rabbits a patch holds (a tuning guess)
const GROWN_PER_PATCH = 3,
  // young rabbits leaving the nest, per patch per day, at the summer peak
  // (tuned so that a fed cat catches about 2 to 5 per 365 days)
  YOUNG_PER_DAY = 1.2,
  // share of that peak in spring, summer, autumn, and winter
  YOUNG_BY_SEASON = [0.7, 1, 0.4, 0],
  // grams when it leaves the nest, and when it is too big for most cats
  YOUNG_WEIGHT = [75, 220],
  // the time between the two, about 4 weeks of the simulated year
  // (a function, because the season length can change on a new map)
  youngSpan = () => (4 / 52) * YEAR,
  // grams, grown (adult females weigh 842 to 1,533 g; Virginia DWR)
  /** @type {[number, number]} */
  GROWN_WEIGHT = [850, 1500],
  // mean time until a grown rabbit dies of something not simulated, in
  // years. With predators and cars on top, one should last about 15 months
  // (average life span; Virginia DWR)
  GROWN_OTHER_DEATHS = 2.5,
  // mean time until a missing grown rabbit is replaced (a guess: a month)
  moveInTime = () => YEAR / 12,
  // how long a rabbit that got away from a fox or coyote stays out of reach: half a day
  GONE_TO_GROUND = DAY / 2,
  // energy per gram, as for a mouse: PREY_V for about 20 g
  ENERGY_PER_GRAM = PREY_V / 20,
  // the most a cat eats of one rabbit, in grams: a whole young one
  MEAL_WEIGHT = YOUNG_WEIGHT[1];

// what a cat can eat of this rabbit, as energy (15 to 44)
/** @param {Rabbit} rabbit */
export const rabbitMeal = rabbit => ENERGY_PER_GRAM * Math.min(rabbit.weight, MEAL_WEIGHT);
// what a cat leaves of a grown rabbit for scavengers, at most the 22 that a
// dead cat's body holds
/** @param {Rabbit} rabbit */
export const rabbitRemains = rabbit =>
  Math.min(22, ENERGY_PER_GRAM * Math.max(0, rabbit.weight - MEAL_WEIGHT));

// A place for a rabbit to sit out the day on patch tileIndex, as [x, y]: a
// hedge, brush pile, woods, or tall meadow.
/**
 * @param {number} tileIndex
 * @returns {Point}
 */
function restingSpot(tileIndex) {
  const [originX, originY] = tileOrigin(tileIndex);
  for (let attempt = 0; attempt < 60; attempt++) {
    const x = originX + rnd(15, 985),
      y = originY + rnd(15, 635);
    if (water(x, y) || inRoad(x, y)) continue;
    if (inHedge(x, y) || inPile(x, y) || inWoods(x, y) || inMeadow(x, y)) return [x, y];
  }
  return fieldSpot(tileIndex);
}

// Adds a rabbit at a resting spot on patch tileIndex.
/**
 * @param {number} tileIndex
 * @param {boolean} grown
 */
function spawnRabbit(tileIndex, grown) {
  const [x, y] = restingSpot(tileIndex);
  if (water(x, y) || inRoad(x, y)) return;
  const rabbit = /** @type {Rabbit} */ (newPrey(x, y, 0));
  rabbit.rabbit = true;
  rabbit.grown = grown;
  rabbit.weight = grown ? rnd(...GROWN_WEIGHT) : YOUNG_WEIGHT[0];
  rabbit.born = S.tick; // when it appeared on the map
  rabbit.safeUntil = 0; // out of reach of foxes and coyotes until this tick
  rabbit.homeX = x;
  rabbit.homeY = y;
  S.prey.push(rabbit);
  S.rabbitCount[grown ? 'movedIn' : 'young']++;
}

// Starts the counts and, with rabbits on, puts the grown ones on the map.
// S.rabbitCount: arrivals, and how rabbits were lost (a cause for young
// ones, the cause plus "Grown" for grown ones). grownTicks: time lived on
// the map by grown rabbits that have died.
export function buildRabbits() {
  S.rabbitCount = { young: 0, movedIn: 0, grewUp: 0, grownTicks: 0 };
  for (const cause of ['cat', 'fox', 'coyote', 'raptor', 'car', 'other'])
    S.rabbitCount[cause] = S.rabbitCount[cause + 'Grown'] = 0;
  if (!P.rabbits) return;
  for (let tileIndex = 0; tileIndex < K * K; tileIndex++)
    if (LY[tileIndex].kind !== 'city')
      for (let i = 0; i < GROWN_PER_PATCH; i++) spawnRabbit(tileIndex, true);
}

// Takes a rabbit off the map and counts why.
/**
 * @param {Rabbit} rabbit
 * @param {string} cause
 */
export function loseRabbit(rabbit, cause) {
  rabbit.gone = 1;
  S.rabbitCount[cause + (rabbit.grown ? 'Grown' : '')]++;
  if (rabbit.grown) S.rabbitCount.grownTicks += S.tick - rabbit.born;
}

// Arrivals, once a tick: young ones leaving hidden nests, by season, and
// grown ones moving in where one is missing.
export function addRabbits() {
  if (!P.rabbits) return;
  const youngChance = (YOUNG_PER_DAY / DAY) * seasonValue(YOUNG_BY_SEASON, 0.5);
  for (let tileIndex = 0; tileIndex < K * K; tileIndex++) {
    if (LY[tileIndex].kind === 'city') continue;
    if (SR() < youngChance) spawnRabbit(tileIndex, false);
    if (S.tick % 30 === 0) {
      let grown = 0;
      for (const prey of /** @type {Rabbit[]} */ (S.prey))
        if (prey.rabbit && prey.grown && !prey.gone && tileOf(prey.homeX, prey.homeY) === tileIndex)
          grown++;
      if (SR() < ((GROWN_PER_PATCH - grown) * 30) / moveInTime()) spawnRabbit(tileIndex, true);
    }
  }
}

// One tick of a rabbit's life. night: whether it is night.
/**
 * @param {Rabbit} rabbit
 * @param {boolean} night
 */
export function rabbitStep(rabbit, night) {
  const age = S.tick - rabbit.born;
  if (rabbit.grown) {
    // disease, old age, and anything else not simulated
    if (SR() < 1 / (GROWN_OTHER_DEATHS * YEAR)) {
      loseRabbit(rabbit, 'other');
      return;
    }
  } else {
    rabbit.weight = YOUNG_WEIGHT[0] + (YOUNG_WEIGHT[1] - YOUNG_WEIGHT[0]) * (age / youngSpan());
    // too big for most cats now: it moves on to a home range of its own
    if (age >= youngSpan()) {
      rabbit.gone = 1;
      S.rabbitCount.grewUp++;
      return;
    }
  }
  if (water(rabbit.x, rabbit.y)) {
    [rabbit.x, rabbit.y] = nearestDry(rabbit.x, rabbit.y);
    [rabbit.homeX, rabbit.homeY] = [rabbit.x, rabbit.y];
  }
  // out feeding from dusk to dawn, sitting tight in cover by day
  const dayShare = (S.tick % DAY) / DAY,
    active = night || dayShare < 0.08 || dayShare > nightStart() - 0.09,
    fromHome = Math.hypot(rabbit.x - rabbit.homeX, rabbit.y - rabbit.homeY);
  rabbit.nest = !active && !rabbit.run && fromHome < 6;

  // What it runs from: a cat, fox, stray dog, or coyote it has noticed. It
  // notices a running cat from farther off than one that is creeping up,
  // and a grown rabbit notices sooner. (Distances are tuning guesses.)
  let threat = /** @type {Cat | WildAnimal | null} */ (null),
    nearest = 1e9;
  if (rabbit.run || (S.tick + rabbit.id) % 2 === 0) {
    const alertness = (rabbit.grown ? 2 : 1) * (night ? 0.75 : 1) * (rabbit.nest ? 0.5 : 1);
    near(catGrid, rabbit.x, rabbit.y, 45 * alertness, (cat, distanceSquared) => {
      const noticed = ((cat.v || 0) > 1.3 ? 45 : 14) * alertness;
      if (cat.sleep || distanceSquared > noticed * noticed || distanceSquared >= nearest) return;
      nearest = distanceSquared;
      threat = cat;
    });
    /**
     * @param {WildAnimal} hunter
     * @param {number} distanceSquared
     */
    const flee = (hunter, distanceSquared) => {
      if (hunter.kind && hunter.kind !== 'fox' && hunter.kind !== 'dog') return;
      if (distanceSquared >= nearest) return;
      nearest = distanceSquared;
      threat = hunter;
    };
    near(wildGrid, rabbit.x, rabbit.y, 50 * alertness, flee);
    near(coyoteGrid, rabbit.x, rabbit.y, 50 * alertness, flee);
  }

  let goalX = rabbit.wx,
    goalY = rabbit.wy,
    speed = 0.5;
  if (threat && rabbit.stam > 0) {
    // dash for home if that leads away from the threat, else straight away
    rabbit.nest = false;
    rabbit.run = 1;
    const newScare = !(/** @type {number} */ (rabbit.pauseT) > S.tick);
    rabbit.pauseT = S.tick + PAUSE;
    rabbit.stam -= 1.5;
    speed = rabbit.grown ? 5.5 : 2.6;
    const threatToHome = Math.hypot(threat.x - rabbit.homeX, threat.y - rabbit.homeY);
    // It makes this choice once per scare, and if it is found at home it
    // runs on. Choosing again every tick, it ran home and away in turn.
    if (newScare) rabbit.runHome = threatToHome > fromHome;
    if (fromHome <= 6) rabbit.runHome = false;
    if (rabbit.runHome) {
      goalX = rabbit.homeX;
      goalY = rabbit.homeY;
    } else {
      const distance = Math.sqrt(nearest) || 1;
      goalX = rabbit.x + ((rabbit.x - threat.x) / distance) * 40;
      goalY = rabbit.y + ((rabbit.y - threat.y) / distance) * 40;
    }
  } else {
    rabbit.run = 0;
    rabbit.stam = Math.min(60, rabbit.stam + 0.25);
    if (rabbit.nest) return;
    // just out of danger: it sits still for a moment, unless on a road
    if (/** @type {number} */ (rabbit.pauseT) > S.tick && !inRoad(rabbit.x, rabbit.y)) return;
    if (!active) {
      goalX = rabbit.homeX;
      goalY = rabbit.homeY;
    } else if (Math.hypot(rabbit.x - rabbit.wx, rabbit.y - rabbit.wy) < 3) {
      // the next place to graze, near home and not across a road
      const reach = rabbit.grown ? 150 : 60,
        x = clamp(rabbit.homeX + rnd(-reach, reach), 5, W - 5),
        y = clamp(rabbit.homeY + rnd(-reach, reach), 5, H - 5);
      if (!water(x, y) && !inRoad(x, y) && !crossesRoad(rabbit.x, rabbit.y, x, y)) {
        rabbit.wx = x;
        rabbit.wy = y;
      }
      return;
    }
  }
  const distance = Math.hypot(goalX - rabbit.x, goalY - rabbit.y) || 1,
    nextX = clamp(rabbit.x + ((goalX - rabbit.x) / distance) * Math.min(speed, distance), 5, W - 5),
    nextY = clamp(rabbit.y + ((goalY - rabbit.y) / distance) * Math.min(speed, distance), 5, H - 5);
  rabbit.h = Math.atan2(goalY - rabbit.y, goalX - rabbit.x);
  if (water(nextX, nextY) || (inRoad(nextX, nextY) && !inRoad(rabbit.x, rabbit.y) && SR() < 0.95)) {
    // blocked by water, or balks at a road: graze here instead, and settle here if it was going home
    [rabbit.wx, rabbit.wy] = [rabbit.x, rabbit.y];
    if (!active && !rabbit.run) [rabbit.homeX, rabbit.homeY] = [rabbit.x, rabbit.y];
  } else {
    rabbit.x = nextX;
    rabbit.y = nextY;
  }
  if (inRoad(rabbit.x, rabbit.y))
    for (const car of S.cars)
      if (Math.abs(car.x - rabbit.x) < 22 && Math.abs(car.y - rabbit.y) < 22) {
        loseRabbit(rabbit, 'car');
        return;
      }
}

// A fox or coyote that has caught up with a rabbit kills it with the given
// chance; otherwise the rabbit bolts to cover. Returns whether it was killed.
/**
 * @param {Rabbit} rabbit
 * @param {number} chance
 * @param {string} hunter
 */
export function catchRabbit(rabbit, chance, hunter) {
  if (SR() < chance) {
    loseRabbit(rabbit, hunter);
    return true;
  }
  rabbit.safeUntil = S.tick + GONE_TO_GROUND;
  const x = clamp(rabbit.x + rnd(-60, 60), 5, W - 5),
    y = clamp(rabbit.y + rnd(-60, 60), 5, H - 5);
  if (!water(x, y) && !inRoad(x, y)) {
    rabbit.x = x;
    rabbit.y = y;
  }
  return false;
}
