// The drawing code of the results page. tools/build-results.mjs does the
// arithmetic, puts the numbers in the page as JSON and puts this file in as
// the page's script. Text from the data goes in as text, never as HTML.
const DATA = JSON.parse(document.getElementById('data').textContent);
const LANDS = Object.keys(DATA.lands).filter(land => land !== 'All');
const YEARS = DATA.years;
const SEASONS = ['spring', 'summer', 'fall', 'winter'];
// the simulator's own colors for the six types (TY in src/sim/constants.js)
const TYPE_COLORS = ['#e5483b', '#ff9f1c', '#ffd84d', '#f6efe0', '#a78bfa', '#6fc3df'];
const BLUE = 'var(--blue)',
  ORANGE = 'var(--orange)',
  TEAL = 'var(--teal)',
  VIOLET = 'var(--violet)';
let chosenLand = 'All';

// ---------- small helpers ----------
const byId = id => document.getElementById(id);
// An element with a class, text, and children: make('div', 'card', ['text', child])
function make(tag, className, children = []) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  element.append(...[children].flat().filter(child => child != null));
  return element;
}
function svgMark(parent, tag, attributes, text) {
  const mark = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attributes)) mark.setAttribute(name, value);
  if (text != null) mark.textContent = text;
  parent.append(mark);
  return mark;
}
const whole = v => Math.round(v).toLocaleString('en-US');
const oneDecimal = v => v.toFixed(1);
const percent = v => Math.round(v * 100) + '%';
const finePercent = v => (v * 100).toFixed(1) + '%';
const signed = (v, digits) => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(digits);
// season i of the run: 0 is the start, 4 is one year in
const seasonName = i =>
  i === 0 ? 'Start' : `End of ${SEASONS[(i - 1) % 4]}, year ${Math.ceil(i / 4)}`;

function showTip(event, text) {
  const tip = byId('tip');
  tip.textContent = text;
  tip.hidden = false;
  const box = event.target.getBoundingClientRect(),
    x = event.clientX ?? box.left,
    y = event.clientY ?? box.top;
  tip.style.left = Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, x + 14)) + 'px';
  tip.style.top = Math.max(8, y - tip.offsetHeight - 10) + 'px';
}
const hideTip = () => (byId('tip').hidden = true);
function addTip(mark, text) {
  mark.addEventListener('pointermove', event => showTip(event, text));
  mark.addEventListener('pointerleave', hideTip);
}

// A table. rows[0] is the heading; the first column is text.
function table(rows, textColumns = [0]) {
  const cells = (row, tag) =>
    make(
      'tr',
      '',
      row.map((cell, i) => make(tag, textColumns.includes(i) ? 'text' : '', cell)),
    );
  return make(
    'div',
    'scroll',
    make('table', '', [
      make('thead', '', cells(rows[0], 'th')),
      make(
        'tbody',
        '',
        rows.slice(1).map(row => cells(row, 'td')),
      ),
    ]),
  );
}
// A card: title, what it shows, the chart, and its numbers as a table.
function card(title, about, draw, numbers, width = '') {
  const chart = make('div', 'chart'),
    box = make('section', 'card ' + width, [
      make('h3', '', title),
      make('p', 'about', about),
      chart,
    ]);
  if (numbers)
    box.append(make('details', '', [make('summary', '', 'Show the numbers'), table(numbers)]));
  box.drawChart = () => {
    chart.replaceChildren();
    draw(chart);
  };
  return box;
}
const legend = items =>
  make(
    'div',
    'key',
    items.map(([name, color]) => {
      const swatch = make('i');
      swatch.style.background = color;
      return make('span', '', [swatch, name]);
    }),
  );

