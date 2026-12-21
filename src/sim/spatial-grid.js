//# The spatial grid that lets a cat check only what is near it.
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

import { CELL, clamp } from './constants.js';
import { S } from './shared-state.js';
import { W, H } from './map/tiles.js';

// ---------- spatial grid ----------
let GC, GR;
export let gCat, gPrey, gWild, gHum, gWalk, gCoy;
const mkGrid = () => Array.from({ length: GC * GR }, () => []);
export function gInit() {
  GC = Math.ceil(W / CELL);
  GR = Math.ceil(H / CELL);
  gCat = mkGrid();
  gPrey = mkGrid();
  gWild = mkGrid();
  gHum = mkGrid();
  gWalk = mkGrid();
  gCoy = mkGrid();
}
// everything within r of (x,y) from a grid: lets a cat check only the people and animals near it, not every one on the map
export function nearList(g, x, y, r) {
  const out = [];
  near(g, x, y, r, o => {
    out.push(o);
  });
  return out;
}
export function fillAgents() {
  gFill(gWild, S.wild || []);
  gFill(gHum, S.hum || []);
  gFill(gWalk, S.walk || []);
  gFill(gCoy, S.coys || []);
}
export function gFill(g, list) {
  // emptying only the cells that hold something is faster and leaves the grid the same (NOTES.md, 2026-12-21)
  for (const a of g) if (a.length) a.length = 0;
  for (const o of list) {
    if (o.dead || o.gone) continue;
    g[clamp((o.y / CELL) | 0, 0, GR - 1) * GC + clamp((o.x / CELL) | 0, 0, GC - 1)].push(o);
  }
}
export function near(g, x, y, r, fn) {
  const x0 = clamp(((x - r) / CELL) | 0, 0, GC - 1),
    x1 = clamp(((x + r) / CELL) | 0, 0, GC - 1),
    y0 = clamp(((y - r) / CELL) | 0, 0, GR - 1),
    y1 = clamp(((y + r) / CELL) | 0, 0, GR - 1),
    r2 = r * r;
  for (let cy = y0; cy <= y1; cy++)
    for (let cx = x0; cx <= x1; cx++) {
      const a = g[cy * GC + cx];
      for (let i = 0; i < a.length; i++) {
        const o = a[i];
        if (o.dead || o.gone) continue;
        const dx = o.x - x,
          dy = o.y - y,
          d2 = dx * dx + dy * dy;
        if (d2 <= r2 && fn(o, d2) === false) return;
      }
    }
}
