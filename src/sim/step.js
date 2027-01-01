//# step(): one tick of the whole world.
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

// @ts-check
import {
  TY,
  TW,
  TH,
  DAY,
  PREY_V,
  PREY_WATER,
  BADLY_THIRSTY,
  BIRD_VALUE,
  RAT_VALUE,
  BIG_RAT_VALUE,
  RUSH_SPEED,
  BOUT,
  MK,
  P,
  PRIOR,
  PREF,
  SR,
  rnd,
  clamp,
  gauss,
  TICK_SCALE,
  clockTicks,
  PAUSE,
} from './constants.js';
import { view } from './view-hooks.js';
import { S, busy } from './shared-state.js';
import { roadAt } from './map/terrain.js';
import { LY, ROADS, BRIDGES, MM, DG, W, H, K } from './map/tiles.js';
import {
  tileOf,
  tileOrigin,
  gridAt,
  roadIdx,
  inRoad,
  inMeadow,
  crossesWater,
  route,
  crossesRoad,
  patchAt,
  inWoods,
  water,
  deepWater,
} from './routing.js';
import {
  weatherStep,
  WEATHER_WETNESS,
  wetNow,
  climateProfile,
  coldNow,
  heatNow,
  RAT_CAPACITY,
  inCrop,
  inPile,
  dangerGridIndex,
  inHedge,
  nearBuilt,
  wildGround,
  coyoteWaypoint,
  inShed,
  atTree,
  safeSpot,
  refuge,
  seas,
  seasonValue,
  yearPhase,
  nightStart,
  night,
  trafficNow,
  dayNumber,
  fieldSpot,
} from './weather.js';
import {
  catGrid,
  preyGrid,
  wildGrid,
  peopleGrid,
  walkerGrid,
  coyoteGrid,
  nearList,
  fillAgents,
  fillGrid,
  removeFromGrid,
  near,
} from './spatial-grid.js';
import {
  sightRange,
  hearingRange,
  tiredness,
  threatRange,
  napLen,
  newCat,
  homeSpot,
  sheltered,
  spawnPrey,
  newPrey,
  preyKind,
  catName,
  logEvent,
  hasPlotArmor,
  friend,
} from './cats.js';
import {
  classify,
  kidGenes,
  kidCoat,
  BODY_RESERVE,
  KITTEN_BODY_RESERVE,
  PREGNANT_RESERVES,
} from './genetics.js';
import { isTom, sameLine, pickDadFrom, tomFight } from './toms-and-queens.js';
import { WILD_START_COUNTS, WILD_KINDS, WILD, coverNear, denSpot, spawnWild } from './wildlife.js';
import {
  infectURI,
  catFluRateScale,
  infectFeLV,
  catFluImmunityTicks,
  immunityFactor,
  contact,
  felvLitterLoss,
  thinOf,
  fatOf,
  fertility,
  desperation,
  YEAR,
  NEST_A,
  WEAN_A,
  ADULT,
  BREED,
  finishMove,
  youngOf,
  momConfront,
  findNest,
  litterOf,
  isIdle,
  poseFor,
  bump,
  PALATABILITY,
  eatingPalatability,
  setEatingPalatability,
  appetite,
  gain,
  hurt,
  startleAwake,
  STOCK_CAP,
} from './disease-and-life-cycle.js';
import { CAT_NAMES } from './names.js';
import {
  NEIGHBOR_RANGE,
  ANIMAL_CONTROL_POLICY,
  complaintThreshold,
  annoyanceTotal,
  neighborComplains,
} from './people.js';
import { wallBetween, learnAll, look, dailyPrune } from './knowledge.js';
import { spawnRat, ratStep } from './rats.js';
import {
  rabbitStep,
  addRabbits,
  rabbitMeal,
  rabbitRemains,
  loseRabbit,
  catchRabbit,
} from './rabbits.js';
import {
  caretakerLifeDay,
  vacateHouse,
  caretakerLog,
  updateFoodScale,
  bowlsInUse,
  updateBowls,
} from './caretaker-lives.js';
import { carerOf, tameTo, trustAdd, carerHands } from './trust.js';
import { coyoteStress, stressEvent, stressFriendsOf, updateStress } from './stress.js';
import { woodsCover } from './season-looks.js';
import { standing, resolveContest } from './contests.js';
import { choose } from './decisions.js';
import { envOf, underCover, nearestDry, unstick, moveAround } from './movement.js';
import { freePerch, roomAt } from './resting-spots.js';
import { archiveAdd, leaveBody, bodyNear, archiveDeath } from './archive.js';
import { overlayGrids, record, RECORD_EVERY } from './overlays-and-records.js';

// Comments below that give an amount, a chance, or a time in ticks mean ticks
// of a 600-tick day where the code uses TICK_SCALE, clockTicks() or one of
// the fractions here, and plain ticks otherwise (walking, chases, and what an
// animal does on the spot). See constants.js.
//
// What is left after one tick of things that fade by a share of themselves:
const FEAR_LEFT = 0.998 ** TICK_SCALE, // a mouse's fear
  EMPTY_PLACE_LEFT = 0.99985 ** TICK_SCALE, // the pull of empty territory
  RANK_LEFT = 0.9995 ** TICK_SCALE; // a cat's rank

// How long a coyote, fox, raccoon, opossum, or skunk stays on the map at
// night, as a share of the night, before it heads home. They only pass
// through: when a day went from 600 to 1,200 ticks and they stayed all night,
// they covered twice the ground and coyotes killed about 7 times as many cats
// (NOTES.md, 2026-12-22). The share is a tuning guess.
const NIGHT_OUT = 0.5;
// one animal's stay, in ticks: 30% more or less than that
const nightVisitTicks = () => NIGHT_OUT * rnd(0.7, 1.3) * (1 - nightStart()) * DAY;

// Weather, snow, the harvest, rain days, floods, and rain spoiling
// bowl food.
function updateWeatherAndGround() {
  // weather: a few states that persist for a while; the climate slider tilts it wetter or drier
  if (P.wx) weatherStep();
  else S.wxs = 0;
  // wetness eases 1% a tick toward the sky's
  S.wet += (WEATHER_WETNESS[S.wxs] - S.wet) * 0.01 * TICK_SCALE;
  // Snow. In winter, and in the weeks either side of it in snowy
  // climates (year share over 0.69 or under 0.05), each day is a snow day
  // with the climate's snow chance (40% of it outside winter). Snow falls
  // while it is wet, building 0.002 x wetness a tick; it melts 0.0002 a
  // tick in winter and 0.0012 otherwise, 90% of the melt soaking the
  // ground. The ground (S.soak) also soaks up rain outside winter and
  // dries 0.0006 a tick; over 0.7 the streams flood.
  const winter = seas() === 3,
    yearShare = yearPhase(),
    shoulder =
      climateProfile().snow >= 0.5 && yearShare >= 0 && (yearShare > 0.69 || yearShare < 0.05);
  if (S.tick % DAY === 0)
    S.snowDay = SR() < climateProfile().snow * (winter ? 1 : shoulder ? 0.4 : 0);
  const snowing = (winter || shoulder) && S.wet > 0.25 && !!S.snowDay;
  S.snowing = snowing;
  if (snowing) S.snow = Math.min(1, S.snow + 0.002 * S.wet * TICK_SCALE);
  else if (S.snow > 0) {
    const melt = Math.min(S.snow, (winter ? 0.0002 : 0.0012) * TICK_SCALE);
    S.snow -= melt;
    S.soak = Math.min(1, S.soak + melt * 0.9);
  }
  S.soak = clamp(S.soak + (S.wet > 0.25 && !winter ? 0.0015 * S.wet : -0.0006) * TICK_SCALE, 0, 1);
  // the harvest: the grain field is cut a couple of days into autumn and grows back in spring
  {
    // (2 days into autumn, half the mice in the crop die)
    const season = seas(),
      intoSeason = S.tick % (P.slen * DAY);
    if (season === 2 && intoSeason > 2 * DAY && !S.harvested) {
      S.harvested = true;
      S.harvests++;
      let killed = 0;
      for (const mouse of S.prey)
        if (!mouse.bird && !mouse.rabbit && !mouse.gone && inCrop(mouse.x, mouse.y) && SR() < 0.5) {
          mouse.gone = 1;
          killed++;
        }
      S.harvestKills += killed;
      if (!busy) view.paintBg();
    } else if (season === 0 && S.harvested) {
      S.harvested = false;
      if (!busy) view.paintBg();
    }
    if (season !== S.lastSeason) {
      S.lastSeason = season;
      S.seasonLog = season;
    }
  }
  if (S.wet > 0.3 && S.lastRainDay !== dayNumber()) {
    S.lastRainDay = dayNumber();
    S.rainDays++;
  }
  // a flood starts when the ground is soaked past 0.7: cats in the new
  // water move to dry ground, and mice in it drown
  {
    const flooding = S.soak > 0.7;
    if (flooding !== S.flood) {
      S.flood = flooding;
      if (flooding) {
        for (const cat of S.cats)
          if (water(cat.x, cat.y)) {
            [cat.x, cat.y] = nearestDry(cat.x, cat.y);
          }
        for (const mouse of S.prey)
          if (!mouse.bird && !mouse.rabbit && !mouse.gone && water(mouse.x, mouse.y)) {
            mouse.gone = 1;
            S.drowned++;
          }
      }
    }
  }
  // rain spoils bowl food: 0.15% x wetness of what is left, each tick
  if (S.wet > 0.3)
    for (const bowl of S.act) {
      const lost = bowl.stock * 0.0015 * S.wet * TICK_SCALE;
      bowl.stock -= lost;
      S.spoiled += lost;
    }
}
// Bowls and scrap piles that refill by themselves (bowls only with
// caretakers off).
/** @param {number} supply */
function refillUntendedFood(supply) {
  // with no caretakers the bowls refill by themselves, unless that is switched off too (then they stay empty)
  // (each bowl gets its share of the supply each tick, up to 70). Scrap
  // piles refill 0.4 a tick, up to 30.
  if (!P.care)
    for (const bowl of S.act) {
      bowl.stock = P.autoBowls
        ? Math.min(70, bowl.stock + ((supply * P.share) / bowlsInUse(bowl.ti)) * TICK_SCALE)
        : 0;
      bowl.water = 1;
    }
  if (P.scraps)
    for (const pile of S.dumps) pile.stock = Math.min(30, pile.stock + 0.4 * TICK_SCALE);
}
// How close, in px, a fast-moving cat comes before a bird takes off. A guess:
// the sim has no scale in meters, so the 8 m or so at which city birds take
// off from a person can't be converted. Halved from 60 on 2026-12-28, with
// BIRD_FLIGHT, and birds doubled, to bring the birds killed per cat into the
// published range, 23 to 46 a year (Loss 2013;
// notes/2026-12-28-calmer-more-numerous-birds.md).
const BIRD_SCARE_DISTANCE = 30;
// New birds by day, per patch per 600-a-day tick, before rain and season. A
// guess, doubled from 0.08 on 2026-12-28 (same note).
const BIRD_ARRIVALS = 0.16;
// How far a scared bird flies, on average, in px. City birds flew about 23 m
// (standard deviation 26; preprint, doi 10.21203/rs.3.rs-3677253/v1), nearly 3
// times the 8 m or so at which they take off from a person (8.7 m in Madrid,
// doi 10.1016/j.scitotenv.2022.154401). The sim has no scale in meters, so
// this keeps the ratio to BIRD_SCARE_DISTANCE.
const BIRD_FLIGHT = 85;
// A bird scared by a cat flies away from it, give or take 0.8 radians, and
// lands on dry ground off the road. Flights vary like an exponential, whose
// standard deviation equals its mean, as in the study. Cats hunting it lose
// it. False if the flight leaves the map
// (notes/2026-12-25-scared-birds-land-again.md).
/**
 * @param {Prey} bird
 * @param {Cat} cat
 */
function birdLandsAgain(bird, cat) {
  const away = Math.atan2(bird.y - cat.y, bird.x - cat.x);
  let landed = false;
  for (let tries = 0; tries < 6 && !landed; tries++) {
    const flight = -Math.log(1 - SR()) * BIRD_FLIGHT,
      angle = away + rnd(-0.8, 0.8),
      x = bird.x + Math.cos(angle) * flight,
      y = bird.y + Math.sin(angle) * flight;
    if (x < 5 || y < 5 || x > W - 5 || y > H - 5) break;
    if (water(x, y) || inRoad(x, y)) continue;
    bird.x = bird.wx = x;
    bird.y = bird.wy = y;
    landed = true;
  }
  for (const hunter of S.cats)
    if (hunter.tgt && hunter.tgt.k === 'prey' && hunter.tgt.p === bird) hunter.tgt = null;
  return landed;
}
// Mice, birds, and rabbits for one tick: each moves, flees, breeds, or
// dies; mice wander in from the map edge; new birds arrive by day.
/**
 * @param {boolean} isNight
 * @param {number} tileCount
 */
function updatePrey(isNight, tileCount) {
  // mice breed per patch and habitat (hedges count as cover, like woods); birds visit, often at ponds
  {
    // Habitats: 0 meadow, 1 cover (woods, hedges, piles), 2 open ground,
    // 3 crop. capacityScale x S.KZ is how many mice each patch's habitat
    // holds; miceCount is how many it has now.
    const capacityScale = (MK * P.food * (1 - P.share)) / 0.4,
      miceCount = new Float32Array(tileCount * 4),
      /** @type {(prey: Prey) => number} */
      habitatNow = prey =>
        inCrop(prey.x, prey.y)
          ? 3
          : inMeadow(prey.x, prey.y)
            ? 0
            : inWoods(prey.x, prey.y) || prey.hedge || prey.hid
              ? 1
              : 2,
      /** @type {(prey: Prey) => number} */
      habitatOf = prey => prey.z ?? (prey.z = habitatNow(prey));
    // S.KZ, built once: each patch's habitat weights, from a 10 px sample
    // grid (densities 3 meadow, 2 cover, 0.8 open, 3.5 crop per cell)
    if (!S.KZ) {
      S.KZ = new Float32Array(tileCount * 4);
      const density = [3, 2, 0.8, 3.5];
      for (let tileIndex = 0; tileIndex < tileCount; tileIndex++) {
        const [originX, originY] = tileOrigin(tileIndex);
        for (let y = 5; y < TH; y += 10)
          for (let x = 5; x < TW; x += 10) {
            const X = originX + x,
              Y = originY + y;
            if (inRoad(X, Y) || water(X, Y) || gridAt(MM, X, Y) === 3) continue;
            const habitat = inCrop(X, Y)
              ? 3
              : inMeadow(X, Y)
                ? 0
                : inWoods(X, Y) || inHedge(X, Y)
                  ? 1
                  : 2;
            S.KZ[tileIndex * 4 + habitat] += density[habitat] * 100;
          }
      }
      for (let i = 0; i < S.KZ.length; i++) S.KZ[i] /= 868000;
    }
    for (const prey of S.prey)
      if (!prey.bird && !prey.rat && !prey.rabbit && !prey.gone)
        miceCount[tileOf(prey.x, prey.y) * 4 + habitatOf(prey)]++;
    // the danger grid fades 1.5% every 10 ticks
    if (S.tick % clockTicks(10) === 0) for (let i = 0; i < DG.length; i++) DG[i] *= 0.985;
    const born = [],
      inflow = [];
    for (const prey of S.prey) {
      if (prey.gone) continue;
      // A bird stays 200 to 500 ticks, hopping 0.3 px a tick between spots
      // within 20 px. It flies off when a fast-moving cat (over 1.3 px a
      // tick, not in a hedge) comes within 16 to 30 px, or, 8% of the time
      // each tick, when any cat is within 16 px. It lands again nearby, or
      // leaves for good if its flight takes it off the map.
      if (prey.bird) {
        prey.life--;
        let threat = /** @type {Cat | null} */ (null);
        near(catGrid, prey.x, prey.y, BIRD_SCARE_DISTANCE, (c, d2) => {
          const fast = (c.v || 0) > 1.3 && !c.inH;
          if (fast ? d2 > 256 && d2 < BIRD_SCARE_DISTANCE ** 2 : d2 < 256 && SR() < 0.08) {
            threat = c;
            return false;
          }
        });
        if (threat && prey.life > 0 && birdLandsAgain(prey, threat)) continue;
        if (threat || prey.life <= 0) {
          prey.gone = 1;
          if (threat) S.birdsGone++;
          continue;
        }
        if (Math.hypot(prey.x - prey.wx, prey.y - prey.wy) < 2) {
          prey.wx = clamp(prey.x + rnd(-20, 20), 5, W - 5);
          prey.wy = clamp(prey.y + rnd(-20, 20), 5, H - 5);
          if (water(prey.wx, prey.wy) || inRoad(prey.wx, prey.wy)) {
            prey.wx = prey.x;
            prey.wy = prey.y;
          }
        }
        const dist = Math.hypot(prey.wx - prey.x, prey.wy - prey.y) || 1;
        prey.x += ((prey.wx - prey.x) / dist) * Math.min(0.3, dist);
        prey.y += ((prey.wy - prey.y) / dist) * Math.min(0.3, dist);
        prey.h = Math.atan2(prey.wy - prey.y, prey.wx - prey.x);
        continue;
      }
      if (prey.rat) {
        ratStep(/** @type {Rat} */ (prey), isNight);
        continue;
      }
      if (prey.rabbit) {
        rabbitStep(/** @type {Rabbit} */ (prey), isNight);
        continue;
      }
      // ---- a mouse ----
      // its habitat is looked up again every 20 ticks
      if ((S.tick + prey.id) % 20 === 0) {
        prey.hedge = inHedge(prey.x, prey.y);
        prey.hid = inPile(prey.x, prey.y);
        prey.z = habitatNow(prey);
      }
      const habitat = habitatOf(prey),
        tileIndex = tileOf(prey.x, prey.y);
      // soaked meadow or crop can drown it; heavy rain sends it to its nest
      if (
        S.soak > 0.5 &&
        (habitat === 0 || habitat === 3) &&
        !prey.hid &&
        SR() < 0.0004 * S.soak * TICK_SCALE
      ) {
        prey.gone = 1;
        S.drowned++;
        continue;
      }
      if (S.wet > 0.5 && !prey.run && SR() < 0.02 * S.wet * TICK_SCALE) prey.nest = true;
      // Births and deaths. Capacity is x0.4 in a cut crop field; in winter,
      // x1.5 in cover and open ground, x0.7 in meadow and crop. Each tick a
      // mouse dies with chance (the season's death factor) / 8 days, plus 1%
      // per 100% its habitat is over capacity, and has young with chance
      // 0.6% x (the season's birth factor) x the room left.
      const capacity =
        capacityScale *
          S.KZ[tileIndex * 4 + habitat] *
          (habitat === 3 && S.harvested ? 0.4 : 1) *
          (seas() === 3 ? (habitat === 1 || habitat === 2 ? 1.5 : 0.7) : 1) +
        1e-9;
      if (
        SR() <
        seasonValue(climateProfile().mD, 1) / (8 * DAY) +
          (miceCount[tileIndex * 4 + habitat] > capacity
            ? 0.01 * (miceCount[tileIndex * 4 + habitat] / capacity - 1) * TICK_SCALE
            : 0)
      ) {
        prey.gone = 1;
        S.mDied = (S.mDied || 0) + 1;
        miceCount[tileIndex * 4 + habitat]--;
        continue;
      }
      if (
        SR() <
        0.006 *
          seasonValue(climateProfile().mB, 1) *
          (1 - miceCount[tileIndex * 4 + habitat] / capacity) *
          TICK_SCALE
      )
        born.push([prey.x + rnd(-10, 10), prey.y + rnd(-10, 10), prey.fear * 0.5]);
      // Fear and fleeing. It checks for the nearest cat within 45 px every
      // other tick (every tick while running). Fear fades 0.2% a tick. By
      // day it may rest in a nest, anywhere but on a road
      // (notes/2026-12-25-mice-nest-on-open-ground.md). It moves 0.3 px a
      // tick by day and 0.55 at night.
      let threat = /** @type {Cat | null} */ (null),
        threatDistSq = 1e9;
      const looksAround = prey.run || (S.tick + prey.id) % 2 === 0;
      if (looksAround)
        near(catGrid, prey.x, prey.y, 45, (c, d2) => {
          if (d2 < threatDistSq) {
            threatDistSq = d2;
            threat = c;
          }
        });
      prey.fear = (prey.fear || 0) * FEAR_LEFT;
      const dayShareNow = (S.tick % DAY) / DAY;
      if (isNight || dayShareNow < 0.08 || dayShareNow > nightStart() - 0.09) prey.nest = false;
      else if (!prey.run && !prey.nest && !inRoad(prey.x, prey.y) && SR() < 0.01 * TICK_SCALE)
        prey.nest = true;
      let speed = prey.nest ? 0 : isNight ? 0.55 : 0.3,
        goalX = prey.wx,
        goalY = prey.wy,
        // set together, or both null
        /** @type {number | null} */
        fleeX = null,
        fleeY = /** @type {any} */ (null);
      const fearScale = 1 + prey.fear;
      // It notices a cat within 40 px if the cat is moving fast (25 px if
      // the cat is in a hedge) or 12 px (6) if not, x(1 + fear), x0.75 at
      // night, down to x0.6 in rain; at night also a fox within 50 px or a
      // coyote within 60 px (x(1 + fear)).
      if (
        threat &&
        !prey.hid &&
        Math.sqrt(threatDistSq) <
          ((threat.v || 0) > 1.3 ? (threat.inH ? 25 : 40) : threat.inH ? 6 : 12) *
            fearScale *
            (isNight ? 0.75 : 1) *
            (1 - 0.4 * wetNow())
      ) {
        fleeX = threat.x;
        fleeY = threat.y;
      }
      if (looksAround && isNight && S.wild.length)
        for (const wild of nearList(wildGrid, prey.x, prey.y, 50 * fearScale)) {
          if (
            wild.kind === 'fox' &&
            Math.abs(wild.x - prey.x) < 50 * fearScale &&
            Math.abs(wild.y - prey.y) < 50 * fearScale
          ) {
            fleeX = wild.x;
            fleeY = wild.y;
            break;
          }
        }
      if (looksAround && isNight && S.coys.length)
        for (const coyote of nearList(coyoteGrid, prey.x, prey.y, 60 * fearScale)) {
          if (
            Math.abs(coyote.x - prey.x) < 60 * fearScale &&
            Math.abs(coyote.y - prey.y) < 60 * fearScale
          ) {
            fleeX = coyote.x;
            fleeY = coyote.y;
            break;
          }
        }
      if (fleeX !== null) prey.nest = false;
      // Fleeing: 2.2 px a tick, 40 px straight away, or to a pile within
      // 55 px on the far side from the threat; it costs 1.5 stamina a tick
      // (stamina comes back 0.25 a tick, up to 60), and each new scare adds
      // 1% fear.
      if (fleeX !== null && prey.stam > 0) {
        const dist = Math.hypot(prey.x - fleeX, prey.y - fleeY) || 1;
        goalX = prey.x + ((prey.x - fleeX) / dist) * 40;
        goalY = prey.y + ((prey.y - fleeY) / dist) * 40;
        {
          const layout = patchAt(prey.x, prey.y),
            [originX, originY] = tileOrigin(tileOf(prey.x, prey.y));
          for (const pile of layout.piles) {
            const px = originX + pile[0],
              py = originY + pile[1];
            if (
              Math.hypot(px - prey.x, py - prey.y) < 55 &&
              Math.hypot(px - fleeX, py - fleeY) > Math.hypot(px - prey.x, py - prey.y)
            ) {
              goalX = px;
              goalY = py;
              break;
            }
          }
        }
        speed = 2.2;
        prey.stam -= 1.5;
        if (!prey.run) prey.fear = Math.min(1, prey.fear + 0.01);
        prey.run = 1;
        prey.pauseT = S.tick + PAUSE;
      } else {
        // just out of danger: it stands still for a moment, unless on a road
        if (/** @type {number} */ (prey.pauseT) > S.tick && !inRoad(prey.x, prey.y)) speed = 0;
        prey.run = 0;
        prey.stam = Math.min(60, prey.stam + 0.25);
        if (Math.hypot(prey.x - prey.wx, prey.y - prey.wy) < 3) {
          // pick the next spot: never the road, rarely across it, and the warier the mouse (and the brighter the day) the more it sticks to cover
          // Of 5 random spots within 40 + 90 x fear px: a random score, -9
          // for crossing a road (95% of the time), + cover (x1.5 in a pile;
          // less at night, more when afraid), minus up to 3 x (0.4 + fear)
          // for danger.
          let best = null,
            bestScore = -1e9;
          const coverWeight = (isNight ? 0.3 : 1) * (0.3 + prey.fear),
            range = 40 + 90 * prey.fear;
          for (let i = 0; i < 5; i++) {
            const wx = prey.x + rnd(-range, range),
              wy = prey.y + rnd(-range, range);
            if (inRoad(wx, wy) || water(wx, wy)) continue;
            let score = SR();
            if (crossesRoad(prey.x, prey.y, wx, wy)) score -= SR() < 0.95 ? 9 : 0;
            if (inMeadow(wx, wy) || inCrop(wx, wy) || inWoods(wx, wy) || inHedge(wx, wy))
              score += coverWeight;
            if (inPile(wx, wy)) score += coverWeight * 1.5;
            score -= Math.min(3, DG[dangerGridIndex(wx, wy)]) * (0.4 + prey.fear);
            if (score > bestScore) {
              bestScore = score;
              best = [wx, wy];
            }
          }
          if (best) {
            prey.wx = best[0];
            prey.wy = best[1];
          } else {
            prey.wx = prey.x;
            prey.wy = prey.y;
          }
          // in winter, by day, 35% of the time it heads for the edge of a
          // shed or the house instead (within 300 px, not across a road)
          if (seas() === 3 && !isNight && SR() < 0.35) {
            const layout = patchAt(prey.x, prey.y),
              [originX, originY] = tileOrigin(tileOf(prey.x, prey.y)),
              spots = [
                ...layout.sheds.map(b => [
                  originX + b.x + b.w / 2,
                  originY + b.y + b.h / 2,
                  b.w / 2 + 8,
                  b.h / 2 + 8,
                ]),
                [originX + layout.house[0], originY + layout.house[1], 70, 55],
              ],
              spot = spots[Math.floor(rnd(0, spots.length))];
            const angle = rnd(0, 6.28),
              wx = spot[0] + Math.cos(angle) * spot[2],
              wy = spot[1] + Math.sin(angle) * spot[3];
            if (
              !inRoad(wx, wy) &&
              !water(wx, wy) &&
              !crossesRoad(prey.x, prey.y, wx, wy) &&
              Math.hypot(wx - prey.x, wy - prey.y) < 300
            ) {
              prey.wx = wx;
              prey.wy = wy;
            }
          }
        }
      }
      const dist = Math.hypot(goalX - prey.x, goalY - prey.y) || 1;
      let nextX = prey.x + ((goalX - prey.x) / dist) * Math.min(speed, dist),
        nextY = prey.y + ((goalY - prey.y) / dist) * Math.min(speed, dist);
      // it shies off a road 90% of the time (more when afraid), stepping
      // sideways instead; a car within 22 px kills a mouse on the road
      if (inRoad(nextX, nextY) && !inRoad(prey.x, prey.y) && SR() < 0.9 + 0.1 * prey.fear) {
        const stepX = nextX - prey.x,
          stepY = nextY - prey.y;
        /** @type {Point} */
        const sideA = [prey.x - stepY, prey.y + stepX],
          /** @type {Point} */
          sideB = [prey.x + stepY, prey.y - stepX];
        [nextX, nextY] = !inRoad(...sideA) ? sideA : !inRoad(...sideB) ? sideB : [prey.x, prey.y];
      }
      if (inRoad(prey.x, prey.y) && S.cars.length)
        for (const car of S.cars)
          if (Math.abs(car.x - prey.x) < 22 && Math.abs(car.y - prey.y) < 22) {
            prey.gone = 1;
            S.mouseRoadkill = (S.mouseRoadkill || 0) + 1;
            break;
          }
      if (water(nextX, nextY)) {
        prey.wx = prey.x;
        prey.wy = prey.y;
      } else {
        prey.x = nextX;
        prey.y = nextY;
      }
      prey.h = Math.atan2(goalY - prey.y, goalX - prey.x);
      // the map is a window onto a bigger countryside: a mouse that runs off the edge is gone, and another wanders in elsewhere along the edge
      if (prey.x < -8 || prey.x > W + 8 || prey.y < -8 || prey.y > H + 8) {
        prey.gone = 1;
        S.mOut = (S.mOut || 0) + 1;
        inflow.push(1);
      }
    }
    for (const [x, y, fear] of born)
      if (!water(x, y) && !inRoad(x, y))
        S.prey.push(newPrey(clamp(x, 4, W - 4), clamp(y, 4, H - 4), fear));
    for (const _ of inflow)
      for (let tries = 0; tries < 6; tries++) {
        const edge = Math.floor(rnd(0, 4)),
          depth = rnd(0, 90),
          x = edge === 0 ? depth : edge === 1 ? W - depth : rnd(0, W),
          y = edge === 2 ? depth : edge === 3 ? H - depth : rnd(0, H);
        if (inRoad(x, y) || water(x, y)) continue;
        const ix = x,
          iy = y;
        S.prey.push(newPrey(ix, iy, rnd(0, 0.2)));
        S.mIn = (S.mIn || 0) + 1;
        break;
      }
    // new mice appear at random: 0.03 a tick per patch at the default
    // food settings; new birds by day: 0.16 a tick per patch, fewer in
    // rain, by season; 45% of them by a pond
    for (let count = ((0.03 * tileCount * capacityScale) / MK) * TICK_SCALE; count > 0; count--)
      if (SR() < Math.min(1, count)) spawnPrey();
    addRabbits();
    if (P.birds && !isNight)
      for (
        let count =
          BIRD_ARRIVALS *
          tileCount *
          (1 - wetNow()) *
          seasonValue(climateProfile().birds, 1) *
          TICK_SCALE;
        count > 0;
        count--
      )
        if (SR() < Math.min(1, count)) {
          const tileIndex = Math.floor(rnd(0, tileCount)),
            [originX, originY] = tileOrigin(tileIndex),
            pond = LY[tileIndex].pond;
          let x, y;
          if (pond && SR() < 0.45) {
            const angle = rnd(0, 6.28);
            x = originX + pond.cx + Math.cos(angle) * (pond.rx + 8);
            y = originY + pond.cy + Math.sin(angle) * (pond.ry + 8);
          } else [x, y] = fieldSpot(tileIndex);
          if (!water(x, y) && !inRoad(x, y)) {
            const bird = newPrey(x, y, 0, true);
            bird.life = Math.floor(rnd(clockTicks(200), clockTicks(500)));
            S.prey.push(bird);
          }
        }
  }
}
// Cars: new ones start at either end of each road at random gaps (shorter
// at rush hours, longer in rain), drive along it and leave at the far end;
// S.busy keeps a slow running average of each road's traffic.
function updateTraffic() {
  // traffic along every road, heavier at rush hours
  if (P.road)
    ROADS.forEach((road, roadIndex) => {
      if (--S.nextCar[roadIndex] <= 0) {
        const direction = SR() < 0.5 ? 1 : -1;
        // its place and heading are set just below
        S.cars.push(
          /** @type {Car} */ ({
            ri: roadIndex,
            s: direction > 0 ? 0 : road.len,
            dir: direction,
            col: ['#c8d3da', '#3b6fd8', '#b33b3b', '#eaeaea', '#2c2c2c'][Math.floor(rnd(0, 5))],
          }),
        );
        // the next car comes 25 to 80 ticks later (x(1100 / length + 0.3) on
        // roads longer than about 1,570 px), divided by the Traffic setting,
        // the hour's traffic level, up to 20% less in rain, and the road's
        // own traffic factor
        S.nextCar[roadIndex] = Math.ceil(
          (rnd(25, 80) * Math.min(1, 1100 / road.len + 0.3)) /
            (P.traf * trafficNow() * (1 - 0.2 * wetNow()) * (road.tm || 1) * TICK_SCALE),
        );
      }
    });
  // cars move 22 px a tick (up to 15% slower in rain, 45% slower in
  // alleys), 9 px to the right of the road's center line
  for (const car of S.cars) {
    car.s += car.dir * 22 * (1 - 0.15 * wetNow()) * (ROADS[car.ri].k === 'alley' ? 0.55 : 1);
    const road = ROADS[car.ri],
      [x, y, angle] = roadAt(road, clamp(car.s, 0, road.len)),
      heading = car.dir > 0 ? angle : angle + Math.PI;
    car.hx = Math.cos(heading);
    car.hy = Math.sin(heading);
    car.x = x - car.hy * 9;
    car.y = y + car.hx * 9;
  }
  S.cars = S.cars.filter(car => car.s >= -30 && car.s <= ROADS[car.ri].len + 30 && P.road);
  // S.busy: each road's traffic, a running average (0.5% weight a tick, a
  // half-life of about 140 ticks) of cars on it, scaled down on roads
  // shorter than 1,100 px
  {
    const carsOnRoad = ROADS.map(() => 0);
    for (const car of S.cars) carsOnRoad[car.ri]++;
    for (let roadIndex = 0; roadIndex < ROADS.length; roadIndex++)
      S.busy[roadIndex] =
        (1 - 0.005 * TICK_SCALE) * S.busy[roadIndex] +
        0.005 * TICK_SCALE * carsOnRoad[roadIndex] * Math.min(1, 1100 / ROADS[roadIndex].len);
  }
}
// Coyotes: their weekly population change, leaving their dens at dusk,
// and each one's night of scavenging, hunting cats and prey, and going
// home when fed or at dawn.
/**
 * @param {boolean} isNight
 * @param {number} dayShare
 * @param {number} tileCount
 */
