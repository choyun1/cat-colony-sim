//# Drawing, part 3: buildings with height. Front walls, sloped roofs, the
//# shadows of buildings, trees, fences, and walls, lit windows, and bowls.
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

import { DAY, clamp } from '../sim/constants.js';
import { S } from '../sim/shared-state.js';
import { LY, K, W, H, caretakersBox } from '../sim/map/tiles.js';
import { inEllipse, tileOf, tileOrigin } from '../sim/routing.js';
import { nightStart } from '../sim/weather.js';
import { landLook, treeLook, treeNumbers } from './looks.js';
import { singleTreeShape } from './trees.js';
import { homeParts, caretakerParts } from './home-shapes.js';

// The map is seen from above and a little from the front. A building covers
// the same ground as in the simulation: the front wall takes its space from
// the lower edge of that rectangle and the roof gets the rest, so that
// nothing behind a building is ever hidden. All sizes here are map px and
// choices by eye; none of them moves the simulation.
const EAVE = 2.5, // how far a sloped roof sticks out past the walls
  SUNRISE = 0.92, // the darkness lifts from this point of the day (nightfall, below)
  SHADOW_STRENGTH = 0.36,
  FENCE_HEIGHT = 8,
  TREE_HEIGHT = 24;

const BLOCK_ROOFS = [
    ['#b5583a', '#c56a45', '#7d3a26'],
    ['#a64e34', '#bd6244', '#6e3322'],
    ['#c27a52', '#d38b63', '#7f4b31'],
    ['#cfc5b0', '#ddd4c1', '#8f8774'],
    ['#b9ae98', '#c8bea9', '#7c7363'],
    ['#9c8f80', '#ada192', '#6a6055'],
  ],
  BLOCK_WALLS = ['#dcc9a6', '#d9c3a8', '#e2d2b5', '#b3a88f', '#a0957f', '#85796b'];

// What a building looks like. roof: 'hip' (four slopes), 'gable' (two), or
// 'flat'; homes have more kinds (home-shapes.js). colors: the roof's back, front, and outline. wall: how much of the
// ground rectangle the front wall takes. height: what the shadow is cast from.
const lookOfShed = {
  barn: () => ({
    roof: 'gable',
    colors: ['#8e2f25', '#a8392d', '#5e1d17'],
    wallColor: '#93382c',
    wall: 19,
    height: 34,
    barnDoor: true,
  }),
  wh: () => ({
    roof: 'flat',
    colors: ['#b4b8bc', '#b4b8bc', '#7f8489'],
    wallColor: '#8f959b',
    wall: 17,
    height: 30,
    skylights: true,
    gates: true,
  }),
  cathouse: () => ({
    roof: 'gable',
    colors: ['#6b3f25', '#7a4a2c', '#4a2a18'],
    wallColor: '#a27d52',
    wall: 7,
    height: 8,
    hole: true,
  }),
  shed: () => ({
    roof: 'gable',
    colors: ['#7a6a55', '#958368', '#4d4232'],
    wallColor: '#8d7656',
    wall: 9,
    height: 15,
    door: 0.5,
  }),
};
const HOUSE_OF = {
  city: { roof: 'flat', colors: ['#d6c7a6', '#e2d5b8', '#8f8166'], wallColor: '#c9b48d' },
  ind: { roof: 'flat', colors: ['#9ba2a8', '#9ba2a8', '#6a7177'], wallColor: '#c3c9cd' },
  // brighter than any neighbor's home, so that it stands out without being larger
  suburb: { roof: 'hip', colors: ['#1f5fa8', '#2f7ccb', '#153f70'], wallColor: '#f7f5ee' },
  farm: { roof: 'hip', colors: ['#1f5fa8', '#2f7ccb', '#153f70'], wallColor: '#f7f5ee' },
};

