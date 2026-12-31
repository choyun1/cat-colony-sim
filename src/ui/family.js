//# Family tree and female lines over time.
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

import { TY, DAY, $ } from '../sim/constants.js';
import { S } from '../sim/shared-state.js';
import { archiveName, archiveGeneration, archivedLook } from '../sim/archive.js';
import { familyCatId, setFamilyCatId, setFamilyShownT } from '../sim/overlays-and-records.js';
import { chartContext, ui } from './charts-and-panels.js';
import { followCat } from './inspect.js';
import { openTab } from './tabs.js';
import { portraitHtml } from './cat-looks.js';

// ---------- family tree ----------
// The Families tab: one chosen cat's relatives, read from the archive
// (S.arch, archive.js), which keeps a record of every cat that has lived on
// the map, dead or alive. Every name is a button (data-fam) that moves the
// tree to that cat.

// How a cat's time here ended, in words, from its cause (cat.dead), for the
// cards. Not every cat that is gone has died.
export const fateText = cause =>
  cause === 'Adopted'
    ? 'Adopted'
    : cause === 'Dispersed'
      ? 'Left the area'
      : cause === 'Removed'
        ? 'Removed by animal control'
        : 'Died (' + cause.toLowerCase() + ')';

// The card for a followed cat that has died or left: how it ended, its
// parents, its last state, and its diary. S.memo holds its id. Returns '' when
// there is nothing to show (no such cat, it is still alive, or it is still
// being followed and so already has a live card).
export function memoCard() {
  const record = S.memo != null && S.arch ? S.arch.get(S.memo) : null;
  if (!record || record.died == null || S.mcs.some(c => c.id === record.id)) return '';
  const day = x => Math.floor(x / DAY) + 1,
    // record.last is the cat's state when it died; without it, only traits
    last = record.last || { tr: record.tr },
    archived = id => (id == null ? null : S.arch.get(id)),
    mom = archived(record.momId),
    dad = archived(record.dadId),
    stat = k => (record.st && record.st[k]) || 0;
  const fate = fateText(record.cause),
    seen = archivedLook(record),
    face = seen
      ? portraitHtml(seen, record, record.name)
      : `<i style="background:${record.col}"></i>`;
  return `<div class="card"><header>${face}<div><h3>${archiveName(record)}</h3><div class="subtitle">${TY[record.t].k} · ${record.coat} ${record.fem ? 'queen' : 'tom'}</div></div></header>
    <div class="status">${fate} on day ${day(record.died)}, ${(n => (n < 1 ? 'under a day' : n + (n === 1 ? ' day' : ' days')))(Math.floor((record.age || 0) / DAY))} old · <button class="link-button" data-fam="${record.id}">Family tree</button></div>
    <div class="subtitle">As it was at the end</div><div class="energy-bar"><b style="width:${Math.max(0, last.E || 0) | 0}%"></b></div>
    <div class="facts"><span>Arrived</span><span>${record.origin === 'born here' ? 'born here on day ' + day(record.born) : record.origin + ', day ' + day(record.seen)}</span>${mom || dad ? `<span>Parents</span><span>${mom ? archiveName(mom) : 'unknown'} × ${dad ? archiveName(dad) : 'a tom from outside'}</span>` : ''}
      <span>Kittens</span><span>${record.kids.length}</span><span>Health</span><span>${last.health || '—'}</span><span>Body condition</span><span>${Math.round((last.bc ?? 1) * 100)}</span>
      <span>Tameness / aggression / caution</span><span>${Math.round(last.tr.tame * 100)} / ${Math.round(last.tr.esc * 100)} / ${Math.round(last.tr.cau * 100)}</span>${last.sk != null ? `<span>Hunting skill</span><span>${Math.round(last.sk * 100)}%</span><span>Road fear</span><span>${Math.round(last.rf * 100)}%</span>` : ''}<span>Neutered</span><span>${record.neut ? 'yes' : 'no'}</span>
      ${record.st ? `<span>Fights won / lost</span><span>${stat('won')} / ${stat('lost')}</span><span>Mice caught / got away</span><span>${stat('caught')} / ${stat('missed')}</span>` : ''}</div>
    ${record.log ? '<ol>' + record.log.map(l => `<li><span>Day ${l.d}</span>${l.text}</li>`).join('') + '</ol>' : '<p class="note" style="margin:6px 0 0">Nobody was following this cat, so there is no diary; this is its record.</p>'}</div>`;
}
// One relative as a small button: colored dot, name, sex, a cross if dead or
// gone. Hovering shows type, coat, and fate. isChosen marks the cat the tree
// is about.
function famChip(record, isChosen) {
  if (!record) return '';
  const gone = record.died != null,
    day = x => Math.floor(x / DAY) + 1;
  const status = gone
    ? (record.cause === 'Adopted'
        ? 'adopted'
        : record.cause === 'Dispersed'
          ? 'left the area'
          : record.cause === 'Removed'
            ? 'removed by animal control'
            : 'died (' + record.cause.toLowerCase() + ')') +
      ' on day ' +
      day(record.died)
    : 'alive, ' + Math.floor((record.age || 0) / DAY) + ' days old';
  return `<button class="chip${gone ? ' dead' : ''}${isChosen ? ' chosen' : ''}" data-fam="${record.id}" title="${TY[record.t].k} ${record.fem ? 'queen' : 'tom'}, ${record.coat}; ${status}"><i style="background:${record.col}"></i>${archiveName(record)}<small>${record.fem ? '♀' : '♂'}${gone ? ' †' : ''}</small></button>`;
}
// Draws the family tree of the chosen cat (familyCatId), one row per
// generation: grandparents, parents, its own litter, its mother's other
// litters, its kittens by litter, grandkittens, and its female line. With no
// chosen cat it picks the first followed cat. Kittens of the same mother born
// within 60 ticks (a tenth of a day) of each other count as one litter.
export function renderFam() {
  setFamilyShownT(S.tick);
  const panel = $('fam');
  if (familyCatId == null && S.mcs.length) setFamilyCatId(S.mcs[0].id);
  if (familyCatId == null || !S.arch) return;
  const archived = id => (id == null ? null : S.arch.get(id)),
    record = archived(familyCatId);
  if (!record) {
    panel.innerHTML = '<p class="note">Tap a cat on the map to see its family.</p>';
    return;
  }
  const everyone = [...S.arch.values()],
    mother = archived(record.momId),
    father = archived(record.dadId),
    note = t => `<span class="note" style="margin:0;padding-top:6px">${t}</span>`;
  const grandparents = [
    mother && archived(mother.momId),
    mother && archived(mother.dadId),
    father && archived(father.momId),
    father && archived(father.dadId),
  ].filter(Boolean);
  const ownLitter =
      record.momId != null
        ? everyone.filter(o => o.momId === record.momId && Math.abs(o.born - record.born) < 60)
        : [record],
    otherLitters =
      record.momId != null
        ? everyone.filter(o => o.momId === record.momId && Math.abs(o.born - record.born) >= 60)
        : [];
  const kittens = record.kids
      .map(archived)
      .filter(Boolean)
      .sort((x, y) => x.born - y.born),
    kittenLitters = [];
  for (const kitten of kittens) {
    const litter = kittenLitters.find(
      other => other[0].momId === kitten.momId && Math.abs(other[0].born - kitten.born) < 60,
    );
    litter ? litter.push(kitten) : kittenLitters.push([kitten]);
  }
  const grandkittens = kittens.flatMap(kitten => kitten.kids.map(archived).filter(Boolean)),
    femaleLine = everyone.filter(o => o.line === record.line),
    // the female line: every cat descended from the same founding queen
    // through mothers only (c.line is the founder's id)
    lineFounder = archived(record.line);
  const generationRow = (label, chips) =>
      `<div class="generation"><b>${label}</b><div class="chips">${chips}</div></div>`,
    // chips for the first `most` cats of a list, then "+N more"
    firstChips = (records, most) =>
      records
        .slice(0, most)
        .map(x => famChip(x))
        .join('') + (records.length > most ? note('+' + (records.length - most) + ' more') : ''),
    day = x => Math.floor(x / DAY) + 1;
  const fate =
    record.died != null
      ? (record.cause === 'Adopted'
          ? 'adopted'
          : record.cause === 'Dispersed'
            ? 'left the area'
            : record.cause === 'Removed'
              ? 'removed'
              : 'died (' + record.cause.toLowerCase() + ')') +
        ' on day ' +
        day(record.died)
      : 'alive';
  panel.innerHTML = `<div class="family-heading"><h3>${archiveName(record)}</h3><span class="note">${TY[record.t].k} ${record.fem ? 'queen' : 'tom'} · ${record.coat} · ${record.origin}${record.origin === 'born here' ? ' on day ' + day(record.born) : ''} · ${fate}</span></div><div class="family-tree">
    ${grandparents.length ? generationRow('Grandparents', grandparents.map(x => famChip(x)).join('')) : ''}
    ${generationRow('Parents', (mother ? famChip(mother) : note(record.origin === 'born here' ? 'mother unknown' : 'unknown: ' + record.origin)) + (father ? famChip(father) : note(record.origin === 'born here' ? 'father: a tom from outside the colony' : '')))}
    ${generationRow(ownLitter.length > 1 ? 'Its litter' : 'This cat', ownLitter.map(x => famChip(x, x.id === record.id)).join(''))}
    ${otherLitters.length ? generationRow("Mother's other litters", firstChips(otherLitters, 24)) : ''}
    ${kittenLitters.length ? kittenLitters.map((litter, i) => generationRow(i ? '' : 'Kittens', litter.map(x => famChip(x)).join('') + note('born day ' + day(litter[0].born) + (record.fem ? '' : ', with ' + archiveName(archived(litter[0].momId)))))).join('') : generationRow('Kittens', note('none'))}
    ${grandkittens.length ? generationRow('Grandkittens', firstChips(grandkittens, 30)) : ''}
    ${generationRow('Female line', (lineFounder ? famChip(lineFounder) : note('#' + record.line)) + note(femaleLine.length + ' cats in all, ' + femaleLine.filter(o => o.died == null).length + ' alive, ' + (Math.max(0, ...femaleLine.map(archiveGeneration)) + 1) + ' generations'))}
  </div>`;
}
// Clicks on names, in the followed-cat cards ('cards'), the family tree
// ('fam') and the female-lines table ('lines'):
// - a Follow button (data-follow) starts following that cat and redraws the tree;
// - a name (data-fam) moves the tree to that cat. Outside the cards, it also
//   follows the cat if it is alive, or, if it has died, shows its end card
//   (memoCard) in place of the extra followed cat, unless that one's story
//   has ended too.
for (const id of ['cards', 'fam', 'lines'])
  $(id).addEventListener('click', e => {
    const followButton = e.target.closest('[data-follow]');
    if (followButton) {
      const cat = S.cats.find(k => k.id === +followButton.dataset.follow);
      if (cat && !cat.mc) followCat(cat);
      setFamilyShownT(-1e9);
      renderFam();
      return;
    }
    const nameButton = e.target.closest('[data-fam]');
    if (!nameButton) return;
    setFamilyCatId(+nameButton.dataset.fam);
    if (id !== 'cards') {
      const cat = S.cats.find(k => k.id === familyCatId),
        record = S.arch && S.arch.get(familyCatId);
      if (cat) {
        if (!cat.mc) followCat(cat);
      } else if (record && record.died != null) {
        if (S.extra && S.mcs.includes(S.extra) && !S.extra.mc.end) {
          S.mcs.splice(S.mcs.indexOf(S.extra), 1);
          S.extra.mc = null;
          S.extra = null;
        }
        S.memo = familyCatId;
      }
      ui();
    }
    renderFam();
    if (id === 'cards') openTab('families');
    if (id !== 'fam') $('fam').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });
// a hidden tab has no width to draw in, so this tab draws when it opens
export function drawFamilies() {
  renderFam();
  drawLines();
}
// ---------- female lines over time ----------
// A stacked chart of the colony by female line, one band per line, from the
// daily records (S.daily, one row a day; row.lines counts cats per line), and
// a table of the 12 biggest lines. The 8 biggest get their own colors; the
// rest share one gray band. Lines of a single cat are left out.
const LINE_COLORS = [
  '#ffd84d',
  '#6fc3df',
  '#e5483b',
  '#7fd1a3',
  '#ff9f1c',
  '#a78bfa',
  '#f28cb1',
  '#b9ad95',
];
export function drawLines() {
  if (!S.arch || !S.daily) return;
  const everyone = [...S.arch.values()],
    catsByLine = new Map();
  for (const record of everyone) {
    if (!catsByLine.has(record.line)) catsByLine.set(record.line, []);
    catsByLine.get(record.line).push(record);
  }
  const lines = [...catsByLine.entries()]
      .filter(([, members]) => members.length > 1)
      .sort((a, b) => b[1].length - a[1].length),
    biggestLines = lines.slice(0, 8).map(([lineId]) => lineId),
    lineColor = new Map(biggestLines.map((lineId, i) => [lineId, LINE_COLORS[i]]));
  const [ctx, width, height] = chartContext($('chLines'));
  ctx.clearRect(0, 0, width, height);
  const daily = S.daily;
  if (daily.length > 1) {
    const most = Math.max(1, ...daily.map(row => row.cats));
    const bands = [...biggestLines, 'other'],
      // cats of one band on one day; 'other' is every cat outside the 8 biggest lines
      countIn = (row, band) =>
        band === 'other'
          ? row.cats - biggestLines.reduce((sum, lineId) => sum + (row.lines[lineId] || 0), 0)
          : row.lines[band] || 0;
    // Each band is filled between its lower edge (the bands under it) and its
    // upper edge: along the top from left to right, then back along the bottom.
    let below = daily.map(() => 0);
    for (const band of bands) {
      const above = daily.map((row, i) => below[i] + countIn(row, band));
      ctx.fillStyle = band === 'other' ? 'rgba(255,255,255,.14)' : lineColor.get(band);
      ctx.globalAlpha = band === 'other' ? 1 : 0.85;
      ctx.beginPath();
      daily.forEach((row, i) => {
        const x = (i / (daily.length - 1)) * width,
          y = height - (above[i] / most) * (height - 6);
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      });
      for (let i = daily.length - 1; i >= 0; i--) {
        ctx.lineTo((i / (daily.length - 1)) * width, height - (below[i] / most) * (height - 6));
      }
      ctx.closePath();
      ctx.fill();
      below = above;
    }
    ctx.globalAlpha = 1;
  }
  const day = ticks => Math.floor(ticks / DAY) + 1;
  $('lines').innerHTML = lines.length
    ? `<table class="lines-table"><thead><tr><th>Line, founded by</th><th>Origin</th><th class="number">Cats in all</th><th class="number">Alive</th><th class="number">Generations</th><th>Status</th></tr></thead><tbody>${lines
        .slice(0, 12)
        .map(([lineId, members]) => {
          const founder = S.arch.get(lineId),
            alive = members.filter(o => o.died == null).length,
            lastExit = Math.max(...members.map(o => o.died ?? 0));
          return `<tr><td><i style="background:${lineColor.get(lineId) || 'rgba(255,255,255,.25)'}"></i>${founder ? famChip(founder) : '#' + lineId}</td><td>${founder ? founder.origin : ''}</td><td class="number">${members.length}</td><td class="number">${alive}</td><td class="number">${Math.max(...members.map(archiveGeneration)) - (founder ? archiveGeneration(founder) : 0) + 1}</td><td>${alive ? 'going' : 'died out, day ' + day(lastExit)}</td></tr>`;
        })
        .join(
          '',
        )}</tbody></table>${lines.length > 12 ? '<p class="note">Showing the 12 biggest of ' + lines.length + ' lines.</p>' : ''}`
    : '<p class="note">No line has had kittens yet.</p>';
}
