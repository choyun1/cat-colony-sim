//# Drawing, part 3: cats, markers, overlays, speech bubbles, fight clouds,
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

// coat markings, clipped to the body outline: tortie patches, tabby stripes (thin mackerel bars or a classic blotch), white chest or mostly white
function drawCoatMarkings(g, c, s, path) {
  const coat = c.coat;
  if (!coat || (!coat.patch && !coat.stripe && !coat.white)) return;
  g.save();
  path();
  g.clip();
  if (coat.patch) {
    g.fillStyle = coat.patch;
    g.beginPath();
    g.ellipse(-s * 0.35, s * 0.05, s * 0.42, s * 0.55, 0.4, 0, 7);
    g.fill();
    g.beginPath();
    g.ellipse(s * 0.38, s * 0.75, s * 0.34, s * 0.38, 0, 0, 7);
    g.fill();
  }
  if (coat.stripe) {
    g.strokeStyle = coat.stripe;
    g.lineWidth = s * 0.17;
    g.beginPath();
    if (coat.mack)
      for (let i = -1; i <= 3; i++) {
        g.moveTo(-s * 1.2, i * s * 0.42 - s * 0.05);
        g.lineTo(s * 1.2, i * s * 0.42 + s * 0.08);
      }
    else {
      g.ellipse(0, s * 0.4, s * 0.34, s * 0.42, 0, 0, 7);
      g.moveTo(-s, -s * 0.05);
      g.lineTo(s, -s * 0.05);
    }
    g.stroke();
  }
  if (coat.white) {
    g.fillStyle = '#f3efe6';
    g.beginPath();
    if (coat.white === 2) g.rect(-s * 2, -s * 0.45, s * 4, s * 4);
    else g.ellipse(0, -s * 0.25, s * 0.42, s * 0.36, 0, 0, 7);
    g.fill();
  }
  g.restore();
}
// a collar in the personality type's color
function collar(g, c, s, y) {
  g.strokeStyle = TY[c.t].col;
  g.lineWidth = Math.max(1.6, s * 0.26);
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(-s * 0.5, y);
  g.quadraticCurveTo(0, y + s * 0.22, s * 0.5, y);
  g.stroke();
  g.lineCap = 'butt';
}
// One cat, seen from above, size s (bigger for followed cats, smaller for
// kittens, a little bigger for toms), narrower when thin: asleep (sprawled,
// loaf, or curled), or awake as a body and a head with ears, facing c.head.
// A neutered cat has one ear tipped (shorter), as TNR programs mark them.
// Up on a perch it is lifted, with a shadow below. Coat markings and the
// collar go on top.
function drawCat(g, c) {
  const base = c.coat ? c.coat.base : TY[c.t].col,
    s = (c.mc ? 10 : c.age < ADULT && P.gens ? 5.5 : 8) * (!c.fem && c.age >= ADULT ? 1.08 : 1),
    thin = 0.6 + 0.4 * (c.bc ?? 1);
  g.save();
  g.translate(c.x, c.y);
  if (c.perchOn && !c.moving) {
    g.fillStyle = 'rgba(0,0,0,.28)';
    g.beginPath();
    g.ellipse(1.5, s * 0.55, s * 0.8, s * 0.28, 0, 0, 7);
    g.fill();
    g.translate(0, -s * 0.55);
  }
  g.strokeStyle = '#14110e';
  g.lineWidth = 1.2;
  if (c.sleep) {
    const r = s * 0.88;
    if (c.pose === 'sprawl') {
      g.rotate(c.head + Math.PI / 2);
      g.fillStyle = 'rgba(0,0,0,.3)';
      g.beginPath();
      g.ellipse(1.5, 2, r * 0.6, r * 1.6, 0, 0, 7);
      g.fill();
      g.lineCap = 'round';
      g.strokeStyle = base;
      g.lineWidth = r * 0.32;
      g.beginPath();
      g.moveTo(-r * 0.3, -r * 0.6);
      g.lineTo(-r * 1.05, -r * 1.15);
      g.moveTo(r * 0.3, -r * 0.6);
      g.lineTo(r * 0.95, -r * 1.3);
      g.moveTo(-r * 0.3, r * 0.8);
      g.lineTo(-r * 0.9, r * 1.55);
      g.moveTo(r * 0.3, r * 0.8);
      g.lineTo(r * 0.85, r * 1.6);
      g.stroke();
      g.lineWidth = r * 0.22;
      g.beginPath();
      g.moveTo(0, r * 1.3);
      g.quadraticCurveTo(r * 0.2, r * 2.2, r * 0.9, r * 2.4);
      g.stroke();
      g.lineCap = 'butt';
      g.strokeStyle = '#14110e';
      g.lineWidth = 1.2;
      const body = () => {
        g.beginPath();
        g.ellipse(0, r * 0.25, r * 0.55 * thin, r * 1.2, 0, 0, 7);
      };
      g.fillStyle = base;
      body();
      g.fill();
      drawCoatMarkings(g, c, r, body);
      body();
      g.stroke();
      g.fillStyle = base;
      g.beginPath();
      g.arc(0, -r * 1.1, r * 0.55, 0, 7);
      g.fill();
      g.stroke();
      collar(g, c, r, -r * 0.62);
    } else if (c.pose === 'loaf') {
      g.rotate(c.head + Math.PI / 2);
      g.fillStyle = 'rgba(0,0,0,.3)';
      g.beginPath();
      g.ellipse(1.5, 2, r * 0.95, r * 1.05, 0, 0, 7);
      g.fill();
      const body = () => {
        g.beginPath();
        g.ellipse(0, r * 0.15, r * 0.9 * thin, r * 0.95, 0, 0, 7);
      };
      g.fillStyle = base;
      body();
      g.fill();
      drawCoatMarkings(g, c, r, body);
      body();
      g.stroke();
      g.fillStyle = base;
      g.beginPath();
      g.moveTo(-r * 0.55, -r * 0.6);
      g.lineTo(-r * 0.42, -r * 1.05);
      g.lineTo(-r * 0.1, -r * 0.75);
      g.lineTo(r * 0.1, -r * 0.75);
      g.lineTo(r * 0.42, -r * 1.05);
      g.lineTo(r * 0.55, -r * 0.6);
      g.arc(0, -r * 0.55, r * 0.55, 0, Math.PI);
      g.closePath();
      g.fill();
      g.stroke();
      g.beginPath();
      g.moveTo(-r * 0.28, -r * 0.5);
      g.lineTo(-r * 0.1, -r * 0.5);
      g.moveTo(r * 0.1, -r * 0.5);
      g.lineTo(r * 0.28, -r * 0.5);
      g.stroke();
      collar(g, c, r, -r * 0.05);
    } else {
      g.fillStyle = 'rgba(0,0,0,.3)';
      g.beginPath();
      g.arc(1.5, 2, r, 0, 7);
      g.fill();
      const body = () => {
        g.beginPath();
        g.arc(0, 0, r, 0, 7);
      };
      g.fillStyle = base;
      body();
      g.fill();
      drawCoatMarkings(g, c, r, body);
      body();
      g.stroke();
      g.beginPath();
      g.arc(0, 0, r * 0.55, 0.6, 3.6);
      g.stroke();
      g.fillStyle = TY[c.t].col;
      g.beginPath();
      g.arc(r * 0.62, -r * 0.55, Math.max(1.5, r * 0.22), 0, 7);
      g.fill();
    }
    g.restore();
    return;
  }
  g.rotate(c.head + Math.PI / 2);
  g.fillStyle = 'rgba(0,0,0,.3)';
  g.beginPath();
  g.ellipse(1.5, 2, s * 0.85 * thin, s * 1.15, 0, 0, 7);
  g.fill();
  const body = () => {
    g.beginPath();
    g.ellipse(0, s * 0.35, s * 0.72 * thin, s * 1.0, 0, 0, 7);
  };
  g.fillStyle = base;
  body();
  g.fill();
  drawCoatMarkings(g, c, s, body);
  body();
  g.stroke();
  g.fillStyle = base;
  g.beginPath();
  g.moveTo(-s * 0.62, -s * 0.55);
  g.lineTo(-s * 0.5, c.neut ? -s * 0.95 : -s * 1.35);
  g.lineTo(-s * 0.08, -s * 0.85);
  g.lineTo(s * 0.08, -s * 0.85);
  g.lineTo(s * 0.5, -s * 1.35);
  g.lineTo(s * 0.62, -s * 0.55);
  g.arc(0, -s * 0.5, s * 0.64, 0, Math.PI);
  g.closePath();
  g.fill();
  g.stroke();
  if (c.coat && c.coat.stripe && !c.mc) {
    g.strokeStyle = c.coat.stripe;
    g.lineWidth = s * 0.12;
    g.beginPath();
    g.moveTo(-s * 0.18, -s * 0.9);
    g.lineTo(-s * 0.12, -s * 0.6);
    g.moveTo(s * 0.18, -s * 0.9);
    g.lineTo(s * 0.12, -s * 0.6);
    g.stroke();
    g.strokeStyle = '#14110e';
  }
  collar(g, c, s, -s * 0.02);
  g.restore();
}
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
// Real sizes in cm (nose to rump, then tail) for the night visitors, so that they are drawn to the same scale as the cats
// (sources: NOTES.md, 2026-12-22, animal drawings; the dog's length is an estimate for a medium stray).
// halfWidth is a drawing choice: stout raccoons and skunks, slim foxes.
const PX_PER_CM = 0.35, // a grown female cat, about 50 cm, is drawn about 17.6 px long
  VISITOR_SIZE = {
    raccoon: { body: 57, tail: 26, halfWidth: 7.8 },
    opossum: { body: 41, tail: 29, halfWidth: 7 },
    skunk: { body: 37, tail: 22, halfWidth: 7.5 },
    fox: { body: 60, tail: 37, halfWidth: 5.6 },
    dog: { body: 90 },
    coyote: { body: 90 },
  };
