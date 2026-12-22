//# Map generation, part 1: road layouts, the height field, streams and roads.
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

// @ts-check
import { TW, TH, clamp } from '../constants.js';
import { RM, WM, MW, MH, W, H, K } from './tiles.js';
import { tileOrigin, gridAt } from '../routing.js';
import { distToSegment } from '../weather.js';

// ---------- map layouts: roads across the whole world, features per patch ----------
// size of a cell of the map grids (roads, meadows, water, fields), in px
export const MRES = 10;
// Marks every cell of a map grid whose center lies within `radius` px of
// the segment a-b with `value`, stepping along the segment every 4 px.
/**
 * @param {Uint8Array} grid
 * @param {Point} a
 * @param {Point} b
 * @param {number} radius
 * @param {number} value
 */
export function stampSeg(grid, a, b, radius, value) {
  const steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4) + 1,
    cellReach = Math.ceil(radius / MRES);
  for (let i = 0; i <= steps; i++) {
    const x = a[0] + ((b[0] - a[0]) * i) / steps,
      y = a[1] + ((b[1] - a[1]) * i) / steps,
      cellX = Math.floor(x / MRES),
      cellY = Math.floor(y / MRES);
    for (let dy = -cellReach; dy <= cellReach; dy++)
      for (let dx = -cellReach; dx <= cellReach; dx++) {
        // X, Y: the grid cell's column and row
        const X = cellX + dx,
          Y = cellY + dy;
        if (X < 0 || Y < 0 || X >= MW || Y >= MH) continue;
        if (Math.hypot((X + 0.5) * MRES - x, (Y + 0.5) * MRES - y) <= radius)
          grid[Y * MW + X] = value;
      }
  }
}
// a number drawn evenly between low and high from the given random stream
/**
 * @param {() => number} random
 * @param {number} low
 * @param {number} high
 */
export const uniformWith = (random, low, high) => low + random() * (high - low);
// ---------- terrain: a smooth height field (hills and hollows) plus a gentle overall tilt, so water has somewhere to run ----------
const HEIGHT_CELL = 50;
// null while the map has no height field; only heightAt can be called then
let heightField = /** @type {Float32Array} */ (/** @type {any} */ (null)),
  heightFieldW = 0,
  heightFieldH = 0;
// buildMap drops the height field when the map has none (a module cannot
// assign another module's variable)
export function clearHeightField() {
  heightField = /** @type {any} */ (null);
}
// Builds the height field, one value per 50 px cell: three layers of
// smooth random noise, with hills about 420, 170 and 70 px apart and
// heights 1, 0.45 and 0.18, plus a tilt in a random direction that
// rises 1.1 across the map's longer side. Then rescaled to 0 to 1.
/** @param {() => number} random */
export function genHeight(random) {
  heightFieldW = Math.ceil(W / HEIGHT_CELL) + 2;
  heightFieldH = Math.ceil(H / HEIGHT_CELL) + 2;
  heightField = new Float32Array(heightFieldW * heightFieldH);
  for (const [scale, amplitude] of [
    [420, 1],
    [170, 0.45],
    [70, 0.18],
  ]) {
    // random values on a coarse grid `scale` px apart, blended smoothly
    // between grid points (smoothstep weights 3f^2 - 2f^3)
    const noiseW = Math.ceil(W / scale) + 3,
      noise = Float32Array.from({ length: noiseW * (Math.ceil(H / scale) + 3) }, () => random());
    for (let j = 0; j < heightFieldH; j++)
      for (let i = 0; i < heightFieldW; i++) {
        const x = (i * HEIGHT_CELL) / scale,
          y = (j * HEIGHT_CELL) / scale,
          X = Math.floor(x),
          Y = Math.floor(y),
          fracX = x - X,
          fracY = y - Y,
          smoothX = fracX * fracX * (3 - 2 * fracX),
          smoothY = fracY * fracY * (3 - 2 * fracY);
        heightField[j * heightFieldW + i] +=
          amplitude *
          (noise[Y * noiseW + X] * (1 - smoothX) * (1 - smoothY) +
            noise[Y * noiseW + X + 1] * smoothX * (1 - smoothY) +
            noise[(Y + 1) * noiseW + X] * (1 - smoothX) * smoothY +
            noise[(Y + 1) * noiseW + X + 1] * smoothX * smoothY);
      }
  }
  const tiltAngle = random() * 6.28,
    tiltX = Math.cos(tiltAngle),
    tiltY = Math.sin(tiltAngle),
    span = Math.max(W, H);
  for (let j = 0; j < heightFieldH; j++)
    for (let i = 0; i < heightFieldW; i++)
      heightField[j * heightFieldW + i] +=
        (1.1 * (i * HEIGHT_CELL * tiltX + j * HEIGHT_CELL * tiltY)) / span;
  normalizeHeightField();
}
// rescales the height field so its lowest point is 0 and its highest 1
export function normalizeHeightField() {
  let lo = 1e9,
    hi = -1e9;
  for (const value of heightField) {
    lo = Math.min(lo, value);
    hi = Math.max(hi, value);
  }
  for (let i = 0; i < heightField.length; i++)
    heightField[i] = (heightField[i] - lo) / (hi - lo || 1);
}
// height at (x, y), 0 to 1, blended straight between the four nearest
// cells (0.5 everywhere when there is no height field)
/**
 * @param {number} x
 * @param {number} y
 */
