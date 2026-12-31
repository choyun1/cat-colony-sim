//# Personality types, world size, time units, all settings (P) and their
//# defaults, toggles, presets, the seeded random generator, small helpers
//# ($ for page elements, rnd, clamp, gauss) and the speed steps.
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

// @ts-check
// The six personality types. Each sets the average of a cat's traits
// (a cat's own values vary around these; see genetics.js): k name, tame
// tameness, esc readiness to fight, cau caution, soc sociability (below
// 0 avoids other cats), spd walking speed in px per tick, learn learning
// rate, sen senses (scales sight and hearing), col its color on the map.
// Ranges and units: docs/GLOSSARY.md.
export const TY = [
  {
    k: 'Bully',
    tame: 0.35,
    esc: 1,
    cau: 0.35,
    soc: 0,
    spd: 1.85,
    learn: 0.1,
    sen: 0.9,
    col: '#e5483b',
  },
  {
    k: 'Gremlin',
    tame: 0.55,
    esc: 0.7,
    cau: 0.08,
    soc: 0.5,
    spd: 2.5,
    learn: 0.45,
    sen: 0.8,
    col: '#ff9f1c',
  },
  {
    k: 'Bold',
    tame: 0.7,
    esc: 0.6,
    cau: 0.3,
    soc: 0.6,
    spd: 2.3,
    learn: 0.1,
    sen: 0.95,
    col: '#ffd84d',
  },
  {
    k: 'Mellow',
    tame: 0.9,
    esc: 0.2,
    cau: 0.5,
    soc: 0.8,
    spd: 2.0,
    learn: 0.1,
    sen: 1,
    col: '#f6efe0',
  },
  {
    k: 'Loner',
    tame: 0.2,
    esc: 0.1,
    cau: 0.6,
    soc: -0.7,
    spd: 2.15,
    learn: 0.1,
    sen: 1.15,
    col: '#a78bfa',
  },
  {
    k: 'Hider',
    tame: 0.08,
    esc: 0,
    cau: 0.95,
    soc: 0.1,
    spd: 2.2,
    learn: 0.1,
    sen: 1.3,
    col: '#6fc3df',
  },
];
// TW x TH: one patch of map, in px; RW: road width, px; DAY: ticks per
// day (a year is 4 seasons x P.slen days)
export const TW = 1000,
  TH = 650,
  RW = 40,
  DAY = 1200, // 600 until 2026-12-22 (docs/design/longer-days.md)
  // energy from one mouse: about an eighth of what a resting adult uses in a day (30 energy), as a real
  // mouse (about 30 kcal) is of a real cat's 220 to 275 kcal a day (Bermingham 2010; docs/SOURCES.md,
  // area 3). It was 10 until 2026-12-21 (NOTES.md).
  PREY_V = 4,
  // Water in prey, as a share of a full cat's water (c.hyd) for each point of energy: a mouse gives 0.04, about a
  // tenth of what a resting cat uses in a day (0.375). A real mouse of 20 g holds about 14 ml of water, 7% of the 200 ml a
  // 4 kg cat needs, and a little more is made as it is digested. Until 2026-12-31 a mouse gave 0.15
  // (notes/2026-12-31-drinking-in-passing.md).
  PREY_WATER = 0.01,
  // Below this share of its water a cat drops what it is doing and goes for a drink, however far. It was 0.3 until
  // 2026-12-31. A tuning guess.
  BADLY_THIRSTY = 0.15,
  // Speed of the final rush at prey, times the cat's walking speed (was 1.6). Real cats walk at about 0.6 m/s and gallop at 3.2 to
  // 4.3 m/s, 5 to 7 times as fast (Verdugo et al. 2013; Kim et al. 2014); 2.4 itself is a tuning guess (NOTES.md, 2026-12-22).
  RUSH_SPEED = 2.4,
  // a bird, rat, or big rat is worth this many mice
  BIRD_VALUE = 1.4,
  RAT_VALUE = 1.5,
  BIG_RAT_VALUE = 2.5,
  // energy a cat takes in one feeding at a bowl; it is also the prize cats
  // fight over at food and sets the size of fight wounds
  BOUT = 8,
  // cell size of the spatial grid for finding nearby animals, px
  CELL = 100,
  // How many mice the land holds: each habitat's weight (S.KZ) is
  // multiplied by MK x Food x (1 - Share) / 0.4, which is 310 at the
  // default Food 1 and Share 0.6. A tuning value.
  MK = 310;
// Keeping numbers right when DAY changes (docs/design/longer-days.md). Many numbers were set when a day was
// 600 ticks. Those that belong to the clock keep their value per day:
// - TICK_SCALE: how much of a 600-a-day tick one tick is worth. Multiply amounts and chances per tick by it.
// - clockTicks(n): a time that was n ticks of a 600-tick day, in ticks of the day as it is now. Use it for
//   timers and for "every n ticks" checks.
// Walking, chases, and what an animal does on the spot (a pounce, a grooming session) stay in plain ticks, so
// that they look the same on screen. With DAY at 600 both would leave every number exactly as written.
export const TICK_SCALE = 600 / DAY,
  /** @type {(ticks: number) => number} */
  clockTicks = ticks => Math.round(ticks / TICK_SCALE);
