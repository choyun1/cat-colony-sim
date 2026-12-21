//# Perches, fences and drinking spots, and what each cat knows of the map:
//# learning places, looking about, exploring, forgetting, finding water.
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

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

// where a cat can drink: the dry ground along every pond and stream, plus one small water spot per patch
// (a trough on a farm, a birdbath in a suburban yard, a dripping tap or drain in town)
function buildPerches() {
  S.perch = LY.map(() => []);
  for (let ti = 0; ti < K * K; ti++) {
    const [ox, oy] = tileOrigin(ti),
      L = LY[ti],
      P_ = S.perch[ti],
      rg = mulberry(P.seed * 97 + ti * 13 + 5);
    for (const w of L.walls)
      for (let i = 1; i < w.length; i++) {
        const [x0, y0] = w[i - 1],
          [x1, y1] = w[i],
          n = Math.max(1, Math.floor(Math.hypot(x1 - x0, y1 - y0) / 30));
        for (let j = 0; j < n; j++) {
          const f = (j + 0.5) / n;
          P_.push({
            x: ox + x0 + (x1 - x0) * f,
            y: oy + y0 + (y1 - y0) * f,
            k: w.k === 'chain' ? 'fence post' : w.k === 'fence' ? 'fence' : 'wall',
          });
        }
      }
    for (const b of L.sheds) {
      P_.push({ x: ox + b.x + b.w * 0.25, y: oy + b.y + 3, k: 'roof' });
      P_.push({ x: ox + b.x + b.w * 0.75, y: oy + b.y + b.h - 3, k: 'roof' });
    }
    if (L.kind === 'ind')
      for (const p of L.piles) P_.push({ x: ox + p[0], y: oy + p[1] - 4, k: 'pallets' });
    if (L.kind === 'city')
      for (const b of L.blocks || [])
        if (rg() < 0.5)
          P_.push({
            x: ox + b.x + (rg() < 0.5 ? 2 : b.w - 2),
            y: oy + b.y + b.h * rg(),
            k: 'ledge',
          });
    for (let i = P_.length - 1; i > 0; i--) {
      const j = Math.floor(rg() * (i + 1));
      [P_[i], P_[j]] = [P_[j], P_[i]];
    }
    P_.length = Math.min(P_.length, 70);
    for (const p of P_) if (water(p.x, p.y) || inRoad(p.x, p.y)) p.bad = 1;
    S.perch[ti] = P_.filter(p => !p.bad);
  }
  S.perchG = new Map();
  S.perchG2 = new Map();
  for (const L_ of S.perch)
    for (const p of L_) {
      const k = perchKey(Math.floor(p.x / 32), Math.floor(p.y / 32));
      if (!S.perchG.has(k)) S.perchG.set(k, []);
      S.perchG.get(k).push(p);
      const k2 = perchKey(Math.floor(p.x / 128), Math.floor(p.y / 128));
      if (!S.perchG2.has(k2)) S.perchG2.set(k2, []);
      S.perchG2.get(k2).push(p);
    }
}
// The perch lookup tables are keyed by grid cell. A number key is faster than
// the text "column,row" it replaced and finds the same perches: cells run at
// most a few hundred columns or rows, from -1 up, far below the 65,536 that
// would make two cells share a key (NOTES.md, 2026-12-21).
const perchKey = (column, row) => column * 65536 + row;
export const perchNear = (x, y, r) => {
  if (r <= 32 && S.perchG) {
    const cx = Math.floor(x / 32),
      cy = Math.floor(y / 32);
    let best = null,
      bd = r;
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        const L_ = S.perchG.get(perchKey(cx + i, cy + j));
        if (L_)
          for (const p of L_) {
            const d = Math.hypot(p.x - x, p.y - y);
            if (d < bd) {
              bd = d;
              best = p;
            }
          }
      }
    return best;
  }
  if (S.perchG2) {
    const cx = Math.floor(x / 128),
      cy = Math.floor(y / 128),
      n = Math.ceil(r / 128),
      ti = tileOf(x, y);
    let best = null,
      bd = r;
    for (let i = -n; i <= n; i++)
      for (let j = -n; j <= n; j++) {
        const L_ = S.perchG2.get(perchKey(cx + i, cy + j));
        if (L_)
          for (const p of L_) {
            const d = Math.hypot(p.x - x, p.y - y);
            if (d < bd && tileOf(p.x, p.y) === ti) {
              bd = d;
              best = p;
            }
          }
      }
    return best;
  }
  const ti = tileOf(x, y);
  let best = null,
    bd = r;
  for (const p of (S.perch && S.perch[ti]) || []) {
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bd) {
      bd = d;
      best = p;
    }
  }
  return best;
};
// a fence or wall between two points stops a dog or coyote (cats go over)
export const wallBetween = (x0, y0, x1, y1) => {
  const ti = tileOf(x0, y0);
  if (tileOf(x1, y1) !== ti) return false;
  const [ox, oy] = tileOrigin(ti);
  const ax = x0 - ox,
    ay = y0 - oy,
    bx = x1 - ox,
    by = y1 - oy;
  for (const w of LY[ti].walls)
    for (let i = 1; i < w.length; i++) {
      const [cx, cy] = w[i - 1],
        [dx, dy] = w[i];
      const d1 = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax),
        d2 = (bx - ax) * (dy - ay) - (by - ay) * (dx - ax),
        d3 = (dx - cx) * (ay - cy) - (dy - cy) * (ax - cx),
        d4 = (dx - cx) * (by - cy) - (dy - cy) * (bx - cx);
      if (d1 * d2 < 0 && d3 * d4 < 0) return true;
    }
  return false;
};
export function buildWater() {
  buildPerches();
  S.wpts = LY.map(() => []);
  S.drips = [];
  for (let ti = 0; ti < K * K; ti++) {
    const [ox, oy] = tileOrigin(ti),
      pts = [];
    for (let y = oy + 6; y < oy + TH; y += 16)
      for (let x = ox + 6; x < ox + TW; x += 16) {
        if (water(x, y) || inRoad(x, y)) continue;
        if (water(x + 12, y) || water(x - 12, y) || water(x, y + 12) || water(x, y - 12))
          pts.push([x, y]);
      }
    for (let i = pts.length - 1; i > 0; i--) {
      const j = Math.floor(SR() * (i + 1));
      [pts[i], pts[j]] = [pts[j], pts[i]];
    }
    S.wpts[ti] = pts.slice(0, 120);
    const L = LY[ti],
      sh = L.sheds[0];
    let x = ox + (sh ? sh.x + sh.w + 10 : L.house[0] + 70),
      y = oy + (sh ? sh.y + sh.h / 2 : L.house[1] + 30);
    if (water(x, y) || inRoad(x, y)) [x, y] = nearestDry(x, y);
    S.drips.push({
      ti,
      x,
      y,
      kind: L.kind === 'farm' ? 'trough' : L.kind === 'suburb' ? 'birdbath' : 'drip',
      water: 1,
    });
    if (L.kind === 'city' || L.kind === 'ind')
      for (let i = 0; i < 3; i++) {
        const [dx, dy] = fieldSpot(ti);
        S.drips.push({ ti, x: dx, y: dy, kind: 'drip', water: 1 });
      }
    // the old city has more small water than taps: an air-conditioner drip that runs on hot days, and plant saucers that fill with rain
    if (L.kind === 'city') {
      {
        const [dx, dy] = fieldSpot(ti);
        S.drips.push({ ti, x: dx, y: dy, kind: 'acdrip', water: 1 });
      }
      for (let i = 0; i < 2; i++) {
        const [dx, dy] = fieldSpot(ti);
        S.drips.push({ ti, x: dx, y: dy, kind: 'saucer', water: 1 });
      }
    }
    // suburban yards have incidental water too: a dog's water bowl on a back porch, topped up most days, and a garden sprinkler that leaves puddles on hot or dry days
    if (L.kind === 'suburb') {
      {
        const [dx, dy] = fieldSpot(ti);
        S.drips.push({ ti, x: dx, y: dy, kind: 'petbowl', water: 1 });
      }
      {
        const [dx, dy] = fieldSpot(ti);
        S.drips.push({ ti, x: dx, y: dy, kind: 'sprinkler', water: 1 });
      }
    }
  }
}
// what a cat knows of the map: the bowls, scraps, water spots and stretches of water's edge it has seen, and when it last saw each
// cats living here at the start know their home ground
export function learnAll(c, R) {
  const t = S.tick,
    hx = c.hx,
    hy = c.hy,
    ti = tileOf(hx, hy),
    R2 = R * R,
    nr = s => s.ti === ti || (s.x - hx) ** 2 + (s.y - hy) ** 2 < R2;
  for (const s of S.act) if (nr(s)) c.kn.set(s, t);
  for (const s of S.dumps) if (nr(s)) c.kn.set(s, t);
  for (const s of S.drips) if (nr(s)) c.kn.set(s, t);
  for (let k = 0; k < S.wpts.length; k++)
    for (const p of S.wpts[k])
      if (k === ti || (p[0] - hx) ** 2 + (p[1] - hy) ** 2 < R2) c.kn.set(p, t);
}
// looking about: anything useful within sight goes into (or is refreshed in) the cat's memory
export function look(c, nt) {
  const r = Math.min(320, sightRange(c, nt)),
    r2 = r * r,
    t = S.tick,
    x = c.x,
    y = c.y,
    ad = c.age >= ADULT;
  const see = s => {
    const dx = s.x - x,
      dy = s.y - y;
    if (dx * dx + dy * dy < r2) {
      if (ad && !s.kind && !c.kn.has(s)) S.finds = (S.finds || 0) + 1;
      c.kn.set(s, t);
    }
  };
  for (const s of S.act) see(s);
  if (P.scraps) for (const s of S.dumps) see(s);
  for (const s of S.drips) see(s);
  if ((t + c.id) % 60 < 20)
    for (const p of S.wpts[tileOf(x, y)] || []) {
      const dx = p[0] - x,
        dy = p[1] - y;
      if (dx * dx + dy * dy < r2) c.kn.set(p, t);
    }
}
// a badly thirsty cat that knows no water it can reach picks up any water nearby by sound and smell
export function senseWater(c) {
  const t = S.tick,
    R2 = 300 * 300;
  let n = 0;
  const add = (s, x, y) => {
    if ((x - c.x) ** 2 + (y - c.y) ** 2 < R2 && !c.kn.has(s)) {
      c.kn.set(s, t);
      n++;
    }
  };
  for (const p of S.wpts[tileOf(c.x, c.y)] || []) add(p, p[0], p[1]);
  for (const d of S.drips) if (d.water > 0.1) add(d, d.x, d.y);
  for (const s of S.act) if ((s.water || 0) > 0.05) add(s, s.x, s.y);
  S.sensed = (S.sensed || 0) + n;
  return n;
}
// a cat that knows of nothing useful goes exploring past its usual ground, preferring places it hasn't seen
export function exploreTo(c) {
  const o = c.tgt;
  if (o && o.k === 'explore' && S.tick - o.t0 < 400 && Math.hypot(o.x - c.x, o.y - c.y) > 15)
    return o;
  for (let i = 0; i < 12; i++) {
    const a = rnd(0, 6.28),
      r = rnd(180, 380),
      x = clamp(c.x + Math.cos(a) * r, 15, W - 15),
      y = clamp(c.y + Math.sin(a) * r, 15, H - 15);
    if (water(x, y) || inRoad(x, y)) continue;
    if (i < 8) {
      let seen = false;
      for (const s of c.kn.keys())
        if (s.x != null && Math.abs(s.x - x) < 150 && Math.abs(s.y - y) < 150) {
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
// kittens and youngsters still with their mother pick up the places she knows
export function dailyPrune() {
  const alive = new Set(S.cats.map(c => c.id));
  for (const h of S.held) alive.add(h.c.id);
  const old = S.tick - 20 * DAY;
  let n = 0;
  for (const c of S.cats) {
    if (c.rec)
      for (const [k, r] of c.rec)
        if (!alive.has(k) || S.tick - r.t > 8 * DAY) {
          c.rec.delete(k);
          n++;
        }
    if (c.badW) for (const [k, u] of c.badW) if (u <= S.tick) c.badW.delete(k);
    for (const [s, t] of c.kn) if (t < old) c.kn.delete(s);
    for (const s of c.mem.keys()) if (!c.kn.has(s)) c.mem.delete(s);
    const m = c.mom;
    if (
      m &&
      !m.dead &&
      m.kn &&
      c.age >= NEST_A &&
      c.age < ADULT &&
      Math.hypot(m.x - c.x, m.y - c.y) < 400
    )
      for (const [s, t] of m.kn) if (!(c.kn.get(s) >= t)) c.kn.set(s, t);
  }
  S.recPruned = (S.recPruned || 0) + n;
}
// the nearest place to drink that the cat knows of: water's edge in its patch, a working water spot, or a station water bowl that isn't dry
export function findWater(c) {
  const m = c._wf;
  if (
    m &&
    S.tick - m.t < 120 &&
    Math.abs(c.x - m.x) + Math.abs(c.y - m.y) < 40 &&
    (!m.r || !m.r[2] || (m.r[2].water || 0) > 0.05)
  )
    return m.r;
  const r = findWaterNow(c);
  c._wf = { t: S.tick, x: c.x, y: c.y, r };
  return r;
}
export function findWaterNow(c) {
  const ti = tileOf(c.x, c.y),
    tm = tameTo(c, null),
    shyDay = tm < 0.5 && !night();
  let best = null,
    bd = 650,
    nr = 0;
  const tr = (x, y, s) => {
    const d0 = Math.hypot(x - c.x, y - c.y);
    let d = d0;
    if (d >= bd) return;
    if (c.badW && (c.badW.get(Math.round(x / 8) + ',' + Math.round(y / 8)) || 0) > S.tick) return;
    if (crossesRoad(c.x, c.y, x, y)) d += 50 + 150 * c.tr.cau;
    if (shyDay && d < bd && strangerNear(c, x, y)) d += 150 * (1 - tm);
    if (d < bd && crossesWater(c.x, c.y, x, y)) {
      if (nr >= 3) d += 500;
      else {
        nr++;
        const L = routeLen(c.x, c.y, x, y);
        if (L === Infinity) return;
        d += L - d0 + 40;
      }
    }
    if (d < bd) {
      bd = d;
      best = [x, y, s];
    }
  };
  for (const p of S.wpts[ti] || []) if (c.kn.has(p)) tr(p[0], p[1], null);
  for (const d of S.drips) if (d.water > 0.1 && c.kn.has(d)) tr(d.x, d.y, null);
  for (const s of S.act) if ((s.water || 0) > 0.05 && c.kn.has(s)) tr(s.x + 20, s.y + 8, s);
  return best;
}
