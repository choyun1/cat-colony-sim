//# Drawing, part 4: the land. Grass, lawns, overgrown ground, fields, the
//# woods, streams, ditches, and roads.
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

import { TW, TH, RW, P, clamp, mulberry } from '../sim/constants.js';
import { S } from '../sim/shared-state.js';
import { LY, ROADS, STREAMS, RM, WM, W, H } from '../sim/map/tiles.js';
import { gridAt, inEllipse, tileOf, tileOrigin } from '../sim/routing.js';
import { mixC, kfAt } from '../sim/season-looks.js';
import { cssColor, landLook, treeLook } from './looks.js';
import { SNOW, darker, lighter, drawTree } from './trees.js';
import { buildingsOn } from './buildings.js';

// Everything here is painted into the background and covers the same ground as
// in the simulation. Lines bend where the simulation's have corners, by a few
// px at most. Sizes are map px; sizes and colors are choices by eye. Each part
// draws from random numbers of its own, so that a change in one part (more
// flowers, say) moves nothing in the others.
const partRandom = (tileIndex, part) => mulberry(tileIndex * 31 + P.seed * 7 + 7001 * part),
  between = (random, low, high) => low + random() * (high - low),
  pick = (random, list) => list[Math.floor(random() * list.length)];

// ---------- shapes ----------
// a rounded outline through the middles between these points
function closedCurve(g, points) {
  const middle = i => {
    const [ax, ay] = points[i % points.length],
      [bx, by] = points[(i + 1) % points.length];
    return [(ax + bx) / 2, (ay + by) / 2];
  };
  g.beginPath();
  g.moveTo(...middle(0));
  for (let i = 1; i <= points.length; i++)
    g.quadraticCurveTo(...points[i % points.length], ...middle(i));
  g.closePath();
}
// The line with its corners cut off, three times over (Chaikin's method), so
// that it bends. It never leaves the angle of the corner it cuts.
function bend(points) {
  for (let round = 0; round < 3; round++) {
    const cut = [points[0]];
    for (let i = 1; i < points.length; i++) {
      const [ax, ay] = points[i - 1],
        [bx, by] = points[i];
      cut.push([ax * 0.75 + bx * 0.25, ay * 0.75 + by * 0.25]);
      cut.push([ax * 0.25 + bx * 0.75, ay * 0.25 + by * 0.75]);
    }
    cut.push(points.at(-1));
    points = cut;
  }
  return points;
}
// steps along a line, one every `gap` px: { x, y, ux, uy }, where (ux, uy)
// is the direction there, 1 px long
function stepsAlong(points, gap) {
  const steps = [];
  let next = 0; // distance from the start of this piece to the next step
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1],
      [bx, by] = points[i],
      length = Math.hypot(bx - ax, by - ay);
    if (!length) continue;
    const ux = (bx - ax) / length,
      uy = (by - ay) / length;
    for (; next < length; next += gap) steps.push({ x: ax + ux * next, y: ay + uy * next, ux, uy });
    next -= length;
  }
  const last = points.at(-1),
    { ux, uy } = steps.at(-1);
  steps.push({ x: last[0], y: last[1], ux, uy });
  return steps;
}
// the point `aside` px to the right (or, below 0, to the left) of a step
const beside = ({ x, y, ux, uy }, aside) => [x - uy * aside, y + ux * aside];
// the outline of a band along the steps; halfWidth(i, side) is its width on
// one side (1 or -1) at step i
function bandPath(g, steps, halfWidth) {
  g.beginPath();
  steps.forEach((step, i) => g.lineTo(...beside(step, halfWidth(i, 1))));
  for (let i = steps.length - 1; i >= 0; i--) g.lineTo(...beside(steps[i], -halfWidth(i, -1)));
  g.closePath();
}
function band(g, steps, halfWidth, color) {
  g.fillStyle = color;
  bandPath(g, steps, halfWidth);
  g.fill();
}
// a line along the steps, `aside` px to one side
function sideLine(g, steps, aside, width, color) {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.lineJoin = 'round';
  g.beginPath();
  for (const step of steps) g.lineTo(...beside(step, aside));
  g.stroke();
}
// an uneven edge: a smooth, wavy function of the distance along, from -1 to 1
function waves(seed) {
  const random = mulberry(seed),
    [a, b, c] = [random() * 6, random() * 6, random() * 6];
  return along =>
    (Math.sin(along / 17 + a) + Math.sin(along / 31 + b) + 0.6 * Math.sin(along / 9 + c)) / 2.6;
}
// Adds four blades of grass from one spot to a path. Tufts of one color share a
// path and are stroked together.
function addTuft(path, x, y, height, random) {
  for (const lean of [-1, -0.3, 0.4, 1]) {
    path.moveTo(x + lean, y);
    path.quadraticCurveTo(
      x + lean * 1.3,
      y - height * 0.6,
      x + lean * height * 0.55 + random() - 0.5,
      y - height * (1 - Math.abs(lean) * 0.3),
    );
  }
}
// tufts in several colors: add(x, y, height, i) puts one in color i, and
// draw() strokes them all
function tuftsIn(g, colors, random) {
  const paths = colors.map(() => new Path2D());
  return {
    add: (x, y, height, i) => addTuft(paths[i], x, y, height, random),
    draw() {
      g.lineWidth = 1;
      paths.forEach((path, i) => {
        g.strokeStyle = colors[i];
        g.stroke(path);
      });
    },
  };
}
function dot(g, x, y, radius, color) {
  g.fillStyle = color;
  g.beginPath();
  g.arc(x, y, radius, 0, 7);
  g.fill();
}

