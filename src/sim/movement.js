//# Beds, shelter from rain, rescue from water, and moveAround (walking around
//# water).
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

// @ts-check
import { SR, rnd } from './constants.js';
import { S } from './shared-state.js';
import { MRES } from './map/terrain.js';
import { W, H } from './map/tiles.js';
import { tileOf, tileOrigin, inRoad, patchAt, inWoods, water } from './routing.js';
import { inShed, atTree, refuge, wetNow } from './weather.js';
import { catGrid, near } from './spatial-grid.js';
import { friend } from './cats.js';
import { perchNear } from './knowledge.js';
import { freeSpot, placeBeside, roomAt } from './resting-spots.js';
import { outOfSightAt, stressEffect, wantsToHide } from './stress.js';

// where to sleep: next to a sleeping friend (sociable cats), in a tree or shed (cautious cats), a hedgerow, or just at home
//
// Each option gets a score and the highest wins; walking distance costs
// 1 point per 600 px. The more stressed a cat is, the more often it takes a
// place out of sight if there is one (wantsToHide in sim/stress.js): stressed cats tried to hide (Carlstead et al. 1993), and settled sooner
// with somewhere to do so (van der Leij et al. 2019). Returns [x, y, the friend slept beside or null, whether
// the place is only for a cat that finds room there (home always has room)].
/**
 * @param {Cat} cat
 * @returns {[number, number, Cat | null, boolean]}
 */
export function findBed(cat) {
  const traits = cat.tr,
    hiding = wantsToHide(cat);
  // 3 points, more than any other option can score
  /** @type {(x: number, y: number) => number} */
  const hidingBonus = (x, y) => (hiding && outOfSightAt(x, y) ? 3 : 0);
  // home: 0.25, less the walk back
  /** @type {[number, number, Cat | null, boolean]} */
  let best = [cat.hx, cat.hy, null, false],
    bestScore =
      0.25 - Math.hypot(cat.hx - cat.x, cat.hy - cat.y) / 600 + hidingBonus(cat.hx, cat.hy);
  // beside a sleeping friend within 250 px (sociable cats only; not if
  // its group is full or either cat smells of skunk):
  // 0.4 + 1.5 * sociability * friendship
  near(catGrid, cat.x, cat.y, 250, other => {
    if (other === cat || !other.sleep || other.sprayed > S.tick || cat.sprayed > S.tick) return;
    const friendship = friend(cat, other);
    if (friendship < 0.15 || traits.soc <= 0) return;
    const score =
      0.4 +
      traits.soc * friendship * 1.5 -
      Math.hypot(other.x - cat.x, other.y - cat.y) / 600 +
      hidingBonus(other.x, other.y);
    if (score > bestScore) {
      const place = placeBeside(cat, other);
      if (!place) return;
      bestScore = score;
      best = [place[0], place[1], other, true];
    }
  });
  // a perch, tree, or building with room within 250 px: 0.2 + 0.9 * caution
  // (no perch for a cat that wants to hide, as it is in plain sight there)
  const refugeSpot = freeSpot(cat, cat.x, cat.y, 250, hiding || wetNow() > 0.25 ? 'cover' : 'any');
  if (refugeSpot) {
    const score =
      0.2 +
      traits.cau * 0.9 -
      Math.hypot(refugeSpot[0] - cat.x, refugeSpot[1] - cat.y) / 600 +
      hidingBonus(refugeSpot[0], refugeSpot[1]);
    if (score > bestScore) {
      bestScore = score;
      best = [refugeSpot[0], refugeSpot[1], null, true];
    }
  }
  // right here, if already in a hedgerow: 0.15 + 0.6 * caution
  if (cat.inH && roomAt(cat, cat.x, cat.y)) {
    const score = 0.15 + traits.cau * 0.6 + hidingBonus(cat.x, cat.y);
    if (score > bestScore) {
      bestScore = score;
      best = [cat.x, cat.y, null, true];
    }
  }
  return best;
}

