//# Contagious disease (cat flu, FeLV, FIV), body condition and coming into
//# heat, the life-cycle clock (YEAR and ages), nests and litters, mothers
//# defending kittens, play, sleep poses, eating, and injuries.
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

// @ts-check
import { TW, TH, DAY, BOUT, P, SR, rnd, clamp, clockTicks } from './constants.js';
import { view } from './view-hooks.js';
import { S } from './shared-state.js';
import { LY, W, H } from './map/tiles.js';
import { tileOf, tileOrigin, inRoad, water } from './routing.js';
import { wetNow, inShed, seasonValue, night } from './weather.js';
import { catName, logEvent, hasPlotArmor, friend } from './cats.js';
import { BODY_RESERVE } from './genetics.js';
import { sameLine } from './toms-and-queens.js';
import { stressIllnessFactor } from './stress.js';
import { addNoise } from './people.js';
import { overlayGrids, addToOverlay } from './overlays-and-records.js';

// ---------- contagious disease ----------
// Where each disease rate comes from, or that it is a tuning guess: docs/SOURCES.md, area 1.
// Cat flu lasts 500 to 1,200 ticks at the default season length of 10 days, where a year is 24,000 ticks:
// 1.1 to 2.6 weeks of the sim's year (a week being 1/52 of YEAR). Sick cats shed herpesvirus for up to
// 3 weeks (Thiry 2009; docs/SOURCES.md, area 1). The length scales with YEAR, so it stays 1.1 to 2.6 weeks
// at any season length, and CAT_FLU_RATE_SCALE scales the per-tick spread, death, and energy-drain values
// the other way, so that one illness costs the same at any season length (NOTES.md, 2026-12-21). Both are
// exactly 1 at the default.
const DEFAULT_YEAR_TICKS = 40 * DAY;
export const catFluRateScale = () => DEFAULT_YEAR_TICKS / YEAR;
// A cat that got over cat flu cannot catch it for a quarter of a year. After that, an exposure that would
// infect a cat that never had it makes this one ill with chance 6 in 28: of 28 conventionally reared cats
// exposed to calicivirus again 3 months after a first infection, 6 showed any signs (Povey & Ingersoll 1975;
// docs/SOURCES.md, area 1). Otherwise it stays well and its quarter of a year starts again.
// (notes/2026-12-22-lasting-cat-flu-immunity.md)
const REPEAT_CAT_FLU_CHANCE = 6 / 28;
export const catFluImmunityTicks = () => Math.round(0.25 * YEAR);
// Gives a cat cat flu (an upper respiratory infection, c.uri = ticks of
// illness left), unless it is already sick, still immune from a past bout
// (uriImm, 0 if it never got over one), protected as above, or dead.
// source: the cat it caught it from, for the log.
/**
 * @param {Cat} cat
 * @param {Cat | null} [source]
 */
