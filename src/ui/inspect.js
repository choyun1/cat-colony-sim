//# The inspect pane for the selected cat, info cards, following a cat.
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

import { TY, DAY, $, clamp } from '../sim/constants.js';
import { SEL, S, setSEL } from '../sim/shared-state.js';
import { night } from '../sim/weather.js';
import { catName, logEvent, makeMC } from '../sim/cats.js';
import { WILD } from '../sim/wildlife.js';
import { WEAN_A, litterOf } from '../sim/disease-and-life-cycle.js';
import { COMPLAINT_CAUSES, complaintThreshold, annoyanceTotal } from '../sim/people.js';
import { trustCap, carerOf, myTrust } from '../sim/trust.js';
import { standing } from '../sim/contests.js';
import { archiveName } from '../sim/archive.js';
import { map, scale } from './looks.js';
import { openTab } from './tabs.js';
import { ACTIVITY_TEXT, FLEE_TEXT, ui } from './charts-and-panels.js';

// ---------- inspect pane for the selected cat ----------
export const escapeHtml = v =>
  String(v).replace(
    /[&<>"']/g,
    ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch],
  );
function activityText(c) {
  if (c.nest) return 'In the nest';
  if (c.sleep) return c.pile ? 'Asleep in a pile of ' + (c.pile + 1) : 'Asleep';
  if (c.perchOn && !c.moving) return 'Up on a perch';
  return FLEE_TEXT[c.fl] || ACTIVITY_TEXT[c.tgt && c.tgt.k] || 'Looking around';
}
export function updateInsp() {
  const el = $('insp'),
    c = SEL;
  if (!c || !S) {
    el.hidden = true;
    return;
  }
  el.hidden = false;
  const here = S.cats.includes(c),
    age = (c.age / DAY) | 0,
    bar = (lab, v, col, txt) =>
      `<div class="ib"><span>${lab}</span><i><b style="width:${Math.round(clamp(v, 0, 1) * 100)}%;background:${col}"></b></i><em>${txt}</em></div>`;
  let st;
  if (here) st = activityText(c);
  else if (c.dead)
    st =
      c.dead === 'Adopted'
        ? 'Adopted'
        : c.dead === 'Dispersed'
          ? 'Left the area'
          : c.dead === 'Removed'
            ? 'Removed by animal control'
            : 'Died: ' + String(c.dead).toLowerCase();
  else st = c.held ? 'Trapped for neutering; back soon' : 'Not on the map';
  let h = `<h4>${escapeHtml(catName(c))}${c.nick && !catName(c).includes(c.nick) ? ' “' + escapeHtml(c.nick) + '”' : ''}</h4><div class="ty">${escapeHtml(TY[c.t].k)} · ${escapeHtml(c.coat ? c.coat.name : '')} ${c.fem ? 'queen' : 'tom'} · ${age < WEAN_A / DAY ? age + ' days old (kitten)' : age + ' days old'}</div><div class="st">${escapeHtml(st)}</div>`;
  if (here) {
    h +=
      bar('Energy', c.E / 100, '#ffd84d', Math.round(c.E)) +
      bar(
        'Body',
        (c.bc ?? 1) / 1.3,
        (c.bc ?? 1) < 0.6 ? '#e0603a' : '#7fc46a',
        Math.round((c.bc ?? 1) * 100),
      );
    if (c.hyd != null)
      h += bar('Water', c.hyd, c.hyd < 0.3 ? '#e0603a' : '#5aa9e0', Math.round(c.hyd * 100));
    h += bar(
      'Wakefulness',
      1 - c.sp,
      c.sd > 0.02 ? '#e0603a' : '#a58bd8',
      c.sd > 0.02 ? '−' + Math.round(c.sd * 24) + 'h' : Math.round((1 - c.sp) * 100),
    );
    const byId = new Map(S.cats.map(o => [o.id, o])),
      rk = [...S.cats].sort((a, b) => b.dom - a.dom).indexOf(c) + 1;
    let bf = null,
      bv = 0.15;
    for (const [k, v] of c.fr)
      if (v > bv) {
        const o = byId.get(k);
        if (o && o !== c.mom && o.mom !== c) {
          bv = v;
          bf = o;
        }
      }
    let rv = null,
      rs = -0.4;
    if (c.rec)
      for (const [k] of c.rec) {
        const o = byId.get(k);
        if (!o) continue;
        const x = standing(c, o);
        if (x < rs) {
          rs = x;
          rv = o;
        }
      }
    const kits = litterOf(c).length;
    let kb = 0,
      kw = 0;
    for (const s of c.kn.keys()) Array.isArray(s) || s.kind ? kw++ : kb++;
    const tags =
      [
        c.neut ? 'neutered' : '',
        c.vacc ? 'vaccinated' : '',
        c.uri > 0 ? 'cat flu' : '',
        c.felv ? 'FeLV+' : '',
        c.fiv ? 'FIV+' : '',
        c.wound > 0.15 ? (c.abscess ? 'abscess' : 'wounded') : '',
        c.old > 0 ? 'elderly' : '',
        c.estrus > 0 ? 'in heat' : '',
        c.preg > 0 ? 'pregnant' : '',
        c.starving && c.E < 20 ? 'starving' : (c.bc ?? 1) < 0.6 ? 'underweight' : '',
        c.sd > 0.5 ? 'exhausted' : '',
      ]
        .filter(Boolean)
        .join(', ') || 'healthy';
    const fam = [
      c.mom && !c.mom.dead && S.cats.includes(c.mom) ? 'mom ' + catName(c.mom) : '',
      kits ? kits + ' kitten' + (kits > 1 ? 's' : '') : '',
    ]
      .filter(Boolean)
      .join(' · ');
    h += `<div class="kv"><span>Health</span><span>${escapeHtml(tags)}</span><span>Rank</span><span>${rk} of ${S.cats.length} · ${c.tr.tame >= 0.5 ? 'tame' : 'feral'}</span>${fam ? `<span>Family</span><span>${escapeHtml(fam)}</span>` : ''}<span>Best friend</span><span>${bf ? escapeHtml(catName(bf)) : 'none'}</span><span>Rival</span><span>${rv ? escapeHtml(catName(rv)) + ' (has been losing to)' : 'none'}</span>${carerOf(c) && !carerOf(c).vacant ? `<span>Trusts ${escapeHtml(carerOf(c).name)}</span><span>${Math.round(myTrust(c) * 100)} of ${Math.round(trustCap(c) * 100)}${myTrust(c) >= 0.65 ? ' · can be picked up' : ''}</span>` : ''}<span>Knows</span><span>${kb} bowl${kb === 1 ? '' : 's'} · ${kw} water spot${kw === 1 ? '' : 's'}</span></div>`;
  }
  $('inspB').innerHTML = h;
  $('inspL').innerHTML =
    c.lg && c.lg.length
      ? '<div class="cl">Lately</div><ol>' +
        c.lg.map(l => `<li><span>Day ${l.d}</span>${escapeHtml(l.text)}</li>`).join('') +
        '</ol>'
      : '';
  $('inspTrack').hidden = !here || !!c.mc;
  $('inspCard').hidden = !c.mc;
  if (here && getComputedStyle(el).position === 'absolute') {
    const pw = el.offsetWidth + 30,
      ph = el.offsetHeight + 30,
      cx = c.x * scale,
      cy = c.y * scale,
      W_ = map.clientWidth,
      low = cy > map.clientHeight - ph,
      R = el.classList.contains('r');
    if (!R && low && cx < pw) el.classList.add('r');
    else if (R && low && cx > W_ - pw) el.classList.remove('r');
  }
  // energy chart: one sample every 25 ticks, newest at the right; faint lines mark the start of each day
  const cv = $('inspC'),
    dpr_ = window.devicePixelRatio || 1,
    w = cv.clientWidth || 270,
    hh = 36;
  if (cv.width !== Math.round(w * dpr_)) {
    cv.width = Math.round(w * dpr_);
    cv.height = Math.round(hh * dpr_);
  }
  const g = cv.getContext('2d');
  g.setTransform(dpr_, 0, 0, dpr_, 0, 0);
  g.clearRect(0, 0, w, hh);
  g.fillStyle = 'rgba(255,255,255,.06)';
  g.fillRect(0, 0, w, hh);
  const span = 3 * DAY,
    last = Math.floor(S.tick / 25) * 25,
    X = t => w * (1 - (S.tick - t) / span),
    Y = v => hh - 2 - (hh - 4) * clamp(v / 100, 0, 1);
  g.strokeStyle = 'rgba(255,255,255,.18)';
  g.lineWidth = 1;
  g.beginPath();
  for (let d = Math.ceil((S.tick - span) / DAY) * DAY; d <= S.tick; d += DAY) {
    const x = Math.round(X(d)) + 0.5;
    g.moveTo(x, 0);
    g.lineTo(x, hh);
  }
  g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.12)';
  g.setLineDash([3, 3]);
  g.beginPath();
  g.moveTo(0, Y(40));
  g.lineTo(w, Y(40));
  g.stroke();
  g.setLineDash([]);
  const e = c.eh || [];
  if (e.length > 1) {
    g.strokeStyle = '#ffd84d';
    g.lineWidth = 1.6;
    g.beginPath();
    e.forEach((v, i) => {
      const x = X(last - (e.length - 1 - i) * 25);
      i ? g.lineTo(x, Y(v)) : g.moveTo(x, Y(v));
    });
    g.stroke();
  }
}
$('inspX').onclick = () => {
  setSEL(null);
  updateInsp();
};
$('inspTrack').onclick = () => {
  if (SEL && S.cats.includes(SEL) && !SEL.mc) {
    followCat(SEL);
    updateInsp();
  }
};
$('inspCard').onclick = () => {
  if (!SEL) return;
  openTab('cats');
  ui();
  const el = document.querySelector(`#cards .card[data-cid="${SEL.id}"]`);
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
};
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && (SEL || INFO)) {
    setSEL(null);
    INFO = null;
    $('info').hidden = true;
    updateInsp();
  }
});
// ---------- info card for anything that isn't a cat ----------
export let INFO = null;
// setters for INFO,
// which other files change (a module cannot assign another module's variable)
export function setINFO(value) {
  INFO = value;
}
const WILDLIFE_INFO = {
  raccoon: [
    'Raccoon',
    "Bowl raider. Comes out at dusk from the woods or the scraps, eats cat food until full, and fights a cat that won't give way; kittens can die.",
  ],
  opossum: ['Opossum', 'Bowl raider. Slow and mild: eats cat food at night and gives way to cats.'],
  skunk: ['Skunk', "Bowl raider. Eats cat food at night and sprays a cat that won't give way."],
  fox: [
    'Red fox',
    'Hunts mice, young rats and kittens at night, an unguarded nest included, and backs off from a bold adult cat.',
  ],
  dog: [
    'Stray dog',
    "Lives on the streets. Chases cats; one that can't reach cover in time can be killed.",
  ],
};
function infoText(k, o) {
  const nt = night();
  if (k === 'nbr') {
    const f = annoyanceTotal(o) / complaintThreshold(o);
    let cause = 'crowd',
      m = -1;
    for (const q in o.c)
      if (o.c[q] > m) {
        m = o.c[q];
        cause = q;
      }
    return [
      'Neighbor: ' + o.name + (o.biz ? ' (warehouse manager)' : ''),
      (o.tol * (1 - o.grudge) < 0.8
        ? "can't stand the cats"
        : o.tol * (1 - o.grudge) < 1.6
          ? 'puts up with the cats'
          : 'likes the cats') +
        ' · ' +
        o.complaints +
        ' complaint' +
        (o.complaints === 1 ? '' : 's') +
        (o.talked ? ' · talked down ' + o.talked + '×' : ''),
      'Annoyance ' +
        Math.round(100 * Math.min(f, 1)) +
        '% of the way to complaining' +
        (m > 2 ? ', mostly about ' + COMPLAINT_CAUSES[cause] : '') +
        (o.grudge > 0.1 ? '. Holds a grudge from past trouble.' : '.'),
    ];
  }
  if (k === 'left')
    return [
      'Leftover ' + o.prey,
      'killed ' +
        (S.tick - o.t < DAY / 4 ? 'just now' : 'earlier today') +
        ' by a cat that was already full',
      'Rats, raccoons, opossums, foxes and coyotes will find it before it spoils.',
    ];
  if (k === 'body') {
    const a = S.arch && S.arch.get(o.id),
      days = Math.floor((S.tick - o.t) / DAY);
    return [
      'Dead ' + (o.kit ? 'kitten' : 'cat') + (a ? ': ' + archiveName(a) : ''),
      (o.cause || '').toLowerCase() +
        ' · ' +
        (days < 1 ? 'today' : days + ' day' + (days > 1 ? 's' : '') + ' ago') +
        ' · ' +
        Math.round((100 * o.food) / (o.kit ? 6 : 22)) +
        '% left',
      o.spot === 'road'
        ? 'On the road: road crews or animal control usually collect it within a day, sooner in town.'
        : o.spot === 'yard'
          ? 'In the open near buildings: someone may report it, or a caretaker may bury it.'
          : 'Hidden in cover: likely left to scavengers and decay.',
    ];
  }
  if (k === 'wild') {
    const A = WILD[o.kind],
      home = (o.kind !== 'dog' && !nt) || o.age > o.life;
    let [t, d] = WILDLIFE_INFO[o.kind],
      st;
    if (o.kind === 'dog')
      st =
        (o.chase && !o.chase.dead
          ? 'Chasing a cat'
          : o.leave
            ? 'Moving on'
            : o.food && o.rest > 0
              ? 'Guarding the scraps'
              : o.rest > 0
                ? 'Resting'
                : 'Wandering the streets') +
        ' · ' +
        (o.drive < 0.2
          ? 'mostly ignores cats'
          : o.drive < 0.5
            ? 'chases cats that run'
            : 'keen chaser');
    else if (home) st = 'Heading home';
    else if (o.kind === 'fox') st = o.doing || 'Prowling for prey';
    else
      st =
        o.full >= A.need
          ? 'Full; wandering'
          : S.tick - (o.ate || -1e9) < 5
            ? 'Eating at a bowl'
            : 'Looking for food at the bowls';
    if (A.need && o.kind !== 'fox' && o.kind !== 'dog')
      st +=
        ' · has eaten ' +
        Math.round(100 * Math.min(1, (o.full || 0) / A.need)) +
        '% of what it wants tonight';
    if (o.kind === 'fox')
      d += ' Foxes here have taken ' + (S.foxMice || 0) + ' mice and rats so far.';
    return [t, st, d];
  }
  if (k === 'coy')
    return [
      'Coyote',
      o.need > 0
        ? 'Hunting: wants ' + o.need + ' more meal' + (o.need > 1 ? 's' : '') + ' tonight'
        : 'Heading back to the den',
      'Comes out of the woods at night, mostly hunting mice; it also takes kittens, and sometimes an adult cat caught in the open. Coyotes here have taken ' +
        (S.coyMice || 0) +
        ' mice and rats so far.',
    ];
  if (k === 'hum' && o.kind === 'care')
    return [
      o.name,
      'Caretaker of patch ' +
        (o.ti + 1) +
        ' · ' +
        (o.wait > 0 ? 'waiting at a bowl, hand-feeding' : 'on the feeding round'),
      'Fills the bowls each day and gets to know individual cats; see the Caretakers cards below the map.',
    ];
  if (k === 'hum')
    return [
      'Adopter',
      o.leaving
        ? o.took
          ? 'Leaving with a cat'
          : o.declined
            ? 'Leaving without a cat: decided against it'
            : 'Leaving empty-handed: no cat came close'
        : o.arriving
          ? 'Walking in from the road'
          : 'Looking for a cat to take home',
      'Comes by day, looks around for about 4 hours, is gone by dark, and may take home one cat it can get near, favoring tame cats and the chosen preference. The less tame the cat, the more often the adopter decides against it.',
    ];
  if (k === 'walk')
    return [
      'Passer-by',
      'Walking through town',
      'Most people stop to give a cat a bite if one comes up to them.',
    ];
  if (o.rat)
    return [
      o.big ? 'Rat (grown)' : 'Rat (young)',
      o.hid ? 'In its burrow' : o.run ? 'Running for home' : 'Foraging',
      'Lives around trash, sheds and the cat bowls, eats cat food at night and kills newborn kittens left alone. Grown rats bite back; few cats take them on.',
    ];
  if (o.rabbit)
    return [
      o.grown ? 'Rabbit (grown)' : 'Rabbit (young, about ' + Math.round(o.weight / 10) * 10 + ' g)',
      o.run ? 'Dashing for cover' : o.nest ? 'Sitting tight in cover' : 'Grazing',
      o.grown
        ? 'Rests in cover by day and grazes from dusk to dawn. Foxes and coyotes hunt it; only a strong, skilled cat tries, and it nearly always gets away.'
        : 'Not long out of the nest. Cats, foxes, coyotes, hawks and owls all take young rabbits; one is worth 4 to 11 mice to a cat.',
    ];
  if (o.bird)
    return [
      'Bird',
      'Visiting to peck around',
      'Flies in by day and leaves; spots a running cat from far off, so cats have to creep up.',
    ];
  return [
    'Mouse',
    o.nest
      ? 'Lying low in its nest'
      : o.run
        ? 'Bolting'
        : 'Foraging' + ((o.fear || 0) > 0.4 ? ', jumpy' : ''),
    'Breeds in the fields, meadow, hedges and woods. Hunted by cats, foxes, coyotes, owls and hawks.',
  ];
}
export function showInfo() {
  const el = $('info');
  if (!INFO) {
    el.hidden = true;
    return;
  }
  const { k, o } = INFO,
    gone =
      o.gone ||
      (k === 'body' && !(S.bodies || []).includes(o)) ||
      (k === 'left' && !(S.left || []).includes(o)) ||
      (k === 'hum' && (o.done || o.inside)) ||
      (k === 'coy' && !S.coys.includes(o)) ||
      (k === 'wild' && !S.wild.includes(o));
  const [t, st, d] = gone
    ? [infoText(k, o)[0], 'Gone from the map', infoText(k, o)[2]]
    : infoText(k, o);
  el.replaceChildren();
  const b = document.createElement('button');
  b.textContent = '×';
  b.setAttribute('aria-label', 'Close');
  b.onclick = () => {
    INFO = null;
    el.hidden = true;
  };
  const h = document.createElement('h4');
  h.textContent = t;
  const s1 = document.createElement('div');
  s1.className = 'st';
  s1.textContent = st;
  const p = document.createElement('p');
  p.textContent = d;
  el.append(b, h, s1, p);
  el.hidden = false;
  const W_ = map.clientWidth,
    H_ = map.clientHeight,
    px_ = o.x * scale,
    py_ = o.y * scale;
  el.style.left = Math.min(Math.max(6, px_ + 14), W_ - el.offsetWidth - 6) + 'px';
  el.style.top = Math.min(Math.max(6, py_ - 10), H_ - el.offsetHeight - 6) + 'px';
}
export function followCat(best) {
  S.memo = null;
  if (S.extra && S.mcs.includes(S.extra)) {
    S.mcs.splice(S.mcs.indexOf(S.extra), 1);
    if (!S.extra.mc.end) S.extra.mc = null;
  }
  makeMC(best, TY[best.t].k + ' #' + best.id, TY[best.t].col);
  logEvent(best, 'start', 'You started following this cat');
  S.extra = best;
  S.mcs.push(best);
  ui();
}
