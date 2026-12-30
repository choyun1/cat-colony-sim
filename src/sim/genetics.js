//# Heritable traits, personality type from traits, coat color genes,
//# starvation reserves.
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

// @ts-check
import { TY, SR, clamp, gauss } from './constants.js';
import { TYPE_PLAYFULNESS } from './cats.js';

// ---------- genetics ----------
// each personality trait has a genetic value per cat; what the cat shows is that plus its own environment (heritability about 0.45;
// Salonen 2019 found 0.40 to 0.53 for behavior traits; docs/SOURCES.md, area 6).
// a kitten's genes are the average of its mother's and father's plus random scatter; its type is whichever profile it most resembles
//
// For each trait: [spread of the genetic value between cats (SD), lowest
// shown value, highest shown value].
// esc: willingness to escalate a fight; cau: caution; soc: sociability
// (-1 loner to 1 social); tame: tameness toward people; spd: walking speed
// (px a tick); sen: keenness of the senses; learn: how fast it learns;
// play: playfulness; ab: fighting ability. (docs/GLOSSARY.md)
/** @type {Record<string, [number, number, number]>} */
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
// The environment adds scatter with SD = genetic SD * sqrt((1 - h) / h).
// Then genetic variance / total variance = h, the heritability.
const HERITABILITY = 0.45,
  ENV_NOISE = Math.sqrt((1 - HERITABILITY) / HERITABILITY);

// The average value of a trait for personality type typeIndex (TY lists
// the types). Playfulness has its own table; ability averages 1 for all.
/**
 * @param {number} typeIndex
 * @param {string} trait
 * @returns {number}
 */
const typeMean = (typeIndex, trait) =>
  trait === 'play'
    ? TYPE_PLAYFULNESS[typeIndex]
    : trait === 'ab'
      ? 1
      : /** @type {Record<string, any>} */ (TY[typeIndex])[trait];

// The traits a cat shows: its genetic value plus environmental scatter,
// kept within each trait's range.
/**
 * @param {{ G: TraitsByName }} cat
 * @returns {Traits}
 */
export function express(cat) {
  const shown = /** @type {TraitsByName} */ ({});
  for (const trait in TRAITS) {
    const [geneticSd, lowest, highest] = TRAITS[trait];
    shown[trait] = clamp(cat.G[trait] + gauss() * geneticSd * ENV_NOISE, lowest, highest);
  }
  return shown;
}

// The personality type a cat's shown traits are closest to: the type
// with the smallest sum of squared differences, each difference measured
// in units of that trait's genetic SD (ability is left out).
/** @param {TraitsByName} shown */
export function classify(shown) {
  let closestType = 0,
    closestDistance = 1e9;
  TY.forEach((type, typeIndex) => {
    let distance = 0;
    for (const trait of ['esc', 'cau', 'soc', 'tame', 'spd', 'sen', 'play'])
      distance += ((shown[trait] - typeMean(typeIndex, trait)) / TRAITS[trait][0]) ** 2;
    if (distance < closestDistance) {
      closestDistance = distance;
      closestType = typeIndex;
    }
  });
  return closestType;
}

// Genes of a founding cat (or a tom from outside) of type typeIndex: the
// type's average plus one genetic SD of scatter.
/**
 * @param {number} typeIndex
 * @returns {Traits}
 */
export const founderGenes = typeIndex => {
  const genes = /** @type {TraitsByName} */ ({});
  for (const trait in TRAITS)
    genes[trait] = typeMean(typeIndex, trait) + gauss() * TRAITS[trait][0];
  return genes;
};

// A kitten's genes: the parents' average plus scatter with SD / sqrt(2),
// the spread expected between siblings.
/**
 * @param {{ G: TraitsByName }} mother
 * @param {{ G: TraitsByName }} father
 * @returns {Traits}
 */
export const kidGenes = (mother, father) => {
  const genes = /** @type {TraitsByName} */ ({});
  for (const trait in TRAITS)
    genes[trait] =
      (mother.G[trait] + father.G[trait]) / 2 + (gauss() * TRAITS[trait][0]) / Math.SQRT2;
  return genes;
};

// coat color genes: orange is on the X chromosome (toms carry one copy, queens two, so a queen with one of each is a tortie);
// dilute turns black to blue and orange to cream; agouti makes non-orange cats tabby (orange always shows stripes);
// mackerel stripes are dominant over classic blotches; white spotting adds a white chest and paws (one copy) or mostly white (two)
//
// Each gene is a list of alleles, 1 or 0. O: orange (1 = orange). A:
// agouti (1 = tabby). D: dense color (two 0s = dilute). S: white spotting
// (count of 1s). T: tabby pattern (1 = mackerel). ALLELE_FREQ is the
// chance that a founder's allele is 1 (tuning guesses).
const ALLELE_FREQ = { O: 0.3, A: 0.45, D: 0.7, S: 0.3, T: 0.55 },
  /** @type {(frequency: number) => number} */
  randomAllele = frequency => (SR() < frequency ? 1 : 0),
  // one of a parent's two alleles at random (a tom's single O allele always)
  /** @type {(pair: number[]) => number} */
  pickAllele = pair => pair[SR() < 0.5 ? 0 : pair.length - 1];

