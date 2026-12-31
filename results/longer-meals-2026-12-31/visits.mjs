// How long cats spend at bowls and how full they leave: 10 days with the page's defaults, on
// seeds 1001 and 1002 of four landscapes. Give it one built page for each version:
//   node results/longer-meals-2026-12-31/visits.mjs now.html as-today.html until-full.html
import fs from 'node:fs';
import { tmpdir } from 'node:os';
import { basename } from 'node:path';
import { chromium } from 'playwright';
import { buildTestPage } from '../../tools/lib/test-page.mjs';
const b = await chromium.launch();
const out = {};
const one = async (name, land, seed) => {
  const f = `${tmpdir()}/visits-${basename(name)}-${land[0]}${seed}.html`;
  fs.writeFileSync(
    f,
    buildTestPage(fs.readFileSync(name, 'utf8')).replace(
      /<link[^>]+fonts\.(googleapis|gstatic)\.com[^>]*>/g,
      '',
    ),
  );
  const p = await b.newPage();
  await p.goto('file://' + f, { waitUntil: 'load' });
  const r = await p.evaluate(
    ([land, seed]) => {
      const C = window.__colony;
      C.pauseUi();
      Object.assign(C.P, { land, seed, rix: 0, k: 1 });
      C.reset();
      let ct = 0,
        still = 0,
        near = 0,
        visits = 0,
        full = 0,
        hungry = 0,
        E = 0,
        leave = 0,
        left = 0;
      const last = new Map(),
        lens = [],
        at = new Map();
      for (let i = 0; i < 12000; i++) {
        C.step();
        const t = C.S.tick;
        for (const c of C.S.cats) {
          if (c.dead || c.nest) continue;
          ct++;
          if (c.meal && c.meal.left < 16) still++;
          if (c.E < 35) hungry++;
          E += c.E;
          const trip = c.tgt?.k === 'stn' && c.tgt.s && Math.hypot(c.tgt.s.x - c.x, c.tgt.s.y - c.y) < 32;
          if (trip) {
            near++;
            at.set(c.id, (at.get(c.id) ?? 0) + 1);
          } else if (at.has(c.id)) {
            if ((last.get(c.id) ?? -99) >= t - 60) {
              lens.push(at.get(c.id));
              leave += c.E;
              left++;
            }
            at.delete(c.id);
          }
          if (c.ateT === t) {
            if (t - (last.get(c.id) ?? -99) > 30) visits++;
            last.set(c.id, t);
          }
        }
      }
      lens.sort((a, b) => a - b);
      return {
        ct,
        still,
        near,
        visits,
        hungry,
        E,
        leave,
        left,
        lens,
        done: C.S.mealsDone ?? 0,
        cut: C.S.mealsCut ?? 0,
        contests: C.S.contests,
      };
    },
    [land, seed],
  );
  await p.close();
  const o = (out[name] ??= {
    ct: 0,
    still: 0,
    near: 0,
    visits: 0,
    hungry: 0,
    E: 0,
    leave: 0,
    left: 0,
    done: 0,
    cut: 0,
    contests: 0,
    lens: [],
  });
  for (const k in r) k === 'lens' ? o.lens.push(...r.lens) : (o[k] += r[k]);
};
const jobs = process.argv
  .slice(2)
  .flatMap(n =>
    ['Farmstead', 'Suburban edge', 'Industrial lot', 'Old city'].flatMap(l =>
      [1001, 1002].map(s => [n, l, s]),
    ),
  );
await Promise.all(
  [0, 1, 2, 3].map(async () => {
    while (jobs.length) await one(...jobs.shift());
  }),
);
await b.close();
for (const [n, o] of Object.entries(out)) {
  o.lens.sort((a, b) => a - b);
  const q = x => o.lens[Math.floor(o.lens.length * x)];
  console.log(
    n,
    JSON.stringify({
      catDays: (o.ct / 1200) | 0,
      eating: ((100 * o.still) / o.ct).toFixed(2) + '%',
      near: ((100 * o.near) / o.ct).toFixed(2) + '%',
      visitsPerDay: ((o.visits / o.ct) * 1200).toFixed(2),
      hungry: ((100 * o.hungry) / o.ct).toFixed(2) + '%',
      meanEnergy: (o.E / o.ct).toFixed(1),
      energyOnLeaving: (o.leave / o.left).toFixed(1),
      done: o.done,
      cut: o.cut,
      contests: o.contests,
      nearSteps: [q(0.1), q(0.5), q(0.9)],
    }),
  );
}
