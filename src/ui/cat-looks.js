//# Drawing, part 6: how each cat looks: its portrait for the panels, and the same
//# cat from above for the map.
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

// @ts-check
import { P, TY, clamp, mulberry } from '../sim/constants.js';
import { ADULT, WEAN_A } from '../sim/disease-and-life-cycle.js';
import { S } from '../sim/shared-state.js';

// Both drawings use the same head and markings, so that they match. The colors come
// from the cat's coat genes (coatOf, sim/genetics.js). The rest is either chance,
// fixed for each cat, or plain to see: a kitten, an unneutered tom, a tipped ear. A
// look never shows a trait, so a sleepy look means nothing. Drawing a cat draws no
// random number from SR and stores nothing on the cat, so it cannot change the
// colony (docs/design/cat-looks.md). Clowder City uses this file too; it was first
// written there.

/**
 * What stays the same about a cat for life. Lengths are in hundredths of the
 * portrait's width.
 * @typedef {object} CatLook
 * @property {{ top: number, cheek: number, jaw: number, chin: number, tall: number, taper?: number }} head
 *   half its width at four heights, its height as a share of the usual one, and how
 *   wide the face still is below the eyes, as a share of the cheeks (0.985 if left out)
 * @property {{ height: number, inner: number, out: number, round: number }} ears
 * @property {{ color: string, size: number, open: number, tilt: number, pupil: number, sleepy: boolean, apart: number, y: number }} eye
 * @property {{ color: string, wide: number, y: number, muzzle: number }} nose
 * @property {number} marks which pattern of stripes, patches, or white, from 0 to 11
 * @property {boolean} [thinCheekStripes] a classic tabby with these in place of the
 *   usual swirl on each cheek
 * @property {boolean} flip whether the pattern is mirrored
 * @property {{ x: number, y: number, size: number, turn: number }} shift where the patches and the white are
 * @property {number} fluffy 0 for short hair, up to 1 for the longest
 * @property {{ long: number, wide: number, tail: number, curl: number }} body on the
 *   map, as shares of the usual one; curl is how far the tail bends
 */
/**
 * Marks that a page may keep track of; the simulator itself has none.
 * @typedef {object} CatWear
 * @property {number} tail how far the end of the tail is bent, in radians
 * @property {number} nicks in the right ear, 0 to 2
 * @property {boolean} broken whiskers on the right side
 * @property {number} droop of the whiskers, 0 to 1
 */
/**
 * What shows of a cat's age, sex, and history.
 * @typedef {{ kitten: boolean, blueEyes: boolean, female: boolean, neutered: boolean, wear?: CatWear | null }} CatState
 */
/**
 * One shape of a cat's head: a path, its colors, and, for a marking, the matrix
 * that moves it. Markings only show inside the head.
 * @typedef {{ d: string, fill?: string, stroke?: string, width?: number, opacity?: number, matrix?: number[] }} HeadShape
 */
/**
 * How a cat is on the map right now.
 * @typedef {object} CatFigure
 * @property {CatShape} shape
 * @property {number} size half its width with the fur, in map px
 * @property {number} thin 1 when well fed, less when thin
 * @property {number} [lean] how far the body is turned to one side, in radians
 * @property {number} [eyeSize] 1, or more for a cat that is small on the screen
 * @property {'still' | 'moving' | 'body' | 'head'} [part] only the body and head of an awake
 *   cat, only its paws and tail, only the head, or all but the head; everything if left out
 */
/**
 * Where the parts of a cat are, in half widths, with its head toward -y. Two shapes can be
 * mixed number by number, which is how a cat goes from one to the other.
 * @typedef {object} CatShape
 * @property {number[]} trunk its middle and its two radii
 * @property {number[]} head its middle, and how far it is turned
 * @property {number[]} tail where it starts, the point it bends toward, and where it ends
 * @property {number[][]} legs left front, right front, left hind, and right hind, each like the tail
 * @property {number} legWidth
 * @property {number} closed 1 when the eyes are closed
 * @property {number} lift how far it is off the ground
 * @property {boolean} [tailOver] whether the tail lies over the body
 * @property {boolean} [pawOver] whether the right front paw is over the head
 * @property {boolean} [banded] whether a tabby's legs show their bands
 */
/**
 * What the shapes need to know of a cat's build.
 * @typedef {{ long: number, build: number, curl: number, side: number, end: number }} CatBuild
 */
/**
 * Where an awake cat is in its walk.
 * @typedef {object} CatMotion
 * @property {number} step strides taken so far; the part after the point is where it is in this one
 * @property {number} gait 0 when it stands, 1 when it walks
 * @property {number} sway how far the tail is to one side, in half widths
 */
/**
 * What is needed of a cat to know its look: a Cat, or what the archive keeps.
 * @typedef {{ id: number, coat: Coat, hero?: boolean }} LookOwner
 */

/**
 * A smooth closed outline through these points of the right half of a face,
 * from the crown down to the chin, and the same ones mirrored.
 * @param {number[][]} half
 */
function outline(half) {
  const points = [
      ...half,
      ...half
        .slice(1, -1)
        .reverse()
        .map(([x, y]) => [100 - x, y]),
    ],
    at = (/** @type {number} */ i) => points[(i + points.length) % points.length];
  let path = `M${half[0].join(' ')}`;
  for (let i = 0; i < points.length; i++) {
    const [before, from, to, after] = [at(i - 1), at(i), at(i + 1), at(i + 2)],
      near = from.map((x, axis) => x + (to[axis] - before[axis]) / 6),
      far = to.map((x, axis) => x - (after[axis] - from[axis]) / 6);
    path += `C${[...near, ...far, ...to].map(x => x.toFixed(1)).join(' ')}`;
  }
  return path + 'z';
}

const FACE_INK = '#2b1d2e',
  WHITE_FUR = '#f7f2ea',
  EYE_COLORS = ['#a9bf4a', '#7fae5e', '#e0bb3f', '#d98b2b', '#c9a94a'],
  KITTEN_EYES = '#7fb0d0',
  PUPIL = '#17120f',
  LID_ON_DARK = '#b9b2a4', // closed eyes of a cat with a dark coat
  BLUE_EYES = '#7fb6dc';

// Kinds of heads, with how common each is: half the width at the top, the cheeks,
// the jaw, and the chin, and the height as a share of the usual one. All guesses.
const HEAD_KINDS = [
  { share: 4, top: 26, cheek: 36, jaw: 28, chin: 12, tall: 1 }, // usual
  { share: 3, top: 28.5, cheek: 38, jaw: 32.5, chin: 16, tall: 0.94 }, // round
  { share: 3, top: 27, cheek: 33.5, jaw: 20.5, chin: 8, tall: 1.03 }, // wedge
  { share: 2, top: 29, cheek: 35, jaw: 33, chin: 19, tall: 1 }, // square
  { share: 2, top: 26, cheek: 39.5, jaw: 32, chin: 14, tall: 0.88 }, // broad
  { share: 2, top: 23.5, cheek: 30.5, jaw: 23.5, chin: 11, tall: 1.1 }, // long
];

/**
 * What stays the same about a cat for life.
 * @param {() => number} random
 * @param {Coat} coat
 * @returns {CatLook}
 */
export function makeCatLook(random, coat) {
  const pick = (/** @type {any[]} */ list) => list[Math.floor(random() * list.length)],
    between = (/** @type {number} */ low, /** @type {number} */ high) =>
      low + random() * (high - low),
    head = pick(HEAD_KINDS.flatMap(kind => Array(kind.share).fill(kind))),
    cheek = head.cheek + between(-1.5, 1.5),
    size = between(0.86, 1.2);
  return {
    head: {
      top: head.top + between(-1.5, 1.5),
      cheek,
      jaw: head.jaw + between(-2, 2),
      chin: head.chin + between(-2, 2),
      tall: head.tall + between(-0.035, 0.035),
    },
    ears: {
      height: between(11, 22), // above the head
      inner: between(6, 13), // from the middle to where they start
      out: between(23, 38), // from the middle to the tip
      round: between(1.5, 7),
    },
    eye: {
      color: coat.white === 2 && random() < 0.2 ? BLUE_EYES : pick(EYE_COLORS),
      size,
      open: between(0.78, 1.18), // from narrow to round
      tilt: between(-1, 15),
      pupil: between(1.7, 5),
      sleepy: random() < 0.25,
      apart: clamp(cheek * between(0.4, 0.5), size * 8.5 + 3.5, 19),
      y: between(50.5, 57),
    },
    nose: {
      color: pick(['#d9807a', '#c56a68', coat.white ? '#e79a94' : '#4a3338']),
      wide: between(0.75, 1.4),
      y: between(64, 69.5),
      muzzle: between(0.8, 1.35),
    },
    marks: Math.floor(random() * 12),
    flip: random() < 0.5,
    shift: {
      x: between(-6, 6),
      y: between(-4, 5),
      size: between(0.82, 1.22),
      turn: between(-0.24, 0.24),
    },
    fluffy: random() < 0.3 ? between(0.4, 1) : 0,
    // The width varies less, since a narrow cat should mean a thin one.
    body: {
      long: between(0.88, 1.16),
      wide: between(0.93, 1.1),
      tail: random() < 0.03 ? 0.3 : between(0.75, 1.2), // a few have a short stump
      curl: between(0.3, 1.5),
    },
  };
}