export const heightAt = (x, y) => {
  if (!heightField) return 0.5;
  const gridX = clamp(x / HEIGHT_CELL, 0, heightFieldW - 1.001),
    gridY = clamp(y / HEIGHT_CELL, 0, heightFieldH - 1.001),
    X = Math.floor(gridX),
    Y = Math.floor(gridY),
    fracX = gridX - X,
    fracY = gridY - Y,
    cell = Y * heightFieldW + X;
  return (
    heightField[cell] * (1 - fracX) * (1 - fracY) +
    heightField[cell + 1] * fracX * (1 - fracY) +
    heightField[cell + heightFieldW] * (1 - fracX) * fracY +
    heightField[cell + heightFieldW + 1] * fracX * fracY
  );
};
// lower the ground along a stream so it sits in a valley.
// Each cell drops by depth x exp(-d^2 / (2 sigma^2)), where d is its
// distance to the nearest of every other point of the stream: the full
// depth on the stream, about 60% of it at sigma px away.
/**
 * @param {Point[]} points
 * @param {number} depth
 * @param {number} sigma
 */
export function carve(points, depth, sigma) {
  for (let j = 0; j < heightFieldH; j++)
    for (let i = 0; i < heightFieldW; i++) {
      const x = i * HEIGHT_CELL,
        y = j * HEIGHT_CELL;
      let nearestSquared = 1e12;
      for (let k = 0; k < points.length; k += 2) {
        const point = points[k],
          distSquared = (point[0] - x) ** 2 + (point[1] - y) ** 2;
        if (distSquared < nearestSquared) nearestSquared = distSquared;
      }
      heightField[j * heightFieldW + i] -= depth * Math.exp(-nearestSquared / (2 * sigma * sigma));
    }
}
// more than `margin` px outside the map
/**
 * @param {number} x
 * @param {number} y
 * @param {number} margin
 */
export const outsideWorld = (x, y, margin) =>
  x < -margin || y < -margin || x > W + margin || y > H + margin;
// a random point on one side of the map (0 top, 1 right, 2 bottom,
// 3 left), `margin` px outside it
/**
 * @param {() => number} random
 * @param {number} side
 * @param {number} margin
 * @returns {Point}
 */
const pointOnEdge = (random, side, margin) =>
  side === 0
    ? [random() * W, -margin]
    : side === 1
      ? [W + margin, random() * H]
      : side === 2
        ? [random() * W, H + margin]
        : [-margin, random() * H];
// for each side, the direction pointing into the map
/** @type {Point[]} */
const INWARD = [
  [0, 1],
  [-1, 0],
  [0, -1],
  [1, 0],
];
// distance from (x, y) to the nearest segment of a line of points
/**
 * @param {Point[]} points
 * @param {number} x
 * @param {number} y
 */
export function distToPolyline(points, x, y) {
  let nearest = 1e9;
  for (let i = 1; i < points.length; i++)
    nearest = Math.min(nearest, distToSegment(x, y, points[i - 1], points[i]));
  return nearest;
}
// a stream starts on high ground at the map edge and runs downhill, with some momentum, until it leaves the map.
// Up to 6 tries. Each starts at the highest of 14 random edge points, 20
// px outside the map, heading in. Every 25 px step, the new heading is
// 0.8 x the old one, plus 0.55 straight downhill, plus a random sideways
// nudge of up to 0.25. A stream that comes back to a 45 px cell it
// passed more than 4 steps ago is stuck, and so is one that runs
// 6 x (W + H) / 25 steps. A stream that leaves the map counts only if
// it is neither too short (under 80% of the shorter side) nor too long
// (over 2.2 x the longer side). Returns its points, or null.
/**
 * @param {() => number} random
 * @returns {Point[] | null}
 */
