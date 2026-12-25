//# How the land looks through the year in each climate (the LOOKS table of
//# keyframes) and woods cover, how much the woods hide a cat or a mouse,
//# which the simulation uses; the page paints the land from the same table.
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

// @ts-check
import { clamp } from './constants.js';
import { S } from './shared-state.js';
import { climName, yearPhase } from './weather.js';

// ---------- the look of the land through the year, by climate ----------
// keyframes are [time of year, value] and wrap around the year; colors blend smoothly between them
// a color '#rrggbb' as [red, green, blue], each 0 to 255
/**
 * @param {string} hex
 * @returns {number[]}
 */
export const hexC = hex => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
];
// the color a share t of the way from color a to color b (each '#rrggbb'
// or [r, g, b])
/**
 * @param {string | number[]} a
 * @param {string | number[]} b
 * @param {number} t
 * @returns {number[]}
 */
export const mixC = (a, b, t) => {
  a = typeof a === 'string' ? hexC(a) : a;
  b = typeof b === 'string' ? hexC(b) : b;
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
};
// The value of a keyframe list at time of year yearShare (0 to 1): the
// last keyframe at or before it, blended straight toward the next one
// (the first again after the last, across the new year). Numbers blend
// as numbers, colors as colors.
/**
 * @param {[number, any][]} keyframes
 * @param {number} yearShare
 * @returns {number | number[]}
 */