export function infectURI(cat, source) {
  if (cat.uri > 0 || cat.uriImm > S.tick || cat.dead) return;
  if (cat.uriImm > 0 && SR() >= REPEAT_CAT_FLU_CHANCE) {
    cat.uriImm = S.tick + catFluImmunityTicks();
    return;
  }
  cat.uri = Math.round(rnd(clockTicks(500), clockTicks(1200)) * (YEAR / DEFAULT_YEAR_TICKS));
  S.uriCases = (S.uriCases || 0) + 1;
  logEvent(cat, 'uri', 'Caught cat flu' + (source ? ' from ' + catName(source) : ''));
}
// An exposure to FeLV. Vaccinated or already immune cats are safe. The
// chance that the exposure becomes a lasting infection falls with age:
// 70% for an unweaned kitten, 40% for an older kitten, 15% for an adult;
// otherwise the cat clears the virus and is immune for good (felvImm).
/** @param {Cat} cat */
export function infectFeLV(cat) {
  if (cat.felv || cat.vacc || cat.felvImm || cat.dead) return;
  if (SR() < (cat.age < WEAN_A ? 0.7 : cat.age < ADULT ? 0.4 : 0.15)) {
    cat.felv = S.tick || 1; // when infected (1, not 0, at tick 0, so it reads as true)
    // most kittens infected before weaning fade within weeks to a few months; older cats live on for a year or more
    // felvEnd: when FeLV kills it. Unweaned (75% of them): 0.04 to 0.3
    // years; other kittens: 0.5 to 2.5; adults: 1 to 3.
    cat.felvEnd =
      S.tick +
      (cat.age < WEAN_A && SR() < 0.75
        ? rnd(0.04, 0.3)
        : cat.age < ADULT
          ? rnd(0.5, 2.5)
          : rnd(1, 3)) *
        YEAR;
    S.felvCases = (S.felvCases || 0) + 1;
    logEvent(cat, 'felv', 'Infected with FeLV');
  } else cat.felvImm = true;
}
// FIV: every exposure that reaches this function infects (the chance is in bite()).
/** @param {Cat} cat */
function infectFIV(cat) {
  if (cat.fiv || cat.dead) return;
  cat.fiv = S.tick || 1;
  S.fivCases = (S.fivCases || 0) + 1;
  logEvent(cat, 'fiv', 'Infected with FIV from a bite');
}
// FeLV and (later on) FIV weaken the immune system. FIV's effect is small: FIV-positive cats' median
// survival after the first test was 4.9 years against 6.0 for negative cats, and not significantly
// different in two other groups (AAFP 2020 guidelines; docs/SOURCES.md, area 1), so 6.0 / 4.9, about 1.2
// (it was 2, a tuning guess; NOTES.md, 2026-12-21). FeLV's x3 is a tuning guess.
const FIV_ILLNESS_FACTOR = 1.2;
// How much more likely the cat is to fall ill: x3 once FeLV has been in
// it for 0.3 years, x1.2 once FIV has for 3 years.
/** @param {Cat} cat */
export const immunityFactor = cat =>
  (cat.felv && S.tick - cat.felv > 0.3 * YEAR ? 3 : 1) *
  (cat.fiv && S.tick - cat.fiv > 3 * YEAR ? FIV_ILLNESS_FACTOR : 1);
// close contact between two cats: w is how close (1 grooming or nursing, .5 sleeping together, .2 just nearby, small for a shared bowl)
// Checked both ways (a to b, then b to a). Cat flu passes with chance
// 0.08 * closeness, doubled for kittens, x0.4 if vaccinated, up to x1.4
// for a thin cat, times the immunity factor and
// the stress factor (sim/stress.js). FeLV passes with chance
// 0.012 for grooming or nursing, half that sleeping together, a tenth
// nearby, less at a shared bowl.
/**
 * @param {Cat} a
 * @param {Cat} b
 * @param {number} closeness
 */
export function contact(a, b, closeness) {
  if (!P.dis) return;
  for (const [sick, other] of [
    [a, b],
    [b, a],
  ]) {
    if (
      sick.uri > 0 &&
      SR() <
        0.08 *
          catFluRateScale() *
          closeness *
          (other.age < ADULT ? 2 : 1) *
          (other.vacc ? 0.4 : 1) *
          (0.6 + 0.8 * thinOf(other)) *
          immunityFactor(other) *
          stressIllnessFactor(other)
    )
      infectURI(other, sick);
    if (
      sick.felv &&
      SR() <
        0.012 * (closeness >= 1 ? 1 : closeness >= 0.5 ? 0.5 : closeness >= 0.2 ? 0.1 : closeness)
    )
      infectFeLV(other);
  }
}
// A queen with FeLV loses her litter: she loses 15 energy, can't come into
// heat for 20 hours, and forgets the toms she mated with.
/** @param {Cat} mother */
export function felvLitterLoss(mother) {
  mother.E -= 15;
  mother.cool = clockTicks(500);
  mother.dads = null;
  S.felvLost = (S.felvLost || 0) + 1;
  logEvent(mother, 'kit', 'Lost her litter (FeLV)');
  return true;
}
// A bite in a fight can pass FeLV or FIV. Being bitten passes more than
// biting: FeLV 15% winner to loser, 5% loser to winner; FIV 12% and 3%.
/**
 * @param {Cat} winner
 * @param {Cat} loser
 */
