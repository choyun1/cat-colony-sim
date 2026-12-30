//# The dashboard: the colony's counts drawn as charts (drawCharts()).
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

import { TY, DAY, P, $ } from '../sim/constants.js';
import { S } from '../sim/shared-state.js';
import { catName } from '../sim/cats.js';
import { ADULT, WEAN_A, YEAR } from '../sim/disease-and-life-cycle.js';
import { STRESSED } from '../sim/stress.js';
import { escapeHtml } from './inspect.js';
import { openTabId, whenTabOpens } from './tabs.js';
import { ui } from './charts-and-panels.js';

// Colors for the charts, checked for color-blind readers on the panel color.
const BLUE = 'var(--blue)',
  ORANGE = 'var(--orange)',
  TEAL = 'var(--teal)',
  GOLD = 'var(--gold)';
const sum = list => list.reduce((total, v) => total + v, 0);
const percentText = v => Math.round(v * 100) + '%';

// ---------- the box beside the pointer ----------
function showTip(e, html) {
  const tip = $('tip');
  tip.innerHTML = html;
  tip.hidden = false;
  tip.style.left = Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, e.clientX + 14)) + 'px';
  tip.style.top = Math.max(8, e.clientY - tip.offsetHeight - 10) + 'px';
}
$('dash').addEventListener('pointermove', e => {
  const mark = e.target.closest('[data-tip]');
  if (mark) showTip(e, escapeHtml(mark.dataset.tip));
  else if (!e.target.closest('svg')) $('tip').hidden = true;
});
$('dash').addEventListener('pointerleave', () => ($('tip').hidden = true));
export const chartIsPointedAt = () => !!$('dash').querySelector('svg:hover, [data-tip]:hover');

// ---------- chart shapes ----------
// The smallest round step (1, 2, or 5 times a power of ten) that splits range
// into at most maxSteps.
function roundStep(range, maxSteps) {
  const power = 10 ** Math.floor(Math.log10(Math.max(1, range / maxSteps)));
  return [1, 2, 5, 10].map(m => m * power).find(step => range / step <= maxSteps);
}
const legend = series =>
  '<div class="color-key">' +
  series
    .map(s => `<span><i style="background:${s.color}"></i>${escapeHtml(s.name)}</span>`)
    .join('') +
  '</div>';

