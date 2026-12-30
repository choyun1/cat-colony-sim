//# Stress: how strained a cat is, 0 (fully relaxed) to 100. It drifts back to
//# a resting level of 25, and sinks below it in relaxed surroundings. Shown in
//# the cat's panel and on the dashboard. Cats at 50 or more keep to cover, do
//# not play and put off eating (sim/decisions.js, sim/movement.js); the more
//# stressed a cat is, the more easily it catches cat flu.
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

// @ts-check
import { DAY, clamp } from './constants.js';
import { S } from './shared-state.js';
import { inWoods } from './routing.js';
import { atTree, inHedge, inPile, inShed } from './weather.js';
import { catGrid, near } from './spatial-grid.js';
import { friend } from './cats.js';
import { WEAN_A } from './disease-and-life-cycle.js';
import { sameLine } from './toms-and-queens.js';

// See docs/design/cat-stress.md. Studies support what raises and lowers stress, but none
// gives a number of points, so every number below is a guess unless it says
// otherwise (sources: the design note, and notes/2026-12-30-stress-level.md).

// The scale follows the Cat Stress Score, which observers use to rate posture
// from 1 (fully relaxed) to 7 (terrorized): level = (score - 1) / 6 x 100.

// Where stress settles when nothing happens. Settled shelter cats scored 2.6 on
// average, which is 27 here, and between 1.8 and 3.5 from day to day, which is
// 13 to 42 (45 cats; Kessler & Turner 1997).
export const RESTING_STRESS = 25;
// How far below the resting level a cat sinks if it always rests out of sight,
// or always beside a friend or family. Both together would take it to 0, but
// cats rest about two thirds of the time. Cats with a box to hide in were calmer
// (Kry & Casey 2007), and cats with less cortisol kept more contact with others
// (Koyasu et al. 2022). Close by cats that are not friends undo the ease as far
// as they bother this cat (see bother). Ease builds up and wears off by half in
// EASE_HALVING_DAYS, so it reflects the last few days.
// Grooming gives no ease of its own: no study found measured it in cats, and
// the closest one speaks against it (van den Bos 1998; see the note).
const EASE_HIDDEN = 15,
  EASE_FRIEND = 10,
  EASE_HALVING_DAYS = 1;

// Points for each event, for a cat of caution 0.5 (see addStress).
/** @type {Record<StressEvent, number>} */
const EVENT_POINTS = {
  trap: 30, // caught in a trap
  vet: 30, // carried off to the vet or to be neutered
  dog: 22, // chased by a dog
  coyote: 22, // ran from a coyote
  fight: 18, // lost a fight
  friend: 11, // its best friend died or left
  food: 4, // backed down over food
  person: 4, // a shy cat ran from a person
};
// The same kind of event counts at most once in this long, so that one long
// chase is one event.
const EVENT_GAP = DAY / 4;
// A cat that comes to the map from outside starts here: cats new to a shelter
// or a boarding home are most stressed in their first days (Kessler & Turner
// 1997; van der Leij et al. 2019).
const ARRIVAL_STRESS = 60;
// Resting within CROWD_RADIUS px of cats that are neither friends nor family
// adds up to this many points a day: all of it for the least sociable cat with
// two or more of them, half with one, and none for the most sociable cat. Cats
// not used to other cats were more stressed in groups (Kessler & Turner 1999).
const CROWD_POINTS_PER_DAY = 15,
  CROWD_RADIUS = 30,
  FRIENDSHIP = 0.15; // as for the best friend in the cat's panel
// Days for the stress above the resting level to fall by half: 3, or 1 while the cat rests out of sight.
// Shelter cats settled by day 9, or by day 2 with a box to hide in (van der
// Leij et al. 2019); three halvings leave 12%.
const HALVING_DAYS = 3,
  HALVING_DAYS_HIDDEN = 1;
// each cat's level is brought up to date this often, ticks
const UPDATE_EVERY = 10;
const LEFT = 0.5 ** (UPDATE_EVERY / (HALVING_DAYS * DAY)),
  LEFT_HIDDEN = 0.5 ** (UPDATE_EVERY / (HALVING_DAYS_HIDDEN * DAY)),
  EASE_LEFT = 0.5 ** (UPDATE_EVERY / (EASE_HALVING_DAYS * DAY));
// At this level or more a cat counts as stressed. It is 4 on the Cat Stress
// Score, "very tense".
export const STRESSED = 50;
/** @param {Cat} cat */
export const isStressed = cat => cat.stress.level >= STRESSED;

// How much more easily a cat catches cat flu because of its stress: 0.7 +
// stress / 100, so a cat at 100 is 2.4 times as likely to catch it as one at 0.
// Anxious shelter cats that were not stroked were 2.4 times as likely to fall
// ill as those that were (Gourkow et al. 2014). Divided by its value at the
// average level on the 32 test maps, so that the amount of cat flu stays about
// the same and moves toward stressed cats. Kittens not yet weaned have no stress.
const AVERAGE_STRESS = 34;
/** @param {Cat} cat */
export const stressIllnessFactor = cat =>
  cat.age < WEAN_A ? 1 : (0.7 + cat.stress.level / 100) / (0.7 + AVERAGE_STRESS / 100);

// The stress a cat starts with: the resting level if it was born here or was
// here at the start.
/**
 * @param {boolean} fromOutside
 * @returns {Stress}
 */