export function bite(winner, loser) {
  if (!P.dis) return;
  if (winner.felv && SR() < 0.15) infectFeLV(loser);
  if (loser.felv && SR() < 0.05) infectFeLV(winner);
  if (winner.fiv && !loser.fiv && SR() < 0.12) infectFIV(loser);
  if (loser.fiv && !winner.fiv && SR() < 0.03) infectFIV(winner);
}
// Body condition c.bc is 1 at a normal weight: below 1 the cat is thin
// (thinOf: how far below), above 1 it is fat (fatOf: how far above).
/** @param {Cat} cat */
export const thinOf = cat => Math.max(0, 1 - cat.bc),
  /** @type {(cat: Cat) => number} */
  fatOf = cat => Math.max(0, cat.bc - 1);
// how likely a queen is to come into heat, by her condition: none when clearly thin (40% reserves or less), rising in a straight line to full at 90% and above
/** @param {Cat} cat */
export const fertility = cat => clamp((Math.min(cat.bc, 1) - 0.4) / 0.5, 0, 1);
// How desperate for food a cat is, 0 to 1: half from low energy (0 at 30
// or more, 1 at 0), half from thinness.
/** @param {Cat} cat */
export const desperation = cat => clamp((30 - cat.E) / 30, 0, 1) * 0.5 + thinOf(cat) * 0.5;
// kittenhood: in the nest until NEST_A ticks old (living on milk), weaning until WEAN_A (following mom), then on their own
// the life cycle in fractions of a (simulated) year, so it scales with the season length: a simulated day is a real day of behavior,
// but the year is compressed (four seasons), so growing up, pregnancy and lifespan are set as shares of that year
// (sources for each value, in weeks and months of that year: docs/SOURCES.md, area 2)
// (the starting values are for the default season length; setLifeClock sets them again on every reset)
export let YEAR = 40 * DAY,
  NEST_A = 3 * DAY,
  WEAN_A = 6.4 * DAY,
  ADULT = 18 * DAY;
// How readily an unneutered adult queen comes into heat; step() multiplies it by the climate's seasonal
// value, her fertility, and crowding. 1.5 gives 1.47 litters per breeding queen per year in the 32-map
// test, against 1.4 in free-roaming queens in North Carolina (Nutter 2004; docs/SOURCES.md, area 2). It was 6.0 while a
// bug made pregnancy last twice as long as set (notes/2026-12-22-pregnancy-during-sleep.md).
export const BREED = 1.5;
// Sets the year and the kitten ages from the season length: a year is 4
// seasons of P.slen days; the nest stage ends at 7.5% of a year (about 4
// weeks), weaning at 16% (about 8 weeks), adulthood at 45% (about 5.4
// months).
export const setLifeClock = () => {
  YEAR = 4 * P.slen * DAY;
  NEST_A = Math.round(0.075 * YEAR);
  WEAN_A = Math.round(0.16 * YEAR);
  ADULT = Math.round(0.45 * YEAR);
};
// where a mother makes her nest: a shed or cat house, under a brush pile, just inside the woods, in a hedgerow, or failing that at home
//
// finishMove ends a nest move: the nest kittens are now at the new nest
// (moveNest.to), the mother is no longer carrying one, and she chooses
// what to do next at once. A move that is still pending is dropped.
/** @param {Cat} mother */
export function finishMove(mother) {
  const move = mother.moveNest;
  if (!move || move.pending) {
    mother.moveNest = null;
    return;
  }
  for (const kitten of litterOf(mother))
    if (kitten.nest && kitten.age < NEST_A) {
      kitten.carriedBy = null;
      kitten.nest = /** @type {Point} */ (move.to);
      kitten.nOff = [rnd(-5, 5), rnd(-4, 4)]; // where in the nest it lies
      kitten.nestHid = /** @type {boolean} */ (move.hid);
    }
  mother.carryKit = null;
  mother.nestPos = /** @type {Point} */ (move.to);
  mother.moveNest = null;
  if (mother.tgt && (mother.tgt.k === 'fetch' || mother.tgt.k === 'den')) mother.tgt = null;
  mother.dec = 0;
  S.moveCut = (S.moveCut || 0) + 1;
}
// a mother's living, unweaned kittens
/** @param {Cat} cat */
export const youngOf = cat =>
  cat.fem && cat.litter ? litterOf(cat).filter(kitten => kitten.age < WEAN_A) : [];
