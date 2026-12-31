//# Perches, fences, and drinking spots, and what each cat knows of the map:
//# learning places, looking about, exploring, forgetting, finding water.
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

// @ts-check
import { TW, TH, DAY, P, SR, rnd, clamp, mulberry } from './constants.js';
import { S } from './shared-state.js';
import { LY, W, H, K } from './map/tiles.js';
import {
  tileOf,
  tileOrigin,
  inRoad,
  crossesWater,
  routeLen,
  crossesRoad,
  water,
} from './routing.js';
import { night, fieldSpot } from './weather.js';
import { sightRange } from './cats.js';
import { NEST_A, ADULT } from './disease-and-life-cycle.js';
import { tameTo, strangerNear } from './trust.js';
import { nearestDry } from './movement.js';

// Perches: spots a cat can sit up high to watch (fence and wall tops,
// shed roofs, pallet piles, window ledges). On each patch: a perch every
// 30 px along each fence or wall, two on each shed roof, one on each
// pallet pile (industrial patches), and a ledge on about half the
// buildings (city patches). Each patch keeps a random 70 of them, minus
// any in water or on a road. The shuffle uses its own random stream
// seeded from the map seed and patch, so perches do not move the main
// stream.
function buildPerches() {
  S.perch = LY.map(() => []);
  for (let tileIndex = 0; tileIndex < K * K; tileIndex++) {
    const [originX, originY] = tileOrigin(tileIndex),
      layout = LY[tileIndex],
      perches = S.perch[tileIndex],
      patchRandom = mulberry(P.seed * 97 + tileIndex * 13 + 5);
    // along each fence or wall, one perch per 30 px of each segment
    for (const wall of layout.walls)
      for (let point = 1; point < wall.length; point++) {
        const [x0, y0] = wall[point - 1],
          [x1, y1] = wall[point],
          perchCount = Math.max(1, Math.floor(Math.hypot(x1 - x0, y1 - y0) / 30));
        for (let j = 0; j < perchCount; j++) {
          const along = (j + 0.5) / perchCount; // middle of each 1/perchCount piece
          perches.push({
            x: originX + x0 + (x1 - x0) * along,
            y: originY + y0 + (y1 - y0) * along,
            k: wall.k === 'chain' ? 'fence post' : wall.k === 'fence' ? 'fence' : 'wall',
          });
        }
      }
    // two on each shed roof, a quarter and three quarters of the way along
    for (const shed of layout.sheds) {
      perches.push({ x: originX + shed.x + shed.w * 0.25, y: originY + shed.y + 3, k: 'roof' });
      perches.push({
        x: originX + shed.x + shed.w * 0.75,
        y: originY + shed.y + shed.h - 3,
        k: 'roof',
      });
    }
    if (layout.kind === 'ind')
      for (const pile of layout.piles)
        perches.push({ x: originX + pile[0], y: originY + pile[1] - 4, k: 'pallets' });
    // a ledge on half the city buildings, on its left or right side
    if (layout.kind === 'city')
      for (const block of layout.blocks || [])
        if (patchRandom() < 0.5)
          perches.push({
            x: originX + block.x + (patchRandom() < 0.5 ? 2 : block.w - 2),
            y: originY + block.y + block.h * patchRandom(),
            k: 'ledge',
          });
    // shuffle (Fisher-Yates), keep 70, drop any in water or on a road
    for (let i = perches.length - 1; i > 0; i--) {
      const j = Math.floor(patchRandom() * (i + 1));
      [perches[i], perches[j]] = [perches[j], perches[i]];
    }
    perches.length = Math.min(perches.length, 70);
    for (const perch of perches)
      if (water(perch.x, perch.y) || inRoad(perch.x, perch.y)) perch.bad = 1;
    S.perch[tileIndex] = perches.filter(perch => !perch.bad);
  }
  // Two lookup tables of the same perches by grid cell: 32 px cells for
  // short looks, 128 px cells for long ones.
  S.perchG = new Map();
  S.perchG2 = new Map();
  for (const tilePerches of S.perch)
    for (const perch of tilePerches) {
      const fineKey = perchKey(Math.floor(perch.x / 32), Math.floor(perch.y / 32));
      if (!S.perchG.has(fineKey)) S.perchG.set(fineKey, []);
      S.perchG.get(fineKey).push(perch);
      const coarseKey = perchKey(Math.floor(perch.x / 128), Math.floor(perch.y / 128));
      if (!S.perchG2.has(coarseKey)) S.perchG2.set(coarseKey, []);
      S.perchG2.get(coarseKey).push(perch);
    }
}
// The perch lookup tables are keyed by grid cell. A number key is faster than
// the text "column,row" it replaced and finds the same perches: cells run at
// most a few hundred columns or rows, from -1 up, far below the 65,536 that
// would make two cells share a key (NOTES.md, 2026-12-21).
/**
 * @param {number} column
 * @param {number} row
 */
