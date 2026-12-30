//# Rats: where they live and their nightly foraging (ratStep).
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

// @ts-check
import { DAY, P, SR, rnd, clockTicks } from './constants.js';
import { S } from './shared-state.js';
import { LY, W, H, K } from './map/tiles.js';
import { tileOf, tileOrigin, inRoad, water } from './routing.js';
import { RAT_CAPACITY, nightStart } from './weather.js';
import { catGrid, near } from './spatial-grid.js';
import { newPrey, hasPlotArmor } from './cats.js';
import { YEAR, NEST_A, ADULT } from './disease-and-life-cycle.js';
import { nearestDry } from './movement.js';

// rats live around trash, sheds, brush piles, the house, and the cat bowls, more of them in town than in the country
//
// Builds S.ratHome: for each patch, the list of burrow spots (the garbage
// pile, beside the house, the back of each shed, each brush pile, beside
// each cat bowl), moved to dry land where needed. Then, with rats on,
// starts each patch at 60% of its rat capacity, each rat at a random
// burrow, 60% of them grown.
export function buildRats() {
  S.ratHome = LY.map((layout, tileIndex) => {
    const [originX, originY] = tileOrigin(tileIndex),
      burrows = [
        [originX + layout.dump[0], originY + layout.dump[1]],
        [originX + layout.house[0] + 20, originY + layout.house[1] + 40],
      ];
    for (const shed of layout.sheds)
      burrows.push([originX + shed.x + shed.w / 2, originY + shed.y + shed.h + 4]);
    for (const pile of layout.piles) burrows.push([originX + pile[0], originY + pile[1]]);
    for (const station of S.stn)
      if (station.ti === tileIndex) burrows.push([station.x, station.y + 16]);
    return burrows.map(spot =>
      water(spot[0], spot[1]) || inRoad(spot[0], spot[1]) ? nearestDry(spot[0], spot[1]) : spot,
    );
  });
  if (P.rats)
    for (let tileIndex = 0; tileIndex < K * K; tileIndex++) {
      const startCount = Math.round((RAT_CAPACITY[LY[tileIndex].kind] || 0) * 0.6),
        burrows = S.ratHome[tileIndex];
      for (let i = 0; i < startCount; i++) {
        const burrow = burrows[Math.floor(rnd(0, burrows.length))];
        spawnRat(burrow[0] + rnd(-10, 10), burrow[1] + rnd(-10, 10), SR() < 0.6);
      }
    }
}

// Adds a rat at (x, y) unless that is water or road; big = grown. A grown
// rat starts 0.2 years old. Each rat lives 0.5 to 1.2 years (rl, ticks
// left) and takes the nearest burrow on its patch as home.
/**
 * @param {number} x
 * @param {number} y
 * @param {boolean} big
 * @returns {Rat | null}
 */
export function spawnRat(x, y, big) {
  if (water(x, y) || inRoad(x, y)) return null;
  const rat = /** @type {Rat} */ (newPrey(x, y, 0));
  rat.rat = true;
  rat.big = big;
  rat.born = big ? S.tick - Math.round(0.2 * YEAR) : S.tick;
  rat.rl = Math.round(rnd(0.5, 1.2) * YEAR);
  // created on first use otherwise; undefined reads the same, and every rat gets the same layout (NOTES.md, 2026-12-21)
  rat.waryT = undefined;
  rat.stand = undefined;
  let home = null,
    homeDistance = 1e9;
  for (const burrow of S.ratHome[tileOf(x, y)] || []) {
    const distance = Math.hypot(burrow[0] - x, burrow[1] - y);
    if (distance < homeDistance) {
      homeDistance = distance;
      home = burrow;
    }
  }
  [rat.hx, rat.hy] = home || [x, y];
  S.prey.push(rat);
  return rat;
}
// a rat's night: lie up at home by day; at night forage within ~120 px of home, backing off toward home from cats (a grown rat often stands its ground);
// raid the cat bowls; and kill a newborn kitten left alone in the nest.
// A rat that notices a cat stays wary for a while (RAT_WARY ticks after it last noticed one) instead of forgetting it between checks:
// it heads home, and once there it stays in its burrow until the wariness wears off. Rats avoid cats and spend more time in
// their burrows when cats are about (Parsons et al. 2018, Front. Ecol. Evol. 6:146). Movement is what sets off the strongest
// defense (Blanchard, Mast & Blanchard 1975, J. Comp. Physiol. Psychol. 88:81), but live-cat smell alone makes rats hide
// (Dielenberg & McGregor 2001, Neurosci. Biobehav. Rev. 25:597), so a sleeping cat only counts up close, where a rat would smell it.
// RAT_WARY and RAT_SMELL are tuning guesses (NOTES.md, 2026-12-20).
const RAT_SEE = 50,
  RAT_SMELL = 15,
  RAT_WARY = 30;
// One tick of a rat's life. night: whether it is night.
/**
 * @param {Rat} rat
 * @param {boolean} night
 */
