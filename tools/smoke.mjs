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
//    speed, lets it run, and draw for 4 seconds, clicks the middle of the
//    map (selects whatever is there), presses Track, then Skip 10 days, and
//    waits for the skip to finish.
// 3. Clicks every toggle twice, every climate, TNR mode, starting mix, and
//    overlay button, then Restart, and lets it run. The options sit in two
//    panels (Map options, Sim options), and the sim options in groups, so
//    it opens each one first.
// 4. Opens every tab, every dashboard view and period and every chapter of
//    How it works, on a computer screen and at phone width (390 px), and
//    checks that each shows something and that the page is never wider than
//    the screen. Checks that the dashboard's sum of cats that joined and
//    left comes to the number of cats alive, and that an address ending in
//    #reality opens that tab.
// 5. Drawing check: for two maps, runs 3 days twice from the same seed,
//    once with the page paused (as in batch runs) and once drawing the map,
//    the panels, and the charts after every tick, and compares the full
//    state hashes (tools/lib/fingerprint.js). They must be equal: drawing
//    must never change the simulation. Also checks that a cat resting where a
//    shed's front wall is drawn is moved up onto the roof while the map is
//    drawn, that shadows and lit windows change with the time of day, and
//    that no shadow falls on the crown of a single tree.
// 6. Dashboard sum, tick by tick: steps one map for 20 to 60 days with many
//    abandoned pets and immigrants, and after every tick that changes who
//    is on the map checks the sum from step 4 again. Fails too if the run
//    had no arrivals, litters, or cats picked up by a caretaker, because
//    then it checked nothing.
// 7. A cat that is away is safe: puts a dog in mid-chase on top of a cat
//    that has just been taken to the vet or clinic, again and again until
//    the cat is back, and checks that the cat is alive, that no new wound
//    appeared while it was away, and that the dog gave up the chase.
// 8. Cards tell the truth: a followed cat that left, or was removed by
//    animal control, is not said to have died, and the card about a neighbor
//    closes when the run starts over.
// 9. Threats: a raccoon put on top of a sleeping cat wakes it, a wound wakes a
//    sleeping cat, and a cat with a dog after it runs from the dog even when
//    a passer-by with food is beside it.
// 10. No cat has its home on a road or in water, a bowl taken in at night comes
//    back with all its food, and no cat courts, plays with, or grooms a cat
//    that is away.
// 11. Looks: the same map gives the same cats twice; the pane, the card of a
//    followed cat, and the card of a dead cat each show a portrait; no two
//    portraits share the name of their clipping outline; and the Collars
//    switch changes the map with cats as figures and as dots, and hides the
//    color key.
// 12. Smaller bugs of 2026-12-31: a dog whose time is up lets the cat it was
//    chasing go, a starving pregnant queen does not leave the area (starving
//    toms do), play does not pull a mother away from defending her kittens,
//    and a cat sent to sleep in the middle of a road sleeps beside it.
//
// 13. Meals: with P.mealTicks set, cats stay at the bowl for that long.
//
// 14. The other animals: each kind walks, hops, or flies, and stands still
//    while the colony is paused; a dog gallops after a cat, a raccoon eats,
//    and a skunk sprays; and what a hawk or owl takes stays in view until
//    the strike.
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
  await page.click('#mapOptions');
  await page.locator('#lands button', { hasText: land }).first().click();
  await page.click('#gen');
  // the speed slider: every stop from the fastest to the slowest, by number and by arrow key
  for (const stop of (await page.locator('#spdStops span').all()).reverse()) {
    await stop.click();
    const chosen = await page.locator('#spdNow').textContent();
    if (chosen !== await stop.textContent()) errors.push(`speed slider: clicked ${await stop.textContent()}, got ${chosen}`);
  }
  await page.locator('#spd').press('ArrowRight');
  if (await page.locator('#spdNow').textContent() !== '1×') errors.push('speed slider: the right arrow key did not go from 0.5× to 1×');
  await page.waitForTimeout(4000);
  const box = await page.locator('#map').boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  if (await page.locator('#inspTrack').isVisible()) await page.click('#inspTrack');
  await page.click('#ff');
  await waitForSkip(page);
  console.error(`${land}: ok so far (${errors.length} errors)`);
}

// 3: every toggle, climate, TNR mode, mix, and overlay button
const clicksPerToggle = {};
await page.click('#simOptions');
for (const group of await page.locator('#simGroups button').all()) {
  await group.click();
  for (const toggle of await page.locator('[id^="t_"]').all()) {
    if (!(await toggle.isVisible())) continue;
    await toggle.click();
    await toggle.click();
    clicksPerToggle[await toggle.getAttribute('id')] = 2;
  }
  await clickAll(page, '#tnrModes button');
}
const toggleCount = await page.locator('[id^="t_"]').count();
if (!toggleCount || Object.keys(clicksPerToggle).length !== toggleCount) errors.push(`clicked ${Object.keys(clicksPerToggle).length} of ${toggleCount} toggles`);
await page.click('#mapOptions');
for (const group of ['#climates', '#presets', '#ovbar']) await clickAll(page, `${group} button`);
await page.click('#reset');
await page.waitForTimeout(3000);
console.error(`buttons: ok so far (${errors.length} errors)`);

