// Build dashboard/index.html, the results page at /results/ on the live
// site, from the raw output of one batch.
//
//   node tools/build-results.mjs            write dashboard/index.html
//   node tools/build-results.mjs --check    exit 1 if the page is not what
//                                           the batch and the files in
//                                           dashboard/ build
//
// dashboard/source.json names the batch: its file (from "tools/batch.mjs
// run", plain or gzipped), the commit of the simulator it ran on and the
// date. To show a new batch, change that file, and build again.
//
// This script does all the arithmetic; dashboard/charts.js only draws. The
// page is dashboard/page.template.html with the numbers and charts.js put
// in. "All" is all maps together. How each number is defined is said on
// the page beside it.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';

const root = fileURLToPath(new URL('..', import.meta.url));
const pagePath = join(root, 'dashboard', 'index.html');
const LANDS = ['Farmstead', 'Suburban edge', 'Industrial lot', 'Old city'];
const TYPES = ['Bully', 'Gremlin', 'Bold', 'Mellow', 'Loner', 'Hider']; // in the order of TY in src/sim/constants.js
const EXITS = ['Adopted', 'Dispersed', 'Removed']; // left the map alive
const DAYS_PER_YEAR = 40; // 4 seasons of 10 days, the default

const sum = (list) => list.reduce((total, v) => total + v, 0);
const mean = (list) => (list.length ? sum(list) / list.length : null);
const round = (v, digits = 4) => (v == null ? null : Number(v.toFixed(digits)));

// The value below which a share q of the list lies, in a straight line
// between the two nearest values.
export function quantile(list, q) {
  const sorted = [...list].sort((a, b) => a - b);
  const position = (sorted.length - 1) * q;
  const low = Math.floor(position);
  return sorted[low] + (position - low) * ((sorted[low + 1] ?? sorted[low]) - sorted[low]);
}

// Two-sided 95% points of Student's t, by degrees of freedom; between the
// listed ones the next lower is used, which makes the interval a bit wide.
const T95 = [[1, 12.706], [2, 4.303], [3, 3.182], [4, 2.776], [5, 2.571], [6, 2.447], [7, 2.365], [8, 2.306], [9, 2.262], [10, 2.228], [12, 2.179], [15, 2.131], [20, 2.086], [24, 2.064], [30, 2.042], [40, 2.021], [60, 2.0], [99, 1.984], [120, 1.98], [399, 1.966]];
// Mean over maps with its 95% interval: { mean, low, high, maps }. Maps
// without a value (null) are left out.
export function meanWithInterval(values) {
  const list = values.filter((v) => v != null && Number.isFinite(v));
  const average = mean(list);
  if (list.length < 2) return { mean: round(average), low: null, high: null, maps: list.length };
  const deviation = Math.sqrt(sum(list.map((v) => (v - average) ** 2)) / (list.length - 1));
  const half = (T95.filter(([df]) => df <= list.length - 1).at(-1)[1] * deviation) / Math.sqrt(list.length);
  return { mean: round(average), low: round(average - half), high: round(average + half), maps: list.length };
}

function addUp(tables) {
  const total = {};
  for (const table of tables) for (const [key, value] of Object.entries(table || {})) total[key] = (total[key] || 0) + value;
  return total;
}
const without = (table, keys) => Object.fromEntries(Object.entries(table).filter(([key]) => !keys.includes(key)));