function updateCoyotes(isNight, dayShare, tileCount) {
  // coyotes: a population that grows when fed and shrinks when not
  // Once a week. S.coyN is how many coyotes go out each night. If over 60%
  // of last week's coyote-nights ended fed, it grows by a quarter (at least
  // 1, at most 4 per patch) half the time; under 30%, with none out, it
  // shrinks by a quarter. A map with none gets one back 35% of the time.
  if (S.tick % (7 * DAY) === 0) {
    const week = S.coyWeek,
      fedShare = week.nights ? week.fed / week.nights : 0,
      change = Math.max(1, Math.round(S.coyN * 0.25));
    if (fedShare > 0.6 && SR() < 0.5) S.coyN = Math.min(4 * tileCount, S.coyN + change);
    else if (week.nights && fedShare < 0.3 && !S.coys.length) S.coyN = Math.max(0, S.coyN - change);
    if (S.coyN === 0 && SR() < 0.35) S.coyN = 1;
    S.coyWeek = { nights: 0, fed: 0 };
  }
  // At dusk (in the first 2% of a day after nightfall) the coyotes leave
  // the dens of wild patches (up to 60% fewer in rain). Each needs about 6
  // units of food, times the season's predator factor, before it goes home.
  if (P.coyote && isNight && !S.coyOut && dayShare < nightStart() + 0.02) {
    S.coyOut = true;
    for (
      let i = 0,
        outCount = S.wildT.length
          ? Math.max(0, Math.round(S.coyN * (1 - 0.6 * wetNow())) - S.coys.length)
          : 0;
      i < outCount;
      i++
    ) {
      const tileIndex = S.wildT[Math.floor(rnd(0, S.wildT.length))],
        [originX, originY] = tileOrigin(tileIndex),
        layout = LY[tileIndex],
        rangeBottom = 620;
      S.coys.push({
        x: originX + layout.den[0] + rnd(-30, 30),
        y: originY + layout.den[1] + rnd(-20, 20),
        hx: originX + layout.den[0],
        hy: originY + layout.den[1],
        ox: originX,
        oy: originY,
        fb: rangeBottom,
        need: Math.round(6 * seasonValue(climateProfile().pred, 1)),
        until: S.tick + nightVisitTicks(),
        wx: originX + rnd(150, 950),
        wy: originY + rnd(60, rangeBottom),
      });
      coyoteWaypoint(S.coys[S.coys.length - 1]);
    }
    // only those out tonight count: rain keeps some in, which says nothing
    // about food
    S.coyWeek.nights += S.coys.length;
  }
  if (!isNight) S.coyOut = false;
  // Each coyote, each tick. It walks 1.6 px a tick on wild ground and 2.4
  // off it (it looks again every 5 ticks), and heads home at 2.4 when fed,
  // when its visit is over (coyote.until), at dawn, or when coyotes are turned off.
  for (const coyote of S.coys) {
    coyote.chase = null; // the cat it is after this tick
    let goalX = coyote.wx,
      goalY = coyote.wy,
      speed = 1.6;
    const onWildGround =
      (S.tick + coyote.id) % 5
        ? coyote._wg !== false
        : (coyote._wg = wildGround(coyote.x, coyote.y));
    if (!onWildGround) speed = 2.4;
    if (coyote.id == null) coyote.id = S.nid++;
    unstick(
      coyote,
      coyote.need <= 0 ? coyote.hx : coyote.wx,
      coyote.need <= 0 ? coyote.hy : coyote.wy,
      300,
    );
    if (coyote.need <= 0 || S.tick > coyote.until || !isNight || !P.coyote) {
      goalX = coyote.hx;
      goalY = coyote.hy;
      speed = 2.4;
      if (Math.hypot(coyote.x - coyote.hx, coyote.y - coyote.hy) < 15) {
        coyote.gone = 1;
        if (coyote.need <= 0) S.coyWeek.fed++;
      }
    } else if (bodyNear(coyote.x, coyote.y, 260)) {
      // a body within 260 px comes first: it eats 0.3 a tick (3 = 1 unit of
      // need)
      const [body, dist] = /** @type {[Remains, number]} */ (bodyNear(coyote.x, coyote.y, 260));
      goalX = body.x;
      goalY = body.y;
      speed = 2.2;
      if (dist < 10) {
        const bite = Math.min(0.3, body.food);
        body.food -= bite;
        coyote.need -= bite / 3;
        speed = 0;
        S.scavC = (S.scavC || 0) + bite;
      }
    } else {
      // Otherwise it hunts the nearest cat or prey within 170 px, by distance
      // weighted x1.5 for cats and x0.6 for prey, so prey is preferred. For a
      // cat every limit below is on the weighted distance, so 170, 50, and 30 px
      // mean 113, 33, and 20 px of ground. It passes over a cat within 45 px of a building, on a road, in a safe spot,
      // across a road, water, or wall, in a hedge (unless within 30 px), beyond
      // 50 px when the coyote is off wild ground, or in the woods beyond 170 x
      // (1 - 0.45 x the woods' leaf cover). It skips birds and rabbits that
      // just got away.
      // a cat (isCat) or prey
      let target = /** @type {any} */ (null),
        bestDist = 170,
        isCat = false;
      near(catGrid, coyote.x, coyote.y, 170, (cat, d2) => {
        const dist = Math.sqrt(d2) * 1.5;
        if (
          dist < bestDist &&
          (onWildGround || dist < 50) &&
          !(cat._wd && dist > 170 * (1 - 0.45 * woodsCover())) &&
          !nearBuilt(cat.x, cat.y, 45) &&
          !inRoad(cat.x, cat.y) &&
          !safeSpot(cat) &&
          (!cat.inH || dist < 30) &&
          !crossesRoad(coyote.x, coyote.y, cat.x, cat.y) &&
          !crossesWater(coyote.x, coyote.y, cat.x, cat.y) &&
          !wallBetween(coyote.x, coyote.y, cat.x, cat.y)
        ) {
          bestDist = dist;
          target = cat;
          isCat = true;
        }
      });
      near(preyGrid, coyote.x, coyote.y, 170, (prey, d2) => {
        if (prey.bird || (prey.rabbit && /** @type {number} */ (prey.safeUntil) > S.tick)) return;
        const dist = Math.sqrt(d2) * 0.6;
        if (dist < bestDist) {
          bestDist = dist;
          target = prey;
          isCat = false;
        }
      });
      // The chase is 2.9 px a tick. Within 7 px: a cat dies (a hero cat with
      // Plot armor on gets away 85% of the time); a rabbit is caught 40% of the time if
      // young, 3% if grown (sources: docs/SOURCES.md, area 4; rabbit odds are
      // tuning guesses); a mouse 40% of the time, which scares mice within 50
      // px, otherwise it jumps up to 25 px away.
      if (target) {
        if (isCat) coyote.chase = target;
        goalX = target.x;
        goalY = target.y;
        speed = 2.9;
        const realDist = isCat ? bestDist / 1.5 : bestDist / 0.6;
        if (realDist < 7) {
          // a coyote that reaches a cat kills it (contact rules and sources: docs/SOURCES.md, area 4)
          if (isCat) {
            if (hasPlotArmor(target) && SR() < 0.85) {
              logEvent(target, 'coyx', 'Cornered by a coyote, but slipped away');
              coyote.need = 0;
            } else {
              target.dead = 'Coyote';
              coyote.need -= 6;
            }
          } else if (target.rabbit) {
            // a rabbit counts for more than a mouse and less than a cat; it is harder to catch once grown (tuning guesses)
            if (catchRabbit(target, target.grown ? 0.03 : 0.4, 'coyote'))
              coyote.need -= target.grown ? 4 : 2;
          } else if (SR() < 0.4) {
            target.gone = 1;
            coyote.need -= 1;
            S.coyMice++;
            near(preyGrid, target.x, target.y, 50, other => {
              if (!other.bird) other.fear = Math.min(1, (other.fear || 0) + 0.12);
            });
          } else {
            const jumpX = target.x + rnd(-25, 25),
              jumpY = target.y + rnd(-25, 25);
            if (!inRoad(jumpX, jumpY) && !water(jumpX, jumpY)) {
              target.x = jumpX;
              target.y = jumpY;
            }
          }
        }
      } else if (Math.hypot(coyote.x - coyote.wx, coyote.y - coyote.wy) < 12)
        coyoteWaypoint(coyote);
    }
    if (!coyote.gone) {
      const dist = Math.hypot(goalX - coyote.x, goalY - coyote.y) || 1;
      const [nextX, nextY] = moveAround(
        coyote.x,
        coyote.y,
        coyote.x + ((goalX - coyote.x) / dist) * Math.min(speed, dist),
        coyote.y + ((goalY - coyote.y) / dist) * Math.min(speed, dist),
        goalX,
        goalY,
        coyote,
      );
      coyote.x = nextX;
      coyote.y = nextY;
      coyote.h = Math.atan2(goalY - coyote.y, goalX - coyote.x);
    }
  }
  S.coys = S.coys.filter(coyote => !coyote.gone);
}
// The other wild animals: weekly population change for raccoons,
// opossums, and skunks; caretakers who take bowls in at night; animals
// leaving their dens at dusk; and the odd loose dog by day.
/**
 * @param {boolean} isNight
 * @param {number} dayShare
 * @param {number} tileCount
 */
function releaseWildAnimals(isNight, dayShare, tileCount) {
  // bowl raiders and foxes come out at dusk from the woods (raccoons also from the scraps) and go home before dawn;
  // their numbers rise when they eat well and fall when they don't, like the coyotes'
  if (S.tick % (7 * DAY) === 0 && S.tick)
    for (let tileIndex = 0; tileIndex < tileCount; tileIndex++) {
      const week = S.wweek[tileIndex],
        fedShare = week.nights ? week.fed / week.nights : 0;
      // Kinds 0 to 2 are raccoon, opossum, and skunk (WILD_KINDS). In each
      // patch, if over 60% of last week's animal-nights ended fed, each kind
      // the patch has gains one half the time (at most 4 raccoons, 3 of the
      // others); under 30%, it loses one (not if weather or winter kept them
      // all in); at zero it comes back a quarter of the time.
      for (const kindIndex of [0, 1, 2]) {
        if (!(WILD_START_COUNTS[LY[tileIndex].kind] || WILD_START_COUNTS.farm)[kindIndex]) continue;
        if (fedShare > 0.6 && SR() < 0.5)
          S.wpop[tileIndex][kindIndex] = Math.min(
            kindIndex === 0 ? 4 : 3,
            S.wpop[tileIndex][kindIndex] + 1,
          );
        else if (week.nights && fedShare < 0.3 && S.wpop[tileIndex][kindIndex] > 0)
          S.wpop[tileIndex][kindIndex]--;
        else if (!S.wpop[tileIndex][kindIndex] && SR() < 0.25) S.wpop[tileIndex][kindIndex] = 1;
      }
      // a caretaker whose bowls get raided a lot starts taking them in at dusk
      const caretaker = S.carers && S.carers[tileIndex];
      if (caretaker && !caretaker.pickup && week.raids >= 8 && P.care) {
        caretaker.pickup = true;
        caretakerLog(caretaker, 'Started taking the bowls in at dusk because of night raiders');
      }
      S.wweek[tileIndex] = { nights: 0, fed: 0, raids: 0 };
    }
  if (isNight && !S.wildOut && dayShare < nightStart() + 0.02) {
    S.wildOut = true;
    for (let tileIndex = 0; tileIndex < tileCount; tileIndex++) {
      // At dusk: a caretaker who takes the bowls in, and is there to do it,
      // holds back 80% of each bowl's food until morning.
      const caretaker = S.carers && S.carers[tileIndex];
      if (
        P.care &&
        caretaker &&
        caretaker.pickup &&
        !caretaker.vacant &&
        !(/** @type {number} */ (caretaker.away) >= dayNumber())
      )
        for (const bowl of S.act)
          if (bowl.ti === tileIndex) {
            bowl.stash = (bowl.stash || 0) + bowl.stock * 0.8;
            bowl.stock *= 0.2;
          }
      // Each animal of each kind (3 is fox) comes out with chance (1 - 0.5 x
      // wetness) x (1 - torpor): raccoons and skunks stay in with the season's
      // torpor share (skunks x1.1), opossums with half of it. In fall (season
      // 2) a raccoon starts 40% of its need short, so it eats more. In seasons
      // whose predator factor is over 1, an extra fox comes out with chance
      // (factor - 1).
      for (const kindIndex of [0, 1, 2, 3]) {
        if ((kindIndex < 3 && !P.raid) || (kindIndex === 3 && !P.pred)) continue;
        const torpor =
            kindIndex === 0 || kindIndex === 2
              ? Math.min(1, seasonValue(climateProfile().torpor, 0) * (kindIndex === 2 ? 1.1 : 1))
              : kindIndex === 1
                ? seasonValue(climateProfile().torpor, 0) * 0.5
                : 0,
          foxFactor = kindIndex === 3 ? seasonValue(climateProfile().pred, 1) : 1;
        let outCount = 0;
        for (let i = 0; i < S.wpop[tileIndex][kindIndex]; i++)
          if (SR() < (1 - 0.5 * wetNow()) * (1 - torpor)) {
            const [x, y] = denSpot(tileIndex, WILD_KINDS[kindIndex]);
            spawnWild(WILD_KINDS[kindIndex], tileIndex, x, y, nightVisitTicks());
            outCount++;
            if (kindIndex === 0 && seas() === 2)
              S.wild[S.wild.length - 1].full = -WILD.raccoon.need * 0.4;
          }
        if (kindIndex === 3 && foxFactor > 1 && SR() < foxFactor - 1) {
          const [x, y] = denSpot(tileIndex, 'fox');
          spawnWild('fox', tileIndex, x, y, nightVisitTicks());
        }
        if (kindIndex < 3) S.wweek[tileIndex].nights += outCount;
      }
    }
  }
  // Bowls taken in for the night go back out in the morning, with all that was
  // in them at dusk. A limit of STOCK_CAP here threw food away, as the rounds
  // fill bowls past it for a big colony or in the cold
  // (notes/2026-12-31-simulation-bugs.md).
  if (!isNight && S.wildOut)
    for (const bowl of S.act)
      if (bowl.stash) {
        bowl.stock += bowl.stash;
        bowl.stash = 0;
      }
  if (!isNight) S.wildOut = false;
  // a loose dog now and then in the suburbs and industrial lots, by day
  // by day, a loose dog appears in a suburb or industrial patch with chance
  // 0.3 per day, at a patch edge, for 300 to 700 ticks
  const daylightTicks = (nightStart() + 0.03) * DAY;
  if (P.pred && !isNight)
    for (let tileIndex = 0; tileIndex < tileCount; tileIndex++) {
      const landscape = LY[tileIndex].kind;
      if ((landscape === 'suburb' || landscape === 'ind') && SR() < 0.3 / daylightTicks) {
        const [originX, originY] = tileOrigin(tileIndex),
          edge = Math.floor(rnd(0, 4)),
          x = edge === 0 ? originX + 5 : edge === 1 ? originX + TW - 5 : originX + rnd(50, 950),
          y = edge === 2 ? originY + 5 : edge === 3 ? originY + TH - 5 : originY + rnd(50, 600);
        if (!water(x, y) && !inRoad(x, y))
          spawnWild('dog', tileIndex, x, y, rnd(clockTicks(300), clockTicks(700)));
      }
    }
}
// A dog looks for a cat to chase. Every 10 ticks it may give chase to a cat
// within range px (not nesting, safe, or across water or a wall). Chance
// x0.6 of: drive (0.3 to start) x trigger (1 if the cat runs, 0.5 if it
// walks within 50 px, else 0.12; 0.05 sitting, 0.03 asleep) x (1 - 0.85 x
// familiarity), x1.4 with another dog within 80 px. A dog resting at food
// guards it: at least 0.25 + 0.6 x drive, whatever the cat does. A chased
// cat fears that dog for 10 days.
/**
 * @param {any} animal the dog
 * @param {number} range
 */
function dogLooksForCat(animal, range) {
  if ((S.tick + animal.id) % clockTicks(10) === 0) {
    const drive = animal.drive ?? 0.3,
      pack = S.wild.some(
        other =>
          other !== animal &&
          other.kind === 'dog' &&
          Math.abs(other.x - animal.x) < 80 &&
          Math.abs(other.y - animal.y) < 80,
      ),
      guard = !!animal.food && animal.rest > 0;
    near(catGrid, animal.x, animal.y, range, (cat, d2) => {
      if (
        cat.dead ||
        cat.nest ||
        safeSpot(cat) ||
        crossesWater(animal.x, animal.y, cat.x, cat.y) ||
        wallBetween(animal.x, animal.y, cat.x, cat.y) ||
        (animal.scared > S.tick && cat.age < WEAN_A * 1.5)
      )
        return;
      const dist = Math.sqrt(d2),
        // running from something, not going to a person for food ('care', 'walk')
        // or waiting at a road, nor on its quicker way to food, water, or bed
        // (c.pace; startMove)
        running =
          cat.fl === 'hum' ||
          cat.fl === 'coy' ||
          cat.fl === 'wild' ||
          cat.v > cat.tr.spd * (cat.pace ?? 1) * 1.2,
        trigger = running ? 1 : cat.sleep ? 0.03 : cat.moving ? (dist < 50 ? 0.5 : 0.12) : 0.05;
      let chaseChance =
        drive * trigger * (1 - 0.85 * (animal.known?.get(cat.id) || 0)) * (pack ? 1.4 : 1);
      if (guard) chaseChance = Math.max(chaseChance, 0.25 + 0.6 * drive);
      if (SR() < chaseChance * 0.6) {
        animal.chase = cat;
        animal.ct = 0;
        animal.rest = 0;
        (cat.dogFear || (cat.dogFear = new Map())).set(animal.id, S.tick + 10 * DAY);
        logEvent(cat, 'dogchase', 'Chased by a dog');
        return false;
      }
    });
  }
}
// One tick for each wild animal (raiders, foxes, dogs): where it heads,
// what it eats, or attacks, and its step there.
/** @param {boolean} isNight */
function moveWildAnimals(isNight) {
  for (const animal of S.wild) {
    const species = /** @type {Record<string, any>} */ (WILD)[animal.kind];
    animal.age++;
    let goalX = animal.wx,
      goalY = animal.wy,
      speed = species.sp;
    const raider =
      animal.kind === 'raccoon' || animal.kind === 'opossum' || animal.kind === 'skunk';
    if ((raider && !P.raid) || (!raider && !P.pred)) {
      animal.gone = 1;
      continue;
    }
    // At dawn, or when its time is up (animal.life), it goes home at 1.3x speed; a
    // raider first picks the nearest cover within 200 px as its day bed.
    const home = (animal.kind !== 'dog' && !isNight) || animal.age > animal.life;
    if (home && raider && !animal.gtg) {
      animal.gtg = 1;
      const cover = coverNear(animal.x, animal.y, 200, animal.ti);
      if (cover) {
        animal.hx = cover[0];
        animal.hy = cover[1];
      }
    }
    if (home) {
      goalX = animal.hx;
      goalY = animal.hy;
      speed = species.sp * 1.3;
      // a dog that goes home lets the cat go: until 2026-12-31 the cat went on
      // running from it (notes/2026-12-31-smaller-bugs.md)
      animal.chase = null;
      if (Math.hypot(animal.x - animal.hx, animal.y - animal.hy) < 14) {
        animal.gone = 1;
        if (raider && animal.full >= species.need * 0.6) S.wweek[animal.ti].fed++;
        continue;
      }
    } else if (raider) {
      // head for the nearest bowl or scrap point with food left, and eat until full
      // A raider (raccoon, opossum, skunk) eats from a body within 220 px
      // first, then heads for the nearest bowl or scrap pile in its patch
      // within 700 px with 3 or more food left, eating its kind's bite per tick
      // until it has its need. A caretaker counts the raid toward taking bowls
      // in. With nothing left it wanders, 1.5x faster on long trips.
      const nearBody = animal.full < species.need && bodyNear(animal.x, animal.y, 220, animal.ti);
      if (nearBody) {
        goalX = nearBody[0].x;
        goalY = nearBody[0].y;
        if (nearBody[1] < 10) {
          const bite = Math.min(species.eat, nearBody[0].food);
          nearBody[0].food -= bite;
          animal.full += bite;
          animal.scav = S.tick;
          speed = 0;
          S.scavR = (S.scavR || 0) + bite;
        }
      } else if (animal.full < species.need) {
        let best = null,
          bestDist = 700;
        // A scrap pile that has run low refills a little every tick. An
        // animal that was heading for it, or eating there, leaves it alone
        // until it holds 10; with 3 as the only limit it turned away and
        // back every few ticks (notes/2026-12-30-animals-dithering.md).
        if (animal.spot && animal.spot.stock < 3) {
          animal.lowSpot = animal.spot;
          animal.spot = null;
        }
        if (animal.lowSpot && animal.lowSpot.stock >= 10) animal.lowSpot = null;
        for (const spot of /** @type {FoodSpot[]} */ (S.act).concat(S.dumps)) {
          if (spot.ti !== animal.ti || spot.stock < 3 || spot === animal.lowSpot) continue;
          const dist = Math.hypot(spot.x - animal.x, spot.y - animal.y);
          if (dist < bestDist) {
            bestDist = dist;
            best = spot;
          }
        }
        animal.spot = best;
        if (best) {
          goalX = best.x + 8;
          goalY = best.y;
          if (bestDist < 12) {
            const bite = Math.min(species.eat, best.stock);
            best.stock -= bite;
            animal.full += bite;
            S.raided += bite;
            best.raid = S.tick;
            best.raidK = animal.kind;
            animal.ate = S.tick;
            speed = 0;
            if (!animal.raided) {
              animal.raided = 1;
              S.wweek[animal.ti].raids++;
            }
          }
        } else if (Math.hypot(animal.x - animal.wx, animal.y - animal.wy) < 12) {
          animal.wx = animal.ox + rnd(80, 920);
          animal.wy = animal.oy + rnd(60, 590);
        }
      } else if (Math.hypot(animal.x - animal.wx, animal.y - animal.wy) < 12) {
        animal.wx = animal.ox + rnd(80, 920);
        animal.wy = animal.oy + rnd(60, 590);
      }
      if (speed > 0 && Math.hypot(goalX - animal.x, goalY - animal.y) > 150) speed *= 1.5;
      // a cat that won't give way: a raccoon fights (kittens can die), a skunk sprays
      // every 6 ticks, a cat within 11 px: a raccoon kills a kitten (under 1.5x
      // weaning age) 25% of the time or fights the cat (it takes 1.5 bouts of
      // damage); a skunk sprays it (5 energy, and others avoid it for 1,500
      // ticks)
      if ((S.tick + animal.id) % 6 === 0)
        near(catGrid, animal.x, animal.y, 11, cat => {
          if (cat.dead || cat.nest) return;
          if (animal.kind === 'raccoon') {
            if (cat.age < WEAN_A * 1.5 && SR() < 0.25 && !hasPlotArmor(cat)) {
              cat.dead = 'Killed by a raccoon';
              return false;
            }
            hurt(cat, BOUT * 1.5, BOUT);
            logEvent(cat, 'raccoon', 'Fought a raccoon at the bowl and came off worse');
            return false;
          }
          if (animal.kind === 'skunk' && !(cat.sprayed > S.tick)) {
            cat.sprayed = S.tick + 2.5 * DAY;
            S.sprayed++;
            cat.E -= 5;
            startleAwake(cat);
            logEvent(
              cat,
              'skunk',
              'Got sprayed by a skunk; nobody wants to sleep next to ' +
                (cat.fem ? 'her' : 'him') +
                ' for a while',
            );
            return false;
          }
        });
      // foxes: home once they have eaten 10 from bodies; otherwise a body within
      // 220 px (0.25 a tick)
    } else if (animal.kind === 'fox' && (animal.fedB || 0) >= 10) {
      goalX = animal.hx;
      goalY = animal.hy;
      animal.doing = 'Full; heading home';
      if (Math.hypot(animal.x - animal.hx, animal.y - animal.hy) < 14) {
        animal.gone = 1;
        continue;
      }
    } else if (animal.kind === 'fox' && bodyNear(animal.x, animal.y, 220, animal.ti)) {
      const [body, dist] = /** @type {[Remains, number]} */ (
        bodyNear(animal.x, animal.y, 220, animal.ti)
      );
      goalX = body.x;
      goalY = body.y;
      animal.doing = body.prey ? 'Eating a kill a cat left' : 'Scavenging a dead cat';
      if (dist < 9) {
        const bite = Math.min(0.25, body.food);
        body.food -= bite;
        animal.fedB = (animal.fedB || 0) + bite;
        speed = 0;
        S.scavF = (S.scavF || 0) + bite;
      }
    } else if (animal.kind === 'fox') {
      // foxes hunt mice and kittens (an unguarded nest included), and back off from a bold adult cat
      // A fox hunts the nearest kitten within 150 px that is not in a safe spot
      // or a hidden nest and has no awake adult within 30 px (40 px of a nest),
      // else the nearest mouse, rat, or young rabbit within 90 px. It backs off
      // 60 px from an awake bold adult (escape trait over 0.5) within 30 px.
      // Within 7 px of its target (1.1x speed): a kitten dies half the time,
      // else is bitten; a young rabbit is caught 50% (grown 3%); a mouse dies.
      // a kitten or prey
      let target = /** @type {any} */ (null),
        targetDist = 150;
      near(catGrid, animal.x, animal.y, 150, (cat, d2) => {
        if (cat.dead || cat.age >= WEAN_A * 1.5 || safeSpot(cat) || animal.scared > S.tick) return;
        if (cat.nest && cat.nestHid) return;
        {
          let guarded = false;
          near(catGrid, cat.x, cat.y, cat.nest ? 40 : 30, other => {
            if (other.age >= ADULT && !other.dead && !other.sleep) {
              guarded = true;
              return false;
            }
          });
          if (guarded) return;
        }
        const dist = Math.sqrt(d2);
        if (dist < targetDist) {
          targetDist = dist;
          target = cat;
        }
      });
      if (!target)
        near(preyGrid, animal.x, animal.y, 90, (prey, d2) => {
          if (
            prey.bird ||
            prey.gone ||
            prey.hid ||
            (prey.rabbit && /** @type {number} */ (prey.safeUntil) > S.tick)
          )
            return;
          const dist = Math.sqrt(d2);
          if (dist < targetDist) {
            targetDist = dist;
            target = prey;
          }
        });
      let bold = /** @type {Cat | null} */ (null);
      near(catGrid, animal.x, animal.y, 30, cat => {
        if (cat.age >= ADULT && !cat.sleep && cat.tr.esc > 0.5 && !cat.dead) {
          bold = cat;
          return false;
        }
      });
      animal.doing = bold
        ? 'Backing off from a bold cat'
        : target
          ? target.t != null
            ? 'Stalking a kitten'
            : target.rat
              ? 'Hunting a rat'
              : target.rabbit
                ? 'Hunting a rabbit'
                : 'Hunting a mouse'
          : 'Prowling for prey';
      if (bold) {
        const dist = Math.hypot(animal.x - bold.x, animal.y - bold.y) || 1;
        goalX = animal.x + ((animal.x - bold.x) / dist) * 60;
        goalY = animal.y + ((animal.y - bold.y) / dist) * 60;
        logEvent(bold, 'foxoff', 'Saw off a fox');
      } else if (target) {
        goalX = target.x;
        goalY = target.y;
        speed = species.sp * 1.1;
        if (targetDist < 7) {
          if (target.t != null) {
            if (!hasPlotArmor(target) && SR() < 0.5) {
              target.dead = 'Taken by a fox';
              if (target.mom) logEvent(target.mom, 'foxkit', 'Lost a kitten to a fox');
            } else {
              target.wound = Math.min(1, (target.wound || 0) + 0.4);
              logEvent(target, 'foxesc', 'Escaped a fox, bitten');
            }
          } else if (target.rabbit) catchRabbit(target, target.grown ? 0.03 : 0.5, 'fox');
          else {
            target.gone = 1;
            S.foxMice = (S.foxMice || 0) + 1;
          }
          animal.wx = animal.ox + rnd(80, 920);
          animal.wy = animal.oy + rnd(60, 590);
        }
      } else if (Math.hypot(animal.x - animal.wx, animal.y - animal.wy) < 12) {
        animal.wx = animal.ox + rnd(80, 920);
        animal.wy = animal.oy + rnd(60, 590);
      }
    } else {
      // dogs: now and then one gives chase to a cat it sees out in the open; the cat runs for a tree, building or cat house
      // A street dog that is leaving heads for its map edge. A dog chasing a
      // cat gives up when the cat dies, reaches safety, or is taken to the vet
      // or clinic (notes/2026-12-30-dog-bites-cat-at-vet.md), after 160 ticks, past
      // 200 px, or behind a wall; within 8 px it catches it: a kitten dies 60%
      // of the time, an adult 4%, else it is bitten (2 bouts of damage). Then
      // it rests 120 ticks.
      if (animal.leave && !animal.chase) {
        goalX = animal.leave[0];
        goalY = animal.leave[1];
        if (Math.hypot(animal.x - goalX, animal.y - goalY) < 12) {
          animal.gone = 1;
          continue;
        }
      } else if (animal.chase) {
        const cat = animal.chase;
        if (
          cat.dead ||
          cat.held ||
          safeSpot(cat) ||
          ++animal.ct > 160 ||
          Math.hypot(cat.x - animal.x, cat.y - animal.y) > 200 ||
          ((S.tick + animal.id) % 5 === 0 &&
            wallBetween(animal.x, animal.y, cat.x, cat.y) &&
            (S.wallSaves = (S.wallSaves || 0) + 1))
        ) {
          animal.chase = null;
        } else {
          goalX = cat.x;
          goalY = cat.y;
          speed = species.sp;
          if (Math.hypot(cat.x - animal.x, cat.y - animal.y) < 8) {
            animal.chase = null;
            animal.rest = 120;
            if (!hasPlotArmor(cat) && SR() < (cat.age < WEAN_A * 1.5 ? 0.6 : 0.04))
              cat.dead = 'Killed by a dog';
            else {
              hurt(cat, BOUT * 2, BOUT);
              logEvent(cat, 'dog', 'Caught by a dog and bitten, but got away');
            }
          }
        }
      } else if (animal.rest > 0) {
        animal.rest--;
        goalX = animal.x;
        goalY = animal.y;
        // resting at a scrap pile it guards the food from cats within 40 px
        // (this never ran before: notes/2026-12-22-simulation-bug-fixes.md)
        if (animal.food && Math.hypot(animal.x - animal.food.x, animal.y - animal.food.y) < 40)
          dogLooksForCat(animal, 40);
      } else {
        if (!animal.known) animal.known = new Map();
        if (animal.drive == null) animal.drive = 0.3;
        // dogs get used to the cats they see around: a familiar cat is mostly left alone
        // every 30 ticks, cats within 120 px grow 2% more familiar (up to 100%);
        // it remembers at most 120 cats
        if ((S.tick + animal.id) % clockTicks(30) === 0) {
          near(catGrid, animal.x, animal.y, 120, cat => {
            if (!cat.dead)
              animal.known.set(cat.id, Math.min(1, (animal.known.get(cat.id) || 0) + 0.02));
          });
          if (animal.known.size > 120)
            for (const catId of animal.known.keys()) {
              animal.known.delete(catId);
              if (animal.known.size <= 80) break;
            }
        }
        dogLooksForCat(animal, 110);
        // at its waypoint: eat at a scrap pile it went to (rest 60 to 200 ticks),
        // or 25% of the time head for one with food, else wander up to 300 px
        // (resting 60 to 240 ticks 30% of the time)
        if (Math.hypot(animal.x - animal.wx, animal.y - animal.wy) < 12) {
          if (animal.goFood) {
            animal.food = animal.goFood;
            animal.goFood = null;
            animal.rest = Math.round(rnd(60, 200));
          } else {
            animal.food = null;
            const dumpWithFood =
              P.scraps && S.dumps.find(dump => dump.ti === animal.ti && dump.stock > 3);
            if (dumpWithFood && SR() < 0.25) {
              animal.goFood = dumpWithFood;
              animal.wx = dumpWithFood.x + rnd(-10, 10);
              animal.wy = dumpWithFood.y + rnd(-10, 10);
            } else {
              animal.wx = clamp(animal.x + rnd(-300, 300), animal.ox + 30, animal.ox + TW - 30);
              animal.wy = clamp(animal.y + rnd(-250, 250), animal.oy + 30, animal.oy + TH - 30);
              if (SR() < 0.3) animal.rest = Math.round(rnd(60, 240));
            }
          }
        }
      }
    }
    // the step: around obstacles, kept 4 px inside the map
    unstick(animal, goalX, goalY, 300);
    const dist = Math.hypot(goalX - animal.x, goalY - animal.y) || 1;
    if (dist > 1 && speed > 0) {
      const [nextX, nextY] = moveAround(
        animal.x,
        animal.y,
        animal.x + ((goalX - animal.x) / dist) * Math.min(speed, dist),
        animal.y + ((goalY - animal.y) / dist) * Math.min(speed, dist),
        goalX,
        goalY,
        animal,
      );
      animal.x = clamp(nextX, 4, W - 4);
      animal.y = clamp(nextY, 4, H - 4);
      animal.h = Math.atan2(goalY - animal.y, goalX - animal.x);
    }
  }
  S.wild = S.wild.filter(animal => !animal.gone);
}
// Old-city street dogs, once a day: some leave, some are collected, and
// new ones wander in toward each patch's usual number.
/** @param {number} tileCount */
function updateStreetDogs(tileCount) {
  // old-city street dogs range over many blocks: each day some move on, now and then the city collects one, and others wander in;
  // the usual number for a patch drifts week to week around one or two
  if (S.dogT && S.tick % DAY === 0.75 * DAY) {
    const newWeek = S.tick % (7 * DAY) === 0.75 * DAY;
    for (let tileIndex = 0; tileIndex < tileCount; tileIndex++) {
      if (LY[tileIndex].kind !== 'city') continue;
      // S.dogT is the usual number of street dogs for a city patch: each week
      // it moves 30% of the way toward 1.3, plus a random step of up to 0.6
      // (kept within 0 to 3). Each day each resident dog is collected by the
      // city with chance 0.8%, or leaves by the nearest map edge with chance
      // 10% (25% when the patch has more than half a dog too many); one new dog
      // walks in half the time when there are too few.
      if (newWeek)
        S.dogT[tileIndex] = clamp(0.7 * S.dogT[tileIndex] + 0.3 * 1.3 + rnd(-0.6, 0.6), 0, 3);
      const [originX, originY] = tileOrigin(tileIndex),
        residents = S.wild.filter(
          dog => dog.kind === 'dog' && dog.res && dog.ti === tileIndex && !dog.leave,
        );
      for (const dog of residents) {
        if (SR() < 0.008) {
          dog.gone = 1;
          S.dogRound = (S.dogRound || 0) + 1;
          continue;
        }
        if (SR() < 0.1 + (residents.length > S.dogT[tileIndex] + 0.5 ? 0.15 : 0)) {
          const exit = [
            [4, dog.y, dog.x],
            [W - 4, dog.y, W - dog.x],
            [dog.x, 4, dog.y],
            [dog.x, H - 4, H - dog.y],
          ].sort((edgeA, edgeB) => edgeA[2] - edgeB[2])[0];
          dog.leave = [exit[0], exit[1]];
          dog.rest = 0;
          S.dogsLeft = (S.dogsLeft || 0) + 1;
        }
      }
      if (residents.length < S.dogT[tileIndex] && SR() < 0.5) {
        const side = Math.floor(rnd(0, 4)),
          x = side === 0 ? originX + 6 : side === 1 ? originX + TW - 6 : originX + rnd(60, TW - 60),
          y = side === 2 ? originY + 6 : side === 3 ? originY + TH - 6 : originY + rnd(60, TH - 60);
        if (!water(x, y)) {
          spawnWild('dog', tileIndex, x, y);
          S.wild[S.wild.length - 1].res = 1;
          S.dogsIn = (S.dogsIn || 0) + 1;
        }
      }
    }
  }
}
// Hawks and owls: swoops on kittens in the open, and on mice, young
// rats, young rabbits, and birds.
/**
 * @param {boolean} isNight
 * @param {number} tileCount
 */
