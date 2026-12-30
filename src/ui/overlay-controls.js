//# Overlay buttons.
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

import { $ } from '../sim/constants.js';
import {
  overlayGrids,
  ovMode,
  ovCause,
  setOvMode,
  setOvCause,
  setOverlayStamp,
} from '../sim/overlays-and-records.js';
import { DEATH_COLORS } from './draw.js';

// ---------- overlay controls ----------
// The Overlay row above the map: one button per overlay (eating, sleeping,
// deaths, time by type, or none). An overlay colors the map by what cats have
// done where since the start of the run; overlays-and-records.js keeps the
// counts and draw.js paints them.

// Turns on overlay `mode` ('' for none), lights its button, and shows the
// cause-of-death menu only for the deaths overlay. Setting the overlay stamp
// to -1 makes draw.js repaint the overlay on its next frame.
function chooseOverlay(mode) {
  setOvMode(mode);
  setOverlayStamp(-1);
  document
    .querySelectorAll('#ovbar [data-ov]')
    .forEach(button => button.classList.toggle('on', button.dataset.ov === mode));
  $('ovCause').hidden = mode !== 'death';
  ovInfo(true);
}
// What each overlay shows, printed under the map while it is on.
const OVERLAY_NOTES = {
  '': '',
  eat: 'This shows where cats have eaten during this run (bowls, scraps, handouts, and kills). Brighter means more meals.',
  sleep:
    'This shows where cats have slept during this run. Brighter means more cat-hours of sleep.',
  death:
    'This shows where cats have died during this run. Each cross is a death, colored by its cause, and small crosses are kittens. Neighbors are hidden while an overlay is on.',
  home: "This shows where each personality type spends its time, added up since the start of this run (cats that have since died still count). Every few hours each cat marks the 20 px square it is in. Each square takes the collar color of the type marked there most, brighter where cats are more often and paler where types mix. A type that is outnumbered somewhere does not show there, and this is not one cat's home range.",
};
// Writes the note under the map. For the deaths overlay it also adds a color
// key, one cross per cause, most common first, and refills the cause menu
// with each cause's count. charts-and-panels.js calls this a few times a
// second while the deaths overlay is on, so the counts keep up; it leaves
// the menu alone while the person has it open, unless `force` is set.
export function ovInfo(force) {
  if (ovMode !== 'death') {
    $('ovNote').textContent = OVERLAY_NOTES[ovMode];
    return;
  }
  const deathsByCause = {};
  for (const death of overlayGrids.deaths)
    deathsByCause[death.cause] = (deathsByCause[death.cause] || 0) + 1;
  const causesByCount = Object.entries(deathsByCause).sort((a, b) => b[1] - a[1]);
  $('ovNote').innerHTML =
    OVERLAY_NOTES.death +
    ' ' +
    causesByCount
      .map(
        ([cause]) =>
          `<span style="white-space:nowrap"><b style="color:${DEATH_COLORS[cause] || '#fff'};margin:0 4px 0 8px;text-shadow:0 0 2px #000">&times;</b>${cause}</span>`,
      )
      .join('');
  const causeMenu = $('ovCause');
  if (!force && document.activeElement === causeMenu) return;
  causeMenu.innerHTML =
    '<option value="">All causes (' +
    overlayGrids.deaths.length +
    ')</option>' +
    causesByCount
      .map(([cause, count]) => `<option value="${cause}">${cause} (${count})</option>`)
      .join('');
  // keeps the chosen cause if it still has deaths, otherwise goes back to all
  causeMenu.value = deathsByCause[ovCause] ? ovCause : '';
  setOvCause(causeMenu.value);
}
$('ovbar').addEventListener('click', e => {
  const button = e.target.closest('[data-ov]');
  if (button) chooseOverlay(button.dataset.ov);
});
$('ovCause').onchange = e => {
  setOvCause(e.target.value);
};
