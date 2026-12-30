//# Buttons, sliders, and map clicks.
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
import { mouseOutOfSight } from './draw.js';
import { updateInsp, setINFO, showInfo } from './inspect.js';

// ---------- controls ----------
// The option panels beside the map. Sim settings (sliders, toggles, button
// rows) write straight into P and take effect on the next tick. Map and
// starting-colony settings wait in nextSetup until Generate map, since they
// only mean something when a new map is built.

// Starts the run over with the current settings (not while a batch runs).
export const restart = () => {
  if (!busy) {
    reset();
    ui();
    drawCharts();
  }
};
// Each slider: the id of its input (also its key in P; its value is shown in
// the element v_<id>) and how to print its value.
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
  ['rain', v => (v < 0.2 ? 'Dry' : v < 0.45 ? 'Mixed' : v < 0.7 ? 'Wet' : 'Very wet')],
  ['bruns', v => v],
  ['bdays', v => v],
];
SLIDERS.forEach(([id, format]) => {
  const slider = $(id);
  slider.value = P[id];
  const show = () => {
    P[id] = +slider.value;
    $('v_' + id).textContent = format(P[id]);
  };
  show();
  slider.addEventListener('input', show);
});
// Fills element `id` with one button per key of `choices` and keeps
// settings[key] (P unless given) set to the chosen one, lighting its button.
// afterChoose runs after each choice.
const btnGroup = (id, choices, key, afterChoose, settings = P) => {
  $(id).innerHTML = Object.keys(choices)
    .map(choice => `<button data-v="${choice}">${choice}</button>`)
    .join('');
  const markChosen = () =>
    $(id)
      .querySelectorAll('button')
      .forEach(button => button.classList.toggle('on', button.dataset.v === settings[key]));
  markChosen();
  $(id).addEventListener('click', e => {
    const button = e.target.closest('button');
    if (!button) return;
    settings[key] = button.dataset.v;
    markChosen();
    afterChoose && afterChoose();
  });
};
btnGroup('prefs', PREF, 'pref');
btnGroup('tnrModes', { Off: 1, Steady: 1, Campaign: 1 }, 'tnrMode');
btnGroup('priors', PRIOR, 'prior');
// map and starting colony: changes wait in nextSetup until Generate map
// (land: landscape; k: colonies per side; n0: cats at the start; preset:
// starting mix of types; mc: follow Noki & Meko; season0: starting season;
// slen: days in a season, which also sets how fast cats grow up and age)
const SETUP = ['land', 'seed', 'k', 'n0', 'preset', 'mc', 'season0', 'slen', 'climate'],
  nextSetup = {};
SETUP.forEach(k => (nextSetup[k] = P[k]));
// Shows "changes waiting" and lights Generate map when nextSetup differs
// from the map in use. The Classic landscape is a fixed map, so its seed
// can't be set.
const markPendingSetup = () => {
  const changed = SETUP.some(k => nextSetup[k] !== P[k]);
  $('pend').hidden = !changed;
  $('gen').classList.toggle('on', changed);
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
// The note under the climate buttons. With "Match landscape", a landscape
// that has its own climate (CLIMDEF) names it; a mixed map has none.
const climNote = () => {
  const mixedMapMatch =
    (!nextSetup.climate || nextSetup.climate === 'Match landscape') &&
    !CLIMDEF[LANDS[nextSetup.land]];
  if (mixedMapMatch) {
    $('climNote').textContent =
      'Matching the landscape: a mixed map takes the climate of whichever landscape covers most of it.';
    return;
  }
  const climateName =
    nextSetup.climate && nextSetup.climate !== 'Match landscape'
      ? nextSetup.climate
      : CLIMDEF[LANDS[nextSetup.land]];
  $('climNote').textContent =
    (nextSetup.climate === 'Match landscape' ? 'Matching the landscape: ' : '') +
    climateName +
    '. ' +
    CLIMS[climateName].note;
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
for (const [id, format] of [
  ['k', mapSizeText],
  ['n0', v => v],
  ['slen', v => v + ' days'],
]) {
  const slider = $(id);
  slider.value = nextSetup[id];
  const show = () => {
    nextSetup[id] = +slider.value;
    $('v_' + id).textContent = format(nextSetup[id]);
    markPendingSetup();
  };
  show();
  slider.addEventListener('input', show);
}
// map seed: a whole number from 1 to 99999; Enter builds the map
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
// the dice: a random seed (one of the few allowed uses of Math.random,
// since it only picks which map to build)
$('dice').onclick = () => {
  nextSetup.seed = 1 + Math.floor(Math.random() * 99999);
  $('seed').value = nextSetup.seed;
  markPendingSetup();
};
$('mcBtn').onclick = () => {
  nextSetup.mc = !nextSetup.mc;
  markPendingSetup();
};
// Generate map: copies nextSetup into P and starts over. Turning Noki &
// Meko on also turns on Cat armor, which makes the two harder to hurt.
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
// on/off toggles, one group per panel section; TOG lists each toggle's key
// in P, its label, and its group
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
// A click on the map picks the nearest cat within 20 px (more when zoomed
// out) and shows it in the inspector; or, if something else is clearly
// closer, shows a note about that (a body, a neighbor, leftover prey,
// wildlife, a coyote, a person, a walker, or prey). Map coordinates are
// screen pixels divided by the scale.
map.addEventListener('click', e => {
  if (busy) return;
  const rect = map.getBoundingClientRect(),
    x = (e.clientX - rect.left) / scale,
    y = (e.clientY - rect.top) / scale;
  let nearestCat = null,
    nearestCatDist = Math.max(20, 10 / scale);
  for (const cat of S.cats) {
    const dist = Math.hypot(cat.x - x, cat.y - y);
    if (dist < nearestCatDist) {
      nearestCatDist = dist;
      nearestCat = cat;
    }
  }
  // anything else nearby (wildlife, people, prey) wins only if it's clearly closer than the nearest cat
  let nearestOther = null,
    nearestOtherDist = Math.max(16, 8 / scale);
  const checkList = (kind, list) => {
    for (const thing of list || []) {
      if (thing.gone || (thing.rat && thing.hid)) continue;
      if (kind === 'prey' && !thing.bird && !thing.rat && !thing.rabbit && mouseOutOfSight(thing))
        continue;
      const dist = Math.hypot(thing.x - x, thing.y - y);
      if (dist < nearestOtherDist) {
        nearestOtherDist = dist;
        nearestOther = [kind, thing];
      }
    }
  };
  checkList('body', S.bodies);
  if (P.ac) checkList('nbr', S.nbrs);
  checkList('left', S.left);
  checkList('wild', S.wild);
  checkList('coy', S.coys);
  checkList(
    'hum',
    S.hum.filter(h => !h.inside),
  );
  checkList('walk', S.walk);
  checkList('prey', S.prey);
  if (nearestOther && (!nearestCat || nearestOtherDist < nearestCatDist * 0.8)) {
    setINFO({ k: nearestOther[0], o: nearestOther[1] });
    showInfo();
    return;
  }
  setINFO(null);
  $('info').hidden = true;
  if (!nearestCat) {
    setSEL(null);
    updateInsp();
    return;
  }
  setSEL(nearestCat);
  setFamilyCatId(nearestCat.id);
  setFamilyShownT(-1e9);
  ui();
  updateInsp();
});
