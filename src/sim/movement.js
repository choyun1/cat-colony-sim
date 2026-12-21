//# Beds, shelter from rain, rescue from water, and moveAround (walking around
//# water).
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

import { SR, rnd } from './constants.js';
import { S } from './shared-state.js';
import { MRES } from './map/terrain.js';
import { W, H } from './map/tiles.js';
import { tileOf, tileOrigin, inRoad, patchAt, inWoods, water } from './routing.js';
import { inShed, atTree, refuge } from './weather.js';
import { catGrid, near } from './spatial-grid.js';
import { friend } from './cats.js';
import { perchNear } from './knowledge.js';

// steer around ponds
// where to sleep: next to a sleeping friend (sociable cats), in a tree or shed (cautious cats), a hedgerow, or just at home
export function findBed(c) {
  const ty = c.tr;
  let best = [c.hx, c.hy, null],
    bs = 0.25 - Math.hypot(c.hx - c.x, c.hy - c.y) / 600;
  near(catGrid, c.x, c.y, 250, o => {
    if (o === c || !o.sleep || o.pile >= 4 || o.sprayed > S.tick || c.sprayed > S.tick) return;
    const f = friend(c, o);
    if (f < 0.15 || ty.soc <= 0) return;
    const sc = 0.4 + ty.soc * f * 1.5 - Math.hypot(o.x - c.x, o.y - c.y) / 600;
    if (sc > bs) {
      bs = sc;
      best = [o.x + rnd(-7, 7), o.y + rnd(-7, 7), o];
    }
  });
  const r = refuge(c, 250);
  if (r) {
    const sc = 0.2 + ty.cau * 0.9 - Math.hypot(r[0] - c.x, r[1] - c.y) / 600;
    if (sc > bs) {
      bs = sc;
      best = [r[0], r[1], null];
    }
  }
  if (c.inH) {
    const sc = 0.15 + ty.cau * 0.6;
    if (sc > bs) {
      bs = sc;
      best = [c.x, c.y, null];
    }
  }
  return best;
}
// shelter from rain: a shed or tree is best, a hedgerow or the woods will do
export const envOf = c => {
  if (
    c._et !== S.tick &&
    (c._et == null || S.tick - c._et >= 6 || Math.abs(c.x - c._ex) + Math.abs(c.y - c._ey) > 6)
  ) {
    c._sh = inShed(c.x, c.y);
    c._tr = atTree(c.x, c.y);
    c._pe = !!perchNear(c.x, c.y, 7);
    c._wd = inWoods(c.x, c.y);
    c._et = S.tick;
    c._ex = c.x;
    c._ey = c.y;
  }
  return c;
};
export const underCover = c => {
  envOf(c);
  return c._sh || c._tr || c.inH || c._wd;
};
export function shelterFor(c) {
  const r = refuge(c, 300);
  if (r) return r;
  const L = patchAt(c.x, c.y),
    [ox, oy] = tileOrigin(tileOf(c.x, c.y)),
    w = L.woods;
  const wx = ox + w.cx,
    wy = oy + w.cy,
    d = Math.hypot(wx - c.x, wy - c.y);
  if (d < 450) {
    const k = Math.max(0, 1 - (w.rx * 0.6) / d);
    return [c.x + (wx - c.x) * k, c.y + (wy - c.y) * k];
  }
  return null;
}
// last-resort rescue: nearest dry, road-free spot (spiral search on the 10 px grid)
export function nearestDry(x, y) {
  for (let r = 1; r < 40; r++)
    for (let k = 0; k < 8 * r; k++) {
      const a = (k / (8 * r)) * 6.283,
        X = x + Math.cos(a) * r * MRES,
        Y = y + Math.sin(a) * r * MRES;
      if (X > 4 && Y > 4 && X < W - 4 && Y < H - 4 && !water(X, Y) && !inRoad(X, Y)) return [X, Y];
    }
  return [x, y];
}
// anyone who has tried to move but gone nowhere for a while gets lifted out to dry ground near their goal
export function unstick(a, tx, ty, every) {
  if ((S.tick + (a.id || 0)) % every) return false;
  const moved = a.ux == null ? 99 : Math.hypot(a.x - a.ux, a.y - a.uy);
  a.ux = a.x;
  a.uy = a.y;
  if (moved >= 8 || Math.hypot(tx - a.x, ty - a.y) < 6) return false;
  const [nx, ny] = nearestDry(a.x + (tx - a.x) * 0.5, a.y + (ty - a.y) * 0.5);
  a.x = nx;
  a.y = ny;
  a.av = 0;
  a.avN = 0;
  S.rescues = (S.rescues || 0) + 1;
  return true;
}
// steer around water by following its edge on one consistent side (picking a side fresh each step made walkers dither at the shore)
export function moveAround(x, y, nx, ny, a) {
  if (water(x, y)) return [nx, ny]; // already wet (shouldn't happen): always allowed to wade out
  if (!water(nx, ny)) {
    if (a) {
      if (a.avT > 0) a.avT--;
      else {
        a.av = 0;
        a.avN = 0;
        a.avL = 250;
      }
    }
    return [nx, ny];
  }
  const dx = nx - x,
    dy = ny - y;
  if (a && !a.av) a.av = SR() < 0.5 ? 1 : -1;
  // no way round on this side yet (a long stream, or the map edge): turn back and search the other way, twice as far each time
  // (avN counts from 0 when missing: only cats are created with it, and ++ on a missing field gives NaN, which never turned back; NOTES.md, 2026-12-20)
  if (a && (a.avN = (a.avN || 0) + 1) > (a.avL || 250)) {
    a.av = -a.av;
    a.avN = 0;
    a.avL = (a.avL || 250) * 2;
  }
  const sg = a ? a.av : 1;
  for (let k = 1; k <= 8; k++) {
    const t = sg * k * 0.4,
      ca = Math.cos(t),
      sa = Math.sin(t),
      tx = x + dx * ca - dy * sa,
      ty = y + dx * sa + dy * ca;
    if (!water(tx, ty)) {
      if (a) a.avT = 60;
      return [tx, ty];
    }
  }
  if (a) a.av = -sg;
  return [x, y];
}
