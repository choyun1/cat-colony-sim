//# Geometry helpers and routing around water: map lookups, crossesWater, the
//# A* route grid and the route cache.
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

// @ts-check
import { TW, TH, P, clamp } from './constants.js';
import { S } from './shared-state.js';
import { MRES } from './map/terrain.js';
import { LY, RM, MM, WM, FM, MW, MH, W, H, K } from './map/tiles.js';

// ---------- geometry ----------
// The map is K x K patches, each TW x TH px (1000 x 650), numbered
// row by row from the top left.
/** @param {number} y */
const rowOfY = y => clamp(Math.floor(y / TH), 0, K - 1);
// the patch number at (x, y), clamped onto the map
/**
 * @param {number} x
 * @param {number} y
 */
export const tileOf = (x, y) => rowOfY(y) * K + clamp(Math.floor(x / TW), 0, K - 1);
// the top-left corner of a patch, in map px
/**
 * @param {number} tileIndex
 * @returns {Point}
 */
export const tileOrigin = tileIndex => [(tileIndex % K) * TW, Math.floor(tileIndex / K) * TH];
// a map position measured from its patch's top-left corner
/** @param {number} y */
export const localY = y => y - rowOfY(y) * TH,
  /** @type {(x: number) => number} */
  localX = x => x - clamp(Math.floor(x / TW), 0, K - 1) * TW;
// a map grid's value at (x, y), one value per 10 px cell (0 off the map)
/**
 * @param {Uint8Array} grid
 * @param {number} x
 * @param {number} y
 */
export const gridAt = (grid, x, y) => {
  const X = Math.floor(x / MRES),
    Y = Math.floor(y / MRES);
  return X >= 0 && Y >= 0 && X < MW && Y < MH ? grid[Y * MW + X] : 0;
};
// which road (numbered from 1) is at (x, y), or 0; always 0 with roads off
/**
 * @param {number} x
 * @param {number} y
 */
export const roadIdx = (x, y) => (P.road ? gridAt(RM, x, y) : 0);
/**
 * @param {number} x
 * @param {number} y
 */
export const inRoad = (x, y) => roadIdx(x, y) > 0;
// in meadow grass (meadow-grid cells marked 1), not on a road
/**
 * @param {number} x
 * @param {number} y
 */
export const inMeadow = (x, y) => gridAt(MM, x, y) === 1 && !inRoad(x, y);
// does a straight walk from a to b run into water? Checked every 2 px, not
// counting the two ends: at 8 px it missed corners of the water that a cat,
// with its shorter steps, then walked into
// (notes/2026-12-31-cats-stuck-at-water.md).
/**
 * @param {number} x1
 * @param {number} y1
 * @param {number} x2
 * @param {number} y2
 */
export function crossesWater(x1, y1, x2, y2) {
  if (!WM) return false;
  const dist = Math.hypot(x2 - x1, y2 - y1),
    steps = Math.ceil(dist / 2);
  for (let i = 1; i < steps; i++)
    if (gridAt(WM, x1 + ((x2 - x1) * i) / steps, y1 + ((y2 - y1) * i) / steps) === 1) return true;
  return false;
}
// shared routes around water: cats know the way to places they know, so when water lies on the straight line the way round is planned once
// (A* on a 16 px grid of dry ground, then pulled tight) and every cat going between the same spots uses it
//
// Cats plan a way across a road too, so that they cross it straight instead of walking along it. A px on a road
// counts as ROAD_PRICE px of open ground, and a px within CURB px of one as CURB_PRICE. The prices are guesses
// (notes/2026-12-31-cats-cross-roads-straight.md).
const ROUTE_CELL = 16,
  ROAD_PRICE = 5,
  CURB_PRICE = 2,
  CURB = 10, // px
  ROAD_SQUARES = 8; // of ROUTE_CELL px: how far past a road a straight line is looked for
let routeGridW = 0,
  routeGridH = 0,
  /** @type {RouteGrid | null} */
  routeWater = null,
  /** @type {Map<string, Route | null>} */
  routeCache = new Map(),
  // the search arrays; routeGrid() makes them
  routeCost = /** @type {Float32Array} */ (/** @type {any} */ (null)),
  routeParent = /** @type {Int32Array} */ (/** @type {any} */ (null)),
  routeSeen = /** @type {Uint32Array} */ (/** @type {any} */ (null)),
  routeClosed = /** @type {Uint32Array} */ (/** @type {any} */ (null)),
  routeSearchId = 0;
