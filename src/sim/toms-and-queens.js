//# Toms, queens in heat, rival toms, female lines.
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

// @ts-check
import { BOUT, SR, rnd, clockTicks } from './constants.js';
import { view } from './view-hooks.js';
import { S } from './shared-state.js';
import { catName, logEvent, fightAbility } from './cats.js';
import { founderGenes, founderCoat } from './genetics.js';
import { bite, desperation, ADULT, hurt } from './disease-and-life-cycle.js';
import { addNoise } from './people.js';
import { standing, noteWin, familiar } from './contests.js';

// ---------- toms, queens and female lines ----------
// an intact adult male, alive
/** @param {Cat} cat */
export const isTom = cat => !cat.fem && !cat.neut && cat.age > ADULT && !cat.dead;
// two cats of the same female line: c.line is passed from mother to kitten, starting from a founder's id
/**
 * @param {Cat} a
 * @param {Cat} b
 */
export const sameLine = (a, b) => a.line != null && a.line === b.line;

// Picks the father of a kitten. A queen remembers each tom that mated with
// her and how often (mother.dads, a list of [tom, matings]); one is drawn at
// random, weighted by matings. If none of them is still alive, the father
// is an unseen tom from outside the map, with random founder genes and coat.
/**
 * @param {Cat} mother
 * @returns {Cat | OutsideTom}
 */
export function pickDadFrom(mother) {
  const livingDads = (mother.dads || []).filter(([tom]) => !tom.dead);
  if (!livingDads.length) {
    const outsideType = Math.floor(rnd(0, 6));
    return { G: founderGenes(outsideType), cg: founderCoat(false), outside: true };
  }
  // weighted draw: walk down the list until the random number runs out
  let totalMatings = livingDads.reduce((sum, [, matings]) => sum + matings, 0),
    remaining = SR() * totalMatings;
  for (const [tom, matings] of livingDads) {
    remaining -= matings;
    if (remaining <= 0) return tom;
  }
  return livingDads[0][0];
}

// rival toms around a queen in heat: the ones that escalate fight, and the winner gets most of the matings
/**
 * @param {Cat[]} toms
 * @param {Cat & { suitors: Map<Cat, number> }} queen in heat
 */
export function tomFight(toms, queen) {
  addNoise(toms[0].x, toms[0].y, 5);
  // Each tom decides whether to escalate. Base chance: his escalation trait
  // (tr.esc) times 1.3, plus up to 0.15 when hungry. It drops to 15% if he
  // has clearly lost to one of the others before (standing <= -1), and by up
  // to 35% when the rivals know each other (familiar: 0 for newcomers, 1 once
  // both have been on the map 5 days).
  const fighters = toms.filter(
    tom =>
      SR() <
      (tom.tr.esc * 1.3 + 0.15 * desperation(tom)) *
        (toms.some(rival => rival !== tom && standing(tom, rival) <= -1) ? 0.15 : 1) *
        (1 -
          0.35 *
            Math.min(...toms.filter(rival => rival !== tom).map(rival => familiar(tom, rival)))),
  );
  for (const tom of fighters) view.say(tom, 'yowl');
  S.tomFights = (S.tomFights || 0) + 1;
  // Fewer than two escalate: no fight. A lone escalating tom wins the queen's
  // favor (2 mating credits) and the others back off for a third of a day.
  if (fighters.length < 2) {
    const bold = fighters[0];
    if (bold) {
      queen.suitors.set(bold, (queen.suitors.get(bold) || 0) + 2);
      for (const tom of toms)
        if (tom !== bold) {
          tom.court = null;
          tom.courtCool = S.tick + clockTicks(200);
          logEvent(tom, 'tomback', 'Backed off from another tom over a queen');
        }
    }
    return;
  }
  // A fight. Each fighter's chance to win is proportional to
  // exp(2.2 * fighting ability + 0.15 * dominance), drawn once.
  view.scuffle(fighters);
  let totalWeight = 0;
  const winWeights = fighters.map(tom => {
    const weight = Math.exp(2.2 * fightAbility(tom) + 0.15 * tom.dom);
    totalWeight += weight;
    return weight;
  });
  let remaining = SR() * totalWeight,
    winner = fighters[0];
  for (let i = 0; i < fighters.length; i++) {
    remaining -= winWeights[i];
    if (remaining <= 0) {
      winner = fighters[i];
      break;
    }
  }
  // The winner gets 4 mating credits and rises in dominance.
  queen.suitors.set(winner, (queen.suitors.get(winner) || 0) + 4);
  winner.dom += 0.5;
  logEvent(winner, 'tomwin', 'Won a fight with another tom over ' + catName(queen), 'won');
  // Each loser is hurt, may pass or catch a bite-borne disease (FeLV),
  // drops in dominance, remembers the loss and stays away for half a day.
  for (const loser of fighters)
    if (loser !== winner) {
      hurt(loser, 2 * BOUT, BOUT);
      bite(winner, loser);
      loser.dom -= 0.5;
      noteWin(winner, loser, 1);
      loser.court = null;
      loser.courtCool = S.tick + clockTicks(300);
      logEvent(loser, 'tomloss', 'Lost a fight with ' + catName(winner) + ' over a queen', 'lost');
    }
}
