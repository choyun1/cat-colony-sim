//# Skip 10 days, batch runs and A/B comparisons.
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

import { TY, DAY, P, TOG, $, clamp } from '../sim/constants.js';
import { S, busy, setBusyFlag } from '../sim/shared-state.js';
import { K } from '../sim/map/tiles.js';
import { dayNumber } from '../sim/weather.js';
import { ADULT } from '../sim/disease-and-life-cycle.js';
import { reset } from '../sim/reset.js';
import { step } from '../sim/step.js';
import { ui } from './charts-and-panels.js';
import { drawCharts } from './dashboard.js';

// ---------- fast-forward and batch runs (no drawing) ----------
function chunked(work, done) {
  const tick = () => {
    if (!busy) return;
    const t0 = performance.now();
    while (performance.now() - t0 < 35) {
      if (work()) {
        setBusyFlag(null);
        done();
        return;
      }
    }
    setTimeout(tick, 0);
  };
  setBusyFlag(true);
  setTimeout(tick, 0);
}
function setBusy(txt) {
  $('hBusy').hidden = !txt;
  $('hBusy').textContent = txt || '';
}
$('ff').onclick = () => {
  if (busy) return;
  const target = S.tick + 10 * DAY;
  setBusy('Skipping…');
  chunked(
    () => {
      for (let i = 0; i < 50; i++) {
        step();
        if (S.tick >= target) return true;
      }
      setBusy('Skipping… day ' + dayNumber());
      return false;
    },
    () => {
      setBusy('');
      ui();
      drawCharts();
    },
  );
};
const mean = a => a.reduce((x, y) => x + y, 0) / a.length,
  sd = a => {
    const m = mean(a);
    return Math.sqrt(mean(a.map(v => (v - m) ** 2)));
  };
// ---------- batch runs and A/B comparisons ----------
let setupA = null,
  sameMapEveryRun = true,
  settingsBeforeBatch = null;
const BATCH_SKIP_SETTINGS = new Set(['bruns', 'bdays', 'rix', 'crQuit', 'crRel']);
const setLabel = k => {
  const t = TOG.find(x => x[0] === k);
  if (t) return t[1];
  const el = document.getElementById(k);
  if (el && el.closest('label')) return el.closest('label').firstChild.textContent.trim();
  return (
    {
      land: 'Landscape',
      seed: 'Map seed',
      preset: 'Starting mix',
      pref: 'Which cats people favor',
      prior: "Newcomers' likely type",
      tnrMode: 'TNR program',
      mc: 'Noki & Meko',
      rmap: 'Random map',
    }[k] || k
  );
};
const formatSettingValue = v =>
  typeof v === 'boolean'
    ? v
      ? 'on'
      : 'off'
    : typeof v === 'number'
      ? (+v.toFixed(2)).toString()
      : String(v);
