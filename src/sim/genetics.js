//# Heritable traits, personality type from traits, coat color genes, choosing
//# a father, starvation reserves.
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

import { TY, SR, rnd, clamp, gauss } from './constants.js';
import { S } from './shared-state.js';
import { TYPE_PLAYFULNESS } from './cats.js';
import { ADULT } from './disease-and-life-cycle.js';

// ---------- genetics ----------
// each personality trait has a genetic value per cat; what the cat shows is that plus its own environment (heritability about 0.45;
// Salonen 2019 found 0.40 to 0.53 for behavior traits; docs/SOURCES.md, area 6).
// a kitten's genes are the average of its mother's and father's plus random scatter; its type is whichever profile it most resembles
export const TRAITS = {
  esc: [0.08, 0, 1],
  cau: [0.07, 0, 1],
  soc: [0.1, -1, 1],
  tame: [0.06, 0, 1],
  spd: [0.1, 1.3, 2.9],
  sen: [0.05, 0.6, 1.5],
  learn: [0.04, 0.02, 0.6],
  play: [0.08, 0, 1.3],
  ab: [0.12, 0.45, 1.7],
};
const HERITABILITY = 0.45,
  ENV_NOISE = Math.sqrt((1 - HERITABILITY) / HERITABILITY);
const typeMean = (t, k) => (k === 'play' ? TYPE_PLAYFULNESS[t] : k === 'ab' ? 1 : TY[t][k]);
export function express(c) {
  const tr = {};
  for (const k in TRAITS) {
    const [sd, lo, hi] = TRAITS[k];
    tr[k] = clamp(c.G[k] + gauss() * sd * ENV_NOISE, lo, hi);
  }
  return tr;
}
export function classify(tr) {
  let best = 0,
    bd = 1e9;
  TY.forEach((T, i) => {
    let d = 0;
    for (const k of ['esc', 'cau', 'soc', 'tame', 'spd', 'sen', 'play'])
      d += ((tr[k] - typeMean(i, k)) / TRAITS[k][0]) ** 2;
    if (d < bd) {
      bd = d;
      best = i;
    }
  });
  return best;
}
export const founderGenes = t => {
  const G = {};
  for (const k in TRAITS) G[k] = typeMean(t, k) + gauss() * TRAITS[k][0];
  return G;
};
export const kidGenes = (m, f) => {
  const G = {};
  for (const k in TRAITS) G[k] = (m.G[k] + f.G[k]) / 2 + (gauss() * TRAITS[k][0]) / Math.SQRT2;
  return G;
};
// coat color genes: orange is on the X chromosome (toms carry one copy, queens two, so a queen with one of each is a tortie);
// dilute turns black to blue and orange to cream; agouti makes non-orange cats tabby (orange always shows stripes);
// mackerel stripes are dominant over classic blotches; white spotting adds a white chest and paws (one copy) or mostly white (two)
const ALLELE_FREQ = { O: 0.3, A: 0.45, D: 0.7, S: 0.3, T: 0.55 },
  randomAllele = f => (SR() < f ? 1 : 0),
  pickAllele = p => p[SR() < 0.5 ? 0 : p.length - 1];
export const founderCoat = fem => ({
  O: fem
    ? [randomAllele(ALLELE_FREQ.O), randomAllele(ALLELE_FREQ.O)]
    : [randomAllele(ALLELE_FREQ.O)],
  A: [randomAllele(ALLELE_FREQ.A), randomAllele(ALLELE_FREQ.A)],
  D: [randomAllele(ALLELE_FREQ.D), randomAllele(ALLELE_FREQ.D)],
  S: [randomAllele(ALLELE_FREQ.S), randomAllele(ALLELE_FREQ.S)],
  T: [randomAllele(ALLELE_FREQ.T), randomAllele(ALLELE_FREQ.T)],
});
export const kidCoat = (m, f, fem) => {
  const g = k => [pickAllele(m[k]), pickAllele(f[k])];
  return {
    O: fem ? [pickAllele(m.O), f.O[0]] : [pickAllele(m.O)],
    A: g('A'),
    D: g('D'),
    S: g('S'),
    T: g('T'),
  };
};
export function coatOf(cg) {
  const orange = cg.O.every(x => x),
    tort = cg.O.length === 2 && cg.O[0] !== cg.O[1],
    dil = !cg.D[0] && !cg.D[1],
    tabby = !!(cg.A[0] || cg.A[1]),
    white = cg.S[0] + cg.S[1],
    mack = !!(cg.T[0] || cg.T[1]);
  const blk = dil ? '#7f8a95' : '#2b2623',
    org = dil ? '#eccf9c' : '#dd8636';
  let base,
    stripe = null,
    patch = null,
    name;
  if (orange) {
    base = org;
    stripe = dil ? '#cfa46a' : '#a9541f';
    name = (dil ? 'cream ' : 'orange ') + (mack ? 'mackerel' : 'classic') + ' tabby';
  } else if (tort) {
    base = tabby ? (dil ? '#9aa3ac' : '#7a5f45') : blk;
    stripe = tabby ? (dil ? '#66707a' : '#33261b') : null;
    patch = org;
    name = (dil ? 'dilute ' : '') + (tabby ? 'torbie' : white ? 'calico' : 'tortie');
  } else if (tabby) {
    base = dil ? '#9aa3ac' : '#86684a';
    stripe = dil ? '#5f6973' : '#2f2419';
    name = (dil ? 'blue ' : 'brown ') + (mack ? 'mackerel' : 'classic') + ' tabby';
  } else {
    base = blk;
    name = dil ? 'solid blue' : 'solid black';
  }
  if (white === 2) name += ', mostly white';
  else if (white === 1 && !(tort && !tabby)) name += ' and white';
  return { base, stripe, patch, white, mack, name };
}
// the father: an unneutered tom nearby, more often a dominant one; with none around, a tom from outside the colony
function pickDad(m) {
  let tot = 0;
  const cand = [];
  for (const o of S.cats)
    if (!o.dead && !o.fem && !o.neut && o.age > ADULT && Math.hypot(o.x - m.x, o.y - m.y) < 350) {
      const w = Math.exp(0.4 * clamp(o.dom, -2, 2)) * (o.E > 30 ? 1 : 0.3);
      cand.push([o, w]);
      tot += w;
    }
  if (!tot) {
    const t = Math.floor(rnd(0, 6));
    return { G: founderGenes(t), cg: founderCoat(false), outside: true };
  }
  let r = SR() * tot;
  for (const [o, w] of cand) {
    r -= w;
    if (r <= 0) return o;
  }
  return cand[0][0];
}
// starvation: once energy runs out a cat lives off its body reserves (about a week for an adult, a few days for a kitten), getting weaker, until it eats enough to rebuild them, or dies
// (values and sources: docs/SOURCES.md, area 3)
export const BODY_RESERVE = 180,
  KITTEN_BODY_RESERVE = 50;
