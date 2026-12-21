//# Bowl raiders and other predators: starting numbers, where they come from,
//# cover.
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

import { P, SR, rnd, clamp } from './constants.js';
import { S } from './shared-state.js';
import { LY, W, H } from './map/tiles.js';
import { tileOf, tileOrigin, inRoad, inWoods, water } from './routing.js';
import { inPile, inHedge, nearBuilt } from './weather.js';
import { nearestDry } from './movement.js';

// ---------- wildlife: bowl raiders and other predators ----------
// starting numbers per patch by landscape: raccoons, opossums, skunks, foxes, and resident stray dogs (old city only)
export const WILD_START_COUNTS = {
    farm: [2, 1, 1, 1, 0],
    suburb: [2, 1, 1, 1, 0],
    ind: [2, 1, 0, 1, 0],
    city: [0, 0, 0, 0, 3],
  },
  WILD_KINDS = ['raccoon', 'opossum', 'skunk', 'fox', 'dog'];
export const WILD = {
  raccoon: { sp: 1.5, eat: 0.3, need: 22, r: 45, col: '#7d7a76' },
  opossum: { sp: 1.1, eat: 0.15, need: 14, r: 0, col: '#d9d4cc' },
  skunk: { sp: 1.1, eat: 0.15, need: 12, r: 32, col: '#1c1c1e' },
  fox: { sp: 2.4, col: '#c8642a' },
  dog: { sp: 2.7, col: '#a07850' },
};
// where a night visitor comes from: the edge of the woods, or (raccoons) the scraps
// cover a raider can hole up in: a brush pile, a hedge, the woods, or under a shed or porch
export const coverNear = (x, y, R, ti) => {
  let best = null,
    bd = 1e9;
  for (let i = 0; i < 18; i++) {
    const a = rnd(0, 6.28),
      r = rnd(R * 0.25, R),
      px = clamp(x + Math.cos(a) * r, 8, W - 8),
      py = clamp(y + Math.sin(a) * r, 8, H - 8);
    if ((ti != null && tileOf(px, py) !== ti) || water(px, py) || inRoad(px, py)) continue;
    if (!(inPile(px, py) || inHedge(px, py) || inWoods(px, py) || nearBuilt(px, py, 4))) continue;
    const d = Math.hypot(px - x, py - y);
    if (d < bd) {
      bd = d;
      best = [px, py];
    }
  }
  return best;
};
export function denSpot(ti, kind) {
  const [ox, oy] = tileOrigin(ti),
    L = LY[ti];
  // opossums, skunks and some raccoons use whatever den is handy near the food: a brush pile, a hedge, under a shed
  if (kind !== 'fox' && SR() < 0.6) {
    const f = S.act.concat(P.scraps ? S.dumps : []).filter(s => s.ti === ti);
    if (f.length) {
      const s = f[Math.floor(rnd(0, f.length))],
        c = coverNear(s.x, s.y, 220, ti);
      if (c) return c;
    }
  }
  if (kind === 'raccoon' && SR() < 0.4)
    return [ox + L.dump[0] + rnd(-30, 30), oy + L.dump[1] + rnd(-30, 30)];
  const w = L.woods,
    a = rnd(0, 6.28);
  let x = ox + w.cx + Math.cos(a) * w.rx * 0.85,
    y = oy + w.cy + Math.sin(a) * w.ry * 0.85;
  x = clamp(x, 8, W - 8);
  y = clamp(y, 8, H - 8);
  if (water(x, y) || inRoad(x, y)) [x, y] = nearestDry(x, y);
  return [x, y];
}
export function spawnWild(kind, ti, x, y, life) {
  const [ox, oy] = tileOrigin(ti);
  S.wild.push({
    kind,
    ti,
    x,
    y,
    hx: x,
    hy: y,
    ox,
    oy,
    wx: ox + rnd(80, 920),
    wy: oy + rnd(60, 590),
    full: 0,
    age: 0,
    life: life || 1e9,
    id: S.nid++,
    h: 0,
  });
  if (kind === 'dog') {
    const a = S.wild[S.wild.length - 1],
      u = SR();
    a.drive = LY[ti].kind === 'city' ? 0.05 + 0.6 * u * u : 0.35 + 0.65 * u;
    a.known = new Map();
  }
}
const wildDeath = { raccoon: 'Killed by a raccoon', fox: 'Taken by a fox', dog: 'Killed by a dog' };