// Coat genes of a founding cat, drawn at the frequencies above.
/**
 * @param {boolean} female
 * @returns {CoatGenes}
 */
export const founderCoat = female => ({
  O: female
    ? [randomAllele(ALLELE_FREQ.O), randomAllele(ALLELE_FREQ.O)]
    : [randomAllele(ALLELE_FREQ.O)],
  A: [randomAllele(ALLELE_FREQ.A), randomAllele(ALLELE_FREQ.A)],
  D: [randomAllele(ALLELE_FREQ.D), randomAllele(ALLELE_FREQ.D)],
  S: [randomAllele(ALLELE_FREQ.S), randomAllele(ALLELE_FREQ.S)],
  T: [randomAllele(ALLELE_FREQ.T), randomAllele(ALLELE_FREQ.T)],
});

// A kitten's coat genes: one allele from each parent. Orange is X-linked:
// a son gets one of his mother's O alleles only; a daughter gets one of
// her mother's and her father's single one.
/**
 * @param {CoatGenes} mother
 * @param {CoatGenes} father
 * @param {boolean} female
 * @returns {CoatGenes}
 */
export const kidCoat = (mother, father, female) => {
  /** @param {'A' | 'D' | 'S' | 'T'} gene */
  const fromBoth = gene => [pickAllele(mother[gene]), pickAllele(father[gene])];
  return {
    O: female ? [pickAllele(mother.O), father.O[0]] : [pickAllele(mother.O)],
    A: fromBoth('A'),
    D: fromBoth('D'),
    S: fromBoth('S'),
    T: fromBoth('T'),
  };
};

// Turns coat genes into drawing colors and a name, such as "brown mackerel
// tabby and white". base: main color; stripe: tabby stripes; patch: the
// orange patches of a tortie; white: 0, 1, or 2 copies of white spotting.
/**
 * @param {CoatGenes} coatGenes
 * @returns {Coat}
 */
export function coatOf(coatGenes) {
  const orange = coatGenes.O.every(allele => allele),
    tortie = coatGenes.O.length === 2 && coatGenes.O[0] !== coatGenes.O[1],
    dilute = !coatGenes.D[0] && !coatGenes.D[1],
    tabby = !!(coatGenes.A[0] || coatGenes.A[1]),
    white = coatGenes.S[0] + coatGenes.S[1],
    mackerel = !!(coatGenes.T[0] || coatGenes.T[1]);
  const blackColor = dilute ? '#7f8a95' : '#2b2623',
    orangeColor = dilute ? '#eccf9c' : '#dd8636';
  let base,
    stripe = null,
    patch = null,
    name;
  if (orange) {
    // orange (or cream) cats always show tabby stripes
    base = orangeColor;
    stripe = dilute ? '#cfa46a' : '#a9541f';
    name = (dilute ? 'cream ' : 'orange ') + (mackerel ? 'mackerel' : 'classic') + ' tabby';
  } else if (tortie) {
    // a queen with one orange and one non-orange allele: orange patches on
    // a black (or tabby, "torbie") coat; with white she is a calico
    base = tabby ? (dilute ? '#9aa3ac' : '#7a5f45') : blackColor;
    stripe = tabby ? (dilute ? '#66707a' : '#33261b') : null;
    patch = orangeColor;
    name = (dilute ? 'dilute ' : '') + (tabby ? 'torbie' : white ? 'calico' : 'tortie');
  } else if (tabby) {
    base = dilute ? '#9aa3ac' : '#86684a';
    stripe = dilute ? '#5f6973' : '#2f2419';
    name = (dilute ? 'blue ' : 'brown ') + (mackerel ? 'mackerel' : 'classic') + ' tabby';
  } else {
    base = blackColor;
    name = dilute ? 'solid blue' : 'solid black';
  }
  // a calico's name already says it has white
  if (white === 2) name += ', mostly white';
  else if (white === 1 && !(tortie && !tabby)) name += ' and white';
  return { base, stripe, patch, white, mack: mackerel, name };
}

// starvation: once energy runs out a cat lives off its body reserves (about a week for an adult, a few days for a kitten), getting weaker, until it eats enough to rebuild them, or dies
// (values and sources: docs/SOURCES.md, area 3)
export const BODY_RESERVE = 180,
  KITTEN_BODY_RESERVE = 50,
  // How far a pregnant cat fills her reserves (1 is normal weight). Queens gain
  // about 40% in pregnancy and use what is left after the birth, 60% of the
  // gain, while nursing (Loveridge & Rivers 1989, cited in Small Animal Clinical
  // Nutrition, 5th ed., ch. 22). That is a share of weight and this one of
  // reserves, so the value is a guess (docs/design/starving-mothers.md).
  PREGNANT_RESERVES = 1.4;