// Markings for a head that is 72 wide and 66 high around (50, 56). They run past
// its edge, since only what is inside it shows. A mirrored, moved, or turned one
// still reaches the edge.
const FOREHEADS = [
    'M50 22v15M43 23l2 14M57 23l-2 14M36 26l3 10M64 26l-3 10',
    'M50 22v10M36 38l3-8 5.5 9L50 33l5.5 6 5.5-9 3 8',
    'M46 22v17M54 22v17M38 25l2.5 11M62 25l-2.5 11',
    'M50 22v19M42 23c0 9 3 10 3 15M58 23c0 9-3 10-3 15M34 28l4 8M66 28l-4 8',
  ],
  PATCHES = [
    'M50-20H120V55C78 62 66 56 62 46 59 38 52 34 50-20zM-20 62C24 64 32 70 34 82L30 120H-20z',
    'M50-20H-20V120H56C44 74 55 62 47 50 42 42 53 34 50-20z',
    'M30 28C36 22 44 20 52 18 50 34 42 46 28 44zM120 58C80 74 72 82 62 120 58 76 70 62 120 58zM60-20C64 28 68 34 76 36L120 30V-20z',
    'M50 50C62 40 78 42 120 46V120H60C52 76 46 62 50 50zM-20 48C20 40 28 34 34-20L-20-20z',
    'M36 34C42 30 48 34 46 40 42 46 34 42 36 34zM60 24C68 26 72 34 66 38 58 38 54 28 60 24zM68 56C76 54 84 60 78 68 70 70 62 62 68 56zM24 60C32 58 36 66 30 74 22 76 18 66 24 60zM54 76C60 72 68 78 62 88 54 90 50 82 54 76zM16 36C24 38 28 46 20 50L8 46z',
    'M-20-20H120V40C84 36 74 50 62 44 54 38 48 50 40 44 28 38 20 52-20 50zM40 80C50 76 58 84 56 120H30z',
  ],
  SOME_WHITE = [
    'M50 40C53 52 61 58 67 66 72 82 66 110 50 110 34 110 28 82 33 66 39 58 47 52 50 40z',
    'M50 60C60 60 67 67 66 78 64 100 57 110 50 110 43 110 36 100 34 78 33 67 40 60 50 60z',
    'M47-20C48 40 46 50 34 62 22 80 30 120 50 120 70 120 78 80 66 62 54 50 53 40 54-20z',
    'M50 50C58 54 76 58 90 62V120H34C30 84 34 76 36 70 38 60 44 52 50 50z',
    'M50 76C56 75 61 79 62 85L64 120H36L38 85C39 79 44 75 50 76z',
    'M44 26C50 34 47 50 42 60 30 66 28 84 34 120H62C72 90 70 70 58 62 52 50 56 36 50 24z',
  ],
  // the coat's own color is left on top of the head
  MOSTLY_WHITE = [
    'M50 34C54 50 70 60 120 60V120H-20V60C30 60 46 50 50 34z',
    'M-20-20H44C52 40 62 56 120 62V120H-20z',
    'M36-20H64C60 44 74 56 120 54V120H-20V54C26 56 40 44 36-20z',
    'M-20 34L22 38C32 44 60 46 120 48V120H-20z',
    'M-20-20H120V120H-20zM58 22C70 20 82 30 78 42 68 46 56 36 58 22z',
    'M-20-20H120V120H-20zM30 24C38 20 46 26 42 34 34 40 26 34 30 24zM66 28C74 28 78 38 72 42 64 40 62 32 66 28z',
  ];

const UNWORN = { tail: 0, nicks: 0, broken: false, droop: 0 };
/**
 * The edge of an ear from one corner to another, with small notches in it.
 * @param {number[]} from
 * @param {number[]} to
 * @param {number[]} inside a point in the ear
 * @param {number} nicks
 */
const nicked = (from, to, inside, nicks) => {
  const along = (/** @type {number} */ part, /** @type {number} */ deep) =>
    from
      .map((v, axis) => {
        const edge = v + (to[axis] - v) * part;
        return (edge + (inside[axis] - edge) * deep).toFixed(1);
      })
      .join(' ');
  return [0.52, 0.24]
    .slice(0, nicks)
    .reverse()
    .map(at => `L${along(at - 0.09, 0)}L${along(at + 0.02, 0.5)}L${along(at + 0.1, 0)}`)
    .join('');
};

/**
 * The parts of the head that the portrait and the map share, back to front.
 * @param {Coat} coat
 * @param {CatLook} look
 * @param {CatState} state
 * @returns {{ ears: HeadShape[], ruff: HeadShape[], head: string, marks: HeadShape[], crown: number, tall: number, top: number, cheek: number, jaw: number, chin: number }}
 */
function headOf(coat, look, { kitten, female, neutered, wear }) {
  // a grown tom has full cheeks, a kitten a small head
  const isTom = !kitten && !female && !neutered,
    tall = 33 * look.head.tall * (kitten ? 0.9 : 1),
    half = (/** @type {number} */ width, tom = 1) => width * (kitten ? 0.88 : isTom ? tom : 1),
    cheek = half(look.head.cheek, 1.07),
    crown = 56 - tall,
    n = (/** @type {number} */ x) => Number(x.toFixed(1)),
    nicks = wear ? wear.nicks : 0,
    head = outline([
      [50, crown],
      [50 + half(look.head.top) * 0.6, crown + tall * 0.1],
      [50 + half(look.head.top) * 1.08, crown + tall * 0.42],
      [50 + cheek * 0.975, 51],
      [50 + cheek * (look.head.taper ?? 0.985), 61],
      [50 + half(look.head.jaw, 1.12), 56 + tall * 0.6],
      [50 + half(look.head.chin), 56 + tall * 0.95],
      [50, 56 + tall],
    ]),
    furColor = coat.white === 2 ? WHITE_FUR : coat.base,
    /** @type {HeadShape[]} */
    ears = [],
    /** @type {HeadShape[]} */
    ruff = [],
    /** @type {HeadShape[]} */
    marks = [];

  for (const side of [-1, 1]) {
    // from the outer edge of an ear to its tip and the inner edge
    const { height, inner, out, round } = look.ears,
      x = (/** @type {number} */ v) => 50 + side * v,
      outer = [x(half(look.head.top) * 1.12), crown + tall * 0.6],
      tip = [x(half(Math.min(out, look.head.top + 9))), Math.max(3, crown - height)],
      start = [x(half(inner)), crown + 5],
      toward = (
        /** @type {number[]} */ from,
        /** @type {number[]} */ to,
        /** @type {number} */ part,
      ) => from.map((v, axis) => n(v + (to[axis] - v) * part)).join(' '),
      color =
        coat.patch && side < 0 === ((look.marks % 2 === 1) !== look.flip) ? coat.patch : coat.base,
      // Neutered street cats have the tip of the left ear cut straight, so that
      // it can be seen from afar. That ear is on the right of the picture.
      isTipped = neutered && side > 0,
      cut = isTipped ? 0.17 : round / 30,
      top = `${toward(tip, outer, cut)}${isTipped ? 'L' : `Q${toward(tip, tip, 0)} `}${toward(tip, start, cut * 1.2)}`,
      middle = [(outer[0] + start[0]) / 2, (outer[1] + start[1]) / 2 - 3],
      low = [outer, start].map(end => end.map((v, axis) => v + (middle[axis] - v) * 0.42)),
      inside = tip.map((v, axis) => v + (middle[axis] - v) * (isTipped ? 0.32 : 0.24));
    ears.push(
      {
        d: `M${outer.map(n).join(' ')}${side < 0 ? nicked(outer, tip, middle, nicks) : ''}L${top}L${start.map(n).join(' ')}z`,
        fill: color,
      },
      {
        d: `M${low[0].map(n).join(' ')}L${inside.map(n).join(' ')}L${low[1].map(n).join(' ')}z`,
        fill: '#e8a7a0',
      },
    );
    if (look.fluffy > 0.5)
      ears.push({
        d: `M${n(start[0] + side * 2)} ${n(start[1])}L${toward(start, inside, 0.75)}M${n(start[0] + side * 5)} ${n(start[1])}L${toward(middle, inside, 0.55)}`,
        stroke: coat.white ? WHITE_FUR : '#efe2d2',
        width: 1.8,
      });
  }
  if (look.fluffy) {
    // tufts of the cheeks, from the ears down to the chin
    const tufts = [
      [-5, 44],
      [9, 67],
      [1, 68],
      [6, 79],
      [-3, 78],
      [-1, 89],
      [-11, 84],
    ].map(([out, y], i) => [cheek + (i % 2 ? out * look.fluffy : Math.min(out, 0) - 1), y]);
    for (const side of [-1, 1])
      ruff.push({
        d: `M50 40L${tufts.map(([x, y]) => `${n(50 + side * x)} ${n(y)}`).join('L')}L50 84z`,
        fill: furColor,
      });
  }

  // moved from the usual head to this one, and for patches and white a bit further
  const wide = (cheek / 36) * (look.flip ? -1 : 1),
    high = tall / 33,
    fit = [wide, 0, 0, high, 50 - 50 * wide, 56 - 56 * high],
    { x, y, size, turn } = look.shift,
    [cos, sin] = [Math.cos(turn) * size, Math.sin(turn) * size],
    moved = [
      ...[cos * wide, sin * high, -sin * wide, cos * high],
      50 + (x - 50 * cos + 56 * sin) * wide,
      56 + (y - 50 * sin - 56 * cos) * high,
    ],
    from = (/** @type {string[]} */ list) => list[look.marks % list.length];
  if (coat.patch) marks.push({ d: from(PATCHES), fill: coat.patch, matrix: moved });
  if (coat.stripe) {
    const stroke = coat.stripe;
    if (coat.mack)
      marks.push({
        d: `${from(FOREHEADS)}M12 55l15 3.5M88 55l-15 3.5M12 64l16 .5M88 64l-16 .5M14 73l16-3M86 73l-16-3`,
        ...{ stroke, width: 2.1 + (look.marks % 3) * 0.6, matrix: fit },
      });
    else
      marks.push(
        {
          d: 'M39 37C38 29 43 28 45 34L50 40 55 34C57 28 62 29 61 37',
          ...{ stroke, width: 3.4 + (look.marks % 3) * 0.7, matrix: fit },
        },
        {
          // on a face that narrows, the swirl sits at the edge like a shadow and
          // makes the cheeks look hollow
          d: look.thinCheekStripes
            ? 'M10 54.5L25 58M90 54.5L75 58M10 63.5L25 65M90 63.5L75 65'
            : 'M12 58C23 57 27 62 24 71M88 58C77 57 73 62 76 71',
          ...{
            stroke,
            width: look.thinCheekStripes ? 2.2 : 4 + (look.marks % 2),
            matrix: fit,
          },
        },
      );
  }
  if (coat.white)
    marks.push({
      d: from(coat.white === 2 ? MOSTLY_WHITE : SOME_WHITE),
      fill: WHITE_FUR,
      matrix: moved,
    });
  return {
    ears,
    ruff,
    head,
    marks,
    crown,
    tall,
    top: half(look.head.top),
    cheek,
    jaw: half(look.head.jaw, 1.12),
    chin: half(look.head.chin),
  };
}