export function traceStream(random) {
  for (let attempt = 0; attempt < 6; attempt++) {
    let best = /** @type {[Point, number] | null} */ (null),
      bestHeight = -1;
    for (let i = 0; i < 14; i++) {
      const side = Math.floor(random() * 4),
        point = pointOnEdge(random, side, 0),
        height = heightAt(clamp(point[0], 0, W), clamp(point[1], 0, H));
      if (height > bestHeight) {
        bestHeight = height;
        best = [point, side];
      }
    }
    let [[x, y], side] = /** @type {[Point, number]} */ (best),
      [dx, dy] = INWARD[side];
    x -= dx * 20;
    y -= dy * 20;
    /** @type {Point[]} */
    const points = [[x, y]];
    let accepted = false;
    const firstVisit = new Map(),
      /** @type {(x: number, y: number) => string} */
      cellKey = (x, y) => Math.floor(x / 45) + ',' + Math.floor(y / 45);
    for (let step = 0; step < Math.ceil((6 * (W + H)) / 25); step++) {
      // a stream that circles back on itself has got stuck in a hollow: give up on this one and try another
      const key = cellKey(x, y),
        firstStep = firstVisit.get(key);
      if (firstStep != null && step - firstStep > 4) break;
      if (firstStep == null) firstVisit.set(key, step);
      // slope, from heights 30 px either side
      const probe = 30,
        slopeX = heightAt(x + probe, y) - heightAt(x - probe, y),
        slopeY = heightAt(x, y + probe) - heightAt(x, y - probe),
        slopeLength = Math.hypot(slopeX, slopeY) || 1,
        jitter = (random() - 0.5) * 0.5;
      const newX = dx * 0.8 - (slopeX / slopeLength) * 0.55 - dy * jitter,
        newY = dy * 0.8 - (slopeY / slopeLength) * 0.55 + dx * jitter,
        newLength = Math.hypot(newX, newY) || 1;
      dx = newX / newLength;
      dy = newY / newLength;
      x += dx * 25;
      y += dy * 25;
      points.push([x, y]);
      if (outsideWorld(x, y, 20)) {
        accepted =
          points.length > (Math.min(W, H) / 25) * 0.8 &&
          points.length < (2.2 * Math.max(W, H)) / 25;
        break;
      }
    }
    if (accepted) return points;
  }
  return null;
}
// a road keeps its heading, meanders a little, steers toward its target if it has one, edges away from water beside it,
// and crosses water head-on rather than running along it; it never turns sharply.
// Each 40 px step: the wanted heading is 0.85 x the current one plus
// 0.35 toward the target; water 80 px ahead and 0.8 rad (46 degrees) to
// one side pushes it 0.5 the other way; a slow random drift (each step
// +-0.025 x wiggle, fading by 10%) is added; and the turn is capped at
// 0.3 rad (17 degrees). It ends within 45 px of its target (then joins
// it exactly), when stopAt says so, more than 60 px off the map, past
// maxLength px, or after 500 steps.
/**
 * @param {() => number} random
 * @param {Point} start
 * @param {Point} direction
 * @param {Point | null} target
 * @param {((x: number, y: number) => boolean) | null} stopAt
 * @param {number} maxLength
 * @param {number} [wiggle]
 */