// A chart over time. series: [{name, color, values}]; days: the day of each value.
// options: height, stacked, filled, share (0 to 100% axis), bare (no axes, for the
// small lines in the tiles), target ({value, name}: a dashed line).
function timeChart(host, series, days, options = {}) {
  const n = days.length;
  if (n < 2) {
    host.innerHTML = options.bare
      ? ''
      : '<p class="note">Charts over time start on the second day.</p>';
    return;
  }
  const { height = 200, stacked, filled, share, bare, target } = options,
    width = host.clientWidth || 300,
    left = bare ? 2 : 38,
    right = bare ? 6 : 8,
    bottom = bare ? 4 : 20,
    top = 6;
  const totals = days.map((_, i) => sum(series.map(s => s.values[i]))),
    highest = Math.max(1, ...(stacked ? totals : series.flatMap(s => s.values))),
    step = share ? 0.5 : roundStep(highest, 5),
    axisEnd = share ? 1 : Math.ceil(highest / step) * step,
    first = days[0],
    last = days[n - 1];
  const xOfDay = day => left + ((day - first) / (last - first || 1)) * (width - left - right),
    yOf = v => top + (1 - v / axisEnd) * (height - bottom - top),
    point = (i, v) => xOfDay(days[i]).toFixed(1) + ' ' + yOf(v).toFixed(1);
  let marks = '';
  if (!bare) {
    for (let v = 0; v <= axisEnd; v += step)
      marks += `<line class="${v ? 'grid' : 'axis'}" x1="${left}" x2="${width - right}" y1="${yOf(v)}" y2="${yOf(v)}"/><text x="${left - 6}" y="${yOf(v) + 4}" text-anchor="end">${share ? percentText(v) : v}</text>`;
    // the first and last day, and round days between them where there is room
    marks += `<text x="${left}" y="${height - 3}">Day ${Math.floor(first)}</text><text x="${width - right}" y="${height - 3}" text-anchor="end">Day ${Math.floor(last)}</text>`;
    const dayStep = roundStep(last - first || 1, Math.max(2, Math.floor(width / 80)));
    for (let day = Math.ceil((first + 1) / dayStep) * dayStep; day < last; day += dayStep)
      if (xOfDay(day) - left > 58 && width - right - xOfDay(day) > 58)
        marks += `<text x="${xOfDay(day)}" y="${height - 3}" text-anchor="middle">${day}</text>`;
  }
  if (stacked) {
    let below = days.map(() => 0);
    for (const s of series) {
      const above = below.map((v, i) => v + s.values[i]),
        edge = above.map((v, i) => point(i, v)),
        back = below.map((v, i) => point(i, v)).reverse();
      marks += `<path class="band-area" fill="${s.color}" d="M${edge.join('L')}L${back.join('L')}Z"/>`;
      below = above;
    }
  } else
    for (const s of series) {
      // a trait has no value on days without adults
      const points = s.values.map((v, i) => (v == null ? null : point(i, v))).filter(Boolean);
      if (!points.length) continue;
      const line = points.join('L'),
        [endX, endY] = points[points.length - 1].split(' ');
      if (filled)
        marks += `<path fill="${s.color}" opacity=".12" d="M${line}L${endX} ${yOf(0)}L${points[0].split(' ')[0]} ${yOf(0)}Z"/>`;
      marks += `<path class="line" stroke="${s.color}" d="M${line}"/><circle class="end" cx="${endX}" cy="${endY}" r="4" fill="${s.color}"/>`;
    }
  if (target)
    marks += `<line class="target" x1="${left}" x2="${width - right}" y1="${yOf(target.value)}" y2="${yOf(target.value)}"/><text x="${width - right}" y="${yOf(target.value) - 5}" text-anchor="end">${target.name}</text>`;
  const valueText = v => (v == null ? '–' : share ? percentText(v) : Math.round(v)),
    label = series.map(s => s.name + ' ' + valueText(s.values[n - 1])).join(', ');
  host.innerHTML =
    `<svg role="img" aria-label="On day ${Math.floor(last)}: ${escapeHtml(label)}" height="${height}" viewBox="0 0 ${width} ${height}">${marks}<line class="cursor" y1="${top}" y2="${height - bottom}" opacity="0"/></svg>` +
    (series.length > 1 ? legend(series) : '');
  const svg = host.firstChild,
    cursor = svg.querySelector('.cursor');
  svg.onpointermove = e => {
    const x = e.clientX - svg.getBoundingClientRect().left;
    let nearest = 0;
    for (let i = 1; i < n; i++)
      if (Math.abs(xOfDay(days[i]) - x) < Math.abs(xOfDay(days[nearest]) - x)) nearest = i;
    cursor.setAttribute('x1', xOfDay(days[nearest]));
    cursor.setAttribute('x2', xOfDay(days[nearest]));
    cursor.setAttribute('opacity', '.5');
    showTip(
      e,
      `<b>Day ${Math.floor(days[nearest])}</b><br>` +
        series.map(s => `${s.name}: ${valueText(s.values[nearest])}`).join('<br>'),
    );
  };
  svg.onpointerleave = () => {
    $('tip').hidden = true;
    cursor.setAttribute('opacity', '0');
  };
}
// Horizontal bars. rows: [{name, parts: [{value, color, name}], text}]. longest
// lets two groups of bars share one scale.
function bars(rows, longest = Math.max(1, ...rows.map(r => sum(r.parts.map(p => p.value))))) {
  return (
    '<div class="bars">' +
    rows
      .map(({ name, parts, text }) => {
        const total = sum(parts.map(p => p.value)),
          detail =
            parts.length > 1 ? parts.map(p => p.value + ' ' + p.name).join(', ') : (text ?? total);
        return `<span>${escapeHtml(name)}</span><i data-tip="${escapeHtml(name + ': ' + detail)}">${parts
          .filter(p => p.value > 0)
          .map(p => `<b style="width:${(p.value / longest) * 100}%;background:${p.color}"></b>`)
          .join('')}</i><em>${text ?? total}</em>`;
      })
      .join('') +
    '</div>'
  );
}
// Bars of one color from [name, value] pairs. With whenEmpty, pairs at zero are
// left out, and that text shows when nothing is left.
function countBars(pairs, color, whenEmpty) {
  const shown = whenEmpty ? pairs.filter(([, value]) => value) : pairs;
  if (!shown.length) return `<p class="note">${whenEmpty}</p>`;
  return bars(shown.map(([name, value]) => ({ name, parts: [{ value, color }] })));
}
// One bar split into its parts.
function splitBar(parts) {
  const total = sum(parts.map(p => p.value));
  if (!total) return '<p class="note">None yet.</p>';
  return (
    '<div class="split-bar">' +
    parts
      .filter(p => p.value)
      .map(
        p =>
          `<i data-tip="${p.name}: ${p.value} (${percentText(p.value / total)})" style="flex:${p.value} 0 0;background:${p.color}">${p.value / total > 0.09 ? p.value : ''}</i>`,
      )
      .join('') +
    '</div>' +
    legend(parts)
  );
}