// 4: every tab, on a computer screen and on a phone
for (const [screen, viewport] of [['computer', { width: 1400, height: 1000 }], ['phone', { width: 390, height: 844 }]]) {
  await page.setViewportSize(viewport);
  const check = async (name) => {
    await page.waitForTimeout(150);
    const seen = await page.evaluate(() => ({
      width: document.documentElement.scrollWidth,
      text: document.querySelector('.pane:not([hidden])').innerText.trim().length,
      empty: [...document.querySelectorAll('.pane:not([hidden]) .chart')].filter((chart) => !chart.childElementCount).length,
    }));
    if (seen.width > viewport.width) errors.push(`${screen}, ${name}: the page is ${seen.width} px wide`);
    if (seen.text < 40 || seen.empty) errors.push(`${screen}, ${name}: ${seen.text} characters, ${seen.empty} empty charts`);
  };
  for (const tab of await page.locator('#tabs button').all()) {
    const name = await tab.textContent();
    await tab.click();
    await check(name);
    for (const button of await page.locator('.pane:visible > .chips button').all()) {
      await button.click();
      await check(`${name}, ${await button.textContent()}`);
    }
  }
  await page.locator('#tabs button').first().click();
  await page.click('#dashViews [data-view="overview"]');
  for (const days of ['0', '30', '10']) {
    await page.click(`#dashViews [data-days="${days}"]`);
    const [sum, alive] = await page.evaluate(() => {
      window.__colony.drawCharts();
      const note = [...document.querySelectorAll('#dash .note')].find((p) => p.textContent.includes('joined'));
      return [Number(note.textContent.match(/= (\d+) cats now/)[1]), window.__colony.S.cats.length];
    });
    if (sum !== alive) errors.push(`${screen}: joined minus left gives ${sum} cats, but ${alive} are alive (period ${days})`);
  }
  console.error(`tabs, ${screen}: ok so far (${errors.length} errors)`);
}
await page.close();
const linked = await context.newPage();
await linked.goto(pageUrl + '#reality', { waitUntil: 'load' });
if (!(await linked.locator('#pane-reality').isVisible())) errors.push('an address ending in #reality did not open the Reality check tab');
await linked.close();

// 5: drawing must not change the simulation
for (const [land, seed] of [['Suburban edge', 3001], ['Old city', 3002]]) {
  const hashes = [];
  for (const drawing of [false, true]) {
    const testPage = await openPage();
    await testPage.addScriptTag({ content: fingerprintSource });
    hashes.push(await testPage.evaluate(async ({ land, seed, drawing }) => {
      const colony = window.__colony;
      colony.pauseUi();
      Object.assign(colony.P, { land, seed, rix: 0 });
      colony.reset();
      if (drawing) colony.drawOnlyLoop();
      for (let t = 0; t < 3 * colony.DAY; t++) {
        colony.step();
        if (drawing) { colony.draw(); if (t % 8 === 0) { colony.ui(); colony.drawCharts(); colony.updateInsp(); } }
      }
      return (await window.__fingerprint()).hash;
    }, { land, seed, drawing }));
    await testPage.close();
  }
  if (hashes[0] !== hashes[1]) errors.push(`drawing changed the simulation: ${land} seed ${seed} (paused ${hashes[0].slice(0, 12)}, drawing ${hashes[1].slice(0, 12)})`);
  console.error(`drawing check ${land}: ${hashes[0] === hashes[1] ? 'same state' : 'DIFFERENT'}`);
}

