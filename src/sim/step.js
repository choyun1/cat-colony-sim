//# step(): one tick of the whole world.
//#
//# A module; see src/README.md. Lines starting with "//#" are file
//# notes and are left out of the built page.

import {
  TY,
  TW,
  TH,
  DAY,
  PREY_V,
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
import { classify, kidGenes, kidCoat, BODY_RESERVE, KITTEN_BODY_RESERVE } from './genetics.js';
import { isTom, sameLine, pickDadFrom, tomFight } from './toms-and-queens.js';
import { WILD_START_COUNTS, WILD_KINDS, WILD, coverNear, denSpot, spawnWild } from './wildlife.js';
import {
  infectURI,
  catFluRateScale,
  infectFeLV,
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
import { perchNear, wallBetween, learnAll, look, dailyPrune } from './knowledge.js';
import { spawnRat, ratStep } from './rats.js';
import {
  rabbitStep,
  addRabbits,
  rabbitMeal,
  rabbitRemains,
  loseRabbit,
  catchRabbit,
} from './rabbits.js';
import { caretakerLifeDay, vacateHouse, caretakerLog } from './caretaker-lives.js';
import { carerOf, tameTo, trustAdd, carerHands } from './trust.js';
import { woodsCover } from './season-looks.js';
import { standing, resolveContest } from './contests.js';
import { choose } from './decisions.js';
import { envOf, underCover, nearestDry, unstick, moveAround } from './movement.js';
import { archiveAdd, leaveBody, bodyNear, archiveDeath } from './archive.js';
import { overlayGrids, record } from './overlays-and-records.js';

// Weather, snow, the harvest, rain days, floods, and rain spoiling
// bowl food.
function updateWeatherAndGround() {
  // weather: a few states that persist for a while; the climate slider tilts it wetter or drier
  if (P.wx) weatherStep();
  else S.wxs = 0;
  // wetness eases 1% a tick toward the sky's
  S.wet += (WEATHER_WETNESS[S.wxs] - S.wet) * 0.01;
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
  if (snowing) S.snow = Math.min(1, S.snow + 0.002 * S.wet);
  else if (S.snow > 0) {
    const melt = Math.min(S.snow, winter ? 0.0002 : 0.0012);
    S.snow -= melt;
    S.soak = Math.min(1, S.soak + melt * 0.9);
  }
  S.soak = clamp(S.soak + (S.wet > 0.25 && !winter ? 0.0015 * S.wet : -0.0006), 0, 1);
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
      const lost = bowl.stock * 0.0015 * S.wet;
      bowl.stock -= lost;
      S.spoiled += lost;
    }
}
// Bowls and scrap piles that refill by themselves (bowls only with
// caretakers off).
function refillUntendedFood(supply) {
  // with no caretakers the bowls refill by themselves, unless that is switched off too (then they stay empty)
  // (each bowl gets its share of the supply each tick, up to 70). Scrap
  // piles refill 0.4 a tick, up to 30.
  if (!P.care)
    for (const bowl of S.act) {
      bowl.stock = P.autoBowls ? Math.min(70, bowl.stock + (supply * P.share) / P.st) : 0;
      bowl.water = 1;
    }
  if (P.scraps) for (const pile of S.dumps) pile.stock = Math.min(30, pile.stock + 0.4);
}
// Mice, birds and rabbits for one tick: each moves, flees, breeds or
// dies; mice wander in from the map edge; new birds arrive by day.
function updatePrey(isNight, tileCount) {
  // mice breed per patch and habitat (hedges count as cover, like woods); birds visit, often at ponds
  {
    // Habitats: 0 meadow, 1 cover (woods, hedges, piles), 2 open ground,
    // 3 crop. capacityScale x S.KZ is how many mice each patch's habitat
    // holds; miceCount is how many it has now.
    const capacityScale = (MK * P.food * (1 - P.share)) / 0.4,
      miceCount = new Float32Array(tileCount * 4),
      habitatNow = prey =>
        inCrop(prey.x, prey.y)
          ? 3
          : inMeadow(prey.x, prey.y)
            ? 0
            : inWoods(prey.x, prey.y) || prey.hedge || prey.hid
              ? 1
              : 2,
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
    if (S.tick % 10 === 0) for (let i = 0; i < DG.length; i++) DG[i] *= 0.985;
    const born = [],
      inflow = [];
    for (const prey of S.prey) {
      if (prey.gone) continue;
      // A bird stays 200 to 500 ticks, hopping 0.3 px a tick between spots
      // within 20 px. It flies off when a fast-moving cat (over 1.3 px a
      // tick, not in a hedge) comes within 16 to 60 px, or, 8% of the time
      // each tick, when any cat is within 16 px.
      if (prey.bird) {
        prey.life--;
        let threat = false;
        near(catGrid, prey.x, prey.y, 60, (c, d2) => {
          const fast = (c.v || 0) > 1.3 && !c.inH;
          if (fast ? d2 > 256 && d2 < 3600 : d2 < 256 && SR() < 0.08) {
            threat = true;
            return false;
          }
        });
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
        ratStep(prey, isNight);
        continue;
      }
      if (prey.rabbit) {
        rabbitStep(prey, isNight);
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
      if (S.soak > 0.5 && (habitat === 0 || habitat === 3) && !prey.hid && SR() < 0.0004 * S.soak) {
        prey.gone = 1;
        S.drowned++;
        continue;
      }
      if (S.wet > 0.5 && !prey.run && SR() < 0.02 * S.wet) prey.nest = true;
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
            ? 0.01 * (miceCount[tileIndex * 4 + habitat] / capacity - 1)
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
          (1 - miceCount[tileIndex * 4 + habitat] / capacity)
      )
        born.push([prey.x + rnd(-10, 10), prey.y + rnd(-10, 10), prey.fear * 0.5]);
      // Fear and fleeing. It checks for the nearest cat within 45 px every
      // other tick (every tick while running). Fear fades 0.2% a tick. By
      // day it may rest in a nest (not in the open). It moves 0.3 px a tick
      // by day and 0.55 at night.
      let threat = null,
        threatDistSq = 1e9;
      const looksAround = prey.run || (S.tick + prey.id) % 2 === 0;
      if (looksAround)
        near(catGrid, prey.x, prey.y, 45, (c, d2) => {
          if (d2 < threatDistSq) {
            threatDistSq = d2;
            threat = c;
          }
        });
      prey.fear = (prey.fear || 0) * 0.998;
      const dayShareNow = (S.tick % DAY) / DAY;
      if (isNight || dayShareNow < 0.08 || dayShareNow > nightStart() - 0.09) prey.nest = false;
      else if (!prey.run && !prey.nest && habitatOf(prey) !== 2 && SR() < 0.01) prey.nest = true;
      let speed = prey.nest ? 0 : isNight ? 0.55 : 0.3,
        goalX = prey.wx,
        goalY = prey.wy,
        fleeX = null,
        fleeY = null;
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
      } else {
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
        const sideA = [prey.x - stepY, prey.y + stepX],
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
    // food settings; new birds by day: 0.08 a tick per patch, fewer in
    // rain, by season; 45% of them by a pond
    for (let count = (0.03 * tileCount * capacityScale) / MK; count > 0; count--)
      if (SR() < Math.min(1, count)) spawnPrey();
    addRabbits();
    if (P.birds && !isNight)
      for (
        let count = 0.08 * tileCount * (1 - wetNow()) * seasonValue(climateProfile().birds, 1);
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
            bird.life = Math.floor(rnd(200, 500));
            S.prey.push(bird);
          }
        }
  }
}
// Advances the whole world by one tick, in this order: weather, snow and
// floods; the harvest; bowls; mice, birds and rabbits; traffic; coyotes;
// raiders and foxes; dogs; birds of prey; trapping (TNR and animal
// control); neighbors; abandoned pets and newcomers; people (caretakers,
// adopters, passers-by); then every cat (needs, choices, movement,
// hunting, fights, breeding, illness, death); meals at bowls; and
// friendships and rank. The sections below are marked with comments.
export function step() {
  S.tick++;
  // supply: food the caretakers put out per tick across the map's bowls
  // (7 x the Food setting)
  const isNight = night(),
    dayShare = (S.tick % DAY) / DAY,
    supply = 7 * P.food,
    tileCount = K * K;
  // the bowls in use: the first P.st stations of each patch
  S.act = S.stn.filter(s => s.q < P.st);
  // every 25 ticks, note each cat's energy (its last 72 readings, 3 days,
  // for the inspector's chart)
  if (S.tick % 25 === 0)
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
  // traffic along every road, heavier at rush hours
  if (P.road)
    ROADS.forEach((rd, i) => {
      if (--S.nextCar[i] <= 0) {
        const dir = SR() < 0.5 ? 1 : -1;
        S.cars.push({
          ri: i,
          s: dir > 0 ? 0 : rd.len,
          dir,
          col: ['#c8d3da', '#3b6fd8', '#b33b3b', '#eaeaea', '#2c2c2c'][Math.floor(rnd(0, 5))],
        });
        S.nextCar[i] = Math.ceil(
          (rnd(25, 80) * Math.min(1, 1100 / rd.len + 0.3)) /
            (P.traf * trafficNow() * (1 - 0.2 * wetNow()) * (rd.tm || 1)),
        );
      }
    });
  for (const car of S.cars) {
    car.s += car.dir * 22 * (1 - 0.15 * wetNow()) * (ROADS[car.ri].k === 'alley' ? 0.55 : 1);
    const rd = ROADS[car.ri],
      [x, y, a] = roadAt(rd, clamp(car.s, 0, rd.len)),
      hd = car.dir > 0 ? a : a + Math.PI;
    car.hx = Math.cos(hd);
    car.hy = Math.sin(hd);
    car.x = x - car.hy * 9;
    car.y = y + car.hx * 9;
  }
  S.cars = S.cars.filter(c => c.s >= -30 && c.s <= ROADS[c.ri].len + 30 && P.road);
  {
    const cnt = ROADS.map(() => 0);
    for (const car of S.cars) cnt[car.ri]++;
    for (let i = 0; i < ROADS.length; i++)
      S.busy[i] = 0.995 * S.busy[i] + 0.005 * cnt[i] * Math.min(1, 1100 / ROADS[i].len);
  }
  // coyotes: a population that grows when fed and shrinks when not
  if (S.tick % (7 * DAY) === 0) {
    const w = S.coyWeek,
      fr = w.nights ? w.fed / w.nights : 0,
      st = Math.max(1, Math.round(S.coyN * 0.25));
    if (fr > 0.6 && SR() < 0.5) S.coyN = Math.min(4 * tileCount, S.coyN + st);
    else if (fr < 0.3 && !S.coys.length) S.coyN = Math.max(0, S.coyN - st);
    if (S.coyN === 0 && SR() < 0.35) S.coyN = 1;
    S.coyWeek = { nights: 0, fed: 0 };
  }
  if (P.coyote && isNight && !S.coyOut && dayShare < nightStart() + 0.02) {
    S.coyOut = true;
    for (
      let i = 0,
        nOut = S.wildT.length
          ? Math.max(0, Math.round(S.coyN * (1 - 0.6 * wetNow())) - S.coys.length)
          : 0;
      i < nOut;
      i++
    ) {
      const ti = S.wildT[Math.floor(rnd(0, S.wildT.length))],
        [ox, oy] = tileOrigin(ti),
        L = LY[ti],
        fb = 620;
      S.coys.push({
        x: ox + L.den[0] + rnd(-30, 30),
        y: oy + L.den[1] + rnd(-20, 20),
        hx: ox + L.den[0],
        hy: oy + L.den[1],
        ox,
        oy,
        fb,
        need: Math.round(6 * seasonValue(climateProfile().pred, 1)),
        wx: ox + rnd(150, 950),
        wy: oy + rnd(60, fb),
      });
      coyoteWaypoint(S.coys[S.coys.length - 1]);
    }
    S.coyWeek.nights += S.coyN;
  }
  if (!isNight) S.coyOut = false;
  for (const k of S.coys) {
    let tx = k.wx,
      ty_ = k.wy,
      sp = 1.6;
    const wildK = (S.tick + k.id) % 5 ? k._wg !== false : (k._wg = wildGround(k.x, k.y));
    if (!wildK) sp = 2.4;
    if (k.id == null) k.id = S.nid++;
    unstick(k, k.need <= 0 ? k.hx : k.wx, k.need <= 0 ? k.hy : k.wy, 300);
    if (k.need <= 0 || !isNight || !P.coyote) {
      tx = k.hx;
      ty_ = k.hy;
      sp = 2.4;
      if (Math.hypot(k.x - k.hx, k.y - k.hy) < 15) {
        k.gone = 1;
        if (k.need <= 0) S.coyWeek.fed++;
      }
    } else if (bodyNear(k.x, k.y, 260)) {
      const [b, d] = bodyNear(k.x, k.y, 260);
      tx = b.x;
      ty_ = b.y;
      sp = 2.2;
      if (d < 10) {
        const e = Math.min(0.3, b.food);
        b.food -= e;
        k.need -= e / 3;
        sp = 0;
        S.scavC = (S.scavC || 0) + e;
      }
    } else {
      let tgt = null,
        nd = 170,
        isCat = false;
      near(catGrid, k.x, k.y, 170, (c, d2) => {
        const d = Math.sqrt(d2) * 1.5;
        if (
          d < nd &&
          (wildK || d < 50) &&
          !(c._wd && d > 170 * (1 - 0.45 * woodsCover())) &&
          !nearBuilt(c.x, c.y, 45) &&
          !inRoad(c.x, c.y) &&
          !safeSpot(c) &&
          (!c.inH || d < 30) &&
          !crossesRoad(k.x, k.y, c.x, c.y) &&
          !crossesWater(k.x, k.y, c.x, c.y) &&
          !wallBetween(k.x, k.y, c.x, c.y)
        ) {
          nd = d;
          tgt = c;
          isCat = true;
        }
      });
      near(preyGrid, k.x, k.y, 170, (m, d2) => {
        if (m.bird || (m.rabbit && m.safeUntil > S.tick)) return;
        const d = Math.sqrt(d2) * 0.6;
        if (d < nd) {
          nd = d;
          tgt = m;
          isCat = false;
        }
      });
      if (tgt) {
        tx = tgt.x;
        ty_ = tgt.y;
        sp = 2.9;
        const real = isCat ? nd / 1.5 : nd / 0.6;
        if (real < 7) {
          // a coyote that reaches a cat kills it (contact rules and sources: docs/SOURCES.md, area 4)
          if (isCat) {
            if (hasPlotArmor(tgt) && SR() < 0.85) {
              logEvent(tgt, 'coyx', 'Cornered by a coyote, but slipped away');
              k.need = 0;
            } else {
              tgt.dead = 'Coyote';
              k.need -= 6;
            }
          } else if (tgt.rabbit) {
            // a rabbit counts for more than a mouse and less than a cat; it is harder to catch once grown (tuning guesses)
            if (catchRabbit(tgt, tgt.grown ? 0.03 : 0.4, 'coyote')) k.need -= tgt.grown ? 4 : 2;
          } else if (SR() < 0.4) {
            tgt.gone = 1;
            k.need -= 1;
            S.coyMice++;
            near(preyGrid, tgt.x, tgt.y, 50, o => {
              if (!o.bird) o.fear = Math.min(1, (o.fear || 0) + 0.12);
            });
          } else {
            const jx = tgt.x + rnd(-25, 25),
              jy = tgt.y + rnd(-25, 25);
            if (!inRoad(jx, jy) && !water(jx, jy)) {
              tgt.x = jx;
              tgt.y = jy;
            }
          }
        }
      } else if (Math.hypot(k.x - k.wx, k.y - k.wy) < 12) coyoteWaypoint(k);
    }
    if (!k.gone) {
      const d = Math.hypot(tx - k.x, ty_ - k.y) || 1;
      const [nx, ny] = moveAround(
        k.x,
        k.y,
        k.x + ((tx - k.x) / d) * Math.min(sp, d),
        k.y + ((ty_ - k.y) / d) * Math.min(sp, d),
        k,
      );
      k.x = nx;
      k.y = ny;
      k.h = Math.atan2(ty_ - k.y, tx - k.x);
    }
  }
  S.coys = S.coys.filter(k => !k.gone);
  // bowl raiders and foxes come out at dusk from the woods (raccoons also from the scraps) and go home before dawn;
  // their numbers rise when they eat well and fall when they don't, like the coyotes'
  if (S.tick % (7 * DAY) === 0 && S.tick)
    for (let ti = 0; ti < tileCount; ti++) {
      const w = S.wweek[ti],
        fr = w.nights ? w.fed / w.nights : 0;
      for (const k of [0, 1, 2]) {
        if (!(WILD_START_COUNTS[LY[ti].kind] || WILD_START_COUNTS.farm)[k]) continue;
        if (fr > 0.6 && SR() < 0.5) S.wpop[ti][k] = Math.min(k === 0 ? 4 : 3, S.wpop[ti][k] + 1);
        else if (fr < 0.3 && S.wpop[ti][k] > 0) S.wpop[ti][k]--;
        else if (!S.wpop[ti][k] && SR() < 0.25) S.wpop[ti][k] = 1;
      }
      // a caretaker whose bowls get raided a lot starts taking them in at dusk
      const cr = S.carers && S.carers[ti];
      if (cr && !cr.pickup && w.raids >= 8 && P.care) {
        cr.pickup = true;
        caretakerLog(cr, 'Started taking the bowls in at dusk because of night raiders');
      }
      S.wweek[ti] = { nights: 0, fed: 0, raids: 0 };
    }
  if (isNight && !S.wildOut && dayShare < nightStart() + 0.02) {
    S.wildOut = true;
    for (let ti = 0; ti < tileCount; ti++) {
      if (S.carers && S.carers[ti] && S.carers[ti].pickup)
        for (const s of S.act)
          if (s.ti === ti) {
            s.stash = (s.stash || 0) + s.stock * 0.8;
            s.stock *= 0.2;
          }
      for (const k of [0, 1, 2, 3]) {
        if ((k < 3 && !P.raid) || (k === 3 && !P.pred)) continue;
        const torp =
            k === 0 || k === 2
              ? Math.min(1, seasonValue(climateProfile().torpor, 0) * (k === 2 ? 1.1 : 1))
              : k === 1
                ? seasonValue(climateProfile().torpor, 0) * 0.5
                : 0,
          pr = k === 3 ? seasonValue(climateProfile().pred, 1) : 1;
        let out = 0;
        for (let i = 0; i < S.wpop[ti][k]; i++)
          if (SR() < (1 - 0.5 * wetNow()) * (1 - torp)) {
            const [x, y] = denSpot(ti, WILD_KINDS[k]);
            spawnWild(WILD_KINDS[k], ti, x, y);
            out++;
            if (k === 0 && seas() === 2) S.wild[S.wild.length - 1].full = -WILD.raccoon.need * 0.4;
          }
        if (k === 3 && pr > 1 && SR() < pr - 1) {
          const [x, y] = denSpot(ti, 'fox');
          spawnWild('fox', ti, x, y);
        }
        if (k < 3) S.wweek[ti].nights += out;
      }
    }
  }
  // bowls taken in for the night go back out in the morning
  if (!isNight && S.wildOut)
    for (const s of S.act)
      if (s.stash) {
        s.stock = Math.min(STOCK_CAP, s.stock + s.stash);
        s.stash = 0;
      }
  if (!isNight) S.wildOut = false;
  // a loose dog now and then in the suburbs and industrial lots, by day
  if (P.pred && !isNight)
    for (let ti = 0; ti < tileCount; ti++) {
      const kd = LY[ti].kind;
      if ((kd === 'suburb' || kd === 'ind') && SR() < 0.3 / DAY) {
        const [ox, oy] = tileOrigin(ti),
          e = Math.floor(rnd(0, 4)),
          x = e === 0 ? ox + 5 : e === 1 ? ox + TW - 5 : ox + rnd(50, 950),
          y = e === 2 ? oy + 5 : e === 3 ? oy + TH - 5 : oy + rnd(50, 600);
        if (!water(x, y) && !inRoad(x, y)) spawnWild('dog', ti, x, y, rnd(300, 700));
      }
    }
  for (const a of S.wild) {
    const A = WILD[a.kind];
    a.age++;
    let tx = a.wx,
      ty_ = a.wy,
      sp = A.sp;
    const raider = a.kind === 'raccoon' || a.kind === 'opossum' || a.kind === 'skunk';
    if ((raider && !P.raid) || (!raider && !P.pred)) {
      a.gone = 1;
      continue;
    }
    const home = (a.kind !== 'dog' && !isNight) || a.age > a.life;
    if (home && raider && !a.gtg) {
      a.gtg = 1;
      const cv = coverNear(a.x, a.y, 200, a.ti);
      if (cv) {
        a.hx = cv[0];
        a.hy = cv[1];
      }
    }
    if (home) {
      tx = a.hx;
      ty_ = a.hy;
      sp = A.sp * 1.3;
      if (Math.hypot(a.x - a.hx, a.y - a.hy) < 14) {
        a.gone = 1;
        if (raider && a.full >= A.need * 0.6) S.wweek[a.ti].fed++;
        continue;
      }
    } else if (raider) {
      // head for the nearest bowl or scrap point with food left, and eat until full
      const bn = a.full < A.need && bodyNear(a.x, a.y, 220, a.ti);
      if (bn) {
        tx = bn[0].x;
        ty_ = bn[0].y;
        if (bn[1] < 10) {
          const e = Math.min(A.eat, bn[0].food);
          bn[0].food -= e;
          a.full += e;
          a.scav = S.tick;
          sp = 0;
          S.scavR = (S.scavR || 0) + e;
        }
      } else if (a.full < A.need) {
        let best = null,
          bd = 700;
        for (const s of S.act.concat(S.dumps)) {
          if (s.ti !== a.ti || s.stock < 3) continue;
          const d = Math.hypot(s.x - a.x, s.y - a.y);
          if (d < bd) {
            bd = d;
            best = s;
          }
        }
        if (best) {
          tx = best.x + 8;
          ty_ = best.y;
          if (bd < 12) {
            const e = Math.min(A.eat, best.stock);
            best.stock -= e;
            a.full += e;
            S.raided += e;
            best.raid = S.tick;
            best.raidK = a.kind;
            a.ate = S.tick;
            sp = 0;
            if (!a.raided) {
              a.raided = 1;
              S.wweek[a.ti].raids++;
            }
          }
        } else if (Math.hypot(a.x - a.wx, a.y - a.wy) < 12) {
          a.wx = a.ox + rnd(80, 920);
          a.wy = a.oy + rnd(60, 590);
        }
      } else if (Math.hypot(a.x - a.wx, a.y - a.wy) < 12) {
        a.wx = a.ox + rnd(80, 920);
        a.wy = a.oy + rnd(60, 590);
      }
      if (sp > 0 && Math.hypot(tx - a.x, ty_ - a.y) > 150) sp *= 1.5;
      // a cat that won't give way: a raccoon fights (kittens can die), a skunk sprays
      if ((S.tick + a.id) % 6 === 0)
        near(catGrid, a.x, a.y, 11, c => {
          if (c.dead || c.nest) return;
          if (a.kind === 'raccoon') {
            if (c.age < WEAN_A * 1.5 && SR() < 0.25 && !hasPlotArmor(c)) {
              c.dead = 'Killed by a raccoon';
              return false;
            }
            hurt(c, BOUT * 1.5, BOUT);
            logEvent(c, 'raccoon', 'Fought a raccoon at the bowl and came off worse');
            return false;
          }
          if (a.kind === 'skunk' && !(c.sprayed > S.tick)) {
            c.sprayed = S.tick + 1500;
            S.sprayed++;
            c.E -= 5;
            logEvent(
              c,
              'skunk',
              'Got sprayed by a skunk; nobody wants to sleep next to ' +
                (c.fem ? 'her' : 'him') +
                ' for a while',
            );
            return false;
          }
        });
    } else if (a.kind === 'fox' && (a.fedB || 0) >= 10) {
      tx = a.hx;
      ty_ = a.hy;
      a.doing = 'Full; heading home';
      if (Math.hypot(a.x - a.hx, a.y - a.hy) < 14) {
        a.gone = 1;
        continue;
      }
    } else if (a.kind === 'fox' && bodyNear(a.x, a.y, 220, a.ti)) {
      const [b, d] = bodyNear(a.x, a.y, 220, a.ti);
      tx = b.x;
      ty_ = b.y;
      a.doing = b.prey ? 'Eating a kill a cat left' : 'Scavenging a dead cat';
      if (d < 9) {
        const e = Math.min(0.25, b.food);
        b.food -= e;
        a.fedB = (a.fedB || 0) + e;
        sp = 0;
        S.scavF = (S.scavF || 0) + e;
      }
    } else if (a.kind === 'fox') {
      // foxes hunt mice and kittens (an unguarded nest included), and back off from a bold adult cat
      let tgt = null,
        td = 150;
      near(catGrid, a.x, a.y, 150, (c, d2) => {
        if (c.dead || c.age >= WEAN_A * 1.5 || safeSpot(c) || a.scared > S.tick) return;
        if (c.nest && c.nestHid) return;
        {
          let g_ = false;
          near(catGrid, c.x, c.y, c.nest ? 40 : 30, o => {
            if (o.age >= ADULT && !o.dead && !o.sleep) {
              g_ = true;
              return false;
            }
          });
          if (g_) return;
        }
        const d = Math.sqrt(d2);
        if (d < td) {
          td = d;
          tgt = c;
        }
      });
      if (!tgt)
        near(preyGrid, a.x, a.y, 90, (m, d2) => {
          if (m.bird || m.gone || m.hid || (m.rabbit && m.safeUntil > S.tick)) return;
          const d = Math.sqrt(d2);
          if (d < td) {
            td = d;
            tgt = m;
          }
        });
      let bold = null;
      near(catGrid, a.x, a.y, 30, c => {
        if (c.age >= ADULT && !c.sleep && c.tr.esc > 0.5 && !c.dead) {
          bold = c;
          return false;
        }
      });
      a.doing = bold
        ? 'Backing off from a bold cat'
        : tgt
          ? tgt.t != null
            ? 'Stalking a kitten'
            : tgt.rat
              ? 'Hunting a rat'
              : tgt.rabbit
                ? 'Hunting a rabbit'
                : 'Hunting a mouse'
          : 'Prowling for prey';
      if (bold) {
        const d = Math.hypot(a.x - bold.x, a.y - bold.y) || 1;
        tx = a.x + ((a.x - bold.x) / d) * 60;
        ty_ = a.y + ((a.y - bold.y) / d) * 60;
        logEvent(bold, 'foxoff', 'Saw off a fox');
      } else if (tgt) {
        tx = tgt.x;
        ty_ = tgt.y;
        sp = A.sp * 1.1;
        if (td < 7) {
          if (tgt.t != null) {
            if (!hasPlotArmor(tgt) && SR() < 0.5) {
              tgt.dead = 'Taken by a fox';
              if (tgt.mom) logEvent(tgt.mom, 'foxkit', 'Lost a kitten to a fox');
            } else {
              tgt.wound = Math.min(1, (tgt.wound || 0) + 0.4);
              logEvent(tgt, 'foxesc', 'Escaped a fox, bitten');
            }
          } else if (tgt.rabbit) catchRabbit(tgt, tgt.grown ? 0.03 : 0.5, 'fox');
          else {
            tgt.gone = 1;
            S.foxMice = (S.foxMice || 0) + 1;
          }
          a.wx = a.ox + rnd(80, 920);
          a.wy = a.oy + rnd(60, 590);
        }
      } else if (Math.hypot(a.x - a.wx, a.y - a.wy) < 12) {
        a.wx = a.ox + rnd(80, 920);
        a.wy = a.oy + rnd(60, 590);
      }
    } else {
      // dogs: now and then one gives chase to a cat it sees out in the open; the cat runs for a tree, building or cat house
      if (a.leave && !a.chase) {
        tx = a.leave[0];
        ty_ = a.leave[1];
        if (Math.hypot(a.x - tx, a.y - ty_) < 12) {
          a.gone = 1;
          continue;
        }
      } else if (a.chase) {
        const c = a.chase;
        if (
          c.dead ||
          safeSpot(c) ||
          ++a.ct > 160 ||
          Math.hypot(c.x - a.x, c.y - a.y) > 200 ||
          ((S.tick + a.id) % 5 === 0 &&
            wallBetween(a.x, a.y, c.x, c.y) &&
            (S.wallSaves = (S.wallSaves || 0) + 1))
        ) {
          a.chase = null;
        } else {
          tx = c.x;
          ty_ = c.y;
          sp = A.sp;
          if (Math.hypot(c.x - a.x, c.y - a.y) < 8) {
            a.chase = null;
            a.rest = 120;
            if (!hasPlotArmor(c) && SR() < (c.age < WEAN_A * 1.5 ? 0.6 : 0.04))
              c.dead = 'Killed by a dog';
            else {
              hurt(c, BOUT * 2, BOUT);
              logEvent(c, 'dog', 'Caught by a dog and bitten, but got away');
            }
          }
        }
      } else if (a.rest > 0) {
        a.rest--;
        tx = a.x;
        ty_ = a.y;
      } else {
        if (!a.known) a.known = new Map();
        if (a.drive == null) a.drive = 0.3;
        // dogs get used to the cats they see around: a familiar cat is mostly left alone
        if ((S.tick + a.id) % 30 === 0) {
          near(catGrid, a.x, a.y, 120, c => {
            if (!c.dead) a.known.set(c.id, Math.min(1, (a.known.get(c.id) || 0) + 0.02));
          });
          if (a.known.size > 120)
            for (const k of a.known.keys()) {
              a.known.delete(k);
              if (a.known.size <= 80) break;
            }
        }
        if ((S.tick + a.id) % 10 === 0) {
          const pack = S.wild.some(
              o =>
                o !== a && o.kind === 'dog' && Math.abs(o.x - a.x) < 80 && Math.abs(o.y - a.y) < 80,
            ),
            guard = a.food && a.rest > 0;
          near(catGrid, a.x, a.y, 110, (c, d2) => {
            if (
              c.dead ||
              c.nest ||
              safeSpot(c) ||
              crossesWater(a.x, a.y, c.x, c.y) ||
              wallBetween(a.x, a.y, c.x, c.y) ||
              (a.scared > S.tick && c.age < WEAN_A * 1.5)
            )
              return;
            const d = Math.sqrt(d2),
              run = c.fl || c.v > c.tr.spd * 1.2,
              trig = run ? 1 : c.sleep ? 0.03 : c.moving ? (d < 50 ? 0.5 : 0.12) : 0.05;
            let p = a.drive * trig * (1 - 0.85 * (a.known.get(c.id) || 0)) * (pack ? 1.4 : 1);
            if (guard && d < 40) p = Math.max(p, 0.25 + 0.6 * a.drive);
            if (SR() < p * 0.6) {
              a.chase = c;
              a.ct = 0;
              a.rest = 0;
              (c.dogFear || (c.dogFear = new Map())).set(a.id, S.tick + 10 * DAY);
              logEvent(c, 'dogchase', 'Chased by a dog');
              return false;
            }
          });
        }
        if (Math.hypot(a.x - a.wx, a.y - a.wy) < 12) {
          if (a.goFood) {
            a.food = a.goFood;
            a.goFood = null;
            a.rest = Math.round(rnd(60, 200));
          } else {
            a.food = null;
            const f = P.scraps && S.dumps.find(q => q.ti === a.ti && q.stock > 3);
            if (f && SR() < 0.25) {
              a.goFood = f;
              a.wx = f.x + rnd(-10, 10);
              a.wy = f.y + rnd(-10, 10);
            } else {
              a.wx = clamp(a.x + rnd(-300, 300), a.ox + 30, a.ox + TW - 30);
              a.wy = clamp(a.y + rnd(-250, 250), a.oy + 30, a.oy + TH - 30);
              if (SR() < 0.3) a.rest = Math.round(rnd(60, 240));
            }
          }
        }
      }
    }
    unstick(a, tx, ty_, 300);
    const d = Math.hypot(tx - a.x, ty_ - a.y) || 1;
    if (d > 1 && sp > 0) {
      const [nx, ny] = moveAround(
        a.x,
        a.y,
        a.x + ((tx - a.x) / d) * Math.min(sp, d),
        a.y + ((ty_ - a.y) / d) * Math.min(sp, d),
        a,
      );
      a.x = clamp(nx, 4, W - 4);
      a.y = clamp(ny, 4, H - 4);
      a.h = Math.atan2(ty_ - a.y, tx - a.x);
    }
  }
  S.wild = S.wild.filter(a => !a.gone);
  // old-city street dogs range over many blocks: each day some move on, now and then the city collects one, and others wander in;
  // the usual number for a patch drifts week to week around one or two
  if (S.dogT && S.tick % DAY === 450) {
    const wk = S.tick % (7 * DAY) === 450;
    for (let ti = 0; ti < tileCount; ti++) {
      if (LY[ti].kind !== 'city') continue;
      if (wk) S.dogT[ti] = clamp(0.7 * S.dogT[ti] + 0.3 * 1.3 + rnd(-0.6, 0.6), 0, 3);
      const [ox, oy] = tileOrigin(ti),
        here = S.wild.filter(a => a.kind === 'dog' && a.res && a.ti === ti && !a.leave);
      for (const a of here) {
        if (SR() < 0.008) {
          a.gone = 1;
          S.dogRound = (S.dogRound || 0) + 1;
          continue;
        }
        if (SR() < 0.1 + (here.length > S.dogT[ti] + 0.5 ? 0.15 : 0)) {
          const e = [
            [4, a.y, a.x],
            [W - 4, a.y, W - a.x],
            [a.x, 4, a.y],
            [a.x, H - 4, H - a.y],
          ].sort((p, q) => p[2] - q[2])[0];
          a.leave = [e[0], e[1]];
          a.rest = 0;
          S.dogsLeft = (S.dogsLeft || 0) + 1;
        }
      }
      if (here.length < S.dogT[ti] && SR() < 0.5) {
        const side = Math.floor(rnd(0, 4)),
          x = side === 0 ? ox + 6 : side === 1 ? ox + TW - 6 : ox + rnd(60, TW - 60),
          y = side === 2 ? oy + 6 : side === 3 ? oy + TH - 6 : oy + rnd(60, TH - 60);
        if (!water(x, y)) {
          spawnWild('dog', ti, x, y);
          S.wild[S.wild.length - 1].res = 1;
          S.dogsIn = (S.dogsIn || 0) + 1;
        }
      }
    }
  }
  // hawks by day, owls by night: they take kittens caught out in the open, away from trees, hedges, buildings and woods
  if (P.pred)
    for (let ti = 0; ti < tileCount; ti++)
      if (
        SR() <
        (isNight ? 1 / (7 * DAY) : 1 / (5 * DAY)) *
          seasonValue(climateProfile().pred, 1) *
          (LY[ti].kind === 'city' ? 0.4 : 1)
      ) {
        const [ox, oy] = tileOrigin(ti);
        const open = S.cats.filter(
          c =>
            !c.dead &&
            c.age < WEAN_A * 1.5 &&
            !c.sleep &&
            tileOf(c.x, c.y) === ti &&
            !c.inH &&
            !safeSpot(c) &&
            !c._sh &&
            !c._tr &&
            !(inWoods(c.x, c.y) && SR() < woodsCover()),
        );
        if (open.length) {
          const v = open[Math.floor(rnd(0, open.length))];
          S.swoops.push({ x: v.x, y: v.y, t: S.tick, owl: isNight });
          if (SR() < 0.55 && !hasPlotArmor(v)) {
            v.dead = 'Taken by a hawk or owl';
            if (v.mom)
              logEvent(v.mom, 'raptor', 'Lost a kitten to ' + (isNight ? 'an owl' : 'a hawk'));
          } else logEvent(v, 'raptor', 'Dodged a swooping ' + (isNight ? 'owl' : 'hawk'));
        }
      }
  // owls by night and hawks by day mostly hunt mice and young rats in the open (a barn owl takes several a night); hawks also take the odd bird
  if (P.pred)
    for (let ti = 0; ti < tileCount; ti++)
      if (
        SR() <
        (isNight ? 1 / 60 : 1 / 180) *
          seasonValue(climateProfile().pred, 1) *
          (LY[ti].kind === 'city' ? 0.3 : 1)
      ) {
        const pool = [];
        for (const m of S.prey) {
          if (
            m.gone ||
            m.hid ||
            m.nest ||
            (m.rat && m.big) ||
            (m.rabbit && m.grown) ||
            (m.bird && isNight) ||
            tileOf(m.x, m.y) !== ti
          )
            continue;
          if (
            !m.bird &&
            (m.hedge ||
              (inWoods(m.x, m.y) && SR() < woodsCover()) ||
              inPile(m.x, m.y) ||
              ((S.snow || 0) > 0.2 && SR() < S.snow))
          )
            continue;
          if (m.bird && SR() < 0.7) continue;
          pool.push(m);
        }
        if (pool.length) {
          const m = pool[Math.floor(rnd(0, pool.length))];
          m.gone = 1;
          S.swoops.push({ x: m.x, y: m.y, t: S.tick, owl: isNight });
          if (m.rabbit) loseRabbit(m, 'raptor');
          else if (m.bird) S.raptorBirds = (S.raptorBirds || 0) + 1;
          else S.raptorMice = (S.raptorMice || 0) + 1;
        }
      }
  if (S.swoops.length) S.swoops = S.swoops.filter(w => S.tick - w.t < 45);
  // TNR and newcomers (sources for the rates: docs/SOURCES.md, area 5)
  // ---------- trapping: the TNR program and animal control set real traps by the bowls; hungry cats walk in ----------
  const tph = S.tick % DAY;
  if (tph === Math.floor(DAY * 0.1)) {
    const ad = S.cats.filter(c => c.age >= ADULT);
    S.cov = ad.length ? ad.filter(c => c.neut).length / ad.length : 0;
    const setTrap = (ti, kind, anc) => {
      const st = S.act.filter(x => x.ti === ti);
      if (!st.length && !anc) return;
      const s0 = anc || st[Math.floor(rnd(0, st.length))];
      for (let i = 0; i < 10; i++) {
        const a = rnd(0, 6.28),
          r = rnd(25, 45),
          x = s0.x + Math.cos(a) * r,
          y = s0.y + Math.sin(a) * r;
        if (!water(x, y) && !inRoad(x, y) && !crossesWater(s0.x, s0.y, x, y)) {
          S.traps.push({
            x,
            y,
            ti,
            kind,
            pol: ANIMAL_CONTROL_POLICY[LY[ti].kind] || 'std',
            until: S.tick + Math.floor(DAY * 0.7),
            id: S.nid++,
          });
          if (kind === 'tnr') S.trapsSet++;
          return;
        }
      }
    };
    if (P.tnrMode !== 'Off') {
      const per =
        P.tnrMode === 'Campaign' && S.cov < P.tgt
          ? 3
          : P.tnrMode === 'Campaign'
            ? (P.tnr * 0.3) / 7
            : P.tnr / 7;
      for (let ti = 0; ti < tileCount; ti++) {
        let n = Math.floor(per) + (SR() < per % 1 ? 1 : 0);
        while (n--) setTrap(ti, 'tnr');
      }
    }
    if (S.tnrPush)
      for (let ti = 0; ti < tileCount; ti++)
        if (S.tnrPush[ti] > 0) {
          const n = Math.min(2, S.tnrPush[ti]);
          S.tnrPush[ti] -= n;
          for (let i = 0; i < n; i++) setTrap(ti, 'tnr');
        }
    for (const d of S.acDue) {
      const ti = d.ti ?? d;
      for (let i = 0; i < 5; i++) setTrap(ti, 'ac', i < 3 && d.x != null ? d : null);
      S.acVisits++;
      const cr = S.carers && S.carers[ti];
      if (cr) caretakerLog(cr, 'Animal control came and set traps');
    }
    S.acDue = [];
  }
  // neighbors: annoyance builds from what they see, hear and smell near their house, fades over a few days, and past their tolerance they complain
  if (P.ac && S.nbrs && S.tick % 300 === 0) {
    const isNight = night(),
      f = Math.exp(-300 / (4 * DAY)),
      dayCheck = S.tick % DAY === 300;
    for (const n of S.nbrs) {
      const R = NEIGHBOR_RANGE[LY[n.ti].kind];
      for (const k in n.c) n.c[k] *= f;
      near(catGrid, n.x, n.y, R, c => {
        if (c.dead || c.held) return;
        if (c.age >= ADULT) n.c.mess += isTom(c) ? 0.4 : 0.12;
        if (c.nest) n.c.mess += 0.6;
        if (isNight && c.estrus > 0) n.c.noise += 2.5;
      });
      for (const a of S.wild)
        if (
          a.ti === n.ti &&
          (a.kind === 'raccoon' || a.kind === 'opossum' || a.kind === 'skunk') &&
          Math.hypot(a.x - n.x, a.y - n.y) < R
        )
          n.c.mess += 0.8;
      if (dayCheck) {
        let k = 0;
        for (const c of S.cats)
          if (c.age >= ADULT && c.hx != null && Math.hypot(c.hx - n.x, c.hy - n.y) < R * 1.6) k++;
        n.c.crowd += clamp(k / (6 * n.tol) - 1, 0, 2) * 4;
      }
      if (!isNight && annoyanceTotal(n) > complaintThreshold(n) && dayNumber() - n.lastC >= 5)
        neighborComplains(n);
    }
    if (S.bodies && S.carers && !isNight)
      for (const cr of S.carers)
        if (cr.clean >= dayNumber() && !cr.vacant)
          for (const b of S.bodies)
            if (!b.gone && b.ti === cr.ti && SR() < 0.3) {
              b.gone = 1;
              S.bodyBuried = (S.bodyBuried || 0) + 1;
            }
  }
  // the traps are checked in the evening
  for (const t of S.traps) {
    if (S.tick < t.until) continue;
    t.done = 1;
    const c = t.caught;
    if (!c || c.dead) continue;
    c.inTrap = null;
    c.trapShy = true;
    {
      const h = carerOf(c),
        m = h && h.mem && h.mem.get(c.id);
      if (m && m.tr) m.tr *= 0.5;
    }
    if (t.kind === 'ac') {
      if (t.pol === 'remove') {
        c.dead = 'Removed';
        S.acRemoved++;
        S.vac += 0.5;
        continue;
      }
      if (c.neut) {
        S.acReleased++;
        logEvent(c, 'acrel', 'Caught by animal control but released: ear-tipped');
        continue;
      }
      if (t.pol === 'rtf') {
        if (c.age < ADULT) {
          c.dead = 'Adopted';
          S.kitAdopted++;
          S.acKits = (S.acKits || 0) + 1;
          continue;
        }
        if (!(c.felv || c.uri > 0 || c.wound > 0.5 || thinOf(c) > 0.4)) {
          S.acRTF = (S.acRTF || 0) + 1;
          c.neut = true;
          c.vacc = true;
          c.dom *= 0.5;
          c.estrus = 0;
          c.preg = 0;
          c.suitors = null;
          S.neutered[c.t]++;
          S.held.push({ c, until: S.tick + Math.floor(DAY * 0.6), x: t.x, y: t.y });
          c.held = true;
          continue;
        }
      }
      c.dead = 'Removed';
      S.acRemoved++;
      S.vac += 0.5;
      continue;
    }
    S.trapCaught++;
    if (c.neut) {
      logEvent(c, 'retrap', 'Walked into a trap again; let go');
      continue;
    }
    if (litterOf(c).some(k => k.age < WEAN_A)) {
      logEvent(c, 'trapnurse', 'Trapped, but let go unspayed to get back to her kittens');
      continue;
    }
    if (c.age < ADULT && P.kitadopt && (c.tr.tame > 0.45 || c.age < WEAN_A * 1.5) && !c.hero) {
      c.dead = 'Adopted';
      S.kitAdopted++;
      continue;
    }
    // held overnight for surgery, then returned where caught
    c.neut = true;
    c.vacc = true;
    c.dom *= 0.5;
    c.estrus = 0;
    c.preg = 0;
    c.suitors = null;
    S.neutered[c.t]++;
    S.held.push({ c, until: S.tick + Math.floor(DAY * 0.6), x: t.x, y: t.y });
    c.held = true;
  }
  if (S.traps.length) S.traps = S.traps.filter(t => !t.done);
  if (S.held.length) {
    S.cats = S.cats.filter(c => !c.held);
    for (const h of S.held)
      if (S.tick >= h.until) {
        const c = h.c;
        c.held = false;
        c.x = h.x;
        c.y = h.y;
        c.tgt = null;
        c.dec = 0;
        c.E = Math.max(c.E, 50);
        c.sleep = false;
        S.cats.push(c);
        h.done = 1;
        if (h.why === 'vet') logEvent(c, 'vetback', 'Back from the vet, mended');
        else
          logEvent(
            c,
            'tnr',
            (h.why === 'hand' ? 'Neutered' : 'Trapped, neutered') +
              ', vaccinated, ear-tipped and returned',
          );
      }
    S.held = S.held.filter(h => !h.done);
  }
  S.vac *= 0.99985;
  // abandoned pets: dropped off by the roadside, tame, road-naive and poor hunters; sometimes a whole box of kittens
  if (P.dump > 0 && SR() < (P.dump * tileCount) / (P.slen * DAY)) {
    const ti = Math.floor(rnd(0, tileCount)),
      [ox, oy] = tileOrigin(ti);
    let x, y;
    const rs = ROADS.filter(r =>
      r.pts.some(p => p[0] > ox && p[0] < ox + TW && p[1] > oy && p[1] < oy + TH),
    );
    if (rs.length) {
      const r = rs[Math.floor(rnd(0, rs.length))];
      for (let i = 0; i < 20; i++) {
        const [rx, ry, a] = roadAt(r, rnd(0, r.len));
        if (rx > ox + 20 && rx < ox + TW - 20 && ry > oy + 20 && ry < oy + TH - 20) {
          const sd = SR() < 0.5 ? 1 : -1;
          x = rx - Math.sin(a) * sd * (r.w / 2 + 12);
          y = ry + Math.cos(a) * sd * (r.w / 2 + 12);
          break;
        }
      }
    }
    if (x == null || water(x, y) || inRoad(x, y)) [x, y] = fieldSpot(ti);
    const box = SR() < 0.25,
      n = box ? 2 + Math.floor(rnd(0, 3)) : 1,
      PT = [0.15, 1.2, 1.5, 2, 0.6, 0.3],
      tt = PT.reduce((a, b) => a + b, 0),
      first = null;
    const sibs = [];
    for (let i = 0; i < n; i++) {
      let r = SR() * tt,
        t = 0;
      while (r > PT[t]) {
        r -= PT[t];
        t++;
      }
      const k = newCat(t, x + rnd(-6, 6), y + rnd(-6, 6), 70);
      k.age = box
        ? Math.round(rnd(WEAN_A * 0.8, WEAN_A * 1.4))
        : Math.round(rnd(ADULT * 1.2, 6 * YEAR));
      k.tr.tame = Math.max(k.tr.tame, rnd(0.75, 0.95));
      k.sk = box ? rnd(0.05, 0.15) : rnd(0.1, 0.3);
      k.rf = 0;
      if (!box && SR() < 0.5) {
        k.neut = true;
        k.vacc = SR() < 0.6;
      }
      k.pet = true;
      const [hx, hy] = homeSpot(t, ti);
      k.hx = (hx + x) / 2;
      k.hy = (hy + y) / 2;
      if (water(k.hx, k.hy)) {
        k.hx = x;
        k.hy = y;
      }
      for (const o of sibs) {
        k.fr.set(o.id, 0.7);
        o.fr.set(k.id, 0.7);
        k.line = sibs[0].line;
      }
      sibs.push(k);
      S.cats.push(k);
      S.petsIn++;
    }
  }
  if (S.tomDebt >= 1 && SR() < 1 / DAY) {
    S.tomDebt--;
    const pr = PRIOR[P.prior],
      tot = pr.reduce((a, b) => a + b, 0);
    let r = SR() * tot,
      t = 0;
    while (r > pr[t]) {
      r -= pr[t];
      t++;
    }
    const e = Math.floor(rnd(0, 4)),
      x = e === 0 ? 8 : e === 1 ? W - 8 : rnd(20, W - 20),
      y = e === 2 ? 8 : e === 3 ? H - 8 : rnd(20, H - 20);
    if (!water(x, y) && !inRoad(x, y)) {
      const k = newCat(t, x, y, 55, null, null, null, false);
      // these stand for toms leaving home elsewhere, so they are as old as the ones that leave here
      k.age = Math.round(rnd(1, 2) * YEAR);
      const [hx, hy] = homeSpot(t, tileOf(x, y));
      k.hx = hx;
      k.hy = hy;
      S.cats.push(k);
      S.arrived[t]++;
      S.tomsIn = (S.tomsIn || 0) + 1;
    } else S.tomDebt++;
  }
  if ((P.imm > 0 || S.vac > 0.05) && SR() < (P.imm * tileCount + S.vac) / (7 * DAY)) {
    const pr = PRIOR[P.prior],
      tot = pr.reduce((a, b) => a + b, 0);
    let r = SR() * tot,
      t = 0;
    while (r > pr[t]) {
      r -= pr[t];
      t++;
    }
    const ti = Math.floor(rnd(0, tileCount)),
      [ox, oy] = tileOrigin(ti),
      L = LY[ti];
    let x, y;
    if (SR() < 0.35) {
      x = ox + L.den[0];
      y = oy + L.den[1];
    } else {
      const e = Math.floor(rnd(0, 4));
      x = e === 0 ? 8 : e === 1 ? W - 8 : rnd(20, W - 20);
      y = e === 2 ? 8 : e === 3 ? H - 8 : rnd(20, H - 20);
      if (water(x, y) || inRoad(x, y)) {
        x = ox + L.den[0];
        y = oy + L.den[1];
      }
    }
    const k = newCat(t, x, y, 45, null, null, null, SR() < 0.3);
    k.age = Math.round(rnd(ADULT, 3 * YEAR));
    const [hx, hy] = homeSpot(t, tileOf(x, y));
    k.hx = hx;
    k.hy = hy;
    S.cats.push(k);
    S.arrived[t]++;
  }
  if (S.tick % 120 === 0) {
    S.crowd = S.crowd || new Array(tileCount).fill(0);
    const sum = new Array(tileCount).fill(0),
      n = new Array(tileCount).fill(0);
    for (const c of S.cats)
      if (c.age >= ADULT && !c.nest) {
        const t = tileOf(c.x, c.y);
        sum[t] += c.E;
        n[t]++;
      }
    for (let t = 0; t < tileCount; t++)
      if (n[t]) S.crowd[t] = S.crowd[t] * 0.96 + 0.04 * clamp((70 - sum[t] / n[t]) / 30, 0, 1);
  }
  if (S.left && S.left.length && S.tick % 150 === 0) {
    const hot = seasonValue([0.9, 1.6, 1, 0.6], 1);
    S.left = S.left.filter(b => {
      if (b.food <= 0) {
        S.leftEaten = (S.leftEaten || 0) + 1;
        return false;
      }
      return S.tick - b.t < DAY / hot;
    });
  }
  if (S.bodies && S.bodies.length) {
    const hot = seasonValue([0.9, 1.6, 1, 0.6], 1);
    for (const b of S.bodies) {
      if (b.gone) continue;
      b.fresh = S.tick - b.t < DAY;
      if (S.tick - b.t > (3 * DAY) / hot || b.food <= 0) {
        b.gone = 1;
        if (b.food <= 0) S.bodyEaten = (S.bodyEaten || 0) + 1;
        else S.bodyRot = (S.bodyRot || 0) + 1;
      }
    }
    if (S.tick % (DAY / 4) === 0) {
      const P_ = {
        road: { city: 0.9, suburb: 0.7, ind: 0.5, farm: 0.3 },
        yard: { city: 0.5, suburb: 0.4, ind: 0.2, farm: 0.1 },
        cover: { city: 0.03, suburb: 0.03, ind: 0.03, farm: 0.03 },
      };
      for (const b of S.bodies)
        if (!b.gone && SR() < 1 - Math.pow(1 - (P_[b.spot][LY[b.ti].kind] || 0.1), 0.25)) {
          b.gone = 1;
          S.bodyColl = (S.bodyColl || 0) + 1;
        }
    }
    S.bodies = S.bodies.filter(b => !b.gone);
  }
  if (S.tick % DAY === 1) {
    // heatwaves come in summer and last a few days; birdbaths dry out in them and refill with rain; town drips run most days
    if (S.hw > 0) S.hw--;
    else if (P.heat && P.seasons && seas() === 1 && SR() < 0.12) {
      S.hw = Math.round(rnd(2, 5));
      S.heatwaves = (S.heatwaves || 0) + 1;
    }
    for (const d of S.drips || [])
      d.water =
        d.kind === 'trough'
          ? 1
          : d.kind === 'birdbath' || d.kind === 'saucer'
            ? S.wet > 0.2 || S.soak > 0.4
              ? 1
              : S.hw > 0
                ? Math.max(0, d.water - 0.5)
                : d.water
            : d.kind === 'acdrip'
              ? SR() < (S.hw > 0 || seas() === 1 ? 0.95 : seas() === 2 || seas() === 0 ? 0.5 : 0.1)
                ? 1
                : 0
              : d.kind === 'petbowl'
                ? SR() < 0.85
                  ? 1
                  : d.water
                : d.kind === 'sprinkler'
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
      const n = new Array(tileCount).fill(0);
      for (const m of S.prey) if (m.rat && !m.gone) n[tileOf(m.x, m.y)]++;
      for (let ti = 0; ti < tileCount; ti++) {
        const k = RAT_CAPACITY[LY[ti].kind] || 0;
        if (!k) continue;
        const hs = S.ratHome[ti];
        for (
          let b =
            0.4 * n[ti] * (1 - n[ti] / k) * seasonValue(climateProfile().rats, 1) +
            (n[ti] < 0.3 * k && SR() < 0.3 ? 2 : 0);
          b > 0;
          b--
        )
          if (SR() < Math.min(1, b)) {
            const h = hs[Math.floor(rnd(0, hs.length))];
            if (spawnRat(h[0] + rnd(-8, 8), h[1] + rnd(-8, 8), n[ti] < 0.3 * k && SR() < 0.5))
              S.ratsBorn = (S.ratsBorn || 0) + 1;
          }
      }
    }
  }
  if (P.heat && S.tick % 10 === 0) {
    const ev_ = (10 * (1 + 2 * heatNow())) / (2.5 * DAY);
    for (const s of S.act) s.water = Math.max(0, (s.water ?? 1) - ev_);
  }
  // people: one caretaker per patch, adopters at random
  const pr = PREF[P.pref];
  if (P.care)
    for (const cr of S.carers) {
      const day = dayNumber();
      if (cr.today !== day && dayShare < 0.03) {
        cr.today = day;
        cr.went = false;
        cr.went2 = false;
        cr.todayStart = clamp(cr.start + (SR() - 0.5) * (1 - cr.punct) * 0.12, 0.02, 0.3);
        for (const [id, m] of cr.mem) {
          if (m.lastDay < day - 1) m.aff *= 0.97;
        }
        // experiment setting: every caretaker quits in a given year and nobody takes over
        if (P.crQuit && !cr.vacant && S.tick >= P.crQuit * YEAR) {
          vacateHouse(cr, 'Stopped feeding, and nobody took over');
          cr.noRepl = true;
          S.crStopped = (S.crStopped || 0) + 1;
        }
        if (P.life || cr.vacant) caretakerLifeDay(cr);
      }
      // a stand-in friend during an absence, or a neighbor during a vacancy, fills the bowls once around midday
      if (
        dayShare >= 0.4 &&
        dayShare < 0.43 &&
        cr.fill2 !== day &&
        ((cr.away >= day && cr.sub && !cr.vacant) || (cr.vacant && cr.nbFeed))
      ) {
        cr.fill2 = day;
        const f = cr.vacant ? 0.6 : 0.85;
        for (const s of S.act)
          if (s.ti === cr.ti && s.q < P.st) {
            s.stock = Math.min(STOCK_CAP, s.stock + ((f * 7 * P.food * P.share) / P.st) * DAY);
            s.water = 1;
          }
        S.helpFeeds = (S.helpFeeds || 0) + 1;
      }
      if (
        P.care &&
        cr.inside &&
        cr.went &&
        !cr.went2 &&
        dayShare >= 0.55 &&
        dayShare < 0.7 &&
        seas() >= 2 &&
        !cr.vacant &&
        !(cr.away >= day)
      ) {
        cr.went2 = true;
        const low = S.act.filter(s => s.ti === cr.ti && s.q < P.st && s.stock < 250);
        if (low.length && SR() < cr.rel) {
          for (const s of low)
            s.stock = Math.min(
              STOCK_CAP * 1.4,
              s.stock +
                ((0.45 * 7 * P.food * P.share) / P.st) *
                  DAY *
                  cr.gen *
                  seasonValue([1, 1, 1.15, 1.4], 1),
            );
          S.extraFeeds = (S.extraFeeds || 0) + 1;
          caretakerLog(cr, 'The bowls were nearly empty, so put out an extra evening feed');
        }
      }
      if (cr.inside && !cr.went && dayShare >= cr.todayStart && dayShare < 0.5) {
        cr.went = true;
        if (cr.vacant || cr.away >= day) {
          for (const s of S.act) if (s.ti === cr.ti) s.skip = day;
        } else if (SR() < cr.rel * (P.crRel ?? 1) - wetNow() * 0.6 * (1 - cr.hardy)) {
          cr.inside = false;
          cr.done = false;
          cr.clk = 0;
          cr.rounds++;
          cr.x = cr.home[0];
          cr.y = cr.home[1];
          cr.age = 0;
          cr.treats = Math.round(25 * cr.gen);
          cr.wait = 0;
          cr.best = null;
          cr.route = [
            ...S.act
              .filter(s => s.ti === cr.ti)
              .map(s => {
                let q = [s.x + 22, s.y - 6];
                if (water(...q) || inRoad(...q)) q = nearestDry(...q);
                return [q[0], q[1], s];
              }),
            [cr.home[0], cr.home[1], null],
          ];
          cr.seenToday = new Set();
          cr.seen2 = new Set();
          S.hum.push(cr);
        } else {
          cr.missed++;
          caretakerLog(cr, 'Skipped the rounds today');
          for (const s of S.act) if (s.ti === cr.ti) s.skip = day;
        }
      }
    }
  if (
    P.adopt &&
    dayShare < 0.5 &&
    S.hum.filter(h => h.kind === 'adopt').length < tileCount &&
    SR() < (P.rate * tileCount) / (7 * DAY * 0.5)
  ) {
    const ti = Math.floor(rnd(0, tileCount)),
      [ox, oy] = tileOrigin(ti),
      [sx, sy] = fieldSpot(ti),
      [wx, wy] = fieldSpot(ti);
    S.hum.push({ kind: 'adopt', ox, oy, sx, sy, x: sx, y: sy, look: 420, wx, wy, age: 0 });
  }
  for (const h of S.hum) {
    let tx,
      ty_,
      sp = h.kind === 'care' ? 2.4 : 1.5;
    if (h.kind === 'adopt' && ++h.age > 2400) {
      h.done = true;
      S.hTimeout = (S.hTimeout || 0) + 1;
      continue;
    }
    if (h.kind === 'care' && ++h.age > ADULT) {
      h.inside = true;
      h.done = true;
      S.cTimeout = (S.cTimeout || 0) + 1;
      continue;
    }
    if (h.kind === 'care') {
      if (h.wait > 0) {
        h.wait--;
        tx = h.x;
        ty_ = h.y;
        if (h.clk % 8 === 4) {
          if (!h.seen2) h.seen2 = new Set();
          near(catGrid, h.x, h.y, 250, c => {
            if (h.seen2.has(c.id) || c.nest) return;
            h.seen2.add(c.id);
            let m = h.mem.get(c.id);
            if (!m) {
              m = { aff: 0, seen: 0, lastDay: 0, t: c.t, tr: 0 };
              h.mem.set(c.id, m);
            }
            trustAdd(c, m, 0.025);
          });
        }
        if (h.clk % 40 === 20) carerHands(h);
        if (++h.clk % 8 === 0) {
          let tot = 0;
          const cand = [];
          near(catGrid, h.x, h.y, 80, c => {
            let m = h.mem.get(c.id);
            if (!m) {
              m = { aff: 0, seen: 0, lastDay: 0, t: c.t, tr: 0 };
              h.mem.set(c.id, m);
            }
            const tm = tameTo(c, h);
            if (!h.seenToday.has(c.id)) {
              h.seenToday.add(c.id);
              m.seen++;
              m.lastDay = dayNumber();
              trustAdd(c, m, 0.07);
              m.aff = Math.min(1, m.aff + 0.04 * tm);
            }
            const w =
              pr[c.t] * h.taste[c.t] * tm * (c.E < 85 ? 1 : 0.3) * Math.pow(1 + 3 * m.aff, h.fav);
            if (w > 0 && h.treats > 0) {
              cand.push([c, w, m]);
              tot += w;
            }
          });
          if (tot > 0) {
            let r = SR() * tot;
            for (const [c, w, m] of cand) {
              r -= w;
              if (r <= 0) {
                gain(c, 8, PALATABILITY.treat);
                h.treats--;
                h.fed++;
                S.treats++;
                logEvent(c, 'treat', 'Hand-fed by ' + h.name, 'treats');
                m.aff = Math.min(1, m.aff + 0.03);
                trustAdd(c, m, 0.04);
                if (m.aff > 0.6 && !m.name) {
                  const used = new Set([...h.mem.values()].map(v => v.name));
                  let ni = (c.id * 7 + h.ti) % CAT_NAMES.length;
                  for (let k = 0; k < CAT_NAMES.length && used.has(CAT_NAMES[ni]); k++)
                    ni = (ni + 1) % CAT_NAMES.length;
                  m.name = CAT_NAMES[ni];
                  c.nick = m.name;
                  h.named++;
                  caretakerLog(
                    h,
                    'Started calling ' +
                      TY[c.t].k.toLowerCase() +
                      ' #' +
                      c.id +
                      ' "' +
                      m.name +
                      '"',
                  );
                  logEvent(
                    c,
                    'named',
                    h.name + ' started calling ' + (c.fem ? 'her' : 'him') + ' "' + m.name + '"',
                  );
                }
                break;
              }
            }
          }
        }
      } else {
        if (S.bodies)
          for (const b of S.bodies)
            if (
              !b.gone &&
              b.spot !== 'cover' &&
              Math.abs(b.x - h.x) < 90 &&
              Math.abs(b.y - h.y) < 90
            ) {
              b.gone = 1;
              S.bodyBuried = (S.bodyBuried || 0) + 1;
              caretakerLog(h, 'Found a dead ' + (b.kit ? 'kitten' : 'cat') + ' and buried it');
            }
        const [wx, wy] = h.route[0];
        tx = wx;
        ty_ = wy;
        const dd = Math.hypot(h.x - wx, h.y - wy);
        if (h.best == null || dd < h.best - 1) {
          h.best = dd;
          h.bt = 0;
        } else h.bt++;
        if (dd < 3 || (dd < 40 && h.bt > 80)) {
          h.best = null;
          const st = h.route[0][2];
          if (st && P.care && st.q < P.st) {
            st.stock = Math.min(
              STOCK_CAP * seasonValue([1, 1, 1.15, 1.4], 1),
              st.stock +
                ((7 * P.food * P.share) / P.st) * DAY * h.gen * seasonValue([1, 1, 1.15, 1.4], 1),
            );
            st.water = 1;
          }
          h.route.shift();
          if (!h.route.length) {
            h.done = true;
            h.inside = true;
            continue;
          }
          h.wait = h.pat;
        }
      }
    } else {
      if (h.leaving) {
        tx = h.sx;
        ty_ = h.sy;
        sp = 1.8;
        if (Math.hypot(h.x - h.sx, h.y - h.sy) < 4) {
          h.done = true;
          continue;
        }
      } else if (h.look > 0) {
        h.look--;
        tx = h.wx;
        ty_ = h.wy;
        sp = 1.1;
        if (Math.hypot(h.x - h.wx, h.y - h.wy) < 5) {
          h.wx = clamp(h.x + rnd(-140, 140), h.ox + 40, h.ox + 960);
          h.wy = clamp(h.y + rnd(-100, 100), h.oy + 40, h.oy + 610);
          if (inRoad(h.wx, h.wy) || water(h.wx, h.wy) || crossesWater(h.x, h.y, h.wx, h.wy)) {
            h.wx = h.x;
            h.wy = h.y;
          }
        }
      } else {
        let tot = 0;
        const cand = [];
        near(catGrid, h.x, h.y, 120, c => {
          if (c.nest) return;
          // a mother with unweaned kittens keeps her distance and is hard to handle; on the rare day she is taken, her kittens go with her
          const nursing = !!c.litter && litterOf(c).some(k => k.age < WEAN_A && !k.dead),
            w = pr[c.t] * tameTo(c, null) ** 2 * (nursing ? 0.05 : 1);
          cand.push([c, w, nursing]);
          tot += w;
        });
        if (tot > 0) {
          let r = SR() * tot;
          for (const [c, w, nursing] of cand) {
            r -= w;
            if (r <= 0) {
              c.dead = 'Adopted';
              h.took = TY[c.t].col;
              if (nursing) {
                for (const k of litterOf(c)) if (k.age < WEAN_A && !k.dead) k.dead = 'Adopted';
                S.momsAdopted = (S.momsAdopted || 0) + 1;
                logEvent(c, 'adopt', 'Taken in by an adopter together with her kittens');
              }
              break;
            }
          }
        }
        h.leaving = true;
        tx = h.x;
        ty_ = h.y;
      }
    }
    if (h.id == null) h.id = S.nid++;
    if (!(h.kind === 'care' && h.wait > 0)) unstick(h, tx, ty_, 200);
    const d = Math.hypot(tx - h.x, ty_ - h.y) || 1;
    const [nx, ny] = moveAround(
      h.x,
      h.y,
      h.x + ((tx - h.x) / d) * Math.min(sp, d),
      h.y + ((ty_ - h.y) / d) * Math.min(sp, d),
      h,
    );
    h.x = nx;
    h.y = ny;
    if (d > 1) h.h = Math.atan2(ty_ - h.y, tx - h.x);
  }
  S.hum = S.hum.filter(h => !h.done);
  // passers-by in the old city: people walking the streets, most of whom stop to give a cat a bite if one comes up to them
  if (P.care && S.cityT.length) {
    for (const ti of S.cityT)
      if (SR() < (isNight ? 1 / 200 : 1 / 18) * (1 - 0.7 * wetNow()) * (seas() === 3 ? 0.7 : 1)) {
        const [ox, oy] = tileOrigin(ti);
        const rs = ROADS.map((r, i) => i).filter(i => ROADS[i].k === 'alley');
        if (!rs.length) break;
        const ri = rs[Math.floor(rnd(0, rs.length))],
          rd = ROADS[ri];
        for (let k = 0; k < 12; k++) {
          const s0 = rnd(0, rd.len),
            [x, y] = roadAt(rd, s0);
          if (x > ox && x < ox + TW && y > oy && y < oy + TH) {
            S.walk.push({
              ri,
              s: s0,
              dir: SR() < 0.5 ? 1 : -1,
              side: SR() < 0.5 ? 1 : -1,
              left: rnd(250, 800),
              food: SR() < 0.9 ? 1 + Math.floor(rnd(0, 3)) : 0,
              wait: 0,
              x,
              y,
              h: 0,
              ti,
            });
            break;
          }
        }
      }
    for (const w of S.walk) {
      const rd = ROADS[w.ri];
      if (w.wait > 0) w.wait--;
      else {
        w.s += w.dir * 1.5;
        w.left -= 1.5;
        if (w.left <= 0 || w.s < 0 || w.s > rd.len) {
          w.gone = 1;
          continue;
        }
      }
      const [x, y, a] = roadAt(rd, w.s),
        o = rd.w / 2 + 5;
      w.x = x - Math.sin(a) * w.side * o;
      w.y = y + Math.cos(a) * w.side * o;
      if (!w.wait) w.h = w.dir > 0 ? a : a + Math.PI;
      if (w.food > 0 && !w.wait && (S.tick + w.ri) % 6 === 0) {
        let best = null,
          bd = 40;
        near(catGrid, w.x, w.y, 40, (c, d2) => {
          const d = Math.sqrt(d2);
          if (d < bd && !c.sleep) {
            bd = d;
            best = c;
          }
        });
        if (best && SR() < 0.6 * (0.3 + 0.7 * best.tr.tame) * (best.E < 90 ? 1 : 0.2)) {
          gain(best, 10, PALATABILITY.treat);
          w.food--;
          w.wait = 45;
          w.h = Math.atan2(best.y - w.y, best.x - w.x);
          S.passFed++;
          logEvent(best, 'pass', 'Given a snack by a passer-by', 'treats');
        }
      }
    }
    S.walk = S.walk.filter(w => !w.gone);
  }
  // cats
  fillAgents();
  for (const c of S.cats) {
    if (c.dead) continue;
    const ty = c.tr;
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
    c.E -=
      (0.05 + (c.moving ? 0.012 * ty.spd : 0)) *
      (hasPlotArmor(c) ? 0.7 : 1) *
      (c.bc < 1 ? 0.75 + 0.25 * c.bc : 1 + 0.5 * (c.bc - 1)) *
      (c.neut ? 0.8 : 1) *
      (c.age < ADULT ? 0.7 : 1) *
      (c.tgt && (c.tgt.k === 'rest' || (c.tgt.k === 'perch' && c.perchOn)) ? 0.75 : 1);
    if (S.wet > 0.25 && !underCover(c)) {
      c.E -= 0.03 * S.wet * (c.age < ADULT ? 1.5 : 1) * (c.sleep && c.pile ? 0.5 : 1);
      c.wetT = (c.wetT || 0) + 1;
      c.wc = Math.min(1, c.wc + 0.01 * S.wet);
    } else if (c.wc > 0) {
      c.E -= 0.012 * c.wc * (c.age < ADULT ? 1.5 : 1);
      c.wc = Math.max(0, c.wc - 0.0015 * (c.sleep && c.pile ? 2 : 1));
    }
    // thirst: drains over a day or two, faster in the heat, on the move and while nursing; rain puddles top it up; milk covers young kittens.
    // Out of water, a cat weakens and dies within a couple of days. Heat itself costs energy for a cat caught out in the sun.
    if (P.heat) {
      const hn = heatNow();
      if (c.hyd == null) c.hyd = 1;
      if (c.age < WEAN_A && c.mom && !c.mom.dead) c.hyd = 1;
      else {
        c.hyd -=
          ((0.6 + 1.6 * hn) * (c.moving ? 1.3 : 1) * (c.sleep ? 0.6 : 1) * (c.litter ? 1.3 : 1)) /
          (1.6 * DAY);
        if (S.wet > 0.3 || S.soak > 0.4) c.hyd = Math.min(1, c.hyd + 0.003);
        if (c.hyd <= 0) {
          c.hyd = 0;
          c.dryT = (c.dryT || 0) + 1;
          c.E -= 0.05;
          if (c.dryT > (hasPlotArmor(c) ? 6 : 2.5) * DAY) {
            c.dead = 'Dehydration';
            continue;
          }
        } else c.dryT = 0;
      }
      if (hn > 0.45 && !c.sleep && !underCover(c))
        c.E -= 0.03 * (hn - 0.45) * (c.age < ADULT ? 1.5 : 1);
    }
    c.para = Math.min(1, c.para + 1 / (2.5 * DAY));
    c.old = c.life ? clamp((c.age / c.life - 0.7) / 0.3, 0, 1) : 0;
    if (c.old > 0) c.dom *= 1 - 0.0006 * c.old;
    // cat flu (rates and sources: docs/SOURCES.md, area 1): one to three weeks of the year ill, energy drain, mostly dangerous to kittens and weak or immune-suppressed cats; then immune for a while
    if (c.uri > 0 && P.dis) {
      c.uri--;
      c.E -= 0.015 * catFluRateScale();
      if (c.uri === 0) {
        c.uriImm = S.tick + Math.round(0.25 * YEAR);
        logEvent(c, 'uriok', 'Got over cat flu');
      }
      if (
        SR() <
        (c.age < ADULT ? 7e-4 : 2e-5) *
          catFluRateScale() *
          (1 + S.wet) *
          (0.5 + c.para) *
          (1 + 2 * thinOf(c)) *
          immunityFactor(c) *
          (1 + 2 * c.old) *
          (hasPlotArmor(c) ? 0.1 : 1)
      ) {
        c.dead = 'Cat flu';
        continue;
      }
    }
    if (c.felv && P.dis && S.tick > c.felvEnd && !hasPlotArmor(c)) {
      c.dead = 'FeLV';
      continue;
    }
    if (P.dis && (S.tick + c.id) % 20 === 0 && (c.uri > 0 || c.felv)) {
      near(catGrid, c.x, c.y, 14, o => {
        if (o !== c && !o.dead) contact(c, o, c.sleep && o.sleep ? 0.5 : 0.2);
      });
      if (c.grO) contact(c, c.grO, 1);
    }
    // wounds heal (faster when groomed and well fed) but can turn into abscesses, which drain energy and occasionally kill
    if (c.wound > 0) {
      c.wound = Math.max(
        0,
        c.wound -
          (c.abscess ? 0.0004 : 0.0012) * (c.gr > 0 ? 1.5 : 1) * (0.5 + 0.5 * Math.min(1, c.bc)),
      );
      if (!c.abscess && SR() < 0.0004 * c.wound * (0.5 + c.para) * (2 - c.bc)) {
        c.abscess = true;
        S.abscesses = (S.abscesses || 0) + 1;
        logEvent(c, 'abscess', 'A bite wound turned into an abscess');
      }
      if (c.abscess) {
        c.E -= 0.015;
        if (SR() < 2.3e-5 * (2 - c.bc) * immunityFactor(c) * (hasPlotArmor(c) ? 0.1 : 1)) {
          c.dead = 'Fight injury';
          continue;
        }
      }
      if (c.wound === 0) c.abscess = false;
    }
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
      if (K > 1 && SR() < 0.6) {
        let ti = tileOf(c.x, c.y),
          t2 = ti;
        for (let i = 0; i < 10 && t2 === ti; i++) t2 = Math.floor(rnd(0, K * K));
        const [hx, hy] = homeSpot(c.t, t2);
        c.hx = hx;
        c.hy = hy;
        S.moved = (S.moved || 0) + 1;
        logEvent(c, 'disperse', 'Left his birth colony for another patch');
      } else {
        const ds = [c.x, W - c.x, c.y, H - c.y],
          e = ds.indexOf(Math.min(...ds));
        c.leaving = true;
        c.leaveX = e === 0 ? 2 : e === 1 ? W - 2 : c.x;
        c.leaveY = e === 2 ? 2 : e === 3 ? H - 2 : c.y;
        c.tgt = null;
        c.dec = 0;
      }
    }
    // an unrelated tom that comes across an unguarded nest may kill the kittens
    if (isTom(c) && (S.tick + c.id) % 20 === 0 && !(c.avoidT > S.tick))
      near(catGrid, c.x, c.y, 18, k => {
        if (
          !k.nest ||
          k.dead ||
          k.dadId === c.id ||
          sameLine(k, c) ||
          (k.mates && k.mates.has(c.id)) ||
          (k.mom && friend(c, k.mom) > 0.1)
        )
          return;
        let guard = false;
        near(catGrid, k.x, k.y, 45, o => {
          if (o.fem && o.age > ADULT && !o.dead && (o === k.mom || sameLine(o, k))) {
            guard = true;
            return false;
          }
        });
        if (!guard && SR() < 0.0015) {
          k.dead = 'Killed by a tom';
          logEvent(c, 'infant', 'Killed a litter of kittens in an unguarded nest');
          if (k.mom) logEvent(k.mom, 'lostkits', 'Lost kittens to a tom while away from the nest');
        }
      });
    {
      const cd = coldNow();
      if (cd > 0)
        c.E -=
          cd *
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
      continue;
    }
    // a cat that keeps going hungry here may give up and try its luck elsewhere (subordinates emigrate from food-limited colonies)
    c.hungT = c.E < 15 ? (c.hungT || 0) + 1 : Math.max(0, (c.hungT || 0) - 2);
    if (c.pushedOut && (S.tick + c.id) % 60 === 0) {
      const b = c.pushedOut;
      c.pushedOut = null;
      c.moveOffT = S.tick + 2 * DAY;
      if (
        c.hx != null &&
        c.age >= ADULT &&
        !c.hero &&
        !c.leaving &&
        !(c.fem && youngOf(c).length)
      ) {
        c.moveOffT = S.tick + 10 * DAY;
        c.hs *= 0.3;
        const ax = c.hwx ?? b.x,
          ay = c.hwy ?? b.y,
          dx = c.hx - ax,
          dy = c.hy - ay;
        let moved = false;
        // try spots further from the cats doing the harrying, nearer first, keeping some known food within reach (a peripheral range, not a better one)
        for (const r of [130, 200])
          for (const a of [0, 0.6, -0.6, 1.2, -1.2]) {
            if (moved) break;
            const ux = Math.cos(Math.atan2(dy, dx) + a),
              uy = Math.sin(Math.atan2(dy, dx) + a),
              nx = c.hx + ux * r,
              ny = c.hy + uy * r;
            if (
              nx > 15 &&
              ny > 15 &&
              nx < W - 15 &&
              ny < H - 15 &&
              !water(nx, ny) &&
              !inRoad(nx, ny) &&
              tileOf(nx, ny) === tileOf(c.hx, c.hy) &&
              S.act.some(
                s => s.ti === tileOf(nx, ny) && Math.hypot(s.x - nx, s.y - ny) < 450 && c.kn.has(s),
              )
            ) {
              c.hx = nx;
              c.hy = ny;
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
              catName(b) +
              ' and the others and moved to the edge of the colony',
          );
        }
        // nowhere to go: young intact males disperse (less so where cats are dense and ranges packed, e.g. old city), as do young females in poor condition (den competition)
        else if (
          P.gens &&
          c.age < 2 * ADULT &&
          !c.neut &&
          ((!c.fem && SR() < (city ? 0.2 : 0.6)) || (c.fem && c.bc < 0.85 && SR() < 0.25))
        ) {
          const ds = [c.x, W - c.x, c.y, H - c.y],
            e = ds.indexOf(Math.min(...ds));
          c.leaving = true;
          c.emi = 1;
          c.leaveX = e === 0 ? 2 : e === 1 ? W - 2 : c.x;
          c.leaveY = e === 2 ? 2 : e === 3 ? H - 2 : c.y;
          c.tgt = null;
          c.dec = 0;
          S.pushLeft = (S.pushLeft || 0) + 1;
          logEvent(
            c,
            'pushed',
            'Kept losing to ' + catName(b) + ', found nowhere nearby to go, and left',
          );
        }
      }
    }
    if (
      (S.tick + c.id) % DAY === 0 &&
      c.age >= ADULT &&
      c.hx != null &&
      (c.bc < 0.8 || c.hungT > 0.3 * DAY)
    ) {
      let best = null,
        bd = 1e9;
      for (const s of S.act)
        if (s.stock > 100 && c.kn.has(s)) {
          const d = Math.hypot(s.x - c.hx, s.y - c.hy);
          if (d < bd) {
            bd = d;
            best = s;
          }
        }
      if (best && bd > 110) {
        const nx = c.hx + (best.x - c.hx) * 0.3,
          ny = c.hy + (best.y - c.hy) * 0.3;
        if (!water(nx, ny) && !inRoad(nx, ny)) {
          c.hx = nx;
          c.hy = ny;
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
    if (
      P.gens &&
      c.hungT > 0.8 * DAY &&
      c.age >= ADULT &&
      !c.hero &&
      !c.leaving &&
      !(c.fem && S.cats.some(k => k.mom === c && k.age < WEAN_A)) &&
      SR() < (0.5 / DAY) * (c.neut ? 0.5 : 1) * (c.age < 2 * ADULT ? 1.3 : 0.8) &&
      !S.act.some(s => s.ti === tileOf(c.hx, c.hy) && s.stock > 100 && c.kn.has(s))
    ) {
      const ds = [c.x, W - c.x, c.y, H - c.y],
        e = ds.indexOf(Math.min(...ds));
      c.leaving = true;
      c.emi = 1;
      c.leaveX = e === 0 ? 2 : e === 1 ? W - 2 : c.x;
      c.leaveY = e === 2 ? 2 : e === 3 ? H - 2 : c.y;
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
      !(c.fem && S.cats.some(k => k.mom === c && k.age < WEAN_A)) &&
      SR() < (0.12 / DAY) * (c.age < 2 * ADULT ? 1.6 : 0.4) * (c.fem ? 0.5 : 1.5)
    ) {
      const ds = [c.x, W - c.x, c.y, H - c.y],
        e = ds.indexOf(Math.min(...ds));
      c.leaving = true;
      c.emi = 1;
      c.leaveX = e === 0 ? 2 : e === 1 ? W - 2 : c.x;
      c.leaveY = e === 2 ? 2 : e === 3 ? H - 2 : c.y;
      c.tgt = null;
      c.dec = 0;
      logEvent(c, 'disperse', 'Gave up on this patch and left in search of food');
    }
    // eating well rebuilds reserves (which costs energy, so a recovering cat has to eat more)
    if (c.bc > 1) {
      c.bc = Math.max(1, c.bc - (c.bc - 1) / (14 * DAY));
      if (c.E < 70) {
        const x = Math.min(0.03, (c.bc - 1) * BODY_RESERVE);
        c.E += x;
        c.bc -= x / BODY_RESERVE;
      }
    }
    if (c.bc < 1 && c.E > 55) {
      const x = Math.min(0.06, c.E - 55);
      c.E -= x;
      c.bc = Math.min(1, c.bc + (x / (c.age < ADULT ? KITTEN_BODY_RESERVE : BODY_RESERVE)) * 0.8);
      if (c.starving && c.bc > 0.6) {
        c.starving = false;
        S.recovered = (S.recovered || 0) + 1;
        logEvent(c, 'recover', 'Ate enough to recover from starvation');
      }
    }
    if (P.gens && c.age > c.life * (hasPlotArmor(c) ? 1.5 : 1)) {
      c.dead = 'Old age';
      continue;
    }
    if (c.shel == null || (S.tick + c.id) % 600 === 0) c.shel = sheltered(c);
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
        (1 + 3 * thinOf(c))
    ) {
      c.dead = 'Disease';
      continue;
    }
    // in the nest: a kitten can't walk or feed itself; it sleeps curled up until its mother comes back to nurse it
    if (c.inTrap) {
      c.x = c.inTrap.x;
      c.y = c.inTrap.y;
      c.moving = false;
      c.v = 0;
      c.sleep = false;
      continue;
    }
    // a kitten being carried to a new nest goes where its mother goes
    if (c.carriedBy) {
      const m = c.carriedBy;
      if (m.dead || !S.cats.includes(m) || m.carryKit !== c) {
        c.carriedBy = null;
      } else {
        c.x = m.x;
        c.y = m.y;
        c.sleep = true;
        c.moving = false;
        c.v = 0;
        continue;
      }
    }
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
      const yk = youngOf(c);
      if (yk.length) {
        let th = null,
          coy = false;
        let kp = null;
        for (const k of yk) {
          if (Math.hypot(k.x - c.x, k.y - c.y) > 220) continue;
          kp = [k.x, k.y];
          if (k.nest && k.age < NEST_A)
            near(catGrid, k.x, k.y, 50, o => {
              if (
                isTom(o) &&
                !o.dead &&
                o !== c &&
                k.dadId !== o.id &&
                !sameLine(o, k) &&
                !(k.mates && k.mates.has(o.id)) &&
                !(o.avoidT > S.tick)
              ) {
                th = o;
                return false;
              }
            });
          if (!th)
            for (const a of S.wild)
              if (
                a.ti === tileOf(k.x, k.y) &&
                !(a.scared > S.tick) &&
                Math.abs(a.x - k.x) < 100 &&
                Math.abs(a.y - k.y) < 100
              ) {
                const d = Math.hypot(a.x - k.x, a.y - k.y);
                if ((a.kind === 'fox' || a.kind === 'dog' || a.kind === 'raccoon') && d < 60) {
                  th = a;
                  break;
                }
                if (a.kind === 'coyote' && d < 90) coy = true;
              }
          if (th) break;
        }
        if (th && SR() < 0.9 * (1 - 0.4 * c.tr.cau)) {
          c.tgt = { k: 'defend', o: th, x: th.x, y: th.y, kx: kp[0], ky: kp[1], t: 0 };
          c.dec = 20;
          c.sleep = false;
          c.nurseT = 0;
          c.gr = 0;
        }
        if (
          (th || coy) &&
          yk.some(k => k.nest && k.age < NEST_A) &&
          !c.moveNest &&
          S.tick - (c.lastMove || -1e9) > 1.5 * DAY &&
          SR() < 0.25 &&
          (c.lastMove = S.tick)
        )
          c.moveNest = { pending: true, why: th ? 'trouble' : 'a coyote nearby' };
      }
    }
    if (P.gens && c.nest && c.age < NEST_A) {
      if ((S.tick + c.id) % 30 === 0 && (!c.mom || c.mom.dead)) {
        let fo = null,
          fd = 500;
        for (const o of S.cats)
          if (!o.dead && o !== c && o.nestPos && litterOf(o).some(k => k.nest && k.age < NEST_A)) {
            const d = Math.hypot(o.x - c.x, o.y - c.y);
            if (d < fd) {
              fd = d;
              fo = o;
            }
          }
        if (fo) {
          c.mom = fo;
          c.nest = fo.nestPos;
          c.nestHid = (litterOf(fo).find(k => k.nest) || {}).nestHid;
          c.fedT = S.tick;
          fo.litter.push(c);
          S.fostered = (S.fostered || 0) + 1;
          logEvent(fo, 'foster', 'Took in an orphaned kitten');
          logEvent(c, 'foster', 'Orphaned, and taken in by ' + catName(fo));
        }
      }
      if (water(c.nest[0] + c.nOff[0], c.nest[1] + c.nOff[1])) {
        const d = nearestDry(c.nest[0], c.nest[1]);
        for (const k of c.mom ? litterOf(c.mom) : [c]) if (k.nest) k.nest = d;
        if (c.mom) c.mom.nestPos = d;
        c.nest = d;
        c.nOff = [0, 0];
      }
      c.x = c.nest[0] + c.nOff[0];
      c.y = c.nest[1] + c.nOff[1];
      c.sleep = true;
      c.pose = 'curl';
      c.moving = false;
      c.v = 0;
      c.E += 0.025;
      c.sp = 0.5;
      if ((S.tick + c.id) % 10 === 0 && S.hum.some(h => Math.hypot(h.x - c.x, h.y - c.y) < 70))
        c.hc = (c.hc || 0) + 1;
      // a newborn that goes unfed for long can't keep itself warm and fades fast
      if (S.tick - c.fedT > 650) c.E -= 0.08;
      continue;
    }
    if (
      c.age < WEAN_A &&
      (S.tick + c.id) % 10 === 0 &&
      (S.hum.some(h => Math.hypot(h.x - c.x, h.y - c.y) < 70) ||
        (S.walk && S.walk.some(w => Math.hypot(w.x - c.x, w.y - c.y) < 50)))
    )
      c.hc = (c.hc || 0) + 1;
    if (c.age === WEAN_A && c.hc) {
      const b = 0.3 * Math.min(1, c.hc / 40);
      c.tr.tame = clamp(c.tr.tame + b, 0, 1);
      if (b > 0.05) {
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
    if (c.sleep) {
      // asleep: slower metabolism, sleep pressure drains, senses dulled; hunger or a close threat wakes the cat
      c.E += 0.05 * 0.6 * (c.pile ? 1.1 : 1);
      if (c.sd > 0) c.sd = Math.max(0, c.sd - 1 / (0.3 * DAY));
      else c.sp -= 1 / (0.45 * DAY);
      c.moving = false;
      c.v = 0;
      if ((S.tick + c.id) % 60 === 0) {
        c.pile = 0;
        near(catGrid, c.x, c.y, 16, o => {
          if (o !== c && o.sleep) {
            c.pile++;
            if (o.id > c.id) bump(c, o, 0.02);
          }
        });
        if (c.pile > (S.maxPile || 0)) S.maxPile = c.pile;
        if (c.mc && c.pile && SR() < 0.15) view.say(c, 'purr');
      }
      let startle = null;
      const tr = threatRange(c, isNight) * 0.3;
      if (S.coys.length)
        for (const k of nearList(coyoteGrid, c.x, c.y, tr))
          if (k.need > 0) {
            startle = 'a coyote';
            break;
          }
      if (!startle && c.tr.tame < 0.5 && S.hum.length)
        for (const h of nearList(peopleGrid, c.x, c.y, 35)) {
          startle = 'a person';
          break;
        }
      // a pile-mate getting up mostly just makes the others shift and settle again; only a cat that's nearly rested gets up too
      if (!startle && c.pile && c.sp < 0.5 && !(c.sd > 0))
        near(catGrid, c.x, c.y, 16, o => {
          if (o !== c && !o.sleep && o.woke === S.tick - 1) {
            if (SR() < 0.35) startle = 'a pile-mate waking';
            return false;
          }
        });
      if (c.cool > 0) c.cool--;
      if (
        c.sp < 0.12 ||
        c.E < (c.napT ? 15 : 35) ||
        c.hyd < 0.12 ||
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
      } else continue;
    } else {
      c.sp = Math.min(1, c.sp + (1 / (0.33 * DAY)) * (c.age < ADULT ? 1.5 : 1) * (1 + 0.6 * c.old));
      if (c.sp >= 1 && c.age >= WEAN_A) c.sd = Math.min(2, (c.sd || 0) + 1 / DAY);
    }
    if ((S.tick + c.id) % 20 === 0 && c.age >= NEST_A) look(c, isNight);
    if (c.tgt && c.tgt.k === 'prey' && c.tgt.p.gone) c.tgt = null;
    if (c.tgt && c.tgt.k === 'drink') {
      const d = Math.hypot(c.tgt.x - c.x, c.tgt.y - c.y);
      if (c.tgt.bd == null || d < c.tgt.bd - 2) {
        c.tgt.bd = d;
        c.tgt.bt = S.tick;
        c.tgt.ft = 0;
      } else if (S.tick - c.tgt.bt > 150) {
        if (!c.badW) c.badW = new Map();
        const dv = (c.tgt.ft || 0) > 45;
        if (dv) S.divertGU = (S.divertGU || 0) + 1;
        c.badW.set(
          Math.round(c.tgt.x / 8) + ',' + Math.round(c.tgt.y / 8),
          S.tick + (dv ? 60 : DAY),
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
      if (c.tgt.s) c.tgt.s.water = Math.max(0, (c.tgt.s.water || 0) - 0.02);
      S.drinks = (S.drinks || 0) + 1;
      c.tgt = null;
      c.dec = 0;
    }
    if (
      c.tgt &&
      c.tgt.k === 'bed' &&
      Math.hypot(c.tgt.x - c.x, c.tgt.y - c.y) < 6 &&
      !(P.gens && !c.neut && c.E > 85 && c.age > ADULT && c.cool <= 0 && !(c.sd > 0.3))
    ) {
      c.sleep = true;
      c.napT = c.tgt.nap ? S.tick + napLen() : 0;
      if (c.tgt.nap) S.catnaps = (S.catnaps || 0) + 1;
      c.pose = poseFor(c, false);
      c.naps = (c.naps || 0) + 1;
      logEvent(c, 'nap', null, 'naps');
      if (c.tgt.with && c.tgt.with.mc) logEvent(c, 'pile', 'Curled up with ' + catName(c.tgt.with));
      continue;
    }
    if (c.tgt && c.tgt.k === 'bed' && c.tgt.with && !c.tgt.with.sleep) c.tgt = null;
    if (c.pcool > 0) c.pcool--;
    if (
      c.mom &&
      c.age < ADULT &&
      (S.tick + c.id) % 10 === 0 &&
      !c.mom.dead &&
      !c.mom.sleep &&
      Math.hypot(c.mom.x - c.x, c.mom.y - c.y) < 70
    )
      c.sk += 0.006 * (1 - c.sk) * (c.mom.sk > 0.6 ? 1.5 : 1);
    if (c.age >= ADULT && c.mom) c.mom = null;
    if (c.litter && !litterOf(c).some(k => k.age < WEAN_A)) {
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
      c.pcool = 250;
      c.dec = 0;
      if (tired && !c.fl && !inRoad(c.x, c.y) && !water(c.x, c.y)) {
        c.sleep = true;
        c.pose = poseFor(c, true);
        c.naps = (c.naps || 0) + 1;
        S.flops = (S.flops || 0) + 1;
        logEvent(c, 'flop', 'Played until worn out, then flopped down for a nap', 'naps');
        continue;
      }
    }
    // start grooming when there's a reason and a quiet moment: after a meal, on waking, after a scare or lost contest, or wet after rain
    if (
      !c.gr &&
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
        (c.wc > 0.35 && (underCover(c) || S.wet < 0.25) && SR() < 0.02 ? 'dry' : null);
      if (why === 'allo') {
        c.grq = null;
        let pick = null,
          ps = -1;
        near(catGrid, c.x, c.y, 20, o => {
          if (o === c || o.gr || o.nest) return;
          const f = friend(c, o);
          if (f > ps) {
            ps = f;
            pick = o;
          }
        });
        if (pick) {
          const n = Math.round(rnd(40, 90));
          c.gr = n;
          c.grO = pick;
          c.grRole = 'give';
          if (!pick.sleep) {
            pick.gr = n;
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
      !c.nurseT &&
      (S.tick + c.id) % 40 === 0 &&
      c.E > 50 &&
      (isIdle(c) || c.tgt.k === 'bed') &&
      SR() < 0.5
    ) {
      let pick = null,
        ps = 0.2;
      near(catGrid, c.x, c.y, 35, o => {
        if (
          o === c ||
          o.sleep ||
          o.gr ||
          o.nest ||
          o.sprayed > S.tick ||
          c.sprayed > S.tick ||
          (!isIdle(o) && !(o.tgt && (o.tgt.k === 'follow' || o.tgt.k === 'bed')))
        )
          return;
        const f = friend(c, o) + (o.mom === c || c.mom === o ? 0.6 : 0);
        if (f > ps) {
          ps = f;
          pick = o;
        }
      });
      if (pick) {
        const o = pick,
          cGives =
            o.mom === c
              ? true
              : c.mom === o
                ? false
                : SR() < (P.hier ? (c.dom >= o.dom ? 0.7 : 0.3) : 0.5),
          g_ = cGives ? c : o,
          r_ = cGives ? o : c,
          n = Math.round(rnd(40, 90));
        g_.gr = r_.gr = n;
        g_.grO = r_;
        r_.grO = g_;
        g_.grRole = 'give';
        r_.grRole = 'get';
        S.alloGr = (S.alloGr || 0) + 1;
        logEvent(g_, 'groom', 'Groomed ' + catName(r_), 'groomed');
        logEvent(r_, 'groomed', 'Was groomed by ' + catName(g_), 'groomedBy');
      }
    }
    // when a committed trip times out, choose again now: the cat only chooses when c.dec runs out, and 600 is a multiple of its 15-tick cycle, so the time-out never met it (NOTES.md, 2026-12-21)
    const commit =
      (c.tgt && c.tgt.k === 'drink' && c.tgt.urgent && (c.drinkT = (c.drinkT || 0) + 1) < 500) ||
      (c.tgt &&
        c.tgt.k === 'stn' &&
        c.tgt.s &&
        (c.hyd ?? 1) >= 0.3 &&
        Math.hypot(c.tgt.s.x - c.x, c.tgt.s.y - c.y) > 32 &&
        c.E < (c.fem && c.litter && litterOf(c).some(k => k.age < WEAN_A) ? 60 : 40) &&
        c.tgt.s.stock > 3 * BOUT &&
        (S.act.includes(c.tgt.s) || (P.scraps && S.dumps.includes(c.tgt.s))) &&
        !(c.tgt.s.raid && S.tick - c.tgt.s.raid < 12) &&
        (c.commitT = (c.commitT || 0) + 1) < 600);
    if (!commit) {
      if (c.commitT >= 600 || c.drinkT >= 500) c.dec = 0;
      c.commitT = 0;
      c.drinkT = 0;
    }
    if (c.perchOn && !(c.tgt && c.tgt.k === 'perch')) c.perchOn = 0;
    const onTask =
      c.tgt &&
      (((c.tgt.k === 'defend' || c.tgt.k === 'fetch' || c.tgt.k === 'den') &&
        (c.carryKit || !((c.hyd ?? 1) < 0.3 || c.E < 12))) ||
        (c.tgt.k === 'perch' &&
          c.perchT > 0 &&
          (c.tgt.wait ? c.E > 8 : c.E > 35) &&
          (c.hyd ?? 1) > 0.3));
    if ((--c.dec <= 0 || !c.tgt) && !(c.tgt && c.tgt.k === 'play') && !c.gr && !c.nurseT) {
      if ((commit || onTask) && c.tgt) c.dec = 15;
      else {
        choose(c, isNight);
        c.dec = 15;
      }
    }
    if (!c.tgt) c.tgt = { k: 'wander', x: c.x, y: c.y };
    let tx = c.tgt.x,
      tyy = c.tgt.y,
      sp =
        (c.E < 88 ? ty.spd : ty.spd * 0.5) *
        (1 - 0.3 * S.snow) *
        (1 - 0.4 * thinOf(c)) *
        (1 - 0.3 * fatOf(c)) *
        (1 - 0.35 * c.wound) *
        (1 - 0.35 * c.old);
    if (c.gr > 0) {
      const o = c.grO;
      if (o && (o.dead || (!o.sleep && (o.gr <= 0 || o.grO !== c)))) {
        c.gr = 0;
        c.grO = null;
      } else {
        c.gr--;
        tx = c.x;
        tyy = c.y;
        sp = 0;
        if (o) {
          c.head = Math.atan2(o.y - c.y, o.x - c.x);
          if (c.grRole === 'give') {
            o.para = Math.max(0, o.para - 0.009);
            o.wc = Math.max(0, o.wc - 0.006);
            bump(c, o, 0.0012);
          }
        } else {
          c.para = Math.max(0, c.para - 0.006);
          c.wc = Math.max(0, c.wc - 0.01);
        }
        if (!c.gr) c.grO = null;
      }
    } else if (c.nurseT > 0) {
      c.nurseT--;
      tx = c.x;
      tyy = c.y;
      sp = 0;
      // nursing: milk passes from mother to kittens (costing her what they gain), and she grooms them as they feed
      if (c.bc < 0.6 && c.E < 20) c.nurseT = 0;
      else
        near(catGrid, c.x, c.y, 22, k => {
          if (k.dead || !((k.nest && k.age < NEST_A) || (k.mom === c && k.age < WEAN_A))) return;
          const wean = k.age >= NEST_A ? 1 - (0.6 * (k.age - NEST_A)) / (WEAN_A - NEST_A) : 1,
            t = Math.min(0.22 * wean * clamp((c.bc - 0.55) / 0.35, 0.25, 1), 100 - k.E),
            cost = t * (0.33 + 0.67 * Math.min(1, k.age / ADULT));
          k.E += t;
          if (c.E > 15) c.E -= cost;
          else c.bc = Math.max(0.01, c.bc - cost / BODY_RESERVE);
          k.para = Math.max(0, k.para - 0.006);
          k.fedT = S.tick;
          if (k.mom !== c) S.communal = (S.communal || 0) + t;
          if ((S.tick + k.id) % 20 === 0) contact(c, k, 1);
        });
      if (!c.nurseT) {
        c.lastNurse = S.tick;
        c.tgt = null;
        c.dec = 0;
        if (c.sp > 0.6 && c.E > 40) {
          c.sleep = true;
          c.pose = 'curl';
          c.naps = (c.naps || 0) + 1;
        }
      }
    } else if (c.carryKit && c.moveNest && !c.moveNest.pending && c.tgt.k !== 'den') {
      c.tgt = { k: 'den', x: c.moveNest.to[0], y: c.moveNest.to[1] };
    } else if (c.tgt.k === 'perch') {
      if (Math.hypot(tx - c.x, tyy - c.y) < 6) {
        sp = 0;
        tx = c.x;
        tyy = c.y;
        if (!c.perchOn) {
          c.perchOn = 1;
          S.perchUps = (S.perchUps || 0) + 1;
        }
        if (--c.perchT <= 0) {
          c.tgt = null;
          c.dec = 0;
          c.perchOn = 0;
        } else if (c.tgt.wait && (S.tick + c.id) % 10 === 0) {
          const s0 = c.tgt.wait;
          let top = false;
          near(catGrid, s0.x, s0.y, 32, o => {
            if (
              o !== c &&
              !o.dead &&
              ((o.dom > c.dom && o.E < 90 && friend(c, o) < 0.3) || standing(c, o) <= -1)
            ) {
              top = true;
              return false;
            }
          });
          if (!top || !S.act.includes(s0) || s0.stock <= 3 * BOUT) {
            c.perchOn = 0;
            c.tgt =
              S.act.includes(s0) && s0.stock > 3 * BOUT
                ? { k: 'stn', s: s0, x: s0.x + rnd(-12, 12), y: s0.y + rnd(-12, 12) }
                : null;
            c.dec = c.tgt ? 15 : 0;
          }
        }
      }
    } else if (
      c.tgt.k === 'stn' &&
      c.tgt.s &&
      c.tr.esc < 0.5 &&
      c.age >= WEAN_A &&
      (S.tick + c.id) % 10 === 0 &&
      (() => {
        const s0 = c.tgt.s,
          d = Math.hypot(s0.x - c.x, s0.y - c.y);
        if (d < 32 || d > 80) return false;
        let top = false;
        near(catGrid, s0.x, s0.y, 32, o => {
          if (
            o !== c &&
            !o.dead &&
            ((o.dom > c.dom + 0.5 && o.E < 90 && friend(c, o) < 0.3) || standing(c, o) <= -1)
          ) {
            top = true;
            return false;
          }
        });
        return top;
      })()
    ) {
      const s0 = c.tgt.s,
        p = perchNear(s0.x, s0.y, 75);
      if (p) {
        c.tgt = { k: 'perch', x: p.x, y: p.y, wait: s0 };
        c.perchT = 150;
        c.perchOn = 0;
        S.perchWaits = (S.perchWaits || 0) + 1;
      }
    } else if (c.tgt.k === 'defend') {
      const o = c.tgt.o;
      if (
        !o ||
        o.dead ||
        (o.scared > S.tick && o.t == null) ||
        ++c.tgt.t > 80 ||
        Math.hypot(o.x - c.tgt.kx, o.y - c.tgt.ky) > 120
      ) {
        c.tgt = null;
        c.dec = 0;
      } else {
        c.tgt.x = o.x;
        c.tgt.y = o.y;
        if (Math.hypot(o.x - c.x, o.y - c.y) < 12) {
          momConfront(c, o);
          c.tgt = null;
          c.dec = 0;
        }
      }
    } else if (
      (c.tgt.k === 'fetch' || c.tgt.k === 'den') &&
      c.moveNest &&
      (() => {
        const d = Math.hypot(c.tgt.x - c.x, c.tgt.y - c.y);
        if (c.tgt.bd == null || d < c.tgt.bd - 2) {
          c.tgt.bd = d;
          c.tgt.bt = S.tick;
          return false;
        }
        return S.tick - c.tgt.bt > 150;
      })()
    ) {
      finishMove(c);
    } else if (c.tgt.k === 'fetch') {
      const k = c.tgt.o;
      if (!k || k.dead || !c.moveNest || k.carriedBy) {
        c.tgt = null;
        c.dec = 0;
      } else if (Math.hypot(k.x - c.x, k.y - c.y) < 14) {
        k.carriedBy = c;
        c.carryKit = k;
        c.tgt = { k: 'den', x: c.moveNest.to[0], y: c.moveNest.to[1] };
        view.say(c, 'trill');
      }
    } else if (c.tgt.k === 'den') {
      const k = c.carryKit;
      if (Math.hypot(tx - c.x, tyy - c.y) < 14 && c.moveNest) {
        if (k && !k.dead) {
          k.carriedBy = null;
          k.nest = c.moveNest.to;
          k.nOff = [rnd(-5, 5), rnd(-4, 4)];
          k.nestHid = c.moveNest.hid;
        }
        c.carryKit = null;
        c.tgt = null;
        c.dec = 0;
      }
    } else if (c.tgt.k === 'nurse') {
      if (Math.hypot(tx - c.x, tyy - c.y) < 12) {
        c.nurseT = 60;
        S.nursings = (S.nursings || 0) + 1;
        logEvent(c, 'nurse', 'Nursed the kittens', 'nursed');
      }
    } else if (c.tgt.k === 'trap') {
      const t = c.tgt.t;
      if (t.caught || t.done) {
        c.tgt = null;
        c.dec = 0;
      } else if (Math.hypot(t.x - c.x, t.y - c.y) < 6) {
        t.caught = c;
        c.inTrap = t;
        c.tgt = null;
        logEvent(c, 'trapped', 'Walked into a trap');
      }
    } else if (c.tgt.k === 'court' && c.court) {
      tx = c.court.x + Math.cos(c.id) * 16;
      tyy = c.court.y + Math.sin(c.id) * 16;
    } else if (c.tgt.k === 'leave') {
      if (Math.hypot(tx - c.x, tyy - c.y) < 14) {
        c.dead = 'Dispersed';
        continue;
      }
    } else if (c.tgt.k === 'follow' && c.mom && !c.mom.dead) {
      tx = c.mom.x + Math.cos(c.id) * 12;
      tyy = c.mom.y + Math.sin(c.id) * 12;
      sp = Math.min(sp * 1.1, ty.spd * 1.2);
    } else if (c.tgt.k === 'carry') {
      const k = c.carryK;
      if (!k || k.dead || k.age >= WEAN_A || ++c.carryT > 400) {
        gain(c, c.carryV || 0, c.carryP || PALATABILITY.mouse);
        c.carryK = null;
        c.tgt = null;
        c.dec = 0;
      } else {
        tx = k.x;
        tyy = k.y;
        if (Math.hypot(k.x - c.x, k.y - c.y) < 9) {
          gain(k, (c.carryV || 10) * 0.9);
          k.sk += 0.04 * (1 - k.sk);
          S.carried = (S.carried || 0) + 1;
          logEvent(c, 'carry', 'Brought a mouse back for the kittens');
          logEvent(k, 'gift', catName(c) + ' brought back a mouse to practice on');
          c.carryK = null;
          c.tgt = null;
          c.dec = 0;
        }
      }
    }
    if (!c.tgt) c.tgt = { k: 'wander', x: c.x, y: c.y };
    if (c.tgt.k === 'play') {
      c.pl--;
      c.E -= 0.02;
      c.sp = Math.min(1, c.sp + 0.0006);
      c.sk += 0.0015 * (1 - c.sk) * (c.age < ADULT ? 1.5 : 1);
      sp = ty.spd * 1.1;
      const o = c.tgt.o;
      if (o) {
        const d = Math.hypot(o.x - c.x, o.y - c.y) || 1;
        if (c.tgt.chase) {
          tx = o.x;
          tyy = o.y;
          if (d < 9) {
            c.tgt.chase = false;
            o.tgt.chase = true;
            bump(c, o, 0.012);
            S.plays = (S.plays || 0) + 1;
            if (c.mc || o.mc)
              logEvent(c.mc ? c : o, 'play', 'Played chase with ' + catName(c.mc ? o : c), 'plays');
          }
        } else {
          tx = c.x + ((c.x - o.x) / d) * 40 + Math.cos(S.tick * 0.05 + c.id) * 15;
          tyy = c.y + ((c.y - o.y) / d) * 40 + Math.sin(S.tick * 0.05 + c.id) * 15;
          if (water(tx, tyy) || inRoad(tx, tyy)) {
            tx = o.x + ((c.y - o.y) / d) * 30;
            tyy = o.y - ((c.x - o.x) / d) * 30;
          }
        }
      } else if (Math.hypot(tx - c.x, tyy - c.y) < 6) {
        const a = rnd(0, 6.28),
          r = rnd(25, 55),
          nx = c.x + Math.cos(a) * r,
          ny = c.y + Math.sin(a) * r;
        if (!water(nx, ny) && !inRoad(nx, ny) && !crossesWater(c.x, c.y, nx, ny)) {
          c.tgt.x = nx;
          c.tgt.y = ny;
        }
        if (c.mc) logEvent(c, 'play', 'Batted a leaf around', 'plays');
      }
    }
    if (c.tgt.k === 'prey' || c.tgt.k === 'patrol') DG[dangerGridIndex(c.x, c.y)] += 0.004;
    if (c.tgt.k === 'prey') {
      const p = c.tgt.p;
      tx = p.x;
      tyy = p.y;
      const d0 = Math.hypot(p.x - c.x, p.y - c.y);
      if (d0 <= 16 && c.amb == null) c.amb = !p.run;
      if (d0 > 24) c.amb = null;
      if (p.bird && d0 < 80 && d0 > 16) sp = ty.cau < 0.3 ? 1.3 : 0.9;
      else if (ty.cau >= 0.5 && d0 < 38 && d0 > 16 && !p.run) sp = 0.9;
      else if (d0 <= 16 || p.run) sp = ty.spd * RUSH_SPEED;
      if (p.run || d0 < 40) {
        if (++c.chase > 80) {
          p.fear = Math.min(1, (p.fear || 0) + 0.3);
          c.ign = p;
          c.tgt = null;
          c.chase = 0;
          logEvent(c, 'miss', null, 'missed');
          tx = c.x;
          tyy = c.y;
        }
      }
    } else c.chase = 0;
    if (S.hum.length)
      for (const h of nearList(peopleGrid, c.x, c.y, 260)) {
        const d = Math.hypot(c.x - h.x, c.y - h.y) || 1,
          tm = tameTo(c, h);
        if (
          tm < 0.5 &&
          d < (40 + (1 - tm) * 110) * (1 - 0.6 * desperation(c)) * ((c.hyd ?? 1) < 0.3 ? 0.4 : 1)
        ) {
          c.fl = 'hum';
          tx = c.x + ((c.x - h.x) / d) * 60;
          tyy = c.y + ((c.y - h.y) / d) * 60;
          sp = ty.spd * 1.2;
          break;
        }
        if (
          h.kind === 'care' &&
          h.wait > 0 &&
          tm >= 0.5 &&
          c.E < 85 &&
          d < 170 &&
          (c.hyd ?? 1) >= 0.3
        ) {
          c.fl = 'care';
          if (SR() < 0.01) view.say(c, 'meow');
          tx = h.x + Math.cos(c.id) * 14;
          tyy = h.y + Math.sin(c.id) * 14;
          break;
        }
      }
    if (!c.fl && S.walk.length && !c.sleep) {
      const tm = tameTo(c, null);
      for (const w of nearList(walkerGrid, c.x, c.y, 120)) {
        const d = Math.hypot(c.x - w.x, c.y - w.y) || 1;
        if (tm < 0.3 && d < 30) {
          c.fl = 'hum';
          tx = c.x + ((c.x - w.x) / d) * 40;
          tyy = c.y + ((c.y - w.y) / d) * 40;
          break;
        }
        if (tm >= 0.5 && c.E < 75 && w.food > 0 && (c.hyd ?? 1) >= 0.3) {
          c.fl = 'walk';
          tx = w.x + Math.cos(c.id) * 10;
          tyy = w.y + Math.sin(c.id) * 10;
          break;
        }
      }
    }
    if (S.coys.length) {
      const tr = threatRange(c, isNight);
      for (const k of nearList(coyoteGrid, c.x, c.y, tr)) {
        if (k.need <= 0) continue;
        const d = Math.hypot(c.x - k.x, c.y - k.y) || 1;
        if (d < tr) {
          c.fl = 'coy';
          sp = ty.spd * 1.5;
          if (safeSpot(c)) {
            tx = c.x;
            tyy = c.y;
            sp = 0;
            break;
          }
          const rf_ = refuge(c, Math.min(160, d * 1.2));
          if (rf_) {
            tx = rf_[0];
            tyy = rf_[1];
            if (!c.ref) {
              c.ref = 1;
              S.refuges++;
              logEvent(
                c,
                'refuge',
                'Escaped a coyote by ' +
                  (atTree(rf_[0], rf_[1]) ? 'climbing a tree' : 'hiding in a shed'),
              );
            }
          } else {
            tx = c.x + ((c.x - k.x) / d) * 80;
            tyy = c.y + ((c.y - k.y) / d) * 80;
            logEvent(c, 'coy', 'Spotted a coyote and ran');
          }
          break;
        }
      }
    }
    if (!c.fl && S.wild.length && !c.nest)
      for (const a of nearList(wildGrid, c.x, c.y, 200)) {
        const d = Math.hypot(c.x - a.x, c.y - a.y) || 1;
        // a dog chasing the cat sends it running; one just passing gets a wide berth, one lying down resting only a small one, and a badly thirsty cat cuts it finer
        const r =
          a.kind === 'dog'
            ? a.chase === c
              ? 200
              : (a.rest > 0 && !(a.food && Math.hypot(a.x - a.food.x, a.y - a.food.y) < 50)
                  ? 30
                  : c.dogFear && c.dogFear.get(a.id) > S.tick
                    ? 100
                    : 50) * ((c.hyd ?? 1) < 0.2 ? 0.5 : 1)
            : a.kind === 'fox'
              ? c.age < WEAN_A * 1.5
                ? 90
                : 0
              : a.kind === 'raccoon'
                ? WILD.raccoon.r * (1 - 0.5 * desperation(c))
                : a.kind === 'skunk'
                  ? 32
                  : a.kind === 'opossum' && ty.cau > 0.6
                    ? 25
                    : 0;
        if (d < r) {
          c.fl = 'wild';
          sp = ty.spd * (a.kind === 'dog' || a.kind === 'fox' ? 1.5 : 1.1);
          if (a.kind === 'dog' || a.kind === 'fox') {
            if (safeSpot(c)) {
              tx = c.x;
              tyy = c.y;
              sp = 0;
              break;
            }
            const rf_ = refuge(c, Math.min(170, d * 1.3));
            if (rf_) {
              tx = rf_[0];
              tyy = rf_[1];
              if (a.chase === c && !c.ref2) {
                c.ref2 = 1;
                S.refuges++;
                logEvent(
                  c,
                  'refuge',
                  'Escaped a dog by ' +
                    (atTree(rf_[0], rf_[1]) ? 'climbing a tree' : 'ducking into shelter'),
                );
              }
              break;
            }
          }
          tx = c.x + ((c.x - a.x) / d) * 55;
          tyy = c.y + ((c.y - a.y) / d) * 55;
          break;
        }
      }
    if (c.fl !== 'wild') c.ref2 = 0;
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
        const q = c.rt.p[c.rt.i];
        if (!q || crossesWater(c.x, c.y, q[0], q[1])) c.rt = null;
      }
      if (!c.rt && Math.hypot(tx - c.x, tyy - c.y) > 30 && crossesWater(c.x, c.y, tx, tyy)) {
        const r = c.tgt.k === 'prey' || c.tgt.k === 'play' ? null : route(c.x, c.y, tx, tyy);
        if (r && r.pts.length > 1) {
          c.rt = { p: r.pts, i: 0 };
          S.routed = (S.routed || 0) + 1;
        } else if (BRIDGES.length) {
          let best = null,
            bd = 1e9;
          for (const b of BRIDGES) {
            const d = Math.hypot(b[0] - c.x, b[1] - c.y) + Math.hypot(tx - b[0], tyy - b[1]);
            if (d < bd && d < 1600 && !crossesWater(c.x, c.y, b[0], b[1])) {
              bd = d;
              best = b;
            }
          }
          c.via = best;
        }
      }
    }
    if (c.rt && !c.fl) {
      const p = c.rt.p;
      while (c.rt.i < p.length && Math.hypot(p[c.rt.i][0] - c.x, p[c.rt.i][1] - c.y) < 12) c.rt.i++;
      if (c.rt.i >= p.length - 1) c.rt = null;
      else {
        tx = p[c.rt.i][0];
        tyy = p[c.rt.i][1];
      }
    } else if (c.via && !c.fl) {
      if (Math.hypot(c.via[0] - c.x, c.via[1] - c.y) < 10) c.via = null;
      else {
        tx = c.via[0];
        tyy = c.via[1];
      }
    }
    const onR = inRoad(c.x, c.y);
    if (onR && c.fl !== 'coy') {
      sp = Math.max(sp, ty.spd * 1.6);
      if (isNight && !c.froze && S.cars.some(car => Math.hypot(car.x - c.x, car.y - c.y) < 90)) {
        c.froze = SR() < 0.35 ? 12 : -1;
      }
      if (c.froze > 0) {
        c.froze--;
        sp = 0;
        c.fl = 'road';
      }
    } else c.froze = 0;
    if (c.inH && c.tgt && c.tgt.k === 'prey' && sp < 1.5) sp *= 0.85;
    if (c.sd > 0) sp *= 1 - 0.1 * tiredness(c);
    c.v = sp;
    const dx = tx - c.x,
      dy = tyy - c.y,
      d = Math.hypot(dx, dy);
    c.moving = d > 2 && sp > 0;
    if (d > 1 && sp > 0) {
      let nx = c.x + (dx / d) * Math.min(sp, d),
        ny = c.y + (dy / d) * Math.min(sp, d);
      [nx, ny] = moveAround(c.x, c.y, nx, ny, c);
      if (!onR && inRoad(nx, ny)) {
        if (c.looked === null) {
          c.looked = hasPlotArmor(c) || SR() < Math.min(1, 0.45 + 0.55 * ty.cau + c.rf);
          c.wait = 0;
        }
        const det =
          (1 - 0.3 * wetNow()) *
          Math.min(
            600,
            Math.max(sightRange(c, isNight), hearingRange(c) * 4) * (0.6 + 0.4 * (ty.cau + c.rf)),
          );
        if (c.margin == null) c.margin = rnd(0.4, 2.6) * (1 + c.rf);
        const tc = 44 / (ty.spd * 1.6);
        if (
          c.looked &&
          S.cars.some(car => {
            const ex = c.x - car.x,
              ey = c.y - car.y,
              dist = Math.hypot(ex, ey);
            return (
              dist < det &&
              ex * car.hx + ey * car.hy > -30 &&
              Math.abs(-ex * car.hy + ey * car.hx) < 80 &&
              dist / 22 < tc * c.margin + 2
            );
          })
        ) {
          nx = c.x;
          ny = c.y;
          c.moving = false;
          c.fl = 'road';
          if (++c.wait > 240) {
            c.tgt = null;
            c.dec = 0;
            c.wait = 0;
          }
        } else if (nx !== c.x || ny !== c.y) {
          S.cross++;
          c.crossFrom = [c.x, c.y];
        }
        // off the road, clear the curb-wait count: a leftover count kept the unstick rescue (which skips cats waiting at a curb) off for good (NOTES.md, 2026-12-21)
      } else if (!inRoad(nx, ny)) {
        if (c.crossFrom && onR && c.mc && Math.hypot(nx - c.crossFrom[0], ny - c.crossFrom[1]) > 30)
          logEvent(c, 'cross', 'Crossed the road');
        if (!inRoad(nx, ny)) c.crossFrom = null;
        c.looked = null;
        c.margin = null;
        c.wait = 0;
      }
      c.head = Math.atan2(ny - c.y, nx - c.x) || c.head;
      c.x = clamp(nx, 6, W - 6);
      c.y = clamp(ny, 6, H - 6);
    }
    if (inRoad(c.x, c.y))
      for (const car of S.cars) {
        const ex = c.x - car.x,
          ey = c.y - car.y,
          al = Math.abs(ex * car.hx + ey * car.hy),
          pp = Math.abs(-ex * car.hy + ey * car.hx);
        if (
          al < 22 &&
          pp < 12 &&
          SR() < 0.55 + 0.35 * ty.cau + 0.1 * c.rf - 0.3 * fatOf(c) - 0.2 * tiredness(c) &&
          !c.inTrap
        ) {
          const ex_ = c.x - car.x,
            ey_ = c.y - car.y,
            el_ = Math.hypot(ex_, ey_) || 1;
          const jx = c.x + -car.hy * Math.sign(-ex_ * car.hy + ey_ * car.hx || 1) * 18,
            jy = c.y + car.hx * Math.sign(-ex_ * car.hy + ey_ * car.hx || 1) * 18;
          if (!water(jx, jy)) {
            c.x = jx;
            c.y = jy;
          }
          c.nm = S.tick;
          c.rf = Math.min(1, c.rf + 0.2);
          S.near++;
          S.dodged = (S.dodged || 0) + 1;
          logEvent(c, 'dodge', 'Leapt clear of a car at the last moment');
        } else if (al < 22 && pp < 12) {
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
            near(catGrid, c.x, c.y, 160, o => {
              if (o !== c) o.rf = Math.min(1, o.rf + 0.25);
            });
          }
        } else if (al < 70 && pp < 30 && S.tick - c.nm > 60) {
          c.nm = S.tick;
          c.rf = Math.min(1, c.rf + 0.35);
          S.near++;
          logEvent(c, 'nearmiss', 'Nearly hit by a car; warier of the road now');
        }
      }
    // the pounce
    if (c.tgt && c.tgt.k === 'prey' && d < 7) {
      const p = c.tgt.p,
        fresh = p.stam > 30,
        pc = p.hid
          ? 0
          : clamp(
              1 -
                P.dodge -
                (p.bird ? 0.2 : p.rat ? (p.big ? 0.7 : 0.55) : p.rabbit ? 0.15 : 0) +
                (c.amb ? 0.25 : 0) -
                (fresh && !c.amb ? 0.15 : 0) +
                (c.sk - 0.55) * 0.5 -
                0.25 * thinOf(c) -
                0.4 * fatOf(c) -
                0.2 * c.wound -
                0.15 * (c.old || 0) -
                0.15 * tiredness(c) -
                (!p.bird && !p.rat && !p.rabbit ? 0.3 * (S.snow || 0) : 0) -
                (c._wd ? 0.12 * (1 - woodsCover()) : 0),
              0.03,
              0.97,
            ) *
            // a grown rabbit nearly always gets away (a tuning guess; docs/design/rabbits.md)
            (p.rabbit && p.grown ? 0.02 : 1);
      if (p.bird && SR() > pc) {
        p.gone = 1;
        S.birdsGone++;
        c.amb = null;
        c.tgt = null;
        logEvent(c, 'dodge', null, 'missed');
      } else if (!p.bird && SR() > pc) {
        if (p.rat && p.big && SR() < 0.15) {
          c.wound = Math.min(1, (c.wound || 0) + rnd(0.1, 0.3));
          S.ratBites = (S.ratBites || 0) + 1;
          logEvent(c, 'ratbite', 'Bitten by a rat it tried to take');
        }
        p.run = 1;
        p.stam = Math.min(60, p.stam + 20);
        if (!p.bird) p.fear = Math.min(1, (p.fear || 0) + 0.25);
        p.wx = clamp(p.x + rnd(-60, 60), 5, W - 5);
        p.wy = clamp(p.y + rnd(-60, 60), 5, H - 5);
        const ed = Math.hypot(p.x - c.x, p.y - c.y) || 1,
          jx = clamp(p.x + ((p.x - c.x) / ed) * Math.min(18, 2.5 * ed), 5, W - 5),
          jy = clamp(p.y + ((p.y - c.y) / ed) * Math.min(18, 2.5 * ed), 5, H - 5);
        if (!water(jx, jy) && !inRoad(jx, jy)) {
          p.x = jx;
          p.y = jy;
        }
        c.amb = null;
        S.dodges++;
        logEvent(c, 'dodge', null, 'missed');
        c.chase += 25;
        c.sk += 0.015 * (1 - c.sk);
      } else {
        c.amb = null;
        const grp = [c];
        near(catGrid, p.x, p.y, 22, o => {
          if (o !== c && o.tgt && o.tgt.p === p) grp.push(o);
        });
        p.gone = 1;
        c.chase = 0;
        const kind = preyKind(p),
          pv = p.rabbit
            ? rabbitMeal(p)
            : PREY_V * (p.bird ? BIRD_VALUE : p.rat ? (p.big ? BIG_RAT_VALUE : RAT_VALUE) : 1),
          remains = p.rabbit ? rabbitRemains(p) : 0;
        S.kills[kind]++;
        if (p.rabbit) loseRabbit(p, 'cat');
        if (P.heat)
          c.hyd = Math.min(1, (c.hyd ?? 1) + (p.bird ? 0.2 : p.rat ? 0.3 : p.rabbit ? 0.4 : 0.15));
        DG[dangerGridIndex(p.x, p.y)] += 1;
        if (!p.bird)
          c.huntSpot = [
            p.x,
            p.y,
            Math.min(
              3,
              (c.huntSpot && Math.hypot(c.huntSpot[0] - p.x, c.huntSpot[1] - p.y) < 60
                ? c.huntSpot[2]
                : 0) + 1,
            ),
          ];
        if (!p.bird)
          near(preyGrid, p.x, p.y, 50, o => {
            if (!o.bird) o.fear = Math.min(1, (o.fear || 0) + 0.12);
          });
        c.sk += 0.03 * (1 - c.sk);
        let kk = null;
        if (
          grp.length === 1 &&
          !p.bird &&
          SR() < (litterOf(c).some(k => !k.nest && k.age < WEAN_A && k.E < 60) ? 0.85 : 0.5)
        ) {
          let hd = 1e9;
          for (const k of litterOf(c))
            if (!k.nest && k.age < WEAN_A && Math.hypot(k.x - c.x, k.y - c.y) < 350 && k.E < hd) {
              hd = k.E;
              kk = k;
            }
        }
        setEatingPalatability(PALATABILITY[kind]);
        if (kk) {
          c.carryK = kk;
          c.carryV = pv;
          c.carryP = eatingPalatability;
          c.carryT = 0;
          logEvent(c, 'catch', null, 'caught');
        } else if (grp.length === 1) {
          const pre = c.E;
          gain(c, pv);
          const over = Math.max(0, pv - Math.max(0, 100 - pre)),
            left = over * (1 - appetite(c, eatingPalatability)) + remains;
          if (left >= 2) {
            S.left.push({
              x: p.x,
              y: p.y,
              ti: tileOf(p.x, p.y),
              t: S.tick,
              food: left,
              prey: kind,
            });
            S.leftN = (S.leftN || 0) + 1;
            if (pre >= 90)
              logEvent(
                c,
                'leftkill',
                'Caught a ' + kind + ' when already full and left most of it',
              );
          }
        } else if (p.rabbit) {
          // they fight over no more than a bowl's worth and share the rest: a fight costs in proportion to the prize
          resolveContest(grp, Math.min(pv, BOUT));
          for (const g of grp) gain(g, Math.max(0, pv - BOUT) / grp.length);
        } else resolveContest(grp, pv);
        setEatingPalatability(PALATABILITY.kibble);
        S.eaten++;
        for (const g of grp) g.tgt = null;
      }
    }
    if (P.voc && (S.tick + c.id) % 30 === 0) {
      if (c.estrus > 0 && SR() < 0.08) view.say(c, 'yowl');
      else if (c.age < WEAN_A && c.E < 35 && SR() < 0.25) view.say(c, 'mew');
    }
    if (c.cool > 0) c.cool--;
    // heat, pregnancy and litters (rates and sources: docs/SOURCES.md, area 2)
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
    if (c.estrus > 0) {
      c.estrus--;
      // a queen in heat draws the toms nearby; the ones that stay close court her, and rivals fight
      if ((S.tick + c.id) % 15 === 0) {
        near(catGrid, c.x, c.y, 320, o => {
          if (isTom(o) && !o.court && !(o.courtCool > S.tick) && !o.leaving) {
            o.court = c;
            o.dec = 0;
          }
        });
        const close = [];
        near(catGrid, c.x, c.y, 30, o => {
          if (isTom(o) && o.court === c) close.push(o);
        });
        for (const o of close)
          c.suitors.set(o, (c.suitors.get(o) || 0) + 1 + 0.3 * clamp(o.dom, 0, 5));
        if (close.length >= 2 && (S.tick + c.id) % 30 === 0) tomFight(close, c);
      }
      if (c.estrus === 0) {
        c.dads = [...c.suitors].filter(([o]) => !o.dead);
        c.suitors = null;
        if (c.dads.length || SR() < 0.5) {
          c.preg = Math.round(0.17 * YEAR);
          logEvent(c, 'preg', 'Pregnant');
        } else c.cool = 400;
      }
    }
    if (
      c.preg > 0 &&
      --c.preg === 0 &&
      P.gens &&
      !(P.dis && c.felv && SR() < 0.4 && felvLitterLoss(c))
    ) {
      // a litter of 2-4 kittens, born in a nest the mother picks for shelter
      const n = Math.max(
          1,
          Math.round(
            (2 + (SR() < 0.7) + (SR() < 0.45) + (SR() < 0.15)) * (0.7 + 0.3 * fertility(c)),
          ),
        ),
        nest = findNest(c);
      c.E -= 30;
      c.cool = 500;
      S.births += n;
      const t = c.t;
      c.dads = null;
      S.litters = (S.litters || 0) + 1;
      logEvent(c, 'kit', 'Had a litter of ' + n + ' kittens', 'kits');
      if (c.mc) c.mc.st.kits += n - 1;
      c.litter = [];
      c.nestPos = nest;
      c.lastNurse = -1e9;
      const hid =
        inShed(nest[0], nest[1]) || inPile(nest[0], nest[1])
          ? true
          : inHedge(nest[0], nest[1]) || inWoods(nest[0], nest[1])
            ? SR() < 0.7
            : false;
      for (let i = 0; i < n; i++) {
        const dad = pickDadFrom(c),
          fem = SR() < 0.5,
          k = newCat(
            c.t,
            nest[0],
            nest[1],
            60,
            null,
            kidGenes(c, dad),
            kidCoat(c.cg, dad.cg, fem),
            fem,
          );
        k.t = classify(k.tr);
        k.dadName = dad.outside ? 'a tom from outside' : catName(dad);
        k.momName = catName(c);
        k.dadId = dad.outside ? null : dad.id;
        k.mates = new Set((c.dads || []).map(([o]) => o.id));
        k.line = c.line;
        if (!dad.outside && dad.mc) logEvent(dad, 'sire', 'Fathered a kitten with ' + catName(c));
        k.age = 0;
        if (c.felv && SR() < 0.8) infectFeLV(k);
        k.rf = c.rf * 0.5;
        k.sk = clamp(0.08 + 0.08 * c.sk + gauss() * 0.03, 0.02, 0.25);
        k.mom = c;
        k.nest = nest;
        k.nestHid = hid;
        k.nOff = [rnd(-5, 5), rnd(-5, 5)];
        k.para = 0.1;
        k.fedT = S.tick;
        k.sleep = true;
        k.pose = 'curl';
        const [hx, hy] = homeSpot(t, tileOf(c.hx, c.hy));
        k.hx = (c.hx + hx) / 2;
        k.hy = (c.hy + hy) / 2;
        if (water(k.hx, k.hy)) {
          k.hx = c.hx;
          k.hy = c.hy;
        }
        k.fr.set(c.id, 0.8);
        c.fr.set(k.id, 0.8);
        for (const o of c.litter) {
          k.fr.set(o.id, 0.6);
          o.fr.set(k.id, 0.6);
        }
        c.litter.push(k);
        S.cats.push(k);
        archiveAdd(k);
      }
    }
  }
  if (
    P.dis &&
    S.cats.length &&
    SR() <
      ((K * K) / (2.5 * DAY)) *
        (1 + S.wet + (seas() === 3 ? 1 : 0)) *
        (1 + 2 * ((S.crowd || []).reduce((a, b) => a + b, 0) / tileCount))
  ) {
    const c = S.cats[Math.floor(rnd(0, S.cats.length))];
    if (!c.nest) infectURI(c, null);
  }
  // meals at stations and scrap spots
  for (const s of P.scraps ? S.act.concat(S.dumps) : S.act) {
    if (++s.clk < (s.stock > 40 ? 2 : s.stock > 20 ? 4 : 6)) continue;
    s.clk = 0;
    if (s.stock < 1) continue;
    const grp = [];
    near(catGrid, s.x, s.y, 32, c => {
      if (c.tgt && c.tgt.s === s) {
        if (c.E < 95) grp.push(c);
        else if (s.stock > 40 && !s.dump) {
          const a = Math.min(s.stock - 40, 6 * appetite(c, PALATABILITY.kibble));
          s.stock -= a;
          gain(c, a, 1);
          c.tgt = null;
          c.dec = 0;
        }
      }
    });
    if (!grp.length) continue;
    s.mealT = S.tick; // last meal here; other cats can see it (catEatingAt in decisions.js)
    let prize = Math.min(s.stock, BOUT);
    s.stock -= prize;
    if (P.dis && grp.length > 1 && grp.some(o => o.uri > 0 || o.felv))
      for (let i = 0; i < grp.length; i++)
        for (let j = i + 1; j < grp.length; j++) contact(grp[i], grp[j], 0.04);
    {
      const kids = grp.filter(k => k.age < WEAN_A * 1.5 && k.E < 90);
      if (kids.length) {
        for (const k of kids) {
          const e = Math.min(BOUT * (k.mom && grp.includes(k.mom) ? 0.7 : 0.5), s.stock);
          s.stock -= e;
          gain(k, e);
        }
        for (const k of kids) grp.splice(grp.indexOf(k), 1);
      }
      if (!grp.length) {
        s.stock += prize;
        continue;
      }
    }
    {
      const hungry = grp.filter(
        o => o.E < (o.fem && o.litter && litterOf(o).some(k => k.age < WEAN_A) ? 90 : 75),
      );
      if (hungry.length && hungry.length < grp.length) {
        grp.length = 0;
        grp.push(...hungry);
      }
    }
    if (grp.length === 1) gain(grp[0], prize);
    else {
      resolveContest(grp, prize);
      if (s.stock > 40 && !s.dump)
        for (const o of grp)
          if (o.E < 75 && !o.dead) {
            const e = Math.min(BOUT * 0.4, s.stock - 40);
            if (e <= 0) break;
            s.stock -= e;
            gain(o, e);
          }
    }
  }
  // rank fades; friendships grow among neighbors and fade over time
  for (const c of S.cats) c.dom *= 0.9995;
  if (S.tick % 60 === 0)
    for (const a of S.cats) {
      if (a.dead) continue;
      near(catGrid, a.x, a.y, 30, b => {
        if (b.id <= a.id) return;
        const s = (a.tr.soc + b.tr.soc) / 2;
        if (s > 0) bump(a, b, 0.03 * s);
      });
    }
  if (S.tick % 300 === 0) {
    const alive = new Set(S.cats.map(c => c.id));
    for (const h of S.held) alive.add(h.c.id);
    for (const c of S.cats)
      for (let [k, v] of c.fr) {
        if (!alive.has(k)) {
          c.fr.delete(k);
          continue;
        }
        if (k === c.kin) continue;
        v *= 0.9;
        v < 0.02 ? c.fr.delete(k) : c.fr.set(k, v);
      }
  }
  if (S.tick % 30 === 0) S.prey = S.prey.filter(m => !m.gone);
  if (S.cats.some(c => c.dead)) {
    const T = {
      Adopted: 'Adopted by a visitor. Happy ending.',
      Starved: 'Starved',
      'Hit by car': 'Hit by a car',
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
          for (const cr of S.carers) {
            const m = cr.mem.get(c.id);
            if (m) {
              if (m.name)
                caretakerLog(
                  cr,
                  m.name +
                    (c.dead === 'Adopted'
                      ? ' was adopted'
                      : ' is gone (' + c.dead.toLowerCase() + ')'),
                );
              cr.mem.delete(c.id);
            }
          }
        if (c.mc) {
          c.mc.end = { d: dayNumber(), why: c.dead };
          c.mc.log.unshift({ d: dayNumber(), text: T[c.dead] });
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
          const T_ = c.age >= ADULT ? S.adD : S.kD;
          T_[c.dead] = (T_[c.dead] || 0) + 1;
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
  if (S.tick % 120 === 0) record();
}