// ---------- the views ----------
let openView = 'overview',
  recentDays = 0; // 0: the whole run
// The days shown: rows of S.daily, thinned to about 220 so long runs stay quick.
function shownDays() {
  const rows = (S.daily || []).slice(recentDays ? -recentDays - 1 : 0),
    every = Math.ceil(rows.length / 220);
  return rows.filter((_, i) => i % every === 0 || i === rows.length - 1);
}
const windowStart = () => (recentDays ? S.tick - recentDays * DAY : 0);
const isAdult = cat => cat.age >= ADULT;
const count = test => S.cats.filter(test).length;
const isThin = cat => (cat.bc ?? 1) < 0.6;
const LEFT_ALIVE = { Adopted: 'Adopted', Dispersed: 'Left the area', Removed: 'Animal control' };

// A number tile: a name, today's value, and a small line of it over the days.
function tile(host, name, value, valueOfDay, days) {
  host.innerHTML = `<h3>${name}</h3><b>${value}</b><div></div>`;
  timeChart(
    host.lastChild,
    [{ name, color: BLUE, values: days.map(valueOfDay) }],
    days.map(row => row.day),
    { height: 38, bare: true },
  );
}
// One filled line of a daily-record column (key) over the days shown.
function lineOverDays(host, name, key, color) {
  const days = shownDays();
  timeChart(
    host,
    [{ name, color, values: days.map(row => row[key]) }],
    days.map(row => row.day),
    { filled: true },
  );
}
// The tiles across the top of the dashboard.
const TILES = {
  cats: host => tile(host, 'Cats', S.cats.length, row => row.cats, shownDays()),
  kittens: host =>
    tile(
      host,
      'Kittens',
      count(cat => !isAdult(cat)),
      row => row.kittens,
      shownDays(),
    ),
  neutered: host =>
    tile(
      host,
      'Adults neutered',
      percentText(count(cat => isAdult(cat) && cat.neut) / Math.max(1, count(isAdult))),
      row => (row.adults ? (row.neutered / row.adults) * 100 : 0),
      shownDays(),
    ),
  mice: host => tile(host, 'Mice', S.mice || 0, row => row.mice, shownDays()),
};