function updateBirdsOfPrey(isNight, tileCount) {
  // hawks by day, owls by night: they take kittens caught out in the open, away from trees, hedges, buildings, and woods
  if (P.pred)
    for (let tileIndex = 0; tileIndex < tileCount; tileIndex++)
      // A swoop on a kitten in a patch: once per 5 days by day (hawks) or 7 at
      // night (owls), times the season's predator factor, x0.4 in the city. The
      // bird picks a random kitten (under 1.5x weaning age) that is awake and
      // in the open: not in a hedge, safe spot, shed, or tree, and in the
      // woods only past the leaf cover. The kitten dies 55% of the time.
      if (
        SR() <
        (isNight ? 1 / (7 * DAY) : 1 / (5 * DAY)) *
          seasonValue(climateProfile().pred, 1) *
          (LY[tileIndex].kind === 'city' ? 0.4 : 1)
      ) {
        const exposed = S.cats.filter(
          cat =>
            !cat.dead &&
            cat.age < WEAN_A * 1.5 &&
            !cat.sleep &&
            tileOf(cat.x, cat.y) === tileIndex &&
            !cat.inH &&
            !safeSpot(cat) &&
            !cat._sh &&
            !cat._tr &&
            !(inWoods(cat.x, cat.y) && SR() < woodsCover()),
        );
        if (exposed.length) {
          const kitten = exposed[Math.floor(rnd(0, exposed.length))];
          S.swoops.push({ x: kitten.x, y: kitten.y, t: S.tick, owl: isNight });
          if (SR() < 0.55 && !hasPlotArmor(kitten)) {
            kitten.dead = 'Taken by a hawk or owl';
            if (kitten.mom)
              logEvent(kitten.mom, 'raptor', 'Lost a kitten to ' + (isNight ? 'an owl' : 'a hawk'));
          } else logEvent(kitten, 'raptor', 'Dodged a swooping ' + (isNight ? 'owl' : 'hawk'));
        }
      }
  // owls by night and hawks by day mostly hunt mice and young rats in the open (a barn owl takes several a night); hawks also take the odd bird
  if (P.pred)
    for (let tileIndex = 0; tileIndex < tileCount; tileIndex++)
      // A swoop on small prey in a patch: once per 60 ticks at night and 180 by
      // day, times the season's predator factor, x0.3 in the city. It takes a
      // random mouse, young rat, young rabbit or (by day, 30% of the time) bird
      // in the open: not hidden, nesting, in a hedge, or pile, in the woods
      // past the leaf cover, or under snow (chance = snow depth over 0.2).
      if (
        SR() <
        (isNight ? 1 / 60 : 1 / 180) *
          TICK_SCALE *
          seasonValue(climateProfile().pred, 1) *
          (LY[tileIndex].kind === 'city' ? 0.3 : 1)
      ) {
        const pool = [];
        for (const prey of S.prey) {
          if (
            prey.gone ||
            prey.hid ||
            prey.nest ||
            (prey.rat && prey.big) ||
            (prey.rabbit && prey.grown) ||
            (prey.bird && isNight) ||
            tileOf(prey.x, prey.y) !== tileIndex
          )
            continue;
          if (
            !prey.bird &&
            (prey.hedge ||
              (inWoods(prey.x, prey.y) && SR() < woodsCover()) ||
              inPile(prey.x, prey.y) ||
              ((S.snow || 0) > 0.2 && SR() < S.snow))
          )
            continue;
          if (prey.bird && SR() < 0.7) continue;
          pool.push(prey);
        }
        if (pool.length) {
          const prey = pool[Math.floor(rnd(0, pool.length))];
          prey.gone = 1;
          S.swoops.push({ x: prey.x, y: prey.y, t: S.tick, owl: isNight });
          if (prey.rabbit) loseRabbit(/** @type {Rabbit} */ (prey), 'raptor');
          else if (prey.bird) S.raptorBirds = (S.raptorBirds || 0) + 1;
          else S.raptorMice = (S.raptorMice || 0) + 1;
        }
      }
  // swoop marks are drawn for 45 ticks
  if (S.swoops.length) S.swoops = S.swoops.filter(swoop => S.tick - swoop.t < 45);
}
// Early each day (at 10% of the day): note the share of adults neutered,
// then set the day's traps: the TNR program's, extra TNR traps asked for
// by caretakers, and animal control's after complaints.
/** @param {number} tileCount */
function setTraps(tileCount) {
  // TNR and newcomers (sources for the rates: docs/SOURCES.md, area 5)
  // ---------- trapping: the TNR program and animal control set real traps by the bowls; hungry cats walk in ----------
  const timeOfDay = S.tick % DAY;
  if (timeOfDay === Math.floor(DAY * 0.1)) {
    const adults = S.cats.filter(cat => cat.age >= ADULT);
    S.cov = adults.length ? adults.filter(cat => cat.neut).length / adults.length : 0;
    // A trap goes 25 to 45 px from a random bowl in the patch (or from the
    // spot a complaint named), not in water or a road or across water, and
    // stays set for 0.7 of a day.
    /**
     * @param {number} tileIndex
     * @param {'tnr' | 'ac'} kind
     * @param {{ x: number, y: number }} [anchor]
     */
    const setTrap = (tileIndex, kind, anchor) => {
      const bowls = S.act.filter(bowl => bowl.ti === tileIndex);
      if (!bowls.length && !anchor) return;
      const base = anchor || bowls[Math.floor(rnd(0, bowls.length))];
      for (let i = 0; i < 10; i++) {
        const angle = rnd(0, 6.28),
          radius = rnd(25, 45),
          x = base.x + Math.cos(angle) * radius,
          y = base.y + Math.sin(angle) * radius;
        if (!water(x, y) && !inRoad(x, y) && !crossesWater(base.x, base.y, x, y)) {
          S.traps.push({
            x,
            y,
            ti: tileIndex,
            kind,
            pol: ANIMAL_CONTROL_POLICY[LY[tileIndex].kind] || 'std',
            until: S.tick + Math.floor(DAY * 0.7),
            id: S.nid++,
          });
          if (kind === 'tnr') S.trapsSet++;
          return;
        }
      }
    };
    // TNR traps per patch a day: in a Campaign, 3 until the neutered share
    // reaches the target, then 0.3 x the TNR rate / 7; otherwise the TNR rate
    // (traps per patch a week) / 7. The fraction is a chance of one more.
    if (P.tnrMode !== 'Off') {
      const trapsPerPatch =
        P.tnrMode === 'Campaign' && S.cov < P.tgt
          ? 3
          : P.tnrMode === 'Campaign'
            ? (P.tnr * 0.3) / 7
            : P.tnr / 7;
      for (let tileIndex = 0; tileIndex < tileCount; tileIndex++) {
        let count = Math.floor(trapsPerPatch) + (SR() < trapsPerPatch % 1 ? 1 : 0);
        while (count--) setTrap(tileIndex, 'tnr');
      }
    }
    // traps caretakers asked for (at most 2 a day per patch), then animal
    // control's: 5 traps per visit, 3 of them at the spot complained about
    // (with TNR off nobody traps for neutering, and the requests lapse)
    if (S.tnrPush)
      for (let tileIndex = 0; tileIndex < tileCount; tileIndex++)
        if (S.tnrPush[tileIndex] > 0) {
          const count = Math.min(2, S.tnrPush[tileIndex]);
          S.tnrPush[tileIndex] -= count;
          if (P.tnrMode !== 'Off') for (let i = 0; i < count; i++) setTrap(tileIndex, 'tnr');
        }
    for (const due of S.acDue) {
      const tileIndex = due.ti ?? due;
      for (let i = 0; i < 5; i++) setTrap(tileIndex, 'ac', i < 3 && due.x != null ? due : null);
      S.acVisits++;
      const caretaker = S.carers && S.carers[tileIndex];
      if (caretaker) caretakerLog(caretaker, 'Animal control came and set traps');
    }
    S.acDue = [];
  }
}
// Twice a day, once by day and once at night: each neighbor's annoyance at
// cats, kittens, mating noise, raiders, and crowding near their house; a
// complaint when it passes their tolerance. Caretakers who clean up bury bodies.
function updateNeighbors() {
  // neighbors: annoyance builds from what they see, hear, and smell near their house, fades over a few days, and past their tolerance they complain
  if (P.ac && S.nbrs && S.tick % (DAY / 2) === DAY * 0.3) {
    // Annoyance fades with a 4-day time constant. At 0.3 and 0.8 of
    // each day (always in daylight and always at night) it builds from the cats within the neighbor's range (75 px city to 180 px
    // farm): 0.4 for an adult tom, 0.12 for other adults, 0.6 for a cat in
    // a nest, 2.5 for a female in heat at night; and 0.8 for each raider. Once a day: crowding, +4 for
    // each 100% that adults living within 1.6x range exceed 6 x tolerance (at
    // most +8). A neighbor complains by day when the total passes 100 x
    // tolerance x (1 - grudge), at most once in 5 days.
    const isNight = night(),
      fade = Math.exp(-(DAY / 2) / (4 * DAY)),
      dayCheck = !isNight;
    for (const neighbor of S.nbrs) {
      const range = NEIGHBOR_RANGE[LY[neighbor.ti].kind];
      for (const kind in neighbor.c) neighbor.c[kind] *= fade;
      near(catGrid, neighbor.x, neighbor.y, range, cat => {
        if (cat.dead || cat.held) return;
        if (cat.age >= ADULT) neighbor.c.mess += isTom(cat) ? 0.4 : 0.12;
        if (cat.nest) neighbor.c.mess += 0.6;
        if (isNight && cat.estrus > 0) neighbor.c.noise += 2.5;
      });
      for (const animal of S.wild)
        if (
          animal.ti === neighbor.ti &&
          (animal.kind === 'raccoon' || animal.kind === 'opossum' || animal.kind === 'skunk') &&
          Math.hypot(animal.x - neighbor.x, animal.y - neighbor.y) < range
        )
          neighbor.c.mess += 0.8;
      if (dayCheck) {
        let nearbyAdults = 0;
        for (const cat of S.cats)
          if (
            cat.age >= ADULT &&
            cat.hx != null &&
            Math.hypot(cat.hx - neighbor.x, cat.hy - neighbor.y) < range * 1.6
          )
            nearbyAdults++;
        neighbor.c.crowd += clamp(nearbyAdults / (6 * neighbor.tol) - 1, 0, 2) * 4;
      }
      if (
        !isNight &&
        annoyanceTotal(neighbor) > complaintThreshold(neighbor) &&
        dayNumber() - neighbor.lastC >= 5
      )
        neighborComplains(neighbor);
    }
    // a caretaker who cleans up buries each body in their patch with chance
    // 50% a day
    if (S.bodies && S.carers && !isNight)
      for (const caretaker of S.carers)
        if (/** @type {number} */ (caretaker.clean) >= dayNumber() && !caretaker.vacant)
          for (const body of S.bodies)
            if (!body.gone && body.ti === caretaker.ti && SR() < 0.5) {
              body.gone = 1;
              S.bodyBuried = (S.bodyBuried || 0) + 1;
            }
  }
}
// When a cat is taken away, the cats that were courting, playing with, or
// grooming it stop. Until 2026-12-31 they went on at the spot where it had
// been (notes/2026-12-31-simulation-bugs.md). A dog chasing it and a mother
// driving it off stop by themselves, and so does one bringing it prey.
/** @param {Cat} gone */
function leaveOffWith(gone) {
  gone.gr = 0;
  gone.grO = null;
  for (const cat of S.cats) {
    if (cat.court === gone) {
      cat.court = null;
      if (cat.tgt && cat.tgt.k === 'court') {
        cat.tgt = null;
        cat.dec = 0;
      }
    }
    if (cat.tgt && cat.tgt.k === 'play' && cat.tgt.o === gone) {
      cat.tgt = null;
      cat.dec = 0;
      cat.pl = 0;
    }
    if (cat.grO === gone) {
      cat.gr = 0;
      cat.grO = null;
    }
  }
}
// Traps whose time is up are checked: what happens to the cat inside
// (TNR, adoption, removal), and held cats return after surgery.
function checkTraps() {
  // the traps are checked in the evening
  for (const trap of S.traps) {
    if (S.tick < trap.until) continue;
    // A caught cat becomes trap-shy, and its caretaker's trust in it halves.
    trap.done = 1;
    const cat = trap.caught;
    if (!cat || cat.dead) continue;
    cat.inTrap = null;
    cat.trapShy = true;
    {
      const carer = carerOf(cat),
        memory = carer && carer.mem && carer.mem.get(cat.id);
      if (memory && memory.tr) memory.tr *= 0.5;
    }
    // Animal control, by the patch's policy: 'remove' takes the cat away;
    // otherwise an ear-tipped cat goes free; 'rtf' (return to field) sends
    // kittens to adoption and neuters and returns healthy adults (not FeLV,
    // cat flu, a bad wound, or thin); every other cat is removed. Each removal
    // leaves a gap that draws new cats in (S.vac +0.5).
    if (trap.kind === 'ac') {
      if (trap.pol === 'remove') {
        cat.dead = 'Removed';
        S.acRemoved++;
        S.vac += 0.5;
        continue;
      }
      if (cat.neut) {
        S.acReleased++;
        logEvent(cat, 'acrel', 'Caught by animal control but released: ear-tipped');
        continue;
      }
      if (trap.pol === 'rtf') {
        if (cat.age < ADULT) {
          cat.dead = 'Adopted';
          S.kitAdopted++;
          S.acKits = (S.acKits || 0) + 1;
          continue;
        }
        if (!(cat.felv || cat.uri > 0 || cat.wound > 0.5 || thinOf(cat) > 0.4)) {
          S.acRTF = (S.acRTF || 0) + 1;
          cat.neut = true;
          cat.vacc = true;
          cat.dom *= 0.5;
          cat.estrus = 0;
          cat.preg = 0;
          cat.suitors = null;
          S.neutered[cat.t]++;
          S.held.push({ c: cat, until: S.tick + Math.floor(DAY * 0.6), x: trap.x, y: trap.y });
          cat.held = true;
          continue;
        }
      }
      cat.dead = 'Removed';
      S.acRemoved++;
      S.vac += 0.5;
      continue;
    }
    // TNR: an ear-tipped cat goes free; a mother of unweaned kittens goes
    // free unspayed; a kitten that is tame enough (or under 1.5x weaning age)
    // goes to adoption if that option is on (never a hero)
    S.trapCaught++;
    if (cat.neut) {
      logEvent(cat, 'retrap', 'Walked into a trap again; let go');
      continue;
    }
    if (litterOf(cat).some(kitten => kitten.age < WEAN_A)) {
      logEvent(cat, 'trapnurse', 'Trapped, but let go unspayed to get back to her kittens');
      continue;
    }
    if (
      cat.age < ADULT &&
      P.kitadopt &&
      (cat.tr.tame > 0.45 || cat.age < WEAN_A * 1.5) &&
      !cat.hero
    ) {
      cat.dead = 'Adopted';
      S.kitAdopted++;
      continue;
    }
    // held overnight for surgery, then returned where caught
    cat.neut = true;
    cat.vacc = true;
    cat.dom *= 0.5;
    cat.estrus = 0;
    cat.preg = 0;
    cat.suitors = null;
    S.neutered[cat.t]++;
    S.held.push({ c: cat, until: S.tick + Math.floor(DAY * 0.6), x: trap.x, y: trap.y });
    cat.held = true;
  }
  if (S.traps.length) S.traps = S.traps.filter(trap => !trap.done);
  // held cats are off the map; after 0.6 of a day they go back where they
  // were caught with at least 50 energy
  if (S.held.length) {
    // A cat can still die between being taken and leaving the map. It does
    // not come back then: recordDeaths counts it once, at its death
    // (notes/2026-12-30-deaths-counted-twice.md).
    S.held = S.held.filter(stay => !stay.c.dead);
    S.cats = S.cats.filter(cat => !cat.held || cat.dead);
    // The grid of cats was filled at the start of the tick. Out of it too, or
    // other cats could still fight one that is away, and adopters take it home.
    for (const stay of S.held) {
      removeFromGrid(catGrid, stay.c);
      if (!stay.away) {
        stay.away = true;
        leaveOffWith(stay.c);
      }
    }
    for (const stay of S.held)
      if (S.tick >= stay.until) {
        const cat = stay.c;
        cat.held = false;
        cat.court = null;
        cat.x = stay.x;
        cat.y = stay.y;
        cat.tgt = null;
        cat.dec = 0;
        cat.E = Math.max(cat.E, 50);
        cat.sleep = false;
        S.cats.push(cat);
        stay.done = 1;
        if (stay.why === 'vet') logEvent(cat, 'vetback', 'Back from the vet, mended');
        else
          logEvent(
            cat,
            'tnr',
            (stay.why === 'hand' ? 'Neutered' : 'Trapped, neutered') +
              ', vaccinated, ear-tipped and returned',
          );
      }
    S.held = S.held.filter(stay => !stay.done);
  }
  // the pull of empty territory fades with a half-life of about 4,600
  // ticks (7.7 days)
  S.vac *= EMPTY_PLACE_LEFT;
}
// New cats from outside: abandoned pets (sometimes a box of kittens),
// young toms to replace those that left the map, and immigrants.
/** @param {number} tileCount */
function addNewcomers(tileCount) {
  // abandoned pets: dropped off by the roadside, tame, road-naive, and poor hunters; sometimes a whole box of kittens
  // P.dump pets per patch per season (P.slen days). A pet is left by a
  // road in a random patch, 12 px off its edge; a quarter of the time it is
  // a box of 2 to 4 kittens (0.8 to 1.4x weaning age), else one adult
  // (1.2x adult age to 6 years, half of them neutered). Pets are tame
  // (0.75 to 0.95), poor hunters (skill 0.05 to 0.3) and do not know roads;
  // their home is halfway to a spot fitting their type; littermates are
  // friends (0.7).
  if (P.dump > 0 && SR() < (P.dump * tileCount) / (P.slen * DAY)) {
    const tileIndex = Math.floor(rnd(0, tileCount)),
      [originX, originY] = tileOrigin(tileIndex);
    let /** @type {any} */ x, /** @type {any} */ y;
    const roadsHere = ROADS.filter(road =>
      road.pts.some(
        point =>
          point[0] > originX &&
          point[0] < originX + TW &&
          point[1] > originY &&
          point[1] < originY + TH,
      ),
    );
    if (roadsHere.length) {
      const road = roadsHere[Math.floor(rnd(0, roadsHere.length))];
      for (let i = 0; i < 20; i++) {
        const [roadX, roadY, angle] = roadAt(road, rnd(0, road.len));
        if (
          roadX > originX + 20 &&
          roadX < originX + TW - 20 &&
          roadY > originY + 20 &&
          roadY < originY + TH - 20
        ) {
          const side = SR() < 0.5 ? 1 : -1;
          x = roadX - Math.sin(angle) * side * (road.w / 2 + 12);
          y = roadY + Math.cos(angle) * side * (road.w / 2 + 12);
          break;
        }
      }
    }
    if (x == null || water(x, y) || inRoad(x, y)) [x, y] = fieldSpot(tileIndex);
    const isBox = SR() < 0.25,
      count = isBox ? 2 + Math.floor(rnd(0, 3)) : 1,
      typeWeights = [0.15, 1.2, 1.5, 2, 0.6, 0.3],
      weightTotal = typeWeights.reduce((sum, weight) => sum + weight, 0);
    const siblings = [];
    for (let i = 0; i < count; i++) {
      let pick = SR() * weightTotal,
        type = 0;
      while (pick > typeWeights[type]) {
        pick -= typeWeights[type];
        type++;
      }
      const newcomer = newCat(type, x + rnd(-6, 6), y + rnd(-6, 6), 70);
      newcomer.age = isBox
        ? Math.round(rnd(WEAN_A * 0.8, WEAN_A * 1.4))
        : Math.round(rnd(ADULT * 1.2, 6 * YEAR));
      newcomer.tr.tame = Math.max(newcomer.tr.tame, rnd(0.75, 0.95));
      newcomer.sk = isBox ? rnd(0.05, 0.15) : rnd(0.1, 0.3);
      newcomer.rf = 0;
      if (!isBox && SR() < 0.5) {
        newcomer.neut = true;
        newcomer.vacc = SR() < 0.6;
      }
      newcomer.pet = true;
      const [homeX, homeY] = homeSpot(type, tileIndex);
      newcomer.hx = (homeX + x) / 2;
      newcomer.hy = (homeY + y) / 2;
      if (water(newcomer.hx, newcomer.hy) || inRoad(newcomer.hx, newcomer.hy)) {
        newcomer.hx = homeX;
        newcomer.hy = homeY;
      }
      for (const sibling of siblings) {
        newcomer.fr.set(sibling.id, 0.7);
        sibling.fr.set(newcomer.id, 0.7);
        newcomer.line = siblings[0].line;
      }
      siblings.push(newcomer);
      S.cats.push(newcomer);
      archiveAdd(newcomer);
      S.petsIn++;
    }
  }
  // For each young tom that left the map, one comes in from the map edge
  // (once a day on average), 1 to 2 years old, standing for toms leaving
  // home elsewhere.
  if (S.tomDebt >= 1 && SR() < 1 / DAY) {
    S.tomDebt--;
    const typeOdds = PRIOR[P.prior],
      oddsTotal = typeOdds.reduce((sum, weight) => sum + weight, 0);
    let pick = SR() * oddsTotal,
      type = 0;
    while (pick > typeOdds[type]) {
      pick -= typeOdds[type];
      type++;
    }
    const edge = Math.floor(rnd(0, 4)),
      x = edge === 0 ? 8 : edge === 1 ? W - 8 : rnd(20, W - 20),
      y = edge === 2 ? 8 : edge === 3 ? H - 8 : rnd(20, H - 20);
    if (!water(x, y) && !inRoad(x, y)) {
      const newcomer = newCat(type, x, y, 55, null, null, null, false);
      // these stand for toms leaving home elsewhere, so they are as old as the ones that leave here
      newcomer.age = Math.round(rnd(1, 2) * YEAR);
      const [homeX, homeY] = homeSpot(type, tileOf(x, y));
      newcomer.hx = homeX;
      newcomer.hy = homeY;
      S.cats.push(newcomer);
      archiveAdd(newcomer);
      S.arrived[type]++;
      S.tomsIn = (S.tomsIn || 0) + 1;
    } else S.tomDebt++;
  }
  // Immigrants: P.imm per patch per week, plus the pull of empty territory
  // (S.vac). They come from a wild patch's den 35% of the time, else from
  // the map edge; adults up to 3 years old, 30% of them female (a tuning
  // guess: males move between groups more, but no source gives a share;
  // docs/SOURCES.md, area 5).
  if ((P.imm > 0 || S.vac > 0.05) && SR() < (P.imm * tileCount + S.vac) / (7 * DAY)) {
    const typeOdds = PRIOR[P.prior],
      oddsTotal = typeOdds.reduce((sum, weight) => sum + weight, 0);
    let pick = SR() * oddsTotal,
      type = 0;
    while (pick > typeOdds[type]) {
      pick -= typeOdds[type];
      type++;
    }
    const tileIndex = Math.floor(rnd(0, tileCount)),
      [originX, originY] = tileOrigin(tileIndex),
      layout = LY[tileIndex];
    let x, y;
    if (SR() < 0.35) {
      x = originX + layout.den[0];
      y = originY + layout.den[1];
    } else {
      const edge = Math.floor(rnd(0, 4));
      x = edge === 0 ? 8 : edge === 1 ? W - 8 : rnd(20, W - 20);
      y = edge === 2 ? 8 : edge === 3 ? H - 8 : rnd(20, H - 20);
      if (water(x, y) || inRoad(x, y)) {
        x = originX + layout.den[0];
        y = originY + layout.den[1];
      }
    }
    const newcomer = newCat(type, x, y, 45, null, null, null, SR() < 0.3);
    newcomer.age = Math.round(rnd(ADULT, 3 * YEAR));
    const [homeX, homeY] = homeSpot(type, tileOf(x, y));
    newcomer.hx = homeX;
    newcomer.hy = homeY;
    S.cats.push(newcomer);
    archiveAdd(newcomer);
    S.arrived[type]++;
  }
}
// Every 120 ticks, S.crowd for each patch: a slow average of how hungry
// its adults are (0 at an average energy of 70 or more, 1 at 40 or less).
/** @param {number} tileCount */
function updateHungerByPatch(tileCount) {
  if (S.tick % clockTicks(120) === 0) {
    S.crowd = S.crowd || new Array(tileCount).fill(0);
    const energySum = new Array(tileCount).fill(0),
      adultCount = new Array(tileCount).fill(0);
    for (const cat of S.cats)
      if (cat.age >= ADULT && !cat.nest) {
        const tileIndex = tileOf(cat.x, cat.y);
        energySum[tileIndex] += cat.E;
        adultCount[tileIndex]++;
      }
    for (let tileIndex = 0; tileIndex < tileCount; tileIndex++)
      if (adultCount[tileIndex])
        S.crowd[tileIndex] =
          S.crowd[tileIndex] * 0.96 +
          0.04 * clamp((70 - energySum[tileIndex] / adultCount[tileIndex]) / 30, 0, 1);
  }
}
// Leftover kills and bodies spoil, get eaten, or are collected.
function clearLeftoversAndBodies() {
  if (S.left && S.left.length && S.tick % (DAY / 4) === 0) {
    const heatFactor = seasonValue([0.9, 1.6, 1, 0.6], 1);
    S.left = S.left.filter((/** @type {Remains} */ leftover) => {
      if (leftover.food <= 0) {
        S.leftEaten = (S.leftEaten || 0) + 1;
        return false;
      }
      return S.tick - leftover.t < DAY / heatFactor;
    });
  }
  if (S.bodies && S.bodies.length) {
    const heatFactor = seasonValue([0.9, 1.6, 1, 0.6], 1);
    for (const body of S.bodies) {
      if (body.gone) continue;
      body.fresh = S.tick - body.t < DAY;
      if (S.tick - body.t > (3 * DAY) / heatFactor || body.food <= 0) {
        body.gone = 1;
        if (body.food <= 0) S.bodyEaten = (S.bodyEaten || 0) + 1;
        else S.bodyRot = (S.bodyRot || 0) + 1;
      }
    }
    if (S.tick % (DAY / 4) === 0) {
      /** @type {Record<string, Record<LandKind, number>>} */
      const collectOdds = {
        road: { city: 0.9, suburb: 0.7, ind: 0.5, farm: 0.3 },
        yard: { city: 0.5, suburb: 0.4, ind: 0.2, farm: 0.1 },
        cover: { city: 0.03, suburb: 0.03, ind: 0.03, farm: 0.03 },
      };
      for (const body of S.bodies)
        if (
          !body.gone &&
          SR() < 1 - Math.pow(1 - (collectOdds[body.spot][LY[body.ti].kind] || 0.1), 0.25)
        ) {
          body.gone = 1;
          S.bodyColl = (S.bodyColl || 0) + 1;
        }
    }
    S.bodies = S.bodies.filter(body => !body.gone);
  }
}
// Once a day: heat waves, which water spots have water, and rat births.
/** @param {number} tileCount */
function startNewDay(tileCount) {
  if (S.tick % DAY === 1) {
    // heatwaves come in summer and last a few days; birdbaths dry out in them and refill with rain; town drips run most days
    if (S.hw > 0) S.hw--;
    else if (P.heat && P.seasons && seas() === 1 && SR() < 0.12) {
      S.hw = Math.round(rnd(2, 5));
      S.heatwaves = (S.heatwaves || 0) + 1;
    }
    for (const drip of S.drips || [])
      drip.water =
        drip.kind === 'trough'
          ? 1
          : drip.kind === 'birdbath' || drip.kind === 'saucer'
            ? S.wet > 0.2 || S.soak > 0.4
              ? 1
              : S.hw > 0
                ? Math.max(0, drip.water - 0.5)
                : drip.water
            : drip.kind === 'acdrip'
              ? SR() < (S.hw > 0 || seas() === 1 ? 0.95 : seas() === 2 || seas() === 0 ? 0.5 : 0.1)
                ? 1
                : 0
              : drip.kind === 'petbowl'
                ? SR() < 0.85
                  ? 1
                  : drip.water
                : drip.kind === 'sprinkler'
                  ? S.wet > 0.2 ||
                    S.soak > 0.4 ||
                    SR() < (S.hw > 0 || seas() === 1 ? 0.8 : seas() === 3 ? 0 : 0.3)
                    ? 1
                    : 0
                  : SR() < 0.7
                    ? 1
                    : 0;
    // rats breed toward what each patch can hold (fewer in winter); an empty patch gets new rats moving in now and then
    if (P.rats && S.ratHome) {
      const ratCount = new Array(tileCount).fill(0);
      for (const prey of S.prey) if (prey.rat && !prey.gone) ratCount[tileOf(prey.x, prey.y)]++;
      for (let tileIndex = 0; tileIndex < tileCount; tileIndex++) {
        const capacity = RAT_CAPACITY[LY[tileIndex].kind] || 0;
        if (!capacity) continue;
        const homes = S.ratHome[tileIndex];
        for (
          let births =
            0.4 *
              ratCount[tileIndex] *
              (1 - ratCount[tileIndex] / capacity) *
              seasonValue(climateProfile().rats, 1) +
            (ratCount[tileIndex] < 0.3 * capacity && SR() < 0.3 ? 2 : 0);
          births > 0;
          births--
        )
          if (SR() < Math.min(1, births)) {
            const home = homes[Math.floor(rnd(0, homes.length))];
            if (
              spawnRat(
                home[0] + rnd(-8, 8),
                home[1] + rnd(-8, 8),
                ratCount[tileIndex] < 0.3 * capacity && SR() < 0.5,
              )
            )
              S.ratsBorn = (S.ratsBorn || 0) + 1;
          }
      }
    }
  }
}
// With the Heat option on, bowls' water dries up: a full bowl lasts 2.5
// days, divided by (1 + 2 x the heat level).
function evaporateBowlWater() {
  if (P.heat && S.tick % clockTicks(10) === 0) {
    const evaporation = (clockTicks(10) * (1 + 2 * heatNow())) / (2.5 * DAY);
    for (const bowl of S.act) bowl.water = Math.max(0, (bowl.water ?? 1) - evaporation);
  }
}
// Caretakers' day: a fresh start each morning (life events, vacancies),
// a stand-in's midday feed, an extra evening feed in fall and winter,
// and setting out on the feeding rounds.
/** @param {number} dayShare */
function runCaretakerDay(dayShare) {
  // people: one caretaker per patch, adopters at random
  if (P.care)
    for (const caretaker of S.carers) {
      const day = dayNumber();
      if (caretaker.today !== day && dayShare < 0.03) {
        caretaker.today = day;
        caretaker.went = false;
        caretaker.went2 = false;
        // Early each morning (first 3% of the day): today's start time is their
        // usual start, give or take up to 6% of a day for an unpunctual
        // caretaker (kept between 2% and 30% of the day); fondness for cats not
        // seen for over a day fades 3%.
        caretaker.todayStart = clamp(
          caretaker.start + (SR() - 0.5) * (1 - caretaker.punct) * 0.12,
          0.02,
          0.3,
        );
        for (const memory of caretaker.mem.values()) {
          if (memory.lastDay < day - 1) memory.aff *= 0.97;
        }
        // experiment setting: every caretaker quits in a given year and nobody takes over
        if (P.crQuit && !caretaker.vacant && S.tick >= P.crQuit * YEAR) {
          vacateHouse(caretaker, 'Stopped feeding, and nobody took over');
          caretaker.noRepl = true;
          S.crStopped = (S.crStopped || 0) + 1;
        }
        if (P.life || caretaker.vacant) caretakerLifeDay(caretaker);
      }
      // a stand-in friend during an absence, or a neighbor during a vacancy, fills the bowls once around midday
      if (
        dayShare >= 0.4 &&
        dayShare < 0.43 &&
        caretaker.fill2 !== day &&
        // @ts-expect-error: without a trip yet, away is missing, which is never >= day
        ((caretaker.away >= day && caretaker.sub && !caretaker.vacant) ||
          (caretaker.vacant && caretaker.nbFeed))
      ) {
        caretaker.fill2 = day;
        // a stand-in puts out 85% of a normal fill, a neighbor 60%. A normal
        // fill is a day of 7 x Food x Share a tick, split over the patch's
        // bowls in use.
        const fillShare = caretaker.vacant ? 0.6 : 0.85;
        for (const bowl of S.act)
          if (bowl.ti === caretaker.ti) {
            bowl.stock = Math.min(
              STOCK_CAP * Math.max(1, caretaker.foodScale ?? 1),
              bowl.stock +
                ((fillShare * 7 * P.food * P.share) / bowlsInUse(caretaker.ti)) *
                  DAY *
                  TICK_SCALE *
                  (caretaker.foodScale ?? 1),
            );
            bowl.water = 1;
          }
        S.helpFeeds = (S.helpFeeds || 0) + 1;
      }
      if (
        P.care &&
        caretaker.inside &&
        caretaker.went &&
        !caretaker.went2 &&
        dayShare >= 0.55 &&
        dayShare < 0.7 &&
        seas() >= 2 &&
        !caretaker.vacant &&
        !(/** @type {number} */ (caretaker.away) >= day)
      ) {
        // In fall and winter (seasons 2 and 3), late in the day (55% to 70%), a
        // caretaker who did the rounds checks again: if a bowl is under 250, with
        // chance equal to their reliability they add 45% of a normal fill to
        // each low bowl (x their generosity, x1.15 in fall, x1.4 in winter).
        caretaker.went2 = true;
        const lowBowls = S.act.filter(bowl => bowl.ti === caretaker.ti && bowl.stock < 250);
        if (lowBowls.length && SR() < caretaker.rel) {
          for (const bowl of lowBowls)
            bowl.stock = Math.min(
              STOCK_CAP * 1.4 * Math.max(1, caretaker.foodScale ?? 1),
              bowl.stock +
                ((0.45 * 7 * P.food * P.share) / bowlsInUse(caretaker.ti)) *
                  DAY *
                  TICK_SCALE *
                  caretaker.gen *
                  (caretaker.foodScale ?? 1) *
                  seasonValue([1, 1, 1.15, 1.4], 1),
            );
          S.extraFeeds = (S.extraFeeds || 0) + 1;
          caretakerLog(caretaker, 'The bowls were nearly empty, so put out an extra evening feed');
        }
      }
      if (
        caretaker.inside &&
        !caretaker.went &&
        dayShare >= caretaker.todayStart &&
        dayShare < 0.5
      ) {
        // Time for the rounds: an absent caretaker's bowls go unfilled today. A
        // present one goes with chance (reliability x the Reliability setting)
        // minus up to 0.6 in rain for one who isn't hardy, with 25 treats x
        // generosity; the route visits each of their bowls and ends at home.
        // Otherwise they skip today.
        caretaker.went = true;
        if (caretaker.vacant || /** @type {number} */ (caretaker.away) >= day) {
          for (const bowl of S.act) if (bowl.ti === caretaker.ti) bowl.skip = day;
        } else if (SR() < caretaker.rel * (P.crRel ?? 1) - wetNow() * 0.6 * (1 - caretaker.hardy)) {
          caretaker.inside = false;
          caretaker.done = false;
          caretaker.clk = 0;
          caretaker.rounds++;
          updateFoodScale(caretaker);
          updateBowls(caretaker);
          caretaker.x = caretaker.home[0];
          caretaker.y = caretaker.home[1];
          caretaker.age = 0;
          caretaker.treats = Math.round(25 * caretaker.gen);
          caretaker.wait = 0;
          caretaker.best = null;
          caretaker.route = [
            ...S.act
              .filter(bowl => bowl.ti === caretaker.ti)
              .map(bowl => {
                /** @type {Point} */
                let spot = [bowl.x + 22, bowl.y - 6];
                if (water(...spot) || inRoad(...spot)) spot = nearestDry(...spot);
                return /** @type {[number, number, Bowl]} */ ([spot[0], spot[1], bowl]);
              }),
            [caretaker.home[0], caretaker.home[1], null],
          ];
          caretaker.seenToday = new Set();
          caretaker.seen2 = new Set();
          S.hum.push(caretaker);
        } else {
          caretaker.missed++;
          caretakerLog(caretaker, 'Skipped the rounds today');
          for (const bowl of S.act) if (bowl.ti === caretaker.ti) bowl.skip = day;
        }
      }
    }
}
// Caretakers on their rounds. A round takes about 3 hours, a guess at what
// looks right. Most of it is walking, 690 px on average, so they walk faster
// than adopters. Waits at a bowl are short (pat in makeCarer), so what
// happens there happens often: the three checks below come 3 times as often
// as they did when waits were 3 times as long
// (docs/design/longer-days.md, decision 6).
const CARER_WALK = 6, // px a tick
  CARER_STUCK = 32, // ticks without getting closer before a stop within 40 px counts as reached
  CARER_LOOK_EVERY = 3, // ticks between looks at which cats are near, and between treats
  CARER_HANDS_EVERY = 13, // ticks between chances to pick a cat up
  TRUST_IN_VIEW = 0.025, // trust gained by a cat that comes within 250 px, once a round
  TRUST_CLOSE = 0.07, // the same within 80 px, on top
  TRUST_TREAT = 0.04; // and for each treat
