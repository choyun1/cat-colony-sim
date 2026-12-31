//# The archive of every cat that has lived, and bodies left behind.
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

// @ts-check
import { TY, SR } from './constants.js';
import { S } from './shared-state.js';
import { LY } from './map/tiles.js';
import { tileOf, tileOrigin, inRoad, inWoods } from './routing.js';
import { inPile, inHedge } from './weather.js';
import { ADULT } from './disease-and-life-cycle.js';
import { addAnnoyance } from './people.js';
import { shelterFor } from './movement.js';

// ---------- archive: every cat that has lived here, for family trees, female lines, and the CSV export ----------
// Adds a cat to the archive (S.arch, by id) the first time it is seen,
// which for a kitten or a newcomer is the tick it is born or arrives,
// and returns its entry. The entry keeps what the family tree and export
// need, and links the cat into its parents' lists of kittens.
/**
 * @param {Cat} cat
 * @returns {ArchivedCat}
 */
export function archiveAdd(cat) {
  if (!S.arch) S.arch = new Map();
  let entry = S.arch.get(cat.id);
  if (entry) return entry;
  const mother = cat.mom || null;
  entry = {
    id: cat.id,
    t: cat.t,
    fem: cat.fem,
    coat: cat.coat ? cat.coat.name : '',
    col: TY[cat.t].col,
    momId: mother ? mother.id : null,
    dadId: cat.dadId ?? null,
    line: cat.line,
    born: S.tick - cat.age,
    seen: S.tick,
    // a cat with no mother here was there at the start (tick 0 or 1), was
    // dumped, or moved in
    origin: mother ? 'born here' : S.tick < 2 ? 'founder' : cat.pet ? 'dumped pet' : 'moved in',
    died: null,
    cause: null,
    kids: [],
    name: cat.mc ? cat.mc.name : null,
    nick: cat.nick || null,
    tr: { ...cat.tr },
    neut: !!cat.neut,
    age: cat.age,
  };
  S.arch.set(cat.id, entry);
  archivedLooks.set(entry, { id: cat.id, coat: cat.coat, hero: cat.hero });
  for (const parentId of [entry.momId, entry.dadId])
    if (parentId != null) {
      const parent = S.arch.get(parentId);
      if (parent) parent.kids.push(cat.id);
    }
  return entry;
}

// What the portrait of an archived cat needs (ui/cat-looks.js), or null.
// Kept beside the archive and not in it, since the entry has the coat's name
// and the colony's state need not grow for a picture. An entry in a copied
// state, such as a saved game, has none.
/** @type {WeakMap<ArchivedCat, { id: number, coat: Coat, hero: boolean }>} */
const archivedLooks = new WeakMap();
/** @param {ArchivedCat} entry */
export const archivedLook = entry => archivedLooks.get(entry) || null;

// Leaves a dead cat's body on the map (S.bodies), where scavengers can eat
// it and people may find it.
/** @param {Cat} cat */
export function leaveBody(cat) {
  if (!S.bodies) S.bodies = [];
  // A cat dying of illness, old age, hunger, thirst, or a fight injury
  // (not in a nest) crawls into cover first with chance 0.65.
  const hidden =
    ['Disease', 'Cat flu', 'FeLV', 'Old age', 'Starved', 'Dehydration', 'Fight injury'].includes(
      /** @type {string} */ (cat.dead),
    ) &&
    !cat.nest &&
    SR() < 0.65;
  let x = cat.x,
    y = cat.y;
  if (hidden) {
    const shelter = shelterFor(cat);
    if (shelter && Math.hypot(shelter[0] - x, shelter[1] - y) < 200) {
      x = shelter[0];
      y = shelter[1];
    }
  }
  // Where the body lies: on the road; in a yard (in the open, or near the
  // house (170 px) or a shed (110 px) unless hidden); or in cover.
  const tileIndex = tileOf(x, y),
    layout = LY[tileIndex],
    [originX, originY] = tileOrigin(tileIndex),
    onRoad = inRoad(x, y),
    nearBuilding =
      Math.hypot(x - originX - layout.house[0], y - originY - layout.house[1]) < 170 ||
      layout.sheds.some(
        (/** @type {{ x: number, y: number, w: number, h: number }} */ shed) =>
          Math.hypot(x - originX - shed.x - shed.w / 2, y - originY - shed.y - shed.h / 2) < 110,
      );
  const spot = onRoad
    ? 'road'
    : (!hidden && !inWoods(x, y) && !inHedge(x, y) && !inPile(x, y)) || (nearBuilding && !hidden)
      ? 'yard'
      : 'cover';
  S.bodies.push({
    x,
    y,
    ti: tileIndex,
    t: S.tick,
    food: cat.age < ADULT ? 6 : 22, // food left for scavengers
    kit: cat.age < ADULT,
    id: cat.id,
    cause: cat.dead,
    spot,
    col: cat.coat ? cat.coat.base : '#888',
    fresh: true,
  });
  S.bodyN = (S.bodyN || 0) + 1;
  // a body in the open annoys the neighbors (more for an adult)
  if (spot !== 'cover') addAnnoyance(x, y, tileIndex, 'body', cat.age < ADULT ? 18 : 30, 1.3);
}

