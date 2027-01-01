//# Drawing, part 7: how the animals other than cats look from above, and how they move:
//# dogs, coyotes, foxes, raccoons, opossums, skunks, rabbits, rats, mice, birds, hawks,
//# and owls.
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

// @ts-check
import { clamp, DAY } from '../sim/constants.js';
import { ADULT } from '../sim/disease-and-life-cycle.js';
import { S } from '../sim/shared-state.js';
import { night } from '../sim/weather.js';
import { WILD } from '../sim/wildlife.js';
import { catView, drawCat, ease, mix } from './cat-looks.js';

// Like the drawing of cats, this only looks at the colony: it draws no random number from
// SR and stores nothing on the animals, so it cannot change a run. What an animal is seen
// to do follows from what the simulation has it do. Clowder City uses this file too.
// Cho chose the looks and movements from a moving sample on 2027-01-01
// (notes/2027-01-01-other-animals-move.md).

/** @typedef {CanvasRenderingContext2D} Pen */
/** @typedef {{ x: number, y: number } & Record<string, any>} Animal a wild animal, a coyote, or prey */
/** @typedef {'raccoon' | 'opossum' | 'skunk' | 'fox'} Visitor */
/** @typedef {Visitor | 'dog' | 'coyote'} LargeKind */
/** @typedef {[number, number, number, number]} Leg from the hip to the paw */
/**
 * What an animal's body does. All are 0 to 1 except step (strides so far), sway (-1 to
 * 1), look (how far its head is turned, in radians), and time (in seconds).
 * @typedef {object} Motion
 * @property {number} step
 * @property {number} gait 0 standing, 1 walking
 * @property {number} sway the tail, to one side and the other
 * @property {number} run legs in pairs, as in a gallop
 * @property {number} eat
 * @property {number} lie
 * @property {number} low crouching
 * @property {number} air in a leap
 * @property {number} pant
 * @property {number} tailUp a skunk's warning
 * @property {number} look
 * @property {number} time
 */
/** @type {Motion} */
const STILL = {
  ...{ step: 0, gait: 0, sway: 0, run: 0, eat: 0, lie: 0 },
  ...{ low: 0, air: 0, pant: 0, tailUp: 0, look: 0, time: 0 },
};

const TURN = 2 * Math.PI,
  LINE = '#1a1612',
  SHADE = 'rgba(0,0,0,.3)';
// up from one time, and down again until another
const upAndDown = (
  /** @type {number} */ time,
  /** @type {number} */ from,
  /** @type {number} */ to,
  /** @type {number} */ up,
  down = up,
) => ease((time - from) / up) * (1 - ease((time - to) / down));

/** @param {Pen} g @param {string} color @param {number} [line] the width of its outline */
function fill(g, color, line = 0) {
  g.fillStyle = color;
  g.fill();
  if (!line) return;
  g.lineWidth = line;
  g.strokeStyle = LINE;
  g.stroke();
}
/**
 * @param {Pen} g
 * @param {string} color
 * @param {number} x
 * @param {number} y
 * @param {number} rx
 * @param {number} ry
 * @param {number} [line]
 * @param {number} [turned]
 */
function oval(g, color, x, y, rx, ry, line = 0, turned = 0) {
  g.beginPath();
  g.ellipse(x, y, rx, ry, turned, 0, 7);
  fill(g, color, line);
}
/** @param {Pen} g @param {string} color @param {number[][]} points @param {number} [line] */
function shape(g, color, points, line = 0) {
  g.beginPath();
  for (const [x, y] of points) g.lineTo(x, y);
  g.closePath();
  fill(g, color, line);
}
/** Draws something turned around the place x, y. @param {Pen} g @param {number} x @param {number} y @param {number} turned @param {() => void} draw */
function turnedAround(g, x, y, turned, draw) {
  g.save();
  g.translate(x, y);
  g.rotate(turned);
  g.translate(-x, -y);
  draw();
  g.restore();
}

// ---------- eyes ----------
// Each species has its own: their color, slant, and shape of pupil. The eyes of raccoons and
// skunks shine at night. Small on the page, eyes are drawn up to 40% larger.
/** @typedef {{ iris: string, pupil: [number, number], tall: number, slant: number, rim: string, shine?: string }} Eye */
/** @type {Record<LargeKind, Eye>} */
const EYES = {
  dog: { iris: '#6a3d1c', pupil: [0.62, 0.62], tall: 0.95, slant: 0.1, rim: '#2a1a10' },
  coyote: { iris: '#e0a92e', pupil: [0.42, 0.42], tall: 0.68, slant: 0.35, rim: '#1c1814' },
  fox: { iris: '#f0b429', pupil: [0.2, 0.6], tall: 0.72, slant: 0.22, rim: '#1c1814' },
  raccoon: {
    ...{ iris: '#4a3020', pupil: [0.6, 0.6], tall: 1, slant: 0, rim: '#6b665f' },
    shine: '#f4e58a',
  },
  opossum: { iris: '#0d0b0a', pupil: [0.5, 0.5], tall: 1, slant: 0, rim: '#8d837b' },
  skunk: {
    ...{ iris: '#2c1c14', pupil: [0.5, 0.5], tall: 1, slant: 0, rim: '#77706a' },
    shine: '#e9c46a',
  },
};
let eyeSize = 1;
/** @param {number} half half the width of the head, in px of the page */
const setEyeSize = half => (eyeSize = 1.4 - 0.4 * clamp((half - 4) / 8, 0, 1));
/** @param {Pen} g @param {LargeKind} kind @param {number} x @param {number} y @param {number} r @param {boolean} [closed] */
function eyes(g, kind, x, y, r, closed = false) {
  const eye = EYES[kind],
    big = r * eyeSize;
  for (const side of [-1, 1]) {
    g.save();
    g.translate(side * x, y);
    g.rotate(side * eye.slant);
    if (closed) {
      g.strokeStyle = LINE;
      g.lineWidth = r * 0.5;
      g.beginPath();
      g.moveTo(-big, 0);
      g.lineTo(big, 0);
      g.stroke();
    } else {
      g.scale(1, eye.tall);
      oval(g, eye.rim, 0, 0, big * 1.22, big * 1.22);
      oval(g, (night() && eye.shine) || eye.iris, 0, 0, big, big);
      // pupils stay upright on the face, however the eye slants
      oval(g, '#0d0b0a', 0, 0, big * eye.pupil[0], big * eye.pupil[1], 0, -side * eye.slant);
      oval(g, '#fff', big * 0.3 - side * 0.05, -big * 0.35, big * 0.26, big * 0.26);
    }
    g.restore();
  }
}
// small animals have plain dark dots, one on each side of a head that points to +x
/** @param {Pen} g @param {number} x @param {number} y @param {number} r */
function dotEyes(g, x, y, r) {
  const big = r * (1 + (eyeSize - 1) * 0.6);
  for (const side of [-1, 1]) oval(g, '#14100d', x, side * y, big, big);
}

// ---------- the large ones, with their heads up (toward -y) ----------
/**
 * Four legs. Those across from each other go together in a walk; in a run both front legs
 * reach out while both hind legs push.
 * @param {Pen} g
 * @param {{ front: Leg, hind: Leg, reach: number, wide: number, color: string, feet?: string }} look
 * @param {Motion} m
 * @param {(legs: Leg[]) => void} [change] moves them from there: front, hind, front, hind
 */
