//# Map overlay counts and the per-day records (record, recordArchive).
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

// @ts-check
import { TY, DAY, P, clamp, clockTicks } from './constants.js';
import { S } from './shared-state.js';
import { W, H } from './map/tiles.js';
import { SEAS, seas, dayNumber } from './weather.js';
import { ADULT } from './disease-and-life-cycle.js';
import { archiveAdd } from './archive.js';
import { averageStress, STRESSED } from './stress.js';

// ---------- map overlays: where cats eat, sleep, live, and die, on a 20 px grid for the whole run ----------
export let /** @type {OverlayGrids | null} */ overlayGrids = null,
  ovMode = '',
  ovCause = '',
  /** @type {HTMLCanvasElement | null} */ overlayCanvas = null,
  overlayStamp = -1,
  /** @type {number | null} */ familyCatId = null,
  familyShownT = -1e9,
  /** @type {any[]} */ lastRows = [];
export const OVERLAY_CELL = 20;
// setters for overlayGrids, ovMode, ovCause, overlayCanvas, overlayStamp,
// familyCatId, familyShownT, lastRows,
// which other files change (a module cannot assign another module's variable)
/** @param {OverlayGrids | null} value */
export function setOverlayGrids(value) {
  overlayGrids = value;
}
/** @param {string} value */
export function setOvMode(value) {
  ovMode = value;
}
/** @param {string} value */
export function setOvCause(value) {
  ovCause = value;
}
/** @param {HTMLCanvasElement | null} value */
export function setOverlayCanvas(value) {
  overlayCanvas = value;
}
/** @param {number} value */
export function setOverlayStamp(value) {
  overlayStamp = value;
}
/** @param {number | null} value */
export function setFamilyCatId(value) {
  familyCatId = value;
}
/** @param {number} value */
export function setFamilyShownT(value) {
  familyShownT = value;
}
/** @param {any[]} value */
export function setLastRows(value) {
  lastRows = value;
}
// Empty overlay grids for the current map, one value per 20 px cell:
// eat (where cats ate), sleep (where they slept), home (one grid per
// personality type, where cats of that type were) and a list of deaths.
/** @returns {OverlayGrids} */
export function newOverlayGrids() {
  const cols = Math.ceil(W / OVERLAY_CELL),
    rows = Math.ceil(H / OVERLAY_CELL);
  return {
    w: cols,
    h: rows,
    eat: new Float32Array(cols * rows),
    sleep: new Float32Array(cols * rows),
    home: TY.map(() => new Float32Array(cols * rows)),
    deaths: [],
  };
}
// Adds amount to the cell under (x, y) of one overlay grid (positions off
// the map count in the nearest edge cell). Does nothing while the
// overlays are off.
/**
 * @param {Float32Array | null} grid
 * @param {number} x
 * @param {number} y
 * @param {number} amount
 */