// How many counts of handling a caretaker near a kitten gives it per check
// (see handlingNear). Anyone else gives 1. A caretaker walks 2.5 times as
// fast and waits a third as long as before 2026-12-22, so each check with
// one near stands for about 3 checks of the older, slower round
// (notes/2026-12-30-kittens-grow-up-tame.md).
const CARER_HANDLING = 3;
// The counts of handling a kitten gets from the people near it now: a
// caretaker or adopter within 70 px, or, once it is out of the nest, a
// passer-by within 50 px. Several people together count as the one who gives
// the most.
/** @param {Cat} kitten */
function handlingNear(kitten) {
  let counts = 0;
  for (const person of S.hum) {
    if (Math.hypot(person.x - kitten.x, person.y - kitten.y) >= 70) continue;
    if (person.kind === 'care') return CARER_HANDLING;
    counts = 1;
  }
  if (counts || kitten.nest || !S.walk) return counts;
  return S.walk.some(
    (/** @type {Person} */ walker) => Math.hypot(walker.x - kitten.x, walker.y - kitten.y) < 50,
  )
    ? 1
    : 0;
}
// Adopters' visits: times as shares of a day, walking pace in px a tick. The 4-hour look is a compromise between a real visit (an hour or
// two) and one long enough to see and to stroll past a few cats at this
// scale; it is a guess, not from a source.
const ADOPTER_LOOK = DAY / 6, // 4 hours (100 ticks of a 600-tick day)
  ADOPTER_WALK = 2.4, // to and from the road
  ADOPTER_SPARE = DAY / 60, // they aim to be back at the road this long before dark
  ADOPTER_LATEST = DAY / 4; // nobody sets out later than this before dark
// The chance that an adopter takes a fully tame cat they have picked; for
// other cats it is multiplied by their tameness. At a shelter, 41% of the
// people who meant to adopt a dog and met one did not adopt it (Protopopova
// & Wynne 2014, Applied Animal Behaviour Science 157:109-116). No such
// figure was found for cats.
const ADOPTER_TAKES = 0.59;
// Ticks from now until nightfall (negative once it is dark).
/** @param {number} dayShare */
const ticksToNightfall = dayShare => (nightStart() - dayShare) * DAY;
// The point beside the nearest road, 12 px off its edge, on the side facing
// (x, y); null if the map has no road or the point is in water. Roads are
// checked every 20 px.
/**
 * @param {number} x
 * @param {number} y
 * @returns {Point | null}
 */
function nearestRoadside(x, y) {
  /** @type {Point | null} */
  let best = null,
    bestDist = Infinity;
  for (const road of ROADS)
    for (let along = 0; along <= road.len; along += 20) {
      const [roadX, roadY] = roadAt(road, along);
      if (roadX < 0 || roadX > W || roadY < 0 || roadY > H) continue;
      const dist = Math.hypot(x - roadX, y - roadY),
        offset = road.w / 2 + 12;
      if (dist - offset < bestDist && dist > offset) {
        bestDist = dist - offset;
        best = [roadX + ((x - roadX) / dist) * offset, roadY + ((y - roadY) / dist) * offset];
      }
    }
  return best && !water(best[0], best[1]) ? best : null;
}
// By day, now and then an adopter comes looking for a cat in a random
// patch (P.rate a week per patch). They come early enough to be gone by
// dark, so in winter they come in the first hours of the morning; the odds
// per tick are raised to match, which keeps the number of visits the same.
/**
 * @param {number} dayShare
 * @param {number} tileCount
 */