// shelter from rain: a shed or tree is best, a hedgerow or the woods will do
//
// envOf caches what is at the cat's spot (in a shed, at a tree, at a
// perch, in the woods) in fields starting with "_". The cache is reused
// within the same tick, and for up to 6 ticks while the cat has moved
// 6 px or less, because these lookups are slow. Returns the cat.
/** @param {Cat} cat */
export const envOf = cat => {
  if (
    cat._et !== S.tick &&
    (cat._et == null ||
      S.tick - cat._et >= 6 ||
      Math.abs(cat.x - cat._ex) + Math.abs(cat.y - cat._ey) > 6)
  ) {
    cat._sh = inShed(cat.x, cat.y);
    cat._tr = atTree(cat.x, cat.y);
    cat._pe = !!perchNear(cat.x, cat.y, 7);
    cat._wd = inWoods(cat.x, cat.y);
    cat._et = S.tick; // when the cache was filled, and where
    cat._ex = cat.x;
    cat._ey = cat.y;
  }
  return cat;
};
// under a shed, at a tree, in a hedgerow, or in the woods
/** @param {Cat} cat */
export const underCover = cat => {
  envOf(cat);
  return cat._sh || cat._tr || cat.inH || cat._wd;
};
// Where to go for shelter: a refuge with room within 300 px if there is one;
// otherwise, if the patch's woods are within 450 px, the point on the
// way there that is just inside them (60% of the woods' x radius from
// their center); otherwise, with `squeeze`, the nearest refuge although it is
// full; otherwise null. For a stressed cat that wants to hide, perches do not
// count (`kind` cover), and it looks for a refuge farther away the more
// stressed it is, up to 400 px (a guess).
/**
 * @param {Cat} cat
 * @param {boolean} [squeeze]
 * @param {'any' | 'cover'} [kind]
 * @returns {Point | null}
 */
export function shelterFor(cat, squeeze, kind = 'any') {
  const maxDist = kind === 'cover' ? 300 + 100 * stressEffect(cat) : 300,
    refugeSpot = freeSpot(cat, cat.x, cat.y, maxDist, kind);
  if (refugeSpot) return refugeSpot;
  const layout = patchAt(cat.x, cat.y),
    [originX, originY] = tileOrigin(tileOf(cat.x, cat.y)),
    woods = layout.woods;
  const woodsX = originX + woods.cx,
    woodsY = originY + woods.cy,
    distance = Math.hypot(woodsX - cat.x, woodsY - cat.y);
  if (distance < 450) {
    const shareOfWay = Math.max(0, 1 - (woods.rx * 0.6) / distance);
    return [cat.x + (woodsX - cat.x) * shareOfWay, cat.y + (woodsY - cat.y) * shareOfWay];
  }
  return squeeze ? refuge(cat, 300, kind === 'any') : null;
}
// last-resort rescue: nearest dry, road-free spot (spiral search on the 10 px grid)
// Checks rings of radius 1 to 39 grid steps, 8 points per step of
// radius, and returns the first dry point inside the map; (x, y) itself if
// none.
/**
 * @param {number} x
 * @param {number} y
 * @returns {Point}
 */
export function nearestDry(x, y) {
  for (let ring = 1; ring < 40; ring++)
    for (let k = 0; k < 8 * ring; k++) {
      const angle = (k / (8 * ring)) * 6.283,
        pointX = x + Math.cos(angle) * ring * MRES,
        pointY = y + Math.sin(angle) * ring * MRES;
      if (
        pointX > 4 &&
        pointY > 4 &&
        pointX < W - 4 &&
        pointY < H - 4 &&
        !water(pointX, pointY) &&
        !inRoad(pointX, pointY)
      )
        return [pointX, pointY];
    }
  return [x, y];
}
// anyone who has tried to move but gone nowhere for a while gets lifted out to dry ground near their goal
//
// Checked once every `every` ticks per walker (offset by id so walkers
// are not all checked on the same tick). If the walker moved less than
// 8 px since the last check and is not yet within 6 px of its goal
// (goalX, goalY), it is moved to the nearest dry spot to the point
// halfway to the goal, and its water-avoidance state is cleared.
/**
 * @param {Walker} walker
 * @param {number} goalX
 * @param {number} goalY
 * @param {number} every
 */
export function unstick(walker, goalX, goalY, every) {
  if ((S.tick + (walker.id || 0)) % every) return false;
  const moved =
    walker.ux == null
      ? 99
      : Math.hypot(walker.x - walker.ux, walker.y - /** @type {number} */ (walker.uy));
  walker.ux = walker.x; // position at this check
  walker.uy = walker.y;
  if (moved >= 8 || Math.hypot(goalX - walker.x, goalY - walker.y) < 6) return false;
  const [dryX, dryY] = nearestDry(
    walker.x + (goalX - walker.x) * 0.5,
    walker.y + (goalY - walker.y) * 0.5,
  );
  walker.x = dryX;
  walker.y = dryY;
  walker.av = 0;
  walker.avH = null;
  walker.avN = 0;
  S.rescues = (S.rescues || 0) + 1;
  return true;
}
// Steps around water by walking along its edge.
//
// The walker wants to step from (x, y) to (nextX, nextY), on the way to its
// goal (goalX, goalY). A dry step is taken. When the step would be wet, the
// walker picks a side at random and from then on follows the shore: each
// step starts from its last heading turned EDGE_TURN toward the water and
// turns away in small steps until it finds dry ground. It leaves the shore
// once the way ahead is dry and it is nearer the goal than where it met the
// water. Until 2026-12-30 it left as soon as one step toward the goal was
// dry, which was often the step it had just made away from the water, so it
// went back and forth on the spot (notes/2026-12-30-animals-dithering.md).
//
// The walker's fields: av: side (1 or -1, 0 = none chosen); avH: heading along
// the shore, null when not following one; avD: distance to the goal where it
// met the water; avX, avY: that goal; avN: steps along the shore on this
// side; avL: how many before turning back; avT: steps the side is still
// remembered after leaving, or, along the shore, steps until it counts as
// lost. blocked says which points count as water: all of it, unless given.
const EDGE_TURN = 1.25, // radians, about 72 degrees
  EDGE_STEP = 0.25, // radians, about 14 degrees
  EDGE_LOST = 8, // steps without touching the water
  SIDE_KEPT = 60, // steps
  GOAL_MOVED = 20; // px; a goal that has moved farther is a new one
