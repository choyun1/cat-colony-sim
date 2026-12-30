//# Caretakers' lives: trips, illness, moving away, replacements
//# (caretakerLifeDay, vacateHouse, leaveForGood).
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

// @ts-check
import { DAY, TICK_SCALE, P, SR, rnd } from './constants.js';
import { S } from './shared-state.js';
import { LY } from './map/tiles.js';
import { dayNumber } from './weather.js';
import { STOCK_CAP } from './disease-and-life-cycle.js';
import { makeCarer } from './people.js';

// caretakers' lives: a few days away now and then (a trip, a cold), and over the years some move away or stop
// (failing health, death), more often the older they are; an empty house may get someone new who starts feeding
//
// Runs once a sim day for each caretaker (from step). Yearly chances are
// turned into daily ones by multiplying by yearFraction, the share of a
// sim year that one sim day is (1/40 at the default season length).
// Where these rates come from, and which are guesses: docs/SOURCES.md, area 5.
/** @param {Caretaker} carer */
export function caretakerLifeDay(carer) {
  const day = dayNumber(),
    yearFraction = 1 / (4 * P.slen);
  carer.yrs = (carer.yrs ?? carer.age0) + yearFraction; // the caretaker's age in years

  // An empty house: a friendly neighbor on the same patch (tolerance, less
  // any grudge, at least 1.6) may start putting some food out, at most once.
  if (carer.vacant && !carer.noRepl && !carer.nbFeed && S.nbrs) {
    const friendlyNeighbors = S.nbrs.filter(
      neighbor => neighbor.ti === carer.ti && neighbor.tol * (1 - neighbor.grudge) >= 1.6,
    );
    if (friendlyNeighbors.length && SR() < 0.35) {
      const neighbor = friendlyNeighbors[Math.floor(SR() * friendlyNeighbors.length)];
      carer.nbFeed = neighbor.name;
      S.nbFeeds = (S.nbFeeds || 0) + 1;
      caretakerLog(carer, 'Neighbor ' + neighbor.name + ' started putting some food out');
    }
  }
  // An empty house gets a new caretaker at 2 a year (so about 6 months
  // empty on average), unless the setting says nobody takes over.
  if (carer.vacant) {
    if (!carer.noRepl && SR() < 2 * yearFraction) {
      const newcomer = makeCarer(carer.ti, (carer.gnum || 0) + 1);
      newcomer.today = day;
      S.carers[carer.ti] = newcomer;
      S.crNew = (S.crNew || 0) + 1;
      caretakerLog(newcomer, 'Moved into the house and started putting food out');
    }
    return;
  }
  if (/** @type {number} */ (carer.away) >= day) return; // still away

  // At most one life event a day, checked in this order:
  // moving away (8% a year), stopping for good (1% a year under 60,
  // 5% at 60 to 74, 15% from 75; over 70, half of these are deaths),
  // or a short absence (1.5 a year).
  const stopPerYear = carer.yrs < 60 ? 0.01 : carer.yrs < 75 ? 0.05 : 0.15;
  if (SR() < 0.08 * yearFraction) {
    leaveForGood(carer, 'Moved away');
    S.crMoved = (S.crMoved || 0) + 1;
  } else if (SR() < stopPerYear * yearFraction) {
    leaveForGood(carer, carer.yrs > 70 && SR() < 0.5 ? 'Died' : 'Stopped feeding (failing health)');
    S.crStopped = (S.crStopped || 0) + 1;
  } else if (SR() < 1.5 * yearFraction) {
    // A short absence of 1 to 4 days: a trip (60%) or being laid up sick.
    const daysAway = Math.round(rnd(1, 4)),
      trip = SR() < 0.6;
    carer.away = day + daysAway - 1;
    S.crAway = (S.crAway || 0) + daysAway;
    // A substitute feeds the cats with chance 0.7 (trip) or 0.3 (sick),
    // times the caretaker's reliability (rel, 0.75 to 1).
    carer.sub = SR() < (trip ? 0.7 : 0.3) * carer.rel;
    // With no substitute, someone going on a trip may leave extra food in
    // each of the caretaker's bowls in use: 80% of a day's ration for each
    // day away (at most 2), times the caretaker's generosity (gen), and no
    // more than 1.6 times STOCK_CAP in a bowl.
    let leftExtra = false;
    if (trip && !carer.sub && SR() < carer.rel) {
      leftExtra = true;
      for (const station of S.act)
        if (station.ti === carer.ti)
          station.stock = Math.max(
            station.stock,
            Math.min(
              STOCK_CAP * 1.6 * Math.max(1, carer.foodScale ?? 1),
              station.stock +
                ((Math.min(daysAway, 2) * 0.8 * 7 * P.food * P.share) / bowlsInUse(carer.ti)) *
                  DAY *
                  TICK_SCALE *
                  carer.gen *
                  (carer.foodScale ?? 1),
            ),
          );
    }
    if (carer.sub) S.crSub = (S.crSub || 0) + 1;
    else if (leftExtra) S.crExtra = (S.crExtra || 0) + 1;
    caretakerLog(
      carer,
      (trip ? 'Away on a trip' : 'Laid up sick') +
        ' for ' +
        daysAway +
        ' day' +
        (daysAway > 1 ? 's' : '') +
        (carer.sub
          ? '; a friend is feeding the cats'
          : leftExtra
            ? '; left extra food out'
            : '; nobody fed the cats'),
    );
  }
}

