//# Map generation, part 1: road layouts, the height field, streams and roads.
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

import { TW, TH, clamp } from '../constants.js';
import { RM, WM, MW, MH, W, H, K } from './tiles.js';
import { tileOrigin, gridAt } from '../routing.js';
import { distToSegment } from '../weather.js';

// ---------- map layouts: roads across the whole world, features per patch ----------
export const MRES = 10;
export function stampSeg(M, a, b, rad, val) {
  const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4) + 1,
    rr = Math.ceil(rad / MRES);
  for (let i = 0; i <= n; i++) {
    const x = a[0] + ((b[0] - a[0]) * i) / n,
      y = a[1] + ((b[1] - a[1]) * i) / n,
      cx = Math.floor(x / MRES),
      cy = Math.floor(y / MRES);
    for (let dy = -rr; dy <= rr; dy++)
      for (let dx = -rr; dx <= rr; dx++) {
        const X = cx + dx,
          Y = cy + dy;
        if (X < 0 || Y < 0 || X >= MW || Y >= MH) continue;
        if (Math.hypot((X + 0.5) * MRES - x, (Y + 0.5) * MRES - y) <= rad) M[Y * MW + X] = val;
      }
  }
}
export const uniformWith = (rg, a, b) => a + rg() * (b - a);
// ---------- terrain: a smooth height field (hills and hollows) plus a gentle overall tilt, so water has somewhere to run ----------
const HEIGHT_CELL = 50;
let heightField = null,
  heightFieldW = 0,
  heightFieldH = 0;
// buildMap drops the height field when the map has none (a module cannot
// assign another module's variable)
export function clearHeightField() {
  heightField = null;
}
export function genHeight(rg) {
  heightFieldW = Math.ceil(W / HEIGHT_CELL) + 2;
  heightFieldH = Math.ceil(H / HEIGHT_CELL) + 2;
  heightField = new Float32Array(heightFieldW * heightFieldH);
  for (const [sc, amp] of [
    [420, 1],
    [170, 0.45],
    [70, 0.18],
  ]) {
    const gw = Math.ceil(W / sc) + 3,
      g = Float32Array.from({ length: gw * (Math.ceil(H / sc) + 3) }, () => rg());
    for (let j = 0; j < heightFieldH; j++)
      for (let i = 0; i < heightFieldW; i++) {
        const x = (i * HEIGHT_CELL) / sc,
          y = (j * HEIGHT_CELL) / sc,
          X = Math.floor(x),
          Y = Math.floor(y),
          fx = x - X,
          fy = y - Y,
          sx = fx * fx * (3 - 2 * fx),
          sy = fy * fy * (3 - 2 * fy);
        heightField[j * heightFieldW + i] +=
          amp *
          (g[Y * gw + X] * (1 - sx) * (1 - sy) +
            g[Y * gw + X + 1] * sx * (1 - sy) +
            g[(Y + 1) * gw + X] * (1 - sx) * sy +
            g[(Y + 1) * gw + X + 1] * sx * sy);
      }
  }
  const a = rg() * 6.28,
    tx = Math.cos(a),
    ty = Math.sin(a),
    sp = Math.max(W, H);
  for (let j = 0; j < heightFieldH; j++)
    for (let i = 0; i < heightFieldW; i++)
      heightField[j * heightFieldW + i] +=
        (1.1 * (i * HEIGHT_CELL * tx + j * HEIGHT_CELL * ty)) / sp;
  normalizeHeightField();
}
export function normalizeHeightField() {
  let lo = 1e9,
    hi = -1e9;
  for (const v of heightField) {
    lo = Math.min(lo, v);
    hi = Math.max(hi, v);
  }
  for (let i = 0; i < heightField.length; i++)
    heightField[i] = (heightField[i] - lo) / (hi - lo || 1);
}
export const heightAt = (x, y) => {
  if (!heightField) return 0.5;
  const fx = clamp(x / HEIGHT_CELL, 0, heightFieldW - 1.001),
    fy = clamp(y / HEIGHT_CELL, 0, heightFieldH - 1.001),
    X = Math.floor(fx),
    Y = Math.floor(fy),
    u = fx - X,
    v = fy - Y,
    i = Y * heightFieldW + X;
  return (
    heightField[i] * (1 - u) * (1 - v) +
    heightField[i + 1] * u * (1 - v) +
    heightField[i + heightFieldW] * (1 - u) * v +
    heightField[i + heightFieldW + 1] * u * v
  );
};
// lower the ground along a stream so it sits in a valley
export function carve(pts, depth, sig) {
  for (let j = 0; j < heightFieldH; j++)
    for (let i = 0; i < heightFieldW; i++) {
      const x = i * HEIGHT_CELL,
        y = j * HEIGHT_CELL;
      let d = 1e12;
      for (let k = 0; k < pts.length; k += 2) {
        const q = pts[k],
          dd = (q[0] - x) ** 2 + (q[1] - y) ** 2;
        if (dd < d) d = dd;
      }
      heightField[j * heightFieldW + i] -= depth * Math.exp(-d / (2 * sig * sig));
    }
}
export const outsideWorld = (x, y, m) => x < -m || y < -m || x > W + m || y > H + m;
const pointOnEdge = (rg, side, m) =>
  side === 0
    ? [rg() * W, -m]
    : side === 1
      ? [W + m, rg() * H]
      : side === 2
        ? [rg() * W, H + m]
        : [-m, rg() * H];
