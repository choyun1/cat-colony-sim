//# choose(): what a cat does next, from what it can sense and remember.
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

// @ts-check
import {
  DAY,
  PREY_V,
  BADLY_THIRSTY,
  BIRD_VALUE,
  BIG_RAT_VALUE,
  BOUT,
  P,
  SR,
  rnd,
  clamp,
  TICK_SCALE,
  clockTicks,
} from './constants.js';
import { view } from './view-hooks.js';
import { S } from './shared-state.js';
import { ROADS, W, H } from './map/tiles.js';
import { tileOf, inRoad, crossesWater, routeLen, crossesRoad, inWoods, water } from './routing.js';
import { wetNow, heatNow, inPile, inHedge, inShed, huntTimeFactor, dayNumber } from './weather.js';
import { catGrid, preyGrid, near } from './spatial-grid.js';
import { rabbitMeal } from './rabbits.js';
import {
  sightRange,
  hearingRange,
  stillPreyRange,
  sleepDebt,
  napTry,
  logEvent,
  friend,
} from './cats.js';
import { isTom, sameLine } from './toms-and-queens.js';
import {
  thinOf,
  fatOf,
  desperation,
  NEST_A,
  WEAN_A,
  ADULT,
  finishMove,
  findNest,
  litterOf,
  playAge,
} from './disease-and-life-cycle.js';
import { senseWater, exploreTo, isExploring, findWater, findWaterNow } from './knowledge.js';
import { tameTo, strangerNear } from './trust.js';
import { findBed, underCover, shelterFor } from './movement.js';
import { freePerch, freeSpot, roomAt } from './resting-spots.js';
import { outOfSightAt, stressEffect, wantsToHide } from './stress.js';

// can this cat, with its sight range, see another cat eating at the bowl? Eating means standing within 32 px of the bowl it came for
// while meals are being taken there (step.js sets s.mealT; 15 ticks is the time between a cat's choices)
/**
 * @param {Cat} cat
 * @param {FoodSpot} bowl
 * @param {number} sight
 */
function catEatingAt(cat, bowl, sight) {
  if (bowl.mealT === undefined || S.tick - bowl.mealT > 15) return false;
  if (Math.hypot(bowl.x - cat.x, bowl.y - cat.y) > sight + 32) return false;
  let seen = false;
  near(catGrid, bowl.x, bowl.y, 32, other => {
    if (
      other !== cat &&
      other.tgt &&
      other.tgt.s === bowl &&
      Math.hypot(other.x - cat.x, other.y - cat.y) < sight
    )
      seen = true;
  });
  return seen;
}

// How much prey tempts a cat with 35 energy or more, compared with a starving
// one. Owned cats that were poorly fed were more likely to prey on wild
// vertebrates (odds ratio 4.7; Silva-Rodríguez & Sieving 2011). It was 0.1
// until 2026-12-29; most hunting by fed cats is now for fun (below). Tuned so
// that kills stay within the 139 to 329 mammals and 23 to 46 birds per cat per
// year of Loss et al. 2013.
const FED_HUNTING = 0.03;

// Hunting for fun: about once a day, a fed cat goes after the nearest prey it
// notices, whatever its hunger. Cats that are not hungry kill too (Biben 1979),
// and hungry cats leave their food to kill a rat (Adamec 1976). How often, how
// far, and how long are guesses, checked against the yearly kills (docs/design/
// hunting-for-fun.md; notes/2026-12-29-hunting-for-fun.md).
const FUN_HUNT_REACH = 200; // px
const FUN_HUNT_LASTS = 300; // ticks, 6 hours

// How strong a cat's urge to hunt for fun is: about 1 on average, 2.2 for a
// typical Gremlin and 0.2 for a typical Hider. Playful cats feel it more and
// cautious cats less: pet cats that bring home prey score high on extraversion
// or low on neuroticism (docs/design/hunting-for-fun.md, decision 4). The
// formula is a guess. 0.8062 is its average over the six personality types.
/** @param {Cat} cat */
const funHuntDrive = cat => ((0.5 + cat.tr.play) * (1.25 - cat.tr.cau)) / 0.8062;

// Is the urge due, and is this cat fit for it? Only fed, healthy, rested
// adults that are not looking after a nest, and not in heavy rain.
/**
 * @param {Cat} cat
 * @param {number} wetness
 */
const feelsLikeHunting = (cat, wetness) =>
  cat.age >= ADULT &&
  cat.E >= 35 &&
  cat.bc > 0.85 &&
  cat.sp < 0.92 &&
  wetness < 0.5 &&
  !cat.nestPos &&
  cat.wound < 0.3 &&
  S.tick >= (cat.nextFunHunt || 0);

// The nearest prey this cat notices within FUN_HUNT_REACH, by the same senses
// as when it is hungry. Big rats, grown rabbits, prey in hiding, and prey on or
// across a road or water are left alone.
/**
 * @param {Cat} cat
 * @param {boolean} night
 * @returns {Prey | null}
 */
function nearestPrey(cat, night) {
  const sight = sightRange(cat, night),
    hearing = hearingRange(cat);
  let nearest = /** @type {Prey | null} */ (null),
    nearestDistance = Infinity;
  near(preyGrid, cat.x, cat.y, FUN_HUNT_REACH, (p, d2) => {
    const d = Math.sqrt(d2);
    if (d >= nearestDistance || p === cat.ign || p.hid || p.gone || p.grown || p.big) return;
    const noticedWithin = p.bird
      ? night
        ? hearing
        : sight
      : p.run
        ? Math.max(sight, hearing * 1.5)
        : stillPreyRange(cat, night, p);
    if (d > noticedWithin || inRoad(p.x, p.y)) return;
    if (crossesRoad(cat.x, cat.y, p.x, p.y) || crossesWater(cat.x, cat.y, p.x, p.y)) return;
    nearest = p;
    nearestDistance = d;
  });
  return nearest;
}

// A mother with this much energy or less eats before she nurses again. Until
// 2026-12-27 she went back to nurse with no energy at all while her reserves
// were above 60%. Real mothers eat about twice as much while nursing; the
// value is a guess (docs/design/starving-mothers.md).
const NURSE_ENERGY = 30;

