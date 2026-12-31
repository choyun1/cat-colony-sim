// Fuzz test: random settings, then checks that the colony stays sane.
//
//   node tools/fuzz.mjs [simulator html] [runs] [days] [fuzz seed]
//   defaults:  sim/colony.html, 16 runs, 20 days each, fuzz seed 1
//
// Prints "ISSUES {}" when every check passed; otherwise ISSUES lists each
// kind of problem with how often it happened and the first example. It is
// a new script written 2026-12-20 to replace the lost fuzz.js. The old
// script's list of checks is lost, so this list is new:
//
// Settings: each run picks a landscape, a climate, a starting mix, a TNR
// mode, the other choice buttons, every on/off toggle (on with chance
// 0.7), and every slider the page shows, within that slider's own min,
// max, and step (map grid size k is held to 1 or 2 to keep runs short).
// The picks come from a generator seeded by the fuzz seed, so a failing
// run can be repeated exactly; each run prints its settings.
//
// Checks, after every simulated day, on every living cat unless said otherwise:
//   non-finite     any number in the state S that is NaN or infinite
//                  (anywhere in S, not only on cats);
//   off-map        position outside the map;
//   energy-range   energy E above 100 or below -100. E can dip below 0
//                  between ticks (a fight, a car, or giving birth subtracts
//                  energy after the cat's own update); the cat turns the
//                  deficit into body condition at its next update, so only
//                  a large deficit is flagged. Hydration hyd must stay in
//                  0..1;
//   duplicate-id   two cats in S.cats with the same id;
//   in-water       the same cat standing on water at two daily checks in
//                  a row (a cat may wade or be caught by a flood briefly);
//   stalled        a thin weaned cat (body condition below 0.8) that
//                  stays within 20 px of one spot for two full days
//                  (1,200 ticks) without a break, checked every 10 ticks, while
//                  not nesting, held by a person, in a trap, or nursing.
//                  This is the failure the v75 route fixes addressed:
//                  hungry cats pacing on a stream bank. The check used to
//                  compare positions once a day, always at the same tick,
//                  which also flagged cats that roam all day but are back
//                  in the same bed at each check (17 of 20 flags on fuzz
//                  seed 1; NOTES.md, 2026-12-20). Well-fed cats that doze
//                  for days by a full bowl are not flagged.
//   cats-do-not-add-up  living cats, on the map or away at the vet or for
//                  neutering, are not the cats at the start plus those
//                  born, arrived, and abandoned here, minus every death and
//                  exit in the tallies by cause (S.adD and S.kD). A death
//                  counted twice or not at all, or a cat that appears or
//                  vanishes without a record, is flagged on the day it
//                  happens. Later days are flagged only if the gap changes.
//                  Two opposite errors on one day cancel out and are missed.
//   adopter-after-dark  an adopter on the map at night, checked every tick;
//                  they should be back at the road before nightfall.
// Uncaught page errors are reported too.
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { buildTestPage } from './lib/test-page.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const simulatorPath = process.argv[2] || join(here, '..', 'sim', 'colony.html');
const runs = Number(process.argv[3] || 16);
const days = Number(process.argv[4] || 20);
const fuzzSeed = Number(process.argv[5] || 1);

const pageHtml = buildTestPage(readFileSync(simulatorPath, 'utf8')).replace(
  /<link[^>]+fonts\.(googleapis|gstatic)\.com[^>]*>/g,
  ''
);
const pagePath = join(mkdtempSync(join(tmpdir(), 'colony-fuzz-')), 'test.html');
writeFileSync(pagePath, pageHtml);
const pageUrl = pathToFileURL(pagePath).href;

// mulberry32, the same small generator the simulator uses, for the picks
function seededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const issues = {};
const note = (kind, example) => {
  if (!issues[kind]) issues[kind] = { count: 0, first: example };
  issues[kind].count++;
};