// What a px of walking costs at (x, y), in px of open ground.
/**
 * @param {number} x
 * @param {number} y
 */
function walkPrice(x, y) {
  if (inRoad(x, y)) return ROAD_PRICE;
  for (const dx of [-CURB, 0, CURB])
    for (const dy of [-CURB, 0, CURB]) if (inRoad(x + dx, y + dy)) return CURB_PRICE;
  return 1;
}
// What a straight walk costs, in px of open ground. Checked every 4 px.
/**
 * @param {number} x1
 * @param {number} y1
 * @param {number} x2
 * @param {number} y2
 */
function walkCost(x1, y1, x2, y2) {
  const dist = Math.hypot(x2 - x1, y2 - y1),
    steps = Math.ceil(dist / 4);
  let total = 0;
  for (let i = 0; i < steps; i++) {
    const part = (i + 0.5) / steps;
    total += walkPrice(x1 + (x2 - x1) * part, y1 + (y2 - y1) * part);
  }
  return steps ? (total * dist) / steps : 0;
}
// The route grid, built once per map (again only when the water grid
// changes, or roads are turned on or off): 1 for each 16 px square whose center is in water. It also
// clears the route cache and the search arrays.
function routeGrid() {
  if (routeWater && routeWater._wm === WM && routeWater._road === P.road) return routeWater;
  routeGridW = Math.ceil(W / ROUTE_CELL);
  routeGridH = Math.ceil(H / ROUTE_CELL);
  const cellCount = routeGridW * routeGridH,
    isWater = /** @type {RouteGrid} */ (new Uint8Array(cellCount));
  for (let y = 0; y < routeGridH; y++)
    for (let x = 0; x < routeGridW; x++)
      isWater[y * routeGridW + x] =
        gridAt(
          WM,
          Math.min(W - 1, x * ROUTE_CELL + ROUTE_CELL / 2),
          Math.min(H - 1, y * ROUTE_CELL + ROUTE_CELL / 2),
        ) === 1
          ? 1
          : 0;
  // what a px of walking costs in each square
  isWater._price = new Float32Array(cellCount).map((_, cell) => {
    const x = (cell % routeGridW) * ROUTE_CELL + ROUTE_CELL / 2,
      y = Math.floor(cell / routeGridW) * ROUTE_CELL + ROUTE_CELL / 2;
    return walkPrice(x, y);
  });
  isWater._road = P.road;
  // a step between two neighboring dry squares is blocked if the straight line between their centers touches water (thin or diagonal streams fall between square centers).
  // blockedStep has 9 slots per square, one per neighbor:
  // (dy + 1) x 3 + (dx + 1). The line is checked every 3 px.
  const blockedStep = new Uint8Array(cellCount * 9),
    /** @type {(x1: number, y1: number, x2: number, y2: number) => boolean} */
    lineHitsWater = (x1, y1, x2, y2) => {
      const dist = Math.hypot(x2 - x1, y2 - y1),
        steps = Math.ceil(dist / 3);
      for (let i = 1; i < steps; i++)
        if (
          gridAt(
            WM,
            Math.min(W - 1, x1 + ((x2 - x1) * i) / steps),
            Math.min(H - 1, y1 + ((y2 - y1) * i) / steps),
          ) === 1
        )
          return true;
      return false;
    };
  for (let y = 0; y < routeGridH; y++)
    for (let x = 0; x < routeGridW; x++) {
      const cell = y * routeGridW + x;
      if (isWater[cell]) continue;
      const centerX = Math.min(W - 1, x * ROUTE_CELL + ROUTE_CELL / 2),
        centerY = Math.min(H - 1, y * ROUTE_CELL + ROUTE_CELL / 2);
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const X = x + dx,
            Y = y + dy;
          if (X < 0 || Y < 0 || X >= routeGridW || Y >= routeGridH || isWater[Y * routeGridW + X])
            continue;
          if (
            lineHitsWater(
              centerX,
              centerY,
              Math.min(W - 1, X * ROUTE_CELL + ROUTE_CELL / 2),
              Math.min(H - 1, Y * ROUTE_CELL + ROUTE_CELL / 2),
            )
          )
            blockedStep[cell * 9 + (dy + 1) * 3 + dx + 1] = 1;
        }
    }
  isWater._eb = blockedStep;
  isWater._wm = WM;
  routeWater = isWater;
  routeCache = new Map();
  routeCost = new Float32Array(cellCount);
  routeParent = new Int32Array(cellCount);
  routeSeen = new Uint32Array(cellCount);
  routeClosed = new Uint32Array(cellCount);
  routeSearchId = 0;
  return isWater;
}
// astarSearch, timed (S.astarMs, for the speed readout)
/**
 * @param {number} x1
 * @param {number} y1
 * @param {number} x2
 * @param {number} y2
 * @returns {Route | null}
 */