function drawLegs(g, { front, hind, reach, wide, color, feet = color }, m, change) {
  /** @type {Leg[]} */
  const legs = [];
  for (const side of [-1, 1])
    for (const [x1, y1, x2, y2] of [front, hind]) {
      const isHind = y1 === hind[1],
        walk = Math.cos(TURN * (m.step + (side > 0 ? 0.5 : 0) + (isHind ? 0.5 : 0))),
        gallop = Math.cos(TURN * (m.step + (isHind ? 0.45 : 0) + side * 0.04)),
        swing = m.gait * reach * mix(walk, gallop * 1.5, m.run),
        // lying down, the front paws point ahead and the hind ones are tucked in
        x = mix(x2, isHind ? x2 * 0.95 : x1 * 0.95, m.lie),
        y = mix(y2 - swing, isHind ? y1 + 1 : y1 - (y1 - y2) * 1.1 - 12.5, m.lie),
        // in the air, all four are stretched out
        stretch = m.air * (isHind ? 4.5 : -5);
      legs.push([side * x1, y1, side * x, y + stretch]);
    }
  change?.(legs);
  g.lineCap = 'round';
  for (const [paint, width] of /** @type {[string, number][]} */ ([
    [LINE, wide + 1.7],
    [color, wide],
  ])) {
    g.strokeStyle = paint;
    g.lineWidth = width;
    g.beginPath();
    for (const [x1, y1, x2, y2] of legs) {
      g.moveTo(x1, y1);
      g.lineTo(x2, y2);
    }
    g.stroke();
  }
  g.lineCap = 'butt';
  if (feet !== color) for (const [, , x, y] of legs) oval(g, feet, x, y, wide * 0.5, wide * 0.5);
}
// how far the trunk turns from side to side as it walks, while the head stays level
const waddle = (/** @type {Motion} */ m, /** @type {number} */ much) =>
  much * m.gait * Math.sin(TURN * m.step) * (1 - m.run);
// the head dips with each step, and up and down while it eats
const nod = (/** @type {Motion} */ m, /** @type {number} */ deep) =>
  -deep * m.eat - 0.8 * m.eat * Math.sin(m.time * 18) - 0.6 * m.gait * Math.cos(2 * TURN * m.step);

// A dog: broad chest, ears folded at the back of a wide head with rounded flaps falling
// outward and forward, a blunt pale muzzle with a black nose, and a curled-up tail. Drawn 31
// units long, nose at y = -17.
/** @param {Pen} g @param {Motion} m */
function drawDog(g, m) {
  const coat = WILD.dog.col,
    breath = 1 + 0.035 * m.lie * Math.sin(m.time * 2.4) + 0.03 * m.pant * Math.sin(m.time * 15),
    long = 1 + 0.07 * m.run * m.gait * Math.cos(TURN * m.step);
  oval(g, SHADE, 1.5, 4, 7.5 + m.lie, 12);
  turnedAround(g, 0, 3, waddle(m, 0.05), () => {
    drawLegs(
      g,
      { front: [4, -1, 6.3, -4.5], hind: [3.5, 11, 5.6, 14.5], reach: 4.6, wide: 2.8, color: coat },
      m,
    );
    // the tail is curled up, and streams out behind when it runs
    g.lineCap = 'round';
    for (const [color, width] of /** @type {[string, number][]} */ ([
      [LINE, 4.4],
      [coat, 2.6],
    ])) {
      g.strokeStyle = color;
      g.lineWidth = width;
      g.beginPath();
      g.moveTo(0, 12);
      g.bezierCurveTo(
        ...[m.sway * 0.4, 20, mix(8, m.sway * 0.5, m.run) + m.sway, mix(22, 23, m.run)],
        ...[mix(8, m.sway, m.run) + m.sway * 1.3, mix(16, 27, m.run)],
      );
      g.stroke();
    }
    g.lineCap = 'butt';
    g.save();
    g.scale(breath, long);
    const hips = 6.5 + 1.6 * m.lie;
    g.beginPath();
    g.moveTo(0, -7);
    g.bezierCurveTo(8.5, -7, 7.5, 2, 4.8, 6);
    g.bezierCurveTo(hips, 13, 3, 14, 0, 14);
    g.bezierCurveTo(-3, 14, -hips, 13, -4.8, 6);
    g.bezierCurveTo(-7.5, 2, -8.5, -7, 0, -7);
    g.closePath();
    fill(g, coat, 1.2);
    g.restore();
  });
  turnedAround(g, 0, -5, m.look, () => {
    g.translate(0, nod(m, 3.2) - 1.5 * m.run);
    oval(g, coat, 0, -8, 6, 5.6, 1.2);
    if (m.pant > 0.05)
      oval(g, '#e58a92', 0.5, -17.6 - 0.9 * Math.sin(m.time * 15), 1.3, 2.2 * m.pant, 0.7);
    oval(g, '#e8d6b8', 0, -14.3, 2.5, 3.1, 1.2);
    oval(g, '#14110e', 0, -16, 1.7, 1.2);
    g.lineJoin = 'round';
    const back = 4.6 * m.run * (0.8 + 0.7 * Math.sin(TURN * m.step)); // the ears fly back in a run
    for (const side of [-1, 1]) {
      // each ear folds at the back of the head, and a rounded flap falls outward and forward from
      // the fold; the darker wedge is the inside of the ear, seen under the fold
      shape(g, '#3d2618', [
        [side * 3.6, -3.4],
        [side * 2.1, -5.8],
        [side * 4.6, -7.4],
      ]);
      g.beginPath();
      g.moveTo(side * 3.6, -3.4);
      g.lineTo(side * 8.6, -5.2 + back * 0.4);
      g.quadraticCurveTo(side * 10.8, -6.2 + back, side * 10.6, -8.6 + back);
      g.quadraticCurveTo(side * 10.2, -13 + back, side * 7.8, -13.4 + back);
      g.quadraticCurveTo(side * 5.8, -13.4 + back * 0.6, side * 4.9, -9);
      g.closePath();
      fill(g, '#6b4230', 1.2);
    }
    g.lineJoin = 'miter';
    eyes(g, 'dog', 2.1, -10.7, 1.15, m.lie > 0.9 && m.time % 19 > 6);
  });
}

// A coyote: as long as a dog but much narrower, with long thin legs, big pointed ears, a thin
// muzzle, and a straight bushy tail with a black tip. Drawn 32 units long, nose at y = -19.
/** @param {Pen} g @param {Motion} m */
function drawCoyote(g, m) {
  const coat = '#a08a6c',
    line = 1.1;
  oval(g, SHADE, 1.5, 4, 4.5, 12);
  turnedAround(g, 0, 3, waddle(m, 0.04), () => {
    drawLegs(
      g,
      {
        ...{ front: [2.4, -1, 4.6, -4.5], hind: [2, 10, 4.4, 14.5] },
        ...{ reach: 5, wide: 1.7, color: '#b8946a' },
      },
      m,
    );
    turnedAround(g, 0, 12, -m.sway * 0.06, () => {
      oval(g, coat, 0, 18, 2.5, 6.5, line);
      oval(g, '#1c1814', 0, 22.6, 1.7, 2.2);
    });
    oval(g, coat, 0, 2.5, 3.9, 10.5 * (1 + 0.06 * m.run * Math.cos(TURN * m.step)), line);
    g.strokeStyle = '#5a4a38';
    g.lineWidth = 1.8;
    g.beginPath();
    g.moveTo(0, -4);
    g.lineTo(0, 11);
    g.stroke();
  });
  turnedAround(g, 0, -6, m.look, () => {
    g.translate(0, nod(m, 2.6));
    // ears behind a narrow wedge of a head
    for (const side of [-1, 1])
      shape(
        g,
        '#b8794a',
        [
          [side * 1.2, -11],
          [side * 5, -15],
          [side * 4, -7],
        ],
        line,
      );
    shape(
      g,
      coat,
      [
        [-3.2, -7],
        [-2.9, -11],
        [-1.1, -18.4],
        [1.1, -18.4],
        [2.9, -11],
        [3.2, -7],
      ],
      line,
    );
    oval(g, '#14110e', 0, -18.4, 1.1, 1.1);
    eyes(g, 'coyote', 1.65, -11.4, 1.05);
  });
}

