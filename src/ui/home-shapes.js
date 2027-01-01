//# Drawing, part 3b: the shapes of homes. Which parts a neighbor's house and
//# the caretaker's are drawn from, and their colors.
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

// To the simulation a home is one rectangle on the ground (layout.sheds):
// cats rest anywhere in it. Here that rectangle is divided into parts that do
// not overlap and together nearly fill it: the main house, a wing, a garage, a
// porch, or a patio. So a home can have corners and still cover only ground
// that is its own (docs/design/varied-homes.md). Sizes are map px and, like the
// colors, choices by eye.
//
// A part is { x, y, w, h, look }. Besides what buildings.js says about a look,
// it can have:
//   roof: 'front', a ridge that runs toward the viewer and ends in a gable, or
//     'porch', a low roof on posts
//   reach: how far a front roof runs back over the part behind it
//   floors: 2 for two rows of windows
//   dormers: where small windows stand on the roof, as shares of its width
//   pawSign: a round sign with a paw print on the gable of a front roof
//   patio: paved ground and no building; mat: where its doormat begins, map px

// each roof: its back, its front, and its outline. A house's number (col) picks
// one; sim/map/tiles.js draws it from 0 to 7.
const ROOFS = [
    ['#5b6a7a', '#6f7f90', '#3d4855'],
    ['#7a5d48', '#8f6d55', '#4d3a2c'],
    ['#4f5a4a', '#636f5d', '#333b30'],
    ['#6d6a66', '#84807b', '#47443f'],
    ['#7b4b45', '#925a52', '#4f2f2b'],
    ['#3f4650', '#525a66', '#2a2f37'],
    ['#8a6a4a', '#a07e5b', '#5a4430'],
    ['#5d7068', '#71867d', '#3c4a44'],
  ],
  WALLS = [
    '#d9d3c4',
    '#e3d3b4',
    '#a9bccb',
    '#b8c4a4',
    '#efece2',
    '#d8b7a0',
    '#c98f72',
    '#e6d793',
    '#9fa8ad',
  ],
  DOORS = ['#5d3b2c', '#8c2f2a', '#2f5d50', '#31517a', '#d2a63c'];
const SMALL = 72, // a house narrower than this is a cottage or has two floors
  LARGE = 90, // and one at least this wide can have a garage
  PORCH = 11;

// A number from 0 to 1 that depends only on where the house is, so that it
// looks the same in every frame and takes nothing from the simulation's random
// numbers. `which` tells one choice about a house from another.
const shareFor = ({ x, y }, which) => {
  const wave = Math.sin(x * 12.9898 + y * 78.233 + which * 37.719) * 43758.5453;
  return wave - Math.floor(wave);
};
const pickBy = (list, share) => list[Math.floor(share * list.length)];