// ---------- grass and fields ----------
// open ground: broad patches of lighter and darker grass, tufts, and, while
// flowers bloom, small groups of them. A desert floor has few tufts.
export function paintGrass(g, tileIndex, look, fewDetails) {
  const random = partRandom(tileIndex, 1),
    color = look.g0;
  // The patches have no sharp edges, so they are painted at an eighth of the size
  // and stretched, which takes a small part of the time.
  const SHRINK = 8,
    small = document.createElement('canvas'),
    smallContext = small.getContext('2d');
  small.width = Math.ceil(TW / SHRINK);
  small.height = Math.ceil(TH / SHRINK);
  smallContext.fillStyle = cssColor(mixC(look.g0, look.g1, 0.4));
  smallContext.fillRect(0, 0, small.width, small.height);
  for (let i = 0; i < 46; i++) {
    const x = (random() * TW) / SHRINK,
      y = (random() * TH) / SHRINK,
      radius = between(random, 50, 170) / SHRINK,
      patchColor = i % 2 ? lighter(color, 0.3) : darker(color, 0.5),
      gradient = smallContext.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, cssColor(patchColor, 0.16));
    gradient.addColorStop(1, cssColor(patchColor, 0));
    smallContext.fillStyle = gradient;
    smallContext.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
  }
  g.drawImage(small, 0, 0, small.width * SHRINK, small.height * SHRINK);
  if (look.snow > 0.9) return; // all of it would be under the snow
  const colors = [darker(color, 0.28), lighter(color, 0.22)].map(c => cssColor(c, 0.55)),
    tufts = tuftsIn(g, colors, random),
    count = (look.sand ? 0.25 : 1) * (fewDetails ? 300 : 1500);
  for (let i = 0; i < count; i++)
    tufts.add(random() * TW, random() * TH, between(random, 3, 7), random() < 0.55 ? 0 : 1);
  tufts.draw();
  if (fewDetails) return;
  const flowers = partRandom(tileIndex, 2);
  for (let i = 0; i < 90 * look.flw; i++) {
    const x = flowers() * TW,
      y = flowers() * TH,
      flowerColor = pick(flowers, ['#f7f3dc', '#f2d95c', '#e9e4ff']);
    for (let k = 0; k < 3; k++) dot(g, x + flowers() * 9, y + flowers() * 7, 1.1, flowerColor);
  }
}
// Mowed lawns with stripes. Lawns that overlap are painted as one lawn, mowed
// one way. Blades stand over the edges, so that these are not ruled lines.
export function paintLawns(g, tileIndex, lawns, look, fewDetails) {
  if (!lawns.length) return;
  const random = partRandom(tileIndex, 3),
    color = look.lawn,
    CORNER = 9,
    STRIPE = 12,
    overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h,
    outlineOf = list => {
      const path = new Path2D();
      for (const lawn of list) path.roundRect(lawn.x, lawn.y, lawn.w, lawn.h, CORNER);
      return path;
    },
    all = outlineOf(lawns),
    upright = new Map(); // which lawns are mowed up and down
  g.strokeStyle = cssColor(darker(color, 0.3), 0.35);
  g.lineWidth = 3;
  g.stroke(all);
  g.fillStyle = cssColor(color);
  g.fill(all);
  lawns.forEach((lawn, i) => {
    const earlier = lawns.slice(0, i).find(other => overlap(other, lawn));
    upright.set(lawn, earlier ? upright.get(earlier) : random() < 0.5);
  });
  for (const up of [true, false]) {
    const mowed = lawns.filter(lawn => upright.get(lawn) === up);
    g.save();
    g.clip(outlineOf(mowed));
    g.fillStyle = cssColor(lighter(color, 0.25), 0.28);
    for (let at = 0; at < (up ? TW : TH); at += 2 * STRIPE)
      up ? g.fillRect(at, 0, STRIPE, TH) : g.fillRect(0, at, TW, STRIPE);
    if (!fewDetails)
      for (const lawn of mowed)
        for (let i = 0; i < (lawn.w * lawn.h) / 250; i++) {
          const x = lawn.x + random() * lawn.w,
            y = lawn.y + random() * lawn.h;
          g.fillStyle = cssColor(i % 2 ? darker(color, 0.3) : lighter(color, 0.3), 0.3);
          up ? g.fillRect(x, y, 1, 3) : g.fillRect(x, y, 3, 1);
        }
    g.restore();
  }
  const bladeColors = [darker(color, 0.22), darker(look.g0, 0.15)].map(c => cssColor(c, 0.8)),
    blades = tuftsIn(g, bladeColors, random),
    inside = (lawn, x, y) =>
      x > lawn.x + 3 && x < lawn.x + lawn.w - 3 && y > lawn.y + 3 && y < lawn.y + lawn.h - 3;
  for (const lawn of lawns) {
    const right = lawn.x + lawn.w,
      bottom = lawn.y + lawn.h,
      edge = stepsAlong(
        [
          [lawn.x, lawn.y],
          [right, lawn.y],
          [right, bottom],
          [lawn.x, bottom],
          [lawn.x, lawn.y],
        ],
        fewDetails ? 10 : 4,
      );
    for (const { x, y } of edge)
      if (!lawns.some(other => other !== lawn && inside(other, x, y)))
        blades.add(x + random() * 3, y + 2, between(random, 3, 5.5), random() < 0.5 ? 0 : 1);
  }
  blades.draw();
}
// a pasture: grazed short, with darker tussocks that the animals leave
export function paintPasture(g, tileIndex, pasture, look, fewDetails) {
  const random = partRandom(tileIndex, 4),
    color = look.pasture;
  g.fillStyle = cssColor(color);
  g.beginPath();
  g.roundRect(pasture.x, pasture.y, pasture.w, pasture.h, 6);
  g.fill();
  const count = (pasture.w * pasture.h) / (fewDetails ? 1200 : 420),
    tussocks = tuftsIn(
      g,
      [0.04, 0.16].map(share => cssColor(lighter(color, share), 0.8)),
      random,
    );
  for (let i = 0; i < count; i++) {
    const x = between(random, pasture.x + 6, pasture.x + pasture.w - 6),
      y = between(random, pasture.y + 8, pasture.y + pasture.h - 3);
    g.fillStyle = cssColor(darker(color, 0.25), 0.35);
    g.beginPath();
    g.ellipse(x, y, 4, 1.8, 0, 0, 7);
    g.fill();
    tussocks.add(x, y, between(random, 3, 6), i % 2);
  }
  tussocks.draw();
}
// a driveway: a gravel track with two ruts on a farm, concrete slabs elsewhere
export function paintDriveway(g, tileIndex, [start, end], onFarm) {
  const steps = stepsAlong([start, end], onFarm ? 3 : 14),
    line = (width, color) => sideLine(g, steps, 0, width, color);
  g.lineCap = 'butt';
  if (onFarm) {
    const random = partRandom(tileIndex, 5);
    line(14, 'rgba(120,108,78,.55)');
    line(11, '#a59a7c');
    for (const aside of [-3, 3]) sideLine(g, steps, aside, 2.6, 'rgba(95,82,58,.35)');
    for (const step of steps) {
      const [x, y] = beside(step, between(random, -5, 5));
      dot(g, x, y, 0.9, random() < 0.5 ? '#c4baa0' : '#7f745a');
    }
    return;
  }
  line(17, 'rgba(20,20,10,.22)');
  line(14, '#8d8b84');
  line(12, '#a5a299');
  g.strokeStyle = 'rgba(60,58,50,.35)';
  g.lineWidth = 1;
  g.beginPath();
  for (const step of steps) {
    g.moveTo(...beside(step, 6));
    g.lineTo(...beside(step, -6));
  }
  g.stroke();
}
// overgrown ground: tall grass and flowers, with an uneven edge
export function paintMeadow(g, tileIndex, meadowIndex, meadow, look, fewDetails) {
  const random = partRandom(tileIndex, 20 + meadowIndex),
    flowers = partRandom(tileIndex, 40 + meadowIndex),
    color = look.meadow,
    box = meadow.rect
      ? meadow
      : {
          x: meadow.cx - meadow.rx,
          y: meadow.cy - meadow.ry,
          w: 2 * meadow.rx,
          h: 2 * meadow.ry,
        },
    outline = [];
  if (meadow.rect) {
    const corners = [
      [box.x, box.y],
      [box.x + box.w, box.y],
      [box.x + box.w, box.y + box.h],
      [box.x, box.y + box.h],
      [box.x, box.y],
    ];
    for (const step of stepsAlong(corners, 24).slice(0, -1))
      outline.push(beside(step, between(random, -4.5, 4.5)));
  } else
    for (let i = 0; i < 18; i++) {
      const angle = (i / 18) * 2 * Math.PI,
        reach = between(random, 0.95, 1.06);
      outline.push([
        meadow.cx + Math.cos(angle) * meadow.rx * reach,
        meadow.cy + Math.sin(angle) * meadow.ry * reach,
      ]);
    }
  closedCurve(g, outline);
  g.fillStyle = cssColor(darker(color, 0.08));
  g.fill();
  if (look.snow > 0.9) return;
  const spots = [];
  for (let i = 0; i < (box.w * box.h) / (fewDetails ? 220 : 42); i++) {
    const x = box.x + random() * box.w,
      y = box.y + 4 + random() * (box.h - 2);
    if (meadow.rect || inEllipse(meadow, x, y)) spots.push([x, y]);
  }
  const colors = [darker(color, 0.28), lighter(color, 0.15), mixC(color, '#c9b36a', 0.45)].map(c =>
    cssColor(c, 0.85),
  );
  const grass = tuftsIn(g, colors, random);
  for (const [x, y] of spots) {
    grass.add(x, y, between(random, 5, 10), Math.floor(random() * colors.length));
  }
  grass.draw();
  for (const [x, y] of spots) {
    const flowerShare = flowers(),
      flowerX = x + between(flowers, -2, 2),
      flowerY = y - between(flowers, 6, 9),
      flowerColor = pick(flowers, ['#f3e08a', '#ffffff', '#c99be0', '#f0a35e']);
    if (flowerShare < 0.16 * look.flw) dot(g, flowerX, flowerY, 1.5, flowerColor);
  }
}
// The grain field: furrows every 11 px, with grain standing in them. The grain
// comes up in spring and is cut to stubble at the harvest. soil: the field's
// color now, which paint.js works out (bare, green, gold, or stubble).
const GRAIN_HEIGHT = [
  [0, 0],
  [0.08, 0],
  [0.24, 7],
  [0.6, 7],
  [0.75, 0],
];
export function paintGrain(g, tileIndex, crop, soil, look, fewDetails) {
  const random = partRandom(tileIndex, 6),
    ROW = 11,
    height =
      (S && S.harvested ? 2 : look.fixed ? 7 : kfAt(GRAIN_HEIGHT, look.yp)) * (1 - 0.8 * look.snow);
  g.fillStyle = cssColor(darker(soil, 0.12));
  g.fillRect(crop.x, crop.y, crop.w, crop.h);
  g.strokeStyle = cssColor(darker(soil, 0.32));
  g.lineWidth = 3;
  g.beginPath();
  const rows = [];
  if (crop.ang)
    for (let x = crop.x + 6; x < crop.x + crop.w; x += ROW)
      rows.push([x, crop.y + 5, x, crop.y + crop.h - 3]);
  else
    for (let y = crop.y + 8; y < crop.y + crop.h; y += ROW)
      rows.push([crop.x + 3, y, crop.x + crop.w - 3, y]);
  for (const [ax, ay, bx, by] of rows) {
    g.moveTo(ax, ay);
    g.lineTo(bx, by);
  }
  g.stroke();
  if (height < 1 || fewDetails) return;
  const colors = [lighter(soil, 0.12), lighter(soil, 0.28), darker(soil, 0.14)].map(c =>
    cssColor(c, 0.9),
  );
  const grain = tuftsIn(g, colors, random);
  for (const [ax, ay, bx, by] of rows)
    for (const { x, y } of stepsAlong(
      [
        [ax, ay],
        [bx, by],
      ],
      5,
    ))
      grain.add(
        x + between(random, -1.5, 1.5),
        y + 1,
        height * between(random, 0.8, 1.2),
        Math.floor(random() * colors.length),
      );
  grain.draw();
}

