//# Weather spells, the climates, seasonal heat, coyote ground, the year clock
//# and day length.
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

import { RW, DAY, P, SR, rnd, clamp } from './constants.js';
import { S } from './shared-state.js';
import { roadNear, LANDS } from './map/terrain.js';
import { LY, MM, DGW, DGH } from './map/tiles.js';
import {
  tileOf,
  tileOrigin,
  localY,
  localX,
  gridAt,
  inRoad,
  inMeadow,
  patchAt,
  inWoods,
  water,
} from './routing.js';
import { WEAN_A } from './disease-and-life-cycle.js';
import { perchNear } from './knowledge.js';
import { envOf } from './movement.js';

// Weather comes in spells: a dry spell (clear or overcast), then a wet spell (drizzle, rain or storm), then dry again.
// Each spell's length is random (exponential), with a mean set by the Wetness slider and the season.
// Default climate: wet spells average about half a day, dry spells about two days.
export function weatherStep() {
  const r = clamp(P.rain + seasonValue(climateProfile().rain, 0), 0, 1);
  if (!S.sp || --S.sp.left <= 0) {
    const wet = S.sp ? !S.sp.wet : false,
      mean = DAY * (wet ? 0.25 + 0.75 * r : 3 - 2.6 * r);
    const len = Math.max(90, Math.round(-Math.log(1 - SR()) * mean));
    S.sp = { wet, left: len, len, pk: wet ? (SR() < 0.1 + 0.35 * r ? 4 : SR() < 0.55 ? 3 : 2) : 0 };
  }
  if (S.tick % 60) return;
  const sp = S.sp,
    el = sp.len - sp.left;
  if (sp.wet) {
    if (el < 90 || sp.left < 90)
      S.wxs = 2; // starts and ends as drizzle
    else if (SR() < 0.2)
      S.wxs = clamp(sp.pk + (SR() < 0.5 ? -1 : 0), 2, 4); // eases off now and then
    else if (S.wxs < 2 || SR() < 0.3) S.wxs = sp.pk;
  } else
    S.wxs =
      sp.left < DAY * 0.25 || el < 60
        ? 1
        : S.wxs === 1 && SR() < 0.9
          ? 1
          : SR() < 0.15 + 0.3 * r
            ? 1
            : 0; // clouds build before rain
}
export const WEATHER_NAMES = ['Clear', 'Overcast', 'Drizzle', 'Rain', 'Storm'],
  WEATHER_WETNESS = [0, 0, 0.3, 0.65, 1];
