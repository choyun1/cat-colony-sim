//# Neighbors and their complaints, and makeCarer (one caretaker per patch,
//# with a personality, tastes, and a memory of cats).
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

// @ts-check
import { TY, P, SR, mulberry } from './constants.js';
import { S } from './shared-state.js';
import { LY, K } from './map/tiles.js';
import { tileOf, tileOrigin, inRoad, water } from './routing.js';
import { night, dayNumber, fieldSpot } from './weather.js';
import { HUMAN_NAMES } from './names.js';
import { caretakerLog } from './caretaker-lives.js';
import { nearestDry } from './movement.js';

// (sources for the people rates, and which ones are tuning guesses: docs/SOURCES.md, area 5)
// one caretaker lives in each patch's house, with a personality, tastes, and a memory of individual cats
// The people living near each colony. Annoyance builds from four sources and fades over a few days; past the neighbor's
// tolerance they complain. Each complaint leaves a grudge that lowers that tolerance for good.
/** @type {Record<string, number>} */
export const NEIGHBOR_RANGE = { farm: 180, suburb: 110, ind: 150, city: 75 },
  /** @type {Record<string, number>} */
  NEIGHBOR_TOLERANCE = { farm: 1.8, suburb: 1, ind: 1.3, city: 1.1 },
  /** @type {Record<string, number>} */
  ANIMAL_CONTROL_RESPONSE = { farm: 0.35, suburb: 0.8, ind: 0.6, city: 0.5 },
  /** @type {Record<string, Trap['pol']>} */
  ANIMAL_CONTROL_POLICY = { farm: 'remove', suburb: 'std', ind: 'std', city: 'rtf' },
  /** @type {Record<string, string>} */
  COMPLAINT_CAUSES = {
    body: 'a dead cat by the house',
    noise: 'cats yowling and fighting at night',
    mess: 'cats spraying, digging, and drawing raccoons',
    crowd: 'too many cats',
  };
// Places the neighbors of each patch (S.nbrs), at most 8, none within
// 60 px of the caretaker's house: the other houses (suburb), the
// warehouses (industrial), the barns and a field spot (farm), or the 5
// city blocks nearest the bowls plus 3 at random (city). Each patch has
// its own random stream, so the same seed gives the same neighbors.
export function makeNeighbors() {
  S.nbrs = [];
  S.tnrPush = LY.map(() => 0);
  for (let tileIndex = 0; tileIndex < K * K; tileIndex++) {
    const patchRandom = mulberry(P.seed * 313 + tileIndex * 71 + 9),
      layout = LY[tileIndex],
      [originX, originY] = tileOrigin(tileIndex),
      homes = [];
    // a building's front door: the middle of its bottom edge
    /**
     * @param {{ x: number, y: number, w: number, h: number }} building
     * @returns {Point}
     */
    const doorOf = building => [
      originX + building.x + building.w / 2,
      originY + building.y + building.h,
    ];
    if (layout.kind === 'suburb')
      for (const building of layout.sheds) if (building.k === 'house') homes.push(doorOf(building));
    if (layout.kind === 'ind')
      for (const building of layout.sheds) if (building.k === 'wh') homes.push(doorOf(building));
    if (layout.kind === 'farm') {
      for (const building of layout.sheds) if (building.k === 'barn') homes.push(doorOf(building));
      homes.push(fieldSpot(tileIndex, patchRandom));
    }
    if (layout.kind === 'city') {
      /** @type {Point[]} */
      const blockDoors = (layout.blocks || []).map(doorOf),
        stations = S.stn.filter(station => station.ti === tileIndex);
      /** @param {Point} door */
      const distanceToNearestBowl = door =>
        Math.min(...stations.map(station => Math.hypot(door[0] - station.x, door[1] - station.y)));
      blockDoors.sort((a, b) => distanceToNearestBowl(a) - distanceToNearestBowl(b));
      homes.push(...blockDoors.slice(0, 5));
      for (let i = 0; i < 3 && blockDoors.length > 5; i++)
        homes.push(blockDoors[5 + Math.floor(patchRandom() * (blockDoors.length - 5))]);
    }
    const carerHouse = [originX + layout.house[0], originY + layout.house[1]];
    for (let [x, y] of homes
      .filter(home => Math.hypot(home[0] - carerHouse[0], home[1] - carerHouse[1]) > 60)
      .slice(0, 8)) {
      if (water(x, y) || inRoad(x, y)) [x, y] = nearestDry(x, y);
      // tolerance varies by person: the landscape's value times
      // exp(0.6 z), with z a rough bell curve (sum of three uniforms)
      // scaled to an SD of about 0.7
      const spread = (patchRandom() + patchRandom() + patchRandom() - 1.5) * 1.4;
      S.nbrs.push({
        ti: tileIndex,
        x,
        y,
        id: S.nid++,
        name: HUMAN_NAMES[Math.floor(patchRandom() * HUMAN_NAMES.length)],
        biz: layout.kind === 'ind', // a business, not a home
        tol: NEIGHBOR_TOLERANCE[layout.kind] * Math.exp(0.6 * spread),
        grudge: 0,
        c: { body: 0, noise: 0, mess: 0, crowd: 0 }, // annoyance by cause
        lastC: -99, // day of the last complaint
        complaints: 0,
        talked: 0, // times the caretaker talked them out of calling
      });
    }
  }
}
// A neighbor complains once total annoyance passes 100 * tolerance *
// (1 - grudge).
/** @param {Neighbor} neighbor */
export const complaintThreshold = neighbor => 100 * neighbor.tol * (1 - neighbor.grudge),
  /** @type {(neighbor: Neighbor) => number} */
  annoyanceTotal = neighbor =>
    neighbor.c.body + neighbor.c.noise + neighbor.c.mess + neighbor.c.crowd;