// The six collar colors are the same as on the map. Gremlin orange and Bold yellow
// are hard to tell apart, so the stack keeps them away from each other.
const STACK_ORDER = ['Bully', 'Bold', 'Hider', 'Gremlin', 'Loner', 'Mellow'];
function catsByPersonality(host) {
  const days = shownDays();
  timeChart(
    host,
    STACK_ORDER.map(name => ({
      name,
      color: TY.find(type => type.k === name).col,
      values: days.map(row => row[name.toLowerCase()]),
    })),
    days.map(row => row.day),
    { height: 190, stacked: true },
  );
}
// Each cat counts once, under the first condition that fits.
function conditions(host) {
  const nursing = new Set(S.cats.filter(cat => cat.nest && cat.mom).map(cat => cat.mom)),
    kinds = [
      ['Starving', 'var(--starving)', cat => cat.bc < 1 && cat.E < 5],
      [
        'Sick or hurt',
        'var(--sick)',
        cat => cat.uri > 0 || cat.felv || cat.fiv || cat.wound > 0.15,
      ],
      ['Thin', 'var(--thin)', isThin],
      ['Pregnant or nursing', 'var(--nursing)', cat => cat.preg > 0 || nursing.has(cat)],
      ['Doing fine', 'var(--fine)', () => true],
    ].map(([name, color, fits]) => ({ name, color, fits, cats: [] }));
  for (const cat of S.cats) kinds.find(kind => kind.fits(cat)).cats.push(cat);
  host.innerHTML =
    `<div class="dots${S.cats.length > 150 ? ' many' : ''}">` +
    kinds
      .map(kind =>
        kind.cats
          .map(cat => {
            const who = isAdult(cat) ? (cat.fem ? 'queen' : 'tom') : 'kitten',
              tip = `${catName(cat)}, ${TY[cat.t].k.toLowerCase()} ${who}: ${kind.name.toLowerCase()}`;
            return `<i${isAdult(cat) ? '' : ' class="kitten"'} data-tip="${escapeHtml(tip)}" style="background:${kind.color}"></i>`;
          })
          .join(''),
      )
      .join('') +
    '</div>' +
    legend(kinds.map(kind => ({ name: kind.name + ' ' + kind.cats.length, color: kind.color })));
}
// Counted from the archive of every cat that has lived here, so that the start
// plus those who joined minus those who left is always the number of cats now,
// less any away for a while at the vet or being neutered. S.held lists those,
// but a cat a caretaker picks up stays in S.cats until the next tick, so only
// those no longer in S.cats count as away (nor one that died in that tick).
function comingsAndGoings(host) {
  const from = windowStart(),
    joined = { 'born here': 0, 'moved in': 0, 'dumped pet': 0 },
    left = {};
  let atStart = 0;
  for (const cat of S.arch.values()) {
    if (cat.origin === 'founder' || cat.seen < from) atStart++;
    else joined[cat.origin] = (joined[cat.origin] || 0) + 1;
    if (cat.died == null) continue;
    if (cat.died < from) atStart--;
    else {
      const how = LEFT_ALIVE[cat.cause] || (isAdult(cat) ? 'Died as adults' : 'Died as kittens');
      left[how] = (left[how] || 0) + 1;
    }
  }
  const joinedNames = {
      'born here': 'Born here',
      'moved in': 'Moved in',
      'dumped pet': 'Abandoned pets',
    },
    longest = Math.max(1, ...Object.values(joined), ...Object.values(left)),
    group = (counts, color, names = {}) =>
      bars(
        Object.entries(counts)
          .sort((a, b) => b[1] - a[1])
          .map(([name, value]) => ({ name: names[name] || name, parts: [{ value, color }] })),
        longest,
      ),
    joinedAll = sum(Object.values(joined)),
    leftAll = sum(Object.values(left)),
    away = S.held.filter(stay => !stay.c.dead && !S.cats.includes(stay.c)).length;
  host.innerHTML = `<div class="side-by-side"><div><h4>Joined: ${joinedAll}</h4>${group(joined, TEAL, joinedNames)}</div><div><h4>Left: ${leftAll}</h4>${group(left, ORANGE)}</div></div><p class="note">${atStart} at the start + ${joinedAll} joined − ${leftAll} left${away ? ` − ${away} away at the vet` : ''} = ${atStart + joinedAll - leftAll - away} cats now.</p>`;
}
// What cats are doing now, in a few groups: target kinds (c.tgt.k) not
// listed here count as "Moving about", and a cat with no target as resting.
const ACTIVITY_GROUPS = {
  stn: 'Eating or at a bowl',
  breakfast: 'Eating or at a bowl',
  prey: 'Hunting',
  patrol: 'Hunting',
  play: 'Playing',
  home: 'Resting awake',
  rest: 'Resting awake',
  perch: 'Resting awake',
};
function activities(host) {
  const groups = {
    'Sleeping': 0,
    'Eating or at a bowl': 0,
    'Hunting': 0,
    'Playing': 0,
    'Moving about': 0,
    'Resting awake': 0,
  };
  for (const cat of S.cats) {
    if (cat.sleep) groups['Sleeping']++;
    else if (!cat.tgt) groups['Resting awake']++;
    else groups[ACTIVITY_GROUPS[cat.tgt.k] || 'Moving about']++;
  }
  host.innerHTML = countBars(Object.entries(groups), BLUE);
}
// Deaths by cause in the period shown, adults and kittens, most common
// first. Cats adopted, gone, or removed by animal control are not deaths.
function deathCauses(host) {
  const causes = {};
  for (const cat of S.arch.values()) {
    if (cat.died == null || cat.died < windowStart() || LEFT_ALIVE[cat.cause]) continue;
    const tally = (causes[cat.cause] = causes[cat.cause] || { adults: 0, kittens: 0 });
    tally[isAdult(cat) ? 'adults' : 'kittens']++;
  }
  const rows = Object.entries(causes)
    .map(([name, tally]) => ({
      name,
      parts: [
        { value: tally.adults, color: BLUE, name: 'adults' },
        { value: tally.kittens, color: ORANGE, name: 'kittens' },
      ],
    }))
    .sort((a, b) => sum(b.parts.map(p => p.value)) - sum(a.parts.map(p => p.value)));
  host.innerHTML = rows.length
    ? bars(rows) +
      legend([
        { name: 'Adults', color: BLUE },
        { name: 'Kittens', color: ORANGE },
      ])
    : '<p class="note">No deaths in this period.</p>';
}
function adultsAndKittens(host) {
  const days = shownDays();
  timeChart(
    host,
    [
      { name: 'Adults', color: BLUE, values: days.map(row => row.adults) },
      { name: 'Kittens', color: ORANGE, values: days.map(row => row.kittens) },
    ],
    days.map(row => row.day),
  );
}
function healthProblems(host) {
  host.innerHTML = countBars(
    [
      ['Cat flu', count(cat => cat.uri > 0)],
      ['FeLV', count(cat => cat.felv)],
      ['FIV', count(cat => cat.fiv)],
      ['Wounded', count(cat => cat.wound > 0.15)],
      ['Abscess', count(cat => cat.abscess)],
      ['Short of sleep', count(cat => cat.sd > 0.25)],
      ['Thirsty', count(cat => cat.hyd != null && cat.hyd < 0.2)],
    ],
    ORANGE,
    'No cat has any of these now.',
  );
}
// bins: [name, from, up to but not including]
const histogram = (host, valueOf, bins) =>
  (host.innerHTML = countBars(
    bins.map(([name, from, to]) => [name, count(cat => valueOf(cat) >= from && valueOf(cat) < to)]),
    BLUE,
  ));