// the caretaker's house, as a rectangle with its look
function caretakerHouse(layout) {
  const colors = HOUSE_OF[layout.kind] || HOUSE_OF.farm,
    house = {
      ...caretakersBox(layout),
      look: {
        ...colors,
        wall: 19,
        height: 32,
        windows: [0.1, 0.24, 0.46, 0.88],
        door: 0.74, // at the doormat
        doorColor: '#2f5d50',
        chimney: colors.roof === 'hip',
        vents: colors.roof === 'flat',
        alwaysLit: true,
      },
    };
  return colors.roof === 'hip' ? { ...house, parts: caretakerParts(house) } : house;
}
const shedBuildings = sheds => {
  let shapeBefore = ''; // of the last home; homes are listed along their road
  return sheds.map(s => {
    const ground = { x: s.x, y: s.y, w: s.w, h: s.h };
    if (s.k !== 'house') return { ...ground, look: (lookOfShed[s.k] || lookOfShed.shed)() };
    const { shape, parts } = homeParts(s, shapeBefore);
    shapeBefore = shape;
    return { ...ground, parts };
  });
};
// an old-city block: q.c picks one of six palettes, the first three with sloped roofs
function blockBuilding(q) {
  const windowCount = Math.max(1, Math.round(q.w / 22));
  return {
    x: q.x,
    y: q.y,
    w: q.w,
    h: q.h,
    look: {
      roof: q.c < 3 ? 'hip' : 'flat',
      colors: BLOCK_ROOFS[q.c],
      wallColor: BLOCK_WALLS[q.c],
      wall: Math.min(16, q.h * 0.3),
      height: 22, // low, so that evening shadows do not fill the narrow streets
      windows: Array.from({ length: windowCount }, (_, i) => (i + 0.5) / windowCount),
      vents: q.c >= 3,
    },
  };
}
// Every building of a patch, in the order they are painted, and the parts of
// them all: homes have several parts, which never overlap, and any other
// building is its own only part. Both are kept, because they are asked for in
// every frame, and made again only when a shed is added or taken away, as a
// player of Clowder City does with cat houses.
const keptByLayout = new WeakMap();
function buildingsAndParts(layout) {
  let kept = keptByLayout.get(layout);
  if (!kept || kept.sheds !== layout.sheds || kept.shedCount !== layout.sheds.length) {
    const buildings = [
      ...(layout.blocks || []).map(blockBuilding),
      ...shedBuildings(layout.sheds),
      caretakerHouse(layout),
    ];
    kept = {
      sheds: layout.sheds,
      shedCount: layout.sheds.length,
      buildings,
      parts: buildings.flatMap(b => b.parts || [b]),
    };
    keptByLayout.set(layout, kept);
  }
  return kept;
}
export const buildingsOn = layout => buildingsAndParts(layout).buildings;
const partsOn = layout => buildingsAndParts(layout).parts;

const wallTop = b => b.y + b.h - b.look.wall;
// the panes of a building's front windows
function windowsOf(b) {
  if (b.look.floors === 2)
    return b.look.windows.flatMap(share =>
      [4, 15.5].map(down => ({
        x: b.x + 2 + (b.w - 4) * share - 4,
        y: wallTop(b) + down,
        w: 8,
        h: 7,
      })),
    );
  const height = Math.min(b.look.wall * 0.5, 10),
    top = wallTop(b) + b.look.wall * 0.27,
    width = 10;
  return (b.look.windows || []).map(share => ({
    x: b.x + 2 + (b.w - 4) * share - width / 2,
    y: top,
    w: width,
    h: height,
  }));
}

function fillShape(g, points, color, tint) {
  g.beginPath();
  points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fillStyle = color;
  g.fill();
  if (!tint) return;
  g.fillStyle = tint;
  g.fill();
}
// lines of roofing across a slope, every `gap` px
function roofLines(g, points, gap, upright) {
  const xs = points.map(p => p[0]),
    ys = points.map(p => p[1]),
    [left, right, top, bottom] = [
      Math.min(...xs),
      Math.max(...xs),
      Math.min(...ys),
      Math.max(...ys),
    ];
  g.save();
  g.beginPath();
  points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.clip();
  g.strokeStyle = 'rgba(0,0,0,.14)';
  g.lineWidth = 0.7;
  g.beginPath();
  if (upright)
    for (let x = left + gap; x < right; x += gap) {
      g.moveTo(x, top);
      g.lineTo(x, bottom);
    }
  else
    for (let y = top + gap; y < bottom; y += gap) {
      g.moveTo(left, y);
      g.lineTo(right, y);
    }
  g.stroke();
  g.restore();
}

