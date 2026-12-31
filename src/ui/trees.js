//# Drawing, part 2: trees, seen like the buildings from above and a little
//# from the front.
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

import { mulberry } from '../sim/constants.js';
import { climName } from '../sim/weather.js';
import { mixC } from '../sim/season-looks.js';
import { cssColor } from './looks.js';

// A tree stands on its place: the trunk below, the crown above. Sizes are map
// px, and sizes and colors are choices by eye. Two directions of light would
// look wrong, so the lit side is always up and a little to the left.
export const SINGLE_TREE = {
  size: 22, // half the width of a full crown
  up: 5, // how far the tree's middle is drawn above its place in the simulation
};
const AUTUMN_LEAF_COLORS = ['#d08a2e', '#c0482b', '#e0b13a', '#b3652a'],
  BARK = '#5a4532',
  // where the trees that keep their leaves are mostly oaks, olives, and
  // mesquites; elsewhere they are drawn as firs
  LEAFY_EVERGREEN_CLIMATES = ['Mediterranean', 'Gulf South', 'Desert Southwest'];

export const SNOW = '#f2f6fa';
export const darker = (color, share) => mixC(color, '#0b1a22', share);
export const lighter = (color, share) => mixC(color, '#fff3c0', share);
// v is the tree's own random number (0 to 1); look is landLook's or treeLook's
export const isEvergreen = (look, v) => v < look.L.ever;
export const isFir = (look, v) =>
  isEvergreen(look, v) && !LEAFY_EVERGREEN_CLIMATES.includes(climName());
// how full the crown is, 0 (bare) to 1
const leavesOf = (look, v) => (isEvergreen(look, v) ? 1 : look.den);
const crownRadius = (size, leaves) => size * (0.55 + 0.45 * leaves);

// Where the shadows of single trees start, and what they may not darken.
// x, y: the tree's place. foot: the lower end of the trunk. crown: the
// radius of the crown, 0 for a bare tree. addShape adds the tree's outline
// to a path; null when it is too bare to have one.
export function singleTreeShape(x, y, look, v) {
  const middle = y - SINGLE_TREE.up,
    { size } = SINGLE_TREE,
    leaves = leavesOf(look, v),
    radius = crownRadius(size, leaves),
    foot = middle + size * 0.98;
  let addShape = null;
  if (isFir(look, v))
    addShape = path => {
      path.moveTo(x, middle - size * 1.15);
      path.lineTo(x + size * 0.84, middle + size * 0.76);
      path.lineTo(x - size * 0.84, middle + size * 0.76);
      path.closePath();
    };
  else if (leaves > 0.6)
    addShape = path => {
      path.moveTo(x + radius * 0.93, middle - size * 0.22);
      path.arc(x, middle - size * 0.22, radius * 0.93, 0, 2 * Math.PI);
      path.closePath();
    };
  return { foot, crown: leaves > 0.25 ? radius * 0.78 : 0, addShape };
}