let portraitsMade = 0;
/**
 * A cat's face as SVG text.
 * @param {Coat} coat
 * @param {CatLook} look
 * @param {CatState} state
 */
export function portrait(coat, look, state) {
  const { eye, nose } = look,
    { kitten } = state,
    { ears, ruff, head, marks } = headOf(coat, look, state),
    n = (/** @type {number} */ x) => Number(x.toFixed(2)),
    isDark = coat.base === '#2b2623',
    isMostlyWhite = coat.white === 2,
    drawn = (/** @type {HeadShape} */ { d, fill, stroke, width, opacity, matrix }) =>
      `<path d="${d}" fill="${fill ?? 'none'}"${fill ? ' fill-rule="evenodd"' : ''}${stroke ? ` stroke="${stroke}" stroke-width="${n(width ?? 1)}" stroke-linecap="round"` : ''}${opacity ? ` opacity="${opacity}"` : ''}${matrix ? ` transform="matrix(${matrix.map(n).join(' ')})"` : ''}/>`,
    line = (
      /** @type {string} */ d,
      /** @type {number} */ width,
      /** @type {string} */ stroke,
      opacity = 1,
    ) => drawn({ d, width, stroke, opacity }),
    // each portrait on the page needs a name of its own: a second one with the same
    // name would use the first one's outline, and lose it when that one is hidden
    clip = `cat-head-${++portraitsMade}`,
    rim = isDark || coat.patch ? '#0f0b0d' : FACE_INK,
    grown = kitten ? 0.92 : 1,
    eyeAt = (/** @type {1 | -1} */ side) =>
      `<g transform="translate(${n(50 + side * eye.apart * grown)} ${n(eye.y + (kitten ? 2.5 : 0))}) rotate(${n(-side * eye.tilt)}) scale(${n(eye.size * (kitten ? 1.1 : 1))} ${n(eye.size * eye.open * (kitten ? 1.15 : 1))})">` +
      `<path d="M-8.5 1C-5-7.5 5-7.5 8.5-.5 5 7.5-5 7.5-8.5 1z" fill="${state.blueEyes ? KITTEN_EYES : eye.color}" stroke="${rim}" stroke-width="1.8"/>` +
      '<path d="M-6 3.5C-3 6 3 6 6 3.2 3 4.6-3 4.6-6 3.5z" fill="#fff" opacity="0.3"/>' +
      `<ellipse rx="${n(eye.pupil + (kitten ? 0.6 : 0))}" ry="5.2" fill="#120c10"/><circle cx="2" cy="-2.4" r="1.6" fill="#fff"/>` +
      (eye.sleepy && !kitten
        ? `<path d="M-9 0C-5.5-8.5 5.5-8.5 9-.5 5-3.8-5-3.8-9 0z" fill="${rim}"/>`
        : '') +
      '</g>',
    isDarkMuzzle = isDark && !coat.white,
    y = nose.y,
    // half the width of the nose and of the mouth
    w = n(4.5 * nose.wide * grown),
    m = n(8.5 * nose.muzzle * grown),
    at = (/** @type {number} */ x, /** @type {number} */ down) => `${n(50 + x)} ${n(y + down)}`,
    { broken, droop } = state.wear ?? UNWORN,
    whiskers = [-1, 1]
      .flatMap(side =>
        [
          [4, 1, 20],
          [7.5, 10, 19],
        ].map(([from, to, long], i) => {
          // broken on the right side of the cat, the upper one most
          const part = broken && side < 0 ? [0.3, 0.55][i] : 1,
            start = side * m * 2,
            end = from + (to - from) * part;
          return `M${at(start, from)}Q${at(start + side * long * part * 0.6, (from + end) / 2 - droop * 2)} ${at(start + side * long * part, end + droop * 7)}`;
        }),
      )
      .join('');
  // Under white, the color of the coat would show as a thin rim. It is drawn a
  // little smaller there.
  return (
    `<svg viewBox="0 0 100 100" aria-hidden="true"><clipPath id="${clip}"><path d="${head}"/></clipPath>` +
    `${[...ears, ...ruff].map(drawn).join('')}<path d="${head}" fill="${coat.base}"${isMostlyWhite ? ' transform="translate(.75 .84) scale(.985)"' : ''}/><g clip-path="url(#${clip})">${marks.map(drawn).join('')}</g>` +
    (coat.white
      ? ''
      : `<ellipse cx="50" cy="${n(y + 7)}" rx="${n(m * 1.65)}" ry="${n(8 + nose.muzzle * 1.5)}" fill="#fff" opacity="${isDarkMuzzle ? 0.08 : 0.2}"/>`) +
    `${eyeAt(-1)}${eyeAt(1)}<path d="M${at(-w, 0)}C${at(-w * 0.45, -1)} ${at(w * 0.45, -1)} ${at(w, 0)} ${at(w * 0.9, 3)} ${at(w * 0.3, 5)} ${at(0, 5)} ${at(-w * 0.3, 5)} ${at(-w * 0.9, 3)} ${at(-w, 0)}z" fill="${nose.color}"/>` +
    line(
      `M${at(0, 5)}v2.5C${at(-1, 11.5)} ${at(-m * 0.7, 12)} ${at(-m, 9.5)}M${at(0, 7.5)}C${at(1, 11.5)} ${at(m * 0.7, 12)} ${at(m, 9.5)}`,
      1.8,
      isDarkMuzzle ? '#0f0b0d' : FACE_INK,
    ) +
    line(whiskers, 0.9, isDark && !isMostlyWhite ? '#d8d2cc' : '#fff', 0.8) +
    '</svg>'
  );
}

// ---------- on the map ----------
// Markings of the body, for one that is 2 long and 1.4 wide around (0, 0), with
// the head up. As on the face, there is one of these for each of the patterns.
/** @type {number[][][]} x, y, and the two radii */
const BODY_PATCHES = [
    [[-0.4, -0.3, 0.45, 0.5], [0.4, 0.45, 0.4, 0.4]], // prettier-ignore
    [[0.55, 0, 0.6, 1.1]], // prettier-ignore
    [[-0.35, 0.5, 0.5, 0.4], [0.35, -0.35, 0.35, 0.3], [0.45, 0.75, 0.25, 0.25]], // prettier-ignore
    [[0, -0.6, 0.8, 0.4], [-0.3, 0.65, 0.35, 0.35]], // prettier-ignore
    [[-0.3, -0.5, 0.2, 0.2], [0.3, -0.15, 0.24, 0.2], [-0.25, 0.2, 0.22, 0.26], [0.25, 0.6, 0.2, 0.24], [-0.3, 0.8, 0.18, 0.15]], // prettier-ignore
    [[0, 0.65, 0.8, 0.5], [-0.4, -0.4, 0.3, 0.25]], // prettier-ignore
  ],
  // where a cat with some white is white
  BODY_WHITE = [
    [[0, -0.85, 0.42, 0.3]],
    [[0, -0.95, 0.3, 0.24]],
    [[0, -0.75, 0.62, 0.42], [0.6, 0.5, 0.25, 0.4]], // prettier-ignore
    [[0.35, -0.7, 0.5, 0.42]],
    [[0, -1, 0.22, 0.2]],
    [[-0.3, -0.7, 0.45, 0.4], [-0.6, 0.3, 0.25, 0.4]], // prettier-ignore
  ],
  // where a cat that is mostly white is not
  BODY_COLOR = [
    [[0, 0.75, 0.5, 0.4]],
    [[-0.45, 0.35, 0.4, 0.5]],
    [[0.25, 0.6, 0.45, 0.4], [-0.4, -0.3, 0.25, 0.25]], // prettier-ignore
    [[0, 0.3, 0.42, 0.6]],
    [[0, 1, 0.35, 0.2]],
    [[0.4, 0.2, 0.28, 0.25], [-0.2, 0.95, 0.3, 0.25]], // prettier-ignore
  ],
  OUTLINE_COLOR = '#14110e',
  // where the rings of a tabby are, as shares of the way along; by eye
  TAIL_RINGS = [0.3, 0.48, 0.66, 0.84],
  LEG_RINGS = [0.45, 0.7],
  HEAD_SCALE = 0.0178; // from the portrait to half a body's width

