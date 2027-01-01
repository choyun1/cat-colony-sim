// How adults spend their day, and what becomes of their trips to food.
//
//   node time-budget.mjs <folder with the simulator's src> <landscape> <seed> <days>
//
// Runs in Node, so a map drifts away from the same map in the browser
// (tools/batch.mjs says why). Prints one JSON line. Adults with a nest, in a
// trap, or away are left out. "resting" is asleep, grooming, or awake and not
// moving with the goal of resting, sheltering, or wandering. A trip starts when a cat
// sets off for something 60 px away or more.
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [root, land, seed, days] = process.argv.slice(2),
  load = file => import(pathToFileURL(resolve(root, 'src/sim', file)).href);
const { P, DAY } = await load('constants.js'),
  state = await load('shared-state.js'),
  { reset } = await load('reset.js'),
  { step } = await load('step.js'),
  { ADULT } = await load('disease-and-life-cycle.js');
Object.assign(P, { land, seed: Number(seed), rix: 0 });
reset();

const FOOD = new Set(['stn', 'breakfast', 'prey', 'explore', 'patrol', 'trap']),
  STILL = new Set(['rest', 'home', 'perch', 'hide', 'shelter', 'shade', 'wander']),
  needOf = goal => (!goal ? null : FOOD.has(goal.k) ? 'food' : goal.k === 'drink' ? 'water' : goal.k === 'bed' ? 'bed' : null),
  sums = { adult: 0, asleep: 0, moving: 0, resting: 0, awake: 0, seeking: 0, energy: 0, hungry: 0 },
  before = new Map(), // cat: its energy and trip after the last step
  lengths = [],
  trips = { food: 0, met: 0, other: 0, dropped: 0 };
let catSteps = 0;

for (let tick = 0; tick < days * DAY; tick++) {
  step();
  const { S } = state;
  catSteps += S.cats.length;
  for (const cat of S.cats) {
    if (cat.dead || cat.held || cat.inTrap || cat.nestPos || cat.age < ADULT) continue;
    const need = cat.sleep ? null : needOf(cat.tgt),
      last = before.get(cat) || { E: cat.E, trip: null };
    sums.adult++;
    sums.energy += cat.E;
    if (cat.E < 35) sums.hungry++;
    if (cat.sleep) sums.asleep++;
    else {
      sums.awake++;
      if (cat.moving) sums.moving++;
      if (need) sums.seeking++;
    }
    if (cat.sleep || cat.gr > 0 || (!cat.moving && cat.tgt && STILL.has(cat.tgt.k))) sums.resting++;
    let { trip } = last;
    if (trip) {
      const ate = cat.E - last.E > 3;
      if (ate || cat.sleep || (!(cat.gr > 0) && need !== 'food')) {
        trips.food++;
        trips[ate ? 'met' : cat.sleep || need ? 'other' : 'dropped']++;
        if (ate) lengths.push(tick - trip);
        trip = null;
      }
    } else if (need === 'food' && !(cat.gr > 0) && Math.hypot(cat.tgt.x - cat.x, cat.tgt.y - cat.y) >= 60) trip = tick;
    before.set(cat, { E: cat.E, trip });
  }
}
lengths.sort((a, b) => a - b);
const { adult, awake } = sums,
  share = (part, whole) => Number((part / whole).toFixed(4));
console.log(
  JSON.stringify({
    land,
    seed: Number(seed),
    asleep: share(sums.asleep, adult),
    resting: share(sums.resting, adult),
    moving: share(sums.moving, adult),
    seekingOfAwake: share(sums.seeking, awake),
    energy: share(sums.energy, adult),
    hungry: share(sums.hungry, adult), // energy under 35
    cats: share(catSteps, days * DAY),
    tripsPerDay: share(trips.food, adult / DAY),
    tripsMet: share(trips.met, trips.food),
    tripsToOtherNeed: share(trips.other, trips.food),
    tripHours: share(lengths[lengths.length >> 1] * 24, DAY), // median, of those met
  }),
);