const perchKey = (column, row) => column * 65536 + row;
// The nearest perch to (x, y) closer than `radius`, or null. Within 32 px
// it checks the 3 x 3 fine cells around the point; farther out it checks
// the coarse cells that cover the radius, on the point's own patch only.
// The last branch (all perches of the patch) runs only before the tables
// are built. Ties go to the perch found first.
/**
 * @param {number} x
 * @param {number} y
 * @param {number} radius
 * @returns {Perch | null}
 */
export const perchNear = (x, y, radius) => {
  if (radius <= 32 && S.perchG) {
    const cellX = Math.floor(x / 32),
      cellY = Math.floor(y / 32);
    let best = null,
      bestDist = radius;
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        const cellPerches = S.perchG.get(perchKey(cellX + i, cellY + j));
        if (cellPerches)
          for (const perch of cellPerches) {
            const dist = Math.hypot(perch.x - x, perch.y - y);
            if (dist < bestDist) {
              bestDist = dist;
              best = perch;
            }
          }
      }
    return best;
  }
  if (S.perchG2) {
    const cellX = Math.floor(x / 128),
      cellY = Math.floor(y / 128),
      cellReach = Math.ceil(radius / 128),
      tileIndex = tileOf(x, y);
    let best = null,
      bestDist = radius;
    for (let i = -cellReach; i <= cellReach; i++)
      for (let j = -cellReach; j <= cellReach; j++) {
        const cellPerches = S.perchG2.get(perchKey(cellX + i, cellY + j));
        if (cellPerches)
          for (const perch of cellPerches) {
            const dist = Math.hypot(perch.x - x, perch.y - y);
            if (dist < bestDist && tileOf(perch.x, perch.y) === tileIndex) {
              bestDist = dist;
              best = perch;
            }
          }
      }
    return best;
  }
  const tileIndex = tileOf(x, y);
  let best = null,
    bestDist = radius;
  for (const perch of (S.perch && S.perch[tileIndex]) || []) {
    const dist = Math.hypot(perch.x - x, perch.y - y);
    if (dist < bestDist) {
      bestDist = dist;
      best = perch;
    }
  }
  return best;
};
// a fence or wall between two points stops a dog or coyote (cats go over).
// Points on different patches never count as walled off.
/**
 * @param {number} x0
 * @param {number} y0
 * @param {number} x1
 * @param {number} y1
 */
