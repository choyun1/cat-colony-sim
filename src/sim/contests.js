//# Contest records, harassment and the range shift, familiarity, and contests
//# over food (hawk-dove).
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

import { DAY, P, SR, clamp } from './constants.js';
import { view } from './view-hooks.js';
import { S } from './shared-state.js';
import { tiredness, catName, logEvent, fightAbility, friend } from './cats.js';
import { bite, desperation, WEAN_A, litterOf, bump, gain, hurt } from './disease-and-life-cycle.js';
import { addNoise } from './people.js';

// how a cat's dealings with another have gone lately: positive if it has been winning, negative if losing (older results fade out)
export const standing = (a, b) => {
  const r = a.rec && a.rec.get(b.id);
  if (!r) return 0;
  const age = S.tick - r.t;
  return age > 8 * DAY ? 0 : (r.w - r.l) * (1 - age / (8 * DAY));
};
export const noteWin = (w, l, v) => {
  if (!w.rec) w.rec = new Map();
  if (!l.rec) l.rec = new Map();
  const a = w.rec.get(l.id) || { w: 0, l: 0, t: 0 },
    b = l.rec.get(w.id) || { w: 0, l: 0, t: 0 };
  a.w += v;
  a.t = S.tick;
  b.l += v;
  b.t = S.tick;
  w.rec.set(l.id, a);
  l.rec.set(w.id, b);
  // harassment: every lost contest adds to a fading score (half a point for backing down, one for losing a fight); a cat harried often enough shifts its haunts away from the cats harrying it
  {
    const dt = S.tick - (l.hsT || S.tick);
    l.hs = (l.hs || 0) * Math.exp(-dt / (HARASS_FADE_DAYS * DAY)) + v;
    l.hsT = S.tick;
    l.hsM = Math.max(l.hsM || 0, l.hs);
    const q = v / (l.hs || 1);
    l.hwx = l.hwx == null ? w.x : l.hwx * (1 - q) + w.x * q;
    l.hwy = l.hwy == null ? w.y : l.hwy * (1 - q) + w.y * q;
    if (l.hs >= HARASS_THRESHOLD && !(l.moveOffT > S.tick)) l.pushedOut = w;
  }
  if (v >= 1) l.avoid = { id: w.id, until: S.tick + 2 * DAY };
};
let HARASS_THRESHOLD = 2,
  HARASS_FADE_DAYS = 10;
// two cats are familiar once both have been around a few days; strangers get no such tolerance
export const familiar = (a, b) =>
  clamp((S.tick - Math.max(a.joinT || 0, b.joinT || 0)) / (5 * DAY), 0, 1);