export const wetNow = () => (P.wx && S ? S.wet : 0);
// climate: one per map (a region), with a default per landscape. Each profile sets the seasonal values the rest of the model reads.
// cold: extra energy cats burn per tick from cold; heat: how hot afternoons get; rain: tilt toward wet (+) or dry (-);
// snow: 1 = snows when wet in winter, a fraction = only some winter storms are snow, 0 = never; breed: chance of a queen coming into heat;
// mB/mD: mouse births and deaths; birds and rats: how many come and breed; torpor: how much raccoons and skunks hole up (used by wildlife);
// pred: how hard foxes, coyotes and raptors hunt (higher while feeding young)
export const CLIMS = {
  'New England': {
    cold: [0.003, 0, 0.006, 0.013],
    heat: [0.2, 0.6, 0.15, 0],
    rain: [0.08, -0.05, 0, 0.05],
    snow: 1,
    breed: [0.48, 0.3, 0.09, 0.012],
    mB: [1.2, 1.4, 1, 0.15],
    mD: [1.2, 1, 1, 1.3],
    birds: [1.2, 1, 0.7, 0.3],
    rats: [1.3, 1.2, 1, 0.5],
    torpor: [0.1, 0, 0, 0.8],
    pred: [1.3, 1.2, 0.9, 0.9],
    note: 'Cold, snowy winters and warm summers; cats breed spring to early autumn.',
  },
  'Midwest': {
    cold: [0.004, 0, 0.007, 0.016],
    heat: [0.25, 0.85, 0.2, 0],
    rain: [0.1, -0.05, -0.05, 0],
    snow: 1,
    breed: [0.48, 0.3, 0.09, 0.012],
    mB: [1.2, 1.4, 1, 0.12],
    mD: [1.2, 1, 1, 1.4],
    birds: [1.2, 1, 0.7, 0.25],
    rats: [1.3, 1.2, 1, 0.45],
    torpor: [0.15, 0, 0, 0.85],
    pred: [1.3, 1.2, 0.9, 0.9],
    note: 'The coldest, windiest winters and the hottest summers, with heatwaves; cats breed spring to early autumn.',
  },
  'Mid-Atlantic': {
    cold: [0.002, 0, 0.004, 0.008],
    heat: [0.3, 0.8, 0.25, 0],
    rain: [0.08, 0, 0, 0.03],
    snow: 0.35,
    breed: [0.48, 0.36, 0.15, 0.048],
    mB: [1.2, 1.3, 1.1, 0.25],
    mD: [1.1, 1, 1, 1.15],
    birds: [1.2, 1, 0.8, 0.45],
    rats: [1.3, 1.2, 1.05, 0.7],
    torpor: [0, 0, 0, 0.4],
    pred: [1.3, 1.2, 0.9, 0.95],
    note: 'Mild to cold winters with occasional snow, hot humid summers; a longer breeding season.',
  },
  'Mediterranean': {
    cold: [0, 0, 0.001, 0.004],
    heat: [0.35, 0.9, 0.3, 0],
    rain: [0.05, -0.3, 0.05, 0.2],
    snow: 0,
    breed: [0.42, 0.36, 0.24, 0.12],
    mB: [1.3, 1, 1.15, 0.8],
    mD: [1, 1.15, 1, 1],
    birds: [1.2, 0.9, 1, 0.8],
    rats: [1.3, 1.1, 1.1, 1],
    torpor: [0, 0, 0, 0],
    pred: [1.25, 1.15, 1, 1],
    note: 'Mild wet winters with no snow and hot dry summers; cats breed nearly all year with a winter lull.',
  },
  'Pacific Northwest': {
    cold: [0.001, 0, 0.002, 0.005],
    heat: [0.1, 0.4, 0.05, 0],
    rain: [0.12, -0.3, 0.2, 0.3],
    snow: 0.15,
    breed: [0.48, 0.36, 0.15, 0.04],
    mB: [1.2, 1.2, 1.1, 0.4],
    mD: [1.1, 1, 1, 1.1],
    birds: [1.2, 1, 0.9, 0.6],
    rats: [1.3, 1.2, 1.1, 0.8],
    torpor: [0, 0, 0, 0.3],
    pred: [1.3, 1.2, 0.95, 0.95],
    note: 'Mild, long, very wet winters with only the odd snow, and dry, warm summers; mostly evergreen.',
  },
  'Gulf South': {
    cold: [0, 0, 0, 0.002],
    heat: [0.45, 1, 0.4, 0.05],
    rain: [0.1, 0.15, 0, 0.05],
    snow: 0,
    breed: [0.45, 0.38, 0.28, 0.15],
    mB: [1.3, 1, 1.2, 0.9],
    mD: [1, 1.2, 1, 1],
    birds: [1.2, 0.9, 1, 1],
    rats: [1.3, 1.2, 1.2, 1.1],
    torpor: [0, 0, 0, 0],
    pred: [1.25, 1.15, 1, 1],
    note: 'Hot, humid summers with thunderstorms and mild winters; cats breed almost all year.',
  },
  'Desert Southwest': {
    cold: [0, 0, 0, 0.003],
    heat: [0.55, 1.1, 0.5, 0.05],
    rain: [-0.35, -0.2, -0.25, -0.1],
    snow: 0,
    breed: [0.45, 0.28, 0.28, 0.12],
    mB: [1.2, 0.7, 1.1, 0.8],
    mD: [1, 1.4, 1, 1],
    birds: [1.1, 0.7, 1, 1],
    rats: [1.2, 1, 1.1, 1],
    torpor: [0, 0, 0, 0.1],
    pred: [1.2, 1.1, 1, 1],
    note: 'Very hot, dry summers with a short stormy monsoon and cool, dry winters; water is the hard part.',
  },
};
export const CLIMDEF = {
  farm: 'New England',
  suburb: 'Midwest',
  ind: 'Mid-Atlantic',
  city: 'Mediterranean',
};
const climMain = () => {
  if (!LY || !LY.length) return null;
  if (LY[0]._cm !== undefined) return LY[0]._cm;
  const n = {};
  for (const L of LY) n[L.kind] = (n[L.kind] || 0) + 1;
  let best = null;
  for (const k in n) if (!best || n[k] > n[best]) best = k;
  LY[0]._cm = best;
  return best;
};
const climNameNow = () =>
  P.climate && P.climate !== 'Match landscape'
    ? P.climate
    : CLIMDEF[LANDS[P.land]] || CLIMDEF[climMain()] || 'New England';
