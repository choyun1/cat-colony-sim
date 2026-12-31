//# The spatial grid that lets a cat check only what is near it.
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

// @ts-check
import { CELL, clamp } from './constants.js';
import { S } from './shared-state.js';
import { W, H } from './map/tiles.js';

// ---------- spatial grid ----------
// The map is cut into square cells CELL px on a side. Each grid is one
// array per cell, listing the animals or people standing in it, so a
// search near a point looks only at the few cells around it instead of
// at every animal on the map.
let /** @type {number} */ gridCols, /** @type {number} */ gridRows;
export let /** @type {Cat[][]} */ catGrid,
  /** @type {Prey[][]} */ preyGrid,
  /** @type {WildAnimal[][]} */ wildGrid,
  /** @type {Person[][]} */ peopleGrid,
  /** @type {Person[][]} */ walkerGrid,
  /** @type {WildAnimal[][]} */ coyoteGrid;
const makeGrid = () => Array.from({ length: gridCols * gridRows }, () => []);

// Builds empty grids sized to the current map; reset() calls it after
// making a new map.
export function initGrids() {
  gridCols = Math.ceil(W / CELL);
  gridRows = Math.ceil(H / CELL);
  catGrid = makeGrid();
  preyGrid = makeGrid();
  wildGrid = makeGrid();
  peopleGrid = makeGrid();
  walkerGrid = makeGrid();
  coyoteGrid = makeGrid();
}

// Everything within radius of (x, y) in a grid, as a list: lets a cat
// check only the people and animals near it, not every one on the map.
/**
 * @template {GridItem} T
 * @param {T[][]} grid
 * @param {number} x
 * @param {number} y
 * @param {number} radius
 * @returns {T[]}
 */
export function nearList(grid, x, y, radius) {
  /** @type {T[]} */
  const found = [];
  near(grid, x, y, radius, item => {
    found.push(item);
  });
  return found;
}

// Refills the grids of wild animals, people, dog walkers, and coyotes from
// their lists in the colony state. (Cats and prey are filled in step.)
export function fillAgents() {
  fillGrid(wildGrid, S.wild || []);
  fillGrid(peopleGrid, S.hum || []);
  fillGrid(walkerGrid, S.walk || []);
  fillGrid(coyoteGrid, S.coys || []);
}

// Empties a grid, then puts each living item of the list into the cell
// under its position (positions off the map go into the nearest edge
// cell).
/**
 * @template {GridItem} T
 * @param {T[][]} grid
 * @param {T[]} list
 */
export function fillGrid(grid, list) {
  // emptying only the cells that hold something is faster and leaves the grid the same (NOTES.md, 2026-12-21)
  for (const cell of grid) if (cell.length) cell.length = 0;
  for (const item of list) {
    if (item.dead || item.gone) continue;
    const row = clamp((item.y / CELL) | 0, 0, gridRows - 1),
      col = clamp((item.x / CELL) | 0, 0, gridCols - 1);
    grid[row * gridCols + col].push(item);
  }
}

// Takes one item out of a grid before the next refill. It looks in the cell
// under the item's position, so call it before the item moves.
/**
 * @template {GridItem} T
 * @param {T[][]} grid
 * @param {T} item
 */
export function removeFromGrid(grid, item) {
  const row = clamp((item.y / CELL) | 0, 0, gridRows - 1),
    col = clamp((item.x / CELL) | 0, 0, gridCols - 1),
    cell = grid[row * gridCols + col],
    index = cell.indexOf(item);
  if (index >= 0) cell.splice(index, 1);
}

// Calls visit(item, squaredDistance) for every living item within radius
// of (x, y). If visit returns false the search stops early.
/**
 * @template {GridItem} T
 * @param {T[][]} grid
 * @param {number} x
 * @param {number} y
 * @param {number} radius
 * @param {(item: T, squaredDistance: number) => boolean | void} visit
 */
export function near(grid, x, y, radius, visit) {
  // the block of cells that the circle can touch
  const firstCol = clamp(((x - radius) / CELL) | 0, 0, gridCols - 1),
    lastCol = clamp(((x + radius) / CELL) | 0, 0, gridCols - 1),
    firstRow = clamp(((y - radius) / CELL) | 0, 0, gridRows - 1),
    lastRow = clamp(((y + radius) / CELL) | 0, 0, gridRows - 1),
    radiusSquared = radius * radius;
  for (let row = firstRow; row <= lastRow; row++)
    for (let col = firstCol; col <= lastCol; col++) {
      const cell = grid[row * gridCols + col];
      // a plain index loop: this is one of the hottest loops in the sim
      for (let i = 0; i < cell.length; i++) {
        const item = cell[i];
        if (item.dead || item.gone) continue;
        // compare squared distances, which skips a square root per item
        const dx = item.x - x,
          dy = item.y - y,
          squaredDistance = dx * dx + dy * dy;
        if (squaredDistance <= radiusSquared && visit(item, squaredDistance) === false) return;
      }
    }
}
