//# Drawing, part 5: painting the ground, streams, roads, and buildings into
//# the background; resizing.
//#
//# Drawing code uses short names in the usual canvas way: g is the canvas
//# context, x and y a position and w and h a size in map px, and q a
//# rectangle {x, y, w, h} from the tile's layout.
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

import { TW, TH, RW, P, clamp, mulberry } from '../sim/constants.js';
import { view } from '../sim/view-hooks.js';
import { S, busy } from '../sim/shared-state.js';
import { LY, ROADS, STREAMS, W, K, caretakersBox } from '../sim/map/tiles.js';
import { tileOf, tileOrigin } from '../sim/routing.js';
import { climName, yearPhase } from '../sim/weather.js';
import { mixC } from '../sim/season-looks.js';
import {
  map,
  bg,
  scale,
  dpr,
  eco,
  setBg,
  setScale,
  setDpr,
  cssColor,
  seasonLook,
  treeLook,
  treeNumbers,
  landLook,
} from './looks.js';
import { SINGLE_TREE, drawTree } from './trees.js';
import {
  paintGrass,
  paintLawns,
  paintPasture,
  paintDriveway,
  paintMeadow,
  paintGrain,
  paintPond,
  paintWoodsFloor,
  paintWoodsTrees,
  paintStream,
  paintLandRoads,
} from './land.js';
import { buildingsOn, paintBuilding, forgetShadows } from './buildings.js';

