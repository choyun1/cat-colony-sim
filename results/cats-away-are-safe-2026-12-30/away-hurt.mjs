// usage: node results/cats-away-are-safe-2026-12-30/away-hurt.mjs <simulator html> <out.jsonl> <seeds, first-last> <years>
// Counts what happens to cats that are away at the vet or clinic (in S.held and
// off the map): new wounds and deaths, with the dogs chasing them; and counts
// at the end the cats missing from the records.
import { appendFileSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { buildTestPage } from '../../tools/lib/test-page.mjs';
const [html, out, seedRange, years, lands = 'Farmstead,Suburban edge,Industrial lot,Old city'] = process.argv.slice(2);
const [first, last] = seedRange.split('-').map(Number);
const page = join(mkdtempSync(join(tmpdir(), 'away-')), 'test.html');
writeFileSync(page, buildTestPage(readFileSync(html, 'utf8')));
const jobs = [];
for (let seed = first; seed <= last; seed++) for (const land of lands.split(',')) jobs.push({ land, seed, years: Number(years) });
const browser = await chromium.launch();
await Promise.all(Array.from({ length: Number(process.env.WORKERS || 4) }, async () => {
  for (let job; (job = jobs.shift()); ) {
    const tab = await browser.newPage();
    await tab.goto(pathToFileURL(page).href);
    const result = await tab.evaluate(({ land, seed, years }) => {
      const colony = window.__colony;
      colony.pauseUi();
      Object.assign(colony.P, { rix: 0, land, seed });
      colony.reset();
      const sum = (table) => Object.values(table).reduce((total, n) => total + n, 0);
      const everyone = () => new Set([...colony.S.cats, ...colony.S.held.map((stay) => stay.c)]).size;
      const start = everyone();
      const missing = () => {
        const { births, arrived, petsIn, adD, kD } = colony.S;
        return start + births + sum(arrived) + petsIn - sum(adD) - sum(kD) - everyone();
      };
      const r = { land, seed, stays: 0, chasedWhileAway: 0, bites: [], deaths: [], defendersWhileAway: 0, missing: 0 };
      const seen = new Set(), chased = new Set(), defended = new Set();
      for (let t = 0; t < years * colony.year; t++) {
        const onMap = new Set(colony.S.cats);
        const away = colony.S.held.filter((stay) => !onMap.has(stay.c)).map((stay) => ({ stay, wound: stay.c.wound }));
        for (const { stay } of away) {
          if (!seen.has(stay)) { seen.add(stay); r.stays++; }
          if (!chased.has(stay) && colony.S.wild.some((a) => a.chase === stay.c)) { chased.add(stay); r.chasedWhileAway++; }
          if (!defended.has(stay) && colony.S.cats.some((c) => c.tgt && c.tgt.k === 'defend' && c.tgt.o === stay.c)) { defended.add(stay); r.defendersWhileAway++; }
        }
        colony.step();
        const nowOn = new Set(colony.S.cats);
        for (const { stay, wound } of away) {
          if (stay.c.dead) r.deaths.push([colony.S.tick, stay.c.dead, stay.why || 'trap']);
          else if (stay.c.wound > wound && !nowOn.has(stay.c)) r.bites.push([colony.S.tick, stay.why || 'trap']);
        }
      }
      r.missing = missing();
      return r;
    }, job);
    await tab.close();
    appendFileSync(out, JSON.stringify(result) + '\n');
  }
}));
await browser.close();