// ---------- woods ----------
// the woodland floor, with an uneven edge, fallen leaves, and undergrowth
export function paintWoodsFloor(g, tileIndex, woods, look, fewDetails) {
  const random = partRandom(tileIndex, 7),
    color = mixC(look.floor, look.g1, 0.22),
    corners = Math.round((woods.rx + woods.ry) / 11),
    reach = Array.from({ length: corners }, () => between(random, 0.93, 1.06));
  // two faint rims around the floor, where the grass thins out
  for (const [rim, alpha] of [
    [9, 0.25],
    [4, 0.4],
    [0, 1],
  ]) {
    closedCurve(
      g,
      reach.map((share, i) => {
        const angle = (i / corners) * 2 * Math.PI;
        return [
          woods.cx + Math.cos(angle) * (woods.rx * share + rim),
          woods.cy + Math.sin(angle) * (woods.ry * share + rim),
        ];
      }),
    );
    g.fillStyle = cssColor(color, alpha);
    g.fill();
  }
  if (fewDetails) return;
  g.save();
  g.clip();
  const leafColors = [darker(color, 0.4), mixC(color, '#a0672e', 0.35 + 0.4 * look.aut)].map(c =>
      cssColor(mixC(c, SNOW, 0.5 * look.snow), 0.6),
    ),
    ferns = tuftsIn(g, [cssColor(lighter(color, 0.16), 0.7)], random);
  for (let i = 0; i < (woods.rx * woods.ry) / 16; i++) {
    const x = woods.cx + between(random, -1, 1) * woods.rx,
      y = woods.cy + between(random, -1, 1) * woods.ry;
    if (i % 3) {
      g.fillStyle = leafColors[(i % 3) - 1];
      g.beginPath();
      g.ellipse(x, y, 2.6, 1.3, random() * 3, 0, 7);
      g.fill();
    } else ferns.add(x, y, between(random, 4, 7), 0);
  }
  ferns.draw();
  g.restore();
}
// Where the trees of the woods stand. The simulation knows only the ellipse, so
// the places are free to choose: spread out, and clear of water, roads,
// footbridges, and buildings. Kept, because a patch never changes.
const woodsTreesByLayout = new WeakMap();
function woodsTrees(layout, tileIndex) {
  let trees = woodsTreesByLayout.get(layout);
  if (trees) return trees;
  const { woods } = layout,
    [originX, originY] = tileOrigin(tileIndex),
    random = partRandom(tileIndex, 8),
    count = clamp((Math.PI * woods.rx * woods.ry) / 850, 25, 115);
  trees = [];
  const footbridges = STREAMS.flatMap(stream => stream.br),
    // water or a road under the trunk or close around it
    wetOrRoad = ({ x, y, size }) => {
      for (let turn = 0; turn < 8; turn++)
        for (const reach of [size * 0.75, size * 0.375]) {
          const angle = (turn / 8) * 2 * Math.PI,
            mapX = originX + x + Math.cos(angle) * reach,
            mapY = originY + y + size * 0.5 + Math.sin(angle) * reach;
          if (gridAt(WM, mapX, mapY) || gridAt(RM, mapX, mapY)) return true;
        }
      return false;
    },
    hidesBridge = ({ x, y, size }) =>
      footbridges.some(([bridgeX, bridgeY]) => {
        const down = bridgeY - originY - y;
        return (
          Math.abs(bridgeX - originX - x) < size + 16 && down > -1.2 * size - 12 && down < size + 6
        );
      }),
    touchesBuilding = ({ x, y, size }) =>
      buildingsOn(layout).some(
        b => x > b.x - size && x < b.x + b.w + size && y - 1.2 * size < b.y + b.h && y + size > b.y,
      ),
    // on another patch, whose own ground is there (off the map is fine)
    onOtherPatch = ({ x, y }) => {
      const mapX = originX + x,
        mapY = originY + y;
      return mapX >= 0 && mapY >= 0 && mapX < W && mapY < H && LY[tileOf(mapX, mapY)] !== layout;
    };
  for (let i = 0; i < count; i++) {
    const tree = { size: between(random, 14, 27), u: random(), v: random() };
    // of up to eight good places, the one farthest from the trees so far; none
    // if there is no room
    let best = null,
      bestDistance = -1,
      found = 0;
    for (let attempt = 0; attempt < 40 && found < 8; attempt++) {
      const angle = random() * 2 * Math.PI,
        reach = Math.sqrt(random()) * 0.95,
        place = {
          ...tree,
          x: woods.cx + Math.cos(angle) * woods.rx * reach,
          y: woods.cy + Math.sin(angle) * woods.ry * reach,
        };
      if (wetOrRoad(place) || hidesBridge(place) || touchesBuilding(place) || onOtherPatch(place))
        continue;
      found++;
      const distance = Math.min(
        ...trees.map(other => Math.hypot(other.x - place.x, other.y - place.y)),
      );
      if (distance > bestDistance) {
        bestDistance = distance;
        best = place;
      }
    }
    if (best) trees.push(best);
  }
  trees.sort((a, b) => a.y + a.size - b.y - b.size); // the nearer trees in front
  woodsTreesByLayout.set(layout, trees);
  return trees;
}
export function paintWoodsTrees(g, tileIndex, look, fewDetails) {
  const layout = LY[tileIndex];
  if (layout.kind === 'city') return; // a park, without woods
  g.save();
  g.translate(...tileOrigin(tileIndex));
  for (const { x, y, size, u, v } of woodsTrees(layout, tileIndex))
    drawTree(g, x, y, size, u, v, treeLook(look, u, v), { fewDetails });
  g.restore();
}

