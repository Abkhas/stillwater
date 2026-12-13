// STILLWATER's shell: the season state, the day loop, the clock, input and the screens. The rules
// live in the modules it imports; this file is the conductor.

import {
  BAITS, BEST_KEY, LATEST_KEY, LINES, MARKET, RODS, SEASON, SPOTS, STEP,
} from './config.js';
import { createRandom } from './rng.js';
import { daySky, emptyPlan, makeTable } from './tides.js';
import { SPECIES } from './fish.js';
import { beginCast, rodOf, stepCast } from './fishing.js';
import { auction, ghostBeaten, makeGhost, wholesale } from './market.js';
import { titleFor, purseFor } from './bracket.js';
import { emptyJournal, noteCatch, noteStreak } from './journal.js';
import { applyShot } from './shots.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { beginFrame, fitCanvas } from './render.js';
import {
  drawFishing, drawJournal, drawMarket, drawPlanner, drawProfile, drawProof, drawShop, drawTitle,
} from './ui.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
let view = fitCanvas(canvas);
const input = createInput(canvas, view);
const audio = createAudio();

const params = new URLSearchParams(location.search);
const seedParam = Number(params.get('seed'));
const seed = Number.isFinite(seedParam) && seedParam > 0 ? seedParam : Math.floor(Math.random() * 900000) + 1000;
const shotName = params.get('shot');