// 5, continued: a cat on a roof, shadows, and lit windows
{
  const testPage = await openPage();
  const result = await testPage.evaluate(() => {
    const colony = window.__colony, canvas = document.getElementById('map');
    colony.pauseUi();
    Object.assign(colony.P, { land: 'Suburban edge', seed: 1002, rix: 0, k: 1, season0: 'Summer' });
    colony.reset(); colony.resize();
    const shed = colony.map.LY[0].sheds.find((s) => s.k === 'shed'), cat = colony.S.cats[0],
      foot = shed.y + shed.h - 2, heights = [];
    let y = foot;
    Object.assign(cat, { x: shed.x + shed.w / 2, moving: false });
    Object.defineProperty(cat, 'y', { configurable: true, get: () => y, set: (value) => { y = value; heights.push(value); } });
    colony.draw();
    const seen = { onRoof: heights[0] < shed.y + shed.h - 9, putBack: y === foot && heights.length === 2 };
    cat.moving = true; heights.length = 0;
    colony.draw();
    seen.walkersStay = heights.length === 0;
    colony.S.cats.length = 0;
    const at = (share) => { colony.S.tick = Math.round(colony.DAY * share); colony.draw(); },
      house = colony.map.LY[0].house, scale = canvas.width / colony.map.W,
      pixel = (x, y) => [...canvas.getContext('2d').getImageData(Math.round(x * scale), Math.round(y * scale), 1, 1).data].slice(0, 3),
      brightness = (x, y) => pixel(x, y).reduce((sum, value) => sum + value, 0);
    // 6 px left and right of the caretaker's house. The left point is halfway up the side, clear of the word "Scraps":
    // where the page's own font is missing, as on GitHub's machines, a wider one takes its place and the word reaches
    // the house. The right point is near the front, because farther up the next house shades it in the morning
    const sides = () => [brightness(house[0] - 76, house[1] + 10), brightness(house[0] + 76, house[1] + 36)];
    // (in summer, when every tree has leaves) the crown of each single tree: no shadow may fall on it, its own least of all
    const crowns = () => colony.map.LY[0].trees.map(([x, y]) => brightness(x, y - 12));
    at(0.02); const morning = sides(), crownsMorning = crowns();
    // late enough for a long shadow (about 28 px past the wall), early enough for full light. At 0.36 it reached
    // only about 8 px, so the point 6 px out was at its blurred edge, and the check failed on some map widths
    at(0.5); const evening = sides(), crownsEvening = crowns();
    seen.crownsInTheSun = crownsMorning.every((value, i) => Math.abs(value - crownsEvening[i]) < 12);
    seen.shadowMoves = morning[0] < evening[0] - 20 && evening[1] < morning[1] - 20;
    const measured = { mapWidth: canvas.width, morning, evening };
    at(0.8); // the leftmost window of the caretaker's house, which is always lit
    const [red, , blue] = pixel(house[0] - 57, house[1] + 32);
    seen.windowLit = red > 200 && red > blue + 60;
    return { seen, measured };
  });
  console.error(`buildings: ${JSON.stringify(result.seen)}, brightness left and right of the house: ${JSON.stringify(result.measured)}`);
  for (const [name, value] of Object.entries(result.seen)) if (!value) errors.push(`buildings: ${name} is wrong`);
  await testPage.close();
}

// 6: joined minus left is the number of cats after every tick
{
  const testPage = await openPage();
  const { wrong, seen } = await testPage.evaluate(() => {
    const colony = window.__colony, S = () => colony.S;
    colony.pauseUi();
    Object.assign(colony.P, { land: 'Suburban edge', seed: 3005, rix: 0, dump: 8, imm: 4 });
    colony.reset();
    document.querySelector('#dashViews [data-view="overview"]').click();
    document.querySelector('#dashViews [data-days="0"]').click();
    const wrong = [], seen = { arrivals: 0, litters: 0, pickups: 0 };
    let before = '';
    // 20 days, and up to 40 more until a caretaker has picked up a cat, which is rare
    const pickups = () => (S().handTNR || 0) + (S().vetTrips || 0);
    for (let t = 0; t < 20 * colony.DAY || (!pickups() && t < 60 * colony.DAY); t++) {
      colony.step();
      const now = [S().cats.map((cat) => cat.id), S().held.map((stay) => stay.c.id), S().arch.size].join('|');
      if (now === before) continue;
      before = now;
      colony.drawCharts();
      const note = [...document.querySelectorAll('#dash .note')].find((n) => n.textContent.includes('joined'));
      const total = Number(note.textContent.match(/= (\d+) cats now/)[1]);
      if (total !== S().cats.length) wrong.push(`tick ${S().tick}: ${total}, not ${S().cats.length}`);
    }
    seen.arrivals = S().petsIn + S().arrived.reduce((a, b) => a + b, 0);
    seen.litters = S().litters || 0;
    seen.pickups = pickups();
    return { wrong, seen };
  });
  console.error(`dashboard sum: ${JSON.stringify(seen)}, wrong after ${wrong.length} changes`);
  if (wrong.length) errors.push(`joined minus left is wrong after ${wrong.length} changes, first at ${wrong[0]}`);
  for (const [what, count] of Object.entries(seen)) if (!count) errors.push(`dashboard sum check saw no ${what}`);
  await testPage.close();
}

