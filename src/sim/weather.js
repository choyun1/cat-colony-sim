//# Weather spells, the climates, seasonal heat, coyote ground, the year clock
//# and day length.
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

// @ts-check
import { RW, DAY, P, SR, rnd, clamp, TICK_SCALE, clockTicks } from './constants.js';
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

// Weather comes in spells: a dry spell (clear or overcast), then a wet spell (drizzle, rain, or storm), then dry again.
// Each spell's length is random (exponential), with a mean set by the Wetness slider and the season.
// Default climate: wet spells average about half a day, dry spells about two days.
// Tick counts here are ticks of a 600-tick day (clockTicks).
// The sky (S.wxs, an index into WEATHER_NAMES) changes every 60 ticks:
// - a wet spell's peak is set when it starts: storm with chance
//   0.1 + 0.35 x wetness, else rain 55% of the time, else drizzle. It is
//   drizzle for its first and last 90 ticks; in between, each change has
//   a 20% chance to ease to the peak or one step below, else it goes (or
//   stays) at the peak (from a dry sky always, otherwise 30%);
// - a dry spell is overcast for its first 60 ticks and its last quarter
//   day; in between, overcast stays overcast 90% of the time, and clear
//   clouds over with chance 0.15 + 0.3 x wetness.
// Wetness is the slider plus the season's tilt for the climate, 0 to 1.
// A spell lasts at least 90 ticks; its mean length is
// (0.25 + 0.75 x wetness) days when wet and (3 - 2.6 x wetness) days
// when dry.
export function weatherStep() {
  const wetness = clamp(P.rain + seasonValue(climateProfile().rain, 0), 0, 1);
  if (!S.sp || --S.sp.left <= 0) {
    const wet = S.sp ? !S.sp.wet : false,
      mean = DAY * (wet ? 0.25 + 0.75 * wetness : 3 - 2.6 * wetness);
    const length = Math.max(clockTicks(90), Math.round(-Math.log(1 - SR()) * mean)); // exponential draw
    S.sp = {
      wet,
      left: length,
      len: length,
      pk: wet ? (SR() < 0.1 + 0.35 * wetness ? 4 : SR() < 0.55 ? 3 : 2) : 0,
    };
  }
  if (S.tick % clockTicks(60)) return;
  const spell = S.sp,
    elapsed = spell.len - spell.left;
  if (spell.wet) {
    if (elapsed < clockTicks(90) || spell.left < clockTicks(90))
      S.wxs = 2; // starts and ends as drizzle
    else if (SR() < 0.2)
      S.wxs = clamp(spell.pk + (SR() < 0.5 ? -1 : 0), 2, 4); // eases off now and then
    else if (S.wxs < 2 || SR() < 0.3) S.wxs = spell.pk;
  } else
    S.wxs =
      spell.left < DAY * 0.25 || elapsed < clockTicks(60)
        ? 1
        : S.wxs === 1 && SR() < 0.9
          ? 1
          : SR() < 0.15 + 0.3 * wetness
            ? 1
            : 0; // clouds build before rain
}
// names of the skies, and how wet each makes things (0 dry to 1 soaked)
export const WEATHER_NAMES = ['Clear', 'Overcast', 'Drizzle', 'Rain', 'Storm'],
  WEATHER_WETNESS = [0, 0, 0.3, 0.65, 1];
