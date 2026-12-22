//# Drawing, part 1: how the land looks through the year in each climate, and
//# trees.
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

import { $, clamp, mulberry } from '../sim/constants.js';
import { S } from '../sim/shared-state.js';
import { yearPhase } from '../sim/weather.js';
import { hexC, mixC, kfAt, lookOf } from '../sim/season-looks.js';

// ---------- drawing ----------
export const map = $('map'),
  mapContext = map.getContext('2d');
export let bg = null,
  scale = 1,
  dpr = 1,
  eco = false;
try {
  eco = localStorage.getItem('colonyEco') === '1';
} catch (e) {}
// setters for bg, scale, dpr, eco,
// which other files change (a module cannot assign another module's variable)
export function setBg(value) {
  bg = value;
}
export function setScale(value) {
  scale = value;
}
export function setDpr(value) {
  dpr = value;
}
export function setEco(value) {
  eco = value;
}
// a color as CSS text, optionally see-through
export const cssColor = (c, al) => {
  c = typeof c === 'string' ? hexC(c) : c;
  return al == null
    ? `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`
    : `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${al})`;
};
const AUTUMN_LEAF_COLORS = ['#d08a2e', '#c0482b', '#e0b13a', '#b3652a'];
// everything paintGround needs for this moment in the year (null with seasons off: the original fixed colors)
export function seasonLook() {
  const yp = yearPhase();
  if (yp < 0) return null;
  const L = lookOf(),
    gr = kfAt(L.grass, yp),
    den = kfAt(L.den, yp),
    aut = kfAt(L.aut, yp),
    leaf = kfAt(L.leaf, yp),
    sn = Math.round((S.snow || 0) * 8) / 8;
  const green = mixC('#4a7a3a', gr, 0.0);
  return {
    yp,
    L,
    den,
    aut,
    leaf,
    snow: sn,
    sand: !!L.sand,
    g0: gr,
    g1: mixC(gr, [0, 0, 0], 0.12),
    sp1: mixC(gr, '#a8c080', 0.25),
    sp2: mixC(gr, [0, 0, 0], 0.3),
    lawn: L.sand ? '#5f9a48' : mixC(gr, '#5f9a48', 0.55),
    pasture: mixC(gr, '#4a7a3a', 0.35),
    meadow: L.sand ? mixC(gr, '#9a9a58', 0.4) : mixC(gr, '#5a8a3e', 0.35),
    flw: kfAt(L.flw, yp),
    hedge0: mixC(L.evc, leaf, 0.5 * den),
    hedgeA: mixC(mixC(L.evc, leaf, den), [0, 0, 0], 0.05),
    hedgeB: mixC(mixC(L.evc, leaf, den), [255, 255, 255], 0.08),
    floor: mixC(mixC('#1f3a24', '#4a3f2c', (1 - den) * (1 - L.ever)), '#e8eef3', 0.7 * sn),
    crop: S.harvested
      ? mixC('#a39a74', '#8b8466', clamp((yp - 0.5) / 0.25, 0, 1))
      : kfAt(
          [
            [0, '#7a6a48'],
            [0.08, '#7a6a48'],
            [0.14, '#879a52'],
            [0.24, '#6f9a3e'],
            [0.38, '#a9a04c'],
            [0.48, '#b9a24f'],
            [0.6, '#b9a24f'],
            [0.75, '#7a6a48'],
          ],
          yp,
        ),
  };
}
// How far apart the trees of one place are in timing: the standard deviation
// of single trees' dates, as a share of a year. 4.0 days for budburst and
// 8.5 days for autumn, the averages over 14 populations of 9 European tree
// species (Denéchère et al. 2021; NOTES.md, 2026-12-22).
const SPRING_SPREAD = 4.0 / 365,
  AUTUMN_SPREAD = 8.5 / 365,
  // times of year (0 to 1) when a tree's timing switches from its spring
  // offset to its autumn one, in full leaf, and back, when trees are bare
  FULL_LEAF_FROM = 0.25,
  FULL_LEAF_TO = 0.45,
  BARE = 0.94;
