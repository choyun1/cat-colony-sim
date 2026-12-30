//# Bowl raiders and other predators: starting numbers, where they come from,
//# cover.
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

// @ts-check
import { P, SR, rnd, clamp } from './constants.js';
import { S } from './shared-state.js';
import { LY, W, H } from './map/tiles.js';
import { tileOf, tileOrigin, inRoad, inWoods, water } from './routing.js';
import { inPile, inHedge, nearBuilt } from './weather.js';
import { nearestDry } from './movement.js';

// ---------- wildlife: bowl raiders and other predators ----------
// starting numbers per patch by landscape: raccoons, opossums, skunks, foxes, and resident stray dogs (old city only)
/** @type {Record<string, number[]>} */
export const WILD_START_COUNTS = {
    farm: [2, 1, 1, 1, 0],
    suburb: [2, 1, 1, 1, 0],
    ind: [2, 1, 0, 1, 0],
    city: [0, 0, 0, 0, 3],
  },
  WILD_KINDS = ['raccoon', 'opossum', 'skunk', 'fox', 'dog'];
// What each kind is like. sp: walking speed (px a tick). eat: food it
// takes from a bowl or body each tick. need: how much food fills it.
// r: how close (px) a cat lets it come before keeping away; only the
// raccoon's value is read, the others' distances are set in step.js.
// col: dot color on the map.
export const WILD = {
  raccoon: { sp: 1.5, eat: 0.3, need: 22, r: 45, col: '#7d7a76' },
  opossum: { sp: 1.1, eat: 0.15, need: 14, r: 0, col: '#d9d4cc' },
  skunk: { sp: 1.1, eat: 0.15, need: 12, r: 32, col: '#1c1c1e' },
  fox: { sp: 2.4, col: '#c8642a' },
  dog: { sp: 2.7, col: '#a07850' },
};
// where a night visitor comes from: the edge of the woods, or (raccoons) the scraps
// cover a raider can hole up in: a brush pile, a hedge, the woods, or under a shed or porch
//
// Tries 18 random points within radius of (x, y), keeps those that are dry,
// off the road, inside patch tileIndex (if given) and in some cover, and
// returns the closest as [x, y], or null if none qualifies.
/**
 * @param {number} x
 * @param {number} y
 * @param {number} radius
 * @param {number} [tileIndex]
 * @returns {Point | null}
 */
export const coverNear = (x, y, radius, tileIndex) => {
  /** @type {Point | null} */
  let best = null,
    bestDistance = 1e9;
  for (let attempt = 0; attempt < 18; attempt++) {
    const angle = rnd(0, 6.28),
      distance = rnd(radius * 0.25, radius),
      px = clamp(x + Math.cos(angle) * distance, 8, W - 8),
      py = clamp(y + Math.sin(angle) * distance, 8, H - 8);
    if ((tileIndex != null && tileOf(px, py) !== tileIndex) || water(px, py) || inRoad(px, py))
      continue;
    if (!(inPile(px, py) || inHedge(px, py) || inWoods(px, py) || nearBuilt(px, py, 4))) continue;
    const fromCenter = Math.hypot(px - x, py - y);
    if (fromCenter < bestDistance) {
      bestDistance = fromCenter;
      best = [px, py];
    }
  }
  return best;
};

// Picks the den of a new wild animal on patch tileIndex, as [x, y].
/**
 * @param {number} tileIndex
 * @param {string} kind
 * @returns {Point}
 */
export function denSpot(tileIndex, kind) {
  const [originX, originY] = tileOrigin(tileIndex),
    layout = LY[tileIndex];
  // opossums, skunks, and some raccoons use whatever den is handy near the food: a brush pile, a hedge, under a shed
  if (kind !== 'fox' && SR() < 0.6) {
    const foodSpots = /** @type {FoodSpot[]} */ (S.act)
      .concat(P.scraps ? S.dumps : [])
      .filter(spot => spot.ti === tileIndex);
    if (foodSpots.length) {
      const spot = foodSpots[Math.floor(rnd(0, foodSpots.length))],
        cover = coverNear(spot.x, spot.y, 220, tileIndex);
      if (cover) return cover;
    }
  }
  // 40% of the remaining raccoons live by the garbage pile
  if (kind === 'raccoon' && SR() < 0.4)
    return [originX + layout.dump[0] + rnd(-30, 30), originY + layout.dump[1] + rnd(-30, 30)];
  // everyone else: a random point near the edge of the patch's woods
  // (85% of the way out on the woods' ellipse), moved to dry land if needed
  const woods = layout.woods,
    angle = rnd(0, 6.28);
  let x = originX + woods.cx + Math.cos(angle) * woods.rx * 0.85,
    y = originY + woods.cy + Math.sin(angle) * woods.ry * 0.85;
  x = clamp(x, 8, W - 8);
  y = clamp(y, 8, H - 8);
  if (water(x, y) || inRoad(x, y)) [x, y] = nearestDry(x, y);
  return [x, y];
}

// Adds a wild animal of this kind at (x, y), its den, on patch tileIndex.
// life: ticks until it leaves (forever if not given).
/**
 * @param {string} kind
 * @param {number} tileIndex
 * @param {number} x
 * @param {number} y
 * @param {number} [life]
 */
export function spawnWild(kind, tileIndex, x, y, life) {
  const [originX, originY] = tileOrigin(tileIndex);
  S.wild.push({
    kind,
    ti: tileIndex,
    x,
    y,
    hx: x, // home (den)
    hy: y,
    ox: originX, // the patch's corner
    oy: originY,
    wx: originX + rnd(80, 920), // first place to wander to
    wy: originY + rnd(60, 590),
    full: 0, // food eaten so far
    age: 0,
    life: life || 1e9,
    id: S.nid++,
    h: 0, // heading (radians)
  });
  // A dog gets a drive (how keen it is to chase cats): low for most
  // old-city strays (0.05 to 0.65, skewed low), higher elsewhere (0.35 to
  // 1). known: how used it is to each cat (by id, 0 to 1); it chases a
  // familiar cat less.
  if (kind === 'dog') {
    const dog = S.wild[S.wild.length - 1],
      draw = SR();
    dog.drive = LY[tileIndex].kind === 'city' ? 0.05 + 0.6 * draw * draw : 0.35 + 0.65 * draw;
    dog.known = new Map();
  }
}
const wildDeath = { raccoon: 'Killed by a raccoon', fox: 'Taken by a fox', dog: 'Killed by a dog' };
