//# Drawing, part 2: painting the ground, streams, roads, and buildings into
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
import { LY, ROADS, STREAMS, W, K } from '../sim/map/tiles.js';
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
  drawTree,
} from './looks.js';

// Paints one tile's ground: the base (paving in the old city, grass with
// speckles elsewhere), lawns and pastures, driveways, lots and squares,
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
    seasonNow = seasonLook();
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
  } else {
    const grassGradient = g.createLinearGradient(0, 0, 0, TH);
    grassGradient.addColorStop(0, seasonNow ? cssColor(seasonNow.g0) : '#3f6a37');
    grassGradient.addColorStop(1, seasonNow ? cssColor(seasonNow.g1) : '#35592f');
    g.fillStyle = grassGradient;
    g.fillRect(0, 0, TW, TH);
    const speckleLight = seasonNow
        ? cssColor(seasonNow.sand ? '#6f7a45' : seasonNow.sp1, 0.35)
        : 'rgba(80,120,60,.35)',
      speckleDark = seasonNow
        ? cssColor(seasonNow.sand ? '#8a7a5a' : seasonNow.sp2, 0.35)
        : 'rgba(30,55,28,.35)';
    for (let i = 0, n = fewDetails ? 220 : 900; i < n; i++) {
      g.fillStyle = random() < 0.5 ? speckleLight : speckleDark;
      g.beginPath();
      g.ellipse(
        random() * TW,
        random() * TH,
        2 + random() * 9,
        1 + random() * 4,
        random() * 3,
        0,
        7,
      );
      g.fill();
    }
  }
  // lawns (light stripes, as if mowed) and pastures (dotted with tussocks)
  for (const q of layout.lawns || []) {
    if (q.k === 'pasture') {
      g.fillStyle = seasonNow ? cssColor(seasonNow.pasture) : '#4a7a3a';
      g.fillRect(q.x, q.y, q.w, q.h);
      g.strokeStyle = 'rgba(0,0,0,.08)';
      g.lineWidth = 1;
      for (let i = 0; i < (q.w * q.h) / 2500; i++) {
        const x = q.x + random() * q.w,
          y = q.y + random() * q.h;
        g.beginPath();
        g.arc(x, y, 2, 0, 7);
        g.stroke();
      }
    } else {
      g.fillStyle = seasonNow ? cssColor(seasonNow.lawn) : '#5f9a48';
      g.fillRect(q.x, q.y, q.w, q.h);
      g.fillStyle = 'rgba(255,255,255,.05)';
      const horizontal = q.w > q.h;
      for (let k = 0; k < (horizontal ? q.h : q.w); k += 16)
        if ((k / 16) % 2 < 1)
          horizontal ? g.fillRect(q.x, q.y + k, q.w, 8) : g.fillRect(q.x + k, q.y, 8, q.h);
    }
  }
  // driveways: gravel on farms, asphalt elsewhere
  for (const d of layout.drives || []) {
    g.lineCap = 'round';
    g.strokeStyle = layout.kind === 'farm' ? '#a59a7c' : '#5d6064';
    g.lineWidth = layout.kind === 'farm' ? 11 : 14;
    g.beginPath();
    g.moveTo(...d[0]);
    g.lineTo(...d[1]);
    g.stroke();
  }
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
  for (const [meadowIndex, meadow] of layout.meadows.entries()) {
    // Each meadow's flowers have a random sequence of their own: their number
    // changes through the year, and sharing r would move every hedge leaf and
    // tree drawn after them.
    const flowerRandom = mulberry(tileIndex * 31 + P.seed * 7 + 1009 * (meadowIndex + 1));
    g.fillStyle = seasonNow ? cssColor(seasonNow.meadow) : '#5a8a3e';
    g.beginPath();
    if (meadow.rect) g.rect(meadow.x, meadow.y, meadow.w, meadow.h);
    else g.ellipse(meadow.cx, meadow.cy, meadow.rx, meadow.ry, 0, 0, 7);
    g.fill();
    g.save();
    g.clip();
    g.globalAlpha = 0.55;
    const x0 = meadow.rect ? meadow.x : meadow.cx - meadow.rx,
      y0 = meadow.rect ? meadow.y : meadow.cy - meadow.ry,
      w = meadow.rect ? meadow.w : 2 * meadow.rx,
      h = meadow.rect ? meadow.h : 2 * meadow.ry;
    for (
      let i = 0,
        n = Math.round(
          (fewDetails ? 60 : Math.round((w * h) / 300)) * (seasonNow ? seasonNow.flw : 1),
        );
      i < n;
      i++
    ) {
      g.fillStyle = ['#f3e9a0', '#ffffff', '#d9a7e6', '#7fae58'][Math.floor(flowerRandom() * 4)];
      g.beginPath();
      g.arc(x0 + flowerRandom() * w, y0 + flowerRandom() * h, 1 + flowerRandom() * 1.6, 0, 7);
      g.fill();
    }
    g.restore();
  }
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
  // the pond: a muddy rim, water shaded deeper toward one side, a glint, and
  // 14 reeds around the edge
  if (layout.pond) {
    const p = layout.pond;
    g.fillStyle = '#5c6b3a';
    g.beginPath();
    g.ellipse(p.cx, p.cy, p.rx + 7, p.ry + 7, 0, 0, 7);
    g.fill();
    const pondGradient = g.createRadialGradient(
      p.cx - p.rx * 0.3,
      p.cy - p.ry * 0.3,
      4,
      p.cx,
      p.cy,
      Math.max(p.rx, p.ry),
    );
    pondGradient.addColorStop(0, '#5fa3c7');
    pondGradient.addColorStop(1, '#2d5f86');
    g.fillStyle = pondGradient;
    g.beginPath();
    g.ellipse(p.cx, p.cy, p.rx, p.ry, 0, 0, 7);
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,.35)';
    g.lineWidth = 2;
    g.beginPath();
    g.ellipse(p.cx - p.rx * 0.2, p.cy - p.ry * 0.25, p.rx * 0.4, p.ry * 0.18, 0, 3.6, 5.6);
    g.stroke();
    g.strokeStyle = '#7d8a45';
    g.lineWidth = 2;
    for (let i = 0; i < 14; i++) {
      const a = random() * 6.28,
        x = p.cx + Math.cos(a) * (p.rx + 3),
        y = p.cy + Math.sin(a) * (p.ry + 3);
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (random() - 0.5) * 4, y - 8 - random() * 6);
      g.stroke();
    }
  }
  // the crop field: rows every 11 px, colored by the season or as stubble
  // after the harvest
  if (layout.crop) {
    const c = layout.crop,
      harvested = S && S.harvested,
      cropColor = seasonNow ? mixC(seasonNow.crop, '#f2f6fa', 0.85 * seasonNow.snow) : null;
    g.fillStyle = cropColor ? cssColor(cropColor) : harvested ? '#a39a74' : '#b9a24f';
    g.fillRect(c.x, c.y, c.w, c.h);
    g.strokeStyle = cropColor
      ? cssColor(mixC(cropColor, [0, 0, 0], 0.22))
      : harvested
        ? '#8a8263'
        : '#8f7b33';
    g.lineWidth = 3;
    g.beginPath();
    if (c.ang) {
      for (let x = c.x + 6; x < c.x + c.w; x += 11) {
        g.moveTo(x, c.y + 3);
        g.lineTo(x, c.y + c.h - 3);
      }
    } else {
      for (let y = c.y + 6; y < c.y + c.h; y += 11) {
        g.moveTo(c.x + 3, y);
        g.lineTo(c.x + c.w - 3, y);
      }
    }
    g.stroke();
    g.strokeStyle = 'rgba(0,0,0,.25)';
    g.lineWidth = 2;
    g.strokeRect(c.x, c.y, c.w, c.h);
  }
  // fences (wooden or chain-link, with posts) and stone walls (stones every 7 px)
  for (const h of layout.walls) {
    if (h.k === 'fence' || h.k === 'chain') {
      const chainLink = h.k === 'chain';
      g.lineCap = 'butt';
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
  // a woodland floor with 70 trees placed at random inside the ellipse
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
  g.fillStyle = seasonNow ? cssColor(seasonNow.floor) : '#1f3a24';
  g.beginPath();
  g.ellipse(w.cx, w.cy, w.rx, w.ry, 0, 0, 7);
  g.fill();
  for (let i = 0; i < 70; i++) {
    const a = random() * 6.28,
      q = Math.sqrt(random()) * 0.95,
      x = w.cx + Math.cos(a) * w.rx * q,
      y = w.cy + Math.sin(a) * w.ry * q,
      s = 14 + random() * 18,
      u = random(),
      v = random();
    drawTree(g, x, y, s, u, v, treeLook(seasonNow, u, v), seasonNow && v < seasonNow.L.ever);
  }
  g.restore();
}
// Streams with their footbridges (planks across the water, turned to the
// stream's direction), and drainage ditches with crossing points.
function paintStreams(g) {
  for (const stream of STREAMS)
    (() => {
      const strokeAlong = (w, col) => {
        g.strokeStyle = col;
        g.lineWidth = w;
        g.lineCap = 'round';
        g.lineJoin = 'round';
        g.beginPath();
        stream.pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
        g.stroke();
      };
      if (stream.ditch) {
        strokeAlong(15, '#5c6b3a');
        strokeAlong(8, '#3d6b78');
        g.fillStyle = '#5c6b3a';
        for (const b of stream.br) {
          g.beginPath();
          g.arc(b[0], b[1], 7, 0, 7);
          g.fill();
        }
        return;
      }
      strokeAlong(22, '#5c6b3a');
      strokeAlong(15, '#336f93');
      strokeAlong(5, 'rgba(140,200,230,.45)');
      for (let j = 0; j < stream.br.length; j++) {
        const p = stream.br[j],
          k = stream.pts.findIndex(q => q === p),
          q = stream.pts[Math.max(0, k - 1)],
          a = Math.atan2(p[1] - q[1], p[0] - q[0]) + Math.PI / 2;
        g.save();
        g.translate(p[0], p[1]);
        g.rotate(a);
        g.fillStyle = 'rgba(0,0,0,.3)';
        g.fillRect(-15, -6, 32, 15);
        g.fillStyle = '#9b7b55';
        g.fillRect(-17, -8, 34, 16);
        g.strokeStyle = '#6d5236';
        g.lineWidth = 1.5;
        for (let i = -13; i < 17; i += 6) {
          g.beginPath();
          g.moveTo(i, -8);
          g.lineTo(i, 8);
          g.stroke();
        }
        g.restore();
      }
    })();
}
// Roads, in order from the smallest (lanes) to main roads, so bigger roads
// are painted over smaller ones where they meet: first every road's shadow
// and edge, then every road's surface, then a dashed yellow center line on
// main roads. Cul-de-sacs (r.cds) get round ends.
function paintRoads(g) {
  const line = (points, w, color, dash) => {
    g.strokeStyle = color;
    g.lineWidth = w;
    g.setLineDash(dash || []);
    g.lineCap = 'butt';
    g.lineJoin = 'round';
    g.beginPath();
    points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.stroke();
  };
  const ROAD_DRAW_ORDER = { lane: 0, alley: 1, street: 2, access: 3, main: 4 },
    roadsInOrder = [...ROADS].sort(
      (a, b) => (ROAD_DRAW_ORDER[a.k] ?? 4) - (ROAD_DRAW_ORDER[b.k] ?? 4),
    );
  const bulb = (r, rad, color) => {
    g.fillStyle = color;
    for (const p of r.cds || []) {
      g.beginPath();
      g.arc(p[0], p[1], rad, 0, 7);
      g.fill();
    }
  };
  for (const r of roadsInOrder) {
    const w = r.w || RW;
    line(r.pts, w + 8, 'rgba(0,0,0,.25)');
    bulb(r, w * 0.9 + 4, 'rgba(0,0,0,.25)');
    const edgeColor = r.k === 'lane' ? '#7d7462' : r.k === 'alley' ? '#6a645a' : '#4a4f54';
    line(r.pts, w + 4, edgeColor);
    bulb(r, w * 0.9 + 2, edgeColor);
  }
  for (const r of roadsInOrder) {
    const w = r.w || RW,
      c =
        r.k === 'lane'
          ? '#a69b80'
          : r.k === 'alley'
            ? '#7d776c'
            : r.k === 'street'
              ? '#3a3e42'
              : '#2e3236';
    line(r.pts, w - 2, c);
    bulb(r, w * 0.9 - 1, c);
  }
  for (const r of roadsInOrder) if (!r.k || r.k === 'main') line(r.pts, 3, '#e8d36a', [24, 22]);
  g.setLineDash([]);
}
// Paints one tile's buildings and what stands on the ground: city blocks,
// scrap spots (market stalls, a doorstep bowl, café tables), sheds, barns,
// warehouses, houses and the cat house, single trees, the caretaker's house
// with its path to the first feeding station, and, unless zoomed out, the
// labels.
function paintStructures(g, tileIndex, fewDetails) {
  const [originX, originY] = tileOrigin(tileIndex),
    layout = LY[tileIndex];
  g.save();
  g.translate(originX, originY);
  // old-city blocks: q.c picks one of six palettes; the first three are
  // pitched roofs (two halves, the ridge along the long side), the others
  // flat roofs with a parapet and a vent
  for (const q of layout.blocks || []) {
    const palette = [
      ['#b5583a', '#c56a45', '#7d3a26'],
      ['#a64e34', '#bd6244', '#6e3322'],
      ['#c27a52', '#d38b63', '#7f4b31'],
      ['#cfc5b0', '#ddd4c1', '#8f8774'],
      ['#b9ae98', '#c8bea9', '#7c7363'],
      ['#9c8f80', '#ada192', '#6a6055'],
    ][q.c];
    g.fillStyle = 'rgba(0,0,0,.32)';
    g.fillRect(q.x + 5, q.y + 6, q.w, q.h);
    g.fillStyle = palette[0];
    g.fillRect(q.x, q.y, q.w, q.h);
    const horizontal = q.w >= q.h;
    if (q.c < 3) {
      g.fillStyle = palette[1];
      horizontal ? g.fillRect(q.x, q.y, q.w, q.h / 2) : g.fillRect(q.x, q.y, q.w / 2, q.h);
      g.strokeStyle = palette[2];
      g.lineWidth = 1.3;
      g.strokeRect(q.x, q.y, q.w, q.h);
      g.beginPath();
      if (horizontal) {
        g.moveTo(q.x, q.y + q.h / 2);
        g.lineTo(q.x + q.w, q.y + q.h / 2);
      } else {
        g.moveTo(q.x + q.w / 2, q.y);
        g.lineTo(q.x + q.w / 2, q.y + q.h);
      }
      g.stroke();
    } else {
      g.strokeStyle = palette[2];
      g.lineWidth = 1.5;
      g.strokeRect(q.x + 3, q.y + 3, q.w - 6, q.h - 6);
      g.fillStyle = palette[2];
      g.fillRect(q.x + q.w * 0.3, q.y + q.h * 0.3, 8, 8);
    }
  }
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
  // buildings from above: the cat house (with its door), warehouses (flat
  // metal roofs with skylights), and pitched roofs for barns (with a white
  // trim), houses (one of five roof colors) and sheds
  for (const s of layout.sheds) {
    g.fillStyle = 'rgba(0,0,0,.3)';
    g.fillRect(s.x + 5, s.y + 6, s.w, s.h);
    if (s.k === 'cathouse') {
      g.fillStyle = '#a27d52';
      g.fillRect(s.x, s.y, s.w, s.h);
      g.fillStyle = '#7a4a2c';
      g.fillRect(s.x, s.y, s.w, s.h * 0.45);
      g.fillStyle = '#2a1d14';
      g.beginPath();
      g.arc(s.x + s.w / 2, s.y + s.h * 0.72, 3.5, 0, 7);
      g.fill();
      continue;
    }
    if (s.k === 'wh') {
      g.fillStyle = '#b4b8bc';
      g.fillRect(s.x, s.y, s.w, s.h);
      g.strokeStyle = '#7f8489';
      g.lineWidth = 2;
      g.strokeRect(s.x, s.y, s.w, s.h);
      g.fillStyle = '#8d9297';
      for (let i = 0; i < 3; i++)
        g.fillRect(s.x + s.w * (0.2 + 0.3 * i) - 7, s.y + s.h * 0.45 - 6, 14, 12);
      g.strokeStyle = 'rgba(0,0,0,.12)';
      g.lineWidth = 1;
      g.beginPath();
      if (s.w > s.h)
        for (let x = s.x + 20; x < s.x + s.w; x += 20) {
          g.moveTo(x, s.y);
          g.lineTo(x, s.y + s.h);
        }
      else
        for (let y = s.y + 20; y < s.y + s.h; y += 20) {
          g.moveTo(s.x, y);
          g.lineTo(s.x + s.w, y);
        }
      g.stroke();
      continue;
    }
    const roof =
      s.k === 'barn'
        ? ['#8e2f25', '#a8392d', '#5e1d17']
        : s.k === 'house'
          ? [
              ['#5b6a7a', '#6f7f90', '#3d4855'],
              ['#7a5d48', '#8f6d55', '#4d3a2c'],
              ['#4f5a4a', '#636f5d', '#333b30'],
              ['#6d6a66', '#84807b', '#47443f'],
              ['#7b4b45', '#925a52', '#4f2f2b'],
            ][s.col || 0]
          : ['#7a6a55', '#958368', '#4d4232'];
    const horizontal = s.w >= s.h;
    g.fillStyle = roof[0];
    g.fillRect(s.x, s.y, s.w, s.h);
    g.fillStyle = roof[1];
    horizontal ? g.fillRect(s.x, s.y, s.w, s.h / 2) : g.fillRect(s.x, s.y, s.w / 2, s.h);
    g.strokeStyle = roof[2];
    g.lineWidth = 1.5;
    g.strokeRect(s.x, s.y, s.w, s.h);
    g.beginPath();
    if (horizontal) {
      g.moveTo(s.x, s.y + s.h / 2);
      g.lineTo(s.x + s.w, s.y + s.h / 2);
    } else {
      g.moveTo(s.x + s.w / 2, s.y);
      g.lineTo(s.x + s.w / 2, s.y + s.h);
    }
    g.stroke();
    if (s.k === 'barn') {
      g.strokeStyle = 'rgba(255,255,255,.55)';
      g.lineWidth = 2;
      g.strokeRect(s.x + 2, s.y + 2, s.w - 4, s.h - 4);
    }
  }
  {
    const seasonNow = seasonLook();
    for (const [x, y] of layout.trees) {
      if (!seasonNow) {
        g.fillStyle = 'rgba(0,0,0,.28)';
        g.beginPath();
        g.arc(x + 6, y + 7, 17, 0, 7);
        g.fill();
        g.fillStyle = '#2f6234';
        g.beginPath();
        g.arc(x, y, 17, 0, 7);
        g.fill();
        g.fillStyle = 'rgba(140,190,110,.35)';
        g.beginPath();
        g.arc(x - 5, y - 5, 8, 0, 7);
        g.fill();
        continue;
      }
      // each tree's two random numbers come from its position (a common hash),
      // so it keeps its look and timing from one repaint to the next
      const treeU = Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1,
        treeV = Math.abs(Math.sin(x * 39.3468 + y * 11.135) * 24634.6345) % 1;
      drawTree(
        g,
        x,
        y,
        17,
        treeU,
        treeV,
        treeLook(seasonNow, treeU, treeV),
        treeV < seasonNow.L.ever,
      );
    }
  }
  // the caretaker's house, colored by landscape, with a path to the first
  // feeding station and a doormat
  const [houseX, houseY] = layout.house;
  g.strokeStyle = 'rgba(200,180,130,.35)';
  g.lineWidth = 10;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(houseX + 33, houseY + 50);
  g.quadraticCurveTo(
    (houseX + layout.stn[0][0]) / 2,
    houseY + 60,
    layout.stn[0][0],
    layout.stn[0][1],
  );
  g.stroke();
  g.fillStyle = 'rgba(0,0,0,.3)';
  g.fillRect(houseX - 62, houseY - 34, 136, 88);
  const houseColors =
    layout.kind === 'city'
      ? ['#d6c7a6', '#e2d5b8', '#8f8166']
      : layout.kind === 'ind'
        ? ['#9ba2a8', '#9ba2a8', '#6a7177']
        : layout.kind === 'suburb'
          ? ['#4f6378', '#627890', '#33414f']
          : ['#8a4b3a', '#a65a44', '#5e3126'];
  g.fillStyle = houseColors[0];
  g.fillRect(houseX - 70, houseY - 44, 140, 86);
  g.fillStyle = houseColors[1];
  g.fillRect(houseX - 70, houseY - 44, 140, 43);
  g.strokeStyle = houseColors[2];
  g.lineWidth = 2;
  if (layout.kind === 'ind' || layout.kind === 'city') {
    g.strokeRect(houseX - 70, houseY - 44, 140, 86);
    g.fillStyle = '#7c838a';
    g.fillRect(houseX - 30, houseY - 20, 22, 16);
    g.fillRect(houseX + 14, houseY - 8, 18, 14);
  } else {
    g.beginPath();
    g.moveTo(houseX - 70, houseY - 1);
    g.lineTo(houseX + 70, houseY - 1);
    g.stroke();
  }
  g.fillStyle = '#c9b48d';
  g.fillRect(houseX + 20, houseY + 42, 26, 10);
  // labels, one per kind of place (only the first house and the first cat
  // house are labeled; `labeled` remembers which)
  if (!fewDetails) {
    g.font = '600 15px Inter,system-ui,sans-serif';
    g.fillStyle = 'rgba(255,255,255,.75)';
    g.textAlign = 'center';
    const w = layout.woods;
    g.fillText('Caretaker', houseX, houseY + 70);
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
  canvas = canvas || document.createElement('canvas');
  canvas.width = map.width; // also clears it
  canvas.height = map.height;
  const g = canvas.getContext('2d');
  g.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
  const fewDetails = scale < 0.45;
  for (let tileIndex = 0; tileIndex < K * K; tileIndex++) paintGround(g, tileIndex, fewDetails);
  paintStreams(g);
  if (P.road) paintRoads(g);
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