/** Paths are kept, since the same cats are drawn many times a second. */
const headPaths = new WeakMap();
/** @param {CatLook} look @param {Coat} coat @param {CatState} state */
function pathsOf(look, coat, state) {
  const nicks = state.wear?.nicks ?? 0,
    key = `${state.kitten}${state.female}${state.neutered}${nicks}`,
    before = headPaths.get(look);
  if (before?.key === key) return before;
  const { ears, ruff, marks, crown, tall, top, cheek, jaw, chin } = headOf(coat, look, state),
    withPath = (/** @type {HeadShape} */ shape) => ({ ...shape, path: new Path2D(shape.d) }),
    // From above, the head is round behind and gets narrower toward the muzzle.
    above = outline([
      [50, crown],
      [50 + top * 0.7, crown + tall * 0.14],
      [50 + cheek * 0.94, crown + tall * 0.62],
      [50 + cheek * 0.92, 57],
      [50 + jaw * 0.76, 56 + tall * 0.52],
      [50 + 5 + chin * 0.5, 56 + tall * 0.98],
      [50, 56 + tall * 1.14],
    ]),
    // Its ears stand on the sides and lean outward and a little ahead.
    earsAbove = [-1, 1].map(side => {
      const x = (/** @type {number} */ v) => 50 + side * v,
        rear = [x(cheek * 0.5), crown + tall * 0.22],
        ahead = [x(cheek * 0.88), crown + tall * 1.08],
        tip = [x(cheek * 0.88 + look.ears.height * 0.98), crown + tall * 0.92],
        between = (
          /** @type {number[]} */ from,
          /** @type {number[]} */ to,
          /** @type {number} */ part,
        ) => from.map((v, axis) => v + (to[axis] - v) * part).join(' '),
        cut = state.neutered && side > 0 ? 0.24 : 0.06;
      return {
        color: ears.find(({ d }) => side * (parseFloat(d.slice(1)) - 50) > 0)?.fill ?? coat.base,
        outer: new Path2D(
          `M${rear.join(' ')}${side < 0 ? nicked(rear, tip, ahead, nicks) : ''}L${between(tip, rear, cut)}L${between(tip, ahead, cut)}L${ahead.join(' ')}z`,
        ),
        inner: new Path2D(
          `M${between(ahead, rear, 0.14)}L${between(tip, ahead, cut + 0.16)}L${between(ahead, rear, 0.5)}z`,
        ),
      };
    }),
    paths = { key, head: new Path2D(above), ears: earsAbove, ruff: ruff.map(withPath), marks: marks.map(withPath) }; // prettier-ignore
  headPaths.set(look, paths);
  return paths;
}

// How cats walk. The pace of the steps, how far the paws reach, and the sway of the
// tail are guesses, set by eye in a moving sample that Cho approved
// (notes/2026-12-31-cats-walk.md).
const GROUND = 0.62, // the share of a stride for which a paw is on the ground
  PAW_REACH = 0.52, // how far ahead and behind a paw goes, in half widths of the cat
  STRIDE = (2 * PAW_REACH) / GROUND, // how far a stride takes it, so that paws do not slide
  MOST_STRIDES = 3, // a second; quicker legs would only flicker, so then the paws slide
  STANDING = { step: 0, gait: 0, sway: 0 },
  // each paw's side, and how much later in the stride than the left hind paw it steps
  PAWS = [
    { side: -1, front: true, late: 0.25 },
    { side: 1, front: true, late: 0.75 },
    { side: -1, front: false, late: 0 },
    { side: 1, front: false, late: 0.5 },
  ];
/** How far the body leans to one side as it walks. @param {CatMotion} motion */
const leanOf = ({ step, gait }) => 0.05 * gait * Math.sin(2 * Math.PI * step);

// The shapes of a cat, and how it goes from one to another. Cho approved a moving sample
// of them; their numbers and times were set by eye (notes/2026-12-31-cats-wash-play-and-sleep.md).
/**
 * @param {CatLook} look
 * @param {number} thin 1 when well fed, less when thin
 * @returns {CatBuild}
 */
const buildOf = (look, thin) => ({
  long: look.body.long,
  // heavier heads sit on broader bodies
  build: thin * look.body.wide * (0.88 + 0.12 * (look.head.cheek / 36)) * (1 + 0.12 * look.fluffy),
  curl: look.body.curl,
  side: look.flip ? -1 : 1,
  end: 1.2 + (look.body.long - 1) * 2, // where the tail starts
});
/** from 0 to 1, slow at both ends @param {number} x */
export const ease = x => {
  const part = clamp(x, 0, 1);
  return part * part * (3 - 2 * part);
};
export const mix = (
  /** @type {number} */ from,
  /** @type {number} */ to,
  /** @type {number} */ part,
) => from + (to - from) * part;
const mixAll = (
  /** @type {number[]} */ from,
  /** @type {number[]} */ to,
  /** @type {number} */ part,
) => from.map((v, i) => mix(v, to[i], part));
/**
 * The shape partway from one to another.
 * @param {CatShape} from
 * @param {CatShape} to
 * @param {number} part from 0 to 1
 * @returns {CatShape}
 */
function mixShapes(from, to, part) {
  if (part <= 0) return from;
  if (part >= 1) return to;
  const { tailOver, pawOver, banded } = part > 0.5 ? to : from;
  return {
    trunk: mixAll(from.trunk, to.trunk, part),
    head: mixAll(from.head, to.head, part),
    tail: mixAll(from.tail, to.tail, part),
    legs: from.legs.map((leg, i) => mixAll(leg, to.legs[i], part)),
    legWidth: mix(from.legWidth, to.legWidth, part),
    closed: mix(from.closed, to.closed, part),
    lift: mix(from.lift, to.lift, part),
    ...{ tailOver, pawOver, banded },
  };
}
const TUCKED = [
    [-0.3, -0.2, -0.35, -0.2, -0.35, -0.25],
    [0.3, -0.2, 0.35, -0.2, 0.35, -0.25],
    [-0.3, 0.8, -0.35, 0.8, -0.35, 0.8],
    [0.3, 0.8, 0.35, 0.8, 0.35, 0.8],
  ],
  AWAKE = { legWidth: 0.3, closed: 0, lift: 0 },
  ASLEEP = { legWidth: 0.24, closed: 1, lift: 0 };
/**
 * A cat that stands or walks.
 * @param {CatBuild} cat
 * @param {CatMotion} motion
 * @returns {CatShape}
 */
const walking = ({ long, build, curl, side, end }, { step, gait, sway }) => ({
  ...AWAKE,
  trunk: [0, 0.35 + (long - 1), 0.66 * build, long],
  head: [0, -0.72, 0],
  tail: [
    ...[0, end, side * 0.1 + sway * 0.35, end + 0.7],
    ...[side * 0.65 * curl + sway * 0.75, end + 0.85],
  ],
  legs: PAWS.map(({ side: at, front, late }) => {
    // back at the pace of the body while on the ground, and then ahead again
    const phase = (step + 1 - late) % 1,
      lift = Math.max(0, (phase - GROUND) / (1 - GROUND)),
      along = lift ? Math.cos(Math.PI * lift) : (2 * phase) / GROUND - 1,
      root = front ? -0.12 : 0.98 + (long - 1) * 2,
      // a cat that stops draws its paws in under its body
      out =
        0.35 * (1 - gait) +
        gait * (front ? 0.62 : 0.6) * (0.55 + 0.45 * build) -
        0.06 * Math.sin(Math.PI * lift);
    return [
      ...[at * 0.3, root, at * out, root],
      ...[at * out, root + PAW_REACH * along * gait + (front ? -0.12 : 0.02)],
    ];
  }),
});
/** @type {Record<'sprawl' | 'loaf' | 'curled' | 'stretch' | 'sit' | 'crouch' | 'leap', (cat: CatBuild) => CatShape>} */
const SHAPES = {
  sprawl: ({ long, build, curl, side, end }) => ({
    ...ASLEEP,
    banded: true,
    trunk: [0, 0.25 + (long - 1), 0.52 * build, 1.05 * long],
    head: [0, -0.95, 0],
    tail: [0, end - 0.1, side * 0.15, end + 0.7, side * 0.8 * curl, end + 0.9],
    legs: [
      [-0.3, -0.5, -0.7, -0.7, -0.9, -1.05],
      [0.3, -0.5, 0.6, -0.8, 0.8, -1.15],
      [-0.3, 0.7, -0.6, 1, -0.8, 1.4],
      [0.3, 0.7, 0.6, 1, 0.75, 1.45],
    ],
  }),
  loaf: ({ build, side }) => ({
    ...ASLEEP,
    trunk: [0, 0.25, 0.74 * build, 0.82],
    head: [0, -0.45, 0],
    tail: [0, 0.9, side * 0.9, 1.1, side * 0.8, 0.3],
    legs: TUCKED,
  }),
  curled: ({ side }) => ({
    ...ASLEEP,
    tailOver: true,
    trunk: [0, 0.05, 0.9, 0.86],
    head: [-side * 0.3, -0.3, -side * 0.7],
    tail: [side * 0.8, 0.35, side * 0.1, 1.15, -side * 0.6, 0.35],
    legs: TUCKED.map(leg => leg.map(v => v * 0.6)),
  }),
  // front down, rump up, and paws ahead
  stretch: ({ long, build, side, end }) => ({
    ...AWAKE,
    trunk: [0, 0.3 + (long - 1), 0.6 * build, 1.12 * long],
    head: [0, -0.8, 0],
    tail: [0, end + 0.1, side * 0.1, end + 0.8, -side * 0.1, end + 1.2],
    legs: [
      [-0.3, -0.4, -0.4, -0.9, -0.42, -1.55],
      [0.3, -0.4, 0.4, -0.9, 0.42, -1.55],
      ...TUCKED.slice(2),
    ],
  }),
  sit: ({ build, side }) => ({
    ...AWAKE,
    trunk: [0, 0.22, 0.74 * build, 0.84],
    head: [0, -0.52, 0],
    tail: [0, 0.95, side * 0.9, 1.2, side * 0.95, 0.35],
    legs: [
      [-0.25, -0.3, -0.3, -0.6, -0.28, -0.8],
      [0.25, -0.3, 0.3, -0.6, 0.28, -0.8],
      ...TUCKED.slice(2),
    ],
  }),
  crouch: ({ build, side, end }) => ({
    ...AWAKE,
    trunk: [0, 0.3, 0.72 * build, 0.88],
    head: [0, -0.62, 0],
    tail: [0, end - 0.15, side * 0.1, end + 0.6, 0, end + 1],
    legs: [
      [-0.35, -0.4, -0.5, -0.6, -0.42, -0.85],
      [0.35, -0.4, 0.5, -0.6, 0.42, -0.85],
      [-0.4, 0.7, -0.75, 0.75, -0.7, 0.5],
      [0.4, 0.7, 0.75, 0.75, 0.7, 0.5],
    ],
  }),
  leap: ({ long, build, side, end }) => ({
    ...AWAKE,
    lift: 0.75,
    trunk: [0, 0.3 + (long - 1), 0.56 * build, 1.14 * long],
    head: [0, -0.9, 0],
    tail: [0, end + 0.1, 0, end + 0.7, side * 0.15, end + 1.3],
    legs: [
      [-0.3, -0.5, -0.4, -1.1, -0.35, -1.75],
      [0.3, -0.5, 0.4, -1.1, 0.35, -1.75],
      [-0.3, 1, -0.45, 1.3, -0.4, 1.8],
      [0.3, 1, 0.45, 1.3, 0.4, 1.8],
    ],
  }),
};
/** a part that is raised from one time to another, in seconds, and lowered as slowly */
const during = (
  /** @type {number} */ time,
  /** @type {number} */ from,
  /** @type {number} */ to,
  takes = 0.25,
) => ease((time - from) / takes) * (1 - ease((time - to + takes) / takes));

