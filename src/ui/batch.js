//# Skip 10 days, batch runs, and A/B comparisons.
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

import { TY, DAY, P, TOG, $ } from '../sim/constants.js';
import { S, busy, setBusyFlag } from '../sim/shared-state.js';
import { K } from '../sim/map/tiles.js';
import { dayNumber } from '../sim/weather.js';
import { ADULT } from '../sim/disease-and-life-cycle.js';
import { kittenFates } from '../sim/archive.js';
import { reset } from '../sim/reset.js';
import { step } from '../sim/step.js';
import { ui } from './charts-and-panels.js';
import { drawCharts } from './dashboard.js';

// ---------- fast-forward and batch runs (no drawing) ----------
// Runs work() in slices of about 35 ms, with a pause between slices so the
// page can still redraw and take clicks, until work() returns true; then
// calls done(). While it runs, the busy flag is set: the animation loop
// stops stepping and most buttons do nothing. Clearing the flag (the Stop
// button) ends it at the next slice without calling done().
function chunked(work, done) {
  const tick = () => {
    if (!busy) return;
    const sliceStart = performance.now();
    while (performance.now() - sliceStart < 35) {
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
// The note beside the map while the page is busy ('' hides it).
function setBusy(txt) {
  $('hBusy').hidden = !txt;
  $('hBusy').textContent = txt || '';
}
// Skip 10 days: runs the sim 10 days ahead without drawing the map.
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
// mean and standard deviation (population form, dividing by n)
const mean = a => a.reduce((x, y) => x + y, 0) / a.length,
  sd = a => {
    const m = mean(a);
    return Math.sqrt(mean(a.map(v => (v - m) ** 2)));
  };
// ---------- batch runs and A/B comparisons ----------
// A batch runs the current settings P.bruns times for P.bdays days each,
// with the map drawing off, and shows each outcome's average and spread.
// An A/B batch saves one set of settings as A, lets the person change some,
// and runs A and B in pairs on the same seeds, so each pair differs only
// in the settings changed.
//
// setupA: the settings saved as A (a copy of P), or null.
// sameMapEveryRun: every run uses the map seed; otherwise each round gets
//   its own seed.
// settingsBeforeBatch: P as it was before the batch, put back afterward.
let setupA = null,
  sameMapEveryRun = true,
  settingsBeforeBatch = null;
// settings left out when listing how B differs from A: the batch's own
// settings, the random stream index, and two settings used only by test runs
// (the year caretakers quit, caretakers' reliability)
const BATCH_SKIP_SETTINGS = new Set(['bruns', 'bdays', 'rix', 'crQuit', 'crRel']);
// The name a setting has on the page: its toggle's label, the label around
// its slider, or a name from the list here; otherwise its key in P.
const setLabel = key => {
  const toggle = TOG.find(x => x[0] === key);
  if (toggle) return toggle[1];
  const input = document.getElementById(key);
  if (input && input.closest('label')) return input.closest('label').firstChild.textContent.trim();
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
    }[key] || key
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
// Lists the settings where B (the current P) differs from A, as
// "Name: value in A → value in B".
function settingsDiffAB() {
  if (!setupA) return [];
  const changes = [];
  for (const key in P) {
    if (BATCH_SKIP_SETTINGS.has(key) || (key === 'armor' && !P.mc)) continue;
    if (JSON.stringify(setupA[key]) !== JSON.stringify(P[key]))
      changes.push(
        setLabel(key) + ': ' + formatSettingValue(setupA[key]) + ' → ' + formatSettingValue(P[key]),
      );
  }
  return changes;
}
// Says whether A is saved and how B differs from it; the A/B button works
// only when there is a difference. Checked every 0.8 s while A is saved.
function showSetupA() {
  const changes = settingsDiffAB();
  $('bab').disabled = !setupA || !changes.length;
  $('bclr').hidden = !setupA;
  $('bA').textContent = !setupA
    ? 'No setup saved as A yet.'
    : changes.length
      ? 'B (the current settings) differs from A in: ' + changes.join('; ') + '.'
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
// Locks the settings during a batch, which swaps its own settings in and out
// of P: a change made then would be lost or would leak into the runs.
function lockSettings(locked) {
  const side = document.querySelector('.side');
  side.inert = locked;
  side.classList.toggle('locked', locked);
  for (const id of ['bruns', 'bdays', 'bsame']) $(id).disabled = locked;
}
// what one run produced
// causes of death grouped for the batch table (the names are S.deaths keys)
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
// The outcomes of one finished run, from the state at its end. samples is
// the number of cats at the start of each day. Death rows are shares of all
// deaths (adoptions, removals, and cats leaving are not deaths), and type rows
// are shares of the cats alive at the end.
function runStats(samples) {
  const cats = S.cats,
    adults = cats.filter(c => c.age >= ADULT),
    countByType = TY.map(() => 0);
  for (const c of cats) countByType[c.t]++;
  const catCount = cats.length || 1,
    deaths = S.deaths,
    totalDeaths = Object.values(deaths).reduce((a, b) => a + b, 0) || 1;
  const stats = {
    'Cats at the end': cats.length,
    'Cats, average over the run': mean(samples),
    'Cats, lowest': Math.min(...samples),
    'Cats, highest': Math.max(...samples),
    'Kittens born': S.births,
    'Kittens surviving to adulthood': (() => {
      const { grewUp, died } = kittenFates();
      return grewUp + died ? grewUp / (grewUp + died) : 0;
    })(),
    'Adults neutered at the end': adults.length
      ? adults.filter(c => c.neut).length / adults.length
      : 0,
    'Adopted': S.adopted.reduce((a, b) => a + b, 0),
    'Taken by animal control': S.acRemoved || 0,
    'Food eaten by bowl raiders': Math.round(S.raided || 0),
    'Litters per breeding queen per year': S.queenT
      ? (S.litters || 0) / (S.queenT / (4 * P.slen * DAY))
      : 0,
    'Average age at death, adults (years)': S.adDied ? S.adAge / S.adDied / (4 * P.slen * DAY) : 0,
    'Average tameness': adults.length ? mean(adults.map(c => c.tr.tame)) : 0,
    'Average aggression': adults.length ? mean(adults.map(c => c.tr.esc)) : 0,
  };
  for (const group in DGROUP)
    stats['Deaths: ' + group.toLowerCase()] =
      DGROUP[group].reduce((a, k) => a + (deaths[k] || 0), 0) / totalDeaths;
  TY.forEach((t, i) => (stats['Share that are ' + t.k + 's'] = countByType[i] / catCount));
  return stats;
}
// how each outcome is printed: shares as percents, averages, and yearly
// rates with 2 decimals, counts as whole numbers
const isPercentMeasure = measure =>
    /share|surviving|neutered|Deaths:/i.test(measure) && !/Kittens born/.test(measure),
  formatMeasure = (measure, value) =>
    isPercentMeasure(measure)
      ? Math.round(value * 100) + '%'
      : /^Average t|^Average a|per year|years/.test(measure)
        ? value.toFixed(2)
        : Math.abs(value) >= 10 || Number.isInteger(value)
          ? Math.round(value).toString()
          : value.toFixed(1);
// Runs a batch: setups holds one set of settings (a plain batch) or two
// (A and B). Runs take turns, A then B in each round, and a round's A and
// B share one seed: with the same map every run, the map seed with random
// stream P.rix = round; otherwise a seed made from the round number (7919
// is a prime, to spread the seeds out). At the end the settings are put
// back, the table is filled in, and the sim starts over.
function runBatch(setups) {
  if (busy) return;
  P.rix = 0;
  const runs = P.bruns,
    days = P.bdays,
    savedSettings = (settingsBeforeBatch = JSON.parse(JSON.stringify(P))),
    baseSeed = P.seed,
    results = setups.map(() => []),
    totalRuns = runs * setups.length;
  let runsDone = 0,
    samples = [],
    ticksDone = 0;
  const seedFor = round => (sameMapEveryRun ? baseSeed : 1 + ((baseSeed + round * 7919) % 99999));
  const start = () => {
    const setupIndex = runsDone % setups.length,
      round = Math.floor(runsDone / setups.length);
    Object.assign(P, setups[setupIndex], {
      bruns: savedSettings.bruns,
      bdays: savedSettings.bdays,
    });
    P.seed = sameMapEveryRun ? setups[setupIndex].seed : seedFor(round);
    P.rix = sameMapEveryRun ? round : 0;
    reset();
    samples = [];
  };
  $('bgo').hidden = $('bsave').hidden = $('bab').hidden = $('bclr').hidden = true;
  $('bstop').hidden = false;
  $('bprog').hidden = false;
  $('bres').innerHTML = '';
  lockSettings(true);
  setBusyFlag(true);
  start();
  chunked(
    () => {
      for (let i = 0; i < 50; i++) {
        step();
        ticksDone++;
        if (S.tick % DAY === 0) samples.push(S.cats.length);
        if (S.tick >= days * DAY) {
          results[runsDone % setups.length].push(runStats(samples));
          runsDone++;
          if (runsDone >= totalRuns) return true;
          start();
        }
      }
      $('bprog').firstElementChild.style.width =
        ((100 * ticksDone) / (totalRuns * days * DAY)).toFixed(1) + '%';
      $('bstat').textContent =
        (setups.length > 1
          ? (runsDone % 2 ? 'B' : 'A') + ', run ' + (Math.floor(runsDone / 2) + 1)
          : 'Run ' + (runsDone + 1)) +
        ' of ' +
        runs +
        ', day ' +
        dayNumber() +
        ' of ' +
        days;
      return false;
    },
    () => {
      lockSettings(false);
      Object.assign(P, savedSettings);
      settingsBeforeBatch = null;
      $('bgo').hidden = $('bsave').hidden = $('bab').hidden = false;
      $('bstop').hidden = true;
      $('bprog').hidden = true;
      showSetupA();
      const measures = Object.keys(results[0][0]);
      const cell = (measure, values) => {
        const average = mean(values),
          spread = sd(values);
        return (
          formatMeasure(measure, average) +
          ' <span style="color:var(--mute)">±' +
          formatMeasure(measure, spread) +
          '</span>'
        );
      };
      if (setups.length === 1) {
        $('bstat').textContent =
          `The current settings ran ${runs} times for ${days} days, with ${K === 1 ? '1 colony' : K * K + ' colonies'} on ${P.rmap ? (sameMapEveryRun ? 'map ' + P.seed : 'a different map each run') : 'the classic map'}.`;
        $('bres').innerHTML =
          `<div class="table-scroll"><table><thead><tr><th>Outcome</th><th>Average ± spread (sd) over ${runs} runs</th></tr></thead><tbody>${measures
            .map(
              measure =>
                `<tr><td>${measure}</td><td>${cell(
                  measure,
                  results[0].map(run => run[measure]),
                )}</td></tr>`,
            )
            .join('')}</tbody></table></div>`;
      } else {
        $('bstat').textContent =
          `A and B each ran ${runs} times for ${days} days, in pairs. ${settingsDiffAB().length ? 'B differs from A in: ' + settingsDiffAB().join('; ') + '.' : ''}`;
        // Paired comparison: the difference B minus A within each round, and how
        // large its mean is compared with its standard error (a paired t
        // statistic; sdDiff is the sample standard deviation, dividing by n - 1).
        // 3 or more is "Clear", 2 to 3 "Likely".
        const verdict = measure => {
          const differences = results[1].map((run, i) => run[measure] - results[0][i][measure]),
            meanDiff = mean(differences),
            sdDiff =
              sd(differences) * Math.sqrt(differences.length / (differences.length - 1 || 1));
          if (!sdDiff) return meanDiff ? ['Clear', '#7fd1a3'] : ['No difference', 'var(--mute)'];
          const tScore = Math.abs(meanDiff) / (sdDiff / Math.sqrt(differences.length));
          return tScore >= 3
            ? ['Clear', '#7fd1a3']
            : tScore >= 2
              ? ['Likely', '#ffd84d']
              : ["Can't tell", 'var(--mute)'];
        };
        $('bres').innerHTML =
          `<div class="table-scroll"><table><thead><tr><th>Outcome</th><th>A</th><th>B</th><th>B minus A</th><th>Real difference?</th></tr></thead><tbody>${measures
            .map(measure => {
              const valuesA = results[0].map(run => run[measure]),
                valuesB = results[1].map(run => run[measure]),
                meanDiff = mean(valuesB) - mean(valuesA),
                [label, color] = verdict(measure);
              return `<tr><td>${measure}</td><td>${cell(measure, valuesA)}</td><td>${cell(measure, valuesB)}</td><td>${meanDiff > 0 ? '+' : ''}${formatMeasure(measure, meanDiff)}</td><td style="color:${color}">${label}</td></tr>`;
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
// Stop: ends the batch where it is, puts the settings back, and starts over.
$('bstop').onclick = () => {
  setBusyFlag(null);
  lockSettings(false);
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