function sendAdopters(dayShare, tileCount) {
  const daylightLeft = ticksToNightfall(dayShare),
    arrivalTicks = nightStart() * DAY - ADOPTER_LATEST;
  if (
    P.adopt &&
    daylightLeft > ADOPTER_LATEST &&
    S.hum.filter(person => person.kind === 'adopt').length < tileCount &&
    SR() < (P.rate * tileCount) / (7 * arrivalTicks)
  ) {
    // Pick a spot in the patch to look around. The adopter walks there from
    // the nearest road and back, so it has to be close enough to do both,
    // and look around, before dark, with no water in the way. No visit if 40
    // tries find no such spot.
    const tileIndex = Math.floor(rnd(0, tileCount)),
      [originX, originY] = tileOrigin(tileIndex),
      reach = ((daylightLeft - ADOPTER_LOOK - ADOPTER_SPARE) / 2) * ADOPTER_WALK;
    for (let tries = 0; tries < 40; tries++) {
      const [lookX, lookY] = fieldSpot(tileIndex),
        roadside = nearestRoadside(lookX, lookY);
      if (!roadside) continue;
      const [startX, startY] = roadside;
      if (
        Math.hypot(lookX - startX, lookY - startY) > reach ||
        crossesWater(startX, startY, lookX, lookY)
      )
        continue;
      S.hum.push({
        kind: 'adopt',
        ox: originX,
        oy: originY,
        sx: startX,
        sy: startY,
        x: startX,
        y: startY,
        arriving: true,
        look: ADOPTER_LOOK,
        wx: lookX,
        wy: lookY,
        age: 0,
      });
      break;
    }
  }
}
// Caretakers on their rounds (filling bowls, hand-feeding, naming cats)
// and adopters (walking in, looking around, taking a cat home), one step each.
/** @param {number} dayShare */
function moveCaretakersAndAdopters(dayShare) {
  // how much caretakers and adopters favor each type of cat
  const typePreference = PREF[P.pref];
  for (const person of S.hum) {
    let goalX,
      goalY,
      speed = person.kind === 'care' ? CARER_WALK : ADOPTER_WALK;
    // An adopter who can't get back to the road gives up after 2,400 ticks, a
    // caretaker's round after the adult age in ticks.
    if (person.kind === 'adopt' && ++person.age > 2400) {
      person.done = true;
      S.hTimeout = (S.hTimeout || 0) + 1;
      continue;
    }
    if (person.kind === 'care' && ++person.age > ADULT) {
      person.inside = true;
      person.done = true;
      S.cTimeout = (S.cTimeout || 0) + 1;
      continue;
    }
    if (person.kind === 'care') {
      if (person.wait > 0) {
        person.wait--;
        goalX = person.x;
        goalY = person.y;
        // While waiting at a bowl: cats within 250 px that come into view gain
        // a little trust, and now and then the caretaker may handle a cat
        // (carerHands).
        if (person.clk % CARER_LOOK_EVERY === 1) {
          if (!person.seen2) person.seen2 = new Set();
          near(catGrid, person.x, person.y, 250, cat => {
            if (person.seen2.has(cat.id) || cat.nest) return;
            person.seen2.add(cat.id);
            person.lastSeen?.set(cat.id, person.rounds);
            let memory = person.mem.get(cat.id);
            if (!memory) {
              memory = { aff: 0, seen: 0, lastDay: 0, t: cat.t, tr: 0 };
              person.mem.set(cat.id, memory);
            }
            trustAdd(cat, memory, TRUST_IN_VIEW);
          });
        }
        if (person.clk % CARER_HANDS_EVERY === 6) carerHands(/** @type {Caretaker} */ (person));
        // Treats: each cat within 80 px is seen (first time today:
        // +1 seen, more trust, fondness + 4% x tameness). A cat is picked for a
        // treat with weight type preference x the caretaker's taste for its type
        // x tameness x (0.3 if its energy is 85 or more) x (1 + 3 x fondness) to
        // the power of how much they play favorites. Only a cat that is awake and
        // free, and out of the nest, can take one. A treat is 8 energy, +3%
        // fondness, and more trust. Past 60% fondness the cat gets a name.
        if (++person.clk % CARER_LOOK_EVERY === 0) {
          let weightTotal = 0;
          /** @type {[Cat, number, CatMemory][]} */
          const candidates = [];
          near(catGrid, person.x, person.y, 80, cat => {
            let memory = person.mem.get(cat.id);
            if (!memory) {
              memory = { aff: 0, seen: 0, lastDay: 0, t: cat.t, tr: 0 };
              person.mem.set(cat.id, memory);
            }
            const tameness = tameTo(cat, person);
            if (!person.seenToday.has(cat.id)) {
              person.seenToday.add(cat.id);
              memory.seen++;
              memory.lastDay = dayNumber();
              trustAdd(cat, memory, TRUST_CLOSE);
              memory.aff = Math.min(1, memory.aff + 0.04 * tameness);
            }
            const weight =
              typePreference[cat.t] *
              person.taste[cat.t] *
              tameness *
              (cat.E < 85 ? 1 : 0.3) *
              Math.pow(1 + 3 * memory.aff, person.fav);
            const canEat = !cat.sleep && !cat.nest && !cat.inTrap && !cat.held && !cat.dead;
            if (canEat && weight > 0 && person.treats > 0) {
              candidates.push([cat, weight, memory]);
              weightTotal += weight;
            }
          });
          if (weightTotal > 0) {
            let pick = SR() * weightTotal;
            for (const [cat, weight, memory] of candidates) {
              pick -= weight;
              if (pick <= 0) {
                gain(cat, 8, PALATABILITY.treat);
                person.treats--;
                person.fed++;
                S.treats++;
                logEvent(cat, 'treat', 'Hand-fed by ' + person.name, 'treats');
                memory.aff = Math.min(1, memory.aff + 0.03);
                trustAdd(cat, memory, TRUST_TREAT);
                if (memory.aff > 0.6 && !memory.name) {
                  const usedNames = new Set([...person.mem.values()].map(entry => entry.name));
                  let nameIndex = (cat.id * 7 + person.ti) % CAT_NAMES.length;
                  for (
                    let tries = 0;
                    tries < CAT_NAMES.length && usedNames.has(CAT_NAMES[nameIndex]);
                    tries++
                  )
                    nameIndex = (nameIndex + 1) % CAT_NAMES.length;
                  memory.name = CAT_NAMES[nameIndex];
                  cat.nick = memory.name;
                  person.named++;
                  caretakerLog(
                    /** @type {Caretaker} */ (person),
                    'Started calling ' +
                      TY[cat.t].k.toLowerCase() +
                      ' #' +
                      cat.id +
                      ' "' +
                      memory.name +
                      '"',
                  );
                  logEvent(
                    cat,
                    'named',
                    person.name +
                      ' started calling ' +
                      (cat.fem ? 'her' : 'him') +
                      ' "' +
                      memory.name +
                      '"',
                  );
                }
                break;
              }
            }
          }
        }
      } else {
        // On the way: bury bodies within 90 px (not in cover). Then walk to the
        // next stop; on reaching it (within 3 px, or within 40 px after
        // CARER_STUCK ticks without getting closer) fill the bowl: a normal fill x
        // generosity, x1.15 in fall and x1.4 in winter, capped at the bowl
        // limit (raised the same way). Then wait there the caretaker's usual
        // time (person.pat). The last stop is home.
        if (S.bodies)
          for (const body of S.bodies)
            if (
              !body.gone &&
              body.spot !== 'cover' &&
              Math.abs(body.x - person.x) < 90 &&
              Math.abs(body.y - person.y) < 90
            ) {
              body.gone = 1;
              S.bodyBuried = (S.bodyBuried || 0) + 1;
              caretakerLog(
                /** @type {Caretaker} */ (person),
                'Found a dead ' + (body.kit ? 'kitten' : 'cat') + ' and buried it',
              );
            }
        const [stopX, stopY] = person.route[0];
        goalX = stopX;
        goalY = stopY;
        const stopDist = Math.hypot(person.x - stopX, person.y - stopY);
        if (person.best == null || stopDist < person.best - 1) {
          person.best = stopDist;
          person.bt = 0;
        } else person.bt++;
        if (stopDist < 3 || (stopDist < 40 && person.bt > CARER_STUCK)) {
          person.best = null;
          const bowl = person.route[0][2];
          if (bowl && P.care && bowl.q < bowlsInUse(person.ti)) {
            bowl.stock = Math.min(
              STOCK_CAP * seasonValue([1, 1, 1.15, 1.4], 1) * Math.max(1, person.foodScale ?? 1),
              bowl.stock +
                ((7 * P.food * P.share) / bowlsInUse(person.ti)) *
                  DAY *
                  TICK_SCALE *
                  person.gen *
                  (person.foodScale ?? 1) *
                  seasonValue([1, 1, 1.15, 1.4], 1),
            );
            bowl.water = 1;
          }
          person.route.shift();
          if (!person.route.length) {
            person.done = true;
            person.inside = true;
            continue;
          }
          person.wait = person.pat;
        }
      }
    } else {
      // An adopter walks in from the road; looks around for 4 hours,
      // strolling between spots up to 140 px apart at 1.1 px a tick; then
      // picks one cat within 120 px (not nesting) with weight type preference
      // x tameness squared (x0.05 for a nursing mother, who goes with her
      // unweaned kittens), takes it or decides not to (ADOPTER_TAKES), and
      // walks back to the road. If dark is closer than
      // the walk back allows, they stop looking and pick right away.
      const walkBack = Math.hypot(person.x - person.sx, person.y - person.sy) / ADOPTER_WALK;
      if (!person.leaving && ticksToNightfall(dayShare) < walkBack + ADOPTER_SPARE) {
        person.arriving = false;
        person.look = 0;
      }
      if (person.leaving) {
        goalX = person.sx;
        goalY = person.sy;
        if (Math.hypot(person.x - person.sx, person.y - person.sy) < 4) {
          person.done = true;
          continue;
        }
      } else if (person.arriving) {
        goalX = person.wx;
        goalY = person.wy;
        if (Math.hypot(person.x - person.wx, person.y - person.wy) < 5) person.arriving = false;
      } else if (person.look > 0) {
        person.look--;
        goalX = person.wx;
        goalY = person.wy;
        speed = 1.1;
        if (Math.hypot(person.x - person.wx, person.y - person.wy) < 5) {
          person.wx = clamp(person.x + rnd(-140, 140), person.ox + 40, person.ox + 960);
          person.wy = clamp(person.y + rnd(-100, 100), person.oy + 40, person.oy + 610);
          if (
            inRoad(person.wx, person.wy) ||
            water(person.wx, person.wy) ||
            crossesWater(person.x, person.y, person.wx, person.wy) ||
            crossesWater(person.wx, person.wy, person.sx, person.sy)
          ) {
            person.wx = person.x;
            person.wy = person.y;
          }
        } else if (person.av) {
          // Water in the way after all: the line from the last spot ran clear of
          // it, but they walked a little beside that line. They stop here and
          // pick another spot, since following the shore led one of them
          // away from the road until after dark (notes/2026-12-31-smaller-bugs.md).
          person.wx = person.x;
          person.wy = person.y;
          person.av = 0;
          person.avH = null;
        }
      } else {
        let weightTotal = 0;
        /** @type {[Cat, number, boolean][]} */
        const candidates = [];
        near(catGrid, person.x, person.y, 120, cat => {
          if (cat.nest) return;
          // a mother with unweaned kittens keeps her distance and is hard to handle; on the rare day she is taken, her kittens go with her
          const nursing =
              !!cat.litter && litterOf(cat).some(kitten => kitten.age < WEAN_A && !kitten.dead),
            weight = typePreference[cat.t] * tameTo(cat, null) ** 2 * (nursing ? 0.05 : 1);
          candidates.push([cat, weight, nursing]);
          weightTotal += weight;
        });
        if (weightTotal > 0) {
          let pick = SR() * weightTotal;
          for (const [cat, weight, nursing] of candidates) {
            pick -= weight;
            if (pick <= 0) {
              // having picked a cat, they may still go home without it, the
              // more so the less tame it is
              if (SR() >= ADOPTER_TAKES * tameTo(cat, null)) {
                person.declined = true;
                S.adoptDeclined = (S.adoptDeclined || 0) + 1;
                break;
              }
              cat.dead = 'Adopted';
              person.took = TY[cat.t].col;
              if (nursing) {
                for (const kitten of litterOf(cat))
                  if (kitten.age < WEAN_A && !kitten.dead) kitten.dead = 'Adopted';
                S.momsAdopted = (S.momsAdopted || 0) + 1;
                logEvent(cat, 'adopt', 'Taken in by an adopter together with her kittens');
              }
              break;
            }
          }
        }
        person.leaving = true;
        goalX = person.x;
        goalY = person.y;
      }
    }
    if (person.id == null) person.id = S.nid++;
    if (!(person.kind === 'care' && person.wait > 0)) unstick(person, goalX, goalY, 200);
    const dist = Math.hypot(goalX - person.x, goalY - person.y) || 1;
    // An adopter plans the walk around the water that is always there, and
    // wades a flood's shallow edge. Blocked by it, they paced the bank until
    // after dark (notes/2026-12-25-adopters-wade-floods.md).
    const [nextX, nextY] = moveAround(
      person.x,
      person.y,
      person.x + ((goalX - person.x) / dist) * Math.min(speed, dist),
      person.y + ((goalY - person.y) / dist) * Math.min(speed, dist),
      goalX,
      goalY,
      person,
      person.kind === 'adopt' ? deepWater : water,
    );
    person.x = nextX;
    person.y = nextY;
    if (dist > 1) person.h = Math.atan2(goalY - person.y, goalX - person.x);
  }
  S.hum = S.hum.filter(person => !person.done);
}
// Passers-by in the old city walk the alleys; most carry a snack for a
// cat that comes up to them.
/** @param {boolean} isNight */
function updatePassersBy(isNight) {
  // passers-by in the old city: people walking the streets, most of whom stop to give a cat a bite if one comes up to them
  if (P.care && S.cityT.length) {
    // A new walker per city patch: chance 1/18 a tick by day, 1/200 at
    // night, up to 70% fewer in rain, 30% fewer in winter. They start at a
    // random point of an alley in the patch and walk 250 to 800 px at 1.5 px
    // a tick, 5 px off the alley's edge; 90% carry 1 to 3 snacks.
    for (const tileIndex of S.cityT)
      if (
        SR() <
        (isNight ? 1 / 200 : 1 / 18) * (1 - 0.7 * wetNow()) * (seas() === 3 ? 0.7 : 1) * TICK_SCALE
      ) {
        const [originX, originY] = tileOrigin(tileIndex);
        const alleys = ROADS.map((road, roadIndex) => roadIndex).filter(
          roadIndex => ROADS[roadIndex].k === 'alley',
        );
        if (!alleys.length) break;
        const alleyIndex = alleys[Math.floor(rnd(0, alleys.length))],
          road = ROADS[alleyIndex];
        for (let tries = 0; tries < 12; tries++) {
          const start = rnd(0, road.len),
            [x, y] = roadAt(road, start);
          if (x > originX && x < originX + TW && y > originY && y < originY + TH) {
            S.walk.push({
              ri: alleyIndex,
              s: start,
              dir: SR() < 0.5 ? 1 : -1,
              side: SR() < 0.5 ? 1 : -1,
              left: rnd(250, 800),
              food: SR() < 0.9 ? 1 + Math.floor(rnd(0, 3)) : 0,
              wait: 0,
              x,
              y,
              h: 0,
              ti: tileIndex,
            });
            break;
          }
        }
      }
    for (const walker of S.walk) {
      const road = ROADS[walker.ri];
      if (walker.wait > 0) walker.wait--;
      else {
        walker.s += walker.dir * 1.5;
        walker.left -= 1.5;
        if (walker.left <= 0 || walker.s < 0 || walker.s > road.len) {
          walker.gone = 1;
          continue;
        }
      }
      const [x, y, angle] = roadAt(road, walker.s),
        offset = road.w / 2 + 5;
      walker.x = x - Math.sin(angle) * walker.side * offset;
      walker.y = y + Math.cos(angle) * walker.side * offset;
      if (!walker.wait) walker.h = walker.dir > 0 ? angle : angle + Math.PI;
      // Every 6 ticks, the nearest awake cat within 40 px gets a snack (10
      // energy) with chance 0.6 x (0.3 + 0.7 x tameness), x0.2 if its energy
      // is 90 or more; the walker stops for 45 ticks.
      if (walker.food > 0 && !walker.wait && (S.tick + walker.ri) % 6 === 0) {
        let best = /** @type {Cat | null} */ (null),
          bestDist = 40;
        near(catGrid, walker.x, walker.y, 40, (cat, d2) => {
          const dist = Math.sqrt(d2);
          if (dist < bestDist && !cat.sleep) {
            bestDist = dist;
            best = cat;
          }
        });
        if (best && SR() < 0.6 * (0.3 + 0.7 * best.tr.tame) * (best.E < 90 ? 1 : 0.2)) {
          gain(best, 10, PALATABILITY.treat);
          walker.food--;
          walker.wait = 45;
          walker.h = Math.atan2(best.y - walker.y, best.x - walker.x);
          S.passFed++;
          logEvent(best, 'pass', 'Given a snack by a passer-by', 'treats');
        }
      }
    }
    S.walk = S.walk.filter((/** @type {Person} */ walker) => !walker.gone);
  }
}
// The start of each cat's tick: it ages a tick, gets out of water if it
// somehow ended up there, gives up a target it is stuck on, and pays its
// basic energy cost.
/** @param {Cat} c */
function beginCatTick(c) {
  const traits = c.tr;
  c.age++;
  if (c.fl && c.tgt && c.tgt.k === 'drink') c.tgt.ft = (c.tgt.ft || 0) + 1;
  c.fl = null;
  if (c.age === ADULT) S.grew++;
  if ((S.tick + c.id) % 30 === 0 && water(c.x, c.y)) {
    [c.x, c.y] = nearestDry(c.x, c.y);
    S.rescues = (S.rescues || 0) + 1;
  }
  if (
    c.tgt &&
    c.moving &&
    !c.fl &&
    c.wait === 0 &&
    !safeSpot(c) &&
    unstick(c, c.tgt.x, c.tgt.y, 400)
  ) {
    c.tgt = null;
    c.dec = 0;
  }
  // Energy cost: 30 a day (0.05 a tick of a 600-tick day), plus 0.018 x speed
  // trait x pace (startMove) for each tick it moves. Moving is paid for by the
  // distance, so it is not scaled by TICK_SCALE. It was 0.012 until 2026-12-22; at 1,200 ticks a
  // day cats spend less of the day getting to food, almost none starved, and
  // the colony grew by 40%. 0.018 brings starvation back (a tuning guess;
  // NOTES.md, 2026-12-22). All of it x0.7
  // with plot armor; x(0.75 + 0.25 x reserves) when thin, x(1 + 0.5 x
  // excess) when fat; x0.8 neutered; x0.7 for kittens; x0.75 while resting.
  // Rain on a cat in the open costs 0.03 x rain (x1.5 for kittens, half in
  // a pile) and soaks its coat (c.wc); a wet coat costs 0.012 x wetness as
  // it dries.
  c.E -=
    (0.05 * TICK_SCALE + (c.moving ? 0.018 * traits.spd * (c.pace ?? 1) : 0)) *
    (hasPlotArmor(c) ? 0.7 : 1) *
    (c.bc < 1 ? 0.75 + 0.25 * c.bc : 1 + 0.5 * (c.bc - 1)) *
    (c.neut ? 0.8 : 1) *
    (c.age < ADULT ? 0.7 : 1) *
    (c.tgt && (c.tgt.k === 'rest' || (c.tgt.k === 'perch' && c.perchOn)) ? 0.75 : 1);
  if (S.wet > 0.25 && !underCover(c)) {
    c.E -= 0.03 * S.wet * (c.age < ADULT ? 1.5 : 1) * (c.sleep && c.pile ? 0.5 : 1) * TICK_SCALE;
    c.wetT = (c.wetT || 0) + 1;
    c.wc = Math.min(1, c.wc + 0.01 * S.wet * TICK_SCALE);
  } else if (c.wc > 0) {
    c.E -= 0.012 * c.wc * (c.age < ADULT ? 1.5 : 1) * TICK_SCALE;
    c.wc = Math.max(0, c.wc - 0.0015 * (c.sleep && c.pile ? 2 : 1) * TICK_SCALE);
  }
}
// Thirst (with the Heat option), parasites, aging, cat flu, FeLV,
// contagion, and wounds. Returns true if the cat died.
/** @param {Cat} c */
function updateHealth(c) {
  // thirst: drains over a day or two, faster in the heat, on the move, and while nursing; rain puddles top it up; milk covers young kittens.
  // Out of water, a cat weakens and dies within a couple of days. Heat itself costs energy for a cat caught out in the sun.
  if (P.heat) {
    const heat = heatNow();
    // Water (c.hyd, 1 = full) drains by (0.6 + 1.6 x heat) / 1.6 days a
    // tick, x1.3 moving, x0.6 asleep, x1.3 nursing: about 2.7 days to run
    // dry with no heat. Kittens on milk stay full; rain tops it up. Out of water a cat loses 0.05 energy a tick and dies
    // after 2.5 days (6 with plot armor). In heat over 0.45, an awake cat in
    // the open loses 0.03 x (heat - 0.45) a tick.
    if (c.hyd == null) c.hyd = 1;
    if (c.age < WEAN_A && c.mom && !c.mom.dead) c.hyd = 1;
    else {
      c.hyd -=
        ((0.6 + 1.6 * heat) * (c.moving ? 1.3 : 1) * (c.sleep ? 0.6 : 1) * (c.litter ? 1.3 : 1)) /
        (1.6 * DAY);
      if (S.wet > 0.3 || S.soak > 0.4) c.hyd = Math.min(1, c.hyd + 0.003 * TICK_SCALE);
      if (c.hyd <= 0) {
        c.hyd = 0;
        c.dryT = (c.dryT || 0) + 1;
        c.E -= 0.05 * TICK_SCALE;
        if (c.dryT > (hasPlotArmor(c) ? 6 : 2.5) * DAY) {
          c.dead = 'Dehydration';
          return true;
        }
      } else c.dryT = 0;
    }
    if (heat > 0.45 && !c.sleep && !underCover(c))
      c.E -= 0.03 * (heat - 0.45) * (c.age < ADULT ? 1.5 : 1) * TICK_SCALE;
  }
  // Parasites build up to full in 2.5 days unless groomed off; old age
  // (c.old) rises from 0 at 70% of the life span to 1 at 100%, and rank
  // fades with it.
  c.para = Math.min(1, c.para + 1 / (2.5 * DAY));
  c.old = c.life ? clamp((c.age / c.life - 0.7) / 0.3, 0, 1) : 0;
  if (c.old > 0) c.dom *= 1 - 0.0006 * c.old * TICK_SCALE;
  // cat flu (rates and sources: docs/SOURCES.md, area 1): one to three weeks of the year ill, energy drain, mostly dangerous to kittens and weak or immune-suppressed cats; then immune for a while, and partly protected for life
  // Cat flu costs 0.015 energy a tick. Death chance per tick: 7e-4 for a
  // kitten, 2e-5 for an adult, x(1 + rain) x(0.5 + parasites) x(1 + 2 x
  // thinness) x immunity x(1 + 2 x old age) x0.1 with plot armor. On
  // recovery the cat is immune for a quarter of a year, and partly protected
  // after that (infectURI).
  if (c.uri > 0 && P.dis) {
    c.uri--;
    c.E -= 0.015 * catFluRateScale() * TICK_SCALE;
    if (c.uri === 0) {
      c.uriImm = S.tick + catFluImmunityTicks();
      logEvent(c, 'uriok', 'Got over cat flu');
    }
    if (
      SR() <
      (c.age < ADULT ? 7e-4 : 2e-5) *
        catFluRateScale() *
        TICK_SCALE *
        (1 + S.wet) *
        (0.5 + c.para) *
        (1 + 2 * thinOf(c)) *
        immunityFactor(c) *
        (1 + 2 * c.old) *
        (hasPlotArmor(c) ? 0.1 : 1)
    ) {
      c.dead = 'Cat flu';
      return true;
    }
  }
  if (c.felv && P.dis && S.tick > c.felvEnd && !hasPlotArmor(c)) {
    c.dead = 'FeLV';
    return true;
  }
  // every 20 ticks an infected cat may pass it to cats within 14 px (more
  // when both sleep) and to its grooming partner
  // (nearness lasts as long in hours at any day length, so that check follows the clock; a grooming session lasts
  // as long in ticks, so that one does not)
  if (P.dis && (c.uri > 0 || c.felv)) {
    if ((S.tick + c.id) % clockTicks(20) === 0)
      near(catGrid, c.x, c.y, 14, other => {
        if (other !== c && !other.dead) contact(c, other, c.sleep && other.sleep ? 0.5 : 0.2);
      });
    if ((S.tick + c.id) % 20 === 0 && c.grO) contact(c, c.grO, 1);
  }
  // wounds heal (faster when groomed and well fed) but can turn into abscesses, which drain energy and occasionally kill
  if (c.wound > 0) {
    // A wound heals 0.0012 a tick (0.0004 as an abscess), x1.5 when groomed,
    // x(0.5 + 0.5 x reserves). It turns into an abscess with chance 0.0004 x
    // wound x(0.5 + parasites) x(2 - reserves) a tick; an abscess costs 0.015
    // energy a tick and kills with chance 2.3e-5 x(2 - reserves) x immunity.
    c.wound = Math.max(
      0,
      c.wound -
        (c.abscess ? 0.0004 : 0.0012) *
          (c.gr > 0 ? 1.5 : 1) *
          (0.5 + 0.5 * Math.min(1, c.bc)) *
          TICK_SCALE,
    );
    if (!c.abscess && SR() < 0.0004 * c.wound * (0.5 + c.para) * (2 - c.bc) * TICK_SCALE) {
      c.abscess = true;
      S.abscesses = (S.abscesses || 0) + 1;
      logEvent(c, 'abscess', 'A bite wound turned into an abscess');
    }
    if (c.abscess) {
      c.E -= 0.015 * TICK_SCALE;
      if (
        SR() <
        2.3e-5 * (2 - c.bc) * immunityFactor(c) * (hasPlotArmor(c) ? 0.1 : 1) * TICK_SCALE
      ) {
        c.dead = 'Fight injury';
        return true;
      }
    }
    if (c.wound === 0) c.abscess = false;
  }
}
// A young tom's one-time choice to leave home (see below). Returns
// nothing; a tom that leaves the map walks to the nearest edge.
/** @param {Cat} c */
function tomLeavesHome(c) {
  // young toms leave home, once, at an age between 1 and 2 years drawn for each cat: some move to another patch,
  // some leave the area altogether. A male that arrived from elsewhere before that age decides too, since toms also
  // move on between groups (Liberg 2000). Fewer leave in the old city: no males left a dense urban colony
  // (Devillard 2003; NOTES.md, 2026-12-22; docs/SOURCES.md, area 6)
  if (
    !c.fem &&
    c.age === c.leaveHomeAge &&
    !c.hero &&
    P.gens &&
    SR() < (c.neut || LY[tileOf(c.x, c.y)].kind === 'city' ? 0.2 : 0.6)
  ) {
    // 60% of leavers settle in another patch, the rest leave the map
    if (K > 1 && SR() < 0.6) {
      let tileIndex = tileOf(c.x, c.y),
        newTile = tileIndex;
      for (let i = 0; i < 10 && newTile === tileIndex; i++) newTile = Math.floor(rnd(0, K * K));
      const [homeX, homeY] = homeSpot(c.t, newTile);
      c.hx = homeX;
      c.hy = homeY;
      S.moved = (S.moved || 0) + 1;
      logEvent(c, 'disperse', 'Left his birth colony for another patch');
    } else {
      const edgeDists = [c.x, W - c.x, c.y, H - c.y],
        edge = edgeDists.indexOf(Math.min(...edgeDists));
      c.leaving = true;
      c.leaveX = edge === 0 ? 2 : edge === 1 ? W - 2 : c.x;
      c.leaveY = edge === 2 ? 2 : edge === 3 ? H - 2 : c.y;
      c.tgt = null;
      c.dec = 0;
    }
  }
}
// Infanticide: a tom checks every 20 ticks for kittens in a nest within
// 18 px that are not his or kin, and whose mother is not his friend;
// with no adult female of the family within 45 px, each is killed with
// chance 0.15%.
/** @param {Cat} c */
function tomKillsKittens(c) {
  // an unrelated tom that comes across an unguarded nest may kill the kittens
  if (
    isTom(c) &&
    (S.tick + c.id) % clockTicks(20) === 0 &&
    !(/** @type {number} */ (c.avoidT) > S.tick)
  )
    near(catGrid, c.x, c.y, 18, kitten => {
      if (
        !kitten.nest ||
        kitten.dead ||
        kitten.dadId === c.id ||
        sameLine(kitten, c) ||
        (kitten.mates && kitten.mates.has(c.id)) ||
        (kitten.mom && friend(c, kitten.mom) > 0.1)
      )
        return;
      let guard = false;
      near(catGrid, kitten.x, kitten.y, 45, other => {
        if (
          other.fem &&
          other.age > ADULT &&
          !other.dead &&
          (other === kitten.mom || sameLine(other, kitten))
        ) {
          guard = true;
          return false;
        }
      });
      if (!guard && SR() < 0.0015) {
        kitten.dead = 'Killed by a tom';
        logEvent(c, 'infant', 'Killed a litter of kittens in an unguarded nest');
        if (kitten.mom)
          logEvent(kitten.mom, 'lostkits', 'Lost kittens to a tom while away from the nest');
      }
    });
}
// Cold costs energy (more in snow outside a shed, less curled up, in a
// shed, a pile, a hedge, or the woods; x(2 - reserves), x1.5 for kittens).
// Energy below zero comes out of body reserves (c.bc, 1 = normal); a cat
// whose reserves reach zero starves. Returns true if it died.
/** @param {Cat} c */
function burnReserves(c) {
  {
    const cold = coldNow();
    if (cold > 0)
      c.E -=
        cold *
        (1 + 0.5 * (S.snow || 0) * (c._sh ? 0 : 1)) *
        (2 - c.bc) *
        (c.sleep ? (c.pose === 'curl' ? 0.85 : c.pose === 'sprawl' ? 1.15 : 1) : 1) *
        (c.age < ADULT ? 1.5 : 1) *
        (envOf(c)._sh ? 0.2 : c.sleep && c.pile ? 0.4 : c._wd || c.inH ? 0.7 : 1);
  }
  if ((S.tick + c.id) % 10 === 0) c.inH = inHedge(c.x, c.y);
  if (c.E < 0) {
    c.bc += c.E / (c.age < ADULT ? KITTEN_BODY_RESERVE : BODY_RESERVE);
    c.E = 0;
    if (!c.starving && c.bc < 1) {
      c.starving = true;
      S.starveEp = (S.starveEp || 0) + 1;
      logEvent(c, 'starve', 'Ran out of energy and started living off its body reserves');
    }
  }
  if (c.bc <= 0) {
    c.dead = 'Starved';
    return true;
  }
}
// Whether a queen has kittens to stay for: unweaned ones, or a litter on the
// way. She does not leave the map then. Females mostly stay where they were
// born (Liberg 2000). Until 2026-12-31 pregnant queens could leave
// (notes/2026-12-31-smaller-bugs.md).
/** @param {Cat} c */
const staysForKittens = c =>
  c.fem && (c.preg > 0 || S.cats.some(kitten => kitten.mom === c && kitten.age < WEAN_A));
// Moving house and leaving: c.hungT counts hungry ticks (energy under
// 15; it falls 2 a tick otherwise). A cat that keeps losing contests is
// pushed to the edge of the colony or leaves; a hungry cat moves its
// home toward known food; a cat that stays hungry, or very thin, may
// leave the map.
/** @param {Cat} c */
function moveOrLeaveWhenHungry(c) {
  // a cat that keeps going hungry here may give up and try its luck elsewhere (subordinates emigrate from food-limited colonies)
  c.hungT = c.E < 15 ? (c.hungT || 0) + 1 : Math.max(0, (c.hungT || 0) - 2);
  // A cat pushed out (by repeated defeats) moves its home 130 or 200 px
  // away from where it was harried, trying 5 directions, to a spot in the
  // same patch with a known bowl within 450 px. With nowhere to go, a young
  // intact tom leaves the map with chance 60% (20% in the old city) and a
  // young female in poor condition (reserves under 0.85) with chance 25%,
  // unless she is pregnant.
  // It is then left alone for 10 days (2 if it stays).
  if (c.pushedOut && (S.tick + c.id) % 60 === 0) {
    const bully = c.pushedOut;
    c.pushedOut = null;
    c.moveOffT = S.tick + 2 * DAY;
    if (c.hx != null && c.age >= ADULT && !c.hero && !c.leaving && !(c.fem && youngOf(c).length)) {
      c.moveOffT = S.tick + 10 * DAY;
      /** @type {number} */ (c.hs) *= 0.3;
      const awayX = c.hwx ?? bully.x,
        awayY = c.hwy ?? bully.y,
        awayDX = c.hx - awayX,
        awayDY = c.hy - awayY;
      let moved = false;
      // try spots further from the cats doing the harrying, nearer first, keeping some known food within reach (a peripheral range, not a better one)
      for (const distance of [130, 200])
        for (const turn of [0, 0.6, -0.6, 1.2, -1.2]) {
          if (moved) break;
          const dirX = Math.cos(Math.atan2(awayDY, awayDX) + turn),
            dirY = Math.sin(Math.atan2(awayDY, awayDX) + turn),
            newX = c.hx + dirX * distance,
            newY = c.hy + dirY * distance;
          if (
            newX > 15 &&
            newY > 15 &&
            newX < W - 15 &&
            newY < H - 15 &&
            !water(newX, newY) &&
            !inRoad(newX, newY) &&
            tileOf(newX, newY) === tileOf(c.hx, c.hy) &&
            S.act.some(
              bowl =>
                bowl.ti === tileOf(newX, newY) &&
                Math.hypot(bowl.x - newX, bowl.y - newY) < 450 &&
                c.kn.has(bowl),
            )
          ) {
            c.hx = newX;
            c.hy = newY;
            moved = true;
          }
        }
      const city = LY[tileOf(c.hx, c.hy)].kind === 'city';
      if (moved) {
        S.pushMoves = (S.pushMoves || 0) + 1;
        logEvent(
          c,
          'pushed',
          'Kept getting chased off by ' +
            catName(bully) +
            ' and the others and moved to the edge of the colony',
        );
      }
      // nowhere to go: young intact males disperse (less so where cats are dense and ranges packed, e.g. old city), as do young females in poor condition (den competition)
      else if (
        P.gens &&
        c.age < 2 * ADULT &&
        !c.neut &&
        !staysForKittens(c) &&
        ((!c.fem && SR() < (city ? 0.2 : 0.6)) || (c.fem && c.bc < 0.85 && SR() < 0.25))
      ) {
        const edgeDists = [c.x, W - c.x, c.y, H - c.y],
          edge = edgeDists.indexOf(Math.min(...edgeDists));
        c.leaving = true;
        c.emi = 1;
        c.leaveX = edge === 0 ? 2 : edge === 1 ? W - 2 : c.x;
        c.leaveY = edge === 2 ? 2 : edge === 3 ? H - 2 : c.y;
        c.tgt = null;
        c.dec = 0;
        S.pushLeft = (S.pushLeft || 0) + 1;
        logEvent(
          c,
          'pushed',
          'Kept losing to ' + catName(bully) + ', found nowhere nearby to go, and left',
        );
      }
    }
  }
  // Once a day, a thin (reserves under 0.8) or often-hungry adult (hungry
  // for over 30% of a day) moves its home 30% of the way toward the nearest
  // known bowl with over 100 food, if that bowl is over 110 px away.
  if (
    (S.tick + c.id) % DAY === 0 &&
    c.age >= ADULT &&
    c.hx != null &&
    (c.bc < 0.8 || c.hungT > 0.3 * DAY)
  ) {
    let best = null,
      bestDist = 1e9;
    for (const bowl of S.act)
      if (bowl.stock > 100 && c.kn.has(bowl)) {
        const dist = Math.hypot(bowl.x - c.hx, bowl.y - c.hy);
        if (dist < bestDist) {
          bestDist = dist;
          best = bowl;
        }
      }
    if (best && bestDist > 110) {
      const newX = c.hx + (best.x - c.hx) * 0.3,
        newY = c.hy + (best.y - c.hy) * 0.3;
      if (!water(newX, newY) && !inRoad(newX, newY)) {
        c.hx = newX;
        c.hy = newY;
        S.homeMoves = (S.homeMoves || 0) + 1;
        if (!c.movedIn) {
          c.movedIn = 1;
          logEvent(
            c,
            'move',
            'Kept going hungry and moved its haunts closer to the feeding station',
          );
        }
      }
    }
  }
  // Leaving the map. A grown cat (not a hero, not pregnant or a mother of
  // unweaned kittens) that has been hungry for 0.8 of a day with no known bowl over
  // 100 in its patch leaves with chance 0.5 per day (x0.5 if neutered, x1.3
  // if under 2x adult age, else x0.8). A thin intact one (reserves under
  // 0.6) leaves with chance 0.12 per day (x1.6 young, x0.4 older; x0.5
  // female, x1.5 male).
  if (
    P.gens &&
    c.hungT > 0.8 * DAY &&
    c.age >= ADULT &&
    !c.hero &&
    !c.leaving &&
    !staysForKittens(c) &&
    SR() < (0.5 / DAY) * (c.neut ? 0.5 : 1) * (c.age < 2 * ADULT ? 1.3 : 0.8) &&
    !S.act.some(bowl => bowl.ti === tileOf(c.hx, c.hy) && bowl.stock > 100 && c.kn.has(bowl))
  ) {
    const edgeDists = [c.x, W - c.x, c.y, H - c.y],
      edge = edgeDists.indexOf(Math.min(...edgeDists));
    c.leaving = true;
    c.emi = 1;
    c.leaveX = edge === 0 ? 2 : edge === 1 ? W - 2 : c.x;
    c.leaveY = edge === 2 ? 2 : edge === 3 ? H - 2 : c.y;
    c.tgt = null;
    c.dec = 0;
    S.famLeft = (S.famLeft || 0) + 1;
    logEvent(c, 'disperse', 'Went hungry too long with empty bowls and left to look for food');
  } else if (
    P.gens &&
    c.bc < 0.6 &&
    c.age >= ADULT &&
    !c.hero &&
    !c.leaving &&
    !c.neut &&
    !staysForKittens(c) &&
    SR() < (0.12 / DAY) * (c.age < 2 * ADULT ? 1.6 : 0.4) * (c.fem ? 0.5 : 1.5)
  ) {
    const edgeDists = [c.x, W - c.x, c.y, H - c.y],
      edge = edgeDists.indexOf(Math.min(...edgeDists));
    c.leaving = true;
    c.emi = 1;
    c.leaveX = edge === 0 ? 2 : edge === 1 ? W - 2 : c.x;
    c.leaveY = edge === 2 ? 2 : edge === 3 ? H - 2 : c.y;
    c.tgt = null;
    c.dec = 0;
    logEvent(c, 'disperse', 'Gave up on this patch and left in search of food');
  }
}
// Reserves above normal are spent down over 14 days, and feed energy back
// when it is under 70; with energy over 55, reserves below normal are
// rebuilt (0.06 energy a tick at 80% efficiency). Death of old age past
// the life span (1.5x with plot armor). A pregnant cat stores more, up to
// PREGNANT_RESERVES, and lives on it while she raises the kittens. Returns
// true if it died.
/** @param {Cat} c */
function rebuildReserves(c) {
  // eating well rebuilds reserves (which costs energy, so a recovering cat has to eat more)
  const pregnant = c.preg > 0,
    raising = !!c.litter && litterOf(c).some(kitten => !kitten.dead && kitten.age < WEAN_A),
    fullReserves = pregnant ? PREGNANT_RESERVES : 1;
  if (c.bc > 1) {
    if (!pregnant && !raising) c.bc = Math.max(1, c.bc - (c.bc - 1) / (14 * DAY));
    if (c.E < 70 && !pregnant) {
      const amount = Math.min(0.03 * TICK_SCALE, (c.bc - 1) * BODY_RESERVE);
      c.E += amount;
      c.bc -= amount / BODY_RESERVE;
    }
  }
  if (c.bc < fullReserves && c.E > 55) {
    const amount = Math.min(0.06 * TICK_SCALE, c.E - 55);
    c.E -= amount;
    c.bc = Math.min(
      fullReserves,
      c.bc + (amount / (c.age < ADULT ? KITTEN_BODY_RESERVE : BODY_RESERVE)) * 0.8,
    );
    if (c.starving && c.bc > 0.6) {
      c.starving = false;
      S.recovered = (S.recovered || 0) + 1;
      logEvent(c, 'recover', 'Ate enough to recover from starvation');
    }
  }
  if (P.gens && c.age > c.life * (hasPlotArmor(c) ? 1.5 : 1)) {
    c.dead = 'Old age';
    return true;
  }
}
// Other illness: a kitten's death chance per tick is 1.5e-5 + 2e-4 x
// e^(-age / (0.04 years)) (x1.6 with diseases off, since then this stands
// for them; x(1 + rain)); an adult's 2.5e-6 x(1 + 0.5 x rain); both x
// immunity x(1 + old age) x0.5 sheltered x0.1 plot armor x(0.5 +
// parasites) x(1 + 3 x thinness). Returns true if it died.
/** @param {Cat} c */
function checkDisease(c) {
  if (c.shel == null || (S.tick + c.id) % DAY === 0) c.shel = sheltered(c);
  if (
    SR() <
    (c.age < ADULT
      ? (1.5e-5 + 2e-4 * Math.exp(-c.age / (0.04 * YEAR))) * (P.dis ? 1 : 1.6) * (1 + S.wet)
      : 2.5e-6 * (1 + 0.5 * S.wet)) *
      immunityFactor(c) *
      (1 + c.old) *
      (c.shel ? 0.5 : 1) *
      (hasPlotArmor(c) ? 0.1 : 1) *
      (0.5 + c.para) *
      (1 + 3 * thinOf(c)) *
      TICK_SCALE
  ) {
    c.dead = 'Disease';
    return true;
  }
}
// Traps, carried kittens, mothers guarding their young, kittens in the
// nest, handling by people, and leaving the nest. Returns true when the
// cat does nothing else this tick (trapped, carried, or a nestling).
/** @param {Cat} c */
function kittenStages(c) {
  // a cat in a trap stays in it
  if (c.inTrap) {
    c.x = c.inTrap.x;
    c.y = c.inTrap.y;
    c.moving = false;
    c.v = 0;
    c.sleep = false;
    return true;
  }
  // a kitten being carried to a new nest goes where its mother goes
  if (c.carriedBy) {
    const carrier = c.carriedBy;
    if (carrier.dead || !S.cats.includes(carrier) || carrier.carryKit !== c) {
      c.carriedBy = null;
    } else {
      c.x = carrier.x;
      c.y = carrier.y;
      c.sleep = true;
      c.moving = false;
      c.v = 0;
      return true;
    }
  }
  // A mother checks every 10 ticks on her young within 220 px: a strange
  // tom within 50 px of a nestling, or a fox, dog, or raccoon within 60 px
  // (not one that was scared off), is a threat; a coyote within 90 px is a
  // worry. She goes to defend with chance 0.9 x (1 - 0.4 x caution). After
  // a threat or a coyote, at most once in 1.5 days, she plans to move the
  // nest with chance 25%.
  if (
    P.gens &&
    c.fem &&
    c.litter &&
    (S.tick + c.id) % 10 === 0 &&
    !c.held &&
    !c.leaving &&
    !c.carryKit &&
    (c.hyd ?? 1) >= 0.35 &&
    !(c.tgt && c.tgt.k === 'defend')
  ) {
    const young = youngOf(c);
    if (young.length) {
      let threat = /** @type {Cat | WildAnimal | null} */ (null),
        coyoteNear = false;
      /** @type {Point | null} */
      let kittenSpot = null;
      for (const kitten of young) {
        if (Math.hypot(kitten.x - c.x, kitten.y - c.y) > 220) continue;
        kittenSpot = [kitten.x, kitten.y];
        if (kitten.nest && kitten.age < NEST_A)
          near(catGrid, kitten.x, kitten.y, 50, other => {
            if (
              isTom(other) &&
              !other.dead &&
              other !== c &&
              kitten.dadId !== other.id &&
              !sameLine(other, kitten) &&
              !(kitten.mates && kitten.mates.has(other.id)) &&
              !(/** @type {number} */ (other.avoidT) > S.tick)
            ) {
              threat = other;
              return false;
            }
          });
        if (!threat)
          for (const animal of S.wild)
            if (
              animal.ti === tileOf(kitten.x, kitten.y) &&
              !(animal.scared > S.tick) &&
              Math.abs(animal.x - kitten.x) < 100 &&
              Math.abs(animal.y - kitten.y) < 100
            ) {
              const dist = Math.hypot(animal.x - kitten.x, animal.y - kitten.y);
              if (
                (animal.kind === 'fox' || animal.kind === 'dog' || animal.kind === 'raccoon') &&
                dist < 60
              ) {
                threat = animal;
                break;
              }
            }
        if (threat) break;
        // coyotes have their own list, apart from the foxes, dogs, and
        // raccoons in S.wild
        if (!coyoteNear)
          near(coyoteGrid, kitten.x, kitten.y, 90, () => {
            coyoteNear = true;
            return false;
          });
      }
      if (threat && SR() < 0.9 * (1 - 0.4 * c.tr.cau)) {
        c.tgt = {
          k: 'defend',
          o: threat,
          x: threat.x,
          y: threat.y,
          kx: /** @type {Point} */ (kittenSpot)[0],
          ky: /** @type {Point} */ (kittenSpot)[1],
          t: 0,
        };
        c.dec = 20;
        c.sleep = false;
        c.nurseT = 0;
        c.gr = 0;
      }
      if (
        (threat || coyoteNear) &&
        young.some(kitten => kitten.nest && kitten.age < NEST_A) &&
        !c.moveNest &&
        S.tick - (c.lastMove || -1e9) > 1.5 * DAY &&
        SR() < 0.25 &&
        (c.lastMove = S.tick)
      )
        c.moveNest = { pending: true, why: threat ? 'trouble' : 'a coyote came near' };
    }
  }
  // in the nest: a kitten can't walk or feed itself; it sleeps curled up until its mother comes back to nurse it
  if (P.gens && c.nest && c.age < NEST_A) {
    // an orphaned nestling is fostered by the nearest mother with nestlings
    // within 500 px
    if ((S.tick + c.id) % 30 === 0 && (!c.mom || c.mom.dead)) {
      let fosterMom = null,
        fosterDist = 500;
      for (const other of S.cats)
        if (
          !other.dead &&
          other !== c &&
          other.nestPos &&
          litterOf(other).some(kitten => kitten.nest && kitten.age < NEST_A)
        ) {
          const dist = Math.hypot(other.x - c.x, other.y - c.y);
          if (dist < fosterDist) {
            fosterDist = dist;
            fosterMom = other;
          }
        }
      if (fosterMom) {
        c.mom = fosterMom;
        c.nest = fosterMom.nestPos;
        c.nestHid = /** @type {Cat} */ (
          litterOf(fosterMom).find(kitten => kitten.nest) || {}
        ).nestHid;
        c.fedT = S.tick;
        /** @type {Cat[]} */ (fosterMom.litter).push(c);
        S.fostered = (S.fostered || 0) + 1;
        logEvent(fosterMom, 'foster', 'Took in an orphaned kitten');
        logEvent(c, 'foster', 'Orphaned, and taken in by ' + catName(fosterMom));
      }
    }
    if (
      water(
        /** @type {Point} */ (c.nest)[0] + /** @type {Point} */ (c.nOff)[0],
        /** @type {Point} */ (c.nest)[1] + /** @type {Point} */ (c.nOff)[1],
      )
    ) {
      const drySpot = nearestDry(
        /** @type {Point} */ (c.nest)[0],
        /** @type {Point} */ (c.nest)[1],
      );
      for (const kitten of c.mom ? litterOf(c.mom) : [c]) if (kitten.nest) kitten.nest = drySpot;
      if (c.mom) c.mom.nestPos = drySpot;
      c.nest = drySpot;
      c.nOff = [0, 0];
    }
    // A nestling sleeps curled in the nest and gains 0.025 energy a tick
    // (warmth); people within 70 px count as handling. Unfed for 650 ticks,
    // it loses 0.08 a tick.
    c.x = /** @type {Point} */ (c.nest)[0] + /** @type {Point} */ (c.nOff)[0];
    c.y = /** @type {Point} */ (c.nest)[1] + /** @type {Point} */ (c.nOff)[1];
    c.sleep = true;
    c.pose = 'curl';
    c.moving = false;
    c.v = 0;
    c.E += 0.025 * TICK_SCALE;
    c.sp = 0.5;
    if ((S.tick + c.id) % 10 === 0) c.hc = (c.hc || 0) + handlingNear(c);
    // a newborn that goes unfed for long can't keep itself warm and fades fast
    if (S.tick - c.fedT > clockTicks(650)) c.E -= 0.08 * TICK_SCALE;
    return true;
  }
  if (c.age < WEAN_A && (S.tick + c.id) % 10 === 0) c.hc = (c.hc || 0) + handlingNear(c);
  // At weaning, handling makes a kitten tamer: up to +0.3, full at 40
  // counts of handling (handlingNear, checked every 10 ticks).
  if (c.age === WEAN_A && c.hc) {
    const tameBoost = 0.3 * Math.min(1, c.hc / 40);
    c.tr.tame = clamp(c.tr.tame + tameBoost, 0, 1);
    if (tameBoost > 0.05) {
      S.socialized = (S.socialized || 0) + 1;
      logEvent(c, 'social', 'Handled by people as a kitten; grew up tamer');
    }
  }
  if (c.nest && c.age >= NEST_A) {
    c.nest = null;
    c.sleep = false;
    c.tgt = null;
    c.dec = 0;
    if (c.mom && !c.mom.dead)
      logEvent(c, 'wean', 'Opened its eyes on the world and started following ' + catName(c.mom));
  }
}
// A sleeping cat stays asleep unless something wakes it; an awake cat
// gets sleepy. Returns true while it sleeps on.
/**
 * @param {Cat} c
 * @param {boolean} isNight
 */