// The nearest body or leftover prey (S.left) with food left, within
// radius of (x, y) and on patch tileIndex if given, as [item, distance];
// null if none.
/**
 * @param {number} x
 * @param {number} y
 * @param {number} radius
 * @param {number} [tileIndex]
 * @returns {[Remains, number] | null}
 */
export function bodyNear(x, y, radius, tileIndex) {
  /** @type {Remains | null} */
  let best = null,
    bestDistance = radius;
  for (const remains of (S.bodies || []).concat(S.left || [])) {
    if (remains.gone || remains.food <= 0 || (tileIndex != null && remains.ti !== tileIndex))
      continue;
    const distance = Math.hypot(remains.x - x, remains.y - y);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = remains;
    }
  }
  return best ? [best, bestDistance] : null;
}

// Records a cat's death in its archive entry, with a snapshot of its
// last state (body condition, energy, skill, road fear, traits, health)
// and, for Noki & Meko, their diary.
/** @param {Cat} cat */
export function archiveDeath(cat) {
  const entry = archiveAdd(cat);
  entry.died = S.tick;
  entry.cause = cat.dead;
  entry.neut = !!cat.neut;
  if (cat.nick) entry.nick = cat.nick;
  entry.age = cat.age;
  entry.last = {
    bc: cat.bc ?? 1,
    E: cat.E,
    sk: cat.sk,
    rf: cat.rf || 0,
    tr: { ...cat.tr },
    health:
      [
        cat.uri > 0 ? 'cat flu' : '',
        cat.felv ? 'FeLV+' : '',
        cat.fiv ? 'FIV+' : '',
        cat.vacc ? 'vaccinated' : '',
        cat.wound > 0.15 ? (cat.abscess ? 'abscess' : 'wounded') : '',
        cat.old > 0 ? 'elderly' : '',
        cat.hyd != null && cat.hyd < 0.2 ? 'dehydrated' : '',
        cat.preg > 0 ? 'pregnant' : '',
      ]
        .filter(Boolean)
        .join(', ') || 'healthy',
  };
  if (cat.mc) {
    entry.log = cat.mc.log.slice(0, 14);
    entry.st = { ...cat.mc.st };
  }
}

// What became of the kittens born here: how many grew up, and how many died
// before that. Kittens still growing are left out, and so are those that were
// adopted, removed, or left first.
export function kittenFates() {
  let grewUp = 0,
    died = 0;
  for (const entry of S.arch ? S.arch.values() : []) {
    if (entry.origin !== 'born here') continue;
    if ((entry.died ?? S.tick) - entry.born >= ADULT) grewUp++;
    else if (
      entry.died != null &&
      !['Adopted', 'Removed', 'Dispersed'].includes(/** @type {string} */ (entry.cause))
    )
      died++;
  }
  return { grewUp, died };
}

// The name shown for an archived cat: its story name, its nickname in
// quotes, or its type and number ("Hider #12").
/** @param {ArchivedCat | null | undefined} entry */
export const archiveName = entry =>
  entry
    ? entry.name || (entry.nick ? '“' + entry.nick + '”' : TY[entry.t].k + ' #' + entry.id)
    : '';

// Generation in the female line: 0 for a cat whose mother is not in the
// archive, else the mother's generation + 1. Cached in generations, not
// in the entry: the panels ask for generations while drawing, and drawing
// must not change the simulation's state (NOTES.md, 2026-12-22).
/** @type {WeakMap<ArchivedCat, number>} */
const generations = new WeakMap();
/**
 * @param {ArchivedCat | null | undefined} entry
 * @returns {number}
 */
export function archiveGeneration(entry) {
  if (!entry) return 0;
  if (generations.has(entry)) return /** @type {number} */ (generations.get(entry));
  const mother = entry.momId != null ? S.arch.get(entry.momId) : null;
  const generation = mother ? archiveGeneration(mother) + 1 : 0;
  generations.set(entry, generation);
  return generation;
}