// Each shape takes the house's rectangle and what all its parts share, and
// gives its parts from back to front. They are drawn here with the wing or
// garage on one side; homeParts turns half of them round.
const HOME_SHAPES = {
  cottage: (box, base) => [
    { ...box, look: { ...base, roof: 'gable', door: 0.34, windows: [0.72], chimney: true } },
  ],
  twoFloors: (box, base) => [
    {
      ...box,
      look: {
        ...base,
        roof: box.h > box.w || shareFor(box, 6) < 0.5 ? 'hip' : 'gable',
        wall: 25,
        height: 40,
        floors: 2,
        door: 0.5,
        windows: box.w < SMALL ? [0.2, 0.8] : [0.14, 0.32, 0.68, 0.86],
        chimney: true,
      },
    },
  ],
  attic: (box, base) => [
    {
      ...box,
      look: { ...base, roof: 'gable', door: 0.5, windows: [0.18, 0.82], dormers: [0.27, 0.73] },
    },
  ],
  long: (box, base) => [
    {
      ...box,
      look: {
        ...base,
        roof: 'hip',
        door: 0.42,
        windows: [0.1, 0.26, 0.6, 0.76, 0.9],
        chimney: true,
      },
    },
  ],
  porch: ({ x, y, w, h }, base) => [
    {
      x,
      y,
      w,
      h: h - PORCH,
      look: { ...base, roof: 'hip', door: 0.5, windows: [0.2, 0.8], chimney: true },
    },
    {
      x: x + 3,
      y: y + h - PORCH,
      w: w - 6,
      h: PORCH,
      look: { ...base, roof: 'porch', wall: 0, height: PORCH },
    },
  ],
  // a main house across the back, a wing that comes forward, and a patio beside it
  wing: ({ x, y, w, h }, base) => {
    const depth = h * 0.72,
      wing = w * 0.42;
    return [
      {
        x,
        y,
        w,
        h: depth,
        look: { ...base, roof: 'gable', door: 0.6, windows: [0.82], chimney: true },
      },
      patio(x + wing, y + depth, w - wing, h - depth),
      {
        x,
        y: y + depth,
        w: wing,
        h: h - depth,
        look: { ...base, roof: 'front', reach: depth * 0.62, windows: [0.5] },
      },
    ];
  },
  garage: (box, base) => {
    const { x, y, w, h } = box,
      garage = Math.max(32, w * 0.34);
    return [
      {
        x,
        y,
        w: w - garage,
        h,
        look: {
          ...base,
          roof: shareFor(box, 6) < 0.5 ? 'hip' : 'gable',
          door: 0.62,
          windows: [0.2, 0.42, 0.86],
          chimney: true,
        },
      },
      {
        x: x + w - garage,
        y: y + h * 0.2,
        w: garage,
        h: h * 0.8,
        look: { ...base, ...GARAGE },
      },
    ];
  },
  // The rest are for houses that are deeper than they are wide.
  gableFront: (box, base) => [
    { ...box, look: { ...base, roof: 'front', door: 0.3, windows: [0.7], chimney: true } },
  ],
  sideWing: ({ x, y, w, h }, base) => {
    const main = w * 0.62;
    return [
      {
        x,
        y,
        w: main,
        h,
        look: { ...base, roof: 'front', door: 0.3, windows: [0.72], chimney: true },
      },
      {
        x: x + main,
        y: y + h * 0.18,
        w: w - main,
        h: h * 0.5,
        look: { ...base, roof: 'hip', wall: 12, height: 18, windows: [0.5] },
      },
      patio(x + main, y + h * 0.68, w - main, h * 0.32),
    ];
  },
  garageInFront: ({ x, y, w, h }, base) => {
    const depth = h * 0.6,
      garage = w * 0.58;
    return [
      { x, y, w, h: depth, look: { ...base, roof: 'hip', door: 0.78, chimney: true } },
      patio(x + garage, y + depth, w - garage, h - depth),
      {
        x,
        y: y + depth,
        w: garage,
        h: h - depth,
        look: { ...base, ...GARAGE, reach: depth * 0.45 },
      },
    ];
  },
};
const GARAGE = { roof: 'front', wall: 13, height: 19, garageDoor: true };
const patio = (x, y, w, h) => ({ x, y, w, h, look: { patio: true, wall: 0, height: 0 } });

// the shapes that suit a house of this size
function shapesFor({ w, h }) {
  if (h > w)
    return h < SMALL
      ? ['gableFront', 'twoFloors']
      : ['sideWing', 'gableFront', 'garageInFront', 'twoFloors'];
  if (w < SMALL) return ['cottage', 'twoFloors'];
  return w < LARGE ? ['wing', 'porch', 'twoFloors', 'attic'] : ['garage', 'wing', 'attic', 'long'];
}

// the same part on the other side of its house
const mirrored = (part, house) => ({
  ...part,
  x: 2 * house.x + house.w - part.x - part.w,
  look: {
    ...part.look,
    door: part.look.door && 1 - part.look.door,
    windows: part.look.windows?.map(share => 1 - share),
  },
});

// The parts of a neighbor's house, and the name of its shape. shapeBefore: the
// shape of the home before it along the road, which it does not repeat.
export function homeParts(house, shapeBefore) {
  const box = { x: house.x, y: house.y, w: house.w, h: house.h },
    shape = pickBy(
      shapesFor(box).filter(name => name !== shapeBefore),
      shareFor(box, 5),
    ),
    parts = HOME_SHAPES[shape](box, {
      colors: ROOFS[house.col || 0],
      wallColor: pickBy(WALLS, shareFor(box, 2)),
      doorColor: pickBy(DOORS, shareFor(box, 3)),
      wall: 15,
      height: 26,
    });
  return {
    shape,
    parts: shareFor(box, 4) < 0.5 ? parts.map(part => mirrored(part, box)) : parts,
  };
}

// The caretaker's house, where it has a sloped roof. It is about as large as a
// neighbor's, and a wing with a sign on its gable shows whose it is. look: what
// all its parts share.
export function caretakerParts({ x, y, w, h, look }) {
  const depth = h * 0.76,
    wing = w * 0.44;
  return [
    { x, y, w, h: depth, look: { ...look, wall: 16, height: 28, windows: [0.6], door: 0.82 } },
    {
      ...patio(x + wing, y + depth, w - wing, h - depth),
      look: { patio: true, mat: x + w * 0.82 - 9, wall: 0, height: 0 },
    },
    {
      x,
      y: y + depth,
      w: wing,
      h: h - depth,
      look: {
        ...look,
        roof: 'front',
        reach: depth * 0.62,
        wall: 16,
        height: 28,
        windows: [0.2, 0.8],
        door: 0,
        chimney: false,
        pawSign: true,
      },
    },
  ];
}
