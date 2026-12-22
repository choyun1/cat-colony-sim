//# Caretakers' lives: trips, illness, moving away, replacements
//# (caretakerLifeDay, vacateHouse).
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

import { DAY, P, SR, rnd } from './constants.js';
import { S } from './shared-state.js';
import { dayNumber } from './weather.js';
import { STOCK_CAP } from './disease-and-life-cycle.js';
import { makeCarer } from './people.js';

// caretakers' lives: a few days away now and then (a trip, a cold), and over the years some move away or stop
// (failing health, death), more often the older they are (rates are tuning guesses: docs/SOURCES.md, area 5); an empty house may get someone new who starts feeding
export function caretakerLifeDay(cr) {
  const day = dayNumber(),
    yd = 1 / (4 * P.slen);
  cr.yrs = (cr.yrs ?? cr.age0) + yd;
  if (cr.vacant && !cr.noRepl && !cr.nbFeed && S.nbrs) {
    const fr = S.nbrs.filter(n => n.ti === cr.ti && n.tol * (1 - n.grudge) >= 1.6);
    if (fr.length && SR() < 0.35) {
      const n = fr[Math.floor(SR() * fr.length)];
      cr.nbFeed = n.name;
      S.nbFeeds = (S.nbFeeds || 0) + 1;
      caretakerLog(cr, 'Neighbor ' + n.name + ' started putting some food out');
    }
  }
  if (cr.vacant) {
    if (!cr.noRepl && SR() < 2 * yd) {
      const n = makeCarer(cr.ti, (cr.gnum || 0) + 1);
      n.today = day;
      S.carers[cr.ti] = n;
      S.crNew = (S.crNew || 0) + 1;
      caretakerLog(n, 'Moved into the house and started putting food out');
    }
    return;
  }
  if (cr.away >= day) return;
  const pStop = cr.yrs < 60 ? 0.01 : cr.yrs < 75 ? 0.05 : 0.15;
  if (SR() < 0.08 * yd) {
    vacateHouse(cr, 'Moved away');
    S.crMoved = (S.crMoved || 0) + 1;
  } else if (SR() < pStop * yd) {
    vacateHouse(cr, cr.yrs > 70 && SR() < 0.5 ? 'Died' : 'Stopped feeding (failing health)');
    S.crStopped = (S.crStopped || 0) + 1;
  } else if (SR() < 1.5 * yd) {
    const n = Math.round(rnd(1, 4)),
      trip = SR() < 0.6;
    cr.away = day + n - 1;
    S.crAway = (S.crAway || 0) + n;
    cr.sub = SR() < (trip ? 0.7 : 0.3) * cr.rel;
    let extra = false;
    if (trip && !cr.sub && SR() < cr.rel) {
      extra = true;
      for (const s of S.act)
        if (s.ti === cr.ti && s.q < P.st)
          s.stock = Math.max(
            s.stock,
            Math.min(
              STOCK_CAP * 1.6,
              s.stock + ((Math.min(n, 2) * 0.8 * 7 * P.food * P.share) / P.st) * DAY * cr.gen,
            ),
          );
    }
    if (cr.sub) S.crSub = (S.crSub || 0) + 1;
    else if (extra) S.crExtra = (S.crExtra || 0) + 1;
    caretakerLog(
      cr,
      (trip ? 'Away on a trip' : 'Laid up sick') +
        ' for ' +
        n +
        ' day' +
        (n > 1 ? 's' : '') +
        (cr.sub
          ? '; a friend is feeding the cats'
          : extra
            ? '; left extra food out'
            : '; nobody fed the cats'),
    );
  }
}
export function vacateHouse(cr, why) {
  caretakerLog(cr, why);
  cr.vacant = true;
  cr.why = why;
  cr.inside = true;
  for (const [id, m] of cr.mem)
    if (m.name) {
      const c = S.cats.find(k => k.id === id);
      if (c && c.nick === m.name) c.nick = null;
    }
}
export function caretakerLog(cr, text) {
  cr.log.unshift({ d: dayNumber(), text });
  if (cr.log.length > 7) cr.log.pop();
}