// 7: nothing can hurt a cat that is away at the vet or clinic
{
  const testPage = await openPage();
  const result = await testPage.evaluate(() => {
    const colony = window.__colony;
    colony.pauseUi();
    Object.assign(colony.P, { land: 'Old city', seed: 1035, rix: 0 });
    colony.reset();
    const isAway = (stay) => !colony.S.cats.includes(stay.c);
    const dogs = () => colony.S.wild.filter((animal) => animal.kind === 'dog');
    // the first cat to be off the map while a dog is on it
    let stay;
    for (let t = 0; t < 40 * colony.DAY && !stay; t++) {
      colony.step();
      if (dogs().length) stay = colony.S.held.find(isAway);
    }
    if (!stay) return { chases: 0 };
    const cat = stay.c, wound = cat.wound;
    let chases = 0, kept = 0;
    while (colony.S.held.includes(stay) && isAway(stay) && dogs().length) {
      const dog = dogs()[0];
      Object.assign(dog, { x: cat.x, y: cat.y, chase: cat, ct: 0, leave: null, scared: 0 });
      chases++;
      colony.step();
      if (dog.chase === cat) kept++;
      if (cat.dead || cat.wound > wound) break;
    }
    return { chases, kept, dead: cat.dead, wounded: cat.wound > wound, back: colony.S.cats.includes(cat) };
  });
  console.error(`dog at a cat that is away: ${JSON.stringify(result)}`);
  if (!result.chases) errors.push('the check of a dog chasing a cat that is away found no such cat');
  else if (result.dead || result.wounded || result.kept || !result.back)
    errors.push(`a dog could reach a cat that is away: ${JSON.stringify(result)}`);
  await testPage.close();
}

// 8: the cards of followed cats that are gone, and the info card after a restart
{
  const testPage = await openPage();
  const result = await testPage.evaluate(() => {
    const colony = window.__colony, info = document.getElementById('info');
    colony.drawOnlyLoop();
    Object.assign(colony.P, { land: 'Farmstead', seed: 1001, rix: 0, mc: true });
    colony.reset();
    colony.step();
    // Noki leaves the area, and Meko is removed by animal control
    const endings = ['Dispersed', 'Removed'];
    const followed = colony.S.mcs.slice(0, 2);
    followed.forEach((cat, i) => { cat.dead = endings[i]; });
    colony.step();
    colony.ui();
    const cards = followed.map((cat) => document.querySelector(`#cards .card[data-cid="${cat.id}"] .status`).textContent);
    // click the neighbors until one opens its card, then start over
    const map = document.getElementById('map'), box = map.getBoundingClientRect(), scale = box.width / colony.map.W;
    for (const neighbor of colony.S.nbrs) {
      map.dispatchEvent(new MouseEvent('click', { clientX: box.left + neighbor.x * scale, clientY: box.top + neighbor.y * scale, bubbles: true }));
      if (!info.hidden) break;
    }
    const opened = !info.hidden;
    document.getElementById('reset').click();
    return { cards, opened, closed: info.hidden };
  });
  console.error(`cards: ${JSON.stringify(result)}`);
  if (!result.cards[0].startsWith('Left the area on day') || !result.cards[1].startsWith('Removed by animal control on day'))
    errors.push(`a followed cat's card is wrong: ${JSON.stringify(result.cards)}`);
  if (!result.opened) errors.push('no neighbor card opened, so closing it on restart was not checked');
  else if (!result.closed) errors.push('the info card stayed open after a restart');
  await testPage.close();
}

// 9: sleeping cats wake for a raccoon, and a chasing dog comes before food
{
  const testPage = await openPage();
  const result = await testPage.evaluate(() => {
    const colony = window.__colony, seen = { asleep: 0, woke: 0, chased: 0, ran: 0 };
    colony.pauseUi();
    // each try is a fresh cat: a raccoon is set down on it while it sleeps
    Object.assign(colony.P, { land: 'Farmstead', seed: 1001, rix: 0 });
    colony.reset();
    const tried = new Set();
    for (let t = 0; t < 3 * colony.DAY && seen.asleep < 10; t++) {
      colony.step();
      const S = colony.S, raccoon = S.wild.find((animal) => animal.kind === 'raccoon');
      const cat = raccoon && S.cats.find((c) => c.sleep && !c.nest && !tried.has(c.id));
      if (!cat) continue;
      tried.add(cat.id);
      seen.asleep++;
      raccoon.x = cat.x; raccoon.y = cat.y;
      for (let i = 0; i < 7 && cat.sleep && !cat.dead; i++) { raccoon.x = cat.x; raccoon.y = cat.y; colony.step(); }
      if (!cat.sleep || cat.dead) seen.woke++;
    }
    // a hungry, tame cat beside a passer-by with food, with a dog after it
    Object.assign(colony.P, { land: 'Old city', seed: 1035 });
    colony.reset();
    tried.clear();
    for (let t = 0; t < 10 * colony.DAY && seen.chased < 10; t++) {
      colony.step();
      const S = colony.S, dog = S.wild.find((animal) => animal.kind === 'dog');
      const cat = dog && S.cats.find((c) => c.fl === 'walk' && !tried.has(c.id));
      if (!cat) continue;
      tried.add(cat.id);
      Object.assign(dog, { x: cat.x + 40, y: cat.y, chase: cat, ct: 0, leave: null, scared: 0, rest: 0 });
      colony.step();
      if (dog.chase !== cat) continue; // it was safe already
      seen.chased++;
      // one that dozed off in that very tick runs on the next one
      if (cat.sleep) colony.step();
      if (cat.fl === 'wild') seen.ran++;
    }
    return seen;
  });
  console.error(`threats: ${JSON.stringify(result)}`);
  if (!result.asleep || !result.chased) errors.push(`the check of threats saw no case: ${JSON.stringify(result)}`);
  else if (result.woke < result.asleep) errors.push(`a sleeping cat slept through a raccoon: ${JSON.stringify(result)}`);
  else if (result.ran < result.chased) errors.push(`a cat went for food with a dog after it: ${JSON.stringify(result)}`);
  await testPage.close();
}