// A cat at full stress effect that is not thin looks for food only below this
// much energy, instead of 88 (72 in quiet hours), and a less stressed one below
// a level in between: the more stressed shelter cats were, the less they ate
// (Tanaka et al. 2012). The value is a guess (docs/design/gradual-stress.md).
const STRESSED_FULL = 50;

// A healthy adult with this much energy or more does not go looking for food.
// It rests until it is below this, then eats until it is full, so it makes
// fewer trips. Until 2026-12-31 it set off for food at anything below full.
// The value is a guess (docs/design/pace-of-needs.md, decision 2).
const HUNGRY_AT = 60;
// How long, in ticks, a cat that was hungry goes on eating or looking for food
// after its energy has passed HUNGRY_AT. A guess.
const KEEPS_EATING = 200;
// A cat that is not hungry still eats at a bowl or scraps this close, px. Without
// it more food spoiled in the bowls, and the old city had fewer cats. A guess.
const EATS_WITHIN = 80;
// How far a cat with nothing to do goes for a better place to rest, px. A guess.
const REST_REACH = 120;

// How cats wait out the rain (docs/design/cats-in-rain.md). A cat in the open gets wet
// from this much rain on (sim/step.js), and grooms to dry off while its coat is
// wetter than MOSTLY_DRY. It goes for cover, and stays there, while its energy is over
// 45, less in heavier rain: 25 in a storm. Feral cats rested more in wet weather
// (Harper 2004), but how hungry a cat must be to go out is a guess.
const GETS_WET = 0.25,
  MOSTLY_DRY = 0.35;
/** @param {number} wetness */
const energyToWait = wetness => 45 - 20 * wetness;

// What a cat is doing when no other cat can draw it into play: playing, hunting,
// going to eat, defending her kittens, or moving them to a new nest. Until
// 2026-12-31 play could pull a mother away from defending
// (notes/2026-12-31-smaller-bugs.md).
const NOT_FREE_TO_PLAY = ['play', 'prey', 'stn', 'defend', 'fetch', 'den'];

// Drinking in passing. Cats drink little and get most of their water from
// moist food when they have it: on food that was 82% water they drank under
// 1 ml a day, on dry food about 100 ml (Thomas et al. 2017,
// doi 10.1017/jns.2017.9). So a cat turns aside for water that is close,
// farther the drier it is, and goes any distance only when badly thirsty. All
// four numbers are tuning guesses
// (notes/2026-12-31-drinking-in-passing.md).
const DRINK_BELOW = 0.8, // share of its water left at which it will drink
  NEAR_DETOUR = 60, // px it turns aside with half its water or more
  FAR_DETOUR = 200, // px when almost badly thirsty
  DETOUR_GROWS_BELOW = 0.5; // share of its water left
// How far out of its way, in px, a cat goes for a drink: farther the drier it
// is, and up to twice as far in full heat.
/** @param {Cat} cat */
function drinkDetour(cat) {
  const dryness = clamp(
    (DETOUR_GROWS_BELOW - (cat.hyd ?? 1)) / (DETOUR_GROWS_BELOW - BADLY_THIRSTY),
    0,
    1,
  );
  return (NEAR_DETOUR + (FAR_DETOUR - NEAR_DETOUR) * dryness) * (1 + heatNow());
}
// ---------- decisions: only what the cat can sense, plus its memory ----------
// Sets the cat's next goal (cat.tgt). The checks run in order of
// urgency, and the first that applies wins: stay in bed, nap, leave the
// map, drink when badly thirsty, carry a kitten, court, look after a
// nest, nurse, drink in passing, perch, top up at a full bowl, shelter from
// rain, shade in the heat, go to bed, catnap, wait under cover until it is dry,
// hunt for fun, play, follow mother, go home when
// full, meet the caretaker at breakfast; otherwise it scores every known
// bowl, trap and prey in reach, and takes the best (or patrols, naps,
// explores, rests, or wanders). A grown cat that is not hungry skips the bowls
// that are out of its way. step() calls this every 15 ticks or so.
/**
 * @param {Cat} cat
 * @param {boolean} night
 */