// Raccoons, opossums, skunks, and foxes share one body plan, with their own tails, ears, and
// markings. half is half the width, a drawing choice: stout raccoons and skunks, slim foxes.
const VISITORS = {
  raccoon: {
    ...{ half: 7.8, nose: -14, leg: '#4a4744', feet: '#24211f', wide: 2.6, reach: 3.2 },
    ...{ waddle: 0.11, tail: WILD.raccoon.col, tailWide: 4.5, eyes: [1.95, -9.8, 0.9] },
  },
  opossum: {
    ...{ half: 7, nose: -16, leg: '#57504b', feet: '#e5a9a5', wide: 2, reach: 3 },
    ...{ waddle: 0.13, tail: '#d9a3a0', tailWide: 2, eyes: [1.95, -9.8, 1.1] },
  },
  skunk: {
    ...{ half: 7.5, nose: -14, leg: '#1c1c1e', feet: '#3a3a3e', wide: 2.6, reach: 2.8 },
    ...{ waddle: 0.14, tail: WILD.skunk.col, tailWide: 6, eyes: [1.75, -10.9, 1.1] },
  },
  fox: {
    ...{ half: 5.6, nose: -16, leg: '#3a2a22', feet: '#1c1814', wide: 1.8, reach: 4.6 },
    ...{ waddle: 0.03, tail: WILD.fox.col, tailWide: 6, eyes: [2, -9.5, 1.05] },
  },
};
/** @param {Pen} g @param {Visitor} kind @param {Motion} m */
function drawVisitor(g, kind, m) {
  const look = VISITORS[kind],
    coat = WILD[kind].col,
    { half } = look,
    perCm = (13 - look.nose) / SIZES[kind].body, // drawn from the nose to the rump at y = 13
    line = 3.14 * perCm,
    tailEnd = 13 + SIZES[kind].tail * perCm,
    bend = 4 * (1 - m.gait) + m.sway * 1.6,
    tip = m.sway * 2.4;
  const tail = (
    /** @type {number} */ from,
    /** @type {string} */ color,
    /** @type {number} */ width,
  ) => {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.beginPath();
    g.moveTo(0, from);
    g.quadraticCurveTo(bend, (13 + tailEnd) / 2, tip, tailEnd);
    g.stroke();
  };
  oval(g, SHADE, 1.5, 4, half + 0.5, 11);
  turnedAround(g, 0, -2, waddle(m, look.waddle), () => {
    drawLegs(
      g,
      {
        front: [half * 0.55, -3, half * 0.92, -7],
        hind: [half * 0.6, 8, half * 1.08, 11.5],
        ...{ reach: look.reach, wide: look.wide, color: look.leg, feet: look.feet },
      },
      m,
      legs => {
        if (kind !== 'raccoon' || !m.eat) return;
        // one paw reaches out into the food while the other holds some to its mouth
        const beat = m.time * 1.5;
        for (const [i, side] of [
          [0, -1],
          [2, 1],
        ]) {
          const itsTurn = Math.floor(beat) % 2 === (side > 0 ? 1 : 0),
            out = itsTurn ? Math.sin(Math.PI * (beat % 1)) : 0,
            to = [side * 3.6, -6, side * mix(1.6, 3, out), mix(-14.5, -20, out)];
          legs[i] = /** @type {Leg} */ (legs[i].map((from, n) => mix(from, to[n], m.eat)));
        }
      },
    );
    g.lineCap = 'round';
    if (m.tailUp < 0.5) {
      tail(10, LINE, look.tailWide + 2 * line);
      tail(10, look.tail, look.tailWide);
      if (kind === 'raccoon') {
        g.setLineDash([2.5, 2.5]);
        g.lineCap = 'butt';
        tail(12, '#2a2826', 4.6);
        g.setLineDash([]);
      }
      if (kind === 'skunk') tail(11, '#f4f1ea', 1.8);
      if (kind === 'fox') oval(g, '#f4efe6', tip, tailEnd, 3, 3);
    }
    g.lineCap = 'butt';
    const long = 10 * (1 - 0.1 * m.low + 0.05 * m.run * Math.cos(TURN * m.step));
    oval(g, coat, 0, 3, half * (1 + 0.02 * Math.sin(m.time * 2.5) * (1 - m.gait)), long, line);
    if (kind === 'skunk') {
      g.fillStyle = '#f4f1ea';
      g.fillRect(-1.5, -6, 3, 18);
    }
    if (m.tailUp >= 0.5) {
      // the tail stands up, so from above it is a big tuft over the rump
      const r = 4 + 7.2 * (m.tailUp - 0.5);
      g.beginPath();
      for (let i = 0; i < 22; i++) {
        const angle = (i / 22) * TURN,
          far = r * (i % 2 ? 1.14 : 0.9) * (1 + 0.03 * Math.sin(m.time * 20 + i));
        g.lineTo(far * Math.cos(angle), 12 + far * Math.sin(angle));
      }
      g.closePath();
      fill(g, coat, line);
      oval(g, '#f4f1ea', 0, 12, r * 0.5, r * 0.62);
    }
  });
  turnedAround(g, 0, -5, m.look, () => {
    // a raccoon brings the food to its mouth, so its head stays up
    g.translate(0, nod(m, kind === 'raccoon' ? 0.9 : 2.6) + 1.5 * m.low);
    // big upright ears with black backs
    if (kind === 'fox')
      for (const side of [-1, 1])
        shape(
          g,
          '#1c1814',
          [
            [side * 1.4, -10.5],
            [side * 7.6, -14],
            [side * 5.2, -6.5],
          ],
          line,
        );
    shape(
      g,
      coat,
      [
        [-4.5, -5],
        [-4, -11],
        [0, look.nose],
        [4, -11],
        [4.5, -5],
      ],
      line,
    );
    if (kind === 'raccoon') {
      g.fillStyle = '#24211f';
      g.fillRect(-4.2, -11, 8.4, 2.6);
    }
    if (kind === 'fox')
      shape(g, '#f4efe6', [
        [-3, -9],
        [0, -15],
        [3, -9],
      ]);
    if (kind === 'opossum') oval(g, '#f0b8b8', 0, -15.5, 1.4, 1.4);
    else oval(g, kind === 'skunk' ? '#4a4648' : '#14110e', 0, look.nose + 0.9, 1.15, 0.95);
    const [x, y, r] = look.eyes;
    eyes(g, kind, x, y, r);
  });
}

// Real sizes in cm (nose to rump, then tail), so that they are drawn to the same scale as the
// cats (sources: NOTES.md, 2026-12-22, animal drawings; the dog's length is an estimate for a
// medium stray).
const PX_PER_CM = 0.35, // a grown female cat, about 50 cm, is drawn about 17.6 px long
  SIZES = {
    raccoon: { body: 57, tail: 26 },
    opossum: { body: 41, tail: 29 },
    skunk: { body: 37, tail: 22 },
    fox: { body: 60, tail: 37 },
    dog: { body: 90, tail: 0 },
    coyote: { body: 90, tail: 0 },
  },
  /** how far a stride takes each, in px at the usual size @type {Record<LargeKind, number>} */
  STRIDES = { dog: 24, coyote: 24, fox: 18, raccoon: 14, opossum: 10, skunk: 10 };
