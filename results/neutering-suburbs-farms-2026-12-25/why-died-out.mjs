// Replays the two untreated, isolated Suburban edge maps that died out
// (seeds 1001 and 1005) and prints the number of cats around the days the
// only caretaker stopped or started feeding. About 4 minutes.
//
//   node results/neutering-suburbs-farms-2026-12-25/why-died-out.mjs sim/colony.html
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { buildTestPage } from '../../tools/lib/test-page.mjs';

const html = buildTestPage(readFileSync(process.argv[2], 'utf8')).replace(/<link[^>]+fonts\.(googleapis|gstatic)\.com[^>]*>/g, '');
const pagePath = join(mkdtempSync(join(tmpdir(), 'colony-died-out-')), 'test.html');
writeFileSync(pagePath, html);

// Runs inside the page: [cats, what the caretaker is doing] for each day.
// The settings are those of tools/steady-neutering.mjs, "isolated".
function dailyRecord({ seed, days }) {
  const colony = window.__colony;
  colony.pauseUi();
  Object.assign(colony.P, { rix: 0, imm: 0, dump: 0, tnrMode: 'Off', adopt: false, kitadopt: false, ac: false, land: 'Suburban edge', seed });
  colony.reset();
  const record = [];
  for (let day = 0; day < days; day++) {
    for (const carer of colony.S.carers) carer.rehomeT = Infinity;
    for (let t = 0; t < colony.DAY; t++) colony.step();
    record.push([colony.S.cats.length, colony.S.carers.map((carer) => (carer.vacant ? carer.why : 'feeding')).join(', ')]);
  }
  return record;
}

const browser = await chromium.launch();
await Promise.all(
  [[1001, 640], [1005, 800]].map(async ([seed, days]) => {
    const page = await browser.newPage();
    await page.goto(pathToFileURL(pagePath).href);
    const record = await page.evaluate(dailyRecord, { seed, days });
    const lines = [];
    record.forEach(([, status], day) => {
      if (day === 0 || status === record[day - 1][1]) return;
      const cats = [-2, 0, 2, 4, 6, 8, 12, 16].filter((d) => record[day + d]).map((d) => `${d}: ${record[day + d][0]}`);
      lines.push(`seed ${seed}, day ${day} (year ${(day / 40).toFixed(1)}), caretaker: ${status}; cats by days from then: ${cats.join(', ')}`);
    });
    console.log(lines.join('\n'));
  }),
);
await browser.close();
