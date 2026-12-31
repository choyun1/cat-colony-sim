//# Senses, sleep debt, and catnaps, newCat (every field a cat starts with),
//# spawning mice and birds, cat names and life events, and small helpers
//# about cats.
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

// @ts-check
import { TY, DAY, P, SR, rnd, clamp, clockTicks, gauss } from './constants.js';
import { S } from './shared-state.js';
import { LY, K } from './map/tiles.js';
import { tileOf, tileOrigin, inRoad, inMeadow, patchAt, inWoods, water } from './routing.js';
import { wetNow, inCrop, safeSpot, seasonValue, night, dayNumber, fieldSpot } from './weather.js';
import { express, founderGenes, founderCoat, coatOf } from './genetics.js';
import { YEAR, WEAN_A, ADULT, poseFor } from './disease-and-life-cycle.js';
import { underCover } from './movement.js';
import { freeSpot, roomAt } from './resting-spots.js';
import { newStress } from './stress.js';

// ---------- senses ----------
// How far a cat sees, in px: 220 times its senses trait, x0.75 at night,
// down to x0.75 in rain, x1.3 sitting still on a perch.
/**
 * @param {Cat} cat
 * @param {boolean} night
 */
export const sightRange = (cat, night) =>
  220 *
  cat.tr.sen *
  (night ? 0.75 : 1) *
  (1 - 0.25 * wetNow()) *
  (cat._pe && !cat.moving ? 1.3 : 1);
// How far it hears: 70 px times its senses, down to half in rain.
/** @param {Cat} cat */
export const hearingRange = cat => 70 * cat.tr.sen * (1 - 0.5 * wetNow());
// How far it notices prey that is keeping still: 110 to 180 px (cautious
// cats watch more), times senses, x0.75 at night, less in tall meadow
// grass (by season) or a standing crop (x0.55 until the harvest), down to
// half in snow, x0.2 for hidden prey and x0.4 in a nest. Never less than
// 45 px times senses (less for hidden or nesting prey).
/**
 * @param {Cat} cat
 * @param {boolean} night
 * @param {Prey} prey
 */
export const stillPreyRange = (cat, night, prey) =>
  Math.max(
    (110 + 70 * cat.tr.cau) *
      cat.tr.sen *
      (night ? 0.75 : 1) *
      (inMeadow(prey.x, prey.y)
        ? seasonValue([0.7, 0.65, 0.85, 1], 0.7)
        : inCrop(prey.x, prey.y)
          ? S.harvested
            ? 1
            : 0.55
          : 1) *
      (1 - 0.5 * S.snow) *
      (prey.hid ? 0.2 : 1) *
      (prey.nest ? 0.4 : 1),
    45 * cat.tr.sen * (prey.hid ? 0.2 : 1) * (prey.nest ? 0.5 : 1),
  );
// sleep debt: how far past ready-for-bed a cat has been kept up (1 = a whole day overdue); slows it, dulls it, shortens its temper
/** @param {Cat} cat */
export const tiredness = cat => clamp(((cat.sd || 0) - 0.25) / 0.75, 0, 1); // penalties: none for the first 6 hours owed, full at a day
/** @param {Cat} cat */
export const sleepDebt = cat => Math.min(1, cat.sd || 0); // how much sleep is owed (drives catnaps)
// How far away a cat reacts to a threat: the larger of 60% of its sight
// and its hearing, times 0.5 + caution, x1.4 with Cat armor, down 30%
// when tired.
/**
 * @param {Cat} cat
 * @param {boolean} night
 */
export const threatRange = (cat, night) =>
  Math.max(sightRange(cat, night) * 0.6, hearingRange(cat)) *
  (0.5 + cat.tr.cau) *
  (hasPlotArmor(cat) ? 1.4 : 1) *
  (1 - 0.3 * tiredness(cat));
