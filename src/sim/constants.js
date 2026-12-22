//# Personality types, world size, time units, all settings (P) and their
//# defaults, toggles, presets, the seeded random generator, small helpers
//# ($ for page elements, rnd, clamp, gauss) and the speed steps.
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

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
export const TW = 1000,
  TH = 650,
  RW = 40,
  DAY = 600,
  // energy from one mouse: about an eighth of what a resting adult uses in a day (30 energy), as a real
  // mouse (about 30 kcal) is of a real cat's 220 to 275 kcal a day (Bermingham 2010; docs/SOURCES.md,
  // area 3). It was 10 until 2026-12-21 (NOTES.md).
  PREY_V = 4,
  // Speed of the final rush at prey, times the cat's walking speed (was 1.6). Real cats walk at about 0.6 m/s and gallop at 3.2 to
  // 4.3 m/s, 5 to 7 times as fast (Verdugo et al. 2013; Kim et al. 2014); 2.4 itself is a tuning guess (NOTES.md, 2026-12-22).
  RUSH_SPEED = 2.4,
  // a bird, rat or big rat is worth this many mice
  BIRD_VALUE = 1.4,
  RAT_VALUE = 1.5,
  BIG_RAT_VALUE = 2.5,
  BOUT = 8,
  CELL = 100,
  MK = 310;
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
  rate: 2,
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
export const PRIOR = {
  'Equal': [1, 1, 1, 1, 1, 1],
  'Dumped pets': [0.3, 0.8, 1, 2, 0.3, 0.6],
  'Roaming toms': [2, 1, 1.5, 0.4, 0.6, 0.4],
  'Feral-born': [0.6, 0.6, 0.8, 0.6, 1.2, 2],
};
export const PREF = {
  'Affectionate': [0.3, 0.6, 1, 1.5, 0.3, 0.3],
  'Playful': [0.5, 1.5, 1.2, 0.5, 0.3, 0.3],
  'Soft spot for shy cats': [0.2, 0.3, 0.4, 0.6, 1.2, 1.5],
  'No preference': [1, 1, 1, 1, 1, 1],
};
export const PRESETS = {
  'Equal mix': () => [1, 1, 1, 1, 1, 1],
  'Peaceful + 1 bully': () => [0, 0, 0, 1, 1, 1],
  'Bully-heavy': () => [3, 1, 1, 1, 1, 1],
};
export const $ = id => document.getElementById(id);
// SR is the random generator all simulation randomness goes through.
// reset() seeds it; a module cannot assign another module's variable, so
// other files replace it with setSR().
export let SR = Math.random;
export function setSR(next) {
  SR = next;
}
export const rnd = (a, b) => a + SR() * (b - a),
  clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const gauss = () => {
  let u = 0;
  for (let i = 0; i < 6; i++) u += SR();
  return u - 3;
};
export function mulberry(a) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// how fast the simulation runs, in steps per frame, for the Speed button
export const SPEEDS = [0.5, 1, 3, 8, 20];
