//# The inspect pane for the selected cat, info cards, following a cat.
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

import { TY, DAY, $, clamp, clockTicks } from '../sim/constants.js';
import { SEL, S, setSEL } from '../sim/shared-state.js';
import { night } from '../sim/weather.js';
import { catName, logEvent, makeMC } from '../sim/cats.js';
import { WILD } from '../sim/wildlife.js';
import { WEAN_A, litterOf } from '../sim/disease-and-life-cycle.js';
import { COMPLAINT_CAUSES, complaintThreshold, annoyanceTotal } from '../sim/people.js';
import { trustCap, carerOf, myTrust } from '../sim/trust.js';
import { standing } from '../sim/contests.js';
import { archiveName } from '../sim/archive.js';
import { mainStressCause, RESTING_STRESS, STRESSED } from '../sim/stress.js';
import { map, scale } from './looks.js';
import { portraitHtml } from './cat-looks.js';
import { openTab } from './tabs.js';
import { ACTIVITY_TEXT, FLEE_TEXT, placesKnownText, ui } from './charts-and-panels.js';

// ---------- inspect pane for the selected cat ----------
// The pane that opens over the map when a cat is clicked (SEL): name, type,
// what it is doing, meters, health and relations, its recent diary and a
// 3-day energy chart. Redrawn about 4 times a second by the animation loop.

// Text from the sim (names, causes) is escaped before it goes into HTML.
export const escapeHtml = v =>
  String(v).replace(
    /[&<>"']/g,
    ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch],
  );