function traceRoad(random, start, direction, target, stopAt, maxLength, wiggle = 1) {
  let [x, y] = start,
    [dx, dy] = direction,
    drift = 0,
    length = 0;
  /** @type {Point[]} */
  const points = [[x, y]];
  for (let step = 0; step < 500; step++) {
    drift = (drift + (random() - 0.5) * 0.05 * wiggle) * 0.9;
    let wantX = dx * 0.85,
      wantY = dy * 0.85;
    if (target) {
      const toX = target[0] - x,
        toY = target[1] - y,
        toLength = Math.hypot(toX, toY) || 1;
      wantX += (toX / toLength) * 0.35;
      wantY += (toY / toLength) * 0.35;
    }
    for (const sideSign of [-1, 1]) {
      const rotCos = Math.cos(0.8 * sideSign),
        rotSin = Math.sin(0.8 * sideSign),
        probeX = x + (dx * rotCos - dy * rotSin) * 80,
        probeY = y + (dx * rotSin + dy * rotCos) * 80;
      if (gridAt(WM, probeX, probeY)) {
        wantX += sideSign * dy * 0.5;
        wantY -= sideSign * dx * 0.5;
      }
    }
    const heading = Math.atan2(dy, dx);
    let turn = Math.atan2(wantY, wantX) - heading + drift;
    turn = clamp(Math.atan2(Math.sin(turn), Math.cos(turn)), -0.3, 0.3); // wrap to +-pi, then cap
    dx = Math.cos(heading + turn);
    dy = Math.sin(heading + turn);
    x += dx * 40;
    y += dy * 40;
    length += 40;
    points.push([x, y]);
    if (target && Math.hypot(target[0] - x, target[1] - y) < 45) {
      points.push(/** @type {Point} */ (target.slice()));
      return points;
    }
    if (stopAt && stopAt(x, y)) return points;
    if (outsideWorld(x, y, 60) || length > maxLength) break;
  }
  if (target && !outsideWorld(target[0], target[1], 0))
    points.push(/** @type {Point} */ (target.slice()));
  return points;
}
// each kind of road: w, its width in px; tm, how often cars come (x1 on
// a main road)
const ROAD_KINDS = {
  main: { w: 40, tm: 1 },
  access: { w: 36, tm: 0.5 },
  street: { w: 32, tm: 0.3 },
  lane: { w: 24, tm: 0.12 },
  alley: { w: 24, tm: 0.08 },
};
/**
 * @param {Point[]} points
 * @param {RoadSketch['k']} kind
 * @returns {RoadSketch}
 */
export const makeRoad = (points, kind) => ({ pts: points, k: kind, ...ROAD_KINDS[kind] });
// main roads cross the whole map, some end at a T-junction with another road; then each patch that needs one gets its own
// street, access road or farm lane, which runs from the patch until it meets a road or the map edge, or ends in a turnaround.
// Main roads: on a one-patch map, none 20% of the time, one 60%, two
// 20%; on a K x K map, K to 2K - 1. Each after the first is a T-junction
// half the time: it starts off the map on one of the two sides farthest
// from a point 25% to 75% along an earlier road (the farthest 60% of
// the time) and runs to that point. Otherwise it runs from one edge to
// another (the opposite edge 60% of the time).
// tileKinds: the kind of each patch.
/**
 * @param {() => number} random
 * @param {LandKind[]} tileKinds
 */