function numbersFor(maps) {
  const last = (map) => map.years.at(-1); // counters since the start
  const years = maps[0].years.length;
  const seasons = maps[0].seas.length;
  const adultYears = (map) => last(map).adT / (last(map).tick / years);
  const allAdultYears = sum(maps.map(adultYears));
  const perMapYear = (total) => round(total / maps.length / years);
  const adultGone = addUp(maps.map((map) => last(map).adD));
  const kittenGone = addUp(maps.map((map) => last(map).kD));
  const total = (key) => sum(maps.map((map) => last(map)[key] || 0));

  const overTime = {};
  for (const key of ['cats', 'adults', 'kits', 'mice'])
    overTime[key] = Array.from({ length: seasons }, (_, i) => {
      const values = maps.map((map) => map.seas[i][key]);
      return [0.1, 0.25, 0.5, 0.75, 0.9].map((q) => round(quantile(values, q), 1));
    });
  // Shares over time are of all adults (or cats) on all maps together
  const shareOfAdults = (key, i) => {
    const adults = sum(maps.map((map) => map.seas[i].adults));
    return adults ? round(sum(maps.map((map) => map.seas[i][key])) / adults) : null;
  };
  const health = {};
  for (const key of ['felv', 'fiv', 'thin', 'neut', 'toms']) health[key] = Array.from({ length: seasons }, (_, i) => shareOfAdults(key, i));
  const types = Array.from({ length: years + 1 }, (_, year) => {
    const counts = TYPES.map((_, t) => sum(maps.map((map) => map.seas[year * 4].ty[t])));
    return counts.map((n) => round(n / (sum(counts) || 1)));
  });
  const coatShares = (i) => {
    const counts = addUp(maps.map((map) => map.seas[i].coats));
    const cats = sum(maps.map((map) => map.seas[i].cats)) || 1;
    return Object.fromEntries(Object.entries(counts).map(([key, n]) => [key, round(n / cats)]));
  };
  const traits = {};
  for (const trait of Object.keys(maps[0].seas[0].traits)) {
    const pairs = maps.map((map) => [map.seas[0].traits[trait], map.seas.at(-1).traits[trait]]).filter(([, end]) => end != null);
    traits[trait] = { start: round(mean(pairs.map(([start]) => start))), end: round(mean(pairs.map(([, end]) => end))), change: meanWithInterval(pairs.map(([start, end]) => end - start)) };
  }

  const strays = sum(maps.map((map) => sum(last(map).arrived))) - total('tomsIn');
  const died = (table) => sum(Object.values(without(table, EXITS)));
  const gone = (cause) => (adultGone[cause] || 0) + (kittenGone[cause] || 0);
  const flows = {
    in: { 'Born here': total('births'), 'Strays arriving': strays, 'Young toms arriving': total('tomsIn'), 'Abandoned pets': total('petsIn') },
    out: { 'Kittens dying': died(kittenGone), 'Adults dying': died(adultGone), 'Leaving the map': gone('Dispersed'), 'Adopted': gone('Adopted'), 'Taken by animal control': gone('Removed') },
  };
  for (const side of Object.values(flows)) for (const key in side) side[key] = perMapYear(side[key]);

  const endShare = (map, key) => (map.seas.at(-1).adults ? map.seas.at(-1)[key] / map.seas.at(-1).adults : null);
  // kills per adult-day x 365: a day in the sim is one real day of behavior
  const killsPerCatYear = (map, kinds) => (sum(kinds.map((kind) => last(map).kills[kind] || 0)) / (adultYears(map) * DAYS_PER_YEAR)) * 365;
  const foodOut = sum(maps.map((map) => map.seas.at(-1).foodOut));
  const ends = maps.map((map) => map.seas.at(-1).cats);
  const start = mean(maps.map((map) => map.seas[0].cats));
  return {
    maps: maps.length,
    overTime,
    health,
    types,
    coats: { start: coatShares(0), end: coatShares(seasons - 1) },
    traits,
    fates: {
      start: round(start, 1), low: round(quantile(ends, 0.1), 1), median: round(quantile(ends, 0.5), 1), high: round(quantile(ends, 0.9), 1),
      grew: maps.filter((map) => map.seas.at(-1).cats > 1.25 * map.seas[0].cats).length,
      shrank: maps.filter((map) => map.seas.at(-1).cats < 0.75 * map.seas[0].cats).length,
      under10: maps.filter((map) => map.minC < 10).length,
      diedOut: maps.filter((map) => map.extinct != null).length,
    },
    adultYears: round(allAdultYears, 0),
    adultDeaths: Object.fromEntries(Object.entries(without(adultGone, EXITS)).map(([cause, n]) => [cause, { count: n, rate: round((100 * n) / allAdultYears, 2) }])),
    kittenFates: { 'Grew up': total('grew'), ...kittenGone },
    flows,
    kills: Object.fromEntries(['mouse', 'rat', 'rabbit', 'bird'].map((kind) => [kind, meanWithInterval(maps.map((map) => killsPerCatYear(map, [kind])))])),
    foodLost: Object.fromEntries([['Raccoons, opossums, and skunks', 'raided'], ['Rats', 'ratAte'], ['Spoiled by rain', 'spoiled']].map(([name, key]) => [name, round(total(key) / foodOut)])),
    // one point per map and year: [cats on average, food put out per cat a day]
    food: maps.flatMap((map) =>
      map.years.map((_, year) => {
        const cats = mean(map.seas.slice(year * 4, year * 4 + 5).map((s) => s.cats));
        return cats ? [round(cats, 1), round((map.seas[year * 4 + 4].foodOut - map.seas[year * 4].foodOut) / DAYS_PER_YEAR / cats, 1), map.seed, year + 1] : null;
      }).filter(Boolean)
    ),
    reality: {
      kittens: meanWithInterval(maps.map((map) => map.summary['Kittens surviving to adulthood'])),
      litters: meanWithInterval(maps.map((map) => map.summary['Litters per breeding queen per year'])),
      litterSize: meanWithInterval(maps.map((map) => (last(map).litters ? last(map).births / last(map).litters : null))),
      ageAtDeath: meanWithInterval(maps.map((map) => (last(map).adDied >= 10 ? map.summary['Average age at death, adults (years)'] : null))),
      felv: meanWithInterval(maps.map((map) => endShare(map, 'felv'))),
      fiv: meanWithInterval(maps.map((map) => endShare(map, 'fiv'))),
      mammals: meanWithInterval(maps.map((map) => killsPerCatYear(map, ['mouse', 'rat', 'rabbit']))),
      birds: meanWithInterval(maps.map((map) => killsPerCatYear(map, ['bird']))),
    },
  };
}

