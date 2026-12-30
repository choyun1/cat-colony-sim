//# Trust between cats and caretakers, and what a caretaker does with a
//# trusting cat (vet, hand TNR, rehoming).
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

// @ts-check
import { DAY, P, SR, rnd } from './constants.js';
import { S } from './shared-state.js';
import { tileOf } from './routing.js';
import { dayNumber } from './weather.js';
import { catGrid, near } from './spatial-grid.js';
import { catName, logEvent } from './cats.js';
import { WEAN_A, ADULT, litterOf } from './disease-and-life-cycle.js';
import { caretakerLog } from './caretaker-lives.js';
import { stressEvent } from './stress.js';

// ---------- trust: a cat's bond with the caretaker of its patch ----------
// (all trust values are tuning guesses: docs/SOURCES.md, area 5)
// trust runs from 0 up to a ceiling set by personality (a Hider never gets past wary; a Mellow cat can end up a lap cat)
// The ceiling is 0.3 + 1.1 * tameness, at most 1.
/** @param {Cat} cat */
export const trustCap = cat => Math.min(1, 0.3 + 1.1 * cat.tr.tame);
// the caretaker of the patch where the cat's home is (or where it stands, if it has no home yet)
/** @param {Cat} cat */
export const carerOf = cat => S.carers && S.carers[tileOf(cat.hx ?? cat.x, cat.hy ?? cat.y)];
// how much the cat trusts this person (0 if the person keeps no memory of it)
/**
 * @param {Cat} cat
 * @param {Person | Caretaker | null | undefined} person
 * @returns {number}
 */
const trustIn = (cat, person) => {
  const memory = person && person.mem && person.mem.get(cat.id);
  return (memory && memory.tr) || 0;
};
/** @param {Cat} cat */
export const myTrust = cat => trustIn(cat, carerOf(cat));
// how tame a cat acts toward a person: trust lifts it toward its own caretaker, and a little of that carries over to strangers
// Toward a caretaker it trusts: tameness moved that share of the way to 1.
// Toward anyone else: moved 15% of its trust in its own caretaker.
/**
 * @param {Cat} cat
 * @param {Person | Caretaker | null | undefined} person
 */
export const tameTo = (cat, person) => {
  const tameness = cat.tr.tame;
  if (person && person.kind === 'care') {
    const trust = trustIn(cat, person);
    if (trust > 0) return tameness + (1 - tameness) * trust;
  }
  return tameness + 0.15 * (1 - tameness) * myTrust(cat);
};
// Raises the trust stored in a caretaker's memory of the cat by the share
// rate of the gap to the cat's ceiling, so trust approaches the ceiling
// and never passes it.
/**
 * @param {Cat} cat
 * @param {CatMemory} memory
 * @param {number} rate
 */
export const trustAdd = (cat, memory, rate) => {
  const ceiling = trustCap(cat);
  if ((memory.tr || 0) < ceiling)
    memory.tr = (memory.tr || 0) + rate * (ceiling - (memory.tr || 0));
};
// a person other than a trusted caretaker close to a spot (shy cats keep away from such spots by day)
// "Close" is within 100 px in both directions; a dog walker always counts.
/**
 * @param {Cat} cat
 * @param {number} x
 * @param {number} y
 */