export const wallBetween = (x0, y0, x1, y1) => {
  const tileIndex = tileOf(x0, y0);
  if (tileOf(x1, y1) !== tileIndex) return false;
  const [originX, originY] = tileOrigin(tileIndex);
  // the path a-b, in patch coordinates
  const ax = x0 - originX,
    ay = y0 - originY,
    bx = x1 - originX,
    by = y1 - originY;
  for (const wall of LY[tileIndex].walls)
    for (let point = 1; point < wall.length; point++) {
      // wall segment c-d. The two segments cross when c and d lie on
      // opposite sides of a-b (d1, d2 differ in sign) and a and b lie on
      // opposite sides of c-d (d3, d4 differ in sign); each d is a cross
      // product whose sign says which side.
      const [cx, cy] = wall[point - 1],
        [dx, dy] = wall[point];
      const d1 = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax),
        d2 = (bx - ax) * (dy - ay) - (by - ay) * (dx - ax),
        d3 = (dx - cx) * (ay - cy) - (dy - cy) * (ax - cx),
        d4 = (dx - cx) * (by - cy) - (dy - cy) * (bx - cx);
      if (d1 * d2 < 0 && d3 * d4 < 0) return true;
    }
  return false;
};
// Builds the map's perches and drinking places, once per map:
// - water's edge (S.wpts): on a 16 px grid, every dry, road-free point
//   with water 12 px away in one of the four directions; a random 120
//   per patch;
// - water spots (S.drips): one per patch by its first shed (else by the
//   house): a trough on a farm, a birdbath in a suburb, a drip elsewhere;
//   plus 3 drips per city or industrial patch, and the extras below.
export function buildWater() {
  buildPerches();
  S.wpts = LY.map(() => []);
  S.drips = [];
  for (let tileIndex = 0; tileIndex < K * K; tileIndex++) {
    const [originX, originY] = tileOrigin(tileIndex),
      edgeSpots = /** @type {Point[]} */ ([]);
    for (let y = originY + 6; y < originY + TH; y += 16)
      for (let x = originX + 6; x < originX + TW; x += 16) {
        if (water(x, y) || inRoad(x, y)) continue;
        if (water(x + 12, y) || water(x - 12, y) || water(x, y + 12) || water(x, y - 12))
          edgeSpots.push([x, y]);
      }
    // shuffle (Fisher-Yates) and keep 120
    for (let i = edgeSpots.length - 1; i > 0; i--) {
      const j = Math.floor(SR() * (i + 1));
      [edgeSpots[i], edgeSpots[j]] = [edgeSpots[j], edgeSpots[i]];
    }
    S.wpts[tileIndex] = edgeSpots.slice(0, 120);
    // the patch's own water spot: 10 px right of the first shed, or 70 px
    // right of and 30 px below the house; moved to dry ground if needed
    const layout = LY[tileIndex],
      shed = layout.sheds[0];
    let x = originX + (shed ? shed.x + shed.w + 10 : layout.house[0] + 70),
      y = originY + (shed ? shed.y + shed.h / 2 : layout.house[1] + 30);
    if (water(x, y) || inRoad(x, y)) [x, y] = nearestDry(x, y);
    S.drips.push({
      ti: tileIndex,
      x,
      y,
      kind: layout.kind === 'farm' ? 'trough' : layout.kind === 'suburb' ? 'birdbath' : 'drip',
      water: 1,
    });
    if (layout.kind === 'city' || layout.kind === 'ind')
      for (let i = 0; i < 3; i++) {
        const [spotX, spotY] = fieldSpot(tileIndex);
        S.drips.push({ ti: tileIndex, x: spotX, y: spotY, kind: 'drip', water: 1 });
      }
    // the old city has more small water than taps: an air-conditioner drip that runs on hot days, and plant saucers that fill with rain
    if (layout.kind === 'city') {
      {
        const [spotX, spotY] = fieldSpot(tileIndex);
        S.drips.push({ ti: tileIndex, x: spotX, y: spotY, kind: 'acdrip', water: 1 });
      }
      for (let i = 0; i < 2; i++) {
        const [spotX, spotY] = fieldSpot(tileIndex);
        S.drips.push({ ti: tileIndex, x: spotX, y: spotY, kind: 'saucer', water: 1 });
      }
    }
    // suburban yards have incidental water too: a dog's water bowl on a back porch, topped up most days, and a garden sprinkler that leaves puddles on hot or dry days
    if (layout.kind === 'suburb') {
      {
        const [spotX, spotY] = fieldSpot(tileIndex);
        S.drips.push({ ti: tileIndex, x: spotX, y: spotY, kind: 'petbowl', water: 1 });
      }
      {
        const [spotX, spotY] = fieldSpot(tileIndex);
        S.drips.push({ ti: tileIndex, x: spotX, y: spotY, kind: 'sprinkler', water: 1 });
      }
    }
  }
}
// what a cat knows of the map: the bowls, scraps, water spots, and stretches of water's edge it has seen, and when it last saw each
// (c.kn: place -> tick last seen).
// Cats living here at the start know their home ground: every bowl,
// scrap pile, water spot, and water's edge on their home patch or within
// `radius` px of home, as seen just now.
/**
 * @param {Cat} cat
 * @param {number} radius
 */
