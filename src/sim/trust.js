//# Trust between cats and caretakers, and what a caretaker does with a
//# trusting cat (vet, hand TNR, rehoming).
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

import { DAY, P, SR, rnd } from './constants.js';
import { S } from './shared-state.js';
import { tileOf } from './routing.js';
import { dayNumber } from './weather.js';
import { catGrid, near } from './spatial-grid.js';
import { catName, logEvent } from './cats.js';
import { WEAN_A, ADULT, litterOf } from './disease-and-life-cycle.js';
import { caretakerLog } from './caretaker-lives.js';

// ---------- trust: a cat's bond with the caretaker of its patch ----------
// (all trust values are tuning guesses: docs/SOURCES.md, area 5)
// trust runs from 0 up to a ceiling set by personality (a Hider never gets past wary; a Mellow cat can end up a lap cat)
export const trustCap = c => Math.min(1, 0.3 + 1.1 * c.tr.tame);
export const carerOf = c => S.carers && S.carers[tileOf(c.hx ?? c.x, c.hy ?? c.y)];
const trustIn = (c, h) => {
  const m = h && h.mem && h.mem.get(c.id);
  return (m && m.tr) || 0;
};
export const myTrust = c => trustIn(c, carerOf(c));
// how tame a cat acts toward a person: trust lifts it toward its own caretaker, and a little of that carries over to strangers
export const tameTo = (c, h) => {
  const t = c.tr.tame;
  if (h && h.kind === 'care') {
    const tr = trustIn(c, h);
    if (tr > 0) return t + (1 - t) * tr;
  }
  return t + 0.15 * (1 - t) * myTrust(c);
};
export const trustAdd = (c, m, k) => {
  const cap = trustCap(c);
  if ((m.tr || 0) < cap) m.tr = (m.tr || 0) + k * (cap - (m.tr || 0));
};
// a person other than a trusted caretaker close to a spot (shy cats keep away from such spots by day)
export const strangerNear = (c, x, y) => {
  for (const h of S.hum) {
    if (h.inside || Math.abs(h.x - x) > 100 || Math.abs(h.y - y) > 100) continue;
    if (h.kind === 'care' && tameTo(c, h) >= 0.5) continue;
    return true;
  }
  for (const w of S.walk || []) if (Math.abs(w.x - x) < 100 && Math.abs(w.y - y) < 100) return true;
  return false;
};
// what a caretaker does with a cat that trusts them enough to be picked up: the vet when it's sick or hurt, neutering when TNR is running,
// and now and then a home for a friendly one
export function carerHands(h) {
  const day = dayNumber();
  near(catGrid, h.x, h.y, 40, c => {
    if (c.nest || c.held || c.dead || c.inTrap || c.age < WEAN_A) return;
    const m = h.mem.get(c.id);
    if (!m || (m.tr || 0) < 0.65) return;
    const nursing = litterOf(c).some(k => k.age < WEAN_A && !k.dead);
    if ((c.uri > 0 || c.abscess || c.wound > 0.3) && !(m.vet >= day - 3) && SR() < 0.5) {
      m.vet = day;
      m.tr -= 0.12;
      S.vetTrips = (S.vetTrips || 0) + 1;
      c.uri = 0;
      c.wound = 0;
      c.abscess = false;
      c.vacc = true;
      if (!c.neut && P.tnrMode !== 'Off' && !nursing) {
        c.neut = true;
        c.dom *= 0.5;
        c.estrus = 0;
        c.preg = 0;
        c.suitors = null;
        S.neutered[c.t]++;
      }
      S.held.push({ c, until: S.tick + Math.floor(rnd(1.5, 3) * DAY), x: h.x, y: h.y, why: 'vet' });
      c.held = true;
      logEvent(c, 'vet', h.name + ' took ' + (c.fem ? 'her' : 'him') + ' to the vet');
      caretakerLog(h, 'Took ' + catName(c) + ' to the vet');
      return false;
    }
    if (P.tnrMode !== 'Off' && !c.neut && c.age >= ADULT * 0.8 && !nursing && SR() < 0.5) {
      m.tr -= 0.15;
      S.handTNR = (S.handTNR || 0) + 1;
      c.neut = true;
      c.vacc = true;
      c.dom *= 0.5;
      c.estrus = 0;
      c.preg = 0;
      c.suitors = null;
      S.neutered[c.t]++;
      S.held.push({ c, until: S.tick + Math.floor(DAY * 0.6), x: h.x, y: h.y, why: 'hand' });
      c.held = true;
      logEvent(
        c,
        'handtnr',
        h.name +
          ' picked ' +
          (c.fem ? 'her' : 'him') +
          ' up and took ' +
          (c.fem ? 'her' : 'him') +
          ' to be neutered',
      );
      return false;
    }
    if ((m.tr || 0) >= 0.7 && !nursing && !c.hero && S.tick >= (h.rehomeT || 0) && SR() < 0.6) {
      h.rehomeT = S.tick + Math.floor(rnd(16, 40) * DAY);
      S.rehomed = (S.rehomed || 0) + 1;
      c.dead = 'Adopted';
      logEvent(c, 'rehomed', h.name + ' found ' + (c.fem ? 'her' : 'him') + ' a home');
      caretakerLog(h, 'Found a home for ' + catName(c));
      return false;
    }
  });
}