// In 2 of 3 departures someone who already helped takes over the feeding the
// same day, and the bowls never go empty. 67% of 291 caretakers in Kentucky had
// someone to cover for them when out of town (Neal & Wolf 2023). That is about
// trips, so using it for good departures is a guess: no study of who takes
// over was found (notes/2026-12-29-caretaker-handover.md).
const HANDOVER_CHANCE = 2 / 3;
// The caretaker leaves for good. Either someone takes over at once, or the
// house stands empty until caretakerLifeDay finds a newcomer. Whoever takes
// over is a new person who has to get to know the cats, but puts out as much
// food in as many bowls as before, until they have done 7 rounds and count for
// themselves (updateFoodScale, updateBowls).
/**
 * @param {Caretaker} carer
 * @param {string} why
 */
function leaveForGood(carer, why) {
  vacateHouse(carer, why);
  if (SR() >= HANDOVER_CHANCE) return;
  const successor = makeCarer(carer.ti, (carer.gnum || 0) + 1);
  successor.today = dayNumber();
  successor.foodScale = carer.foodScale;
  successor.bowls = carer.bowls;
  S.carers[carer.ti] = successor;
  S.crTook = (S.crTook || 0) + 1;
  caretakerLog(successor, 'Took over from ' + carer.name + ' (' + why.toLowerCase() + ')');
}

// The caretaker leaves the house (moved, stopped, or died): the house is
// marked empty, and the nicknames the caretaker gave cats are dropped.
/**
 * @param {Caretaker} carer
 * @param {string} why
 */
export function vacateHouse(carer, why) {
  caretakerLog(carer, why);
  carer.vacant = true;
  carer.why = why;
  carer.inside = true;
  for (const [catId, memory] of carer.mem)
    if (memory.name) {
      const cat = S.cats.find(other => other.id === catId);
      if (cat && cat.nick === memory.name) cat.nick = null;
    }
}

// How much food a caretaker puts out follows the number of cats they have
// seen on their last SEEN_ROUNDS rounds: (cats seen / FOOD_SCALE_CATS) to the
// power FOOD_SCALE_POWER, times a normal fill, at most FOOD_SCALE_MAX.
// The power is from the 222 feeders in Gunther et al. 2016 (Front Vet Sci
// 3:21): dry food per cat falls from 62 g a day at 3.3 cats to 38 g at 55,
// so total food rises as cats^0.83. 54 cats seen in a week is a colony of
// about 60 (measured), which gets what every colony got before. The limit
// and the 7 rounds are guesses (docs/design/caretaker-food.md). Rounds are
// counted, not days, so a week of rain does not look like a week without cats.
const SEEN_ROUNDS = 7,
  FOOD_SCALE_CATS = 54,
  FOOD_SCALE_POWER = 0.83,
  FOOD_SCALE_MAX = 1.5,
  FEWEST_CATS = 3; // someone who sees fewer still feeds for this many