export function choose(cat, night) {
  // a cat that went to bed under 240 ticks ago stays there, unless it is
  // thirsty or hungry or its bedmate got up
  if (
    cat.tgt &&
    cat.tgt.k === 'bed' &&
    S.tick - (cat.tgt.t0 || 0) < 240 &&
    (cat.hyd ?? 1) >= BADLY_THIRSTY &&
    cat.E > 25 &&
    !(cat.tgt.with && !cat.tgt.with.sleep) &&
    !cat.inTrap
  )
    return;
  // a tired weaned cat may nap: the chance rises from 20% with sleep debt
  if (
    /** @type {number} */ (cat.sd) > 0.08 &&
    cat.E > 15 &&
    cat.age >= WEAN_A &&
    !cat.nestPos &&
    !cat.inTrap &&
    (cat.hyd ?? 1) >= BADLY_THIRSTY &&
    SR() < 0.2 + 0.8 * sleepDebt(cat) &&
    napTry(cat)
  )
    return;
  const traits = cat.tr,
    stress = stressEffect(cat); // 0 to 1
  // how keen it is to hunt now: by time of day, down to 60% in rain and
  // 40% in full heat
  const huntMood = huntTimeFactor() * (1 - 0.4 * wetNow()) * (1 - 0.6 * heatNow()),
    wetness = wetNow();
  if (cat.leaving) {
    cat.tgt = { k: 'leave', x: cat.leaveX, y: cat.leaveY };
    return;
  }
  // Badly thirsty (water under BADLY_THIRSTY): go to the nearest known water; if it
  // knows none, listen and sniff for water (at most every 120 ticks);
  // failing that, explore.
  if (P.heat && cat.age >= WEAN_A && !cat.carryKit && cat.hyd != null && cat.hyd < BADLY_THIRSTY) {
    const waterPlace = findWater(cat);
    if (waterPlace) {
      cat.tgt = { k: 'drink', x: waterPlace[0], y: waterPlace[1], s: waterPlace[2], urgent: 1 };
      return;
    }
    if (!(S.tick - (cat._hw || -1e9) < 120)) {
      cat._hw = S.tick;
      if (senseWater(cat)) {
        const sensedPlace = findWaterNow(cat);
        if (sensedPlace) {
          cat.tgt = {
            k: 'drink',
            x: sensedPlace[0],
            y: sensedPlace[1],
            s: sensedPlace[2],
            urgent: 1,
          };
          return;
        }
      }
    }
    const trip = exploreTo(cat);
    if (trip) {
      cat.tgt = trip;
      return;
    }
  }
  // carrying a kitten somewhere; courting a queen in heat (a tom in good
  // shape: energy over 35, body condition over 0.8)
  if (cat.carryK && !cat.carryK.dead) {
    cat.tgt = { k: 'carry', x: cat.carryK.x, y: cat.carryK.y };
    return;
  }
  if (cat.court) {
    const queen = cat.court;
    if (isTom(cat) && !queen.dead && queen.estrus > 0 && cat.E > 35 && cat.bc > 0.8) {
      cat.tgt = { k: 'court', x: queen.x, y: queen.y };
      return;
    }
    cat.court = null;
  }
  // A mother with kittens in the nest. At most once every 1.5 days she
  // may move them (10% of her daily chances, once a kitten is 20% of the
  // way to leaving the nest) to a new nest at least 70 px away, carrying
  // them one at a time, within a day. She nurses about every 6 hours,
  // sleeps at the nest, and guards it when the other mother sharing it is
  // away.
  if (cat.nestPos && litterOf(cat).some(k => k.nest && k.age < NEST_A)) {
    if (
      !cat.moveNest &&
      S.tick - (cat.lastMove || -1e9) > 1.5 * DAY &&
      (S.tick + cat.id) % DAY < 15 &&
      SR() < 0.1 &&
      (cat.hyd ?? 1) > 0.5 &&
      (cat.lastMove = S.tick) &&
      litterOf(cat).some(k => k.nest && k.age > NEST_A * 0.2)
    )
      cat.moveNest = { pending: true, why: 'routine' };
    if (cat.moveNest && cat.moveNest.pending) {
      const newNest = findNest(cat, cat.nestPos);
      if (newNest && Math.hypot(newNest[0] - cat.nestPos[0], newNest[1] - cat.nestPos[1]) >= 70) {
        const hid =
          inShed(newNest[0], newNest[1]) || inPile(newNest[0], newNest[1])
            ? true
            : inHedge(newNest[0], newNest[1]) || inWoods(newNest[0], newNest[1])
              ? SR() < 0.7
              : false;
        cat.moveNest = { to: newNest, hid, why: cat.moveNest.why };
        S.nestMoves = (S.nestMoves || 0) + 1;
        if (cat.moveNest.why !== 'routine') S.nestMovesT = (S.nestMovesT || 0) + 1;
        logEvent(
          cat,
          'movenest',
          cat.moveNest.why === 'routine'
            ? 'Moved her kittens to a new nest'
            : 'Moved her kittens to a new nest after ' + cat.moveNest.why,
        );
      } else cat.moveNest = null;
    }
    if (
      cat.moveNest &&
      !cat.moveNest.pending &&
      S.tick - (cat.moveNest.t0 || (cat.moveNest.t0 = S.tick)) > DAY
    )
      finishMove(cat);
    if (cat.moveNest && !cat.moveNest.pending) {
      // a move that is not pending always has a new nest
      const left = litterOf(cat).filter(
        k =>
          k.nest &&
          k.age < NEST_A &&
          k.nest !== /** @type {NestMove} */ (cat.moveNest).to &&
          !k.carriedBy,
      );
      if (cat.carryKit && !cat.carryKit.dead) {
        cat.tgt = {
          k: 'den',
          x: /** @type {Point} */ (cat.moveNest.to)[0],
          y: /** @type {Point} */ (cat.moveNest.to)[1],
        };
        return;
      }
      if (left.length) {
        const nearestKitten = left.reduce((a, b) =>
          Math.hypot(a.x - cat.x, a.y - cat.y) < Math.hypot(b.x - cat.x, b.y - cat.y) ? a : b,
        );
        cat.tgt = { k: 'fetch', o: nearestKitten, x: nearestKitten.x, y: nearestKitten.y };
        return;
      }
      cat.nestPos = /** @type {Point} */ (cat.moveNest.to);
      cat.moveNest = null;
    }
    // a nursing mother goes back to the nest every few hours, and sleeps
    // there; with little energy she eats first
    if (
      S.tick - (cat.lastNurse || -1e9) > clockTicks(150) &&
      cat.E > NURSE_ENERGY &&
      litterOf(cat).some(k => k.nest && k.age < NEST_A && k.E < 85)
    ) {
      view.say(cat, 'trill');
      cat.tgt = { k: 'nurse', x: cat.nestPos[0] + rnd(-4, 4), y: cat.nestPos[1] + rnd(-4, 4) };
      return;
    }
    if (cat.sp > 0.75 && cat.E > 55) {
      cat.tgt = {
        k: 'bed',
        x: cat.nestPos[0] + rnd(-5, 5),
        y: cat.nestPos[1] + rnd(-5, 5),
        with: null,
        t0: S.tick,
      };
      return;
    }
    if (cat.E > 40 && Math.hypot(cat.x - cat.nestPos[0], cat.y - cat.nestPos[1]) < 120) {
      const mate = S.cats.find(
        o =>
          o !== cat &&
          !o.dead &&
          o.nestPos &&
          (sameLine(o, cat) || friend(cat, o) > 0.1) &&
          Math.hypot(
            o.nestPos[0] - /** @type {Point} */ (cat.nestPos)[0],
            o.nestPos[1] - /** @type {Point} */ (cat.nestPos)[1],
          ) < 30 &&
          litterOf(o).some(k => k.nest && k.age < NEST_A),
      );
      if (mate && Math.hypot(mate.x - cat.nestPos[0], mate.y - cat.nestPos[1]) > 90) {
        if (!cat.onGuard) {
          cat.onGuard = 1;
          S.denGuards = (S.denGuards || 0) + 1;
        }
        cat.tgt = { k: 'rest', x: cat.nestPos[0] + rnd(-8, 8), y: cat.nestPos[1] + rnd(-8, 8) };
        return;
      }
    }
    cat.onGuard = 0;
  }
  // kittens out of the nest but not weaned, and hungry (energy under 60):
  // nurse the hungriest, at most every 8 hours, unless she has to eat first
  {
    const hungryKittens = litterOf(cat).filter(k => !k.nest && k.age < WEAN_A && k.E < 60);
    if (
      hungryKittens.length &&
      S.tick - (cat.lastNurse || -1e9) > clockTicks(200) &&
      cat.E > NURSE_ENERGY
    ) {
      const hungriest = hungryKittens.reduce((a, b) => (a.E < b.E ? a : b));
      cat.tgt = { k: 'nurse', x: hungriest.x + rnd(-3, 3), y: hungriest.y + rnd(-3, 3) };
      return;
    }
  }
  // Drink in passing: a cat turns aside for water it knows of nearby, and
  // otherwise gets on with what it is doing. Not while after prey.
  if (
    P.heat &&
    cat.age >= WEAN_A &&
    cat.hyd != null &&
    cat.hyd < DRINK_BELOW &&
    !(cat.tgt && cat.tgt.k === 'prey')
  ) {
    const waterPlace = findWater(cat);
    if (waterPlace && waterPlace[3] <= drinkDetour(cat)) {
      cat.tgt = { k: 'drink', x: waterPlace[0], y: waterPlace[1], s: waterPlace[2] };
      return;
    }
  }
  // How often a cat takes up a perch, a snack or play follows the
  // clock: in a longer day it makes more choices, so each chance is
  // multiplied by TICK_SCALE (1/2 at 1,200 ticks a day).
  // by day and out of the rain, a fed, rested cat sometimes (12%) climbs a perch within 150
  // px for 80 to 220 ticks, less often the more stressed it is: it is in plain
  // sight there
  if (
    !night &&
    wetness <= GETS_WET &&
    cat.age >= WEAN_A &&
    cat.E > 55 &&
    cat.sp < 0.6 &&
    (cat.hyd ?? 1) > 0.5 &&
    !cat.nestPos &&
    SR() < 0.12 * (1 - stress) * TICK_SCALE
  ) {
    const perch = freePerch(cat, cat.x, cat.y, 150);
    if (perch) {
      cat.tgt = { k: 'perch', x: perch[0], y: perch[1] };
      cat.perchT = Math.round(rnd(80, 220));
      return;
    }
  }
  // a well-fed cat (energy 90+) sometimes (15%) tops up at a known bowl
  // within 150 px holding at least 200, less often the more stressed it is
  if (cat.E >= 90 && cat.age >= WEAN_A && SR() < 0.15 * (1 - stress) * TICK_SCALE) {
    let nearestBowl = null,
      nearestDistance = 150;
    for (const st of S.act) {
      if (st.stock < 200 || !cat.kn.has(st)) continue;
      const d = Math.hypot(st.x - cat.x, st.y - cat.y);
      if (d < nearestDistance) {
        nearestDistance = d;
        nearestBowl = st;
      }
    }
    if (nearestBowl) {
      cat.tgt = {
        k: 'stn',
        s: nearestBowl,
        x: nearestBowl.x + rnd(-14, 14),
        y: nearestBowl.y + rnd(-14, 14),
      };
      return;
    }
  }
  // rain: get under cover, which a perch is not, and keep to the place it is heading for
  // while there is room
  if (wetness > GETS_WET && cat.E > energyToWait(wetness) && !underCover(cat)) {
    if (cat.tgt && cat.tgt.k === 'shelter' && roomAt(cat, cat.tgt.x, cat.tgt.y)) return;
    const shelter = shelterFor(cat, true, 'cover');
    if (shelter) {
      cat.tgt = { k: 'shelter', x: shelter[0], y: shelter[1] };
      return;
    }
  }
  // in the afternoon heat, get into the shade
  if (P.heat && cat.age >= WEAN_A) {
    const heat = heatNow();
    if (heat > 0.5 && cat.E > 40 && !underCover(cat)) {
      const shelter = shelterFor(cat);
      if (shelter) {
        cat.tgt = { k: 'shade', x: shelter[0], y: shelter[1] };
        return;
      }
    }
  }
  // under cover in the rain, or until its coat is mostly dry, a cat waits: not when it is
  // hungry, thin and not yet full, or a kitten that still goes where its mother goes
  const waitsUnderCover =
    (wetness > GETS_WET || cat.wc > MOSTLY_DRY) &&
    cat.E > energyToWait(wetness) &&
    !(cat.bc < 0.8 && cat.E < 95) &&
    !(cat.age < WEAN_A && cat.mom && !cat.mom.dead) &&
    !cat.nestPos &&
    underCover(cat);
  // bedtime: sleep pressure plus the time of day (cats nap most around midday, least at dawn and dusk).
  // Sleep pressure must pass 0.35 at the quiet hours, 0.85 normally,
  // 0.97 at the peak of the hunt; less when wet (-0.3) or hot (-0.4). A
  // thin cat (body condition under 0.8) stays up to eat unless nearly
  // full or exhausted.
  {
    const thr =
      (huntMood < 0.8 ? 0.35 : huntMood > 1.3 ? 0.97 : 0.85) - 0.3 * wetness - 0.4 * heatNow();
    if (
      cat.sp > thr &&
      (cat.E > 60 || (cat.sp > 0.97 && cat.E > 35)) &&
      !(cat.bc < 0.8 && cat.E < 92 && cat.sp < 0.97)
    ) {
      const bed =
        waitsUnderCover && roomAt(cat, cat.x, cat.y)
          ? /** @type {[number, number, null, boolean]} */ ([cat.x, cat.y, null, true])
          : findBed(cat);
      cat.tgt = { k: 'bed', x: bed[0], y: bed[1], with: bed[2], t0: S.tick, room: bed[3] };
      return;
    }
  }
  // badly short of sleep: even a fairly hungry cat stops for a catnap
  if (
    sleepDebt(cat) > 0.5 &&
    cat.E > 25 &&
    cat.age >= WEAN_A &&
    !cat.nestPos &&
    (cat.hyd ?? 1) >= BADLY_THIRSTY &&
    napTry(cat)
  )
    return;
  if (waitsUnderCover) {
    cat.tgt = { k: 'shelter', x: cat.x, y: cat.y };
    return;
  }
  // hunting for fun: stay on the prey it is after until the time is up, or
  // start a new hunt if the urge is due
  if (cat.funHunt && S.tick < cat.funHunt.until && !cat.funHunt.prey.gone) {
    if (cat.tgt && cat.tgt.k === 'prey' && cat.tgt.p === cat.funHunt.prey) return;
  }
  if (feelsLikeHunting(cat, wetness)) {
    const prey = nearestPrey(cat, night);
    if (prey) {
      cat.funHunt = { prey, until: S.tick + FUN_HUNT_LASTS };
      cat.nextFunHunt = S.tick + (rnd(0.5, 1.5) * DAY) / funHuntDrive(cat);
      cat.tgt = { k: 'prey', p: prey, x: prey.x, y: prey.y };
      S.funHunts = (S.funHunts || 0) + 1;
      return;
    }
  }
  // play: kittens most, Gremlins most of the types; never when hungry, sleepy, wet, or at the peak
  // of the hunt, and less the more stressed (stressed cats played less; Carlstead et al. 1993).
  // Chance 15% x playfulness x age factor x (1 - effect of stress). A cat that wants to hide is not asked. The partner is the best
  // nearby (110 px) free, awake, fed cat by friendship, +0.5 for family,
  // +0.3 if both are young, +0.3 x its playfulness (at least 0.25, not
  // across a road or water); they play for 80 to 170 ticks. With no
  // partner, it bats at something 40 px away for 60% as long.
  if (
    cat.E > 40 &&
    cat.bc > 0.85 &&
    cat.sp < 0.92 &&
    wetness < 0.2 &&
    huntMood < 1.3 &&
    cat.pcool <= 0 &&
    SR() < 0.15 * cat.tr.play * playAge(cat) * (1 - stress) * TICK_SCALE
  ) {
    let best = /** @type {Cat | null} */ (null),
      bestLiking = -1;
    near(catGrid, cat.x, cat.y, 110, o => {
      if (
        o === cat ||
        o.sleep ||
        wantsToHide(o) ||
        o.E < 50 ||
        o.pcool > 0 ||
        o.sp > 0.8 ||
        o.inTrap ||
        (o.tgt && NOT_FREE_TO_PLAY.includes(o.tgt.k))
      )
        return;
      const liking =
        friend(cat, o) +
        (o.mom === cat || cat.mom === o || (o.mom && o.mom === cat.mom) ? 0.5 : 0) +
        (o.age < ADULT * 2 && cat.age < ADULT * 2 ? 0.3 : 0) +
        0.3 * o.tr.play;
      if (
        liking > 0.25 &&
        liking > bestLiking &&
        !crossesRoad(cat.x, cat.y, o.x, o.y) &&
        !crossesWater(cat.x, cat.y, o.x, o.y)
      ) {
        bestLiking = liking;
        best = o;
      }
    });
    const playTicks = Math.round(rnd(80, 170));
    if (best) {
      cat.tgt = { k: 'play', o: best, chase: true, x: best.x, y: best.y };
      best.tgt = { k: 'play', o: cat, chase: false, x: cat.x, y: cat.y };
      cat.pl = best.pl = playTicks;
      best.dec = playTicks;
    } else {
      const angle = rnd(0, 6.28),
        x = cat.x + Math.cos(angle) * 40,
        y = cat.y + Math.sin(angle) * 40;
      if (!water(x, y) && !inRoad(x, y)) {
        cat.tgt = { k: 'play', x, y, toy: true };
        cat.pl = Math.round(playTicks * 0.6);
      }
    }
    if (cat.tgt && cat.tgt.k === 'play') return;
  }
  // weaning kittens stay with their mother: sleep beside her, eat where she eats, otherwise tag along
  if (
    cat.mom &&
    !cat.mom.dead &&
    cat.age >= NEST_A &&
    cat.age < WEAN_A &&
    !(cat.E < 55 && !(m_ => m_.tgt && m_.tgt.k === 'stn')(cat.mom))
  ) {
    const mother = cat.mom;
    if (mother.sleep) {
      cat.tgt = {
        k: 'bed',
        x: mother.x + rnd(-6, 6),
        y: mother.y + rnd(-6, 6),
        with: mother,
        t0: S.tick,
      };
      return;
    }
    if (
      mother.tgt &&
      mother.tgt.k === 'stn' &&
      cat.E < 90 &&
      // @ts-expect-error: a goal of kind stn always has its place, s
      (mother.tgt.s.dump || S.act.includes(/** @type {Bowl} */ (mother.tgt.s)))
    ) {
      cat.tgt = {
        k: 'stn',
        s: /** @type {Bowl} */ (mother.tgt.s),
        x: /** @type {Bowl} */ (mother.tgt.s).x + rnd(-12, 12),
        y: /** @type {Bowl} */ (mother.tgt.s).y + rnd(-12, 12),
      };
      return;
    }
    if (Math.hypot(mother.x - cat.x, mother.y - cat.y) > 18 || cat.E > 60) {
      cat.tgt = { k: 'follow', x: mother.x, y: mother.y };
      return;
    }
  }
  // full enough: go home (energy over 72 at the quiet hours, else 88;
  // a thin cat eats on to 95). The more stressed a cat is, the less it is content
  // with, and the more often it hides instead of going home if there is
  // somewhere to hide.
  const calmFullAt = huntMood < 0.8 ? 72 : 88,
    fullAt = calmFullAt + (STRESSED_FULL - calmFullAt) * stress;
  if (cat.E > fullAt && !(cat.bc < 0.8 && cat.E < 95)) {
    if (wantsToHide(cat)) {
      if (outOfSightAt(cat.x, cat.y)) {
        cat.tgt = { k: 'hide', x: cat.x, y: cat.y };
        return;
      }
      // keep to the place it is already heading for while there is room
      if (cat.tgt && cat.tgt.k === 'hide' && roomAt(cat, cat.tgt.x, cat.tgt.y)) return;
      const place = shelterFor(cat, false, 'cover');
      if (place) {
        cat.tgt = { k: 'hide', x: place[0], y: place[1] };
        return;
      }
    }
    cat.tgt = { k: 'home', x: cat.hx, y: cat.hy };
    return;
  }
  // breakfast: a tame-enough cat (0.5+) heads for its caretaker's bowl
  // when the caretaker is about to feed (from 5% of a day before until
  // 4% after), if the bowl is within 500 px (or 700 px of walking
  // around water)
  if (P.care && cat.E < 85 && S.carers && tameTo(cat, S.carers[tileOf(cat.x, cat.y)]) >= 0.5) {
    const carer = S.carers[tileOf(cat.x, cat.y)],
      dayPoint = (S.tick % DAY) / DAY;
    if (
      carer &&
      carer.inside &&
      !carer.went &&
      !carer.vacant &&
      !(/** @type {number} */ (carer.away) >= dayNumber()) &&
      dayPoint > carer.start - 0.05 &&
      dayPoint < carer.start + 0.04
    ) {
      const st = S.act.find(s => s.ti === carer.ti && cat.kn.has(s));
      if (
        st &&
        Math.hypot(st.x - cat.x, st.y - cat.y) < 500 &&
        (!crossesWater(cat.x, cat.y, st.x, st.y) || routeLen(cat.x, cat.y, st.x, st.y) < 700)
      ) {
        cat.tgt = { k: 'breakfast', x: st.x + rnd(-24, 24), y: st.y + rnd(-24, 24) };
        return;
      }
    }
  }
  // ---- scoring: every option gets a value, and the best over 0.4 wins ----
  let /** @type {Goal | null} */ best = null,
    bestValue = 0.4;
  const nursing = cat.nestPos && litterOf(cat).some(k => k.nest && k.age < NEST_A),
    // walking cost: 4 per 300 px
    /** @type {(x: number, y: number) => number} */
    distanceCost = (x, y) => (Math.hypot(x - cat.x, y - cat.y) / 300) * 4;
  // How much risks and crowds count: x1 when energy is 70 or more, down
  // to x0.3 when starving (hunger overrides fear).
  const riskWeight = 0.3 + 0.7 * Math.min(1, cat.E / 70),
    shyDay = !night && tameTo(cat, null) < 0.5;
  // Hazard of going to (x, y): water in the way costs 6, or with rt the
  // extra walk around it (4 per 300 px, + 0.5; 99 if cut off); a road
  // costs 2 + 12 x caution + 15 x road fear + 12 x how busy it is (x0.3
  // for an alley); woods at night with coyotes, 14 x caution. All but
  // the walk around water are scaled by riskWeight and eased by
  // desperation.
  /** @type {(x: number, y: number, rt?: number) => number} */
  const hazard = (x, y, rt) => {
    let penalty = 0,
      detourCost = 0;
    if (crossesWater(cat.x, cat.y, x, y)) {
      if (rt) {
        const pathLength = routeLen(cat.x, cat.y, x, y);
        detourCost =
          pathLength === Infinity
            ? 99
            : 0.5 + ((pathLength - Math.hypot(x - cat.x, y - cat.y)) / 300) * 4;
      } else penalty = 6;
    }
    if (P.road) {
      const roadNumber = crossesRoad(cat.x, cat.y, x, y);
      if (roadNumber)
        penalty +=
          (2 + traits.cau * 12 + cat.rf * 15 + S.busy[roadNumber - 1] * 12) *
          (ROADS[roadNumber - 1].k === 'alley' ? 0.3 : 1);
    }
    if (P.coyote && night && inWoods(x, y)) penalty += traits.cau * 14;
    return penalty * riskWeight * (1 - 0.5 * desperation(cat)) + detourCost;
  };
  // Bowls and scrap piles it knows within 650 px (and any it sees now).
  // In sight, it reads the crowd, the top cat's rank, and the stock, and
  // remembers them; out of sight it goes by memory (see below).
  if (cat.E < HUNGRY_AT) cat.hungryT = S.tick;
  // thin, young, pregnant, and nursing cats eat whenever they can
  const wantsFood =
    cat.age < ADULT ||
    cat.bc < 0.9 ||
    cat.preg > 0 ||
    !!cat.litter ||
    S.tick - (cat.hungryT ?? -1e9) < KEEPS_EATING;
  const sight = sightRange(cat, night);
  for (const s of P.scraps ? /** @type {FoodSpot[]} */ (S.act).concat(S.dumps) : S.act) {
    const distance = Math.hypot(s.x - cat.x, s.y - cat.y);
    if (distance > 650) continue;
    if (!cat.kn.has(s)) {
      if (distance < sight) {
        cat.kn.set(s, S.tick);
        if (cat.age >= ADULT) S.finds = (S.finds || 0) + 1;
      } else continue;
    }
    let crowd = 0,
      mxd = -1e9,
      stock;
    let bully = false;
    if (distance < sight) {
      near(catGrid, s.x, s.y, 45, o => {
        if (o !== cat) {
          crowd++;
          if (o.dom > mxd) mxd = o.dom;
          if (cat.avoid && cat.avoid.until > S.tick && o.id === cat.avoid.id) bully = true;
        }
      });
      stock = s.stock;
      const memory = cat.mem.get(s);
      // fed: this cat has seen food here at least once, or seen another cat eating here
      const fed = stock >= 3 || (memory && memory.fed) || catEatingAt(cat, s, sight);
      cat.mem.set(s, { crowd, mxd, stock, t: S.tick, bully, fed });
    } else {
      let memory = cat.mem.get(s);
      // Following the crowd: a cat seen eating at a bowl remembered as never stocked means there is food there now.
      // A tuning rule; the closest support is Chesler 1969 and the review by Fugazza et al. 2021 (NOTES.md, 2026-12-22).
      if (memory && !memory.fed && !s.dump && catEatingAt(cat, s, sight)) {
        memory = {
          crowd: memory.crowd,
          mxd: memory.mxd,
          stock: 30,
          t: S.tick,
          bully: memory.bully,
          fed: true,
        };
        cat.mem.set(s, memory);
        S.bowlTips = (S.bowlTips || 0) + 1;
      }
      // What a cat saw at a bowl holds for 2 days, then it assumes the bowl has been filled again. A bowl it has never
      // seen stocked stays empty in its memory until it sees food there. Garbage piles always follow the 2-day rule.
      if (memory && (S.tick - memory.t < 2 * DAY || (!memory.fed && !s.dump))) {
        crowd = memory.crowd;
        mxd = memory.mxd;
        stock = memory.stock;
        bully = /** @type {boolean} */ (!!memory.bully && cat.avoid && cat.avoid.until > S.tick);
      } else stock = s.dump ? 15 : 30;
    }
    if (stock < 3 || !(wantsFood || distance < EATS_WITHIN)) continue;
    // hunger overrides shyness: a starving cat braves a crowded bowl
    const crowdWeight = crowd * riskWeight;
    // Value: one feeding (8), less if under 24 is left, divided by the
    // crowd (fighters mind it less); +3 to stay with the bowl it chose;
    // loners and cautious cats mind crowds more; x0.35 if a higher-ranked
    // cat is there (unless hungry); x0.2 if its bully is there (unless
    // desperate); more when hungry (up to x2.05) and desperate (up to x4);
    // less where a raider just was, by distance and hazards, near a
    // stranger by day for a shy cat, and near a fresh body.
    let value =
      (BOUT * Math.min(1, stock / (BOUT * 3))) / (1 + crowdWeight * (0.9 - 0.6 * traits.esc));
    if (cat.tgt && cat.tgt.s === s) value += 3;
    if (traits.soc < 0) value /= 1 + crowdWeight * 0.6;
    value /= 1 + crowdWeight * traits.cau * 0.25;
    if (P.hier && cat.dom < mxd - 1) value *= 0.35 + 0.65 * (1 - riskWeight);
    if (bully) value *= 0.2 + 0.8 * desperation(cat);
    value *= (1 + 1.5 * (1 - riskWeight)) * (1 + 3 * desperation(cat));
    if (s.raid && S.tick - s.raid < 12)
      value -=
        (s.raidK === 'opossum' ? 3 * traits.cau : 8 * (0.3 + traits.cau)) * (1 - desperation(cat));
    value -= distanceCost(s.x, s.y) + hazard(s.x, s.y, 1);
    if (shyDay && strangerNear(cat, s.x, s.y))
      value -= 3 * (1 - traits.tame) * (1 - desperation(cat));
    if (
      S.bodies &&
      S.bodies.some(
        (/** @type {Remains} */ b) =>
          b.fresh && Math.abs(b.x - s.x) < 45 && Math.abs(b.y - s.y) < 45,
      )
    )
      value -= 3 + 5 * traits.cau;
    if (value > bestValue) {
      bestValue = value;
      best = { k: 'stn', s, x: s.x + rnd(-14, 14), y: s.y + rnd(-14, 14) };
    }
  }
  // A baited trap in sight (350 px at most) tempts a cat that is not
  // trap-shy, 22% of the time (less if cautious): worth 1.3 feedings,
  // more when hungry, minus 7 x caution, distance and hazards. The 22% is
  // per choice. It was 30% at 600 ticks a day, where a cat chose half as
  // often; 15% would give the same number of chances a day, but halved the
  // cats trapped (NOTES.md, 2026-12-22).
  if (
    S.traps.length &&
    cat.E < 85 &&
    !cat.trapShy &&
    !cat.nest &&
    SR() < 0.22 * (1 - 0.8 * traits.cau)
  )
    for (const t of S.traps) {
      if (t.caught) continue;
      const d = Math.hypot(t.x - cat.x, t.y - cat.y);
      if (d > Math.min(sight, 350)) continue;
      const value =
        BOUT * 1.3 * (1 + 1.5 * (1 - riskWeight)) -
        traits.cau * 7 -
        (t.kind === 'ac' ? 0 : 0) -
        distanceCost(t.x, t.y) -
        hazard(t.x, t.y);
      if (value > bestValue) {
        bestValue = value;
        best = { k: 'trap', t, x: t.x, y: t.y };
      }
    }
  // Prey. catchOdds: its chance of catching, relative to an average cat:
  // skill helps; thin, fat, wounded, and old cats do worse, and a thin
  // cat also hunts less (x0.6 at most). hungerToHunt: 1 at 10 energy or
  // less, falling to FED_HUNTING at 35 or more.
  const hearing = hearingRange(cat),
    reach = Math.max(sight, hearing * 1.5),
    basePounce = clamp(1 - P.dodge, 0.03, 0.97),
    hungerToHunt = 1 - (1 - FED_HUNTING) * clamp((cat.E - 10) / 25, 0, 1),
    catchOdds =
      (clamp(
        1 -
          P.dodge +
          (cat.sk - 0.55) * 0.5 -
          0.25 * thinOf(cat) -
          0.4 * fatOf(cat) -
          0.2 * cat.wound -
          0.15 * (cat.old || 0),
        0.03,
        0.97,
      ) /
        basePounce) *
      (1 - 0.4 * thinOf(cat));
  near(preyGrid, cat.x, cat.y, reach, (p, d2) => {
    if (p === cat.ign || inRoad(p.x, p.y) || (p.rat && p.hid)) return;
    const d = Math.sqrt(d2);
    // what the prey is worth, in mice of energy x hunt mood x hunger
    // (up to x1.3) x catchOdds. A bird counts 1.4 mice, a rat 0.8, a
    // young rabbit half its meal; a big rat or a grown rabbit is worth
    // little, and a grown rabbit nothing except to a strong, skilled
    // adult.
    const gross =
        PREY_V *
        (p.bird
          ? BIRD_VALUE
          : p.rat
            ? p.big
              ? BIG_RAT_VALUE *
                (traits.cau < 0.5 && cat.ab > 0.95 && cat.age >= ADULT ? 0.25 : 0.05)
              : 0.8
            : p.rabbit
              ? // half its worth, as a young one is harder to catch than a mouse; a grown one tempts only a strong, skilled
                // adult, and not much (tuning guesses; docs/design/rabbits.md)
                (rabbitMeal(/** @type {Rabbit} */ (p)) / PREY_V) *
                (!p.grown ? 0.5 : cat.ab > 0.95 && cat.sk > 0.6 && cat.age >= ADULT ? 0.05 : 0)
              : 1) *
        huntMood *
        (1 + 0.3 * desperation(cat)) *
        hungerToHunt *
        catchOdds,
      walkCost = (d / 300) * 4,
      // the prey a hungry cat is already after is worth up to 3 more (nothing extra for a well-fed cat, all 3 for a starving
      // one), so it finishes more of its hunts (a tuning guess; NOTES.md, 2026-12-22)
      keep = cat.tgt && cat.tgt.p === p && cat.tgt.k === 'prey' ? 3 * desperation(cat) : 0;
    if (gross + keep - walkCost <= bestValue) return;
    // whether it can sense the prey: birds by sight (by hearing at
    // night), running prey within reach, still prey within
    // stillPreyRange; value split among rival hunters (each counts 1.5)
    const senseRange = p.bird
      ? night
        ? hearing
        : sight
      : p.run
        ? reach
        : stillPreyRange(cat, night, p);
    if (d > senseRange) return;
    const hazardCost = hazard(p.x, p.y);
    if (gross + keep - walkCost - hazardCost <= bestValue) return;
    let rivals = 0;
    near(catGrid, p.x, p.y, 60, o => {
      if (o !== cat && o.tgt && o.tgt.p === p) rivals++;
    });
    const value = gross / (1 + rivals * 1.5) + keep - walkCost - hazardCost;
    if (value > bestValue) {
      bestValue = value;
      best = { k: 'prey', p, x: p.x, y: p.y };
    }
  });
  // hunting spot: where this cat last caught a mouse or rat, as [x, y, strength]; with no prey in sight it goes back to patrol there.
  // Kept in c.huntSpot; it used to share the name c.hs with the harassment score, which broke both (NOTES.md, 2026-12-20).
  if (
    !best &&
    cat.huntSpot &&
    wantsFood &&
    cat.E < 80 &&
    huntMood >= 1 &&
    cat.huntSpot[2] > 0.3 &&
    Math.hypot(cat.huntSpot[0] - cat.x, cat.huntSpot[1] - cat.y) > 25 &&
    !hazard(cat.huntSpot[0], cat.huntSpot[1])
  ) {
    cat.tgt = { k: 'patrol', x: cat.huntSpot[0] + rnd(-30, 30), y: cat.huntSpot[1] + rnd(-30, 30) };
    return;
  }
  // finding nothing at its hunting spot weakens it (x0.6)
  if (cat.huntSpot && Math.hypot(cat.huntSpot[0] - cat.x, cat.huntSpot[1] - cat.y) < 35 && !best)
    cat.huntSpot[2] *= 0.6;
  // Nothing worth doing: a sleepy cat naps; a hungry one (energy 15 to
  // 50, older than 1.5 x weaning) sets out exploring half the time, and once
  // out keeps going until the trip is over or something better turns up
  // (notes/2026-12-31-exploring-trips-finish.md); a thin,
  // starving one (under 15) rests where it is, and so does a cat that is not
  // hungry; otherwise it wanders near
  // home (toms twice as far: up to 180 x 140 px).
  if (
    !best &&
    cat.sp > 0.9 &&
    cat.E > 15 &&
    cat.age >= WEAN_A &&
    !nursing &&
    (cat.hyd ?? 1) >= BADLY_THIRSTY &&
    SR() < 0.5 + 0.5 * sleepDebt(cat) &&
    napTry(cat)
  )
    return;
  if (
    !best &&
    cat.E >= 15 &&
    cat.E < 50 &&
    cat.age >= WEAN_A * 1.5 &&
    !nursing &&
    !cat.nestPos &&
    (isExploring(cat) || SR() < 0.5)
  ) {
    const trip = exploreTo(cat);
    if (trip) {
      cat.tgt = trip;
      return;
    }
  }
  // Not hungry, and nothing worth doing: it rests where it is if it is under
  // cover, else at the nearest free perch, tree, or shed, else where it is.
  if (!best && !wantsFood) {
    if (cat.tgt && cat.tgt.k === 'rest') return;
    const spot = underCover(cat) ? null : freeSpot(cat, cat.x, cat.y, REST_REACH);
    cat.tgt = spot
      ? { k: 'rest', x: spot[0], y: spot[1] }
      : inRoad(cat.x, cat.y) || water(cat.x, cat.y)
        ? { k: 'home', x: cat.hx, y: cat.hy }
        : { k: 'rest', x: cat.x, y: cat.y };
    return;
  }
  if (!best && cat.bc < 0.9 && cat.E < 15) {
    cat.tgt = { k: 'rest', x: cat.x, y: cat.y };
    return;
  }
  if (!best) {
    if (
      !cat.tgt ||
      (cat.tgt.k !== 'wander' && cat.tgt.k !== 'patrol') ||
      Math.hypot(cat.tgt.x - cat.x, cat.tgt.y - cat.y) < 10
    ) {
      let x,
        y,
        i = 0;
      do {
        const roaming = isTom(cat) ? 2 : 1;
        x = clamp(cat.hx + rnd(-90, 90) * roaming, 15, W - 15);
        y = clamp(cat.hy + rnd(-70, 70) * roaming, 15, H - 15);
      } while ((water(x, y) || inRoad(x, y) || crossesWater(cat.x, cat.y, x, y)) && ++i < 10);
      cat.tgt = { k: 'wander', x, y };
    } else if (cat.tgt.k === 'patrol' && Math.hypot(cat.tgt.x - cat.x, cat.tgt.y - cat.y) < 10)
      cat.tgt = { k: 'wander', x: cat.x, y: cat.y };
  } else cat.tgt = best;
}