// Draws one tree through the year: buds, full green, autumn color, and bare
// branches, with snow on them. g: the canvas context; x, y: the tree's middle;
// size: half the width of a full crown; u, v: the tree's own random numbers (0
// to 1); look: treeLook's result (looks.js). ownShadow: a still shadow under
// the tree, for the woods; the shadows of single trees move (ui/buildings.js).
export function drawTree(g, x, y, size, u, v, look, { ownShadow = true, fewDetails = false } = {}) {
  const random = mulberry(Math.floor(u * 1e9) ^ Math.floor(v * 1e9)),
    evergreen = isEvergreen(look, v),
    leaves = leavesOf(look, v);
  if (ownShadow) {
    g.fillStyle = `rgba(8,18,20,${0.08 + 0.22 * leaves})`;
    g.beginPath();
    g.ellipse(x - size * 0.15, y + size * 0.85, size * 0.95, size * 0.5, 0, 0, 7);
    g.fill();
  }
  if (isFir(look, v))
    return drawFir(g, x, y, size, mixC(look.L.evc, '#2f6a4a', 0.25 + u * 0.2), look.snow);
  drawTrunk(g, x, y, size, leaves, look.snow, random);
  if (leaves <= 0.02) return;
  const leafColor = evergreen
    ? mixC(look.L.evc, '#2c5a3a', u * 0.2)
    : mixC(
        mixC(
          look.leaf,
          AUTUMN_LEAF_COLORS[Math.floor(v * AUTUMN_LEAF_COLORS.length) % AUTUMN_LEAF_COLORS.length],
          look.aut,
        ),
        look.aut > 0.3 ? '#8a5a2a' : '#2c5a3a',
        u * 0.22,
      );
  drawCrown(
    g,
    x,
    y - size * 0.22,
    crownRadius(size, leaves),
    leafColor,
    leaves,
    look.snow,
    random,
    fewDetails,
  );
}
// the trunk, and under a thin crown the branches
function drawTrunk(g, x, y, size, leaves, snow, random) {
  const foot = y + size * 0.98,
    fork = y + size * 0.25, // where the branches start
    width = Math.max(2, size * 0.15);
  g.fillStyle = BARK;
  g.beginPath();
  g.moveTo(x - width * 1.25, foot);
  g.quadraticCurveTo(x - width * 0.7, foot - size * 0.2, x - width * 0.6, fork);
  g.lineTo(x + width * 0.6, fork);
  g.quadraticCurveTo(x + width * 0.7, foot - size * 0.2, x + width * 1.25, foot);
  g.quadraticCurveTo(x, foot + width * 0.7, x - width * 1.25, foot);
  g.fill();
  if (leaves > 0.8) return;
  g.lineCap = 'round';
  // a branch from (startX, startY), which carries two smaller ones, twice over
  const branch = (startX, startY, angle, length, thickness, depth) => {
    const alongX = Math.cos(angle) * length,
      alongY = Math.sin(angle) * length;
    g.strokeStyle = depth > 1 ? '#6b5540' : BARK;
    g.lineWidth = thickness;
    g.beginPath();
    g.moveTo(startX, startY);
    g.quadraticCurveTo(
      startX + alongX * 0.5 + (random() - 0.5) * 2,
      startY + alongY * 0.5 - 1,
      startX + alongX,
      startY + alongY,
    );
    g.stroke();
    if (snow > 0 && depth < 2) {
      g.strokeStyle = `rgba(244,247,250,${0.8 * snow})`;
      g.lineWidth = Math.max(0.7, thickness * 0.45);
      g.beginPath();
      g.moveTo(startX, startY - thickness * 0.4);
      g.lineTo(startX + alongX, startY + alongY - thickness * 0.4);
      g.stroke();
    }
    if (depth < 2)
      for (const turn of [-0.45 - random() * 0.3, 0.4 + random() * 0.35])
        branch(
          startX + alongX * (0.75 + 0.25 * random()),
          startY + alongY * 0.85,
          angle + turn,
          length * 0.62,
          thickness * 0.55,
          depth + 1,
        );
  };
  for (const angle of [-2.5, -1.95, -1.5, -1.05, -0.6])
    branch(
      x,
      fork + 1,
      angle + (random() - 0.5) * 0.25,
      size * (0.62 + 0.2 * random()),
      Math.max(1.1, size * 0.1),
      0,
    );
}
// clumps of leaves in four shades, the lighter ones higher up, with single
// leaves over them. A thin crown has fewer clumps, and one sees through them.
function drawCrown(g, x, y, radius, leafColor, leaves, snow, random, fewDetails) {
  const full = leaves >= 0.7,
    alpha = full ? 1 : 0.45 + 0.5 * leaves,
    clumpCount = Math.round(9 + radius / 4);
  let clumps = [];
  for (let i = 0; i < clumpCount; i++) {
    // 2.4 is about the golden angle, which spreads the clumps evenly
    const angle = i * 2.4 + random() * 0.5,
      reach = Math.sqrt((i + 0.5) / clumpCount) * 0.66 * radius;
    clumps.push([
      Math.cos(angle) * reach,
      Math.sin(angle) * reach * 0.92,
      radius * (0.36 + 0.1 * random()),
    ]);
  }
  if (!full && leaves <= 0.5) clumps = clumps.filter((_, i) => i % 3);
  // the clumps above `lowest`, moved by (right, down) and drawn at this scale
  const layer = (color, clumpScale, right, down, lowest) => {
    g.fillStyle = cssColor(color, alpha);
    g.beginPath();
    for (const [clumpX, clumpY, clumpRadius] of clumps) {
      if (clumpY >= lowest * radius) continue;
      const centerX = x + clumpX + right * radius,
        centerY = y + clumpY + down * radius;
      g.moveTo(centerX + clumpRadius * clumpScale, centerY);
      g.arc(centerX, centerY, clumpRadius * clumpScale, 0, 7);
    }
    g.fill();
  };
  if (full) {
    g.fillStyle = cssColor(darker(leafColor, 0.36));
    g.beginPath();
    g.arc(x, y, radius * 0.72, 0, 7);
    g.fill();
  }
  layer(darker(leafColor, 0.36), 1, 0, 0.05, 2);
  layer(leafColor, 0.93, -0.05, -0.07, 0.42);
  layer(lighter(leafColor, 0.13), 0.74, -0.1, -0.14, 0.1);
  layer(lighter(leafColor, 0.27), 0.42, -0.15, -0.2, -0.18);
  // single leaves, light ones above and dark ones below, a path for each shade
  if (!fewDetails)
    for (const [shade, lit] of [
      [lighter(leafColor, 0.27), true],
      [lighter(leafColor, 0.42), true],
      [darker(leafColor, 0.25), false],
      [darker(leafColor, 0.45), false],
    ]) {
      g.fillStyle = cssColor(shade, 0.75 * alpha);
      g.beginPath();
      for (let i = 0; i < radius * 0.55; i++) {
        const angle = random() * 2 * Math.PI,
          reach = Math.sqrt(random()) * radius * 0.92,
          leafX = x + Math.cos(angle) * reach,
          leafY = y + radius * 0.1 + Math.abs(Math.sin(angle)) * reach * (lit ? -1 : 0.9),
          tilt = random() * 3;
        g.moveTo(leafX + 1.7 * Math.cos(tilt), leafY + 1.7 * Math.sin(tilt));
        g.ellipse(leafX, leafY, 1.7, 1, tilt, 0, 7);
      }
      g.fill();
    }
  if (snow > 0) layer(mixC(lighter(leafColor, 0.13), SNOW, snow), 0.5, -0.08, -0.2, 0);
}
// a fir: four tiers of branches, each smaller than the one below
function drawFir(g, x, y, size, color, snow) {
  const TIERS = 4,
    foot = y + size,
    tip = y - size * 1.15;
  g.fillStyle = '#4c3a2a';
  g.fillRect(x - size * 0.09, foot - size * 0.35, size * 0.18, size * 0.38);
  for (let tier = 0; tier < TIERS; tier++) {
    const bottom = foot - size * (0.22 + tier * 0.42),
      top = tier === TIERS - 1 ? tip : bottom - size * 0.82,
      halfWidth = size * (0.86 - tier * 0.19),
      edge = bottom - size * 0.04,
      POINTS = 6; // drooping branch ends along the lower edge
    // the tier's outline, with the branch ends hanging `droop` px lower
    const outline = (widthShare, droop) => {
      const width = halfWidth * widthShare;
      g.beginPath();
      g.moveTo(x, top);
      g.quadraticCurveTo(x + halfWidth * 0.35, bottom - size * 0.3, x + width, edge);
      for (let i = 1; i <= POINTS; i++) {
        const nextX = x + width - (2 * width * i) / POINTS,
          middleX = nextX + width / POINTS,
          hang = size * 0.13 * (1 - (Math.abs(middleX - x) / halfWidth) * 0.6);
        g.quadraticCurveTo(middleX, bottom + hang + droop, nextX, edge);
      }
      g.quadraticCurveTo(x - halfWidth * 0.35, bottom - size * 0.3, x, top);
      g.fill();
    };
    g.fillStyle = cssColor(darker(color, 0.42 - tier * 0.05)); // the shaded underside
    outline(1, 2);
    g.fillStyle = cssColor(lighter(color, tier * 0.035));
    outline(0.95, -size * 0.1);
    g.fillStyle = cssColor(lighter(color, 0.16 + tier * 0.03), 0.8); // the lit left side
    g.beginPath();
    g.moveTo(x - halfWidth * 0.05, bottom - size * 0.64);
    g.quadraticCurveTo(
      x - halfWidth * 0.3,
      bottom - size * 0.32,
      x - halfWidth * 0.8,
      bottom - size * 0.08,
    );
    g.quadraticCurveTo(
      x - halfWidth * 0.35,
      bottom - size * 0.12,
      x - halfWidth * 0.08,
      bottom - size * 0.2,
    );
    g.fill();
    if (snow > 0) {
      const snowTop = tier === TIERS - 1 ? tip : bottom - size * 0.57;
      g.fillStyle = `rgba(244,247,250,${0.85 * snow})`;
      g.beginPath();
      g.moveTo(x, snowTop);
      g.quadraticCurveTo(
        x + halfWidth * 0.3,
        bottom - size * 0.32,
        x + halfWidth * 0.85,
        bottom - size * 0.08,
      );
      g.quadraticCurveTo(x, bottom - size * 0.24, x - halfWidth * 0.85, bottom - size * 0.08);
      g.quadraticCurveTo(x - halfWidth * 0.3, bottom - size * 0.32, x, snowTop);
      g.fill();
    }
  }
}