const browser = await chromium.launch();
for (let run = 0; run < runs; run++) {
  const page = await browser.newPage();
  page.on('pageerror', (e) => note('page-error', `run ${run}: ${e.message}`));
  await page.goto(pageUrl, { waitUntil: 'load' });

  // Read the page's own choices and slider ranges, then pick settings.
  const choices = await page.evaluate(() => {
    const group = (id) => [...document.querySelectorAll(`#${id} button`)].map((b) => b.dataset.v);
    const sliders = [...document.querySelectorAll('input[type=range]')]
      .filter((el) => el.id in window.__colony.P && !['bruns', 'bdays'].includes(el.id))
      .map((el) => ({ key: el.id, min: +el.min, max: +el.max, step: +el.step }));
    const toggles = [...document.querySelectorAll('[id^="t_"]')].map((el) => el.id.slice(2));
    return {
      land: group('lands'), climate: group('climates'), preset: group('presets'), season0: group('seasons0'),
      tnrMode: group('tnrModes'), prior: group('priors'), pref: group('prefs'), sliders, toggles,
    };
  });
  const random = seededRandom(fuzzSeed * 100003 + run);
  const pick = (list) => list[Math.floor(random() * list.length)];
  const settings = { seed: 1 + Math.floor(random() * 99999), rix: 0, mc: random() < 0.3 };
  for (const key of ['land', 'climate', 'preset', 'season0', 'tnrMode', 'prior', 'pref']) settings[key] = pick(choices[key]);
  for (const key of choices.toggles) settings[key] = random() < 0.7;
  for (const { key, min, max, step } of choices.sliders) {
    const top = key === 'k' ? 2 : max;
    settings[key] = +(min + step * Math.floor(random() * (Math.round((top - min) / step) + 1))).toFixed(4);
  }
  if (random() < 0.2) settings.crQuit = 0.25;
  if (random() < 0.2) settings.crRel = 0.55;
  console.error(`run ${run}: ${JSON.stringify(settings)}`);

  const found = await page.evaluate(({ settings, days }) => {
    const colony = window.__colony;
    colony.pauseUi();
    Object.assign(colony.P, settings);
    colony.reset();
    const out = [];
    const flag = (kind, text) => out.push({ kind, text: `day ${colony.S.tick / colony.DAY | 0}: ${text}` });
    const nonFinite = (root) => {
      const seen = new Set(), stack = [[root, 'S']];
      while (stack.length) {
        const [v, path] = stack.pop();
        if (typeof v === 'number') { if (!Number.isFinite(v)) return path + ' = ' + v; continue; }
        if (!v || typeof v !== 'object' || seen.has(v) || ArrayBuffer.isView(v)) continue;
        seen.add(v);
        if (v instanceof Map) { for (const [k, x] of v) stack.push([x, `${path}.get(${k})`]); continue; }
        if (v instanceof Set) continue;
        for (const k of Object.keys(v)) if (k !== 'astarMs') stack.push([v[k], `${path}.${k}`]);
      }
      return null;
    };
    const lateAdopters = new Set(); // flagged once each
    const total = (counts) => Object.values(counts).reduce((sum, count) => sum + count, 0);
    const catsAtStart = colony.S.cats.length;
    let lastGap = 0; // cats found minus cats expected, at the last daily check
    const checkCatCount = () => {
      const { cats, held, births, arrived, petsIn, adD, kD } = colony.S;
      const onMap = new Set(cats.filter((cat) => !cat.dead));
      // A cat stays on the map until the tick after it is taken away, so it can be in both lists.
      const away = held.filter((stay) => !stay.c.dead && !onMap.has(stay.c)).length;
      const joined = births + total(arrived) + petsIn;
      const gone = total(adD) + total(kD);
      const gap = onMap.size + away - (catsAtStart + joined - gone);
      if (gap !== lastGap)
        flag('cats-do-not-add-up', `${catsAtStart} at the start + ${joined} joined - ${gone} died or left = ${catsAtStart + joined - gone} cats, but there are ${onMap.size + away} (${onMap.size} on the map, ${away} away)`);
      lastGap = gap;
    };
    const lastSeen = new Map(); // cat id -> {wet}
    // cat id -> {x, y, since, flagged}: where a thin cat's current stay began, and the tick it began
    const stays = new Map();
    // two days: thin cats can sleep or shelter from rain in one spot for a day and a half (NOTES.md, 2026-12-20)
    const stallTicks = 2 * colony.DAY;
    const checkStay = (cat) => {
      const nursing = (cat.litter || []).some((k) => !k.dead && k.age < colony.weanAge);
      const exempt = cat.nest || cat.held || cat.inTrap || nursing;
      const stay = stays.get(cat.id);
      if (exempt || cat.bc >= 0.8 || cat.age < colony.weanAge) { stays.delete(cat.id); return; }
      if (!stay || Math.hypot(stay.x - cat.x, stay.y - cat.y) >= 20) { stays.set(cat.id, { x: cat.x, y: cat.y, since: colony.S.tick, flagged: false }); return; }
      if (!stay.flagged && colony.S.tick - stay.since >= stallTicks) {
        stay.flagged = true;
        flag('stalled', `cat ${cat.id} at (${cat.x.toFixed(0)}, ${cat.y.toFixed(0)}) since day ${stay.since / colony.DAY | 0}, body condition ${cat.bc.toFixed(2)}`);
      }
    };
    for (let day = 1; day <= days; day++) {
      for (let t = 0; t < colony.DAY; t++) {
        colony.step();
        for (const person of colony.S.hum)
          if (person.kind === 'adopt' && colony.night() && !lateAdopters.has(person)) {
            lateAdopters.add(person);
            flag('adopter-after-dark', `at (${person.x.toFixed(0)}, ${person.y.toFixed(0)}), here for ${person.age} ticks`);
          }
        if (t % 10 === 0) for (const cat of colony.S.cats) if (!cat.dead) checkStay(cat);
      }
      const S = colony.S, { W, H } = colony.map;
      checkCatCount();
      const bad = nonFinite(S);
      if (bad) flag('non-finite', bad);
      const ids = new Set();
      for (const cat of S.cats) {
        if (cat.dead) continue;
        const who = `cat ${cat.id} at (${cat.x.toFixed(0)}, ${cat.y.toFixed(0)})`;
        if (ids.has(cat.id)) flag('duplicate-id', who);
        ids.add(cat.id);
        if (!(cat.x >= 0 && cat.x <= W && cat.y >= 0 && cat.y <= H)) flag('off-map', who);
        if (!(cat.E >= -100 && cat.E <= 100)) flag('energy-range', `${who} E=${cat.E}`);
        if (cat.hyd != null && !(cat.hyd >= 0 && cat.hyd <= 1)) flag('energy-range', `${who} hyd=${cat.hyd}`);
        const wet = colony.water(cat.x, cat.y);
        const prev = lastSeen.get(cat.id);
        if (prev && prev.wet && wet) flag('in-water', who);
        lastSeen.set(cat.id, { wet });
      }
    }
    return { issues: out, cats: colony.S.cats.length };
  }, { settings, days });
  for (const { kind, text } of found.issues) note(kind, `run ${run} (seed ${settings.seed}, ${settings.land}): ${text}`);
  console.error(`run ${run}: ${found.cats} cats after ${days} days, ${found.issues.length} issues`);
  await page.close();
}
await browser.close();
console.log('ISSUES', JSON.stringify(issues, null, 1));
process.exit(Object.keys(issues).length ? 1 : 0);