// ---------- chart shapes ----------
function roundStep(range, maxSteps) {
  const power = 10 ** Math.floor(Math.log10(range / maxSteps));
  return [1, 2, 5, 10].map(m => m * power).find(step => range / step <= maxSteps);
}
// An empty chart with a frame: value lines across, a scale below.
// x and y turn a value into a position.
function frame(host, { height, xMax, yMax, yText, xTicks, xText, label, left = 38 }) {
  const width = Math.max(200, host.clientWidth),
    right = 10,
    top = 8,
    bottom = 22;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.setAttribute('height', height);
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', label);
  host.append(svg);
  const step = roundStep(yMax, 4),
    yTop = Math.ceil(yMax / step - 1e-9) * step;
  const x = v => left + (v / xMax) * (width - left - right),
    y = v => height - bottom - (v / yTop) * (height - top - bottom);
  for (let v = 0; v <= yTop + 1e-9; v += step) {
    svgMark(svg, 'line', {
      class: v === 0 ? 'axis' : 'gridline',
      x1: left,
      x2: width - right,
      y1: y(v),
      y2: y(v),
    });
    svgMark(svg, 'text', { x: left - 6, y: y(v) + 4, 'text-anchor': 'end' }, yText(v));
  }
  for (const v of xTicks)
    svgMark(svg, 'text', { x: x(v), y: height - 5, 'text-anchor': 'middle' }, xText(v));
  return { svg, x, y, width, left, right, top, bottom, height };
}
const yearTicks = () => {
  const step = YEARS > 6 ? 2 : 1;
  return Array.from({ length: Math.floor(YEARS / step) + 1 }, (_, i) => i * step);
};
const pathThrough = points =>
  'M' + points.map(([px, py]) => px.toFixed(1) + ' ' + py.toFixed(1)).join('L');

// Follows the pointer over a chart over time, one step per season (or year)
function addCursor(plot, count, textAt) {
  const { svg, x, width, left, right, top, bottom, height } = plot;
  const line = svgMark(svg, 'line', { class: 'cursor', y1: top, y2: height - bottom, opacity: 0 });
  const area = svgMark(svg, 'rect', {
    x: left,
    y: top,
    width: width - left - right,
    height: height - top - bottom,
    fill: 'transparent',
  });
  area.addEventListener('pointermove', event => {
    const box = svg.getBoundingClientRect(),
      at = (((event.clientX - box.left) / box.width) * width - left) / (width - left - right),
      i = Math.max(0, Math.min(count - 1, Math.round(at * (count - 1)))),
      px = x((i / (count - 1)) * YEARS);
    line.setAttribute('x1', px);
    line.setAttribute('x2', px);
    line.setAttribute('opacity', 0.6);
    showTip(event, textAt(i));
  });
  area.addEventListener('pointerleave', () => {
    line.setAttribute('opacity', 0);
    hideTip();
  });
}

// The middle map as a line, the middle half and the middle 80% as bands.
// rows: [10%, 25%, 50%, 75%, 90%] per season.
function bandChart(host, rows, yMax, label) {
  const plot = frame(host, {
    height: 200,
    xMax: YEARS,
    yMax,
    yText: whole,
    xTicks: yearTicks(),
    xText: v => (v === 0 ? 'Year 0' : v),
    label,
  });
  const point = (value, i) => [plot.x(i / 4), plot.y(value)];
  for (const [low, high, opacity] of [
    [0, 4, 0.15],
    [1, 3, 0.3],
  ])
    svgMark(plot.svg, 'path', {
      d:
        pathThrough([
          ...rows.map((row, i) => point(row[high], i)),
          ...rows.map((row, i) => point(row[low], i)).reverse(),
        ]) + 'Z',
      fill: BLUE,
      opacity,
    });
  svgMark(plot.svg, 'path', {
    d: pathThrough(rows.map((row, i) => point(row[2], i))),
    fill: 'none',
    stroke: BLUE,
    'stroke-width': 2,
    'stroke-linejoin': 'round',
  });
  addCursor(
    plot,
    rows.length,
    i =>
      `${seasonName(i)}\nMiddle map: ${whole(rows[i][2])}\nMiddle half: ${whole(rows[i][1])} to ${whole(rows[i][3])}\nMiddle 80%: ${whole(rows[i][0])} to ${whole(rows[i][4])}`,
  );
}

