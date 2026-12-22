//# CSV export, map labels and low-power mode, the animation loop and startup.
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
import { ui } from './charts-and-panels.js';
import { drawCharts, chartIsPointedAt } from './dashboard.js';
import { realityRows } from './reality-check.js';
import { drawFamilies } from './family.js';
import { openTabFromAddress, whenTabOpens } from './tabs.js';
import { restart } from './controls.js';
import { updateInsp } from './inspect.js';

// ---------- CSV export ----------
const csvQuote = v => {
    if (v == null) return '';
    const t = String(v);
    return /[",\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
  },
  toCSV = (head, rows) => [head.join(','), ...rows.map(r => r.map(csvQuote).join(','))].join('\n');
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
function saveCSV(name, text) {
  const fn = name + '-map' + P.seed + '-day' + dayNumber() + '.csv',
    note = $('csvNote');
  if (claudeDownloads) {
    claudeDownloads
      .save({ filename: fn, data: text })
      .then(() => {
        note.textContent = 'Saved ' + fn;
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
    a.download = fn;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 1000);
    note.textContent = 'Saved ' + fn;
    return;
  }
  note.textContent = "Downloads aren't available in this view.";
}
$('csvCats').onclick = () => {
  const T = Object.keys(TRAITS),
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
        ...T.map(k => 'trait_' + k),
      ],
      [...S.arch.values()].map(a => [
        a.id,
        a.name || a.nick || '',
        TY[a.t].k,
        a.fem ? 'female' : 'male',
        a.coat,
        a.origin,
        a.momId,
        a.dadId,
        a.line,
        archiveGeneration(a),
        day(a.born),
        day(a.seen),
        a.died != null ? day(a.died) : '',
        a.died != null ? a.cause : 'alive',
        Math.floor((a.age || 0) / DAY),
        a.neut ? 'yes' : 'no',
        a.kids.length,
        ...T.map(k => (a.tr[k] != null ? +a.tr[k].toFixed(3) : '')),
      ]),
    ),
  );
};
$('csvDaily').onclick = () => {
  const D = S.daily || [];
  if (!D.length) return;
  const H = Object.keys(D[0]).filter(k => k !== 'lines');
  saveCSV(
    'daily-colony',
    toCSV(
      H,
      D.map(r => H.map(k => r[k])),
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
let lastDraw = 0,
  lastChartDraw = 0,
  stepsOwed = 0;
function loop(now) {
  requestAnimationFrame(loop);
  if (busy || document.hidden) return;
  const fps = eco ? 15 : 30;
  if (now - lastDraw < 1000 / fps - 3) return;
  const dt = Math.min(250, now - (lastDraw || now - 1000 / fps));
  lastDraw = now;
  if (run) {
    const want = SPEEDS[spdIx];
    stepsOwed += (want * 60 * dt) / 1000;
    const t0 = performance.now(),
      budget = eco ? 14 : 26;
    let n = 0;
    while (stepsOwed >= 1 && (n === 0 || performance.now() - t0 < budget)) {
      step();
      stepsOwed--;
      n++;
    }
    if (stepsOwed > want * 15) stepsOwed = 0;
    effAvg = effAvg * 0.85 + (n / (dt / 1000) / 60) * 0.15;
    const lag = want > 1 && effAvg < want * 0.85;
    $('spdLag').textContent = lag ? 'running at ' + Math.max(1, Math.round(effAvg)) + '×' : '';
  }
  if (mapSeen) draw();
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
let hudOn = true;
try {
  hudOn = localStorage.getItem('colonyHud') !== '0';
} catch (e) {}
const hudLabel = () => {
  $('hudb').textContent = hudOn ? 'Map labels: on' : 'Map labels: off';
  $('hudb').classList.toggle('on', hudOn);
  $('hud').classList.toggle('off', !hudOn);
  $('hudT').classList.toggle('off', !hudOn);
  $('hudT').textContent = hudOn ? 'Hide labels' : 'Labels';
};
$('hudb').onclick = $('hudT').onclick = () => {
  hudOn = !hudOn;
  try {
    localStorage.setItem('colonyHud', hudOn ? '1' : '0');
  } catch (e) {}
  hudLabel();
};
hudLabel();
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
whenTabOpens('families', drawFamilies);
ui();
openTabFromAddress();
drawCharts();
requestAnimationFrame(loop);
