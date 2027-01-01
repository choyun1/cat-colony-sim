//# Map generation, part 2: each patch built in layers (house, yard, water,
//# woods, feeding stations, fields or lots), and buildMap.
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

// @ts-check
import { TW, TH, RW, P, clamp, mulberry } from '../constants.js';
import {
  MRES,
  stampSeg,
  uniformWith,
  clearHeightField,
  genHeight,
  normalizeHeightField,
  heightAt,
  carve,
  outsideWorld,
  distToPolyline,
  traceStream,
  makeRoad,
  genRoads,
  genStream,
  finishRoad,
  roadAt,
  roadNear,
  classicTile,
  LANDS,
} from './terrain.js';
import { tileOrigin, gridAt, crossesWater, crossesRoad, inEllipse } from '../routing.js';
import { distToSegment } from '../weather.js';

// The map as built by buildMap: layers (LY), roads, streams, bridges, the
// grids for roads (RM), meadows (MM), water (WM) and fields (FM), the
// danger grid (DG, DGW by DGH cells), the grid size (MW by MH), the world
// size in pixels (W by H) and K, patches per side.
/** @type {Layout[]} */
export let LY = [],
  /** @type {Road[]} */
  ROADS = [],
  /** @type {Stream[]} */
  STREAMS = [],
  /** @type {Point[]} */
  BRIDGES = [],
  // the grids; buildMap makes them
  RM = /** @type {Uint8Array} */ (/** @type {any} */ (null)),
  MM = /** @type {Uint8Array} */ (/** @type {any} */ (null)),
  WM = /** @type {Uint8Array} */ (/** @type {any} */ (null)),
  FM = /** @type {Uint8Array} */ (/** @type {any} */ (null)),
  DG = /** @type {Float32Array} */ (/** @type {any} */ (null)),
  DGW = 0,
  DGH = 0,
  MW = 0,
  MH = 0,
  W = TW,
  H = TH,
  K = 1;

// The ground that the caretaker's house covers, around layout.house. On farms
// and suburban edges it is about the size of a neighbor's home; in the old city
// and on industrial lots, among larger buildings, it is larger.
/**
 * @param {{ kind: string, house: number[] }} layout
 * @returns {Box}
 */
export function caretakersBox({ kind, house: [x, y] }) {
  return kind === 'city' || kind === 'ind'
    ? { x: x - 70, y: y - 44, w: 140, h: 86 }
    : { x: x - 48, y: y - 33, w: 96, h: 66 };
}

// ---------- one patch, built in layers: house by the road, its yard, water, woods, feeding stations, then fields or lots and their edges ----------
// Builds the layout of one patch of the given kind (farm, suburb, ind or
// city), drawing from its own random stream. All positions in a layout
// are measured from the patch's top-left corner (the patch is 1000 x
// 650 px). `obstacles` collects [x, y, radius] circles around things
// already placed, so later things keep clear of them.
/**
 * @param {() => number} random
 * @param {number} tileIndex
 * @param {LandKind} kind
 * @returns {Layout}
 */