// four legs showing past the body, as pairs of [x, y] from hip to paw
function drawLegs(g, col, width, legs) {
  g.strokeStyle = col;
  g.lineWidth = width;
  g.lineCap = 'round';
  g.beginPath();
  for (const [x1, y1, x2, y2] of legs)
    for (const side of [-1, 1]) {
      g.moveTo(side * x1, y1);
      g.lineTo(side * x2, y2);
    }
  g.stroke();
  g.lineCap = 'butt';
}
// A stray dog from above: broad chest, ears folded at the back of a wide head with rounded flaps falling
// outward and forward, a blunt pale muzzle with a black nose, and a curled-up tail. Drawn 31 units long, nose at y = -17.
function drawDog(g, a) {
  const z = (VISITOR_SIZE.dog.body * PX_PER_CM) / 31,
    coat = WILD.dog.col,
    dark = '#6b4230',
    line = '#1a1612';
  g.save();
  g.translate(a.x, a.y);
  g.rotate((a.h || 0) + Math.PI / 2);
  g.scale(z, z);
  g.fillStyle = 'rgba(0,0,0,.3)';
  g.beginPath();
  g.ellipse(1.5, 4, 7.5, 12, 0, 0, 7);
  g.fill();
  const legs = [
    [4, -1, 6.6, -4.5],
    [3.5, 11, 5.6, 15.5],
  ];
  drawLegs(g, line, 4.6, legs);
  drawLegs(g, coat, 2.8, legs);
  for (const [col, width] of [
    [line, 4.4],
    [coat, 2.6],
  ]) {
    g.strokeStyle = col;
    g.lineWidth = width;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(0, 12);
    g.bezierCurveTo(0, 20, 8, 22, 8, 16);
    g.stroke();
  }
  g.lineCap = 'butt';
  g.strokeStyle = line;
  g.lineWidth = 1.2;
  const body = () => {
    g.beginPath();
    g.moveTo(0, -7);
    g.bezierCurveTo(8.5, -7, 7.5, 2, 4.8, 6);
    g.bezierCurveTo(6.5, 13, 3, 14, 0, 14);
    g.bezierCurveTo(-3, 14, -6.5, 13, -4.8, 6);
    g.bezierCurveTo(-7.5, 2, -8.5, -7, 0, -7);
    g.closePath();
  };
  body();
  g.fillStyle = coat;
  g.fill();
  g.stroke();
  // head, then muzzle
  g.fillStyle = coat;
  g.beginPath();
  g.ellipse(0, -8, 6, 5.6, 0, 0, 7);
  g.fill();
  g.stroke();
  g.fillStyle = '#e8d6b8';
  g.beginPath();
  g.ellipse(0, -14.3, 2.5, 3.1, 0, 0, 7);
  g.fill();
  g.stroke();
  g.fillStyle = '#14110e';
  g.beginPath();
  g.ellipse(0, -16, 1.7, 1.2, 0, 0, 7);
  g.fill();
  g.lineJoin = 'round';
  for (const side of [-1, 1]) {
    // each ear folds at the back of the head, and a rounded flap falls outward and forward from the fold;
    // the darker wedge is the inside of the ear, seen under the fold
    g.fillStyle = '#3d2618';
    g.beginPath();
    g.moveTo(side * 3.6, -3.4);
    g.lineTo(side * 2.1, -5.8);
    g.lineTo(side * 4.6, -7.4);
    g.closePath();
    g.fill();
    g.fillStyle = dark;
    g.beginPath();
    g.moveTo(side * 3.6, -3.4);
    g.lineTo(side * 8.6, -5.2);
    g.quadraticCurveTo(side * 10.8, -6.2, side * 10.6, -8.6);
    g.quadraticCurveTo(side * 10.2, -13.0, side * 7.8, -13.4);
    g.quadraticCurveTo(side * 5.8, -13.4, side * 4.9, -9.0);
    g.closePath();
    g.fill();
    g.stroke();
  }
  g.lineJoin = 'miter';
  g.fillStyle = night() ? '#ffe08a' : '#14110e';
  g.beginPath();
  g.arc(-1.9, -10.6, 0.8, 0, 7);
  g.arc(1.9, -10.6, 0.8, 0, 7);
  g.fill();
  g.restore();
}
// A coyote from above: as long as a dog but much narrower, with long thin legs, big pointed ears, a thin muzzle, and a
// straight bushy tail with a black tip. Drawn 32 units long, nose at y = -19.
function drawCoyote(g, k) {
  const z = (VISITOR_SIZE.coyote.body * PX_PER_CM) / 32,
    coat = '#a08a6c',
    line = '#2a2016';
  g.save();
  g.translate(k.x, k.y);
  g.rotate((k.h || 0) + Math.PI / 2);
  g.scale(z, z);
  g.fillStyle = 'rgba(0,0,0,.3)';
  g.beginPath();
  g.ellipse(1.5, 4, 4.5, 12, 0, 0, 7);
  g.fill();
  const legs = [
    [2.4, -1, 4.6, -4.5],
    [2, 10, 4.4, 15],
  ];
  drawLegs(g, line, 3.2, legs);
  drawLegs(g, '#b8946a', 1.7, legs);
  g.strokeStyle = line;
  g.lineWidth = 1.1;
  g.fillStyle = coat;
  g.beginPath();
  g.ellipse(0, 18, 2.5, 6.5, 0, 0, 7);
  g.fill();
  g.stroke();
  g.fillStyle = '#1c1814';
  g.beginPath();
  g.ellipse(0, 22.6, 1.7, 2.2, 0, 0, 7);
  g.fill();
  g.fillStyle = coat;
  g.beginPath();
  g.ellipse(0, 2.5, 3.9, 10.5, 0, 0, 7);
  g.fill();
  g.stroke();
  g.strokeStyle = '#5a4a38';
  g.lineWidth = 1.8;
  g.beginPath();
  g.moveTo(0, -4);
  g.lineTo(0, 11);
  g.stroke();
  g.strokeStyle = line;
  g.lineWidth = 1.1;
  // ears behind a narrow wedge of a head
  g.fillStyle = '#b8794a';
  for (const side of [-1, 1]) {
    g.beginPath();
    g.moveTo(side * 1.2, -11);
    g.lineTo(side * 5, -15);
    g.lineTo(side * 4, -7);
    g.closePath();
    g.fill();
    g.stroke();
  }
  g.fillStyle = coat;
  g.beginPath();
  g.moveTo(-3.2, -7);
  g.lineTo(-2.9, -11);
  g.lineTo(-1.1, -18.4);
  g.lineTo(1.1, -18.4);
  g.lineTo(2.9, -11);
  g.lineTo(3.2, -7);
  g.closePath();
  g.fill();
  g.stroke();
  g.fillStyle = '#14110e';
  g.beginPath();
  g.arc(0, -18.4, 1.1, 0, 7);
  g.fill();
  g.fillStyle = '#ffe08a';
  g.beginPath();
  g.arc(-1.6, -11.2, 0.9, 0, 7);
  g.arc(1.6, -11.2, 0.9, 0, 7);
  g.fill();
  g.restore();
}
// Draws one frame of the map, back to front: the painted background, traps,
// feeding stations, water, garbage piles, prey, neighbors, leftovers and
// bodies, the overlay, nests, play toys, cats with their health marks,
// followed cats with their names, the selected cat's bracket and path,
// cars, passers-by, people, the season's tint, flooding, rain or snow,
// nightfall, coyotes, wild animals, and the shadows of hawks and owls.
// zoomedOut (fewer than 0.3 screen px per map px) draws most things as
// plain dots; markerSize keeps a marker from shrinking below a readable size.
export function draw() {
  const g = mapContext,
    viewScale = scale,
    zoomedOut = viewScale < 0.3,
    markerSize = v => Math.max(v, (v * 0.45) / viewScale);
  g.setTransform(1, 0, 0, 1, 0, 0);
  if (bg) drawBg(g);
  else {
    g.fillStyle = '#20341f';
    g.fillRect(0, 0, map.width, map.height);
  }
  g.setTransform(dpr * viewScale, 0, 0, dpr * viewScale, 0, 0);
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
    g.fillStyle = '#3d7cc9';
    g.beginPath();
    g.ellipse(s.x, s.y, 21, 13, 0, 0, 7);
    g.fill();
    g.fillStyle = '#204a7c';
    g.beginPath();
    g.ellipse(s.x, s.y, 15, 9, 0, 0, 7);
    g.fill();
    if (inUse) {
      g.fillStyle = '#b9824a';
      const fullness = Math.min(1, s.stock / (P.care ? 500 : 70));
      g.beginPath();
      g.ellipse(s.x, s.y, 15 * fullness, 9 * fullness, 0, 0, 7);
      g.fill();
    }
  }
  g.globalAlpha = 1;
  // water: a puddle beside each bowl with water in it, and the drips,
  // saucers, and troughs cats drink from
  if (P.heat && !zoomedOut) {
    for (const s of S.stn)
      if (s.q < bowlsInUse(s.ti) && (s.water || 0) > 0.03) {
        g.fillStyle = '#8fd3ff';
        g.beginPath();
        g.arc(s.x + 24, s.y + 8, 2 + 5 * s.water, 0, 7);
        g.fill();
      }
    for (const d of S.drips || []) {
      g.fillStyle = d.water > 0.1 ? '#6ec1f0' : '#8a8174';
      g.strokeStyle = 'rgba(0,0,0,.35)';
      g.lineWidth = 1;
      g.beginPath();
      d.kind === 'trough' ? g.rect(d.x - 9, d.y - 4, 18, 8) : g.arc(d.x, d.y, 5, 0, 7);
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
  // prey: dots when zoomed out; otherwise rats (with tails), rabbits, birds,
  // and mice, each facing its heading p.h, lighter while running. Mice out of
  // sight are left out, and animals in cover are faint.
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
    g.strokeStyle = '#5c5148';
    g.lineWidth = 1;
    for (const p of S.prey) {
      const isMouse = !p.bird && !p.rat && !p.rabbit;
      if (p.gone || (p.rat && p.hid) || (isMouse && mouseOutOfSight(p))) continue;
      g.globalAlpha = isMouse ? mouseOpacity(p) : smallOpacity(p);
      if (p.rat) {
        const z = p.big ? 1.5 : 1.1,
          cx = Math.cos(p.h),
          sx = Math.sin(p.h);
        g.fillStyle = p.run ? '#7d6a5c' : '#5b4a3f';
        g.beginPath();
        g.ellipse(p.x, p.y, 4.5 * z, 2.6 * z, p.h, 0, 7);
        g.fill();
        g.strokeStyle = '#8a6f66';
        g.beginPath();
        g.moveTo(p.x - cx * 4.5 * z, p.y - sx * 4.5 * z);
        g.quadraticCurveTo(
          p.x - cx * 9 * z + sx * 3,
          p.y - sx * 9 * z - cx * 3,
          p.x - cx * 13 * z,
          p.y - sx * 13 * z,
        );
        g.stroke();
        g.strokeStyle = '#5c5148';
        continue;
      }
      if (p.rabbit) {
        // seen from above: a round body, a head with two long ears in a V (dark rims, pink inside) and a white tail; young
        // ones are small. The ears stick out past the body so that a rabbit reads as one at a glance.
        const z = p.grown ? 1.5 : 0.7 + (0.3 * p.weight) / 220;
        g.save();
        g.translate(p.x, p.y);
        g.rotate(p.h);
        g.scale(z, z);
        g.fillStyle = p.run ? '#c29560' : '#a07a50';
        g.beginPath();
        g.ellipse(0, 0, 6, 4, 0, 0, 7);
        g.ellipse(6, 0, 3, 2.5, 0, 0, 7);
        g.fill();
        for (const side of [-1, 1]) {
          g.save();
          g.translate(5.5, side * 1.4);
          g.rotate(side * 2.65); // back and out from the head
          g.fillStyle = '#6b4a2c';
          g.beginPath();
          g.ellipse(5, 0, 5.8, 1.8, 0, 0, 7);
          g.fill();
          g.fillStyle = '#eab5a4';
          g.beginPath();
          g.ellipse(5.2, 0, 4.5, 1, 0, 0, 7);
          g.fill();
          g.restore();
        }
        g.fillStyle = '#f4efe6';
        g.beginPath();
        g.arc(-6, 0, 1.8, 0, 7);
        g.fill();
        g.restore();
        continue;
      }
      if (p.bird) {
        g.save();
        g.translate(p.x, p.y);
        g.rotate(p.h);
        g.fillStyle = '#7a5a44';
        g.beginPath();
        g.ellipse(0, 0, 5, 3, 0, 0, 7);
        g.fill();
        g.fillStyle = '#c4462f';
        g.beginPath();
        g.arc(4, 0, 2.4, 0, 7);
        g.fill();
        g.restore();
        continue;
      }
      const cx = Math.cos(p.h),
        sx = Math.sin(p.h);
      g.fillStyle = p.run ? '#efe3cf' : '#b9a58c';
      g.beginPath();
      g.ellipse(p.x, p.y, 4, 2.4, p.h, 0, 7);
      g.fill();
      g.beginPath();
      g.moveTo(p.x - cx * 4, p.y - sx * 4);
      g.quadraticCurveTo(p.x - cx * 7 + sx * 2, p.y - sx * 7 - cx * 2, p.x - cx * 9, p.y - sx * 9);
      g.stroke();
    }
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
      g.ellipse(b.x, b.y, b.prey === 'rabbit' ? 5 : b.prey === 'rat' ? 3.2 : 2.4, 1.5, 0.4, 0, 7);
      g.fill();
    }
  if (!zoomedOut && S.bodies)
    for (const b of S.bodies) {
      const foodLeft = clamp(b.food / (b.kit ? 6 : 22), 0.25, 1),
        z = b.kit ? 0.6 : 1;
      g.save();
      g.translate(b.x, b.y);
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
        g.fillStyle = 'rgba(196,168,110,.55)';
        g.beginPath();
        g.arc(x, y, 13, 0, 7);
        g.fill();
        g.strokeStyle = 'rgba(120,95,55,.7)';
        g.lineWidth = 2;
        g.stroke();
      }
  }
  if (!zoomedOut) {
    const leafColor = ['#8fc45a', '#6fae4a', '#d08a2e', '#a87a4a'][Math.max(0, seas())];
    for (const c of S.cats)
      if (c.tgt && c.tgt.toy) {
        g.save();
        g.translate(c.tgt.x, c.tgt.y);
        g.rotate(c.id + S.tick * 0.03);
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
  if (zoomedOut)
    TY.forEach((t, i) =>
      drawFadedDots(
        g,
        S.cats.filter(c => c.t === i && !c.mc),
        t.col,
        markerSize(5),
        catOpacity,
      ),
    );
  else
    for (const c of S.cats)
      if (!c.mc) {
        g.globalAlpha = catOpacity(c);
        drawCat(g, c);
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
      if (c.gr > 0 && !c.sleep) {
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
      if (c.wound > 0.15 && !c.sleep) {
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
      if (c.estrus > 0) {
        g.fillStyle = '#ff7aa8';
        g.font = 'bold 11px system-ui';
        g.textAlign = 'center';
        g.fillText('♥', c.x, c.y - s - 6);
        g.textAlign = 'left';
      }
      if (c.carryK) {
        g.fillStyle = '#8a6a4e';
        g.strokeStyle = '#2a1d14';
        g.lineWidth = 0.8;
        g.beginPath();
        g.ellipse(hx, hy, 3.6, 2.2, c.head, 0, 7);
        g.fill();
        g.stroke();
      }
    }
    g.globalAlpha = 1;
  }
  // followed cats on top, then fight clouds, speech bubbles, and the
  // followed cats' yellow rings and names
  for (const c of S.mcs)
    if (!c.mc.end) zoomedOut ? drawDots(g, [c], c.mc.coat, markerSize(6)) : drawCat(g, c);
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
  // nightfall: the map darkens over a tenth of a day around nightStart,
  // stays dark, and lightens over the last 8% of the day; at night,
  // windows glow and cars have headlights
  const dayPoint = (S.tick % DAY) / DAY;
  let darkness = 0;
  {
    const duskTime = nightStart();
    if (dayPoint > duskTime - 0.07 && dayPoint < duskTime + 0.03)
      darkness = (dayPoint - (duskTime - 0.07)) / 0.1;
    else if (dayPoint >= duskTime + 0.03 && dayPoint < 0.92) darkness = 1;
    else if (dayPoint >= 0.92) darkness = 1 - (dayPoint - 0.92) / 0.08;
  }
  if (darkness > 0) {
    g.fillStyle = `rgba(8,14,40,${0.5 * darkness})`;
    g.fillRect(0, 0, W, H);
    if (darkness > 0.6 && !zoomedOut)
      for (let ti = 0; ti < K * K; ti++) {
        const [ox, oy] = tileOrigin(ti),
          L = LY[ti];
        g.fillStyle = 'rgba(255,210,120,.18)';
        g.beginPath();
        g.arc(ox + L.house[0] + 33, oy + L.house[1] + 20, 60, 0, 7);
        g.fill();
      }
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
  // coyotes, then wild animals: dogs have their own drawing; raccoons,
  // opossums, skunks, and foxes share one body plan, to scale (PX_PER_CM),
  // with their own tails, ears, and markings, and eyes that shine at night
  if (zoomedOut) drawFadedDots(g, S.coys, '#c9a57a', markerSize(7), largeOpacity);
  else
    for (const k of S.coys) {
      g.globalAlpha = largeOpacity(k);
      drawCoyote(g, k);
    }
  if (zoomedOut) {
    for (const a of S.wild) drawFadedDots(g, [a], WILD[a.kind].col, markerSize(6), largeOpacity);
  } else
    for (const a of S.wild) {
      g.globalAlpha = largeOpacity(a);
      if (a.kind === 'dog') {
        drawDog(g, a);
        continue;
      }
      const look = WILD[a.kind],
        k = a.kind,
        size = VISITOR_SIZE[k],
        noseY = k === 'fox' || k === 'opossum' ? -16 : -14,
        z = (size.body * PX_PER_CM) / (13 - noseY), // drawn from the nose to the rump at y = 13
        halfWidth = size.halfWidth,
        tailEnd = 13 + (size.tail * PX_PER_CM) / z,
        outline = 1.1 / z;
      g.save();
      g.translate(a.x, a.y);
      g.rotate((a.h || 0) + Math.PI / 2);
      g.scale(z, z);
      g.strokeStyle = '#1a1612';
      g.lineWidth = outline;
      // tail
      g.lineCap = 'round';
      g.strokeStyle =
        k === 'opossum'
          ? '#d9a3a0'
          : k === 'skunk'
            ? '#1c1c1e'
            : k === 'fox'
              ? '#c8642a'
              : look.col;
      g.lineWidth = k === 'skunk' || k === 'fox' ? 6 : k === 'opossum' ? 2 : 4.5;
      g.beginPath();
      g.moveTo(0, 10);
      g.quadraticCurveTo(4, (13 + tailEnd) / 2, 0, tailEnd);
      g.stroke();
      if (k === 'raccoon') {
        g.strokeStyle = '#2a2826';
        g.lineWidth = 4.6;
        g.setLineDash([2.5, 2.5]);
        g.beginPath();
        g.moveTo(0, 12);
        g.quadraticCurveTo(4, (13 + tailEnd) / 2, 0, tailEnd);
        g.stroke();
        g.setLineDash([]);
      }
      if (k === 'fox') {
        g.fillStyle = '#f4efe6';
        g.beginPath();
        g.arc(0, tailEnd, 3, 0, 7);
        g.fill();
      }
      g.lineCap = 'butt';
      g.strokeStyle = '#1a1612';
      g.lineWidth = outline;
      g.fillStyle = 'rgba(0,0,0,.3)';
      g.beginPath();
      g.ellipse(1.5, 4, halfWidth + 0.5, 11, 0, 0, 7);
      g.fill();
      g.fillStyle = look.col;
      g.beginPath();
      g.ellipse(0, 3, halfWidth, 10, 0, 0, 7);
      g.fill();
      g.stroke();
      if (k === 'skunk') {
        g.fillStyle = '#f4f1ea';
        g.fillRect(-1.5, -6, 3, 18);
      }
      if (k === 'fox') {
        // big upright ears with black backs
        g.fillStyle = '#1c1814';
        for (const side of [-1, 1]) {
          g.beginPath();
          g.moveTo(side * 1.4, -10.5);
          g.lineTo(side * 7.6, -14);
          g.lineTo(side * 5.2, -6.5);
          g.closePath();
          g.fill();
          g.stroke();
        }
      }
      g.fillStyle = look.col;
      g.beginPath();
      g.moveTo(-4.5, -5);
      g.lineTo(-4, -11);
      g.lineTo(0, k === 'fox' || k === 'opossum' ? -16 : -14);
      g.lineTo(4, -11);
      g.lineTo(4.5, -5);
      g.closePath();
      g.fill();
      g.stroke();
      if (k === 'raccoon') {
        g.fillStyle = '#24211f';
        g.fillRect(-4.2, -11, 8.4, 2.6);
      }
      if (k === 'opossum') {
        g.fillStyle = '#f0b8b8';
        g.beginPath();
        g.arc(0, -15.5, 1.4, 0, 7);
        g.fill();
      }
      if (k === 'fox') {
        g.fillStyle = '#f4efe6';
        g.beginPath();
        g.moveTo(-3, -9);
        g.lineTo(0, -15);
        g.lineTo(3, -9);
        g.closePath();
        g.fill();
      }
      if (night()) {
        g.fillStyle = '#ffe08a';
        g.beginPath();
        g.arc(-1.8, -10, 1, 0, 7);
        g.arc(1.8, -10, 1, 0, 7);
        g.fill();
      }
      g.restore();
    }
  g.globalAlpha = 1;
  // swooping hawks and owls: a passing shadow
  for (const w of S.swoops) {
    const t = (S.tick - w.t) / 45,
      x = w.x - 60 + 120 * t,
      y = w.y - 30 + 60 * t;
    g.save();
    g.translate(x, y);
    g.rotate(0.46);
    g.globalAlpha = 0.45 * (1 - Math.abs(t - 0.5) * 2) + 0.15;
    g.fillStyle = w.owl ? '#3b3228' : '#2a2420';
    g.beginPath();
    g.moveTo(0, -6);
    g.quadraticCurveTo(-12, -10, -24, -2);
    g.quadraticCurveTo(-10, 0, 0, 4);
    g.quadraticCurveTo(10, 0, 24, -2);
    g.quadraticCurveTo(12, -10, 0, -6);
    g.fill();
    g.beginPath();
    g.ellipse(0, 0, 3.5, 9, 0, 0, 7);
    g.fill();
    g.restore();
  }
}
// the simulation shows speech bubbles and fight clouds through these hooks
// (src/sim/view-hooks.js)
view.say = say;
view.scuffle = scuffle;