// a mother confronting something near her kittens: it usually backs off; she risks a bite, and against a dog, rarely her life
/**
 * @param {Cat} mother
 * @param {Cat | WildAnimal} intruder
 */
export function momConfront(mother, intruder) {
  const distance = Math.hypot(intruder.x - mother.x, intruder.y - mother.y) || 1,
    awayX = (intruder.x - mother.x) / distance, // unit vector from her toward it
    awayY = (intruder.y - mother.y) / distance;
  view.say(mother, 'hiss');
  S.momDefends = (S.momDefends || 0) + 1;
  addNoise(mother.x, mother.y, 3);
  // A tom (a cat: it has a type, t): he is sent 140 px away, avoids her
  // for a day, and is hurt with chance 0.2; she is bitten with chance 0.1.
  if (intruder.t != null) {
    const tom = /** @type {Cat} */ (intruder);
    startleAwake(tom);
    tom.tgt = {
      k: 'wander',
      x: clamp(tom.x + awayX * 140, 8, W - 8),
      y: clamp(tom.y + awayY * 140, 8, H - 8),
    };
    tom.dec = 60;
    tom.avoidT = S.tick + DAY;
    S.fights++;
    view.scuffle([mother, tom]);
    if (SR() < 0.2) hurt(tom, BOUT, BOUT * 0.5);
    if (SR() < 0.1) {
      mother.wound = Math.min(1, (mother.wound || 0) + rnd(0.1, 0.3));
      S.momHurt = (S.momHurt || 0) + 1;
    }
    logEvent(mother, 'defend', 'Drove ' + catName(tom) + ' away from her kittens');
    logEvent(tom, 'chased', 'Driven off by ' + catName(mother) + ', guarding her kittens');
    return;
  }
  // A wild animal: it is scared off for half a day toward a point 220 px
  // away (inside its patch). Her risk, [chance of a wound, chance of
  // death]: fox [0.15, 0], dog [0.35, 0.04], raccoon [0.3, 0], other
  // [0.2, 0].
  const animal = /** @type {WildAnimal} */ (intruder);
  animal.scared = S.tick + DAY / 2;
  animal.chase = null;
  animal.wx = clamp(animal.x + awayX * 220, animal.ox + 20, animal.ox + TW - 20);
  animal.wy = clamp(animal.y + awayY * 220, animal.oy + 20, animal.oy + TH - 20);
  const risk = { fox: [0.15, 0], dog: [0.35, 0.04], raccoon: [0.3, 0] }[
    /** @type {'fox' | 'dog' | 'raccoon'} */ (animal.kind)
  ] || [0.2, 0];
  if (!hasPlotArmor(mother) && SR() < risk[1]) {
    mother.dead = 'Killed by a dog';
    logEvent(mother, 'defend', 'Killed defending her kittens from a dog');
    return;
  }
  if (SR() < risk[0]) {
    mother.wound = Math.min(1, (mother.wound || 0) + rnd(0.15, 0.45));
    S.momHurt = (S.momHurt || 0) + 1;
  }
  logEvent(
    mother,
    'defend',
    'Drove a ' + (animal.kind === 'raccoon' ? 'raccoon' : animal.kind) + ' away from her kittens',
  );
}
// Room for litters (notes/2026-12-25-litters-per-nest.md). At most 2 litters
// share a nest, and only if their mothers are of one female line or friends:
// queens were seen sharing nests and nursing in pairs, mostly mother and
// daughter or littermates (Macdonald et al. 1987 and Izawa & Ono 1986, both as
// reported in Vitale 2022, Animals 12:126).
const LITTERS_PER_NEST = 2,
  // nests closer than this, px, count as one. It is just over the 22 px within
  // which a mother nurses, and makes a cat house (22 x 16 px) a single nest.
  NEST_GAP = 24;