export function addToOverlay(grid, x, y, amount) {
  if (!overlayGrids || !grid) return;
  const cellIndex =
    clamp((y / OVERLAY_CELL) | 0, 0, overlayGrids.h - 1) * overlayGrids.w +
    clamp((x / OVERLAY_CELL) | 0, 0, overlayGrids.w - 1);
  grid[cellIndex] += amount;
}
// Called from record(). Brings every living cat's archive entry up to
// date and adds it to the sleep and home overlays. Once a day (on a tick
// that is a whole day) it also adds a row to S.daily, the daily table
// that the CSV export writes out.
function recordArchive() {
  for (const cat of S.cats) {
    const entry = archiveAdd(cat);
    entry.neut = !!cat.neut;
    if (cat.nick) entry.nick = cat.nick;
    if (cat.mc && !entry.name) entry.name = cat.mc.name;
    entry.age = cat.age;
    if (overlayGrids) {
      if (cat.sleep) addToOverlay(overlayGrids.sleep, cat.x, cat.y, 1);
      addToOverlay(overlayGrids.home[cat.t], cat.x, cat.y, 1);
    }
  }
  if (S.tick % DAY === 0) {
    const cats = S.cats,
      adults = cats.filter(cat => cat.age >= ADULT),
      catsPerLine = /** @type {Record<number, number>} */ ({}),
      daysPerYear = 4 * P.slen,
      daysDone = dayNumber() - 1; // days before today, counting from 0
    for (const cat of cats) catsPerLine[cat.line] = (catsPerLine[cat.line] || 0) + 1;
    const catsPerType = TY.map(() => 0);
    for (const cat of cats) catsPerType[cat.t]++;
    (S.daily = S.daily || []).push({
      day: daysDone + 1,
      year: Math.floor(daysDone / daysPerYear) + 1,
      day_of_year: (daysDone % daysPerYear) + 1,
      season: seas() >= 0 ? SEAS[seas()] : '',
      cats: cats.length,
      adults: adults.length,
      kittens: cats.length - adults.length,
      toms: adults.filter(cat => !cat.fem).length,
      queens: adults.filter(cat => cat.fem).length,
      neutered: adults.filter(cat => cat.neut).length,
      ...Object.fromEntries(TY.map((type, i) => [type.k.toLowerCase(), catsPerType[i]])),
      mice: S.mice || 0,
      rats: S.rats || 0,
      rabbits: S.rabbits || 0,
      felv: cats.filter(cat => cat.felv).length,
      fiv: cats.filter(cat => cat.fiv).length,
      cat_flu: cats.filter(cat => cat.uri > 0).length,
      starving: cats.filter(cat => cat.bc < 1 && cat.E < 5).length, // out of energy and living off reserves
      thirsty: cats.filter(cat => cat.hyd != null && cat.hyd < 0.2).length,
      body_condition: cats.length
        ? +(cats.reduce((sum, cat) => sum + (cat.bc ?? 1), 0) / cats.length).toFixed(3)
        : '',
      stress: +(averageStress(cats) ?? 0).toFixed(1), // average, weaned cats
      stressed: cats.filter(cat => cat.stress.level >= STRESSED).length,
      // running totals since the start
      births_total: S.births,
      deaths_total: Object.values(S.deaths).reduce((sum, count) => sum + (count || 0), 0),
      adopted_total: S.adopted.reduce((sum, count) => sum + count, 0),
      mice_killed_total: S.kills ? S.kills.mouse : 0,
      rats_killed_total: S.kills ? S.kills.rat : 0,
      rabbits_killed_total: S.kills ? S.kills.rabbit : 0,
      birds_killed_total: S.kills ? S.kills.bird : 0,
      rain: S.wet > 0.2 ? 'yes' : 'no',
      heatwave: S.hw > 0 ? 'yes' : 'no',
      caretakers_away: (S.carers || []).filter(
        carer => /** @type {number} */ (carer.away) >= dayNumber() && !carer.vacant,
      ).length,
      houses_empty: (S.carers || []).filter(carer => carer.vacant).length,
      lines: catsPerLine,
    });
  }
}
export const RECORD_EVERY = clockTicks(120);
// Takes the colony's measurements; step calls it every
// RECORD_EVERY ticks (5 times a day).
// The history lists for the charts keep at most 400 points: when one gets
// longer, every second point is dropped, so the chart always spans the
// whole run at half the resolution.
export function record() {
  // adult-ticks and intact-queen-ticks: the denominators for rates per
  // adult-year (RECORD_EVERY ticks per call)
  S.adT += S.cats.filter(cat => cat.age >= ADULT).length * RECORD_EVERY;
  S.queenT += S.cats.filter(cat => cat.fem && !cat.neut && cat.age >= ADULT).length * RECORD_EVERY;
  const catsPerType = TY.map(() => 0);
  for (const cat of S.cats) catsPerType[cat.t]++;
  // count living mice, rats, and rabbits (birds are not counted), and the mice's
  // average fear
  let mice = 0,
    rats = 0,
    rabbits = 0,
    fearSum = 0;
  for (const prey of S.prey) {
    if (prey.bird || prey.gone) continue;
    if (prey.rat) {
      rats++;
      continue;
    }
    if (prey.rabbit) {
      rabbits++;
      continue;
    }
    mice++;
    fearSum += prey.fear || 0;
  }
  S.mice = mice;
  S.rats = rats;
  S.rabbits = rabbits;
  S.mfear = mice ? fearSum / mice : null;
  // average traits of the adults: tameness, escalation, caution, playfulness
  {
    const adults = S.cats.filter(cat => cat.age >= ADULT),
      adultMean = (/** @type {keyof Traits} */ trait) =>
        adults.length ? adults.reduce((sum, cat) => sum + cat.tr[trait], 0) / adults.length : null;
    S.thist.push([
      adultMean('tame'),
      adultMean('esc'),
      adultMean('cau'),
      adultMean('play'),
      S.tick / DAY + 1, // the day, for the chart
    ]);
    if (S.thist.length > 400) S.thist = S.thist.filter((_, i) => i % 2 === 0);
  }
  // share of adults neutered, and the number of cats
  {
    const adults = S.cats.filter(cat => cat.age >= ADULT);
    S.nhist.push([
      adults.length ? adults.filter(cat => cat.neut).length / adults.length : 0,
      S.cats.length,
    ]);
    if (S.nhist.length > 400) S.nhist = S.nhist.filter((_, i) => i % 2 === 0);
  }
  S.mhist.push(mice);
  if (S.mhist.length > 400) S.mhist = S.mhist.filter((_, i) => i % 2 === 0);
  S.hist.push(catsPerType);
  if (S.hist.length > 400) S.hist = S.hist.filter((_, i) => i % 2 === 0);
  recordArchive();
  // once a day: the share of the prizes contested that day that was lost
  // to the cost of fighting (contests.js adds to S.win), kept for 200 days
  if (S.tick % DAY === 0 && S.tick) {
    S.lastLost = S.win.prize ? S.win.lost / S.win.prize : 0;
    S.lostHist.push(S.lastLost);
    if (S.lostHist.length > 200) S.lostHist.shift();
    S.win = { prize: 0, lost: 0 };
  }
}
