// Neuters a fixed share of the intact cats every half year, to compare the
// simulator with the population model of Miller et al. 2014 (PLOS ONE
// 9(11):e113553; docs/SOURCES.md, "Related work").
//
//   node tools/steady-neutering.mjs <simulator html> <out.jsonl> [options]
//
// Options (lists are separated by commas):
//   --rates 0,10,20,30,40,50   percent of intact cats neutered each round
//   --conditions isolated,newcomers
//                     isolated: no strays and no abandoned pets (imm and
//                     dump 0); newcomers: the page's defaults
//   --lands "Old city"     --seeds 1001-1008
//   --warmup 4        years before the first round
//   --years 20        years from the first round to the end
//   --keep-rank       do not halve a neutered cat's rank (cat.dom)
//   --rehoming        let caretakers find homes for cats (off by default,
//                     only for checking this script against batch.mjs)
//
// The simulator's code is not changed. The script steps the page through
// the test hook (tools/lib/test-page.mjs) and marks cats as neutered from
// outside. In each round, every intact cat of adult age (0.45 YEAR, about
// 5.4 months) is neutered with the given chance. The draw is a hash of map
// seed, round, and cat id, not the simulator's SR(), so a round uses up none
// of the simulation's random numbers, and a cat neutered at 10% would also
// be neutered at 20%.
//
// Neutering sets the same fields as the simulator's own (step.js,
// trust.js), except that the cat is not vaccinated and not taken away for a
// night, because in Miller 2014 neutering changes only breeding. Turned off,
// because that model has none of them: the TNR program and neutering by
// caretakers (tnrMode), adoption (adopt, kitadopt), animal control (ac) and
// caretakers finding homes (no setting; rehomeT is pushed out of reach).
//
// Each map is one JSON line. days: one list per day of [cats, adults,
// neutered adults, intact adult queens, intact females of any age]. years:
// the state's cumulative counters after each year. rounds: [intact adults,
// neutered] per round. version: which simulator ran, as in tools/batch.mjs.
//
// Maps already in <out.jsonl> are skipped, so an interrupted run can be
// resumed, and more rates, conditions, landscapes, or seeds can be added. If
// any map in the file came from another version of the simulator, another
// --warmup, --years, --keep-rank, or --rehoming, or other settings for its
// condition, or does not say (no version before 2026-12-31), the script names
// what differs and stops before it runs anything.
import { readFileSync, writeFileSync, appendFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { describeVersion, linesToResume, versionOf } from './lib/batch-file.mjs';
import { buildTestPage } from './lib/test-page.mjs';

const CONDITIONS = { isolated: { imm: 0, dump: 0 }, newcomers: {} };
const PEOPLE_OFF = { tnrMode: 'Off', adopt: false, kitadopt: false, ac: false };

const range = (text) =>
  text.split(',').flatMap((part) => {
    const [a, b] = part.split('-').map(Number);
    return b === undefined ? [a] : Array.from({ length: b - a + 1 }, (_, i) => a + i);
  });

function parseOptions(args) {
  const options = {
    rates: [0, 10, 20, 30, 40, 50],
    conditions: Object.keys(CONDITIONS),
    lands: ['Old city'],
    seeds: range('1001-1008'),
    warmup: 4,
    years: 20,
    rehoming: false,
    keepRank: false,
  };
  for (let i = 0; i < args.length; i++) {
    const flag = args[i];
    if (flag === '--rehoming') options.rehoming = true;
    else if (flag === '--keep-rank') options.keepRank = true;
    else if (flag === '--rates') options.rates = args[++i].split(',').map(Number);
    else if (flag === '--conditions') options.conditions = args[++i].split(',');
    else if (flag === '--lands') options.lands = args[++i].split(',');
    else if (flag === '--seeds') options.seeds = range(args[++i]);
    else if (flag === '--warmup') options.warmup = Number(args[++i]);
    else if (flag === '--years') options.years = Number(args[++i]);
    else throw new Error(`unknown option ${flag}`);
  }
  for (const c of options.conditions) if (!CONDITIONS[c]) throw new Error(`unknown condition ${c}`);
  return options;
}

// Runs inside the page: one map, start to end.
function runMap({ land, seed, set, rate, warmup, years, rehoming, keepRank }) {
  const colony = window.__colony;
  colony.pauseUi();
  Object.assign(colony.P, { rix: 0 }, set, { land, seed });
  colony.reset();
  // a number from 0 to 1 that depends only on the three inputs
  const chance = (a, b, c) => {
    let hash = 2166136261;
    for (const v of [a, b, c]) {
      hash = Math.imul(hash ^ v, 16777619);
      hash = Math.imul(hash ^ (hash >>> 15), 2246822507);
      hash = Math.imul(hash ^ (hash >>> 13), 3266489909);
      hash ^= hash >>> 16;
    }
    return (hash >>> 0) / 4294967296;
  };
  const counters = () => {
    const out = {};
    for (const key of ['births', 'grew', 'petsIn', 'adT', 'queenT', 'dispersed', 'tomsIn', 'handTNR', 'trapCaught', 'acVisits', 'rehomed', 'litters']) out[key] = colony.S[key] || 0;
    for (const key of ['arrived', 'neutered', 'adopted']) out[key] = colony.S[key].reduce((a, b) => a + b, 0);
    for (const key of ['adD', 'kD']) out[key] = { ...colony.S[key] };
    return out;
  };
  const daysPerYear = 4 * colony.P.slen;
  const out = { days: [], years: [], rounds: [] };
  for (let day = 0; day < (warmup + years) * daysPerYear; day++) {
    const sinceStart = day - warmup * daysPerYear;
    if (sinceStart >= 0 && sinceStart % (daysPerYear / 2) === 0) {
      let intact = 0;
      let done = 0;
      for (const cat of colony.S.cats) {
        if (cat.dead || cat.neut || cat.age < colony.adultAge) continue;
        intact++;
        if (chance(seed, out.rounds.length, cat.id) * 100 >= rate) continue;
        done++;
        cat.neut = true;
        if (!keepRank) cat.dom *= 0.5;
        cat.estrus = 0;
        cat.preg = 0;
        cat.suitors = null;
      }
      out.rounds.push([intact, done]);
    }
    if (!rehoming) for (const carer of colony.S.carers || []) carer.rehomeT = Infinity;
    for (let t = 0; t < colony.DAY; t++) colony.step();
    const cats = colony.S.cats;
    const adults = cats.filter((c) => c.age >= colony.adultAge);
    out.days.push([
      cats.length,
      adults.length,
      adults.filter((c) => c.neut).length,
      adults.filter((c) => c.fem && !c.neut).length,
      cats.filter((c) => c.fem && !c.neut).length,
    ]);
    if ((day + 1) % daysPerYear === 0) out.years.push(counters());
  }
  return out;
}

const [simulatorPath, outPath, ...rest] = process.argv.slice(2);
if (!outPath) {
  console.error('usage: node tools/steady-neutering.mjs <simulator html> <out.jsonl> [options]; see the top of the file');
  process.exit(2);
}
const options = parseOptions(rest);
const pageBytes = readFileSync(simulatorPath);
const version = versionOf(pageBytes);
// What a map's line says about how it was made, besides the version.
const madeWith = ({ condition }) => ({
  settings: { ...PEOPLE_OFF, ...CONDITIONS[condition] },
  warmup: options.warmup,
  years_after: options.years,
  keepRank: options.keepRank,
  rehoming: options.rehoming,
});
const linesBefore = linesToResume(outPath, version, madeWith);
const html = buildTestPage(pageBytes.toString('utf8')).replace(/<link[^>]+fonts\.(googleapis|gstatic)\.com[^>]*>/g, '');
const pagePath = join(mkdtempSync(join(tmpdir(), 'colony-neutering-')), 'test.html');
writeFileSync(pagePath, html);
const keyOf = (r) => [r.condition, r.rate, r.land, r.seed].join('|');
const finished = new Set(linesBefore.map(keyOf));
const jobs = [];
for (const rate of options.rates)
  for (const condition of options.conditions)
    for (const land of options.lands)
      for (const seed of options.seeds) if (!finished.has(keyOf({ condition, rate, land, seed }))) jobs.push({ condition, rate, land, seed });
console.error(`${jobs.length} maps to run (${finished.size} already in ${outPath}), on ${describeVersion(version)}`);
if (!jobs.length) process.exit(0);
const browser = await chromium.launch();
let next = 0;
const worker = async () => {
  while (next < jobs.length) {
    const job = jobs[next++];
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(pathToFileURL(pagePath).href, { waitUntil: 'load' });
    const t0 = Date.now();
    const { warmup, years, rehoming, keepRank } = options;
    const saved = madeWith(job);
    const result = await page.evaluate(runMap, { ...job, set: saved.settings, warmup, years, rehoming, keepRank });
    await page.close();
    if (errors.length) throw new Error(`${keyOf(job)}: page errors: ${errors.join(' | ')}`);
    const secs = Math.round((Date.now() - t0) / 1000);
    appendFileSync(outPath, JSON.stringify({ ...job, ...saved, version, secs, ...result }) + '\n');
    console.error(`${keyOf(job)}: ${result.days.at(-1)[0]} cats at the end, ${secs} s`);
  }
};
await Promise.all(Array.from({ length: Number(process.env.WORKERS || 4) }, worker));
await browser.close();