// All settings, with their defaults. What each means: docs/GLOSSARY.md
// ("Settings"); the page's controls change them.
/** @type {Settings} */
export const P = {
  k: 1,
  rmap: true,
  land: 'Mix',
  seed: 1 + Math.floor(Math.random() * 99999),
  n0: 36,
  food: 1,
  share: 0.6,
  st: 2,
  cost: 2,
  // base chance that prey escapes a pounce; 0.65 gives about 34% of pounces catching prey, near the 32%
  // filmed on feral cats (McGregor 2015; docs/SOURCES.md, area 3). It was 0.5 until 2026-12-21.
  dodge: 0.65,
  traf: 1,
  wx: true,
  rain: 0.35,
  seasons: true,
  slen: 10,
  hier: true,
  ally: true,
  road: true,
  coyote: true,
  gens: true,
  care: true,
  // with caretakers off, whether the bowls still refill by themselves (true) or stay empty (false: cats live on
  // hunting and scraps only)
  autoBowls: true,
  adopt: true,
  rate: 3,
  tnr: 4,
  tnrMode: 'Steady',
  tgt: 0.75,
  kitadopt: true,
  ac: true,
  dump: 1,
  imm: 1,
  prior: 'Equal',
  mc: false,
  armor: true,
  birds: true,
  scraps: true,
  pref: 'Affectionate',
  preset: 'Equal mix',
  bruns: 6,
  bdays: 60,
  dis: true,
  raid: true,
  pred: true,
  life: true,
  heat: true,
  rats: true,
  rabbits: true,
  voc: true,
  dust: true,
  season0: 'Spring',
  climate: 'Match landscape',
};
// the on/off settings: [setting, label, which panel group]
export const TOG = [
  ['wx', 'Weather', 'world'],
  ['raid', 'Bowl raiders', 'world'],
  ['pred', 'Other predators', 'world'],
  ['seasons', 'Seasons', 'world'],
  ['road', 'Traffic', 'world'],
  ['coyote', 'Coyotes', 'world'],
  ['heat', 'Summer heat and thirst', 'world'],
  ['rats', 'Rats', 'world'],
  ['rabbits', 'Rabbits', 'world'],
  ['birds', 'Birds', 'world'],
  ['scraps', 'Scraps', 'food'],
  ['hier', 'Hierarchy', 'cats'],
  ['ally', 'Alliances', 'cats'],
  ['gens', 'Kittens', 'cats'],
  ['voc', 'Cat calls', 'cats'],
  ['dust', 'Fight clouds', 'cats'],
  ['armor', 'Plot armor', 'cats'],
  ['care', 'Caretakers and passers-by', 'people'],
  ['autoBowls', 'Bowls refill without caretakers', 'food'],
  ['life', 'Caretaker life events', 'people'],
  ['adopt', 'Adopters', 'people'],
  ['ac', 'Animal control', 'people'],
  ['kitadopt', 'Adopt out tame kittens', 'tnr'],
  ['dis', 'Contagious disease', 'cats'],
];
// Newcomers' likely type: relative weights for the six types, in TY's
// order (Bully, Gremlin, Bold, Mellow, Loner, Hider)
/** @type {Record<string, number[]>} */
export const PRIOR = {
  'Equal': [1, 1, 1, 1, 1, 1],
  'Dumped pets': [0.3, 0.8, 1, 2, 0.3, 0.6],
  'Roaming toms': [2, 1, 1.5, 0.4, 0.6, 0.4],
  'Feral-born': [0.6, 0.6, 0.8, 0.6, 1.2, 2],
};
// which cats people favor: relative weights for the six types, in TY's
// order
/** @type {Record<string, number[]>} */
export const PREF = {
  'Affectionate': [0.3, 0.6, 1, 1.5, 0.3, 0.3],
  'Playful': [0.5, 1.5, 1.2, 0.5, 0.3, 0.3],
  'Soft spot for shy cats': [0.2, 0.3, 0.4, 0.6, 1.2, 1.5],
  'No preference': [1, 1, 1, 1, 1, 1],
};
// starting mixes of types: relative numbers of each, in TY's order
/** @type {Record<string, () => number[]>} */
export const PRESETS = {
  'Equal mix': () => [1, 1, 1, 1, 1, 1],
  'Peaceful + 1 bully': () => [0, 0, 0, 1, 1, 1],
  'Bully-heavy': () => [3, 1, 1, 1, 1, 1],
};
// a page element by its id
/** @param {string} id */
export const $ = id => document.getElementById(id);
// SR is the random generator all simulation randomness goes through.
// reset() seeds it; a module cannot assign another module's variable, so
// other files replace it with setSR().
export let SR = Math.random;
/** @param {() => number} next */
export function setSR(next) {
  SR = next;
}
// a number drawn evenly between low and high; a value held between low
// and high
/**
 * @param {number} low
 * @param {number} high
 */
export const rnd = (low, high) => low + SR() * (high - low),
  /** @type {(value: number, low: number, high: number) => number} */
  clamp = (value, low, high) => Math.max(low, Math.min(high, value));
// A roughly normal random number, mean 0: the sum of 6 even draws, minus
// 3. Its standard deviation is sqrt(6 / 12) = 0.71, not 1, and it never
// goes past +-3.
export const gauss = () => {
  let sum = 0;
  for (let i = 0; i < 6; i++) sum += SR();
  return sum - 3;
};
// A seeded random generator (the widely used "mulberry32"): returns a
// function giving numbers from 0 to 1, the same sequence for the same
// seed. The map and the simulation each get their own.
/**
 * @param {number} seed
 * @returns {() => number}
 */
export function mulberry(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// how fast the simulation runs, in steps per frame, for the Speed slider
export const SPEEDS = [0.5, 1, 3, 8, 20];

// How long a cat, mouse, or rabbit stands still after running from something,
// in ticks (0.75 s on screen at 20 ticks a second). Without it an animal
// forgot the danger as soon as it was out of range, turned back toward it, and
// ran again, several times a second. That animals wait after a flight before
// they go on is known; the length is a guess, chosen for how it looks
// (notes/2026-12-30-animals-dithering.md).
export const PAUSE = 15;