// 10: homes off the roads, full bowls in the morning, and nobody with a cat that is away
{
  const testPage = await openPage();
  const result = await testPage.evaluate(() => {
    const colony = window.__colony, seen = { homes: 0, badHomes: 0, bowls: 0, foodLost: 0, away: 0, withAway: 0 };
    colony.pauseUi();
    for (const [land, seed] of [['Old city', 1002], ['Industrial lot', 1002]]) {
      Object.assign(colony.P, { land, seed, rix: 0 });
      colony.reset();
      for (let t = 0; t < 30 * colony.DAY; t++) {
        // a big colony's bowls: more food than STOCK_CAP (1,500) in all
        const S = colony.S;
        if (S.wildOut && t % colony.DAY === Math.round(0.6 * colony.DAY)) for (const bowl of S.act) { bowl.stock = 1000; bowl.stash = 1000; }
        const stashed = S.act.filter((bowl) => bowl.stash).map((bowl) => [bowl, bowl.stock + bowl.stash]);
        colony.step();
        for (const [bowl, food] of stashed) if (!bowl.stash) { seen.bowls++; if (bowl.stock < food - 20) seen.foodLost++; }
        seen.away += S.held.length ? 1 : 0;
        for (const cat of S.cats)
          if ([cat.court, cat.grO, cat.tgt && cat.tgt.k === 'play' && cat.tgt.o].some((other) => other && other.held && !S.cats.includes(other))) seen.withAway++;
      }
      for (const cat of colony.S.cats) { seen.homes++; if (colony.inRoad(cat.hx, cat.hy) || colony.water(cat.hx, cat.hy)) seen.badHomes++; }
    }
    return seen;
  });
  console.error(`homes, bowls, and cats away: ${JSON.stringify(result)}`);
  if (!result.homes || !result.bowls || !result.away) errors.push(`the check of homes, bowls, and cats away saw no case: ${JSON.stringify(result)}`);
  if (result.badHomes || result.foodLost || result.withAway) errors.push(`homes on roads, food lost, or cats with one that is away: ${JSON.stringify(result)}`);
  await testPage.close();
}