// ---------- water ----------
const DEEP_WATER = '#2c6484',
  WATER = '#3b7f9f',
  SHALLOW_WATER = 'rgba(105,178,200,.55)';
// A stream with muddy banks, ripples, stones, reeds, and footbridges, or a
// narrower ditch with crossings of trodden earth. The width of the water is the
// simulation's, 16 px (7 for a ditch), give or take the waves of its edge.
export function paintStream(g, stream, streamIndex, look, fewDetails) {
  const GAP = 4,
    size = stream.ditch ? 0.45 : 1,
    steps = stepsAlong(bend(stream.pts), GAP),
    random = partRandom(streamIndex, 60),
    edges = { 1: waves(P.seed + 2 * streamIndex + 1), '-1': waves(P.seed + 2 * streamIndex + 2) },
    halfWidth = (width, sway) => (i, side) => (width + edges[side](i * GAP) * sway) * size,
    mud = mixC(mixC('#7c6b48', look.g0, 0.3), SNOW, 0.5 * look.snow),
    waterEdge = halfWidth(9, 1.3);
  band(g, steps, halfWidth(14.5, 2.4), cssColor(mixC(mud, look.g1, 0.55), 0.75));
  band(g, steps, halfWidth(11.8, 1.8), cssColor(mud));
  band(g, steps, waterEdge, DEEP_WATER);
  g.save();
  bandPath(g, steps, waterEdge);
  g.clip();
  // the far bank stands above the water and keeps a dark edge along it
  g.save();
  g.translate(0, 3.6 * size);
  band(g, steps, waterEdge, WATER);
  g.restore();
  g.save();
  g.translate(0, 2 * size);
  band(g, steps, halfWidth(4.6, 1.5), SHALLOW_WATER);
  g.restore();
  if (!fewDetails) {
    g.lineCap = 'round';
    for (let i = 6; i < steps.length - 8; i += stream.ditch ? 7 : 3) {
      const aside = between(random, -5.5, 5.5) * size,
        length = 3 + Math.floor(random() * 4);
      g.strokeStyle = `rgba(225,245,250,${between(random, 0.25, 0.6)})`;
      g.lineWidth = between(random, 0.9, 1.5) * Math.sqrt(size);
      g.beginPath();
      for (let k = 0; k < length; k++)
        g.lineTo(...beside(steps[i + k], aside + Math.sin(k * 1.3) * 0.8 * size));
      g.stroke();
    }
  }
  g.restore();
  if (!fewDetails)
    for (let i = 4; i < steps.length - 4; i++)
      for (const side of [1, -1]) {
        const [x, y] = beside(steps[i], side * (waterEdge(i, side) + 1.5)),
          chance = random();
        if (gridAt(RM, x, y)) continue;
        if (chance < 0.16 * size)
          paintStone(g, x, y, between(random, 1.5, 3.5) * Math.sqrt(size), look, random);
        else if (chance > 0.84) paintReeds(g, x, y, look, random);
      }
  for (const crossing of stream.br)
    if (stream.ditch) dot(g, crossing[0], crossing[1], 7, cssColor(mud));
    else paintFootbridge(g, crossing, steps);
}
function paintStone(g, x, y, radius, look, random) {
  const color = mixC(pick(random, ['#8f8d84', '#a9a598']), SNOW, 0.6 * look.snow);
  g.fillStyle = cssColor(darker(color, 0.5));
  g.beginPath();
  g.ellipse(x, y + 1.1, radius * 1.2, radius * 0.9, 0, 0, 7);
  g.fill();
  g.fillStyle = cssColor(color);
  g.beginPath();
  g.ellipse(x, y, radius * 1.2, radius * 0.8, 0, 0, 7);
  g.fill();
}
// green in summer, straw in winter
function paintReeds(g, x, y, look, random) {
  const color = mixC(mixC(look.g0, '#6d8a3a', 0.5), '#a8925a', 0.5 - 0.5 * look.den);
  const reeds = tuftsIn(
    g,
    [darker(color, 0.3), color].map(c => cssColor(c)),
    random,
  );
  for (const i of [0, 1])
    reeds.add(x + between(random, -2.5, 2.5), y + 2, between(random, 7, 11), i);
  reeds.draw();
}
// planks across the water, square to the stream, with a rail on both sides
function paintFootbridge(g, [x, y], steps) {
  let nearest = steps[0],
    distance = Infinity;
  for (const step of steps) {
    const d = Math.hypot(step.x - x, step.y - y);
    if (d < distance) {
      distance = d;
      nearest = step;
    }
  }
  const angle = Math.atan2(nearest.uy, nearest.ux) + Math.PI / 2;
  g.save();
  g.translate(x, y + 4);
  g.rotate(angle);
  g.fillStyle = 'rgba(8,16,24,.38)';
  g.fillRect(-18, -8, 36, 16);
  g.restore();
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  g.fillStyle = '#6d5236';
  g.fillRect(-19, -9, 38, 18);
  for (let i = 0; i < 8; i++) {
    g.fillStyle = ['#a98862', '#9b7b55', '#b3926b'][i % 3];
    g.fillRect(-18.6 + i * 4.75, -8, 4, 16);
  }
  for (const rail of [-10, 7.4]) {
    g.fillStyle = '#7d6040';
    g.fillRect(-20, rail, 40, 2.6);
    g.fillStyle = '#c9a97f';
    g.fillRect(-20, rail, 40, 1);
  }
  g.restore();
}
// a pond: a muddy rim, water with a dark far edge, ripples, stones, and reeds
export function paintPond(g, tileIndex, pond, look, fewDetails) {
  const random = partRandom(tileIndex, 9),
    mud = mixC(mixC('#7c6b48', look.g0, 0.3), SNOW, 0.5 * look.snow),
    oval = (grow, down, color) => {
      g.fillStyle = color;
      g.beginPath();
      g.ellipse(pond.cx, pond.cy + down, pond.rx + grow, pond.ry + grow, 0, 0, 7);
      g.fill();
    };
  oval(8, 0, cssColor(mixC(mud, look.g1, 0.55), 0.75));
  oval(4.5, 0, cssColor(mud));
  oval(0, 0, DEEP_WATER);
  g.save();
  g.clip();
  oval(0, 4, WATER);
  g.fillStyle = SHALLOW_WATER;
  g.beginPath();
  g.ellipse(pond.cx, pond.cy + 3, pond.rx * 0.6, pond.ry * 0.55, 0, 0, 7);
  g.fill();
  g.lineCap = 'round';
  g.lineWidth = 1.1;
  for (let i = 0; i < (pond.rx * pond.ry) / 130; i++) {
    const x = pond.cx + between(random, -0.75, 0.75) * pond.rx,
      y = pond.cy + between(random, -0.7, 0.8) * pond.ry,
      width = between(random, 4, 11);
    g.strokeStyle = `rgba(225,245,250,${between(random, 0.2, 0.5)})`;
    g.beginPath();
    g.moveTo(x - width, y);
    g.quadraticCurveTo(x, y - 1.6, x + width, y);
    g.stroke();
  }
  g.restore();
  if (fewDetails) return;
  const spots = Math.round((pond.rx + pond.ry) / 2.6);
  for (let i = 0; i < spots; i++) {
    const angle = between(random, 0, 2 * Math.PI),
      x = pond.cx + Math.cos(angle) * (pond.rx + 2),
      y = pond.cy + Math.sin(angle) * (pond.ry + 2);
    if (random() < 0.35) paintStone(g, x, y, between(random, 1.5, 3.5), look, random);
    else paintReeds(g, x, y, look, random);
  }
}