export function learnAll(cat, radius) {
  const now = S.tick,
    homeX = cat.hx,
    homeY = cat.hy,
    homeTile = tileOf(homeX, homeY),
    radiusSquared = radius * radius,
    isNear = (/** @type {FoodSpot | WaterSpot} */ spot) =>
      spot.ti === homeTile || (spot.x - homeX) ** 2 + (spot.y - homeY) ** 2 < radiusSquared;
  for (const spot of S.act) if (isNear(spot)) cat.kn.set(spot, now);
  for (const spot of S.dumps) if (isNear(spot)) cat.kn.set(spot, now);
  for (const spot of S.drips) if (isNear(spot)) cat.kn.set(spot, now);
  for (let k = 0; k < S.wpts.length; k++)
    for (const edge of S.wpts[k])
      if (k === homeTile || (edge[0] - homeX) ** 2 + (edge[1] - homeY) ** 2 < radiusSquared)
        cat.kn.set(edge, now);
}
// looking about: anything useful within sight goes into (or is refreshed in) the cat's memory.
// Sight is capped at 320 px. Bowls, scrap piles (when scraps are on) and
// water spots are checked every call; water's edge on the cat's patch
// only 20 ticks in every 60 (staggered by cat id), to save time. An adult
// seeing a bowl or scrap pile for the first time counts as a find
// (S.finds).
/**
 * @param {Cat} cat
 * @param {boolean} night
 */
export function look(cat, night) {
  const range = Math.min(320, sightRange(cat, night)),
    rangeSquared = range * range,
    now = S.tick,
    x = cat.x,
    y = cat.y,
    isAdult = cat.age >= ADULT;
  /** @param {(FoodSpot | WaterSpot) & { kind?: string }} spot */
  const see = spot => {
    const dx = spot.x - x,
      dy = spot.y - y;
    if (dx * dx + dy * dy < rangeSquared) {
      if (isAdult && !spot.kind && !cat.kn.has(spot)) S.finds = (S.finds || 0) + 1;
      cat.kn.set(spot, now);
    }
  };
  for (const spot of S.act) see(spot);
  if (P.scraps) for (const spot of S.dumps) see(spot);
  for (const spot of S.drips) see(spot);
  if ((now + cat.id) % 60 < 20)
    for (const edge of S.wpts[tileOf(x, y)] || []) {
      const dx = edge[0] - x,
        dy = edge[1] - y;
      if (dx * dx + dy * dy < rangeSquared) cat.kn.set(edge, now);
    }
}
// a badly thirsty cat that knows no water it can reach picks up any water nearby by sound and smell.
// It learns every water's edge on its patch, every water spot that holds
// water (over 0.1), and every bowl with water in it (over 0.05) within
// 300 px. Returns how many new places it learned.
/** @param {Cat} cat */
export function senseWater(cat) {
  const now = S.tick,
    reachSquared = 300 * 300;
  let found = 0;
  /**
   * @param {Place} spot
   * @param {number} x
   * @param {number} y
   */
  const add = (spot, x, y) => {
    if ((x - cat.x) ** 2 + (y - cat.y) ** 2 < reachSquared && !cat.kn.has(spot)) {
      cat.kn.set(spot, now);
      found++;
    }
  };
  for (const edge of S.wpts[tileOf(cat.x, cat.y)] || []) add(edge, edge[0], edge[1]);
  for (const drip of S.drips) if (drip.water > 0.1) add(drip, drip.x, drip.y);
  for (const bowl of S.act) if ((bowl.water || 0) > 0.05) add(bowl, bowl.x, bowl.y);
  S.sensed = (S.sensed || 0) + found;
  return found;
}
// Is the cat on an exploring trip that is not over yet? A trip is over once the cat
// is within 15 px of its target, or after 400 ticks.
/** @param {Cat} cat */
export function isExploring(cat) {
  const goal = cat.tgt;
  return (
    !!goal &&
    goal.k === 'explore' &&
    S.tick - /** @type {number} */ (goal.t0) < 400 &&
    Math.hypot(goal.x - cat.x, goal.y - cat.y) > 15
  );
}
// a cat that knows of nothing useful goes exploring past its usual ground, preferring places it hasn't seen.
// It keeps the target of a trip that is not over. Otherwise it tries 12 random points 180 to 380 px away (on the
// map, dry, not on a road); for the first 8 tries it also turns down any
// point within 150 px (each way) of a place it already knows. Returns
// null if all 12 fail.
/**
 * @param {Cat} cat
 * @returns {Goal | null}
 */
