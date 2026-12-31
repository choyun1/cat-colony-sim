//# CSV export, the sim info strip and low-power mode, the animation loop and startup.
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

import { TY, DAY, P, $, SPEEDS } from '../sim/constants.js';
import { S, run, spdIx, busy, setRun, setSpdIx } from '../sim/shared-state.js';
import { dayNumber } from '../sim/weather.js';
import { TRAITS } from '../sim/genetics.js';
import { reset } from '../sim/reset.js';
import { step } from '../sim/step.js';
import { archiveGeneration } from '../sim/archive.js';
import { lastRows } from '../sim/overlays-and-records.js';
import { map, eco, setEco } from './looks.js';
import { seasonRepaint, resize } from './paint.js';
import { draw } from './draw.js';
import { catView } from './cat-looks.js';
import { ui } from './charts-and-panels.js';
import { drawCharts, chartIsPointedAt } from './dashboard.js';
import { realityRows } from './reality-check.js';
import { drawFamilies } from './family.js';
import { openTabFromAddress, whenTabOpens } from './tabs.js';
import { restart } from './controls.js';
import { updateInsp } from './inspect.js';

// ---------- CSV export ----------
// Three downloads: every cat that has lived on the map (from the archive),
// one row per day of colony counts, and the Stats and Reality check tables.
// Each file is named <what>-map<seed>-day<day>.csv.

