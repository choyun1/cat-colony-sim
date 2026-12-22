//# Neighbors and their complaints, and makeCarer (one caretaker per patch,
//# with a personality, tastes and a memory of cats).
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

import { TY, P, SR, mulberry } from './constants.js';
import { S } from './shared-state.js';
import { LY, K } from './map/tiles.js';
import { tileOf, tileOrigin, inRoad, water } from './routing.js';
import { night, dayNumber, fieldSpot } from './weather.js';
import { HUMAN_NAMES } from './disease-and-life-cycle.js';
import { caretakerLog } from './caretaker-lives.js';
import { nearestDry } from './movement.js';

// (sources for the people rates, and which ones are tuning guesses: docs/SOURCES.md, area 5)
// one caretaker lives in each patch's house, with a personality, tastes and a memory of individual cats
// The people living near each colony. Annoyance builds from four sources and fades over a few days; past the neighbor's
// tolerance they complain. Each complaint leaves a grudge that lowers that tolerance for good.
export const NEIGHBOR_RANGE = { farm: 180, suburb: 110, ind: 150, city: 75 },
  NEIGHBOR_TOLERANCE = { farm: 1.8, suburb: 1, ind: 1.3, city: 1.1 },
  ANIMAL_CONTROL_RESPONSE = { farm: 0.35, suburb: 0.8, ind: 0.6, city: 0.5 },
  ANIMAL_CONTROL_POLICY = { farm: 'remove', suburb: 'std', ind: 'std', city: 'rtf' },
  COMPLAINT_CAUSES = {
    body: 'a dead cat by the house',
    noise: 'cats yowling and fighting at night',
    mess: 'cats spraying, digging and drawing raccoons',
    crowd: 'too many cats',
  };
export function makeNeighbors() {
  S.nbrs = [];
  S.tnrPush = LY.map(() => 0);
  for (let ti = 0; ti < K * K; ti++) {
    const rg = mulberry(P.seed * 313 + ti * 71 + 9),
      L = LY[ti],
      [ox, oy] = tileOrigin(ti),
      homes = [];
    const ctr = b => [ox + b.x + b.w / 2, oy + b.y + b.h];
    if (L.kind === 'suburb') for (const b of L.sheds) if (b.k === 'house') homes.push(ctr(b));
    if (L.kind === 'ind') for (const b of L.sheds) if (b.k === 'wh') homes.push(ctr(b));
    if (L.kind === 'farm') {
      for (const b of L.sheds) if (b.k === 'barn') homes.push(ctr(b));
      homes.push(fieldSpot(ti, rg));
    }
    if (L.kind === 'city') {
      const bl = (L.blocks || []).map(ctr),
        st = S.stn.filter(s => s.ti === ti);
      bl.sort(
        (a, b) =>
          Math.min(...st.map(s => Math.hypot(a[0] - s.x, a[1] - s.y))) -
          Math.min(...st.map(s => Math.hypot(b[0] - s.x, b[1] - s.y))),
      );
      homes.push(...bl.slice(0, 5));
      for (let i = 0; i < 3 && bl.length > 5; i++)
        homes.push(bl[5 + Math.floor(rg() * (bl.length - 5))]);
    }
    const hh = [ox + L.house[0], oy + L.house[1]];
    for (let [x, y] of homes.filter(h => Math.hypot(h[0] - hh[0], h[1] - hh[1]) > 60).slice(0, 8)) {
      if (water(x, y) || inRoad(x, y)) [x, y] = nearestDry(x, y);
      const z = (rg() + rg() + rg() - 1.5) * 1.4;
      S.nbrs.push({
        ti,
        x,
        y,
        id: S.nid++,
        name: HUMAN_NAMES[Math.floor(rg() * HUMAN_NAMES.length)],
        biz: L.kind === 'ind',
        tol: NEIGHBOR_TOLERANCE[L.kind] * Math.exp(0.6 * z),
        grudge: 0,
        c: { body: 0, noise: 0, mess: 0, crowd: 0 },
        lastC: -99,
        complaints: 0,
        talked: 0,
      });
    }
  }
}
export const complaintThreshold = n => 100 * n.tol * (1 - n.grudge),
  annoyanceTotal = n => n.c.body + n.c.noise + n.c.mess + n.c.crowd;
export const addAnnoyance = (x, y, ti, k, v, rr = 1) => {
  if (!P.ac || !S.nbrs) return;
  for (const n of S.nbrs)
    if (
      n.ti === ti &&
      Math.abs(n.x - x) < NEIGHBOR_RANGE[LY[ti].kind] * rr &&
      Math.hypot(n.x - x, n.y - y) < NEIGHBOR_RANGE[LY[ti].kind] * rr
    )
      n.c[k] += v;
};
export const addNoise = (x, y, v) =>
  addAnnoyance(x, y, tileOf(x, y), 'noise', v * (night() ? 1 : 0.35));