const WASH_SECONDS = 5.6; // a paw and the face, then the side, and then again from the start
/**
 * A cat washing itself: it licks a paw, wipes its face with it, and licks its side.
 * @param {CatBuild} cat
 * @param {number} time in seconds
 */
function washing(cat, time) {
  const shape = SHAPES.sit(cat),
    at = time % WASH_SECONDS,
    paw = during(at, 0, 3),
    wiping = ease((at - 1.4) / 0.2),
    flank = during(at, 3.1, WASH_SECONDS, 0.35),
    lick = Math.sin(at * 13),
    wipe = wiping * Math.sin((at - 1.4) * 8),
    // up to the mouth, and then past the ear
    to = mixAll([0.12, -1.12 + 0.05 * lick], [0.42, -0.72 + 0.22 * wipe], wiping);
  shape.legs[1] = mixAll(shape.legs[1], [0.36, -0.2, 0.75, -0.75, ...to], paw);
  shape.pawOver = paw > 0.3;
  shape.head[2] += paw * mix(0.12 + 0.1 * lick, 0.35 + 0.18 * wipe, wiping);
  shape.head = mixAll(shape.head, [-0.5, -0.22 + 0.09 * lick, -2.15 + 0.12 * lick], flank);
  shape.closed = Math.max(0.6 * paw * wiping, 0.9 * flank);
  return shape;
}
/**
 * A cat washing another one, or being washed.
 * @param {CatBuild} cat
 * @param {number} time in seconds
 * @param {boolean} gives whether it is the one that licks
 */
function washingAnother(cat, time, gives) {
  const shape = SHAPES.sit(cat),
    lick = Math.sin(time * (gives ? 13 : 2));
  shape.head = gives
    ? [0, -0.68 + 0.09 * lick, 0.15 * Math.sin(time * 1.3)]
    : [0, -0.5, 0.3 + 0.06 * lick];
  shape.closed = gives ? 0.4 : 1;
  return shape;
}
/**
 * A cat with its head down in a bowl, chewing.
 * @param {CatBuild} cat
 * @param {CatMotion} motion
 * @param {number} time in seconds
 */
function eating(cat, motion, time) {
  const shape = walking(cat, motion),
    chew = Math.sin(time * 21);
  shape.head = [0.05 * chew, -1.08 - 0.07 * chew, 0.06 * Math.sin(time * 7.5)];
  shape.trunk[1] -= 0.08;
  return shape;
}
/**
 * A cat at play: it runs, leaps at what it is after, and, while it stands, bats at it with
 * its paws or crouches and wiggles.
 * @param {CatBuild} cat
 * @param {CatMotion} motion
 * @param {number} time in seconds
 * @param {number} leap from 0 to 1, how far it is into the air
 */
function playing(cat, motion, time, leap) {
  const still = 1 - ease(motion.gait / 0.4),
    at = time % 3.4,
    wiggle = still * during(at, 0.1, 1, 0.15) * Math.sin(time * 24),
    beat = Math.max(0, at - 1.1) * 2.6,
    front = Math.floor(beat) % 2,
    out = front ? 1 : -1,
    hit = still * Math.sin(Math.PI * (beat % 1)),
    shape = structuredClone(
      mixShapes(mixShapes(walking(cat, motion), SHAPES.crouch(cat), still), SHAPES.leap(cat), leap),
    );
  shape.trunk[0] += 0.09 * wiggle;
  shape.tail[0] += 0.14 * wiggle;
  shape.tail[2] += 0.25 * wiggle;
  shape.tail[4] += 0.5 * wiggle + 0.4 * still * Math.sin(time * 7);
  shape.legs[front] = mixAll(
    shape.legs[front],
    [out * 0.35, -0.45, out * 0.6, -1.1, out * 0.12, -1.65],
    hit,
  );
  shape.head[2] += 0.18 * out * hit;
  return shape;
}

/**
 * Draws a cat from above, in map px, around (0, 0) and with its head up.
 * @param {CanvasRenderingContext2D} g
 * @param {CatFigure} figure
 * @param {Coat} coat
 * @param {CatLook} look
 * @param {CatState} state
 * @param {string | null} collar its color, or null for none
 */