const unitsLong = (/** @type {LargeKind} */ kind) =>
  kind === 'dog' ? 31 : kind === 'coyote' ? 32 : 13 - VISITORS[kind].nose;

// ---------- how they move ----------
/**
 * How each animal has moved on the screen lately, kept here and not on the animal.
 * @typedef {Motion & { x: number, y: number, heading: number, pace: number, at: number, tick: number,
 *   ticked: number, ran: number, lift: number, hop: number, hops: boolean, sprayed: number, flight: Flight | null }} Moves
 */
/** @typedef {{ x: number, y: number, h: number, since: number }} Flight where a bird took off */
/** @type {WeakMap<object, Moves>} */
const lastMoves = new WeakMap();
const TOO_FAR = 60, // px; an animal that is this far away at once did not walk there
  STOPPED_MS = 150, // when the colony stands still for this long, its animals do too
  FASTEST = 4; // a second; quicker legs would only flicker, so then the paws slide
/**
 * Where an animal is in its stride, after the time since it was last drawn.
 * @param {Animal} animal
 * @param {number} long how long it is, in px
 * @param {number} stride in px
 * @param {number | null} [faces] where it looks, if not where it goes
 */
function moveOn(animal, long, stride, faces = null) {
  const now = performance.now(),
    head = faces ?? animal.h ?? 0;
  let moves = lastMoves.get(animal);
  if (!moves) {
    moves = {
      ...STILL,
      ...{ x: animal.x, y: animal.y, heading: head, pace: 0, at: now, tick: S.tick, ticked: now },
      ...{ ran: -9, lift: 0, hop: 0, hops: false, sprayed: -9, flight: null },
      ...{ step: ((animal.id ?? 0) * 0.37) % 1, time: (animal.id ?? 0) % 50 },
    };
    lastMoves.set(animal, moves);
    return { moves, seconds: 0, moved: 0 };
  }
  // after a while out of sight, go on as if no time had passed
  const passed = Math.min(0.1, (now - moves.at) / 1000);
  moves.at = now;
  if (moves.tick !== S.tick) [moves.tick, moves.ticked] = [S.tick, now];
  if (!passed || now - moves.ticked > STOPPED_MS) return { moves, seconds: 0, moved: 0 };
  const far = Math.hypot(animal.x - moves.x, animal.y - moves.y),
    moved = far > TOO_FAR ? 0 : far,
    toGo = Math.atan2(Math.sin(head - moves.heading), Math.cos(head - moves.heading));
  moves.x = animal.x;
  moves.y = animal.y;
  moves.heading += toGo * (1 - Math.exp(-passed / 0.1 - moved / (1.5 * long)));
  moves.pace += (moved / passed - moves.pace) * (1 - Math.exp(-passed / 0.1));
  moves.gait = Math.min(1, moves.pace / (0.6 * long));
  if (moves.gait < 0.05) moves.gait = 0;
  moves.step += Math.min(FASTEST, moves.pace / stride) * passed;
  moves.time += passed;
  moves.sway =
    moves.gait * Math.sin(TURN * moves.step) + 0.5 * (1 - moves.gait) * Math.sin(1.9 * moves.time);
  return { moves, seconds: passed, moved };
}
/** Brings parts of a motion closer to where they should be. @param {Moves} moves @param {number} seconds @param {Partial<Motion>} to @param {number} [takes] */
function settle(moves, seconds, to, takes = 0.15) {
  for (const key of /** @type {(keyof Motion)[]} */ (Object.keys(to))) {
    const goal = to[key] ?? moves[key];
    moves[key] += (goal - moves[key]) * (1 - Math.exp(-seconds / takes));
  }
}
const isAt = (/** @type {number | undefined} */ tick) => tick !== undefined && S.tick - tick <= 1;
const towards = (
  /** @type {{ x: number, y: number }} */ from,
  /** @type {{ x: number, y: number }} */ to,
) => Math.atan2(to.y - from.y, to.x - from.x);

const SPRAY = { lasts: 1.9, turns: 0.3 }; // seconds
/** What the simulation has an animal do, as far as it can be seen. @param {Animal} animal @param {LargeKind} kind @param {number} long */
function moveLarge(animal, kind, long) {
  const isRaider = kind !== 'dog' && kind !== 'fox' && kind !== 'coyote',
    eatsHere = isRaider && (isAt(animal.ate) || isAt(animal.scav)),
    // a raider eats beside a bowl or scraps, and turns to them
    spot = isRaider && isAt(animal.ate) ? animal.spot : null,
    before = lastMoves.get(animal);
  let faces = spot ? towards(animal, spot) : null;
  if (kind === 'skunk' && before) {
    const cat = S.cats.find(
      other =>
        other.sprayed > S.tick + 2.5 * DAY - 6 &&
        Math.hypot(other.x - animal.x, other.y - animal.y) < 40,
    );
    if (cat && before.time - before.sprayed > SPRAY.lasts) before.sprayed = before.time;
    // it turns its back to where the cat was
    const since = before.time - before.sprayed;
    if (since === 0 && cat) sprayedFrom.set(animal, towards(cat, animal));
    if (since < SPRAY.lasts) faces = sprayedFrom.get(animal) ?? faces;
  }
  const { moves, seconds } = moveOn(animal, long, STRIDES[kind] * catView.animalSize, faces),
    stands = moves.gait < 0.15;
  if (kind === 'dog') {
    const rests = animal.rest > 0 && !animal.chase,
      runs = !!animal.chase;
    if (runs) moves.ran = moves.time;
    const since = moves.time - moves.ran,
      eats = rests && stands && !!animal.food;
    settle(moves, seconds, {
      run: runs ? 1 : 0,
      eat: eats ? 1 : 0,
      // out of breath after a chase, and only then lying down
      pant: rests && stands && since < 4 ? 1 : 0,
      lie: rests && stands && !eats && since >= 4 ? 1 : 0,
      // it looks around now and then while it stands or lies
      look: rests && stands && !eats ? 0.3 * Math.sin(moves.time * 0.9) ** 5 : 0,
    });
  } else if (kind === 'coyote') {
    const runs = !!animal.chase;
    settle(moves, seconds, { run: runs ? 1 : 0, eat: stands && seconds ? 1 : 0 });
  } else if (kind === 'fox') {
    const hunts = /^(Hunting|Stalking)/.test(animal.doing ?? ''),
      near = hunts ? nearestVictim(animal, 24) : Infinity;
    settle(moves, seconds, {
      eat: stands && /^(Eating|Scavenging)/.test(animal.doing ?? '') ? 1 : 0,
      low: hunts ? 1 : 0,
    });
    // it leaps over the last stretch; the simulation counts prey within 7 px as reached
    const air = near < 24 ? Math.sin(Math.PI * clamp(1 - (near - 7) / 17, 0, 1)) : 0;
    settle(moves, seconds, { air }, 0.06);
    moves.lift = 7 * moves.air;
  } else {
    const since = moves.time - moves.sprayed;
    settle(moves, seconds, {
      eat: eatsHere && stands ? 1 : 0,
      tailUp: since < SPRAY.lasts ? 1 : 0,
      look: eatsHere && kind === 'raccoon' ? 0.09 * Math.sin(moves.time * 4) : 0,
    });
  }
  return moves;
}
/** @type {WeakMap<Animal, number>} */
const sprayedFrom = new WeakMap();
// how far a fox is from the nearest animal it may catch
/** @param {Animal} fox @param {number} within */
function nearestVictim(fox, within) {
  let nearest = Infinity;
  const look = (/** @type {{ x: number, y: number }} */ other) => {
    if (Math.abs(other.x - fox.x) < within && Math.abs(other.y - fox.y) < within)
      nearest = Math.min(nearest, Math.hypot(other.x - fox.x, other.y - fox.y));
  };
  if (/kitten/.test(fox.doing)) {
    for (const cat of S.cats) if (cat.age < ADULT) look(cat);
  } else for (const prey of S.prey) if (!prey.gone && !prey.bird && !prey.hid) look(prey);
  return nearest;
}