function paintWall(g, b, fewDetails) {
  const { look } = b,
    x = b.x + 2,
    y = wallTop(b),
    w = b.w - 4,
    h = look.wall;
  g.fillStyle = look.wallColor;
  g.fillRect(x, y, w, h);
  if (!fewDetails) {
    g.fillStyle = 'rgba(40,30,30,.13)'; // boards
    for (let line = y + 3; line < y + h; line += 3) g.fillRect(x, line, w, 0.7);
    if (look.door) {
      const doorHeight = Math.min(h - 2, 17),
        doorWidth = h < 12 ? 8 : 10;
      g.fillStyle = look.doorColor || '#5d3b2c';
      g.fillRect(b.x + b.w * look.door - doorWidth / 2, y + h - doorHeight, doorWidth, doorHeight);
    }
    if (look.garageDoor) {
      const doorWidth = Math.min(b.w - 10, 26),
        doorX = b.x + (b.w - doorWidth) / 2;
      g.fillStyle = '#eceae2';
      g.fillRect(doorX, y + 3, doorWidth, h - 3);
      g.fillStyle = 'rgba(0,0,0,.2)';
      for (let line = y + 5.5; line < y + h; line += 2.6) g.fillRect(doorX, line, doorWidth, 0.7);
      g.strokeStyle = 'rgba(0,0,0,.4)';
      g.lineWidth = 0.8;
      g.strokeRect(doorX, y + 3, doorWidth, h - 3);
    }
    if (look.barnDoor) {
      const doorX = b.x + b.w / 2 - 13;
      g.fillStyle = '#6d241b';
      g.fillRect(doorX, y + 3, 26, h - 3);
      g.strokeStyle = 'rgba(255,255,255,.6)';
      g.lineWidth = 1.2;
      g.strokeRect(doorX, y + 3, 26, h - 3);
      g.beginPath();
      g.moveTo(doorX, y + 3);
      g.lineTo(doorX + 26, y + h);
      g.moveTo(doorX + 26, y + 3);
      g.lineTo(doorX, y + h);
      g.stroke();
    }
    if (look.gates)
      for (const share of [0.2, 0.5, 0.8]) {
        g.fillStyle = '#5f666c';
        g.fillRect(b.x + b.w * share - 9, y + 4, 18, h - 4);
        g.fillStyle = 'rgba(255,255,255,.15)';
        for (let line = y + 6; line < y + h; line += 3)
          g.fillRect(b.x + b.w * share - 9, line, 18, 0.8);
      }
    if (look.hole) {
      g.fillStyle = '#2a1d14';
      g.beginPath();
      g.arc(b.x + b.w / 2, y + h * 0.58, 2.6, 0, 7);
      g.fill();
    }
    for (const pane of windowsOf(b)) {
      g.fillStyle = '#f4f1e8';
      g.fillRect(pane.x - 1, pane.y - 1, pane.w + 2, pane.h + 2);
      g.fillStyle = '#4b6474';
      g.fillRect(pane.x, pane.y, pane.w, pane.h);
      g.fillStyle = '#f4f1e8';
      g.fillRect(pane.x + pane.w / 2 - 0.4, pane.y, 0.8, pane.h);
    }
  }
  // the roof's edge shades the top of the wall
  const depth = Math.min(7, h * 0.6),
    shade = g.createLinearGradient(0, y, 0, y + depth);
  shade.addColorStop(0, 'rgba(15,15,30,.5)');
  shade.addColorStop(1, 'rgba(15,15,30,0)');
  g.fillStyle = shade;
  g.fillRect(x, y, w, depth);
  g.strokeStyle = 'rgba(30,24,20,.7)';
  g.lineWidth = 1;
  g.strokeRect(x, y, w, h);
}

// A roof with a ridge. Seen from the front and above, the ridge is higher than
// the edges, so it moves up the picture by its height, as the top of the wall
// does. The back slope therefore looks short and the front slope long.
function paintSlopedRoof(g, b, fewDetails) {
  const { look } = b,
    left = b.x - EAVE,
    right = b.x + b.w + EAVE,
    top = b.y,
    bottom = wallTop(b),
    depth = bottom - top,
    along = b.w >= b.h, // the ridge runs across the picture, or up and down it
    span = along ? depth : right - left,
    rise = Math.min(look.wall * 0.85, depth * 0.36),
    inset = look.roof === 'hip' ? span * 0.5 : 0, // where the ridge ends, in from the short sides
    middle = (left + right) / 2,
    [backColor, frontColor, outline] = look.colors,
    ridge = along
      ? [
          [left + inset, top + depth / 2 - rise],
          [right - inset, top + depth / 2 - rise],
        ]
      : [
          [middle, Math.max(top, top + inset - rise)],
          [middle, Math.max(top + 1, bottom - inset - rise)],
        ],
    corners = { a: [left, top], b: [right, top], c: [right, bottom], d: [left, bottom] };
  // each slope: its outline, color, tint, and the gap between its lines
  const slopes = along
    ? [
        [[corners.a, corners.b, ridge[1], ridge[0]], backColor, 'rgba(0,0,0,.25)', 2.4],
        [[corners.a, ridge[0], corners.d], backColor, 'rgba(255,255,255,.03)', 5],
        [[corners.b, ridge[1], corners.c], backColor, 'rgba(0,0,0,.14)', 5],
        [[ridge[0], ridge[1], corners.c, corners.d], frontColor, 'rgba(255,255,255,.06)', 5],
      ]
    : [
        [[corners.a, corners.b, ridge[0]], backColor, 'rgba(0,0,0,.25)', 2.4],
        [[corners.a, ridge[0], ridge[1], corners.d], frontColor, null, 5, true],
        [[corners.b, ridge[0], ridge[1], corners.c], backColor, 'rgba(0,0,0,.14)', 5, true],
        [[ridge[1], corners.c, corners.d], frontColor, 'rgba(255,255,255,.08)', 5],
      ];
  for (const [points, color, tint, gap, upright] of slopes) {
    fillShape(g, points, color, tint);
    if (!fewDetails) roofLines(g, points, gap, upright);
  }
  g.lineJoin = 'round';
  g.strokeStyle = 'rgba(255,255,255,.2)'; // the edges where two slopes meet
  g.lineWidth = 1;
  g.beginPath();
  if (inset)
    for (const [corner, end] of along
      ? [
          [corners.a, 0],
          [corners.d, 0],
          [corners.b, 1],
          [corners.c, 1],
        ]
      : [
          [corners.a, 0],
          [corners.b, 0],
          [corners.c, 1],
          [corners.d, 1],
        ]) {
      g.moveTo(...corner);
      g.lineTo(...ridge[end]);
    }
  g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.38)';
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(...ridge[0]);
  g.lineTo(...ridge[1]);
  g.stroke();
  g.fillStyle = 'rgba(240,235,225,.75)'; // the board along the front edge
  g.fillRect(left, bottom - 1.6, right - left, 1.6);
  g.strokeStyle = outline;
  g.lineWidth = 1.2;
  g.strokeRect(left, top, right - left, depth);
  if (look.barnDoor) {
    g.strokeStyle = 'rgba(255,255,255,.55)'; // a barn's white trim
    g.lineWidth = 1.6;
    g.strokeRect(left + 1.6, top + 1.6, right - left - 3.2, depth - 3.2);
  }
  if (look.chimney && !fewDetails) {
    // upright, so its front shows and it reaches above the ridge
    const x = b.x + b.w * 0.68,
      foot = ridge[0][1] + 8,
      tall = 15;
    fillShape(
      g,
      [
        [x, foot],
        [x + 9, foot],
        [x + 15, foot + 5],
        [x + 6, foot + 5],
      ],
      'rgba(0,0,0,.25)',
    );
    g.fillStyle = '#86503f';
    g.fillRect(x, foot - tall + 4, 9, tall - 4);
    g.fillStyle = '#b07a6a';
    g.fillRect(x - 1, foot - tall, 11, 4.5);
    g.fillStyle = '#2a1c18';
    g.fillRect(x + 1.5, foot - tall + 1.2, 6, 2);
  }
}

