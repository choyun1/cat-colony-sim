//# Contagious disease (cat flu, FeLV, FIV), body condition and coming into
//# heat, the life-cycle clock (YEAR and ages), nests and litters, mothers
//# defending kittens, play, sleep poses, eating, injuries, and the name
//# lists.
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

import { TW, TH, DAY, BOUT, P, SR, rnd, clamp } from './constants.js';
import { view } from './view-hooks.js';
import { S } from './shared-state.js';
import { LY, W, H } from './map/tiles.js';
import { tileOf, tileOrigin, inRoad, water } from './routing.js';
import { wetNow, inShed, seasonValue, night } from './weather.js';
import { catName, logEvent, hasPlotArmor, friend } from './cats.js';
import { BODY_RESERVE } from './genetics.js';
import { sameLine } from './toms-and-queens.js';
import { addNoise } from './people.js';
import { overlayGrids, addToOverlay } from './overlays-and-records.js';

// ---------- contagious disease ----------
// Where each disease rate comes from, or that it is a tuning guess: docs/SOURCES.md, area 1.
// Cat flu lasts 500 to 1,200 ticks at the default season length of 10 days, where a year is 24,000 ticks:
// 1.1 to 2.6 weeks of the sim's year (a week being 1/52 of YEAR). Sick cats shed herpesvirus for up to
// 3 weeks (Thiry 2009; docs/SOURCES.md, area 1). The length scales with YEAR, so it stays 1.1 to 2.6 weeks
// at any season length, and CAT_FLU_RATE_SCALE scales the per-tick spread, death and energy-drain values
// the other way, so that one illness costs the same at any season length (NOTES.md, 2026-12-21). Both are
// exactly 1 at the default.
const DEFAULT_YEAR_TICKS = 24000;
export const catFluRateScale = () => DEFAULT_YEAR_TICKS / YEAR;
export function infectURI(c, src) {
  if (c.uri > 0 || c.uriImm > S.tick || c.dead) return;
  c.uri = Math.round(rnd(500, 1200) * (YEAR / DEFAULT_YEAR_TICKS));
  S.uriCases = (S.uriCases || 0) + 1;
  logEvent(c, 'uri', 'Caught cat flu' + (src ? ' from ' + catName(src) : ''));
}
export function infectFeLV(c) {
  if (c.felv || c.vacc || c.felvImm || c.dead) return;
  if (SR() < (c.age < WEAN_A ? 0.7 : c.age < ADULT ? 0.4 : 0.15)) {
    c.felv = S.tick || 1;
    // most kittens infected before weaning fade within weeks to a few months; older cats live on for a year or more
    c.felvEnd =
      S.tick +
      (c.age < WEAN_A && SR() < 0.75 ? rnd(0.04, 0.3) : c.age < ADULT ? rnd(0.5, 2.5) : rnd(1, 3)) *
        YEAR;
    S.felvCases = (S.felvCases || 0) + 1;
    logEvent(c, 'felv', 'Infected with FeLV');
  } else c.felvImm = true;
}
function infectFIV(c) {
  if (c.fiv || c.dead) return;
  c.fiv = S.tick || 1;
  S.fivCases = (S.fivCases || 0) + 1;
  logEvent(c, 'fiv', 'Infected with FIV from a bite');
}
// FeLV and (later on) FIV weaken the immune system. FIV's effect is small: FIV-positive cats' median
// survival after the first test was 4.9 years against 6.0 for negative cats, and not significantly
// different in two other groups (AAFP 2020 guidelines; docs/SOURCES.md, area 1), so 6.0 / 4.9, about 1.2
// (it was 2, a tuning guess; NOTES.md, 2026-12-21). FeLV's x3 is a tuning guess.
const FIV_ILLNESS_FACTOR = 1.2;
export const immunityFactor = c =>
  (c.felv && S.tick - c.felv > 0.3 * YEAR ? 3 : 1) *
  (c.fiv && S.tick - c.fiv > 3 * YEAR ? FIV_ILLNESS_FACTOR : 1);
