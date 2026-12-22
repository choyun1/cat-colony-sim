//# Buttons, sliders and map clicks.
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

import { P, TOG, PRIOR, PREF, PRESETS, $ } from '../sim/constants.js';
import { S, busy, setSEL } from '../sim/shared-state.js';
import { LANDS } from '../sim/map/terrain.js';
import { CLIMS, CLIMDEF } from '../sim/weather.js';
import { reset } from '../sim/reset.js';
import { setFamilyCatId, setFamilyShownT } from '../sim/overlays-and-records.js';
import { map, scale } from './looks.js';
import { ui } from './charts-and-panels.js';
import { drawCharts } from './dashboard.js';
import { updateInsp, setINFO, showInfo } from './inspect.js';

// ---------- controls ----------
export const restart = () => {
  if (!busy) {
    reset();
    ui();
    drawCharts();
  }
};
const SLIDERS = [
  ['tnr', v => v],
  ['tgt', v => Math.round(v * 100) + '%'],
  ['dump', v => v],
  ['imm', v => v],
  ['rate', v => v],
  ['food', v => v.toFixed(1) + '×'],
  ['share', v => Math.round(v * 100) + '%'],
  ['st', v => v],
  ['cost', v => v + '×'],
  ['dodge', v => Math.round(v * 100) + '%'],
  ['traf', v => v + '×'],
  ['slen', v => v + ' days'],
  ['rain', v => (v < 0.2 ? 'Dry' : v < 0.45 ? 'Mixed' : v < 0.7 ? 'Wet' : 'Very wet')],
  ['bruns', v => v],
  ['bdays', v => v],
];
SLIDERS.forEach(([id, f]) => {
  const el = $(id);
  el.value = P[id];
  const show = () => {
    P[id] = +el.value;
    $('v_' + id).textContent = f(P[id]);
  };
  show();
  el.addEventListener('input', show);
});
const btnGroup = (id, obj, key, after, src = P) => {
  $(id).innerHTML = Object.keys(obj)
    .map(k => `<button data-v="${k}">${k}</button>`)
    .join('');
  const mark = () =>
    $(id)
      .querySelectorAll('button')
      .forEach(b => b.classList.toggle('on', b.dataset.v === src[key]));
  mark();
  $(id).addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    src[key] = b.dataset.v;
    mark();
    after && after();
  });
};
btnGroup('prefs', PREF, 'pref');
btnGroup('tnrModes', { Off: 1, Steady: 1, Campaign: 1 }, 'tnrMode');
btnGroup('priors', PRIOR, 'prior');
// map and starting colony: changes wait in nextSetup until Generate map
const SETUP = ['land', 'seed', 'k', 'n0', 'preset', 'mc', 'season0', 'climate'],
  nextSetup = {};