const INWARD = [
  [0, 1],
  [-1, 0],
  [0, -1],
  [1, 0],
];
export function distToPolyline(pts, x, y) {
  let d = 1e9;
  for (let i = 1; i < pts.length; i++) d = Math.min(d, distToSegment(x, y, pts[i - 1], pts[i]));
  return d;
}
// a stream starts on high ground at the map edge and runs downhill, with some momentum, until it leaves the map
export function traceStream(rg) {
  for (let at = 0; at < 6; at++) {
    let best = null,
      bh = -1;
    for (let i = 0; i < 14; i++) {
      const sd = Math.floor(rg() * 4),
        p = pointOnEdge(rg, sd, 0),
        h = heightAt(clamp(p[0], 0, W), clamp(p[1], 0, H));
      if (h > bh) {
        bh = h;
        best = [p, sd];
      }
    }
    let [[x, y], sd] = best,
      [dx, dy] = INWARD[sd];
    x -= dx * 20;
    y -= dy * 20;
    const pts = [[x, y]];
    let ok = false;
    const seen = new Map(),
      cell = (x, y) => Math.floor(x / 45) + ',' + Math.floor(y / 45);
    for (let k = 0; k < Math.ceil((6 * (W + H)) / 25); k++) {
      // a stream that circles back on itself has got stuck in a hollow: give up on this one and try another
      const ck = cell(x, y),
        pk = seen.get(ck);
      if (pk != null && k - pk > 4) break;
      if (pk == null) seen.set(ck, k);
      const e = 30,
        gx = heightAt(x + e, y) - heightAt(x - e, y),
        gy = heightAt(x, y + e) - heightAt(x, y - e),
        gl = Math.hypot(gx, gy) || 1,
        j = (rg() - 0.5) * 0.5;
      const nx = dx * 0.8 - (gx / gl) * 0.55 - dy * j,
        ny = dy * 0.8 - (gy / gl) * 0.55 + dx * j,
        nl = Math.hypot(nx, ny) || 1;
      dx = nx / nl;
      dy = ny / nl;
      x += dx * 25;
      y += dy * 25;
      pts.push([x, y]);
      if (outsideWorld(x, y, 20)) {
        ok = pts.length > (Math.min(W, H) / 25) * 0.8 && pts.length < (2.2 * Math.max(W, H)) / 25;
        break;
      }
    }
    if (ok) return pts;
  }
  return null;
}
// a road keeps its heading, meanders a little, steers toward its target if it has one, edges away from water beside it,
// and crosses water head-on rather than running along it; it never turns sharply
function traceRoad(rg, A, dir, tgt, stop, maxL, wig = 1) {
  let [x, y] = A,
    [dx, dy] = dir,
    w = 0,
    L = 0;
  const pts = [[x, y]];
  for (let k = 0; k < 500; k++) {
    w = (w + (rg() - 0.5) * 0.05 * wig) * 0.9;
    let nx = dx * 0.85,
      ny = dy * 0.85;
    if (tgt) {
      const tx = tgt[0] - x,
        ty = tgt[1] - y,
        tl = Math.hypot(tx, ty) || 1;
      nx += (tx / tl) * 0.35;
      ny += (ty / tl) * 0.35;
    }
    for (const s of [-1, 1]) {
      const c = Math.cos(0.8 * s),
        sn = Math.sin(0.8 * s),
        px = x + (dx * c - dy * sn) * 80,
        py = y + (dx * sn + dy * c) * 80;
      if (gridAt(WM, px, py)) {
        nx += s * dy * 0.5;
        ny -= s * dx * 0.5;
      }
    }
    const a0 = Math.atan2(dy, dx);
    let da = Math.atan2(ny, nx) - a0 + w;
    da = clamp(Math.atan2(Math.sin(da), Math.cos(da)), -0.3, 0.3);
    dx = Math.cos(a0 + da);
    dy = Math.sin(a0 + da);
    x += dx * 40;
    y += dy * 40;
    L += 40;
    pts.push([x, y]);
    if (tgt && Math.hypot(tgt[0] - x, tgt[1] - y) < 45) {
      pts.push(tgt.slice());
      return pts;
    }
    if (stop && stop(x, y)) return pts;
    if (outsideWorld(x, y, 60) || L > maxL) break;
  }
  if (tgt && !outsideWorld(tgt[0], tgt[1], 0)) pts.push(tgt.slice());
  return pts;
}
const ROAD_KINDS = {
  main: { w: 40, tm: 1 },
  access: { w: 36, tm: 0.5 },
  street: { w: 32, tm: 0.3 },
  lane: { w: 24, tm: 0.12 },
  alley: { w: 24, tm: 0.08 },
};
export const makeRoad = (pts, k) => ({ pts, k, ...ROAD_KINDS[k] });
// main roads cross the whole map, some end at a T-junction with another road; then each patch that needs one gets its own
// street, access road or farm lane, which runs from the patch until it meets a road or the map edge, or ends in a turnaround
export function genRoads(rg, TT) {
  const raw = [],
    R = (a, b) => a + rg() * (b - a),
    n = K === 1 ? (rg() < 0.2 ? 0 : rg() < 0.75 ? 1 : 2) : K + Math.floor(rg() * K);
  for (let i = 0; i < n; i++) {
    if (raw.length && rg() < 0.5) {
      const base = finishRoad(raw[Math.floor(rg() * raw.length)].pts),
        [jx, jy] = roadAt(base, base.len * R(0.25, 0.75));
      if (!outsideWorld(jx, jy, -40)) {
        const dists = [jy, W - jx, H - jy, jx],
          ord = [0, 1, 2, 3].sort((a, b) => dists[b] - dists[a]),
          sd = ord[rg() < 0.6 ? 0 : 1];
        const A =
          sd % 2 === 0
            ? [clamp(jx + R(-0.3, 0.3) * W, 0, W), sd === 0 ? -60 : H + 60]
            : [sd === 1 ? W + 60 : -60, clamp(jy + R(-0.3, 0.3) * H, 0, H)];
        raw.push(makeRoad(traceRoad(rg, A, INWARD[sd], [jx, jy], null, 3 * (W + H)), 'main'));
        continue;
      }
    }
    const s1 = Math.floor(rg() * 4),
      s2 = rg() < 0.6 ? (s1 + 2) % 4 : (s1 + 1 + Math.floor(rg() * 3)) % 4,
      A = pointOnEdge(rg, s1, 60),
      B = pointOnEdge(rg, s2, 60),
      l = Math.hypot(B[0] - A[0], B[1] - A[1]);
    raw.push(
      makeRoad(
        traceRoad(rg, A, [(B[0] - A[0]) / l, (B[1] - A[1]) / l], B, null, 3 * (W + H)),
        'main',
      ),
    );
  }
  for (let ti = 0; ti < K * K; ti++) {
    const kd = TT[ti],
      [ox, oy] = tileOrigin(ti);
    const through = raw.some(r => {
      for (let i = 1; i < r.pts.length; i++) {
        const [a, b] = [r.pts[i - 1], r.pts[i]];
        for (let t = 0; t <= 1; t += 0.25) {
          const x = a[0] + (b[0] - a[0]) * t - ox,
            y = a[1] + (b[1] - a[1]) * t - oy;
          if (x > 150 && x < 850 && y > 130 && y < 520) return true;
        }
      }
      return false;
    });
    if (kd === 'city') {
      const inT = (x, y) => x >= ox && x <= ox + TW && y >= oy && y <= oy + TH,
        st = (x, y) => !inT(x, y),
        cut = p => [clamp(p[0], ox, ox + TW), clamp(p[1], oy, oy + TH)];
      const lines = [
        ...[R(120, 220), R(410, 530)].map(v => [0, v]),
        ...[R(170, 320), R(460, 560), R(690, 850)].filter(() => rg() < 0.85).map(v => [1, v]),
      ];
      for (const [vert, v] of lines) {
        const c = vert ? [ox + v, oy + R(200, 450)] : [ox + R(300, 700), oy + v],
          a = (vert ? Math.PI / 2 : 0) + R(-0.12, 0.12),
          d = [Math.cos(a), Math.sin(a)];
        const f = traceRoad(rg, c, d, null, st, 1400, 0.8),
          b = traceRoad(rg, c, [-d[0], -d[1]], null, st, 1400, 0.8),
          pts = b.reverse().concat(f.slice(1));
        pts[0] = cut(pts[0]);
        pts[pts.length - 1] = cut(pts[pts.length - 1]);
        raw.push(makeRoad(pts, 'alley'));
      }
      continue;
    }
    if (through || (kd === 'farm' && rg() < 0.4)) continue;
    const k = kd === 'suburb' ? 'street' : kd === 'ind' ? 'access' : 'lane',
      c = [ox + R(330, 670), oy + R(220, 430)],
      a = (rg() < 0.5 ? 0 : Math.PI / 2) + R(-0.35, 0.35),
      d = [Math.cos(a), Math.sin(a)];
    const stop = (x, y) => raw.some(r => distToPolyline(r.pts, x, y) < 22),
      mx = kd === 'farm' ? 1600 : K === 1 ? 700 : 900,
      wig = kd === 'farm' ? 1.4 : 0.5;
    const f = traceRoad(rg, c, d, null, stop, mx, wig),
      b = traceRoad(rg, c, [-d[0], -d[1]], null, stop, mx, wig);
    raw.push(makeRoad(b.reverse().concat(f.slice(1)), k));
  }
  return raw;
}
export function genStream(rg) {
  const s1 = Math.floor(rg() * 4),
    s2 = (s1 + 2) % 4,
    A = pointOnEdge(rg, s1, 20),
    B = pointOnEdge(rg, s2, 20),
    L = Math.hypot(B[0] - A[0], B[1] - A[1]),
    nx = -(B[1] - A[1]) / L,
    ny = (B[0] - A[0]) / L,
    m = Math.ceil(L / 25),
    pts = [];
  let o = 0,
    v = 0;
  for (let j = 0; j <= m; j++) {
    v += (rg() - 0.5) * 14 - o * 0.012;
    v *= 0.92;
    o += v;
    const t = j / m;
    pts.push([A[0] + (B[0] - A[0]) * t + nx * o, A[1] + (B[1] - A[1]) * t + ny * o]);
  }
  return pts;
}
export function finishRoad(pts) {
  const cum = [0];
  for (let i = 1; i < pts.length; i++)
    cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { pts, cum, len: cum[cum.length - 1] };
}
export function roadAt(r, s) {
  const c = r.cum;
  let lo = 0,
    hi = c.length - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (c[m] <= s) lo = m;
    else hi = m;
  }
  const a = r.pts[lo],
    b = r.pts[hi],
    t = (s - c[lo]) / (c[hi] - c[lo] || 1);
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, Math.atan2(b[1] - a[1], b[0] - a[0])];
}
const ROAD_PROBE_OFFSETS = [[0, 0]];
for (const f of [1, 0.5])
  for (let i = 0; i < 16; i++)
    ROAD_PROBE_OFFSETS.push([Math.cos(i * 0.3927) * f, Math.sin(i * 0.3927) * f]);
export const roadNear = (x, y, r) => {
  if (!RM) return false;
  for (const [ux, uy] of ROAD_PROBE_OFFSETS) {
    const dx = ux * r,
      dy = uy * r;
    const X = Math.floor((x + dx) / MRES),
      Y = Math.floor((y + dy) / MRES);
    if (X >= 0 && Y >= 0 && X < MW && Y < MH && (RM[Y * MW + X] || (WM && WM[Y * MW + X])))
      return true;
  }
  return false;
};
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
