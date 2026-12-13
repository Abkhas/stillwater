// Staged scenes for the screenshots: ?shot=cover|planner|fork|proof puts the game in a rich,
// repeatable moment (same seed, same numbers) so a headless browser can capture it.

import { BAITS, LINES, RODS, SEASON, SPOTS } from './config.js';
import { SPECIES } from './fish.js';

const SCRIPT = {
  cover: {
    day: 5,
    cash: 742.5,
    hooks: 21,
    scale: 47.6,
    spot: 'jetty',
    screen: 'fishing',
    fight: true,
  },
  planner: {
    day: 4,
    cash: 512.25,
    hooks: 15,
    scale: 33.2,
    screen: 'planner',
    spot: 'hole',
  },
  fork: {
    day: 6,
    cash: 918.75,
    hooks: 29,
    scale: 71.4,
    screen: 'market',
    market: { chosen: 'auction', hammer: { perKg: 12.1, amount: 287.4 }, newBest: true },
    ghost: { amount: 241.8, day: 4 },
  },
  proof: {
    day: 7,
    cash: 1462.4,
    hooks: 41,
    scale: 96.3,
    screen: 'proof',
  },
};

/** Applies a staged scene on top of a fresh game. Called once, from main.js. */
export function applyShot(game, name) {
  const shot = SCRIPT[name];
  if (!shot) return false;
  game.day = shot.day;
  game.cash = shot.cash;
  game.startCash = 60;
  game.hooks = shot.hooks;
  game.scale = shot.scale;
  game.spot = shot.spot ?? game.spot;
  game.screen = shot.screen;
  game.shot = name;
  for (const spot of SPOTS) if (spot.unlockDay <= shot.day) game.unlockedSpots.add(spot.id);
  for (const species of SPECIES) if (species.tier <= Math.floor((shot.day - 1) / 2)) game.unlockedSpecies.add(species.id);
  game.unlockedSpecies.add('minnow');
  game.unlockedSpecies.add('perch');
  game.unlockedSpecies.add('bream');
  game.gear = {
    rod: RODS[shot.day >= 5 ? 2 : 1].id,
    line: LINES[shot.day >= 4 ? 1 : 0].id,
    baits: { worm: 4, shrimp: 3, minnow: 2, glow: 2 },
  };
  game.bait = 'shrimp';

  if (shot.screen === 'fishing') {
    game.castIndex = 2;
    game.plan = [1, 0, 2, 1, 0, 2];
    game.log = [
      { speciesId: 'bream', weight: 3.4 },
      { speciesId: 'pike', weight: 4.8 },
    ];
    if (shot.fight) {
      game.cast = {
        spotId: 'jetty',
        power: 58,
        depth: 1,
        x: 806,
        state: 'fight',
        timer: 3.2,
        stars: 5,
        speciesId: 'pike',
        weight: 4.8,
        rodId: game.gear.rod,
        lineId: game.gear.line,
        waitTime: 3,
        biteWindow: 1.15,
        flash: 0,
        fight: { progress: 63, tension: 54, elapsed: 7.2, phase: 2.6, holding: true, inBand: true },
      };
    }
  }

  if (shot.screen === 'market') {
    game.log = [
      { speciesId: 'sturgeon', weight: 14.2 },
      { speciesId: 'bream', weight: 3.8 },
      { speciesId: 'pike', weight: 5.1 },
      { speciesId: 'flounder', weight: 4.4 },
      { speciesId: 'carp', weight: 6.0 },
      { speciesId: 'eel', weight: 2.9 },
    ];
    game.market = { chosen: shot.market.chosen, hammer: shot.market.hammer, newBest: shot.market.newBest };
    game.ghost = shot.ghost;
  }

  if (shot.screen === 'proof') {
    game.log = [
      { speciesId: 'sturgeon', weight: 12.4 },
      { speciesId: 'pike', weight: 4.2 },
      { speciesId: 'bream', weight: 3.1 },
      { speciesId: 'flounder', weight: 5.6 },
      { speciesId: 'carp', weight: 6.3 },
      { speciesId: 'eel', weight: 2.2 },
    ];
    game.seasonLog = [
      { speciesId: 'bream', weight: 3.2 }, { speciesId: 'minnow', weight: 0.6 }, { speciesId: 'perch', weight: 1.4 },
      { speciesId: 'pike', weight: 3.8 }, { speciesId: 'carp', weight: 4.1 }, { speciesId: 'eel', weight: 1.9 },
      { speciesId: 'bream', weight: 2.8 }, { speciesId: 'flounder', weight: 3.4 }, { speciesId: 'sturgeon', weight: 11.2 },
      { speciesId: 'perch', weight: 1.1 }, { speciesId: 'pike', weight: 4.6 }, { speciesId: 'carp', weight: 5.2 },
      { speciesId: 'bream', weight: 3.9 }, { speciesId: 'eel', weight: 2.4 }, { speciesId: 'flounder', weight: 4.8 },
      { speciesId: 'sturgeon', weight: 14.1 }, { speciesId: 'pike', weight: 5.3 }, { speciesId: 'perch', weight: 1.7 },
      { speciesId: 'carp', weight: 6.0 }, { speciesId: 'bream', weight: 4.2 }, { speciesId: 'eel', weight: 2.8 },
      { speciesId: 'flounder', weight: 5.1 }, { speciesId: 'pike', weight: 4.4 }, { speciesId: 'sturgeon', weight: 9.8 },
    ];
    game.payouts = [
      { day: 1, fish: 4, kg: 12.3, choice: 'wholesale', amount: 49.2, note: '40 kg contract' },
      { day: 2, fish: 5, kg: 18.6, choice: 'auction', amount: 241.8, note: '22 kg · hammer $13.0' },
      { day: 3, fish: 5, kg: 21.4, choice: 'wholesale', amount: 85.6, note: '40 kg contract' },
      { day: 4, fish: 6, kg: 27.8, choice: 'auction', amount: 226.4, note: '22 kg · hammer $10.3' },
      { day: 5, fish: 6, kg: 24.1, choice: 'auction', amount: 203.7, note: '22 kg · hammer $9.25' },
      { day: 6, fish: 6, kg: 28.4, choice: 'auction', amount: 287.4, note: '22 kg · hammer $13.06' },
      { day: 7, fish: 6, kg: 26.8, choice: 'wholesale', amount: 107.2, note: '40 kg contract' },
    ];
    game.ghost = { amount: 287.4, day: 6 };
    game.seasonLog = game.payouts.length
      ? game.seasonLog
      : [];
  }

  game.table = game.table ?? [];
  return true;
}