function drawFromAbove(g, figure, coat, look, state, collar) {
  const { shape, size: s, thin, lean = 0, eyeSize = 1, part } = figure,
    wear = state.wear ?? UNWORN,
    paths = pathsOf(look, coat, state),
    pattern = (/** @type {number[][][]} */ list) => list[look.marks % list.length],
    side = look.flip ? -1 : 1,
    tailColor = coat.patch && look.marks % 2 ? coat.patch : coat.base,
    ellipse = (/** @type {number[]} */ [x, y, rx, ry]) => {
      g.beginPath();
      g.ellipse(x, y, rx, ry, 0, 0, 7);
    },
    /** a tail or a leg: a colored line with a dark edge */
    limb = (
      /** @type {number[]} */ [x, y, bendX, bendY, toX, toY],
      /** @type {number} */ width,
      /** @type {string} */ fur,
      /** @type {number[] | null} */ then = null,
    ) => {
      g.lineCap = g.lineJoin = 'round';
      g.beginPath();
      g.moveTo(x * s, y * s);
      g.quadraticCurveTo(bendX * s, bendY * s, toX * s, toY * s);
      if (then) g.lineTo(then[0] * s, then[1] * s);
      g.strokeStyle = OUTLINE_COLOR;
      g.lineWidth = width * s + 2;
      g.stroke();
      g.strokeStyle = fur;
      g.lineWidth = width * s;
      g.stroke();
    },
    /**
     * Rings around a tabby's tail or leg, across the middle line of the limb.
     * It takes the same line and width as limb, and places along it from 0 to 1.
     */
    rings = (
      /** @type {number[]} */ [x, y, bendX, bendY, toX, toY],
      /** @type {number} */ width,
      /** @type {number[]} */ places,
    ) => {
      if (!coat.stripe) return;
      g.lineCap = 'butt';
      g.strokeStyle = coat.stripe;
      g.lineWidth = 0.13 * s;
      g.beginPath();
      for (const t of places) {
        // the point at t on the curve, and the direction of the curve there
        const [px, py] = [
            (1 - t) ** 2 * x + 2 * t * (1 - t) * bendX + t * t * toX,
            (1 - t) ** 2 * y + 2 * t * (1 - t) * bendY + t * t * toY,
          ],
          [dx, dy] = [
            (1 - t) * (bendX - x) + t * (toX - bendX),
            (1 - t) * (bendY - y) + t * (toY - bendY),
          ],
          half = width / 2 / Math.hypot(dx, dy);
        g.moveTo((px - dy * half) * s, (py + dx * half) * s);
        g.lineTo((px + dy * half) * s, (py - dx * half) * s);
      }
      g.stroke();
    },
    /** the body with its markings, at a place and with the radii given */
    trunk = (/** @type {number[]} */ [x, y, rx, ry]) => {
      g.save();
      g.translate(x * s, y * s);
      g.scale(rx * s, ry * s);
      ellipse([0, 0, 1, 1]);
      g.fillStyle = coat.base;
      g.fill();
      g.save();
      g.clip();
      g.scale(1.43 * side, 1); // the markings are for a body 1.4 wide
      const spots = (/** @type {number[][]} */ list, /** @type {string} */ fur) => {
        g.fillStyle = fur;
        for (const spot of list) {
          ellipse(spot);
          g.fill();
        }
      };
      if (coat.patch) spots(pattern(BODY_PATCHES), coat.patch);
      if (coat.stripe) {
        g.strokeStyle = coat.stripe;
        g.lineWidth = 0.13 + (look.marks % 3) * 0.025;
        g.beginPath();
        if (coat.mack) {
          const apart = 0.34 + (look.marks % 4) * 0.035;
          for (let at = -0.7; at < 1; at += apart) {
            g.moveTo(-0.8, at + 0.12);
            g.quadraticCurveTo(0, at - 0.1, 0.8, at + 0.12);
          }
          g.moveTo(0, -1);
          g.lineTo(0, 1);
        } else {
          g.ellipse(-0.36, 0.1, 0.17, 0.36, 0, 0, 7);
          g.moveTo(0.53, 0.1);
          g.ellipse(0.36, 0.1, 0.17, 0.36, 0, 0, 7);
          g.moveTo(0, -1);
          g.lineTo(0, 1);
        }
        g.stroke();
      }
      if (coat.white === 2) {
        g.beginPath();
        g.rect(-2, -2, 4, 4);
        for (const [cx, cy, a, b] of pattern(BODY_COLOR)) {
          g.moveTo(cx + a, cy);
          g.ellipse(cx, cy, a, b, 0, 0, 2 * Math.PI);
        }
        g.fillStyle = WHITE_FUR;
        g.fill('evenodd');
      } else if (coat.white) spots(pattern(BODY_WHITE), WHITE_FUR);
      g.restore();
      ellipse([0, 0, 1, 1]);
      g.restore();
      g.strokeStyle = OUTLINE_COLOR;
      g.lineWidth = 1.2;
      g.stroke();
    },
    /** a band around the neck, which shows behind the head */
    drawCollar = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ turn) => {
      const half = 0.5 * (look.head.cheek / 36),
        width = Math.max(1.8, s * 0.27);
      g.save();
      g.translate(x * s, y * s);
      g.rotate(turn);
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(-half * s, 0.52 * s);
      g.quadraticCurveTo(0, s, half * s, 0.52 * s);
      g.strokeStyle = OUTLINE_COLOR;
      g.lineWidth = width + 1.2;
      g.stroke();
      g.strokeStyle = /** @type {string} */ (collar);
      g.lineWidth = width;
      g.stroke();
      g.restore();
    },
    /**
     * The eyes, in the units of the portrait. They are almonds that lie across the face.
     * How far apart they are, their slant, size, and shape, and how far they are from the
     * nose follow the portrait.
     */
    eyes = (/** @type {number} */ nose) => {
      const { eye } = look,
        { kitten } = state,
        open = 1 - shape.closed,
        shut = open < 0.3,
        small = clamp((eyeSize - 1) / 0.4, 0, 1), // thinner edges leave more of the color
        size = 0.8 * eye.size * (kitten ? 1.1 : 1) * eyeSize,
        // seen from above, the muzzle is longer
        y = nose - 1.25 * (look.nose.y - eye.y - (kitten ? 2.5 : 0));
      for (const at of [-1, 1]) {
        g.save();
        g.translate(50 + at * eye.apart * (kitten ? 0.92 : 1), y);
        g.rotate((-at * eye.tilt * Math.PI) / 180);
        g.scale(size, size * eye.open * (shut ? 1 : open));
        g.lineCap = 'round';
        g.beginPath();
        if (shut) {
          g.moveTo(-8, 0);
          g.quadraticCurveTo(0, 4, 8, 0);
          g.strokeStyle = coat.base < '#555555' ? LID_ON_DARK : OUTLINE_COLOR;
          g.lineWidth = 3;
          g.stroke();
        } else {
          g.moveTo(-8.5, 1);
          g.bezierCurveTo(-5, -7.5, 5, -7.5, 8.5, -0.5);
          g.bezierCurveTo(5, 7.5, -5, 7.5, -8.5, 1);
          g.closePath();
          g.strokeStyle = g.fillStyle = PUPIL;
          g.lineWidth = 2.8 - 1.2 * small;
          g.stroke();
          g.fillStyle = state.blueEyes ? KITTEN_EYES : eye.color;
          g.fill();
          g.fillStyle = PUPIL;
          ellipse([0, 0, eye.pupil * (0.85 - 0.15 * small), 5.2]);
          g.fill();
          if (eye.sleepy && !kitten) {
            g.beginPath();
            g.moveTo(-9, 0);
            g.bezierCurveTo(-5.5, -8.5, 5.5, -8.5, 9, -0.5);
            g.bezierCurveTo(5, -3.8, -5, -3.8, -9, 0);
            g.fill();
          }
        }
        g.restore();
      }
    },
    /**
     * The head of the portrait seen from above, around this place: turned round, so
     * that the nose is ahead and the forehead is behind it, with the eyes between them.
     */
    head = (/** @type {number} */ x, /** @type {number} */ y, turn = 0) => {
      if (collar) drawCollar(x, y, turn);
      g.save();
      g.translate(x * s, y * s);
      g.rotate(turn + Math.PI);
      g.scale(HEAD_SCALE * s, HEAD_SCALE * s * 0.96);
      g.translate(-50, -56);
      g.lineJoin = 'round';
      g.strokeStyle = OUTLINE_COLOR;
      g.lineWidth = 2.4 / (HEAD_SCALE * s);
      // the tufts of the cheeks are seen behind the head, as a collar of fur
      g.save();
      g.transform(1, 0, 0, -1, 0, 108);
      for (const { path } of paths.ruff) g.stroke(path);
      for (const { path, fill } of paths.ruff) {
        g.fillStyle = fill ?? coat.base;
        g.fill(path);
      }
      g.restore();
      g.stroke(paths.head);
      g.fillStyle = coat.base;
      g.fill(paths.head);
      g.save();
      g.clip(paths.head);
      for (const { path, fill, stroke, width, matrix } of paths.marks) {
        g.save();
        if (matrix)
          g.transform(.../** @type {[number, number, number, number, number, number]} */ (matrix));
        if (fill) {
          g.fillStyle = fill;
          g.fill(path, 'evenodd');
        } else {
          g.strokeStyle = stroke ?? OUTLINE_COLOR;
          g.lineWidth = (width ?? 1) * 1.7; // thin lines would be lost at this size
          g.stroke(path);
        }
        g.restore();
      }
      g.restore();
      g.lineWidth = 1.1 / (HEAD_SCALE * s);
      for (const { color: fur, outer, inner } of paths.ears) {
        g.fillStyle = fur;
        g.fill(outer);
        g.stroke(outer);
        g.fillStyle = '#e8a7a0';
        g.fill(inner);
      }
      // the eyes, the whiskers, and the nose at the tip of the muzzle
      const front = 54 + 37 * look.head.tall * (state.kitten ? 0.9 : 1);
      eyes(front - 1.5);
      g.strokeStyle = WHITE_FUR;
      g.lineWidth = 1.8;
      g.beginPath();
      for (const at of [-1, 1])
        for (const lean of [2, 9]) {
          const long = wear.broken && at < 0 ? 8 : 21;
          g.moveTo(50 + at * 13, front - 9);
          g.quadraticCurveTo(
            ...[50 + at * (13 + long * 0.6), front - 9 + (lean * long) / 40],
            50 + at * (13 + long),
            front - 9 + (lean * long) / 21 - wear.droop * 9,
          );
        }
      g.stroke();
      ellipse([50, front - 1.5, 5 * look.nose.wide, 3.6]);
      g.fillStyle = look.nose.color;
      g.fill();
      g.restore();
    },
    /** the tail, which may have a kink near its end */
    tail = (/** @type {number[]} */ [x, y, bendX, bendY, toX, toY]) => {
      const length = look.body.tail * (state.kitten ? 0.85 : 1),
        reach = (/** @type {number} */ from, /** @type {number} */ to) =>
          from + (to - from) * length,
        [bx, by, tx, ty] = [reach(x, bendX), reach(y, bendY), reach(x, toX), reach(y, toY)],
        width = 0.24 + 0.24 * look.fluffy;
      if (!wear.tail) {
        limb([x, y, bx, by, tx, ty], width, tailColor);
        return rings([x, y, bx, by, tx, ty], width, TAIL_RINGS);
      }
      // straight on to the kink, and then off to one side
      const [kx, ky] = [0.3 * x + 0.3 * bx + 0.4 * tx, 0.3 * y + 0.3 * by + 0.4 * ty],
        left = Math.max(0.45, Math.hypot(tx - kx, ty - ky)),
        turn = Math.atan2(ky - y, kx - x) + wear.tail;
      limb([x, y, (x + kx) / 2, (y + ky) / 2, kx, ky], width, tailColor, [
        kx + Math.cos(turn) * left,
        ky + Math.sin(turn) * left,
      ]);
      rings([x, y, (x + kx) / 2, (y + ky) / 2, kx, ky], width, TAIL_RINGS);
    };

  const leg = (/** @type {number[]} */ line) => {
    limb(line, shape.legWidth, coat.white ? WHITE_FUR : coat.base);
    if (shape.banded && !coat.white) rings(line, shape.legWidth, LEG_RINGS);
  };
  g.save();
  if (!part || part === 'moving' || part === 'body') {
    g.fillStyle = 'rgba(0,0,0,.28)';
    ellipse([1.5, 2, s * 0.85 * thin, s * 1.15]);
    g.fill();
    shape.legs.forEach((line, i) => (i === 1 && shape.pawOver) || leg(line));
  }
  g.rotate(lean);
  if (part !== 'still' && part !== 'head' && !shape.tailOver) tail(shape.tail);
  if (part !== 'moving' && part !== 'head') trunk(shape.trunk);
  if (part !== 'still' && part !== 'head' && shape.tailOver) tail(shape.tail);
  if (part !== 'moving' && part !== 'body') {
    const [x, y, turn] = shape.head;
    head(x, y, turn);
    if (shape.pawOver) leg(shape.legs[1]);
  }
  g.restore();
}