/**
 * Draws a dog, coyote, fox, raccoon, opossum, or skunk on the map.
 * @param {Pen} g in map px
 * @param {Animal} animal
 * @param {LargeKind} kind
 * @param {number} pixels canvas pixels for each map px
 * @param {boolean} [moves] whether its body moves; if not, only its place does
 */
export function drawLargeAnimal(g, animal, kind, pixels, moves = true) {
  const long = SIZES[kind].body * PX_PER_CM * catView.animalSize,
    z = long / unitsLong(kind),
    motion = moves ? moveLarge(animal, kind, long) : STILL,
    heading = moves ? /** @type {Moves} */ (motion).heading : (animal.h ?? 0),
    lift = moves ? /** @type {Moves} */ (motion).lift * 2 * catView.animalSize : 0;
  setEyeSize((6 * z * pixels) / devicePixelRatio);
  g.save();
  g.translate(animal.x, animal.y);
  if (lift > 0.2) {
    g.save();
    g.rotate(heading + Math.PI / 2);
    oval(g, 'rgba(0,0,0,.25)', 0, 0, 4 * z, 9 * z);
    g.restore();
  }
  g.translate(0, -lift);
  g.rotate(heading + Math.PI / 2);
  g.scale(z, z);
  if (kind === 'dog') drawDog(g, motion);
  else if (kind === 'coyote') drawCoyote(g, motion);
  else drawVisitor(g, kind, motion);
  if (moves && kind === 'skunk') drawSpray(g, /** @type {Moves} */ (motion));
  g.restore();
}
// A cloud behind the skunk, which has its back to the cat.
/** @param {Pen} g @param {Moves} moves */
function drawSpray(g, moves) {
  const part = (moves.time - moves.sprayed - SPRAY.turns) / (SPRAY.lasts - SPRAY.turns);
  if (part <= 0 || part >= 1) return;
  const out = ease(part * 1.8),
    opacity = g.globalAlpha;
  g.globalAlpha = opacity * 0.2 * (1 - part);
  for (let i = 0; i < 40; i++) {
    // spread evenly, without chance
    const aside = ((i * 0.754877) % 1) - 0.5,
      far = (0.25 + 0.75 * ((i * 0.56984) % 1)) * out;
    oval(g, '#ced670', 65 * aside * far, 17 + 90 * far, 5 + 11 * part, 5 + 12 * part);
  }
  g.globalAlpha = opacity;
}

// ---------- the small ones, with their heads to +x ----------
/** A rabbit's hop is this long for its size; a mouse's and rat's stride, for theirs. */
const HOP = { walk: 9, run: 16 },
  SCURRY = 7;
/**
 * @param {Pen} g
 * @param {Moves} m
 * @param {boolean} runs
 * @param {boolean} plain whether it is so small on the page that only its outline can be seen
 */
function drawRabbit(g, m, runs, plain) {
  const air = m.hops ? Math.sin(Math.PI * Math.min(1, m.hop / 0.65)) : 0,
    lands = m.hops ? Math.max(0, Math.sin(Math.PI * Math.max(0, (m.hop - 0.6) / 0.4))) : 0,
    long = 1 + 0.26 * air - 0.12 * lands,
    wide = 1 - 0.12 * air + 0.08 * lands,
    twitch = 0.16 * Math.sin(m.time * 1.3) ** 9 - 0.25 * air, // the ears lie back in a hop
    nibble = m.hops ? 0 : 0.6 + 0.4 * Math.sin(m.time * 1.2),
    coat = runs ? '#c29560' : '#a07a50';
  if (!plain)
    for (const side of [-1, 1]) {
      // big hind feet, which kick out behind in a hop, and small front paws
      const back = -2.6 - 5.2 * air + 2.4 * lands;
      oval(g, '#8a6640', back, side * (3.5 - 0.9 * air), 3, 1.25, 0, -side * 0.15);
      oval(g, '#8a6640', 4.6 + 3.2 * air, side * 1.9, 1.7, 0.9);
    }
  oval(g, coat, 0, 0, 6 * long, 4 * wide);
  const at = 6 * long + nibble + 0.5 * nibble * Math.sin(m.time * 24);
  oval(g, coat, at, 0, 3, 2.5);
  // two long ears in a V, with dark rims and pink inside, so that it reads as a rabbit at a glance
  for (const side of [-1, 1]) {
    g.save();
    g.translate(at - 0.5, side * 1.4);
    g.rotate(side * (2.65 - twitch));
    oval(g, '#6b4a2c', 5, 0, 5.8, 1.8);
    oval(g, '#eab5a4', 5.2, 0, 4.5, 1);
    g.restore();
  }
  if (!plain) dotEyes(g, at + 0.6, 1.65, 0.5);
  oval(g, '#f4efe6', -6 * long, 0, 1.8, 1.8);
}
/**
 * @param {Pen} g
 * @param {boolean} isRat
 * @param {Motion} m
 * @param {boolean} runs
 * @param {boolean} plain
 */
function drawRodent(g, isRat, m, runs, plain) {
  const [half, wide, tail] = isRat ? [4.5, 2.6, 13] : [4, 2.4, 9],
    coat = isRat ? (runs ? '#7d6a5c' : '#5b4a3f') : runs ? '#efe3cf' : '#b9a58c',
    wave = 2.2 * m.gait * Math.sin(TURN * m.step) + 0.9 * (1 - m.gait) * Math.sin(m.time * 1.4);
  g.strokeStyle = isRat ? '#8a6f66' : '#5c5148';
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(-half, 0);
  if (plain) g.quadraticCurveTo(-tail + 2, -2, -tail, 0);
  else g.bezierCurveTo(-half - 2, -wave, -tail + 2, wave * 1.2, -tail, -wave * 0.8);
  g.stroke();
  if (plain) return oval(g, coat, 0, 0, half, wide);
  g.rotate(0.14 * m.gait * Math.sin(TURN * m.step));
  for (const side of [-1, 1])
    for (const hind of [0, 0.5]) {
      const swing = 1.5 * m.gait * Math.cos(TURN * (m.step + (side > 0 ? 0.5 : 0) + hind));
      oval(
        g,
        isRat ? '#c9a298' : '#d9b8a8',
        (hind ? -2.2 : 2.2) + swing,
        side * (wide + 0.1),
        ...[0.95, 0.6],
      );
    }
  oval(g, coat, 0, 0, half, wide);
  const nose = half * 0.72 + 0.25 * (1 - m.gait) * Math.sin(m.time * 26); // it sniffs when it stops
  oval(g, coat, nose, 0, half * 0.42, wide * 0.62);
  for (const side of [-1, 1])
    oval(
      g,
      isRat ? '#8d756a' : '#d8a99a',
      half * 0.5,
      side * wide * 0.62,
      ...[wide * 0.36, wide * 0.36],
    );
  dotEyes(g, nose + half * 0.14, wide * 0.36, 0.27);
}
/** @param {Pen} g @param {number} peck 0 to 1 @param {number} flies 0 to 1 @param {number} time */
function drawBird(g, peck, flies, time) {
  if (flies > 0) {
    const beat = Math.sin(time * 42);
    for (const side of [-1, 1]) {
      g.beginPath();
      g.moveTo(2, side * 1.5);
      g.quadraticCurveTo(
        ...[3 + beat, side * 8 * flies, -1 - 2 * beat, side * (6.5 + 4.5 * beat) * flies],
      );
      g.quadraticCurveTo(-3, side * 4, -3, side * 1.5);
      g.closePath();
      fill(g, '#5f4535');
    }
  }
  shape(g, '#5f4535', [
    [-4, -1],
    [-8.5, -1.9],
    [-8.5, 1.9],
    [-4, 1],
  ]);
  oval(g, '#7a5a44', 0, 0, 5, 3 - 0.5 * flies);
  const at = 4 + 1.8 * peck;
  shape(g, '#e0a93a', [
    [at + 1.8, -0.9],
    [at + 4.2, 0],
    [at + 1.8, 0.9],
  ]);
  oval(g, '#c4462f', at, 0, 2.4, 2.4);
  dotEyes(g, at + 0.7, 1.3, 0.36);
}