function otherAnimals(host) {
  const wild = kind => S.wild.filter(animal => animal.kind === kind).length;
  host.innerHTML = countBars(
    [
      ['Rabbits', S.rabbits || 0],
      ['Rats', S.rats || 0],
      ['Raccoons', wild('raccoon')],
      ['Opossums', wild('opossum')],
      ['Skunks', wild('skunk')],
      ['Foxes', wild('fox')],
      ['Coyotes', S.coyN || 0],
      ['Dogs', wild('dog')],
    ],
    BLUE,
    'None right now.',
  );
}
// Each sample of S.thist ends with its day: older samples are thinned out, so
// they are not evenly spaced.
function personality(host) {
  const today = S.tick / DAY + 1,
    samples = S.thist.filter(sample => !recentDays || sample[4] > today - recentDays);
  timeChart(
    host,
    ['Tameness', 'Aggression', 'Caution', 'Playfulness'].map((name, k) => ({
      name,
      color: [BLUE, ORANGE, TEAL, GOLD][k],
      values: samples.map(sample => sample[k]),
    })),
    samples.map(sample => sample[4]),
    { height: 190, share: true },
  );
}
// S.lostHist has one value for each finished day, up to the last 200.
function fightLosses(host) {
  const finished = Math.floor(S.tick / DAY),
    losses = S.lostHist.slice(recentDays ? -recentDays : 0);
  timeChart(
    host,
    [{ name: 'Burned', color: ORANGE, values: losses.map(v => Math.min(1, v)) }],
    losses.map((_, i) => finished - losses.length + i + 1),
    { height: 190, share: true, filled: true },
  );
}
// The 8 highest-ranked cats by rank score (c.dom), in their collar colors.
function topCats(host) {
  const top = [...S.cats].sort((a, b) => b.dom - a.dom).slice(0, 8);
  host.innerHTML = bars(
    top.map(cat => ({
      name: catName(cat),
      parts: [{ value: Math.max(0, cat.dom), color: TY[cat.t].col }],
      text: cat.dom.toFixed(1),
    })),
    Math.max(0.1, ...top.map(cat => cat.dom)),
  );
}
// How contests over food or space ended, and how alliance stands went.
function contestEnds(host) {
  host.innerHTML =
    splitBar([
      { name: 'Settled without a fight', value: S.contests - S.fights, color: TEAL },
      { name: 'Fought', value: S.fights, color: ORANGE },
    ]) +
    '<h4>Friends standing up to one cat together</h4>' +
    splitBar([
      { name: 'Won', value: S.coalWin, color: TEAL },
      { name: 'Lost', value: S.coalLoss, color: ORANGE },
    ]);
}
function neuteredShare(host) {
  const days = shownDays();
  timeChart(
    host,
    [
      {
        name: 'Neutered',
        color: BLUE,
        values: days.map(row => (row.adults ? row.neutered / row.adults : 0)),
      },
    ],
    days.map(row => row.day),
    {
      height: 190,
      share: true,
      filled: true,
      target:
        P.tnrMode === 'Campaign'
          ? { value: P.tgt, name: 'Campaign target ' + percentText(P.tgt) }
          : null,
    },
  );
}
function caretakerRounds(host) {
  if (!P.care || !(S.carers || []).length) {
    host.innerHTML = '<p class="note">Caretakers are switched off.</p>';
    return;
  }
  // big maps have up to 25 caretakers; the first 12 fit the card
  host.innerHTML =
    bars(
      S.carers.slice(0, 12).map(carer => ({
        name: carer.name,
        parts: [
          { value: carer.rounds, color: BLUE, name: 'done' },
          { value: carer.missed, color: ORANGE, name: 'skipped' },
        ],
      })),
    ) +
    legend([
      { name: 'Done', color: BLUE },
      { name: 'Skipped', color: ORANGE },
    ]) +
    (S.carers.length > 12 ? `<p class="note">Showing 12 of ${S.carers.length}.</p>` : '');
}