// a flat roof with a raised edge, and what stands on it
function paintFlatRoof(g, b, fewDetails) {
  const { look } = b,
    [roofColor, , outline] = look.colors,
    depth = b.h - look.wall;
  g.fillStyle = roofColor;
  g.fillRect(b.x, b.y, b.w, depth);
  g.fillStyle = 'rgba(0,0,0,.16)'; // the inside of the raised edge, in shade at the back
  g.fillRect(b.x + 3, b.y + 3, b.w - 6, Math.min(4, depth * 0.2));
  g.strokeStyle = outline;
  g.lineWidth = 1.2;
  g.strokeRect(b.x + 3, b.y + 3, b.w - 6, depth - 6);
  g.lineWidth = 1.5;
  g.strokeRect(b.x, b.y, b.w, depth);
  if (fewDetails) return;
  // a box on the roof: a dark front below a lighter top
  const box = (x, y, w, h) => {
    g.fillStyle = 'rgba(0,0,0,.25)';
    g.fillRect(x + 2, y + 3, w + 2, h + 2);
    g.fillStyle = outline;
    g.fillRect(x, y, w, h + 2);
    g.fillStyle = 'rgba(255,255,255,.22)';
    g.fillRect(x, y, w, h * 0.55);
  };
  if (look.skylights) {
    g.strokeStyle = 'rgba(0,0,0,.12)';
    g.lineWidth = 1;
    g.beginPath();
    for (let x = b.x + 20; x < b.x + b.w; x += 20) {
      g.moveTo(x, b.y + 3);
      g.lineTo(x, b.y + depth - 3);
    }
    g.stroke();
    for (const share of [0.2, 0.5, 0.8]) box(b.x + b.w * share - 7, b.y + depth * 0.42 - 6, 14, 10);
  }
  if (look.vents) {
    box(b.x + b.w * 0.3, b.y + depth * 0.35, 8, 7);
    if (b.w > 110) box(b.x + b.w * 0.6, b.y + depth * 0.5, 18, 11);
  }
}

