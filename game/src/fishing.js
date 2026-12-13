// The cast: aim, flight, bite, hook and the fight on the line. No DOM here, only state and math,
// so the harness can reel a whole fight without a browser. main.js owns the clock; this module
// owns the rules.

import { BAITS, LINES, RODS, SPOTS } from './config.js';
import { SPECIES, speciesById, rollWeight } from './fish.js';
import { spotSpeciesWeight } from './tides.js';

export const CAST_STATES = ['cast', 'wait', 'bite', 'fight', 'landed', 'missed', 'snapped', 'escaped'];

/** The depth zone a cast lands in, from the aim meter's power. */
export function depthZone(power) {
  if (power < 40) return 0;
  if (power < 72) return 1;
  return 2;
}

export const DEPTH_NAMES = ['SHALLOW', 'MID', 'DEEP'];

/** The strike: every 0.75 s of holding inside the safe band is one graded strike. */
export const STRIKE_STEP = 0.75;
export const STRIKE_MAX = 10;
export const STRIKE_BONUS = 0.05;

/** The reel's bonus from a strike count: 5% a strike, capped at 10 strikes (+50%). */
export function strikeBonus(streak) {
  return STRIKE_BONUS * Math.min(STRIKE_MAX, Math.max(0, streak));
}

/** The strike after one graded window: inside the band it climbs, outside it breaks, easing keeps it. */
export function gradeStrike(streak, holding, inBand) {
  if (!holding) return streak;
  return inBand ? streak + 1 : 0;
}

/** Where the bobber lands on the water, from the aim power. */
export function castDistance(power) {
  return 520 + power * 4.6;
}

/**
 * The species on the line, weighted by the spot's slate, the bait's targets, the cell's best
 * species and the cast's depth. Returns a species id.
 */
export function chooseSpecies(random, spotId, baitId, cell, power, unlockedSpecies) {
  const bait = BAITS.find((entry) => entry.id === baitId) ?? BAITS[0];
  const depth = depthZone(power);
  const pool = [];
  for (const species of SPECIES) {
    if (!unlockedSpecies.has(species.id)) continue;
    const spotWeight = spotSpeciesWeight(spotId, species.id);
    if (spotWeight <= 0) continue;
    let weight = spotWeight;
    weight *= bait.targets[species.id] ?? 0.45;
    if (cell && cell.hint === species.id) weight *= 3;
    if (depth === species.depth) weight *= 2.4;
    else if (Math.abs(depth - species.depth) === 1) weight *= 0.7;
    else weight *= 0.15;
    pool.push([species.id, weight]);
  }
  let total = 0;
  for (const [, weight] of pool) total += weight;
  let roll = random() * total;
  for (const [id, weight] of pool) {
    roll -= weight;
    if (roll <= 0) return id;
  }
  return pool.length ? pool[pool.length - 1][0] : 'minnow';
}

/** A new cast, already in flight toward the water. */
export function beginCast({ spotId, power, baitId, cell, rodId, lineId, random, unlockedSpecies }) {
  const speciesId = chooseSpecies(random, spotId, baitId, cell, power, unlockedSpecies);
  const species = speciesById(speciesId);
  const weight = rollWeight(species, random());
  const stars = cell ? cell.stars : 1;
  return {
    spotId,
    power,
    depth: depthZone(power),
    x: castDistance(power),
    state: 'cast',
    timer: 0,
    stars,
    speciesId,
    weight,
    rodId,
    lineId,
    fight: {
      progress: 0, tension: 0, elapsed: 0, phase: random() * 6, holding: false, inBand: false,
      streak: 0, bestStreak: 0, bonus: 0, gradeTimer: 0, grade: null,
    },
    waitTime: (2.4 + random() * 2.6) / (0.55 + stars * 0.2),
    biteWindow: 1.15,
    flash: 0,
  };
}

export function rodOf(id) {
  return RODS.find((rod) => rod.id === id) ?? RODS[0];
}

export function lineOf(id) {
  return LINES.find((line) => line.id === id) ?? LINES[0];
}

export function spotOf(id) {
  return SPOTS.find((spot) => spot.id === id) ?? SPOTS[0];
}

/** The fish's pull right now, in tension per second before scaling. */
export function fishPull(fight, species) {
  const t = fight.phase;
  const wave = 12 + 11 * Math.sin(t * 2.1) + 6 * Math.sin(t * 5.7 + 1.3) + 3 * Math.sin(t * 11.3 + 0.4);
  return Math.max(0, species.power * wave);
}

