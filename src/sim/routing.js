//# Geometry helpers and routing around water: map lookups, crossesWater, the
//# A* route grid and the route cache.
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

import { TW, TH, P, clamp } from './constants.js';
import { S } from './shared-state.js';
import { MRES } from './map/terrain.js';
import { LY, RM, MM, WM, FM, MW, MH, W, H, K } from './map/tiles.js';

// ---------- geometry ----------
const rowOfY = y => clamp(Math.floor(y / TH), 0, K - 1);
export const tileOf = (x, y) => rowOfY(y) * K + clamp(Math.floor(x / TW), 0, K - 1);
export const tileO = ti => [(ti % K) * TW, Math.floor(ti / K) * TH];
export const ly = y => y - rowOfY(y) * TH,
  lxx = x => x - clamp(Math.floor(x / TW), 0, K - 1) * TW;
export const mAt = (M, x, y) => {
  const X = Math.floor(x / MRES),
    Y = Math.floor(y / MRES);
  return X >= 0 && Y >= 0 && X < MW && Y < MH ? M[Y * MW + X] : 0;
};
export const roadIdx = (x, y) => (P.road ? mAt(RM, x, y) : 0);
export const inRoad = (x, y) => roadIdx(x, y) > 0;
export const inMeadow = (x, y) => mAt(MM, x, y) === 1 && !inRoad(x, y);
// which road (1-based) a straight walk from a to b would cross, or 0
// does a straight walk from a to b run into water?
export function crossesWater(x1, y1, x2, y2) {
  if (!WM) return false;
  const d = Math.hypot(x2 - x1, y2 - y1),
    n = Math.ceil(d / 8);
  for (let i = 1; i < n; i++)
    if (mAt(WM, x1 + ((x2 - x1) * i) / n, y1 + ((y2 - y1) * i) / n) === 1) return true;
  return false;
}
// shared routes around water: cats know the way to places they know, so when water lies on the straight line the way round is planned once
// (A* on a 16 px grid of dry ground, then pulled tight) and every cat going between the same spots uses it
const RG = 16;
let RGW = 0,
  RGH = 0,
  RGRID = null,
  RCACHE = new Map(),
  RGS = null,
  RPAR = null,
  RSTAMP = null,
  RCL = null,
  RGEN = 0;