// Lines over time, one value per season. series: [name, color, values]
function lineChart(host, series, label) {
  const plot = frame(host, {
    height: 220,
    xMax: YEARS,
    yMax: Math.max(...series.flatMap(([, , values]) => values)),
    yText: percent,
    xTicks: yearTicks(),
    xText: v => (v === 0 ? 'Year 0' : v),
    label,
  });
  for (const [, color, values] of series)
    svgMark(plot.svg, 'path', {
      d: pathThrough(values.map((v, i) => [plot.x(i / 4), plot.y(v || 0)])),
      fill: 'none',
      stroke: color,
      'stroke-width': 2,
      'stroke-linejoin': 'round',
    });
  addCursor(plot, series[0][2].length, i =>
    [
      seasonName(i),
      ...series.map(([name, , values]) => `${name}: ${finePercent(values[i] || 0)}`),
    ].join('\n'),
  );
  host.append(legend(series));
}

function stackedShares(host, years, names, colors, label) {
  const plot = frame(host, {
    height: 240,
    xMax: YEARS,
    yMax: 1,
    yText: percent,
    xTicks: yearTicks(),
    xText: v => (v === 0 ? 'Year 0' : v),
    label,
  });
  const below = years.map(() => 0);
  names.forEach((_, t) => {
    const low = years.map((__, i) => [plot.x(i), plot.y(below[i])]),
      high = years.map((shares, i) => [plot.x(i), plot.y((below[i] += shares[t]))]);
    svgMark(plot.svg, 'path', {
      d: pathThrough([...high, ...low.reverse()]) + 'Z',
      fill: colors[t],
      stroke: 'var(--panel)',
      'stroke-width': 1.5,
    });
  });
  addCursor(plot, years.length, i =>
    [`Year ${i}`, ...names.map((name, t) => `${name}: ${percent(years[i][t])}`).reverse()].join(
      '\n',
    ),
  );
  host.append(legend(names.map((name, t) => [name, colors[t]])));
}

// Bars with a name and one number each. items: [name, value, color, tip],
// or [heading] for a heading between bars.
function bars(host, items, text) {
  const most = Math.max(...items.map(item => item[1] || 0), 1e-9),
    list = make('div', 'bars');
  for (const [name, value, color, tip] of items) {
    if (value == null) {
      list.append(make('div', 'head', name));
      continue;
    }
    const track = make('div'),
      bar = make('i');
    bar.style.width = (100 * value) / most + '%';
    bar.style.background = color || BLUE;
    track.append(bar);
    addTip(track, tip || `${name}: ${text(value)}`);
    list.append(make('span', '', name), track, make('em', '', text(value)));
  }
  host.append(list);
}

const TRAIT_NAMES = {
  esc: 'Aggression',
  cau: 'Caution',
  soc: 'Sociability',
  tame: 'Tameness',
  play: 'Playfulness',
  spd: 'Speed',
  sen: 'Senses',
  learn: 'Learning speed',
  ab: 'Fighting ability',
};
// Change of each trait in percent of its average at the start, so that
// traits on different scales fit on one axis.
function traitRows(traits) {
  return Object.entries(traits).map(([key, { start, end, change }]) => ({
    name: TRAIT_NAMES[key] || key,
    start,
    end,
    mean: (100 * change.mean) / start,
    low: (100 * change.low) / start,
    high: (100 * change.high) / start,
  }));
}
function traitChart(host, rows, label) {
  const width = Math.max(200, host.clientWidth),
    left = 118,
    right = 14,
    rowHeight = 25,
    height = rows.length * rowHeight + 28;
  const most = Math.max(...rows.flatMap(row => [Math.abs(row.low), Math.abs(row.high)])),
    x = v => left + ((v + most) / (2 * most)) * (width - left - right);
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  for (const [name, value] of Object.entries({
    viewBox: `0 0 ${width} ${height}`,
    height,
    role: 'img',
    'aria-label': label,
  }))
    svg.setAttribute(name, value);
  host.append(svg);
  const step = roundStep(2 * most, 5);
  for (let v = -Math.floor(most / step) * step; v <= most; v += step) {
    svgMark(svg, 'line', {
      class: Math.abs(v) < 1e-9 ? 'zero' : 'gridline',
      x1: x(v),
      x2: x(v),
      y1: 0,
      y2: height - 24,
    });
    svgMark(
      svg,
      'text',
      { x: x(v), y: height - 7, 'text-anchor': 'middle' },
      Math.abs(v) < 1e-9 ? '0' : signed(v, 0) + '%',
    );
  }
  rows.forEach((row, i) => {
    const y = i * rowHeight + rowHeight / 2,
      clear = row.low > 0 || row.high < 0,
      color = clear ? BLUE : '#7d8d8c';
    svgMark(svg, 'text', { x: left - 10, y: y + 4, 'text-anchor': 'end' }, row.name);
    svgMark(svg, 'line', {
      x1: x(row.low),
      x2: x(row.high),
      y1: y,
      y2: y,
      stroke: color,
      'stroke-width': 2,
    });
    svgMark(svg, 'circle', {
      cx: x(row.mean),
      cy: y,
      r: 5,
      fill: color,
      stroke: 'var(--panel)',
      'stroke-width': 2,
    });
    addTip(
      svgMark(svg, 'rect', {
        x: left,
        y: y - rowHeight / 2,
        width: width - left - right,
        height: rowHeight,
        fill: 'transparent',
      }),
      `${row.name}\n${signed(row.mean, 1)}% (95% interval ${signed(row.low, 1)}% to ${signed(row.high, 1)}%)\nAverage ${row.start.toFixed(2)} at the start, ${row.end.toFixed(2)} at the end`,
    );
  });
}