// how wet it is now, 0 to 1 (0 with weather off); S.wet eases toward the
// sky's wetness
export const wetNow = () => (P.wx && S ? S.wet : 0);
// climate: one per map (a region), with a default per landscape. Each profile sets the seasonal values the rest of the model reads.
// cold: extra energy cats burn from cold, per tick of a 600-tick day; heat: how hot afternoons get; rain: tilt toward wet (+) or dry (-);
// snow: 1 = snows when wet in winter, a fraction = only some winter storms are snow, 0 = never; breed: chance of a queen coming into heat;
// mB/mD: mouse births and deaths; birds and rats: how many come and breed; torpor: how much raccoons and skunks hole up (used by wildlife);
// pred: how hard foxes, coyotes, and raptors hunt (higher while feeding young)
/** @type {Record<string, Climate>} */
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
    note: 'Winters are cold and snowy, and summers are warm. Cats breed from spring to early autumn.',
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
    note: 'Winters are cold and windy, and summers are hot, with heatwaves. Cats breed from spring to early autumn.',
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
    note: 'Winters are mild to cold with occasional snow, and summers are hot and humid. The breeding season is longer than farther north.',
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
    note: 'Winters are mild and wet with no snow, and summers are hot and dry. Cats breed nearly all year, with a winter lull.',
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
    note: 'Winters are long, mild, and very wet with only the odd snow, and summers are dry and warm. Most trees are evergreen.',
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
    note: 'Summers are hot and humid with thunderstorms, and winters are mild. Cats breed almost all year.',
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
    note: 'Summers are very hot and dry with a short, stormy monsoon, and winters are cool and dry. Water is scarce.',
  },
};
/** @type {Record<string, string>} */
export const CLIMDEF = {
  farm: 'New England',
  suburb: 'Midwest',
  ind: 'Mid-Atlantic',
  city: 'Mediterranean',
};
// the most common kind of patch on the map (stored on the first patch);
// a tie goes to the kind counted first
const climMain = () => {
  if (!LY || !LY.length) return null;
  if (LY[0]._cm !== undefined) return LY[0]._cm;
  /** @type {Record<string, number>} */
  const countByKind = {};
  for (const layout of LY) countByKind[layout.kind] = (countByKind[layout.kind] || 0) + 1;
  let best = null;
  for (const kind in countByKind) if (!best || countByKind[kind] > countByKind[best]) best = kind;
  LY[0]._cm = /** @type {LandKind | null} */ (best);
  return best;
};
// the climate setting, or for "Match landscape" the default for the
// landscape (for a mixed landscape, for its most common kind of patch)
const climNameNow = () =>
  P.climate && P.climate !== 'Match landscape'
    ? P.climate
    : CLIMDEF[LANDS[P.land]] || CLIMDEF[/** @type {string} */ (climMain())] || 'New England';
// climName() and climateProfile() are called thousands of times a tick, so they keep
// their last answer and work it out again only when something it depends on
// has changed: the climate and landscape settings, or the map (LY, a new
// array for each map, and its length). The answer is always the same as
// working it out afresh (NOTES.md, 2026-12-21).
/** @type {{ climate?: string, land?: string, layout?: Layout[], tiles: number, name: string, profile: Climate }} */
const climMemo = {
  climate: undefined,
  land: undefined,
  layout: undefined,
  tiles: -1,
  name: /** @type {any} */ (undefined),
  profile: /** @type {any} */ (undefined),
};
const climMemoNow = () => {
  const memo = climMemo,
    tiles = LY ? LY.length : -1;
  if (
    memo.climate !== P.climate ||
    memo.land !== P.land ||
    memo.layout !== LY ||
    memo.tiles !== tiles
  ) {
    memo.climate = P.climate;
    memo.land = P.land;
    memo.layout = LY;
    memo.tiles = tiles;
    memo.name = climNameNow();
    memo.profile = CLIMS[memo.name] || CLIMS['New England'];
  }
  return memo;
};
/** @returns {string} */
export const climName = () => climMemoNow().name;
export const climateProfile = () => climMemoNow().profile;
// extra energy a cat burns per tick from cold, this season
export const coldNow = () => seasonValue(climateProfile().cold, 0) * TICK_SCALE;
// summer heat: zero at night and in winter, peaking mid-afternoon, strongest in summer; heatwaves push it higher, cloud and rain pull it down.
// 0 to 1: the season's heat for the climate times a sine hump that rises
// from 5% of the day, peaks at 35% and is back to zero at 65%; down to
// x0.3 in a storm (1 - 0.7 x wetness); x1.5 in a heatwave.
export const heatNow = () => {
  if (!P.heat || !S || !P.seasons) return 0;
  const base = climateProfile().heat[seas()];
  if (!base) return 0;
  const dayShare = (S.tick % DAY) / DAY;
  if (dayShare < 0.05 || dayShare > 0.65) return 0;
  return clamp(
    base *
      Math.sin((Math.PI * (dayShare - 0.05)) / 0.6) *
      (1 - 0.7 * wetNow()) *
      (S.hw > 0 ? 1.5 : 1),
    0,
    1,
  );
};
// most rats a patch of each kind can hold
/** @type {Record<string, number>} */
export const RAT_CAPACITY = { farm: 20, suburb: 8, ind: 30, city: 45 };
// in a crop field (meadow-grid cells marked 2, the crop; not on a road)
/**
 * @param {number} x
 * @param {number} y
 */