function routeGrid() {
  if (RGRID && RGRID._wm === WM) return RGRID;
  RGW = Math.ceil(W / RG);
  RGH = Math.ceil(H / RG);
  const n = RGW * RGH,
    g = new Uint8Array(n);
  for (let y = 0; y < RGH; y++)
    for (let x = 0; x < RGW; x++)
      g[y * RGW + x] =
        mAt(WM, Math.min(W - 1, x * RG + RG / 2), Math.min(H - 1, y * RG + RG / 2)) === 1 ? 1 : 0;
  // a step between two neighboring dry squares is blocked if the straight line between their centers touches water (thin or diagonal streams fall between square centers)
  const eb = new Uint8Array(n * 9),
    hit = (x1, y1, x2, y2) => {
      const d = Math.hypot(x2 - x1, y2 - y1),
        k = Math.ceil(d / 3);
      for (let i = 1; i < k; i++)
        if (
          mAt(
            WM,
            Math.min(W - 1, x1 + ((x2 - x1) * i) / k),
            Math.min(H - 1, y1 + ((y2 - y1) * i) / k),
          ) === 1
        )
          return true;
      return false;
    };
  for (let y = 0; y < RGH; y++)
    for (let x = 0; x < RGW; x++) {
      const i = y * RGW + x;
      if (g[i]) continue;
      const cx = Math.min(W - 1, x * RG + RG / 2),
        cy = Math.min(H - 1, y * RG + RG / 2);
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const X = x + dx,
            Y = y + dy;
          if (X < 0 || Y < 0 || X >= RGW || Y >= RGH || g[Y * RGW + X]) continue;
          if (hit(cx, cy, Math.min(W - 1, X * RG + RG / 2), Math.min(H - 1, Y * RG + RG / 2)))
            eb[i * 9 + (dy + 1) * 3 + dx + 1] = 1;
        }
    }
  g._eb = eb;
  g._wm = WM;
  RGRID = g;
  RCACHE = new Map();
  RGS = new Float32Array(n);
  RPAR = new Int32Array(n);
  RSTAMP = new Uint32Array(n);
  RCL = new Uint32Array(n);
  RGEN = 0;
  return g;
}
function astar(x1, y1, x2, y2) {
  const T0 = performance.now(),
    r = astar0(x1, y1, x2, y2);
  S.astarMs = (S.astarMs || 0) + performance.now() - T0;
  return r;
}
function astar0(x1, y1, x2, y2) {
  const g = routeGrid(),
    w = RGW,
    h = RGH;
  S.astarN = (S.astarN || 0) + 1;
  const cell = (x, y) => [clamp(Math.floor(x / RG), 0, w - 1), clamp(Math.floor(y / RG), 0, h - 1)];
  // snap a point to a nearby dry square it can actually reach without wading (never to the far bank of a stream)
  const dry = ([x, y], px, py) => {
    let alt = -1;
    for (let r = 0; r <= 3; r++)
      for (let dy = -r; dy <= r; dy++)
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          const X = x + dx,
            Y = y + dy;
          if (X < 0 || Y < 0 || X >= w || Y >= h || g[Y * w + X]) continue;
          if (
            !crossesWater(
              px,
              py,
              Math.min(W - 1, X * RG + RG / 2),
              Math.min(H - 1, Y * RG + RG / 2),
            )
          )
            return Y * w + X;
          if (alt < 0) alt = Y * w + X;
        }
    return alt;
  };
  const s = dry(cell(x1, y1), x1, y1),
    t = dry(cell(x2, y2), x2, y2);
  if (s < 0 || t < 0) return null;
  if (s === t) return { pts: [[x2, y2]], len: Math.hypot(x2 - x1, y2 - y1) };
  const gen = ++RGEN,
    tx = t % w,
    ty = (t / w) | 0,
    hf = i => {
      const dx = Math.abs((i % w) - tx),
        dy = Math.abs(((i / w) | 0) - ty);
      return dx + dy - 0.586 * Math.min(dx, dy);
    };
  const F = [],
    N = [];
  const push = (f, i) => {
    let k = N.length;
    F.push(f);
    N.push(i);
    while (k > 0) {
      const q = (k - 1) >> 1;
      if (F[q] <= f) break;
      F[k] = F[q];
      N[k] = N[q];
      k = q;
    }
    F[k] = f;
    N[k] = i;
  };
  const pop = () => {
    const top = N[0],
      lf = F.pop(),
      ln = N.pop(),
      n = N.length;
    if (n) {
      let k = 0;
      for (;;) {
        let a = 2 * k + 1;
        if (a >= n) break;
        if (a + 1 < n && F[a + 1] < F[a]) a++;
        if (F[a] >= lf) break;
        F[k] = F[a];
        N[k] = N[a];
        k = a;
      }
      F[k] = lf;
      N[k] = ln;
    }
    return top;
  };
  RSTAMP[s] = gen;
  RGS[s] = 0;
  RPAR[s] = -1;
  push(hf(s), s);
  let found = false,
    it = 0;
  while (N.length && it++ < 60000) {
    const i = pop();
    if (i === t) {
      found = true;
      break;
    }
    if (RCL[i] === gen) continue;
    RCL[i] = gen;
    const x = i % w,
      y = (i / w) | 0,
      gi = RGS[i];
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const X = x + dx,
          Y = y + dy;
        if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
        const j = Y * w + X;
        if (g[j] || RCL[j] === gen) continue;
        if (dx && dy && (g[y * w + X] || g[Y * w + x])) continue;
        if (g._eb[i * 9 + (dy + 1) * 3 + dx + 1]) continue;
        const ng = gi + (dx && dy ? 1.414 : 1);
        if (RSTAMP[j] === gen && RGS[j] <= ng) continue;
        RSTAMP[j] = gen;
        RGS[j] = ng;
        RPAR[j] = i;
        push(ng + hf(j), j);
      }
  }
  if (!found) return null;
  const cells = [];
  for (let i = t; i !== s && i >= 0; i = RPAR[i])
    cells.push([(i % w) * RG + RG / 2, ((i / w) | 0) * RG + RG / 2]);
  cells.reverse();
  cells.push([x2, y2]);
  const pts = [];
  let cx = x1,
    cy = y1,
    k = 0,
    len = 0;
  while (k < cells.length) {
    let j = k;
    while (j + 1 < cells.length && !crossesWater(cx, cy, cells[j + 1][0], cells[j + 1][1])) j++;
    pts.push(cells[j]);
    len += Math.hypot(cells[j][0] - cx, cells[j][1] - cy);
    cx = cells[j][0];
    cy = cells[j][1];
    k = j + 1;
  }
  return { pts, len };
}
// a route between two spots (null if water cuts them off); sres is how close two starting points must be to share one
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
  if (RCACHE.size > 8000) RCACHE.clear();
  let r = RCACHE.get(key);
  if (r === undefined) {
    r = astar(x1, y1, x2, y2);
    RCACHE.set(key, r);
    return r;
  }
  // a shared route is only good if its first leg is reachable from here (a nearby start can be on the far bank of a stream)
  if (!r || !crossesWater(x1, y1, r.pts[0][0], r.pts[0][1])) return r;
  const k2 = key + 'f' + ((x1 / 16) | 0) + ',' + ((y1 / 16) | 0);
  if (RCACHE.has(k2)) return RCACHE.get(k2);
  r = astar(x1, y1, x2, y2);
  RCACHE.set(k2, r);
  return r;
}
export const routeLen = (x1, y1, x2, y2) => {
  const r = route(x1, y1, x2, y2, 96);
  return r ? r.len : Infinity;
};
export function crossesRoad(x1, y1, x2, y2) {
  const d = Math.hypot(x2 - x1, y2 - y1),
    n = Math.ceil(d / 12);
  for (let i = 1; i < n; i++) {
    const r = mAt(RM, x1 + ((x2 - x1) * i) / n, y1 + ((y2 - y1) * i) / n);
    if (r) return r;
  }
  return 0;
}
export function inEll(e, x, y) {
  return ((x - e.cx) / e.rx) ** 2 + ((y - e.cy) / e.ry) ** 2 < 1;
}
const _unused = (e, x, y) => ((x - e.cx) / e.rx) ** 2 + ((y - e.cy) / e.ry) ** 2 < 1;
export const LT = (x, y) => LY[tileOf(x, y)];
export const inWoods = (x, y) => inEll(LT(x, y).woods, lxx(x), ly(y));
export const water = (x, y) => mAt(S && S.flood ? FM : WM, x, y) === 1;