// 11: looks, portraits, and the switch for collars
{
  const testPage = await openPage();
  const result = await testPage.evaluate(() => {
    const colony = window.__colony, canvas = document.getElementById('map'), button = document.getElementById('collars');
    colony.pauseUi();
    const start = (k) => { Object.assign(colony.P, { land: 'Farmstead', seed: 1001, rix: 0, mc: true, k }); colony.reset(); colony.resize(); colony.step(); };
    const faces = () => colony.S.cats.map((cat) => JSON.stringify(colony.catLookOf(cat, cat.mc?.name)));
    // the clock stands still, so that nothing but the switch can change the picture
    const now = performance.now(); performance.now = () => now;
    const picture = () => { colony.draw(); return canvas.toDataURL(); };
    // how many times the switch changed the map, and whether two clicks bring it back
    const flip = () => {
      // parts of a new large map ease into place over the first 15 or so drawings
      for (let i = 0; i < 40; i++) colony.draw();
      const on = picture(); button.click();
      const off = picture(), keyHidden = document.getElementById('legend').hidden; button.click();
      return { changed: on !== off, back: picture() === on, keyHidden };
    };
    const seen = {};
    start(1);
    const first = faces();
    start(1);
    seen.same = JSON.stringify(first) === JSON.stringify(faces());
    seen.different = new Set(first).size === first.length;
    seen.figures = flip();
    // open the pane of a followed cat, and close it again
    colony.ui();
    const noki = colony.S.mcs[0], card = () => document.querySelector(`#cards .card[data-cid="${noki.id}"] .cat-portrait svg`);
    colony.select(noki);
    seen.pane = !!document.querySelector('#insp .cat-portrait svg');
    seen.card = !!card();
    const names = [...document.querySelectorAll('.cat-portrait clipPath')].map((clip) => clip.id);
    seen.namesDiffer = names.length > 1 && new Set(names).size === names.length;
    colony.select(null);
    seen.cardAfter = !!card();
    // a cat that nobody follows dies, and its end card opens
    const other = colony.S.cats.find((cat) => !cat.mc);
    other.dead = 'Car'; colony.step(); colony.S.memo = other.id; colony.ui();
    seen.endCard = !!document.querySelector('#cards .card:not([data-cid]) .cat-portrait svg');
    start(5);
    seen.dots = flip();
    return seen;
  });
  console.error(`looks: ${JSON.stringify(result)}`);
  for (const [name, value] of Object.entries(result))
    if (Object.values(typeof value === 'object' ? value : [value]).includes(false)) errors.push(`looks: ${name} is wrong: ${JSON.stringify(value)}`);
  await testPage.close();
}
// 12: cats walk, turn smoothly, lie down, wash, play, and eat, and stand still while the colony is paused
{
  const testPage = await openPage();
  const result = await testPage.evaluate(() => {
    const colony = window.__colony, canvas = document.createElement('canvas'), pen = canvas.getContext('2d');
    canvas.width = canvas.height = 120;
    colony.pauseUi();
    Object.assign(colony.P, { land: 'Farmstead', seed: 1001, rix: 0, mc: true, k: 1 });
    colony.reset(); colony.resize();
    let now = performance.now(); performance.now = () => now;
    const cat = { ...colony.S.cats.find((other) => !other.mc), sleep: 0, perchOn: null, x: 0, y: 0, head: 0 };
    // the cat stays in the middle of the picture, so only its paws, tail, and turn can change it
    const picture = () => {
      pen.setTransform(1, 0, 0, 1, 0, 0); pen.clearRect(0, 0, 120, 120);
      pen.setTransform(3, 0, 0, 3, 60 - 3 * cat.x, 60 - 3 * cat.y);
      colony.drawCat(pen, cat, 3 * devicePixelRatio);
      return canvas.toDataURL();
    };
    const frames = (count, px, ticks) => Array.from({ length: count }, () => { now += 33; cat.x += px; colony.S.tick += ticks; return picture(); });
    const seen = {};
    picture();
    seen.walks = new Set(frames(12, 1.5, 1)).size > 8;
    frames(10, 0, 0); // until the pause is noticed
    seen.pauses = new Set(frames(6, 0, 0)).size === 1;
    frames(60, 0, 1);
    const before = picture(); cat.head = Math.PI / 2;
    const [first] = frames(1, 0, 1), last = frames(60, 0, 1).at(-1);
    seen.turns = first !== before && first !== last;
    // each of these must keep changing what is seen, and end again
    const changing = (count) => new Set(frames(count, 0, 1)).size > count / 2;
    Object.assign(cat, { pose: 'curl', sleep: true });
    seen.liesDown = changing(60);
    seen.breathes = changing(30);
    frames(10, 0, 0);
    seen.sleeperPauses = new Set(frames(6, 0, 0)).size === 1;
    cat.sleep = false;
    seen.stretches = changing(30);
    frames(60, 0, 1);
    Object.assign(cat, { gr: 50, grO: null });
    const washing = frames(60, 0, 1).at(-1);
    cat.gr = 0;
    seen.washes = washing !== frames(60, 0, 1).at(-1);
    cat.tgt = { k: 'play', toy: true, x: cat.x, y: cat.y + 5 };
    seen.plays = changing(60);
    cat.tgt = { k: 'stn', x: cat.x, y: cat.y + 10, s: { x: cat.x, y: cat.y + 10, mealT: colony.S.tick + 60 } };
    seen.eats = changing(30);
    return seen;
  });
  console.error(`walking: ${JSON.stringify(result)}`);
  for (const [name, value] of Object.entries(result)) if (!value) errors.push(`walking: ${name} is wrong`);
  await testPage.close();
}

// 13: with P.mealTicks set, cats stay at the bowl to eat; without it they do not
{
  const testPage = await openPage();
  const result = await testPage.evaluate(() => {
    const colony = window.__colony;
    colony.pauseUi();
    const meals = (mealTicks) => {
      Object.assign(colony.P, { land: 'Suburban edge', seed: 1001, rix: 0, k: 1, mealTicks });
      colony.reset();
      const seen = { eating: 0, moved: 0, longest: 0 }, runs = new Map();
      for (let i = 0; i < 1200; i++) {
        const before = new Map(colony.S.cats.map((cat) => [cat, cat.meal && cat.meal.left < mealTicks ? cat.meal : null]));
        colony.step();
        for (const cat of colony.S.cats) {
          const eats = cat.meal && cat.meal.left < mealTicks;
          runs.set(cat, eats ? (runs.get(cat) ?? 0) + 1 : 0);
          if (!eats) continue;
          seen.eating++;
          if (before.get(cat) === cat.meal && cat.moving) seen.moved++;
          seen.longest = Math.max(seen.longest, runs.get(cat));
        }
      }
      return seen;
    };
    const result = { off: meals(0), on: meals(16) };
    delete colony.P.mealTicks;
    return result;
  });
  console.error(`meals: ${JSON.stringify(result)}`);
  if (result.off.eating || !result.on.eating || result.on.longest !== 15) errors.push('meals: cats do not eat for as long as they should');
  await testPage.close();
}