// Paints one tile's ground: the base (paving in the old city, grass
// elsewhere), lawns and pastures, driveways, lots and squares,
// meadows with flowers, snow, hedges, the pond, the crop field, fences and
// walls, piles (pallets in the industrial landscape, brush elsewhere), and
// the woods (a park with a fountain in the old city). layout is the tile's
// plan (LY, tiles.js), in px from the tile's corner. random is the tile's
// own seeded sequence, so a tile looks the same every time it is painted;
// it has nothing to do with the sim's random numbers. fewDetails (a zoomed-
// out map) draws fewer speckles and flowers. With seasons off, seasonNow is
// null and the original fixed colors are used.
function paintGround(g, tileIndex, fewDetails) {
  const [originX, originY] = tileOrigin(tileIndex),
    layout = LY[tileIndex],
    random = mulberry(tileIndex * 31 + P.seed * 7 + 1),
    seasonNow = seasonLook(),
    look = landLook();
  g.save();
  g.translate(originX, originY);
  g.beginPath();
  g.rect(0, 0, TW, TH);
  g.clip();
  if (layout.kind === 'city') {
    g.fillStyle = '#8f8676';
    g.fillRect(0, 0, TW, TH);
    for (let i = 0, n = fewDetails ? 400 : 2600; i < n; i++) {
      g.fillStyle = random() < 0.5 ? 'rgba(255,245,225,.10)' : 'rgba(40,30,20,.12)';
      g.fillRect(random() * TW, random() * TH, 4 + random() * 6, 3 + random() * 4);
    }
  } else paintGrass(g, tileIndex, look, fewDetails);
  const lawns = layout.lawns || [];
  for (const pasture of lawns.filter(q => q.k === 'pasture'))
    paintPasture(g, tileIndex, pasture, look, fewDetails);
  paintLawns(
    g,
    tileIndex,
    lawns.filter(q => q.k !== 'pasture'),
    look,
    fewDetails,
  );
  for (const driveway of layout.drives || [])
    paintDriveway(g, tileIndex, driveway, layout.kind === 'farm');
  // a paved square (a 16 px grid of flagstones) or a parking lot (marked bays)
  for (const q of layout.lots || []) {
    if (q.k === 'square') {
      g.fillStyle = '#c3b69b';
      g.fillRect(q.x, q.y, q.w, q.h);
      g.strokeStyle = 'rgba(90,75,55,.25)';
      g.lineWidth = 1;
      g.beginPath();
      for (let x = q.x + 16; x < q.x + q.w; x += 16) {
        g.moveTo(x, q.y);
        g.lineTo(x, q.y + q.h);
      }
      for (let y = q.y + 16; y < q.y + q.h; y += 16) {
        g.moveTo(q.x, y);
        g.lineTo(q.x + q.w, y);
      }
      g.stroke();
      continue;
    }
    g.fillStyle = '#585b5e';
    g.fillRect(q.x, q.y, q.w, q.h);
    g.strokeStyle = '#76797c';
    g.lineWidth = 2;
    g.strokeRect(q.x, q.y, q.w, q.h);
    g.strokeStyle = 'rgba(235,235,225,.55)';
    g.lineWidth = 1.5;
    g.beginPath();
    if (q.w >= q.h) {
      for (let x = q.x + 24; x < q.x + q.w - 6; x += 24) {
        g.moveTo(x, q.y + 3);
        g.lineTo(x, q.y + Math.min(q.h - 3, 36));
      }
    } else {
      for (let y = q.y + 24; y < q.y + q.h - 6; y += 24) {
        g.moveTo(q.x + 3, y);
        g.lineTo(q.x + Math.min(q.w - 3, 36), y);
      }
    }
    g.stroke();
  }
  for (const [meadowIndex, meadow] of layout.meadows.entries())
    paintMeadow(g, tileIndex, meadowIndex, meadow, look, fewDetails);
  // snow over everything painted so far, thinner on city paving
  if (seasonNow && seasonNow.snow > 0) {
    g.fillStyle = `rgba(242,246,250,${(layout.kind === 'city' ? 0.55 : 0.88) * seasonNow.snow})`;
    g.fillRect(0, 0, TW, TH);
  }
  // hedges: a shadow, a band of the hedge color, then leaf clumps every 9 px
  for (const h of layout.hedges) {
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.strokeStyle = 'rgba(0,0,0,.25)';
    g.lineWidth = 22;
    g.beginPath();
    h.forEach(([x, y], i) => (i ? g.lineTo(x + 3, y + 4) : g.moveTo(x + 3, y + 4)));
    g.stroke();
    g.strokeStyle = seasonNow ? cssColor(seasonNow.hedge0) : '#29502c';
    g.lineWidth = 20;
    g.beginPath();
    h.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.stroke();
    for (let i = 1; i < h.length; i++) {
      const [a, b] = [h[i - 1], h[i]],
        n = Math.hypot(b[0] - a[0], b[1] - a[1]) / 9;
      for (let j = 0; j < n; j++) {
        const t = j / n;
        g.fillStyle = seasonNow
          ? random() < 0.5
            ? cssColor(seasonNow.hedgeA)
            : cssColor(seasonNow.hedgeB)
          : random() < 0.5
            ? '#356a37'
            : '#3f7a3f';
        g.beginPath();
        g.arc(
          a[0] + (b[0] - a[0]) * t + (random() - 0.5) * 10,
          a[1] + (b[1] - a[1]) * t + (random() - 0.5) * 10,
          4 + random() * 4,
          0,
          7,
        );
        g.fill();
      }
    }
  }
  if (layout.pond) paintPond(g, tileIndex, layout.pond, look, fewDetails);
  // the crop field, colored by the season or as stubble after the harvest
  if (layout.crop) {
    const harvested = S && S.harvested,
      soil = seasonNow
        ? mixC(seasonNow.crop, '#f2f6fa', 0.85 * seasonNow.snow)
        : harvested
          ? '#a39a74'
          : '#b9a24f';
    paintGrain(g, tileIndex, layout.crop, soil, look, fewDetails);
  }
  // fences (wooden or chain-link, with posts) and stone walls (stones every 7 px)
  for (const h of layout.walls) {
    if (h.k === 'fence' || h.k === 'chain') {
      const chainLink = h.k === 'chain';
      g.lineCap = 'butt';
      if (!chainLink) {
        // the front of the boards, below the top edge
        g.fillStyle = '#5e472d';
        for (let i = 1; i < h.length; i++) {
          const [[ax, ay], [bx, by]] = [h[i - 1], h[i]];
          g.beginPath();
          g.moveTo(ax, ay);
          g.lineTo(bx, by);
          g.lineTo(bx, by + 7);
          g.lineTo(ax, ay + 7);
          g.fill();
        }
      }
      g.strokeStyle = chainLink ? '#a3a9ae' : '#8a6a45';
      g.lineWidth = chainLink ? 1.6 : 3;
      g.beginPath();
      h.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.stroke();
      g.fillStyle = chainLink ? '#6f767b' : '#5e472d';
      for (let i = 1; i < h.length; i++) {
        const [a, b] = [h[i - 1], h[i]],
          n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / (chainLink ? 22 : 16)));
        for (let j = 0; j <= n; j++) {
          const t = j / n;
          g.fillRect(a[0] + (b[0] - a[0]) * t - 2, a[1] + (b[1] - a[1]) * t - 2, 4, 4);
        }
      }
      continue;
    }
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.strokeStyle = 'rgba(0,0,0,.3)';
    g.lineWidth = 11;
    g.beginPath();
    h.forEach(([x, y], i) => (i ? g.lineTo(x + 2, y + 3) : g.moveTo(x + 2, y + 3)));
    g.stroke();
    g.strokeStyle = '#8d8a80';
    g.lineWidth = 9;
    g.beginPath();
    h.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.stroke();
    for (let i = 1; i < h.length; i++) {
      const [a, b] = [h[i - 1], h[i]],
        n = Math.hypot(b[0] - a[0], b[1] - a[1]) / 7;
      for (let j = 0; j < n; j++) {
        const t = j / n;
        g.fillStyle = random() < 0.5 ? '#a5a296' : '#77746b';
        g.beginPath();
        g.arc(
          a[0] + (b[0] - a[0]) * t + (random() - 0.5) * 3,
          a[1] + (b[1] - a[1]) * t + (random() - 0.5) * 3,
          2.5 + random() * 1.5,
          0,
          7,
        );
        g.fill();
      }
    }
  }
  // piles: stacked pallets in the industrial landscape, brush piles elsewhere
  if (layout.kind === 'ind')
    for (const [x, y, pileRadius] of layout.piles) {
      g.fillStyle = 'rgba(0,0,0,.3)';
      g.fillRect(x - pileRadius + 3, y - pileRadius * 0.7 + 4, pileRadius * 2, pileRadius * 1.4);
      for (let k = 0; k < 3; k++) {
        g.fillStyle = k % 2 ? '#8a6f4a' : '#a7895c';
        g.fillRect(
          x - pileRadius + k * 2,
          y - pileRadius * 0.7 - k * 3,
          pileRadius * 2,
          pileRadius * 1.4,
        );
        g.strokeStyle = '#5b4630';
        g.lineWidth = 1;
        for (let i = 1; i < 4; i++) {
          g.beginPath();
          g.moveTo(x - pileRadius + k * 2 + (i * pileRadius) / 2, y - pileRadius * 0.7 - k * 3);
          g.lineTo(x - pileRadius + k * 2 + (i * pileRadius) / 2, y + pileRadius * 0.7 - k * 3);
          g.stroke();
        }
      }
    }
  else
    for (const [x, y, pileRadius] of layout.piles) {
      g.fillStyle = 'rgba(0,0,0,.3)';
      g.beginPath();
      g.arc(x + 3, y + 4, pileRadius, 0, 7);
      g.fill();
      g.fillStyle = '#6b5135';
      g.beginPath();
      g.arc(x, y, pileRadius, 0, 7);
      g.fill();
      g.strokeStyle = '#3f2e1d';
      g.lineWidth = 1.6;
      for (let i = 0; i < 7; i++) {
        const a = random() * 3.14;
        g.beginPath();
        g.moveTo(x - Math.cos(a) * pileRadius, y - Math.sin(a) * pileRadius);
        g.lineTo(x + Math.cos(a) * pileRadius, y + Math.sin(a) * pileRadius);
        g.stroke();
      }
    }
  // the woods (w): in the old city a park with a path and a fountain; elsewhere
  // a woodland floor, whose trees come after the streams and roads (paintLand)
  const w = layout.woods;
  if (layout.kind === 'city') {
    g.fillStyle = '#b7a98d';
    g.beginPath();
    g.ellipse(w.cx, w.cy, w.rx + 8, w.ry + 8, 0, 0, 7);
    g.fill();
    g.fillStyle = seasonNow
      ? cssColor(mixC(seasonNow.lawn, '#f2f6fa', 0.8 * seasonNow.snow))
      : '#5f9a48';
    g.beginPath();
    g.ellipse(w.cx, w.cy, w.rx, w.ry, 0, 0, 7);
    g.fill();
    g.strokeStyle = '#c9bb9c';
    g.lineWidth = 7;
    g.beginPath();
    g.ellipse(w.cx, w.cy, w.rx * 0.55, w.ry * 0.55, 0, 0, 7);
    g.stroke();
    g.fillStyle = '#d8cdb5';
    g.beginPath();
    g.arc(w.cx, w.cy, 13, 0, 7);
    g.fill();
    g.fillStyle = '#5aa0c8';
    g.beginPath();
    g.arc(w.cx, w.cy, 8, 0, 7);
    g.fill();
    g.restore();
    return;
  }
  paintWoodsFloor(g, tileIndex, w, look, fewDetails);
  g.restore();
}
// Paints one tile's buildings (ui/buildings.js) and what stands on the ground:
// the caretaker's path to the first feeding station, scrap spots (market
// stalls, a doorstep bowl, café tables), single trees, and, unless zoomed out,
// the labels. The shadows of buildings and single trees move, so they are
// drawn every frame instead (drawShadows).
function paintStructures(g, tileIndex, fewDetails) {
  const [originX, originY] = tileOrigin(tileIndex),
    layout = LY[tileIndex];
  g.save();
  g.translate(originX, originY);
  // the caretaker's path to the first feeding station, under the buildings
  const [houseX, houseY] = layout.house,
    caretakers = caretakersBox(layout),
    caretakersFront = caretakers.y + caretakers.h;
  g.strokeStyle = 'rgba(200,180,130,.35)';
  g.lineWidth = 10;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(houseX + 33, caretakersFront + 8);
  g.quadraticCurveTo(
    (houseX + layout.stn[0][0]) / 2,
    caretakersFront + 18,
    layout.stn[0][0],
    layout.stn[0][1],
  );
  g.stroke();
  // the caretaker's house stands last, over a tree that touches it
  const buildings = buildingsOn(layout);
  for (const building of buildings.slice(0, -1)) paintBuilding(g, building, fewDetails);
  // places where scraps turn up in the old city: a striped market stall, a
  // doorstep bowl, or a café table with four chairs
  for (const [x, y, k] of layout.scraps || []) {
    if (k === 'stall') {
      g.fillStyle = 'rgba(0,0,0,.3)';
      g.fillRect(x - 12, y - 7, 26, 17);
      for (let i = 0; i < 5; i++) {
        g.fillStyle = i % 2 ? '#f2eee4' : (x | 0) % 2 ? '#c0392b' : '#2e6da4';
        g.fillRect(x - 13 + i * 5.2, y - 9, 5.2, 16);
      }
      g.strokeStyle = 'rgba(0,0,0,.4)';
      g.lineWidth = 1;
      g.strokeRect(x - 13, y - 9, 26, 16);
    } else if (k === 'bowl') {
      g.fillStyle = 'rgba(0,0,0,.3)';
      g.beginPath();
      g.arc(x + 1.5, y + 2, 6, 0, 7);
      g.fill();
      g.fillStyle = '#e8e2d4';
      g.beginPath();
      g.arc(x, y, 6, 0, 7);
      g.fill();
      g.fillStyle = '#8a5a33';
      g.beginPath();
      g.arc(x, y, 3.6, 0, 7);
      g.fill();
    } else {
      g.fillStyle = '#5a3d2b';
      for (const [dx, dy] of [
        [-9, -6],
        [9, -6],
        [-9, 7],
        [9, 7],
      ]) {
        g.beginPath();
        g.arc(x + dx, y + dy, 3, 0, 7);
        g.fill();
      }
      g.fillStyle = '#efe6d2';
      g.beginPath();
      g.arc(x, y, 7, 0, 7);
      g.fill();
      g.strokeStyle = '#6d5236';
      g.lineWidth = 1.2;
      g.stroke();
    }
  }
  const look = landLook();
  for (const [x, y] of layout.trees) {
    const { u, v } = treeNumbers(x, y);
    drawTree(g, x, y - SINGLE_TREE.up, SINGLE_TREE.size, u, v, treeLook(look, u, v), {
      ownShadow: false, // it moves (drawShadows)
      fewDetails,
    });
  }
  if (!buildings.at(-1).parts) {
    g.fillStyle = '#c9b48d'; // the doormat; a house with a patio has it there
    g.fillRect(houseX + 20, houseY + 42, 26, 8);
  }
  paintBuilding(g, buildings.at(-1), fewDetails);
  // labels, one per kind of place (only the first house and the first cat
  // house are labeled; `labeled` remembers which)
  if (!fewDetails) {
    g.font = '600 15px Inter,system-ui,sans-serif';
    g.fillStyle = 'rgba(255,255,255,.75)';
    g.textAlign = 'center';
    const w = layout.woods;
    g.fillText('Caretaker', houseX, caretakersFront + 28);
    g.fillText(
      layout.kind === 'city'
        ? 'Park'
        : layout.kind === 'ind'
          ? 'Scrub woods'
          : layout.kind === 'suburb'
            ? 'Wooded strip'
            : 'Woods',
      clamp(w.cx, 60, 940),
      clamp(w.cy + w.ry + 18, 20, 640),
    );
    for (const m of layout.meadows) {
      if (m.rect)
        g.fillText(
          layout.kind === 'farm' ? 'Hay meadow' : 'Overgrown lot',
          m.x + m.w / 2,
          m.y + m.h - 12,
        );
      else g.fillText('Meadow', m.cx, clamp(m.cy + m.ry * 0.6, 20, 640));
    }
    for (const q of layout.lots || [])
      g.fillText(q.k === 'square' ? 'Market' : 'Parking', q.x + q.w / 2, q.y + q.h / 2 + 5);
    {
      const cafe = (layout.scraps || []).find(q => q[2] === 'cafe');
      if (cafe) g.fillText('Café', cafe[0], cafe[1] - 14);
      const doorstepBowl = (layout.scraps || []).find(q => q[2] === 'bowl');
      if (doorstepBowl) g.fillText('Doorstep bowl', doorstepBowl[0], doorstepBowl[1] - 11);
    }
    {
      const pasture = (layout.lawns || []).find(q => q.k === 'pasture');
      if (pasture) g.fillText('Pasture', pasture.x + pasture.w / 2, pasture.y + pasture.h / 2 + 5);
    }
    {
      const ditch = STREAMS.find(
        st => st.ditch && tileOf(...st.pts[Math.floor(st.pts.length / 2)]) === tileIndex,
      );
      if (ditch) {
        const p = ditch.pts[Math.floor(ditch.pts.length / 2)];
        g.fillText('Ditch', p[0] - originX, p[1] - originY - 12);
      }
    }
    if (layout.pond)
      g.fillText(
        layout.kind === 'farm'
          ? 'Pond'
          : layout.kind === 'suburb'
            ? 'Retention pond'
            : 'Detention basin',
        layout.pond.cx,
        layout.pond.cy + 5,
      );
    if (layout.crop)
      g.fillText(
        'Grain field',
        layout.crop.x + layout.crop.w / 2,
        layout.crop.y + layout.crop.h / 2 + 5,
      );
    if (layout.piles.length) {
      const p = layout.piles[0];
      g.fillText(layout.kind === 'ind' ? 'Pallets' : 'Brush pile', p[0], p[1] - p[2] - 6);
    }
    {
      const stoneWall = layout.walls.find(w => !w.k || w.k === 'stone');
      if (stoneWall) g.fillText('Stone wall', stoneWall[0][0], stoneWall[0][1] - 12);
    }
    let labeled = false;
    for (const s of layout.sheds) {
      if (s.k === 'house') {
        if (labeled) continue;
        labeled = true;
      }
      if (s.k === 'cathouse') {
        if (labeled === 'c') continue;
        labeled = 'c';
        g.fillText('Cat house', s.x + s.w / 2, s.y + s.h + 15);
        continue;
      }
      g.fillText(
        s.k === 'barn'
          ? 'Barn'
          : s.k === 'wh'
            ? 'Warehouse'
            : s.k === 'house'
              ? 'Neighbors'
              : 'Shed',
        s.x + s.w / 2,
        s.k === 'wh' ? s.y + s.h / 2 - 12 : s.y + s.h + 16,
      );
    }
    if (layout.hedges.length) {
      const m = layout.hedges[0][1];
      g.fillText('Hedgerow', m[0], m[1] - 16);
    }
    g.textAlign = 'left';
  }
  g.restore();
}
// The land changes gradually: it is repainted 64 times a year and whenever
// snow builds or melts, and each new picture fades in over the last one.
// `bg` is the newest picture and `lastBg` the one it is fading in over.
const SHORTEST_FADE_MS = 1500, // also the shortest time between two repaints
  LONGEST_FADE_MS = 13000; // about the time between two repaints at the slowest speed, 0.5x
