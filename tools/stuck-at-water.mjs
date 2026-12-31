// How often cats on their way to a bowl get stuck at the water.
//
//   node tools/stuck-at-water.mjs [folder with the simulator's src] [first seed] [last seed] [days]
//   defaults:                     this repository's src, 1001, 1002, 20 days
//
// Runs each landscape on each seed. A trip to a bowl begins when a cat heads
// for one with water on the straight line to it, and lasts as long as the cat
// keeps heading for that bowl. The trip is stuck once it has lasted a quarter
// of a day without the cat coming within 30 px of the bowl: the walk around
// the water takes far less. Both limits are guesses at what counts as stuck.
// It prints the trips, how many got stuck, and the time cats spent on those
// trips after that. Written 2026-12-31 (notes/2026-12-31-cats-stuck-at-water.md).
// It runs in Node, where a map drifts away from the same map in the browser
// (see tools/batch.mjs), so compare totals, not single cats.
import { fileURLToPath, pathToFileURL } from 'node:url';
import { join, resolve } from 'node:path';

const [folder = fileURLToPath(new URL('../src', import.meta.url)), first = 1001, last = 1002, days = 20] =
  process.argv.slice(2);
const load = (file) => import(pathToFileURL(join(resolve(folder), 'sim', file)));
const state = await load('shared-state.js'),
  { P, DAY } = await load('constants.js'),
  { reset } = await load('reset.js'),
  { step } = await load('step.js'),
  { crossesWater } = await load('routing.js');
const ARRIVED = 30, STUCK_AFTER = DAY / 4;

for (const land of ['Farmstead', 'Suburban edge', 'Industrial lot', 'Old city']) {
  let trips = 0, stuck = 0, stuckTicks = 0, catTicks = 0;
  for (let seed = Number(first); seed <= Number(last); seed++) {
    Object.assign(P, { land, seed, rix: 0, k: 1 });
    reset();
    const ways = new Map(); // by cat: the bowl it heads for, since when, and whether it got there
    for (let tick = 0; tick < days * DAY; tick++) {
      step();
      for (const cat of state.S.cats) {
        catTicks++;
        const bowl = cat.tgt?.k === 'stn' ? cat.tgt.s : null;
        if (!bowl) {
          ways.delete(cat);
          continue;
        }
        let way = ways.get(cat);
        if (way?.bowl !== bowl) {
          if (!crossesWater(cat.x, cat.y, bowl.x, bowl.y)) {
            ways.delete(cat);
            continue;
          }
          trips++;
          ways.set(cat, (way = { bowl, began: tick, arrived: false }));
        }
        way.arrived ||= Math.hypot(bowl.x - cat.x, bowl.y - cat.y) < ARRIVED;
        const late = tick - way.began - STUCK_AFTER;
        if (way.arrived || late < 0) continue;
        if (late === 0) stuck++;
        stuckTicks++;
      }
    }
  }
  console.log(
    land.padEnd(15),
    `${trips} trips across water, ${stuck} stuck, for ${(stuckTicks / DAY).toFixed(1)} of ${(catTicks / DAY).toFixed(0)} cat-days`,
  );
}