// One dot per map and year. points: [cats, food per cat, seed, year]
function foodChart(host, points, label) {
  const plot = frame(host, {
    height: 260,
    xMax: Math.max(...points.map(point => point[0])) * 1.03,
    yMax: Math.max(...points.map(point => point[1])),
    yText: whole,
    xTicks: [],
    xText: whole,
    label,
  });
  const xMost = Math.max(...points.map(point => point[0])),
    step = roundStep(xMost, 6);
  for (let v = 0; v <= xMost; v += step)
    svgMark(
      plot.svg,
      'text',
      { x: plot.x(v), y: plot.height - 5, 'text-anchor': 'middle' },
      whole(v),
    );
  const need = plot.y(30);
  svgMark(plot.svg, 'line', {
    class: 'zero',
    x1: plot.left,
    x2: plot.width - plot.right,
    y1: need,
    y2: need,
  });
  svgMark(
    plot.svg,
    'text',
    { x: plot.width - plot.right, y: need - 5, 'text-anchor': 'end' },
    'A resting adult uses 30',
  );
  for (const [cats, food, seed, year] of points) {
    const at = { cx: plot.x(cats), cy: plot.y(food) };
    svgMark(plot.svg, 'circle', {
      ...at,
      r: 4,
      fill: BLUE,
      opacity: 0.75,
      stroke: 'var(--panel)',
      'stroke-width': 1,
    });
    addTip(
      svgMark(plot.svg, 'circle', { ...at, r: 12, fill: 'transparent' }),
      `Seed ${seed}, year ${year}\n${whole(cats)} cats on average\n${oneDecimal(food)} energy per cat a day`,
    );
  }
  host.append(
    make(
      'p',
      'about',
      'The horizontal axis is the average number of cats on the map over the year. The vertical axis is the energy put out per cat a day.',
    ),
  );
}

