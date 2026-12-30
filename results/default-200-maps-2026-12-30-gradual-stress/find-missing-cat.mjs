// usage: node results/default-200-maps-2026-12-30-gradual-stress/find-missing-cat.mjs   (from the repo root, about a minute)
// Replays Old city 1035 to the tick where its cats stop adding up, and prints
// the cat that went missing and the street dogs that were chasing it from 30 ticks before.
// Run it on the simulator at 3f06f86.
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { buildTestPage } from '../../tools/lib/test-page.mjs';

const LAST_TICK = 178947;
const page = join(mkdtempSync(join(tmpdir(), 'missing-cat-')), 'test.html');
writeFileSync(page, buildTestPage(readFileSync('sim/colony.html', 'utf8')));
const browser = await chromium.launch();
const tab = await browser.newPage();
await tab.goto(pathToFileURL(page).href);
const lines = await tab.evaluate((lastTick) => {
  const colony = window.__colony;
  colony.pauseUi();
  Object.assign(colony.P, { rix: 0, land: 'Old city', seed: 1035 });
  colony.reset();
  const sum = (table) => Object.values(table).reduce((total, n) => total + n, 0);
  const everyone = () => [...new Set([...colony.S.cats, ...colony.S.held.map((stay) => stay.c)])];
  const start = everyone().length;
  // cats the records say there should be, minus the cats there are
  const missing = () => {
    const { births, arrived, petsIn, adD, kD } = colony.S;
    return start + births + sum(arrived) + petsIn - sum(adD) - sum(kD) - everyone().length;
  };
  const lines = [];
  while (colony.S.tick < lastTick) {
    const before = everyone();
    const chases = colony.S.wild.filter((animal) => animal.kind === 'dog' && animal.chase);
    if (colony.S.tick > lastTick - 30)
      for (const dog of chases) {
        const cat = dog.chase;
        lines.push(`tick ${colony.S.tick}: a dog is ${Math.hypot(dog.x - cat.x, dog.y - cat.y).toFixed(0)} px from cat ${cat.id}, ${cat.held ? 'which is away at the vet or clinic' : 'on the map'}`);
      }
    const missingBefore = missing();
    colony.step();
    if (missing() !== missingBefore)
      for (const cat of before.filter((c) => !everyone().includes(c) && c.held))
        lines.push(`tick ${colony.S.tick} (day ${(colony.S.tick / colony.DAY).toFixed(1)}): cat ${cat.id} is gone, "${cat.dead}", and its death is not in the records (missing: ${missing()})`);
  }
  return lines;
}, LAST_TICK);
console.log(lines.join('\n'));
await browser.close();
