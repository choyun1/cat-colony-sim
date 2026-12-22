//# The archive of every cat that has lived, and bodies left behind.
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

import { TY, SR } from './constants.js';
import { S } from './shared-state.js';
import { LY } from './map/tiles.js';
import { tileOf, tileOrigin, inRoad, inWoods } from './routing.js';
import { inPile, inHedge } from './weather.js';
import { ADULT } from './disease-and-life-cycle.js';
import { addAnnoyance } from './people.js';
import { shelterFor } from './movement.js';

// ---------- archive: every cat that has lived here, for family trees, female lines and the CSV export ----------
export function archiveAdd(c) {
  if (!S.arch) S.arch = new Map();
  let a = S.arch.get(c.id);
  if (a) return a;
  const mom = c.mom || null;
  a = {
    id: c.id,
    t: c.t,
    fem: c.fem,
    coat: c.coat ? c.coat.name : '',
    col: TY[c.t].col,
    momId: mom ? mom.id : null,
    dadId: c.dadId ?? null,
    line: c.line,
    born: S.tick - c.age,
    seen: S.tick,
    origin: mom ? 'born here' : S.tick < 2 ? 'founder' : c.pet ? 'dumped pet' : 'moved in',
    died: null,
    cause: null,
    kids: [],
    name: c.mc ? c.mc.name : null,
    nick: c.nick || null,
    tr: { ...c.tr },
    neut: false,
    age: c.age,
  };
  S.arch.set(c.id, a);
  for (const pid of [a.momId, a.dadId])
    if (pid != null) {
      const p = S.arch.get(pid);
      if (p) p.kids.push(c.id);
    }
  return a;
}
export function leaveBody(c) {
  if (!S.bodies) S.bodies = [];
  const hide =
    ['Disease', 'Cat flu', 'FeLV', 'Old age', 'Starved', 'Dehydration', 'Fight injury'].includes(
      c.dead,
    ) &&
    !c.nest &&
    SR() < 0.65;
  let x = c.x,
    y = c.y;
  if (hide) {
    const r = shelterFor(c);
    if (r && Math.hypot(r[0] - x, r[1] - y) < 200) {
      x = r[0];
      y = r[1];
    }
  }
  const ti = tileOf(x, y),
    L = LY[ti],
    [ox, oy] = tileOrigin(ti),
    road = inRoad(x, y),
    nearB =
      Math.hypot(x - ox - L.house[0], y - oy - L.house[1]) < 170 ||
      L.sheds.some(b => Math.hypot(x - ox - b.x - b.w / 2, y - oy - b.y - b.h / 2) < 110);
  const spot = road
    ? 'road'
    : (!hide && !inWoods(x, y) && !inHedge(x, y) && !inPile(x, y)) || (nearB && !hide)
      ? 'yard'
      : 'cover';
  S.bodies.push({
    x,
    y,
    ti,
    t: S.tick,
    food: c.age < ADULT ? 6 : 22,
    kit: c.age < ADULT,
    id: c.id,
    cause: c.dead,
    spot,
    col: c.coat ? c.coat.base : '#888',
    fresh: true,
  });
  S.bodyN = (S.bodyN || 0) + 1;
  if (spot !== 'cover') addAnnoyance(x, y, ti, 'body', c.age < ADULT ? 18 : 30, 1.3);
}
export function bodyNear(x, y, r, ti) {
  let best = null,
    bd = r;
  for (const b of (S.bodies || []).concat(S.left || [])) {
    if (b.gone || b.food <= 0 || (ti != null && b.ti !== ti)) continue;
    const d = Math.hypot(b.x - x, b.y - y);
    if (d < bd) {
      bd = d;
      best = b;
    }
  }
  return best ? [best, bd] : null;
}
export function archiveDeath(c) {
  const a = archiveAdd(c);
  a.died = S.tick;
  a.cause = c.dead;
  a.neut = !!c.neut;
  if (c.nick) a.nick = c.nick;
  a.age = c.age;
  a.last = {
    bc: c.bc ?? 1,
    E: c.E,
    sk: c.sk,
    rf: c.rf || 0,
    tr: { ...c.tr },
    health:
      [
        c.uri > 0 ? 'cat flu' : '',
        c.felv ? 'FeLV+' : '',
        c.fiv ? 'FIV+' : '',
        c.vacc ? 'vaccinated' : '',
        c.wound > 0.15 ? (c.abscess ? 'abscess' : 'wounded') : '',
        c.old > 0 ? 'elderly' : '',
        c.hyd != null && c.hyd < 0.2 ? 'dehydrated' : '',
        c.preg > 0 ? 'pregnant' : '',
      ]
        .filter(Boolean)
        .join(', ') || 'healthy',
  };
  if (c.mc) {
    a.log = c.mc.log.slice(0, 14);
    a.st = { ...c.mc.st };
  }
}
export const archiveName = a =>
  a ? a.name || (a.nick ? '“' + a.nick + '”' : TY[a.t].k + ' #' + a.id) : '';
// Generations already worked out, by archive record. Kept outside the record: the panels ask for generations while drawing, and
// drawing must not change the simulation's state (NOTES.md, 2026-12-22).
const generations = new WeakMap();
export function archiveGeneration(a) {
  if (!a) return 0;
  if (generations.has(a)) return generations.get(a);
  const m = a.momId != null ? S.arch.get(a.momId) : null;
  const g = m ? archiveGeneration(m) + 1 : 0;
  generations.set(a, g);
  return g;
}