// 14: the other animals move, and stand still while the colony is paused; prey is seen until the strike
{
  const testPage = await openPage();
  const result = await testPage.evaluate(() => {
    const colony = window.__colony, canvas = document.createElement('canvas'), pen = canvas.getContext('2d');
    canvas.width = canvas.height = 240;
    colony.pauseUi();
    Object.assign(colony.P, { land: 'Farmstead', seed: 1001, rix: 0, mc: true, k: 1 });
    colony.reset(); colony.resize();
    let now = performance.now(); performance.now = () => now;
    const { S } = colony, seen = {};
    Object.assign(S, { cats: S.cats.slice(0, 1), prey: [], wild: [], coys: [], swoops: [] });
    Object.assign(S.cats[0], { x: 500, y: 500 });
    // the pictures of so many frames, with the animal in the middle of each
    const frames = (animal, draw, count, px, ticks) => Array.from({ length: count }, () => {
      now += 33; animal.x += px; S.tick += ticks;
      pen.setTransform(1, 0, 0, 1, 0, 0); pen.clearRect(0, 0, 240, 240);
      pen.setTransform(3, 0, 0, 3, 120 - 3 * animal.x, 120 - 3 * animal.y);
      draw(animal);
      return canvas.toDataURL();
    });
    const different = (pictures) => new Set(pictures).size;
    const still = (animal, draw) => { frames(animal, draw, 10, 0, 0); return different(frames(animal, draw, 6, 0, 0)) === 1; };
    const large = (kind) => (animal) => colony.drawLargeAnimal(pen, animal, kind, 3 * devicePixelRatio);
    const small = (animal) => colony.drawSmallAnimal(pen, animal, 3 * devicePixelRatio);
    const animal = (more) => ({ id: 9001, x: 100, y: 100, wx: 900, wy: 100, h: 0, age: 0, life: 1e9, full: 0, ...more });
    for (const kind of ['dog', 'coyote', 'fox', 'raccoon', 'opossum', 'skunk']) {
      const one = animal({ kind });
      frames(one, large(kind), 2, 1, 1);
      seen[kind] = different(frames(one, large(kind), 12, 1, 1)) > 8 && still(one, large(kind));
    }
    for (const [kind, more] of Object.entries({ mouse: {}, rat: { rat: true, big: true }, rabbit: { rabbit: true, grown: true }, bird: { bird: true } })) {
      const one = animal(more);
      frames(one, small, 2, 0.5, 1);
      seen[kind] = different(frames(one, small, 12, 0.5, 1)) > 6 && still(one, small);
    }
    const dog = animal({ kind: 'dog' });
    const walking = frames(dog, large('dog'), 40, 1, 1).at(-1);
    dog.chase = S.cats[0];
    seen.dogGallops = frames(dog, large('dog'), 40, 1, 1).at(-1) !== walking;
    const raccoon = animal({ kind: 'raccoon' });
    frames(raccoon, large('raccoon'), 40, 0, 1);
    seen.raccoonEats = different(Array.from({ length: 30 }, () => { raccoon.ate = S.tick + 1; return frames(raccoon, large('raccoon'), 1, 0, 1)[0]; })) > 15;
    const skunk = animal({ kind: 'skunk' });
    const calm = frames(skunk, large('skunk'), 20, 0, 1).at(-1);
    Object.assign(S.cats[0], { x: skunk.x + 15, y: skunk.y, sprayed: S.tick + 3001 });
    seen.skunkSprays = frames(skunk, large('skunk'), 20, 0, 1).at(-1) !== calm;
    // a hawk takes a mouse at its first tick, and strikes at the 22nd
    const mouse = animal({});
    S.prey = [mouse]; colony.watchSmallAnimals();
    mouse.gone = 1;
    const swoop = { x: mouse.x, y: mouse.y, t: S.tick, owl: false };
    S.swoops = [swoop]; colony.watchSmallAnimals();
    const empty = frames(swoop, () => {}, 1, 0, 0)[0];
    const lastSeen = () => frames(swoop, () => colony.drawLastSeen(pen, 3), 1, 0, 1)[0] !== empty;
    const views = Array.from({ length: 30 }, lastSeen);
    seen.preyStaysUntilTheStrike = views.slice(0, 20).every(Boolean) && !views.slice(24).some(Boolean);
    S.tick = swoop.t;
    seen.hawkSwoops = different(frames(swoop, () => colony.drawSwoop(pen, swoop, 3), 40, 0, 1)) > 30;
    return seen;
  });
  console.error(`other animals: ${JSON.stringify(result)}`);
  for (const [name, value] of Object.entries(result)) if (!value) errors.push(`other animals: ${name} is wrong`);
  await testPage.close();
}