// ---------- the parts that always show every landscape ----------
function writeSummary() {
  const all = DATA.lands.All,
    { fates } = all;
  byId('summary').textContent =
    `${all.maps} maps ran for ${YEARS} simulated years each, ${DATA.lands[LANDS[0]].maps} on each of ${LANDS.length} landscapes. ` +
    `Colonies started with about ${whole(fates.start)} cats and ended with a median of ${whole(fates.median)}. ` +
    `${fates.grew} grew by more than a quarter, ${fates.shrank} shrank by more than a quarter, and ${fates.diedOut || 'none'} ran out of cats${fates.diedOut ? ' at some point (strays can move in again)' : ''}.`;
  byId('run').textContent =
    `Every map used the simulator's default settings: caretakers feed the cats, a steady trap-neuter-return program runs, and animal control is on. The maps ran on ${DATA.source.date} with simulator version ${DATA.source.simulator}. This page was made with AI help, and the results are still under review.`;
  byId('tiles').append(
    ...LANDS.map(land =>
      make('div', 'card tile w3', [
        make('span', '', land),
        make('b', '', whole(DATA.lands[land].fates.median)),
        make(
          'span',
          '',
          `cats at the end on the middle map; 8 of 10 maps had ${whole(DATA.lands[land].fates.low)} to ${whole(DATA.lands[land].fates.high)}`,
        ),
      ]),
    ),
  );
}
const MEASURES = [
  ['cats', 'All cats'],
  ['adults', 'Adults'],
  ['kits', 'Kittens'],
  ['mice', 'Mice'],
];
let measure = 'cats';
function drawPopulation() {
  const host = byId('population');
  host.className = 'card w12';
  const buttons = make('div', 'filters', []);
  buttons.style.position = 'static';
  buttons.style.background = 'none';
  buttons.style.margin = '0';
  for (const [key, name] of MEASURES) {
    const button = make('button', '', name);
    button.type = 'button';
    button.setAttribute('aria-pressed', key === measure);
    button.onclick = () => {
      measure = key;
      drawPopulation();
      [...host.querySelectorAll('button')].find(b => b.textContent === name).focus();
    };
    buttons.append(button);
  }
  const charts = make('div', 'small');
  host.replaceChildren(
    make(
      'h3',
      '',
      `${MEASURES.find(([key]) => key === measure)[1]} on the map, at the end of each season`,
    ),
    make(
      'p',
      'about',
      'The line is the middle map (the median). The darker band holds the middle half of the maps, and the lighter band the middle 80%.',
    ),
    buttons,
    charts,
  );
  const most = Math.max(
    ...LANDS.flatMap(land => DATA.lands[land].overTime[measure].map(row => row[4])),
  );
  for (const land of LANDS) {
    const box = make('div', '', make('h4', '', land));
    charts.append(box);
    bandChart(box, DATA.lands[land].overTime[measure], most, `${land}: ${measure} by season`);
  }
  const rows = LANDS.flatMap(land =>
    DATA.lands[land].overTime[measure]
      .map((row, i) => [land, seasonName(i), ...row.map(whole)])
      .filter((_, i) => i % 4 === 0),
  );
  host.append(
    make('details', '', [
      make('summary', '', 'Show the numbers (once a year)'),
      table(
        [['Landscape', 'When', '10% of maps below', '25%', 'Middle map', '75%', '90%'], ...rows],
        [0, 1],
      ),
    ]),
  );
}

// ---------- the parts for the chosen landscape ----------
const COAT_NAMES = {
  black: 'Black or blue',
  tabby: 'Tabby',
  orange: 'Orange or cream',
  tortie: 'Tortie or calico',
  white: 'Any white (in any color)',
};
const KILL_NAMES = { mouse: 'Mice', rat: 'Rats', rabbit: 'Rabbits', bird: 'Birds' };
// Plausible ranges: the same as in the simulator's Reality check tab
// (src/ui/reality-check.js, which says which of them come from a study)
const REALITY = [
  [
    'kittens',
    'Kittens born here that grow up',
    percent,
    [0.1, 0.4],
    'About 25%',
    'Nutter et al. 2004',
  ],
  [
    'litters',
    'Litters per breeding queen per year',
    oneDecimal,
    [1, 2.5],
    'About 1.4',
    'Values used in Miller et al. 2014',
  ],
  [
    'litterSize',
    'Kittens per litter',
    oneDecimal,
    [2.5, 5],
    'About 3.5',
    'Values used in Miller et al. 2014',
  ],
  [
    'ageAtDeath',
    'Average age of adults at death (years)',
    oneDecimal,
    [1.5, 6],
    '3 to 5 on farms',
    'Warner 1985',
  ],
  [
    'felv',
    'Adults with FeLV at the end',
    finePercent,
    [0.01, 0.08],
    '3.1% of all cats tested, 5.6% of feral cats',
    'Burling et al. 2017',
  ],
  [
    'fiv',
    'Adults with FIV at the end',
    finePercent,
    [0.02, 0.13],
    '3.6% of all cats tested, 11.6% of feral cats',
    'Burling et al. 2017',
  ],
  [
    'mammals',
    'Mammals killed per cat per year',
    whole,
    [139, 329],
    '139 to 329',
    'Loss et al. 2013',
  ],
  ['birds', 'Birds killed per cat per year', whole, [23, 46], '23 to 46', 'Loss et al. 2013'],
];
const sortedDown = (entries, value = v => v) => entries.sort((a, b) => value(b[1]) - value(a[1]));