// A CSV field: quoted when it holds a comma, quote, or line break, with its
// quotes doubled.
const csvQuote = v => {
    if (v == null) return '';
    const t = String(v);
    return /[",\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
  },
  toCSV = (head, rows) => [head.join(','), ...rows.map(r => r.map(csvQuote).join(','))].join('\n');
// Inside a claude.ai artifact a plain download link does nothing; the page
// asks the artifact for its downloads service instead, when there is one.
let claudeDownloads = null;
try {
  if (window.claude && window.claude.use)
    window.claude
      .use('downloads')
      .then(d => {
        claudeDownloads = d;
      })
      .catch(() => {});
} catch (e) {}
// Saves text as a CSV file: through the artifact's downloads service if it
// has one, else through a temporary link (an ordinary web page), else says
// downloads aren't available.
function saveCSV(name, text) {
  const fileName = name + '-map' + P.seed + '-day' + dayNumber() + '.csv',
    note = $('csvNote');
  if (claudeDownloads) {
    claudeDownloads
      .save({ filename: fileName, data: text })
      .then(() => {
        note.textContent = 'Saved ' + fileName;
      })
      .catch(e => {
        note.textContent =
          e && e.code === 'declined' ? 'Download canceled.' : "Couldn't save the file here.";
      });
    return;
  }
  if (!window.claude) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 1000);
    note.textContent = 'Saved ' + fileName;
    return;
  }
  note.textContent = "Downloads aren't available in this view.";
}
$('csvCats').onclick = () => {
  const traitNames = Object.keys(TRAITS),
    day = x => Math.floor(x / DAY) + 1;
  saveCSV(
    'cats',
    toCSV(
      [
        'id',
        'name',
        'type',
        'sex',
        'coat',
        'origin',
        'mother_id',
        'father_id',
        'female_line',
        'generation',
        'born_day',
        'first_seen_day',
        'left_day',
        'fate',
        'age_days',
        'neutered',
        'kittens',
        ...traitNames.map(k => 'trait_' + k),
      ],
      [...S.arch.values()].map(record => [
        record.id,
        record.name || record.nick || '',
        TY[record.t].k,
        record.fem ? 'female' : 'male',
        record.coat,
        record.origin,
        record.momId,
        record.dadId,
        record.line,
        archiveGeneration(record),
        day(record.born),
        day(record.seen),
        record.died != null ? day(record.died) : '',
        record.died != null ? record.cause : 'alive',
        Math.floor((record.age || 0) / DAY),
        record.neut ? 'yes' : 'no',
        record.kids.length,
        ...traitNames.map(k => (record.tr[k] != null ? +record.tr[k].toFixed(3) : '')),
      ]),
    ),
  );
};
$('csvDaily').onclick = () => {
  const daily = S.daily || [];
  if (!daily.length) return;
  const columns = Object.keys(daily[0]).filter(column => column !== 'lines');
  saveCSV(
    'daily-colony',
    toCSV(
      columns,
      daily.map(row => columns.map(column => row[column])),
    ),
  );
};
$('csvStats').onclick = () => {
  const strip = v => String(v).replace(/<[^>]*>/g, '');
  saveCSV(
    'stats',
    toCSV(
      ['section', 'item', 'value', 'real_world_low', 'real_world_high', 'real_world', 'source'],
      [
        ...lastRows.map(([k, v]) => ['Stats', k, strip(v), '', '', '', '']),
        ...realityRows().map(([k, v, f, r, txt, src]) => [
          'Reality check',
          k,
          v == null ? '' : f(v),
          r ? r[0] : '',
          r ? r[1] : '',
          txt,
          src,
        ]),
      ],
    ),
  );
};
// ---------- play, speed, and the animation loop ----------
$('play').onclick = () => {
  setRun(!run);
  $('play').textContent = run ? 'Pause' : 'Play';
  $('play').classList.toggle('on', run);
};
$('reset').onclick = restart;
// The speed slider has one stop per entry of SPEEDS, evenly spaced; its value is the
// position in that list, not the speed itself. Clicking a number under it goes to that stop.
$('spd').max = SPEEDS.length - 1;
$('spdStops').innerHTML = SPEEDS.map((speed, i) => `<span data-stop="${i}">${speed}×</span>`).join(
  '',
);
function showSpeed() {
  const speed = SPEEDS[spdIx] + '×';
  $('spd').value = spdIx;
  $('spd').setAttribute('aria-valuetext', speed);
  $('spdNow').textContent = speed;
  $('spdLag').textContent = '';
  for (const label of $('spdStops').children)
    label.classList.toggle('now', +label.dataset.stop === spdIx);
}
function chooseSpeed(index) {
  setSpdIx(index);
  effAvg = SPEEDS[index];
  showSpeed();
}
$('spd').oninput = () => chooseSpeed(+$('spd').value);
$('spdStops').onclick = event => {
  const stop = event.target.dataset.stop;
  if (stop !== undefined) chooseSpeed(+stop);
};
showSpeed();
// Redraws the map's background and the charts when the map's width changes
// (window resized, panel opened).
let lastMapWidth = 0;
const mapResizeObserver = new ResizeObserver(() => {
  if (map.clientWidth !== lastMapWidth) {
    lastMapWidth = map.clientWidth;
    resize();
    if (S) drawCharts();
  }
});
mapResizeObserver.observe(map);
reset();
let frameCount = 0;
// the speed the sim has actually run at lately, as a multiple of 1×
// (a running average), for the "running at" note when it falls behind
let effAvg = 1;
// The clock: 1× is 60 simulation steps a second whatever the screen's refresh rate (a 120 Hz screen used to run, and draw, twice as much).
// The map is redrawn 30 times a second, or 15 in Low power mode, which also gives the simulation less time per frame (high speeds then lag).
// Nothing is drawn while the tab is hidden, and the map isn't redrawn while it's scrolled out of view.
const ecoLabel = () => {
  $('eco').textContent = eco ? 'Low power: on' : 'Low power: off';
  $('eco').classList.toggle('on', eco);
};
let mapSeen = true;
try {
  new IntersectionObserver(es => {
    mapSeen = es[0].isIntersecting;
  }).observe(map);
} catch (e) {}
// stepsOwed: sim steps due by the clock but not yet run. Each frame adds
// speed × 60 steps per second of time passed, then runs steps until it owes
// less than one or the frame's time budget (26 ms, or 14 in Low power) is
// spent. Steps are dropped rather than run later once more than a quarter
// second's worth (at that speed) is owed, so a slow computer runs slower
// instead of falling ever further behind.
let lastDraw = 0,
  lastChartDraw = 0,
  stepsOwed = 0;
