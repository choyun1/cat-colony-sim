//# The labels on the map, the full list of counts and the cards for cats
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
import { ovMode, familyShownT, setLastRows } from '../sim/overlays-and-records.js';
import { INFO, showInfo } from './inspect.js';
import { drawRealityCheck } from './reality-check.js';
import { memoCard, renderFam, drawLines } from './family.js';
import { ovInfo } from './overlay-controls.js';

export function chartContext(cv) {
  const r = Math.min(2, window.devicePixelRatio || 1);
  const w = cv.clientWidth,
    h = cv.clientHeight;
  cv.width = w * r;
  cv.height = h * r;
  const g = cv.getContext('2d');
  g.setTransform(r, 0, 0, r, 0, 0);
  return [g, w, h];
}
export const ACTIVITY_TEXT = {
    rest: 'Too weak to roam; lying still to save energy',
    play: 'Playing',
    nurse: 'Going back to nurse the kittens',
    follow: 'Following mom',
    carry: 'Carrying a mouse back for the kittens',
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
  FLEE_TEXT = {
    sleep: 'Asleep',
    hum: 'Keeping away from a person',
    care: 'Getting hand-fed',
    coy: 'Running from a coyote',
    road: 'Waiting to cross the road',
  };
export function ui() {
  drawRealityCheck();
  const n = TY.map(() => 0);
  for (const c of S.cats) n[c.t]++;
  $('legend').innerHTML =
    '<span style="color:var(--mute)">Collar color = personality:</span>' +
    TY.map((t, i) => `<span><i style="background:${t.col}"></i>${t.k} ${n[i]}</span>`).join('');
  {
    const yl = 4 * P.slen,
      d = dayNumber() - 1;
    $('hDay').textContent =
      'Year ' +
      (Math.floor(d / yl) + 1) +
      ' · Day ' +
      ((d % yl) + 1) +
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
  const hp = S.contests ? (S.hawkSum / S.contests).toFixed(2) : '–';
  const rows = [
    ['Contests', S.contests],
    ['Fights', S.fights],
    ['Escalators per contest', hp],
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
      'Caretakers: days away / moved away / stopped / newcomers',
      (S.crAway || 0) +
        ' / ' +
        (S.crMoved || 0) +
        ' / ' +
        (S.crStopped || 0) +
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
        const z = S.cats.filter(c => c.sleep),
          n = k => z.filter(c => (c.pose || 'curl') === k).length;
        return z.length + ' (' + n('curl') + ' / ' + n('loaf') + ' / ' + n('sprawl') + ')';
      })(),
    ],
    ['Cats playing right now', S.cats.filter(c => c.tgt && c.tgt.k === 'play').length],
    ['Play tags so far', S.plays || 0],
    [
      'Cats grooming now (themselves / each other)',
      (() => {
        const z = S.cats.filter(c => c.gr > 0 && !c.sleep);
        return z.filter(c => !c.grO).length + ' / ' + z.filter(c => c.grO).length;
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
        const n = S.cats.length || 1;
        return (
          Math.round((100 * S.cats.filter(c => c.felv).length) / n) +
          '% / ' +
          Math.round((100 * S.cats.filter(c => c.fiv).length) / n) +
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
        const a = S.cats.filter(c => c.age >= ADULT),
          k = S.cats.filter(c => c.age < ADULT),
          m = v =>
            v.length ? Math.round((100 * v.reduce((x, c) => x + c.sk, 0)) / v.length) + '%' : '–';
        return m(a) + ' / ' + m(k);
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
  const ranked = [...S.cats].sort((a, b) => b.dom - a.dom);
  $('cards').innerHTML = S.mcs.length
    ? S.mcs
        .map(c => {
          const m = c.mc,
            g = k => m.st[k] || 0;
          const status = m.end
            ? m.end.why === 'Adopted'
              ? 'Adopted on day ' + m.end.d
              : 'Died on day ' + m.end.d
            : 'Rank ' +
              (ranked.indexOf(c) + 1) +
              ' of ' +
              S.cats.length +
              (c.neut ? ' · neutered' : '') +
              ' · ' +
              ((c.age / DAY) | 0) +
              ' days old';
          return `<div class="card" data-cid="${c.id}"><header><i style="background:${m.coat}"></i><div><h3>${m.name}${c.nick && !m.name.includes(c.nick) ? ' “' + c.nick + '”' : ''}</h3><div class="ty">${TY[c.t].k} · ${c.coat ? c.coat.name : ''} ${c.fem ? 'queen' : 'tom'}</div></div></header>
      <div class="st">${status}${hasPlotArmor(c) ? ' · plot armor' : ''} · <button class="linkbtn" data-fam="${c.id}">Family tree</button></div>${m.end ? '' : `<div class="ty">${c.sleep ? (c.pile ? 'Asleep in a pile of ' + (c.pile + 1) : 'Asleep') : FLEE_TEXT[c.fl] || ACTIVITY_TEXT[c.tgt && c.tgt.k] || 'Settling in'}</div><div class="bar"><b style="width:${Math.max(0, c.E) | 0}%"></b></div>`}
      <div class="kv"><span>Fights won / lost</span><span>${g('won')} / ${g('lost')}</span><span>Meals taken / given up</span><span>${g('took')} / ${g('backed')}</span><span>Meals shared</span><span>${g('shared')}</span><span>Alliance stands won / lost</span><span>${g('allyWin')} / ${g('allyLoss')}</span><span>Health</span><span>${[c.uri > 0 ? 'cat flu' : '', c.felv ? 'FeLV+' : '', c.fiv ? 'FIV+' : '', c.vacc ? 'vaccinated' : '', c.wound > 0.15 ? (c.abscess ? 'abscess' : 'wounded') : '', c.old > 0 ? 'elderly' : '', c.estrus > 0 ? 'in heat' : '', c.preg > 0 ? 'pregnant' : ''].filter(Boolean).join(', ') || 'healthy'}</span><span>Body condition</span><span>${Math.round((c.bc ?? 1) * 100)}${c.starving && c.E < 20 ? ' (starving)' : (c.bc ?? 1) < 0.6 ? ' (underweight)' : (c.bc ?? 1) > 1.1 ? ' (well padded)' : ''}</span><span>Tameness / aggression / caution</span><span>${Math.round(c.tr.tame * 100)} / ${Math.round(c.tr.esc * 100)} / ${Math.round(c.tr.cau * 100)}</span>${c.momName ? `<span>Parents</span><span>${c.momName} × ${c.dadName}</span>` : ''}<span>Hunting skill</span><span>${Math.round(c.sk * 100)}%</span><span>Mice caught / got away</span><span>${g('caught')} / ${g('missed')}</span><span>Play sessions</span><span>${g('plays')}</span><span>Places known: bowls / water</span><span>${(() => {
        let b = 0,
          w = 0;
        for (const s of c.kn.keys()) Array.isArray(s) || s.kind ? w++ : b++;
        return b + ' / ' + w;
      })()}</span><span>Road fear</span><span>${Math.round((c.rf || 0) * 100)}%</span><span>Naps</span><span>${g('naps')}</span><span>Groomed others / was groomed</span><span>${g('groomed')} / ${c.mc.st.groomedBy || 0}</span><span>Treats</span><span>${g('treats')}</span>${P.gens ? `<span>Kittens</span><span>${g('kits')}</span>` : ''}</div>
      <ol>${m.log.map(l => `<li><span>Day ${l.d}</span>${l.text}</li>`).join('')}</ol></div>`;
        })
        .join('') + memoCard()
    : memoCard() ||
      '<p class="note">Turn on "Include Noki & Meko" and restart, or select a cat on the map and press Track.</p>';
  {
    const lv = (v, a, b, c) => (v < a ? b : v > c ? '' : '');
    const cs = (S.carers || []).slice(0, 4);
    $('carenote').textContent = P.care
      ? (S.carers.length > 4 ? 'Showing 4 of ' + S.carers.length + '. ' : '') +
        'Each lives in the house, fills the bowls on rounds, hand-feeds, and gets to know individual cats.'
      : 'Caretaker is switched off: bowls refill on their own and nobody hand-feeds.';
    $('carers').innerHTML = P.care
      ? cs
          .map(cr => {
            const fav = [...cr.mem.entries()]
              .filter(([, m]) => m.aff > 0.15)
              .sort((a, b) => b[1].aff - a[1].aff)
              .slice(0, 4);
            const tr = [
              cr.gen > 1.1 ? 'Generous' : cr.gen < 0.9 ? 'Thrifty' : 'Steady with food',
              cr.rel > 0.93
                ? 'never misses a day'
                : cr.rel > 0.85
                  ? 'rarely misses a day'
                  : 'sometimes skips',
              cr.punct > 0.6 ? 'punctual' : 'keeps loose hours',
              cr.pat > 65 ? 'patient at the bowls' : cr.pat < 45 ? 'brisk' : '',
              cr.fav > 0.66
                ? 'plays favorites'
                : cr.fav < 0.33
                  ? 'treats cats evenly'
                  : 'has soft spots',
            ]
              .filter(Boolean)
              .join(', ');
            const lk = cr.taste.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]),
              st = cr.vacant
                ? 'Gone: ' + cr.why.toLowerCase()
                : cr.away >= dayNumber()
                  ? 'Away'
                  : cr.inside
                    ? cr.went
                      ? 'Home, rounds done'
                      : 'Home'
                    : 'On rounds';
            return `<div class="card"><header><i style="background:#2f9e6e"></i><div><h3>${cr.name}</h3><div class="ty">Caretaker, patch ${cr.ti + 1} · ${st}</div></div></header>
       <div class="st">${tr}. Has a soft spot for ${TY[lk[0][1]].k.toLowerCase()}s, less taken with ${TY[lk[5][1]].k.toLowerCase()}s.</div>
       <div class="kv"><span>Age</span><span>${Math.floor(cr.yrs ?? cr.age0)}</span><span>Rounds done / skipped</span><span>${cr.rounds} / ${cr.missed}</span><span>Treats given</span><span>${cr.fed}</span><span>Cats known</span><span>${cr.mem.size}</span><span>Usual start</span><span>${(() => {
         const m = Math.round((((6 + cr.start * 24) % 24) * 60) / 5) * 5;
         return Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0') + ' am';
       })()}</span></div>
       ${fav.length ? '<div class="ty" style="margin-bottom:4px">Favorites</div><ol>' + fav.map(([id, m]) => `<li><span>${'♥'.repeat(1 + Math.floor(m.aff * 3))}</span>${m.name ? '“' + m.name + '”, ' : ''}${TY[m.t].k.toLowerCase()} #${id}</li>`).join('') + '</ol>' : ''}
       ${cr.log.length ? '<ol style="margin-top:8px">' + cr.log.map(l => `<li><span>Day ${l.d}</span>${l.text}</li>`).join('') + '</ol>' : ''}</div>`;
          })
          .join('')
      : '';
  }
}
