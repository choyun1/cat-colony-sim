//# Senses, sleep debt and catnaps, newCat (every field a cat starts with),
//# spawning mice and birds, cat names and life events, and small helpers
//# about cats.
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

import { TY, DAY, P, SR, rnd, clamp, gauss } from './constants.js';
import { S } from './shared-state.js';
import { LY, K } from './map/tiles.js';
import { tileOf, tileOrigin, inRoad, inMeadow, patchAt, inWoods, water } from './routing.js';
import {
  wetNow,
  inCrop,
  safeSpot,
  refuge,
  seasonValue,
  night,
  dayNumber,
  fieldSpot,
} from './weather.js';
import { express, founderGenes, founderCoat, coatOf } from './genetics.js';
import { YEAR, WEAN_A, ADULT, poseFor } from './disease-and-life-cycle.js';
import { underCover } from './movement.js';

// ---------- senses ----------
export const sightRange = (c, nt) =>
  220 * c.tr.sen * (nt ? 0.75 : 1) * (1 - 0.25 * wetNow()) * (c._pe && !c.moving ? 1.3 : 1);
export const hearingRange = c => 70 * c.tr.sen * (1 - 0.5 * wetNow());
export const stillPreyRange = (c, nt, p) =>
  Math.max(
    (110 + 70 * c.tr.cau) *
      c.tr.sen *
      (nt ? 0.75 : 1) *
      (inMeadow(p.x, p.y)
        ? seasonValue([0.7, 0.65, 0.85, 1], 0.7)
        : inCrop(p.x, p.y)
          ? S.harvested
            ? 1
            : 0.55
          : 1) *
      (1 - 0.5 * S.snow) *
      (p.hid ? 0.2 : 1) *
      (p.nest ? 0.4 : 1),
    45 * c.tr.sen * (p.hid ? 0.2 : 1) * (p.nest ? 0.5 : 1),
  );
// sleep debt: how far past ready-for-bed a cat has been kept up (1 = a whole day overdue); slows it, dulls it, shortens its temper
export const tiredness = c => clamp(((c.sd || 0) - 0.25) / 0.75, 0, 1); // penalties: none for the first 6 hours owed, full at a day
export const sleepDebt = c => Math.min(1, c.sd || 0); // how much sleep is owed (drives catnaps)
export const threatRange = (c, nt) =>
  Math.max(sightRange(c, nt) * 0.6, hearingRange(c)) *
  (0.5 + c.tr.cau) *
  (hasPlotArmor(c) ? 1.4 : 1) *
  (1 - 0.3 * tiredness(c));
// catnaps: an hour or two dozing somewhere fairly safe, for a cat that won't or can't go to bed properly
export const napLen = () => Math.round(rnd(0.04, 0.09) * DAY);
export function napTry(c) {
  if (safeSpot(c) || c.perchOn || (!night() && underCover(c))) {
    c.sleep = true;
    c.napT = S.tick + napLen();
    c.pose = poseFor(c, false);
    c.tgt = null;
    c.moving = false;
    c.v = 0;
    S.catnaps = (S.catnaps || 0) + 1;
    return true;
  }
  const r = refuge(c, 120);
  if (r) {
    c.tgt = { k: 'bed', x: r[0], y: r[1], with: null, t0: S.tick, nap: 1 };
    return true;
  }
  return false;
}

