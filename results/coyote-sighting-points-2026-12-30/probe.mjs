// average stress and its coyote part, sampled 4 times a day; adds no random draws
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright'; import { buildTestPage } from './lib/test-page.mjs';
const [days, ...pages] = process.argv.slice(2);
const b = await chromium.launch(); const jobs = [];
for (const p of pages) for (const land of ['Farmstead', 'Suburban edge', 'Industrial lot']) jobs.push([p, land]);
const run = async ([p, land]) => {
  let html = fs.readFileSync(p, 'utf8');
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'pr-')), 'p.html');
  const isNew = html.includes('function coyoteStress(');
  if (isNew) { const k = html.split('addStress(cat, "coyote", recent').length; if (k !== 2) throw Error('hook');
    html = html.replace('addStress(cat, "coyote", recent', () => 'window.__n[chased ? (recent ? "topup" : "chase") : "seen"]++; addStress(cat, "coyote", recent'); }
  fs.writeFileSync(f, buildTestPage(html));
  const t = await b.newPage(); await t.addInitScript(() => { window.__n = { seen: 0, chase: 0, topup: 0 }; });
  await t.goto(pathToFileURL(f).href);
  const r = await t.evaluate(({ land, days }) => {
    const c = window.__colony; c.pauseUi(); Object.assign(c.P, { rix: 0, land, seed: 1001 }); c.reset(); window.__n = { seen: 0, chase: 0, topup: 0 };
    let n = 0, lv = 0, coy = 0, hi = 0, sum = 0;
    for (let i = 0; i < days * c.DAY; i++) { c.step(); if (i % (c.DAY / 4) === 0) for (const k of c.S.cats) if (!k.dead && k.age >= c.weanAge) { n++; lv += k.stress.level; coy += k.stress.from.coyote; if (k.stress.level >= 50) hi++; } }
    for (const k of c.S.cats) sum += k.x + k.y + k.stress.level;
    return { cats: c.S.cats.length, avg: +(lv / n).toFixed(2), coyote: +(coy / n).toFixed(2), pctStressed: +(100 * hi / n).toFixed(1), events: window.__n, fingerprint: sum };
  }, { land, days: +days });
  await t.close(); console.log(path.basename(p), land, JSON.stringify(r));
};
await Promise.all([0, 1, 2, 3].map(async () => { while (jobs.length) await run(jobs.shift()); })); await b.close();