// ---------- this page's cats ----------
// Noki and Meko, set by hand from photos of the real cats. They look the same on
// every map.
/** @type {Record<string, CatLook>} */
const FAMOUS_LOOKS = {
  Noki: {
    head: { top: 29, cheek: 32, taper: 0.87, jaw: 17.5, chin: 7.5, tall: 1.03 },
    ears: { height: 21, inner: 12, out: 39, round: 3 },
    eye: {
      color: '#a9a878',
      size: 1.06,
      open: 1.16,
      tilt: 5,
      pupil: 3.2,
      sleepy: false,
      apart: 15.4,
      y: 54,
    },
    nose: { color: '#d9807a', wide: 1.1, y: 69, muzzle: 0.75 },
    marks: 1,
    thinCheekStripes: true,
    flip: false,
    shift: { x: 0, y: 7, size: 0.82, turn: 0 },
    fluffy: 0,
    body: { long: 1.05, wide: 0.95, tail: 1.1, curl: 0.8 },
  },
  Meko: {
    head: { top: 29, cheek: 31.3, taper: 0.87, jaw: 17.5, chin: 7.5, tall: 1.03 },
    ears: { height: 22, inner: 12, out: 39, round: 2.5 },
    eye: {
      color: '#b98a3e',
      size: 1,
      open: 1.12,
      tilt: 7,
      pupil: 4.6,
      sleepy: false,
      apart: 15,
      y: 54,
    },
    nose: { color: '#d9807a', wide: 0.95, y: 69, muzzle: 0.75 },
    marks: 0,
    flip: false,
    shift: { x: 0, y: 0, size: 0.82, turn: 0 },
    fluffy: 0,
    body: { long: 1.06, wide: 0.93, tail: 1.15, curl: 1 },
  },
};

// What another page that uses these files, such as Clowder City, may replace.
export const catView = {
  /**
   * A new cat's look, asked for once for each cat: here by chance from the map's
   * seed, the batch run, and the cat's number, so the same map always has the same
   * cats. Large odd multipliers keep the numbers of neighboring cats and seeds apart.
   * @type {(cat: LookOwner) => CatLook}
   */
  newLook: cat =>
    makeCatLook(
      mulberry((P.seed * 107 + (P.rix || 0) * 7777777 + cat.id * 2654435761) >>> 0),
      cat.coat,
    ),
  /** Marks of a cat's life, or null. @type {(cat: LookOwner) => CatWear | null} */
  wearOf: () => null,
  /** whether the map shows the collars, which give away each cat's personality type */
  collars: true,
  /**
   * Cats step and sway only if half the width of a grown one is more than this many px of the page.
   * Smaller ones, on large maps, show little of it and are many, so they stay as they
   * are to save time.
   */
  smallestWalker: 5,
  /** whether the map shows open wounds */
  wounds: true,
  /**
   * How large the map draws cats, other animals except mice, and the saucers and
   * puddles they drink from, against their usual size here. Where animals go and how
   * close they come to each other stay the same.
   */
  animalSize: 1,
  /** how large the map draws mice, against their usual size here */
  mouseSize: 1,
  /** how large the map draws the food bowls and the water beside them */
  bowlSize: 1,
  /**
   * The age in ticks until which a kitten's eyes are blue: weaning, about 8 weeks
   * (notes/2026-12-31-cat-looks.md).
   */
  blueEyesUntil: () => WEAN_A,
};

/** Looks are kept here and not on the cat, which is part of the colony's state. */
/** @type {WeakMap<LookOwner, CatLook>} */
const looks = new WeakMap();
/**
 * @param {LookOwner} cat
 * @param {string | null} [name] of one of the main characters
 */
export function catLookOf(cat, name) {
  let look = looks.get(cat);
  if (!look) {
    look = (cat.hero && name && FAMOUS_LOOKS[name]) || catView.newLook(cat);
    looks.set(cat, look);
  }
  return look;
}
/**
 * @param {LookOwner} cat
 * @param {{ age: number, fem: boolean, neut: boolean }} now
 * @returns {CatState}
 */
const stateOf = (cat, now) => ({
  kitten: now.age < ADULT && P.gens,
  blueEyes: now.age < catView.blueEyesUntil() && P.gens,
  female: now.fem,
  neutered: !!now.neut,
  wear: catView.wearOf(cat),
});
/**
 * The portrait of a cat for a panel, with a border in the color of its type.
 * @param {LookOwner} cat
 * @param {{ age: number, fem: boolean, neut: boolean, t: number }} now
 * @param {string | null} [name] of one of the main characters
 */
export const portraitHtml = (cat, now, name) =>
  `<span class="cat-portrait" style="border-color:${TY[now.t].col}">${portrait(cat.coat, catLookOf(cat, name), stateOf(cat, now))}</span>`;

/**
 * Pictures of each cat as it looks now, head up. Drawing a cat takes several times
 * as long as copying its picture (docs/design/cat-looks.md, decision 3), so a new
 * one is made only when something that shows has changed. A cat has one picture, or two
 * while it sleeps: its body, which breathes, and its head.
 * @type {WeakMap<Cat, { key: string, canvases: { canvas: HTMLCanvasElement, reach: number }[] }>}
 */
const pictures = new WeakMap();
/**
 * What a cat is doing, as far as it can be seen.
 * @typedef {'awake' | 'circling' | 'curled' | 'loaf' | 'sprawl' | 'stretch' | 'wash' | 'washOther' | 'washed' | 'play' | 'eat'} Doing
 */
/**
 * How each cat has moved on the screen lately. Like the looks, this is only for the
 * drawing and is not kept on the cat.
 * @typedef {object} Moves
 * @property {number} x where it was drawn last
 * @property {number} y
 * @property {number} heading which way it faced
 * @property {number} pace in map px a second
 * @property {number} at when it was drawn last, in ms
 * @property {number} tick the last step of the colony
 * @property {number} ticked when that was, in ms
 * @property {number} clock the seconds for which it has been watched, without pauses
 * @property {Doing} doing
 * @property {number} since when it began that, on its clock
 * @property {number} settled how far it is from its last shape to the present one, 0 to 1
 * @property {CatShape | null} from its last shape
 * @property {number} woke when it woke up, on its clock
 * @property {number} leap how far it is into a leap, 0 to 1
 */
/** @typedef {CatMotion & Moves} Walk */
/** @type {WeakMap<Cat, Walk>} */
const lastWalks = new WeakMap();
const TURN_SECONDS = 0.1, // most of a turn is done in this time,
  TURN_PX = 12, // or over this distance, so that fast cats do not walk sideways
  JUMP = 30, // px; a cat that is this far away at once did not walk there
  PAUSED_MS = 150, // when the colony stands still for this long, its cats do too
  CIRCLING = 1.1, // seconds in which a cat turns around once before it curls up
  STRETCHING = 1.15, // seconds from waking up to the end of the stretch
  /** the seconds a cat takes to go to each shape @type {Record<Doing, number>} */
  SETTLING = {
    ...{ awake: 0.4, circling: 0.2, curled: 0.6, loaf: 0.6, sprawl: 0.75, stretch: 0.55 },
    ...{ wash: 0.45, washOther: 0.45, washed: 0.45, play: 0.25, eat: 0.15 },
  };
const isAsleep = (/** @type {Doing} */ doing) =>
  doing === 'curled' || doing === 'loaf' || doing === 'sprawl';
/** @param {Cat} cat @returns {'curled' | 'loaf' | 'sprawl'} */
const sleepShape = cat => (cat.pose === 'sprawl' || cat.pose === 'loaf' ? cat.pose : 'curled');
/**
 * What a cat does now.
 * @param {Cat} cat
 * @param {Walk} walk
 * @returns {Doing}
 */
function doingOf(cat, walk) {
  const { tgt } = cat,
    { doing, clock } = walk;
  if (cat.sleep) {
    const pose = sleepShape(cat);
    if (doing === 'circling')
      return clock - walk.since < CIRCLING && pose === 'curled' ? doing : pose;
    // a cat that only woke for a moment lies down again at once, and up on a perch there is no room to turn
    const circles = pose === 'curled' && !isAsleep(doing) && clock - walk.woke > 2 && !cat.perchOn;
    return circles ? 'circling' : pose;
  }
  if (isAsleep(doing)) walk.woke = clock;
  if (clock - walk.woke < STRETCHING && walk.gait < 0.3 && !cat.fl && !cat.inTrap) return 'stretch';
  if (cat.gr > 0) return !cat.grO ? 'wash' : cat.grRole === 'give' ? 'washOther' : 'washed';
  if (tgt?.k === 'play') return 'play';
  // where meals last, only at the bowl and not on the way there
  if (P.mealTicks) return cat.meal && cat.meal.left < P.mealTicks ? 'eat' : 'awake';
  // cats eat from up to 32 px away, at most 6 steps apart (serveMeals in src/sim/step.js)
  if (tgt?.s && tgt.k === 'stn' && S.tick - (tgt.s.mealT ?? -9) <= 6 && Math.hypot(tgt.s.x - cat.x, tgt.s.y - cat.y) < 32) return 'eat'; // prettier-ignore
  return 'awake';
}
/**
 * The shape of a cat now, on its way from the last one to that of what it does.
 * @param {Cat} cat
 * @param {Walk} walk
 * @param {CatBuild} build
 * @returns {CatShape}
 */
function shapeOf(cat, walk, build) {
  const { doing, from, settled } = walk,
    time = walk.clock - walk.since,
    to =
      doing === 'awake'
        ? walking(build, walk)
        : doing === 'circling'
          ? walking(build, { step: time * 3, gait: during(time, 0, CIRCLING, 0.2), sway: 0.3 * Math.sin(time * 6) }) // prettier-ignore
          : doing === 'wash'
            ? washing(build, time + (cat.id % 2 ? 3.1 : 0)) // some begin with their side
            : doing === 'washOther' || doing === 'washed'
              ? washingAnother(build, time, doing === 'washOther')
              : doing === 'eat'
                ? eating(build, walk, time)
                : doing === 'play'
                  ? playing(build, walk, time, walk.leap)
                  : SHAPES[doing](build);
  if (!from || settled >= 1) return to;
  // a cat that lies down flat crouches first
  if (doing === 'sprawl') {
    const crouch = SHAPES.crouch(build);
    return settled < 0.5
      ? mixShapes(from, crouch, ease(settled * 2))
      : mixShapes(crouch, to, ease(settled * 2 - 1));
  }
  return mixShapes(from, to, ease(settled));
}
/**
 * Works out from where a cat was drawn last how its legs, its tail, and its turn have
 * moved on, and what it does. It goes by the time that has passed on the screen and not by
 * the colony's steps, so that legs do not flicker at high speeds.
 * @param {Cat} cat
 * @param {number} size half its width as it is shown, in map px
 * @param {CatBuild} build
 * @returns {Walk}
 */