export const strangerNear = (cat, x, y) => {
  for (const person of S.hum) {
    if (person.inside || Math.abs(person.x - x) > 100 || Math.abs(person.y - y) > 100) continue;
    if (person.kind === 'care' && tameTo(cat, person) >= 0.5) continue;
    return true;
  }
  for (const walker of S.walk || [])
    if (Math.abs(walker.x - x) < 100 && Math.abs(walker.y - y) < 100) return true;
  return false;
};
// what a caretaker does with a cat that trusts them enough to be picked up: the vet when it's sick or hurt, neutering when TNR is running,
// and now and then a home for a friendly one
//
// Looks at the cats within 40 px of the caretaker that are weaned, free,
// and trust the caretaker at least 0.65. The first one that gets handled
// ends the search (return false), so at most one cat per call.
/** @param {Caretaker} carer */
export function carerHands(carer) {
  const day = dayNumber();
  near(catGrid, carer.x, carer.y, 40, cat => {
    if (cat.nest || cat.held || cat.dead || cat.inTrap || cat.age < WEAN_A) return;
    const memory = carer.mem.get(cat.id);
    if (!memory || (memory.tr || 0) < 0.65) return;
    const nursing = litterOf(cat).some(kitten => kitten.age < WEAN_A && !kitten.dead);

    // The vet: a cat with cat flu, an abscess, or a bad wound, not taken in
    // the last 3 days, goes with chance 0.5. It is cured and vaccinated,
    // neutered too when TNR is on (not while nursing), and kept
    // away 1.5 to 3 days. The trip costs some trust (0.12).
    if (
      (cat.uri > 0 || cat.abscess || cat.wound > 0.3) &&
      !(/** @type {number} */ (memory.vet) >= day - 3) &&
      SR() < 0.5
    ) {
      memory.vet = day;
      memory.tr -= 0.12;
      S.vetTrips = (S.vetTrips || 0) + 1;
      cat.uri = 0;
      cat.wound = 0;
      cat.abscess = false;
      cat.vacc = true;
      if (!cat.neut && P.tnrMode !== 'Off' && !nursing) {
        cat.neut = true;
        cat.dom *= 0.5;
        cat.estrus = 0;
        cat.preg = 0;
        cat.suitors = null;
        S.neutered[cat.t]++;
      }
      S.held.push({
        c: cat,
        until: S.tick + Math.floor(rnd(1.5, 3) * DAY),
        x: carer.x,
        y: carer.y,
        why: 'vet',
      });
      cat.held = true;
      stressEvent(cat, 'vet');
      logEvent(cat, 'vet', carer.name + ' took ' + (cat.fem ? 'her' : 'him') + ' to the vet');
      caretakerLog(carer, 'Took ' + catName(cat) + ' to the vet');
      return false;
    }

    // Neutering by hand when TNR is on: an intact cat at least 80% of the
    // way to adulthood, not nursing, with chance 0.5. Neutered, vaccinated,
    // away 0.6 days; costs 0.15 trust.
    if (P.tnrMode !== 'Off' && !cat.neut && cat.age >= ADULT * 0.8 && !nursing && SR() < 0.5) {
      memory.tr -= 0.15;
      S.handTNR = (S.handTNR || 0) + 1;
      cat.neut = true;
      cat.vacc = true;
      cat.dom *= 0.5;
      cat.estrus = 0;
      cat.preg = 0;
      cat.suitors = null;
      S.neutered[cat.t]++;
      S.held.push({
        c: cat,
        until: S.tick + Math.floor(DAY * 0.6),
        x: carer.x,
        y: carer.y,
        why: 'hand',
      });
      cat.held = true;
      stressEvent(cat, 'vet');
      logEvent(
        cat,
        'handtnr',
        carer.name +
          ' picked ' +
          (cat.fem ? 'her' : 'him') +
          ' up and took ' +
          (cat.fem ? 'her' : 'him') +
          ' to be neutered',
      );
      return false;
    }

    // Rehoming: a cat trusting at least 0.7, not nursing and not Noki or
    // Meko (c.hero), with chance 0.6, at most once every 16 to 40 days per
    // caretaker. It leaves the colony as "Adopted".
    if (
      (memory.tr || 0) >= 0.7 &&
      !nursing &&
      !cat.hero &&
      S.tick >= (carer.rehomeT || 0) &&
      SR() < 0.6
    ) {
      carer.rehomeT = S.tick + Math.floor(rnd(16, 40) * DAY);
      S.rehomed = (S.rehomed || 0) + 1;
      cat.dead = 'Adopted';
      logEvent(cat, 'rehomed', carer.name + ' found ' + (cat.fem ? 'her' : 'him') + ' a home');
      caretakerLog(carer, 'Found a home for ' + catName(cat));
      return false;
    }
  });
}
