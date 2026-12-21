//# Map overlay counts and the per-day records (record, recordArchive).
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

import { TY, DAY, P, clamp } from './constants.js';
import { S } from './shared-state.js';
import { W, H } from './map/tiles.js';
import { SEAS, seas, dayNumber } from './weather.js';
import { ADULT } from './disease-and-life-cycle.js';
import { archiveAdd } from './archive.js';

// ---------- map overlays: where cats eat, sleep, live and die, on a 20 px grid for the whole run ----------
export let overlayGrids = null,
  ovMode = '',
  ovCause = '',
  overlayCanvas = null,
  overlayStamp = -1,
  familyCatId = null,
  familyShownT = -1e9,
  lastRows = [];
export const OVERLAY_CELL = 20;
// setters for overlayGrids, ovMode, ovCause, overlayCanvas, overlayStamp,
// familyCatId, familyShownT, lastRows,
// which other files change (a module cannot assign another module's variable)
export function setOverlayGrids(value) {
  overlayGrids = value;
}
export function setOvMode(value) {
  ovMode = value;
}
export function setOvCause(value) {
  ovCause = value;
}
export function setOverlayCanvas(value) {
  overlayCanvas = value;
}
export function setOverlayStamp(value) {
  overlayStamp = value;
}
export function setFamilyCatId(value) {
  familyCatId = value;
}
export function setFamilyShownT(value) {
  familyShownT = value;
}
export function setLastRows(value) {
  lastRows = value;
}
export function newOverlayGrids() {
  const w = Math.ceil(W / OVERLAY_CELL),
    h = Math.ceil(H / OVERLAY_CELL);
  return {
    w,
    h,
    eat: new Float32Array(w * h),
    sleep: new Float32Array(w * h),
    home: TY.map(() => new Float32Array(w * h)),
    deaths: [],
  };
}
export function addToOverlay(A, x, y, v) {
  if (!overlayGrids || !A) return;
  const i =
    clamp((y / OVERLAY_CELL) | 0, 0, overlayGrids.h - 1) * overlayGrids.w +
    clamp((x / OVERLAY_CELL) | 0, 0, overlayGrids.w - 1);
  A[i] += v;
}
function recordArchive() {
  for (const c of S.cats) {
    const a = archiveAdd(c);
    a.neut = !!c.neut;
    if (c.nick) a.nick = c.nick;
    if (c.mc && !a.name) a.name = c.mc.name;
    a.age = c.age;
    if (overlayGrids) {
      if (c.sleep) addToOverlay(overlayGrids.sleep, c.x, c.y, 1);
      addToOverlay(overlayGrids.home[c.t], c.x, c.y, 1);
    }
  }
  if (S.tick % DAY === 0) {
    const C = S.cats,
      ad = C.filter(c => c.age >= ADULT),
      lines = {},
      yl = 4 * P.slen,
      d = dayNumber() - 1;
    for (const c of C) lines[c.line] = (lines[c.line] || 0) + 1;
    const tc = TY.map(() => 0);
    for (const c of C) tc[c.t]++;
    (S.daily = S.daily || []).push({
      day: d + 1,
      year: Math.floor(d / yl) + 1,
      day_of_year: (d % yl) + 1,
      season: seas() >= 0 ? SEAS[seas()] : '',
      cats: C.length,
      adults: ad.length,
      kittens: C.length - ad.length,
      toms: ad.filter(c => !c.fem).length,
      queens: ad.filter(c => c.fem).length,
      neutered: ad.filter(c => c.neut).length,
      ...Object.fromEntries(TY.map((t, i) => [t.k.toLowerCase(), tc[i]])),
      mice: S.mice || 0,
      rats: S.rats || 0,
      felv: C.filter(c => c.felv).length,
      fiv: C.filter(c => c.fiv).length,
      cat_flu: C.filter(c => c.uri > 0).length,
      starving: C.filter(c => c.bc < 1 && c.E < 5).length,
      thirsty: C.filter(c => c.hyd != null && c.hyd < 0.2).length,
      body_condition: C.length
        ? +(C.reduce((a, c) => a + (c.bc ?? 1), 0) / C.length).toFixed(3)
        : '',
      births_total: S.births,
      deaths_total: Object.values(S.deaths).reduce((a, b) => a + (b || 0), 0),
      adopted_total: S.adopted.reduce((a, b) => a + b, 0),
      mice_killed_total: S.kills ? S.kills.mouse : 0,
      rats_killed_total: S.kills ? S.kills.rat : 0,
      birds_killed_total: S.kills ? S.kills.bird : 0,
      rain: S.wet > 0.2 ? 'yes' : 'no',
      heatwave: S.hw > 0 ? 'yes' : 'no',
      caretakers_away: (S.carers || []).filter(c => c.away >= dayNumber() && !c.vacant).length,
      houses_empty: (S.carers || []).filter(c => c.vacant).length,
      lines,
    });
  }
}
export function record() {
  S.adT += S.cats.filter(c => c.age >= ADULT).length * 120;
  S.queenT += S.cats.filter(c => c.fem && !c.neut && c.age >= ADULT).length * 120;
  const n = TY.map(() => 0);
  for (const c of S.cats) n[c.t]++;
  let mice = 0,
    rats = 0,
    fs = 0;
  for (const m of S.prey) {
    if (m.bird || m.gone) continue;
    if (m.rat) {
      rats++;
      continue;
    }
    mice++;
    fs += m.fear || 0;
  }
  S.mice = mice;
  S.rats = rats;
  S.mfear = mice ? fs / mice : null;
  {
    const C = S.cats.filter(c => c.age >= ADULT),
      m = k => (C.length ? C.reduce((a, c) => a + c.tr[k], 0) / C.length : null);
    S.thist.push([m('tame'), m('esc'), m('cau'), m('play')]);
    if (S.thist.length > 400) S.thist = S.thist.filter((_, i) => i % 2 === 0);
  }
  {
    const ad = S.cats.filter(c => c.age >= ADULT);
    S.nhist.push([ad.length ? ad.filter(c => c.neut).length / ad.length : 0, S.cats.length]);
    if (S.nhist.length > 400) S.nhist = S.nhist.filter((_, i) => i % 2 === 0);
  }
  S.mhist.push(mice);
  if (S.mhist.length > 400) S.mhist = S.mhist.filter((_, i) => i % 2 === 0);
  S.hist.push(n);
  if (S.hist.length > 400) S.hist = S.hist.filter((_, i) => i % 2 === 0);
  recordArchive();
  if (S.tick % DAY === 0 && S.tick) {
    S.lastLost = S.win.prize ? S.win.lost / S.win.prize : 0;
    S.lostHist.push(S.lastLost);
    if (S.lostHist.length > 200) S.lostHist.shift();
    S.win = { prize: 0, lost: 0 };
  }
}