function sections(land) {
  const landData = DATA.lands[land];
  const where = land === 'All' ? 'all landscapes' : land;
  const deaths = sortedDown(Object.entries(landData.adultDeaths), v => v.rate);
  const allDeaths = deaths.reduce((total, [, v]) => total + v.rate, 0),
    deathCount = deaths.reduce((total, [, v]) => total + v.count, 0);
  const kittenTotal = Object.values(landData.kittenFates).reduce((a, b) => a + b, 0),
    kittenRows = sortedDown(Object.entries(landData.kittenFates)).map(([name, n]) => [
      name,
      n / kittenTotal,
      n,
    ]);
  const flowRows = [
    ['In'],
    ...sortedDown(Object.entries(landData.flows.in)).map(([name, n]) => [name, n, BLUE]),
    ['Out'],
    ...sortedDown(Object.entries(landData.flows.out)).map(([name, n]) => [name, n, ORANGE]),
  ];
  const traits = traitRows(landData.traits);
  const interval = (v, format) =>
    v.low == null ? '' : `${format(Math.max(0, v.low))} to ${format(v.high)}`;
  const healthSeries = [
    ['Neutered', TEAL, landData.health.neut],
    ['Toms', VIOLET, landData.health.toms],
    ['Thin', ORANGE, landData.health.thin],
    ['FeLV', '#e24d8b', landData.health.felv],
    ['FIV', BLUE, landData.health.fiv],
  ];
  const allLands = DATA.lands;
  return [
    [
      'How the maps turned out',
      [
        card(
          'Every landscape, at the end',
          'A map grew or shrank if it ended more than 25% above or below its start. 10% of maps ended below the low number, and 10% above the high one.',
          host =>
            host.append(
              table([
                [
                  'Landscape',
                  'Maps',
                  'Low',
                  'Middle map',
                  'High',
                  'Grew',
                  'Shrank',
                  'Ever under 10 cats',
                  'Ever at 0 cats',
                ],
                ...[...LANDS, 'All'].map(name => [
                  name === 'All' ? 'All landscapes' : name,
                  allLands[name].maps,
                  whole(allLands[name].fates.low),
                  whole(allLands[name].fates.median),
                  whole(allLands[name].fates.high),
                  allLands[name].fates.grew,
                  allLands[name].fates.shrank,
                  allLands[name].fates.under10,
                  allLands[name].fates.diedOut,
                ]),
              ]),
            ),
          null,
          'w12',
        ),
      ],
    ],
    [
      'Life and death',
      [
        card(
          'What adults die of',
          `The bars show deaths per 100 adult-years, which is how many of 100 adults living for a year die of each cause. All causes together come to ${oneDecimal(allDeaths)}, from ${whole(deathCount)} deaths in ${whole(landData.adultYears)} adult-years. Adopted, removed, and departed cats are not deaths.`,
          host =>
            bars(
              host,
              deaths.map(([name, v]) => [
                name,
                v.rate,
                BLUE,
                `${name}: ${v.rate.toFixed(2)} per 100 adult-years\n${whole(v.count)} deaths`,
              ]),
              oneDecimal,
            ),
          [
            ['Cause', 'Per 100 adult-years', 'Deaths'],
            ...deaths.map(([name, v]) => [name, v.rate.toFixed(2), whole(v.count)]),
          ],
        ),
        card(
          'What becomes of kittens',
          `The bars show what share of ${whole(kittenTotal)} kittens grew up, died, or left before growing up. Kittens still growing at the end are not counted.`,
          host =>
            bars(
              host,
              kittenRows.map(([name, share, n]) => [
                name === 'Dispersed'
                  ? 'Left the map'
                  : name === 'Removed'
                    ? 'Taken by animal control'
                    : name,
                share,
                name === 'Grew up' ? TEAL : BLUE,
                `${name}: ${finePercent(share)}\n${whole(n)} kittens`,
              ]),
              finePercent,
            ),
          [
            ['What happened', 'Share', 'Kittens'],
            ...kittenRows.map(([name, share, n]) => [name, finePercent(share), whole(n)]),
          ],
        ),
        card(
          'Cats coming and going',
          'The bars show the average number of cats per map per year.',
          host => bars(host, flowRows, oneDecimal),
          [
            ['', 'Cats per map per year'],
            ...Object.entries(landData.flows.in).map(([name, n]) => ['In: ' + name, oneDecimal(n)]),
            ...Object.entries(landData.flows.out).map(([name, n]) => [
              'Out: ' + name,
              oneDecimal(n),
            ]),
          ],
        ),
        card(
          'Health and sex of the adults',
          'The lines show the share of living adults at the end of each season, on all maps together. A thin cat has a body condition under 80%.',
          host => lineChart(host, healthSeries, `Shares of adults over time, ${where}`),
          [
            ['When', ...healthSeries.map(([name]) => name)],
            ...landData.health.neut
              .map((_, i) => [
                seasonName(i),
                ...healthSeries.map(([, , values]) => finePercent(values[i] || 0)),
              ])
              .filter((_, i) => i % 4 === 0),
          ],
        ),
      ],
    ],
    [
      'Personality and looks',
      [
        card(
          'The six types, year by year',
          "The bands show each type's share of all cats. A kitten's type follows from the traits it inherits, so the mix shifts when some lines leave more kittens, and when newcomers arrive.",
          host =>
            stackedShares(
              host,
              landData.types,
              DATA.types,
              TYPE_COLORS,
              `Personality types by year, ${where}`,
            ),
          [
            ['Year', ...DATA.types],
            ...landData.types.map((shares, i) => [i, ...shares.map(percent)]),
          ],
          'w4',
        ),
        card(
          'How average traits change',
          "This is the change in the adults' average from the start to the end, in percent of the start. The dot is the average over maps, and the line is its 95% interval. A gray interval includes zero, so there is no clear change.",
          host => traitChart(host, traits, `Change of average traits, ${where}`),
          [
            ['Trait', 'Start', 'End', 'Change', '95% interval'],
            ...traits.map(t => [
              t.name,
              t.start.toFixed(2),
              t.end.toFixed(2),
              signed(t.mean, 1) + '%',
              `${signed(t.low, 1)}% to ${signed(t.high, 1)}%`,
            ]),
          ],
          'w4',
        ),
        card(
          'Coat colors',
          'The bars show the share of all cats at the start and at the end. Coat color does not affect survival here, so changes come from chance and newcomers.',
          host => {
            const items = Object.entries(COAT_NAMES).flatMap(([key, name]) => [
              [name],
              ['Start', landData.coats.start[key], '#7d8d8c'],
              [`Year ${YEARS}`, landData.coats.end[key], BLUE],
            ]);
            bars(host, items, percent);
          },
          [
            ['Coat', 'Start', 'End'],
            ...Object.entries(COAT_NAMES).map(([key, name]) => [
              name,
              percent(landData.coats.start[key]),
              percent(landData.coats.end[key]),
            ]),
          ],
          'w4',
        ),
      ],
    ],
    [
      'Food and prey',
      [
        card(
          'Food put out, by colony size',
          'Caretakers put out more in all for more cats, but less per cat. One dot is one map in one year.',
          host =>
            foodChart(
              host,
              landData.food,
              `Food put out per cat against cats on the map, ${where}`,
            ),
          [
            ['Cats, average over the year', 'Energy per cat a day', 'Seed', 'Year'],
            ...[...landData.food]
              .sort((a, b) => a[0] - b[0])
              .map(([cats, food, seed, year]) => [oneDecimal(cats), oneDecimal(food), seed, year]),
          ],
          'w4',
        ),
        card(
          'Animals killed per cat per year',
          'The bars show averages over maps. One day in the sim is one real day of behavior, so this is the number per adult per day times 365.',
          host =>
            bars(
              host,
              Object.entries(landData.kills).map(([key, v]) => [
                KILL_NAMES[key],
                v.mean,
                BLUE,
                `${KILL_NAMES[key]}: ${oneDecimal(v.mean)}\n95% interval ${interval(v, oneDecimal)}`,
              ]),
              v => (v < 10 ? oneDecimal(v) : whole(v)),
            ),
          [
            ['Prey', 'Per cat per year', '95% interval'],
            ...Object.entries(landData.kills).map(([key, v]) => [
              KILL_NAMES[key],
              oneDecimal(v.mean),
              interval(v, oneDecimal),
            ]),
          ],
          'w4',
        ),
        card(
          'Food the cats do not get',
          'The bars show how much of the food put out in bowls is taken by something else. Nearly all of the rest is eaten by cats.',
          host => bars(host, sortedDown(Object.entries(landData.foodLost)), finePercent),
          [
            ['Taken by', 'Share of food put out'],
            ...Object.entries(landData.foodLost).map(([name, share]) => [name, finePercent(share)]),
          ],
          'w4',
        ),
      ],
    ],
    [
      'Against real colonies',
      [
        card(
          'Reality check',
          '✓ means the average is within the plausible range; ! means it is outside. Only the two kill ranges come from a study; the other limits are our own judgment, wider than what was measured, so compare with the measured column too. Birds, mammals, and litters were tuned toward their figures, so ✓ there is not independent evidence. The range in parentheses is the 95% interval over maps.',
          host =>
            host.append(
              table(
                [
                  ['Measure', 'In the sim', 'Plausible range', 'Measured in real cats', 'Source'],
                  ...REALITY.map(([key, name, format, range, measured, source]) => {
                    const v = landData.reality[key];
                    if (v.mean == null) return [name, 'Not enough data', '', measured, source];
                    const inside = v.mean >= range[0] && v.mean <= range[1];
                    return [
                      name,
                      make(
                        'span',
                        inside ? 'in' : 'out',
                        `${format(v.mean)} (${interval(v, format)})`,
                      ),
                      `${format(range[0])} to ${format(range[1])}`,
                      measured,
                      source,
                    ];
                  }),
                ],
                [0, 3, 4],
              ),
            ),
          null,
          'w12',
        ),
      ],
    ],
  ];
}
function drawSections() {
  const open = new Set(
    [...byId('sections').querySelectorAll('details[open]')].map(
      el => el.parentElement.querySelector('h3').textContent,
    ),
  );
  const cards = [];
  byId('sections').replaceChildren(
    ...sections(chosenLand).flatMap(([title, list]) => {
      cards.push(...list);
      return [make('h2', '', title), make('div', 'grid', list)];
    }),
  );
  for (const box of cards) {
    box.drawChart();
    if (open.has(box.querySelector('h3').textContent)) box.querySelector('details').open = true;
  }
}
function drawFilters() {
  byId('lands').replaceChildren(
    ...['All', ...LANDS].map(land => {
      const button = make('button', '', land === 'All' ? 'All landscapes' : land);
      button.type = 'button';
      button.setAttribute('aria-pressed', land === chosenLand);
      button.onclick = () => {
        chosenLand = land;
        for (const other of byId('lands').children)
          other.setAttribute('aria-pressed', other === button);
        drawSections();
      };
      return button;
    }),
  );
}
function writeNotes() {
  byId('notes').append(
    make('h2', '', 'How to read this'),
    make(
      'p',
      '',
      `A simulated year is 40 days, 10 per season. Maps are numbered by seed, and the same seed, landscape, and version always give the same map. Cats away at the clinic to be neutered are left out of a day's count. With ${DATA.lands[LANDS[0]].maps} maps per landscape, the averages for one landscape are rough; the 95% intervals say how rough. They show how much maps differ, not whether the simulator is right.`,
    ),
    make(
      'p',
      '',
      'Rates over all maps count every cat equally, so big colonies weigh more. Averages over maps count every map equally.',
    ),
    make('p', '', `The raw data is in ${DATA.source.batch} in the project's repository.`),
  );
}

writeSummary();
drawPopulation();
drawFilters();
drawSections();
writeNotes();
let resizeTimer = 0,
  lastWidth = innerWidth;
addEventListener('resize', () => {
  if (innerWidth === lastWidth) return; // a phone's address bar changes only the height
  lastWidth = innerWidth;
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    drawPopulation();
    drawSections();
  }, 150);
});
