//# The labels on the map, the full list of counts, and the cards for cats
//# and caretakers (ui()). The charts are in dashboard.js.
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

import { TY, DAY, P, $ } from '../sim/constants.js';
import { S } from '../sim/shared-state.js';
import { LAND_KIND_NAMES } from '../sim/map/terrain.js';
import { LY, K } from '../sim/map/tiles.js';
import { WEATHER_NAMES, climName, SEAS, seas, night, dayNumber } from '../sim/weather.js';
import { catName, hasPlotArmor } from '../sim/cats.js';
import { WEAN_A, ADULT } from '../sim/disease-and-life-cycle.js';
import { myTrust } from '../sim/trust.js';
import { bowlsInUse } from '../sim/caretaker-lives.js';
import { ovMode, familyShownT, setLastRows } from '../sim/overlays-and-records.js';
import { INFO, showInfo } from './inspect.js';
import { drawRealityCheck } from './reality-check.js';
import { catView, portraitHtml } from './cat-looks.js';
import { memoCard, fateText, renderFam, drawLines } from './family.js';
import { ovInfo } from './overlay-controls.js';

// Sizes a canvas to its box on the page, at up to twice the pixels on a
// sharp screen, and returns [drawing context, width, height] in page pixels.
export function chartContext(canvas) {
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  const width = canvas.clientWidth,
    height = canvas.clientHeight;
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  return [ctx, width, height];
}
// What a cat is doing, in words, by its target's kind (c.tgt.k) ...
export const ACTIVITY_TEXT = {
    rest: 'Resting, awake',
    weak: 'Too weak to roam; lying still to save energy',
    play: 'Playing',
    nurse: 'Going back to nurse the kittens',
    follow: 'Following mom',
    defend: 'Defending the kittens',
    carry: 'Carrying prey back for the kittens',
    hide: 'On edge, keeping out of sight',
    shelter: 'Sheltering from the rain',
    bed: 'Heading off to sleep',
    breakfast: 'Waiting for the caretaker',
    patrol: 'Checking a favorite hunting spot',
    stn: 'At or heading to a feeding station',
    prey: 'Hunting',
    home: 'Full, resting near home',
    wander: 'Wandering its range',
    explore: 'Exploring for food or water',
    drink: 'Going for a drink',
    shade: 'Heading for shade',
    perch: 'Up on a perch, watching',
    leave: 'Leaving the area',
    court: 'Courting a queen',
    den: 'Carrying a kitten to a new nest',
    fetch: 'Fetching a kitten to move it',
    trap: 'Sniffing at a trap',
  },
  // ... or by what it is keeping away from or waiting on (c.fl), which wins
  FLEE_TEXT = {
    sleep: 'Asleep',
    hum: 'Keeping away from a person',
    care: 'Getting hand-fed',
    coy: 'Running from a coyote',
    wild: 'Keeping away from a wild animal',
    walk: 'Taking food from a passer-by',
    road: 'Waiting to cross the road',
  };