export const kfAt = (keyframes, yearShare) => {
  let i = keyframes.length - 1; // before the first keyframe: the last one, from last year
  for (let j = 0; j < keyframes.length; j++) if (keyframes[j][0] <= yearShare) i = j;
  const from = keyframes[i],
    to = keyframes[(i + 1) % keyframes.length];
  let span = to[0] - from[0];
  if (span <= 0) span += 1;
  let t = yearShare - from[0];
  if (t < 0) t += 1;
  t = clamp(t / span, 0, 1);
  return typeof from[1] === 'number' ? from[1] + (to[1] - from[1]) * t : mixC(from[1], to[1], t);
};
// ever: share of trees that keep their leaves; evc: their color; grass: the ground; leaf/den: deciduous leaves' color and how full they are;
// aut: how far into autumn color; flw: wildflowers in the meadows; sand: a desert floor instead of grass
/** @type {Record<string, Look>} */
export const LOOKS = {
  'New England': {
    ever: 0.35,
    evc: '#1f3d2a',
    grass: [
      [0, '#6c6a48'],
      [0.08, '#5d7a3e'],
      [0.18, '#4a7a3a'],
      [0.3, '#3f6a37'],
      [0.45, '#4d6a37'],
      [0.55, '#5f6b3c'],
      [0.65, '#757048'],
      [0.75, '#7a7253'],
      [0.95, '#76704f'],
    ],
    leaf: [
      [0, '#a7c96f'],
      [0.12, '#a7c96f'],
      [0.18, '#5c9442'],
      [0.3, '#2f5c33'],
      [0.55, '#335c33'],
    ],
    den: [
      [0, 0],
      [0.07, 0],
      [0.12, 0.45],
      [0.18, 1],
      [0.6, 1],
      [0.66, 0.7],
      [0.7, 0.25],
      [0.73, 0],
    ],
    aut: [
      [0, 0],
      [0.53, 0],
      [0.59, 1],
      [0.71, 1],
      [0.74, 0],
    ],
    flw: [
      [0, 0],
      [0.13, 0],
      [0.2, 1],
      [0.45, 1],
      [0.55, 0.3],
      [0.62, 0],
    ],
  },
  'Midwest': {
    ever: 0.2,
    evc: '#22402c',
    grass: [
      [0, '#706c48'],
      [0.1, '#5a7a3c'],
      [0.2, '#4a7a3a'],
      [0.35, '#476b35'],
      [0.48, '#60703a'],
      [0.58, '#727046'],
      [0.7, '#7c7452'],
      [0.95, '#7a7350'],
    ],
    leaf: [
      [0, '#a7c96f'],
      [0.13, '#a7c96f'],
      [0.19, '#5c9442'],
      [0.3, '#305d33'],
      [0.55, '#3a5f33'],
    ],
    den: [
      [0, 0],
      [0.08, 0],
      [0.13, 0.45],
      [0.19, 1],
      [0.58, 1],
      [0.64, 0.7],
      [0.69, 0.2],
      [0.72, 0],
    ],
    aut: [
      [0, 0],
      [0.52, 0],
      [0.58, 1],
      [0.69, 1],
      [0.72, 0],
    ],
    flw: [
      [0, 0],
      [0.14, 0],
      [0.21, 1],
      [0.47, 1],
      [0.56, 0.3],
      [0.62, 0],
    ],
  },
  'Mid-Atlantic': {
    ever: 0.3,
    evc: '#21422d',
    grass: [
      [0, '#5f7343'],
      [0.08, '#4f7a3c'],
      [0.3, '#3f6a37'],
      [0.5, '#4f6c3a'],
      [0.62, '#626f40'],
      [0.75, '#6d7150'],
      [0.95, '#66704b'],
    ],
    leaf: [
      [0, '#a7c96f'],
      [0.09, '#a7c96f'],
      [0.15, '#5c9442'],
      [0.3, '#2f5c33'],
      [0.58, '#335c33'],
    ],
    den: [
      [0, 0],
      [0.04, 0],
      [0.09, 0.45],
      [0.15, 1],
      [0.62, 1],
      [0.68, 0.7],
      [0.73, 0.2],
      [0.76, 0],
    ],
    aut: [
      [0, 0],
      [0.56, 0],
      [0.62, 1],
      [0.73, 1],
      [0.76, 0],
    ],
    flw: [
      [0, 0],
      [0.1, 0],
      [0.17, 1],
      [0.47, 1],
      [0.57, 0.3],
      [0.64, 0],
    ],
  },
  'Mediterranean': {
    ever: 0.85,
    evc: '#4a5f3e',
    grass: [
      [0, '#4f7a3a'],
      [0.15, '#5a7c3c'],
      [0.28, '#8a8a4c'],
      [0.38, '#b0a062'],
      [0.55, '#b8a668'],
      [0.65, '#8f8f55'],
      [0.72, '#5d7a40'],
      [0.85, '#4c7a3a'],
    ],
    leaf: [
      [0, '#9cc46a'],
      [0.06, '#9cc46a'],
      [0.12, '#5a9142'],
      [0.3, '#3c6a35'],
      [0.6, '#4a6a35'],
    ],
    den: [
      [0, 0.3],
      [0.04, 0.6],
      [0.1, 1],
      [0.68, 1],
      [0.74, 0.6],
      [0.8, 0.15],
      [0.84, 0],
      [0.97, 0],
    ],
    aut: [
      [0, 0],
      [0.64, 0],
      [0.7, 1],
      [0.8, 1],
      [0.84, 0],
    ],
    flw: [
      [0, 0.7],
      [0.12, 1],
      [0.22, 0.5],
      [0.3, 0],
      [0.78, 0],
      [0.9, 0.4],
    ],
  },
  'Pacific Northwest': {
    ever: 0.75,
    evc: '#1b3524',
    grass: [
      [0, '#4c7a3e'],
      [0.25, '#3f6e38'],
      [0.38, '#6f7a45'],
      [0.5, '#8a8650'],
      [0.6, '#5f7a42'],
      [0.7, '#45753c'],
      [0.9, '#4a7840'],
    ],
    leaf: [
      [0, '#a7c96f'],
      [0.08, '#a7c96f'],
      [0.14, '#5c9442'],
      [0.3, '#2f5c33'],
      [0.55, '#335c33'],
    ],
    den: [
      [0, 0],
      [0.04, 0],
      [0.09, 0.45],
      [0.15, 1],
      [0.6, 1],
      [0.66, 0.7],
      [0.71, 0.2],
      [0.74, 0],
    ],
    aut: [
      [0, 0],
      [0.55, 0],
      [0.6, 1],
      [0.71, 1],
      [0.74, 0],
    ],
    flw: [
      [0, 0],
      [0.1, 0.2],
      [0.18, 1],
      [0.38, 0.8],
      [0.48, 0.1],
      [0.55, 0],
    ],
  },
  'Gulf South': {
    ever: 0.65,
    evc: '#36583a',
    grass: [
      [0, '#4f7f3d'],
      [0.3, '#3f6f36'],
      [0.6, '#4a7038'],
      [0.75, '#6b7148'],
      [0.88, '#6e7049'],
      [0.97, '#5a7842'],
    ],
    leaf: [
      [0, '#9cc46a'],
      [0.04, '#5c9442'],
      [0.2, '#2f5c33'],
      [0.65, '#3a6034'],
    ],
    den: [
      [0, 0.5],
      [0.03, 1],
      [0.72, 1],
      [0.78, 0.7],
      [0.84, 0.2],
      [0.87, 0],
      [0.96, 0],
    ],
    aut: [
      [0, 0],
      [0.68, 0],
      [0.74, 1],
      [0.84, 1],
      [0.87, 0],
    ],
    flw: [
      [0, 0.5],
      [0.06, 1],
      [0.3, 0.6],
      [0.45, 0.3],
      [0.6, 0.3],
      [0.75, 0],
      [0.95, 0.2],
    ],
  },
  'Desert Southwest': {
    ever: 0.9,
    evc: '#6f7f45',
    sand: 1,
    grass: [
      [0, '#b8a67a'],
      [0.2, '#c2aa78'],
      [0.4, '#c9ad76'],
      [0.5, '#bba878'],
      [0.6, '#bfa778'],
      [0.8, '#b0a479'],
      [0.95, '#aca77c'],
    ],
    leaf: [
      [0, '#a5c46a'],
      [0.05, '#7ea04a'],
      [0.3, '#6f8a40'],
      [0.7, '#7a8a42'],
    ],
    den: [
      [0, 0.5],
      [0.03, 1],
      [0.75, 1],
      [0.8, 0.6],
      [0.85, 0.1],
      [0.88, 0],
      [0.97, 0],
    ],
    aut: [
      [0, 0],
      [0.74, 0],
      [0.79, 1],
      [0.85, 1],
      [0.88, 0],
    ],
    flw: [
      [0, 0.4],
      [0.05, 1],
      [0.15, 0.6],
      [0.22, 0],
      [0.42, 0],
      [0.48, 0.5],
      [0.56, 0],
    ],
  },
};
// the look table for the map's climate
export const lookOf = () => LOOKS[climName()] || LOOKS['New England'];
// how much the woods hide a cat or a mouse: the evergreens plus whatever leaves the rest have on.
// 0 to 1: the evergreen share plus the rest times how full the leaves
// are (den). In New England midwinter that is 0.35; in full leaf, 1.
// Always 1 with seasons off. This one works it out afresh and saves nothing,
// so drawing can use it without touching the simulation's state.
export const woodsCoverNow = () => {
  const yearShare = S ? yearPhase() : -1,
    look = lookOf();
  return yearShare < 0
    ? 1
    : look.ever + (1 - look.ever) * /** @type {number} */ (kfAt(look.den, yearShare));
};
// the same, worked out once per tick, for the simulation
export const woodsCover = () => {
  if (!S) return 1;
  if (S._wcT === S.tick) return S._wc;
  S._wcT = S.tick;
  return (S._wc = woodsCoverNow());
};