let lastBg = null,
  fadeStart = 0,
  fadeLength = 0, // ms; 0 when no fade is running
  lastRepaintT = 0,
  lastYearPhase = -1;
// how far the newest picture has faded in, 0 to 1
const fadeShare = now => (fadeLength ? clamp((now - fadeStart) / fadeLength, 0, 1) : 1);
// what the background looks like now: a new repaint is due when this changes
const landKey = yp =>
  Math.floor(yp * 64) +
  '|' +
  Math.round((S.snow || 0) * 8) +
  '|' +
  climName() +
  '|' +
  !!S.harvested;
function noteRepaint(now) {
  lastYearPhase = yearPhase();
  S._lk = landKey(lastYearPhase);
  lastRepaintT = now;
}
export function seasonRepaint() {
  if (!S || busy) return;
  const yearShare = yearPhase();
  if (yearShare < 0) return;
  if (landKey(yearShare) !== S._lk && performance.now() - lastRepaintT > SHORTEST_FADE_MS)
    fadeToNewBg();
}
// Repaints the background and fades to it from what is on the map now. The
// fade lasts as long as the last wait between repaints, so that at a steady
// speed one fade ends about when the next begins and the land never stands
// still or jumps. After a skip or at top speed it is short, to catch up.
function fadeToNewBg() {
  if (!S) return;
  if (!bg || bg.width !== map.width || bg.height !== map.height) return paintBg();
  const now = performance.now(),
    share = fadeShare(now),
    shown = bg;
  let spare = lastBg;
  if (share < 1) {
    // still fading: keep the mixture on the map now as the picture to fade from
    const g = lastBg.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = share;
    g.drawImage(shown, 0, 0);
    g.globalAlpha = 1;
    spare = shown;
  } else lastBg = shown;
  const phaseMoved = (((yearPhase() - lastYearPhase) % 1) + 1) % 1;
  fadeLength =
    phaseMoved > 2 / 64
      ? SHORTEST_FADE_MS
      : clamp(now - lastRepaintT, SHORTEST_FADE_MS, LONGEST_FADE_MS);
  setBg(paintLand(spare));
  fadeStart = performance.now();
  noteRepaint(now);
}
// the whole background, painted on the canvas given or on a new one
function paintLand(canvas) {
  forgetShadows(); // the trees' leaves may have changed
  canvas = canvas || document.createElement('canvas');
  canvas.width = map.width; // also clears it
  canvas.height = map.height;
  const g = canvas.getContext('2d');
  g.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
  const fewDetails = scale < 0.45;
  for (let tileIndex = 0; tileIndex < K * K; tileIndex++) paintGround(g, tileIndex, fewDetails);
  const look = landLook();
  STREAMS.forEach((stream, i) => paintStream(g, stream, i, look, fewDetails));
  if (P.road) paintLandRoads(g, look, fewDetails);
  for (let tileIndex = 0; tileIndex < K * K; tileIndex++)
    paintWoodsTrees(g, tileIndex, look, fewDetails);
  for (let tileIndex = 0; tileIndex < K * K; tileIndex++) paintStructures(g, tileIndex, fewDetails);
  return canvas;
}
// repaints at once, without a fade: for a new map or a new size
export function paintBg() {
  if (!S) return;
  setBg(paintLand(null));
  lastBg = null;
  fadeLength = 0;
  noteRepaint(performance.now());
}
// draws the background on the map, partway through a fade if one is running
export function drawBg(g) {
  const share = fadeShare(performance.now());
  if (share < 1) {
    g.drawImage(lastBg, 0, 0);
    g.globalAlpha = share;
  }
  g.drawImage(bg, 0, 0);
  g.globalAlpha = 1;
}
// Sizes the map canvas to its box (height 0.65 of its width), at up to
// twice the pixels on a sharp screen (1 in Low power), and repaints.
export function resize() {
  setDpr(eco ? 1 : Math.min(2, window.devicePixelRatio || 1));
  const width = map.clientWidth || 800;
  map.width = Math.round(width * dpr);
  map.height = Math.round(width * 0.65 * dpr);
  setScale(width / W);
  paintBg();
}
// the simulation asks for a resize after reset() and a repaint after the
// harvest through these hooks (src/sim/view-hooks.js)
view.resize = resize;
view.paintBg = fadeToNewBg;