function genTile(random, tileIndex, kind) {
  const [originX, originY] = tileOrigin(tileIndex),
    /** @type {(low: number, high: number) => number} */
    between = (low, high) => low + random() * (high - low),
    /** @type {[number, number, number][]} */
    obstacles = [];
  /** @type {Layout & Required<Pick<Layout, 'scraps' | 'blocks'>>} */
  // @ts-expect-error: scraps and blocks are missing here; the old city code
  // below, the only code that uses them, adds them. The null ones are filled
  // in below too, except that a patch may have no pond or crop.
  const layout = {
    kind,
    woods: /** @type {any} */ (null),
    house: /** @type {any} */ (null),
    stn: [],
    dump: /** @type {any} */ (null),
    den: /** @type {any} */ (null),
    pond: null,
    trees: [],
    sheds: [],
    hedges: [],
    meadows: [],
    crop: null,
    piles: [],
    walls: [],
    lots: [],
    lawns: [],
    drives: [],
  };
  // a road or water at this patch spot
  /** @type {(x: number, y: number) => number} */
  const roadOrWater = (x, y) =>
      gridAt(RM, originX + x, originY + y) || gridAt(WM, originX + x, originY + y),
    // an ellipse made `margin` px bigger all round
    /** @type {(ellipse: Ellipse, margin: number) => Ellipse} */
    grow = (ellipse, margin) => ({
      cx: ellipse.cx,
      cy: ellipse.cy,
      rx: ellipse.rx + margin,
      ry: ellipse.ry + margin,
    });
  // room for something of this radius here: clear of roads (and water) by
  // radius + half a road, of every obstacle by radius + its own radius,
  // and of the woods by 0.6 x radius
  /**
   * @param {number} x
   * @param {number} y
   * @param {number} radius
   */
  const free = (x, y, radius) =>
    !roadNear(originX + x, originY + y, radius + RW / 2) &&
    obstacles.every(o => Math.hypot(x - o[0], y - o[1]) > radius + o[2]) &&
    !(layout.woods && inEllipse(grow(layout.woods, radius * 0.6), x, y));
  // a random free spot for this radius in the box x0..x1, y0..y1, or null
  // after `tries` tries
  /**
   * @param {number} radius
   * @param {number} [x0]
   * @param {number} [x1]
   * @param {number} [y0]
   * @param {number} [y1]
   * @param {number} [tries]
   * @returns {Point | null}
   */
  const place = (radius, x0 = 30, x1 = 970, y0 = 30, y1 = 620, tries = 80) => {
    for (let attempt = 0; attempt < tries; attempt++) {
      const x = between(x0, x1),
        y = between(y0, y1);
      if (free(x, y, radius)) return [x, y];
    }
    return null;
  };
  /**
   * @param {number} x
   * @param {number} y
   */
  const heightHere = (x, y) => heightAt(originX + x, originY + y),
    // inside a rectangle grown by `pad` px
    /** @type {(rect: Box, x: number, y: number, pad?: number) => boolean} */
    inRect = (rect, x, y, pad = 0) =>
      x > rect.x - pad &&
      x < rect.x + rect.w + pad &&
      y > rect.y - pad &&
      y < rect.y + rect.h + pad,
    /** @type {(a: Box, b: Box) => boolean} */
    overlaps = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  // is this rectangle clear of roads, water, woods, the pond, buildings, lots, fields and anything else already placed?
  // Roads, water, woods and the pond are checked every 10 px over the
  // rectangle grown by `pad`; obstacles must keep 85% of their radius
  // from it.
  /**
   * @param {Box} q
   * @param {number} [pad]
   */
  const rectOK = (q, pad = 8) => {
    if (q.x < 0 || q.y < 0 || q.x + q.w > TW || q.y + q.h > TH) return false;
    for (let y = q.y - pad; y <= q.y + q.h + pad; y += 10)
      for (let x = q.x - pad; x <= q.x + q.w + pad; x += 10) {
        if (roadOrWater(x, y)) return false;
        if (layout.woods && inEllipse(layout.woods, x, y)) return false;
        if (layout.pond && inEllipse(grow(layout.pond, 10), x, y)) return false;
      }
    return (
      obstacles.every(
        o =>
          Math.hypot(o[0] - clamp(o[0], q.x, q.x + q.w), o[1] - clamp(o[1], q.y, q.y + q.h)) >
          o[2] * 0.85,
      ) &&
      [
        ...layout.sheds,
        ...layout.lots,
        ...layout.meadows.filter(m => m.rect),
        ...layout.lawns.filter(m => m.k === 'pasture'),
        ...(layout.crop ? [layout.crop] : []),
      ].every(b => !overlaps(q, b))
    );
  };
  // points along the roads inside this patch, with the road's direction.
  // One every 20 px of road, at least 20 px in from the patch edges: x, y
  // (patch coordinates), a (heading), ri (which road), s (distance along
  // it).
  /** @type {RoadPoint[]} */
  const roadPoints = [];
  ROADS.forEach((road, roadIndex) => {
    for (let along = 0; along <= road.len; along += 20) {
      const [x, y, heading] = roadAt(road, along),
        patchX = x - originX,
        patchY = y - originY;
      if (patchX > 20 && patchX < 980 && patchY > 20 && patchY < 630)
        roadPoints.push({ x: patchX, y: patchY, a: heading, ri: roadIndex, s: along });
    }
  });
  // a random road point that passes the test, or null
  /** @param {(point: RoadPoint) => boolean} test */
  const pickRoadPoint = test => {
    const candidates = roadPoints.filter(test);
    return candidates.length ? candidates[Math.floor(random() * candidates.length)] : null;
  };
  // the spot `dist` px to one side (+1 or -1) of a road point, square to
  // the road
  /**
   * @param {RoadPoint} point
   * @param {number} side
   * @param {number} dist
   * @returns {Point}
   */
  const besideRoad = (point, side, dist) => [
    point.x - Math.sin(point.a) * side * dist,
    point.y + Math.cos(point.a) * side * dist,
  ];
  /** @param {RoadPoint} point */
  const roadWidth = point => ROADS[point.ri].w;
  // a drive from (x, y) to a road point
  /**
   * @param {number} x
   * @param {number} y
   * @param {RoadPoint} roadPoint
   */
  const drive = (x, y, roadPoint) => {
    if (roadPoint)
      layout.drives.push([
        [x, y],
        [roadPoint.x, roadPoint.y],
      ]);
  };
  // A house spot set back minDist to maxDist px from a road, on a road
  // point away from the patch edges (x 140 to 860, y 110 to 540), with
  // room of radius 80 and no water between house and road. With `near`,
  // the first 110 of the 160 tries must also be within `near` px of the
  // patch's middle. Returns { x, y, p: the road point }, or null.
  /**
   * @param {number} minDist
   * @param {number} maxDist
   * @param {number} [near]
   */
  const houseByRoad = (minDist, maxDist, near) => {
    for (let attempt = 0; attempt < 160; attempt++) {
      const roadPoint = pickRoadPoint(q => q.x > 140 && q.x < 860 && q.y > 110 && q.y < 540);
      if (!roadPoint) return null;
      const side = random() < 0.5 ? 1 : -1,
        [x, y] = besideRoad(roadPoint, side, between(minDist, maxDist));
      if (x < 90 || x > 910 || y < 60 || y > 590) continue;
      if (near && attempt < 110 && Math.hypot(x - 500, y - 325) > near) continue;
      if (
        free(x, y, 80) &&
        !crossesWater(originX + x, originY + y, originX + roadPoint.x, originY + roadPoint.y)
      )
        return { x, y, p: roadPoint };
    }
    return null;
  };
  // a house spot with no road near: the most room it can find (radius
  // 85, then 65, 45, 30; 120 tries each), else any spot, else the middle
  const houseAnywhere = () => {
    let spot = null;
    for (const room of [85, 65, 45, 30]) {
      for (let attempt = 0; attempt < 120 && !spot; attempt++) {
        const tried = place(room, 90, 910, 60, 590, 1);
        if (tried) spot = tried;
      }
      if (spot) break;
    }
    return spot || place(30) || place(15) || [500, 325];
  };
  // Puts the house at the road spot found, with its drive; or, with none,
  // anywhere, and a farmhouse then gets a straight drive to the nearest
  // patch edge. The house keeps 80 px clear around it.
  /** @param {{ x: number, y: number, p: RoadPoint } | null} byRoad */
  const setHouse = byRoad => {
    if (byRoad) {
      layout.house = [byRoad.x, byRoad.y];
      drive(byRoad.x, byRoad.y, byRoad.p);
    } else {
      layout.house = houseAnywhere();
      if (kind === 'farm') {
        const [x, y] = layout.house,
          /** @type {Point[]} */
          edgePoints = [
            [x, 0],
            [TW, y],
            [x, TH],
            [0, y],
          ],
          edgeDistance = [y, TW - x, TH - y, x],
          nearest = edgeDistance.indexOf(Math.min(...edgeDistance));
        layout.drives.push([[x, y], edgePoints[nearest]]);
      }
    }
    obstacles.push([layout.house[0], layout.house[1], 80]);
  };
  // The pond: of 50 tries (half-widths rx from rxMin to rxMax, ry from
  // ryMin to ryMax, at a free spot fully on the patch), the one `score`
  // rates highest. No pond if every try fails.
  /**
   * @param {number} rxMin
   * @param {number} rxMax
   * @param {number} ryMin
   * @param {number} ryMax
   * @param {(x: number, y: number) => number} score
   */
  const placePond = (rxMin, rxMax, ryMin, ryMax, score) => {
    let best = null,
      bestScore = -1e9;
    for (let attempt = 0; attempt < 50; attempt++) {
      const rx = between(rxMin, rxMax),
        ry = between(ryMin, ryMax),
        spot = place(Math.max(rx, ry) + 10, rx + 20, TW - rx - 20, ry + 20, TH - ry - 20, 1);
      if (!spot) continue;
      const spotScore = score(spot[0], spot[1]);
      if (spotScore > bestScore) {
        bestScore = spotScore;
        best = { cx: spot[0], cy: spot[1], rx, ry };
      }
    }
    if (best) {
      layout.pond = best;
      obstacles.push([best.cx, best.cy, Math.max(best.rx, best.ry) + 12]);
    }
  };
  // The woods, an ellipse: 120 tries, each with half-widths from rxMin
  // to rxMax and ryMin to ryMax, centered anywhere up to 15% of a
  // half-width off the patch. A try is turned down if an obstacle lies
  // inside it (grown by that obstacle's radius + 10), if it comes within
  // 10 px of a building or lot, or if, of 50 random points in it, fewer
  // than 25 are on the patch or more than 10% of those are road or water.
  // The best try scores `score` + a random 0 to 0.3 + 1.2 x the share of
  // points on the patch. If none passes, a random ellipse near the top
  // left corner.
  /**
   * @param {number} rxMin
   * @param {number} rxMax
   * @param {number} ryMin
   * @param {number} ryMax
   * @param {(woods: Ellipse) => number} score
   */
  const placeWoods = (rxMin, rxMax, ryMin, ryMax, score) => {
    let best = null,
      bestScore = -1e9;
    for (let attempt = 0; attempt < 120; attempt++) {
      const rx = between(rxMin, rxMax),
        ry = between(ryMin, ryMax),
        cx = between(-0.15 * rx, TW + 0.15 * rx),
        cy = between(-0.15 * ry, TH + 0.15 * ry);
      if (
        obstacles.some(o =>
          inEllipse({ cx, cy, rx: rx + o[2] + 10, ry: ry + o[2] + 10 }, o[0], o[1]),
        ) ||
        // the building's nearest point to the center
        [...layout.sheds, ...layout.lots].some(b =>
          inEllipse(
            grow({ cx, cy, rx, ry }, 10),
            clamp(cx, b.x, b.x + b.w),
            clamp(cy, b.y, b.y + b.h),
          ),
        )
      )
        continue;
      let wetPoints = 0,
        onPatch = 0;
      for (let k = 0; k < 50; k++) {
        const angle = random() * 6.28,
          radiusShare = Math.sqrt(random()), // sqrt: even spread over the area
          x = cx + Math.cos(angle) * rx * radiusShare,
          y = cy + Math.sin(angle) * ry * radiusShare;
        if (x < 0 || x > TW || y < 0 || y > TH) continue;
        onPatch++;
        if (roadOrWater(x, y)) wetPoints++;
      }
      if (onPatch < 25 || wetPoints > onPatch * 0.1) continue;
      const tryScore = score({ cx, cy, rx, ry }) + random() * 0.3 + (1.2 * onPatch) / 50;
      if (tryScore > bestScore) {
        bestScore = tryScore;
        best = { cx, cy, rx, ry };
      }
    }
    layout.woods = best || {
      cx: between(80, 220),
      cy: between(60, 160),
      rx: between(110, 170),
      ry: between(75, 120),
    };
    obstacles.push([
      layout.woods.cx,
      layout.woods.cy,
      Math.min(layout.woods.rx, layout.woods.ry) * 0.9 + 20,
    ]);
  };
  // how near the patch edge a spot is: 1 on the edge, 0 at 325 px in
  /**
   * @param {number} x
   * @param {number} y
   */
  const edgeNess = (x, y) => 1 - Math.min(x, TW - x, y, TH - y) / 325;
  // feeding stations within a short walk of the house, on the caretaker's side of the road and the water; if the yard is crowded,
  // accept tighter spots before going further out, and only cross a quiet side road (never a main road) as a last resort
  // Four stations. Each tries, in order (150 tries per step): room of 48
  // px within 95 to 330 px of the house; 40 px within 360; 34 px within
  // 400; and then 34 px within 400 across a side road. Never across
  // water or inside a lot. Failing all, any free spot, else a fixed one.
  const stations = () => {
    const [houseX, houseY] = layout.house,
      /** @type {(x: number, y: number, quiet: number) => boolean | 0} */
      okRoad = (x, y, quiet) => {
        const roadNumber = crossesRoad(
          originX + houseX,
          originY + houseY,
          originX + x,
          originY + y,
        );
        return !roadNumber || (quiet && ROADS[roadNumber - 1].k !== 'main');
      };
    for (let stationIndex = 0; stationIndex < 4; stationIndex++) {
      /** @type {Point | null} */
      let spot = null;
      for (const [room, maxDist, quiet] of [
        [48, 330, 0],
        [40, 360, 0],
        [34, 400, 0],
        [34, 400, 1],
      ]) {
        for (let attempt = 0; attempt < 150 && !spot; attempt++) {
          const angle = between(0, 6.28),
            dist = between(95, maxDist),
            x = houseX + Math.cos(angle) * dist,
            y = houseY + Math.sin(angle) * dist;
          if (
            x > 40 &&
            x < 960 &&
            y > 40 &&
            y < 610 &&
            free(x, y, room) &&
            okRoad(x, y, quiet) &&
            !crossesWater(originX + houseX, originY + houseY, originX + x, originY + y) &&
            !layout.lots.some(b => inRect(b, x, y, -10))
          )
            spot = [x, y];
        }
        if (spot) break;
      }
      spot = spot || place(40) || [200 + stationIndex * 180, 300];
      layout.stn.push(spot);
      obstacles.push([spot[0], spot[1], 45]);
    }
  };
  // a straight line broken into the stretches that are clear of roads, water, the pond, the woods, the house and buildings.
  // lineClear: a spot a fence or hedge may pass: on the patch, 14 px from
  // roads (and water), 12 px from the pond, outside the inner 92% of the
  // woods, 95 px from the house, 10 px from sheds, 6 px from lots, 32 px
  // from stations and 14 px from drives.
  /**
   * @param {number} x
   * @param {number} y
   */
  const lineClear = (x, y) =>
    x >= 0 &&
    x <= TW &&
    y >= 0 &&
    y <= TH &&
    !roadNear(originX + x, originY + y, 14) &&
    !(layout.pond && inEllipse(grow(layout.pond, 12), x, y)) &&
    !(
      layout.woods &&
      inEllipse(
        {
          cx: layout.woods.cx,
          cy: layout.woods.cy,
          rx: layout.woods.rx * 0.92,
          ry: layout.woods.ry * 0.92,
        },
        x,
        y,
      )
    ) &&
    Math.hypot(x - layout.house[0], y - layout.house[1]) > 95 &&
    layout.sheds.every(s => !inRect(s, x, y, 10)) &&
    layout.lots.every(b => !inRect(b, x, y, 6)) &&
    layout.stn.every(s => Math.hypot(x - s[0], y - s[1]) > 32) &&
    layout.drives.every(d => distToSegment(x, y, d[0], d[1]) > 14);
  // clearRuns: the stretches of the line a-b where `ok` holds, checked
  // every 10 px, as [start, end] pairs; stretches shorter than minLength
  // px are dropped
  /**
   * @param {Point} a
   * @param {Point} b
   * @param {(x: number, y: number) => boolean} [ok]
   * @param {number} [minLength]
   * @returns {[Point, Point][]}
   */
  const clearRuns = (a, b, ok = lineClear, minLength = 60) => {
    const dist = Math.hypot(b[0] - a[0], b[1] - a[1]),
      steps = Math.max(1, Math.ceil(dist / 10)),
      /** @type {[Point, Point][]} */
      runs = [];
    /** @type {[Point, Point] | null} */
    let current = null;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps,
        x = a[0] + (b[0] - a[0]) * t,
        y = a[1] + (b[1] - a[1]) * t;
      if (ok(x, y)) {
        if (!current)
          current = [
            [x, y],
            [x, y],
          ];
        current[1] = [x, y];
      } else if (current) {
        runs.push(current);
        current = null;
      }
    }
    if (current) runs.push(current);
    return runs.filter(r => Math.hypot(r[1][0] - r[0][0], r[1][1] - r[0][1]) >= minLength);
  };
  // the line a-b with a bend about every 60 px, each pushed up to
  // `jitter` px to either side
  /**
   * @param {Point} a
   * @param {Point} b
   * @param {number} jitter
   * @returns {Point[]}
   */
  const jaggedLine = (a, b, jitter) => {
    const dist = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
      pieces = Math.max(1, Math.round(dist / 60)),
      normalX = -(b[1] - a[1]) / dist,
      normalY = (b[0] - a[0]) / dist,
      /** @type {Point[]} */
      points = [a];
    for (let i = 1; i < pieces; i++) {
      const t = i / pieces,
        offset = between(-jitter, jitter);
      points.push([
        a[0] + (b[0] - a[0]) * t + normalX * offset,
        a[1] + (b[1] - a[1]) * t + normalY * offset,
      ]);
    }
    points.push(b);
    return points;
  };
  // adds a fence or wall of the given kind along the points
  /**
   * @param {Wall} points
   * @param {NonNullable<Wall['k']>} kind
   */
  const fence = (points, kind) => {
    points.k = kind;
    layout.walls.push(points);
  };
  // adds a tree if there is room (radius r, clear of crops, lots and
  // sheds); its obstacle radius is 14 px
  /**
   * @param {number} x
   * @param {number} y
   * @param {number} [r]
   */
  const addTree = (x, y, r = 16) => {
    if (
      x > 8 &&
      x < TW - 8 &&
      y > 8 &&
      y < TH - 8 &&
      free(x, y, r) &&
      !(layout.crop && inRect(layout.crop, x, y, 8)) &&
      !layout.lots.some(b => inRect(b, x, y, 8)) &&
      !layout.sheds.some(b => inRect(b, x, y, 12))
    ) {
      layout.trees.push([x, y]);
      obstacles.push([x, y, 14]);
      return true;
    }
    return false;
  };
  // adds a brush or rubble pile (radius 10 to 15 px) if there is room;
  // at most 8 per patch
  /**
   * @param {number} x
   * @param {number} y
   */
  const addPile = (x, y) => {
    if (
      layout.piles.length < 8 &&
      x > 15 &&
      x < TW - 15 &&
      y > 15 &&
      y < TH - 15 &&
      free(x, y, 14) &&
      !(layout.crop && inRect(layout.crop, x, y, 6)) &&
      !layout.lots.some(b => inRect(b, x, y, 6)) &&
      !layout.sheds.some(b => inRect(b, x, y, 8))
    ) {
      layout.piles.push([x, y, between(10, 15)]);
      obstacles.push([x, y, 14]);
      return true;
    }
    return false;
  };
  // up to `count` piles just outside the woods' edge (40 tries)
  /** @param {number} count */
  const woodsEdgePiles = count => {
    const woods = layout.woods;
    for (let attempt = 0, added = 0; attempt < 40 && added < count; attempt++) {
      const angle = between(0, 6.28);
      if (
        addPile(
          woods.cx + Math.cos(angle) * (woods.rx + 16),
          woods.cy + Math.sin(angle) * (woods.ry + 16),
        )
      )
        added++;
    }
  };
  // a random clear rectangle, minW to maxW by minH to maxH, or null
  /**
   * @param {number} minW
   * @param {number} maxW
   * @param {number} minH
   * @param {number} maxH
   * @param {number} [tries]
   */
  const randRect = (minW, maxW, minH, maxH, tries = 60) => {
    for (let attempt = 0; attempt < tries; attempt++) {
      const w = between(minW, maxW),
        h = between(minH, maxH),
        rect = { x: between(10, TW - w - 10), y: between(10, TH - h - 10), w, h };
      if (rectOK(rect, 6)) return rect;
    }
    return null;
  };
  // Up to `count` trees per stream (not ditches) on this patch: at every
  // third stream point, 40% of the time, a tree 26 to 40 px to one side.
  /** @param {number} count */
  const streamTrees = count => {
    for (const stream of STREAMS) {
      if (stream.ditch) continue;
      for (let k = 2, added = 0; k < stream.pts.length - 1 && added < count; k += 3) {
        const [x, y] = stream.pts[k],
          patchX = x - originX,
          patchY = y - originY;
        if (patchX < 0 || patchX > TW || patchY < 0 || patchY > TH || random() > 0.4) continue;
        const [prevX, prevY] = stream.pts[k - 1],
          stepLength = Math.hypot(x - prevX, y - prevY) || 1,
          side = random() < 0.5 ? 1 : -1,
          dist = between(26, 40);
        if (
          addTree(
            patchX - ((y - prevY) / stepLength) * side * dist,
            patchY + ((x - prevX) / stepLength) * side * dist,
          )
        )
          added++;
      }
    }
  };
  // the main road's direction through this patch, and which side of it has more room.
  // Returns horiz (the roads run mostly across: within about 45 degrees
  // of level) and mx, my (the roads' average position). Headings are
  // averaged as doubled angles so that a road and its reverse count the
  // same. With no road: a coin flip, and the patch's middle.
  const roadDir = () => {
    if (!roadPoints.length) return { horiz: random() < 0.5, mx: 500, my: 325 };
    let sumCos = 0,
      sumSin = 0,
      sumX = 0,
      sumY = 0;
    for (const point of roadPoints) {
      const doubledCos = Math.cos(2 * point.a),
        doubledSin = Math.sin(2 * point.a);
      sumCos += doubledCos;
      sumSin += doubledSin;
      sumX += point.x;
      sumY += point.y;
    }
    const heading = Math.atan2(sumSin, sumCos) / 2;
    return {
      horiz: Math.abs(Math.cos(heading)) > 0.7,
      mx: sumX / roadPoints.length,
      my: sumY / roadPoints.length,
    };
  };

  if (kind === 'farm') {
    // farmhouse set back from the road with a gravel drive; barn and maybe a shed around the farmyard; scraps behind the barn
    // house 125 to 175 px from the road
    setHouse(houseByRoad(125, 175));
    const [houseX, houseY] = layout.house;
    // the barn (90-120 x 60-78 px), 120 to 190 px from the house, on the
    // same side of roads and water (80 tries)
    let barn = null;
    for (let attempt = 0; attempt < 80 && !barn; attempt++) {
      const angle = between(0, 6.28),
        dist = between(120, 190),
        barnW = between(90, 120),
        barnH = between(60, 78),
        x = houseX + Math.cos(angle) * dist,
        y = houseY + Math.sin(angle) * dist,
        rect = { x: x - barnW / 2, y: y - barnH / 2, w: barnW, h: barnH };
      if (
        x > 70 &&
        x < 930 &&
        y > 60 &&
        y < 590 &&
        free(x, y, Math.max(barnW, barnH) / 2 + 4) &&
        !crossesRoad(originX + houseX, originY + houseY, originX + x, originY + y) &&
        !crossesWater(originX + houseX, originY + houseY, originX + x, originY + y)
      ) {
        barn = rect;
        layout.sheds.push({ ...rect, k: 'barn' });
        obstacles.push([x, y, Math.max(barnW, barnH) / 2 + 6]);
      }
    }
    // the farmyard's middle: the barn's center, or 90 px below the house
    const yardCenter = barn ? [barn.x + barn.w / 2, barn.y + barn.h / 2] : [houseX, houseY + 90];
    // a shed (48-62 x 34-44 px) 80 to 130 px from it, 55% of the time
    if (random() < 0.55)
      for (let attempt = 0; attempt < 50; attempt++) {
        const angle = between(0, 6.28),
          dist = between(80, 130),
          x = yardCenter[0] + Math.cos(angle) * dist,
          y = yardCenter[1] + Math.sin(angle) * dist,
          w = between(48, 62),
          h = between(34, 44);
        if (
          x > 40 &&
          x < 960 &&
          y > 40 &&
          y < 610 &&
          free(x, y, 36) &&
          !crossesRoad(originX + houseX, originY + houseY, originX + x, originY + y)
        ) {
          layout.sheds.push({ x: x - w / 2, y: y - h / 2, w, h, k: 'shed' });
          obstacles.push([x, y, 36]);
          break;
        }
      }
    // the scrap pile behind the barn, seen from the house: 28 to 60 px
    // past its edge, within 0.6 rad (34 degrees) of straight behind
    {
      const awayX = yardCenter[0] - houseX,
        awayY = yardCenter[1] - houseY,
        awayLength = Math.hypot(awayX, awayY) || 1;
      for (let attempt = 0; attempt < 40 && !layout.dump; attempt++) {
        const dist = (barn ? Math.max(barn.w, barn.h) / 2 : 0) + between(28, 60),
          angle = between(-0.6, 0.6),
          rotCos = Math.cos(angle),
          rotSin = Math.sin(angle),
          x = yardCenter[0] + ((awayX * rotCos - awayY * rotSin) / awayLength) * dist,
          y = yardCenter[1] + ((awayX * rotSin + awayY * rotCos) / awayLength) * dist;
        if (x > 20 && x < 980 && y > 20 && y < 630 && free(x, y, 20)) layout.dump = [x, y];
      }
      layout.dump = layout.dump || place(20) || [houseX, houseY + 90];
      obstacles.push([layout.dump[0], layout.dump[1], 25]);
    }
    // farm pond in a hollow; woodlot on the far, rough ground (very high or very low, toward the edge of the patch).
    // Pond 65% of the time, 45-90 by 30-60 px half-widths, lowest ground
    // preferred. Woods 130-210 by 85-145 px half-widths, scored by
    // distance from the house (full marks at 450 px), nearness to the
    // edge (x0.6) and how far its middle's height is from 0.5 (x1.5).
    if (random() < 0.65) placePond(45, 90, 30, 60, (x, y) => -heightHere(x, y) * 3);
    placeWoods(
      130,
      210,
      85,
      145,
      e =>
        Math.min(1, Math.hypot(e.cx - houseX, e.cy - houseY) / 450) +
        0.6 * edgeNess(clamp(e.cx, 0, TW), clamp(e.cy, 0, TH)) +
        1.5 * Math.abs(heightHere(clamp(e.cx, 0, TW), clamp(e.cy, 0, TH)) - 0.5),
    );
    stations();
    // fields on a rough grid: hay meadows, pasture and maybe a grain field, divided by stone walls and hedgerows.
    // The grid is 3 columns (lines at x 280-420 and 580-720) by 2 rows
    // (line at y 250-400). Each cell, inset 16 px, gets the largest clear
    // field of ten shapes (the whole cell, halves, 60% pieces, the middle
    // 70%), at least 120 x 90 px.
    const gridX = [0, between(280, 420), between(580, 720), TW],
      gridY = [0, between(250, 400), TH],
      fields = [];
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 2; j++) {
        const cell = {
          x: gridX[i] + 16,
          y: gridY[j] + 16,
          w: gridX[i + 1] - gridX[i] - 32,
          h: gridY[j + 1] - gridY[j] - 32,
        };
        const shapes = [
          cell,
          { ...cell, w: cell.w / 2 },
          { ...cell, x: cell.x + cell.w / 2, w: cell.w / 2 },
          { ...cell, h: cell.h / 2 },
          { ...cell, y: cell.y + cell.h / 2, h: cell.h / 2 },
          {
            x: cell.x + cell.w * 0.15,
            y: cell.y + cell.h * 0.15,
            w: cell.w * 0.7,
            h: cell.h * 0.7,
          },
          { ...cell, w: cell.w * 0.6 },
          { ...cell, x: cell.x + cell.w * 0.4, w: cell.w * 0.6 },
          { ...cell, h: cell.h * 0.6 },
          { ...cell, y: cell.y + cell.h * 0.4, h: cell.h * 0.6 },
        ];
        let best = null;
        for (const shape of shapes)
          if (
            shape.w >= 120 &&
            shape.h >= 90 &&
            (!best || shape.w * shape.h > best.w * best.h) &&
            rectOK(shape, 6)
          )
            best = shape;
        if (best) fields.push(best);
      }
    // 60% of farms grow a crop in the field (at least 150 x 100 px) with
    // the best area x (1.2 - how far its height is from 0.5); of the
    // rest, 60% are hay meadow and 40% pasture
    let cropIndex = -1;
    if (random() < 0.6) {
      let bestScore = 0;
      fields.forEach((field, i) => {
        const fieldScore =
          field.w *
          field.h *
          (1.2 - Math.abs(heightHere(field.x + field.w / 2, field.y + field.h / 2) - 0.5));
        if (field.w >= 150 && field.h >= 100 && fieldScore > bestScore) {
          bestScore = fieldScore;
          cropIndex = i;
        }
      });
    }
    fields.forEach((field, i) => {
      if (i === cropIndex) layout.crop = { ...field, ang: field.w > field.h ? 0 : 1 };
      else if (random() < 0.6) layout.meadows.push({ rect: true, ...field });
      else layout.lawns.push({ ...field, k: 'pasture' });
    });
    // along the 7 grid lines: nothing 22% of the time, a stone wall 43%,
    // a hedgerow 35%, on the clear stretches only
    /** @type {[Point, Point][]} */
    const gridLines = [
      [
        [gridX[1], 0],
        [gridX[1], gridY[1]],
      ],
      [
        [gridX[1], gridY[1]],
        [gridX[1], TH],
      ],
      [
        [gridX[2], 0],
        [gridX[2], gridY[1]],
      ],
      [
        [gridX[2], gridY[1]],
        [gridX[2], TH],
      ],
      [
        [0, gridY[1]],
        [gridX[1], gridY[1]],
      ],
      [
        [gridX[1], gridY[1]],
        [gridX[2], gridY[1]],
      ],
      [
        [gridX[2], gridY[1]],
        [TW, gridY[1]],
      ],
    ];
    for (const [a, b] of gridLines) {
      const roll = random();
      if (roll < 0.22) continue;
      for (const run of clearRuns(a, b)) {
        const points = jaggedLine(run[0], run[1], roll < 0.65 ? 2 : 4);
        if (roll < 0.65) fence(points, 'stone');
        else layout.hedges.push(points);
      }
    }
    // a stone wall along the road frontage.
    // 45% of farms with a road; each side of the road 60% of the time; 22
    // px beyond the road's edge, broken wherever the line is not clear or
    // the road points jump (another road, or a gap over 25 px). Pieces of
    // fewer than 4 points are dropped; every third point is kept.
    if (roadPoints.length && random() < 0.45)
      for (const side of [1, -1]) {
        if (random() < 0.4) continue;
        /** @type {Point[]} */
        let current = [];
        const flush = () => {
          if (current.length >= 4)
            fence(
              current.filter((_, i) => i % 3 === 0 || i === current.length - 1),
              'stone',
            );
          current = [];
        };
        let last = null;
        for (const point of roadPoints) {
          if (last && (point.ri !== last.ri || point.s - last.s > 25)) flush();
          last = point;
          const [x, y] = besideRoad(point, side, roadWidth(point) / 2 + 22);
          if (lineClear(x, y)) current.push([x, y]);
          else flush();
        }
        flush();
      }
    // trees: up to 4 around the house (95 to 150 px out), on 30% of wall
    // bends and 20% of hedge bends, along streams (5 each), and in 40% of
    // meadows and pastures
    for (let attempt = 0; attempt < 40 && layout.trees.length < 4; attempt++) {
      const angle = between(0, 6.28),
        dist = between(95, 150);
      addTree(houseX + Math.cos(angle) * dist, houseY + Math.sin(angle) * dist);
    }
    for (const wall of layout.walls)
      for (let i = 1; i < wall.length - 1; i++) if (random() < 0.3) addTree(wall[i][0], wall[i][1]);
    for (const hedge of layout.hedges)
      for (let i = 1; i < hedge.length - 1; i++)
        if (random() < 0.2) addTree(hedge[i][0], hedge[i][1]);
    streamTrees(5);
    for (const field of [...layout.meadows, ...layout.lawns])
      if (random() < 0.4)
        addTree(field.x + field.w * between(0.25, 0.75), field.y + field.h * between(0.25, 0.75));
    // brush piles: 2 or 3 at the woods' edge, one at an end of half the
    // walls and hedges, and at least 3 by grid corners
    woodsEdgePiles(2 + Math.floor(between(0, 2)));
    for (const line of [...layout.walls, ...layout.hedges])
      if (random() < 0.5) {
        const end = line[random() < 0.5 ? 0 : line.length - 1];
        addPile(end[0] + between(-18, 18), end[1] + between(-18, 18));
      }
    for (let attempt = 0; attempt < 30 && layout.piles.length < 3; attempt++)
      addPile(gridX[1 + Math.floor(between(0, 2))] + between(-30, 30), gridY[1] + between(-30, 30));
  } else if (kind === 'suburb') {
    // caretaker's house on the street; neighbors' houses either side, each with a driveway, a back lawn and a back fence
    // the caretaker's house 125 to 150 px from the street, near the
    // patch's middle (within 260 px) if it can be
    setHouse(houseByRoad(125, 150, 260));
    const [houseX, houseY] = layout.house;
    // Neighbors' houses along both sides of each road, one every 125 to
    // 150 px of road (12% of spots left empty), set back 62 to 74 px
    // past the road's edge; 60-106 by 48-70 px, the first side along the
    // road, or a little less where another building is close.
    const lots = [];
    // A house of w by h px around (x, y), made narrower or less deep where it
    // would come within HOUSE_GAP px of the caretaker's house or a neighbor's.
    const HOUSE_GAP = 12,
      SMALLEST_SIDE = 44;
    /** @type {(x: number, y: number, w: number, h: number) => Box} */
    const roomFor = (x, y, w, h) => {
      for (const other of [caretakersBox(layout), ...layout.sheds]) {
        // how wide and how deep the house may be to stay clear on that side
        const widest = 2 * (Math.abs(other.x + other.w / 2 - x) - other.w / 2 - HOUSE_GAP),
          deepest = 2 * (Math.abs(other.y + other.h / 2 - y) - other.h / 2 - HOUSE_GAP);
        if (w <= widest || h <= deepest) continue;
        if (w - widest < h - deepest) w = Math.max(SMALLEST_SIDE, widest);
        else h = Math.max(SMALLEST_SIDE, deepest);
      }
      return { x: x - w / 2, y: y - h / 2, w, h };
    };
    /** @type {Record<number, RoadPoint[]>} */
    const pointsByRoad = {};
    for (const point of roadPoints)
      (pointsByRoad[point.ri] = pointsByRoad[point.ri] || []).push(point);
    for (const roadIndex in pointsByRoad) {
      const points = pointsByRoad[roadIndex];
      for (const side of [1, -1]) {
        let lastAlong = -1e9,
          gap = between(125, 150);
        for (const point of points) {
          if (point.s - lastAlong < gap) continue;
          const horiz = Math.abs(Math.cos(point.a)) > 0.7,
            setback = roadWidth(point) / 2 + between(62, 74),
            [x, y] = besideRoad(point, side, setback),
            w = horiz ? between(60, 106) : between(48, 70),
            h = horiz ? between(48, 70) : between(60, 106),
            rect = roomFor(x, y, w, h);
          if (
            rect.x < 8 ||
            rect.y < 8 ||
            rect.x + rect.w > TW - 8 ||
            rect.y + rect.h > TH - 8 ||
            !free(x, y, 44) ||
            random() < 0.12
          )
            continue;
          lastAlong = point.s;
          gap = between(125, 150);
          layout.sheds.push({ ...rect, k: 'house', col: Math.floor(between(0, 8)) });
          obstacles.push([x, y, 52]);
          lots.push({ p: point, side, sb: setback, x, y });
          drive(x, y, point);
        }
      }
    }
    // Each neighbor's back yard, 150 to 185 px deep: a lawn 110 px wide
    // (if not on road or water); a back fence (75%) or hedge, 128 px long;
    // a side fence or hedge 60% of the time; a garden shed 25% of the
    // time.
    /** @param {RoadPoint} point */
    const alongRoad = point => [Math.cos(point.a), Math.sin(point.a)];
    for (const lot of lots) {
      const { p: point, side, sb: setback } = lot,
        depth = between(150, 185),
        [backX, backY] = besideRoad(point, side, setback + depth),
        [alongX, alongY] = alongRoad(point);
      const lawnCenter = besideRoad(point, side, setback + depth / 2 + 22),
        horiz = Math.abs(alongX) > 0.7,
        lawnW = horiz ? 110 : depth - 60,
        lawnH = horiz ? depth - 60 : 110,
        /** @type {Box & { k: 'lawn' }} */
        lawn = {
          x: lawnCenter[0] - lawnW / 2,
          y: lawnCenter[1] - lawnH / 2,
          w: lawnW,
          h: lawnH,
          k: 'lawn',
        };
      if (!roadOrWater(lawnCenter[0], lawnCenter[1])) layout.lawns.push(lawn);
      // a yard fence may also run where only the house, roads and sheds
      // are in the way
      /** @type {(x: number, y: number) => boolean} */
      const ok = (x, y) =>
        lineClear(x, y) ||
        (Math.hypot(x - layout.house[0], y - layout.house[1]) > 95 &&
          x >= 0 &&
          x <= TW &&
          y >= 0 &&
          y <= TH &&
          !roadNear(originX + x, originY + y, 14) &&
          layout.sheds.every(s => !inRect(s, x, y, 8)));
      const use = random() < 0.75 ? 'fence' : 'hedge';
      for (const run of clearRuns(
        [backX - alongX * 64, backY - alongY * 64],
        [backX + alongX * 64, backY + alongY * 64],
        ok,
        40,
      )) {
        if (use === 'fence') fence([run[0], run[1]], 'fence');
        else layout.hedges.push([run[0], run[1]]);
      }
      if (random() < 0.6) {
        const [startX, startY] = besideRoad(point, side, setback + 40),
          [endX, endY] = besideRoad(point, side, setback + depth);
        for (const run of clearRuns(
          [startX + alongX * 62, startY + alongY * 62],
          [endX + alongX * 62, endY + alongY * 62],
          ok,
          40,
        )) {
          if (use === 'fence') fence([run[0], run[1]], 'fence');
          else layout.hedges.push([run[0], run[1]]);
        }
      }
      if (random() < 0.25) {
        const [shedX, shedY] = besideRoad(point, side, setback + depth * 0.75),
          w = between(34, 44),
          h = between(26, 32);
        if (free(shedX, shedY, 24)) {
          layout.sheds.push({ x: shedX - w / 2, y: shedY - h / 2, w, h, k: 'shed' });
          obstacles.push([shedX, shedY, 26]);
        }
      }
    }
    // a strip of woods behind the back row of houses, on the side of the street with more room.
    // A long ellipse along the street (half-widths 320-480 by 70-105 px
    // for a street running across), 260 px from the roads' average
    // position, moved out 25 px a try (14 tries) until clear; it may hang
    // 25% (along) or 35% (across) off the patch. Failing that, ordinary
    // woods near the edge.
    const roads = roadDir();
    {
      let done = false;
      for (let attempt = 0; attempt < 14 && !done; attempt++) {
        const farther = attempt * 25,
          // cx and cy are filled in just below
          e = /** @type {Ellipse} */ (
            roads.horiz
              ? { rx: between(320, 480), ry: between(70, 105) }
              : { rx: between(70, 105), ry: between(240, 330) }
          );
        if (roads.horiz) {
          e.cx = between(300, 700);
          e.cy = roads.my < 325 ? roads.my + 260 + farther : roads.my - 260 - farther;
        } else {
          e.cy = between(220, 430);
          e.cx = roads.mx < 500 ? roads.mx + 260 + farther : roads.mx - 260 - farther;
        }
        if (
          e.cx - e.rx < -e.rx * 0.25 ||
          e.cx + e.rx > TW + e.rx * 0.25 ||
          e.cy - e.ry < -e.ry * 0.35 ||
          e.cy + e.ry > TH + e.ry * 0.35
        )
          break;
        if (
          !obstacles.some(o => inEllipse(grow(e, o[2] + 6), o[0], o[1])) &&
          !layout.sheds.some(b =>
            inEllipse(grow(e, 6), clamp(e.cx, b.x, b.x + b.w), clamp(e.cy, b.y, b.y + b.h)),
          )
        ) {
          layout.woods = e;
          obstacles.push([e.cx, e.cy, Math.min(e.rx, e.ry) * 0.9 + 20]);
          done = true;
        }
      }
      if (!done)
        placeWoods(110, 200, 70, 120, e => edgeNess(clamp(e.cx, 0, TW), clamp(e.cy, 0, TH)));
    }
    // a pond half the time (40-75 by 28-50 px), low and away from roads
    if (random() < 0.5)
      placePond(
        40,
        75,
        28,
        50,
        (x, y) =>
          -2 * heightHere(x, y) -
          Math.min(...roadPoints.map(p => Math.hypot(p.x - x, p.y - y)), 400) / 300,
      );
    stations();
    // vacant lots gone to meadow: one 65% of the time, a second 30%
    {
      const rect = random() < 0.65 && randRect(150, 230, 110, 170);
      if (rect) layout.meadows.push({ rect: true, ...rect });
    }
    {
      const rect = random() < 0.3 && randRect(120, 180, 90, 140);
      if (rect) layout.meadows.push({ rect: true, ...rect });
    }
    // street trees every 80 px of road, each side half the time, 16 px
    // past the road's edge, clear of obstacles by 12 px and drives by 18;
    // and a tree in 40% of back lawns
    for (const point of roadPoints)
      if (Math.round(point.s / 20) % 4 === 0)
        for (const side of [1, -1]) {
          if (random() > 0.5) continue;
          const [x, y] = besideRoad(point, side, roadWidth(point) / 2 + 16);
          if (
            x > 8 &&
            x < TW - 8 &&
            y > 8 &&
            y < TH - 8 &&
            !roadOrWater(x, y) &&
            obstacles.every(o => Math.hypot(x - o[0], y - o[1]) > o[2] + 12) &&
            layout.drives.every(d => distToSegment(x, y, d[0], d[1]) > 18)
          ) {
            layout.trees.push([x, y]);
            obstacles.push([x, y, 14]);
          }
        }
    for (const lawn of layout.lawns)
      if (random() < 0.4)
        addTree(lawn.x + lawn.w * between(0.2, 0.8), lawn.y + lawn.h * between(0.2, 0.8));
    // the trash cans 84 to 100 px to one side of the house; 2 to 4 brush
    // piles by the woods; up to 3 trees per stream
    for (let attempt = 0; attempt < 30 && !layout.dump; attempt++) {
      const x = houseX + (random() < 0.5 ? -1 : 1) * between(84, 100),
        y = houseY + between(-20, 30);
      if (free(x, y, 18)) layout.dump = [x, y];
    }
    layout.dump = layout.dump || place(20) || [houseX, houseY + 90];
    obstacles.push([layout.dump[0], layout.dump[1], 25]);
    woodsEdgePiles(2 + Math.floor(between(0, 3)));
    streamTrees(3);
  } else if (kind === 'city') {
    // old city: the caretaker's apartment building on a street; a small park or mosque garden; a market square with food stalls;
    // cafés whose back doors give out scraps; little cat houses that residents put out along the streets; buildings packed in everywhere else
    layout.scraps = [];
    layout.blocks = [];
    // the apartment building 105 to 140 px from the street; the park
    // (80-130 by 60-100 px half-widths), near the patch's middle
    setHouse(houseByRoad(105, 140));
    const [houseX, houseY] = layout.house;
    placeWoods(
      80,
      130,
      60,
      100,
      e => 1 - Math.hypot(clamp(e.cx, 0, TW) - 500, clamp(e.cy, 0, TH) - 325) / 600,
    );
    // a curbside spot `dist` px past a road's edge, if clear (of road,
    // water, the park, and obstacles by 10 px), else null
    /**
     * @param {RoadPoint} point
     * @param {number} side
     * @param {number} dist
     * @returns {Point | null}
     */
    const curb = (point, side, dist) => {
      const [x, y] = besideRoad(point, side, roadWidth(point) / 2 + dist);
      return x > 12 &&
        x < TW - 12 &&
        y > 12 &&
        y < TH - 12 &&
        !roadOrWater(x, y) &&
        !(layout.woods && inEllipse(grow(layout.woods, 6), x, y)) &&
        obstacles.every(o => Math.hypot(x - o[0], y - o[1]) > o[2] + 10)
        ? [x, y]
        : null;
    };
    // The market square (130-190 by 90-130 px) on a street away from
    // the patch edges, with 4 stall spots along its street side (the 1st
    // and 3rd always, the others half the time). 120 tries.
    for (let attempt = 0; attempt < 120 && !layout.lots.length; attempt++) {
      const point = pickRoadPoint(q => q.x > 120 && q.x < 880 && q.y > 100 && q.y < 550);
      if (!point) break;
      const side = random() < 0.5 ? 1 : -1,
        horiz = Math.abs(Math.cos(point.a)) > 0.7,
        w = between(130, 190),
        h = between(90, 130),
        depth = horiz ? h : w;
      const [centerX, centerY] = besideRoad(point, side, roadWidth(point) / 2 + 10 + depth / 2),
        /** @type {Box & { k: 'square' }} */
        square = { x: centerX - w / 2, y: centerY - h / 2, w, h, k: 'square' };
      if (!rectOK(square, 3)) continue;
      layout.lots.push(square);
      for (let k = 0; k < 4; k++) {
        const t = (k + 0.5) / 4,
          stallX = horiz
            ? square.x + square.w * t
            : centerX < point.x
              ? square.x + square.w - 14
              : square.x + 14,
          stallY = horiz
            ? centerY < point.y
              ? square.y + square.h - 14
              : square.y + 14
            : square.y + square.h * t;
        if (k % 2 === 0 || random() < 0.5) layout.scraps.push([stallX, stallY, 'stall']);
      }
    }
    // 3 cafés at the curb, 120 px from other scrap spots (80 tries)
    for (let attempt = 0, added = 0; attempt < 80 && added < 3; attempt++) {
      const point = pickRoadPoint(() => true);
      if (!point) break;
      const spot = curb(point, random() < 0.5 ? 1 : -1, 16);
      if (spot && layout.scraps.every(q => Math.hypot(q[0] - spot[0], q[1] - spot[1]) > 120)) {
        layout.scraps.push([spot[0], spot[1], 'cafe']);
        obstacles.push([spot[0], spot[1], 18]);
        added++;
      }
    }
    // 3 to 5 cat houses (22 x 16 px) at the curb, 110 px apart
    for (
      let attempt = 0, added = 0, wanted = 3 + Math.floor(between(0, 3));
      attempt < 120 && added < wanted;
      attempt++
    ) {
      const point = pickRoadPoint(() => true);
      if (!point) break;
      const spot = curb(point, random() < 0.5 ? 1 : -1, 14);
      if (
        spot &&
        layout.sheds.every(q => Math.hypot(q.x + 11 - spot[0], q.y + 8 - spot[1]) > 110)
      ) {
        layout.sheds.push({ x: spot[0] - 11, y: spot[1] - 8, w: 22, h: 16, k: 'cathouse' });
        obstacles.push([spot[0], spot[1], 16]);
        added++;
      }
    }
    // 4 to 6 residents' food bowls at the curb, 90 px from other scrap spots
    for (
      let attempt = 0, added = 0, wanted = 4 + Math.floor(between(0, 3));
      attempt < 150 && added < wanted;
      attempt++
    ) {
      const point = pickRoadPoint(() => true);
      if (!point) break;
      const spot = curb(point, random() < 0.5 ? 1 : -1, 10);
      if (spot && layout.scraps.every(q => Math.hypot(q[0] - spot[0], q[1] - spot[1]) > 90)) {
        layout.scraps.push([spot[0], spot[1], 'bowl']);
        obstacles.push([spot[0], spot[1], 12]);
        added++;
      }
    }
    // the scrap pile is the first scrap spot (else a free spot)
    layout.dump = layout.scraps.length
      ? /** @type {Point} */ (/** @type {any} */ (layout.scraps[0].slice(0, 2)))
      : place(20) || [houseX, houseY + 90];
    obstacles.push([layout.dump[0], layout.dump[1], 20]);
    stations();
    // street trees: at every 100 px of road, 30% of the time, at the curb
    for (const point of roadPoints)
      if (Math.round(point.s / 20) % 5 === 0 && random() < 0.3) {
        const spot = curb(point, random() < 0.5 ? 1 : -1, 12);
        if (spot) {
          layout.trees.push(spot);
          obstacles.push([spot[0], spot[1], 14]);
        }
      }
    // up to 9 trees in the park, 30 px apart, between 39% and 89% of the
    // way out from its middle
    {
      const park = layout.woods;
      for (let attempt = 0, added = 0; attempt < 60 && added < 9; attempt++) {
        const angle = between(0, 6.28),
          radiusShare = Math.sqrt(between(0.15, 0.8)),
          x = park.cx + Math.cos(angle) * park.rx * radiusShare,
          y = park.cy + Math.sin(angle) * park.ry * radiusShare;
        if (
          x > 8 &&
          x < TW - 8 &&
          y > 8 &&
          y < TH - 8 &&
          layout.trees.every(t => Math.hypot(t[0] - x, t[1] - y) > 30)
        ) {
          layout.trees.push([x, y]);
          added++;
        }
      }
    }
    // A building fits if it is on the patch, clear of roads, water and
    // the park (checked on a grid of at most 12 px), off the caretaker's
    // building (152 x 100 px), `gap` px (default 7) from the square and
    // other buildings, and clear of sheds' centers by 16 px, stations by
    // 34, scrap spots by 18 and trees by 12.
    const homeRect = { x: houseX - 76, y: houseY - 50, w: 152, h: 100 },
      /** @type {(q: Box & { gap?: number }) => boolean} */
      blockOK = q => {
        if (q.x < 2 || q.y < 2 || q.x + q.w > TW - 2 || q.y + q.h > TH - 2) return false;
        for (let y = q.y - 3; y <= q.y + q.h + 3; y += Math.min(12, q.h / 3))
          for (let x = q.x - 3; x <= q.x + q.w + 3; x += Math.min(12, q.w / 3))
            if (roadOrWater(x, y) || inEllipse(grow(layout.woods, 6), x, y)) return false;
        const gap = q.gap ?? 7;
        if (
          overlaps(q, homeRect) ||
          [...layout.lots, ...layout.blocks].some(b =>
            overlaps({ x: q.x - gap, y: q.y - gap, w: q.w + 2 * gap, h: q.h + 2 * gap }, b),
          )
        )
          return false;
        // distance from a point to the building
        /** @type {(x: number, y: number) => number} */
        const dRect = (x, y) =>
          Math.hypot(x - clamp(x, q.x, q.x + q.w), y - clamp(y, q.y, q.y + q.h));
        return (
          layout.sheds.every(b => dRect(b.x + b.w / 2, b.y + b.h / 2) > 16) &&
          layout.stn.every(s => dRect(s[0], s[1]) > 34) &&
          layout.scraps.every(s => dRect(s[0], s[1]) > 18) &&
          layout.trees.every(t => dRect(t[0], t[1]) > 12)
        );
      };
    // row buildings shoulder to shoulder along every street front, then smaller buildings filling in behind, leaving courtyards.
    // Fronts are 38 to 78 px wide and 55 to 105 px deep, 13 px back from
    // the road's edge, 2 px apart; where one does not fit, try again 10 px
    // on. Then up to 7,000 random buildings (32-95 by 30-80 px, 5 px
    // apart), until there are 240.
    /** @type {Record<number, RoadPoint[]>} */
    const pointsByRoad = {};
    for (const point of roadPoints)
      (pointsByRoad[point.ri] = pointsByRoad[point.ri] || []).push(point);
    for (const roadIndex in pointsByRoad)
      for (const side of [1, -1]) {
        let nextAlong = -1e9;
        for (const point of pointsByRoad[roadIndex]) {
          if (point.s < nextAlong) continue;
          const horiz = Math.abs(Math.cos(point.a)) > 0.7,
            frontWidth = between(38, 78),
            depth = between(55, 105),
            edge = roadWidth(point) / 2 + 13;
          // c and gap are filled in just below
          const q = /** @type {Block} */ (
            horiz
              ? {
                  x: point.x - frontWidth / 2,
                  y: side * Math.cos(point.a) > 0 ? point.y + edge : point.y - edge - depth,
                  w: frontWidth,
                  h: depth,
                }
              : {
                  x: side * -Math.sin(point.a) > 0 ? point.x + edge : point.x - edge - depth,
                  y: point.y - frontWidth / 2,
                  w: depth,
                  h: frontWidth,
                }
          );
          q.c = Math.floor(between(0, 6));
          q.gap = 2;
          if (blockOK(q)) {
            delete q.gap;
            layout.blocks.push(q);
            nextAlong = point.s + frontWidth + 2;
          } else nextAlong = point.s + 10;
        }
      }
    for (let attempt = 0; attempt < 7000 && layout.blocks.length < 240; attempt++) {
      const w = between(32, 95),
        h = between(30, 80),
        /** @type {Block} */
        q = {
          x: between(0, TW - w),
          y: between(0, TH - h),
          w,
          h,
          c: Math.floor(between(0, 6)),
          gap: 5,
        };
      if (blockOK(q)) {
        delete q.gap;
        layout.blocks.push(q);
      }
    }
  } else {
    // industrial: an office by the access road; warehouses set back behind their parking lots; chain-link fences and pallets out back
    // the office 125 to 155 px from the access road
    setHouse(houseByRoad(125, 155));
    const [houseX, houseY] = layout.house;
    // Warehouses: 2, or 3 40% of the time (160 tries). Each is 170-240
    // px along the road by 100-135 px deep, 70 to 110 px back from the
    // road's edge. The parking lot fills the gap to the road (shrunk 8 px
    // at a time, up to 12 times, until clear); with no room, a drive.
    const warehouses = [],
      wanted = 2 + /** @type {any} */ (random() < 0.4);
    for (let attempt = 0; attempt < 160 && warehouses.length < wanted; attempt++) {
      const point = pickRoadPoint(q => q.x > 90 && q.x < 910 && q.y > 70 && q.y < 580);
      if (!point) break;
      const side = random() < 0.5 ? 1 : -1,
        horiz = Math.abs(Math.cos(point.a)) > 0.7,
        alongSize = between(170, 240),
        depth = between(100, 135),
        w = horiz ? alongSize : depth,
        h = horiz ? depth : alongSize;
      const [centerX, centerY] = besideRoad(
          point,
          side,
          roadWidth(point) / 2 + between(70, 110) + depth / 2,
        ),
        q = { x: centerX - w / 2, y: centerY - h / 2, w, h };
      if (!rectOK(q, 10)) continue;
      let lot = null;
      if (horiz) {
        const top = point.y < centerY;
        let y0 = top ? point.y + roadWidth(point) / 2 + 12 : q.y + q.h + 4,
          y1 = top ? q.y - 4 : point.y - roadWidth(point) / 2 - 12;
        for (let k = 0; k < 12 && y1 - y0 > 30; k++) {
          const trial = { x: q.x, y: y0, w: q.w, h: y1 - y0 };
          if (rectOK(trial, 2)) {
            lot = trial;
            break;
          }
          if (top) y0 += 8;
          else y1 -= 8;
        }
      } else {
        const left = point.x < centerX;
        let x0 = left ? point.x + roadWidth(point) / 2 + 12 : q.x + q.w + 4,
          x1 = left ? q.x - 4 : point.x - roadWidth(point) / 2 - 12;
        for (let k = 0; k < 12 && x1 - x0 > 30; k++) {
          const trial = { x: x0, y: q.y, w: x1 - x0, h: q.h };
          if (rectOK(trial, 2)) {
            lot = trial;
            break;
          }
          if (left) x0 += 8;
          else x1 -= 8;
        }
      }
      layout.sheds.push({ ...q, k: 'wh' });
      obstacles.push([centerX, centerY, Math.min(w, h) * 0.5 + 4]);
      if (lot) layout.lots.push(lot);
      else
        layout.drives.push([
          [centerX, centerY],
          [point.x, point.y],
        ]);
      warehouses.push({ q, p: point, side, cx: centerX, cy: centerY, horiz });
    }
    // Behind each warehouse: 2 pallet piles 26 px out (at 30% either side
    // of its middle); the first that fits gets the dumpster, 30 px out;
    // and 70% get a chain-link fence 48 px out, 60 px longer than the
    // building's back.
    for (const warehouse of warehouses) {
      const { q, side, horiz, p: point } = warehouse,
        farPoint = besideRoad(point, side, 1e3),
        dx = Math.sign(farPoint[0] - point.x),
        dy = Math.sign(farPoint[1] - point.y);
      const backCenter = horiz
          ? [q.x + q.w / 2, dy > 0 ? q.y + q.h : q.y]
          : [dx > 0 ? q.x + q.w : q.x, q.y + q.h / 2],
        along = horiz ? [1, 0] : [0, 1],
        outward = horiz ? [0, dy || 1] : [dx || 1, 0];
      for (const share of [-0.3, 0.3])
        addPile(
          backCenter[0] + along[0] * share * (horiz ? q.w : q.h) + outward[0] * 26,
          backCenter[1] + along[1] * share * (horiz ? q.w : q.h) + outward[1] * 26,
        );
      if (!layout.dump) {
        const x = backCenter[0] + outward[0] * 30 + along[0] * between(-40, 40),
          y = backCenter[1] + outward[1] * 30 + along[1] * between(-40, 40);
        if (free(x, y, 18)) layout.dump = [x, y];
      }
      if (random() < 0.7) {
        const fenceCenter = [backCenter[0] + outward[0] * 48, backCenter[1] + outward[1] * 48],
          half = (horiz ? q.w : q.h) / 2 + 30,
          /** @type {(x: number, y: number) => boolean} */
          ok = (x, y) =>
            lineClear(x, y) ||
            (x >= 0 &&
              x <= TW &&
              y >= 0 &&
              y <= TH &&
              !roadNear(originX + x, originY + y, 14) &&
              layout.sheds.every(s => !inRect(s, x, y, 6)));
        for (const run of clearRuns(
          [fenceCenter[0] - along[0] * half, fenceCenter[1] - along[1] * half],
          [fenceCenter[0] + along[0] * half, fenceCenter[1] + along[1] * half],
          ok,
          50,
        ))
          fence([run[0], run[1]], 'chain');
      }
    }
    layout.dump = layout.dump || place(20) || [houseX, houseY + 90];
    obstacles.push([layout.dump[0], layout.dump[1], 25]);
    // a drainage ditch behind the buildings, running with the road.
    // Half of industrial patches. Of 8 lines parallel to the roads, 230 to
    // 330 px to either side, the longest clear stretch (at least 200 px).
    // The ditch is 7 px wide in the water grid, with a crossing (a 10 px
    // gap) at every second bend.
    if (random() < 0.5) {
      const roads = roadDir();
      let best = null;
      for (let attempt = 0; attempt < 8; attempt++) {
        const offset = between(230, 330) * (random() < 0.5 ? 1 : -1),
          /** @type {Point} */
          a = roads.horiz ? [0, roads.my + offset] : [roads.mx + offset, 0],
          /** @type {Point} */
          b = roads.horiz
            ? [TW, roads.my + offset + between(-60, 60)]
            : [roads.mx + offset + between(-60, 60), TH];
        for (const run of clearRuns(a, b, lineClear, 200)) {
          const runLength = Math.hypot(run[1][0] - run[0][0], run[1][1] - run[0][1]);
          if (!best || runLength > best.l) best = { r: run, l: runLength };
        }
      }
      if (best) {
        /** @type {Point[]} */
        const points = jaggedLine(best.r[0], best.r[1], 5).map(([x, y]) => [
          x + originX,
          y + originY,
        ]);
        /** @type {Point[]} */
        const crossings = [];
        STREAMS.push({ pts: points, br: crossings, ditch: true });
        for (let j = 1; j < points.length; j++) stampSeg(WM, points[j - 1], points[j], 7, 1);
        for (let j = 2; j < points.length - 1; j += 2) {
          crossings.push(points[j]);
          stampSeg(WM, points[j], points[j], 10, 0);
        }
        for (const point of points) obstacles.push([point[0] - originX, point[1] - originY, 14]);
      }
    }
    // woods (110-190 by 70-125 px half-widths) toward the edge and away
    // from roads (full marks at 400 px)
    placeWoods(110, 190, 70, 125, e => {
      /** @type {Point} */
      const center = [clamp(e.cx, 0, TW), clamp(e.cy, 0, TH)];
      return (
        edgeNess(...center) +
        Math.min(
          1,
          Math.min(400, ...roadPoints.map(p => Math.hypot(p.x - center[0], p.y - center[1]))) / 400,
        )
      );
    });
    // a retention pond 45% of the time, low and away from parking lots
    if (random() < 0.45)
      placePond(
        45,
        80,
        30,
        50,
        (x, y) =>
          -heightHere(x, y) -
          Math.min(
            400,
            ...layout.lots.map(b =>
              Math.hypot(x - clamp(x, b.x, b.x + b.w), y - clamp(y, b.y, b.y + b.h)),
            ),
          ) /
            300,
      );
    stations();
    // 1 to 3 weedy lots gone to meadow; 2 to 5 trees near the edges (more
    // than 60% of the way out); a pile by the woods; up to 4 piles
    for (let i = 0, count = 1 + Math.floor(between(0, 3)); i < count; i++) {
      const rect = randRect(130, 220, 80, 150);
      if (rect) layout.meadows.push({ rect: true, ...rect });
    }
    for (
      let attempt = 0, wanted = Math.floor(between(2, 6)), added = 0;
      attempt < 40 && added < wanted;
      attempt++
    ) {
      const x = between(20, 980),
        y = between(20, 630);
      if (edgeNess(x, y) > 0.6 && addTree(x, y)) added++;
    }
    woodsEdgePiles(1);
    for (let attempt = 0; attempt < 40 && layout.piles.length < 4; attempt++)
      addPile(between(30, 970), between(30, 620));
  }
  // the predators' den: in the woods, 30% of the way from its middle to
  // its edge, on the side away from the house
  const woods = layout.woods,
    [houseX, houseY] = layout.house,
    awayX = woods.cx - houseX,
    awayY = woods.cy - houseY,
    awayLength = Math.hypot(awayX, awayY) || 1;
  layout.den = [
    clamp(woods.cx + (awayX / awayLength) * woods.rx * 0.3, 20, 980),
    clamp(woods.cy + (awayY / awayLength) * woods.ry * 0.3, 15, 635),
  ];
  return layout;
}
// Builds the whole map from the seed and settings, layer by layer:
// patch kinds, the height field and streams, roads, each patch's layout,
// ponds, the flood grid, and the meadow grid. Map randomness comes from
// its own streams (seeded from P.seed), not the simulation's SR(), so the
// same seed always gives the same map.
export function buildMap() {
  K = P.k;
  W = K * TW;
  H = K * TH;
  MW = Math.ceil(W / MRES);
  MH = Math.ceil(H / MRES);
  const random = mulberry(P.seed * 9973 + 17);
  // what kind of place each patch is.
  // With a mixed landscape: farm 35%, suburb 25%, industrial 20%, city
  // 20%. Random maps off: all farm.
  /** @type {LandKind[]} */
  const tileKinds = [];
  for (let tileIndex = 0; tileIndex < K * K; tileIndex++) {
    const roll = random(),
      landKind = LANDS[P.land] || 'mix';
    tileKinds.push(
      !P.rmap
        ? 'farm'
        : landKind !== 'mix'
          ? /** @type {LandKind} */ (landKind)
          : roll < 0.35
            ? 'farm'
            : roll < 0.6
              ? 'suburb'
              : roll < 0.8
                ? 'ind'
                : 'city',
    );
  }
  // layer 1: the lie of the land; layer 2: streams run downhill and cut valleys.
  // Half of maps have streams: 1 on a one-patch map, else 1 to K. Each
  // is 8 px wide in the water grid, carves a valley 0.35 deep (sigma
  // 110 px), and gets a footbridge (a 13 px gap) every 260 to 420 px.
  WM = new Uint8Array(MW * MH);
  STREAMS = [];
  clearHeightField();
  RM = /** @type {any} */ (null);
  if (P.rmap) {
    genHeight(random);
    if (random() < 0.5) {
      for (let i = 0, count = K === 1 ? 1 : 1 + Math.floor(random() * K); i < count; i++) {
        const points = traceStream(random) || genStream(random),
          /** @type {Point[]} */
          bridges = [];
        STREAMS.push({ pts: points, br: bridges });
        carve(points, 0.35, 110);
        for (let j = 1; j < points.length; j++) stampSeg(WM, points[j - 1], points[j], 8, 1);
        // footbridges every so often; roads cross on their own bridges
        let sinceBridge = 0;
        for (let j = 1; j < points.length; j++) {
          sinceBridge += Math.hypot(
            points[j][0] - points[j - 1][0],
            points[j][1] - points[j - 1][1],
          );
          if (sinceBridge > uniformWith(random, 260, 420)) {
            sinceBridge = 0;
            bridges.push(points[j]);
            stampSeg(WM, points[j], points[j], 13, 0);
          }
        }
      }
      normalizeHeightField();
    }
  }
  // layer 3: roads, which keep off the water where they can.
  // Random maps off: one straight main road across each row of patches,
  // 488 px down.
  const roads = P.rmap
    ? genRoads(random, tileKinds)
    : Array.from({ length: K }, (_, row) =>
        makeRoad(
          [
            [-60, row * TH + 488],
            [W + 60, row * TH + 488],
          ],
          'main',
        ),
      );
  ROADS = roads.map(road =>
    Object.assign(finishRoad(road.pts), { k: road.k, w: road.w, tm: road.tm, cds: [] }),
  );
  // the road grid holds each road's number (from 1), over its width + 1 px
  RM = new Uint8Array(MW * MH);
  ROADS.forEach((road, roadIndex) => {
    for (let j = 1; j < road.pts.length; j++)
      stampSeg(RM, road.pts[j - 1], road.pts[j], road.w / 2 + 1, roadIndex + 1);
    // a road that stops short of the edge and of any other road ends in a turnaround.
    // (an end more than 15 px inside the map and 30 px from other roads;
    // not alleys; the turnaround's radius is 0.9 x the road's width)
    for (const end of [road.pts[0], road.pts[road.pts.length - 1]])
      if (
        road.k !== 'alley' &&
        !outsideWorld(end[0], end[1], -15) &&
        ROADS.every((other, k) => k === roadIndex || distToPolyline(other.pts, end[0], end[1]) > 30)
      ) {
        road.cds.push(end);
        stampSeg(RM, end, end, road.w * 0.9, roadIndex + 1);
      }
  });
  // roads run over water (on bridges)
  for (let i = 0; i < WM.length; i++) if (RM[i]) WM[i] = 0;
  // crossing points for walkers: the footbridges, and every place a road crosses a stream.
  // A road crossing is any point (checked every tenth of a segment)
  // within 12 px of a stream and 40 px from other crossings.
  BRIDGES = [];
  for (const stream of STREAMS) {
    for (const bridge of stream.br) BRIDGES.push([bridge[0], bridge[1]]);
    for (const road of ROADS)
      for (let j = 1; j < road.pts.length; j++) {
        const a = road.pts[j - 1],
          b = road.pts[j];
        for (let t = 0; t <= 1; t += 0.1) {
          const x = a[0] + (b[0] - a[0]) * t,
            y = a[1] + (b[1] - a[1]) * t;
          if (
            x > 0 &&
            y > 0 &&
            x < W &&
            y < H &&
            distToPolyline(stream.pts, x, y) < 12 &&
            BRIDGES.every(q => Math.hypot(q[0] - x, q[1] - y) > 40)
          )
            BRIDGES.push([x, y]);
        }
      }
  }
  // layer 4: each patch, built around its road (each with its own random
  // stream)
  LY = [];
  for (let tileIndex = 0; tileIndex < K * K; tileIndex++)
    LY.push(
      P.rmap
        ? genTile(mulberry(P.seed * 7919 + tileIndex * 104729 + 3), tileIndex, tileKinds[tileIndex])
        : classicTile(),
    );
  // ponds go into the water grid (cells whose centers are inside)
  for (let tileIndex = 0; tileIndex < K * K; tileIndex++) {
    const pond = LY[tileIndex].pond;
    if (!pond) continue;
    const [originX, originY] = tileOrigin(tileIndex);
    for (
      let Y = Math.max(0, Math.floor((originY + pond.cy - pond.ry) / MRES));
      Y < Math.min(MH, Math.ceil((originY + pond.cy + pond.ry) / MRES));
      Y++
    )
      for (
        let X = Math.max(0, Math.floor((originX + pond.cx - pond.rx) / MRES));
        X < Math.min(MW, Math.ceil((originX + pond.cx + pond.rx) / MRES));
        X++
      )
        if (inEllipse(pond, (X + 0.5) * MRES - originX, (Y + 0.5) * MRES - originY))
          WM[Y * MW + X] = 1;
  }
  // The flood grid (used in floods): the water grid grown by one 10 px
  // cell in all 8 directions, with the footbridges under water too
  // (radius 13 px), but never over a road.
  FM = WM.slice();
  for (let Y = 0; Y < MH; Y++)
    for (let X = 0; X < MW; X++)
      if (WM[Y * MW + X] === 1)
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
          [1, 1],
          [-1, -1],
          [1, -1],
          [-1, 1],
        ]) {
          const x = X + dx,
            y = Y + dy;
          if (x >= 0 && y >= 0 && x < MW && y < MH && !RM[y * MW + x]) FM[y * MW + x] = 1;
        }
  for (const stream of STREAMS) for (const bridge of stream.br) stampSeg(FM, bridge, bridge, 13, 1);
  for (let i = 0; i < FM.length; i++) if (RM[i]) FM[i] = 0;
  // The meadow grid: 1 meadow grass, 2 crop, 3 paved (all of a city
  // patch outside its park, and lots), 0 anything else.
  MM = new Uint8Array(MW * MH);
  for (let tileIndex = 0; tileIndex < K * K; tileIndex++) {
    const [originX, originY] = tileOrigin(tileIndex);
    // no kind of patch has an elliptical meadow now, though this can draw one
    for (const meadow of /** @type {((Box & { rect: true }) | (Ellipse & { rect?: false }))[]} */ (
      LY[tileIndex].meadows
    )) {
      const x0 = meadow.rect ? meadow.x : meadow.cx - meadow.rx,
        x1 = meadow.rect ? meadow.x + meadow.w : meadow.cx + meadow.rx,
        y0 = meadow.rect ? meadow.y : meadow.cy - meadow.ry,
        y1 = meadow.rect ? meadow.y + meadow.h : meadow.cy + meadow.ry;
      for (
        let Y = Math.max(0, Math.floor((originY + y0) / MRES));
        Y < Math.min(MH, Math.ceil((originY + y1) / MRES));
        Y++
      )
        for (
          let X = Math.max(0, Math.floor((originX + x0) / MRES));
          X < Math.min(MW, Math.ceil((originX + x1) / MRES));
          X++
        ) {
          const patchX = (X + 0.5) * MRES - originX,
            patchY = (Y + 0.5) * MRES - originY;
          if (patchX < 0 || patchY < 0 || patchX > TW || patchY > TH) continue;
          if (meadow.rect || inEllipse(meadow, patchX, patchY)) MM[Y * MW + X] = 1;
        }
    }
    if (LY[tileIndex].kind === 'city') {
      const park = LY[tileIndex].woods;
      for (let Y = originY / MRES; Y < (originY + TH) / MRES; Y++)
        for (let X = originX / MRES; X < (originX + TW) / MRES; X++)
          if (!inEllipse(park, (X + 0.5) * MRES - originX, (Y + 0.5) * MRES - originY))
            MM[Y * MW + X] = 3;
    }
    for (const lot of LY[tileIndex].lots || [])
      for (
        let Y = Math.floor((originY + lot.y) / MRES);
        Y < Math.ceil((originY + lot.y + lot.h) / MRES);
        Y++
      )
        for (
          let X = Math.floor((originX + lot.x) / MRES);
          X < Math.ceil((originX + lot.x + lot.w) / MRES);
          X++
        )
          if (X >= 0 && Y >= 0 && X < MW && Y < MH) MM[Y * MW + X] = 3;
    const crop = LY[tileIndex].crop;
    if (crop)
      for (
        let Y = Math.floor((originY + crop.y) / MRES);
        Y < Math.ceil((originY + crop.y + crop.h) / MRES);
        Y++
      )
        for (
          let X = Math.floor((originX + crop.x) / MRES);
          X < Math.ceil((originX + crop.x + crop.w) / MRES);
          X++
        )
          if (X >= 0 && Y >= 0 && X < MW && Y < MH) MM[Y * MW + X] = 2;
  }
  // the danger grid: 50 px cells where mice have been killed or cats
  // hunt, which mice avoid; it fades as the sim runs (see step.js)
  DGW = Math.ceil(W / 50);
  DGH = Math.ceil(H / 50);
  DG = new Float32Array(DGW * DGH);
}
