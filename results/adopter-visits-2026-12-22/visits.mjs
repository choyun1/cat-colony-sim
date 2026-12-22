// How long adopters stay, and whether any are there after dark: 1 year per
// map, one line of results per map. Run from the repository root:
//   node results/adopter-visits-2026-12-22/visits.mjs <simulator html>
// The Mix map repeats Farmstead here, and the "Match landscape" climate
// repeats Midwest, so NOTES.md counts each pair once.
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { buildTestPage } from '../../tools/lib/test-page.mjs';

const pagePath = join(mkdtempSync(join(tmpdir(), 'adopters-')), 'test.html');
writeFileSync(pagePath, buildTestPage(readFileSync(process.argv[2], 'utf8')).replace(/<link[^>]+fonts[^>]*>/g, ''));
const pageUrl = pathToFileURL(pagePath).href;
const browser = await chromium.launch();
const first = await browser.newPage();
await first.goto(pageUrl);
const choices = await first.evaluate(() =>
  Object.fromEntries(['lands', 'climates'].map((id) => [id, [...document.querySelectorAll(`#${id} button`)].map((b) => b.dataset.v)])),
);
const jobs = [
  ...choices.lands.map((land) => ({ land, seed: 1001 })),
  ...choices.climates.map((climate) => ({ land: 'Suburban edge', climate, seed: 1002 })),
];
let next = 0;
const worker = async () => {
  while (next < jobs.length) {
    const job = jobs[next++];
    const page = await browser.newPage();
    await page.goto(pageUrl);
    const result = await page.evaluate((job) => {
      const c = window.__colony;
      c.pauseUi();
      Object.assign(c.P, job, { rate: 2 });
      c.reset();
      const stay = new Map(); // adopter -> ticks on the map
      let ticksAfterDark = 0;
      for (let t = 0; t < c.year; t++) {
        c.step();
        for (const person of c.S.hum)
          if (person.kind === 'adopt') {
            stay.set(person, (stay.get(person) || 0) + 1);
            if (c.night()) ticksAfterDark++;
          }
      }
      const ticks = [...stay.values()];
      return {
        visits: ticks.length,
        meanStay: Math.round(ticks.reduce((a, b) => a + b, 0) / ticks.length),
        maxStay: Math.max(...ticks),
        ticksAfterDark,
        tookACat: [...stay.keys()].filter((person) => person.took).length,
      };
    }, job);
    console.log(JSON.stringify({ ...job, ...result }));
    await page.close();
  }
};
await Promise.all([1, 2, 3, 4].map(worker));
await browser.close();
