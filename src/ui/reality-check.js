//# The reality check: this run beside figures measured in real cats.
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

import { DAY, P, $ } from '../sim/constants.js';
import { S } from '../sim/shared-state.js';
import { ADULT } from '../sim/disease-and-life-cycle.js';
import { openTabId } from './tabs.js';

// real-world figures: Nutter et al. 2004 (kitten survival, North Carolina colonies); Miller et al. 2014 model inputs from the literature (litters, litter size);
// Warner 1985 (farm cats, Illinois: average survival 3 to 5 years); Burling et al. 2017 (FeLV and FIV in 62,301 cats in the US and Canada; feral subset);
// Foley et al. 2005, as quoted by Wolf et al. 2021, who dispute the model (share neutered for a colony to decline); Andersen et al. 2004
// (share neutered each year); docs/SOURCES.md, area 5
// Each row: name, this run's value, how to print it, real-world range, what was
// measured, source, and where the row's line ends (picked for looks, no source).
export function realityRows() {
  const yr = 4 * P.slen * DAY,
    C = S.cats,
    n = C.length || 1,
    still = C.filter(c => c.age < ADULT).length,
    known = S.births - still,
    toms = C.filter(c => !c.fem && c.age >= ADULT),
    queens = C.filter(c => c.fem && c.age >= ADULT),
    ad = C.filter(c => c.age >= ADULT),
    fivT = toms.length ? toms.filter(c => c.fiv).length / toms.length : 0,
    fivQ = queens.length ? queens.filter(c => c.fiv).length / queens.length : 0;
  return [
    [
      'Kittens surviving to adulthood',
      known >= 20 ? (known - S.kdead) / known : null,
      v => Math.round(v * 100) + '%',
      [0.1, 0.4],
      'About 25%: 75% of kittens in managed free-roaming colonies died or disappeared before six months',
      'Nutter et al. 2004',
      1,
    ],
    [
      'Litters per breeding queen per year',
      S.queenT > yr * 2 ? (S.litters || 0) / (S.queenT / yr) : null,
      v => v.toFixed(1),
      [1, 2.5],
      'About 1.4 a year on average; up to 3 is possible',
      'Literature values used in Miller et al. 2014',
      4,
    ],
    [
      'Average litter size',
      (S.litters || 0) >= 5 ? S.births / S.litters : null,
      v => v.toFixed(1),
      [2.5, 5],
      'About 3.5 kittens',
      'Literature values used in Miller et al. 2014',
      7,
    ],
    [
      'Average age at death, adults (years)',
      S.adDied >= 10 ? S.adAge / S.adDied / yr : null,
      v => v.toFixed(1),
      [1.5, 6],
      'Farm cats lived 3 to 5 years on average; under 1% reached 7',
      'Warner 1985',
      8,
    ],
    [
      'FeLV-positive',
      P.dis ? C.filter(c => c.felv).length / n : null,
      v => (v * 100).toFixed(1) + '%',
      [0.01, 0.08],
      '3.1% of all cats tested; 5.6% of feral cats',
      'Burling et al. 2017',
      0.2,
    ],
    [
      'Mammals killed per cat per year (daily rate × 365)',
      S.adT > 40 * DAY
        ? ((S.kills.mouse + S.kills.rat + S.kills.rabbit) / (S.adT / DAY)) * 365
        : null,
      v => Math.round(v) + '',
      [139, 329],
      '139 to 329 a year for un-owned cats (US and European studies)',
      'Loss et al. 2013',
      500,
    ],
    [
      'Birds killed per cat per year (daily rate × 365)',
      P.birds && S.adT > 40 * DAY ? (S.kills.bird / (S.adT / DAY)) * 365 : null,
      v => Math.round(v) + '',
      [23, 46],
      '23 to 46 a year for un-owned cats (US and European studies)',
      'Loss et al. 2013',
      100,
    ],
    [
      'FIV-positive',
      P.dis ? C.filter(c => c.fiv).length / n : null,
      v => (v * 100).toFixed(1) + '%',
      [0.02, 0.13],
      '3.6% of all cats tested; 11.6% of feral cats',
      'Burling et al. 2017',
      0.25,
    ],
    [
      'FIV in toms compared with queens',
      P.dis && fivQ > 0 ? fivT / fivQ : null,
      v => v.toFixed(1) + '×',
      [1.5, 5],
      'Males had about 3 times the odds',
      'Burling et al. 2017',
      8,
    ],
    [
      'Adults neutered now',
      ad.length ? ad.filter(c => c.neut).length / ad.length : null,
      v => Math.round(v * 100) + '%',
      null,
      'One model needs 71% to 94% neutered for a colony to shrink (later authors dispute it); another needs over 75% of fertile cats neutered each year',
      'Foley et al. 2005 (disputed by Wolf et al. 2021); Andersen et al. 2004',
      1,
    ],
  ];
}
// Draws each measure as a line with the real-world range as a green bar and this
// run as a dot. The word or tick beside the dot repeats what its color says.
export function drawRealityCheck() {
  if (openTabId !== 'reality') return;
  $('reality').innerHTML = realityRows()
    .map(([name, value, format, range, measured, source, lineEnd]) => {
      const percent = v => Math.min(100, (v / lineEnd) * 100);
      let marks = '';
      if (range)
        marks += `<u style="left:${percent(range[0])}%;width:${percent(range[1]) - percent(range[0])}%"></u>`;
      if (value != null) {
        const low = range && value < range[0],
          high = range && value > range[1],
          verdict = !range ? '' : low ? ' low' : high ? ' high' : ' ✓',
          look = !range ? '' : low || high ? ' class="out"' : ' class="in"',
          // keeps the number from running off either end of the line
          labelAt = Math.min(92, Math.max(6, percent(value)));
        marks += `<b${look} style="left:${percent(value)}%"></b><em style="left:${labelAt}%">${format(value)}${verdict}</em>`;
      }
      return `<div class="measure"><div>${name}</div><div class="track"><s></s>${marks}</div><small>${value == null ? 'Not enough data yet. ' : ''}${measured} <span>(${source})</span></small></div>`;
    })
    .join('');
}
