//# Drawing, part 8: markers, overlays, speech bubbles, fight clouds,
//# and draw().
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

import { TY, DAY, P, clamp, SPEEDS } from '../sim/constants.js';
import { view } from '../sim/view-hooks.js';
import { SEL, S, floodBg, spdIx, busy, setFloodBg } from '../sim/shared-state.js';
import { MRES } from '../sim/map/terrain.js';
import { LY, WM, FM, MW, MH, W, H, K } from '../sim/map/tiles.js';
import { tileOrigin, inMeadow, inWoods } from '../sim/routing.js';
import {
  seas,
  nightStart,
  night,
  seasonValue,
  inCrop,
  inPile,
  inHedge,
  inShed,
} from '../sim/weather.js';
import { woodsCoverNow } from '../sim/season-looks.js';
import { WILD } from '../sim/wildlife.js';
import { ADULT, litterOf } from '../sim/disease-and-life-cycle.js';
import { bowlsInUse } from '../sim/caretaker-lives.js';
import { complaintThreshold, annoyanceTotal } from '../sim/people.js';
import {
  overlayGrids,
  ovMode,
  ovCause,
  overlayCanvas,
  overlayStamp,
  OVERLAY_CELL,
  setOverlayCanvas,
  setOverlayStamp,
} from '../sim/overlays-and-records.js';
import { map, mapContext, bg, scale, dpr } from './looks.js';
import { drawBg } from './paint.js';
import {
  darknessNow,
  drawBowl,
  drawShadows,
  drawWaterDish,
  drawWindowLight,
  roofLift,
} from './buildings.js';
import { catView, drawCat } from './cat-looks.js';
import {
  drawLargeAnimal,
  drawLastSeen,
  drawSmallAnimal,
  drawSwoop,
  watchSmallAnimals,
} from './animal-looks.js';

// plain dots of one color for a list of things, as on a zoomed-out map
function drawDots(g, list, color, radius) {
  g.fillStyle = color;
  g.beginPath();
  for (const thing of list) {
    g.moveTo(thing.x + radius, thing.y);
    g.arc(thing.x, thing.y, radius, 0, 7);
  }
  g.fill();
}
// A mouse a person could not see: in a brush pile, or sitting in its nest.
// It is not drawn and cannot be clicked.
export const mouseOutOfSight = mouse => mouse.hid || (mouse.nest && !mouse.run);
// how much tall meadow grass hides, 0 to 1: less in autumn and nothing in
// winter, as for the cats (stillPreyRange in sim/cats.js)
const meadowCover = () => seasonValue([0.85, 1, 0.45, 0], 0.85);
// How solid to draw animals, 1 in the open. These numbers are choices by eye:
// small animals go down to 0.35 in full cover, cats and other large ones to
// 0.55, so that they can still be followed.
const SMALL_FADE = 0.65,
  LARGE_FADE = 0.45;
// A mouse: faint in cover, solid in the open or while running. A cut field
// hides nothing, and woods hide less with the leaves down.
// mouse.z is its habitat: 0 meadow, 1 woods or cover, 2 open, 3 crop.
function mouseOpacity(mouse) {
  if (mouse.run) return 1;
  const cover =
    mouse.z === 0
      ? meadowCover()
      : mouse.z === 1
        ? mouse.hedge
          ? 1
          : woodsCoverNow()
        : mouse.z === 3 && !S.harvested
          ? 1
          : 0;
  return 1 - SMALL_FADE * cover;
}
// how much the cover at a spot hides an animal, 0 to 1; grass and grain hide
// a large one half as well
function coverAt(x, y, large) {
  if (inPile(x, y) || inHedge(x, y) || inShed(x, y)) return 1;
  if (inWoods(x, y)) return woodsCoverNow();
  const growth = inMeadow(x, y) ? meadowCover() : inCrop(x, y) && !S.harvested ? 1 : 0;
  return large ? growth / 2 : growth;
}
// rats, rabbits, and birds, solid while running
const smallOpacity = animal =>
  animal.run ? 1 : 1 - SMALL_FADE * coverAt(animal.x, animal.y, false);