// 12: homebound dogs, pregnant queens, mothers on guard, and beds on roads
{
  const testPage = await openPage();
  const result = await testPage.evaluate(() => {
    const colony = window.__colony;
    const seen = { dogs: 0, stillChasing: 0, pregnant: 0, pregnantLeft: 0, tomsLeft: 0, guards: 0, playing: 0, playedLater: 0, onRoad: 0, sleptOnRoad: 0, sleptBeside: 0 };
    colony.pauseUi();
    const start = (settings) => { Object.assign(colony.P, { land: 'Old city', seed: 1035, rix: 0, ...settings }); colony.reset(); };
    const grown = (cat) => !cat.dead && !cat.nest && !cat.held && !cat.inTrap && !cat.hero && cat.age >= colony.adultAge;

    // a dog in mid-chase whose time on the map runs out
    start({});
    for (let t = 0; t < 10 * colony.DAY && seen.dogs < 10; t++) {
      colony.step();
      const dog = colony.S.wild.find((animal) => animal.kind === 'dog' && !animal.timeUp), cat = colony.S.cats.find(grown);
      if (!dog || !cat) continue;
      dog.timeUp = true;
      Object.assign(dog, { chase: cat, ct: 0, age: dog.life + 1, leave: null, x: cat.x + 60, y: cat.y });
      colony.step();
      seen.dogs++;
      if (dog.chase) seen.stillChasing++;
    }

    // every bowl empty and every cat hungry for days: toms leave, pregnant queens stay
    start({});
    const queens = colony.S.cats.filter((cat) => grown(cat) && cat.fem), left = new Set();
    seen.pregnant = queens.length;
    for (let t = 0; t < 2 * colony.DAY; t++) {
      for (const bowl of colony.S.stn) bowl.stock = 0;
      for (const cat of colony.S.cats) if (grown(cat)) { cat.hungT = 2 * colony.DAY; cat.E = 10; cat.bc = 0.55; if (cat.fem) { cat.neut = false; cat.preg = 5000; } }
      colony.step();
      for (const cat of colony.S.cats) if (cat.leaving && !left.has(cat)) { left.add(cat); if (!cat.fem) seen.tomsLeft++; else if (cat.preg > 0) seen.pregnantLeft++; }
    }

    // a playful cat beside a mother on her way to drive off a threat, then beside one that is only wandering
    start({ road: false, coyote: false, pred: false, raid: false });
    const [mother, playmate, threat] = colony.S.cats.filter(grown);
    for (const kind of ['defend', 'wander'])
      for (let t = 0; t < 1500; t++) {
        const S = colony.S, calm = { E: 95, bc: 1, sp: 0.05, sd: 0, pcool: 0, hyd: 1, gr: 0, sleep: false, leaving: false, dead: false, wound: 0, litter: null, nestPos: null };
        Object.assign(mother, calm, { x: 500, y: 300, dec: 5, tgt: { k: kind, o: threat, x: 540, y: 300, kx: 500, ky: 300, t: 0 } });
        Object.assign(playmate, calm, { x: 510, y: 300, dec: 0, tgt: null, age: colony.adultAge, funHunt: null, neut: true, court: null });
        Object.assign(threat, { x: 560, y: 300, scared: 0, dead: false, sleep: false });
        playmate.kn.clear();
        playmate.fr.set(mother.id, 1);
        S.cats.includes(mother) || S.cats.push(mother);
        colony.step();
        if (kind === 'defend') { seen.guards++; if (mother.tgt && mother.tgt.k === 'play') seen.playing++; }
        else if (mother.tgt && mother.tgt.k === 'play') seen.playedLater++;
      }

    // sleepy cats whose bed is in the middle of a road
    start({ road: true, traf: 0.01 });
    const { W, H } = colony.map, spots = [];
    for (let y = 60; y < H - 60; y += 20) for (let x = 60; x < W - 60; x += 20) if (colony.inRoad(x, y) && !colony.water(x, y)) spots.push([x, y]);
    const sleepers = colony.S.cats.filter(grown).slice(0, 20);
    sleepers.forEach((cat, i) => {
      const [x, y] = spots[(i * 37) % spots.length];
      Object.assign(cat, { x, y, E: 80, sp: 1, sd: 1, hyd: 1, sleep: false, gr: 0, neut: true, dec: 200, tgt: { k: 'bed', x, y, with: null, t0: colony.S.tick } });
      seen.onRoad++;
    });
    const asleep = new Set();
    for (let t = 0; t < 100; t++) {
      colony.step();
      for (const cat of sleepers) if (cat.sleep && !asleep.has(cat)) { asleep.add(cat); if (colony.inRoad(cat.x, cat.y)) seen.sleptOnRoad++; else seen.sleptBeside++; }
    }
    return seen;
  });
  console.error(`smaller bugs: ${JSON.stringify(result)}`);
  if (!result.dogs || !result.pregnant || !result.tomsLeft || !result.playedLater || !result.sleptBeside) errors.push(`the check of the smaller bugs saw no case: ${JSON.stringify(result)}`);
  if (result.stillChasing || result.pregnantLeft || result.playing || result.sleptOnRoad) errors.push(`a homebound dog, a pregnant queen, a mother on guard, or a sleeping cat did the wrong thing: ${JSON.stringify(result)}`);
  await testPage.close();
}

await browser.close();
console.log('errors', JSON.stringify(errors));
process.exit(errors.length ? 1 : 0);
