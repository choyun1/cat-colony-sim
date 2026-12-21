//# reset(): seeds the random generator, builds the map and the starting state
//# S.
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

import { DAY, P, PRESETS, SR, setSR, rnd, mulberry } from './constants.js';
import { view } from './view-hooks.js';
import { S, busy, setSEL, setS, setFloodBg } from './shared-state.js';
import { LY, ROADS, K, buildMap } from './map/tiles.js';
import { tileOrigin, water } from './routing.js';
import { fieldSpot } from './weather.js';
import { initGrids } from './spatial-grid.js';
import { newCat, homeSpot, spawnPrey, logEvent, makeMC } from './cats.js';
import { coatOf } from './genetics.js';
import { WILD_START_COUNTS, spawnWild } from './wildlife.js';
import { YEAR, ADULT, setLifeClock } from './disease-and-life-cycle.js';
import { makeNeighbors, makeCarer } from './people.js';
import { buildWater } from './knowledge.js';
import { buildRats } from './rats.js';
import {
  setOverlayGrids,
  setOverlayStamp,
  setFamilyCatId,
  newOverlayGrids,
  record,
} from './overlays-and-records.js';

export function reset() {
  setSR(mulberry((P.seed * 2654435761 + 12345 + (P.rix || 0) * 7777777) >>> 0));
  setSEL(null);
  setLifeClock();
  buildMap();
  initGrids();
  const KK = K * K;
  setS({
    tick: 0,
    nid: 1,
    cats: [],
    prey: [],
    cars: [],
    nextCar: ROADS.map(() => Math.floor(rnd(5, 40))),
    busy: ROADS.map(() => 0),
    coys: [],
    coyN: KK,
    coyWeek: { nights: 0, fed: 0 },
    coyMice: 0,
    kdead: 0,
    birdsGone: 0,
    stn: [],
    dumps: [],
    act: [],
    deaths: {
      Starved: 0,
      'Hit by car': 0,
      Coyote: 0,
      'Killed by a raccoon': 0,
      'Taken by a fox': 0,
      'Taken by a hawk or owl': 0,
      'Killed by a dog': 0,
      'Fight injury': 0,
      Disease: 0,
      'Cat flu': 0,
      FeLV: 0,
      'Killed by a tom': 0,
      'Old age': 0,
    },
    births: 0,
    fights: 0,
    contests: 0,
    hawkSum: 0,
    coalWin: 0,
    coalLoss: 0,
    cross: 0,
    near: 0,
    refuges: 0,
    win: { prize: 0, lost: 0 },
    all: { prize: 0, lost: 0 },
    hist: [],
    lostHist: [],
    mhist: [],
    thist: [],
    hum: [],
    adopted: [0, 0, 0, 0, 0, 0],
    treats: 0,
    neutered: [0, 0, 0, 0, 0, 0],
    traps: [],
    held: [],
    acDue: [],
    nhist: [],
    adAge: 0,
    adDied: 0,
    queenT: 0,
    adT: 0,
    adD: {},
    kD: {},
    grew: 0,
    vac: 0,
    cov: 0,
    trapsSet: 0,
    trapCaught: 0,
    kitAdopted: 0,
    acVisits: 0,
    acRemoved: 0,
    acReleased: 0,
    petsIn: 0,
    arrived: [0, 0, 0, 0, 0, 0],
    eaten: 0,
    dodges: 0,
    mcs: [],
    extra: null,
  });
  for (let ti = 0; ti < KK; ti++) {
    const [ox, oy] = tileOrigin(ti),
      L = LY[ti];
    L.stn.forEach(([x, y], q) => S.stn.push({ x: ox + x, y: oy + y, q, ti, stock: 30, clk: 0 }));
    if (L.kind === 'city')
      for (const [x, y, k] of L.scraps || [])
        S.dumps.push({ x: ox + x, y: oy + y, ti, stock: 10, clk: 0, dump: true, city: k });
    else S.dumps.push({ x: ox + L.dump[0], y: oy + L.dump[1], ti, stock: 10, clk: 0, dump: true });
  }
  setOverlayGrids(newOverlayGrids());
  setOverlayStamp(-1);
  setFamilyCatId(null);
  S.arch = new Map();
  S.daily = [];
  S.bodies = [];
  S.left = [];
  S.walk = [];
  S.passFed = 0;
  S.cityT = [];
  S.wildT = [];
  for (let ti = 0; ti < KK; ti++) (LY[ti].kind === 'city' ? S.cityT : S.wildT).push(ti);
  const mix = PRESETS[P.preset](),
    tot = mix.reduce((a, b) => a + b, 0);
  for (let ti = 0; ti < KK; ti++) {
    const counts = mix.map(m => Math.floor((P.n0 * m) / tot));
    let short = P.n0 - counts.reduce((a, b) => a + b, 0);
    for (let i = 0; short > 0; i = (i + 1) % 6)
      if (mix[i]) {
        counts[i]++;
        short--;
      }
    if (P.preset === 'Peaceful + 1 bully') {
      const j = counts.indexOf(Math.max(...counts));
      counts[j]--;
      counts[0] = 1;
    }
    counts.forEach((c, t) => {
      for (let i = 0; i < c; i++) {
        const [x, y] = homeSpot(t, ti);
        S.cats.push(newCat(t, x, y));
      }
    });
  }
  if (P.mc) {
    const L = LY[0];
    let hx = L.stn[0][0] - 40,
      hy = L.stn[0][1] + 40;
    if (water(hx, hy)) [hx, hy] = fieldSpot(0);
    const no = newCat(2, hx, hy, 95, 1.15),
      me = newCat(3, hx + 10, hy + 6, 95, 0.95);
    no.age = me.age = ADULT + 100;
    no.life = me.life = 14 * YEAR;
    makeMC(no, 'Noki', '#f1dcb4');
    makeMC(me, 'Meko', '#e8913f');
    no.hero = me.hero = true;
    no.fem = me.fem = false;
    no.cg = { O: [1], A: [1, 0], D: [0, 0], S: [1, 0], T: [0, 0] };
    me.cg = { O: [1], A: [1, 1], D: [1, 1], S: [0, 0], T: [1, 1] };
    no.coat = coatOf(no.cg);
    me.coat = coatOf(me.cg);
    no.kin = me.id;
    me.kin = no.id;
    no.fr.set(me.id, 1);
    me.fr.set(no.id, 1);
    logEvent(no, 'start', 'Arrived with his brother Meko');
    logEvent(me, 'start', 'Arrived with his brother Noki');
    S.cats.push(no, me);
    S.mcs.push(no, me);
  }
  for (let i = 0; i < 160 * KK; i++) spawnPrey();
  S.carers = LY.map((_, ti) => makeCarer(ti));
  makeNeighbors();
  S.wild = [];
  S.swoops = [];
  S.wpop = LY.map(L => [...(WILD_START_COUNTS[L.kind] || WILD_START_COUNTS.farm)]);
  S.wweek = LY.map(() => ({ nights: 0, fed: 0, raids: 0 }));
  S.raided = 0;
  S.sprayed = 0;
  S.dogT = LY.map(L => (L.kind === 'city' ? 1.3 : 0));
  for (let ti = 0; ti < KK; ti++) {
    if (LY[ti].kind !== 'city') continue;
    const n = SR() < 0.2 ? 0 : SR() < 0.55 ? 1 : 2;
    for (let i = 0; i < n; i++) {
      const [x, y] = fieldSpot(ti);
      spawnWild('dog', ti, x, y);
      S.wild[S.wild.length - 1].res = 1;
    }
  }
  Object.assign(S, {
    snow: 0,
    harvested: false,
    harvests: 0,
    harvestKills: 0,
    lastSeason: -1,
    wxs: 0,
    sp: null,
    wet: 0,
    soak: 0,
    flood: false,
    rainDays: 0,
    lastRainDay: -1,
    drowned: 0,
    spoiled: 0,
    wxHist: [],
  });
  setFloodBg(null);
  if (P.care)
    for (const s of S.stn) s.stock = s.q < P.st ? ((7 * P.food * P.share) / P.st) * DAY * 0.5 : 30;
  for (const s of S.stn) s.water = 1;
  S.hw = 0;
  S.kills = { mouse: 0, bird: 0, rat: 0 };
  buildWater();
  buildRats();
  if (!busy) view.resize();
  record();
}