// What the cat is doing, in words: nest, sleep, and perch first, then
// fleeing (c.fl), then what its current target is (c.tgt.k).
function activityText(c) {
  if (c.nest) return 'In the nest';
  if (c.sleep) return c.pile ? 'Asleep in a pile of ' + (c.pile + 1) : 'Asleep';
  if (c.perchOn && !c.moving) return 'Up on a perch';
  // a thin, starving cat lies still too (choose() in sim/decisions.js)
  const weak = c.tgt && c.tgt.k === 'rest' && c.bc < 0.9 && c.E < 15;
  return FLEE_TEXT[c.fl] || ACTIVITY_TEXT[weak ? 'weak' : c.tgt && c.tgt.k] || 'Looking around';
}
// Where most of a cat's stress comes from, in words, with the day it last
// happened.
const STRESS_TEXT = {
  trap: 'caught in a trap',
  vet: 'taken away by a person',
  dog: 'chased by a dog',
  coyote: 'ran from a coyote',
  fight: 'lost a fight',
  friend: 'lost its best friend',
  food: 'backed down over food',
  person: 'ran from a person',
  arrival: 'new here',
  crowd: 'rests among cats it is not friends with',
};
function stressText(c) {
  const cause = mainStressCause(c);
  const { level, ease } = c.stress;
  if (level < RESTING_STRESS - 5)
    return (
      'calmer than usual: rests ' + (ease.friend > ease.hidden ? 'beside a friend' : 'out of sight')
    );
  if (!cause || level < RESTING_STRESS + 5) return 'about its resting level';
  const last = c.stress.last[cause],
    days = last == null ? null : Math.floor(S.tick / DAY) - Math.floor(last / DAY),
    when =
      days == null ? '' : days < 1 ? ', today' : days < 2 ? ', yesterday' : `, ${days} days ago`;
  return 'mostly: ' + STRESS_TEXT[cause] + when;
}
export function updateInsp() {
  const pane = $('insp'),
    c = SEL;
  if (!c || !S) {
    pane.hidden = true;
    return;
  }
  pane.hidden = false;
  const onMap = S.cats.includes(c),
    age = (c.age / DAY) | 0,
    // one labeled bar, value 0 to 1, with text at its end
    meter = (label, value, color, text) =>
      `<div class="need-bar"><span>${label}</span><i><b style="width:${Math.round(clamp(value, 0, 1) * 100)}%;background:${color}"></b></i><em>${text}</em></div>`;
  let status;
  if (onMap) status = activityText(c);
  else if (c.dead)
    status =
      c.dead === 'Adopted'
        ? 'Adopted'
        : c.dead === 'Dispersed'
          ? 'Left the area'
          : c.dead === 'Removed'
            ? 'Removed by animal control'
            : 'Died: ' + String(c.dead).toLowerCase();
  else if (c.held) {
    const stay = S.held.find(held => held.c === c && !held.done);
    status =
      stay && stay.why === 'vet'
        ? 'At the vet; back in a few days'
        : stay && stay.why === 'hand'
          ? 'Taken to be neutered; back soon'
          : 'Trapped for neutering; back soon';
  } else status = 'Not on the map';
  let html = `<div class="cat-heading">${portraitHtml(c, c, c.mc?.name)}<div><h4>${escapeHtml(catName(c))}${c.nick && !catName(c).includes(c.nick) ? ' “' + escapeHtml(c.nick) + '”' : ''}</h4><div class="subtitle">${escapeHtml(TY[c.t].k)} · ${escapeHtml(c.coat ? c.coat.name : '')} ${c.fem ? 'queen' : 'tom'} · ${age < WEAN_A / DAY ? age + ' days old (kitten)' : age + ' days old'}</div></div></div><div class="status">${escapeHtml(status)}</div>`;
  if (onMap) {
    html +=
      meter('Energy', c.E / 100, '#ffd84d', Math.round(c.E)) +
      meter(
        'Body',
        (c.bc ?? 1) / 1.3,
        (c.bc ?? 1) < 0.6 ? '#e0603a' : '#7fc46a',
        Math.round((c.bc ?? 1) * 100),
      );
    if (c.hyd != null)
      html += meter('Water', c.hyd, c.hyd < 0.3 ? '#e0603a' : '#5aa9e0', Math.round(c.hyd * 100));
    html += meter(
      'Wakefulness',
      1 - c.sp,
      c.sd > 0.02 ? '#e0603a' : '#a58bd8',
      c.sd > 0.02 ? '−' + Math.round(c.sd * 24) + 'h' : Math.round((1 - c.sp) * 100),
    );
    // stress has no meaning before weaning (sim/stress.js)
    if (c.age >= WEAN_A)
      html +=
        meter(
          'Stress',
          c.stress.level / 100,
          c.stress.level >= STRESSED ? '#e0603a' : '#d58fb5',
          Math.round(c.stress.level),
        ) + `<div class="need-note">${stressText(c)}</div>`;
    // Rank: place in the colony by rank score (c.dom), 1 at the top.
    // Best friend: the strongest friendship over 0.15, leaving out its
    // mother and its own kittens. Rival: the cat it has been losing to most,
    // with a standing (wins minus losses, fading over 8 days; contests.js)
    // below -0.4.
    const catsById = new Map(S.cats.map(other => [other.id, other])),
      rank = [...S.cats].sort((a, b) => b.dom - a.dom).indexOf(c) + 1;
    let bestFriend = null,
      bestFriendship = 0.15;
    for (const [id, friendship] of c.fr)
      if (friendship > bestFriendship) {
        const other = catsById.get(id);
        if (other && other !== c.mom && other.mom !== c) {
          bestFriendship = friendship;
          bestFriend = other;
        }
      }
    let rival = null,
      worstStanding = -0.4;
    if (c.rec)
      for (const [id] of c.rec) {
        const other = catsById.get(id);
        if (!other) continue;
        const standingAgainst = standing(c, other);
        if (standingAgainst < worstStanding) {
          worstStanding = standingAgainst;
          rival = other;
        }
      }
    const kittenCount = litterOf(c).length;
    const healthText =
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
    const familyText = [
      c.mom && !c.mom.dead && S.cats.includes(c.mom) ? 'mom ' + catName(c.mom) : '',
      kittenCount ? kittenCount + ' kitten' + (kittenCount > 1 ? 's' : '') : '',
    ]
      .filter(Boolean)
      .join(' · ');
    html += `<div class="facts"><span>Health</span><span>${escapeHtml(healthText)}</span><span>Rank</span><span>${rank} of ${S.cats.length} · ${c.tr.tame >= 0.5 ? 'tame' : 'feral'}</span>${familyText ? `<span>Family</span><span>${escapeHtml(familyText)}</span>` : ''}<span>Best friend</span><span>${bestFriend ? escapeHtml(catName(bestFriend)) : 'none'}</span><span>Rival</span><span>${rival ? escapeHtml(catName(rival)) + ' (has been losing to)' : 'none'}</span>${carerOf(c) && !carerOf(c).vacant ? `<span>Trusts ${escapeHtml(carerOf(c).name)}</span><span>${Math.round(myTrust(c) * 100)} of ${Math.round(trustCap(c) * 100)}${myTrust(c) >= 0.65 ? ' · can be picked up' : ''}</span>` : ''}<span>Knows</span><span>${placesKnownText(c)}</span></div>`;
  }
  $('inspB').innerHTML = html;
  $('inspL').innerHTML =
    c.lg && c.lg.length
      ? '<div class="small-heading">Lately</div><ol>' +
        c.lg
          .map(entry => `<li><span>Day ${entry.d}</span>${escapeHtml(entry.text)}</li>`)
          .join('') +
        '</ol>'
      : '';
  $('inspTrack').hidden = !onMap || !!c.mc;
  $('inspCard').hidden = !c.mc;
  // On a wide screen the pane floats over the map, in its lower left corner.
  // If the cat walks under it, the pane moves to the right corner, and back
  // again when the cat comes under it there.
  if (onMap && getComputedStyle(pane).position === 'absolute') {
    const paneWidth = pane.offsetWidth + 30,
      paneHeight = pane.offsetHeight + 30,
      catScreenX = c.x * scale,
      catScreenY = c.y * scale,
      mapWidth = map.clientWidth,
      nearBottom = catScreenY > map.clientHeight - paneHeight,
      onRight = pane.classList.contains('on-right');
    if (!onRight && nearBottom && catScreenX < paneWidth) pane.classList.add('on-right');
    else if (onRight && nearBottom && catScreenX > mapWidth - paneWidth)
      pane.classList.remove('on-right');
  }
  // energy chart: one sample every 25 ticks of a 600-tick day (24 a day), newest at the right; faint lines mark the start of each day,
  // and a dashed line marks energy 40
  const chart = $('inspC'),
    pixelRatio = window.devicePixelRatio || 1,
    width = chart.clientWidth || 270,
    height = 36;
  if (chart.width !== Math.round(width * pixelRatio)) {
    chart.width = Math.round(width * pixelRatio);
    chart.height = Math.round(height * pixelRatio);
  }
  const ctx = chart.getContext('2d');
  ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = 'rgba(255,255,255,.06)';
  ctx.fillRect(0, 0, width, height);
  const shownSpan = 3 * DAY,
    sampleTicks = clockTicks(25),
    lastSample = Math.floor(S.tick / sampleTicks) * sampleTicks,
    xAt = t => width * (1 - (S.tick - t) / shownSpan),
    yAt = energy => height - 2 - (height - 4) * clamp(energy / 100, 0, 1);
  ctx.strokeStyle = 'rgba(255,255,255,.18)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (
    let dayStart = Math.ceil((S.tick - shownSpan) / DAY) * DAY;
    dayStart <= S.tick;
    dayStart += DAY
  ) {
    const x = Math.round(xAt(dayStart)) + 0.5;
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.12)';
  ctx.setLineDash([3, 3]);
  ctx.beginPath();
  ctx.moveTo(0, yAt(40));
  ctx.lineTo(width, yAt(40));
  ctx.stroke();
  ctx.setLineDash([]);
  const energyHistory = c.eh || [];
  if (energyHistory.length > 1) {
    ctx.strokeStyle = '#ffd84d';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    energyHistory.forEach((energy, i) => {
      const x = xAt(lastSample - (energyHistory.length - 1 - i) * sampleTicks);
      i ? ctx.lineTo(x, yAt(energy)) : ctx.moveTo(x, yAt(energy));
    });
    ctx.stroke();
  }
}
// the pane's buttons: close, follow this cat, show its card in the Cats tab;
// Escape closes the pane and the info card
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
// A small card beside a clicked neighbor, body, leftover, wild animal,
// person, or prey animal: a title, what it is doing, and a line on what it
// does in the sim. INFO is { k: kind of thing, o: the thing, run: the colony
// state (S) it belongs to } or null.
export let INFO = null;
// setters for INFO,
// which other files change (a module cannot assign another module's variable)
export function setINFO(value) {
  INFO = value && { ...value, run: S };
}
const WILDLIFE_INFO = {
  raccoon: [
    'Raccoon',
    "A raccoon raids the bowls. It comes out at dusk from the woods or the scraps, eats cat food until it is full, and fights a cat that won't give way. Kittens can die.",
  ],
  opossum: [
    'Opossum',
    'An opossum raids the bowls. It is slow and mild, eats cat food at night, and gives way to cats.',
  ],
  skunk: [
    'Skunk',
    "A skunk raids the bowls. It eats cat food at night and sprays a cat that won't give way.",
  ],
  fox: [
    'Red fox',
    'A fox hunts mice, young rats, and kittens at night, also in an unguarded nest, and backs off from a bold adult cat.',
  ],
  dog: [
    'Stray dog',
    "This dog lives on the streets and chases cats. One that can't reach cover in time can be killed.",
  ],
};
// The card's three lines [title, status, description] for one thing.
function infoText(kind, thing) {
  const isNight = night();
  if (kind === 'nbr') {
    const annoyance = annoyanceTotal(thing) / complaintThreshold(thing);
    let cause = 'crowd',
      topCount = -1;
    for (const complaintCause in thing.c)
      if (thing.c[complaintCause] > topCount) {
        topCount = thing.c[complaintCause];
        cause = complaintCause;
      }
    return [
      'Neighbor: ' + thing.name + (thing.biz ? ' (warehouse manager)' : ''),
      (thing.tol * (1 - thing.grudge) < 0.8
        ? "can't stand the cats"
        : thing.tol * (1 - thing.grudge) < 1.6
          ? 'puts up with the cats'
          : 'likes the cats') +
        ' · ' +
        thing.complaints +
        ' complaint' +
        (thing.complaints === 1 ? '' : 's') +
        (thing.talked ? ' · talked down ' + thing.talked + '×' : ''),
      'Annoyance ' +
        Math.round(100 * Math.min(annoyance, 1)) +
        '% of the way to complaining' +
        (topCount > 2 ? ', mostly about ' + COMPLAINT_CAUSES[cause] : '') +
        (thing.grudge > 0.1 ? '. This neighbor holds a grudge from past trouble.' : '.'),
    ];
  }
  if (kind === 'left')
    return [
      'Leftover ' + thing.prey,
      'killed ' +
        (S.tick - thing.t < DAY / 4 ? 'just now' : 'earlier today') +
        ' by a cat that was already full',
      'Rats, raccoons, opossums, foxes, and coyotes will find it before it spoils.',
    ];
  if (kind === 'body') {
    const record = S.arch && S.arch.get(thing.id),
      days = Math.floor((S.tick - thing.t) / DAY);
    return [
      'Dead ' + (thing.kit ? 'kitten' : 'cat') + (record ? ': ' + archiveName(record) : ''),
      (thing.cause || '').toLowerCase() +
        ' · ' +
        (days < 1 ? 'today' : days + ' day' + (days > 1 ? 's' : '') + ' ago') +
        ' · ' +
        Math.round((100 * thing.food) / (thing.kit ? 6 : 22)) +
        '% left',
      thing.spot === 'road'
        ? 'It lies on the road, where road crews or animal control usually collect it within a day, sooner in town.'
        : thing.spot === 'yard'
          ? 'It lies in the open near buildings. Someone may report it, or a caretaker may bury it.'
          : 'It lies hidden in cover and will likely be left to scavengers and decay.',
    ];
  }
  if (kind === 'wild') {
    const wildKind = WILD[thing.kind],
      home = (thing.kind !== 'dog' && !isNight) || thing.age > thing.life;
    let [title, description] = WILDLIFE_INFO[thing.kind],
      status;
    if (thing.kind === 'dog')
      status =
        (thing.chase && !thing.chase.dead
          ? 'Chasing a cat'
          : thing.leave
            ? 'Moving on'
            : thing.food && thing.rest > 0
              ? 'Guarding the scraps'
              : thing.rest > 0
                ? 'Resting'
                : 'Wandering the streets') +
        ' · ' +
        (thing.drive < 0.2
          ? 'mostly ignores cats'
          : thing.drive < 0.5
            ? 'chases cats that run'
            : 'keen chaser');
    else if (home) status = 'Heading home';
    else if (thing.kind === 'fox') status = thing.doing || 'Prowling for prey';
    else
      status =
        thing.full >= wildKind.need
          ? 'Full; wandering'
          : S.tick - (thing.ate || -1e9) < 5
            ? 'Eating at a bowl'
            : 'Looking for food at the bowls';
    if (wildKind.need && thing.kind !== 'fox' && thing.kind !== 'dog')
      status +=
        ' · has eaten ' +
        Math.round(100 * Math.min(1, (thing.full || 0) / wildKind.need)) +
        '% of what it wants tonight';
    if (thing.kind === 'fox')
      description += ' Foxes here have taken ' + (S.foxMice || 0) + ' mice and rats so far.';
    return [title, status, description];
  }
  if (kind === 'coy')
    return [
      'Coyote',
      thing.need > 0
        ? 'Hunting: wants ' + thing.need + ' more meal' + (thing.need > 1 ? 's' : '') + ' tonight'
        : 'Heading back to the den',
      'A coyote comes out of the woods at night, mostly to hunt mice. It also takes kittens, and sometimes an adult cat caught in the open. Coyotes here have taken ' +
        (S.coyMice || 0) +
        ' mice and rats so far.',
    ];
  if (kind === 'hum' && thing.kind === 'care')
    return [
      thing.name,
      'Caretaker of patch ' +
        (thing.ti + 1) +
        ' · ' +
        (thing.wait > 0 ? 'waiting at a bowl, hand-feeding' : 'on the feeding round'),
      'A caretaker fills the bowls each day and gets to know individual cats. The Caretakers cards below the map say more.',
    ];
  if (kind === 'hum')
    return [
      'Adopter',
      thing.leaving
        ? thing.took
          ? 'Leaving with a cat'
          : thing.declined
            ? 'Leaving without a cat: decided against it'
            : 'Leaving empty-handed: no cat came close'
        : thing.arriving
          ? 'Walking in from the road'
          : 'Looking for a cat to take home',
      'An adopter comes by day, looks around for about 4 hours, and is gone by dark. Adopters may take home one cat they can get near, and they favor tame cats and the chosen preference. The less tame the cat, the more often the adopter decides against it.',
    ];
  if (kind === 'walk')
    return [
      'Passer-by',
      'Walking through town',
      'Most people stop to give a cat a bite if one comes up to them.',
    ];
  if (thing.rat)
    return [
      thing.big ? 'Rat (grown)' : 'Rat (young)',
      thing.hid ? 'In its burrow' : thing.run ? 'Running for home' : 'Foraging',
      'Rats live around trash, sheds, and the cat bowls, eat cat food at night, and kill newborn kittens left alone. Grown rats bite back, and few cats take them on.',
    ];
  if (thing.rabbit)
    return [
      thing.grown
        ? 'Rabbit (grown)'
        : 'Rabbit (young, about ' + Math.round(thing.weight / 10) * 10 + ' g)',
      thing.run ? 'Dashing for cover' : thing.nest ? 'Sitting tight in cover' : 'Grazing',
      thing.grown
        ? 'A grown rabbit rests in cover by day and grazes from dusk to dawn. Foxes and coyotes hunt it. Only a strong, skilled cat tries, and it nearly always gets away.'
        : 'This rabbit is not long out of the nest. Cats, foxes, coyotes, hawks, and owls all take young rabbits. One is worth 4 to 11 mice to a cat.',
    ];
  if (thing.bird)
    return [
      'Bird',
      'Visiting to peck around',
      'Birds fly in by day and leave again. They spot a running cat from far off, so cats have to creep up.',
    ];
  return [
    'Mouse',
    thing.nest
      ? 'Lying low in its nest'
      : thing.run
        ? 'Bolting'
        : 'Foraging' + ((thing.fear || 0) > 0.4 ? ', jumpy' : ''),
    'Mice breed in the fields, meadow, hedges, and woods. Cats, foxes, coyotes, owls, and hawks hunt them.',
  ];
}
// Shows the info card for INFO next to the thing, kept inside the map. A
// thing that has left the map keeps its title and description, with
// "Gone from the map" as its status.
export function showInfo() {
  const card = $('info');
  // after a restart, a card from the run before has nothing on the new map
  if (INFO && INFO.run !== S) INFO = null;
  if (!INFO) {
    card.hidden = true;
    return;
  }
  const { k: kind, o: thing } = INFO,
    gone =
      thing.gone ||
      (kind === 'body' && !(S.bodies || []).includes(thing)) ||
      (kind === 'left' && !(S.left || []).includes(thing)) ||
      (kind === 'hum' && (thing.done || thing.inside)) ||
      (kind === 'coy' && !S.coys.includes(thing)) ||
      (kind === 'wild' && !S.wild.includes(thing));
  const [title, status, description] = gone
    ? [infoText(kind, thing)[0], 'Gone from the map', infoText(kind, thing)[2]]
    : infoText(kind, thing);
  card.replaceChildren();
  const closeButton = document.createElement('button');
  closeButton.textContent = '×';
  closeButton.setAttribute('aria-label', 'Close');
  closeButton.onclick = () => {
    INFO = null;
    card.hidden = true;
  };
  const heading = document.createElement('h4');
  heading.textContent = title;
  const statusLine = document.createElement('div');
  statusLine.className = 'status';
  statusLine.textContent = status;
  const paragraph = document.createElement('p');
  paragraph.textContent = description;
  card.append(closeButton, heading, statusLine, paragraph);
  card.hidden = false;
  const mapWidth = map.clientWidth,
    mapHeight = map.clientHeight,
    screenX = thing.x * scale,
    screenY = thing.y * scale;
  card.style.left = Math.min(Math.max(6, screenX + 14), mapWidth - card.offsetWidth - 6) + 'px';
  card.style.top = Math.min(Math.max(6, screenY - 10), mapHeight - card.offsetHeight - 6) + 'px';
}
// Follows a cat: it gets a diary and a card in the Cats tab. The cats
// followed are S.mcs (Noki & Meko, when on, plus one more); a new choice
// replaces the last extra one (S.extra), which keeps its card only if its
// story has ended.
export function followCat(cat) {
  S.memo = null;
  if (S.extra && S.mcs.includes(S.extra)) {
    S.mcs.splice(S.mcs.indexOf(S.extra), 1);
    if (!S.extra.mc.end) S.extra.mc = null;
  }
  makeMC(cat, TY[cat.t].k + ' #' + cat.id, TY[cat.t].col);
  logEvent(cat, 'start', 'You started following this cat');
  S.extra = cat;
  S.mcs.push(cat);
  ui();
}
