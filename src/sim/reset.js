//# reset(): seeds the random generator, builds the map and the starting state
//# S.
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

// @ts-check
import { DAY, TICK_SCALE, P, PRESETS, SR, setSR, rnd, mulberry } from './constants.js';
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
import { fewestBowls } from './caretaker-lives.js';
import { buildWater } from './knowledge.js';
import { buildRats } from './rats.js';
import { buildRabbits } from './rabbits.js';
import {
  setOverlayGrids,
  setOverlayStamp,
  setFamilyCatId,
  newOverlayGrids,
  record,
} from './overlays-and-records.js';

// Starts a new run: seeds the random generator from the seed (and the
// replicate index rix, so batch replicates differ), builds the map, and
// makes the starting colony state S. Everything random after this point
// comes from that one seeded stream, which is what makes runs repeatable.
export function reset() {
  setSR(mulberry((P.seed * 2654435761 + 12345 + (P.rix || 0) * 7777777) >>> 0));
  setSEL(null);
  setLifeClock();
  buildMap();
  initGrids();
  const tileCount = K * K; // patches on the map
  // The colony state: counters start at 0 and lists empty. Deaths are
  // counted by cause; adopted, neutered, and arrived by personality type.
  // @ts-expect-error: the lists missing here are filled in further down
  setS({
    tick: 0,
    nid: 1,
    cats: [],
    prey: [],
    cars: [],
    nextCar: ROADS.map(() => Math.floor(rnd(5, 40))),
    busy: ROADS.map(() => 0),
    coys: [],
    coyN: tileCount,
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
  // Feeding stations (bowls) from each patch's layout, numbered q within
  // the patch, and the scrap spots: the city patches' scrap points, or each
  // other patch's garbage pile.
  for (let tileIndex = 0; tileIndex < tileCount; tileIndex++) {
    const [originX, originY] = tileOrigin(tileIndex),
      layout = LY[tileIndex];
    // (cast to any because each bowl's water is filled in further down)
    layout.stn.forEach((/** @type {Point} */ [x, y], /** @type {number} */ q) =>
      S.stn.push(
        /** @type {any} */ ({
          x: originX + x,
          y: originY + y,
          q,
          ti: tileIndex,
          stock: 30,
          clk: 0,
        }),
      ),
    );
    if (layout.kind === 'city')
      for (const [x, y, scrapKind] of layout.scraps || [])
        S.dumps.push({
          x: originX + x,
          y: originY + y,
          ti: tileIndex,
          stock: 10,
          clk: 0,
          dump: true,
          city: scrapKind,
        });
    else
      S.dumps.push({
        x: originX + layout.dump[0],
        y: originY + layout.dump[1],
        ti: tileIndex,
        stock: 10,
        clk: 0,
        dump: true,
      });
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
  // city patches and the others (woods, fields), by index
  for (let tileIndex = 0; tileIndex < tileCount; tileIndex++)
    (LY[tileIndex].kind === 'city' ? S.cityT : S.wildT).push(tileIndex);
  // The starting cats: P.n0 per patch, split among the six personality
  // types by the chosen preset's shares. Rounding down leaves a few over;
  // those go one at a time to the types in the mix, in order.
  const typeShares = /** @type {Record<string, () => number[]>} */ (PRESETS)[P.preset](),
    shareTotal = typeShares.reduce((sum, share) => sum + share, 0);
  for (let tileIndex = 0; tileIndex < tileCount; tileIndex++) {
    const counts = typeShares.map(share => Math.floor((P.n0 * share) / shareTotal));
    let short = P.n0 - counts.reduce((sum, count) => sum + count, 0);
    for (let type = 0; short > 0; type = (type + 1) % 6)
      if (typeShares[type]) {
        counts[type]++;
        short--;
      }
    // this preset swaps one cat of the commonest type for a single Bully
    if (P.preset === 'Peaceful + 1 bully') {
      const commonest = counts.indexOf(Math.max(...counts));
      counts[commonest]--;
      counts[0] = 1;
    }
    counts.forEach((count, type) => {
      for (let i = 0; i < count; i++) {
        const [x, y] = homeSpot(type, tileIndex);
        S.cats.push(newCat(type, x, y));
      }
    });
  }
  // Noki & Meko: two adult brothers who arrive together near the first
  // bowl of patch 0, with fixed coats, 14-year lives, and each other as
  // best friend.
  if (P.mc) {
    const layout = LY[0];
    let homeX = layout.stn[0][0] - 40,
      homeY = layout.stn[0][1] + 40;
    if (water(homeX, homeY)) [homeX, homeY] = fieldSpot(0);
    const noki = newCat(2, homeX, homeY, 95, 1.15),
      meko = newCat(3, homeX + 10, homeY + 6, 95, 0.95);
    noki.age = meko.age = ADULT + 100;
    noki.life = meko.life = 14 * YEAR;
    makeMC(noki, 'Noki', '#f1dcb4');
    makeMC(meko, 'Meko', '#e8913f');
    noki.hero = meko.hero = true;
    noki.fem = meko.fem = false;
    noki.cg = { O: [1], A: [1, 0], D: [0, 0], S: [1, 0], T: [0, 0] };
    meko.cg = { O: [1], A: [1, 1], D: [1, 1], S: [0, 0], T: [1, 1] };
    noki.coat = coatOf(noki.cg);
    meko.coat = coatOf(meko.cg);
    noki.kin = meko.id;
    meko.kin = noki.id;
    noki.fr.set(meko.id, 1);
    meko.fr.set(noki.id, 1);
    logEvent(noki, 'start', 'Arrived with his brother Meko');
    logEvent(meko, 'start', 'Arrived with his brother Noki');
    S.cats.push(noki, meko);
    S.mcs.push(noki, meko);
  }
  // 160 mice per patch to start
  for (let i = 0; i < 160 * tileCount; i++) spawnPrey();
  // one caretaker per patch, their neighbors, and the wild animals
  S.carers = LY.map((_, tileIndex) => makeCarer(tileIndex));
  makeNeighbors();
  S.wild = [];
  S.swoops = [];
  S.wpop = LY.map(layout => [...(WILD_START_COUNTS[layout.kind] || WILD_START_COUNTS.farm)]);
  S.wweek = LY.map(() => ({ nights: 0, fed: 0, raids: 0 }));
  S.raided = 0;
  S.sprayed = 0;
  S.dogT = LY.map(layout => (layout.kind === 'city' ? 1.3 : 0));
  // Each city patch starts with 0, 1, or 2 resident stray dogs (chance 20%,
  // then 55% of the rest for 1, otherwise 2).
  for (let tileIndex = 0; tileIndex < tileCount; tileIndex++) {
    if (LY[tileIndex].kind !== 'city') continue;
    const strayDogs = SR() < 0.2 ? 0 : SR() < 0.55 ? 1 : 2;
    for (let i = 0; i < strayDogs; i++) {
      const [x, y] = fieldSpot(tileIndex);
      spawnWild('dog', tileIndex, x, y);
      S.wild[S.wild.length - 1].res = 1;
    }
  }
  // weather and season state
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
  // With caretakers, each bowl in use starts with half a day's ration;
  // the others keep 30. Every bowl starts with water.
  if (P.care)
    for (const station of S.stn)
      station.stock =
        station.q < fewestBowls(station.ti)
          ? ((7 * P.food * P.share) / fewestBowls(station.ti)) * DAY * TICK_SCALE * 0.5
          : 30;
  for (const station of S.stn) station.water = 1;
  S.hw = 0;
  S.kills = { mouse: 0, bird: 0, rat: 0, rabbit: 0 };
  buildWater();
  buildRats();
  buildRabbits();
  // resize the canvas to the new map unless a batch run is going
  if (!busy) view.resize();
  // the first measurements, at tick 0
  record();
}
