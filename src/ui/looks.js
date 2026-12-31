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
const AUTUMN_LEAF_COLORS = ['#d08a2e', '#c0482b', '#e0b13a', '#b3652a'];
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
  if (!seasonNow) return seasonNow;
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
// one tree, seen from above: an evergreen keeps its color; a deciduous tree goes from buds to full green to autumn color to bare branches
// g: the canvas context; x, y: its center; s: crown radius in px; u, v: the
// tree's own random numbers (0 to 1); seasonNow: treeLook's result, or null
// for the original fixed look. Trees in the woods have a shadow
// down and to the right; single trees get one that moves (ui/buildings.js).
export function drawTree(g, x, y, s, u, v, seasonNow, evergreen, shadow = true) {
  if (!seasonNow) {
    if (shadow) {
      g.fillStyle = 'rgba(0,0,0,.25)';
      g.beginPath();
      g.arc(x + 5, y + 6, s, 0, 7);
      g.fill();
    }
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
  const snow = seasonNow.snow;
  if (evergreen) {
    if (shadow) {
      g.fillStyle = 'rgba(0,0,0,.25)';
      g.beginPath();
      g.arc(x + 5, y + 6, s, 0, 7);
      g.fill();
    }
    g.fillStyle = cssColor(mixC(seasonNow.L.evc, [0, 0, 0], u * 0.15));
    g.beginPath();
    g.arc(x, y, s, 0, 7);
    g.fill();
    g.fillStyle = 'rgba(140,180,120,.2)';
    g.beginPath();
    g.arc(x - s * 0.3, y - s * 0.3, s * 0.45, 0, 7);
    g.fill();
    if (snow > 0) {
      g.fillStyle = `rgba(244,247,250,${0.45 * snow})`;
      for (let k = 0; k < 7; k++) {
        const angle = k * 0.9 + u * 6,
          reach = s * (0.25 + 0.35 * ((k * 5 + u * 7) % 1));
        g.beginPath();
        g.ellipse(
          x + Math.cos(angle) * reach,
          y + Math.sin(angle) * reach,
          s * 0.22,
          s * 0.14,
          angle,
          0,
          7,
        );
        g.fill();
      }
    }
    return;
  }
  const leafDensity = seasonNow.den;
  // bare or thin: six branches, each with a twig, and snow along three
  if (leafDensity < 0.75) {
    g.strokeStyle = `rgba(75,58,42,${0.9 - 0.6 * leafDensity})`;
    g.lineCap = 'round';
    for (let k = 0; k < 6; k++) {
      const angle = k * 1.05 + u * 3,
        branchLength = s * (0.7 + (0.25 * ((k * 7 + v * 10) % 3)) / 2);
      g.lineWidth = k < 3 ? 2.2 : 1.4;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(angle) * branchLength, y + Math.sin(angle) * branchLength);
      g.stroke();
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(
        x + Math.cos(angle) * branchLength * 0.55,
        y + Math.sin(angle) * branchLength * 0.55,
      );
      g.lineTo(
        x + Math.cos(angle + 0.5) * branchLength * 0.85,
        y + Math.sin(angle + 0.5) * branchLength * 0.85,
      );
      g.stroke();
    }
    g.fillStyle = '#4b3a2a';
    g.beginPath();
    g.arc(x, y, 2.6, 0, 7);
    g.fill();
    if (snow > 0) {
      g.strokeStyle = `rgba(244,247,250,${0.6 * snow})`;
      g.lineWidth = 1.2;
      for (let k = 0; k < 3; k++) {
        const angle = k * 2.1 + u * 3;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + Math.cos(angle) * s * 0.6, y + Math.sin(angle) * s * 0.6);
        g.stroke();
      }
    }
  }
  // leaves: one full crown when dense, otherwise seven clumps of leaves
  // around the trunk; the color moves from green to the tree's autumn color
  if (leafDensity > 0.02) {
    const leafColor = mixC(
        seasonNow.leaf,
        AUTUMN_LEAF_COLORS[Math.floor(v * AUTUMN_LEAF_COLORS.length) % AUTUMN_LEAF_COLORS.length],
        seasonNow.aut,
      ),
      crown = s * (0.55 + 0.45 * leafDensity);
    if (shadow) {
      g.fillStyle = `rgba(0,0,0,${0.25 * leafDensity})`;
      g.beginPath();
      g.arc(x + 5, y + 6, crown, 0, 7);
      g.fill();
    }
    if (leafDensity >= 0.7) {
      g.fillStyle = cssColor(mixC(leafColor, [0, 0, 0], u * 0.12));
      g.beginPath();
      g.arc(x, y, crown, 0, 7);
      g.fill();
    } else {
      g.fillStyle = cssColor(leafColor, 0.35 + 0.65 * leafDensity);
      for (let k = 0; k < 7; k++) {
        const angle = k * 0.9 + u * 5,
          reach = crown * 0.5;
        g.beginPath();
        g.arc(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach, crown * 0.45, 0, 7);
        g.fill();
      }
    }
    g.fillStyle = `rgba(255,255,220,${0.18 * leafDensity})`;
    g.beginPath();
    g.arc(x - crown * 0.3, y - crown * 0.3, crown * 0.42, 0, 7);
    g.fill();
  }
}