export function ratStep(rat, night) {
  // old age
  if (--rat.rl <= 0) {
    rat.gone = 1;
    S.ratDied = (S.ratDied || 0) + 1;
    return;
  }
  // a young rat is grown after 0.15 years
  if (!rat.big && S.tick - rat.born > 0.15 * YEAR) rat.big = true;
  // By day (from just after dawn to just before dusk) it lies hidden in
  // its burrow, drifting 5% of the way home each tick.
  const dayShare = (S.tick % DAY) / DAY;
  if (!night && dayShare > 0.05 && dayShare < nightStart() - 0.05) {
    rat.hid = true;
    rat.nest = true;
    rat.x += (rat.hx - rat.x) * 0.05;
    rat.y += (rat.hy - rat.y) * 0.05;
    return;
  }
  rat.nest = false;
  // look for cats every third tick: an awake cat within RAT_SEE px, or a sleeping one within RAT_SMELL px; a newly noticed cat
  // starts a scare, in which a grown rat facing an adult cat decides once whether to stand its ground (half the time)
  if ((S.tick + rat.id) % 3 === 0) {
    let threat = /** @type {Cat | null} */ (null),
      threatDistanceSquared = 1e9;
    near(catGrid, rat.x, rat.y, RAT_SEE, (cat, distanceSquared) => {
      if (cat.sleep && distanceSquared > RAT_SMELL * RAT_SMELL) return;
      if (distanceSquared < threatDistanceSquared) {
        threatDistanceSquared = distanceSquared;
        threat = cat;
      }
    });
    if (threat) {
      if (!(/** @type {number} */ (rat.waryT) > S.tick))
        rat.stand = rat.big && threat.age >= ADULT && SR() < 0.5;
      rat.waryT = S.tick + RAT_WARY;
    }
  }
  const wary = /** @type {number} */ (rat.waryT) > S.tick;
  if (!wary) rat.stand = false;
  // a wary rat that is home (within 10 px) stays hidden in its burrow
  if (wary && !rat.stand && Math.hypot(rat.x - rat.hx, rat.y - rat.hy) < 10) {
    rat.hid = true;
    rat.run = 0;
    return;
  }
  rat.hid = false;
  // Where to go: a wary rat runs home at 1.8 px a tick; otherwise it
  // walks at 0.6 px a tick to its foraging spot, and on reaching it picks
  // a new one 10 to 120 px from home (grown) or 10 to 50 px (young),
  // avoiding water and usually roads.
  let goalX = rat.wx,
    goalY = rat.wy,
    speed = 0.6;
  if (wary && !rat.stand) {
    goalX = rat.hx;
    goalY = rat.hy;
    speed = 1.8;
    rat.run = 1;
  } else {
    rat.run = 0;
    if (Math.hypot(rat.x - rat.wx, rat.y - rat.wy) < 3) {
      const angle = rnd(0, 6.28),
        distance = rnd(10, rat.big ? 120 : 50);
      rat.wx = rat.hx + Math.cos(angle) * distance;
      rat.wy = rat.hy + Math.sin(angle) * distance;
      if (water(rat.wx, rat.wy) || (inRoad(rat.wx, rat.wy) && SR() < 0.8)) {
        rat.wx = rat.x;
        rat.wy = rat.y;
      }
    }
  }
  // a step into water is blocked; a rat walking to a foraging spot then picks a new one instead of waiting at the bank all night
  const goalDistance = Math.hypot(goalX - rat.x, goalY - rat.y) || 1,
    nextX = rat.x + ((goalX - rat.x) / goalDistance) * Math.min(speed, goalDistance),
    nextY = rat.y + ((goalY - rat.y) / goalDistance) * Math.min(speed, goalDistance);
  if (!water(nextX, nextY)) {
    rat.x = nextX;
    rat.y = nextY;
  } else if (!rat.run) {
    rat.wx = rat.x;
    rat.wy = rat.y;
  }
  // a rat that wanders 20 px off the map is gone
  if (!(rat.x > -20 && rat.x < W + 20 && rat.y > -20 && rat.y < H + 20)) {
    rat.gone = 1;
    return;
  }
  rat.h = Math.atan2(goalY - rat.y, goalX - rat.x);
  // run over by a car within 22 px on the road
  if (inRoad(rat.x, rat.y) && S.cars.length)
    for (const car of S.cars)
      if (Math.abs(car.x - rat.x) < 22 && Math.abs(car.y - rat.y) < 22) {
        rat.gone = 1;
        break;
      }
  // 30 times a day (every 20 ticks of 600) it feeds: up to 0.3 from each body or leftover prey
  // within 20 px; from each cat bowl within 25 px, up to 1.2 (grown) or
  // 0.6 (young); and it may kill a newborn kitten in a nest within 18 px
  // whose mother is dead or more than 60 px away (chance 1% for a grown
  // rat, 0.3% for a young one, per check).
  if ((S.tick + rat.id) % clockTicks(20) === 0) {
    for (const remains of (S.bodies || []).concat(S.left || []))
      if (
        remains.food > 0 &&
        Math.abs(remains.x - rat.x) < 20 &&
        Math.abs(remains.y - rat.y) < 20
      ) {
        const eaten = Math.min(0.3, remains.food);
        remains.food -= eaten;
        S.scavRat = (S.scavRat || 0) + eaten;
      }
    for (const station of S.act)
      if (
        station.stock > 0 &&
        Math.abs(station.x - rat.x) < 25 &&
        Math.abs(station.y - rat.y) < 25
      ) {
        const eaten = Math.min(station.stock, rat.big ? 1.2 : 0.6);
        station.stock -= eaten;
        S.ratAte = (S.ratAte || 0) + eaten;
      }
    near(catGrid, rat.x, rat.y, 18, kitten => {
      if (
        kitten.nest &&
        kitten.age < NEST_A * 0.6 &&
        !kitten.dead &&
        !hasPlotArmor(kitten) &&
        (!kitten.mom ||
          kitten.mom.dead ||
          Math.hypot(kitten.mom.x - kitten.x, kitten.mom.y - kitten.y) > 60) &&
        SR() < (rat.big ? 0.01 : 0.003)
      ) {
        kitten.dead = 'Killed by a rat';
        S.ratKits = (S.ratKits || 0) + 1;
        return false;
      }
    });
  }
}
