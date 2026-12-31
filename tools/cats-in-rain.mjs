// Where cats are while it rains, and how wet they get.
//
//   node tools/cats-in-rain.mjs [folder with the simulator's src] [seed] [days] [landscape ...]
//   defaults:                   this repository's src, 1001, 40 days (one year), all four
//
// Counts every cat outside the nest and the clinic, on every tenth tick. "Rain" is
// wetness over 0.25, the level from which a cat in the open gets wet, and "heavy" is over
// 0.6. Snow counts as rain, as it does for the cats. Prints one JSON line for each landscape:
//   catTicks     how many times a cat was counted, in dry weather, rain, and heavy rain
//   cover        percent of those spent under cover (underCover() in sim/movement.js)
//   awake        percent of them awake, and moving, the percent on the move
//   perch        percent spent in the open within 7 px of a perch
//   inTheOpen    of the counts in rain in the open, the percent by the cat's goal
//   atPerch      of the same counts, the percent seeking shelter but standing at a perch, which
//                keeps no rain off
//   hungryOpen   of the same counts, the percent with too little energy to seek cover (45 or less)
//   wet          percent of all counts with a coat over 0.35 wet
//   leaves       times a cat went from cover to the open in rain, per cat per day of rain
//   starved      cats that starved, and catDays, the number of cats times days
// It runs in Node, where a map drifts away from the same map in the browser (see
// tools/batch.mjs), so compare totals over many maps, not single cats.
import { fileURLToPath, pathToFileURL } from 'node:url';
import { join, resolve } from 'node:path';

const [
  folder = fileURLToPath(new URL('../src', import.meta.url)),
  seed = 1001,
  days = 40,
  ...named
] = process.argv.slice(2);
const load = file => import(pathToFileURL(join(resolve(folder), 'sim', file)));
const state = await load('shared-state.js'),
  { P, DAY } = await load('constants.js'),
  { reset } = await load('reset.js'),
  { step } = await load('step.js'),
  { underCover } = await load('movement.js'),
  { perchNear } = await load('knowledge.js');
const RAIN = 0.25,
  HEAVY = 0.6,
  WET = 0.35,
  EVERY = 10; // ticks

const lands = named.length ? named : ['Farmstead', 'Suburban edge', 'Industrial lot', 'Old city'];
for (const land of lands) {
  Object.assign(P, { land, seed: Number(seed), rix: 0, k: 1 });
  reset();
  const counts = { dry: 0, rain: 0, heavy: 0 },
    cover = { dry: 0, rain: 0, heavy: 0 },
    awake = { dry: 0, rain: 0, heavy: 0 },
    moving = { dry: 0, rain: 0, heavy: 0 },
    perch = { dry: 0, rain: 0, heavy: 0 },
    goals = {},
    starved = new Set(),
    wasCovered = new Map();
  let open = 0,
    atPerch = 0,
    hungryOpen = 0,
    wet = 0,
    all = 0,
    leaves = 0;
  for (let tick = 0; tick < days * DAY; tick++) {
    const before = state.S.cats.slice();
    step();
    const { S } = state;
    for (const cat of before) if (cat.dead === 'Starved') starved.add(cat.id);
    if (tick % EVERY) continue;
    const weather = S.wet > HEAVY ? 'heavy' : S.wet > RAIN ? 'rain' : 'dry';
    for (const cat of S.cats) {
      if (cat.dead || cat.nest) continue;
      const covered = !!underCover(cat);
      counts[weather]++;
      all++;
      if (!cat.sleep) awake[weather]++;
      if (!cat.sleep && cat.moving) moving[weather]++;
      if (cat.wc > WET) wet++;
      if (covered) cover[weather]++;
      else if (perchNear(cat.x, cat.y, 7)) perch[weather]++;
      if (weather === 'dry') wasCovered.delete(cat.id);
      else {
        if (!covered) {
          const goal = cat.sleep ? 'asleep' : (cat.tgt?.k ?? 'none');
          goals[goal] = (goals[goal] ?? 0) + 1;
          open++;
          if (goal === 'shelter' && perchNear(cat.x, cat.y, 7)) atPerch++;
          if (cat.E <= 45) hungryOpen++;
          if (wasCovered.get(cat.id)) leaves++;
        }
        wasCovered.set(cat.id, covered);
      }
    }
  }
  const percent = (part, whole) => (whole ? Math.round((1000 * part) / whole) / 10 : null),
    shares = parts =>
      Object.fromEntries(Object.keys(counts).map(key => [key, percent(parts[key], counts[key])]));
  console.log(
    JSON.stringify({
      land,
      seed: Number(seed),
      catTicks: counts,
      cover: shares(cover),
      awake: shares(awake),
      moving: shares(moving),
      perch: shares(perch),
      inTheOpen: Object.fromEntries(
        Object.entries(goals)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 8)
          .map(([goal, count]) => [goal, percent(count, open)]),
      ),
      atPerch: percent(atPerch, open),
      hungryOpen: percent(hungryOpen, open),
      wet: percent(wet, all),
      leaves: Math.round((100 * leaves * DAY) / EVERY / (counts.rain + counts.heavy)) / 100,
      starved: starved.size,
      catDays: Math.round((all * EVERY) / DAY),
    }),
  );
}
