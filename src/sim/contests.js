//# Contest records, harassment and the range shift, familiarity, and contests
//# over food (hawk-dove).
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

// @ts-check
import { DAY, P, SR, clamp } from './constants.js';
import { view } from './view-hooks.js';
import { S } from './shared-state.js';
import { tiredness, catName, logEvent, fightAbility, friend } from './cats.js';
import { bite, desperation, WEAN_A, litterOf, bump, gain, hurt } from './disease-and-life-cycle.js';
import { addNoise } from './people.js';
import { stressEvent } from './stress.js';

// how a cat's dealings with another have gone lately: positive if it has been winning, negative if losing (older results fade out)
// Wins minus losses against that cat, faded linearly to 0 over 8 days
// since the last contest between them.
/**
 * @param {Cat} cat
 * @param {Cat} other
 * @returns {number}
 */
export const standing = (cat, other) => {
  const record = cat.rec && cat.rec.get(other.id);
  if (!record) return 0;
  const age = S.tick - record.t;
  return age > 8 * DAY ? 0 : (record.w - record.l) * (1 - age / (8 * DAY));
};
// Records that winner beat loser, with weight amount (0.5 when the loser
// backed down, 1 for a lost fight), in both cats' records (c.rec, by the
// other cat's id: wins w, losses l, tick t of the last one).
/**
 * @param {Cat} winner
 * @param {Cat} loser
 * @param {number} amount
 */
export const noteWin = (winner, loser, amount) => {
  if (!winner.rec) winner.rec = new Map();
  if (!loser.rec) loser.rec = new Map();
  const winnerRecord = winner.rec.get(loser.id) || { w: 0, l: 0, t: 0 },
    loserRecord = loser.rec.get(winner.id) || { w: 0, l: 0, t: 0 };
  winnerRecord.w += amount;
  winnerRecord.t = S.tick;
  loserRecord.l += amount;
  loserRecord.t = S.tick;
  winner.rec.set(loser.id, winnerRecord);
  loser.rec.set(winner.id, loserRecord);
  // harassment: every lost contest adds to a fading score (half a point for backing down, one for losing a fight); a cat harried often enough shifts its haunts away from the cats harrying it
  // The score (hs) fades exponentially with a 10-day time constant. hwx,
  // hwy: where the harassers are, a running average weighted by each
  // loss's share of the score. At HARASS_THRESHOLD (2) the cat is pushed
  // out, unless it moved away recently (moveOffT).
  {
    const ticksSinceLast = S.tick - (loser.hsT || S.tick);
    loser.hs = (loser.hs || 0) * Math.exp(-ticksSinceLast / (HARASS_FADE_DAYS * DAY)) + amount;
    loser.hsT = S.tick;
    loser.hsM = Math.max(loser.hsM || 0, loser.hs); // highest score so far
    const weight = amount / (loser.hs || 1);
    loser.hwx = loser.hwx == null ? winner.x : loser.hwx * (1 - weight) + winner.x * weight;
    loser.hwy = loser.hwy == null ? winner.y : loser.hwy * (1 - weight) + winner.y * weight;
    if (loser.hs >= HARASS_THRESHOLD && !(/** @type {number} */ (loser.moveOffT) > S.tick))
      loser.pushedOut = winner;
  }
  stressEvent(loser, amount >= 1 ? 'fight' : 'food');
  // a lost fight makes the loser avoid the winner for 2 days
  if (amount >= 1) loser.avoid = { id: winner.id, until: S.tick + 2 * DAY };
};
let HARASS_THRESHOLD = 2,
  HARASS_FADE_DAYS = 10;
// two cats are familiar once both have been around a few days; strangers get no such tolerance
// 0 when the newer of the two just arrived, rising to 1 after 5 days.
/**
 * @param {Cat} a
 * @param {Cat} b
 * @returns {number}
 */
export const familiar = (a, b) =>
  clamp((S.tick - Math.max(a.joinT || 0, b.joinT || 0)) / (5 * DAY), 0, 1);

// a contest over food among the cats at a bowl or a kill (which values have a source: docs/SOURCES.md, area 6)
//
// A hawk-dove game. Each cat decides to escalate (hawk) or give way
// (dove). No hawks: they share. One hawk: it takes the prize, unless two
// or more doves gang up on it. Two or more hawks: they fight, the winner
// takes the prize, and each loser pays the cost (P.cost times the prize)
// in injury.
/**
 * @param {Cat[]} group
 * @param {number} prize
 */