// Where a roof whose ridge runs toward the viewer begins and ends, px down the
// map. It ends above the wall, which rises to a point under it, and `reach`
// carries it back over the slope of the house behind it. backCorner: where its
// long edges begin; over another slope it narrows to a point there.
function frontRoofOf(b) {
  const bottom = wallTop(b),
    rise = Math.min(b.w * 0.3, 15),
    peak = bottom - rise,
    back = Math.min(b.y - (b.look.reach || 0), peak - 3);
  return { bottom, rise, peak, back, backCorner: b.look.reach ? back + rise : back };
}
function paintFrontRoof(g, b, fewDetails) {
  const { look } = b,
    left = b.x - EAVE,
    right = b.x + b.w + EAVE,
    middle = (left + right) / 2,
    { bottom, rise, peak, back, backCorner } = frontRoofOf(b),
    [backColor, frontColor, outline] = look.colors,
    slopeFrom = (edge, color, tint) => {
      const points = [
        [edge, backCorner],
        [middle, back],
        [middle, peak],
        [edge, bottom],
      ];
      fillShape(g, points, color, tint);
      if (!fewDetails) {
        // lines of roofing, along the ridge
        g.strokeStyle = 'rgba(0,0,0,.14)';
        g.lineWidth = 0.7;
        g.beginPath();
        for (let share = 1 / 8; share < 1; share += 1 / 8) {
          const x = middle + (edge - middle) * share;
          g.moveTo(x, back + (backCorner - back) * share);
          g.lineTo(x, peak + rise * share);
        }
        g.stroke();
      }
      g.strokeStyle = outline;
      g.lineWidth = 1.1;
      g.beginPath();
      points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.stroke();
    };
  g.lineJoin = 'round';
  fillShape(
    g,
    [
      [left + EAVE, bottom],
      [middle, peak],
      [right - EAVE, bottom],
    ],
    look.wallColor,
    'rgba(0,0,0,.06)',
  );
  slopeFrom(left, frontColor, 'rgba(255,255,255,.05)');
  slopeFrom(right, backColor, 'rgba(0,0,0,.16)');
  g.strokeStyle = 'rgba(255,255,255,.4)'; // the ridge
  g.lineWidth = 1.4;
  g.beginPath();
  g.moveTo(middle, back);
  g.lineTo(middle, peak);
  g.stroke();
  g.strokeStyle = 'rgba(240,235,225,.9)'; // the boards along the front edges
  g.lineWidth = 1.7;
  g.beginPath();
  g.moveTo(left, bottom);
  g.lineTo(middle, peak);
  g.lineTo(right, bottom);
  g.stroke();
  if (fewDetails) return;
  // as far from the foot of the gable as from its two sloping edges
  if (look.pawSign) paintPawSign(g, middle, bottom - 5.7);
  else if (rise > 9) {
    g.fillStyle = '#4b6474'; // a round window
    g.strokeStyle = '#f4f1e8';
    g.lineWidth = 1;
    g.beginPath();
    g.arc(middle, bottom - rise * 0.36, 2.3, 0, 7);
    g.fill();
    g.stroke();
  }
  if (look.chimney) {
    const x = b.x + b.w * 0.7,
      foot = b.y + (b.h - look.wall) * 0.35;
    g.fillStyle = '#86503f';
    g.fillRect(x, foot - 8, 8, 11);
    g.fillStyle = '#b07a6a';
    g.fillRect(x - 1, foot - 11, 10, 4);
    g.fillStyle = '#2a1c18';
    g.fillRect(x + 1.5, foot - 10, 5, 1.8);
  }
}
// a round sign with a paw print
function paintPawSign(g, x, y) {
  const disc = (dx, dy, radius, color) => {
    g.fillStyle = color;
    g.beginPath();
    g.arc(x + dx, y + dy, radius, 0, 7);
    g.fill();
  };
  disc(0, 0, 4.3, '#153f70');
  disc(0, 0, 3.6, '#ffd45e');
  g.fillStyle = '#153f70';
  g.beginPath();
  g.ellipse(x, y + 1.1, 1.75, 1.4, 0, 0, 7);
  g.fill();
  for (const [dx, dy] of [
    [-2.15, -0.3],
    [-0.8, -1.7],
    [0.8, -1.7],
    [2.15, -0.3],
  ])
    disc(dx, dy, 0.7, '#153f70');
}
// small windows that stand on the front slope, each under a roof of its own
function paintDormers(g, b) {
  const width = 15,
    height = 9,
    top = wallTop(b) - 5 - height;
  for (const share of b.look.dormers) {
    const x = b.x + b.w * share - width / 2;
    g.fillStyle = b.look.wallColor;
    g.fillRect(x, top, width, height);
    g.fillStyle = '#f4f1e8';
    g.fillRect(x + 3.5, top + 1.5, 8, 6.5);
    g.fillStyle = '#4b6474';
    g.fillRect(x + 4.5, top + 2.5, 6, 4.5);
    const look = { ...b.look, wall: height, reach: 7 };
    paintFrontRoof(g, { x, y: top, w: width, h: height, look }, true);
  }
}
// a low roof on white posts, along the front of a house
function paintPorch(g, { x, y, w, h, look }) {
  const top = y - 4,
    edge = y + 3;
  g.fillStyle = 'rgba(30,25,25,.55)'; // the shade under it
  g.fillRect(x, edge, w, h - 5);
  g.fillStyle = '#a08a6c'; // the floor
  g.fillRect(x, y + h - 3, w, 3);
  fillShape(
    g,
    [
      [x + 2, top],
      [x + w - 2, top],
      [x + w + 2, edge],
      [x - 2, edge],
    ],
    look.colors[1],
    'rgba(255,255,255,.1)',
  );
  g.fillStyle = look.colors[2];
  g.fillRect(x - 2, edge - 1.5, w + 4, 1.5);
  g.fillStyle = '#f0ece0';
  g.fillRect(x - 2, edge - 0.5, w + 4, 1.5);
  for (const share of [0.01, 0.33, 0.66, 0.98]) g.fillRect(x + (w - 2.2) * share, edge, 2.2, h - 4);
}
function paintPatio(g, { x, y, w, h, look }, fewDetails) {
  g.fillStyle = '#b9ad98';
  g.fillRect(x, y, w, h);
  const drawMat = () => {
    g.fillStyle = '#d8c49c';
    g.fillRect(look.mat, y + 1, 18, 6);
  };
  if (fewDetails) return look.mat && drawMat();
  g.strokeStyle = 'rgba(70,55,40,.35)';
  g.lineWidth = 0.7;
  g.beginPath();
  for (let line = x + 7; line < x + w; line += 7) {
    g.moveTo(line, y);
    g.lineTo(line, y + h);
  }
  for (let line = y + 6; line < y + h; line += 6) {
    g.moveTo(x, line);
    g.lineTo(x + w, line);
  }
  g.stroke();
  g.strokeRect(x, y, w, h);
  if (look.mat) drawMat();
}