export function genRoads(random, tileKinds) {
  const /** @type {RoadSketch[]} */ roads = [],
    /** @type {(low: number, high: number) => number} */
    between = (low, high) => low + random() * (high - low),
    mainCount =
      K === 1 ? (random() < 0.2 ? 0 : random() < 0.75 ? 1 : 2) : K + Math.floor(random() * K);
  for (let i = 0; i < mainCount; i++) {
    if (roads.length && random() < 0.5) {
      const base = finishRoad(roads[Math.floor(random() * roads.length)].pts),
        [joinX, joinY] = roadAt(base, base.len * between(0.25, 0.75));
      if (!outsideWorld(joinX, joinY, -40)) {
        // distance from the junction to the top, right, bottom and left edges
        const edgeDistance = [joinY, W - joinX, H - joinY, joinX],
          farthestFirst = [0, 1, 2, 3].sort((a, b) => edgeDistance[b] - edgeDistance[a]),
          side = farthestFirst[random() < 0.6 ? 0 : 1];
        /** @type {Point} */
        const start =
          side % 2 === 0
            ? [clamp(joinX + between(-0.3, 0.3) * W, 0, W), side === 0 ? -60 : H + 60]
            : [side === 1 ? W + 60 : -60, clamp(joinY + between(-0.3, 0.3) * H, 0, H)];
        roads.push(
          makeRoad(
            traceRoad(random, start, INWARD[side], [joinX, joinY], null, 3 * (W + H)),
            'main',
          ),
        );
        continue;
      }
    }
    const side1 = Math.floor(random() * 4),
      side2 = random() < 0.6 ? (side1 + 2) % 4 : (side1 + 1 + Math.floor(random() * 3)) % 4,
      start = pointOnEdge(random, side1, 60),
      end = pointOnEdge(random, side2, 60),
      length = Math.hypot(end[0] - start[0], end[1] - start[1]);
    roads.push(
      makeRoad(
        traceRoad(
          random,
          start,
          [(end[0] - start[0]) / length, (end[1] - start[1]) / length],
          end,
          null,
          3 * (W + H),
        ),
        'main',
      ),
    );
  }
  for (let tileIndex = 0; tileIndex < K * K; tileIndex++) {
    const kind = tileKinds[tileIndex],
      [originX, originY] = tileOrigin(tileIndex);
    // does a main road pass through the middle of the patch (x 150 to
    // 850, y 130 to 520)? Checked at 5 points along each segment.
    const hasThroughRoad = roads.some(road => {
      for (let i = 1; i < road.pts.length; i++) {
        const [a, b] = [road.pts[i - 1], road.pts[i]];
        for (let t = 0; t <= 1; t += 0.25) {
          const x = a[0] + (b[0] - a[0]) * t - originX,
            y = a[1] + (b[1] - a[1]) * t - originY;
          if (x > 150 && x < 850 && y > 130 && y < 520) return true;
        }
      }
      return false;
    });
    // Old city: alleys across the patch, two running across (y 120 to 220
    // and 410 to 530) and up to three running down (x 170 to 320, 460 to
    // 560, 690 to 850; each kept 85% of the time), tilted up to 0.12 rad.
    // Each is traced both ways from a middle point to the patch edge.
    if (kind === 'city') {
      /** @type {(x: number, y: number) => boolean} */
      const inTile = (x, y) =>
          x >= originX && x <= originX + TW && y >= originY && y <= originY + TH,
        /** @type {(x: number, y: number) => boolean} */
        leftTile = (x, y) => !inTile(x, y),
        /** @type {(point: Point) => Point} */
        clampToTile = point => [
          clamp(point[0], originX, originX + TW),
          clamp(point[1], originY, originY + TH),
        ];
      const alleyLines = [
        ...[between(120, 220), between(410, 530)].map(offset => [0, offset]),
        ...[between(170, 320), between(460, 560), between(690, 850)]
          .filter(() => random() < 0.85)
          .map(offset => [1, offset]),
      ];
      for (const [vertical, offset] of alleyLines) {
        /** @type {Point} */
        const center = vertical
            ? [originX + offset, originY + between(200, 450)]
            : [originX + between(300, 700), originY + offset],
          angle = (vertical ? Math.PI / 2 : 0) + between(-0.12, 0.12),
          /** @type {Point} */
          dir = [Math.cos(angle), Math.sin(angle)];
        const forward = traceRoad(random, center, dir, null, leftTile, 1400, 0.8),
          backward = traceRoad(random, center, [-dir[0], -dir[1]], null, leftTile, 1400, 0.8),
          points = backward.reverse().concat(forward.slice(1));
        points[0] = clampToTile(points[0]);
        points[points.length - 1] = clampToTile(points[points.length - 1]);
        roads.push(makeRoad(points, 'alley'));
      }
      continue;
    }
    // Other patches: none if a main road passes through, and 40% of farms
    // have none. Otherwise a street (suburb), access road (industrial) or
    // lane (farm) from a point near the middle, across or down (tilted up
    // to 0.35 rad), traced both ways until it comes within 22 px of a
    // road or reaches its length: 1,600 px for a farm lane, 700 on a
    // one-patch map, else 900. Farm lanes wiggle most.
    if (hasThroughRoad || (kind === 'farm' && random() < 0.4)) continue;
    const roadKind = kind === 'suburb' ? 'street' : kind === 'ind' ? 'access' : 'lane',
      /** @type {Point} */
      center = [originX + between(330, 670), originY + between(220, 430)],
      angle = (random() < 0.5 ? 0 : Math.PI / 2) + between(-0.35, 0.35),
      /** @type {Point} */
      dir = [Math.cos(angle), Math.sin(angle)];
    /** @type {(x: number, y: number) => boolean} */
    const stopAt = (x, y) => roads.some(road => distToPolyline(road.pts, x, y) < 22),
      maxLength = kind === 'farm' ? 1600 : K === 1 ? 700 : 900,
      wiggle = kind === 'farm' ? 1.4 : 0.5;
    const forward = traceRoad(random, center, dir, null, stopAt, maxLength, wiggle),
      backward = traceRoad(random, center, [-dir[0], -dir[1]], null, stopAt, maxLength, wiggle);
    roads.push(makeRoad(backward.reverse().concat(forward.slice(1)), roadKind));
  }
  return roads;
}
// The fallback stream when traceStream finds none: from one edge to the
// opposite one, a point every 25 px, swinging side to side by a damped
// random walk (each step's push up to +-7 px, pulled back toward the
// straight line by 1.2% of the offset, and slowed by 8%).
/** @param {() => number} random */
export function genStream(random) {
  const side1 = Math.floor(random() * 4),
    side2 = (side1 + 2) % 4,
    start = pointOnEdge(random, side1, 20),
    end = pointOnEdge(random, side2, 20),
    length = Math.hypot(end[0] - start[0], end[1] - start[1]),
    normalX = -(end[1] - start[1]) / length,
    normalY = (end[0] - start[0]) / length,
    steps = Math.ceil(length / 25),
    /** @type {Point[]} */
    points = [];
  let offset = 0,
    swing = 0;
  for (let j = 0; j <= steps; j++) {
    swing += (random() - 0.5) * 14 - offset * 0.012;
    swing *= 0.92;
    offset += swing;
    const t = j / steps;
    points.push([
      start[0] + (end[0] - start[0]) * t + normalX * offset,
      start[1] + (end[1] - start[1]) * t + normalY * offset,
    ]);
  }
  return points;
}
// a road's points with the distance along it at each point (cum) and
// its total length
/**
 * @param {Point[]} points
 * @returns {MeasuredLine}
 */
