//# Room at resting spots: how many cats fit at a perch, a tree, a building or
//# beside a friend, and where a cat goes when a spot is full.
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

// @ts-check
import { SR, rnd } from './constants.js';
import { S } from './shared-state.js';
import { LY } from './map/tiles.js';
import { tileOf, tileOrigin, localX, localY, inRoad, patchAt, water } from './routing.js';
import { atTree } from './weather.js';
import { catGrid, near } from './spatial-grid.js';
import { WEAN_A } from './disease-and-life-cycle.js';
import { perchNear } from './knowledge.js';

// Most cats that rest together (docs/design/cats-sharing-a-spot.md): 2 on a
// perch or at a tree (a guess), 5 anywhere else (the top of Alley Cat Allies'
// advice of room for 3 to 5 cats in an outdoor shelter).
const PERCH_LIMIT = 2,
  GROUP_LIMIT = 5,
  // cats within this distance, px, rest together; the same as for a sleeping pile
  GROUP_RADIUS = 16,
  // cats at one spot lie at least this far apart, px, if they can
  BODY_GAP = 6;

// the most cats that may rest at (x, y). A cat house is small enough that its
// roof and its inside count as one place.
/**
 * @param {number} x
 * @param {number} y
 */
export function restLimit(x, y) {
  const patchX = localX(x),
    patchY = localY(y),
    inCatHouse = patchAt(x, y).sheds.some(
      shed =>
        shed.k === 'cathouse' &&
        patchX > shed.x &&
        patchX < shed.x + shed.w &&
        patchY > shed.y &&
        patchY < shed.y + shed.h,
    );
  return !inCatHouse && (perchNear(x, y, 7) || atTree(x, y)) ? PERCH_LIMIT : GROUP_LIMIT;
}

// Nursing mothers, and kittens still with their mother, are never turned away
// and do not count toward the limit.
/** @param {Cat} cat */
const exempt = cat =>
  !!cat.nest || !!cat.nestPos || !!(cat.mom && !cat.mom.dead && cat.age < WEAN_A);

// how many other cats have settled near (x, y): asleep, or awake and not
// walking
/**
 * @param {Cat} cat
 * @param {number} x
 * @param {number} y
 */
function restingNear(cat, x, y) {
  let count = 0;
  near(catGrid, x, y, GROUP_RADIUS, other => {
    if (other !== cat && !exempt(other) && (other.sleep || !other.moving)) count++;
  });
  return count;
}

// whether this cat may rest at (x, y) without passing the limit there
/**
 * @param {Cat} cat
 * @param {number} x
 * @param {number} y
 */
export const roomAt = (cat, x, y) => exempt(cat) || restingNear(cat, x, y) < restLimit(x, y);

// Picks a place to lie from 12 random tries: the first with room that is at
// least BODY_GAP from every other cat, or else the one with room that is
// farthest from the others. Null if no try has room.
/**
 * @param {Cat} cat
 * @param {() => Point} randomPlace
 * @returns {Point | null}
 */
function pickPlace(cat, randomPlace) {
  /** @type {Point | null} */
  let best = null,
    bestGap = -1;
  for (let attempt = 0; attempt < 12; attempt++) {
    const [x, y] = randomPlace();
    if (water(x, y) || inRoad(x, y) || !roomAt(cat, x, y)) continue;
    let gap = GROUP_RADIUS;
    near(catGrid, x, y, GROUP_RADIUS, (other, squaredDistance) => {
      if (other !== cat) gap = Math.min(gap, Math.sqrt(squaredDistance));
    });
    if (gap >= BODY_GAP) return [x, y];
    if (gap > bestGap) {
      bestGap = gap;
      best = [x, y];
    }
  }
  return best;
}

// a random place `inner` to `outer` px from (x, y)
/** @type {(x: number, y: number, inner: number, outer: number) => Point} */
const placeAround = (x, y, inner, outer) => {
  const angle = SR() * 6.283,
    distance = rnd(inner, outer);
  return [x + Math.cos(angle) * distance, y + Math.sin(angle) * distance];
};

// a place beside a sleeping cat, or null if its group is full
/**
 * @param {Cat} cat
 * @param {Cat} friend
 * @returns {Point | null}
 */
export function placeBeside(cat, friend) {
  // +1 for the friend itself
  if (restingNear(cat, friend.x, friend.y) >= restLimit(friend.x, friend.y)) return null;
  return pickPlace(cat, () => placeAround(friend.x, friend.y, 6, 9));
}

// a free perch closer than maxDist to (x, y), nearest first, as a place on
// it; within 5 px of its center, because a cat over 7 px away is not up high
/**
 * @param {Cat} cat
 * @param {number} x
 * @param {number} y
 * @param {number} maxDist
 * @returns {Point | null}
 */
export const freePerch = (cat, x, y, maxDist) => freeSpot(cat, x, y, maxDist, 'perch');

// The nearest place to rest with room, closer than maxDist to (x, y): on a
// perch (weaned cats only), at a tree, or anywhere inside a building. Distances
// are to the perch, the trunk, or the building's center, as in refuge()
// (weather.js), which cats in flight still use, full or not.
/**
 * @param {Cat} cat
 * @param {number} x
 * @param {number} y
 * @param {number} maxDist
 * @param {'any' | 'perch' | 'cover'} [kind] cover: at a tree or in a building
 * @returns {Point | null}
 */
export function freeSpot(cat, x, y, maxDist, kind = 'any') {
  const tileIndex = tileOf(x, y),
    [originX, originY] = tileOrigin(tileIndex),
    layout = LY[tileIndex];
  /** @type {{ dist: number, place: () => Point }[]} */
  const spots = [];
  /** @type {(spotX: number, spotY: number, place: () => Point) => void} */
  const consider = (spotX, spotY, place) => {
    const dist = Math.hypot(spotX - x, spotY - y);
    if (dist < maxDist) spots.push({ dist, place });
  };
  if (cat.age >= WEAN_A && kind !== 'cover')
    for (const perch of S.perch[tileIndex])
      consider(perch.x, perch.y, () => placeAround(perch.x, perch.y, 0, 5));
  if (kind !== 'perch') {
    for (const tree of layout.trees)
      consider(originX + tree[0], originY + tree[1], () =>
        placeAround(originX + tree[0], originY + tree[1], 0, 6),
      );
    for (const shed of layout.sheds)
      consider(originX + shed.x + shed.w / 2, originY + shed.y + shed.h / 2, () => [
        originX + shed.x + rnd(3, shed.w - 3),
        originY + shed.y + rnd(3, shed.h - 3),
      ]);
  }
  spots.sort((a, b) => a.dist - b.dist);
  for (const spot of spots) {
    const place = pickPlace(cat, spot.place);
    if (place) return place;
  }
  return null;
}