export function resolveContest(group, prize) {
  const fightCost = P.cost * prize;
  S.contests++;
  S.win.prize += prize;
  S.all.prize += prize;
  /** @type {Cat[]} */
  const hawks = [],
    /** @type {Cat[]} */
    doves = [];
  for (const cat of group) {
    // The chance to escalate starts at the cat's escalation trait (60% of
    // it if neutered), then:
    let escalateChance = cat.tr.esc * (cat.neut ? 0.6 : 1);
    // less among friends: down by up to 40% with its best friend there
    {
      let bestFriendship = 0;
      for (const other of group)
        if (other !== cat) bestFriendship = Math.max(bestFriendship, friend(cat, other));
      escalateChance *= 1 - 0.4 * bestFriendship;
    }
    // more when hungry, the more so for a bold cat
    {
      const hunger = desperation(cat);
      escalateChance += (1 - escalateChance) * hunger * (0.15 + 0.6 * (1 - cat.tr.cau));
    }
    // a mother with unweaned kittens: 40% of the way to certain
    if (cat.fem && cat.litter && litterOf(cat).some(kitten => kitten.age < WEAN_A))
      escalateChance += (1 - escalateChance) * 0.4;
    // with the hierarchy on: a cat more than 1 dominance point below the
    // top cat present escalates only learn-trait times as often
    if (P.hier) {
      let topDominance = -1e9;
      for (const other of group)
        if (other !== cat) topDominance = Math.max(topDominance, other.dom);
      if (cat.dom < topDominance - 1) escalateChance *= cat.tr.learn;
    }
    // past results and familiarity: a cat that has clearly lost to one of
    // them lately (standing <= -1) rarely escalates (12%, more if hungry);
    // familiar groups escalate up to 55% less; any near-stranger present
    // (familiar < 0.3) makes it 40% more likely
    {
      let worstStanding = 0,
        leastFamiliar = 1,
        strangerPresent = 0;
      for (const other of group)
        if (other !== cat) {
          worstStanding = Math.min(worstStanding, standing(cat, other));
          const familiarity = familiar(cat, other);
          leastFamiliar = Math.min(leastFamiliar, familiarity);
          if (familiarity < 0.3) strangerPresent = 1;
        }
      if (worstStanding <= -1) escalateChance *= 0.12 + 0.5 * desperation(cat);
      escalateChance *= 1 - 0.55 * leastFamiliar;
      if (strangerPresent) escalateChance = Math.min(1, escalateChance * 1.4);
    }
    // tired cats are crankier: up to 30% more
    escalateChance = Math.min(1, escalateChance * (1 + 0.3 * tiredness(cat)));
    (SR() < escalateChance ? hawks : doves).push(cat);
  }
  S.hawkSum += hawks.length;
  // food lost to fighting, for the daily "lost" share (overlays-and-records.js)
  /** @param {number} amount */
  const lose = amount => {
    S.win.lost += amount;
    S.all.lost += amount;
  };

  // No hawks: they share the prize equally and get a little friendlier.
  if (!hawks.length) {
    for (const cat of group) {
      gain(cat, prize / group.length);
      logEvent(cat, 'share', null, 'shared');
    }
    for (let i = 0; i < group.length; i++)
      for (let j = i + 1; j < group.length; j++) bump(group[i], group[j], 0.12);
    return;
  }

  // One hawk.
  if (hawks.length === 1) {
    const bully = hawks[0];
    // With alliances on, doves with a friend among the other doves (above
    // 0.2) may join a coalition: chance (0.25 + 0.75 * best friendship),
    // less for cautious cats. Two or more join, and they fight only if
    // their chance of winning beats 50%: their summed fighting ability
    // against 1.4 times the bully's.
    if (P.ally && doves.length >= 2) {
      const coalition = doves.filter(dove => {
        let bestFriendship = 0;
        for (const other of doves)
          if (other !== dove) bestFriendship = Math.max(bestFriendship, friend(dove, other));
        return (
          bestFriendship > 0.2 && SR() < (0.25 + 0.75 * bestFriendship) * (1 - dove.tr.cau * 0.4)
        );
      });
      const coalitionStrength = coalition.reduce((sum, cat) => sum + fightAbility(cat), 0),
        coalitionWinChance = coalitionStrength / (coalitionStrength + fightAbility(bully) * 1.4);
      if (coalition.length >= 2 && coalitionWinChance > 0.5) {
        S.fights++;
        addNoise(bully.x, bully.y, 6);
        view.scuffle([bully, ...coalition]);
        if (SR() < coalitionWinChance) {
          // the coalition wins: it shares the prize, each member rises
          // 0.5 in dominance, the bully pays the cost and drops 1
          S.coalWin++;
          coalition.forEach(cat =>
            logEvent(
              cat,
              'ally',
              'Stood up to ' +
                catName(bully) +
                ' with ' +
                coalition
                  .filter(other => other !== cat)
                  .map(catName)
                  .join(', ') +
                ', and won',
              'allyWin',
            ),
          );
          logEvent(
            bully,
            'ganged',
            'Got driven off by ' + coalition.length + ' cats ganging up',
            'lost',
          );
          coalition.forEach(cat => {
            gain(cat, prize / coalition.length);
            cat.dom += 0.5;
          });
          hurt(bully, fightCost, prize);
          stressEvent(bully, 'fight');
          bully.dom -= 1;
          lose(fightCost);
          for (let i = 0; i < coalition.length; i++)
            for (let j = i + 1; j < coalition.length; j++) bump(coalition[i], coalition[j], 0.15);
        } else {
          // the bully wins: it takes the prize and rises 1; the members
          // split the cost and each drop 0.7
          S.coalLoss++;
          coalition.forEach(cat =>
            logEvent(
              cat,
              'ally',
              'Stood up to ' +
                catName(bully) +
                ' with ' +
                coalition
                  .filter(other => other !== cat)
                  .map(catName)
                  .join(', ') +
                ', and lost',
              'allyLoss',
            ),
          );
          logEvent(
            bully,
            'ganged',
            'Beat off ' + coalition.length + ' cats ganging up on ' + (bully.fem ? 'her' : 'him'),
            'won',
          );
          gain(bully, prize);
          bully.dom += 1;
          coalition.forEach(cat => {
            hurt(cat, fightCost / coalition.length, prize);
            stressEvent(cat, 'fight');
            cat.dom -= 0.7;
          });
          lose(fightCost);
        }
        return;
      }
    }
    // No coalition: the hawk takes the prize (+0.25 dominance); each dove
    // backs down (-0.15) and records a half loss.
    gain(bully, prize);
    bully.dom += 0.25;
    doves.forEach(dove => {
      dove.dom -= 0.15;
      noteWin(bully, dove, 0.5);
      logEvent(dove, 'backed', 'Backed down and let ' + catName(bully) + ' take a meal', 'backed');
    });
    logEvent(
      bully,
      'took',
      'Took a meal by pushing ' + doves.length + (doves.length > 1 ? ' cats' : ' cat') + ' aside',
      'took',
    );
    return;
  }

  // Two or more hawks: a fight. Each hawk's chance to win is proportional
  // to exp(2.2 * fighting ability + 0.15 * dominance).
  S.fights++;
  addNoise(hawks[0].x, hawks[0].y, 6);
  for (const hawk of hawks) view.say(hawk, 'hiss');
  view.scuffle(hawks);
  let totalWeight = 0;
  const winWeights = hawks.map(hawk => {
    const weight = Math.exp(2.2 * fightAbility(hawk) + 0.15 * hawk.dom);
    totalWeight += weight;
    return weight;
  });
  let remaining = SR() * totalWeight,
    winner = hawks[hawks.length - 1];
  for (let i = 0; i < hawks.length; i++) {
    remaining -= winWeights[i];
    if (remaining <= 0) {
      winner = hawks[i];
      break;
    }
  }
  // The winner takes the prize (+1 dominance). Each loser pays the cost in
  // injury, may pass or catch FeLV by the bite, drops 1 in dominance, and
  // records a full loss.
  gain(winner, prize);
  winner.dom += 1;
  const losers = hawks.filter(hawk => hawk !== winner);
  logEvent(winner, 'fw', 'Won a fight against ' + losers.map(catName).join(', '), 'won');
  losers.forEach(loser => logEvent(loser, 'fl', 'Lost a fight to ' + catName(winner), 'lost'));
  for (const loser of losers) {
    hurt(loser, fightCost, prize);
    bite(winner, loser);
    loser.dom -= 1;
    lose(fightCost);
    noteWin(winner, loser, 1);
  }
}