// close contact between two cats: w is how close (1 grooming or nursing, .5 sleeping together, .2 just nearby, small for a shared bowl)
export function contact(a, b, w) {
  if (!P.dis) return;
  for (const [x, y] of [
    [a, b],
    [b, a],
  ]) {
    if (
      x.uri > 0 &&
      SR() <
        0.08 *
          catFluRateScale() *
          w *
          (y.age < ADULT ? 2 : 1) *
          (y.vacc ? 0.4 : 1) *
          (0.6 + 0.8 * (1 - y.bc)) *
          immunityFactor(y)
    )
      infectURI(y, x);
    if (x.felv && SR() < 0.012 * (w >= 1 ? 1 : w >= 0.5 ? 0.5 : w >= 0.2 ? 0.1 : w)) infectFeLV(y);
  }
}
export function felvLitterLoss(c) {
  c.E -= 15;
  c.cool = 500;
  c.dads = null;
  S.felvLost = (S.felvLost || 0) + 1;
  logEvent(c, 'kit', 'Lost her litter (FeLV)');
  return true;
}
export function bite(win, los) {
  if (!P.dis) return;
  if (win.felv && SR() < 0.15) infectFeLV(los);
  if (los.felv && SR() < 0.05) infectFeLV(win);
  if (win.fiv && !los.fiv && SR() < 0.12) infectFIV(los);
  if (los.fiv && !win.fiv && SR() < 0.03) infectFIV(win);
}
export const thinOf = c => Math.max(0, 1 - c.bc),
  fatOf = c => Math.max(0, c.bc - 1);
// how likely a queen is to come into heat, by her condition: none when clearly thin (40% reserves or less), rising in a straight line to full at 90% and above
export const fertility = c => clamp((Math.min(c.bc, 1) - 0.4) / 0.5, 0, 1);
export const desperation = c => clamp((30 - c.E) / 30, 0, 1) * 0.5 + thinOf(c) * 0.5;
// kittenhood: in the nest until NEST_A ticks old (living on milk), weaning until WEAN_A (following mom), then on their own
// the life cycle in fractions of a (simulated) year, so it scales with the season length: a simulated day is a real day of behavior,
// but the year is compressed (four seasons), so growing up, pregnancy and lifespan are set as shares of that year
// (sources for each value, in weeks and months of that year: docs/SOURCES.md, area 2)
export let YEAR = 24000,
  NEST_A = 1800,
  WEAN_A = 3840,
  ADULT = 10800;
