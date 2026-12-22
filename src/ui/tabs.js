//# The tabs under the map, the two option panels beside it, and the
//# chapters of How it works: what is shown and what is hidden.
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

import { $ } from '../sim/constants.js';

// ---------- tabs under the map ----------
// Each tab button (data-tab) shows its pane (pane-<id>) and hides the others.
const tabButtons = [...document.querySelectorAll('#tabs [data-tab]')];
const TAB_IDS = tabButtons.map(button => button.dataset.tab);
export let openTabId = TAB_IDS[0];
const openHandlers = {};
// Calls draw each time the tab opens. A canvas in a hidden tab has no width, so
// what it shows can only be drawn once the tab is open.
export function whenTabOpens(id, draw) {
  openHandlers[id] = draw;
}
export function openTab(id) {
  openTabId = id;
  for (const button of tabButtons) {
    const isOpen = button.dataset.tab === id;
    button.setAttribute('aria-selected', isOpen);
    button.tabIndex = isOpen ? 0 : -1;
    $('pane-' + button.dataset.tab).hidden = !isOpen;
  }
  if (openHandlers[id]) openHandlers[id]();
}
// The open tab is kept in the address (#reality), so a link can point to it.
function chooseTab(id) {
  openTab(id);
  try {
    history.replaceState(null, '', '#' + id);
  } catch (e) {}
}
export function openTabFromAddress() {
  const id = location.hash.slice(1);
  if (TAB_IDS.includes(id)) openTab(id);
}
window.addEventListener('hashchange', openTabFromAddress);
$('tabs').addEventListener('click', e => {
  const button = e.target.closest('[data-tab]');
  if (button) chooseTab(button.dataset.tab);
});
// left and right arrow keys move between tabs, wrapping around at the ends
$('tabs').addEventListener('keydown', e => {
  const move = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
  if (!move) return;
  const next = (TAB_IDS.indexOf(openTabId) + move + TAB_IDS.length) % TAB_IDS.length;
  chooseTab(TAB_IDS[next]);
  tabButtons[next].focus();
});

// ---------- rows of buttons that show one part at a time ----------
// Each button names its part in data-<key>; the part has data-<key>-of.
function showOnePart(rowId, key) {
  const buttons = [...$(rowId).querySelectorAll(`[data-${key}]`)];
  $(rowId).addEventListener('click', e => {
    const chosen = e.target.closest(`[data-${key}]`);
    if (!chosen) return;
    for (const button of buttons) {
      button.classList.toggle('on', button === chosen);
      document.querySelector(`[data-${key}-of="${button.dataset[key]}"]`).hidden =
        button !== chosen;
    }
  });
}
showOnePart('simGroups', 'group');
showOnePart('chapters', 'chapter');

// ---------- map options and sim options ----------
// The Map options and Sim options buttons: one panel shows at a time.
function showOptions(which) {
  for (const name of ['map', 'sim']) {
    $(name + 'Panel').hidden = name !== which;
    $(name + 'Options').setAttribute('aria-pressed', name === which);
  }
}
$('mapOptions').onclick = () => showOptions('map');
$('simOptions').onclick = () => showOptions('sim');