export function finishRoad(points) {
  const cumulative = [0];
  for (let i = 1; i < points.length; i++)
    cumulative.push(
      cumulative[i - 1] +
        Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]),
    );
  return { pts: points, cum: cumulative, len: cumulative[cumulative.length - 1] };
}
// The point `distance` px along a road, and the road's heading there:
// [x, y, angle]. Finds the segment by binary search on the distances.
/**
 * @param {MeasuredLine} road
 * @param {number} distance
 * @returns {[number, number, number]}
 */
export function roadAt(road, distance) {
  const cumulative = road.cum;
  let lo = 0,
    hi = cumulative.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (cumulative[mid] <= distance) lo = mid;
    else hi = mid;
  }
  const a = road.pts[lo],
    b = road.pts[hi],
    t = (distance - cumulative[lo]) / (cumulative[hi] - cumulative[lo] || 1);
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, Math.atan2(b[1] - a[1], b[0] - a[0])];
}
// where roadNear looks: the point itself, then 16 directions (every
// 22.5 degrees, 0.3927 rad) at the full radius and at half of it
const ROAD_PROBE_OFFSETS = [[0, 0]];
for (const scale of [1, 0.5])
  for (let i = 0; i < 16; i++)
    ROAD_PROBE_OFFSETS.push([Math.cos(i * 0.3927) * scale, Math.sin(i * 0.3927) * scale]);
// whether a road or water lies within `radius` px of (x, y), checked at
// the 33 probe points above
/**
 * @param {number} x
 * @param {number} y
 * @param {number} radius
 */
export const roadNear = (x, y, radius) => {
  if (!RM) return false;
  for (const [unitX, unitY] of ROAD_PROBE_OFFSETS) {
    const dx = unitX * radius,
      dy = unitY * radius;
    const X = Math.floor((x + dx) / MRES),
      Y = Math.floor((y + dy) / MRES);
    if (X >= 0 && Y >= 0 && X < MW && Y < MH && (RM[Y * MW + X] || (WM && WM[Y * MW + X])))
      return true;
  }
  return false;
};
// the fixed farm patch used when random maps are off (P.rmap)
/** @returns {Layout} */
export function classicTile() {
  return {
    kind: 'farm',
    woods: { cx: 900, cy: 95, rx: 190, ry: 150 },
    house: [90, 60],
    stn: [
      [250, 215],
      [470, 330],
      [300, 395],
      [600, 170],
    ],
    dump: [175, 150],
    den: [930, 60],
    pond: null,
    trees: [],
    sheds: [],
    hedges: [],
    meadows: [{ rect: true, x: 0, y: 510, w: 1000, h: 140 }],
    crop: null,
    piles: [],
    walls: [],
    lots: [],
    lawns: [],
    drives: [],
  };
}
// the landscape names in the menu and the kind of patch each makes
/** @type {Record<string, LandKind | 'mix' | 'classic'>} */
export const LANDS = {
    'Farmstead': 'farm',
    'Suburban edge': 'suburb',
    'Industrial lot': 'ind',
    'Old city': 'city',
    'Mix': 'mix',
    'Classic': 'classic',
  },
  LAND_KIND_NAMES = {
    farm: 'farmstead',
    suburb: 'suburban edge',
    ind: 'industrial lot',
    city: 'old city',
  };