export function neighborComplains(n) {
  const ti = n.ti,
    kind = LY[ti].kind,
    day = dayNumber();
  let cause = 'crowd',
    m = -1;
  for (const k in n.c)
    if (n.c[k] > m) {
      m = n.c[k];
      cause = k;
    }
  const cr = S.carers && S.carers[ti],
    ok = cr && !cr.vacant && !(cr.away >= day);
  n.lastC = day;
  if (ok && SR() < 0.4 * (cr.gen || 1) * (1 - n.grudge)) {
    n.talked++;
    S.talked = (S.talked || 0) + 1;
    n.grudge = Math.min(0.6, n.grudge + 0.04);
    for (const k in n.c) n.c[k] *= 0.4;
    caretakerLog(
      cr,
      'Talked ' + n.name + ' out of calling animal control about ' + COMPLAINT_CAUSES[cause],
    );
    return;
  }
  n.complaints++;
  n.grudge = Math.min(0.6, n.grudge + 0.12);
  for (const k in n.c) n.c[k] *= 0.3;
  const ck = 'cmp' + cause[0].toUpperCase() + cause.slice(1);
  S[ck] = (S[ck] || 0) + 1;
  if (ok)
    caretakerLog(
      cr,
      n.name +
        (n.biz ? ' at the warehouse' : '') +
        ' called animal control about ' +
        COMPLAINT_CAUSES[cause],
    );
  // animal control comes less often to a patch it has just dealt with
  S.acLast = S.acLast || {};
  if (SR() < ANIMAL_CONTROL_RESPONSE[kind] * (day - (S.acLast[ti] ?? -99) < 10 ? 0.2 : 1)) {
    S.acDue.push({ ti, x: n.x, y: n.y });
    S.acLast[ti] = day;
  }
  if (!ok) return;
  // the caretaker's response: move a bowl away from that house, and clean up and trap more cats for neutering for a while
  const R = NEIGHBOR_RANGE[kind],
    near_ = S.act.filter(s => s.ti === ti && Math.hypot(s.x - n.x, s.y - n.y) < R * 1.4);
  if (near_.length) {
    const s0 = near_[0];
    let best = null,
      bd = -1;
    for (let i = 0; i < 12; i++) {
      const p = fieldSpot(ti);
      if (Math.hypot(p[0] - cr.home[0], p[1] - cr.home[1]) > 420) continue;
      const d = Math.min(
        ...S.nbrs.filter(o => o.ti === ti).map(o => Math.hypot(o.x - p[0], o.y - p[1])),
      );
      if (d > bd) {
        bd = d;
        best = p;
      }
    }
    // cats already on their way to the bowl drop that trip too: their target point was the old spot, where they waited and starved (NOTES.md, 2026-12-21)
    if (best && bd > R * 1.2) {
      s0.x = best[0];
      s0.y = best[1];
      for (const k of S.cats) {
        k.kn.delete(s0);
        k.mem.delete(s0);
        if (k.tgt && k.tgt.s === s0) {
          k.tgt = null;
          k.dec = 0;
        }
      }
      S.bowlsMoved = (S.bowlsMoved || 0) + 1;
      caretakerLog(cr, 'Moved a feeding station away from ' + n.name + "'s");
    }
  }
  cr.clean = day + 5;
  S.tnrPush[ti] += 3;
}
export function makeCarer(ti, gnum = 0) {
  const rg = mulberry(P.seed * 131 + ti * 977 + 5 + gnum * 7919),
    [ox, oy] = tileOrigin(ti),
    L = LY[ti],
    R = (a, b) => a + rg() * (b - a);
  let home = [ox + L.house[0] + 33, oy + L.house[1] + 52];
  if (water(...home) || inRoad(...home)) home = nearestDry(...home);
  return {
    kind: 'care',
    ti,
    id: S.nid++,
    name: HUMAN_NAMES[Math.floor(rg() * HUMAN_NAMES.length)],
    home,
    x: home[0],
    y: home[1],
    inside: true,
    gen: R(0.7, 1.3) * (L.kind === 'farm' || L.kind === 'suburb' ? 1.2 : 1),
    hardy: R(0, 1),
    rel: R(0.75, 1),
    start: R(0.04, 0.12),
    punct: R(0, 1),
    pat: Math.round(R(30, 90)),
    fav: R(0, 1),
    taste: TY.map(() => Math.exp((rg() - 0.5) * 0.9)),
    mem: new Map(),
    log: [],
    route: [],
    wait: 0,
    rounds: 0,
    missed: 0,
    fed: 0,
    named: 0,
    today: -1,
    todayStart: 0.08,
    gnum,
    age0: Math.round(gnum ? R(25, 65) : R(30, 75)),
  };
}