function astar(x1, y1, x2, y2) {
  const startMs = performance.now(),
    result = astarSearch(x1, y1, x2, y2);
  S.astarMs = (S.astarMs || 0) + performance.now() - startMs;
  return result;
}
// The cheapest dry walk from (x1, y1) to (x2, y2), by A* search on the
// route grid: steps to the 8 neighbors cost 1 (1.414 diagonally), times
// the square's price on a road or beside one; a
// diagonal step may not cut the corner of a water square, and no step
// may cross water between square centers. The guess of the cost still
// to go is the octile distance (no water). It gives up after 60,000
// squares. The path of square centers is then pulled tight: from each
// point it jumps to the farthest later point it can walk to in a
// straight line that costs no more, but never to one on or beside a road, so
// that a road is crossed in one go. Returns { pts, len } (the points after the start, and
// the length in px) or null.
/**
 * @param {number} x1
 * @param {number} y1
 * @param {number} x2
 * @param {number} y2
 * @returns {Route | null}
 */
function astarSearch(x1, y1, x2, y2) {
  const isWater = routeGrid(),
    gridW = routeGridW,
    gridH = routeGridH;
  S.astarN = (S.astarN || 0) + 1;
  /**
   * @param {number} x
   * @param {number} y
   * @returns {Point}
   */
  const cellOf = (x, y) => [
    clamp(Math.floor(x / ROUTE_CELL), 0, gridW - 1),
    clamp(Math.floor(y / ROUTE_CELL), 0, gridH - 1),
  ];
  // snap a point to a nearby dry square it can actually reach without wading (never to the far bank of a stream).
  // It looks in rings up to 3 squares out; if no dry square in reach can
  // be walked to straight, it takes the first dry square found.
  /**
   * @param {Point} cell
   * @param {number} px
   * @param {number} py
   */
  const nearestDryCell = ([x, y], px, py) => {
    let fallback = -1;
    for (let ring = 0; ring <= 3; ring++)
      for (let dy = -ring; dy <= ring; dy++)
        for (let dx = -ring; dx <= ring; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== ring) continue;
          const X = x + dx,
            Y = y + dy;
          if (X < 0 || Y < 0 || X >= gridW || Y >= gridH || isWater[Y * gridW + X]) continue;
          if (
            !crossesWater(
              px,
              py,
              Math.min(W - 1, X * ROUTE_CELL + ROUTE_CELL / 2),
              Math.min(H - 1, Y * ROUTE_CELL + ROUTE_CELL / 2),
            )
          )
            return Y * gridW + X;
          if (fallback < 0) fallback = Y * gridW + X;
        }
    return fallback;
  };
  const startCell = nearestDryCell(cellOf(x1, y1), x1, y1),
    goalCell = nearestDryCell(cellOf(x2, y2), x2, y2);
  if (startCell < 0 || goalCell < 0) return null;
  if (startCell === goalCell) return { pts: [[x2, y2]], len: Math.hypot(x2 - x1, y2 - y1) };
  // the search arrays are reused; a square counts as seen or closed only
  // if it carries this search's id
  const searchId = ++routeSearchId,
    goalX = goalCell % gridW,
    goalY = (goalCell / gridW) | 0,
    // octile distance: max + 0.414 x min of the x and y gaps
    /** @type {(cell: number) => number} */
    heuristic = cell => {
      const dx = Math.abs((cell % gridW) - goalX),
        dy = Math.abs(((cell / gridW) | 0) - goalY);
      return dx + dy - 0.586 * Math.min(dx, dy);
    };
  // a binary min-heap of squares to visit, ordered by cost so far plus
  // the guess; heapCost[k] and heapCell[k] go together
  const /** @type {number[]} */ heapCost = [],
    /** @type {number[]} */ heapCell = [];
  /**
   * @param {number} cost
   * @param {number} cell
   */
  const push = (cost, cell) => {
    let slot = heapCell.length;
    heapCost.push(cost);
    heapCell.push(cell);
    while (slot > 0) {
      const parent = (slot - 1) >> 1;
      if (heapCost[parent] <= cost) break;
      heapCost[slot] = heapCost[parent];
      heapCell[slot] = heapCell[parent];
      slot = parent;
    }
    heapCost[slot] = cost;
    heapCell[slot] = cell;
  };
  const pop = () => {
    const top = heapCell[0],
      lastCost = /** @type {number} */ (heapCost.pop()),
      lastCell = /** @type {number} */ (heapCell.pop()),
      size = heapCell.length;
    if (size) {
      let slot = 0;
      for (;;) {
        let child = 2 * slot + 1;
        if (child >= size) break;
        if (child + 1 < size && heapCost[child + 1] < heapCost[child]) child++;
        if (heapCost[child] >= lastCost) break;
        heapCost[slot] = heapCost[child];
        heapCell[slot] = heapCell[child];
        slot = child;
      }
      heapCost[slot] = lastCost;
      heapCell[slot] = lastCell;
    }
    return top;
  };
  routeSeen[startCell] = searchId;
  routeCost[startCell] = 0;
  routeParent[startCell] = -1;
  push(heuristic(startCell), startCell);
  let found = false,
    iterations = 0;
  while (heapCell.length && iterations++ < 60000) {
    const cell = pop();
    if (cell === goalCell) {
      found = true;
      break;
    }
    if (routeClosed[cell] === searchId) continue;
    routeClosed[cell] = searchId;
    const x = cell % gridW,
      y = (cell / gridW) | 0,
      costHere = routeCost[cell];
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const X = x + dx,
          Y = y + dy;
        if (X < 0 || Y < 0 || X >= gridW || Y >= gridH) continue;
        const next = Y * gridW + X;
        if (isWater[next] || routeClosed[next] === searchId) continue;
        if (dx && dy && (isWater[y * gridW + X] || isWater[Y * gridW + x])) continue;
        if (isWater._eb[cell * 9 + (dy + 1) * 3 + dx + 1]) continue;
        const newCost = costHere + (dx && dy ? 1.414 : 1) * isWater._price[next];
        if (routeSeen[next] === searchId && routeCost[next] <= newCost) continue;
        routeSeen[next] = searchId;
        routeCost[next] = newCost;
        routeParent[next] = cell;
        push(newCost + heuristic(next), next);
      }
  }
  if (!found) return null;
  // the path of square centers, start to goal, then the goal point itself
  /** @type {Point[]} */
  const path = [];
  for (let cell = goalCell; cell !== startCell && cell >= 0; cell = routeParent[cell])
    path.push([
      (cell % gridW) * ROUTE_CELL + ROUTE_CELL / 2,
      ((cell / gridW) | 0) * ROUTE_CELL + ROUTE_CELL / 2,
    ]);
  path.reverse();
  path.push([x2, y2]);
  // pull it tight
  const points = [],
    // what the path costs from the start to each of its points
    pathCost = [walkCost(x1, y1, path[0][0], path[0][1])],
    /** @type {(index: number) => boolean} */
    isTurn = index => index === path.length - 1 || walkPrice(path[index][0], path[index][1]) === 1;
  for (let i = 1; i < path.length; i++)
    pathCost.push(pathCost[i - 1] + walkCost(...path[i - 1], ...path[i]));
  let fromX = x1,
    fromY = y1,
    nextIndex = 0,
    length = 0;
  while (nextIndex < path.length) {
    const costHere = nextIndex ? pathCost[nextIndex - 1] : 0;
    let reach = nextIndex;
    // it looks on past a road, which is at most ROAD_SQUARES squares of the path
    for (let i = nextIndex + 1; i < path.length && i <= reach + ROAD_SQUARES; i++) {
      const [x, y] = path[i];
      if (crossesWater(fromX, fromY, x, y)) break;
      // a straight line may cost 2% more, as it clips squares that the path goes round
      if (isTurn(i) && walkCost(fromX, fromY, x, y) <= (pathCost[i] - costHere) * 1.02) reach = i;
    }
    points.push(path[reach]);
    length += Math.hypot(path[reach][0] - fromX, path[reach][1] - fromY);
    fromX = path[reach][0];
    fromY = path[reach][1];
    nextIndex = reach + 1;
  }
  return { pts: points, len: length };
}
// a route between two spots (null if water cuts them off); sres is how close two starting points must be to share one.
// The cache key is the goal's 32 px square plus the start's sres px
// square. The cache is emptied when it passes 8,000 routes.
/**
 * @param {number} x1
 * @param {number} y1
 * @param {number} x2
 * @param {number} y2
 * @param {number} [sres]
 * @returns {Route | null}
 */