function sleepOrWake(c, isNight) {
  if (c.sleep) {
    // asleep: slower metabolism, sleep pressure drains, senses dulled; hunger or a close threat wakes the cat
    // Asleep it gets back 60% of the base cost (66% in a pile). Sleep
    // pressure (c.sp, 1 = rested) falls to 0 over 0.45 of a day; a sleep
    // debt (c.sd) is paid off first, at a rate of a full unit per 0.3 of a
    // day. Every 60 ticks it counts sleeping cats within 16 px (its pile),
    // which builds friendship.
    c.E += 0.05 * 0.6 * (c.pile ? 1.1 : 1) * TICK_SCALE;
    if (/** @type {number} */ (c.sd) > 0)
      c.sd = Math.max(0, /** @type {number} */ (c.sd) - 1 / (0.3 * DAY));
    else c.sp -= 1 / (0.45 * DAY);
    c.moving = false;
    c.v = 0;
    if ((S.tick + c.id) % clockTicks(60) === 0) {
      c.pile = 0;
      near(catGrid, c.x, c.y, 16, other => {
        if (other !== c && other.sleep) {
          c.pile++;
          if (other.id > c.id) bump(c, other, 0.02);
        }
      });
      if (c.pile > (S.maxPile || 0)) S.maxPile = c.pile;
      if (c.mc && c.pile && SR() < 0.15) view.say(c, 'purr');
    }
    // It wakes when rested (c.sp under 0.12), hungry (energy under 35, or 15
    // for a nap), thirsty, at the end of a nap, or when startled: a hungry
    // coyote within 30% of its threat range, a raccoon within 13.5 px or a dog
    // that is after it within 60 px, a person within 35 px (shy cats
    // only), or a pile-mate getting up (35% if it is nearly rested).
    let startle = null;
    const wakeRange = threatRange(c, isNight) * 0.3;
    if (S.coys.length)
      for (const coyote of nearList(coyoteGrid, c.x, c.y, wakeRange))
        if (coyote.need > 0) {
          startle = 'a coyote';
          break;
        }
    // The distances are 30% of those at which an awake cat moves away (45 and
    // 200 px, reactToThreats), as for the coyote. That share is a tuning guess.
    if (!startle && S.wild.length)
      for (const animal of nearList(wildGrid, c.x, c.y, 60)) {
        if (animal.gone) continue;
        if (animal.kind === 'dog' && animal.chase === c) startle = 'a dog';
        else if (animal.kind === 'raccoon' && Math.hypot(c.x - animal.x, c.y - animal.y) < 45 * 0.3)
          startle = 'a raccoon';
        if (startle) break;
      }
    if (!startle && c.tr.tame < 0.5 && S.hum.length)
      for (const person of nearList(peopleGrid, c.x, c.y, 35)) {
        startle = 'a person';
        break;
      }
    // a pile-mate getting up mostly just makes the others shift and settle again; only a cat that's nearly rested gets up too
    if (!startle && c.pile && c.sp < 0.5 && !(/** @type {number} */ (c.sd) > 0))
      near(catGrid, c.x, c.y, 16, other => {
        if (other !== c && !other.sleep && other.woke === S.tick - 1) {
          if (SR() < 0.35) startle = 'a pile-mate waking';
          return false;
        }
      });
    if (c.cool > 0) c.cool--;
    if (
      c.sp < 0.12 ||
      c.E < (c.napT ? 15 : 35) ||
      /** @type {number} */ (c.hyd) < 0.12 ||
      startle ||
      (c.napT && S.tick >= c.napT)
    ) {
      c.sleep = false;
      c.napT = 0;
      c.woke = S.tick;
      c.tgt = null;
      c.dec = 0;
      // woken in a pile, it may groom a pile-mate; decide before clearing the pile count (cleared first, this never happened; NOTES.md, 2026-12-22)
      c.grq = startle ? 'tense' : c.pile && SR() < 0.6 ? 'allo' : 'wake';
      c.pile = 0;
      if (startle && startle !== 'a pile-mate waking')
        logEvent(c, 'startle', 'Woken by ' + startle);
    } else return true;
  } else {
    // Awake: c.sp rises to 1 over 0.33 of a day (x1.5 for kittens, up to
    // x1.6 when old); once at 1, a sleep debt of up to 2 builds at 1 a day.
    c.sp = Math.min(1, c.sp + (1 / (0.33 * DAY)) * (c.age < ADULT ? 1.5 : 1) * (1 + 0.6 * c.old));
    if (c.sp >= 1 && c.age >= WEAN_A) c.sd = Math.min(2, (c.sd || 0) + 1 / DAY);
  }
}
// Looks around every 20 ticks, then checks the current target: drinking,
// going to bed, a kitten learning to hunt from its mother, the end of
// play, and starting to groom. Returns true if the cat fell asleep.
/**
 * @param {Cat} c
 * @param {boolean} isNight
 */
function checkTargetAndGroom(c, isNight) {
  if ((S.tick + c.id) % 20 === 0 && c.age >= NEST_A) look(c, isNight);
  if (c.tgt && c.tgt.k === 'prey' && /** @type {Prey} */ (c.tgt.p).gone) c.tgt = null;
  // A cat that gets no closer to water for 150 ticks gives up on that spot
  // for a day (60 ticks if it was mostly being chased away).
  if (c.tgt && c.tgt.k === 'drink') {
    const dist = Math.hypot(c.tgt.x - c.x, c.tgt.y - c.y);
    if (c.tgt.bd == null || dist < c.tgt.bd - 2) {
      c.tgt.bd = dist;
      c.tgt.bt = S.tick;
      c.tgt.ft = 0;
    } else if (S.tick - /** @type {number} */ (c.tgt.bt) > 150) {
      if (!c.badW) c.badW = new Map();
      const diverted = (c.tgt.ft || 0) > 45;
      if (diverted) S.divertGU = (S.divertGU || 0) + 1;
      c.badW.set(
        Math.round(c.tgt.x / 8) + ',' + Math.round(c.tgt.y / 8),
        S.tick + (diverted ? 60 : DAY),
      );
      c._wf = null;
      c.tgt = null;
      c.dec = 0;
      c.drinkT = 0;
      S.waterGiveUps = (S.waterGiveUps || 0) + 1;
    }
  }
  if (
    c.tgt &&
    c.tgt.k === 'drink' &&
    (Math.hypot(c.tgt.x - c.x, c.tgt.y - c.y) < 14 ||
      (!c.tgt.s &&
        (S.tick + c.id) % 4 === 0 &&
        (water(c.x + 10, c.y) ||
          water(c.x - 10, c.y) ||
          water(c.x, c.y + 10) ||
          water(c.x, c.y - 10))))
  ) {
    c.hyd = 1;
    if (c.tr.tame < 0.5) {
      if (night()) S.shyDrinkN = (S.shyDrinkN || 0) + 1;
      else S.shyDrinkD = (S.shyDrinkD || 0) + 1;
    }
    // @ts-expect-error: a cat never drinks at a scrap pile, so s is a bowl
    if (c.tgt.s) c.tgt.s.water = Math.max(0, (c.tgt.s.water || 0) - 0.02);
    S.drinks = (S.drinks || 0) + 1;
    c.tgt = null;
    c.dec = 0;
  }
  // Others may have taken the place it was heading for: then it chooses again.
  if (
    c.tgt &&
    c.tgt.k === 'bed' &&
    c.tgt.room &&
    Math.hypot(c.tgt.x - c.x, c.tgt.y - c.y) < 16 &&
    !roomAt(c, c.tgt.x, c.tgt.y)
  ) {
    c.tgt = null;
    c.dec = 0;
    S.spotsFull = (S.spotsFull || 0) + 1;
  }
  // A place to sleep can lie on the edge of a road: beside its mother or the
  // nest, or a step short of the spot it picked. Then it goes to the nearest
  // dry spot off the road first (notes/2026-12-31-smaller-bugs.md).
  if (c.tgt && c.tgt.k === 'bed' && inRoad(c.x, c.y)) {
    const dist = Math.hypot(c.tgt.x - c.x, c.tgt.y - c.y);
    if (dist < 1.5 || (dist < 6 && inRoad(c.tgt.x, c.tgt.y)))
      [c.tgt.x, c.tgt.y] = nearestDry(c.x, c.y);
  }
  // At its bed (within 6 px, or 2 px if it picked a place between other cats)
  // it lies down, unless it is an intact, well fed adult in the mood for mating.
  if (
    c.tgt &&
    c.tgt.k === 'bed' &&
    !inRoad(c.x, c.y) &&
    Math.hypot(c.tgt.x - c.x, c.tgt.y - c.y) < (c.tgt.room ? 2 : 6) &&
    !(
      P.gens &&
      !c.neut &&
      c.E > 85 &&
      c.age > ADULT &&
      c.cool <= 0 &&
      !(/** @type {number} */ (c.sd) > 0.3)
    )
  ) {
    c.sleep = true;
    c.napT = c.tgt.nap ? S.tick + napLen() : 0;
    if (c.tgt.nap) S.catnaps = (S.catnaps || 0) + 1;
    c.pose = poseFor(c, false);
    c.naps = (c.naps || 0) + 1;
    logEvent(c, 'nap', null, 'naps');
    if (c.tgt.with && c.tgt.with.mc) logEvent(c, 'pile', 'Curled up with ' + catName(c.tgt.with));
    return true;
  }
  if (c.tgt && c.tgt.k === 'bed' && c.tgt.with && !c.tgt.with.sleep) c.tgt = null;
  if (c.pcool > 0) c.pcool--;
  // a kitten near its awake mother (within 70 px) gains hunting skill,
  // faster if she is a good hunter (skill over 0.6)
  if (
    c.mom &&
    c.age < ADULT &&
    (S.tick + c.id) % clockTicks(10) === 0 &&
    !c.mom.dead &&
    !c.mom.sleep &&
    Math.hypot(c.mom.x - c.x, c.mom.y - c.y) < 70
  )
    c.sk += 0.006 * (1 - c.sk) * (c.mom.sk > 0.6 ? 1.5 : 1);
  if (c.age >= ADULT && c.mom) c.mom = null;
  if (c.litter && !litterOf(c).some(kitten => kitten.age < WEAN_A)) {
    c.litter = null;
    c.nestPos = null;
  }
  if (
    c.tgt &&
    c.tgt.k === 'play' &&
    (c.pl <= 0 ||
      c.E < 45 ||
      (c.tgt.o &&
        (c.tgt.o.dead ||
          c.tgt.o.sleep ||
          !c.tgt.o.tgt ||
          c.tgt.o.tgt.k !== 'play' ||
          c.tgt.o.tgt.o !== c)))
  ) {
    // play's over: a worn-out cat flops down right where it is
    const tired = c.E < 70 || c.sp > 0.55;
    c.tgt = null;
    c.pl = 0;
    c.pcool = clockTicks(250);
    c.dec = 0;
    if (tired && !c.fl && !inRoad(c.x, c.y) && !water(c.x, c.y) && roomAt(c, c.x, c.y)) {
      c.sleep = true;
      c.pose = poseFor(c, true);
      c.naps = (c.naps || 0) + 1;
      S.flops = (S.flops || 0) + 1;
      logEvent(c, 'flop', 'Played until worn out, then flopped down for a nap', 'naps');
      return true;
    }
  }
  // start grooming when there's a reason and a quiet moment: after a meal, on waking, after a scare or lost contest, or wet after rain
  if (
    !c.gr &&
    !c.meal &&
    !c.nurseT &&
    !(
      c.tgt &&
      (c.tgt.k === 'play' || c.tgt.k === 'prey' || c.tgt.k === 'carry' || c.tgt.k === 'nurse')
    ) &&
    c.E > (c.bc < 1 ? 60 : 20)
  ) {
    const why =
      c.grq ||
      (S.tick - c.ateT === 12 && SR() < 0.6 ? 'meal' : null) ||
      (c.wc > 0.35 && (underCover(c) || S.wet < 0.25) && SR() < 0.02 * TICK_SCALE ? 'dry' : null);
    if (why === 'allo') {
      c.grq = null;
      let pick = /** @type {Cat | null} */ (null),
        bestFriendship = -1;
      near(catGrid, c.x, c.y, 20, other => {
        if (other === c || other.gr || other.meal || other.nest) return;
        const friendship = friend(c, other);
        if (friendship > bestFriendship) {
          bestFriendship = friendship;
          pick = other;
        }
      });
      if (pick) {
        const groomTicks = Math.round(rnd(40, 90));
        c.gr = groomTicks;
        c.grO = pick;
        c.grRole = 'give';
        if (!pick.sleep) {
          pick.gr = groomTicks;
          pick.grO = c;
          pick.grRole = 'get';
        }
        S.alloGr = (S.alloGr || 0) + 1;
        logEvent(c, 'groom', 'Groomed ' + catName(pick), 'groomed');
        logEvent(pick, 'groomed', 'Was groomed by ' + catName(c), 'groomedBy');
      }
    } else if (why) {
      c.grq = null;
      if (why !== 'wake' || SR() < 0.5) {
        c.gr = Math.round(why === 'tense' ? rnd(20, 40) : rnd(30, 70));
        c.grO = null;
        S.selfGr = (S.selfGr || 0) + 1;
      }
    }
  }
  // friends resting together groom each other, usually the higher-ranked one grooming the other; mothers groom their weanlings
  if (
    !c.gr &&
    !c.meal &&
    !c.nurseT &&
    (S.tick + c.id) % clockTicks(40) === 0 &&
    c.E > 50 &&
    (isIdle(c) || /** @type {Goal} */ (c.tgt).k === 'bed') &&
    SR() < 0.5
  ) {
    let pick = /** @type {Cat | null} */ (null),
      bestFriendship = 0.2;
    near(catGrid, c.x, c.y, 35, other => {
      if (
        other === c ||
        other.sleep ||
        other.gr ||
        other.meal ||
        other.nest ||
        other.sprayed > S.tick ||
        c.sprayed > S.tick ||
        (!isIdle(other) && !(other.tgt && (other.tgt.k === 'follow' || other.tgt.k === 'bed')))
      )
        return;
      const friendship = friend(c, other) + (other.mom === c || c.mom === other ? 0.6 : 0);
      if (friendship > bestFriendship) {
        bestFriendship = friendship;
        pick = other;
      }
    });
    if (pick) {
      const other = pick,
        cGives =
          other.mom === c
            ? true
            : c.mom === other
              ? false
              : SR() < (P.hier ? (c.dom >= other.dom ? 0.7 : 0.3) : 0.5),
        giver = cGives ? c : other,
        receiver = cGives ? other : c,
        groomTicks = Math.round(rnd(40, 90));
      giver.gr = receiver.gr = groomTicks;
      giver.grO = receiver;
      receiver.grO = giver;
      giver.grRole = 'give';
      receiver.grRole = 'get';
      S.alloGr = (S.alloGr || 0) + 1;
      logEvent(giver, 'groom', 'Groomed ' + catName(receiver), 'groomed');
      logEvent(receiver, 'groomed', 'Was groomed by ' + catName(giver), 'groomedBy');
    }
  }
}
// The cat chooses what to do (choose() in decisions.js) when its
// countdown c.dec runs out (every 15 ticks) or it has no target, unless
// it is playing, grooming, nursing, or eating. A hungry cat heading for a bowl with
// food stays committed (up to 600 ticks), as does a very thirsty one
// heading for water (up to 500), a mother defending or moving her
// kittens, and a cat waiting on a perch.
/**
 * @param {Cat} c
 * @param {boolean} isNight
 */
function chooseWhenDue(c, isNight) {
  if (c.meal && (!c.tgt || c.tgt.s !== c.meal.s)) {
    c.meal = null;
  }
  // when a committed trip times out, choose again now: the cat only chooses when c.dec runs out, and 600 is a multiple of its 15-tick cycle, so the time-out never met it (NOTES.md, 2026-12-21)
  const commit =
    (c.tgt && c.tgt.k === 'drink' && c.tgt.urgent && (c.drinkT = (c.drinkT || 0) + 1) < 500) ||
    (c.tgt &&
      c.tgt.k === 'stn' &&
      c.tgt.s &&
      (c.hyd ?? 1) >= BADLY_THIRSTY &&
      Math.hypot(c.tgt.s.x - c.x, c.tgt.s.y - c.y) > 32 &&
      c.E < (c.fem && c.litter && litterOf(c).some(kitten => kitten.age < WEAN_A) ? 60 : 40) &&
      c.tgt.s.stock > 3 * BOUT &&
      (S.act.includes(/** @type {Bowl} */ (c.tgt.s)) ||
        (P.scraps && S.dumps.includes(/** @type {ScrapPile} */ (c.tgt.s)))) &&
      !(c.tgt.s.raid && S.tick - c.tgt.s.raid < 12) &&
      (c.commitT = (c.commitT || 0) + 1) < 600);
  if (!commit) {
    if (/** @type {number} */ (c.commitT) >= 600 || /** @type {number} */ (c.drinkT) >= 500)
      c.dec = 0;
    c.commitT = 0;
    c.drinkT = 0;
  }
  if (c.perchOn && !(c.tgt && c.tgt.k === 'perch')) c.perchOn = 0;
  const onTask =
    c.tgt &&
    (((c.tgt.k === 'defend' || c.tgt.k === 'fetch' || c.tgt.k === 'den') &&
      (c.carryKit || !((c.hyd ?? 1) < BADLY_THIRSTY || c.E < 12))) ||
      (c.tgt.k === 'perch' &&
        /** @type {number} */ (c.perchT) > 0 &&
        (c.tgt.wait ? c.E > 8 : c.E > 35) &&
        (c.hyd ?? 1) > BADLY_THIRSTY));
  if ((--c.dec <= 0 || !c.tgt) && !(c.tgt && c.tgt.k === 'play') && !c.gr && !c.nurseT && !c.meal) {
    if ((commit || onTask) && c.tgt) c.dec = 15;
    else {
      choose(c, isNight);
      c.dec = 15;
    }
  }
  if (!c.tgt) c.tgt = { k: 'wander', x: c.x, y: c.y };
}
// How fast a cat goes on a trip to food, water, or bed, times its walking speed.
// Cats walk at about 0.6 m/s and change to a trot near 1 m/s (Verdugo et al. 2013; Bishop et al. 2008), 1.6 times as
// fast. Until 2026-12-31 they strolled there, and a trip took over an hour of the day (docs/design/pace-of-needs.md).
const TRIP_PACE = 1.6,
  TRIP_SLOWS_AT = 40, // px from the goal; a guess
  TRIP_GOALS = new Set(['stn', 'drink', 'bed', 'breakfast']);
// Where the cat heads this tick and how fast: its target, at its speed
// trait (half when well fed, energy 88 or more), slowed by snow (up to
// 30%), thinness (40%), fatness (30%), wounds (35%) and old age (35%).
// Later phases can change all three.
// On its way to food, water, or bed it goes at TRIP_PACE until it is close.
/** @param {CatWithGoal} c */
function startMove(c) {
  const traits = c.tr;
  c.pace =
    TRIP_GOALS.has(c.tgt.k) && Math.hypot(c.tgt.x - c.x, c.tgt.y - c.y) > TRIP_SLOWS_AT
      ? TRIP_PACE
      : 1;
  return {
    x: c.tgt.x,
    y: c.tgt.y,
    speed:
      (c.E < 88 ? traits.spd : traits.spd * 0.5) *
      c.pace *
      (1 - 0.3 * S.snow) *
      (1 - 0.4 * thinOf(c)) *
      (1 - 0.3 * fatOf(c)) *
      (1 - 0.35 * c.wound) *
      (1 - 0.35 * c.old),
  };
}
// A meal at a bowl or scrap pile: from its first bite the cat goes up to the
// bowl and eats there for P.mealTicks. If it has not got there after MEAL_WALK
// ticks, it eats where it stands. The meal also ends when the food runs out or
// the bowl is taken in.
const MEAL_WALK = 12, // both are guesses, set by eye
  MEAL_REACH = 14; // px
/** @param {Cat} c @param {FoodSpot} bowl */
function startMeal(c, bowl) {
  if (c.meal || !P.mealTicks) return;
  c.meal = { s: bowl, left: P.mealTicks, walk: MEAL_WALK, last: false };
}
/** @param {CatWithGoal} c @param {Move} move */
function eatOn(c, move) {
  const meal = /** @type {NonNullable<Cat['meal']>} */ (c.meal),
    { s } = meal,
    dist = Math.hypot(s.x - c.x, s.y - c.y);
  move.x = s.x;
  move.y = s.y;
  if (dist > MEAL_REACH && meal.walk > 0) {
    meal.walk--;
    return;
  }
  move.x = c.x;
  move.y = c.y;
  move.speed = 0;
  c.head = Math.atan2(s.y - c.y, s.x - c.x);
  const gone =
    s.stock < 1 ||
    !(S.act.includes(/** @type {Bowl} */ (s)) || S.dumps.includes(/** @type {ScrapPile} */ (s)));
  if (--meal.left <= 0 || gone) {
    c.meal = null;
    c.ateT = S.tick;
    c.tgt = /** @type {any} */ (null);
    c.dec = 0;
  }
}
// What the cat does at or toward its target this tick: grooming, nursing,
// perching to wait for a bowl, defending kittens, moving the nest,
// walking into a trap, courting, leaving the map, following its mother,
// or bringing prey to its kittens. Returns true if the cat left the map.
/**
 * @param {CatWithGoal} c
 * @param {Move} move
 */
