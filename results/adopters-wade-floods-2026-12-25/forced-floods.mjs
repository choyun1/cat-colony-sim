// usage: node forced-floods.mjs <simulator html> <seed,seed,...>
import { tmpdir } from 'node:os';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const { buildTestPage } = await import('../../tools/lib/test-page.mjs');
const [html, seeds] = process.argv.slice(2);
const f = tmpdir() + '/forced-floods-' + process.pid + '.html';
writeFileSync(f, buildTestPage(readFileSync(html, 'utf8')).replace(/<link[^>]+fonts\.[^>]*>/g, ''));
const b = await chromium.launch();
const T = { maps: 0, adopters: 0, blocked: 0, late: 0, wet: 0, ticksLate: 0 };
for (const seed of seeds.split(',').map(Number)) {
  const p = await b.newPage();
  await p.goto('file://' + f);
  const r = await p.evaluate(seed => {
    const c = __colony;
    c.pauseUi();
    Object.assign(c.P, {
      seed,
      land: 'Classic',
      rix: 0,
      k: 2,
      n0: 4,
      rate: 7,
      wx: true,
      rats: false,
      birds: false,
      food: 0.4,
    });
    c.reset();
    const all = new Set(),
      late = new Set(),
      bl = new Set();
    let wet = 0,
      tl = 0;
    const { WM, MW } = c.map;
    while (c.S.tick < 8 * c.DAY) {
      const d = (c.S.tick % c.DAY) / c.DAY;
      c.S.soak = d > 0.2 && d < 0.95 ? 1 : 0;
      c.step();
      for (const h of c.S.hum)
        if (h.kind === 'adopt') {
          all.add(h);
          if (h.av) bl.add(h);
          if (WM[Math.floor(h.y / 10) * Math.round(c.map.W / 10) + Math.floor(h.x / 10)] === 1)
            wet++;
          if (c.night()) {
            late.add(h);
            tl++;
          }
        }
    }
    return { adopters: all.size, blocked: bl.size, late: late.size, wet, ticksLate: tl };
  }, seed);
  T.maps++;
  for (const k in r) T[k] += r[k];
  await p.close();
}
console.log(JSON.stringify(T));
await b.close();
