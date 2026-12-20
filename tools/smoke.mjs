// UI smoke test: does the page load and keep working with drawing on?
//
//   node tools/smoke.mjs [simulator html]      (default sim/colony.html)
//
// Prints "errors []" when nothing went wrong. It is a new script written
// 2026-12-20 to replace the lost ui4.js; it does not reproduce that
// script's exact steps. What it does, in a real (headless) Chromium page:
//
// 1. Loads the page and lets it run on its own for 3 seconds.
// 2. For every landscape: picks it, presses Generate map, sets the top
//    speed, lets it run and draw for 4 seconds, clicks the middle of the
//    map (selects whatever is there), presses Track, then Skip 10 days and
//    waits for the skip to finish.
// 3. Clicks every toggle twice, every climate, TNR mode, starting mix and
//    overlay button, then Restart, and lets it run.
// 4. Drawing check: for two maps, runs 3 days twice from the same seed,
//    once with the page paused (as in batch runs) and once drawing the map,
//    the panels and the charts after every tick, and compares the full
//    state hashes (tools/lib/fingerprint.js). They must be equal: drawing
//    must never change the simulation.
//
// Any uncaught page error, console error, or unequal hash is reported.
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { buildTestPage } from './lib/test-page.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const simulatorPath = process.argv[2] || join(here, '..', 'sim', 'colony.html');
const fingerprintSource = readFileSync(join(here, 'lib', 'fingerprint.js'), 'utf8');

const pageHtml = buildTestPage(readFileSync(simulatorPath, 'utf8')).replace(
  /<link[^>]+fonts\.(googleapis|gstatic)\.com[^>]*>/g,
  ''
);
const pagePath = join(mkdtempSync(join(tmpdir(), 'colony-smoke-')), 'test.html');
writeFileSync(pagePath, pageHtml);
const pageUrl = pathToFileURL(pagePath).href;

const errors = [];
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1400, height: 1000 }, acceptDownloads: true });

async function openPage() {
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push('page error: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console error: ' + m.text()); });
  await page.goto(pageUrl, { waitUntil: 'load' });
  return page;
}
const clickAll = async (page, selector) => {
  for (const button of await page.locator(selector).all()) {
    if (await button.isVisible() && await button.isEnabled()) await button.click();
  }
};
const waitForSkip = (page) => page.waitForFunction(() => document.getElementById('hBusy').hidden, null, { timeout: 120000 });

// 1 and 2: every landscape, drawing on
const page = await openPage();
await page.waitForTimeout(3000);
const landscapes = await page.locator('#lands button').allTextContents();
for (const land of landscapes) {
  await page.locator('#lands button', { hasText: land }).first().click();
  await page.click('#gen');
  for (let i = 0; i < 4; i++) await page.click('#spd');
  await page.waitForTimeout(4000);
  const box = await page.locator('#map').boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  if (await page.locator('#inspTrack').isVisible()) await page.click('#inspTrack');
  await page.click('#ff');
  await waitForSkip(page);
  console.error(`${land}: ok so far (${errors.length} errors)`);
}

// 3: every toggle, climate, TNR mode, mix and overlay button
await page.locator('[id^="t_"]').first().waitFor();
await clickAll(page, '[id^="t_"]');
await clickAll(page, '[id^="t_"]');
for (const group of ['#climates', '#tnrModes', '#presets', '#ovbar']) await clickAll(page, `${group} button`);
await page.click('#reset');
await page.waitForTimeout(3000);
console.error(`buttons: ok so far (${errors.length} errors)`);
await page.close();

// 4: drawing must not change the simulation
for (const [land, seed] of [['Suburban edge', 3001], ['Old city', 3002]]) {
  const hashes = [];
  for (const drawing of [false, true]) {
    const p = await openPage();
    await p.addScriptTag({ content: fingerprintSource });
    hashes.push(await p.evaluate(async ({ land, seed, drawing }) => {
      const c = window.__colony;
      c.pauseUi();
      Object.assign(c.P, { land, seed, rix: 0 });
      c.reset();
      if (drawing) c.drawOnlyLoop();
      for (let t = 0; t < 3 * c.DAY; t++) {
        c.step();
        if (drawing) { c.draw(); if (t % 8 === 0) { c.ui(); c.drawCharts(); c.updateInsp(); } }
      }
      return (await window.__fingerprint()).hash;
    }, { land, seed, drawing }));
    await p.close();
  }
  if (hashes[0] !== hashes[1]) errors.push(`drawing changed the simulation: ${land} seed ${seed} (paused ${hashes[0].slice(0, 12)}, drawing ${hashes[1].slice(0, 12)})`);
  console.error(`drawing check ${land}: ${hashes[0] === hashes[1] ? 'same state' : 'DIFFERENT'}`);
}

await browser.close();
console.log('errors', JSON.stringify(errors));
process.exit(errors.length ? 1 : 0);
