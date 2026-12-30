// Counts coyote stress events, and how many were followed within 6 hours (300
// ticks) by a coyote picking that cat as its target. Observation only: it adds
// no random draws and changes nothing the simulation reads.
// usage: node results/cat-stress-review-2026-12-30/coyote-events.mjs <page.html> <landscape> <seed> <days>
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { buildTestPage } from '../../tools/lib/test-page.mjs';

const [page, land, seed, days] = process.argv.slice(2);
let html = fs.readFileSync(page, 'utf8');
const eventCall = 'stressEvent(c, "coyote");';
if (html.split(eventCall).length !== 2) throw new Error('coyote stress event not found once');
html = html.replace(eventCall, () => `{ const before = c.stress.last.coyote; stressEvent(c, "coyote"); if (c.stress.last.coyote !== before) window.__events.push({ cat: c, tick: S.tick, distance: dist, targeted: false }); }`);
const targeting = html.match(/let target = null, bestDist = 170[\s\S]*?\n(\s*)if \(target\) \{/);
if (!targeting) throw new Error('coyote targeting code not found');
html = html.replace(targeting[0], () => targeting[0] + ' if (isCat) for (const e of window.__events) if (e.cat === target && S.tick - e.tick < 300) e.targeted = true;');

const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'coyote-')), 'page.html');
fs.writeFileSync(file, buildTestPage(html));
const browser = await chromium.launch();
const tab = await browser.newPage();
await tab.addInitScript(() => { window.__events = []; });
await tab.goto(pathToFileURL(file).href);
const result = await tab.evaluate(({ land, seed, days }) => {
  const colony = window.__colony;
  colony.pauseUi();
  Object.assign(colony.P, { rix: 0, land, seed });
  colony.reset();
  window.__events = [];
  for (let tick = 0; tick < days * colony.DAY; tick++) colony.step();
  const distances = window.__events.map(e => e.distance).sort((a, b) => a - b);
  return { events: distances.length, targeted: window.__events.filter(e => e.targeted).length, medianDistance: distances[distances.length >> 1] };
}, { land, seed: +seed, days: +days });
console.log(`${land} ${seed}, ${days} days: ${result.events} coyote stress events, ${result.targeted} then targeted, median distance ${result.medianDistance?.toFixed(0)} px`);
await browser.close();