// a contest over food among the cats at a bowl or a kill (which values have a source: docs/SOURCES.md, area 6)
export function resolveContest(group, prize) {
  const C = P.cost * prize;
  S.contests++;
  S.win.prize += prize;
  S.all.prize += prize;
  const hawks = [],
    doves = [];
  for (const c of group) {
    let p = c.tr.esc * (c.neut ? 0.6 : 1);
    {
      let fm = 0;
      for (const o of group) if (o !== c) fm = Math.max(fm, friend(c, o));
      p *= 1 - 0.4 * fm;
    }
    {
      const D = desperation(c);
      p += (1 - p) * D * (0.15 + 0.6 * (1 - c.tr.cau));
    }
    if (c.fem && c.litter && litterOf(c).some(k => k.age < WEAN_A)) p += (1 - p) * 0.4;
    if (P.hier) {
      let mx = -1e9;
      for (const o of group) if (o !== c) mx = Math.max(mx, o.dom);
      if (c.dom < mx - 1) p *= c.tr.learn;
    }
    {
      let worst = 0,
        fam = 1,
        strange = 0;
      for (const o of group)
        if (o !== c) {
          worst = Math.min(worst, standing(c, o));
          const f = familiar(c, o);
          fam = Math.min(fam, f);
          if (f < 0.3) strange = 1;
        }
      if (worst <= -1) p *= 0.12 + 0.5 * desperation(c);
      p *= 1 - 0.55 * fam;
      if (strange) p = Math.min(1, p * 1.4);
    }
    p = Math.min(1, p * (1 + 0.3 * tiredness(c)));
    (SR() < p ? hawks : doves).push(c);
  }
  S.hawkSum += hawks.length;
  const lose = v => {
    S.win.lost += v;
    S.all.lost += v;
  };
  if (!hawks.length) {
    for (const c of group) {
      gain(c, prize / group.length);
      logEvent(c, 'share', null, 'shared');
    }
    for (let i = 0; i < group.length; i++)
      for (let j = i + 1; j < group.length; j++) bump(group[i], group[j], 0.12);
    return;
  }
  if (hawks.length === 1) {
    const h = hawks[0];
    if (P.ally && doves.length >= 2) {
      const coal = doves.filter(d => {
        let m = 0;
        for (const o of doves) if (o !== d) m = Math.max(m, friend(d, o));
        return m > 0.2 && SR() < (0.25 + 0.75 * m) * (1 - d.tr.cau * 0.4);
      });
      const Sc = coal.reduce((a, c) => a + fightAbility(c), 0),
        w = Sc / (Sc + fightAbility(h) * 1.4);
      if (coal.length >= 2 && w > 0.5) {
        S.fights++;
        addNoise(h.x, h.y, 6);
        view.scuffle([h, ...coal]);
        if (SR() < w) {
          S.coalWin++;
          coal.forEach(c =>
            logEvent(
              c,
              'ally',
              'Stood up to ' +
                catName(h) +
                ' with ' +
                coal
                  .filter(o => o !== c)
                  .map(catName)
                  .join(', ') +
                ', and won',
              'allyWin',
            ),
          );
          logEvent(h, 'ganged', 'Got driven off by ' + coal.length + ' cats ganging up', 'lost');
          coal.forEach(c => {
            gain(c, prize / coal.length);
            c.dom += 0.5;
          });
          hurt(h, C, prize);
          h.dom -= 1;
          lose(C);
          for (let i = 0; i < coal.length; i++)
            for (let j = i + 1; j < coal.length; j++) bump(coal[i], coal[j], 0.15);
        } else {
          S.coalLoss++;
          coal.forEach(c =>
            logEvent(
              c,
              'ally',
              'Stood up to ' +
                catName(h) +
                ' with ' +
                coal
                  .filter(o => o !== c)
                  .map(catName)
                  .join(', ') +
                ', and lost',
              'allyLoss',
            ),
          );
          logEvent(h, 'ganged', 'Beat off ' + coal.length + ' cats ganging up on him', 'won');
          gain(h, prize);
          h.dom += 1;
          coal.forEach(c => {
            hurt(c, C / coal.length, prize);
            c.dom -= 0.7;
          });
          lose(C);
        }
        return;
      }
    }
    gain(h, prize);
    h.dom += 0.25;
    doves.forEach(d => {
      d.dom -= 0.15;
      noteWin(h, d, 0.5);
      logEvent(d, 'backed', 'Backed down and let ' + catName(h) + ' take a meal', 'backed');
    });
    logEvent(
      h,
      'took',
      'Took a meal by pushing ' + doves.length + (doves.length > 1 ? ' cats' : ' cat') + ' aside',
      'took',
    );
    return;
  }
  S.fights++;
  addNoise(hawks[0].x, hawks[0].y, 6);
  for (const h of hawks) view.say(h, 'hiss');
  view.scuffle(hawks);
  let tot = 0;
  const wts = hawks.map(h => {
    const v = Math.exp(2.2 * fightAbility(h) + 0.15 * h.dom);
    tot += v;
    return v;
  });
  let r = SR() * tot,
    win = hawks[hawks.length - 1];
  for (let i = 0; i < hawks.length; i++) {
    r -= wts[i];
    if (r <= 0) {
      win = hawks[i];
      break;
    }
  }
  gain(win, prize);
  win.dom += 1;
  const ls = hawks.filter(h => h !== win);
  logEvent(win, 'fw', 'Won a fight against ' + ls.map(catName).join(', '), 'won');
  ls.forEach(l => logEvent(l, 'fl', 'Lost a fight to ' + catName(win), 'lost'));
  for (const h of ls) {
    hurt(h, C, prize);
    bite(win, h);
    h.dom -= 1;
    lose(C);
    noteWin(win, h, 1);
  }
}