export function exploreTo(cat) {
  if (isExploring(cat)) return /** @type {Goal} */ (cat.tgt);
  for (let attempt = 0; attempt < 12; attempt++) {
    const angle = rnd(0, 6.28),
      distance = rnd(180, 380),
      x = clamp(cat.x + Math.cos(angle) * distance, 15, W - 15),
      y = clamp(cat.y + Math.sin(angle) * distance, 15, H - 15);
    if (water(x, y) || inRoad(x, y)) continue;
    if (attempt < 8) {
      let seen = false;
      for (const place of /** @type {Iterable<any>} */ (cat.kn.keys()))
        if (place.x != null && Math.abs(place.x - x) < 150 && Math.abs(place.y - y) < 150) {
          seen = true;
          break;
        }
      if (seen) continue;
    }
    S.explores = (S.explores || 0) + 1;
    return { k: 'explore', x, y, t0: S.tick };
  }
  return null;
}
// once a day: forget places not seen for 20 days, drop fight records that have faded or are about cats no longer here, and let
// kittens and youngsters still with their mother pick up the places she knows.
// In detail, for each cat:
// - fight records (c.rec) go after 8 days, or when the other cat is gone
//   (cats held off the map still count as here);
// - water it gave up on (c.badW) is tried again once its time is up;
// - places not seen for 20 days are forgotten, and so is what it
//   remembered about them (c.mem);
// - from nest age to adulthood, within 400 px of its living mother, it
//   takes each place she saw more recently than it did.
export function dailyPrune() {
  const alive = new Set(S.cats.map(cat => cat.id));
  for (const held of S.held) alive.add(held.c.id);
  const forgetBefore = S.tick - 20 * DAY;
  let recordsDropped = 0;
  for (const cat of S.cats) {
    if (cat.rec)
      for (const [otherId, record] of cat.rec)
        if (!alive.has(otherId) || S.tick - record.t > 8 * DAY) {
          cat.rec.delete(otherId);
          recordsDropped++;
        }
    if (cat.badW)
      for (const [spotKey, until] of cat.badW) if (until <= S.tick) cat.badW.delete(spotKey);
    for (const [place, seenAt] of cat.kn) if (seenAt < forgetBefore) cat.kn.delete(place);
    for (const place of cat.mem.keys()) if (!cat.kn.has(place)) cat.mem.delete(place);
    const mom = cat.mom;
    if (
      mom &&
      !mom.dead &&
      mom.kn &&
      cat.age >= NEST_A &&
      cat.age < ADULT &&
      Math.hypot(mom.x - cat.x, mom.y - cat.y) < 400
    )
      for (const [place, seenAt] of mom.kn)
        if (!(/** @type {number} */ (cat.kn.get(place)) >= seenAt)) cat.kn.set(place, seenAt);
  }
  S.recPruned = (S.recPruned || 0) + recordsDropped;
}
// the nearest place to drink that the cat knows of: water's edge in its patch, a working water spot, or a station water bowl that isn't dry.
// The answer is cached (c._wf) for 120 ticks while the cat stays within
// 40 px (counting x and y moves together), unless the cached bowl has
// gone dry.
/**
 * @param {Cat} cat
 * @returns {[number, number, Bowl | null, number] | null}
 */