// climName() and climateProfile() are called thousands of times a tick, so they keep
// their last answer and work it out again only when something it depends on
// has changed: the climate and landscape settings, or the map (LY, a new
// array for each map, and its length). The answer is always the same as
// working it out afresh (NOTES.md, 2026-12-21).
const climMemo = {
  climate: undefined,
  land: undefined,
  layout: undefined,
  tiles: -1,
  name: undefined,
  profile: undefined,
};
const climMemoNow = () => {
  const m = climMemo,
    tiles = LY ? LY.length : -1;
  if (m.climate !== P.climate || m.land !== P.land || m.layout !== LY || m.tiles !== tiles) {
    m.climate = P.climate;
    m.land = P.land;
    m.layout = LY;
    m.tiles = tiles;
    m.name = climNameNow();
    m.profile = CLIMS[m.name] || CLIMS['New England'];
  }
  return m;
};
export const climName = () => climMemoNow().name;
export const climateProfile = () => climMemoNow().profile;
export const coldNow = () => seasonValue(climateProfile().cold, 0);
// summer heat: zero at night and in winter, peaking mid-afternoon, strongest in summer; heatwaves push it higher, cloud and rain pull it down
export const heatNow = () => {
  if (!P.heat || !S || !P.seasons) return 0;
  const base = climateProfile().heat[seas()];
  if (!base) return 0;
  const ph = (S.tick % DAY) / DAY;
  if (ph < 0.05 || ph > 0.65) return 0;
  return clamp(
    base * Math.sin((Math.PI * (ph - 0.05)) / 0.6) * (1 - 0.7 * wetNow()) * (S.hw > 0 ? 1.5 : 1),
    0,
    1,
  );
};
export const RAT_CAPACITY = { farm: 20, suburb: 8, ind: 30, city: 45 };
export const inCrop = (x, y) => gridAt(MM, x, y) === 2 && !inRoad(x, y);
export const inPile = (x, y) => {
  const u = localX(x),
    v = localY(y);
  return patchAt(x, y).piles.some(p => Math.hypot(p[0] - u, p[1] - v) < p[2]);
};
export const drinkGridIndex = (x, y) =>
  clamp((y / 50) | 0, 0, DGH - 1) * DGW + clamp((x / 50) | 0, 0, DGW - 1);