// The nests that other mothers have kittens in now, or are moving them to.
/**
 * @param {Cat} mother
 * @returns {{ owner: Cat, at: Point }[]}
 */
function nestsInUse(mother) {
  /** @type {{ owner: Cat, at: Point }[]} */
  const nests = [];
  for (const other of S.cats) {
    if (other === mother || other.dead || !other.nestPos) continue;
    if (!litterOf(other).some(kitten => kitten.nest)) continue;
    nests.push({ owner: other, at: other.nestPos });
    if (other.moveNest && other.moveNest.to) nests.push({ owner: other, at: other.moveNest.to });
  }
  return nests;
}

// Picks a nest site for a mother, as [x, y], or null. Each candidate has a
// value, less 1 point per 900 px from her: a nest of a queen of her own
// female line within 260 px 1.4 (shared nests), a shed 1, a brush pile
// 0.8, the woods' edge 0.7 (0.55 in the city), a hedgerow 0.6, home -0.1.
// A place with no room for another litter is passed over. Home is the last
// resort: if it is full, she nests up to 60 px from it.
// avoid: a spot (an old nest) to keep at least 70 px from.
/**
 * @param {Cat} mother
 * @param {Point | null} [avoid]
 * @returns {Point | null}
 */
export function findNest(mother, avoid) {
  const tileIndex = tileOf(mother.x, mother.y),
    [originX, originY] = tileOrigin(tileIndex),
    layout = LY[tileIndex],
    inUse = nestsInUse(mother);
  /** @type {(x: number, y: number) => boolean} */
  const hasRoom = (x, y) => {
    /** @type {Set<Cat>} */
    const sharing = new Set();
    for (const { owner, at } of inUse)
      if (Math.hypot(at[0] - x, at[1] - y) < NEST_GAP) {
        if (!sameLine(owner, mother) && friend(mother, owner) <= 0.1) return false;
        sharing.add(owner);
      }
    return sharing.size < LITTERS_PER_NEST;
  };
  /** @type {Point | null} */
  let best = [mother.hx, mother.hy];
  for (let attempt = 0; attempt < 12 && !hasRoom(best[0], best[1]); attempt++) {
    const angle = SR() * 6.283,
      distance = rnd(NEST_GAP, 60),
      x = clamp(mother.hx + Math.cos(angle) * distance, 12, W - 12),
      y = clamp(mother.hy + Math.sin(angle) * distance, 12, H - 12);
    if (!water(x, y) && !inRoad(x, y)) best = [x, y];
  }
  let bestScore = -0.1 - Math.hypot(mother.hx - mother.x, mother.hy - mother.y) / 900;
  if (avoid && Math.hypot(best[0] - avoid[0], best[1] - avoid[1]) < 70) {
    best = null;
    bestScore = -1e9;
  }
  /**
   * @param {number} x
   * @param {number} y
   * @param {number} value
   */
  const consider = (x, y, value) => {
    x = clamp(x, 12, W - 12);
    y = clamp(y, 12, H - 12);
    if (avoid && Math.hypot(x - avoid[0], y - avoid[1]) < 70) return;
    const score = value - Math.hypot(x - mother.x, y - mother.y) / 900;
    if (score > bestScore && !water(x, y) && !inRoad(x, y) && hasRoom(x, y)) {
      bestScore = score;
      best = [x, y];
    }
  };
  for (const other of S.cats)
    if (
      other !== mother &&
      other.nestPos &&
      sameLine(other, mother) &&
      Math.hypot(other.nestPos[0] - mother.x, other.nestPos[1] - mother.y) < 260
    )
      consider(other.nestPos[0] + rnd(-4, 4), other.nestPos[1] + rnd(-4, 4), 1.4);
  // anywhere inside a building, at least 6 px from its walls so that the whole
  // litter is inside; up to 12 tries to find a place with room
  for (const shed of layout.sheds)
    for (let attempt = 0; attempt < 12; attempt++) {
      const x = originX + shed.x + rnd(6, shed.w - 6),
        y = originY + shed.y + rnd(6, shed.h - 6);
      if (attempt < 11 && !hasRoom(x, y)) continue;
      consider(x, y, 1);
      break;
    }
  for (const pile of layout.piles)
    consider(originX + pile[0] + pile[2] + 4, originY + pile[1], 0.8);
  // the point on the woods' ellipse (80% of the way out) facing her
  {
    const woods = layout.woods,
      angle = Math.atan2(mother.y - originY - woods.cy, mother.x - originX - woods.cx);
    consider(
      originX + woods.cx + Math.cos(angle) * woods.rx * 0.8,
      originY + woods.cy + Math.sin(angle) * woods.ry * 0.8,
      layout.kind === 'city' ? 0.55 : 0.7,
    );
  }
  for (const hedge of layout.hedges)
    for (const point of hedge) consider(originX + point[0], originY + point[1], 0.6);
  if (!best) return null;
  return [clamp(best[0], 12, W - 12), clamp(best[1], 12, H - 12)];
}
// a mother's living kittens (c.litter also holds ones that died or were adopted out)
/**
 * @param {Cat} cat
 * @returns {Cat[]}
 */