// catnaps: an hour or two dozing somewhere fairly safe, for a cat that won't or can't go to bed properly
// a nap lasts 4% to 9% of a day
export const napLen = () => Math.round(rnd(0.04, 0.09) * DAY);
// Tries to take a nap: here and now if there is room and the spot is safe, on
// a perch, or under cover by day; otherwise it heads for a refuge with room
// within 120 px to nap there. Returns false if neither is possible.
/** @param {Cat} cat */
export function napTry(cat) {
  if (
    !inRoad(cat.x, cat.y) &&
    // in the rain it naps only where it is dry, which a perch is not
    (wetNow() > 0.25
      ? underCover(cat)
      : safeSpot(cat) || cat.perchOn || (!night() && underCover(cat))) &&
    roomAt(cat, cat.x, cat.y)
  ) {
    cat.sleep = true;
    cat.napT = S.tick + napLen(); // when it wakes
    cat.pose = poseFor(cat, false);
    cat.tgt = null;
    cat.moving = false;
    cat.v = 0;
    S.catnaps = (S.catnaps || 0) + 1;
    return true;
  }
  const refugeSpot = freeSpot(cat, cat.x, cat.y, 120, wetNow() > 0.25 ? 'cover' : 'any');
  if (refugeSpot) {
    cat.tgt = {
      k: 'bed',
      x: refugeSpot[0],
      y: refugeSpot[1],
      with: null,
      t0: S.tick,
      nap: 1,
      room: true,
    };
    return true;
  }
  return false;
}

// Makes a cat of personality type `type` at (x, y). The optional
// arguments are set for a kitten or a special cat; otherwise they are
// drawn: energy 60 to 90, fighting ability about 1 (SD 0.25), genes and
// coat of a founder of that type, sex 50/50. A new founder is an adult of
// random age (skewed young, up to about 5 years past adulthood) and will
// live 9 to 15 years. Every field a cat has is listed here; what they
// mean: docs/GLOSSARY.md.
/**
 * @param {number} type
 * @param {number} x
 * @param {number} y
 * @param {number | null} [energy]
 * @param {number | null} [ability]
 * @param {Traits | null} [genes]
 * @param {CoatGenes | null} [coatGenes]
 * @param {boolean} [female]
 * @returns {Cat}
 */
export function newCat(type, x, y, energy, ability, genes, coatGenes, female) {
  // G, tr, cg, and coat are filled in right after this
  /** @type {Cat} */
  const c = {
    id: S.nid++,
    joinT: S.tick || 0,
    rec: new Map(),
    kn: new Map(),
    t: type,
    x,
    y,
    E: energy ?? rnd(60, 90),
    ab: ability ?? clamp(1 + gauss() * 0.25, 0.45, 1.7),
    dom: 0,
    age: Math.floor(ADULT + SR() ** 1.6 * 5 * YEAR),
    life: rnd(9, 15) * YEAR,
    // when a male may leave home (step()): real toms go at 1 to 3 years, in one colony all between 1 and 2
    // (Liberg 2000; docs/SOURCES.md, area 6)
    leaveHomeAge: Math.round(rnd(1, 2) * YEAR),
    cool: Math.floor(rnd(0, clockTicks(1100))),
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
    fem: female ?? SR() < 0.5,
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
    stress: newStress(!genes && S.tick > 0), // a cat without parents came from outside
    G: /** @type {any} */ (null),
    tr: /** @type {any} */ (null),
    cg: /** @type {any} */ (null),
    coat: /** @type {any} */ (null),
    tame0: 0,
    // Fields that other code creates on first use. They start here as
    // undefined, which reads exactly like a missing field (no code checks
    // whether a cat has a field, lists a cat's fields, or copies a whole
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
    hungryT: undefined,
    pace: undefined,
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
    carryKind: undefined,
    badW: undefined,
    vocT: undefined,
    funHunt: undefined,
    nextFunHunt: undefined,
  };
  // traits from genes; toms are 15% stronger fighters (at most 1.9),
  // unless the ability was given
  c.G = genes || founderGenes(type);
  c.tr = express(c);
  if (!c.fem) c.tr.ab = Math.min(1.9, c.tr.ab * 1.15);
  if (ability != null) {
    c.tr.ab = ability;
  }
  c.line = c.id; // starts its own female line (a kitten takes its mother's)
  c.wound = 0;
  // A founder or newcomer (no genes given) may already carry disease:
  // FeLV 3%, infected up to a year ago, with 1 to 3 years to live; FIV 1%
  // of females and 6% of males, infected up to 4 years ago.
  if (!genes && P.dis && S) {
    if (SR() < 0.03) {
      c.felv = S.tick - rnd(0, 1) * YEAR || 1;
      c.felvEnd = c.felv + rnd(1, 3) * YEAR;
    }
    if (SR() < (c.fem ? 0.01 : 0.06)) c.fiv = S.tick - rnd(0, 4) * YEAR || 1;
  }
  c.ab = c.tr.ab;
  c.cg = coatGenes || founderCoat(c.fem);
  c.coat = coatOf(c.cg);
  c.tame0 = c.tr.tame;
  return c;
}
// A home spot for a new cat of this type on patch tileIndex (a random
// patch if not given). Sociable types (soc > 0.3) settle by a shed 40%
// of the time, unless the spot picked is on a road or in water. Otherwise a
// random field spot, mostly not in the woods (70% of woods spots are turned
// down); loners (soc < 0) keep more than 250 px from the house. After 30
// tries, any field spot.
/**
 * @param {number} type
 * @param {number} [tileIndex]
 * @returns {Point}
 */
