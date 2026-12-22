// throwaway: node tools/_probe.mjs out.jsonl years seeds name=page ...
import { chromium } from 'playwright';
import { readFileSync, writeFileSync, mkdtempSync, appendFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildTestPage } from './lib/test-page.mjs';
const [out, years, seeds, ...vs] = process.argv.slice(2);
const dir = mkdtempSync(join(tmpdir(), 'ld-')), pages = {};
for (const v of vs) { const [n, f] = v.split('='); pages[n] = join(dir, n + '.html');
  writeFileSync(pages[n], buildTestPage(readFileSync(f, 'utf8')).replace(/<link[^>]+fonts\.(googleapis|gstatic)\.com[^>]*>/g, '')); }
const jobs = [];
for (let s = 0; s < +seeds; s++) for (const land of ['Farmstead', 'Suburban edge', 'Industrial lot', 'Old city']) for (const v in pages) jobs.push({ v, land, seed: 1001 + s + +(process.env.OFF || 0), years: +years });
const browser = await chromium.launch(); writeFileSync(out, '');
await Promise.all([0, 1, 2, 3].map(async () => { while (jobs.length) {
  const job = jobs.shift(), page = await browser.newPage(); await page.goto(pathToFileURL(pages[job.v]).href);
  const r = await page.evaluate(job => {
    const c = window.__colony; c.pauseUi(); Object.assign(c.P, { rix: 0, land: job.land, seed: job.seed }); c.reset();
    const S = () => c.S, D = c.DAY, acc = {}, last = new Map(), add = (k, v) => (acc[k] = (acc[k] || 0) + v);
    const t0 = performance.now(), N = job.years * 40 * D, dead = {};
    for (let t = 0; t < N; t++) {
      const pre = []; for (const p of c.S.hum) if (p.kind === 'care') { const m = new Map(); for (const [i, e] of p.mem) m.set(i, e.tr || 0); pre.push([p, m, p.wait > 0, p.x, p.y]); }
      c.step(); const s = c.S;
      for (const [p, m, w, x, y] of pre) { add(w ? 'r_wait' : 'r_walk', 1); if (!w) add('r_px', Math.hypot(p.x - x, p.y - y));
        for (const [i, e] of p.mem) { const d = (e.tr || 0) - (m.get(i) || 0); if (d > 0) add('r_trust', d); }
        if (p.inside) { add('r_rounds', 1); add('r_seen80', p.seenToday.size); add('r_seen250', p.seen2.size); if (p.treats <= 0) add('r_out', 1); (acc.durs ||= []).push(p.age); } }
      if (t % (D / 60) === 0) {
        for (const k of s.cats) { add('catT', 1); if (k.age < c.adultAge) { continue; } add('adT', 1);
          for (const f of ['E', 'bc', 'sp', 'sd', 'hyd', 'wound', 'para', 'wc', 'dom', 'sk', 'rf']) if (typeof k[f] === 'number') add('x_' + f, k[f]);
          { const cr = s.carers && s.carers[k.ti ?? 0]; let best = 0; for (const q of s.carers) { const e = q.mem.get(k.id); if (e && (e.tr || 0) > best) best = e.tr; } add('x_trust', best); if (best >= 0.65) add('x_trust65', 1); } if (k.sleep) add('x_sleep', 1); if (k.gr > 0) add('x_groom', 1); if (k.moving && !k.sleep) add('x_moving', 1); if (k.abscess) add('x_abscess', 1); if (k.uri > 0) add('x_flu', 1); if (k.fl) add('x_flee', 1);
          add('g_' + (k.sleep ? 'sleep' : k.tgt ? k.tgt.k : 'none'), 1);
          const l = last.get(k.id); if (l) add('dist60', Math.min(200, Math.hypot(k.x - l[0], k.y - l[1]))); last.set(k.id, [k.x, k.y]); }
        add('m_prey', s.prey.length); add('m_birds', s.prey.filter(p => p.bird).length); add('m_rats', s.prey.filter(p => p.rat).length); add('m_rabbits', s.prey.filter(p => p.rabbit).length); add('m_fear', s.prey.reduce((a, p) => a + (p.fear || 0), 0));
        for (const f of ['wet', 'soak', 'snow', 'vac']) if (typeof s[f] === 'number') add('m_' + f, s[f]);
        add('m_cars', s.cars.length); add('m_wild', s.wild.length); for (const w of s.wild) { add('m_w_' + w.kind, 1); if (w.rest > 0) add('m_w_rest', 1); if (w.gtg) add('m_w_home', 1); } add('m_coys', s.coys.length); add('m_hum', s.hum.length); add('m_walk', s.walk.length); add('m_busy', s.busy.reduce((a, b) => a + b, 0)); add('m_stock', s.act.reduce((a, b) => a + b.stock, 0)); add('m_dump', s.dumps.reduce((a, b) => a + b.stock, 0));
      } }
    const s = S(), cnt = {}; for (const k in s) if (typeof s[k] === 'number') cnt['c_' + k] = s[k];
    for (const o of ['kills', 'causes', 'deaths', 'dC', 'kC', 'rabbitCount']) if (s[o] && typeof s[o] === 'object') for (const k in s[o]) if (typeof s[o][k] === 'number') cnt['c_' + o + '.' + k] = s[o][k];
    return { ...job, D, secs: (performance.now() - t0) / 1000, acc, cnt, end: s.cats.length };
  }, job); appendFileSync(out, JSON.stringify(r) + '\n'); await page.close(); } }));
await browser.close();