// Each card: width in twelfths of the row, title, what it shows, how to draw it
// and, where a chart needs explaining, a note.
const VIEWS = {
  'overview': [
    [
      8,
      'Cats by personality',
      'The bands show how many cats of each type live here, day by day.',
      catsByPersonality,
    ],
    [
      4,
      "Every cat's condition right now",
      'Each dot is a cat, and the small dots are kittens.',
      conditions,
    ],
    [
      8,
      'Where cats come from and where they go',
      'The bars count the cats that joined and left. The difference is the change in the colony.',
      comingsAndGoings,
    ],
    [
      4,
      'What they are doing',
      'The bars count the cats doing each thing at this moment.',
      activities,
    ],
  ],
  'life-and-death': [
    [6, 'Why cats died', 'The bars count the deaths of adults and kittens by cause.', deathCauses],
    [6, 'Adults and kittens', 'The lines show the living cats, day by day.', adultsAndKittens],
    [
      4,
      'Health problems now',
      'The bars count the cats with each problem. A cat can have several.',
      healthProblems,
    ],
    [
      4,
      'Body condition now',
      'The bars group the cats by how full their reserves are (100% is a healthy adult).',
      host =>
        histogram(host, cat => cat.bc ?? 1, [
          ['Under 40%', -Infinity, 0.4],
          ['40 to 60%, thin', 0.4, 0.6],
          ['60 to 90%', 0.6, 0.9],
          ['90 to 110%', 0.9, 1.1],
          ['Over 110%, heavy', 1.1, Infinity],
        ]),
    ],
    [
      4,
      'Ages now',
      'The bars group the living cats by age in simulated years.',
      host =>
        histogram(host, cat => cat.age / YEAR, [
          ['Under 6 months', -Infinity, 0.5],
          ['6 to 12 months', 0.5, 1],
          ['1 to 2 years', 1, 2],
          ['2 to 4 years', 2, 4],
          ['4 years and up', 4, Infinity],
        ]),
    ],
  ],
  'food-and-prey': [
    [
      6,
      'Mice on the map',
      'The line shows the living mice, day by day.',
      host => lineOverDays(host, 'Mice', 'mice', BLUE),
    ],
    [
      6,
      'Prey caught by cats',
      'The bars count the prey caught over the whole run.',
      host =>
        (host.innerHTML = countBars(
          [
            ['Mice', S.kills.mouse],
            ['Birds', S.kills.bird],
            ['Rats', S.kills.rat],
            ['Rabbits', S.kills.rabbit],
          ],
          BLUE,
        )),
    ],
    [4, 'Other animals about now', 'The bars count the animals on the map.', otherAnimals],
    [
      8,
      'Starving cats',
      'The line shows the cats that are out of energy and living off their reserves, day by day.',
      host => lineOverDays(host, 'Starving', 'starving', ORANGE),
    ],
  ],
  'behavior': [
    [
      6,
      'Personality of adults over time',
      'The lines show the average of each trait, from 0 to 100%.',
      personality,
      'Traits are inherited, so adoption, cars, coyotes, fights, and early handling shift them over generations.',
    ],
    [
      6,
      'Energy burned in fights',
      'The line shows what fight losers paid each day, as a share of the food contested.',
      fightLosses,
      'It can pass 100% when several losers each pay the full cost; the chart stops there. The one-prize theory says 50% for two cats, rising to 58% for a big crowd.',
    ],
    [
      6,
      'Stress',
      'The line shows the average of all weaned cats, from 0 (fully relaxed) to 100, day by day.',
      host => lineOverDays(host, 'Average stress', 'stress', ORANGE),
      'With nothing happening it settles at 25. From 20 up, the more stressed a cat is, the more it hides, the less it plays, and the longer it puts off eating, in full from 70.',
    ],
    [
      6,
      'Stress now',
      'The bars group the weaned cats by stress level.',
      host =>
        histogram(host, cat => (cat.age >= WEAN_A ? cat.stress.level : -1), [
          ['0 to 20, relaxed', 0, 20],
          ['20 to 35, usual', 20, 35],
          ['35 to 50', 35, STRESSED],
          ['50 to 75, stressed', STRESSED, 75],
          ['75 and up', 75, Infinity],
        ]),
    ],
    [
      4,
      'Top of the hierarchy',
      "The bars show the highest rank scores, in each cat's collar color.",
      topCats,
    ],
    [
      4,
      'How contests end',
      'The top bar covers the meals that two or more cats wanted, over the whole run.',
      contestEnds,
    ],
    [
      4,
      'Social life',
      'The bars count how often each thing has happened over the whole run.',
      host =>
        (host.innerHTML = countBars(
          [
            ['Play tags', S.plays || 0],
            ['Groomed a friend', S.alloGr || 0],
            ['Climbed a perch', S.perchUps || 0],
            ['Fights over queens', S.tomFights || 0],
          ],
          BLUE,
        )),
    ],
  ],
  'people': [
    [
      6,
      'Adults neutered',
      'The line shows the share of adults that are neutered, day by day.',
      neuteredShare,
      'One model suggests that a colony shrinks only once roughly three quarters of its adults are neutered. Later authors dispute it.',
    ],
    [
      6,
      'What people did',
      'The bars count the cats over the whole run.',
      host =>
        (host.innerHTML = countBars(
          [
            ['Neutered', sum(S.neutered)],
            ['Adopted', sum(S.adopted)],
            ['Vet trips', S.vetTrips || 0],
            ['Removed by animal control', S.acRemoved],
          ],
          BLUE,
        )),
    ],
    [
      6,
      'Neighbor complaints',
      'The bars count the complaints by reason over the whole run.',
      host =>
        (host.innerHTML = countBars(
          [
            ['Dead cats', S.cmpBody || 0],
            ['Noise', S.cmpNoise || 0],
            ['Mess', S.cmpMess || 0],
            ['Too many cats', S.cmpCrowd || 0],
          ],
          ORANGE,
          'No complaints yet.',
        )),
    ],
    [
      6,
      'Caretaker rounds',
      'The bars count the days each caretaker did or skipped the rounds, over the whole run.',
      caretakerRounds,
    ],
  ],
};
let drawCards = [];
// Lays out the cards of a view; drawCharts fills them in.
function buildView() {
  $('dash').innerHTML =
    (openView === 'overview'
      ? Object.keys(TILES)
          .map(() => '<div class="tile span-3"></div>')
          .join('')
      : '') +
    (VIEWS[openView] || [])
      .map(
        ([width, title, about, , note]) =>
          `<div class="span-${width}"><h3>${title}</h3><p class="about">${about}</p><div class="chart"></div>${note ? `<p class="note">${note}</p>` : ''}</div>`,
      )
      .join('');
  const tiles = [...$('dash').querySelectorAll('.tile')],
    charts = [...$('dash').querySelectorAll('.chart')];
  drawCards = [
    ...tiles.map((host, i) => () => Object.values(TILES)[i](host)),
    ...charts.map((host, i) => () => VIEWS[openView][i][3](host)),
  ];
  $('numbers').hidden = openView !== 'all-numbers';
}
// Redraws the open view. Does nothing while another tab is open.
export function drawCharts() {
  if (!S || openTabId !== 'dashboard') return;
  $('tip').hidden = true;
  for (const draw of drawCards) draw();
}
$('dashViews').addEventListener('click', e => {
  const button = e.target.closest('button');
  if (!button) return;
  if (button.dataset.view) {
    openView = button.dataset.view;
    buildView();
    if (openView === 'all-numbers') ui();
  } else recentDays = +button.dataset.days;
  const kind = button.dataset.view ? 'view' : 'days';
  $('dashViews')
    .querySelectorAll(`[data-${kind}]`)
    .forEach(other => other.classList.toggle('on', other === button));
  drawCharts();
});
buildView();
whenTabOpens('dashboard', drawCharts);
whenTabOpens('reality', ui);