function paintPart(g, part, fewDetails) {
  const { roof, patio, dormers } = part.look;
  if (patio) return paintPatio(g, part, fewDetails);
  if (roof === 'porch') return paintPorch(g, part);
  paintWall(g, part, fewDetails);
  if (roof === 'flat') paintFlatRoof(g, part, fewDetails);
  else if (roof === 'front') paintFrontRoof(g, part, fewDetails);
  else paintSlopedRoof(g, part, fewDetails);
  if (dormers && !fewDetails) paintDormers(g, part);
}
export function paintBuilding(g, b, fewDetails) {
  for (const part of b.parts || [b]) paintPart(g, part, fewDetails);
}

// ---------- the time of day ----------
// How dark it is, 0 to 1: it gets dark over a tenth of a day around
// nightStart, stays dark, and lightens over the last 8% of the day.
export function darknessNow() {
  const share = (S.tick % DAY) / DAY,
    dusk = nightStart() - 0.07;
  return share < SUNRISE
    ? clamp((share - dusk) / 0.1, 0, 1)
    : 1 - (share - SUNRISE) / (1 - SUNRISE);
}
// How far the sun is through its day, 0 to 1.
const sunShare = () => {
  const share = (((S.tick % DAY) / DAY - SUNRISE + 1) % 1) / (nightStart() + 0.03 - SUNRISE + 1);
  return clamp(share, 0.02, 0.98);
};
// Where the shadow of something this high ends, from its foot: to the left in
// the morning, to the right in the evening, longest when the sun is low, and
// always a little toward the viewer. A real shadow would fall away from the
// viewer in most of the world's cities at noon, where a building would hide it.
function shadowOf(height, share) {
  const low = 1 - Math.sin(Math.PI * share);
  return [-Math.cos(Math.PI * share) * height * (0.75 + 1.1 * low), height * 0.5];
}

// ---------- shadows ----------
// Everything is one path, filled once, so that shadows that overlap are not
// darker. For that all its outlines have to run the same way round.
function addOutline(path, points) {
  let area = 0;
  points.forEach(([x, y], i) => {
    const [nextX, nextY] = points[(i + 1) % points.length];
    area += x * nextY - nextX * y;
  });
  (area < 0 ? [...points].reverse() : points).forEach(([x, y], i) =>
    i ? path.lineTo(x, y) : path.moveTo(x, y),
  );
  path.closePath();
}
// the ground between a rectangle and the same one moved by the shadow
function addBoxShadow(path, b, [dx, dy]) {
  const { x, y } = b,
    right = x + b.w,
    bottom = y + b.h;
  addOutline(
    path,
    dx < 0
      ? [
          [x, y],
          [right, y],
          [right, bottom],
          [right + dx, bottom + dy],
          [x + dx, bottom + dy],
          [x + dx, y + dy],
        ]
      : [
          [x, y],
          [right, y],
          [right + dx, y + dy],
          [right + dx, bottom + dy],
          [x + dx, bottom + dy],
          [x, bottom],
        ],
  );
}
// the shadow of a tree, from the foot of its trunk; the crown's is flat, as it
// lies on the ground
function addTreeShadow(path, x, { foot, crown }, [dx, dy]) {
  const length = Math.hypot(dx, dy),
    acrossX = (-dy / length) * 2.2,
    acrossY = (dx / length) * 2.2;
  addOutline(path, [
    [x + acrossX, foot + acrossY],
    [x + dx + acrossX, foot + dy + acrossY],
    [x + dx - acrossX, foot + dy - acrossY],
    [x - acrossX, foot - acrossY],
  ]);
  if (!crown) return;
  path.moveTo(x + dx + crown, foot + dy * 0.5);
  path.ellipse(x + dx, foot + dy * 0.5, crown, crown * 0.62, 0, 0, 2 * Math.PI);
}
let shadowPath = null,
  groundPath = null, // everything but the buildings: no shadow is drawn on a roof
  crownPaths = [], // everything but the crowns of single trees, which stand above the ground
  shadowKey = '',
  shadowMap = null; // the layouts groundPath was made for