// How readily an unneutered adult queen comes into heat; step() multiplies it by the climate's seasonal
// value, her fertility and crowding. 6.0 gives about 1.3 litters per breeding queen per year in the 32-map
// test (1.36 on the Mid-Atlantic map) against 1.4 in free-roaming queens in North Carolina (Nutter 2004;
// docs/SOURCES.md, area 2). It was 1.95 (1.10 litters a year). Higher values add little, because the
// breeding season limits how many litters fit in a year (NOTES.md, 2026-12-21).
export const BREED = 6.0;
export const setLifeClock = () => {
  YEAR = 4 * P.slen * DAY;
  NEST_A = Math.round(0.075 * YEAR);
  WEAN_A = Math.round(0.16 * YEAR);
  ADULT = Math.round(0.45 * YEAR);
};
// where a mother makes her nest: a shed or cat house, under a brush pile, just inside the woods, in a hedgerow, or failing that at home
export function finishMove(c) {
  const mv = c.moveNest;
  if (!mv || mv.pending) {
    c.moveNest = null;
    return;
  }
  for (const k of litterOf(c))
    if (k.nest && k.age < NEST_A) {
      k.carriedBy = null;
      k.nest = mv.to;
      k.nOff = [rnd(-5, 5), rnd(-4, 4)];
      k.nestHid = mv.hid;
    }
  c.carryKit = null;
  c.nestPos = mv.to;
  c.moveNest = null;
  if (c.tgt && (c.tgt.k === 'fetch' || c.tgt.k === 'den')) c.tgt = null;
  c.dec = 0;
  S.moveCut = (S.moveCut || 0) + 1;
}
export const youngOf = c => (c.fem && c.litter ? litterOf(c).filter(k => k.age < WEAN_A) : []);
// a mother confronting something near her kittens: it usually backs off; she risks a bite, and against a dog, rarely her life
export function momConfront(c, o) {
  const d = Math.hypot(o.x - c.x, o.y - c.y) || 1,
    ux = (o.x - c.x) / d,
    uy = (o.y - c.y) / d;
  view.say(c, 'hiss');
  S.momDefends = (S.momDefends || 0) + 1;
  addNoise(c.x, c.y, 3);
  if (o.t != null) {
    const tom = o;
    tom.tgt = {
      k: 'wander',
      x: clamp(tom.x + ux * 140, 8, W - 8),
      y: clamp(tom.y + uy * 140, 8, H - 8),
    };
    tom.dec = 60;
    tom.avoidT = S.tick + DAY;
    S.fights++;
    view.scuffle([c, tom]);
    if (SR() < 0.2) hurt(tom, BOUT, BOUT * 0.5);
    if (SR() < 0.1) {
      c.wound = Math.min(1, (c.wound || 0) + rnd(0.1, 0.3));
      S.momHurt = (S.momHurt || 0) + 1;
    }
    logEvent(c, 'defend', 'Drove ' + catName(tom) + ' away from her kittens');
    logEvent(tom, 'chased', 'Driven off by ' + catName(c) + ', guarding her kittens');
    return;
  }
  const a = o;
  a.scared = S.tick + DAY / 2;
  a.chase = null;
  a.wx = clamp(a.x + ux * 220, a.ox + 20, a.ox + TW - 20);
  a.wy = clamp(a.y + uy * 220, a.oy + 20, a.oy + TH - 20);
  const risk = { fox: [0.15, 0], dog: [0.35, 0.04], raccoon: [0.3, 0] }[a.kind] || [0.2, 0];
  if (!hasPlotArmor(c) && SR() < risk[1]) {
    c.dead = 'Killed by a dog';
    logEvent(c, 'defend', 'Killed defending her kittens from a dog');
    return;
  }
  if (SR() < risk[0]) {
    c.wound = Math.min(1, (c.wound || 0) + rnd(0.15, 0.45));
    S.momHurt = (S.momHurt || 0) + 1;
  }
  logEvent(
    c,
    'defend',
    'Drove a ' + (a.kind === 'raccoon' ? 'raccoon' : a.kind) + ' away from her kittens',
  );
}
export function findNest(c, avoid) {
  const ti = tileOf(c.x, c.y),
    [ox, oy] = tileOrigin(ti),
    L = LY[ti];
  let best = [c.hx, c.hy],
    bs = -0.1 - Math.hypot(c.hx - c.x, c.hy - c.y) / 900;
  if (avoid && Math.hypot(best[0] - avoid[0], best[1] - avoid[1]) < 70) {
    best = null;
    bs = -1e9;
  }
  const tryP = (x, y, v) => {
    x = clamp(x, 12, W - 12);
    y = clamp(y, 12, H - 12);
    if (avoid && Math.hypot(x - avoid[0], y - avoid[1]) < 70) return;
    const sc = v - Math.hypot(x - c.x, y - c.y) / 900;
    if (sc > bs && !water(x, y) && !inRoad(x, y)) {
      bs = sc;
      best = [x, y];
    }
  };
  for (const o of S.cats)
    if (
      o !== c &&
      o.nestPos &&
      sameLine(o, c) &&
      Math.hypot(o.nestPos[0] - c.x, o.nestPos[1] - c.y) < 260
    )
      tryP(o.nestPos[0] + rnd(-4, 4), o.nestPos[1] + rnd(-4, 4), 1.4);
  for (const q of L.sheds)
    tryP(
      ox + q.x + q.w / 2 + rnd(-q.w * 0.25, q.w * 0.25),
      oy + q.y + q.h / 2 + rnd(-q.h * 0.25, q.h * 0.25),
      1,
    );
  for (const p of L.piles) tryP(ox + p[0] + p[2] + 4, oy + p[1], 0.8);
  {
    const w = L.woods,
      a = Math.atan2(c.y - oy - w.cy, c.x - ox - w.cx);
    tryP(
      ox + w.cx + Math.cos(a) * w.rx * 0.8,
      oy + w.cy + Math.sin(a) * w.ry * 0.8,
      L.kind === 'city' ? 0.55 : 0.7,
    );
  }
  for (const h of L.hedges) for (const p of h) tryP(ox + p[0], oy + p[1], 0.6);
  if (!best) return null;
  return [clamp(best[0], 12, W - 12), clamp(best[1], 12, H - 12)];
}
export const litterOf = c => (c.litter ? c.litter.filter(k => !k.dead && k.mom === c) : []);
export const isIdle = c => !c.tgt || c.tgt.k === 'home' || c.tgt.k === 'wander';
export const playAge = c => (c.age < ADULT ? 4 : c.age < ADULT * 2 ? 1.5 : 1);
// how a cat lies when it sleeps: curled tight in the cold, a loaf when it's mild, sprawled out when it's warm (or worn out from play)
export function poseFor(c, post) {
  const ph = (S.tick % DAY) / DAY;
  let w =
    seasonValue([0.45, 0.68, 0.3, 0.05], 0.5) -
    0.45 * wetNow() +
    (inShed(c.x, c.y) ? 0.15 : 0) +
    (ph > 0.3 && ph < 0.6 ? 0.18 : 0) -
    (night() ? 0.2 : 0) +
    (post ? 0.25 : 0) -
    (c.pile ? 0.2 : 0);
  return w > 0.62 ? 'sprawl' : w > 0.38 ? 'loaf' : 'curl';
}
export function bump(a, b, v) {
  a.fr.set(b.id, clamp(friend(a, b) + v, 0, 1));
  b.fr.set(a.id, clamp(friend(b, a) + v, 0, 1));
}
// How far past full a cat keeps eating depends on the food: dense, tasty food (kibble, scraps) overrides satiety; prey is bulky and
// a full cat usually leaves most of a kill. Neutered cats have bigger appetites. Only food actually eaten past full is stored, at FAT_CONVERSION.
export const PALATABILITY = { kibble: 0.7, treat: 0.8, mouse: 0.15, bird: 0.2, rat: 0.3 },
  FAT_CONVERSION = 0.6;