function actOnTarget(c, move) {
  const traits = c.tr;
  if (c.gr > 0) {
    const other = c.grO;
    if (other && (other.dead || (!other.sleep && (other.gr <= 0 || other.grO !== c)))) {
      c.gr = 0;
      c.grO = null;
    } else {
      c.gr--;
      move.x = c.x;
      move.y = c.y;
      move.speed = 0;
      // Parasites removed per tick of grooming here and of nursing below: 2/3
      // of what they were with a 600-tick day, as cats now spend about 1.5x as
      // many ticks a day grooming (NOTES.md, 2026-12-22).
      if (other) {
        c.head = Math.atan2(other.y - c.y, other.x - c.x);
        if (c.grRole === 'give') {
          other.para = Math.max(0, other.para - 0.006);
          other.wc = Math.max(0, other.wc - 0.006);
          bump(c, other, 0.0012);
        }
      } else {
        c.para = Math.max(0, c.para - 0.004);
        c.wc = Math.max(0, c.wc - 0.01);
      }
      if (!c.gr) c.grO = null;
    }
  } else if (c.meal) {
    eatOn(c, move);
  } else if (c.nurseT > 0) {
    c.nurseT--;
    move.x = c.x;
    move.y = c.y;
    move.speed = 0;
    // nursing: milk passes from mother to kittens (costing her what they gain), and she grooms them as they feed
    // A mother in poor shape (reserves under 0.6, energy under 20) stops.
    // Each kitten within 22 px gets up to 0.22 energy a tick (less as weaning
    // nears and when she is thin); she pays 33% of that for a newborn, rising
    // to 100% as the kitten grows. Nursing also cleans off parasites.
    if (c.bc < 0.6 && c.E < 20) c.nurseT = 0;
    else
      near(catGrid, c.x, c.y, 22, kitten => {
        if (
          kitten.dead ||
          !((kitten.nest && kitten.age < NEST_A) || (kitten.mom === c && kitten.age < WEAN_A))
        )
          return;
        const milkShare =
            kitten.age >= NEST_A ? 1 - (0.6 * (kitten.age - NEST_A)) / (WEAN_A - NEST_A) : 1,
          milk = Math.min(0.22 * milkShare * clamp((c.bc - 0.55) / 0.35, 0.25, 1), 100 - kitten.E),
          cost = milk * (0.33 + 0.67 * Math.min(1, kitten.age / ADULT));
        kitten.E += milk;
        if (c.E > 15) c.E -= cost;
        else c.bc = Math.max(0.01, c.bc - cost / BODY_RESERVE);
        kitten.para = Math.max(0, kitten.para - 0.004);
        kitten.fedT = S.tick;
        if (kitten.mom !== c) S.communal = (S.communal || 0) + milk;
        if ((S.tick + kitten.id) % 20 === 0) contact(c, kitten, 1);
      });
    if (!c.nurseT) {
      c.lastNurse = S.tick;
      c.tgt = /** @type {any} */ (null);
      c.dec = 0;
      if (c.sp > 0.6 && c.E > 40 && !inRoad(c.x, c.y)) {
        c.sleep = true;
        c.pose = 'curl';
        c.naps = (c.naps || 0) + 1;
      }
    }
  } else if (c.carryKit && c.moveNest && !c.moveNest.pending && c.tgt.k !== 'den') {
    c.tgt = {
      k: 'den',
      x: /** @type {Point} */ (c.moveNest.to)[0],
      y: /** @type {Point} */ (c.moveNest.to)[1],
    };
    // On a perch it waits (c.perchT ticks) and, every 10 ticks, checks the
    // bowl it is waiting for: once no stronger, hungry, unfriendly cat is
    // there (or the bowl is nearly empty) it goes down to eat or gives up.
  } else if (c.tgt.k === 'perch') {
    if (Math.hypot(move.x - c.x, move.y - c.y) < 2) {
      move.speed = 0;
      move.x = c.x;
      move.y = c.y;
      if (!c.perchOn) {
        c.perchOn = 1;
        S.perchUps = (S.perchUps || 0) + 1;
      }
      if (--/** @type {number} */ (c.perchT) <= 0) {
        c.tgt = /** @type {any} */ (null);
        c.dec = 0;
        c.perchOn = 0;
      } else if (c.tgt.wait && (S.tick + c.id) % 10 === 0) {
        const bowl = /** @type {Bowl} */ (c.tgt.wait);
        let bossNearby = false;
        near(catGrid, bowl.x, bowl.y, 32, other => {
          if (
            other !== c &&
            !other.dead &&
            ((other.dom > c.dom && other.E < 90 && friend(c, other) < 0.3) ||
              standing(c, other) <= -1)
          ) {
            bossNearby = true;
            return false;
          }
        });
        const stillThere =
          S.act.includes(bowl) ||
          (P.scraps && S.dumps.some(dump => dump === /** @type {any} */ (bowl)));
        if (!bossNearby || !stillThere || bowl.stock <= 3 * BOUT) {
          c.perchOn = 0;
          c.tgt =
            stillThere && bowl.stock > 3 * BOUT
              ? { k: 'stn', s: bowl, x: bowl.x + rnd(-12, 12), y: bowl.y + rnd(-12, 12) }
              : /** @type {any} */ (null);
          c.dec = c.tgt ? 15 : 0;
        }
      }
    }
    // A shy cat (escape trait under 0.5) heading to a bowl, 32 to 80 px away,
    // with a much stronger rival at it, waits on a perch within 75 px instead
    // (150 ticks).
  } else if (
    c.tgt.k === 'stn' &&
    c.tgt.s &&
    c.tr.esc < 0.5 &&
    c.age >= WEAN_A &&
    (S.tick + c.id) % 10 === 0 &&
    (() => {
      const bowl = /** @type {FoodSpot} */ (c.tgt.s),
        dist = Math.hypot(bowl.x - c.x, bowl.y - c.y);
      if (dist < 32 || dist > 80) return false;
      let bossNearby = false;
      near(catGrid, bowl.x, bowl.y, 32, other => {
        if (
          other !== c &&
          !other.dead &&
          ((other.dom > c.dom + 0.5 && other.E < 90 && friend(c, other) < 0.3) ||
            standing(c, other) <= -1)
        ) {
          bossNearby = true;
          return false;
        }
      });
      return bossNearby;
    })()
  ) {
    const bowl = /** @type {FoodSpot} */ (c.tgt.s),
      perch = freePerch(c, bowl.x, bowl.y, 75);
    if (perch) {
      c.tgt = { k: 'perch', x: perch[0], y: perch[1], wait: bowl };
      c.perchT = 150;
      c.perchOn = 0;
      S.perchWaits = (S.perchWaits || 0) + 1;
    }
    // defending: chase the threat for up to 80 ticks while it stays within
    // 120 px of the kittens; within 12 px, confront it (momConfront)
  } else if (c.tgt.k === 'defend') {
    const other = /** @type {any} */ (c.tgt.o);
    if (
      !other ||
      other.dead ||
      other.held || // a tom taken to the vet or clinic: there is nobody to drive off
      (other.scared > S.tick && other.t == null) ||
      ++/** @type {number} */ (c.tgt.t) > 80 ||
      Math.hypot(
        other.x - /** @type {number} */ (c.tgt.kx),
        other.y - /** @type {number} */ (c.tgt.ky),
      ) > 120
    ) {
      c.tgt = /** @type {any} */ (null);
      c.dec = 0;
    } else {
      c.tgt.x = other.x;
      c.tgt.y = other.y;
      if (Math.hypot(other.x - c.x, other.y - c.y) < 12) {
        momConfront(c, other);
        c.tgt = /** @type {any} */ (null);
        c.dec = 0;
      }
    }
  } else if (
    (c.tgt.k === 'fetch' || c.tgt.k === 'den') &&
    c.moveNest &&
    (() => {
      const dist = Math.hypot(c.tgt.x - c.x, c.tgt.y - c.y);
      if (c.tgt.bd == null || dist < c.tgt.bd - 2) {
        c.tgt.bd = dist;
        c.tgt.bt = S.tick;
        return false;
      }
      return S.tick - /** @type {number} */ (c.tgt.bt) > 150;
    })()
  ) {
    finishMove(c);
  } else if (c.tgt.k === 'fetch') {
    const kitten = /** @type {Cat | undefined} */ (c.tgt.o);
    if (!kitten || kitten.dead || !c.moveNest || kitten.carriedBy) {
      c.tgt = /** @type {any} */ (null);
      c.dec = 0;
    } else if (Math.hypot(kitten.x - c.x, kitten.y - c.y) < 14) {
      kitten.carriedBy = c;
      c.carryKit = kitten;
      c.tgt = {
        k: 'den',
        x: /** @type {Point} */ (c.moveNest.to)[0],
        y: /** @type {Point} */ (c.moveNest.to)[1],
      };
      view.say(c, 'trill');
    }
  } else if (c.tgt.k === 'den') {
    const kitten = c.carryKit;
    if (Math.hypot(move.x - c.x, move.y - c.y) < 14 && c.moveNest) {
      if (kitten && !kitten.dead) {
        kitten.carriedBy = null;
        kitten.nest = /** @type {Point} */ (c.moveNest.to);
        kitten.nOff = [rnd(-5, 5), rnd(-4, 4)];
        kitten.nestHid = /** @type {boolean} */ (c.moveNest.hid);
      }
      c.carryKit = null;
      c.tgt = /** @type {any} */ (null);
      c.dec = 0;
    }
  } else if (c.tgt.k === 'nurse') {
    if (Math.hypot(move.x - c.x, move.y - c.y) < 12) {
      c.nurseT = 60;
      S.nursings = (S.nursings || 0) + 1;
      logEvent(c, 'nurse', 'Nursed the kittens', 'nursed');
    }
  } else if (c.tgt.k === 'trap') {
    const trap = /** @type {Trap} */ (c.tgt.t);
    if (trap.caught || trap.done) {
      c.tgt = /** @type {any} */ (null);
      c.dec = 0;
    } else if (Math.hypot(trap.x - c.x, trap.y - c.y) < 6) {
      trap.caught = c;
      c.inTrap = trap;
      c.tgt = /** @type {any} */ (null);
      logEvent(c, 'trapped', 'Walked into a trap');
      stressEvent(c, 'trap');
    }
  } else if (c.tgt.k === 'court' && c.court) {
    move.x = c.court.x + Math.cos(c.id) * 16;
    move.y = c.court.y + Math.sin(c.id) * 16;
  } else if (c.tgt.k === 'leave') {
    if (Math.hypot(move.x - c.x, move.y - c.y) < 14) {
      c.dead = 'Dispersed';
      return true;
    }
  } else if (c.tgt.k === 'follow' && c.mom && !c.mom.dead) {
    move.x = c.mom.x + Math.cos(c.id) * 12;
    move.y = c.mom.y + Math.sin(c.id) * 12;
    move.speed = Math.min(move.speed * 1.1, traits.spd * 1.2);
    // bringing prey to a kitten: up to 400 ticks; the kitten gets 90% of
    // its value and some hunting skill
  } else if (c.tgt.k === 'carry') {
    const kitten = c.carryK;
    if (!kitten || kitten.dead || kitten.held || kitten.age >= WEAN_A || ++c.carryT > 400) {
      gain(c, c.carryV || 0, c.carryP || PALATABILITY.mouse);
      c.carryK = null;
      c.tgt = /** @type {any} */ (null);
      c.dec = 0;
    } else {
      move.x = kitten.x;
      move.y = kitten.y;
      if (Math.hypot(kitten.x - c.x, kitten.y - c.y) < 9) {
        gain(kitten, (c.carryV || 10) * 0.9);
        kitten.sk += 0.04 * (1 - kitten.sk);
        S.carried = (S.carried || 0) + 1;
        const preyName = c.carryKind || 'mouse';
        logEvent(c, 'carry', 'Brought a ' + preyName + ' back for the kittens');
        logEvent(kitten, 'gift', catName(c) + ' brought back a ' + preyName + ' to practice on');
        c.carryK = null;
        c.tgt = /** @type {any} */ (null);
        c.dec = 0;
      }
    }
  }
}
// Play: it costs 0.02 energy a tick, rests the cat a little, and builds
// hunting skill (faster for kittens). With a playmate the two take turns
// chasing (each catch builds friendship); alone, it bats at spots 25 to
// 55 px away.
/**
 * @param {Cat} c
 * @param {Move} move
 */
function play(c, move) {
  const traits = c.tr;
  if (!c.tgt) c.tgt = { k: 'wander', x: c.x, y: c.y };
  if (c.tgt.k === 'play') {
    c.pl--;
    c.E -= 0.02;
    c.sp = Math.min(1, c.sp + 0.0006);
    c.sk += 0.0015 * (1 - c.sk) * (c.age < ADULT ? 1.5 : 1);
    move.speed = traits.spd * 1.1;
    const playmate = /** @type {CatWithGoal | undefined} */ (c.tgt.o);
    if (playmate) {
      const dist = Math.hypot(playmate.x - c.x, playmate.y - c.y) || 1;
      if (c.tgt.chase) {
        move.x = playmate.x;
        move.y = playmate.y;
        if (dist < 9) {
          c.tgt.chase = false;
          playmate.tgt.chase = true;
          bump(c, playmate, 0.012);
          S.plays = (S.plays || 0) + 1;
          if (c.mc || playmate.mc)
            logEvent(
              c.mc ? c : playmate,
              'play',
              'Played chase with ' + catName(c.mc ? playmate : c),
              'plays',
            );
        }
      } else {
        move.x = c.x + ((c.x - playmate.x) / dist) * 40 + Math.cos(S.tick * 0.05 + c.id) * 15;
        move.y = c.y + ((c.y - playmate.y) / dist) * 40 + Math.sin(S.tick * 0.05 + c.id) * 15;
        if (water(move.x, move.y) || inRoad(move.x, move.y)) {
          move.x = playmate.x + ((c.y - playmate.y) / dist) * 30;
          move.y = playmate.y - ((c.x - playmate.x) / dist) * 30;
        }
      }
    } else if (Math.hypot(move.x - c.x, move.y - c.y) < 6) {
      const angle = rnd(0, 6.28),
        radius = rnd(25, 55),
        spotX = c.x + Math.cos(angle) * radius,
        spotY = c.y + Math.sin(angle) * radius;
      if (!water(spotX, spotY) && !inRoad(spotX, spotY) && !crossesWater(c.x, c.y, spotX, spotY)) {
        c.tgt.x = spotX;
        c.tgt.y = spotY;
      }
      if (c.mc) logEvent(c, 'play', 'Batted a leaf around', 'plays');
    }
  }
}
// Stalking: a hunting or patrolling cat marks the danger grid for mice.
// Closing on prey it slows to 0.9 to 1.3 px a tick (birds within 80 px;
// cautious cats within 38 px), then rushes within 16 px or when the prey
// runs. After 80 ticks of chasing up close it gives up on that one.
/**
 * @param {CatWithGoal} c
 * @param {Move} move
 */
function stalkPrey(c, move) {
  const traits = c.tr;
  if (c.tgt.k === 'prey' || c.tgt.k === 'patrol')
    DG[dangerGridIndex(c.x, c.y)] += 0.004 * TICK_SCALE;
  if (c.tgt.k === 'prey') {
    const prey = /** @type {Prey} */ (c.tgt.p);
    move.x = prey.x;
    move.y = prey.y;
    const preyDist = Math.hypot(prey.x - c.x, prey.y - c.y);
    if (preyDist <= 16 && c.amb == null) c.amb = !prey.run;
    if (preyDist > 24) c.amb = null;
    if (prey.bird && preyDist < 80 && preyDist > 16) move.speed = traits.cau < 0.3 ? 1.3 : 0.9;
    else if (traits.cau >= 0.5 && preyDist < 38 && preyDist > 16 && !prey.run) move.speed = 0.9;
    else if (preyDist <= 16 || prey.run) move.speed = traits.spd * RUSH_SPEED;
    if (prey.run || preyDist < 40) {
      if (++c.chase > 80) {
        prey.fear = Math.min(1, (prey.fear || 0) + 0.3);
        c.ign = prey;
        c.tgt = /** @type {any} */ (null);
        c.chase = 0;
        logEvent(c, 'miss', null, 'missed');
        move.x = c.x;
        move.y = c.y;
      }
    }
  } else c.chase = 0;
}
// People, coyotes, and wild animals near the cat. The first threat found
// sets c.fl (why it is fleeing) and where it goes.
/**
 * @param {Cat} c
 * @param {Move} move
 * @param {boolean} isNight
 */
function reactToThreats(c, move, isNight) {
  const traits = c.tr;
  // A dog that is after the cat comes before any person. Until 2026-12-31 a cat
  // going to someone for food went on while the dog bit it
  // (notes/2026-12-31-hurt-cats-wake-up.md).
  const chasedByDog =
    S.wild.length > 0 &&
    !c.nest &&
    nearList(wildGrid, c.x, c.y, 200).some(animal => animal.chase === c && !animal.gone);
  if (S.hum.length && !chasedByDog)
    // A shy cat (tameness under 0.5) flees 60 px from a person within 40 to
    // 150 px (closer the tamer; much closer when desperate or thirsty); a
    // tame, hungry one goes up to a caretaker waiting at a bowl within 170
    // px.
    for (const person of nearList(peopleGrid, c.x, c.y, 260)) {
      const dist = Math.hypot(c.x - person.x, c.y - person.y) || 1,
        tameness = tameTo(c, person);
      if (
        tameness < 0.5 &&
        dist <
          (40 + (1 - tameness) * 110) *
            (1 - 0.6 * desperation(c)) *
            ((c.hyd ?? 1) < BADLY_THIRSTY ? 0.4 : 1)
      ) {
        c.fl = 'hum';
        stressEvent(c, 'person');
        move.x = c.x + ((c.x - person.x) / dist) * 60;
        move.y = c.y + ((c.y - person.y) / dist) * 60;
        move.speed = traits.spd * 1.2;
        break;
      }
      if (
        person.kind === 'care' &&
        person.wait > 0 &&
        tameness >= 0.5 &&
        !c.meal &&
        c.E < 85 &&
        dist < 170 &&
        (c.hyd ?? 1) >= BADLY_THIRSTY
      ) {
        c.fl = 'care';
        if (SR() < 0.01) view.say(c, 'meow');
        move.x = person.x + Math.cos(c.id) * 14;
        move.y = person.y + Math.sin(c.id) * 14;
        break;
      }
    }
  // passers-by: a very shy cat (under 0.3) steps 40 px away from one within
  // 30 px; a tame, hungry cat goes up to one with snacks
  if (!c.fl && S.walk.length && !c.sleep && !chasedByDog) {
    const tameness = tameTo(c, null);
    for (const walker of nearList(walkerGrid, c.x, c.y, 120)) {
      const dist = Math.hypot(c.x - walker.x, c.y - walker.y) || 1;
      if (tameness < 0.3 && dist < 30) {
        c.fl = 'hum';
        stressEvent(c, 'person');
        move.x = c.x + ((c.x - walker.x) / dist) * 40;
        move.y = c.y + ((c.y - walker.y) / dist) * 40;
        break;
      }
      if (tameness >= 0.5 && c.E < 75 && walker.food > 0 && (c.hyd ?? 1) >= BADLY_THIRSTY) {
        c.fl = 'walk';
        move.x = walker.x + Math.cos(c.id) * 10;
        move.y = walker.y + Math.sin(c.id) * 10;
        break;
      }
    }
  }
  // A hungry coyote within the cat's threat range: it runs at 1.5x speed
  // to a tree or shed within 160 px if there is one (staying put if already
  // safe), else 80 px straight away.
  if (S.coys.length) {
    const range = threatRange(c, isNight);
    for (const coyote of nearList(coyoteGrid, c.x, c.y, range)) {
      if (coyote.need <= 0) continue;
      const dist = Math.hypot(c.x - coyote.x, c.y - coyote.y) || 1;
      if (dist < range) {
        c.fl = 'coy';
        move.speed = traits.spd * 1.5;
        if (safeSpot(c)) {
          move.x = c.x;
          move.y = c.y;
          move.speed = 0;
          break;
        }
        coyoteStress(c, coyote.chase === c);
        const refugeSpot = refuge(c, Math.min(160, dist * 1.2));
        if (refugeSpot) {
          move.x = refugeSpot[0];
          move.y = refugeSpot[1];
          if (!c.ref) {
            c.ref = 1;
            S.refuges++;
            logEvent(
              c,
              'refuge',
              'Escaped a coyote by ' +
                (atTree(refugeSpot[0], refugeSpot[1]) ? 'climbing a tree' : 'hiding in a shed'),
            );
          }
        } else {
          move.x = c.x + ((c.x - coyote.x) / dist) * 80;
          move.y = c.y + ((c.y - coyote.y) / dist) * 80;
          logEvent(c, 'coy', 'Spotted a coyote and ran');
        }
        break;
      }
    }
  }
  // Wild animals: how close is too close depends on the kind. A dog
  // chasing it: 200 px; a passing dog 50 px (100 if it was chased by that
  // dog before, 30 if the dog is resting away from food; half when the cat
  // is very thirsty); a fox 90 px for kittens; a raccoon 45 px (less when
  // desperate); a skunk 32 px; an opossum 25 px for cautious cats. From a
  // dog or fox it runs at 1.5x to a refuge within 170 px; otherwise it moves
  // 55 px away.
  if (!c.fl && S.wild.length && !c.nest)
    for (const animal of nearList(wildGrid, c.x, c.y, 200)) {
      const dist = Math.hypot(c.x - animal.x, c.y - animal.y) || 1;
      // a dog chasing the cat sends it running; one just passing gets a wide berth, one lying down resting only a small one, and a badly thirsty cat cuts it finer
      const fleeRange =
        animal.kind === 'dog'
          ? animal.chase === c
            ? 200
            : (animal.rest > 0 &&
              !(animal.food && Math.hypot(animal.x - animal.food.x, animal.y - animal.food.y) < 50)
                ? 30
                : c.dogFear && /** @type {number} */ (c.dogFear.get(animal.id)) > S.tick
                  ? 100
                  : 50) * ((c.hyd ?? 1) < 0.2 ? 0.5 : 1)
          : animal.kind === 'fox'
            ? c.age < WEAN_A * 1.5
              ? 90
              : 0
            : animal.kind === 'raccoon'
              ? WILD.raccoon.r * (1 - 0.5 * desperation(c))
              : animal.kind === 'skunk'
                ? 32
                : animal.kind === 'opossum' && traits.cau > 0.6
                  ? 25
                  : 0;
      if (dist < fleeRange) {
        c.fl = 'wild';
        if (animal.chase === c) stressEvent(c, 'dog');
        move.speed = traits.spd * (animal.kind === 'dog' || animal.kind === 'fox' ? 1.5 : 1.1);
        if (animal.kind === 'dog' || animal.kind === 'fox') {
          if (safeSpot(c)) {
            move.x = c.x;
            move.y = c.y;
            move.speed = 0;
            break;
          }
          const refugeSpot = refuge(c, Math.min(170, dist * 1.3));
          if (refugeSpot) {
            move.x = refugeSpot[0];
            move.y = refugeSpot[1];
            if (animal.chase === c && !c.ref2) {
              c.ref2 = 1;
              S.refuges++;
              logEvent(
                c,
                'refuge',
                'Escaped a dog by ' +
                  (atTree(refugeSpot[0], refugeSpot[1])
                    ? 'climbing a tree'
                    : 'ducking into shelter'),
              );
            }
            break;
          }
        }
        move.x = c.x + ((c.x - animal.x) / dist) * 55;
        move.y = c.y + ((c.y - animal.y) / dist) * 55;
        break;
      }
    }
}
const ROUTE_STALE = 64; // px; once the target (another cat, say) has moved this far, the route is planned again
// A cat that flees stops grooming or nursing. To reach a target across
// water it follows a route over a bridge (route() in routing.js; checked
// again every 40 ticks), or heads for the nearest bridge within 1,600 px
// of total travel. A target across a road, or along one, also gets a route,
// so that the cat crosses straight. Not so when it is after prey or a playmate.
/**
 * @param {Cat} c
 * @param {Move} move
 */
function followRoute(c, move) {
  // After running from something a cat stands still for a moment (PAUSE)
  // before it goes on, unless it stands on a road.
  if (c.fl === 'hum' || c.fl === 'coy' || c.fl === 'wild') c.pauseT = S.tick + PAUSE;
  else if (!c.fl && /** @type {number} */ (c.pauseT) > S.tick && !inRoad(c.x, c.y)) {
    move.x = c.x;
    move.y = c.y;
    move.speed = 0;
  }
  if (c.fl !== 'wild') c.ref2 = 0;
  // a scare ends a meal; what the cat has already eaten stays eaten
  if (c.fl && c.meal) {
    c.meal = null;
    c.tgt = null;
    c.dec = 0;
  }
  if (c.fl && (c.gr || c.nurseT)) {
    if (c.grO) {
      c.grO.gr = 0;
      c.grO.grO = null;
    }
    c.gr = 0;
    c.grO = null;
    c.nurseT = 0;
    if (c.fl === 'coy' || c.fl === 'hum') c.grq = 'tense';
  }
  if (c.fl !== 'coy') c.ref = 0;
  if (!c.fl && c.tgt && (c._vt !== c.tgt || (S.tick + c.id) % 40 === 0)) {
    if (c._vt !== c.tgt) {
      c._vt = c.tgt;
      c.rt = null;
    }
    c.via = null;
    if (c.rt) {
      const waypoint = c.rt.p[c.rt.i];
      const [endX, endY] = c.rt.p[c.rt.p.length - 1];
      if (
        !waypoint ||
        crossesWater(c.x, c.y, waypoint[0], waypoint[1]) ||
        Math.hypot(endX - move.x, endY - move.y) > ROUTE_STALE
      )
        c.rt = null;
    }
    if (
      !c.rt &&
      Math.hypot(move.x - c.x, move.y - c.y) > 30 &&
      (crossesWater(c.x, c.y, move.x, move.y) || (P.road && crossesRoad(c.x, c.y, move.x, move.y)))
    ) {
      const found =
        c.tgt.k === 'prey' || c.tgt.k === 'play' ? null : route(c.x, c.y, move.x, move.y);
      if (found && found.pts.length > 1) {
        c.rt = { p: found.pts, i: 0 };
        S.routed = (S.routed || 0) + 1;
      } else if (BRIDGES.length && crossesWater(c.x, c.y, move.x, move.y)) {
        let best = null,
          bestDist = 1e9;
        for (const bridge of BRIDGES) {
          const dist =
            Math.hypot(bridge[0] - c.x, bridge[1] - c.y) +
            Math.hypot(move.x - bridge[0], move.y - bridge[1]);
          if (dist < bestDist && dist < 1600 && !crossesWater(c.x, c.y, bridge[0], bridge[1])) {
            bestDist = dist;
            best = bridge;
          }
        }
        c.via = best;
      }
    }
  }
  if (c.rt && !c.fl) {
    const points = c.rt.p;
    // It turns toward the next point from 12 px away, but only once the way
    // there is dry. When it turned too early at a corner of the water, it ran
    // into the bank and followed it back, again and again
    // (notes/2026-12-31-cats-stuck-at-water.md).
    while (c.rt.i < points.length) {
      const [turnX, turnY] = points[c.rt.i],
        next = points[c.rt.i + 1],
        away = Math.hypot(turnX - c.x, turnY - c.y);
      if (away >= 12 || (next && away >= 2 && crossesWater(c.x, c.y, next[0], next[1]))) break;
      c.rt.i++;
    }
    if (c.rt.i >= points.length - 1) c.rt = null;
    else {
      move.x = points[c.rt.i][0];
      move.y = points[c.rt.i][1];
    }
  } else if (c.via && !c.fl) {
    if (Math.hypot(c.via[0] - c.x, c.via[1] - c.y) < 10) c.via = null;
    else {
      move.x = c.via[0];
      move.y = c.via[1];
    }
  }
}
/** @type {(x: number, y: number) => boolean} */
const waterOrRoad = (x, y) => water(x, y) || inRoad(x, y);
// Roads and the step itself. Returns the distance to the goal (before the
// step), which the pounce uses.
/**
 * @param {Cat} c
 * @param {Move} move
 * @param {boolean} isNight
 */
function takeStep(c, move, isNight) {
  const traits = c.tr;
  const wasOnRoad = inRoad(c.x, c.y);
  // On a road a cat hurries (1.6x speed); at night, with a car within 90
  // px, it may freeze in the headlights (35%, for 12 ticks).
  if (wasOnRoad && c.fl !== 'coy') {
    move.speed = Math.max(move.speed, traits.spd * 1.6);
    if (isNight && !c.froze && S.cars.some(car => Math.hypot(car.x - c.x, car.y - c.y) < 90)) {
      c.froze = SR() < 0.35 ? 12 : -1;
    }
    if (c.froze > 0) {
      c.froze--;
      move.speed = 0;
      c.fl = 'road';
    }
  } else c.froze = 0;
  if (c.inH && c.tgt && c.tgt.k === 'prey' && move.speed < 1.5) move.speed *= 0.85;
  if (/** @type {number} */ (c.sd) > 0) move.speed *= 1 - 0.1 * tiredness(c);
  // hurrying over a road, or running from something, it is not at its trip's pace
  if (wasOnRoad || c.fl === 'hum' || c.fl === 'coy' || c.fl === 'wild') c.pace = 1;
  c.v = move.speed;
  const dx = move.x - c.x,
    dy = move.y - c.y,
    goalDist = Math.hypot(dx, dy);
  c.moving = goalDist > 2 && move.speed > 0;
  if (goalDist > 1 && move.speed > 0) {
    let nextX = c.x + (dx / goalDist) * Math.min(move.speed, goalDist),
      nextY = c.y + (dy / goalDist) * Math.min(move.speed, goalDist);
    // a cat that keeps clear of a person goes along the curb, not into the road
    const blocked = c.fl === 'hum' ? waterOrRoad : water;
    [nextX, nextY] = moveAround(c.x, c.y, nextX, nextY, move.x, move.y, c, blocked);
    // Stepping onto a road: once per crossing it decides whether to look
    // (chance 0.45 + 0.55 x caution + road fear; always with plot armor). A
    // cat that looked waits at the curb while a car within its detection
    // range (sight, or 4x hearing, up to 600 px, less in rain) is heading its
    // way and would arrive before the cat could cross (44 px at 1.6x speed,
    // times its own safety margin); after 240 ticks it gives up.
    if (!wasOnRoad && inRoad(nextX, nextY)) {
      if (c.looked === null) {
        c.looked = hasPlotArmor(c) || SR() < Math.min(1, 0.45 + 0.55 * traits.cau + c.rf);
        c.wait = 0;
      }
      const detectRange =
        (1 - 0.3 * wetNow()) *
        Math.min(
          600,
          Math.max(sightRange(c, isNight), hearingRange(c) * 4) * (0.6 + 0.4 * (traits.cau + c.rf)),
        );
      if (c.margin == null) c.margin = rnd(0.4, 2.6) * (1 + c.rf);
      const crossTime = 44 / (traits.spd * 1.6);
      if (
        c.looked &&
        S.cars.some(car => {
          const fromCarX = c.x - car.x,
            fromCarY = c.y - car.y,
            dist = Math.hypot(fromCarX, fromCarY);
          return (
            dist < detectRange &&
            fromCarX * car.hx + fromCarY * car.hy > -30 &&
            Math.abs(-fromCarX * car.hy + fromCarY * car.hx) < 80 &&
            dist / 22 < crossTime * /** @type {number} */ (c.margin) + 2
          );
        })
      ) {
        nextX = c.x;
        nextY = c.y;
        c.moving = false;
        c.fl = 'road';
        if (++c.wait > 240) {
          c.tgt = null;
          c.dec = 0;
          c.wait = 0;
        }
      } else if (nextX !== c.x || nextY !== c.y) {
        S.cross++;
        c.crossFrom = [c.x, c.y];
      }
      // off the road, clear the curb-wait count: a leftover count kept the unstick rescue (which skips cats waiting at a curb) off for good (NOTES.md, 2026-12-21)
    } else if (!inRoad(nextX, nextY)) {
      if (
        c.crossFrom &&
        wasOnRoad &&
        c.mc &&
        Math.hypot(nextX - c.crossFrom[0], nextY - c.crossFrom[1]) > 30
      )
        logEvent(c, 'cross', 'Crossed the road');
      if (!inRoad(nextX, nextY)) c.crossFrom = null;
      c.looked = null;
      c.margin = null;
      c.wait = 0;
    }
    c.head = Math.atan2(nextY - c.y, nextX - c.x) || c.head;
    c.x = clamp(nextX, 6, W - 6);
    c.y = clamp(nextY, 6, H - 6);
  }
  // A car within 22 px along and 12 px across: the cat leaps clear with
  // chance 0.55 + 0.35 x caution + 0.1 x road fear - 0.3 x fatness - 0.2 x
  // tiredness. If not: with plot armor it is clipped (-15 energy) 90% of
  // the time; otherwise it survives badly hurt with chance 60% on a main
  // road to 85% in an alley (+25% in the old city, at most 95%; halved if
  // already wounded), else it dies, and cats within 160 px grow warier of
  // roads. A car within 70 by 30 px is a near miss: road fear +0.35.
  if (inRoad(c.x, c.y))
    for (const car of S.cars) {
      const fromCarX = c.x - car.x,
        fromCarY = c.y - car.y,
        alongDist = Math.abs(fromCarX * car.hx + fromCarY * car.hy),
        sideDist = Math.abs(-fromCarX * car.hy + fromCarY * car.hx);
      if (
        alongDist < 22 &&
        sideDist < 12 &&
        SR() < 0.55 + 0.35 * traits.cau + 0.1 * c.rf - 0.3 * fatOf(c) - 0.2 * tiredness(c) &&
        !c.inTrap
      ) {
        // leap 18 px sideways, away from the car's line
        const jumpX = c.x + -car.hy * Math.sign(-fromCarX * car.hy + fromCarY * car.hx || 1) * 18,
          jumpY = c.y + car.hx * Math.sign(-fromCarX * car.hy + fromCarY * car.hx || 1) * 18;
        if (!water(jumpX, jumpY)) {
          c.x = jumpX;
          c.y = jumpY;
        }
        c.nm = S.tick;
        c.rf = Math.min(1, c.rf + 0.2);
        S.near++;
        S.dodged = (S.dodged || 0) + 1;
        logEvent(c, 'dodge', 'Leapt clear of a car at the last moment');
      } else if (alongDist < 22 && sideDist < 12) {
        if (hasPlotArmor(c) && SR() < 0.9) {
          logEvent(c, 'carx', 'Clipped by a car and limped away');
          c.E -= 15;
        } else if (
          SR() <
          Math.min(
            0.95,
            ({ main: 0.6, access: 0.7, street: 0.75, lane: 0.85, alley: 0.85 }[
              (ROADS[roadIdx(c.x, c.y) - 1] || {}).k
            ] || 0.6) + (patchAt(c.x, c.y).kind === 'city' ? 0.25 : 0),
          ) *
            (c.wound < 0.5 ? 1 : 0.5)
        ) {
          // struck but alive, badly hurt (survival chances by road kind are a tuning guess; docs/SOURCES.md, area 4)
          c.wound = Math.min(1, c.wound + 0.8);
          S.carInjured = (S.carInjured || 0) + 1;
          logEvent(c, 'carhurt', 'Hit by a car but survived, badly hurt');
        } else {
          c.dead = 'Hit by car';
          near(catGrid, c.x, c.y, 160, other => {
            if (other !== c) other.rf = Math.min(1, other.rf + 0.25);
          });
        }
      } else if (alongDist < 70 && sideDist < 30 && S.tick - c.nm > 60) {
        c.nm = S.tick;
        c.rf = Math.min(1, c.rf + 0.35);
        S.near++;
        logEvent(c, 'nearmiss', 'Nearly hit by a car; warier of the road now');
      }
    }
  return goalDist;
}
// The pounce, within 7 px of the prey. Catch chance: 1 - Dodge setting,
// -0.2 for a bird, -0.55 for a rat (-0.7 big), -0.15 for a rabbit; +0.25
// from ambush, -0.15 against fresh prey (not from ambush); +(skill -
// 0.55) x 0.5; minus 0.25 x thinness, 0.4 x fatness, 0.2 x wound, 0.15 x
// old age, 0.15 x tiredness, 0.3 x snow (mice), and in the woods 0.12 x
// the open share; kept within 3% to 97%; 0 for prey hidden in a pile.
/**
 * @param {Cat} c
 * @param {number} goalDist
 */