function loop(now) {
  requestAnimationFrame(loop);
  if (busy || document.hidden) return;
  const framesPerSecond = eco ? 15 : 30;
  // skip screen refreshes until a frame is due (3 ms early is close enough);
  // elapsed is capped at 250 ms so a long pause doesn't pile up steps
  if (now - lastDraw < 1000 / framesPerSecond - 3) return;
  const elapsed = Math.min(250, now - (lastDraw || now - 1000 / framesPerSecond));
  lastDraw = now;
  if (run) {
    const speed = SPEEDS[spdIx];
    stepsOwed += (speed * 60 * elapsed) / 1000;
    const sliceStart = performance.now(),
      budget = eco ? 14 : 26;
    // at least one step a frame, then more while the budget lasts
    let stepsRun = 0;
    while (stepsOwed >= 1 && (stepsRun === 0 || performance.now() - sliceStart < budget)) {
      step();
      stepsOwed--;
      stepsRun++;
    }
    if (stepsOwed > speed * 15) stepsOwed = 0;
    effAvg = effAvg * 0.85 + (stepsRun / (elapsed / 1000) / 60) * 0.15;
    // "running at N×" shows when the sim runs below 85% of the chosen speed
    const lag = speed > 1 && effAvg < speed * 0.85;
    $('spdLag').textContent = lag ? 'running at ' + Math.max(1, Math.round(effAvg)) + '×' : '';
  }
  if (mapSeen) draw();
  // panels, the inspector, and the season's colors about 4 times a second
  if (++frameCount % (eco ? 4 : 8) === 0) {
    ui();
    updateInsp();
    seasonRepaint();
  }
  // The dashboard is redrawn about once a second, and waits while the pointer is
  // on a chart so that the numbers being read stay put.
  if (now - lastChartDraw > (eco ? 2000 : 1000) && !chartIsPointedAt()) {
    lastChartDraw = now;
    drawCharts();
  }
}
// ---------- sim info strip and low power ----------
// These choices, and the collars on the map, are kept in the browser (localStorage) between visits.
let hudOn = true;
try {
  hudOn = localStorage.getItem('colonyHud') !== '0';
} catch (e) {}
const hudLabel = () => {
  $('hudb').textContent = hudOn ? 'Sim info: on' : 'Sim info: off';
  $('hudb').classList.toggle('on', hudOn);
  $('hud').classList.toggle('off', !hudOn);
  $('hudT').classList.toggle('off', !hudOn);
  $('hudT').textContent = hudOn ? 'Hide info' : 'Info';
};
$('hudb').onclick = $('hudT').onclick = () => {
  hudOn = !hudOn;
  try {
    localStorage.setItem('colonyHud', hudOn ? '1' : '0');
  } catch (e) {}
  hudLabel();
};
hudLabel();
try {
  catView.collars = localStorage.getItem('colonyCollars') !== '0';
} catch (e) {}
const collarLabel = () => {
  $('collars').textContent = catView.collars ? 'Collars: on' : 'Collars: off';
  $('collars').classList.toggle('on', catView.collars);
};
$('collars').onclick = () => {
  catView.collars = !catView.collars;
  try {
    localStorage.setItem('colonyCollars', catView.collars ? '1' : '0');
  } catch (e) {}
  collarLabel();
  if (S) {
    draw();
    ui();
  }
};
collarLabel();
$('eco').onclick = () => {
  setEco(!eco);
  try {
    localStorage.setItem('colonyEco', eco ? '1' : '0');
  } catch (e) {}
  ecoLabel();
  resize();
  if (S) drawCharts();
};
ecoLabel();
if (eco) {
  resize();
}
// ---------- startup ----------
whenTabOpens('families', drawFamilies);
ui();
openTabFromAddress();
drawCharts();
requestAnimationFrame(loop);
