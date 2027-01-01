// Measures the homes on Suburban edge maps in two versions of the simulator
// (docs/design/varied-homes.md): how many, how large, how close to other
// buildings, and on how many maps everything stayed in its place.
//
//   node tools/home-sizes.mjs <before/src> [<after/src>] [<first seed>] [<last seed>]
//
// Needs no browser: it only builds the maps. Seconds.
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [before, after = 'src', first = 1001, last = 1060] = process.argv.slice(2);
if (!before) {
  console.error('usage: node tools/home-sizes.mjs <before/src> [<after/src>] [<first>] [<last>]');
  process.exit(1);
}
const middle = ({ x, y, w, h }) => [Math.round(x + w / 2), Math.round(y + h / 2)];
const sum = numbers => numbers.reduce((total, number) => total + number, 0);
// the space between two rectangles, px; below 0 if they overlap
const gapBetween = (a, b) =>
  Math.max(a.x - b.x - b.w, b.x - a.x - a.w, a.y - b.y - b.h, b.y - a.y - a.h);

async function measure(folder) {
  const load = file => import(pathToFileURL(resolve(folder, 'sim', file)).href),
    { P } = await load('constants.js'),
    { reset } = await load('reset.js'),
    tiles = await load('map/tiles.js'),
    { inRoad } = await load('routing.js'),
    maps = [];
  P.land = 'Suburban edge';
  for (P.seed = Number(first); P.seed <= Number(last); P.seed++) {
    reset();
    const [layout] = tiles.LY,
      homes = layout.sheds.filter(({ k }) => k === 'house'),
      // before this change it covered this much everywhere
      caretakers = tiles.caretakersBox?.(layout) ?? {
        x: layout.house[0] - 70,
        y: layout.house[1] - 44,
        w: 140,
        h: 86,
      };
    maps.push({
      homes,
      gaps: homes.flatMap(home =>
        [caretakers, ...layout.sheds]
          .filter(other => other !== home)
          .map(other => gapBetween(home, other)),
      ),
      onRoad: homes.filter(({ x, y, w, h }) =>
        Array.from({ length: 81 }, (_, i) => [(i % 9) / 8, Math.floor(i / 9) / 8]).some(
          ([across, down]) => inRoad(x + across * w, y + down * h),
        ),
      ).length,
      homePlaces: JSON.stringify(homes.map(middle)),
      otherPlaces: JSON.stringify([
        layout.trees.map(tree => tree.map(Math.round)),
        layout.stn,
        layout.sheds.filter(({ k }) => k !== 'house').map(middle),
      ]),
    });
  }
  const homes = maps.flatMap(map => map.homes);
  console.log(`${folder}: ${maps.length} maps`, {
    homes: homes.length,
    meanArea: Math.round(sum(homes.map(({ w, h }) => w * h)) / homes.length),
    closerThan12: maps.flatMap(map => map.gaps).filter(gap => gap < 12 - 1e-6).length,
    smallestSide: Math.round(Math.min(...homes.flatMap(({ w, h }) => [w, h]))),
    smallestGap: Number(Math.min(...maps.flatMap(map => map.gaps)).toFixed(1)),
    onRoad: sum(maps.map(map => map.onRoad)),
  });
  return maps;
}
const old = await measure(before),
  now = await measure(after),
  sameHomes = old.filter((map, i) => map.homePlaces === now[i].homePlaces),
  sameAll = sameHomes.filter(map => now[old.indexOf(map)].otherPlaces === map.otherPlaces);
console.log(`every home in the same place: ${sameHomes.length} maps`);
console.log(`trees, bowls, and sheds too: ${sameAll.length} maps`);