function settingsDiffAB() {
  if (!setupA) return [];
  const d = [];
  for (const k in P) {
    if (BATCH_SKIP_SETTINGS.has(k) || (k === 'armor' && !P.mc)) continue;
    if (JSON.stringify(setupA[k]) !== JSON.stringify(P[k]))
      d.push(setLabel(k) + ': ' + formatSettingValue(setupA[k]) + ' → ' + formatSettingValue(P[k]));
  }
  return d;
}
function showSetupA() {
  const d = settingsDiffAB();
  $('bab').disabled = !setupA || !d.length;
  $('bclr').hidden = !setupA;
  $('bA').textContent = !setupA
    ? 'No setup saved as A yet.'
    : d.length
      ? 'B (the current settings) differs from A in: ' + d.join('; ') + '.'
      : 'A is saved. Now change the settings you want to test; the current settings become B.';
}
setInterval(() => {
  if (setupA && !busy) showSetupA();
}, 800);
$('bsame').onclick = () => {
  sameMapEveryRun = !sameMapEveryRun;
  $('bsame').classList.toggle('on', sameMapEveryRun);
  $('bsame').textContent = sameMapEveryRun ? 'Same map every run' : 'A different map each run';
};
$('bsave').onclick = () => {
  setupA = JSON.parse(JSON.stringify(P));
  showSetupA();
};
$('bclr').onclick = () => {
  setupA = null;
  showSetupA();
};
// what one run produced
const DGROUP = {
  'Illness (all kinds)': ['Disease', 'Cat flu', 'FeLV'],
  'Predators': [
    'Coyote',
    'Taken by a fox',
    'Taken by a hawk or owl',
    'Killed by a dog',
    'Killed by a raccoon',
  ],
  'Starvation': ['Starved'],
  'Cars': ['Hit by car'],
  'Fights and toms': ['Fight injury', 'Killed by a tom'],
  'Old age': ['Old age'],
};
function runStats(samples) {
  const C = S.cats,
    ad = C.filter(c => c.age >= ADULT),
    n = TY.map(() => 0);
  for (const c of C) n[c.t]++;
  const tot = C.length || 1,
    D = S.deaths,
    dt = Object.values(D).reduce((a, b) => a + b, 0) || 1;
  const o = {
    'Cats at the end': C.length,
    'Cats, average over the run': mean(samples),
    'Cats, lowest': Math.min(...samples),
    'Cats, highest': Math.max(...samples),
    'Kittens born': S.births,
    'Kittens surviving to adulthood': (() => {
      const still = C.filter(c => c.age < ADULT).length,
        known = S.births - still;
      return known > 0 ? clamp((known - S.kdead) / known, 0, 1) : 0;
    })(),
    'Adults neutered at the end': ad.length ? ad.filter(c => c.neut).length / ad.length : 0,
    'Adopted': S.adopted.reduce((a, b) => a + b, 0),
    'Taken by animal control': S.acRemoved || 0,
    'Food eaten by bowl raiders': Math.round(S.raided || 0),
    'Litters per breeding queen per year': S.queenT
      ? (S.litters || 0) / (S.queenT / (4 * P.slen * DAY))
      : 0,
    'Average age at death, adults (years)': S.adDied ? S.adAge / S.adDied / (4 * P.slen * DAY) : 0,
    'Average tameness': ad.length ? mean(ad.map(c => c.tr.tame)) : 0,
    'Average aggression': ad.length ? mean(ad.map(c => c.tr.esc)) : 0,
  };
  for (const g in DGROUP)
    o['Deaths: ' + g.toLowerCase()] = DGROUP[g].reduce((a, k) => a + (D[k] || 0), 0) / dt;
  TY.forEach((t, i) => (o['Share that are ' + t.k + 's'] = n[i] / tot));
  return o;
}
const isPercentMeasure = k =>
    /share|surviving|neutered|Deaths:/i.test(k) && !/Kittens born/.test(k),
  formatMeasure = (k, v) =>
    isPercentMeasure(k)
      ? Math.round(v * 100) + '%'
      : /^Average t|^Average a|per year|years/.test(k)
        ? v.toFixed(2)
        : Math.abs(v) >= 10 || Number.isInteger(v)
          ? Math.round(v).toString()
          : v.toFixed(1);