// ---------- roads ----------
// What each kind of road is made of. Lanes are dirt tracks, alleys are cobbled
// streets, and the rest are paved. order: bigger roads are painted over smaller
// ones where they meet. A road with no kind is a main road.
const ROAD_LOOKS = {
  lane: { order: 0, color: '#a69b80', edge: '#8a7f66', dirt: true },
  alley: { order: 1, color: '#7d776c', edge: '#a39c8d', cobbles: true },
  street: { order: 2, color: '#4a4e52', edge: '#b3b1a8' },
  access: { order: 3, color: '#474b4e', edge: '#9d9c95' },
  main: { order: 4, color: '#43474b', edge: '#b3b1a8', lines: true },
};
// All roads: first every road's worn verge and curb, then every road's surface
// with its markings, so that roads that meet run into each other. Of two main
// roads, the later one may end at the earlier, whose markings then run on.
export function paintLandRoads(g, look, fewDetails) {
  const GAP = 5,
    roads = ROADS.map((road, roadIndex) => {
      const points = bend(road.pts);
      return {
        ...(ROAD_LOOKS[road.k] || ROAD_LOOKS.main),
        points,
        steps: stepsAlong(points, GAP),
        width: road.w || RW,
        turnarounds: road.cds || [], // a cul-de-sac has a round end
        random: partRandom(roadIndex, 80),
        roadIndex,
      };
    }).sort((a, b) => a.order - b.order || b.roadIndex - a.roadIndex),
    verge = cssColor(mixC(mixC('#8a7d5e', look.g0, 0.45), SNOW, 0.5 * look.snow), 0.8),
    line = (road, width, color, { down = 0, dash = [] } = {}) => {
      g.strokeStyle = color;
      g.lineWidth = width;
      g.lineCap = 'butt';
      g.lineJoin = 'round';
      g.setLineDash(dash);
      g.beginPath();
      for (const [x, y] of road.points) g.lineTo(x, y + down);
      g.stroke();
      g.setLineDash([]);
      if (!dash.length)
        for (const [x, y] of road.turnarounds)
          dot(g, x, y + down, road.width * 0.9 + (width - road.width) / 2, color);
    };
  for (const road of roads) {
    const { width, steps } = road,
      sides = { 1: waves(P.seed + 5 + road.roadIndex), '-1': waves(P.seed + 6 + road.roadIndex) },
      // the old city is paved right up to the road
      paved = steps.map(({ x, y }) => LY[tileOf(x, y)]?.kind === 'city');
    band(
      g,
      steps,
      (i, side) => (paved[i] ? 0 : width / 2 + 5.5 + sides[side](i * GAP) * 2.2),
      verge,
    );
    if (road.dirt) continue;
    line(road, width + 4, cssColor(darker(road.edge, 0.4)), { down: 1.6 }); // the curb's front
    line(road, width + 4, road.edge);
    line(road, width, cssColor(darker(road.color, 0.35))); // the curb's shadow on the road
  }
  for (const road of roads) {
    line(road, road.dirt ? road.width : road.width - 2, road.color, { down: 0.8 });
    paintRoadSurface(g, road, fewDetails);
    if (!road.lines) continue;
    for (const side of [-1, 1])
      sideLine(g, road.steps, side * (road.width / 2 - 4.5), 1.1, 'rgba(235,235,225,.5)');
    line(road, 2.2, '#dcc466', { dash: [18, 16] });
  }
}
function paintRoadSurface(g, { steps, width, color, dirt, cobbles, random }, fewDetails) {
  g.lineCap = 'butt';
  // where wheels run: ruts in dirt, a paler track on asphalt
  if (!cobbles)
    for (const side of [-1, 1])
      sideLine(
        g,
        steps,
        side * 0.27 * width,
        0.2 * width,
        dirt ? 'rgba(95,82,58,.28)' : 'rgba(255,255,255,.045)',
      );
  if (fewDetails) return;
  const inner = width / 2 - 2;
  if (cobbles) {
    // rows of stones across the street
    g.fillStyle = cssColor(lighter(color, 0.14), 0.55);
    for (const step of steps)
      for (let aside = -inner + 2; aside < inner; aside += 4.5) {
        const [x, y] = beside(step, aside + between(random, -0.7, 0.7));
        g.beginPath();
        g.ellipse(x, y, 1.9, 1.6, 0, 0, 7);
        g.fill();
      }
    return;
  }
  for (const speckColor of ['rgba(255,255,255,.10)', 'rgba(0,0,0,.16)']) {
    g.fillStyle = speckColor;
    g.beginPath();
    for (let i = 0; i < steps.length * 6; i++) {
      const step = pick(random, steps),
        [x, y] = beside(step, between(random, -inner, inner)),
        onward = between(random, 0, 5); // steps are 5 px apart
      g.rect(x + step.ux * onward, y + step.uy * onward, 1.3, 1.3);
    }
    g.fill();
  }
  if (dirt) return;
  // a crack every 150 to 400 px, in one lane
  g.strokeStyle = 'rgba(15,17,20,.5)';
  g.lineWidth = 0.9;
  for (let i = 25; i < steps.length - 12; i += Math.round(between(random, 30, 80))) {
    let aside = (random() < 0.5 ? -1 : 1) * width * 0.25;
    g.beginPath();
    for (let k = 0; k < 7; k++) {
      g.lineTo(...beside(steps[i + k], aside));
      aside += between(random, -3, 3);
    }
    g.stroke();
  }
}