export function homeSpot(type, tileIndex) {
  tileIndex = tileIndex ?? Math.floor(rnd(0, K * K));
  const [originX, originY] = tileOrigin(tileIndex),
    layout = LY[tileIndex];
  if (TY[type].soc > 0.3 && layout.sheds.length && SR() < 0.4) {
    const shed = layout.sheds[Math.floor(rnd(0, layout.sheds.length))],
      x = originX + shed.x + shed.w / 2 + rnd(-50, 50),
      y = originY + shed.y + shed.h / 2 + rnd(-40, 40);
    // a shed can stand beside a road or a stream
    if (!water(x, y) && !inRoad(x, y)) return [x, y];
  }
  for (let attempt = 0; attempt < 30; attempt++) {
    const [x, y] = fieldSpot(tileIndex);
    if (
      !(inWoods(x, y) && SR() < 0.7) &&
      (TY[type].soc >= 0 ||
        Math.hypot(x - originX - layout.house[0], y - originY - layout.house[1]) > 250)
    )
      return [x, y];
  }
  return fieldSpot(tileIndex);
}
// whether the cat's home is within 120 px of a shed's center
/** @param {Cat} cat */
export function sheltered(cat) {
  const layout = patchAt(cat.hx, cat.hy),
    [originX, originY] = tileOrigin(tileOf(cat.hx, cat.hy));
  return layout.sheds.some(
    (/** @type {Box} */ shed) =>
      Math.hypot(originX + shed.x + shed.w / 2 - cat.hx, originY + shed.y + shed.h / 2 - cat.hy) <
      120,
  );
}
// Adds a mouse on patch tileIndex (a random patch if not given). Where,
// by one draw: in the crop field (25%, if the patch has one), else in
// meadow (up to 45%; 25 tries to land in meadow), in the woods (next
// 15%, spread evenly over the ellipse's inner 90%), along a hedgerow
// (next 10%), or any field spot. A mouse that would start in water or on
// a road is not added.
/** @param {number} [tileIndex] */
export function spawnPrey(tileIndex) {
  tileIndex = tileIndex ?? Math.floor(rnd(0, K * K));
  const [originX, originY] = tileOrigin(tileIndex),
    layout = LY[tileIndex];
  // every branch below sets x and y
  let /** @type {any} */ x,
    /** @type {any} */ y,
    draw = SR();
  if (layout.crop && draw < 0.25) {
    x = originX + layout.crop.x + rnd(4, layout.crop.w - 4);
    y = originY + layout.crop.y + rnd(4, layout.crop.h - 4);
    draw = 2; // placed: skip the cases below
  }
  if (draw === 2) {
  } else if (draw < 0.45) {
    for (let attempt = 0; attempt < 25; attempt++) {
      x = originX + rnd(10, 990);
      y = originY + rnd(10, 640);
      if (inMeadow(x, y)) break;
    }
  } else if (draw < 0.6) {
    const angle = rnd(0, 6.28),
      radiusShare = Math.sqrt(SR()) * 0.9; // sqrt: even spread over the area
    x = originX + clamp(layout.woods.cx + Math.cos(angle) * layout.woods.rx * radiusShare, 5, 995);
    y = originY + clamp(layout.woods.cy + Math.sin(angle) * layout.woods.ry * radiusShare, 5, 645);
  } else if (draw < 0.7 && layout.hedges.length) {
    // a random point along a random segment of a random hedgerow
    const hedge = layout.hedges[Math.floor(rnd(0, layout.hedges.length))],
      segment = 1 + Math.floor(rnd(0, hedge.length - 1)),
      along = SR();
    x =
      originX +
      hedge[segment - 1][0] +
      (hedge[segment][0] - hedge[segment - 1][0]) * along +
      rnd(-6, 6);
    y =
      originY +
      hedge[segment - 1][1] +
      (hedge[segment][1] - hedge[segment - 1][1]) * along +
      rnd(-6, 6);
  } else [x, y] = fieldSpot(tileIndex);
  if (water(x, y) || inRoad(x, y)) return;
  S.prey.push(newPrey(x, y, rnd(0, 0.2)));
}
// what kind of prey this is: the key in S.kills and PALATABILITY
/** @param {Prey} prey */
export const preyKind = prey =>
  prey.bird ? 'bird' : prey.rat ? 'rat' : prey.rabbit ? 'rabbit' : 'mouse';