const FLIGHT = { seconds: 0.7, high: 32, leaves: 130 }; // px at the usual size: how high it flies, and how far before it is out of sight
/**
 * Draws a mouse, rat, rabbit, or bird on the map.
 * @param {Pen} g in map px
 * @param {Prey} prey
 * @param {number} pixels canvas pixels for each map px
 * @param {boolean} [moves] whether its body moves; if not, only its place does
 */
export function drawSmallAnimal(g, prey, pixels, moves = true) {
  const isMouse = !prey.bird && !prey.rat && !prey.rabbit,
    shown = isMouse ? catView.mouseSize : catView.animalSize,
    // young rabbits are small
    z =
      shown *
      (prey.rat
        ? prey.big
          ? 1.5
          : 1.1
        : prey.rabbit
          ? prey.grown
            ? 1.1
            : 0.51 + (0.22 * /** @type {number} */ (prey.weight)) / 220
          : 1),
    runs = !!prey.run,
    onPage = (4 * z * pixels) / devicePixelRatio, // half its length, in px of the page
    plain = onPage < 2.2;
  setEyeSize(onPage);
  g.save();
  if (!moves || (isMouse && plain)) {
    g.translate(prey.x, prey.y);
    g.rotate(prey.h);
    g.scale(z, z);
    if (prey.bird) drawBird(g, 0, 0, 0);
    else if (prey.rabbit) drawRabbit(g, { ...RESTING }, runs, plain);
    else drawRodent(g, !!prey.rat, STILL, runs, true);
    g.restore();
    return;
  }
  const hop = (prey.rabbit ? HOP[runs ? 'run' : 'walk'] : SCURRY) * z,
    before = lastMoves.get(prey),
    from = before && { x: before.x, y: before.y, h: before.heading },
    { moves: m, seconds, moved } = moveOn(prey, 8 * z, prey.bird ? 5 * z : hop);
  if (prey.bird) {
    const far = from ? Math.hypot(prey.x - from.x, prey.y - from.y) : 0;
    // a bird that a cat scares is somewhere else in the next step: it is drawn flying there
    if (from && seconds && far > 8) m.flight = { ...from, since: m.time };
    if (m.flight && m.time - m.flight.since >= FLIGHT.seconds) m.flight = null;
    const { flight } = m;
    if (flight) {
      const part = (m.time - flight.since) / FLIGHT.seconds;
      flyingBird(g, flight, prey, ease(part), Math.sin(Math.PI * part), m.time, z);
    } else {
      // it hops a little way, stops, and pecks twice
      const beat = (m.time / 0.9) % 2,
        up = m.gait ? Math.abs(Math.sin(Math.PI * m.step)) : 0,
        peck = m.gait > 0.5 || beat > 1 ? 0 : Math.max(0, Math.sin(2 * TURN * beat));
      g.translate(prey.x, prey.y - 2.4 * up * z);
      g.rotate(m.heading);
      g.scale(z, z);
      drawBird(g, peck, 0, m.time);
    }
  } else if (prey.rabbit) {
    // once in the air, it finishes the hop
    if (moved > 0) m.hops = true;
    if (m.hops) m.hop += seconds * clamp(m.pace / hop, 2.2, FASTEST);
    if (m.hop >= 1) {
      m.hop %= 1;
      if (!moved) [m.hops, m.hop] = [false, 0];
    }
    // it gets ahead in the air, and the rest of it catches up while it is on the ground
    const air = m.hops ? Math.sin(Math.PI * Math.min(1, m.hop / 0.65)) : 0,
      ahead = m.hops && moved ? (ease(m.hop / 0.65) - m.hop) * hop : 0;
    g.translate(prey.x + Math.cos(m.heading) * ahead, prey.y + Math.sin(m.heading) * ahead);
    g.save();
    g.rotate(m.heading);
    oval(g, 'rgba(0,0,0,.25)', 0, 0, 6.3 * z, 4.2 * z);
    g.restore();
    g.translate(0, -3.6 * air * z);
    g.rotate(m.heading);
    g.scale(z * (1 + 0.08 * air), z * (1 + 0.08 * air));
    drawRabbit(g, m, runs, plain);
  } else {
    g.translate(prey.x, prey.y);
    g.rotate(m.heading);
    g.scale(z, z);
    drawRodent(g, !!prey.rat, m, runs, plain);
  }
  g.restore();
}
/** @type {Moves} */
const RESTING = {
  ...STILL,
  ...{ x: 0, y: 0, heading: 0, pace: 0, at: 0, tick: 0, ticked: 0, ran: -9, lift: 0 },
  ...{ hop: 0, hops: false, sprayed: -9, flight: null },
};
/**
 * @param {Pen} g
 * @param {{ x: number, y: number, h: number }} from
 * @param {{ x: number, y: number }} to
 * @param {number} part of the way
 * @param {number} up 0 on the ground to 1 at its highest
 * @param {number} time
 * @param {number} z
 */
function flyingBird(g, from, to, part, up, time, z) {
  const x = mix(from.x, to.x, part),
    y = mix(from.y, to.y, part),
    way = towards(from, to),
    lift = FLIGHT.high * up * z;
  oval(g, 'rgba(0,0,0,.2)', x, y, 4.4 * z, 2.6 * z, 0, way);
  g.translate(x, y - lift);
  g.rotate(way);
  g.scale(z * (1 + 0.5 * up), z * (1 + 0.5 * up));
  drawBird(g, 0, Math.min(1, up * 5), time);
}

// ---------- hawks and owls ----------
/** @typedef {{ back: string, wing: string, bar: string, tip: string, tail: string, head: string, band: string, isOwl: boolean }} Raptor */
/** @type {Raptor} */
const HAWK = {
  // a red-tailed hawk: long fingered wings and a rusty tail
  ...{ back: '#6d4f35', wing: '#5f442d', bar: '#8a6a4a', tip: '#33251a' },
  ...{ tail: '#b4602f', head: '#5a4130', band: '#3a2418', isOwl: false },
};
/** @type {Raptor} */
const OWL = {
  // a barn owl: golden and gray, with broad round wings, a short tail, and a large round head
  ...{ back: '#c79d5f', wing: '#bd9156', bar: '#8f7a62', tip: '#a88252' },
  ...{ tail: '#d3b07a', head: '#d9b67c', band: '#9a7c50', isOwl: true },
};
/**
 * The outline of one wing.
 * @param {Pen | Path2D} path
 * @param {boolean} isOwl
 * @param {number} side -1 left, 1 right
 * @param {number} span 1 fully spread, 0.4 folded
 * @param {number} sweep moves the tip back
 */