function pounce(c, goalDist) {
  // the pounce
  if (c.tgt && c.tgt.k === 'prey' && goalDist < 7) {
    const prey = /** @type {Prey} */ (c.tgt.p);
    // goalDist is the distance to where the cat is heading, which is not the
    // prey when it flees, takes a detour, or stays put
    if (Math.hypot(prey.x - c.x, prey.y - c.y) >= 7) return;
    const fresh = prey.stam > 30,
      catchChance = prey.hid
        ? 0
        : clamp(
            1 -
              P.dodge -
              (prey.bird ? 0.2 : prey.rat ? (prey.big ? 0.7 : 0.55) : prey.rabbit ? 0.15 : 0) +
              (c.amb ? 0.25 : 0) -
              (fresh && !c.amb ? 0.15 : 0) +
              (c.sk - 0.55) * 0.5 -
              0.25 * thinOf(c) -
              0.4 * fatOf(c) -
              0.2 * c.wound -
              0.15 * (c.old || 0) -
              0.15 * tiredness(c) -
              (!prey.bird && !prey.rat && !prey.rabbit ? 0.3 * (S.snow || 0) : 0) -
              (c._wd ? 0.12 * (1 - woodsCover()) : 0),
            0.03,
            0.97,
          ) *
          // a grown rabbit nearly always gets away (a tuning guess; docs/design/rabbits.md)
          (prey.rabbit && prey.grown ? 0.02 : 1);
    // a missed bird flies away; a missed mouse, rat, or rabbit runs off (up to
    // 18 px at once), a little more afraid, and a big rat bites back 15% of
    // the time
    if (prey.bird && SR() > catchChance) {
      prey.gone = 1;
      S.birdsGone++;
      c.amb = null;
      c.tgt = null;
      logEvent(c, 'dodge', null, 'missed');
    } else if (!prey.bird && SR() > catchChance) {
      if (prey.rat && prey.big && SR() < 0.15) {
        c.wound = Math.min(1, (c.wound || 0) + rnd(0.1, 0.3));
        S.ratBites = (S.ratBites || 0) + 1;
        logEvent(c, 'ratbite', 'Bitten by a rat it tried to take');
      }
      prey.run = 1;
      prey.stam = Math.min(60, prey.stam + 20);
      if (!prey.bird) prey.fear = Math.min(1, (prey.fear || 0) + 0.25);
      prey.wx = clamp(prey.x + rnd(-60, 60), 5, W - 5);
      prey.wy = clamp(prey.y + rnd(-60, 60), 5, H - 5);
      const escapeDist = Math.hypot(prey.x - c.x, prey.y - c.y) || 1,
        jumpX = clamp(
          prey.x + ((prey.x - c.x) / escapeDist) * Math.min(18, 2.5 * escapeDist),
          5,
          W - 5,
        ),
        jumpY = clamp(
          prey.y + ((prey.y - c.y) / escapeDist) * Math.min(18, 2.5 * escapeDist),
          5,
          H - 5,
        );
      if (!water(jumpX, jumpY) && !inRoad(jumpX, jumpY)) {
        prey.x = jumpX;
        prey.y = jumpY;
      }
      c.amb = null;
      S.dodges++;
      logEvent(c, 'dodge', null, 'missed');
      c.chase += 25;
      c.sk += 0.015 * (1 - c.sk);
      // A catch: cats within 22 px after the same prey share it. Value: PREY_V
      // x 1 for a mouse (birds and rats by their own factors; rabbits by size).
      // It gives the cat some water (with the Heat option), marks the danger grid,
      // becomes a hunting spot, scares mice within 50 px, and builds skill. A
      // mother with weaned kittens nearby brings it to the hungriest one within
      // 350 px (85% of the time if one is under 60 energy, else 50%). A lone
      // cat eats it; what it can't eat (over full, by appetite) is left as a
      // leftover. Several cats fight over it (rabbits: they fight over at most
      // one bowl feeding and share the rest).
    } else {
      c.amb = null;
      const sharers = [c];
      near(catGrid, prey.x, prey.y, 22, other => {
        if (other !== c && other.tgt && other.tgt.p === prey) sharers.push(other);
      });
      prey.gone = 1;
      c.chase = 0;
      const kind = preyKind(prey),
        mealValue = prey.rabbit
          ? rabbitMeal(/** @type {Rabbit} */ (prey))
          : PREY_V *
            (prey.bird ? BIRD_VALUE : prey.rat ? (prey.big ? BIG_RAT_VALUE : RAT_VALUE) : 1),
        remains = prey.rabbit ? rabbitRemains(/** @type {Rabbit} */ (prey)) : 0;
      S.kills[kind]++;
      if (prey.rabbit) loseRabbit(/** @type {Rabbit} */ (prey), 'cat');
      if (P.heat) c.hyd = Math.min(1, (c.hyd ?? 1) + PREY_WATER * mealValue);
      DG[dangerGridIndex(prey.x, prey.y)] += 1;
      if (!prey.bird)
        c.huntSpot = [
          prey.x,
          prey.y,
          Math.min(
            3,
            (c.huntSpot && Math.hypot(c.huntSpot[0] - prey.x, c.huntSpot[1] - prey.y) < 60
              ? c.huntSpot[2]
              : 0) + 1,
          ),
        ];
      if (!prey.bird)
        near(preyGrid, prey.x, prey.y, 50, other => {
          if (!other.bird) other.fear = Math.min(1, (other.fear || 0) + 0.12);
        });
      c.sk += 0.03 * (1 - c.sk);
      let kittenToFeed = /** @type {Cat | null} */ (null);
      if (
        sharers.length === 1 &&
        !prey.bird &&
        SR() <
          (litterOf(c).some(kitten => !kitten.nest && kitten.age < WEAN_A && kitten.E < 60)
            ? 0.85
            : 0.5)
      ) {
        let lowestEnergy = 1e9;
        for (const kitten of litterOf(c))
          if (
            !kitten.nest &&
            kitten.age < WEAN_A &&
            Math.hypot(kitten.x - c.x, kitten.y - c.y) < 350 &&
            kitten.E < lowestEnergy
          ) {
            lowestEnergy = kitten.E;
            kittenToFeed = kitten;
          }
      }
      setEatingPalatability(PALATABILITY[kind]);
      if (kittenToFeed) {
        c.carryK = kittenToFeed;
        c.carryV = mealValue;
        c.carryKind = kind;
        c.carryP = eatingPalatability;
        c.carryT = 0;
        logEvent(c, 'catch', null, 'caught');
      } else if (sharers.length === 1) {
        const energyBefore = c.E;
        gain(c, mealValue);
        const surplus = Math.max(0, mealValue - Math.max(0, 100 - energyBefore)),
          leftover = surplus * (1 - appetite(c, eatingPalatability)) + remains;
        if (leftover >= 2) {
          S.left.push({
            x: prey.x,
            y: prey.y,
            ti: tileOf(prey.x, prey.y),
            t: S.tick,
            food: leftover,
            prey: kind,
          });
          S.leftN = (S.leftN || 0) + 1;
          if (energyBefore >= 90)
            logEvent(c, 'leftkill', 'Caught a ' + kind + ' when already full and left most of it');
        }
      } else if (prey.rabbit) {
        // they fight over no more than a bowl's worth and share the rest: a fight costs in proportion to the prize
        resolveContest(sharers, Math.min(mealValue, BOUT));
        for (const eater of sharers) gain(eater, Math.max(0, mealValue - BOUT) / sharers.length);
      } else resolveContest(sharers, mealValue);
      setEatingPalatability(PALATABILITY.kibble);
      S.eaten++;
      for (const eater of sharers) eater.tgt = null;
    }
  }
}
// Calls, and coming into heat (only awake cats).
/** @param {Cat} c */
function callAndComeIntoHeat(c) {
  if (P.voc && (S.tick + c.id) % 30 === 0) {
    if (c.estrus > 0 && SR() < 0.08) view.say(c, 'yowl');
    else if (c.age < WEAN_A && c.E < 35 && SR() < 0.25) view.say(c, 'mew');
  }
  if (c.cool > 0) c.cool--;
  // heat, pregnancy, and litters (rates and sources: docs/SOURCES.md, area 2)
  // An intact adult female with no litter comes into heat with chance
  // (season's breeding factor x BREED x fertility) / (a tenth of a season)
  // per tick, x(1 - 0.8 x the patch's hunger). Heat lasts 2% of a year.
  if (
    P.gens &&
    c.fem &&
    !c.neut &&
    !c.litter &&
    !c.estrus &&
    !c.preg &&
    c.age > ADULT &&
    c.cool <= 0 &&
    SR() <
      ((seasonValue(climateProfile().breed, 1) * BREED * fertility(c)) / ((DAY * P.slen) / 10)) *
        (1 - 0.8 * ((S.crowd || [])[tileOf(c.x, c.y)] || 0))
  ) {
    c.estrus = Math.round(0.02 * YEAR);
    c.suitors = new Map();
    S.heats = (S.heats || 0) + 1;
    logEvent(c, 'heat', 'Came into heat');
    view.say(c, 'yowl');
  }
}
// Whether a tom can come courting now: not asleep, in a trap, or away. Until
// 2026-12-31 sleeping toms earned matings and fought
// (notes/2026-12-31-simulation-bugs.md).
/** @param {Cat} tom */
const canCourt = tom => !tom.sleep && !tom.inTrap && !tom.held;
// Heat, mating, pregnancy, and birth. Runs every tick, awake or asleep: until
// 2026-12-22 it ran only while the cat was awake, so a pregnancy took twice
// as long as set (notes/2026-12-22-pregnancy-during-sleep.md).
/** @param {Cat} c */
function heatAndPregnancy(c) {
  if (c.estrus > 0) {
    c.estrus--;
    // a queen in heat draws the toms nearby; the ones that stay close court her, and rivals fight
    // every 15 ticks: awake toms within 320 px come courting; those within 30 px
    // score as suitors (1 + 0.3 x rank each time) and, every 60 ticks of a
    // 600-tick day (30 until 2026-12-22), may fight each other
    if ((S.tick + c.id) % clockTicks(15) === 0) {
      near(catGrid, c.x, c.y, 320, tom => {
        if (
          isTom(tom) &&
          canCourt(tom) &&
          !tom.court &&
          !(tom.courtCool > S.tick) &&
          !tom.leaving
        ) {
          tom.court = c;
          tom.dec = 0;
        }
      });
      /** @type {Cat[]} */
      const close = [];
      near(catGrid, c.x, c.y, 30, tom => {
        if (isTom(tom) && canCourt(tom) && tom.court === c) close.push(tom);
      });
      for (const tom of close)
        // @ts-expect-error: a queen in heat always has a list of suitors
        c.suitors.set(tom, (c.suitors.get(tom) || 0) + 1 + 0.3 * clamp(tom.dom, 0, 5));
      if (close.length >= 2 && (S.tick + c.id) % clockTicks(60) === 0)
        tomFight(close, /** @type {Cat & { suitors: Map<Cat, number> }} */ (c));
    }
    // at the end of heat she is pregnant (for 17% of a year) if she had
    // suitors, or half the time without (a tom from outside); else she waits
    // 400 ticks
    if (c.estrus === 0) {
      c.dads = [.../** @type {Map<Cat, number>} */ (c.suitors)].filter(([tom]) => !tom.dead);
      c.suitors = null;
      if (c.dads.length || SR() < 0.5) {
        c.preg = Math.round(0.17 * YEAR);
        logEvent(c, 'preg', 'Pregnant');
      } else c.cool = clockTicks(400);
    }
  }
  if (
    c.preg > 0 &&
    --c.preg === 0 &&
    P.gens &&
    !(P.dis && c.felv && SR() < 0.4 && felvLitterLoss(c))
  ) {
    // a litter of 2-4 kittens, born in a nest the mother picks for shelter
    // Litter size: 2, plus 1 with chance 70%, 45% and 15% (about 3.3 on
    // average), x(0.7 + 0.3 x fertility), at least 1. A litter costs the
    // mother 30 energy. The nest is hidden for sure in a shed or pile, 70% of
    // the time in a hedge or the woods. Each kitten: father picked from her
    // suitors, genes and coat from both parents, FeLV from an infected mother
    // 80% of the time, hunting skill 0.02 to 0.25, half its mother's road
    // fear, a home between hers and one that suits its type, and friendships
    // with its mother (0.8) and littermates (0.6).
    const litterSize = Math.max(
        1,
        Math.round(
          (2 +
            /** @type {any} */ (SR() < 0.7) +
            /** @type {any} */ (SR() < 0.45) +
            /** @type {any} */ (SR() < 0.15)) *
            (0.7 + 0.3 * fertility(c)),
        ),
      ),
      nest = /** @type {Point} */ (findNest(c));
    // giving birth wakes her
    if (c.sleep) {
      c.sleep = false;
      c.napT = 0;
      c.woke = S.tick;
      c.pile = 0;
      c.tgt = null;
      c.dec = 0;
    }
    c.E -= 30;
    c.cool = clockTicks(500);
    S.births += litterSize;
    const momType = c.t;
    S.litters = (S.litters || 0) + 1;
    logEvent(c, 'kit', 'Had a litter of ' + litterSize + ' kittens', 'kits');
    if (c.mc) c.mc.st.kits += litterSize - 1;
    c.litter = [];
    c.nestPos = nest;
    c.lastNurse = -1e9;
    const hidden =
      inShed(nest[0], nest[1]) || inPile(nest[0], nest[1])
        ? true
        : inHedge(nest[0], nest[1]) || inWoods(nest[0], nest[1])
          ? SR() < 0.7
          : false;
    for (let i = 0; i < litterSize; i++) {
      const dad = pickDadFrom(c),
        isFemale = SR() < 0.5,
        kitten = newCat(
          c.t,
          nest[0],
          nest[1],
          60,
          null,
          kidGenes(c, dad),
          kidCoat(c.cg, dad.cg, isFemale),
          isFemale,
        );
      kitten.t = classify(kitten.tr);
      kitten.dadName = dad.outside ? 'a tom from outside' : catName(dad);
      kitten.momName = catName(c);
      kitten.dadId = dad.outside ? null : dad.id;
      kitten.mates = new Set((c.dads || []).map(([tom]) => tom.id));
      kitten.line = c.line;
      if (!dad.outside && dad.mc) logEvent(dad, 'sire', 'Fathered a kitten with ' + catName(c));
      kitten.age = 0;
      if (c.felv && SR() < 0.8) infectFeLV(kitten);
      kitten.rf = c.rf * 0.5;
      kitten.sk = clamp(0.08 + 0.08 * c.sk + gauss() * 0.03, 0.02, 0.25);
      kitten.mom = c;
      kitten.nest = nest;
      kitten.nestHid = hidden;
      kitten.nOff = [rnd(-5, 5), rnd(-5, 5)];
      kitten.para = 0.1;
      kitten.fedT = S.tick;
      kitten.sleep = true;
      kitten.pose = 'curl';
      const [homeX, homeY] = homeSpot(momType, tileOf(c.hx, c.hy));
      kitten.hx = (c.hx + homeX) / 2;
      kitten.hy = (c.hy + homeY) / 2;
      if (water(kitten.hx, kitten.hy) || inRoad(kitten.hx, kitten.hy)) {
        kitten.hx = c.hx;
        kitten.hy = c.hy;
      }
      kitten.fr.set(c.id, 0.8);
      c.fr.set(kitten.id, 0.8);
      for (const sibling of c.litter) {
        kitten.fr.set(sibling.id, 0.6);
        sibling.fr.set(kitten.id, 0.6);
      }
      c.litter.push(kitten);
      S.cats.push(kitten);
      archiveAdd(kitten);
    }
    // Forget this litter's fathers only now: every kitten above draws its father
    // from this list and remembers the toms on it.
    c.dads = null;
  }
}
// Cat flu also starts on its own: one random cat (not in a nest) catches
// it with chance K x K / 2.5 days per tick (scaled to the season length), more in rain
// and winter and where cats go hungry.
/** @param {number} tileCount */
function startCatFlu(tileCount) {
  if (
    P.dis &&
    S.cats.length &&
    SR() <
      ((K * K) / (2.5 * DAY)) *
        catFluRateScale() *
        (1 + S.wet + (seas() === 3 ? 1 : 0)) *
        (1 +
          2 *
            ((S.crowd || []).reduce(
              (/** @type {number} */ sum, /** @type {number} */ crowding) => sum + crowding,
              0,
            ) /
              tileCount))
  ) {
    const cat = S.cats[Math.floor(rnd(0, S.cats.length))];
    if (!cat.nest) infectURI(cat, null);
  }
}
// Kittens under 1.5x weaning age eat first at a bowl, unless nearly full.
/** @param {Cat} cat */
const eatsWithKittens = cat => cat.age < WEAN_A * 1.5 && cat.E < 90;
// Meals at bowls and scrap piles: who eats, and fights over the food.
function serveMeals() {
  // meals at stations and scrap spots
  // A bowl serves a feeding every 2 ticks while it has over 40 food, every
  // 4 over 20, else every 6. Cats within 32 px that came for it eat: a full
  // cat (energy 95+) just grazes from a well-stocked bowl. Each feeding
  // puts out one bout (BOUT) of food. Kittens (under 1.5x weaning age)
  // eat first, 50% of a bout each (70% beside their mother); then, if some
  // are hungry (under 75, 90 for a nursing mother), only they compete. One
  // cat eats it all; several fight (resolveContest), and the hungry ones
  // also get 40% of a bout each from a well-stocked bowl.
  for (const bowl of P.scraps ? /** @type {FoodSpot[]} */ (S.act).concat(S.dumps) : S.act) {
    if (++bowl.clk < (bowl.stock > 40 ? 2 : bowl.stock > 20 ? 4 : 6)) continue;
    bowl.clk = 0;
    if (bowl.stock < 1) continue;
    /** @type {Cat[]} */
    const eaters = [];
    near(catGrid, bowl.x, bowl.y, 32, cat => {
      if (cat.tgt && cat.tgt.s === bowl) {
        if (cat.meal && cat.meal.last) return;
        if (cat.E < 95) eaters.push(cat);
        else if (bowl.stock > 40 && !bowl.dump) {
          const amount = Math.min(bowl.stock - 40, 6 * appetite(cat, PALATABILITY.kibble));
          bowl.stock -= amount;
          gain(cat, amount, 1);
          startMeal(cat, bowl);
          if (cat.meal) cat.meal.last = true;
          else {
            cat.tgt = null;
            cat.dec = 0;
          }
        }
      }
    });
    if (!eaters.length) continue;
    bowl.mealT = S.tick; // last meal here; other cats can see it (catEatingAt in decisions.js)
    // the bout for the grown cats is set aside first; kittens alone at a bowl
    // eat from all of it
    let prize = eaters.some(eater => !eatsWithKittens(eater)) ? Math.min(bowl.stock, BOUT) : 0;
    bowl.stock -= prize;
    if (P.dis && eaters.length > 1 && eaters.some(eater => eater.uri > 0 || eater.felv))
      for (let i = 0; i < eaters.length; i++)
        for (let j = i + 1; j < eaters.length; j++) contact(eaters[i], eaters[j], 0.04);
    {
      const kittens = eaters.filter(eatsWithKittens);
      if (kittens.length) {
        for (const kitten of kittens) {
          const share = Math.min(
            BOUT * (kitten.mom && eaters.includes(kitten.mom) ? 0.7 : 0.5),
            bowl.stock,
          );
          bowl.stock -= share;
          gain(kitten, share);
          startMeal(kitten, bowl);
        }
        for (const kitten of kittens) eaters.splice(eaters.indexOf(kitten), 1);
      }
      if (!eaters.length) {
        bowl.stock += prize;
        continue;
      }
    }
    {
      const hungry = eaters.filter(
        eater =>
          eater.E <
          (eater.fem && eater.litter && litterOf(eater).some(kitten => kitten.age < WEAN_A)
            ? 90
            : 75),
      );
      if (hungry.length && hungry.length < eaters.length) {
        eaters.length = 0;
        eaters.push(...hungry);
      }
    }
    for (const eater of eaters) startMeal(eater, bowl);
    if (eaters.length === 1) gain(eaters[0], prize);
    else {
      resolveContest(eaters, prize);
      if (bowl.stock > 40 && !bowl.dump)
        for (const eater of eaters)
          if (eater.E < 75 && !eater.dead) {
            const share = Math.min(BOUT * 0.4, bowl.stock - 40);
            if (share <= 0) break;
            bowl.stock -= share;
            gain(eater, share);
          }
    }
  }
}
// Rank fades; friendships grow among cats that spend time near each
// other and fade over time.
function updateRankAndFriendships() {
  // rank fades; friendships grow among neighbors and fade over time
  for (const cat of S.cats) cat.dom *= RANK_LEFT;
  // every 60 ticks, cats within 30 px become friendlier by 0.03 x their
  // average sociability; every 300 ticks friendships fade 10% (except with
  // kin) and are dropped below 0.02 or when the other cat is gone
  if (S.tick % clockTicks(60) === 0)
    for (const catA of S.cats) {
      if (catA.dead) continue;
      near(catGrid, catA.x, catA.y, 30, catB => {
        if (catB.id <= catA.id) return;
        const sociability = (catA.tr.soc + catB.tr.soc) / 2;
        if (sociability > 0) bump(catA, catB, 0.03 * sociability);
      });
    }
  if (S.tick % (DAY / 2) === 0) {
    const alive = new Set(S.cats.map(cat => cat.id));
    for (const stay of S.held) alive.add(stay.c.id);
    for (const cat of S.cats)
      for (let [friendId, strength] of cat.fr) {
        if (!alive.has(friendId)) {
          cat.fr.delete(friendId);
          continue;
        }
        if (friendId === cat.kin) continue;
        strength *= 0.9;
        strength < 0.02 ? cat.fr.delete(friendId) : cat.fr.set(friendId, strength);
      }
  }
}
// Cats that died or left this tick: the records, bodies, overlay marks,
// caretakers' notes, and tallies; then they are taken off the map.
function recordDeaths() {
  if (S.cats.some(c => c.dead)) {
    /** @type {Record<string, string>} */
    const lifeLogText = {
      Adopted: 'Adopted by a visitor. Happy ending.',
      Starved: 'Starved',
      'Hit by car': 'Hit by a car',
      Dehydration: 'Died of thirst',
      'Killed by a rat': 'Killed by a rat',
      Coyote: 'Taken by a coyote',
      'Fight injury': 'Died of a fight injury',
      Disease: 'Died of illness',
      'Cat flu': 'Died of cat flu',
      FeLV: 'Died of FeLV',
      'Killed by a tom': 'Killed by a tom as a kitten',
      'Killed by a raccoon': 'Killed by a raccoon',
      'Taken by a fox': 'Taken by a fox',
      'Taken by a hawk or owl': 'Taken by a hawk or an owl',
      'Killed by a dog': 'Killed by a dog',
      'Old age': 'Died of old age',
      Dispersed: 'Left the area to find a new colony',
      Removed: 'Taken away by animal control',
    };
    for (const c of S.cats)
      if (c.dead) {
        archiveDeath(c);
        stressFriendsOf(c);
        if (
          ![
            'Adopted',
            'Removed',
            'Dispersed',
            'Coyote',
            'Taken by a fox',
            'Taken by a hawk or owl',
          ].includes(c.dead)
        )
          leaveBody(c);
        if (
          overlayGrids &&
          overlayGrids.deaths.length < 5000 &&
          !['Adopted', 'Removed', 'Dispersed'].includes(c.dead)
        )
          overlayGrids.deaths.push({ x: c.x, y: c.y, cause: c.dead, t: c.t, kit: c.age < ADULT });
        if (S.carers)
          for (const caretaker of S.carers) {
            const memory = caretaker.mem.get(c.id);
            if (memory) {
              if (memory.name)
                caretakerLog(
                  caretaker,
                  memory.name +
                    (c.dead === 'Adopted'
                      ? ' was adopted'
                      : ' is gone (' + c.dead.toLowerCase() + ')'),
                );
              caretaker.mem.delete(c.id);
            }
          }
        if (c.mc) {
          c.mc.end = { d: dayNumber(), why: c.dead };
          c.mc.log.unshift({ d: dayNumber(), text: lifeLogText[c.dead] });
        }
        if (
          c.age >= ADULT &&
          c.dead !== 'Adopted' &&
          c.dead !== 'Removed' &&
          c.dead !== 'Dispersed'
        ) {
          S.adAge += c.age;
          S.adDied++;
        }
        {
          const tally = c.age >= ADULT ? S.adD : S.kD;
          tally[c.dead] = (tally[c.dead] || 0) + 1;
        }
        if (c.dead === 'Adopted') S.adopted[c.t]++;
        else if (c.dead === 'Removed') {
        } else if (c.dead === 'Dispersed') {
          S.dispersed = (S.dispersed || 0) + 1;
          if (c.emi) S.emig = (S.emig || 0) + 1;
          else S.tomDebt = (S.tomDebt || 0) + 0.85;
        } else {
          S.deaths[c.dead] = (S.deaths[c.dead] || 0) + 1;
          if (c.age < ADULT) S.kdead++;
          if (c.nest && (!c.mom || c.mom.dead)) S.orphLost = (S.orphLost || 0) + 1;
        }
      }
    S.cats = S.cats.filter(c => !c.dead);
  }
}
// Advances the whole world by one tick. Each part is a function above,
// called in a fixed order (the order matters: it fixes the sequence of
// random draws, so the same seed gives the same run): the world
// (weather, prey, traffic, wild animals), people and newcomers, then each
// cat in turn through its phases, then meals at bowls, friendships, and
// the records of cats that died or left. A cat phase that returns true
// means the cat is done for this tick (it died, left, sleeps on, or is
// trapped or carried).
export function step() {
  S.tick++;
  // supply: food the caretakers put out per tick across the map's bowls
  // (7 x the Food setting)
  const isNight = night(),
    dayShare = (S.tick % DAY) / DAY,
    supply = 7 * P.food,
    tileCount = K * K;
  // the bowls in use: the first stations of each patch (bowlsInUse)
  S.act = S.stn.filter(s => s.q < bowlsInUse(s.ti));
  // every 25 ticks, note each cat's energy (its last 72 readings, 3 days,
  // for the inspector's chart)
  if (S.tick % clockTicks(25) === 0)
    for (const cat of S.cats) {
      const history = cat.eh || (cat.eh = []);
      history.push(Math.round(cat.E));
      if (history.length > 72) history.shift();
    }
  // on the first tick, the starting cats learn the places within 500 px
  // of home
  if (!S._kn) {
    S._kn = 1;
    for (const cat of S.cats) learnAll(cat, 500);
  }
  if (S.tick % DAY === 7) dailyPrune();
  updateWeatherAndGround();
  // the spatial grids, refilled each tick, for finding who is near
  fillGrid(catGrid, S.cats);
  fillGrid(preyGrid, S.prey);
  fillAgents();
  refillUntendedFood(supply);
  updatePrey(isNight, tileCount);
  updateTraffic();
  updateCoyotes(isNight, dayShare, tileCount);
  releaseWildAnimals(isNight, dayShare, tileCount);
  moveWildAnimals(isNight);
  updateStreetDogs(tileCount);
  updateBirdsOfPrey(isNight, tileCount);
  setTraps(tileCount);
  updateNeighbors();
  checkTraps();
  addNewcomers(tileCount);
  updateHungerByPatch(tileCount);
  clearLeftoversAndBodies();
  startNewDay(tileCount);
  evaporateBowlWater();
  runCaretakerDay(dayShare);
  sendAdopters(dayShare, tileCount);
  moveCaretakersAndAdopters(dayShare);
  updatePassersBy(isNight);
  // cats
  fillAgents();
  for (const c of S.cats) {
    if (c.dead) continue;
    beginCatTick(c);
    updateStress(c);
    if (updateHealth(c)) continue;
    tomLeavesHome(c);
    tomKillsKittens(c);
    if (burnReserves(c)) continue;
    moveOrLeaveWhenHungry(c);
    if (rebuildReserves(c)) continue;
    if (checkDisease(c)) continue;
    if (kittenStages(c)) continue;
    heatAndPregnancy(c);
    if (sleepOrWake(c, isNight)) continue;
    if (checkTargetAndGroom(c, isNight)) continue;
    chooseWhenDue(c, isNight);
    const move = startMove(/** @type {CatWithGoal} */ (c));
    if (actOnTarget(/** @type {CatWithGoal} */ (c), move)) continue;
    play(c, move);
    stalkPrey(/** @type {CatWithGoal} */ (c), move);
    reactToThreats(c, move, isNight);
    followRoute(c, move);
    const goalDist = takeStep(c, move, isNight);
    pounce(c, goalDist);
    callAndComeIntoHeat(c);
  }
  startCatFlu(tileCount);
  serveMeals();
  updateRankAndFriendships();
  if (S.tick % 30 === 0) S.prey = S.prey.filter(prey => !prey.gone);
  recordDeaths();
  if (S.tick % RECORD_EVERY === 0) record();
}