// Adds amount of annoyance of one cause to every neighbor on patch
// tileIndex within the landscape's hearing range of (x, y), times
// rangeScale. Only with animal control switched on.
/**
 * @param {number} x
 * @param {number} y
 * @param {number} tileIndex
 * @param {'body' | 'noise' | 'mess' | 'crowd'} cause
 * @param {number} amount
 * @param {number} [rangeScale]
 */
export const addAnnoyance = (x, y, tileIndex, cause, amount, rangeScale = 1) => {
  if (!P.ac || !S.nbrs) return;
  const range = NEIGHBOR_RANGE[LY[tileIndex].kind] * rangeScale;
  for (const neighbor of S.nbrs)
    if (
      neighbor.ti === tileIndex &&
      Math.abs(neighbor.x - x) < range && // cheap check first
      Math.hypot(neighbor.x - x, neighbor.y - y) < range
    )
      neighbor.c[cause] += amount;
};
// noise at night counts in full, by day 35%
/**
 * @param {number} x
 * @param {number} y
 * @param {number} amount
 */
export const addNoise = (x, y, amount) =>
  addAnnoyance(x, y, tileOf(x, y), 'noise', amount * (night() ? 1 : 0.35));

// A neighbor whose annoyance passed the threshold complains, about the
// cause that annoyed them most.
/** @param {Neighbor} neighbor */
export function neighborComplains(neighbor) {
  const tileIndex = neighbor.ti,
    kind = LY[tileIndex].kind,
    day = dayNumber();
  let cause = 'crowd',
    largest = -1;
  for (const each in neighbor.c)
    if (neighbor.c[each] > largest) {
      largest = neighbor.c[each];
      cause = each;
    }
  const carer = S.carers && S.carers[tileIndex],
    carerAvailable = carer && !carer.vacant && !(/** @type {number} */ (carer.away) >= day);
  neighbor.lastC = day;
  // A caretaker at home may talk them out of it: chance 0.4 times the
  // caretaker's generosity times (1 - grudge). The grudge grows a little
  // (0.04) and annoyance drops to 40%.
  if (carerAvailable && SR() < 0.4 * (carer.gen || 1) * (1 - neighbor.grudge)) {
    neighbor.talked++;
    S.talked = (S.talked || 0) + 1;
    neighbor.grudge = Math.min(0.6, neighbor.grudge + 0.04);
    for (const each in neighbor.c) neighbor.c[each] *= 0.4;
    caretakerLog(
      carer,
      'Talked ' + neighbor.name + ' out of calling animal control about ' + COMPLAINT_CAUSES[cause],
    );
    return;
  }
  // Otherwise they call animal control: the grudge grows by 0.12 (at most
  // 0.6 in all), annoyance drops to 30%, and the complaint is counted by
  // cause (S.cmpBody, S.cmpNoise, ...).
  neighbor.complaints++;
  neighbor.grudge = Math.min(0.6, neighbor.grudge + 0.12);
  for (const each in neighbor.c) neighbor.c[each] *= 0.3;
  const counterName = 'cmp' + cause[0].toUpperCase() + cause.slice(1);
  S[counterName] = (S[counterName] || 0) + 1;
  if (carerAvailable)
    caretakerLog(
      carer,
      neighbor.name +
        (neighbor.biz ? ' at the warehouse' : '') +
        ' called animal control about ' +
        COMPLAINT_CAUSES[cause],
    );
  // animal control comes less often to a patch it has just dealt with
  // (its landscape's response chance, times 0.2 within 10 days of its
  // last visit there)
  S.acLast = S.acLast || {};
  if (SR() < ANIMAL_CONTROL_RESPONSE[kind] * (day - (S.acLast[tileIndex] ?? -99) < 10 ? 0.2 : 1)) {
    S.acDue.push({ ti: tileIndex, x: neighbor.x, y: neighbor.y });
    S.acLast[tileIndex] = day;
  }
  if (!carerAvailable) return;
  // the caretaker's response: move a bowl away from that house, and clean up and trap more cats for neutering for a while
  // The bowl moved is the first within 1.4 times the hearing range of the
  // complaining neighbor. Of 12 random field spots within 420 px of the
  // caretaker's home, the one farthest from every neighbor is chosen,
  // and the bowl moves there if that is beyond 1.2 times the range.
  const range = NEIGHBOR_RANGE[kind],
    nearbyStations = S.act.filter(
      station =>
        station.ti === tileIndex &&
        Math.hypot(station.x - neighbor.x, station.y - neighbor.y) < range * 1.4,
    );
  if (nearbyStations.length) {
    const station = nearbyStations[0];
    let best = null,
      bestClearance = -1;
    for (let attempt = 0; attempt < 12; attempt++) {
      const spot = fieldSpot(tileIndex);
      if (Math.hypot(spot[0] - carer.home[0], spot[1] - carer.home[1]) > 420) continue;
      const clearance = Math.min(
        ...S.nbrs
          .filter(other => other.ti === tileIndex)
          .map(other => Math.hypot(other.x - spot[0], other.y - spot[1])),
      );
      if (clearance > bestClearance) {
        bestClearance = clearance;
        best = spot;
      }
    }
    // cats already on their way to the bowl drop that trip too: their target point was the old spot, where they waited and starved (NOTES.md, 2026-12-21)
    if (best && bestClearance > range * 1.2) {
      station.x = best[0];
      station.y = best[1];
      for (const cat of S.cats) {
        cat.kn.delete(station);
        cat.mem.delete(station);
        if (cat.tgt && cat.tgt.s === station) {
          cat.tgt = null;
          cat.dec = 0;
        }
      }
      S.bowlsMoved = (S.bowlsMoved || 0) + 1;
      caretakerLog(carer, 'Moved a feeding station away from ' + neighbor.name + "'s");
    }
  }
  // tidy up for 5 days, and trap 3 more cats for neutering
  carer.clean = day + 5;
  S.tnrPush[tileIndex] += 3;
}