// Cats at the start + joined - gone must equal the cats at the end on every
// map, or a flow is missing from the page. Cats away at the clinic to be
// neutered are not on the map but have not left it. The first batch with
// traits (results/default-2026-12-24) does not say how many those were, only
// whether there were any: its last counters have an empty list "held" if not.
// source.json can list maps where the simulator is known to have counted a
// death twice ("countedTwice": land, seed, deaths, and why) or not at all
// ("notCounted", the same fields); any other difference stops the build.
function checkFlows(map, { countedTwice = [], notCounted = [] }) {
  const deathsListed = (list) => list.find(({ land, seed }) => land === map.land && seed === map.seed)?.deaths ?? 0;
  const end = map.years.at(-1);
  const joined = end.births + sum(end.arrived) + end.petsIn;
  const gone = sum(Object.values(end.adD)) + sum(Object.values(end.kD));
  const expected = map.seas[0].cats + joined - gone + deathsListed(countedTwice) - deathsListed(notCounted);
  const { cats, atClinic } = map.seas.at(-1);
  const missing = expected - cats;
  const right = atClinic != null ? missing === atClinic : end.held ? missing === 0 : missing > 0;
  if (!right) throw new Error(`${map.land} ${map.seed}: the flows give ${expected} cats at the end, the map has ${cats} and ${atClinic ?? 'an unknown number'} at the clinic`);
}

export function buildResults() {
  const source = JSON.parse(readFileSync(join(root, 'dashboard', 'source.json'), 'utf8'));
  const raw = readFileSync(join(root, source.batch));
  const maps = (source.batch.endsWith('.gz') ? gunzipSync(raw) : raw).toString('utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line));
  maps.sort((a, b) => LANDS.indexOf(a.land) - LANDS.indexOf(b.land) || a.seed - b.seed);
  if (new Set(maps.map((map) => map.years_run)).size !== 1) throw new Error('the maps ran for different numbers of years');
  if (maps.some((map) => Object.keys(map.settings).length)) throw new Error('the page describes default settings, but this batch changed some');
  if (!maps[0].seas[0].traits) throw new Error('this batch was run before batches saved traits, coats and food; run it again');
  maps.forEach((map) => checkFlows(map, source));
  const data = { source, years: maps[0].years_run, types: TYPES, lands: { All: numbersFor(maps) } };
  for (const land of LANDS) data.lands[land] = numbersFor(maps.filter((map) => map.land === land));
  const read = (name) => readFileSync(join(root, 'dashboard', name), 'utf8');
  return read('page.template.html')
    .replace('/* @include data */', () => JSON.stringify(data).replaceAll('<', '\\u003c'))
    .replace('/* @include charts.js */', () => read('charts.js').trimEnd());
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const page = buildResults();
  if (process.argv.includes('--check')) {
    if (page !== readFileSync(pagePath, 'utf8')) {
      console.error('dashboard/index.html is not what tools/build-results.mjs builds; run it and commit the page');
      process.exit(1);
    }
    console.log('dashboard/index.html matches its batch');
  } else {
    writeFileSync(pagePath, page);
    console.log(`wrote dashboard/index.html (${page.length} characters)`);
  }
}