// one fixed shape for every mouse and bird, so the engine keeps them fast
/**
 * @param {number} x
 * @param {number} y
 * @param {number} fear
 * @param {boolean} [bird]
 * @returns {Prey}
 */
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
// a cat's name: Noki's or Meko's name, else type and number ("Bold #12")
/** @param {Cat} cat */
export const catName = cat => (cat.mc ? cat.mc.name : TY[cat.t].k + ' #' + cat.id);
// Notes something that happened to a cat. Every cat keeps its 3 latest
// events (c.lg, at most one of a kind per day) for the inspector. Noki &
// Meko also count it under `stat` and keep a diary of 9 entries.
/**
 * @param {Cat} cat
 * @param {string} key
 * @param {string | null} text
 * @param {string} [stat]
 */
export function logEvent(cat, key, text, stat) {
  if (text) {
    const day = dayNumber(),
      recent = cat.lg || (cat.lg = []);
    if (!(recent[0] && recent[0].d === day && recent[0].k === key)) {
      recent.unshift({ d: day, k: key, text });
      if (recent.length > 3) recent.pop();
    }
  }
  if (!cat.mc) return;
  if (stat) cat.mc.st[stat] = (cat.mc.st[stat] || 0) + 1;
  if (!text) return;
  const day = dayNumber();
  if (cat.mc.last[key] === day) return;
  cat.mc.last[key] = day;
  cat.mc.log.unshift({ d: day, text });
  if (cat.mc.log.length > 9) cat.mc.log.pop();
}
// makes a cat one of the story cats (Noki & Meko), with a diary
/**
 * @param {Cat} cat
 * @param {string} name
 * @param {string} coat
 */
export function makeMC(cat, name, coat) {
  cat.mc = { name, coat, st: {}, last: {}, log: [], end: null };
}
// Cat armor: Noki & Meko are harder to hurt when that setting is on
/** @param {Cat} cat */
export const hasPlotArmor = cat => P.armor && cat.hero;
// How well a cat fights: its ability, x0.75 to x1 by body condition,
// x0.7 rising to x1 between weaning and twice adult age, down 30% when
// wounded and 35% when old; +0.35 with Cat armor.
/** @param {Cat} cat */
export const fightAbility = cat =>
  cat.ab *
    (0.75 + 0.25 * cat.bc) *
    (cat.age < 2 * ADULT ? 0.7 + (0.3 * Math.max(0, cat.age - WEAN_A)) / (2 * ADULT - WEAN_A) : 1) *
    (1 - 0.3 * (cat.wound || 0)) *
    (1 - 0.35 * (cat.old || 0)) +
  (hasPlotArmor(cat) ? 0.35 : 0);
// how friendly cat a is toward cat b, 0 to 1
/**
 * @param {Cat} a
 * @param {Cat} b
 */
export const friend = (a, b) => a.fr.get(b.id) || 0;
// average playfulness of each personality type, in TY's order
export const TYPE_PLAYFULNESS = [0.25, 1, 0.6, 0.45, 0.2, 0.15];