// How many places of each kind a cat knows (c.kn), in words: bowls, scrap
// piles, and water spots, which are drips and saucers (they have a kind) and
// stream or pond edges (stored as [x, y]).
export function placesKnownText(cat) {
  let bowls = 0,
    scraps = 0,
    water = 0;
  for (const place of cat.kn.keys())
    if (Array.isArray(place) || place.kind) water++;
    else if (place.dump) scraps++;
    else bowls++;
  const counted = (n, name) => n + ' ' + name + (n === 1 ? '' : 's');
  return [counted(bowls, 'bowl'), counted(scraps, 'scrap spot'), counted(water, 'water spot')].join(
    ' · ',
  );
}
// Updates everything around the map that is text: the reality check, the
// collar-color key with counts, the header (day, cats, day or night,
// weather, map), the Numbers list (also kept for the stats CSV), the
// followed cats' cards and the caretakers' cards. The family tree and
// female lines are redrawn every 300 ticks (half a day). Called about 4
// times a second while the sim runs.
export function ui() {
  drawRealityCheck();
  const countByType = TY.map(() => 0);
  for (const c of S.cats) countByType[c.t]++;
  $('legend').hidden = !catView.collars;
  $('legend').innerHTML =
    '<span style="color:var(--mute)">Collar color = personality:</span>' +
    TY.map(
      (t, i) => `<span><i style="background:${t.col}"></i>${t.k} ${countByType[i]}</span>`,
    ).join('');
  {
    const daysPerYear = 4 * P.slen,
      daysDone = dayNumber() - 1;
    $('hDay').textContent =
      'Year ' +
      (Math.floor(daysDone / daysPerYear) + 1) +
      ' · Day ' +
      ((daysDone % daysPerYear) + 1) +
      (seas() >= 0 ? ' · ' + SEAS[seas()] : '');
  }
  $('hPop').textContent = S.cats.length + ' cats';
  $('hTime').textContent = night() ? 'Night' : 'Day';
  $('hWx').textContent = P.wx
    ? (S.snowing ? 'Snow' : WEATHER_NAMES[S.wxs]) + (S.flood ? ' · flooding' : '')
    : 'No weather';
  $('hMap').textContent =
    (K === 1 ? '1 colony' : K * K + ' colonies') +
    (P.rmap
      ? ' · map ' + P.seed + (K === 1 ? ' · ' + LAND_KIND_NAMES[LY[0].kind] : '')
      : ' · classic map') +
    ' · ' +
    climName();
  // The Numbers list: [label, value] rows, run totals unless the label says
  // "now". Most counters are in S (reset.js); "|| 0" covers counters a run
  // has not started yet.
  const escalatorsPerContest = S.contests ? (S.hawkSum / S.contests).toFixed(2) : '–';
  const rows = [
    ['Contests', S.contests],
    ['Fights', S.fights],
    ['Escalators per contest', escalatorsPerContest],
    ['Alliance stands won / lost', S.coalWin + ' / ' + S.coalLoss],
    ['Births', P.gens ? S.births : 'off'],
    ['Mice alive', S.mice ?? 0],
    ['Mice eaten by cats', S.eaten],
    ['Mice that dodged a pounce', S.dodges],
    ['Mouse wariness (average)', S.mfear == null ? '–' : Math.round(S.mfear * 100) + '%'],
    ['Mice killed on the road', S.mouseRoadkill || 0],
    ['Mice that left / came in across the edge', (S.mOut || 0) + ' / ' + (S.mIn || 0)],
    ['Hungry cats that gave up and left', S.emig || 0],
    [
      'Cats overweight (over 110% reserves) / thin (under 60%)',
      Math.round((100 * S.cats.filter(c => c.bc > 1.1).length) / Math.max(1, S.cats.length)) +
        '% / ' +
        Math.round((100 * S.cats.filter(c => c.bc < 0.6).length) / Math.max(1, S.cats.length)) +
        '%',
    ],
    [
      'Prey killed by cats: mice / rats / rabbits / birds',
      S.kills.mouse + ' / ' + S.kills.rat + ' / ' + S.kills.rabbit + ' / ' + S.kills.bird,
    ],
    [
      'Rabbits about now / taken by foxes / coyotes / owls and hawks',
      (S.rabbits || 0) +
        ' / ' +
        (S.rabbitCount.fox + S.rabbitCount.foxGrown) +
        ' / ' +
        (S.rabbitCount.coyote + S.rabbitCount.coyoteGrown) +
        ' / ' +
        S.rabbitCount.raptor,
    ],
    [
      'Rats about now / kittens killed by rats / cats bitten by rats',
      (S.rats || 0) + ' / ' + (S.ratKits || 0) + ' / ' + (S.ratBites || 0),
    ],
    ['Cat food eaten by rats', Math.round(S.ratAte || 0)],
    [
      'Heatwaves so far / drinks taken / cats thirsty now',
      (S.heatwaves || 0) +
        ' / ' +
        (S.drinks || 0) +
        ' / ' +
        S.cats.filter(c => c.hyd != null && c.hyd < 0.2).length,
    ],
    [
      'Caretakers: days away / moved away / stopped / handed over at once / newcomers to an empty house',
      (S.crAway || 0) +
        ' / ' +
        (S.crMoved || 0) +
        ' / ' +
        (S.crStopped || 0) +
        ' / ' +
        (S.crTook || 0) +
        ' / ' +
        (S.crNew || 0),
    ],
    [
      'Caretaker gaps covered: friend fed / extra food left / neighbor stepped in · cats that left hungry',
      (S.crSub || 0) +
        ' / ' +
        (S.crExtra || 0) +
        ' / ' +
        (S.nbFeeds || 0) +
        ' · ' +
        (S.famLeft || 0),
    ],
    [
      'Dead cats left / eaten by scavengers / collected by people / buried / decayed',
      (S.bodyN || 0) +
        ' / ' +
        (S.bodyEaten || 0) +
        ' / ' +
        (S.bodyColl || 0) +
        ' / ' +
        (S.bodyBuried || 0) +
        ' / ' +
        (S.bodyRot || 0),
    ],
    ['Climate', climName()],
    [
      'Pushed around: cats that moved to the edge of the colony / young cats that left because of it',
      (S.pushMoves || 0) + ' / ' + (S.pushLeft || 0),
    ],
    [
      'Finding their way: bowls and scraps found by cats new to them / trips out exploring / trips routed around water',
      (S.finds || 0) + ' / ' + (S.explores || 0) + ' / ' + (S.routed || 0),
    ],
    [
      'Caretaker bonds: cats that trust their caretaker now / picked up for neutering / vet trips / found homes',
      (S.carers ? S.cats.filter(c => myTrust(c) >= 0.5).length : 0) +
        ' / ' +
        (S.handTNR || 0) +
        ' / ' +
        (S.vetTrips || 0) +
        ' / ' +
        (S.rehomed || 0),
    ],
    ['Shy cats drinking by day / by night', (S.shyDrinkD || 0) + ' / ' + (S.shyDrinkN || 0)],
    [
      'Catnaps / cats short of sleep now (owing more than 6 hours)',
      (S.catnaps || 0) + ' / ' + S.cats.filter(c => c.sd > 0.25).length,
    ],
    [
      'Up high: cats on a perch now / climbs / waited on a perch for a bowl to clear / chases stopped by a fence',
      S.cats.filter(c => c.perchOn).length +
        ' / ' +
        (S.perchUps || 0) +
        ' / ' +
        (S.perchWaits || 0) +
        ' / ' +
        (S.wallSaves || 0),
    ],
    ['Kills left by full cats / eaten by scavengers', (S.leftN || 0) + ' / ' + (S.leftEaten || 0)],
    [
      'Prey other than rabbits taken by foxes / coyotes / owls and hawks',
      (S.foxMice || 0) +
        ' / ' +
        (S.coyMice || 0) +
        ' / ' +
        ((S.raptorMice || 0) + (S.raptorBirds || 0)),
    ],
    ['Coyotes in the area', S.coyN],
    ['Mice eaten by coyotes', S.coyMice],
    ['Escapes up a tree or into a shed', S.refuges],
    ['Season', seas() >= 0 ? SEAS[seas()] + (S.harvested ? ' (field harvested)' : '') : 'off'],
    [
      'Weather now',
      P.wx
        ? (S.snowing ? 'Snow' : WEATHER_NAMES[S.wxs]) +
          (S.flood ? ', flooding' : '') +
          (S.snow > 0.05 ? ', snow on the ground' : '')
        : 'off',
    ],
    ['Mice lost to the harvest', S.harvestKills],
    ['Rainy days so far', S.rainDays],
    ['Mice drowned', S.drowned],
    ['Bowl food spoiled by rain', Math.round(S.spoiled)],
    [
      'Cats asleep right now (curled / loaf / sprawled)',
      (() => {
        const sleepers = S.cats.filter(c => c.sleep),
          inPose = pose => sleepers.filter(c => (c.pose || 'curl') === pose).length;
        return (
          sleepers.length +
          ' (' +
          inPose('curl') +
          ' / ' +
          inPose('loaf') +
          ' / ' +
          inPose('sprawl') +
          ')'
        );
      })(),
    ],
    ['Cats playing right now', S.cats.filter(c => c.tgt && c.tgt.k === 'play').length],
    ['Play tags so far', S.plays || 0],
    [
      'Cats grooming now (themselves / each other)',
      (() => {
        const awake = S.cats.filter(c => c.gr > 0 && !c.sleep);
        return awake.filter(c => !c.grO).length + ' / ' + awake.filter(c => c.grO).length;
      })(),
    ],
    ['Grooming sessions (self / mutual)', (S.selfGr || 0) + ' / ' + (S.alloGr || 0)],
    [
      'Cats starving right now (living off reserves)',
      S.cats.filter(c => c.bc < 1 && c.E < 5).length,
    ],
    ['Starvation episodes / recoveries', (S.starveEp || 0) + ' / ' + (S.recovered || 0)],
    ['Kittens tamed by early handling', S.socialized || 0],
    [
      'Mothers: intruders driven off / hurt doing it / nests moved (after trouble) / turns on guard at a shared den',
      (S.momDefends || 0) +
        ' / ' +
        (S.momHurt || 0) +
        ' / ' +
        (S.nestMoves || 0) +
        ' (' +
        (S.nestMovesT || 0) +
        ') / ' +
        (S.denGuards || 0),
    ],
    [
      'Queens in heat / pregnant now',
      S.cats.filter(c => c.estrus > 0).length + ' / ' + S.cats.filter(c => c.preg > 0).length,
    ],
    ['Tom fights over queens', S.tomFights || 0],
    ['Kittens killed by toms', S.deaths['Killed by a tom']],
    ['Milk shared in communal nests', Math.round(S.communal || 0)],
    [
      'Young toms who moved patch / left the area / arrived from elsewhere',
      (S.moved || 0) + ' / ' + (S.dispersed || 0) + ' / ' + (S.tomsIn || 0),
    ],
    [
      'Raccoons / opossums / skunks out now',
      ['raccoon', 'opossum', 'skunk'].map(k => S.wild.filter(a => a.kind === k).length).join(' / '),
    ],
    ['Food eaten by bowl raiders', Math.round(S.raided || 0)],
    ['Cats sprayed by skunks', S.sprayed || 0],
    ['Caretakers taking bowls in at dusk', S.carers ? S.carers.filter(c => c.pickup).length : 0],
    [
      'Foxes / dogs about now',
      S.wild.filter(a => a.kind === 'fox').length +
        ' / ' +
        S.wild.filter(a => a.kind === 'dog').length,
    ],
    [
      'Street dogs: wandered in / moved on / collected by the city',
      (S.dogsIn || 0) + ' / ' + (S.dogsLeft || 0) + ' / ' + (S.dogRound || 0),
    ],
    [
      'Kittens taken by hawks and owls / foxes',
      S.deaths['Taken by a hawk or owl'] + ' / ' + S.deaths['Taken by a fox'],
    ],
    [
      'Killed by dogs / raccoons',
      S.deaths['Killed by a dog'] + ' / ' + S.deaths['Killed by a raccoon'],
    ],
    [
      'Cat flu now (cases so far)',
      S.cats.filter(c => c.uri > 0).length + ' (' + (S.uriCases || 0) + ')',
    ],
    [
      'FeLV+ / FIV+ now',
      (() => {
        const catCount = S.cats.length || 1;
        return (
          Math.round((100 * S.cats.filter(c => c.felv).length) / catCount) +
          '% / ' +
          Math.round((100 * S.cats.filter(c => c.fiv).length) / catCount) +
          '%'
        );
      })(),
    ],
    ['Vaccinated (through TNR)', S.cats.filter(c => c.vacc).length],
    [
      'Wounded now (abscesses)',
      S.cats.filter(c => c.wound > 0.15).length + ' (' + S.cats.filter(c => c.abscess).length + ')',
    ],
    ['Survived being hit by a car', S.carInjured || 0],
    ['Elderly cats', S.cats.filter(c => c.old > 0).length],
    [
      'Toms / queens',
      S.cats.filter(c => !c.fem && c.age >= ADULT).length +
        ' / ' +
        S.cats.filter(c => c.fem && c.age >= ADULT).length,
    ],
    ['Litters born', S.litters || 0],
    [
      'Kittens in nests / weaning now',
      S.cats.filter(c => c.nest).length +
        ' / ' +
        S.cats.filter(c => !c.nest && c.mom && c.age < WEAN_A).length,
    ],
    ['Nursing visits', S.nursings || 0],
    ['Mice carried back to kittens', S.carried || 0],
    ['Orphans fostered / lost in the nest', (S.fostered || 0) + ' / ' + (S.orphLost || 0)],
    ['Flopped down after playing', S.flops || 0],
    [
      'Hunting skill, adults / kittens',
      (() => {
        const adults = S.cats.filter(c => c.age >= ADULT),
          kittens = S.cats.filter(c => c.age < ADULT),
          averageSkill = group =>
            group.length
              ? Math.round((100 * group.reduce((x, c) => x + c.sk, 0)) / group.length) + '%'
              : '–';
        return averageSkill(adults) + ' / ' + averageSkill(kittens);
      })(),
    ],
    ['Biggest sleeping pile', (S.maxPile || 0) + 1],
    ['Stuck walkers lifted out', S.rescues || 0],
    ['Road crossings', S.cross],
    ['Near misses with cars', S.near],
    ['Birds that flew off', S.birdsGone],
    ['Hand-fed treats', S.treats],
    ['Snacks from passers-by (old city)', S.passFed || 0],
    ['Neutered (TNR)', S.neutered.reduce((a, b) => a + b, 0)],
    ['Adults neutered now', Math.round(100 * S.cov) + '%'],
    ['TNR traps set / cats caught', S.trapsSet + ' / ' + S.trapCaught],
    ['Kittens adopted out through TNR', S.kitAdopted],
    [
      'Neighbor complaints: dead cats / noise / mess / too many cats',
      (S.cmpBody || 0) +
        ' / ' +
        (S.cmpNoise || 0) +
        ' / ' +
        (S.cmpMess || 0) +
        ' / ' +
        (S.cmpCrowd || 0),
    ],
    ['Complaints talked down / bowls moved', (S.talked || 0) + ' / ' + (S.bowlsMoved || 0)],
    [
      'Animal control visits / removed / ear-tipped let go / neutered and returned / kittens to adoption',
      S.acVisits +
        ' / ' +
        S.acRemoved +
        ' / ' +
        S.acReleased +
        ' / ' +
        (S.acRTF || 0) +
        ' / ' +
        (S.acKits || 0),
    ],
    ['Abandoned pets dumped / still here', S.petsIn + ' / ' + S.cats.filter(c => c.pet).length],
    ['Arrived from outside', S.arrived.reduce((a, b) => a + b, 0)],
    ['Adopted', S.adopted.reduce((a, b) => a + b, 0)],
    ['Died as kittens', S.kdead],
    ...Object.entries(S.deaths).map(([k, v]) => ['Deaths: ' + k.toLowerCase(), v]),
  ];
  if (INFO) showInfo();
  if (S.tick - familyShownT >= 300 || familyShownT > S.tick) {
    renderFam();
    drawLines();
    if (ovMode === 'death') ovInfo();
  }
  setLastRows(rows);
  if (!$('numbers').hidden)
    $('ledger').innerHTML = rows.map(([k, v]) => `<span>${k}</span><span>${v}</span>`).join('');
  // Cards for the followed cats (S.mcs), from each one's story (c.mc: name,
  // tallies in st, diary in log, how it ended in end), then the end card of
  // a followed cat that has died, if any (memoCard, family.js).
  const ranked = [...S.cats].sort((a, b) => b.dom - a.dom);
  $('cards').innerHTML = S.mcs.length
    ? S.mcs
        .map(c => {
          const story = c.mc,
            stat = k => story.st[k] || 0;
          const status = story.end
            ? fateText(story.end.why) + ' on day ' + story.end.d
            : 'Rank ' +
              (ranked.indexOf(c) + 1) +
              ' of ' +
              S.cats.length +
              (c.neut ? ' · neutered' : '') +
              ' · ' +
              ((c.age / DAY) | 0) +
              ' days old';
          return `<div class="card" data-cid="${c.id}"><header>${portraitHtml(c, c, story.name)}<div><h3>${story.name}${c.nick && !story.name.includes(c.nick) ? ' “' + c.nick + '”' : ''}</h3><div class="subtitle">${TY[c.t].k} · ${c.coat ? c.coat.name : ''} ${c.fem ? 'queen' : 'tom'}</div></div></header>
      <div class="status">${status}${hasPlotArmor(c) ? ' · plot armor' : ''} · <button class="link-button" data-fam="${c.id}">Family tree</button></div>${story.end ? '' : `<div class="subtitle">${c.sleep ? (c.pile ? 'Asleep in a pile of ' + (c.pile + 1) : 'Asleep') : FLEE_TEXT[c.fl] || ACTIVITY_TEXT[c.tgt && c.tgt.k] || 'Settling in'}</div><div class="energy-bar"><b style="width:${Math.max(0, c.E) | 0}%"></b></div>`}
      <div class="facts"><span>Fights won / lost</span><span>${stat('won')} / ${stat('lost')}</span><span>Meals taken / given up</span><span>${stat('took')} / ${stat('backed')}</span><span>Meals shared</span><span>${stat('shared')}</span><span>Alliance stands won / lost</span><span>${stat('allyWin')} / ${stat('allyLoss')}</span><span>Health</span><span>${[c.uri > 0 ? 'cat flu' : '', c.felv ? 'FeLV+' : '', c.fiv ? 'FIV+' : '', c.vacc ? 'vaccinated' : '', c.wound > 0.15 ? (c.abscess ? 'abscess' : 'wounded') : '', c.old > 0 ? 'elderly' : '', c.estrus > 0 ? 'in heat' : '', c.preg > 0 ? 'pregnant' : ''].filter(Boolean).join(', ') || 'healthy'}</span><span>Body condition</span><span>${Math.round((c.bc ?? 1) * 100)}${c.starving && c.E < 20 ? ' (starving)' : (c.bc ?? 1) < 0.6 ? ' (underweight)' : (c.bc ?? 1) > 1.1 ? ' (well padded)' : ''}</span><span>Tameness / aggression / caution</span><span>${Math.round(c.tr.tame * 100)} / ${Math.round(c.tr.esc * 100)} / ${Math.round(c.tr.cau * 100)}</span>${c.momName ? `<span>Parents</span><span>${c.momName} × ${c.dadName}</span>` : ''}<span>Hunting skill</span><span>${Math.round(c.sk * 100)}%</span><span>Mice caught / got away</span><span>${stat('caught')} / ${stat('missed')}</span><span>Play sessions</span><span>${stat('plays')}</span><span>Places known</span><span>${placesKnownText(c)}</span><span>Road fear</span><span>${Math.round((c.rf || 0) * 100)}%</span><span>Naps</span><span>${stat('naps')}</span><span>Groomed others / was groomed</span><span>${stat('groomed')} / ${c.mc.st.groomedBy || 0}</span><span>Treats</span><span>${stat('treats')}</span>${P.gens ? `<span>Kittens</span><span>${stat('kits')}</span>` : ''}</div>
      <ol>${story.log.map(entry => `<li><span>Day ${entry.d}</span>${entry.text}</li>`).join('')}</ol></div>`;
        })
        .join('') + memoCard()
    : memoCard() ||
      '<p class="note">Turn on "Include Noki & Meko" and restart, or select a cat on the map and press Track.</p>';
  {
    // Caretaker cards, at most 4: manner from their traits (generosity,
    // reliability, punctuality, patience, favoritism), the types they like
    // most and least (cr.taste, one weight per type), and up to 4 favorite
    // cats (affection over 0.15) from their memory of cats (cr.mem).
    const shownCarers = (S.carers || []).slice(0, 4);
    $('carenote').textContent = P.care
      ? (S.carers.length > 4 ? 'Showing 4 of ' + S.carers.length + '. ' : '') +
        'Each caretaker lives in the house, fills the bowls on rounds, hand-feeds, and gets to know individual cats.'
      : 'Caretakers are switched off, so nobody hand-feeds the cats.';
    $('carers').innerHTML = P.care
      ? shownCarers
          .map(cr => {
            const favorites = [...cr.mem.entries()]
              .filter(([, memory]) => memory.aff > 0.15)
              .sort((a, b) => b[1].aff - a[1].aff)
              .slice(0, 4);
            const manner = [
              cr.gen > 1.1 ? 'Generous' : cr.gen < 0.9 ? 'Thrifty' : 'Steady with food',
              cr.rel > 0.93
                ? 'never misses a day'
                : cr.rel > 0.85
                  ? 'rarely misses a day'
                  : 'sometimes skips',
              cr.punct > 0.6 ? 'punctual' : 'keeps loose hours',
              cr.pat > 22 ? 'patient at the bowls' : cr.pat < 15 ? 'brisk' : '',
              cr.fav > 0.66
                ? 'plays favorites'
                : cr.fav < 0.33
                  ? 'treats cats evenly'
                  : 'has soft spots',
            ]
              .filter(Boolean)
              .join(', ');
            const tastesRanked = cr.taste.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]),
              status = cr.vacant
                ? 'Gone: ' + cr.why.toLowerCase()
                : cr.away >= dayNumber()
                  ? 'Away'
                  : cr.inside
                    ? cr.went
                      ? 'Home, rounds done'
                      : 'Home'
                    : 'On rounds';
            return `<div class="card"><header><i style="background:#2f9e6e"></i><div><h3>${cr.name}</h3><div class="subtitle">Caretaker, patch ${cr.ti + 1} · ${status}</div></div></header>
       <div class="status">${manner}. Has a soft spot for ${TY[tastesRanked[0][1]].k.toLowerCase()}s, less taken with ${TY[tastesRanked[5][1]].k.toLowerCase()}s.</div>
       <div class="facts"><span>Age</span><span>${Math.floor(cr.yrs ?? cr.age0)}</span><span>Rounds done / skipped</span><span>${cr.rounds} / ${cr.missed}</span><span>Treats given</span><span>${cr.fed}</span><span>Cats known</span><span>${cr.mem.size}</span><span>Food for colony size</span><span>${(cr.foodScale ?? 1).toFixed(2)}× normal</span><span>Bowls out</span><span>${bowlsInUse(cr.ti)}</span><span>Usual start</span><span>${(() => {
         // cr.start is the time of day as a fraction of a day from 6 am
         // (0.04 to 0.12: about 7 to 9 am), rounded to 5 minutes
         const minutes = Math.round((((6 + cr.start * 24) % 24) * 60) / 5) * 5;
         return Math.floor(minutes / 60) + ':' + String(minutes % 60).padStart(2, '0') + ' am';
       })()}</span></div>
       ${favorites.length ? '<div class="subtitle" style="margin-bottom:4px">Favorites</div><ol>' + favorites.map(([id, memory]) => `<li><span>${'♥'.repeat(1 + Math.floor(memory.aff * 3))}</span>${memory.name ? '“' + memory.name + '”, ' : ''}${TY[memory.t].k.toLowerCase()} #${id}</li>`).join('') + '</ol>' : ''}
       ${cr.log.length ? '<ol style="margin-top:8px">' + cr.log.map(entry => `<li><span>Day ${entry.d}</span>${entry.text}</li>`).join('') + '</ol>' : ''}</div>`;
          })
          .join('')
      : '';
  }
}