function runBatch(cfgs) {
  if (busy) return;
  P.rix = 0;
  const R = P.bruns,
    D = P.bdays,
    keep = (settingsBeforeBatch = JSON.parse(JSON.stringify(P))),
    base = P.seed,
    res = cfgs.map(() => []),
    jobs = R * cfgs.length;
  let j = 0,
    samples = [],
    doneT = 0;
  const seedFor = r => (sameMapEveryRun ? base : 1 + ((base + r * 7919) % 99999));
  const start = () => {
    const ci = j % cfgs.length,
      r = Math.floor(j / cfgs.length);
    Object.assign(P, cfgs[ci], { bruns: keep.bruns, bdays: keep.bdays });
    P.seed = sameMapEveryRun ? cfgs[ci].seed : seedFor(r);
    P.rix = sameMapEveryRun ? r : 0;
    reset();
    samples = [];
  };
  $('bgo').hidden = $('bsave').hidden = $('bab').hidden = $('bclr').hidden = true;
  $('bstop').hidden = false;
  $('bprog').hidden = false;
  $('bres').innerHTML = '';
  setBusyFlag(true);
  start();
  chunked(
    () => {
      for (let i = 0; i < 50; i++) {
        step();
        doneT++;
        if (S.tick % DAY === 0) samples.push(S.cats.length);
        if (S.tick >= D * DAY) {
          res[j % cfgs.length].push(runStats(samples));
          j++;
          if (j >= jobs) return true;
          start();
        }
      }
      $('bprog').firstElementChild.style.width =
        ((100 * doneT) / (jobs * D * DAY)).toFixed(1) + '%';
      $('bstat').textContent =
        (cfgs.length > 1
          ? (j % 2 ? 'B' : 'A') + ', run ' + (Math.floor(j / 2) + 1)
          : 'Run ' + (j + 1)) +
        ' of ' +
        R +
        ', day ' +
        dayNumber() +
        ' of ' +
        D;
      return false;
    },
    () => {
      Object.assign(P, keep);
      settingsBeforeBatch = null;
      $('bgo').hidden = $('bsave').hidden = $('bab').hidden = false;
      $('bstop').hidden = true;
      $('bprog').hidden = true;
      showSetupA();
      const keys = Object.keys(res[0][0]),
        ms = a => `${formatMeasure('', 0) === '' ? '' : ''}`;
      const cell = (k, a) => {
        const m = mean(a),
          d = sd(a);
        return (
          formatMeasure(k, m) +
          ' <span style="color:var(--mute)">±' +
          formatMeasure(k, d) +
          '</span>'
        );
      };
      if (cfgs.length === 1) {
        $('bstat').textContent =
          `${R} runs of ${D} days, ${K === 1 ? '1 colony' : K * K + ' colonies'}, ${P.rmap ? (sameMapEveryRun ? 'map ' + P.seed : 'a different map each run') : 'classic map'}, current settings.`;
        $('bres').innerHTML =
          `<div class="tbl"><table><thead><tr><th>Outcome</th><th>Average ± spread (sd) over ${R} runs</th></tr></thead><tbody>${keys
            .map(
              k =>
                `<tr><td>${k}</td><td>${cell(
                  k,
                  res[0].map(o => o[k]),
                )}</td></tr>`,
            )
            .join('')}</tbody></table></div>`;
      } else {
        $('bstat').textContent =
          `${R} paired runs of ${D} days each for A and B. ${settingsDiffAB().length ? 'B differs from A in: ' + settingsDiffAB().join('; ') + '.' : ''}`;
        // paired comparison: the difference B minus A within each pair, and how large it is compared with its own run-to-run scatter
        const verdict = k => {
          const dd = res[1].map((o, i) => o[k] - res[0][i][k]),
            m = mean(dd),
            s_ = sd(dd) * Math.sqrt(dd.length / (dd.length - 1 || 1));
          if (!s_) return m ? ['Clear', '#7fd1a3'] : ['No difference', 'var(--mute)'];
          const t = Math.abs(m) / (s_ / Math.sqrt(dd.length));
          return t >= 3
            ? ['Clear', '#7fd1a3']
            : t >= 2
              ? ['Likely', '#ffd84d']
              : ["Can't tell", 'var(--mute)'];
        };
        $('bres').innerHTML =
          `<div class="tbl"><table><thead><tr><th>Outcome</th><th>A</th><th>B</th><th>B minus A</th><th>Real difference?</th></tr></thead><tbody>${keys
            .map(k => {
              const a = res[0].map(o => o[k]),
                b_ = res[1].map(o => o[k]),
                dm = mean(b_) - mean(a),
                [v, col] = verdict(k);
              return `<tr><td>${k}</td><td>${cell(k, a)}</td><td>${cell(k, b_)}</td><td>${dm > 0 ? '+' : ''}${formatMeasure(k, dm)}</td><td style="color:${col}">${v}</td></tr>`;
            })
            .join('')}</tbody></table></div>
        <p class="note">± is the spread across runs (standard deviation). "Real difference?" compares the gap between each pair of runs with how much that gap varies from pair to pair: Clear means it's very unlikely to be luck, Likely means probably real, Can't tell means more runs (or a bigger effect) are needed.</p>`;
      }
      reset();
      ui();
      drawCharts();
    },
  );
}
$('bgo').onclick = () => runBatch([JSON.parse(JSON.stringify(P))]);
$('bab').onclick = () => {
  if (setupA) runBatch([setupA, JSON.parse(JSON.stringify(P))]);
};
$('bstop').onclick = () => {
  setBusyFlag(null);
  if (settingsBeforeBatch) {
    Object.assign(P, settingsBeforeBatch);
    settingsBeforeBatch = null;
  }
  $('bgo').hidden = $('bsave').hidden = $('bab').hidden = false;
  $('bstop').hidden = true;
  $('bprog').hidden = true;
  $('bstat').textContent = 'Canceled.';
  showSetupA();
  reset();
  ui();
  drawCharts();
};