function wing(path, isOwl, side, span, sweep) {
  const far = side * (isOwl ? 11.9 : 12.5) * span,
    wrist = side * (5.2 * span + 0.6),
    back = 5.5 * sweep;
  path.moveTo(side, -3.2);
  path.quadraticCurveTo(wrist * 0.7, -5.2, wrist, -4.6 + back * 0.15);
  if (isOwl) {
    path.bezierCurveTo(
      far * 0.85,
      -5 + back * 0.6,
      far * 1.06,
      -1.5 + back,
      far * 0.93,
      1.1 + back,
    );
    path.quadraticCurveTo(far * 0.7, 3.9 + back * 0.6, wrist * 0.9, 3.4 + back * 0.3);
  } else {
    path.quadraticCurveTo(far * 0.75, -4.8 + back * 0.6, far, -2.4 + back);
    // the feathers at the tip are spread like fingers
    for (const [x, y] of [
      [0.9, -1.1],
      [0.97, -0.5],
      [0.85, 0.4],
      [0.9, 1.1],
      [0.76, 1.7],
    ])
      path.lineTo(far * x, y + back);
    path.quadraticCurveTo(far * 0.6, 3.1 + back * 0.6, wrist * 0.9, 3 + back * 0.3);
  }
  path.quadraticCurveTo(side * 2.4, 3.2, side * 1.1, 2.6);
  path.closePath();
}
/**
 * @param {Pen} g
 * @param {Raptor} look
 * @param {{ span: number, sweep: number, fan: number, feet: number }} pose how far its tail is
 *   spread and its claws reach out, 0 to 1
 */
function drawRaptor(g, look, { span, sweep, fan, feet }) {
  const { isOwl } = look,
    line = 0.7;
  if (feet > 0) {
    const reach = -3 - 5.2 * feet;
    g.lineCap = 'round';
    for (const [color, width] of /** @type {[string, number][]} */ ([
      [LINE, 1.15],
      ['#e2b23c', 0.6],
    ])) {
      g.strokeStyle = color;
      g.lineWidth = width;
      g.beginPath();
      for (const side of [-1, 1]) {
        g.moveTo(side, -1);
        g.lineTo(side * 1.5, reach);
        for (const toe of [-0.9, 0, 0.9]) {
          g.moveTo(side * 1.5, reach);
          g.lineTo(side * 1.5 + 1.5 * Math.sin(toe), reach - 1.5 * Math.cos(toe));
        }
      }
      g.stroke();
    }
    g.lineCap = 'butt';
  }
  const open = (isOwl ? 1.5 : 1.7) + 2.3 * fan,
    end = isOwl ? 8 : 10.2;
  g.beginPath();
  g.moveTo(-1.1, 3);
  g.lineTo(-open, end - 0.6);
  g.quadraticCurveTo(0, end + 1, open, end - 0.6);
  g.lineTo(1.1, 3);
  g.closePath();
  fill(g, look.tail, line);
  g.strokeStyle = look.band;
  g.lineWidth = 0.6;
  g.beginPath();
  for (const part of isOwl ? [0.55, 0.8] : [0.82]) {
    const half = 1.1 + (open - 1.1) * part - 0.2,
      y = 3 + (end - 3.6) * part;
    g.moveTo(-half, y);
    g.quadraticCurveTo(0, y + 1, half, y);
  }
  g.stroke();
  for (const side of [-1, 1]) {
    const far = 12.5 * span,
      back = 5.5 * sweep;
    g.beginPath();
    wing(g, isOwl, side, span, sweep);
    fill(g, look.wing, line);
    g.save();
    g.clip();
    const opacity = g.globalAlpha;
    g.globalAlpha = opacity * (isOwl ? 0.45 : 0.85);
    oval(g, look.tip, side * far, 0.5 + back, far * 0.24, 6);
    g.globalAlpha = opacity;
    g.strokeStyle = look.bar;
    g.lineWidth = 0.75;
    g.beginPath();
    for (const y of [0.9, 2.1]) {
      g.moveTo(side * 1.5, y);
      g.quadraticCurveTo(
        ...[side * far * 0.5, y - 0.6 + back * 0.3, side * far * 0.9, y - 1.6 + back],
      );
    }
    g.stroke();
    g.restore();
  }
  oval(g, look.back, 0, 0.3, 2.2, 4.6, line);
  const big = 1 + (eyeSize - 1) * 0.6;
  if (isOwl) {
    // the pale, heart-shaped face looks ahead, so from above only its front edge shows
    oval(g, look.head, 0, -4.6, 2.75, 2.5, line);
    g.beginPath();
    g.moveTo(0, -4.9);
    g.bezierCurveTo(-1, -6.2, -2.7, -5.9, -2.5, -5.2);
    g.quadraticCurveTo(-2, -7.2, 0, -7.3);
    g.quadraticCurveTo(2, -7.2, 2.5, -5.2);
    g.bezierCurveTo(2.7, -5.9, 1, -6.2, 0, -4.9);
    fill(g, '#f6ecdc', 0.35);
    for (const side of [-1, 1]) {
      oval(g, '#120d0a', side * 1.15, -6.2, 0.58 * big, 0.5 * big);
      oval(g, '#fff', side * 1.15 + 0.18, -6.4, 0.16 * big, 0.16 * big);
    }
    shape(
      g,
      '#e3cdb0',
      [
        [-0.3, -6.7],
        [0, -7.9],
        [0.3, -6.7],
      ],
      0.25,
    );
  } else {
    shape(
      g,
      '#2b2622',
      [
        [-0.75, -6.5],
        [0, -8.5],
        [0.75, -6.5],
      ],
      0.3,
    );
    oval(g, '#e8bd3f', 0, -6.6, 0.75, 0.5);
    oval(g, look.head, 0, -4.9, 1.85, 2, line);
    for (const side of [-1, 1]) {
      oval(g, '#e9b93a', side * 1.15, -5.8, 0.55 * big, 0.5 * big, 0.25, side * 0.5);
      oval(g, '#120d0a', side * 1.18, -5.88, 0.27 * big, 0.27 * big);
    }
  }
}

// A swoop lasts 45 ticks. The bird comes in on a line, drops to the spot, and climbs away
// again. The simulation takes the prey at the first tick, and the strike is seen at the 22nd,
// so until then the prey is still drawn, and after that the bird carries it.
/** @typedef {{ x: number, y: number, t: number, owl: boolean }} Swoop */
const STRIKE = 22,
  TICKS_A_SECOND = 13.2; // for which the swoop was drawn: 0.66x speed
// Ticks go by in steps, so between two of them the time since the last one is added.
const clock = { tick: -1, at: 0, takes: 50 };
function ticksNow() {
  const now = performance.now();
  if (S.tick !== clock.tick) {
    const ticks = S.tick - clock.tick;
    if (ticks > 0 && ticks < 60)
      clock.takes += (clamp((now - clock.at) / ticks, 1, 200) - clock.takes) * 0.2;
    clock.tick = S.tick;
    clock.at = now;
  }
  return S.tick - 1 + Math.min(1, (now - clock.at) / clock.takes);
}
/**
 * Where a hawk or owl is above the ground, how high, and which way it flies.
 * @param {Swoop} swoop
 * @param {number} [tick]
 */