export const inCrop = (x, y) => gridAt(MM, x, y) === 2 && !inRoad(x, y);
// inside one of the patch's piles (each pile is [x, y, radius])
/**
 * @param {number} x
 * @param {number} y
 */
export const inPile = (x, y) => {
  const patchX = localX(x),
    patchY = localY(y);
  return patchAt(x, y).piles.some(pile => Math.hypot(pile[0] - patchX, pile[1] - patchY) < pile[2]);
};
// index of the 50 px cell of the danger grid (DG) that holds (x, y)
/**
 * @param {number} x
 * @param {number} y
 */
export const dangerGridIndex = (x, y) =>
  clamp((y / 50) | 0, 0, DGH - 1) * DGW + clamp((x / 50) | 0, 0, DGW - 1);
// Distance from point (px, py) to the segment a-b. t is how far along a-b
// the nearest point lies (0 at a, 1 at b), found by projecting the point
// onto the line and clamping to the segment.
/**
 * @param {number} px
 * @param {number} py
 * @param {Point} a
 * @param {Point} b
 */
export function distToSegment(px, py, a, b) {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    t = clamp(((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(px - a[0] - t * dx, py - a[1] - t * dy);
}
// within 10 px of a hedgerow or 7 px of a fence or wall
/**
 * @param {number} x
 * @param {number} y
 */
export const inHedge = (x, y) => {
  const layout = patchAt(x, y),
    patchX = localX(x),
    patchY = localY(y);
  for (const hedge of layout.hedges)
    for (let i = 1; i < hedge.length; i++)
      if (distToSegment(patchX, patchY, hedge[i - 1], hedge[i]) < 10) return true;
  for (const wall of layout.walls)
    for (let i = 1; i < wall.length; i++)
      if (distToSegment(patchX, patchY, wall[i - 1], wall[i]) < 7) return true;
  return false;
};
// coyotes keep to wild ground (woods, meadows, fields, open ground away from buildings) and cross yards and streets quickly.
// nearBuilt: within `margin` px of a shed or city building, or within
// margin + 60 px of the house's center.
/**
 * @param {number} x
 * @param {number} y
 * @param {number} margin
 */
export const nearBuilt = (x, y, margin) => {
  const layout = patchAt(x, y),
    patchX = localX(x),
    patchY = localY(y);
  if (layout.house && Math.hypot(patchX - layout.house[0], patchY - layout.house[1]) < margin + 60)
    return true;
  for (const shed of layout.sheds)
    if (
      patchX > shed.x - margin &&
      patchX < shed.x + shed.w + margin &&
      patchY > shed.y - margin &&
      patchY < shed.y + shed.h + margin
    )
      return true;
  for (const block of layout.blocks || [])
    if (
      patchX > block.x - margin &&
      patchX < block.x + block.w + margin &&
      patchY > block.y - margin &&
      patchY < block.y + block.h + margin
    )
      return true;
  return false;
};
// wild ground: off roads and water, and in woods, meadow, or crop, or
// more than 90 px from buildings
/**
 * @param {number} x
 * @param {number} y
 */
export const wildGround = (x, y) =>
  !inRoad(x, y) &&
  !water(x, y) &&
  (inWoods(x, y) || inMeadow(x, y) || inCrop(x, y) || !nearBuilt(x, y, 90));
// Picks a coyote's next waypoint on its patch: x 150 to 950 px across,
// y from 60 px down to its limit (fb). Up to 14 tries to land on wild
// ground; after that the last try is kept.
/** @param {WildAnimal} coyote */
export const coyoteWaypoint = coyote => {
  let x, y;
  for (let attempt = 0; attempt < 14; attempt++) {
    x = coyote.ox + rnd(150, 950);
    y = coyote.oy + rnd(60, coyote.fb);
    if (wildGround(x, y)) break;
  }
  coyote.wx = x;
  coyote.wy = y;
};
// inside a shed
/**
 * @param {number} x
 * @param {number} y
 */
export const inShed = (x, y) => {
  const patchX = localX(x),
    patchY = localY(y);
  return patchAt(x, y).sheds.some(
    shed =>
      patchX > shed.x && patchX < shed.x + shed.w && patchY > shed.y && patchY < shed.y + shed.h,
  );
};
// within 9 px (each way) of a tree trunk
/**
 * @param {number} x
 * @param {number} y
 */
export const atTree = (x, y) => {
  const patchX = localX(x),
    patchY = localY(y);
  return patchAt(x, y).trees.some(
    tree => Math.abs(tree[0] - patchX) < 9 && Math.abs(tree[1] - patchY) < 9,
  );
};
// Safe from a predator: in a trap; or, for an animal with no cat type,
// in a shed or at a tree; or, for a cat, in a shed, up a tree, or (once
// weaned) on a perch.
/** @param {Cat | WildAnimal} animal */
export const safeSpot = animal => {
  if (animal.inTrap) return true;
  if (animal.t == null) return inShed(animal.x, animal.y) || atTree(animal.x, animal.y);
  envOf(/** @type {Cat} */ (animal));
  return animal._sh || animal._tr || (animal._pe && animal.age >= WEAN_A);
};
// The nearest place to escape to on the cat's patch, closer than
// maxDist px: a perch (weaned cats only), a tree, or the middle of a
// shed. Returns [x, y], or null.
/**
 * @param {Cat} cat
 * @param {number} maxDist
 * @param {boolean} [perches] whether a perch will do
 * @returns {Point | null}
 */
export function refuge(cat, maxDist, perches = true) {
  const tileIndex = tileOf(cat.x, cat.y),
    [originX, originY] = tileOrigin(tileIndex),
    layout = LY[tileIndex];
  /** @type {Point | null} */
  let best = null,
    bestDist = maxDist;
  if (perches && cat.age >= WEAN_A) {
    const perch = perchNear(cat.x, cat.y, maxDist);
    if (perch) {
      bestDist = Math.hypot(perch.x - cat.x, perch.y - cat.y);
      best = [perch.x, perch.y];
    }
  }
  for (const tree of layout.trees) {
    const dist = Math.hypot(originX + tree[0] - cat.x, originY + tree[1] - cat.y);
    if (dist < bestDist) {
      bestDist = dist;
      best = [originX + tree[0], originY + tree[1]];
    }
  }
  for (const shed of layout.sheds) {
    const x = originX + shed.x + shed.w / 2,
      y = originY + shed.y + shed.h / 2,
      dist = Math.hypot(x - cat.x, y - cat.y);
    if (dist < bestDist) {
      bestDist = dist;
      best = [x, y];
    }
  }
  return best;
}
export const SEAS = ['Spring', 'Summer', 'Autumn', 'Winter'];
// the season now, 0 to 3 in SEAS's order, counted from the starting
// season, each P.slen days long; -1 with seasons off
const seasNow = () =>
  P.seasons && S
    ? (Math.floor(S.tick / (P.slen * DAY)) + Math.max(0, SEAS.indexOf(P.season0))) % 4
    : -1;
// seas() keeps its last answer the same way, until the tick, the colony, or a
// season setting changes (NOTES.md, 2026-12-21)
/** @type {{ state?: State, tick?: number, on?: boolean, slen?: number, first?: string, season: number }} */
const seasMemo = {
  state: undefined,
  tick: undefined,
  on: undefined,
  slen: undefined,
  first: undefined,
  season: -1,
};
export const seas = () => {
  const memo = seasMemo,
    tick = S ? S.tick : undefined;
  if (
    memo.state !== S ||
    memo.tick !== tick ||
    memo.on !== P.seasons ||
    memo.slen !== P.slen ||
    memo.first !== P.season0
  ) {
    memo.state = S;
    memo.tick = tick;
    memo.on = P.seasons;
    memo.slen = P.slen;
    memo.first = P.season0;
    memo.season = seasNow();
  }
  return memo.season;
};
// this season's entry of a four-season list, or `none` with seasons off
/**
 * @param {number[]} bySeason
 * @param {number} none
 */
export const seasonValue = (bySeason, none) => {
  const season = seas();
  return season < 0 ? none : bySeason[season];
};
// where we are in the year, smoothly: 0 = the spring equinox, .25 = midsummer's day, .5 = the autumn equinox, .75 = midwinter's day
export const yearPhase = () => {
  if (!P.seasons || !S) return -1;
  return ((S.tick / (P.slen * DAY) + Math.max(0, SEAS.indexOf(P.season0))) / 4) % 1;
};
// each climate's latitude sets how long the days are through the year (sunrise to sunset, plus an hour of twilight)
/** @type {Record<string, number>} */
const CLIMATE_LATITUDE = {
  'New England': 42.4,
  'Midwest': 41.9,
  'Mid-Atlantic': 39.9,
  'Mediterranean': 38,
  'Pacific Northwest': 47.6,
  'Gulf South': 29.9,
  'Desert Southwest': 33.4,
};
// Hours of daylight at this point in the year (yearShare from yearPhase),
// by the standard sunrise equation: the sun's declination swings
// +-23.44 degrees over the year, and daylight is
// (24 / pi) x acos(-tan(latitude) x tan(declination)) hours; plus 1 hour
// of twilight. At 42.4 degrees north (New England) that is about 9.9 hours
// at midwinter and 16.1 at midsummer.
/** @param {number} yearShare */
const dayLenH = yearShare => {
  const latitude = ((CLIMATE_LATITUDE[climName()] || 42) * Math.PI) / 180,
    declination = ((23.44 * Math.PI) / 180) * Math.sin(2 * Math.PI * yearShare);
  return (24 / Math.PI) * Math.acos(clamp(-Math.tan(latitude) * Math.tan(declination), -1, 1)) + 1;
};
// When night starts, as a share of the day. Night always ends at 0.97 of
// the day, so it starts its length earlier: 1 - daylight/24, kept
// between 0.2 and 0.65 of a day. Without seasons night starts at 0.62.
// Worked out once per tick.
export const nightStart = () => {
  if (!S) return 0.62;
  if (S._nsT === S.tick) return S._ns;
  const yearShare = yearPhase();
  S._nsT = S.tick;
  return (S._ns = yearShare < 0 ? 0.62 : 0.97 - clamp(1 - dayLenH(yearShare) / 24, 0.2, 0.65));
};
export const night = () => {
  const dayShare = (S.tick % DAY) / DAY;
  return dayShare > nightStart() && dayShare < 0.97;
};
// How keen cats are to hunt at this time of day: x1.6 at dusk (from 0.09
// of a day before night until 0.06 after) and dawn (after 0.95 or before
// 0.08), x1.15 through the rest of the night, x0.65 around midday
// (within 0.115 of a day of the middle of daylight), x1 otherwise.
export const huntTimeFactor = () => {
  const dayShare = (S.tick % DAY) / DAY,
    nightAt = nightStart();
  return (dayShare > nightAt - 0.09 && dayShare < nightAt + 0.06) ||
    dayShare > 0.95 ||
    dayShare < 0.08
    ? 1.6
    : dayShare > nightAt + 0.06 && dayShare < 0.95
      ? 1.15
      : Math.abs(dayShare - nightAt / 2) < 0.115
        ? 0.65
        : 1;
};
// Road traffic now: x0.15 at night (0.62 to 0.97 of the day), x1.7 in
// the two rush hours (0.08 to 0.2 and 0.45 to 0.57), x1 otherwise.
export const trafficNow = () => {
  const dayShare = (S.tick % DAY) / DAY;
  return dayShare > 0.62 && dayShare < 0.97
    ? 0.15
    : (dayShare > 0.08 && dayShare < 0.2) || (dayShare > 0.45 && dayShare < 0.57)
      ? 1.7
      : 1;
};
// day 1, 2, 3...
export const dayNumber = () => Math.floor(S.tick / DAY) + 1;
// A random open spot on a patch: at least 20 px in from the edges, not
// in water, and not within half a road's width plus 6 px of a road. The
// first 41 tries also avoid meadow unless meadowOk. After 60 tries, the
// patch's middle. `random` is the random stream to draw from.
/**
 * @param {number} tileIndex
 * @param {() => number} [random]
 * @param {boolean} [meadowOk]
 * @returns {Point}
 */
export function fieldSpot(tileIndex, random = SR, meadowOk = false) {
  const [originX, originY] = tileOrigin(tileIndex);
  for (let attempt = 0; attempt < 60; attempt++) {
    const x = originX + 20 + random() * 960,
      y = originY + 20 + random() * 610;
    if (
      !water(x, y) &&
      !roadNear(x, y, RW / 2 + 6) &&
      (meadowOk || attempt > 40 || !inMeadow(x, y))
    )
      return [x, y];
  }
  return [originX + 500, originY + 325];
}
