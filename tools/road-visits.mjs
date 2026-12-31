// How cats use the roads: straight across, or along them.
//
//   node tools/road-visits.mjs [folder with the simulator's src] [seed] [days]
//   defaults:                  this repository's src, 1001, 4 days
//
// A visit is one unbroken stay of a cat on a road. It is "across" if the cat leaves on
// the other side after walking at most 1.5 times the road's width, "along" if it leaves
// there after a longer walk, and "back" if it leaves on the side it came from. Prints,
// for each landscape, the visits and the ticks of each kind, the share of all cat-ticks
// spent on a road, and the share spent within 12 px of one. It runs in Node, where a map
// drifts away from the same map in the browser (see tools/batch.mjs), so compare totals,
// not single cats.
import { fileURLToPath, pathToFileURL } from 'node:url';
import { join, resolve } from 'node:path';

const [folder = fileURLToPath(new URL('../src', import.meta.url)), seed = 1001, days = 4] =
  process.argv.slice(2);
const load = file => import(pathToFileURL(join(resolve(folder), 'sim', file)));
const state = await load('shared-state.js'),
  { P, DAY } = await load('constants.js'),
  { reset } = await load('reset.js'),
  { step } = await load('step.js'),
  { inRoad } = await load('routing.js'),
  tiles = await load('map/tiles.js'),
  { roadAt } = await load('map/terrain.js');
const BESIDE = 12; // px

for (const land of ['Farmstead', 'Suburban edge', 'Industrial lot', 'Old city']) {
  Object.assign(P, { land, seed: Number(seed), rix: 0, k: 1 });
  reset();
  const middles = tiles.ROADS.flatMap(road =>
    Array.from({ length: Math.ceil(road.len / 5) }, (_, i) => [...roadAt(road, i * 5), road.w]),
  );
  // which side of the nearest road a spot is on (-1 or 1), and that road's width
  const beside = (x, y) => {
    const far = ([midX, midY]) => Math.hypot(x - midX, y - midY),
      [midX, midY, angle, width] = middles.reduce((a, b) => (far(b) < far(a) ? b : a));
    return { side: Math.sign((y - midY) * Math.cos(angle) - (x - midX) * Math.sin(angle)), width };
  };
  const isNear = (x, y) =>
    [-BESIDE, 0, BESIDE].some(dx => [-BESIDE, 0, BESIDE].some(dy => inRoad(x + dx, y + dy)));
  const visits = new Map(),
    kinds = { across: [0, 0], along: [0, 0], back: [0, 0] };
  let ticks = 0,
    onRoad = 0,
    nearRoad = 0;
  for (let tick = 0; tick < days * DAY; tick++) {
    const before = state.S.cats.map(cat => [cat, cat.x, cat.y]);
    step();
    for (const [cat, x, y] of before) {
      if (cat.dead || cat.gone) {
        visits.delete(cat);
        continue;
      }
      ticks++;
      if (inRoad(cat.x, cat.y)) {
        onRoad++;
        const visit = visits.get(cat) ?? { ...beside(x, y), ticks: 0, walked: 0 };
        visit.ticks++;
        visit.walked += Math.hypot(cat.x - x, cat.y - y);
        visits.set(cat, visit);
        continue;
      }
      if (isNear(cat.x, cat.y)) nearRoad++;
      const visit = visits.get(cat);
      if (!visit) continue;
      visits.delete(cat);
      const kind =
        beside(cat.x, cat.y).side === visit.side
          ? 'back'
          : visit.walked > 1.5 * visit.width
            ? 'along'
            : 'across';
      kinds[kind][0]++;
      kinds[kind][1] += visit.ticks;
    }
  }
  console.log(
    JSON.stringify({
      land,
      seed: Number(seed),
      days: Number(days),
      ticks,
      onRoad,
      nearRoad,
      ...kinds,
    }),
  );
}