export function swoopPlace(swoop, tick = ticksNow()) {
  const since = (tick - swoop.t - STRIKE) / TICKS_A_SECOND, // seconds from the strike, at 0.66x
    size = 2 * catView.animalSize,
    // it can come from anywhere, but always from the same side for the same swoop
    heading = ((swoop.x * 12.9898 + swoop.y * 78.233) % TURN) - Math.PI,
    along =
      since < 0 ? 34 * since * (1 - 0.35 * ease(1 + since / 0.5)) : 9 * since + 15 * since ** 2,
    lift =
      since < 0
        ? 1.5 + 34 * ease((-since - 0.05) / (swoop.owl ? 1.05 : 0.8))
        : 1.5 + 34 * ease((since - 0.12) / 1.8);
  return {
    ...{ since, heading, size, lift: lift * size },
    x: swoop.x + Math.cos(heading) * along * size,
    y: swoop.y + Math.sin(heading) * along * size,
  };
}
/** What each swoop took, or null if it missed. @type {WeakMap<Swoop, { prey?: Prey, cat?: Cat } | null>} */
const taken = new WeakMap();
/** @type {Prey[]} */
let lastPrey = [];
/** @type {Cat[]} */
let lastKittens = [];
/** @type {{ bird: Prey, from: { x: number, y: number, h: number }, to: { x: number, y: number }, since: number, time: number }[]} */
let leaving = [];
const TAKEN = 'Taken by a hawk or owl';
/**
 * Call this once for each picture, before the small animals are drawn. It finds what the
 * swooping birds took and which birds have flown away, since the simulation has already let
 * go of both.
 */
export function watchSmallAnimals() {
  const isSpot = (/** @type {Swoop} */ swoop) => (/** @type {{ x: number, y: number }} */ other) =>
    Math.hypot(other.x - swoop.x, other.y - swoop.y) < 4;
  for (const swoop of S.swoops) {
    if (taken.has(swoop)) continue;
    const isHere = isSpot(swoop),
      prey = [...lastPrey, ...S.prey].find(other => other.gone && isHere(other)),
      cat = [...lastKittens, ...S.cats].find(other => other.dead === TAKEN && isHere(other));
    taken.set(swoop, cat ? { cat } : prey ? { prey } : null);
  }
  const caught = new Set(S.swoops.map(swoop => taken.get(swoop)?.prey));
  for (const bird of lastPrey) {
    if (!bird.bird || !bird.gone || caught.has(bird)) continue;
    const moves = lastMoves.get(bird),
      // one that a cat has caught is right beside it
      cat = S.cats.find(other => Math.hypot(other.x - bird.x, other.y - bird.y) < 12);
    if (!moves || cat) continue;
    const away = moves.heading + 0.6 * Math.sin(bird.id),
      far = FLIGHT.leaves * catView.animalSize;
    leaving.push({
      bird,
      from: { x: bird.x, y: bird.y, h: moves.heading },
      to: { x: bird.x + Math.cos(away) * far, y: bird.y + Math.sin(away) * far },
      ...{ since: performance.now(), time: moves.time },
    });
  }
  lastPrey = S.prey.filter(prey => !prey.gone);
  lastKittens = S.cats.filter(cat => cat.age < ADULT && !cat.dead);
  const now = performance.now();
  leaving = leaving.filter(({ since }) => now - since < FLIGHT.seconds * 1000);
}
/**
 * Draws what is about to be caught by a swooping bird, and birds that fly off the map.
 * @param {Pen} g in map px
 * @param {number} pixels canvas pixels for each map px
 */
export function drawLastSeen(g, pixels) {
  for (const swoop of S.swoops) {
    const victim = taken.get(swoop);
    if (!victim || swoopPlace(swoop).since >= 0) continue;
    if (victim.prey) drawSmallAnimal(g, victim.prey, pixels);
    if (victim.cat) drawCat(g, victim.cat, pixels);
  }
  const opacity = g.globalAlpha;
  for (const { bird, from, to, since, time } of leaving) {
    const part = (performance.now() - since) / (FLIGHT.seconds * 1000);
    g.save();
    g.globalAlpha = opacity * (1 - ease((part - 0.6) / 0.4));
    flyingBird(g, from, to, part * part, ease(part), time + part, catView.animalSize);
    g.restore();
  }
}
/**
 * Draws a hawk or an owl that swoops down.
 * @param {Pen} g in map px
 * @param {Swoop} swoop
 * @param {number} pixels canvas pixels for each map px
 */
export function drawSwoop(g, swoop, pixels) {
  const { x, y, lift, since, heading, size } = swoopPlace(swoop),
    { owl: isOwl } = swoop,
    look = isOwl ? OWL : HAWK,
    dives = upAndDown(since, isOwl ? -0.95 : -0.85, -0.22, 0.25, 0.15),
    brakes = upAndDown(since, -0.2, 0.12, 0.14, 0.2),
    climbs = ease((since - 0.1) / 0.15),
    beats = Math.max(
      climbs * (1 - 0.5 * ease((since - 1.7) / 0.5)),
      isOwl ? 0 : 0.55 * (1 - ease((since + 1.5) / 0.3)),
    ),
    flap = beats * Math.sin((performance.now() / 1000) * (isOwl ? 15 : 17)),
    span =
      (1 - (isOwl ? 0.28 : 0.5) * dives) *
      (1 - 0.3 * Math.max(0, flap) - 0.12 * Math.max(0, -flap)),
    sweep = (isOwl ? 0.35 : 0.95) * dives - 0.25 * brakes + 0.25 * flap,
    opacity = g.globalAlpha * ease((since + 1.67) / 0.25) * (1 - ease((since - 1.45) / 0.25)),
    z = size * (isOwl ? 0.92 : 1) * (1 + (0.018 * lift) / size);
  setEyeSize((2 * z * pixels) / devicePixelRatio);
  // Its shadow on the ground is one path, so that it is equally dark all over. The two wings go
  // round in opposite directions, so the body is added twice to leave no holes.
  const shadow = new Path2D();
  for (let i = 0; i < 2; i++) {
    shadow.moveTo(2.3, 0.5);
    shadow.ellipse(0, 0.5, 2.3, 5.5, 0, 0, TURN);
    shadow.closePath();
  }
  for (const side of [-1, 1]) wing(shadow, isOwl, side, span, sweep);
  g.save();
  g.translate(x, y);
  g.rotate(heading + Math.PI / 2);
  g.scale(size, size);
  g.globalAlpha = opacity * (0.34 - (0.005 * lift) / size);
  g.fillStyle = '#14110e';
  g.fill(shadow);
  g.restore();

  g.save();
  g.globalAlpha = opacity;
  g.translate(x, y - lift);
  g.rotate(heading + Math.PI / 2);
  g.scale(z, z);
  const victim = since >= 0 ? taken.get(swoop) : null;
  if (victim) {
    g.save();
    // a kitten is hidden under its body
    g.translate(0.6, victim.cat ? 0 : isOwl ? -7.8 : -6);
    g.rotate(1 + 0.2 * Math.sin(performance.now() / 120));
    const { prey } = victim,
      small =
        (prey && !prey.bird && !prey.rat && !prey.rabbit ? catView.mouseSize : 0.5 * size) / size;
    if (prey) {
      g.scale(small, small);
      if (prey.bird) drawBird(g, 0, 0, 0);
      else if (prey.rabbit) {
        g.scale(0.6, 0.6);
        drawRabbit(g, RESTING, false, false);
      } else drawRodent(g, !!prey.rat, STILL, false, false);
    }
    g.restore();
  }
  drawRaptor(g, look, {
    ...{ span, sweep, fan: Math.max(brakes, 0.3 * climbs) },
    feet: upAndDown(since, -0.3, 0.15, 0.15, 0.25),
  });
  g.restore();
}
