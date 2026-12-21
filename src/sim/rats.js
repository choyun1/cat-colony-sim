//# Rats: where they live and their nightly foraging (ratStep).
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

import { DAY, P, SR, rnd } from './constants.js';
import { S } from './shared-state.js';
import { LY, W, H, K } from './map/tiles.js';
import { tileOf, tileOrigin, inRoad, water } from './routing.js';
import { RAT_CAPACITY, nightStart } from './weather.js';
import { catGrid, near } from './spatial-grid.js';
import { newPrey, hasPlotArmor } from './cats.js';
import { YEAR, NEST_A, ADULT } from './disease-and-life-cycle.js';
import { nearestDry } from './movement.js';

// rats live around trash, sheds, brush piles, the house and the cat bowls, more of them in town than in the country
export function buildRats() {
  S.ratHome = LY.map((L, ti) => {
    const [ox, oy] = tileOrigin(ti),
      h = [
        [ox + L.dump[0], oy + L.dump[1]],
        [ox + L.house[0] + 20, oy + L.house[1] + 40],
      ];
    for (const sh of L.sheds) h.push([ox + sh.x + sh.w / 2, oy + sh.y + sh.h + 4]);
    for (const p of L.piles) h.push([ox + p[0], oy + p[1]]);
    for (const st of S.stn) if (st.ti === ti) h.push([st.x, st.y + 16]);
    return h.map(q => (water(q[0], q[1]) || inRoad(q[0], q[1]) ? nearestDry(q[0], q[1]) : q));
  });
  if (P.rats)
    for (let ti = 0; ti < K * K; ti++) {
      const n = Math.round((RAT_CAPACITY[LY[ti].kind] || 0) * 0.6),
        hs = S.ratHome[ti];
      for (let i = 0; i < n; i++) {
        const h = hs[Math.floor(rnd(0, hs.length))];
        spawnRat(h[0] + rnd(-10, 10), h[1] + rnd(-10, 10), SR() < 0.6);
      }
    }
}
export function spawnRat(x, y, big) {
  if (water(x, y) || inRoad(x, y)) return null;
  const m = newPrey(x, y, 0);
  m.rat = true;
  m.big = big;
  m.born = big ? S.tick - Math.round(0.2 * YEAR) : S.tick;
  m.rl = Math.round(rnd(0.5, 1.2) * YEAR);
  // created on first use otherwise; undefined reads the same, and every rat gets the same layout (NOTES.md, 2026-12-21)
  m.waryT = undefined;
  m.stand = undefined;
  let h = null,
    hd = 1e9;
  for (const q of S.ratHome[tileOf(x, y)] || []) {
    const d = Math.hypot(q[0] - x, q[1] - y);
    if (d < hd) {
      hd = d;
      h = q;
    }
  }
  [m.hx, m.hy] = h || [x, y];
  S.prey.push(m);
  return m;
}
// a rat's night: lie up at home by day; at night forage within ~120 px of home, backing off toward home from cats (a grown rat often stands its ground);
// raid the cat bowls; and kill a newborn kitten left alone in the nest.
// A rat that notices a cat stays wary for a while (RAT_WARY ticks after it last noticed one) instead of forgetting it between checks:
// it heads home, and once there it stays in its burrow until the wariness wears off. Rats avoid cats and spend more time in
// their burrows when cats are about (Parsons et al. 2018, Front. Ecol. Evol. 6:146). Movement is what sets off the strongest
// defense (Blanchard, Mast & Blanchard 1975, J. Comp. Physiol. Psychol. 88:81), but live-cat smell alone makes rats hide
// (Dielenberg & McGregor 2001, Neurosci. Biobehav. Rev. 25:597), so a sleeping cat only counts up close, where a rat would smell it.
// RAT_WARY and RAT_SMELL are tuning guesses (NOTES.md, 2026-12-20).
const RAT_SEE = 50,
  RAT_SMELL = 15,
  RAT_WARY = 30;