function loadBest() {
  try {
    const raw = localStorage.getItem(BEST_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveBest(season) {
  try {
    localStorage.setItem(BEST_KEY, JSON.stringify(season));
  } catch {
    // A private window may refuse storage; the season still plays.
  }
}

function loadLatest() {
  try {
    const raw = localStorage.getItem(LATEST_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveLatest(season) {
  try {
    localStorage.setItem(LATEST_KEY, JSON.stringify(season));
  } catch {
    // A private window may refuse storage; the season still plays.
  }
}

function newGame() {
  return {
    screen: 'title',
    shot: null,
    seed,
    random: createRandom(seed),
    day: 1,
    cash: 60,
    startCash: 60,
    hooks: 0,
    scale: 0,
    seasonLog: [],
    payouts: [],
    ghost: makeGhost(),
    table: [],
    plan: emptyPlan(),
    spot: 'reed',
    bait: 'worm',
    aimPower: 40,
    aimDir: 1,
    castIndex: 0,
    log: new Array(SEASON.casts).fill(null),
    cast: null,
    market: { chosen: null, hammer: null, newBest: false },
    unlockedSpots: new Set(['reed']),
    unlockedSpecies: new Set(['minnow', 'perch', 'bream', 'carp']),
    gear: { rod: RODS[0].id, line: LINES[0].id, baits: { worm: 8, shrimp: 0, minnow: 0, glow: 0 } },
    weather: 'sun',
    wind: 1,
    time: 0,
    bestSeason: loadBest(),
    latestSeason: loadLatest(),
    profileBack: 'title',
    journal: emptyJournal(),
  };
}

const game = newGame();
// A handle for the playtest harness and the browser console; it changes nothing in the game.
window.__stillwater = game;

function refreshUnlocks() {
  for (const spot of SPOTS) if (spot.unlockDay <= game.day) game.unlockedSpots.add(spot.id);
  const tierCap = Math.min(3, 1 + Math.floor((game.day - 1) / 2));
  for (const species of SPECIES) if (species.tier <= tierCap) game.unlockedSpecies.add(species.id);
}

/** Builds the day's table and resets the day's cast, log and plan. */
function setupDay() {
  refreshUnlocks();
  const sky = daySky(game.random, game.day);
  game.sky = sky;
  game.weather = sky.weather;
  game.wind = sky.wind;
  game.table = makeTable(game.day, sky, game.unlockedSpecies);
  game.plan = emptyPlan();
  game.castIndex = 0;
  game.log = new Array(SEASON.casts).fill(null);
  game.cast = null;
  game.market = { chosen: null, hammer: null, newBest: false };
  if (!game.unlockedSpots.has(game.spot)) game.spot = [...game.unlockedSpots][0];
}

function startDay() {
  setupDay();
  game.screen = 'planner';
  announce(`Day ${game.day}. Plan six casts on the tide table.`);
}

function announce(message) {
  if (status) status.textContent = message;
}

function haulKg() {
  return game.log.reduce((sum, entry) => sum + (entry ? entry.weight : 0), 0);
}

function startCast() {
  const band = game.plan[game.castIndex];
  const cell = band >= 0 ? game.table[game.castIndex][band] : null;
  let baitCount = game.gear.baits[game.bait] ?? 0;
  if (baitCount <= 0) {
    // Fall back to a bait that still has stock instead of starting a dead cast.
    const spare = BAITS.find((entry) => (game.gear.baits[entry.id] ?? 0) > 0);
    if (!spare) {
      game.cast = null;
      game.screen = 'planner';
      announce('No bait left. Restock in the shed.');
      return;
    }
    game.bait = spare.id;
    baitCount = game.gear.baits[spare.id];
  }
  game.gear.baits[game.bait] = baitCount - 1;
  game.cast = beginCast({
    spotId: game.spot,
    power: game.aimPower,
    baitId: game.bait,
    cell,
    rodId: game.gear.rod,
    lineId: game.gear.line,
    random: game.random,
    unlockedSpecies: game.unlockedSpecies,
  });
  announce('Cast away.');
}

function onCastEvent(event) {
  switch (event.type) {
    case 'bite':
      audio.sfx.bite();
      announce('Bite. Hook it.');
      break;
    case 'hooked':
      audio.sfx.hook();
      announce('Fish on the line. Hold to reel.');
      break;
    case 'landed': {
      noteStreak(game.journal, game.cast?.fight?.bestStreak ?? 0);
      game.hooks += 1;
      game.scale += event.weight;
      game.log[game.castIndex] = { speciesId: event.speciesId, weight: event.weight };
      game.seasonLog.push({ speciesId: event.speciesId, weight: event.weight });
      noteCatch(game.journal, event.speciesId, event.weight);
      audio.sfx.land();
      announce(`Landed ${event.weight.toFixed(1)} kilos.`);
      break;
    }
    case 'snapped':
      noteStreak(game.journal, game.cast?.fight?.bestStreak ?? 0);
      audio.sfx.snap();
      announce('The line snapped.');
      break;
    case 'escaped':
      noteStreak(game.journal, game.cast?.fight?.bestStreak ?? 0);
      audio.sfx.bad();
      announce('The fish threw the hook.');
      break;
    case 'missed':
      audio.sfx.bad();
      announce('Missed the bite.');
      break;
    default:
      break;
  }
}

function endDay() {
  game.screen = 'market';
  announce(`Day ${game.day} done. Sell the day at the fork.`);
}

function takeMarket(choice) {
  if (game.market.chosen) return;
  if (choice === 'wholesale') {
    const amount = wholesale(MARKET.wholesaleLot);
    game.market = { chosen: 'wholesale', hammer: null, newBest: false };
    game.cash += amount;
    audio.sfx.stamp();
    announce(`Wholesale contract taken for ${amount}.`);
  } else {
    const hammer = auction(MARKET.auctionLot, game.random);
    const newBest = hammer.amount > game.ghost.amount;
    game.market = { chosen: 'auction', hammer, newBest };
    if (newBest) game.ghost = ghostBeaten(game.ghost, hammer.amount, game.day);
    game.cash += hammer.amount;
    audio.sfx.bell();
    announce(`Auction hammer ${hammer.amount}.`);
  }
}

function closeMarket() {
  const kg = haulKg();
  const amount = game.market.chosen === 'auction' ? game.market.hammer.amount : wholesale(MARKET.wholesaleLot);
  game.payouts.push({
    day: game.day,
    fish: game.log.filter(Boolean).length,
    kg,
    choice: game.market.chosen,
    amount,
    note: game.market.chosen === 'auction' ? `22 kg · hammer $${(amount / MARKET.auctionLot).toFixed(2)}/kg` : '40 kg contract',
  });
  game.screen = 'shop';
  announce('The shed. Spend what you made.');
}

function buy(kind, id) {
  if (kind === 'RODS') {
    const rod = RODS.find((entry) => entry.id === id);
    if (!rod || game.gear.rod === rod.id || game.cash < rod.price) return;
    game.cash -= rod.price;
    game.gear.rod = rod.id;
    game.payouts.push({ day: game.day, fish: 0, kg: 0, choice: 'gear', amount: -rod.price, note: rod.name });
    audio.sfx.shop();
    announce(`Bought the ${rod.name}.`);
  } else if (kind === 'LINES') {
    const line = LINES.find((entry) => entry.id === id);
    if (!line || game.gear.line === line.id || game.cash < line.price) return;
    game.cash -= line.price;
    game.gear.line = line.id;
    game.payouts.push({ day: game.day, fish: 0, kg: 0, choice: 'gear', amount: -line.price, note: line.name });
    audio.sfx.shop();
    announce(`Bought the ${line.name}.`);
  } else {
    const bait = BAITS.find((entry) => entry.id === id);
    if (!bait || game.cash < bait.price) return;
    game.cash -= bait.price;
    game.gear.baits[bait.id] = (game.gear.baits[bait.id] ?? 0) + bait.pack;
    game.payouts.push({ day: game.day, fish: 0, kg: 0, choice: 'gear', amount: -bait.price, note: `${bait.name} × ${bait.pack}` });
    audio.sfx.shop();
    announce(`Bought ${bait.pack} ${bait.name}.`);
  }
}

function nextDay() {
  if (game.day >= SEASON.days) {
    const title = titleFor(game.hooks, game.scale);
    const purse = purseFor(title.index);
    const latest = { cash: game.cash, title: title.name, score: title.score, purse, day: game.day };
    saveLatest(latest);
    game.latestSeason = latest;
    const best = loadBest();
    if (!best || game.cash > best.cash) {
      saveBest({ cash: game.cash, title: title.name, score: title.score, purse });
      game.bestSeason = { cash: game.cash, title: title.name, score: title.score, purse };
    }
    game.screen = 'proof';
    announce(`Season closed. ${title.name}.`);
    return;
  }
  game.day += 1;
  startDay();
}

function restart() {
  const fresh = newGame();
  Object.assign(game, fresh, { bestSeason: game.bestSeason, latestSeason: game.latestSeason });
  game.screen = 'title';
  announce('A new season. Set out.');
}

function handleAction(action) {
  if (!action) return;
  if (action === 'start') {
    audio.unlock();
    startDay();
  } else if (action.startsWith('plan:')) {
    const [, cast, band] = action.split(':').map(Number);
    game.plan[cast] = game.plan[cast] === band ? -1 : band;
    audio.sfx.plan();
  } else if (action.startsWith('spot:')) {
    game.spot = action.split(':')[1];
    audio.sfx.click();
  } else if (action.startsWith('bait:')) {
    game.bait = action.split(':')[1];
    audio.sfx.click();
  } else if (action === 'castoff') {
    game.screen = 'fishing';
    game.castIndex = 0;
    game.cast = null;
    game.aimPower = 40;
    audio.unlock();
    audio.startBed();
    announce('Aim and cast.');
  } else if (action === 'continue') {
    game.castIndex += 1;
    game.cast = null;
    if (game.castIndex >= SEASON.casts) {
      audio.stopBed();
      endDay();
    }
  } else if (action.startsWith('market:')) {
    const what = action.split(':')[1];
    if (what === 'wholesale' || what === 'auction') takeMarket(what);
    else if (what === 'continue') closeMarket();
  } else if (action.startsWith('shop:')) {
    const [, kind, id] = action.split(':');
    buy(kind, id);
  } else if (action === 'next') {
    nextDay();
  } else if (action === 'journal') {
    game.screen = 'journal';
    audio.sfx.click();
  } else if (action === 'back') {
    game.screen = 'planner';
    audio.sfx.click();
  } else if (action === 'profile') {
    game.profileBack = game.screen;
    game.screen = 'profile';
    audio.sfx.click();
  } else if (action === 'profileBack') {
    game.screen = game.profileBack ?? 'title';
    audio.sfx.click();
  } else if (action === 'restart') {
    restart();
  }
}

function update(dt) {
  game.time += dt;
  if (input.takeKey('m')) audio.toggle();
  if (shotName) return;
  if (game.screen === 'fishing') {
    if (!game.cast) {
      game.aimPower += game.aimDir * 46 * dt;
      if (game.aimPower >= 100) {
        game.aimPower = 100;
        game.aimDir = -1;
      } else if (game.aimPower <= 0) {
        game.aimPower = 0;
        game.aimDir = 1;
      }
      if (input.state.pressed || input.takeKey(' ')) {
        input.state.pressed = false;
        startCast();
        audio.sfx.whoosh();
      }
    } else {
      const waiting = game.cast.state === 'wait' || game.cast.state === 'bite';
      const hookPressed = waiting && (input.state.pressed || input.takeKey(' '));
      if (hookPressed) input.state.pressed = false;
      const holding = input.state.down || input.keyDown(' ');
      const event = stepCast(game.cast, dt, { holding, hookPressed }, game.unlockedSpecies);
      if (event) onCastEvent(event);
    }
  }
}

function render(time) {
  beginFrame(ctx, view);
  const regions = [];
  const frame = {
    time,
    pointer: { x: input.state.x, y: input.state.y },
    region: (id, x, y, w, h) => regions.push({ id, x, y, w, h }),
    pressed: (id) => input.takePress(id),
  };
  let action = null;
  switch (game.screen) {
    case 'title': action = drawTitle(ctx, game, frame); break;
    case 'planner': action = drawPlanner(ctx, game, frame); break;
    case 'fishing': action = drawFishing(ctx, game, frame); break;
    case 'market': action = drawMarket(ctx, game, frame); break;
    case 'shop': action = drawShop(ctx, game, frame); break;
    case 'journal': action = drawJournal(ctx, game, frame); break;
    case 'proof': action = drawProof(ctx, game, frame); break;
    case 'profile': action = drawProfile(ctx, game, frame); break;
    default: break;
  }
  input.setRegions(regions);
  handleAction(action);
}

// Staged screenshot scenes: the day is set up first, then the scene is applied on top twice so
// the table, gear and screen all belong to the shot's day.
if (shotName) {
  applyShot(game, shotName);
  setupDay();
  applyShot(game, shotName);
  if (game.screen === 'planner' && game.plan.every((band) => band < 0)) game.plan = [1, 0, 2, 1, 0, 1];
  if (game.screen === 'fishing' && !game.cast) {
    game.cast = beginCast({
      spotId: game.spot, power: 55, baitId: game.bait, cell: game.table[0][1],
      rodId: game.gear.rod, lineId: game.gear.line, random: game.random, unlockedSpecies: game.unlockedSpecies,
    });
    game.cast.state = 'wait';
  }
}

let last = performance.now();
let accumulator = 0;
function loop(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  accumulator += dt;
  while (accumulator >= STEP) {
    update(STEP);
    accumulator -= STEP;
  }
  render(now / 1000);
  input.endFrame();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

window.addEventListener('resize', () => {
  view = fitCanvas(canvas);
});