// Along the shore the map's edge, where walkers are held back, counts as water.
/** @type {(x: number, y: number) => boolean} */
const onMap = (x, y) => x >= 6 && y >= 6 && x <= W - 6 && y <= H - 6;
/**
 * @param {number} x
 * @param {number} y
 * @param {number} nextX
 * @param {number} nextY
 * @param {number} goalX
 * @param {number} goalY
 * @param {Walker} walker
 * @param {(x: number, y: number) => boolean} [blocked]
 * @returns {Point}
 */
export function moveAround(x, y, nextX, nextY, goalX, goalY, walker, blocked = water) {
  if (blocked(x, y)) return [nextX, nextY]; // already wet (shouldn't happen): always allowed to wade out
  const stepX = nextX - x,
    stepY = nextY - y,
    goalDistance = Math.hypot(goalX - x, goalY - y),
    directIsDry = !blocked(nextX, nextY);
  let along = walker.av ? (walker.avH ?? null) : null;
  if (along !== null) {
    const goalMoved =
        Math.hypot(
          goalX - /** @type {number} */ (walker.avX),
          goalY - /** @type {number} */ (walker.avY),
        ) > GOAL_MOVED,
      nearer = goalDistance < /** @type {number} */ (walker.avD) - 2,
      // four steps ahead, or the goal if that is nearer
      ahead = Math.min(4, goalDistance / (Math.hypot(stepX, stepY) || 1));
    if (
      goalMoved ||
      /** @type {number} */ (walker.avT) <= 0 ||
      (nearer && directIsDry && !blocked(x + stepX * ahead, y + stepY * ahead))
    ) {
      along = walker.avH = null;
      walker.avT = SIDE_KEPT;
    }
  }
  if (along === null && directIsDry) {
    // keep the chosen side for a while, then forget it
    if (/** @type {number} */ (walker.avT) > 0) /** @type {number} */ (walker.avT)--;
    else {
      walker.av = 0;
      walker.avN = 0;
      walker.avL = 250;
    }
    return [nextX, nextY];
  }
  if (!walker.av) walker.av = SR() < 0.5 ? 1 : -1;
  if (along === null) {
    walker.avD = goalDistance;
    walker.avX = goalX;
    walker.avY = goalY;
    walker.avT = EDGE_LOST;
  }
  // no way round on this side yet (a long stream, or the map edge): turn back and search the other way, twice as far each time
  // (avN counts from 0 when missing: only cats are created with it, and ++ on a missing field gives NaN, which never turned back; NOTES.md, 2026-12-20)
  if ((walker.avN = (walker.avN || 0) + 1) > (walker.avL || 250)) {
    walker.av = -walker.av;
    walker.avN = 0;
    walker.avL = (walker.avL || 250) * 2;
    if (along !== null) along += Math.PI;
  }
  const side = walker.av,
    length = Math.hypot(stepX, stepY),
    from = along === null ? Math.atan2(stepY, stepX) : along - side * EDGE_TURN;
  for (let turned = 0; turned < 2 * Math.PI; turned += EDGE_STEP) {
    const heading = from + side * turned,
      turnedX = x + Math.cos(heading) * length,
      turnedY = y + Math.sin(heading) * length;
    if (blocked(turnedX, turnedY) || (onMap(x, y) && !onMap(turnedX, turnedY))) {
      walker.avT = EDGE_LOST;
      continue;
    }
    if (!turned) /** @type {number} */ (walker.avT)--; // no water where the shore should be
    walker.avH = heading;
    return [turnedX, turnedY];
  }
  return [x, y]; // water all around
}