SETUP.forEach(k => (nextSetup[k] = P[k]));
const markPendingSetup = () => {
  const d = SETUP.some(k => nextSetup[k] !== P[k]);
  $('pend').hidden = !d;
  $('gen').classList.toggle('on', d);
  $('mcBtn').classList.toggle('on', nextSetup.mc);
  $('seed').disabled = $('dice').disabled = nextSetup.land === 'Classic';
};
btnGroup('presets', PRESETS, 'preset', markPendingSetup, nextSetup);
btnGroup(
  'seasons0',
  { Spring: 1, Summer: 1, Autumn: 1, Winter: 1 },
  'season0',
  markPendingSetup,
  nextSetup,
);
const climNote = () => {
  const mx =
    (!nextSetup.climate || nextSetup.climate === 'Match landscape') &&
    !CLIMDEF[LANDS[nextSetup.land]];
  if (mx) {
    $('climNote').textContent =
      'Matching the landscape: a mixed map takes the climate of whichever landscape covers most of it.';
    return;
  }
  const n =
    nextSetup.climate && nextSetup.climate !== 'Match landscape'
      ? nextSetup.climate
      : CLIMDEF[LANDS[nextSetup.land]];
  $('climNote').textContent =
    (nextSetup.climate === 'Match landscape' ? 'Matching the landscape: ' : '') +
    n +
    '. ' +
    CLIMS[n].note;
};
btnGroup(
  'lands',
  LANDS,
  'land',
  () => {
    markPendingSetup();
    climNote();
  },
  nextSetup,
);
btnGroup(
  'climates',
  {
    'Match landscape': 1,
    'New England': 1,
    'Midwest': 1,
    'Mid-Atlantic': 1,
    'Mediterranean': 1,
    'Pacific Northwest': 1,
    'Gulf South': 1,
    'Desert Southwest': 1,
  },
  'climate',
  () => {
    markPendingSetup();
    climNote();
  },
  nextSetup,
);
climNote();
const mapSizeText = v => (v === 1 ? '1 colony' : `${v}×${v} = ${v * v} colonies`);
for (const [id, f] of [
  ['k', mapSizeText],
  ['n0', v => v],
]) {
  const el = $(id);
  el.value = nextSetup[id];
  const show = () => {
    nextSetup[id] = +el.value;
    $('v_' + id).textContent = f(nextSetup[id]);
    markPendingSetup();
  };
  show();
  el.addEventListener('input', show);
}
$('seed').value = nextSetup.seed;
$('seed').addEventListener('input', () => {
  const v = Math.round(+$('seed').value);
  if (v >= 1) {
    nextSetup.seed = Math.min(99999, v);
  }
  markPendingSetup();
});
$('seed').addEventListener('keydown', e => {
  if (e.key === 'Enter') $('gen').click();
});
$('dice').onclick = () => {
  nextSetup.seed = 1 + Math.floor(Math.random() * 99999);
  $('seed').value = nextSetup.seed;
  markPendingSetup();
};
$('mcBtn').onclick = () => {
  nextSetup.mc = !nextSetup.mc;
  markPendingSetup();
};
$('gen').onclick = () => {
  if (busy) return;
  if (nextSetup.mc && !P.mc) P.armor = true;
  Object.assign(P, nextSetup);
  P.rmap = P.land !== 'Classic';
  $('seed').value = P.seed;
  markToggles();
  markPendingSetup();
  restart();
};
['tg_world', 'tg_food', 'tg_cats', 'tg_people', 'tg_tnr'].forEach(id => {
  $(id).innerHTML = TOG.filter(t => 'tg_' + t[2] === id)
    .map(([k, l]) => `<button data-t="${k}" id="t_${k}">${l}</button>`)
    .join('');
  $(id).addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    P[b.dataset.t] = !P[b.dataset.t];
    markToggles();
  });
});
const markToggles = () => TOG.forEach(([k]) => $('t_' + k).classList.toggle('on', P[k]));
markToggles();
markPendingSetup();
map.addEventListener('click', e => {
  if (busy) return;
  const r = map.getBoundingClientRect(),
    x = (e.clientX - r.left) / scale,
    y = (e.clientY - r.top) / scale;
  let best = null,
    bd = Math.max(20, 10 / scale);
  for (const c of S.cats) {
    const d = Math.hypot(c.x - x, c.y - y);
    if (d < bd) {
      bd = d;
      best = c;
    }
  }
  // anything else nearby (wildlife, people, prey) wins only if it's clearly closer than the nearest cat
  let ob = null,
    od = Math.max(16, 8 / scale);
  const look = (k, L) => {
    for (const o of L || []) {
      if (o.gone || (o.rat && o.hid)) continue;
      const d = Math.hypot(o.x - x, o.y - y);
      if (d < od) {
        od = d;
        ob = [k, o];
      }
    }
  };
  look('body', S.bodies);
  if (P.ac) look('nbr', S.nbrs);
  look('left', S.left);
  look('wild', S.wild);
  look('coy', S.coys);
  look(
    'hum',
    S.hum.filter(h => !h.inside),
  );
  look('walk', S.walk);
  look('prey', S.prey);
  if (ob && (!best || od < bd * 0.8)) {
    setINFO({ k: ob[0], o: ob[1] });
    showInfo();
    return;
  }
  setINFO(null);
  $('info').hidden = true;
  if (!best) {
    setSEL(null);
    updateInsp();
    return;
  }
  setSEL(best);
  setFamilyCatId(best.id);
  setFamilyShownT(-1e9);
  ui();
  updateInsp();
});