export const litterOf = cat =>
  cat.litter ? cat.litter.filter(kitten => !kitten.dead && kitten.mom === cat) : [];
// nothing in particular to do: no target, heading home, or wandering
/** @param {Cat} cat */
export const isIdle = cat =>
  !cat.tgt || cat.tgt.k === 'home' || cat.tgt.k === 'hide' || cat.tgt.k === 'wander';
// how playful a cat is for its age: 4x as a kitten, 1.5x as a young adult
/** @param {Cat} cat */
export const playAge = cat => (cat.age < ADULT ? 4 : cat.age < ADULT * 2 ? 1.5 : 1);
// how a cat lies when it sleeps: curled tight in the cold, a loaf when it's mild, sprawled out when it's warm (or worn out from play)
// Warmth score: the season's value (spring 0.45, summer 0.68, fall 0.3,
// winter 0.05), less 0.45 in rain, +0.15 in a shed, +0.18 at midday
// (30-60% of the day), -0.2 at night, +0.25 after play, -0.2 in a pile.
// Above 0.62 sprawl, above 0.38 loaf, else curl.
/**
 * @param {Cat} cat
 * @param {boolean} afterPlay
 */
export function poseFor(cat, afterPlay) {
  const dayShare = (S.tick % DAY) / DAY;
  let warmth =
    seasonValue([0.45, 0.68, 0.3, 0.05], 0.5) -
    0.45 * wetNow() +
    (inShed(cat.x, cat.y) ? 0.15 : 0) +
    (dayShare > 0.3 && dayShare < 0.6 ? 0.18 : 0) -
    (night() ? 0.2 : 0) +
    (afterPlay ? 0.25 : 0) -
    (cat.pile ? 0.2 : 0);
  return warmth > 0.62 ? 'sprawl' : warmth > 0.38 ? 'loaf' : 'curl';
}
// raises the friendship of two cats with each other by amount (kept 0 to 1)
/**
 * @param {Cat} a
 * @param {Cat} b
 * @param {number} amount
 */