export function newStress(fromOutside) {
  const arrival = fromOutside ? ARRIVAL_STRESS - RESTING_STRESS : 0;
  return {
    level: RESTING_STRESS + arrival,
    from: {
      trap: 0,
      vet: 0,
      dog: 0,
      coyote: 0,
      fight: 0,
      friend: 0,
      food: 0,
      person: 0,
      arrival,
      crowd: 0,
    },
    ease: { hidden: 0, friend: 0 },
    last: {},
  };
}

// Adds points to a cat's stress, up to 100 in all, and notes the cause. A
// cautious cat gets more: points x (0.5 + caution), the same factor as in
// threatRange (sim/cats.js).
/**
 * @param {Cat} cat
 * @param {StressCause} cause
 * @param {number} points
 */
function addStress(cat, cause, points) {
  const { stress } = cat,
    added = Math.min(Math.max(0, 100 - stress.level), points * (0.5 + cat.tr.cau));
  stress.level += added;
  stress.from[cause] += added;
}

// Something stressful happened to a cat. Kittens stay at the resting level
// until they are weaned.
/**
 * @param {Cat} cat
 * @param {StressEvent} event
 */
export function stressEvent(cat, event) {
  const { last } = cat.stress,
    before = last[event];
  if (cat.age < WEAN_A || (before != null && S.tick - before < EVENT_GAP)) return;
  last[event] = S.tick;
  addStress(cat, event, EVENT_POINTS[event]);
}

// Out of sight: in a building, brush pile or hedge, at a tree, or in the
// woods. Looked up here rather than read from the fields that envOf keeps
// (sim/movement.js), so that it cannot change when those are refreshed.
/** @type {(x: number, y: number) => boolean} */
export const outOfSightAt = (x, y) =>
  inShed(x, y) || atTree(x, y) || inPile(x, y) || inWoods(x, y) || inHedge(x, y);

// Called every tick for each cat; every UPDATE_EVERY ticks its stress moves
// toward the resting level, or below it in relaxed surroundings, and rises if it
// rests among cats that are not its friends.
/** @param {Cat} cat */
export function updateStress(cat) {
  if ((S.tick + cat.id) % UPDATE_EVERY !== 0 || cat.age < WEAN_A) return;
  const { stress } = cat,
    { from, ease } = stress,
    resting = (cat.sleep || !cat.moving) && !cat.inTrap,
    outOfSight = resting && outOfSightAt(cat.x, cat.y);
  let friends = 0,
    others = 0;
  if (resting)
    near(catGrid, cat.x, cat.y, CROWD_RADIUS, other => {
      if (other === cat || other.dead || other.age < WEAN_A) return;
      if (friend(cat, other) >= FRIENDSHIP || sameLine(cat, other)) friends++;
      else others++;
    });
  // How much the others bother it, 0 to 1: all the way for the least sociable
  // cat with two or more of them, not at all for the most sociable.
  const bother = clamp((1 - cat.tr.soc) / 2, 0, 1) * Math.min(1, others / 2);
  // toward the ease of its surroundings now
  const easeHidden = outOfSight ? EASE_HIDDEN * (1 - bother) : 0,
    easeFriend = friends ? EASE_FRIEND * (1 - bother) : 0;
  ease.hidden = easeHidden + (ease.hidden - easeHidden) * EASE_LEFT;
  ease.friend = easeFriend + (ease.friend - easeFriend) * EASE_LEFT;
  const left = outOfSight ? LEFT_HIDDEN : LEFT;
  let level = RESTING_STRESS - ease.hidden - ease.friend;
  for (const cause of /** @type {StressCause[]} */ (Object.keys(from)))
    level += from[cause] *= left;
  stress.level = level;
  if (bother) addStress(cat, 'crowd', (CROWD_POINTS_PER_DAY / DAY) * UPDATE_EVERY * bother);
}

// A cat died or left: it stresses each cat that has it as best friend, leaving
// out its mother and kittens, as in the cat's panel.
/** @param {Cat} gone */
export function stressFriendsOf(gone) {
  for (const cat of S.cats) {
    const friendship = friend(cat, gone);
    if (cat.dead || friendship <= FRIENDSHIP || cat.mom === gone || gone.mom === cat) continue;
    const closer = S.cats.some(
      other =>
        other !== gone && other.mom !== cat && cat.mom !== other && friend(cat, other) > friendship,
    );
    if (!closer) stressEvent(cat, 'friend');
  }
}

// What most of a cat's stress above the resting level comes from, or null if
// nothing has raised it.
/**
 * @param {Cat} cat
 * @returns {StressCause | null}
 */
export function mainStressCause(cat) {
  let main = /** @type {StressCause | null} */ (null),
    most = 0;
  for (const cause of /** @type {StressCause[]} */ (Object.keys(cat.stress.from)))
    if (cat.stress.from[cause] > most) {
      most = cat.stress.from[cause];
      main = cause;
    }
  return main;
}

// The average stress of a list of cats, kittens that are not weaned left out;
// null if there are none.
/**
 * @param {Cat[]} cats
 * @returns {number | null}
 */
export function averageStress(cats) {
  const weaned = cats.filter(cat => cat.age >= WEAN_A);
  return weaned.length
    ? weaned.reduce((total, cat) => total + cat.stress.level, 0) / weaned.length
    : null;
}