// The season's look for one tree, which buds, turns and drops its leaves a
// little before or after its neighbors, by the same amount every year. u and
// v (0 to 1) are the tree's own two random numbers.
export function treeLook(SL, u, v) {
  if (!SL) return SL;
  // Two independent numbers from the normal distribution (Box-Muller), kept
  // within 2.5 standard deviations. u and v are mixed first, because v also
  // decides whether the tree is an evergreen and its autumn color.
  const random = mulberry(Math.floor(u * 1e9) ^ Math.floor(v * 2e9)),
    size = Math.min(2.5, Math.sqrt(-2 * Math.log(1 - random()))),
    angle = 2 * Math.PI * random(),
    spring = SPRING_SPREAD * size * Math.cos(angle),
    autumn = AUTUMN_SPREAD * size * Math.sin(angle),
    towardAutumn =
      SL.yp >= BARE ? 0 : clamp((SL.yp - FULL_LEAF_FROM) / (FULL_LEAF_TO - FULL_LEAF_FROM), 0, 1),
    yp = (SL.yp - spring - (autumn - spring) * towardAutumn + 1) % 1;
  return { ...SL, den: kfAt(SL.L.den, yp), aut: kfAt(SL.L.aut, yp), leaf: kfAt(SL.L.leaf, yp) };
}
// one tree, seen from above: an evergreen keeps its color; a deciduous tree goes from buds to full green to autumn color to bare branches
export function drawTree(g, x, y, s, u, v, SL, ev) {
  if (!SL) {
    g.fillStyle = 'rgba(0,0,0,.25)';
    g.beginPath();
    g.arc(x + 5, y + 6, s, 0, 7);
    g.fill();
    g.fillStyle = u < 0.5 ? '#24492b' : '#2c5733';
    g.beginPath();
    g.arc(x, y, s, 0, 7);
    g.fill();
    g.fillStyle = 'rgba(120,170,100,.25)';
    g.beginPath();
    g.arc(x - s * 0.3, y - s * 0.3, s * 0.45, 0, 7);
    g.fill();
    return;
  }
  const sn = SL.snow;
  if (ev) {
    g.fillStyle = 'rgba(0,0,0,.25)';
    g.beginPath();
    g.arc(x + 5, y + 6, s, 0, 7);
    g.fill();
    g.fillStyle = cssColor(mixC(SL.L.evc, [0, 0, 0], u * 0.15));
    g.beginPath();
    g.arc(x, y, s, 0, 7);
    g.fill();
    g.fillStyle = 'rgba(140,180,120,.2)';
    g.beginPath();
    g.arc(x - s * 0.3, y - s * 0.3, s * 0.45, 0, 7);
    g.fill();
    if (sn > 0) {
      g.fillStyle = `rgba(244,247,250,${0.45 * sn})`;
      for (let k = 0; k < 7; k++) {
        const a = k * 0.9 + u * 6,
          q = s * (0.25 + 0.35 * ((k * 5 + u * 7) % 1));
        g.beginPath();
        g.ellipse(x + Math.cos(a) * q, y + Math.sin(a) * q, s * 0.22, s * 0.14, a, 0, 7);
        g.fill();
      }
    }
    return;
  }
  const den = SL.den;
  if (den < 0.75) {
    g.strokeStyle = `rgba(75,58,42,${0.9 - 0.6 * den})`;
    g.lineCap = 'round';
    for (let k = 0; k < 6; k++) {
      const a = k * 1.05 + u * 3,
        L = s * (0.7 + (0.25 * ((k * 7 + v * 10) % 3)) / 2);
      g.lineWidth = k < 3 ? 2.2 : 1.4;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L);
      g.stroke();
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(x + Math.cos(a) * L * 0.55, y + Math.sin(a) * L * 0.55);
      g.lineTo(x + Math.cos(a + 0.5) * L * 0.85, y + Math.sin(a + 0.5) * L * 0.85);
      g.stroke();
    }
    g.fillStyle = '#4b3a2a';
    g.beginPath();
    g.arc(x, y, 2.6, 0, 7);
    g.fill();
    if (sn > 0) {
      g.strokeStyle = `rgba(244,247,250,${0.6 * sn})`;
      g.lineWidth = 1.2;
      for (let k = 0; k < 3; k++) {
        const a = k * 2.1 + u * 3;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + Math.cos(a) * s * 0.6, y + Math.sin(a) * s * 0.6);
        g.stroke();
      }
    }
  }
  if (den > 0.02) {
    const col = mixC(
        SL.leaf,
        AUTUMN_LEAF_COLORS[Math.floor(v * AUTUMN_LEAF_COLORS.length) % AUTUMN_LEAF_COLORS.length],
        SL.aut,
      ),
      r = s * (0.55 + 0.45 * den);
    g.fillStyle = `rgba(0,0,0,${0.25 * den})`;
    g.beginPath();
    g.arc(x + 5, y + 6, r, 0, 7);
    g.fill();
    if (den >= 0.7) {
      g.fillStyle = cssColor(mixC(col, [0, 0, 0], u * 0.12));
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      g.fill();
    } else {
      g.fillStyle = cssColor(col, 0.35 + 0.65 * den);
      for (let k = 0; k < 7; k++) {
        const a = k * 0.9 + u * 5,
          q = r * 0.5;
        g.beginPath();
        g.arc(x + Math.cos(a) * q, y + Math.sin(a) * q, r * 0.45, 0, 7);
        g.fill();
      }
    }
    g.fillStyle = `rgba(255,255,220,${0.18 * den})`;
    g.beginPath();
    g.arc(x - r * 0.3, y - r * 0.3, r * 0.42, 0, 7);
    g.fill();
  }
}