// Sets caretaker.foodScale at the start of a round (caretaker.rounds already
// counts it). Before 7 rounds a caretaker does not know the colony yet and
// puts out a normal fill, or what the last caretaker did if they took over
// from one (leaveForGood).
/** @param {Caretaker} carer */
export function updateFoodScale(carer) {
  carer.lastSeen ??= new Map();
  for (const [catId, round] of carer.lastSeen)
    if (carer.rounds - round > SEEN_ROUNDS) carer.lastSeen.delete(catId);
  carer.foodScale =
    carer.rounds <= SEEN_ROUNDS
      ? (carer.foodScale ?? 1)
      : Math.min(
          FOOD_SCALE_MAX,
          Math.pow(Math.max(FEWEST_CATS, carer.lastSeen.size) / FOOD_SCALE_CATS, FOOD_SCALE_POWER),
        );
}

// A caretaker of a big colony sets out more bowls: one for every
// CATS_PER_BOWL cats seen on the last 7 rounds, between fewestBowls and
// MOST_BOWLS, with the same food split over them.
// A bowl is taken away only once BOWL_SLACK fewer cats are seen than it was
// added for, so they do not come and go daily. All three numbers are guesses
// (docs/design/starving-mothers.md).
const CATS_PER_BOWL = 30,
  MOST_BOWLS = 4,
  BOWL_SLACK = 10;
// Industrial patches always have at least this many bowls, with the same food
// split over them. With 2, many cats that slept by the warehouses were far from
// a bowl, got hungry, and hunted more birds than real cats do (tuned;
// notes/2026-12-29-four-bowls-on-industrial-lots.md).
const INDUSTRIAL_BOWLS = 4;
// The fewest bowls a patch has: the Number of stations setting, or more on an
// industrial patch.
/**
 * @param {number} tileIndex
 * @returns {number}
 */
export const fewestBowls = tileIndex =>
  LY[tileIndex].kind === 'ind' ? Math.max(P.st, INDUSTRIAL_BOWLS) : P.st;
// How many of a patch's stations are in use.
/**
 * @param {number} tileIndex
 * @returns {number}
 */
export function bowlsInUse(tileIndex) {
  const carer = P.care && S.carers && S.carers[tileIndex];
  return Math.max(fewestBowls(tileIndex), (carer && carer.bowls) || 0);
}
// Sets caretaker.bowls at the start of a round, after updateFoodScale has
// counted the cats. In the first 7 rounds it stays at the setting,
// or at the last caretaker's number if they took over from one.
/** @param {Caretaker} carer */
export function updateBowls(carer) {
  if (carer.rounds <= SEEN_ROUNDS || !carer.lastSeen) return;
  const before = bowlsInUse(carer.ti),
    bowlsFor = (/** @type {number} */ cats) =>
      Math.min(MOST_BOWLS, Math.ceil(cats / CATS_PER_BOWL));
  carer.bowls = Math.max(
    bowlsFor(carer.lastSeen.size),
    Math.min(before, bowlsFor(carer.lastSeen.size + BOWL_SLACK)),
  );
  const now = bowlsInUse(carer.ti);
  if (now === before) return;
  // food left in a bowl that is taken away goes to waste
  for (const station of S.stn)
    if (station.ti === carer.ti && station.q >= now)
      station.stock = station.water = station.stash = 0;
  S.act = S.stn.filter(station => station.q < bowlsInUse(station.ti));
  caretakerLog(
    carer,
    now > before
      ? 'Set out another bowl for the growing colony'
      : 'Took a bowl away, with fewer cats about',
  );
}

// Adds a line to the caretaker's diary shown in the page (the 7 latest).
/**
 * @param {Caretaker} carer
 * @param {string} text
 */
export function caretakerLog(carer, text) {
  carer.log.unshift({ d: dayNumber(), text });
  if (carer.log.length > 7) carer.log.pop();
}