// Makes the caretaker of patch tileIndex; generation counts the
// caretakers who lived there before (0 for the first). Each caretaker
// has their own random stream, so the same seed gives the same people.
// Personality fields: gen (generosity: how much food, 0.7 to 1.3, x1.2 on
// farms and in suburbs), hardy (goes out in the rain anyway, 0 to 1), rel
// (reliability, 0.75 to 1), start (usual time of the feeding round, as a
// share of the day), punct (punctuality, 0 to 1), pat (ticks they wait at
// a bowl), fav (how much favorite cats get extra treats), taste (liking
// for each personality type). All ranges are tuning guesses.
/**
 * @param {number} tileIndex
 * @param {number} [generation]
 * @returns {Caretaker}
 */
export function makeCarer(tileIndex, generation = 0) {
  const personRandom = mulberry(P.seed * 131 + tileIndex * 977 + 5 + generation * 7919),
    [originX, originY] = tileOrigin(tileIndex),
    layout = LY[tileIndex],
    /** @type {(low: number, high: number) => number} */
    between = (low, high) => low + personRandom() * (high - low);
  /** @type {Point} */
  let home = [originX + layout.house[0] + 33, originY + layout.house[1] + 52];
  if (water(...home) || inRoad(...home)) home = nearestDry(...home);
  return {
    kind: 'care',
    ti: tileIndex,
    id: S.nid++,
    name: HUMAN_NAMES[Math.floor(personRandom() * HUMAN_NAMES.length)],
    home,
    x: home[0],
    y: home[1],
    inside: true,
    gen: between(0.7, 1.3) * (layout.kind === 'farm' || layout.kind === 'suburb' ? 1.2 : 1),
    hardy: between(0, 1),
    rel: between(0.75, 1),
    start: between(0.04, 0.12),
    punct: between(0, 1),
    pat: Math.round(between(10, 30)),
    fav: between(0, 1),
    taste: TY.map(() => Math.exp((personRandom() - 0.5) * 0.9)),
    mem: new Map(),
    log: [],
    route: [],
    wait: 0,
    rounds: 0,
    missed: 0,
    fed: 0,
    named: 0,
    today: -1,
    todayStart: 0.08,
    gnum: generation,
    // age in years: 30 to 75 for the first caretaker, 25 to 65 for a newcomer
    age0: Math.round(generation ? between(25, 65) : between(30, 75)),
  };
}