export function route(x1, y1, x2, y2, sres = 48) {
  routeGrid();
  const key =
    ((x2 / 32) | 0) +
    ',' +
    ((y2 / 32) | 0) +
    '|' +
    sres +
    ':' +
    ((x1 / sres) | 0) +
    ',' +
    ((y1 / sres) | 0);
  if (routeCache.size > 8000) routeCache.clear();
  let result = routeCache.get(key);
  if (result === undefined) {
    result = astar(x1, y1, x2, y2);
    routeCache.set(key, result);
    return result;
  }
  // a shared route is only good if its first leg is reachable from here (a nearby start can be on the far bank of a stream).
  // If not, plan one for this 16 px start square and cache it apart.
  // The same goes for a nearby start on the other side of a road.
  if (!result) return result;
  const [firstX, firstY] = result.pts[0];
  if (
    !crossesWater(x1, y1, firstX, firstY) &&
    !(P.road && result.pts.length > 1 && crossesRoad(x1, y1, firstX, firstY))
  )
    return result;
  const ownKey = key + 'f' + ((x1 / 16) | 0) + ',' + ((y1 / 16) | 0);
  if (routeCache.has(ownKey)) return /** @type {Route | null} */ (routeCache.get(ownKey));
  result = astar(x1, y1, x2, y2);
  routeCache.set(ownKey, result);
  return result;
}
// how far the walk is around water, in px (Infinity if cut off); starts
// within 96 px share a route
/**
 * @param {number} x1
 * @param {number} y1
 * @param {number} x2
 * @param {number} y2
 */