function walkOf(cat, size, build) {
  const now = performance.now(),
    { x, y, head } = cat;
  let walk = lastWalks.get(cat);
  if (!walk || Math.hypot(x - walk.x, y - walk.y) > JUMP) {
    walk = {
      ...{ x, y, heading: head, pace: 0, at: now, tick: S.tick, ticked: now, clock: cat.id },
      ...{ step: (cat.id * 0.37) % 1, gait: 0, sway: 0, leap: 0 },
      ...{ doing: cat.sleep ? sleepShape(cat) : 'awake', since: cat.id, settled: 1, from: null },
      woke: -9,
    };
    lastWalks.set(cat, walk);
    return walk;
  }
  // after a while out of sight, go on as if no time had passed
  const seconds = Math.min(0.1, (now - walk.at) / 1000);
  walk.at = now;
  if (walk.tick !== S.tick) [walk.tick, walk.ticked] = [S.tick, now];
  if (!seconds || now - walk.ticked > PAUSED_MS) return walk;
  // a cat that lies down or gets up may be moved onto a roof or off it, which is no walk
  const lay = isAsleep(walk.doing) || walk.doing === 'circling',
    moved = lay || cat.sleep ? 0 : Math.hypot(x - walk.x, y - walk.y),
    toGo = Math.atan2(Math.sin(head - walk.heading), Math.cos(head - walk.heading));
  walk.x = x;
  walk.y = y;
  walk.heading += toGo * (1 - Math.exp(-seconds / TURN_SECONDS - moved / TURN_PX));
  walk.pace += (moved / seconds - walk.pace) * (1 - Math.exp(-seconds / 0.1));
  walk.gait = Math.min(1, walk.pace / size);
  if (walk.gait < 0.05) walk.gait = 0;
  walk.step += Math.min(MOST_STRIDES, walk.pace / (STRIDE * size)) * seconds;
  walk.clock += seconds;
  // the tail swings with the steps, and slowly while the cat stands
  walk.sway =
    0.5 * walk.gait * Math.sin(2 * Math.PI * walk.step) +
    0.35 * (1 - walk.gait) * Math.sin(1.7 * walk.clock);
  // it leaps over the last few half widths to its toy or to the cat it chases
  const { tgt } = cat;
  let leap = 0;
  if (tgt?.k === 'play' && !(tgt.o && !tgt.chase)) {
    const { x: toX, y: toY } = tgt.o ?? tgt,
      caught = tgt.o ? 9 : 6, // px, at which the simulator counts it as reached (play in src/sim/step.js)
      left = (Math.hypot(toX - x, toY - y) - caught) / (3 * size);
    leap = walk.gait * Math.sin(Math.PI * clamp(1 - left, 0, 1));
  }
  walk.leap += (leap - walk.leap) * (1 - Math.exp(-seconds / 0.06)); // no flicker at high speeds
  walk.settled = Math.min(
    1,
    // a cat that walks off is on its feet at once
    walk.settled + seconds / (walk.doing === 'awake' && walk.gait > 0.3 ? 0.15 : SETTLING[walk.doing]), // prettier-ignore
  );
  const doing = doingOf(cat, walk);
  if (doing !== walk.doing) {
    walk.from = shapeOf(cat, walk, build);
    walk.doing = doing;
    walk.since = walk.clock;
    walk.settled = 0;
  }
  return walk;
}

// From the middle of a cat to the edge of its picture, in half widths. The pictures of
// sleepers are smaller, since copying takes longer the larger they are.
const REACH = 3.4,
  SLEEPER_REACH = { curled: 1.8, loaf: 1.8, sprawl: 3, head: 2.2 };
/**
 * Draws a cat on the map at its place, facing c.head: awake, or asleep (sprawled,
 * loaf, or curled). It is bigger when followed, smaller as a kitten, a little bigger
 * as a tom, and narrower when thin. A neutered cat has the tip of its left ear cut,
 * as TNR programs mark them. An awake cat steps with its paws as it moves, its tail
 * sways, and it turns smoothly. It can be seen to wash, play, eat, lie down, breathe, and
 * stretch. Up on a perch it is lifted, with a shadow below.
 * @param {CanvasRenderingContext2D} g in map px
 * @param {Cat} cat
 * @param {number} pixels canvas pixels for each map px
 * @param {boolean} [moves] whether its body moves; if not, only its place does
 */
export function drawCat(g, cat, pixels, moves = true) {
  const state = stateOf(cat, cat),
    look = catLookOf(cat, cat.mc?.name),
    size = (cat.mc ? 10 : state.kitten ? 5.5 : 8) * (!cat.fem && cat.age >= ADULT ? 1.08 : 1),
    shown = catView.animalSize, // the whole picture is shrunk, so the outlines get thinner with the cat
    // in steps of 4%, too small to see, so that eating does not make a new picture
    thin = Math.round((0.6 + 0.4 * (cat.bc ?? 1)) * 25) / 25,
    collar = catView.collars ? TY[cat.t].col : null,
    build = buildOf(look, thin),
    walk = moves ? walkOf(cat, size * shown, build) : null,
    doing = walk ? walk.doing : cat.sleep ? sleepShape(cat) : 'awake',
    asleep = isAsleep(doing),
    // the eyes are up to 40% larger on a cat whose half width is under 6 px of the page
    onPage = (size * shown * pixels) / devicePixelRatio,
    eyeSize = 1.4 - 0.4 * clamp((onPage - 6) / 12, 0, 1),
    // on its way to another shape, or busy, it is drawn anew each time
    kept = !walk || (walk.settled >= 1 && (asleep || doing === 'awake'));
  if (!walk) lastWalks.delete(cat);
  g.save();
  g.translate(cat.x, cat.y);
  g.scale(shown, shown);
  if (cat.perchOn && !cat.moving) {
    g.fillStyle = 'rgba(0,0,0,.28)';
    g.beginPath();
    g.ellipse(1.5, size * 0.55, size * 0.8, size * 0.28, 0, 0, 7);
    g.fill();
    g.translate(0, -size * 0.55);
  }
  const figure = { size, thin, eyeSize };
  if (walk && !kept) {
    const shape = shapeOf(cat, walk, build);
    g.translate(0, -shape.lift * size);
    if (doing === 'circling') {
      const turned = 2 * Math.PI * ease((walk.clock - walk.since) / CIRCLING);
      g.rotate(walk.heading + Math.PI / 2);
      g.translate(0.5 * size * (1 - Math.cos(turned)), -0.5 * size * Math.sin(turned));
      g.rotate(turned);
    } else g.rotate(walk.heading + Math.PI / 2);
    drawFromAbove(g, { ...figure, shape, lean: leanOf(walk) }, cat.coat, look, state, collar);
    g.restore();
    return;
  }
  /** @type {CatFigure['part'][]} */
  const parts = !walk ? [undefined] : asleep ? ['body', 'head'] : ['still'],
    key = JSON.stringify([doing, parts, size, thin, collar, pixels * shown, state]);
  let picture = pictures.get(cat);
  if (picture?.key !== key) {
    const shape = asleep
        ? SHAPES[/** @type {'curled' | 'loaf' | 'sprawl'} */ (doing)](build)
        : walking(build, STANDING),
      canvases = parts.map(part => {
        const reach =
            size *
            (part === 'head'
              ? SLEEPER_REACH.head
              : part === 'body'
                ? SLEEPER_REACH[/** @type {'curled' | 'loaf' | 'sprawl'} */ (doing)]
                : REACH),
          canvas = document.createElement('canvas'),
          pen = /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d'));
        canvas.width = canvas.height = Math.ceil(2 * reach * shown * pixels);
        pen.scale(canvas.width / (2 * reach), canvas.width / (2 * reach));
        pen.translate(reach, reach);
        drawFromAbove(pen, { ...figure, shape, part }, cat.coat, look, state, collar);
        return { canvas, reach };
      });
    picture = { key, canvases };
    pictures.set(cat, picture);
  }
  const { canvases } = picture,
    copy = (/** @type {{ canvas: HTMLCanvasElement, reach: number }} */ { canvas, reach }) =>
      g.drawImage(canvas, -reach, -reach, 2 * reach, 2 * reach);
  g.rotate((walk ? walk.heading : cat.head) + Math.PI / 2);
  if (walk && asleep) {
    // it breathes in from the moment it has settled, and now and then the tip of its tail twitches
    const time = walk.clock - walk.since - SETTLING[doing],
      breath = Math.sin(time * 2.1),
      twitch = Math.max(0, Math.sin(time * 0.5 + cat.id)) ** 40;
    g.save();
    g.scale(1 + 0.045 * breath, 1 + 0.02 * breath);
    if (twitch > 0.05) {
      const shape = SHAPES[/** @type {'curled' | 'loaf' | 'sprawl'} */ (doing)](build);
      shape.tail[4] += 0.18 * (twitch - 0.05) * Math.sin(time * 14);
      drawFromAbove(g, { ...figure, shape, part: 'body' }, cat.coat, look, state, null);
    } else copy(canvases[0]);
    g.restore();
    copy(canvases[1]);
  } else if (walk) {
    // the paws and the tail are drawn anew each time, under the kept picture of the rest
    drawFromAbove(
      g,
      { ...figure, shape: walking(build, walk), lean: leanOf(walk), part: 'moving' },
      cat.coat,
      look,
      state,
      null,
    );
    g.rotate(leanOf(walk));
    copy(canvases[0]);
  } else copy(canvases[0]);
  g.restore();
}
