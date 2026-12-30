// throwaway: node tools/_probe.mjs out.jsonl years seeds name=page ...
import { chromium } from 'playwright';
import { readFileSync, writeFileSync, mkdtempSync, appendFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildTestPage } from './lib/test-page.mjs';
const [out, years, seeds, ...vs] = process.argv.slice(2);
const dir = mkdtempSync(join(tmpdir(), 'kt-')), pages = {};
for (const v of vs) { const [n, f] = v.split('='); pages[n] = join(dir, n + '.html');
  writeFileSync(pages[n], buildTestPage(readFileSync(f, 'utf8')).replace(/<link[^>]+fonts\.(googleapis|gstatic)\.com[^>]*>/g, '')); }
const jobs = [];
for (let s = 0; s < +seeds; s++) for (const land of ['Farmstead', 'Suburban edge', 'Industrial lot', 'Old city']) for (const v in pages) jobs.push({ v, land, seed: 1001 + s, years: +years });
const browser = await chromium.launch(); writeFileSync(out, '');
await Promise.all([0, 1, 2, 3].map(async () => { while (jobs.length) {
  const job = jobs.shift(), page = await browser.newPage(); await page.goto(pathToFileURL(pages[job.v]).href);
  const r = await page.evaluate(job => {
    const c = window.__colony; c.pauseUi(); Object.assign(c.P, { rix: 0, land: job.land, seed: job.seed }); c.reset();
    // contacts by source: caretaker waiting, caretaker walking, adopter, passer-by (checks, not counts)
    const con = { wait: 0, walk: 0, adopt: 0, pass: 0 }, weaned = []; let kitDays = 0;
    const N = job.years * 40 * c.DAY, W = c.weanAge;
    for (let t = 0; t < N; t++) {
      c.step(); const s = c.S;
      for (const k of s.cats) { if (k.age > W) continue; if (k.age === W) weaned.push([k.hc || 0, k.tr.tame]);
        kitDays += 1 / c.DAY; if ((t + k.id) % 10) continue;
        const near = (p, r) => Math.hypot(p.x - k.x, p.y - k.y) < r, h = s.hum.filter(p => near(p, 70));
        const care = h.find(p => p.kind === 'care');
        if (care) con[care.wait > 0 ? 'wait' : 'walk']++; else if (h.length) con.adopt++; else if (!k.nest && (s.walk || []).some(p => near(p, 50))) con.pass++; } }
    const S = c.S, sum = v => typeof v === 'number' ? v : Object.values(v).reduce((a, b) => a + b, 0);
    return { ...job, con, kitDays, weaned, soc: S.socialized || 0, births: sum(S.births), end: S.cats.length };
  }, job); appendFileSync(out, JSON.stringify(r) + '\n'); await page.close(); } }));
await browser.close();