export function ratStep(m, nt) {
  if (--m.rl <= 0) {
    m.gone = 1;
    S.ratDied = (S.ratDied || 0) + 1;
    return;
  }
  if (!m.big && S.tick - m.born > 0.15 * YEAR) m.big = true;
  const ph = (S.tick % DAY) / DAY;
  if (!nt && ph > 0.05 && ph < nightStart() - 0.05) {
    m.hid = true;
    m.nest = true;
    m.x += (m.hx - m.x) * 0.05;
    m.y += (m.hy - m.y) * 0.05;
    return;
  }
  m.nest = false;
  // look for cats every third tick: an awake cat within RAT_SEE px, or a sleeping one within RAT_SMELL px; a newly noticed cat
  // starts a scare, in which a grown rat facing an adult cat decides once whether to stand its ground (half the time)
  if ((S.tick + m.id) % 3 === 0) {
    let th = null,
      td = 1e9;
    near(catGrid, m.x, m.y, RAT_SEE, (c, d2) => {
      if (c.sleep && d2 > RAT_SMELL * RAT_SMELL) return;
      if (d2 < td) {
        td = d2;
        th = c;
      }
    });
    if (th) {
      if (!(m.waryT > S.tick)) m.stand = m.big && th.age >= ADULT && SR() < 0.5;
      m.waryT = S.tick + RAT_WARY;
    }
  }
  const wary = m.waryT > S.tick;
  if (!wary) m.stand = false;
  if (wary && !m.stand && Math.hypot(m.x - m.hx, m.y - m.hy) < 10) {
    m.hid = true;
    m.run = 0;
    return;
  }
  m.hid = false;
  let tx = m.wx,
    ty = m.wy,
    sp = 0.6;
  if (wary && !m.stand) {
    tx = m.hx;
    ty = m.hy;
    sp = 1.8;
    m.run = 1;
  } else {
    m.run = 0;
    if (Math.hypot(m.x - m.wx, m.y - m.wy) < 3) {
      const a = rnd(0, 6.28),
        r = rnd(10, m.big ? 120 : 50);
      m.wx = m.hx + Math.cos(a) * r;
      m.wy = m.hy + Math.sin(a) * r;
      if (water(m.wx, m.wy) || (inRoad(m.wx, m.wy) && SR() < 0.8)) {
        m.wx = m.x;
        m.wy = m.y;
      }
    }
  }
  // a step into water is blocked; a rat walking to a foraging spot then picks a new one instead of waiting at the bank all night
  const d = Math.hypot(tx - m.x, ty - m.y) || 1,
    nx = m.x + ((tx - m.x) / d) * Math.min(sp, d),
    ny = m.y + ((ty - m.y) / d) * Math.min(sp, d);
  if (!water(nx, ny)) {
    m.x = nx;
    m.y = ny;
  } else if (!m.run) {
    m.wx = m.x;
    m.wy = m.y;
  }
  if (!(m.x > -20 && m.x < W + 20 && m.y > -20 && m.y < H + 20)) {
    m.gone = 1;
    return;
  }
  m.h = Math.atan2(ty - m.y, tx - m.x);
  if (inRoad(m.x, m.y) && S.cars.length)
    for (const car of S.cars)
      if (Math.abs(car.x - m.x) < 22 && Math.abs(car.y - m.y) < 22) {
        m.gone = 1;
        break;
      }
  if ((S.tick + m.id) % 20 === 0) {
    for (const b of (S.bodies || []).concat(S.left || []))
      if (b.food > 0 && Math.abs(b.x - m.x) < 20 && Math.abs(b.y - m.y) < 20) {
        const e = Math.min(0.3, b.food);
        b.food -= e;
        S.scavRat = (S.scavRat || 0) + e;
      }
    for (const st of S.act)
      if (st.stock > 0 && Math.abs(st.x - m.x) < 25 && Math.abs(st.y - m.y) < 25) {
        const e = Math.min(st.stock, m.big ? 1.2 : 0.6);
        st.stock -= e;
        S.ratAte = (S.ratAte || 0) + e;
      }
    near(catGrid, m.x, m.y, 18, k => {
      if (
        k.nest &&
        k.age < NEST_A * 0.6 &&
        !k.dead &&
        !hasPlotArmor(k) &&
        (!k.mom || k.mom.dead || Math.hypot(k.mom.x - k.x, k.mom.y - k.y) > 60) &&
        SR() < (m.big ? 0.01 : 0.003)
      ) {
        k.dead = 'Killed by a rat';
        S.ratKits = (S.ratKits || 0) + 1;
        return false;
      }
    });
  }
}
