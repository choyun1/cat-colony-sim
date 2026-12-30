// Batch runs: many colonies, run headless in Chromium, and paired
// comparisons between two batches.
//
//   node tools/batch.mjs run <simulator html> <out.jsonl> [options]
//   node tools/batch.mjs compare <a.jsonl> <b.jsonl>
//
// This is a new tool, written 2026-12-21. It is not the lost
// batch_default.js or cmp.py from the old session (docs/HANDOFF.md), and
// its output is not the same format, although it follows the same ideas.
//
// "run" loads the simulator page with the test hook
// (tools/lib/test-page.mjs), one fresh page per map, pauses the page's own
// loop, applies the settings, calls reset() and steps the simulation. It
// runs in Chromium, the same engine as the golden traces, because Node and
// Chromium round Math.sin, exp, log and similar functions differently in
// the last bit, so a map run in Node drifts away from the same map in the
// browser (NOTES.md, 2026-12-21).
//
// Options:
//   --lands a,b,...   landscapes (default: Farmstead, Suburban edge,
//                     Industrial lot, Old city)
//   --seeds 1001-1008 map seeds, a range or a list (default 1001-1008)
//   --years 6         simulated years per map (a year is 4 seasons of
//                     P.slen days; at the default slen of 10, 40 days)
//   --set key=value   change one setting from the page's defaults
//                     (repeatable; numbers and true/false are parsed)
// The defaults make the 32-map Default test: 4 landscapes x 8 seeds, 6
// years each. WORKERS (default 4) sets how many maps run at once. Maps
// already in <out.jsonl> are skipped, so an interrupted run can be resumed.
//
// Each map is one JSON line:
//   land, seed, settings (the ones changed), years_run, secs;
//   summary  the page's own end-of-run summary (runStats, the table the
//            in-page batch shows), from daily headcounts over the whole run;
//   years    one snapshot per simulated year of the state's counters
//            (every number, list of up to 12 numbers, or table of numbers
//            directly in S, such as births, deaths by cause, adD, kD, adT).
//            They are CUMULATIVE since the start, as in the old format:
//            years 3 to 6 is years[5] minus years[2];
//   seas     one snapshot per season: cats, adults, kittens, neutered
//            adults, and cats of each personality type; since 2026-12-24
//            also adult toms, adults with FeLV, with FIV and thin ones (body
//            condition under 0.8), cats away at the clinic to be neutered
//            (atClinic; the other counts leave them out), mice on the map, the adults' average
//            traits, cats by coat color (black or blue, tabby, orange or
//            cream, tortie or calico; "white" counts those with any white,
//            whatever the color), and foodOut, the food put out in bowls
//            since the start, in energy points;
//   minC, maxC (fewest and most cats on any day), extinct (day the last
//            cat died, or null).
//
// "compare" pairs the maps of two batches by landscape and seed and, for
// each summary measure, prints the mean of A, the mean of B, and the mean
// of the paired differences B minus A with its standard error (the
// standard deviation of the differences divided by the square root of the
// number of pairs). |difference| / SE of 2 or more is marked "*".
import { readFileSync, writeFileSync, appendFileSync, existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { buildTestPage } from './lib/test-page.mjs';

const DEFAULT_LANDS = ['Farmstead', 'Suburban edge', 'Industrial lot', 'Old city'];

function parseOptions(args) {
  const options = { lands: DEFAULT_LANDS, seeds: range('1001-1008'), years: 6, set: {} };
  for (let i = 0; i < args.length; i++) {
    const [flag, value] = [args[i], args[i + 1]];
    if (flag === '--lands') options.lands = value.split(',');
    else if (flag === '--seeds') options.seeds = range(value);
    else if (flag === '--years') options.years = Number(value);
    else if (flag === '--set') {
      const at = value.indexOf('=');
      const [key, raw] = [value.slice(0, at), value.slice(at + 1)];
      options.set[key] = raw === 'true' ? true : raw === 'false' ? false : raw !== '' && !isNaN(raw) ? Number(raw) : raw;
    } else throw new Error(`unknown option ${flag}`);
    i++;
  }
  return options;
}

function range(text) {
  return text.split(',').flatMap((part) => {
    const [a, b] = part.split('-').map(Number);
    return b === undefined ? [a] : Array.from({ length: b - a + 1 }, (_, i) => a + i);
  });
}

// Runs inside the page: one map, start to end.
async function runMap(page, { land, seed, set, years }) {
  return page.evaluate(
    ({ land, seed, set, years }) => {
      const colony = window.__colony;
      colony.pauseUi();
      Object.assign(colony.P, { rix: 0 }, set, { land, seed });
      colony.reset();
      const S = () => colony.S;
      const TRAITS = ['esc', 'cau', 'soc', 'tame', 'play', 'spd', 'sen', 'learn', 'ab'];
      const counters = () => {
        const out = {};
        for (const [key, value] of Object.entries(S())) {
          if (key.startsWith('_') || key === 'astarMs') continue; // caches and timing, not counts
          if (typeof value === 'number') out[key] = value;
          else if (Array.isArray(value) && value.length <= 12 && value.every((v) => typeof v === 'number')) out[key] = value.slice();
          else if (value && value.constructor === Object && Object.values(value).every((v) => typeof v === 'number')) out[key] = { ...value };
        }
        return out;
      };
      const season = () => {
        const cats = S().cats;
        const adults = cats.filter((c) => c.age >= colony.adultAge);
        const ty = colony.TY.map(() => 0);
        for (const c of cats) ty[c.t]++;
        const count = (list, test) => list.filter(test).length;
        const traits = {};
        for (const trait of TRAITS) traits[trait] = adults.length ? adults.reduce((sum, c) => sum + c.tr[trait], 0) / adults.length : null;
        const coats = { black: 0, tabby: 0, orange: 0, tortie: 0, white: 0 };
        for (const c of cats) {
          const name = c.coat.name;
          coats[/tortie|torbie|calico/.test(name) ? 'tortie' : /orange|cream/.test(name) ? 'orange' : /tabby/.test(name) ? 'tabby' : 'black']++;
          if (c.coat.white) coats.white++;
        }
        return {
          cats: cats.length, adults: adults.length, kits: cats.length - adults.length, neut: count(adults, (c) => c.neut), ty,
          toms: count(adults, (c) => !c.fem), felv: count(adults, (c) => c.felv), fiv: count(adults, (c) => c.fiv), thin: count(adults, (c) => c.bc < 0.8),
          atClinic: (S().held || []).length, mice: S().mice || 0, foodOut: Math.round(foodOut), traits, coats,
        };
      };
      // Food put out: every rise of more than 5 energy in one tick in all
      // bowls together, with the food taken in for the night counted as
      // still there. What was eaten in that same tick is missed.
      let foodOut = 0;
      const inBowls = () => S().act.reduce((sum, bowl) => sum + bowl.stock + (bowl.stash || 0), 0);
      let bowlsBefore = inBowls();
      const step = () => {
        colony.step();
        const now = inBowls();
        if (now - bowlsBefore > 5) foodOut += now - bowlsBefore;
        bowlsBefore = now;
      };
      // what weaned cats are doing, sampled 8 times a day; meals counted every tick
      const beh = { n: 0, level: 0, rest: 0, hidden: 0, asleep: 0, hide: 0, home: 0, perch: 0, food: 0, hunt: 0, play: 0, E: 0, bc: 0, thin: 0, E15: 0, ill: 0, outside: 0, meals: 0, thinAdults: 0, nAdults: 0, bcAdults: 0, coyote: 0, crowd: 0, ge50: 0 };
      const levels = [0, 1, 2, 3, 4].map(() => [0, 0, 0, 0, 0, 0, 0, 0]), lastIll = new Map();
      const byYear = [], lastMeal = new Map();
      const tickMeals = () => {
        const s = S();
        for (const c of s.cats) {
          if (c.age < colony.weanAge) continue;
          const last = lastMeal.get(c.id);
          if (c.ateT !== last) { if (last !== undefined && c.ateT - last > 25) beh.meals++; lastMeal.set(c.id, c.ateT); }
        }
      };
      const sample = () => {
        for (const c of S().cats) {
          if (c.dead || c.age < colony.weanAge) continue;
          const k = c.tgt ? c.tgt.k : '';
          { // by stress level: samples, resting, resting out of sight, playing, energy, thin, well samples, new flu
            const L = c.stress.level, g = L < 20 ? 0 : L < 35 ? 1 : L < 50 ? 2 : L < 70 ? 3 : 4, a = levels[g];
            a[0]++; if ((c.sleep || !c.moving) && !c.inTrap) { a[1]++; if (colony.outOfSightAt(c.x, c.y)) a[2]++; }
            if (k === 'play') a[3]++; a[4] += c.E; if (c.bc < 0.8) a[5]++;
            const was = lastIll.get(c.id); if (was && !was[0]) { levels[was[1]][6]++; if (c.uri > 0) levels[was[1]][7]++; }
            lastIll.set(c.id, [c.uri > 0, g]);
          }
          beh.n++; beh.level += c.stress.level; beh.coyote += c.stress.from.coyote; beh.crowd += c.stress.from.crowd; if (c.stress.level >= 50) beh.ge50++; beh.E += c.E; beh.bc += c.bc;
          if (c.bc < 0.8) beh.thin++;
          if (c.E < 15) beh.E15++;
          if (c.uri > 0) beh.ill++;
          if (c.age >= colony.adultAge) { beh.nAdults++; beh.bcAdults += c.bc; if (c.bc < 0.8) beh.thinAdults++; }
          const hid = colony.outOfSightAt(c.x, c.y);
          if (hid) beh.outside++; // out of sight at any time, resting or not
          if ((c.sleep || !c.moving) && !c.inTrap) { beh.rest++; if (hid) beh.hidden++; }
          if (c.sleep) beh.asleep++;
          if (k === 'hide') beh.hide++; if (k === 'home') beh.home++; if (k === 'perch') beh.perch++;
          if (k === 'stn') beh.food++; if (k === 'prey') beh.hunt++; if (k === 'play') beh.play++;
        }
      };
      const daysPerSeason = colony.P.slen;
      const totalDays = years * 4 * daysPerSeason;
      const samples = [];
      const out = { years: [], seas: [season()], minC: S().cats.length, maxC: S().cats.length, extinct: null };
      for (let day = 1; day <= totalDays; day++) {
        for (let t = 0; t < colony.DAY; t++) { step(); tickMeals(); if (t % (colony.DAY / 8) === 0) sample(); }
        const n = S().cats.length;
        samples.push(n);
        out.minC = Math.min(out.minC, n);
        out.maxC = Math.max(out.maxC, n);
        if (n === 0 && out.extinct === null) out.extinct = day;
        if (day % daysPerSeason === 0) out.seas.push(season());
        if (day % (4 * daysPerSeason) === 0) { out.years.push(counters()); byYear.push({ ...beh }); }
      }
      out.beh = byYear; out.levels = levels;
      out.summary = colony.runStats(samples);
      return out;
    },
    { land, seed, set, years }
  );
}

async function runBatch(simulatorPath, outPath, options) {
  const html = buildTestPage(readFileSync(simulatorPath, 'utf8')).replace(/<link[^>]+fonts\.(googleapis|gstatic)\.com[^>]*>/g, '');
  const pagePath = join(mkdtempSync(join(tmpdir(), 'colony-batch-')), 'test.html');
  writeFileSync(pagePath, html);
  const pageUrl = pathToFileURL(pagePath).href;
  const done = new Set(existsSync(outPath) ? readFileSync(outPath, 'utf8').split('\n').filter(Boolean).map((line) => { const r = JSON.parse(line); return r.land + '|' + r.seed; }) : []);
  const jobs = [];
  for (const seed of options.seeds) for (const land of options.lands) if (!done.has(land + '|' + seed)) jobs.push({ land, seed });
  console.error(`${jobs.length} maps to run (${done.size} already in ${outPath}), ${options.years} years each`);
  const browser = await chromium.launch();
  let next = 0;
  const worker = async () => {
    while (next < jobs.length) {
      const job = jobs[next++];
      const page = await browser.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto(pageUrl, { waitUntil: 'load' });
      const t0 = Date.now();
      const result = await runMap(page, { ...job, set: options.set, years: options.years });
      await page.close();
      if (errors.length) throw new Error(`${job.land} ${job.seed}: page errors: ${errors.join(' | ')}`);
      const secs = (Date.now() - t0) / 1000;
      appendFileSync(outPath, JSON.stringify({ land: job.land, seed: job.seed, settings: options.set, years_run: options.years, secs, ...result }) + '\n');
      console.error(`${job.land} ${job.seed}: ${result.summary['Cats at the end']} cats at the end, ${secs.toFixed(0)} s`);
    }
  };
  await Promise.all(Array.from({ length: Number(process.env.WORKERS || 4) }, worker));
  await browser.close();
}

function compare(pathA, pathB) {
  const read = (path) => new Map(readFileSync(path, 'utf8').split('\n').filter(Boolean).map((line) => { const r = JSON.parse(line); return [r.land + '|' + r.seed, r]; }));
  const [A, B] = [read(pathA), read(pathB)];
  const keys = [...A.keys()].filter((k) => B.has(k));
  if (!keys.length) throw new Error('no maps in common (maps are paired by landscape and seed)');
  const measures = Object.keys(A.get(keys[0]).summary);
  const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const fmt = (v) => (Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 10 ? v.toFixed(1) : v.toFixed(3));
  console.log(`A: ${pathA}\nB: ${pathB}\n${keys.length} pairs (by landscape and seed); B minus A, mean ± standard error of the paired differences\n`);
  const rows = measures.map((m) => {
    const a = keys.map((k) => A.get(k).summary[m]);
    const b = keys.map((k) => B.get(k).summary[m]);
    const d = b.map((v, i) => v - a[i]);
    const md = mean(d);
    const se = d.length > 1 ? Math.sqrt(d.reduce((s, v) => s + (v - md) ** 2, 0) / (d.length - 1) / d.length) : NaN;
    const flag = se > 0 && Math.abs(md) / se >= 2 ? '*' : se === 0 && md !== 0 ? '*' : '';
    return [m, fmt(mean(a)), fmt(mean(b)), `${md >= 0 ? '+' : ''}${fmt(md)} ± ${fmt(se)}`, flag];
  });
  const widths = [0, 1, 2, 3].map((i) => Math.max(...rows.map((r) => r[i].length), ['measure', 'A', 'B', 'B - A'][i].length));
  const line = (r) => r.slice(0, 4).map((c, i) => (i ? c.padStart(widths[i]) : c.padEnd(widths[i]))).join('  ') + ' ' + (r[4] || '');
  console.log(line(['measure', 'A', 'B', 'B - A']));
  for (const r of rows) console.log(line(r));
  console.log('\n* |B - A| is at least 2 standard errors from zero');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [mode, ...rest] = process.argv.slice(2);
  if (mode === 'run' && rest.length >= 2) await runBatch(rest[0], rest[1], parseOptions(rest.slice(2)));
  else if (mode === 'compare' && rest.length === 2) compare(rest[0], rest[1]);
  else {
    console.error('usage: node tools/batch.mjs run <simulator html> <out.jsonl> [--lands a,b] [--seeds 1001-1008] [--years 6] [--set key=value]\n       node tools/batch.mjs compare <a.jsonl> <b.jsonl>');
    process.exit(2);
  }
}