export const routeLen = (x1, y1, x2, y2) => {
  const result = route(x1, y1, x2, y2, 96);
  return result ? result.len : Infinity;
};
// which road (1-based) a straight walk from a to b would cross, or 0.
// Checked every 12 px, not counting the two ends.
/**
 * @param {number} x1
 * @param {number} y1
 * @param {number} x2
 * @param {number} y2
 */
export function crossesRoad(x1, y1, x2, y2) {
  const dist = Math.hypot(x2 - x1, y2 - y1),
    steps = Math.ceil(dist / 12);
  for (let i = 1; i < steps; i++) {
    const roadNumber = gridAt(RM, x1 + ((x2 - x1) * i) / steps, y1 + ((y2 - y1) * i) / steps);
    if (roadNumber) return roadNumber;
  }
  return 0;
}
// inside an ellipse with center (cx, cy) and half-widths rx, ry
/**
 * @param {Ellipse} ellipse
 * @param {number} x
 * @param {number} y
 */
export function inEllipse(ellipse, x, y) {
  return ((x - ellipse.cx) / ellipse.rx) ** 2 + ((y - ellipse.cy) / ellipse.ry) ** 2 < 1;
}
// the layout of the patch at (x, y)
/**
 * @param {number} x
 * @param {number} y
 */
export const patchAt = (x, y) => LY[tileOf(x, y)];
/**
 * @param {number} x
 * @param {number} y
 */
export const inWoods = (x, y) => inEllipse(patchAt(x, y).woods, localX(x), localY(y));
// in water (using the flood grid while a flood is on)
/**
 * @param {number} x
 * @param {number} y
 */
export const water = (x, y) => gridAt(S && S.flood ? FM : WM, x, y) === 1;
// in water that is there without a flood too: a flood's shallow edge does not count
/**
 * @param {number} x
 * @param {number} y
 */
export const deepWater = (x, y) => gridAt(WM, x, y) === 1;