// coyotes, dogs, foxes, raccoons, opossums, and skunks
const largeOpacity = animal => 1 - LARGE_FADE * coverAt(animal.x, animal.y, true);
// cats: a followed cat, the selected one, and one up on a perch stay solid
const catOpacity = cat => (cat.mc || cat === SEL || cat.perchOn ? 1 : largeOpacity(cat));
// dots as in drawDots, each as solid as opacityOf says; animals of the same
// opacity are drawn together
function drawFadedDots(g, list, color, radius, opacityOf) {
  const byOpacity = new Map();
  for (const animal of list) {
    const opacity = opacityOf(animal);
    if (!byOpacity.has(opacity)) byOpacity.set(opacity, []);
    byOpacity.get(opacity).push(animal);
  }
  for (const [opacity, animals] of byOpacity) {
    g.globalAlpha = opacity;
    drawDots(g, animals, color, radius);
  }
  g.globalAlpha = 1;
}
// the color of each cause of death on the deaths overlay (its key, under
// the map, uses the same colors)
export const DEATH_COLORS = {
  Starved: '#d9a441',
  Dehydration: '#6ec1f0',
  'Hit by car': '#ff5d5d',
  Coyote: '#b07cff',
  'Taken by a fox': '#ff9f1c',
  'Taken by a hawk or owl': '#c9a0ff',
  'Killed by a dog': '#e07b39',
  'Killed by a raccoon': '#a0a0a0',
  'Killed by a tom': '#ff7eb6',
  'Killed by a rat': '#8a6f66',
  'Fight injury': '#ff8f6b',
  Disease: '#7fd1a3',
  'Cat flu': '#9be3c6',
  FeLV: '#e5483b',
  'Old age': '#dddddd',
};
// The overlay over a darkened map. Eating, sleeping, and time by type are
// grids of OVERLAY_CELL px squares, counted in overlays-and-records.js;
// they are rebuilt into a small image every 60 ticks (about once a second
// at 1x) and stretched over the map. Brightness is the square root of the
// count over the largest count, so quiet places still show. Time by type
// colors each square by the type seen there most, paler where types mix
// (purity: that type's share of the square's count).
function drawOverlay(g, zoomedOut, markerSize) {
  if (
    ovMode !== 'death' &&
    (!overlayCanvas || S.tick - overlayStamp >= 60 || overlayStamp < 0 || overlayStamp > S.tick)
  ) {
    setOverlayStamp(S.tick);
    if (!overlayCanvas) setOverlayCanvas(document.createElement('canvas'));
    overlayCanvas.width = overlayGrids.w;
    overlayCanvas.height = overlayGrids.h;
    const overlayContext = overlayCanvas.getContext('2d'),
      image = overlayContext.createImageData(overlayGrids.w, overlayGrids.h),
      pixels = image.data,
      cellCount = overlayGrids.w * overlayGrids.h;
    if (ovMode === 'home') {
      let most = 0;
      const totals = new Float32Array(cellCount);
      for (let i = 0; i < cellCount; i++) {
        let total = 0;
        for (const grid of overlayGrids.home) total += grid[i];
        totals[i] = total;
        if (total > most) most = total;
      }
      const typeColors = TY.map(t => [1, 3, 5].map(k => parseInt(t.col.slice(k, k + 2), 16)));
      for (let i = 0; i < cellCount; i++) {
        if (!totals[i]) continue;
        let topType = 0,
          topCount = -1;
        overlayGrids.home.forEach((grid, t) => {
          if (grid[i] > topCount) {
            topCount = grid[i];
            topType = t;
          }
        });
        const brightness = Math.sqrt(totals[i] / most),
          purity = topCount / totals[i];
        pixels[i * 4] = typeColors[topType][0];
        pixels[i * 4 + 1] = typeColors[topType][1];
        pixels[i * 4 + 2] = typeColors[topType][2];
        pixels[i * 4 + 3] =
          brightness < 0.03
            ? 0
            : Math.round(255 * Math.min(1, 0.2 + 1.1 * brightness) * (0.5 + 0.5 * purity));
      }
    } else {
      const grid = ovMode === 'eat' ? overlayGrids.eat : overlayGrids.sleep,
        color = ovMode === 'eat' ? [255, 170, 40] : [120, 150, 255];
      let most = 0;
      for (let i = 0; i < cellCount; i++) if (grid[i] > most) most = grid[i];
      for (let i = 0; i < cellCount; i++) {
        if (!grid[i]) continue;
        const brightness = Math.sqrt(grid[i] / most);
        pixels[i * 4] = color[0];
        pixels[i * 4 + 1] = color[1] + Math.round(60 * brightness);
        pixels[i * 4 + 2] = color[2];
        pixels[i * 4 + 3] =
          brightness < 0.03 ? 0 : Math.round(255 * Math.min(1, 0.15 + 1.1 * brightness));
      }
    }
    overlayContext.putImageData(image, 0, 0);
  }
  // deaths: one cross (x) per death in the cause's color, drawn over a dark outline; smaller crosses for kittens
  if (ovMode === 'death') {
    g.fillStyle = 'rgba(0,0,0,.5)';
    g.fillRect(0, 0, W, H);
    g.lineCap = 'round';
    const cross = (x, y, r) => {
      g.beginPath();
      g.moveTo(x - r, y - r);
      g.lineTo(x + r, y + r);
      g.moveTo(x - r, y + r);
      g.lineTo(x + r, y - r);
      g.stroke();
    };
    for (const death of overlayGrids.deaths) {
      if (ovCause && death.cause !== ovCause) continue;
      const r = markerSize(death.kit ? 3 : 4.5);
      g.strokeStyle = 'rgba(0,0,0,.75)';
      g.lineWidth = markerSize(death.kit ? 3.4 : 4.4);
      cross(death.x, death.y, r);
      g.strokeStyle = DEATH_COLORS[death.cause] || '#ffffff';
      g.lineWidth = markerSize(death.kit ? 1.6 : 2.2);
      cross(death.x, death.y, r);
    }
    g.lineCap = 'butt';
    return;
  }
  g.save();
  g.fillStyle = 'rgba(0,0,0,.5)';
  g.fillRect(0, 0, W, H);
  g.imageSmoothingEnabled = true;
  g.globalAlpha = 0.85;
  g.drawImage(overlayCanvas, 0, 0, overlayGrids.w * OVERLAY_CELL, overlayGrids.h * OVERLAY_CELL);
  g.restore();
}
// ---------- cat calls: small speech bubbles for the moments worth hearing ----------
// shown for about a second of real time; followed cats always get theirs, others only a few at once, and none at 8x/20x or zoomed far out
const CALL_STYLES = {
  hiss: ['hss!', '#ff6b5b'],
  yowl: ['yowl', '#ff9f1c'],
  mew: ['mew', '#f6a6c8'],
  trill: ['brrt', '#7fd1a3'],
  meow: ['meow', '#ffd84d'],
  purr: ['prr', '#cdbbff'],
};
let shownCalls = [];
// Shows a speech bubble over a cat (kind: a key of CALL_STYLES); the sim
// calls this through view.say. A cat says nothing more for 2.5 s.
export function say(cat, kind) {
  if (!P.voc || busy || cat.dead) return;
  const now = performance.now();
  if (cat.vocT && now - cat.vocT < 2500) return;
  if (
    !cat.mc &&
    (SPEEDS[spdIx] > 3 ||
      shownCalls.filter(call => !call.c.mc && now - call.t < 1200).length >= 8 ||
      shownCalls.some(
        call =>
          now - call.t < 1200 && Math.abs(call.c.x - cat.x) < 45 && Math.abs(call.c.y - cat.y) < 30,
      ))
  )
    return;
  cat.vocT = now;
  shownCalls.push({ c: cat, kind, t: now });
  if (shownCalls.length > 40) shownCalls = shownCalls.slice(-40);
}
// ---------- fight clouds: a cartoon scuffle of dust, flying paws, and stars where a real fight breaks out ----------
let scuffles = [];
// Starts a fight cloud at the middle of the cats fighting, unless one is
// already there; the sim calls this through view.scuffle. At most 6 at
// once, each lasting 1.5 s. Its spin uses Math.random, which is allowed
// here because it is only for looks.
export function scuffle(cats) {
  if (!P.dust || busy || cats.length < 2) return;
  const now = performance.now();
  let x = 0,
    y = 0;
  for (const c of cats) {
    x += c.x;
    y += c.y;
  }
  x /= cats.length;
  y /= cats.length;
  if (scuffles.some(f => now - f.t < 1400 && Math.hypot(f.x - x, f.y - y) < 30)) return;
  if (scuffles.length >= 6) scuffles.shift();
  scuffles.push({
    x,
    y,
    t: now,
    n: cats.length,
    s: Math.random() * 6.28,
    cols: cats.map(c => (c.coat ? c.coat.base : '#9a7a5a')),
  });
}
// a four-pointed star (8 corners, alternating long and short)
function drawStar(g, x, y, r) {
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4,
      q = i % 2 ? r * 0.42 : r;
    g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
  }
  g.closePath();
  g.fill();
}
// Each cloud fades in, holds, and fades out over 1.5 s: puffs of dust,
// paws in the fighters' coat colors, two stars and, unless zoomed out,
// cartoon swearing.
function drawScuffles(g, zoomedOut, markerSize) {
  if (!scuffles.length) return;
  const now = performance.now();
  scuffles = scuffles.filter(f => now - f.t < 1500);
  for (const f of scuffles) {
    const age = (now - f.t) / 1500,
      alpha = age < 0.08 ? age / 0.08 : age > 0.75 ? (1 - age) / 0.25 : 1,
      radius = markerSize(16 + 3 * Math.min(3, f.n - 1)),
      wobble = now / 85;
    g.save();
    g.translate(f.x, f.y);
    g.globalAlpha = alpha;
    for (let i = 0; i < 9; i++) {
      const angle = (i / 9) * 6.283 + now / 260 + f.s,
        puffRadius = radius * (0.62 + 0.22 * Math.sin(wobble + i * 1.7));
      g.fillStyle = i % 3 === 0 ? '#cfc4ae' : i % 3 === 1 ? '#e8e0cf' : '#dad1bf';
      g.beginPath();
      g.arc(
        Math.cos(angle) * puffRadius * 0.85,
        Math.sin(angle) * puffRadius * 0.6,
        radius * (0.5 + 0.08 * Math.sin(wobble * 1.3 + i)),
        0,
        7,
      );
      g.fill();
    }
    g.lineCap = 'round';
    g.lineWidth = markerSize(2.4);
    for (let i = 0; i < 4; i++) {
      const angle = ((i % 2 ? 1 : -1) * now) / 150 + i * 1.6 + f.s,
        x0 = Math.cos(angle) * radius * 0.75,
        y0 = Math.sin(angle) * radius * 0.55;
      g.strokeStyle = f.cols[i % f.cols.length];
      g.beginPath();
      g.moveTo(x0, y0);
      g.lineTo(x0 + Math.cos(angle) * radius * 0.5, y0 + Math.sin(angle) * radius * 0.4);
      g.stroke();
    }
    g.fillStyle = '#ffd84d';
    for (let i = 0; i < 2; i++) {
      const angle = now / 230 + i * 3.14 + f.s;
      drawStar(
        g,
        Math.cos(angle) * radius * 1.15,
        Math.sin(angle) * radius * 0.85 - markerSize(3),
        markerSize(3.4),
      );
    }
    if (!zoomedOut) {
      g.fillStyle = '#3a3026';
      g.font = '700 ' + Math.round(markerSize(9)) + 'px Inter,system-ui,sans-serif';
      g.textAlign = 'center';
      g.fillText(['#@!', '%!*', '@#$'][Math.floor(now / 250 + f.s) % 3], 0, markerSize(3));
      g.textAlign = 'left';
    }
    g.restore();
  }
  g.globalAlpha = 1;
}
// The speech bubbles: each rises a little and fades over its last 0.5 s.
function drawVocs(g, zoomedOut) {
  if (!shownCalls.length) return;
  const now = performance.now();
  shownCalls = shownCalls.filter(call => now - call.t < 1200 && !call.c.dead);
  g.font = '600 11px Inter,system-ui,sans-serif';
  g.textAlign = 'center';
  for (const call of shownCalls) {
    if (zoomedOut && !call.c.mc) continue;
    const [text, color] = CALL_STYLES[call.kind],
      alpha = 1 - Math.max(0, (now - call.t - 700) / 500),
      rise = ((now - call.t) / 1200) * 6,
      x = call.c.x,
      y = call.c.y - (call.c.mc ? 20 : 15) - rise,
      w = g.measureText(text).width + 10;
    g.globalAlpha = alpha;
    g.fillStyle = 'rgba(15,18,22,.82)';
    g.beginPath();
    g.roundRect ? g.roundRect(x - w / 2, y - 9, w, 16, 7) : g.rect(x - w / 2, y - 9, w, 16);
    g.fill();
    g.beginPath();
    g.moveTo(x - 3, y + 7);
    g.lineTo(x, y + 11);
    g.lineTo(x + 3, y + 7);
    g.fill();
    g.fillStyle = color;
    g.fillText(text, x, y + 3);
  }
  g.globalAlpha = 1;
  g.textAlign = 'left';
}
// Makes what is drawn next smaller around x, y, when a page asks for smaller animals (catView). Undo it with g.restore().
function shrinkAround(g, x, y, size) {
  g.save();
  g.translate(x, y);
  g.scale(size, size);
  g.translate(-x, -y);
}
// Draws one frame of the map, back to front: the painted background, shadows,
// traps,
// feeding stations, water, garbage piles, prey, neighbors, leftovers and
// bodies, the overlay, nests, play toys, cats with their health marks,
// followed cats with their names, the selected cat's bracket and path,
// cars, passers-by, people, the season's tint, flooding, rain or snow,
// nightfall, coyotes, wild animals, and swooping hawks and owls.
// zoomedOut (fewer than 0.3 screen px per map px) draws most things as
// plain dots; markerSize keeps a marker from shrinking below a readable size.
function drawMap() {
  const g = mapContext,
    viewScale = scale,
    zoomedOut = viewScale < 0.3,
    markerSize = v => Math.max(v, (v * 0.45) / viewScale),
    // on large maps, where animals are small and many, only their places change
    bodiesMove = 8 * catView.animalSize * viewScale > catView.smallestWalker;
  g.setTransform(1, 0, 0, 1, 0, 0);
  if (bg) drawBg(g);
  else {
    g.fillStyle = '#20341f';
    g.fillRect(0, 0, map.width, map.height);
  }
  g.setTransform(dpr * viewScale, 0, 0, dpr * viewScale, 0, 0);
  drawShadows(g);
  // traps: a cage, orange for animal control, showing the cat inside if one
  if (!zoomedOut)
    for (const t of S.traps) {
      g.save();
      g.translate(t.x, t.y);
      g.fillStyle = 'rgba(0,0,0,.3)';
      g.fillRect(-9, -4, 20, 11);
      g.fillStyle = t.caught ? (t.caught.coat ? t.caught.coat.base : '#888') : 'rgba(40,44,48,.55)';
      g.fillRect(-10, -5, 20, 10);
      g.strokeStyle = t.kind === 'ac' ? '#e08a2c' : '#b9c2c8';
      g.lineWidth = 1.3;
      g.strokeRect(-10, -5, 20, 10);
      g.beginPath();
      for (let i = -6; i <= 6; i += 4) {
        g.moveTo(i, -5);
        g.lineTo(i, 5);
      }
      g.stroke();
      g.restore();
    }
  // feeding stations: blue bowls, filled in proportion to their stock (full at
  // 500 with a caretaker, 70 with bowls that refill on their own); faded
  // when the station is not in use (s.q, its number in its patch, is bowlsInUse() or more)
  for (const s of S.stn) {
    const inUse = s.q < bowlsInUse(s.ti);
    g.globalAlpha = inUse ? 1 : 0.25;
    shrinkAround(g, s.x, s.y, catView.bowlSize);
    drawBowl(g, s.x, s.y, inUse ? Math.min(1, s.stock / (P.care ? 500 : 70)) : null);
    g.restore();
  }
  g.globalAlpha = 1;
  // water: a dish beside each bowl with water in it, and the drips,
  // saucers, and troughs cats drink from
  if (P.heat && !zoomedOut) {
    for (const s of S.stn)
      if (s.q < bowlsInUse(s.ti) && (s.water || 0) > 0.03) {
        shrinkAround(g, s.x, s.y, catView.bowlSize);
        drawWaterDish(g, s.x + 24, s.y + 8, Math.min(1, s.water));
        g.restore();
      }
    for (const d of S.drips || []) {
      g.fillStyle = d.water > 0.1 ? '#6ec1f0' : '#8a8174';
      g.strokeStyle = 'rgba(0,0,0,.35)';
      g.lineWidth = 1;
      g.beginPath();
      shrinkAround(g, d.x, d.y, catView.animalSize);
      d.kind === 'trough' ? g.rect(d.x - 9, d.y - 4, 18, 8) : g.arc(d.x, d.y, 5, 0, 7);
      g.restore();
      g.fill();
      g.stroke();
    }
  }
  // garbage piles (the old city's scraps are part of the background)
  if (P.scraps)
    for (const d of S.dumps) {
      if (d.city) continue;
      g.fillStyle = '#3e5f4a';
      g.fillRect(d.x - 16, d.y - 10, 30, 20);
      g.fillStyle = '#2c4636';
      g.fillRect(d.x - 16, d.y - 10, 30, 6);
      if (!zoomedOut) {
        g.fillStyle = 'rgba(255,255,255,.75)';
        g.font = '600 13px Inter,system-ui,sans-serif';
        g.textAlign = 'center';
        g.fillText('Scraps', d.x, d.y + 24);
        g.textAlign = 'left';
      }
    }
  // prey: dots when zoomed out; otherwise rats, rabbits, birds, and mice
  // (animal-looks.js). Mice out of sight are left out, and animals in cover
  // are faint.
  if (zoomedOut) {
    drawFadedDots(
      g,
      S.prey.filter(p => !p.bird && !p.rat && !p.rabbit && !p.gone && !mouseOutOfSight(p)),
      '#c9b79c',
      markerSize(2.6),
      mouseOpacity,
    );
    drawFadedDots(
      g,
      S.prey.filter(p => p.rat && !p.gone && !p.hid),
      '#5b4a3f',
      markerSize(3.4),
      smallOpacity,
    );
    drawFadedDots(
      g,
      S.prey.filter(p => p.rabbit && !p.gone),
      '#a8763e',
      markerSize(4),
      smallOpacity,
    );
    drawFadedDots(
      g,
      S.prey.filter(p => p.bird && !p.gone),
      '#c4462f',
      markerSize(3),
      smallOpacity,
    );
  } else {
    watchSmallAnimals();
    for (const p of S.prey) {
      const isMouse = !p.bird && !p.rat && !p.rabbit;
      if (p.gone || (p.rat && p.hid) || (isMouse && mouseOutOfSight(p))) continue;
      g.globalAlpha = isMouse ? mouseOpacity(p) : smallOpacity(p);
      drawSmallAnimal(g, p, dpr * viewScale, bodiesMove);
    }
    g.globalAlpha = 1;
    drawLastSeen(g, dpr * viewScale);
    g.globalAlpha = 1;
  }
  // neighbors: a small house badge (square with a roof) colored green to red by annoyance; a different shape from the
  // round and cross-shaped markers so it can't be mistaken for one, and hidden while an overlay is on so overlay marks stand alone
  if (!zoomedOut && !ovMode && P.ac && S.nbrs)
    for (const n of S.nbrs) {
      const annoyedShare = Math.min(1, annoyanceTotal(n) / complaintThreshold(n));
      g.fillStyle = `hsl(${Math.round(120 - 120 * annoyedShare)},65%,${48 - 8 * annoyedShare}%)`;
      g.strokeStyle = 'rgba(20,17,14,.85)';
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(n.x - 4.5, n.y + 4.5);
      g.lineTo(n.x - 4.5, n.y - 1);
      g.lineTo(n.x, n.y - 5.5);
      g.lineTo(n.x + 4.5, n.y - 1);
      g.lineTo(n.x + 4.5, n.y + 4.5);
      g.closePath();
      g.fill();
      g.stroke();
    }
  // leftover kills, and bodies (fading as they are eaten; flies circle a
  // body in the open by day)
  if (!zoomedOut && S.left)
    for (const b of S.left) {
      g.fillStyle = b.prey === 'bird' ? '#7a7466' : '#5b4a3c';
      g.beginPath();
      shrinkAround(g, b.x, b.y, catView.animalSize);
      g.ellipse(b.x, b.y, b.prey === 'rabbit' ? 5 : b.prey === 'rat' ? 3.2 : 2.4, 1.5, 0.4, 0, 7);
      g.restore();
      g.fill();
    }
  if (!zoomedOut && S.bodies)
    for (const b of S.bodies) {
      const foodLeft = clamp(b.food / (b.kit ? 6 : 22), 0.25, 1),
        z = b.kit ? 0.6 : 1;
      g.save();
      g.translate(b.x, b.y);
      g.scale(catView.animalSize, catView.animalSize);
      g.globalAlpha = 0.55 + 0.35 * foodLeft;
      g.fillStyle = b.col;
      g.strokeStyle = 'rgba(20,17,14,.8)';
      g.lineWidth = 1;
      g.beginPath();
      g.ellipse(0, 0, 9 * z, 4.5 * z * foodLeft + 1, 0.3, 0, 7);
      g.fill();
      g.stroke();
      g.beginPath();
      g.arc(8 * z, -2 * z, 3.2 * z, 0, 7);
      g.fill();
      g.stroke();
      g.globalAlpha = 1;
      if (!night() && b.spot !== 'cover' && b.id % 3 !== 0) {
        g.fillStyle = '#111';
        for (let i = 0; i < 2; i++) {
          const a = (S.tick / 40 + i * 2.5 + b.id) % 6.28;
          g.beginPath();
          g.ellipse(Math.cos(a) * 14, Math.sin(a) * 9 - 3, 3.2, 2, a, 0, 7);
          g.fill();
        }
      }
      g.restore();
    }
  // the overlay, then nests with kittens in them and the leaves cats play with
  if (ovMode && overlayGrids) drawOverlay(g, zoomedOut, markerSize);
  if (!zoomedOut) {
    for (const c of S.cats)
      if (c.nestPos && !c.dead && litterOf(c).some(k => k.nest)) {
        const [x, y] = c.nestPos;
        shrinkAround(g, x, y, catView.animalSize);
        g.fillStyle = 'rgba(196,168,110,.55)';
        g.beginPath();
        g.arc(x, y, 13, 0, 7);
        g.fill();
        g.strokeStyle = 'rgba(120,95,55,.7)';
        g.lineWidth = 2;
        g.stroke();
        g.restore();
      }
  }
  if (!zoomedOut) {
    const leafColor = ['#8fc45a', '#6fae4a', '#d08a2e', '#a87a4a'][Math.max(0, seas())];
    for (const c of S.cats)
      if (c.tgt && c.tgt.toy) {
        g.save();
        g.translate(c.tgt.x, c.tgt.y);
        g.rotate(c.id + S.tick * 0.03);
        g.scale(catView.animalSize, catView.animalSize);
        g.fillStyle = leafColor;
        g.strokeStyle = 'rgba(0,0,0,.4)';
        g.lineWidth = 0.8;
        g.beginPath();
        g.ellipse(0, 0, 4.5, 2.2, 0, 0, 7);
        g.fill();
        g.stroke();
        g.restore();
      }
  }
  // zoomed out, cats are dots in the colors of their types, or of their coats
  // when the collars are hidden, since the types are then hidden too
  if (zoomedOut) {
    const colorOf = cat => (catView.collars ? TY[cat.t].col : cat.coat.base),
      others = S.cats.filter(c => !c.mc);
    for (const color of new Set(others.map(colorOf)))
      drawFadedDots(
        g,
        others.filter(cat => colorOf(cat) === color),
        color,
        markerSize(5),
        catOpacity,
      );
  } else
    for (const c of S.cats)
      if (!c.mc) {
        g.globalAlpha = catOpacity(c);
        drawCat(g, c, dpr * viewScale, bodiesMove);
      }
  g.globalAlpha = 1;
  // marks by a cat's head: grooming strokes, sneezes (cat flu), a wound
  // (orange for an abscess), a heart for a queen in heat, a kitten carried
  if (!zoomedOut) {
    for (const c of S.cats) {
      g.globalAlpha = catOpacity(c);
      const s = c.mc ? 10 : c.age < ADULT ? 5.5 : 8,
        hx = c.x + Math.cos(c.head) * s * 1.25,
        hy = c.y + Math.sin(c.head) * s * 1.25;
      shrinkAround(g, c.x, c.y, catView.animalSize);
      // where cats are too small to be seen washing
      if (c.gr > 0 && !c.sleep && !bodiesMove) {
        const a = c.head + Math.sin(S.tick * 0.6 + c.id) * 0.9;
        g.strokeStyle = 'rgba(255,255,255,.85)';
        g.lineWidth = 1.3;
        g.beginPath();
        g.arc(hx, hy, 3, a - 0.9, a + 0.9);
        g.stroke();
      }
      if (c.uri > 0 && !c.nest && (S.tick + c.id) % 40 < 14) {
        g.fillStyle = 'rgba(200,230,255,.9)';
        for (let i = 0; i < 3; i++) {
          g.beginPath();
          g.arc(hx + Math.cos(c.head + i - 1) * 5, hy + Math.sin(c.head + i - 1) * 5, 1.2, 0, 7);
          g.fill();
        }
      }
      if (c.wound > 0.15 && !c.sleep && catView.wounds) {
        g.fillStyle = c.abscess ? '#e0a23a' : '#d0342c';
        g.beginPath();
        g.arc(
          c.x - Math.sin(c.head) * s * 0.5,
          c.y + Math.cos(c.head) * s * 0.5,
          1.8 + 1.6 * c.wound,
          0,
          7,
        );
        g.fill();
      }
      g.restore();
      // the heart keeps its size, since a smaller one could not be read
      if (c.estrus > 0) {
        g.fillStyle = '#ff7aa8';
        g.font = 'bold 11px system-ui';
        g.textAlign = 'center';
        g.fillText('♥', c.x, c.y - s * catView.animalSize - 6);
        g.textAlign = 'left';
      }
      if (c.carryK) {
        shrinkAround(g, c.x, c.y, catView.animalSize);
        g.fillStyle = '#8a6a4e';
        g.strokeStyle = '#2a1d14';
        g.lineWidth = 0.8;
        g.beginPath();
        g.ellipse(hx, hy, 3.6, 2.2, c.head, 0, 7);
        g.fill();
        g.stroke();
        g.restore();
      }
    }
    g.globalAlpha = 1;
  }
  // followed cats on top, then fight clouds, speech bubbles, and the
  // followed cats' yellow rings and names
  for (const c of S.mcs)
    if (!c.mc.end)
      zoomedOut
        ? drawDots(g, [c], c.mc.coat, markerSize(6))
        : drawCat(g, c, dpr * viewScale, bodiesMove);
  drawScuffles(g, zoomedOut, markerSize);
  drawVocs(g, zoomedOut);
  const labelSize = Math.max(14, 12 / viewScale);
  g.font = `700 ${labelSize}px Outfit,Inter,sans-serif`;
  g.textAlign = 'center';
  for (const c of S.mcs)
    if (!c.mc.end) {
      const ringRadius = Math.max(17, 8 / viewScale);
      g.strokeStyle = '#ffd84d';
      g.lineWidth = Math.max(2, 1.5 / viewScale);
      g.beginPath();
      g.arc(c.x, c.y, ringRadius, 0, 7);
      g.stroke();
      g.fillStyle = '#0b1214';
      g.fillText(c.mc.name, c.x + 1, c.y - ringRadius - 4);
      g.fillStyle = '#ffd84d';
      g.fillText(c.mc.name, c.x, c.y - ringRadius - 5);
    }
  g.textAlign = 'left';
  // the selected cat: corner brackets, and a dashed line along its route to
  // its target when that is more than 12 px away
  if (SEL && S.cats.includes(SEL)) {
    const c = SEL,
      r = Math.max(13, 7 / viewScale),
      L = r * 0.45,
      lw = Math.max(1.8, 1.2 / viewScale);
    if (c.tgt && !c.sleep && !c.nest && Math.hypot(c.tgt.x - c.x, c.tgt.y - c.y) > 12) {
      g.strokeStyle = 'rgba(255,255,255,.6)';
      g.lineWidth = lw * 0.8;
      g.setLineDash([5 * lw, 4 * lw]);
      g.beginPath();
      g.moveTo(c.x, c.y);
      if (c.rt) for (let i = c.rt.i; i < c.rt.p.length; i++) g.lineTo(c.rt.p[i][0], c.rt.p[i][1]);
      g.lineTo(c.tgt.x, c.tgt.y);
      g.stroke();
      g.setLineDash([]);
      g.fillStyle = 'rgba(255,255,255,.75)';
      g.beginPath();
      g.arc(c.tgt.x, c.tgt.y, 2.2 * lw, 0, 7);
      g.fill();
    }
    g.strokeStyle = '#fff';
    g.lineWidth = lw;
    g.beginPath();
    for (const [a, b] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      g.moveTo(c.x + a * r, c.y + b * (r - L));
      g.lineTo(c.x + a * r, c.y + b * r);
      g.lineTo(c.x + a * (r - L), c.y + b * r);
    }
    g.stroke();
  }
  // cars, passers-by (seen from above, colored by person), and caretakers
  // and adopters (green or purple, with a name; an adopter carrying a cat)
  for (const car of S.cars) {
    g.save();
    g.translate(car.x, car.y);
    g.rotate(Math.atan2(car.hy, car.hx));
    g.fillStyle = 'rgba(0,0,0,.3)';
    g.fillRect(-19, -6, 44, 18);
    g.fillStyle = car.col;
    g.fillRect(-22, -9, 44, 18);
    g.fillStyle = '#1d2a33';
    g.fillRect(2, -7, 12, 14);
    g.restore();
  }
  for (const w of S.walk || []) {
    if (zoomedOut) {
      drawDots(g, [w], '#d98a3a', markerSize(6));
      continue;
    }
    g.save();
    g.translate(w.x, w.y);
    g.fillStyle = 'rgba(0,0,0,.3)';
    g.beginPath();
    g.ellipse(2, 3, 12, 8, 0, 0, 7);
    g.fill();
    g.rotate(w.h + Math.PI / 2);
    g.fillStyle = ['#d98a3a', '#4f7fb8', '#8b5fa8', '#5d8a5a', '#b84f4f'][w.ri % 5];
    g.strokeStyle = '#14110e';
    g.lineWidth = 1.2;
    g.beginPath();
    g.ellipse(0, 0, 11, 6.5, 0, 0, 7);
    g.fill();
    g.stroke();
    g.fillStyle = '#3b2a1e';
    g.beginPath();
    g.arc(0, 1, 4.5, 0, 7);
    g.fill();
    g.stroke();
    g.restore();
  }
  for (const h of S.hum) {
    if (zoomedOut) {
      drawDots(g, [h], h.kind === 'care' ? '#2f9e6e' : '#c25bd6', markerSize(7));
      continue;
    }
    g.save();
    g.translate(h.x, h.y);
    g.fillStyle = 'rgba(0,0,0,.35)';
    g.beginPath();
    g.ellipse(3, 4, 15, 10, 0, 0, 7);
    g.fill();
    g.rotate((h.h || 0) + Math.PI / 2);
    g.fillStyle = h.kind === 'care' ? '#2f9e6e' : '#c25bd6';
    g.strokeStyle = '#14110e';
    g.lineWidth = 1.4;
    g.beginPath();
    g.ellipse(0, 0, 14, 8, 0, 0, 7);
    g.fill();
    g.stroke();
    if (h.took) {
      g.fillStyle = h.took;
      g.beginPath();
      g.arc(0, -6, 5, 0, 7);
      g.fill();
      g.stroke();
    }
    g.fillStyle = '#e9c4a0';
    g.beginPath();
    g.arc(0, 1, 6, 0, 7);
    g.fill();
    g.stroke();
    g.fillStyle = '#4a3324';
    g.beginPath();
    g.arc(0, 2.5, 4.5, 0, 7);
    g.fill();
    g.restore();
    g.font = '600 13px Inter,system-ui,sans-serif';
    g.textAlign = 'center';
    g.fillStyle = '#fff';
    g.fillText(h.kind === 'care' ? h.name : 'Adopter', h.x, h.y - 16);
    g.textAlign = 'left';
  }
  // a faint tint for the season, a little whiter while it snows
  {
    const season = seas();
    if (season >= 0) {
      g.fillStyle = [
        'rgba(120,210,90,.07)',
        'rgba(210,190,80,.09)',
        'rgba(200,110,40,.14)',
        'rgba(190,200,215,.14)',
      ][season];
      g.fillRect(0, 0, W, H);
    }
    if (S.snowing) {
      g.fillStyle = 'rgba(240,244,250,.12)';
      g.fillRect(0, 0, W, H);
    }
  }
  // flooding: the flood-prone cells of the map (FM, not already water) in
  // blue, drawn once into floodBg and reused
  if (S.flood && P.wx) {
    if (!floodBg) {
      setFloodBg(document.createElement('canvas'));
      floodBg.width = MW;
      floodBg.height = MH;
      const floodContext = floodBg.getContext('2d'),
        image = floodContext.createImageData(MW, MH);
      for (let i = 0; i < FM.length; i++)
        if (FM[i] && !WM[i]) {
          image.data[i * 4] = 70;
          image.data[i * 4 + 1] = 130;
          image.data[i * 4 + 2] = 170;
          image.data[i * 4 + 3] = 200;
        }
      floodContext.putImageData(image, 0, 0);
    }
    g.imageSmoothingEnabled = true;
    g.drawImage(floodBg, 0, 0, MW * MRES, MH * MRES);
  }
  // rain (streaks) or, in winter, snow (dots): darker and denser the heavier
  // it falls, at made-up positions that move with the tick
  if (S.wet > 0.05) {
    g.fillStyle = `rgba(40,52,70,${0.28 * S.wet})`;
    g.fillRect(0, 0, W, H);
    g.strokeStyle = `rgba(200,215,235,${0.25 + 0.3 * S.wet})`;
    g.lineWidth = 1.2 / Math.max(viewScale, 0.3);
    g.beginPath();
    const dropCount = Math.round(260 * S.wet * Math.min(4, K * K)),
      t = S.tick;
    for (let i = 0; i < dropCount; i++) {
      const x = (((i * 7919 + t * 13 * (1 + (i % 3))) % W) + W) % W,
        y = (((i * 104729 + t * 41) % H) + H) % H;
      if (seas() === 3) {
        g.moveTo(x + 2, y);
        g.arc(x, y, 2, 0, 7);
      } else {
        g.moveTo(x, y);
        g.lineTo(x - 4, y + 16);
      }
    }
    g.stroke();
  }
  // nightfall: the map darkens, windows light up, and cars have headlights
  const darkness = darknessNow();
  if (darkness > 0) {
    g.fillStyle = `rgba(8,14,40,${0.5 * darkness})`;
    g.fillRect(0, 0, W, H);
    if (!zoomedOut) drawWindowLight(g, darkness);
    if (!zoomedOut)
      for (const car of S.cars) {
        g.save();
        g.translate(car.x, car.y);
        g.rotate(Math.atan2(car.hy, car.hx));
        g.fillStyle = 'rgba(255,240,170,.22)';
        g.beginPath();
        g.moveTo(22, -6);
        g.lineTo(120, -26);
        g.lineTo(120, 26);
        g.lineTo(22, 6);
        g.fill();
        g.restore();
      }
  }
  // coyotes, then dogs and the other wild animals
  if (zoomedOut) {
    drawFadedDots(g, S.coys, '#c9a57a', markerSize(7), largeOpacity);
    for (const a of S.wild) drawFadedDots(g, [a], WILD[a.kind].col, markerSize(6), largeOpacity);
  } else {
    for (const k of S.coys) {
      g.globalAlpha = largeOpacity(k);
      drawLargeAnimal(g, k, 'coyote', dpr * viewScale, bodiesMove);
    }
    for (const a of S.wild) {
      g.globalAlpha = largeOpacity(a);
      drawLargeAnimal(g, a, a.kind, dpr * viewScale, bodiesMove);
    }
  }
  g.globalAlpha = 1;
  for (const swoop of S.swoops) drawSwoop(g, swoop, dpr * viewScale);
}
// the simulation shows speech bubbles and fight clouds through these hooks
// (src/sim/view-hooks.js)
view.say = say;
view.scuffle = scuffle;
// Draws the map with each cat that rests inside a building up on its roof
// (roofLift), then puts the cats back exactly where they were: drawing must
// never change the simulation.
export function draw() {
  const lifted = [];
  for (const cat of S.cats) {
    const lift = roofLift(cat);
    if (!lift) continue;
    lifted.push([cat, cat.y]);
    cat.y -= lift;
  }
  drawMap();
  for (const [cat, y] of lifted) cat.y = y;
}
