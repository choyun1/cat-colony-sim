// How much animals go back and forth on the spot.
//
//   node tools/dithering.mjs [folder with the simulator's src] [seed] [days]
//   defaults:                 this repository's src, 1001, 4 days
//
// Runs each landscape and, for each kind of animal, prints the share of its
// time on the map it spent going back and forth: in the last 20 ticks it
// turned by more than 90 degrees between two steps at least 4 times and
// stayed within a square of 15 px. These limits are guesses at what looks
// like jitter. Written 2026-12-30 (notes/2026-12-30-animals-dithering.md).
// It runs in Node, where a map drifts away from the same map in the browser
// (see tools/batch.mjs), so compare shares, not single animals.
import { fileURLToPath, pathToFileURL } from 'node:url';
import { join, resolve } from 'node:path';

const [folder = fileURLToPath(new URL('../src', import.meta.url)), seed = 1001, days = 4] =
  process.argv.slice(2);
const load = (file) => import(pathToFileURL(join(resolve(folder), 'sim', file)));
const state = await load('shared-state.js'),
  { P, DAY } = await load('constants.js'),
  { reset } = await load('reset.js'),
  { step } = await load('step.js');
const TICKS = 20, TURNS = 4, SPAN = 15;

const kindOf = (prey) => (prey.rabbit ? 'rabbit' : prey.rat ? 'rat' : prey.bird ? 'bird' : 'mouse');
const animals = () => [
  ...state.S.cats.map((animal) => [animal, 'cat']),
  ...state.S.wild.map((animal) => [animal, animal.kind]),
  ...state.S.coys.map((animal) => [animal, 'coyote']),
  ...state.S.prey.map((animal) => [animal, kindOf(animal)]),
];
const spread = (values) => Math.max(...values) - Math.min(...values);

const total = {};
for (const land of ['Farmstead', 'Suburban edge', 'Industrial lot', 'Old city']) {
  Object.assign(P, { land, seed: Number(seed), rix: 0, k: 1 });
  reset();
  const tracks = new Map();
  for (let tick = 0; tick < days * DAY; tick++) {
    const before = animals().map(([animal, kind]) => [animal, kind, animal.x, animal.y]);
    step();
    for (const [animal, kind, x, y] of before) {
      if (animal.dead || animal.gone || (kind === 'rat' && animal.hid)) continue;
      if (!tracks.has(animal)) tracks.set(animal, { turns: [], places: [], dx: 0, dy: 0 });
      const track = tracks.get(animal), dx = animal.x - x, dy = animal.y - y, moved = Math.hypot(dx, dy);
      track.places.push([animal.x, animal.y]);
      if (track.places.length > TICKS) track.places.shift();
      // a step under 0.1 px does not show; one over 60 px is a rescue or a leap
      if (moved > 0.1 && moved < 60) {
        if (track.dx * dx + track.dy * dy < 0) track.turns.push(tick);
        [track.dx, track.dy] = [dx, dy];
      }
      while (track.turns.length && track.turns[0] <= tick - TICKS) track.turns.shift();
      const count = (total[kind] ??= { ticks: 0, dithering: 0 });
      count.ticks++;
      if (track.turns.length >= TURNS && spread(track.places.map((p) => p[0])) < SPAN && spread(track.places.map((p) => p[1])) < SPAN)
        count.dithering++;
    }
  }
}
for (const [kind, { ticks, dithering }] of Object.entries(total))
  console.log(kind.padEnd(8), `${((100 * dithering) / ticks).toFixed(2)}% of ${ticks} animal-ticks`);
