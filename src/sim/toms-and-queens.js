//# Toms, queens in heat, rival toms, female lines.
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

import { BOUT, SR, rnd } from './constants.js';
import { view } from './view-hooks.js';
import { S } from './shared-state.js';
import { catName, logEvent, fightAbility } from './cats.js';
import { founderGenes, founderCoat } from './genetics.js';
import { bite, desperation, ADULT, hurt } from './disease-and-life-cycle.js';
import { addNoise } from './people.js';
import { standing, noteWin, familiar } from './contests.js';

// ---------- toms, queens and female lines ----------
export const isTom = c => !c.fem && !c.neut && c.age > ADULT && !c.dead;
export const sameLine = (a, b) => a.line != null && a.line === b.line;
export function pickDadFrom(m) {
  const d = (m.dads || []).filter(([o]) => !o.dead);
  if (!d.length) {
    const t = Math.floor(rnd(0, 6));
    return { G: founderGenes(t), cg: founderCoat(false), outside: true };
  }
  let tot = d.reduce((a, x) => a + x[1], 0),
    r = SR() * tot;
  for (const [o, w] of d) {
    r -= w;
    if (r <= 0) return o;
  }
  return d[0][0];
}
// rival toms around a queen in heat: the ones that escalate fight, and the winner gets most of the matings
export function tomFight(toms, q) {
  addNoise(toms[0].x, toms[0].y, 5);
  const hawks = toms.filter(
    o =>
      SR() <
      (o.tr.esc * 1.3 + 0.15 * desperation(o)) *
        (toms.some(t => t !== o && standing(o, t) <= -1) ? 0.15 : 1) *
        (1 - 0.35 * Math.min(...toms.filter(t => t !== o).map(t => familiar(o, t)))),
  );
  for (const o of hawks) view.say(o, 'yowl');
  S.tomFights = (S.tomFights || 0) + 1;
  if (hawks.length < 2) {
    const h = hawks[0];
    if (h) {
      q.suitors.set(h, (q.suitors.get(h) || 0) + 2);
      for (const o of toms)
        if (o !== h) {
          o.court = null;
          o.courtCool = S.tick + 200;
          logEvent(o, 'tomback', 'Backed off from another tom over a queen');
        }
    }
    return;
  }
  view.scuffle(hawks);
  let tot = 0;
  const w = hawks.map(h => {
    const v = Math.exp(2.2 * fightAbility(h) + 0.15 * h.dom);
    tot += v;
    return v;
  });
  let r = SR() * tot,
    win = hawks[0];
  for (let i = 0; i < hawks.length; i++) {
    r -= w[i];
    if (r <= 0) {
      win = hawks[i];
      break;
    }
  }
  q.suitors.set(win, (q.suitors.get(win) || 0) + 4);
  win.dom += 0.5;
  logEvent(win, 'tomwin', 'Won a fight with another tom over ' + catName(q), 'won');
  for (const l of hawks)
    if (l !== win) {
      hurt(l, 2 * BOUT, BOUT);
      bite(win, l);
      l.dom -= 0.5;
      noteWin(win, l, 1);
      l.court = null;
      l.courtCool = S.tick + 300;
      logEvent(l, 'tomloss', 'Lost a fight with ' + catName(win) + ' over a queen', 'lost');
    }
}
