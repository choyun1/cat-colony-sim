//# choose(): what a cat does next, from what it can sense and remember.
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

import { DAY, PREY_V, BIRD_VALUE, BIG_RAT_VALUE, BOUT, P, SR, rnd, clamp } from './constants.js';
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
import { perchNear, senseWater, exploreTo, findWater, findWaterNow } from './knowledge.js';
import { tameTo, strangerNear } from './trust.js';
import { findBed, underCover, shelterFor } from './movement.js';

// can cat c, with sight range sr, see another cat eating at bowl s? Eating means standing within 32 px of the bowl it came for
// while meals are being taken there (step.js sets s.mealT; 15 ticks is the time between a cat's choices)
function catEatingAt(c, s, sr) {
  if (s.mealT === undefined || S.tick - s.mealT > 15) return false;
  if (Math.hypot(s.x - c.x, s.y - c.y) > sr + 32) return false;
  let seen = false;
  near(catGrid, s.x, s.y, 32, o => {
    if (o !== c && o.tgt && o.tgt.s === s && Math.hypot(o.x - c.x, o.y - c.y) < sr) seen = true;
  });
  return seen;
}

// ---------- decisions: only what the cat can sense, plus its memory ----------
export function choose(c, nt) {
  if (
    c.tgt &&
    c.tgt.k === 'bed' &&
    S.tick - (c.tgt.t0 || 0) < 240 &&
    (c.hyd ?? 1) >= 0.3 &&
    c.E > 25 &&
    !(c.tgt.with && !c.tgt.with.sleep) &&
    !c.inTrap
  )
    return;
  if (
    c.sd > 0.08 &&
    c.E > 15 &&
    c.age >= WEAN_A &&
    !c.nestPos &&
    !c.inTrap &&
    (c.hyd ?? 1) >= 0.3 &&
    SR() < 0.2 + 0.8 * sleepDebt(c) &&
    napTry(c)
  )
    return;
  const ty = c.tr;
  const hm = huntTimeFactor() * (1 - 0.4 * wetNow()) * (1 - 0.6 * heatNow()),
    wt = wetNow();
  if (c.leaving) {
    c.tgt = { k: 'leave', x: c.leaveX, y: c.leaveY };
    return;
  }
  if (P.heat && c.age >= WEAN_A && !c.carryKit && c.hyd != null && c.hyd < 0.3) {
    const w = findWater(c);
    if (w) {
      c.tgt = { k: 'drink', x: w[0], y: w[1], s: w[2], urgent: 1 };
      return;
    }
    if (!(S.tick - (c._hw || -1e9) < 120)) {
      c._hw = S.tick;
      if (senseWater(c)) {
        const w2 = findWaterNow(c);
        if (w2) {
          c.tgt = { k: 'drink', x: w2[0], y: w2[1], s: w2[2], urgent: 1 };
          return;
        }
      }
    }
    const e = exploreTo(c);
    if (e) {
      c.tgt = e;
      return;
    }
  }
  if (c.carryK && !c.carryK.dead) {
    c.tgt = { k: 'carry', x: c.carryK.x, y: c.carryK.y };
    return;
  }
  if (c.court) {
    const q = c.court;
    if (isTom(c) && !q.dead && q.estrus > 0 && c.E > 35 && c.bc > 0.8) {
      c.tgt = { k: 'court', x: q.x, y: q.y };
      return;
    }
    c.court = null;
  }
  if (c.nestPos && litterOf(c).some(k => k.nest && k.age < NEST_A)) {
    if (
      !c.moveNest &&
      S.tick - (c.lastMove || -1e9) > 1.5 * DAY &&
      (S.tick + c.id) % DAY < 15 &&
      SR() < 0.1 &&
      (c.hyd ?? 1) > 0.5 &&
      (c.lastMove = S.tick) &&
      litterOf(c).some(k => k.nest && k.age > NEST_A * 0.2)
    )
      c.moveNest = { pending: true, why: 'routine' };
    if (c.moveNest && c.moveNest.pending) {
      const to = findNest(c, c.nestPos);
      if (to && Math.hypot(to[0] - c.nestPos[0], to[1] - c.nestPos[1]) >= 70) {
        const hid =
          inShed(to[0], to[1]) || inPile(to[0], to[1])
            ? true
            : inHedge(to[0], to[1]) || inWoods(to[0], to[1])
              ? SR() < 0.7
              : false;
        c.moveNest = { to, hid, why: c.moveNest.why };
        S.nestMoves = (S.nestMoves || 0) + 1;
        if (c.moveNest.why !== 'routine') S.nestMovesT = (S.nestMovesT || 0) + 1;
        logEvent(
          c,
          'movenest',
          c.moveNest.why === 'routine'
            ? 'Moved her kittens to a new nest'
            : 'Moved her kittens to a new nest after ' + c.moveNest.why,
        );
      } else c.moveNest = null;
    }
    if (
      c.moveNest &&
      !c.moveNest.pending &&
      S.tick - (c.moveNest.t0 || (c.moveNest.t0 = S.tick)) > DAY
    )
      finishMove(c);
    if (c.moveNest && !c.moveNest.pending) {
      const left = litterOf(c).filter(
        k => k.nest && k.age < NEST_A && k.nest !== c.moveNest.to && !k.carriedBy,
      );
      if (c.carryKit && !c.carryKit.dead) {
        c.tgt = { k: 'den', x: c.moveNest.to[0], y: c.moveNest.to[1] };
        return;
      }
      if (left.length) {
        const k = left.reduce((a, b) =>
          Math.hypot(a.x - c.x, a.y - c.y) < Math.hypot(b.x - c.x, b.y - c.y) ? a : b,
        );
        c.tgt = { k: 'fetch', o: k, x: k.x, y: k.y };
        return;
      }
      c.nestPos = c.moveNest.to;
      c.moveNest = null;
    }
    // a nursing mother goes back to the nest every few hours, and sleeps there
    if (
      S.tick - (c.lastNurse || -1e9) > 150 &&
      (c.E > 45 || c.bc > 0.6) &&
      litterOf(c).some(k => k.nest && k.age < NEST_A && k.E < 85)
    ) {
      view.say(c, 'trill');
      c.tgt = { k: 'nurse', x: c.nestPos[0] + rnd(-4, 4), y: c.nestPos[1] + rnd(-4, 4) };
      return;
    }
    if (c.sp > 0.75 && c.E > 55) {
      c.tgt = {
        k: 'bed',
        x: c.nestPos[0] + rnd(-5, 5),
        y: c.nestPos[1] + rnd(-5, 5),
        with: null,
        t0: S.tick,
      };
      return;
    }
    if (c.E > 40 && Math.hypot(c.x - c.nestPos[0], c.y - c.nestPos[1]) < 120) {
      const mate = S.cats.find(
        o =>
          o !== c &&
          !o.dead &&
          o.nestPos &&
          (sameLine(o, c) || friend(c, o) > 0.1) &&
          Math.hypot(o.nestPos[0] - c.nestPos[0], o.nestPos[1] - c.nestPos[1]) < 30 &&
          litterOf(o).some(k => k.nest && k.age < NEST_A),
      );
      if (mate && Math.hypot(mate.x - c.nestPos[0], mate.y - c.nestPos[1]) > 90) {
        if (!c.onGuard) {
          c.onGuard = 1;
          S.denGuards = (S.denGuards || 0) + 1;
        }
        c.tgt = { k: 'rest', x: c.nestPos[0] + rnd(-8, 8), y: c.nestPos[1] + rnd(-8, 8) };
        return;
      }
    }
    c.onGuard = 0;
  }
  {
    const wk = litterOf(c).filter(k => !k.nest && k.age < WEAN_A && k.E < 60);
    if (wk.length && S.tick - (c.lastNurse || -1e9) > 200 && (c.E > 30 || c.bc > 0.6)) {
      const k = wk.reduce((a, b) => (a.E < b.E ? a : b));
      c.tgt = { k: 'nurse', x: k.x + rnd(-3, 3), y: k.y + rnd(-3, 3) };
      return;
    }
  }
  if (
    !nt &&
    c.age >= WEAN_A &&
    c.E > 55 &&
    c.sp < 0.6 &&
    (c.hyd ?? 1) > 0.5 &&
    !c.nestPos &&
    SR() < 0.12
  ) {
    const p = perchNear(c.x, c.y, 150);
    if (p) {
      c.tgt = { k: 'perch', x: p.x + rnd(-2, 2), y: p.y + rnd(-2, 2) };
      c.perchT = Math.round(rnd(80, 220));
      return;
    }
  }
  if (c.E >= 90 && c.age >= WEAN_A && SR() < 0.15) {
    let b = null,
      bd = 150;
    for (const st of S.act) {
      if (st.stock < 200 || !c.kn.has(st)) continue;
      const d = Math.hypot(st.x - c.x, st.y - c.y);
      if (d < bd) {
        bd = d;
        b = st;
      }
    }
    if (b) {
      c.tgt = { k: 'stn', s: b, x: b.x + rnd(-14, 14), y: b.y + rnd(-14, 14) };
      return;
    }
  }
  if (wt > 0.25 && c.E > 45 && !underCover(c)) {
    const r = shelterFor(c);
    if (r) {
      c.tgt = { k: 'shelter', x: r[0], y: r[1] };
      return;
    }
  }
  // thirst and heat: go and drink when it's been a while (sooner on a hot day); in the afternoon heat, get into the shade
  if (P.heat && c.age >= WEAN_A) {
    const hn = heatNow();
    const shy = tameTo(c, null) < 0.5;
    if (
      c.hyd != null &&
      c.hyd < (shy ? (nt ? 0.7 : hn > 0.4 ? 0.45 : 0.3) : hn > 0.4 ? 0.55 : 0.4)
    ) {
      const w = findWater(c);
      if (w) {
        c.tgt = { k: 'drink', x: w[0], y: w[1], s: w[2] };
        return;
      }
      if (c.hyd < 0.4) {
        const e = exploreTo(c);
        if (e) {
          c.tgt = e;
          return;
        }
      }
    }
    if (hn > 0.5 && c.E > 40 && !underCover(c)) {
      const r = shelterFor(c);
      if (r) {
        c.tgt = { k: 'shade', x: r[0], y: r[1] };
        return;
      }
    }
  }
  // bedtime: sleep pressure plus the time of day (cats nap most around midday, least at dawn and dusk)
  {
    const thr = (hm < 0.8 ? 0.35 : hm > 1.3 ? 0.97 : 0.85) - 0.3 * wt - 0.4 * heatNow();
    if (
      c.sp > thr &&
      (c.E > 60 || (c.sp > 0.97 && c.E > 35)) &&
      !(c.bc < 0.8 && c.E < 92 && c.sp < 0.97)
    ) {
      const b = findBed(c);
      c.tgt = { k: 'bed', x: b[0], y: b[1], with: b[2], t0: S.tick };
      return;
    }
  }
  // badly short of sleep: even a fairly hungry cat stops for a catnap
  if (
    sleepDebt(c) > 0.5 &&
    c.E > 25 &&
    c.age >= WEAN_A &&
    !c.nestPos &&
    (c.hyd ?? 1) >= 0.3 &&
    napTry(c)
  )
    return;
  // play: kittens most, Gremlins most of the types; never when hungry, sleepy, wet or at the peak of the hunt
  if (
    c.E > 40 &&
    c.bc > 0.85 &&
    c.sp < 0.92 &&
    wt < 0.2 &&
    hm < 1.3 &&
    c.pcool <= 0 &&
    SR() < 0.15 * c.tr.play * playAge(c)
  ) {
    let best = null,
      bs = -1;
    near(catGrid, c.x, c.y, 110, o => {
      if (
        o === c ||
        o.sleep ||
        o.E < 50 ||
        o.pcool > 0 ||
        o.sp > 0.8 ||
        (o.tgt && (o.tgt.k === 'play' || o.tgt.k === 'prey' || o.tgt.k === 'stn'))
      )
        return;
      const f =
        friend(c, o) +
        (o.mom === c || c.mom === o || (o.mom && o.mom === c.mom) ? 0.5 : 0) +
        (o.age < ADULT * 2 && c.age < ADULT * 2 ? 0.3 : 0) +
        0.3 * o.tr.play;
      if (
        f > 0.25 &&
        f > bs &&
        !crossesRoad(c.x, c.y, o.x, o.y) &&
        !crossesWater(c.x, c.y, o.x, o.y)
      ) {
        bs = f;
        best = o;
      }
    });
    const n = Math.round(rnd(80, 170));
    if (best) {
      c.tgt = { k: 'play', o: best, chase: true, x: best.x, y: best.y };
      best.tgt = { k: 'play', o: c, chase: false, x: c.x, y: c.y };
      c.pl = best.pl = n;
      best.dec = n;
    } else {
      const a = rnd(0, 6.28),
        x = c.x + Math.cos(a) * 40,
        y = c.y + Math.sin(a) * 40;
      if (!water(x, y) && !inRoad(x, y)) {
        c.tgt = { k: 'play', x, y, toy: true };
        c.pl = Math.round(n * 0.6);
      }
    }
    if (c.tgt && c.tgt.k === 'play') return;
  }
  // weaning kittens stay with their mother: sleep beside her, eat where she eats, otherwise tag along
  if (
    c.mom &&
    !c.mom.dead &&
    c.age >= NEST_A &&
    c.age < WEAN_A &&
    !(c.E < 55 && !(m_ => m_.tgt && m_.tgt.k === 'stn')(c.mom))
  ) {
    const m = c.mom;
    if (m.sleep) {
      c.tgt = { k: 'bed', x: m.x + rnd(-6, 6), y: m.y + rnd(-6, 6), with: m, t0: S.tick };
      return;
    }
    if (m.tgt && m.tgt.k === 'stn' && c.E < 90 && (m.tgt.s.dump || S.act.includes(m.tgt.s))) {
      c.tgt = { k: 'stn', s: m.tgt.s, x: m.tgt.s.x + rnd(-12, 12), y: m.tgt.s.y + rnd(-12, 12) };
      return;
    }
    if (Math.hypot(m.x - c.x, m.y - c.y) > 18 || c.E > 60) {
      c.tgt = { k: 'follow', x: m.x, y: m.y };
      return;
    }
  }
  if (c.E > (hm < 0.8 ? 72 : 88) && !(c.bc < 0.8 && c.E < 95)) {
    c.tgt = { k: 'home', x: c.hx, y: c.hy };
    return;
  }
  if (P.care && c.E < 85 && S.carers && tameTo(c, S.carers[tileOf(c.x, c.y)]) >= 0.5) {
    const cr = S.carers[tileOf(c.x, c.y)],
      ph = (S.tick % DAY) / DAY;
    if (
      cr &&
      cr.inside &&
      !cr.went &&
      !cr.vacant &&
      !(cr.away >= dayNumber()) &&
      ph > cr.start - 0.05 &&
      ph < cr.start + 0.04
    ) {
      const st = S.act.find(s => s.ti === cr.ti && c.kn.has(s));
      if (
        st &&
        Math.hypot(st.x - c.x, st.y - c.y) < 500 &&
        (!crossesWater(c.x, c.y, st.x, st.y) || routeLen(c.x, c.y, st.x, st.y) < 700)
      ) {
        c.tgt = { k: 'breakfast', x: st.x + rnd(-24, 24), y: st.y + rnd(-24, 24) };
        return;
      }
    }
  }
  let best = null,
    bv = 0.4;
  const nm = c.nestPos && litterOf(c).some(k => k.nest && k.age < NEST_A),
    dcost = (x, y) =>
      (Math.hypot(x - c.x, y - c.y) / 300) * 4 +
      (nm ? Math.max(0, Math.hypot(x - c.nestPos[0], y - c.nestPos[1]) - 150) / 40 : 0);
  const desp = 0.3 + 0.7 * Math.min(1, c.E / 70),
    shyDay = !nt && tameTo(c, null) < 0.5;
  const hz = (x, y, rt) => {
    let p = 0,
      q = 0;
    if (crossesWater(c.x, c.y, x, y)) {
      if (rt) {
        const L = routeLen(c.x, c.y, x, y);
        q = L === Infinity ? 99 : 0.5 + ((L - Math.hypot(x - c.x, y - c.y)) / 300) * 4;
      } else p = 6;
    }
    if (P.road) {
      const ri = crossesRoad(c.x, c.y, x, y);
      if (ri)
        p +=
          (2 + ty.cau * 12 + c.rf * 15 + S.busy[ri - 1] * 12) *
          (ROADS[ri - 1].k === 'alley' ? 0.3 : 1);
    }
    if (P.coyote && nt && inWoods(x, y)) p += ty.cau * 14;
    return p * desp * (1 - 0.5 * desperation(c)) + q;
  };
  const sr = sightRange(c, nt);
  for (const s of P.scraps ? S.act.concat(S.dumps) : S.act) {
    const ds = Math.hypot(s.x - c.x, s.y - c.y);
    if (ds > 650) continue;
    if (!c.kn.has(s)) {
      if (ds < sr) {
        c.kn.set(s, S.tick);
        if (c.age >= ADULT) S.finds = (S.finds || 0) + 1;
      } else continue;
    }
    let crowd = 0,
      mxd = -1e9,
      stock;
    let bully = false;
    if (ds < sr) {
      near(catGrid, s.x, s.y, 45, o => {
        if (o !== c) {
          crowd++;
          if (o.dom > mxd) mxd = o.dom;
          if (c.avoid && c.avoid.until > S.tick && o.id === c.avoid.id) bully = true;
        }
      });
      stock = s.stock;
      const m = c.mem.get(s);
      // fed: this cat has seen food here at least once, or seen another cat eating here
      const fed = stock >= 3 || (m && m.fed) || catEatingAt(c, s, sr);
      c.mem.set(s, { crowd, mxd, stock, t: S.tick, bully, fed });
    } else {
      let m = c.mem.get(s);
      // Following the crowd: a cat seen eating at a bowl remembered as never stocked means there is food there now.
      // A tuning rule; the closest support is Chesler 1969 and the review by Fugazza et al. 2021 (NOTES.md, 2026-12-22).
      if (m && !m.fed && !s.dump && catEatingAt(c, s, sr)) {
        m = { crowd: m.crowd, mxd: m.mxd, stock: 30, t: S.tick, bully: m.bully, fed: true };
        c.mem.set(s, m);
        S.bowlTips = (S.bowlTips || 0) + 1;
      }
      // What a cat saw at a bowl holds for 2 days, then it assumes the bowl has been filled again. A bowl it has never
      // seen stocked stays empty in its memory until it sees food there. Garbage piles always follow the 2-day rule.
      if (m && (S.tick - m.t < 2 * DAY || (!m.fed && !s.dump))) {
        crowd = m.crowd;
        mxd = m.mxd;
        stock = m.stock;
        bully = !!m.bully && c.avoid && c.avoid.until > S.tick;
      } else stock = s.dump ? 15 : 30;
    }
    if (stock < 3) continue;
    // hunger overrides shyness: a starving cat braves a crowded bowl
    const cr = crowd * desp;
    let v = (BOUT * Math.min(1, stock / (BOUT * 3))) / (1 + cr * (0.9 - 0.6 * ty.esc));
    if (c.tgt && c.tgt.s === s) v += 3;
    if (ty.soc < 0) v /= 1 + cr * 0.6;
    v /= 1 + cr * ty.cau * 0.25;
    if (P.hier && c.dom < mxd - 1) v *= 0.35 + 0.65 * (1 - desp);
    if (bully) v *= 0.2 + 0.8 * desperation(c);
    v *= (1 + 1.5 * (1 - desp)) * (1 + 3 * desperation(c));
    if (s.raid && S.tick - s.raid < 12)
      v -= (s.raidK === 'opossum' ? 3 * ty.cau : 8 * (0.3 + ty.cau)) * (1 - desperation(c));
    v -= dcost(s.x, s.y) + hz(s.x, s.y, 1);
    if (shyDay && strangerNear(c, s.x, s.y)) v -= 3 * (1 - ty.tame) * (1 - desperation(c));
    if (
      S.bodies &&
      S.bodies.some(b => b.fresh && Math.abs(b.x - s.x) < 45 && Math.abs(b.y - s.y) < 45)
    )
      v -= 3 + 5 * ty.cau;
    if (v > bv) {
      bv = v;
      best = { k: 'stn', s, x: s.x + rnd(-14, 14), y: s.y + rnd(-14, 14) };
    }
  }
  if (S.traps.length && c.E < 85 && !c.trapShy && !c.nest && SR() < 0.3 * (1 - 0.8 * ty.cau))
    for (const t of S.traps) {
      if (t.caught) continue;
      const d = Math.hypot(t.x - c.x, t.y - c.y);
      if (d > Math.min(sr, 350)) continue;
      const v =
        BOUT * 1.3 * (1 + 1.5 * (1 - desp)) -
        ty.cau * 7 -
        (t.kind === 'ac' ? 0 : 0) -
        dcost(t.x, t.y) -
        hz(t.x, t.y);
      if (v > bv) {
        bv = v;
        best = { k: 'trap', t, x: t.x, y: t.y };
      }
    }
  const hr = hearingRange(c),
    far = Math.max(sr, hr * 1.5),
    pc0 = clamp(1 - P.dodge, 0.03, 0.97),
    odds =
      (clamp(
        1 -
          P.dodge +
          (c.sk - 0.55) * 0.5 -
          0.25 * thinOf(c) -
          0.4 * fatOf(c) -
          0.2 * c.wound -
          0.15 * (c.old || 0),
        0.03,
        0.97,
      ) /
        pc0) *
      (1 - 0.4 * thinOf(c));
  near(preyGrid, c.x, c.y, far, (p, d2) => {
    if (p === c.ign || inRoad(p.x, p.y) || (p.rat && p.hid)) return;
    const d = Math.sqrt(d2);
    const gross =
        PREY_V *
        (p.bird
          ? BIRD_VALUE
          : p.rat
            ? p.big
              ? BIG_RAT_VALUE * (ty.cau < 0.5 && c.ab > 0.95 && c.age >= ADULT ? 0.25 : 0.05)
              : 0.8
            : p.rabbit
              ? // half its worth, as a young one is harder to catch than a mouse; a grown one tempts only a strong, skilled
                // adult, and not much (tuning guesses; docs/design/rabbits.md)
                (rabbitMeal(p) / PREY_V) *
                (!p.grown ? 0.5 : c.ab > 0.95 && c.sk > 0.6 && c.age >= ADULT ? 0.05 : 0)
              : 1) *
        hm *
        (1 + 0.3 * desperation(c)) *
        odds,
      dc = (d / 300) * 4,
      // the prey a hungry cat is already after is worth up to 3 more (nothing extra for a well-fed cat, all 3 for a starving
      // one), so it finishes more of its hunts (a tuning guess; NOTES.md, 2026-12-22)
      keep = c.tgt && c.tgt.p === p && c.tgt.k === 'prey' ? 3 * desperation(c) : 0;
    if (gross + keep - dc <= bv) return;
    const vis = p.bird ? (nt ? hr : sr) : p.run ? far : stillPreyRange(c, nt, p);
    if (d > vis) return;
    const hv = hz(p.x, p.y);
    if (gross + keep - dc - hv <= bv) return;
    let rivals = 0;
    near(catGrid, p.x, p.y, 60, o => {
      if (o !== c && o.tgt && o.tgt.p === p) rivals++;
    });
    const v = gross / (1 + rivals * 1.5) + keep - dc - hv;
    if (v > bv) {
      bv = v;
      best = { k: 'prey', p, x: p.x, y: p.y };
    }
  });
  // hunting spot: where this cat last caught a mouse or rat, as [x, y, strength]; with no prey in sight it goes back to patrol there.
  // Kept in c.huntSpot; it used to share the name c.hs with the harassment score, which broke both (NOTES.md, 2026-12-20).
  if (
    !best &&
    c.huntSpot &&
    c.E < 80 &&
    hm >= 1 &&
    c.huntSpot[2] > 0.3 &&
    Math.hypot(c.huntSpot[0] - c.x, c.huntSpot[1] - c.y) > 25 &&
    !hz(c.huntSpot[0], c.huntSpot[1])
  ) {
    c.tgt = { k: 'patrol', x: c.huntSpot[0] + rnd(-30, 30), y: c.huntSpot[1] + rnd(-30, 30) };
    return;
  }
  if (c.huntSpot && Math.hypot(c.huntSpot[0] - c.x, c.huntSpot[1] - c.y) < 35 && !best)
    c.huntSpot[2] *= 0.6;
  if (
    !best &&
    c.sp > 0.9 &&
    c.E > 15 &&
    c.age >= WEAN_A &&
    !nm &&
    (c.hyd ?? 1) >= 0.3 &&
    SR() < 0.5 + 0.5 * sleepDebt(c) &&
    napTry(c)
  )
    return;
  if (!best && c.E >= 15 && c.E < 50 && c.age >= WEAN_A * 1.5 && !nm && !c.nestPos && SR() < 0.5) {
    const e = exploreTo(c);
    if (e) {
      c.tgt = e;
      return;
    }
  }
  if (!best && c.bc < 0.9 && c.E < 15) {
    c.tgt = { k: 'rest', x: c.x, y: c.y };
    return;
  }
  if (!best) {
    if (
      !c.tgt ||
      (c.tgt.k !== 'wander' && c.tgt.k !== 'patrol') ||
      Math.hypot(c.tgt.x - c.x, c.tgt.y - c.y) < 10
    ) {
      let x,
        y,
        i = 0;
      do {
        const rr = isTom(c) ? 2 : 1;
        x = clamp(c.hx + rnd(-90, 90) * rr, 15, W - 15);
        y = clamp(c.hy + rnd(-70, 70) * rr, 15, H - 15);
      } while ((water(x, y) || inRoad(x, y) || crossesWater(c.x, c.y, x, y)) && ++i < 10);
      c.tgt = { k: 'wander', x, y };
    } else if (c.tgt.k === 'patrol' && Math.hypot(c.tgt.x - c.x, c.tgt.y - c.y) < 10)
      c.tgt = { k: 'wander', x: c.x, y: c.y };
  } else c.tgt = best;
}