export function distToSegment(px, py, a, b) {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    t = clamp(((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(px - a[0] - t * dx, py - a[1] - t * dy);
}
export const inHedge = (x, y) => {
  const L = patchAt(x, y),
    u = localX(x),
    v = localY(y);
  for (const h of L.hedges)
    for (let i = 1; i < h.length; i++) if (distToSegment(u, v, h[i - 1], h[i]) < 10) return true;
  for (const h of L.walls)
    for (let i = 1; i < h.length; i++) if (distToSegment(u, v, h[i - 1], h[i]) < 7) return true;
  return false;
};
// coyotes keep to wild ground (woods, meadows, fields, open ground away from buildings) and cross yards and streets quickly
export const nearBuilt = (x, y, R) => {
  const L = patchAt(x, y),
    u = localX(x),
    v = localY(y);
  if (L.house && Math.hypot(u - L.house[0], v - L.house[1]) < R + 60) return true;
  for (const s of L.sheds)
    if (u > s.x - R && u < s.x + s.w + R && v > s.y - R && v < s.y + s.h + R) return true;
  for (const b of L.blocks || [])
    if (u > b.x - R && u < b.x + b.w + R && v > b.y - R && v < b.y + b.h + R) return true;
  return false;
};
export const wildGround = (x, y) =>
  !inRoad(x, y) &&
  !water(x, y) &&
  (inWoods(x, y) || inMeadow(x, y) || inCrop(x, y) || !nearBuilt(x, y, 90));
export const coyoteWaypoint = k => {
  let x, y;
  for (let i = 0; i < 14; i++) {
    x = k.ox + rnd(150, 950);
    y = k.oy + rnd(60, k.fb);
    if (wildGround(x, y)) break;
  }
  k.wx = x;
  k.wy = y;
};
export const inShed = (x, y) => {
  const u = localX(x),
    v = localY(y);
  return patchAt(x, y).sheds.some(s => u > s.x && u < s.x + s.w && v > s.y && v < s.y + s.h);
};
export const atTree = (x, y) => {
  const u = localX(x),
    v = localY(y);
  return patchAt(x, y).trees.some(t => Math.abs(t[0] - u) < 9 && Math.abs(t[1] - v) < 9);
};
export const safeSpot = c => {
  if (c.inTrap) return true;
  if (c.t == null) return inShed(c.x, c.y) || atTree(c.x, c.y);
  envOf(c);
  return c._sh || c._tr || (c._pe && c.age >= WEAN_A);
};
export function refuge(c, maxd) {
  const ti = tileOf(c.x, c.y),
    [ox, oy] = tileOrigin(ti),
    L = LY[ti];
  let best = null,
    bd = maxd;
  if (c.age >= WEAN_A) {
    const p = perchNear(c.x, c.y, maxd);
    if (p) {
      bd = Math.hypot(p.x - c.x, p.y - c.y);
      best = [p.x, p.y];
    }
  }
  for (const t of L.trees) {
    const d = Math.hypot(ox + t[0] - c.x, oy + t[1] - c.y);
    if (d < bd) {
      bd = d;
      best = [ox + t[0], oy + t[1]];
    }
  }
  for (const s of L.sheds) {
    const x = ox + s.x + s.w / 2,
      y = oy + s.y + s.h / 2,
      d = Math.hypot(x - c.x, y - c.y);
    if (d < bd) {
      bd = d;
      best = [x, y];
    }
  }
  return best;
}
export const SEAS = ['Spring', 'Summer', 'Autumn', 'Winter'];
const seasNow = () =>
  P.seasons && S
    ? (Math.floor(S.tick / (P.slen * DAY)) + Math.max(0, SEAS.indexOf(P.season0))) % 4
    : -1;
// seas() keeps its last answer the same way, until the tick, the colony or a
// season setting changes (NOTES.md, 2026-12-21)
const seasMemo = {
  state: undefined,
  tick: undefined,
  on: undefined,
  slen: undefined,
  first: undefined,
  season: -1,
};
export const seas = () => {
  const m = seasMemo,
    tick = S ? S.tick : undefined;
  if (
    m.state !== S ||
    m.tick !== tick ||
    m.on !== P.seasons ||
    m.slen !== P.slen ||
    m.first !== P.season0
  ) {
    m.state = S;
    m.tick = tick;
    m.on = P.seasons;
    m.slen = P.slen;
    m.first = P.season0;
    m.season = seasNow();
  }
  return m.season;
};
export const seasonValue = (a, none) => {
  const i = seas();
  return i < 0 ? none : a[i];
};
// where we are in the year, smoothly: 0 = the spring equinox, .25 = midsummer's day, .5 = the autumn equinox, .75 = midwinter's day
export const yearPhase = () => {
  if (!P.seasons || !S) return -1;
  return ((S.tick / (P.slen * DAY) + Math.max(0, SEAS.indexOf(P.season0))) / 4) % 1;
};
// each climate's latitude sets how long the days are through the year (sunrise to sunset, plus an hour of twilight)
const CLIMATE_LATITUDE = {
  'New England': 42.4,
  'Midwest': 41.9,
  'Mid-Atlantic': 39.9,
  'Mediterranean': 38,
  'Pacific Northwest': 47.6,
  'Gulf South': 29.9,
  'Desert Southwest': 33.4,
};
const dayLenH = yp => {
  const lat = ((CLIMATE_LATITUDE[climName()] || 42) * Math.PI) / 180,
    dec = ((23.44 * Math.PI) / 180) * Math.sin(2 * Math.PI * yp);
  return (24 / Math.PI) * Math.acos(clamp(-Math.tan(lat) * Math.tan(dec), -1, 1)) + 1;
};
export const nightStart = () => {
  if (!S) return 0.62;
  if (S._nsT === S.tick) return S._ns;
  const yp = yearPhase();
  S._nsT = S.tick;
  return (S._ns = yp < 0 ? 0.62 : 0.97 - clamp(1 - dayLenH(yp) / 24, 0.2, 0.65));
};
export const night = () => {
  const ph = (S.tick % DAY) / DAY;
  return ph > nightStart() && ph < 0.97;
};
export const huntTimeFactor = () => {
  const ph = (S.tick % DAY) / DAY,
    n = nightStart();
  return (ph > n - 0.09 && ph < n + 0.06) || ph > 0.95 || ph < 0.08
    ? 1.6
    : ph > n + 0.06 && ph < 0.95
      ? 1.15
      : Math.abs(ph - n / 2) < 0.115
        ? 0.65
        : 1;
};
export const trafficNow = () => {
  const ph = (S.tick % DAY) / DAY;
  return ph > 0.62 && ph < 0.97
    ? 0.15
    : (ph > 0.08 && ph < 0.2) || (ph > 0.45 && ph < 0.57)
      ? 1.7
      : 1;
};
export const dayNumber = () => Math.floor(S.tick / DAY) + 1;
export function fieldSpot(ti, rg = SR, meadowOk = false) {
  const [ox, oy] = tileOrigin(ti);
  for (let i = 0; i < 60; i++) {
    const x = ox + 20 + rg() * 960,
      y = oy + 20 + rg() * 610;
    if (!water(x, y) && !roadNear(x, y, RW / 2 + 6) && (meadowOk || i > 40 || !inMeadow(x, y)))
      return [x, y];
  }
  return [ox + 500, oy + 325];
}