export let eatingPalatability = PALATABILITY.kibble;
// the palatability of what a cat is eating now (eatingPalatability), set by step() for
// each meal; a module cannot assign another module's variable
export function setEatingPalatability(pal) {
  eatingPalatability = pal;
}
export const appetite = (c, pal) => Math.min(1, pal * (c.neut ? 1.3 : 1));
export const gain = (c, e, pal = eatingPalatability) => {
  const over = c.E + e - 100;
  if (over > 0) {
    const ate = Math.min(over, e) * appetite(c, pal);
    if (c.bc >= 1) c.bc = Math.min(1.5, c.bc + (ate * FAT_CONVERSION) / BODY_RESERVE);
  }
  c.E = Math.min(100, c.E + e);
  if (e >= 5) {
    c.ateT = S.tick;
    addToOverlay(overlayGrids && overlayGrids.eat, c.x, c.y, 1);
  }
};
export function hurt(c, C, prize) {
  const pa = hasPlotArmor(c);
  c.grq = 'tense';
  c.E -= C * (pa ? 0.5 : 1);
  c.wound = Math.min(
    1,
    (c.wound || 0) + rnd(0.15, 0.45) * Math.min(1.5, C / prize / 2) * (pa ? 0.5 : 1),
  );
  if (SR() < ((0.0015 * C) / prize) * (pa ? 0.1 : 1)) c.dead = 'Fight injury';
}

export const HUMAN_NAMES = [
  'Rosa',
  'Walt',
  'Priya',
  'Dot',
  'Hank',
  'Mei',
  'Agnes',
  'Luis',
  'June',
  'Otis',
  'Fern',
  'Sal',
  'Noor',
  'Gus',
  'Ida',
  'Ray',
  'Bea',
  'Tomás',
  'Vera',
  'Abe',
  'Lena',
  'Cal',
  'Wren',
  'Hal',
  'Ines',
];
export const CAT_NAMES = [
  'Biscuit',
  'Pepper',
  'Smudge',
  'Tiger',
  'Ghost',
  'Mittens',
  'Rusty',
  'Patches',
  'Shadow',
  'Pumpkin',
  'Oreo',
  'Socks',
  'Ginger',
  'Bandit',
  'Whiskers',
  'Peanut',
  'Maple',
  'Pickles',
  'Scout',
  'Clementine',
  'Waffles',
  'Boots',
  'Tater',
  'Olive',
  'Mochi',
  'Taco',
  'Beans',
  'Muffin',
  'Sardine',
  'Butters',
];
export const STOCK_CAP = 1500;