// the trees' leaves have changed, or the map has
export const forgetShadows = () => (shadowKey = '');
function makeGround() {
  groundPath = new Path2D();
  groundPath.rect(0, 0, W, H);
  LY.forEach((layout, tileIndex) => {
    const [originX, originY] = tileOrigin(tileIndex);
    for (const b of partsOn(layout))
      if (!b.look.patio) groundPath.rect(originX + b.x, originY + b.y, b.w, b.h);
  });
  shadowMap = LY;
}
function makeShadows(share) {
  shadowPath = new Path2D();
  const look = landLook(),
    crowns = [],
    tree = shadowOf(TREE_HEIGHT, share),
    fence = shadowOf(FENCE_HEIGHT, share);
  LY.forEach((layout, tileIndex) => {
    const [originX, originY] = tileOrigin(tileIndex),
      path = new Path2D();
    for (const b of partsOn(layout))
      if (!b.look.patio) addBoxShadow(path, b, shadowOf(b.look.height, share));
    for (const wall of layout.walls)
      for (let i = 1; i < wall.length; i++) {
        const [from, to] = [wall[i - 1], wall[i]],
          pieces = Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / 12),
          at = share => [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share];
        // in pieces, because the trees of the woods hide what runs under them
        for (let k = 0; k < pieces; k++) {
          const a = at(k / pieces),
            b = at((k + 1) / pieces);
          if (layout.kind !== 'city' && inEllipse(layout.woods, ...at((k + 0.5) / pieces)))
            continue;
          addOutline(path, [
            a,
            b,
            [b[0] + fence[0], b[1] + fence[1] + 3],
            [a[0] + fence[0], a[1] + fence[1] + 3],
          ]);
        }
      }
    for (const [x, y] of layout.trees) {
      const { u, v } = treeNumbers(x, y),
        shape = singleTreeShape(x, y, treeLook(look, u, v), v);
      addTreeShadow(path, x, shape, tree);
      if (shape.addShape) crowns.push({ x, y, originX, originY, addShape: shape.addShape });
    }
    shadowPath.addPath(path, new DOMMatrix([1, 0, 0, 1, originX, originY]));
  });
  cutOutCrowns(crowns);
}
// Crowns are cut out of the area where shadows are drawn. Two that overlap in one
// path would cancel out there, so each goes in the first path in which it is
// clear of the others; there are rarely more than two paths.
function cutOutCrowns(crowns) {
  const groups = [];
  for (const crown of crowns) {
    const mapX = crown.originX + crown.x,
      mapY = crown.originY + crown.y,
      isClear = group => group.every(([x, y]) => Math.hypot(x - mapX, y - mapY) > 52);
    let group = groups.find(isClear);
    if (!group) groups.push((group = []));
    group.push([mapX, mapY, crown]);
  }
  crownPaths = groups.map(group => {
    const path = new Path2D();
    path.rect(0, 0, W, H);
    for (const [, , { originX, originY, addShape }] of group) {
      const shape = new Path2D();
      addShape(shape);
      path.addPath(shape, new DOMMatrix([1, 0, 0, 1, originX, originY]));
    }
    return path;
  });
}
// how dark shadows are now: weaker in rain and gone in the dark
const shadowStrength = () =>
  SHADOW_STRENGTH * (1 - darknessNow()) * (1 - 0.7 * Math.min(1, S.wet || 0));
// Draws the shadows on the ground, under everything that moves.
export function drawShadows(g) {
  const strength = shadowStrength();
  if (strength < 0.01) return;
  if (shadowMap !== LY) {
    makeGround();
    shadowKey = '';
  }
  const share = Math.round(sunShare() * 400) / 400, // steps too small to see
    key = String(share);
  if (key !== shadowKey) {
    makeShadows(share);
    shadowKey = key;
  }
  g.save();
  g.clip(groundPath, 'evenodd');
  for (const path of crownPaths) g.clip(path, 'evenodd');
  g.fillStyle = `rgba(10,16,32,${strength})`;
  g.fill(shadowPath);
  g.restore();
}

// ---------- bowls ----------
// A feeding bowl seen like the buildings, from above and a little from the
// front: a round rim, the outside of the bowl below it, and food that heaps up
// above the rim when the bowl is full. It covers the same 42 by 26 px as a flat
// bowl would. fullness: 0 to 1, or null for a bowl that is not in use.
const RIM_Y = -3, // the middle of the rim, up from the middle of the bowl
  BOWL_HEIGHT = 9;
const fillOval = (g, x, y, halfWidth, halfHeight, color) => {
  g.fillStyle = color;
  g.beginPath();
  g.ellipse(x, y, halfWidth, halfHeight, 0, 0, 7);
  g.fill();
};
// the shadow of a round dish of this height, drawn from where it stands
function drawDishShadow(g, x, y, halfWidth, halfHeight, height) {
  const strength = shadowStrength();
  if (strength < 0.01) return;
  const [dx, dy] = shadowOf(height, sunShare());
  fillOval(g, x + dx, y + dy, halfWidth, halfHeight, `rgba(10,16,32,${strength})`);
}
export function drawBowl(g, x, y, fullness) {
  const oval = (dx, dy, halfWidth, halfHeight, color) =>
    fillOval(g, x + dx, y + dy, halfWidth, halfHeight, color);
  drawDishShadow(g, x, y + 5, 19, 9, BOWL_HEIGHT);
  // the outside, narrower at the foot
  const side = g.createLinearGradient(x - 21, 0, x + 21, 0);
  side.addColorStop(0, '#2a5c9c');
  side.addColorStop(0.35, '#4585d2');
  side.addColorStop(1, '#234e86');
  g.fillStyle = side;
  g.beginPath();
  g.moveTo(x - 21, y + RIM_Y);
  g.quadraticCurveTo(x - 19, y + 8, x - 14, y + 9.5);
  g.quadraticCurveTo(x, y + 16, x + 14, y + 9.5);
  g.quadraticCurveTo(x + 19, y + 8, x + 21, y + RIM_Y);
  g.closePath();
  g.fill();
  oval(0, RIM_Y, 21, 10.5, '#6ba3e6'); // the rim
  oval(0, RIM_Y + 0.4, 17.5, 8, '#173a63'); // the far inside, in shade
  oval(0, RIM_Y + 2.2, 15.5, 6, '#2b5f9e'); // the bottom
  if (!fullness) return;
  // Food covers more of the bowl and lies higher the more there is of it.
  const width = 6 + 10.5 * fullness,
    middle = RIM_Y + 2.4 * (1 - fullness);
  oval(0, middle, width, width * 0.43, '#8f5f30');
  oval(0, middle - 3.2 * fullness, width * 0.82, width * 0.34, '#b9824a');
  oval(-width * 0.2, middle - 4 * fullness, width * 0.42, width * 0.15, '#d3a065');
}

