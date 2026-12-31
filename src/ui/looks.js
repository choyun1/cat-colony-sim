//# Drawing, part 1: how the land looks through the year in each climate.
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

import { $, clamp, mulberry } from '../sim/constants.js';
import { S } from '../sim/shared-state.js';
import { yearPhase } from '../sim/weather.js';
import { hexC, mixC, kfAt, lookOf } from '../sim/season-looks.js';

// ---------- drawing ----------
// map: the canvas the map is drawn on. bg: the painted background (land,
// roads, buildings, trees), redrawn only when the season moves on or the
// window resizes (paint.js). scale: screen pixels per map pixel. dpr: device
// pixels per screen pixel (2 on a sharp screen). eco: Low power mode.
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
export const cssColor = (color, alpha) => {
  color = typeof color === 'string' ? hexC(color) : color;
  return alpha == null
    ? `rgb(${color[0] | 0},${color[1] | 0},${color[2] | 0})`
    : `rgba(${color[0] | 0},${color[1] | 0},${color[2] | 0},${alpha})`;
};
// everything paintGround needs for this moment in the year (null with seasons off: the original fixed colors)
// From the climate's look (lookOf, season-looks.js: key frames over the
// year for grass color, leaf density, autumn color, and so on), at this point
// of the year (0 to 1). The returned fields:
//   yp: point of the year; L: the climate's look; den: leaf density of
//   trees and hedges (0 bare, 1 full); aut: how far leaves have turned (0 to
//   1); leaf: leaf color; snow: snow on the ground (0 to 1, in eighths);
//   sand: a dry landscape; g0, g1: grass colors for the ground's gradient;
//   sp1, sp2: light and dark speckles on it; lawn, pasture, meadow: those
//   ground kinds; flw: how many flowers; hedge0, hedgeA, hedgeB: hedge
//   colors; floor: woodland floor; crop: the field (bare, green, ripe,
//   stubble after the harvest).
export function seasonLook() {
  const yearPoint = yearPhase();
  if (yearPoint < 0) return null;
  const look = lookOf(),
    grass = kfAt(look.grass, yearPoint),
    leafDensity = kfAt(look.den, yearPoint),
    autumnShare = kfAt(look.aut, yearPoint),
    leafColor = kfAt(look.leaf, yearPoint),
    snow = Math.round((S.snow || 0) * 8) / 8;
  return {
    yp: yearPoint,
    L: look,
    den: leafDensity,
    aut: autumnShare,
    leaf: leafColor,
    snow: snow,
    sand: !!look.sand,
    g0: grass,
    g1: mixC(grass, [0, 0, 0], 0.12),
    sp1: mixC(grass, '#a8c080', 0.25),
    sp2: mixC(grass, [0, 0, 0], 0.3),
    lawn: look.sand ? '#5f9a48' : mixC(grass, '#5f9a48', 0.55),
    pasture: mixC(grass, '#4a7a3a', 0.35),
    meadow: look.sand ? mixC(grass, '#9a9a58', 0.4) : mixC(grass, '#5a8a3e', 0.35),
    flw: kfAt(look.flw, yearPoint),
    hedge0: mixC(look.evc, leafColor, 0.5 * leafDensity),
    hedgeA: mixC(mixC(look.evc, leafColor, leafDensity), [0, 0, 0], 0.05),
    hedgeB: mixC(mixC(look.evc, leafColor, leafDensity), [255, 255, 255], 0.08),
    floor: mixC(
      mixC('#1f3a24', '#4a3f2c', (1 - leafDensity) * (1 - look.ever)),
      '#e8eef3',
      0.7 * snow,
    ),
    crop: S.harvested
      ? mixC('#a39a74', '#8b8466', clamp((yearPoint - 0.5) / 0.25, 0, 1))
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
          yearPoint,
        ),
  };
}
// The land's look with seasons off: full summer, always the same. The fields
// are seasonLook's, as far as the land and trees need them.
const FIXED_LOOK = {
  fixed: true,
  L: { ever: 0.3, evc: '#24492b' },
  den: 1,
  aut: 0,
  leaf: '#34653b',
  snow: 0,
  sand: false,
  g0: '#3f6a37',
  g1: '#35592f',
  lawn: '#5f9a48',
  pasture: '#4a7a3a',
  meadow: '#5a8a3e',
  flw: 1,
  floor: '#1f3a24',
};
export const landLook = () => seasonLook() || FIXED_LOOK;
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
// The season's look for one tree, which buds, turns, and drops its leaves a
// little before or after its neighbors, by the same amount every year. u and
// v (0 to 1) are the tree's own two random numbers.
export function treeLook(seasonNow, u, v) {
  if (!seasonNow || seasonNow.fixed) return seasonNow;
  // Two independent numbers from the normal distribution (Box-Muller), kept
  // within 2.5 standard deviations. u and v are mixed first, because v also
  // decides whether the tree is an evergreen and its autumn color.
  const random = mulberry(Math.floor(u * 1e9) ^ Math.floor(v * 2e9)),
    size = Math.min(2.5, Math.sqrt(-2 * Math.log(1 - random()))),
    angle = 2 * Math.PI * random(),
    spring = SPRING_SPREAD * size * Math.cos(angle),
    autumn = AUTUMN_SPREAD * size * Math.sin(angle),
    towardAutumn =
      seasonNow.yp >= BARE
        ? 0
        : clamp((seasonNow.yp - FULL_LEAF_FROM) / (FULL_LEAF_TO - FULL_LEAF_FROM), 0, 1),
    yp = (seasonNow.yp - spring - (autumn - spring) * towardAutumn + 1) % 1;
  return {
    ...seasonNow,
    den: kfAt(seasonNow.L.den, yp),
    aut: kfAt(seasonNow.L.aut, yp),
    leaf: kfAt(seasonNow.L.leaf, yp),
  };
}
// A single tree's two random numbers, u and v (0 to 1), come from its position
// (a common hash), so it keeps its look and timing from one repaint to the next.
export const treeNumbers = (x, y) => ({
  u: Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1,
  v: Math.abs(Math.sin(x * 39.3468 + y * 11.135) * 24634.6345) % 1,
});