export function bump(a, b, amount) {
  a.fr.set(b.id, clamp(friend(a, b) + amount, 0, 1));
  b.fr.set(a.id, clamp(friend(b, a) + amount, 0, 1));
}
// How far past full a cat keeps eating depends on the food: dense, tasty food (kibble, scraps) overrides satiety; prey is bulky and
// a full cat usually leaves most of a kill. Neutered cats have bigger appetites. Only food actually eaten past full is stored, at FAT_CONVERSION.
export const PALATABILITY = {
    kibble: 0.7,
    treat: 0.8,
    mouse: 0.15,
    bird: 0.2,
    rat: 0.3,
    rabbit: 0.3,
  },
  FAT_CONVERSION = 0.6;
export let eatingPalatability = PALATABILITY.kibble;
// the palatability of what a cat is eating now (eatingPalatability), set by step() for
// each meal; a module cannot assign another module's variable
/** @param {number} palatability */
export function setEatingPalatability(palatability) {
  eatingPalatability = palatability;
}
// share of the food past full that the cat still eats (neutered x1.3)
/**
 * @param {Cat} cat
 * @param {number} palatability
 */
export const appetite = (cat, palatability) => Math.min(1, palatability * (cat.neut ? 1.3 : 1));
// the least energy that counts as a meal: just under a mouse (PREY_V, 4), also
// when a mother carries it to a kitten (0.9 of its value)
const MEAL_ENERGY = 3.5;
// A cat eats food worth energy. Energy is capped at 100; of the part past
// full, the share it still eats (appetite) is stored as body condition, at
// FAT_CONVERSION per unit and BODY_RESERVE per point of condition, but
// only once it is at normal weight (up to 1.5). A meal of MEAL_ENERGY
// or more is noted (ateT) and drawn on the "where cats eat" overlay.
/**
 * @param {Cat} cat
 * @param {number} energy
 * @param {number} [palatability]
 */
export const gain = (cat, energy, palatability = eatingPalatability) => {
  const overFull = cat.E + energy - 100;
  if (overFull > 0) {
    const eatenPastFull = Math.min(overFull, energy) * appetite(cat, palatability);
    if (cat.bc >= 1)
      cat.bc = Math.min(1.5, cat.bc + (eatenPastFull * FAT_CONVERSION) / BODY_RESERVE);
  }
  cat.E = Math.min(100, cat.E + energy);
  if (energy >= MEAL_ENERGY) {
    cat.ateT = S.tick;
    addToOverlay(overlayGrids && overlayGrids.eat, cat.x, cat.y, 1);
  }
};
// A cat is hurt in a fight that cost `cost` over a prize of `prize`: it
// loses `cost` energy, gets a wound of 0.15 to 0.45 times half of
// cost/prize (that factor at most 1.5), and dies with chance
// 0.0015 * cost/prize. Noki & Meko
// with Cat armor take half the loss and a tenth of the risk.
/**
 * @param {Cat} cat
 * @param {number} cost
 * @param {number} prize
 */
export function hurt(cat, cost, prize) {
  const armored = hasPlotArmor(cat);
  cat.grq = 'tense';
  cat.E -= cost * (armored ? 0.5 : 1);
  cat.wound = Math.min(
    1,
    (cat.wound || 0) + rnd(0.15, 0.45) * Math.min(1.5, cost / prize / 2) * (armored ? 0.5 : 1),
  );
  if (SR() < ((0.0015 * cost) / prize) * (armored ? 0.1 : 1)) cat.dead = 'Fight injury';
  startleAwake(cat);
}
// Wakes a cat that is hurt, sprayed, or driven off in its sleep, so that it
// can get away on its next turn. Until 2026-12-31 it slept on, and a raccoon
// could hit it again and again (notes/2026-12-31-hurt-cats-wake-up.md). Kittens in the
// nest cannot walk yet, so they stay as they are.
/** @param {Cat} cat */
export function startleAwake(cat) {
  if (!cat.sleep || cat.nest || cat.dead) return;
  cat.sleep = false;
  cat.napT = 0;
  cat.woke = S.tick;
  cat.tgt = null;
  cat.dec = 0;
  cat.pile = 0;
  cat.grq = 'tense';
}

// the most food a bowl can hold
export const STOCK_CAP = 1500;
