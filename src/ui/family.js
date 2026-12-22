//# Family tree and female lines over time.
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

import { TY, DAY, $ } from '../sim/constants.js';
import { S } from '../sim/shared-state.js';
import { archiveName, archiveGeneration } from '../sim/archive.js';
import { familyCatId, setFamilyCatId, setFamilyShownT } from '../sim/overlays-and-records.js';
import { chartContext, ui } from './charts-and-panels.js';
import { followCat } from './inspect.js';
import { openTab } from './tabs.js';

// ---------- family tree ----------
export function memoCard() {
  const a = S.memo != null && S.arch ? S.arch.get(S.memo) : null;
  if (!a || a.died == null || S.mcs.some(c => c.id === a.id)) return '';
  const day = x => Math.floor(x / DAY) + 1,
    L = a.last || { tr: a.tr },
    A = id => (id == null ? null : S.arch.get(id)),
    mom = A(a.momId),
    dad = A(a.dadId),
    g = k => (a.st && a.st[k]) || 0;
  const why =
    a.cause === 'Adopted'
      ? 'Adopted'
      : a.cause === 'Dispersed'
        ? 'Left the area'
        : a.cause === 'Removed'
          ? 'Removed by animal control'
          : 'Died (' + a.cause.toLowerCase() + ')';
  return `<div class="card"><header><i style="background:${a.col}"></i><div><h3>${archiveName(a)}</h3><div class="ty">${TY[a.t].k} · ${a.coat} ${a.fem ? 'queen' : 'tom'}</div></div></header>
    <div class="st">${why} on day ${day(a.died)}, ${(n => (n < 1 ? 'under a day' : n + (n === 1 ? ' day' : ' days')))(Math.floor((a.age || 0) / DAY))} old · <button class="linkbtn" data-fam="${a.id}">Family tree</button></div>
    <div class="ty">As it was at the end</div><div class="bar"><b style="width:${Math.max(0, L.E || 0) | 0}%"></b></div>
    <div class="kv"><span>Arrived</span><span>${a.origin === 'born here' ? 'born here on day ' + day(a.born) : a.origin + ', day ' + day(a.seen)}</span>${mom || dad ? `<span>Parents</span><span>${mom ? archiveName(mom) : 'unknown'} × ${dad ? archiveName(dad) : 'a tom from outside'}</span>` : ''}
      <span>Kittens</span><span>${a.kids.length}</span><span>Health</span><span>${L.health || '—'}</span><span>Body condition</span><span>${Math.round((L.bc ?? 1) * 100)}</span>
      <span>Tameness / aggression / caution</span><span>${Math.round(L.tr.tame * 100)} / ${Math.round(L.tr.esc * 100)} / ${Math.round(L.tr.cau * 100)}</span>${L.sk != null ? `<span>Hunting skill</span><span>${Math.round(L.sk * 100)}%</span><span>Road fear</span><span>${Math.round(L.rf * 100)}%</span>` : ''}<span>Neutered</span><span>${a.neut ? 'yes' : 'no'}</span>
      ${a.st ? `<span>Fights won / lost</span><span>${g('won')} / ${g('lost')}</span><span>Mice caught / got away</span><span>${g('caught')} / ${g('missed')}</span>` : ''}</div>
    ${a.log ? '<ol>' + a.log.map(l => `<li><span>Day ${l.d}</span>${l.text}</li>`).join('') + '</ol>' : '<p class="note" style="margin:6px 0 0">Nobody was following this cat, so there is no diary; this is its record.</p>'}</div>`;
}
function famChip(a, me) {
  if (!a) return '';
  const dead = a.died != null,
    day = x => Math.floor(x / DAY) + 1;
  const st = dead
    ? (a.cause === 'Adopted'
        ? 'adopted'
        : a.cause === 'Dispersed'
          ? 'left the area'
          : a.cause === 'Removed'
            ? 'removed by animal control'
            : 'died (' + a.cause.toLowerCase() + ')') +
      ' on day ' +
      day(a.died)
    : 'alive, ' + Math.floor((a.age || 0) / DAY) + ' days old';
  return `<button class="chip${dead ? ' dead' : ''}${me ? ' me' : ''}" data-fam="${a.id}" title="${TY[a.t].k} ${a.fem ? 'queen' : 'tom'}, ${a.coat}; ${st}"><i style="background:${a.col}"></i>${archiveName(a)}<small>${a.fem ? '♀' : '♂'}${dead ? ' †' : ''}</small></button>`;
}
export function renderFam() {
  setFamilyShownT(S.tick);
  const el = $('fam');
  if (familyCatId == null && S.mcs.length) setFamilyCatId(S.mcs[0].id);
  if (familyCatId == null || !S.arch) return;
  const A = id => (id == null ? null : S.arch.get(id)),
    a = A(familyCatId);
  if (!a) {
    el.innerHTML = '<p class="note">Tap a cat on the map to see its family.</p>';
    return;
  }
  const all = [...S.arch.values()],
    mom = A(a.momId),
    dad = A(a.dadId),
    unk = t => `<span class="note" style="margin:0;padding-top:6px">${t}</span>`;
  const gp = [
    mom && A(mom.momId),
    mom && A(mom.dadId),
    dad && A(dad.momId),
    dad && A(dad.dadId),
  ].filter(Boolean);
  const litter =
      a.momId != null
        ? all.filter(o => o.momId === a.momId && Math.abs(o.born - a.born) < 60)
        : [a],
    halfs =
      a.momId != null
        ? all.filter(o => o.momId === a.momId && Math.abs(o.born - a.born) >= 60)
        : [];
  const kids = a.kids
      .map(A)
      .filter(Boolean)
      .sort((x, y) => x.born - y.born),
    lits = [];
  for (const k of kids) {
    const L = lits.find(l => l[0].momId === k.momId && Math.abs(l[0].born - k.born) < 60);
    L ? L.push(k) : lits.push([k]);
  }
  const gk = kids.flatMap(k => k.kids.map(A).filter(Boolean)),
    line = all.filter(o => o.line === a.line),
    founder = A(a.line);
  const row = (l, h) => `<div class="gen"><b>${l}</b><div class="chips">${h}</div></div>`,
    cap = (L, n) =>
      L.slice(0, n)
        .map(x => famChip(x))
        .join('') + (L.length > n ? unk('+' + (L.length - n) + ' more') : '');
  const live = S.cats.find(c => c.id === a.id),
    day = x => Math.floor(x / DAY) + 1;
  const fate =
    a.died != null
      ? (a.cause === 'Adopted'
          ? 'adopted'
          : a.cause === 'Dispersed'
            ? 'left the area'
            : a.cause === 'Removed'
              ? 'removed'
              : 'died (' + a.cause.toLowerCase() + ')') +
        ' on day ' +
        day(a.died)
      : 'alive';
  el.innerHTML = `<div class="famhead"><h3>${archiveName(a)}</h3><span class="note">${TY[a.t].k} ${a.fem ? 'queen' : 'tom'} · ${a.coat} · ${a.origin}${a.origin === 'born here' ? ' on day ' + day(a.born) : ''} · ${fate}</span></div><div class="fam">
    ${gp.length ? row('Grandparents', gp.map(x => famChip(x)).join('')) : ''}
    ${row('Parents', (mom ? famChip(mom) : unk(a.origin === 'born here' ? 'mother unknown' : 'unknown: ' + a.origin)) + (dad ? famChip(dad) : unk(a.origin === 'born here' ? 'father: a tom from outside the colony' : '')))}
    ${row(litter.length > 1 ? 'Its litter' : 'This cat', litter.map(x => famChip(x, x.id === a.id)).join(''))}
    ${halfs.length ? row("Mother's other litters", cap(halfs, 24)) : ''}
    ${lits.length ? lits.map((L, i) => row(i ? '' : 'Kittens', L.map(x => famChip(x)).join('') + unk('born day ' + day(L[0].born) + (a.fem ? '' : ', with ' + archiveName(A(L[0].momId)))))).join('') : row('Kittens', unk('none'))}
    ${gk.length ? row('Grandkittens', cap(gk, 30)) : ''}
    ${row('Female line', (founder ? famChip(founder) : unk('#' + a.line)) + unk(line.length + ' cats in all, ' + line.filter(o => o.died == null).length + ' alive, ' + (Math.max(0, ...line.map(archiveGeneration)) + 1) + ' generations'))}
  </div>`;
}
for (const id of ['cards', 'fam', 'lines'])
  $(id).addEventListener('click', e => {
    const f = e.target.closest('[data-follow]');
    if (f) {
      const c = S.cats.find(k => k.id === +f.dataset.follow);
      if (c && !c.mc) followCat(c);
      setFamilyShownT(-1e9);
      renderFam();
      return;
    }
    const b = e.target.closest('[data-fam]');
    if (!b) return;
    setFamilyCatId(+b.dataset.fam);
    if (id !== 'cards') {
      const c = S.cats.find(k => k.id === familyCatId),
        a = S.arch && S.arch.get(familyCatId);
      if (c) {
        if (!c.mc) followCat(c);
      } else if (a && a.died != null) {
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
  const all = [...S.arch.values()],
    by = new Map();
  for (const a of all) {
    if (!by.has(a.line)) by.set(a.line, []);
    by.get(a.line).push(a);
  }
  const fl = [...by.entries()]
      .filter(([, L]) => L.length > 1)
      .sort((x, y) => y[1].length - x[1].length),
    top = fl.slice(0, 8).map(([l]) => l),
    col = new Map(top.map((l, i) => [l, LINE_COLORS[i]]));
  const [g, w, h] = chartContext($('chLines'));
  g.clearRect(0, 0, w, h);
  const D = S.daily;
  if (D.length > 1) {
    const mx = Math.max(1, ...D.map(r => r.cats));
    const keys = [...top, 'other'],
      val = (r, k) =>
        k === 'other' ? r.cats - top.reduce((s, l) => s + (r.lines[l] || 0), 0) : r.lines[k] || 0;
    let base = D.map(() => 0);
    for (const k of keys) {
      const yv = D.map((r, i) => base[i] + val(r, k));
      g.fillStyle = k === 'other' ? 'rgba(255,255,255,.14)' : col.get(k);
      g.globalAlpha = k === 'other' ? 1 : 0.85;
      g.beginPath();
      D.forEach((r, i) => {
        const x = (i / (D.length - 1)) * w,
          y = h - (yv[i] / mx) * (h - 6);
        i ? g.lineTo(x, y) : g.moveTo(x, y);
      });
      for (let i = D.length - 1; i >= 0; i--) {
        g.lineTo((i / (D.length - 1)) * w, h - (base[i] / mx) * (h - 6));
      }
      g.closePath();
      g.fill();
      base = yv;
    }
    g.globalAlpha = 1;
  }
  const day = x => Math.floor(x / DAY) + 1;
  $('lines').innerHTML = fl.length
    ? `<table class="lintbl"><thead><tr><th>Line, founded by</th><th>Origin</th><th class="n">Cats in all</th><th class="n">Alive</th><th class="n">Generations</th><th>Status</th></tr></thead><tbody>${fl
        .slice(0, 12)
        .map(([l, L]) => {
          const f = S.arch.get(l),
            alive = L.filter(o => o.died == null).length,
            ends = Math.max(...L.map(o => o.died ?? 0));
          return `<tr><td><i style="background:${col.get(l) || 'rgba(255,255,255,.25)'}"></i>${f ? famChip(f) : '#' + l}</td><td>${f ? f.origin : ''}</td><td class="n">${L.length}</td><td class="n">${alive}</td><td class="n">${Math.max(...L.map(archiveGeneration)) - (f ? archiveGeneration(f) : 0) + 1}</td><td>${alive ? 'going' : 'died out, day ' + day(ends)}</td></tr>`;
        })
        .join(
          '',
        )}</tbody></table>${fl.length > 12 ? '<p class="note">Showing the 12 biggest of ' + fl.length + ' lines.</p>' : ''}`
    : '<p class="note">No line has had kittens yet.</p>';
}