export function findWater(cat) {
  const cached = cat._wf;
  if (
    cached &&
    S.tick - cached.t < 120 &&
    Math.abs(cat.x - cached.x) + Math.abs(cat.y - cached.y) < 40 &&
    (!cached.r || !cached.r[2] || (cached.r[2].water || 0) > 0.05)
  )
    return cached.r;
  const result = findWaterNow(cat);
  cat._wf = { t: S.tick, x: cat.x, y: cat.y, r: result };
  return result;
}
// Finds the known drinking place with the lowest cost, in px, up to 650.
// Cost is the straight distance plus:
// - crossing a road: 50 + 150 x caution;
// - by day, for a shy cat (tameness under 0.5), a stranger near the spot:
//   150 x (1 - tameness);
// - water in the way: the walk around it plus 40 (the walk is worked out
//   for the first 3 such places; after that, a flat 500);
// a spot with no way around is skipped, and so is water it gave up on
// lately (c.badW). Bowls are drunk from 20 px right and 8 px below their
// center. Returns [x, y, bowl or null, cost], or null.
/**
 * @param {Cat} cat
 * @returns {[number, number, Bowl | null, number] | null}
 */
export function findWaterNow(cat) {
  const tileIndex = tileOf(cat.x, cat.y),
    tameness = tameTo(cat, null),
    shyDay = tameness < 0.5 && !night();
  /** @type {[number, number, Bowl | null, number] | null} */
  let best = null,
    bestCost = 650,
    routesWorkedOut = 0;
  /**
   * @param {number} x
   * @param {number} y
   * @param {Bowl | null} bowl
   */
  const consider = (x, y, bowl) => {
    const straight = Math.hypot(x - cat.x, y - cat.y);
    let cost = straight;
    if (cost >= bestCost) return;
    if (cat.badW && (cat.badW.get(Math.round(x / 8) + ',' + Math.round(y / 8)) || 0) > S.tick)
      return;
    if (crossesRoad(cat.x, cat.y, x, y)) cost += 50 + 150 * cat.tr.cau;
    if (shyDay && cost < bestCost && strangerNear(cat, x, y)) cost += 150 * (1 - tameness);
    if (cost < bestCost && crossesWater(cat.x, cat.y, x, y)) {
      if (routesWorkedOut >= 3) cost += 500;
      else {
        routesWorkedOut++;
        const routeLength = routeLen(cat.x, cat.y, x, y);
        if (routeLength === Infinity) return;
        cost += routeLength - straight + 40;
      }
    }
    if (cost < bestCost) {
      bestCost = cost;
      best = [x, y, bowl, cost];
    }
  };
  for (const edge of S.wpts[tileIndex] || [])
    if (cat.kn.has(edge)) consider(edge[0], edge[1], null);
  for (const drip of S.drips)
    if (drip.water > 0.1 && cat.kn.has(drip)) consider(drip.x, drip.y, null);
  for (const bowl of S.act)
    if ((bowl.water || 0) > 0.05 && cat.kn.has(bowl)) consider(bowl.x + 20, bowl.y + 8, bowl);
  return best;
}