/**
 * One step of the fight, at a fixed dt. input.holding is the reel button.
 * Returns an event name when the fight ends, else null.
 */
export function stepFight(fight, dt, holding, rod, line, species) {
  fight.holding = holding;
  fight.phase += dt * (0.8 + species.speed * 0.5);
  fight.elapsed += dt;
  const pull = fishPull(fight, species);
  if (holding) fight.tension += (rod.reel * 26 + pull * 0.9 - 8) * dt;
  else fight.tension -= 36 * dt;
  fight.tension = Math.max(0, Math.min(112, fight.tension));
  fight.inBand = fight.tension >= rod.band[0] && fight.tension <= rod.band[1];
  // Grade the reel every window: a clean strike inside the band builds the combo.
  fight.gradeTimer = (fight.gradeTimer ?? 0) + dt;
  if (fight.gradeTimer >= STRIKE_STEP) {
    fight.gradeTimer -= STRIKE_STEP;
    const before = fight.streak ?? 0;
    fight.streak = gradeStrike(before, holding, fight.inBand);
    fight.grade = fight.streak > before ? 'perfect' : fight.streak < before ? 'broken' : holding ? 'held' : 'eased';
    fight.bestStreak = Math.max(fight.bestStreak ?? 0, fight.streak);
  }
  fight.bonus = strikeBonus(fight.streak ?? 0);
  if (holding) {
    if (fight.inBand) fight.progress += 13.5 * (1 + fight.bonus) * dt;
    else fight.progress += (fight.tension > rod.band[1] ? 1.5 : 5.5) * dt;
  } else {
    fight.progress -= 2.5 * dt;
  }
  fight.progress = Math.max(0, fight.progress);
  if (fight.tension >= line.snap) return 'snapped';
  if (fight.progress >= 100) return 'landed';
  if (fight.elapsed > 24 + species.power * 8) return 'escaped';
  return null;
}

/** Advances a cast by dt. Returns an event: null, or {type, ...}. */
export function stepCast(cast, dt, input, unlockedSpecies) {
  cast.flash = Math.max(0, cast.flash - dt);
  switch (cast.state) {
    case 'cast':
      cast.timer += dt;
      if (cast.timer > 0.55) {
        cast.state = 'wait';
        cast.timer = 0;
      }
      return null;
    case 'wait':
      cast.timer += dt;
      if (cast.timer >= cast.waitTime) {
        cast.state = 'bite';
        cast.timer = 0;
        cast.flash = 1;
        return { type: 'bite' };
      }
      if (input.hookPressed) {
        cast.state = 'missed';
        return { type: 'missed' };
      }
      return null;
    case 'bite':
      cast.timer += dt;
      if (input.hookPressed) {
        cast.state = 'fight';
        cast.timer = 0;
        return { type: 'hooked', speciesId: cast.speciesId, weight: cast.weight };
      }
      if (cast.timer >= cast.biteWindow) {
        cast.state = 'missed';
        return { type: 'missed' };
      }
      return null;
    case 'fight': {
      const species = speciesById(cast.speciesId);
      const result = stepFight(cast.fight, dt, !!input.holding, rodOf(cast.rodId), lineOf(cast.lineId), species);
      if (result === 'landed') {
        cast.state = 'landed';
        return { type: 'landed', speciesId: cast.speciesId, weight: cast.weight };
      }
      if (result === 'snapped') {
        cast.state = 'snapped';
        return { type: 'snapped' };
      }
      if (result === 'escaped') {
        cast.state = 'escaped';
        return { type: 'escaped' };
      }
      return null;
    }
    default:
      return null;
  }
}

/** The line's curve between rod tip and fish, sagging with slack and straightening with tension. */
export function linePoints(tip, end, tension, time, count) {
  const points = [];
  const sag = Math.max(0, 46 - tension * 0.4);
  for (let index = 0; index <= count; index += 1) {
    const t = index / count;
    const x = tip.x + (end.x - tip.x) * t;
    const y = tip.y + (end.y - tip.y) * t + Math.sin(Math.PI * t) * (sag + Math.sin(time * 6 + t * 8) * 2);
    points.push({ x, y });
  }
  return points;
}

export { speciesById };