// The dish of water beside a bowl, 14 px across. fullness: 0 to 1.
export function drawWaterDish(g, x, y, fullness) {
  drawDishShadow(g, x, y + 2, 6.5, 3.5, 4);
  fillOval(g, x, y + 2, 5.5, 3.4, '#8f9ba3'); // the outside
  g.fillStyle = '#8f9ba3';
  g.beginPath();
  g.moveTo(x - 7, y - 1);
  g.lineTo(x - 5.5, y + 2);
  g.lineTo(x + 5.5, y + 2);
  g.lineTo(x + 7, y - 1);
  g.fill();
  fillOval(g, x, y - 1, 7, 4, '#dfe6ea'); // the rim
  fillOval(g, x, y - 0.8, 5.6, 2.9, '#6f7d86');
  const share = 0.4 + 0.6 * fullness;
  fillOval(g, x, y - 0.6, 5.6 * share, 2.7 * share, '#8fd3ff');
}

// ---------- lit windows ----------
// Most windows light up as it gets dark, always the same ones: which do
// depends on where they are.
const isLit = (b, i) =>
  b.look.alwaysLit ||
  Math.abs(Math.sin(b.x * 12.9898 + b.y * 78.233 + i * 37.7) * 43758.5) % 1 < 0.7;
const GLOW = 30; // how far the light falls on the ground in front, px
export function drawWindowLight(g, darkness) {
  const share = clamp((darkness - 0.3) / 0.35, 0, 1);
  if (!share) return;
  g.save();
  for (let tileIndex = 0; tileIndex < K * K; tileIndex++) {
    const [originX, originY] = tileOrigin(tileIndex);
    g.save();
    g.translate(originX, originY);
    for (const b of partsOn(LY[tileIndex])) {
      const lit = windowsOf(b).filter((_, i) => isLit(b, i));
      if (!lit.length) continue;
      const foot = b.y + b.h,
        light = g.createLinearGradient(0, foot, 0, foot + GLOW);
      light.addColorStop(0, 'rgba(255,205,115,.38)');
      light.addColorStop(1, 'rgba(255,205,115,0)');
      g.globalAlpha = share;
      g.fillStyle = light;
      for (const pane of lit)
        fillShape(
          g,
          [
            [pane.x, foot],
            [pane.x + pane.w, foot],
            [pane.x + pane.w + 9, foot + GLOW],
            [pane.x - 9, foot + GLOW],
          ],
          light,
        );
      g.fillStyle = '#ffd98a';
      for (const pane of lit) g.fillRect(pane.x, pane.y, pane.w, pane.h);
      g.fillStyle = 'rgba(120,80,30,.6)';
      for (const pane of lit) g.fillRect(pane.x + pane.w / 2 - 0.4, pane.y, 0.8, pane.h);
    }
    g.restore();
  }
  g.restore();
}

// ---------- cats on roofs ----------
// The same as in roofLift, for a roof that ends in a gable: it ends higher up in
// the middle than at its sides, and a wing's or a garage's is longer than the
// ground under it. A cat is moved up no more than it has to be.
const CAT_ROOM = 14; // px of a wing's roof, from its front edge back, where cats lie
function frontRoofLift(b, x, y) {
  const { rise, peak, back, backCorner } = frontRoofOf(b),
    toSide = Math.abs(x - b.x - b.w / 2) / (b.w / 2), // 0 at the ridge, 1 at an edge
    end = peak + rise * toSide,
    start = Math.max(
      back + (backCorner - back) * toSide,
      end - Math.max(CAT_ROOM, b.h - b.look.wall),
    );
  return y - (start + ((y - b.y) / b.h) * (end - start));
}
// How far up a cat that rests inside a building's rectangle is drawn, in px,
// so that it lies on the roof and not across the front wall. A place from the
// back edge to the front edge of the rectangle becomes the same share of the
// way down the roof. A cat on the move, on a patio, or on a porch stays where
// it is.
export function roofLift(cat) {
  if (cat.moving) return 0;
  const tile = tileOf(cat.x, cat.y),
    layout = LY[tile],
    [originX, originY] = tileOrigin(tile),
    x = cat.x - originX,
    y = cat.y - originY;
  for (const b of partsOn(layout))
    if (x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h)
      return b.look.roof === 'front' ? frontRoofLift(b, x, y) : ((y - b.y) / b.h) * b.look.wall;
  return 0;
}
