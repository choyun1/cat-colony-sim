// How often dogs chase cats, and what the cats were doing just before.
//
//   node dog-chases.mjs <folder with the simulator's src> <landscape> <seed> <days>
//
// Runs in Node, so a map drifts away from the same map in the browser
// (tools/batch.mjs says why). A chase is counted when a dog turns to a new cat.
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [root, land, seed, days] = process.argv.slice(2),
  load = file => import(pathToFileURL(resolve(root, 'src/sim', file)).href);
const { P, DAY } = await load('constants.js'),
  state = await load('shared-state.js'),
  { reset } = await load('reset.js'),
  { step } = await load('step.js');
Object.assign(P, { land, seed: Number(seed), rix: 0 });
reset();

const chasing = new Map(), // dog: the cat it was after
  doing = {};
let chases = 0,
  dogTicks = 0;
for (let tick = 0; tick < days * DAY; tick++) {
  const was = new Map(
    state.S.cats.map(cat => [
      cat,
      cat.sleep ? 'asleep' : cat.fl || (cat.tgt && cat.tgt.k) || 'none',
    ]),
  );
  step();
  for (const animal of state.S.wild) {
    if (animal.kind !== 'dog') continue;
    dogTicks++;
    if (animal.chase && animal.chase !== chasing.get(animal)) {
      chases++;
      const activity = was.get(animal.chase) || 'none';
      doing[activity] = (doing[activity] || 0) + 1;
    }
    chasing.set(animal, animal.chase);
  }
}
console.log(
  JSON.stringify({
    land,
    seed: Number(seed),
    chases,
    dogDays: +(dogTicks / DAY).toFixed(1),
    doing,
  }),
);