export function newCat(t, x, y, E, ab, G, cg, fem) {
  const c = {
    id: S.nid++,
    joinT: S.tick || 0,
    rec: new Map(),
    kn: new Map(),
    t,
    x,
    y,
    E: E ?? rnd(60, 90),
    ab: ab ?? clamp(1 + gauss() * 0.25, 0.45, 1.7),
    dom: 0,
    age: Math.floor(ADULT + SR() ** 1.6 * 5 * YEAR),
    life: rnd(9, 15) * YEAR,
    // when a male may leave home (step()): real toms go at 1 to 3 years, in one colony all between 1 and 2
    // (Liberg 2000; docs/SOURCES.md, area 6)
    leaveHomeAge: Math.round(rnd(1, 2) * YEAR),
    cool: Math.floor(rnd(0, 1100)),
    neut: false,
    hx: x,
    hy: y,
    tgt: null,
    dec: Math.floor(rnd(0, 15)),
    fr: new Map(),
    mem: new Map(),
    looked: null,
    rf: 0,
    nm: -1e9,
    wait: 0,
    sp: rnd(0, 0.6),
    sleep: false,
    pile: 0,
    dead: null,
    head: rnd(0, 6.28),
    chase: 0,
    sk: clamp(0.55 + gauss() * 0.15, 0.15, 0.95),
    pl: 0,
    pcool: 0,
    para: rnd(0.2, 0.6),
    wc: 0,
    gr: 0,
    grO: null,
    grq: null,
    ateT: -99,
    fem: fem ?? SR() < 0.5,
    bc: 1,
    _et: null,
    _ex: 0,
    _ey: 0,
    _sh: false,
    _tr: false,
    _wd: false,
    abscess: false,
    amb: null,
    av: 0,
    avL: 0,
    avN: 0,
    avT: 0,
    carryK: null,
    carryT: 0,
    carryV: 0,
    court: null,
    courtCool: 0,
    crossFrom: null,
    dadId: null,
    dadName: null,
    momName: null,
    dads: null,
    estrus: 0,
    fl: null,
    froze: 0,
    fedT: 0,
    felv: 0,
    felvEnd: 0,
    felvImm: false,
    fiv: 0,
    grRole: null,
    hc: 0,
    held: false,
    hs: null,
    ign: null,
    inH: false,
    inTrap: null,
    lastNurse: 0,
    leaveX: 0,
    leaveY: 0,
    leaving: false,
    litter: null,
    margin: null,
    mates: null,
    mc: null,
    mom: null,
    moving: false,
    nOff: null,
    naps: 0,
    nest: null,
    nestHid: false,
    nestPos: null,
    nick: null,
    nurseT: 0,
    old: 0,
    pet: false,
    pose: null,
    preg: 0,
    ref: 0,
    ref2: 0,
    shel: null,
    sprayed: 0,
    starving: false,
    suitors: null,
    trapShy: false,
    uri: 0,
    uriImm: 0,
    ux: null,
    uy: null,
    v: 0,
    vacc: false,
    wetT: 0,
    woke: 0,
    via: null,
    _vt: null,
    emi: 0,
    kin: null,
    hero: false,
    line: 0,
    wound: 0,
    G: null,
    tr: null,
    cg: null,
    coat: null,
    tame0: 0,
    // Fields that other code creates on first use. They start here as
    // undefined, which reads exactly like a missing field (no code checks
    // whether a cat has a field, lists a cat's fields or copies a whole
    // cat), so behavior is unchanged. Creating every field up front gives
    // all cats the same layout in memory, which lets the browser's
    // compiler keep step() and choose() optimized (NOTES.md, 2026-12-21).
    eh: undefined,
    hyd: undefined,
    hungT: undefined,
    _pe: undefined,
    _wf: undefined,
    _hw: undefined,
    commitT: undefined,
    drinkT: undefined,
    rt: undefined,
    lg: undefined,
    napT: undefined,
    dryT: undefined,
    sd: undefined,
    huntSpot: undefined,
    perchT: undefined,
    perchOn: undefined,
    hsT: undefined,
    hsM: undefined,
    hwx: undefined,
    hwy: undefined,
    avoid: undefined,
    avoidT: undefined,
    movedIn: undefined,
    carriedBy: undefined,
    onGuard: undefined,
    pushedOut: undefined,
    dogFear: undefined,
    moveOffT: undefined,
    lastMove: undefined,
    moveNest: undefined,
    carryKit: undefined,
    carryP: undefined,
    badW: undefined,
    vocT: undefined,
  };
  c.G = G || founderGenes(t);
  c.tr = express(c);
  if (!c.fem) c.tr.ab = Math.min(1.9, c.tr.ab * 1.15);
  if (ab != null) {
    c.tr.ab = ab;
  }
  c.line = c.id;
  c.wound = 0;
  if (!G && P.dis && S) {
    if (SR() < 0.03) {
      c.felv = S.tick - rnd(0, 1) * YEAR || 1;
      c.felvEnd = c.felv + rnd(1, 3) * YEAR;
    }
    if (SR() < (c.fem ? 0.01 : 0.06)) c.fiv = S.tick - rnd(0, 4) * YEAR || 1;
  }
  c.ab = c.tr.ab;
  c.cg = cg || founderCoat(c.fem);
  c.coat = coatOf(c.cg);
  c.tame0 = c.tr.tame;
  return c;
}
export function homeSpot(t, ti) {
  ti = ti ?? Math.floor(rnd(0, K * K));
  const [ox, oy] = tileOrigin(ti),
    L = LY[ti];
  if (TY[t].soc > 0.3 && L.sheds.length && SR() < 0.4) {
    const s = L.sheds[Math.floor(rnd(0, L.sheds.length))];
    return [ox + s.x + s.w / 2 + rnd(-50, 50), oy + s.y + s.h / 2 + rnd(-40, 40)];
  }
  for (let i = 0; i < 30; i++) {
    const [x, y] = fieldSpot(ti);
    if (
      !(inWoods(x, y) && SR() < 0.7) &&
      (TY[t].soc >= 0 || Math.hypot(x - ox - L.house[0], y - oy - L.house[1]) > 250)
    )
      return [x, y];
  }
  return fieldSpot(ti);
}
export function sheltered(c) {
  const L = patchAt(c.hx, c.hy),
    [ox, oy] = tileOrigin(tileOf(c.hx, c.hy));
  return L.sheds.some(s => Math.hypot(ox + s.x + s.w / 2 - c.hx, oy + s.y + s.h / 2 - c.hy) < 120);
}
export function spawnPrey(ti) {
  ti = ti ?? Math.floor(rnd(0, K * K));
  const [ox, oy] = tileOrigin(ti),
    L = LY[ti];
  let x,
    y,
    r = SR();
  if (L.crop && r < 0.25) {
    x = ox + L.crop.x + rnd(4, L.crop.w - 4);
    y = oy + L.crop.y + rnd(4, L.crop.h - 4);
    r = 2;
  }
  if (r === 2) {
  } else if (r < 0.45) {
    for (let i = 0; i < 25; i++) {
      x = ox + rnd(10, 990);
      y = oy + rnd(10, 640);
      if (inMeadow(x, y)) break;
    }
  } else if (r < 0.6) {
    const a = rnd(0, 6.28),
      q = Math.sqrt(SR()) * 0.9;
    x = ox + clamp(L.woods.cx + Math.cos(a) * L.woods.rx * q, 5, 995);
    y = oy + clamp(L.woods.cy + Math.sin(a) * L.woods.ry * q, 5, 645);
  } else if (r < 0.7 && L.hedges.length) {
    const h = L.hedges[Math.floor(rnd(0, L.hedges.length))],
      i = 1 + Math.floor(rnd(0, h.length - 1)),
      t = SR();
    x = ox + h[i - 1][0] + (h[i][0] - h[i - 1][0]) * t + rnd(-6, 6);
    y = oy + h[i - 1][1] + (h[i][1] - h[i - 1][1]) * t + rnd(-6, 6);
  } else [x, y] = fieldSpot(ti);
  if (water(x, y) || inRoad(x, y)) return;
  S.prey.push(newPrey(x, y, rnd(0, 0.2)));
}
// one fixed shape for every mouse and bird, so the engine keeps them fast
export function newPrey(x, y, fear, bird) {
  return {
    x,
    y,
    id: S.nid++,
    h: bird ? 0 : rnd(0, 6.28),
    stam: 60,
    wx: x,
    wy: y,
    fear: fear || 0,
    run: 0,
    hid: false,
    hedge: false,
    nest: false,
    z: null,
    gone: 0,
    bird: !!bird,
    life: 0,
  };
}
export const catName = o => (o.mc ? o.mc.name : TY[o.t].k + ' #' + o.id);
export function logEvent(c, key, text, stat) {
  if (text) {
    const d = dayNumber(),
      l = c.lg || (c.lg = []);
    if (!(l[0] && l[0].d === d && l[0].k === key)) {
      l.unshift({ d, k: key, text });
      if (l.length > 3) l.pop();
    }
  }
  if (!c.mc) return;
  if (stat) c.mc.st[stat] = (c.mc.st[stat] || 0) + 1;
  if (!text) return;
  const d = dayNumber();
  if (c.mc.last[key] === d) return;
  c.mc.last[key] = d;
  c.mc.log.unshift({ d, text });
  if (c.mc.log.length > 9) c.mc.log.pop();
}
export function makeMC(c, name, coat) {
  c.mc = { name, coat, st: {}, last: {}, log: [], end: null };
}
export const hasPlotArmor = c => P.armor && c.hero;
export const fightAbility = c =>
  c.ab *
    (0.75 + 0.25 * c.bc) *
    (c.age < 2 * ADULT ? 0.7 + (0.3 * Math.max(0, c.age - WEAN_A)) / (2 * ADULT - WEAN_A) : 1) *
    (1 - 0.3 * (c.wound || 0)) *
    (1 - 0.35 * (c.old || 0)) +
  (hasPlotArmor(c) ? 0.35 : 0);
export const friend = (a, b) => a.fr.get(b.id) || 0;
export const TYPE_PLAYFULNESS = [0.25, 1, 0.6, 0.45, 0.2, 0.15];
