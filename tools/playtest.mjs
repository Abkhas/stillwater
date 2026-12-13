// Playtest: drives a whole STILLWATER day through real input (clicks and keys), then reports what
// the game state shows at each step and saves a screenshot of each screen it visits.
//
//   node tools/playtest.mjs [url] [outDir]
//
// It exits non-zero when a step does not reach the state it should.

import { launch } from './cdp.mjs';

const url = process.argv[2] ?? 'http://localhost:8081/?seed=7';
const outDir = process.argv[3] ?? 'shots/playtest';

const page = await launch(url);
const failures = [];

function check(label, ok, detail = '') {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}${detail ? `  (${detail})` : ''}`);
  if (!ok) failures.push(label);
}

const state = () => page.evaluate('({ screen: __stillwater.screen, day: __stillwater.day, castIndex: __stillwater.castIndex, cast: __stillwater.cast && __stillwater.cast.state, log: __stillwater.log.filter(Boolean).length, cash: __stillwater.cash, market: __stillwater.market.chosen, ghost: __stillwater.ghost, hammer: __stillwater.market.hammer && __stillwater.market.hammer.amount, newBest: __stillwater.market.newBest, payouts: __stillwater.payouts.length, orders: __stillwater.payouts.filter((entry) => entry.choice === "auction" || entry.choice === "wholesale").length })');

// The game letterboxes its 1280x720 field into whatever viewport the window has, so a field
// coordinate is mapped to the client before it is clicked.
let viewport = null;
async function toClient(x, y) {
  viewport = viewport ?? await page.evaluate('({ w: innerWidth, h: innerHeight })');
  const scale = Math.min(viewport.w / 1280, viewport.h / 720);
  return { x: (x - 640) * scale + viewport.w / 2, y: (y - 360) * scale + viewport.h / 2 };
}
async function clickField(x, y) {
  const point = await toClient(x, y);
  await page.click(point.x, point.y);
}
async function holdField(x, y, ms) {
  const point = await toClient(x, y);
  await page.hold(point.x, point.y, ms);
}
async function tapSpace() {
  await page.key(' ', 'Space');
}

// Polls until the predicate holds. Headless frame pacing is irregular, so the driver waits on
// state instead of fixed delays.
async function until(predicate, tries = 200, delay = 100) {
  for (let attempt = 0; attempt < tries; attempt += 1) {
    const current = await state();
    if (predicate(current)) return current;
    await page.wait(delay);
  }
  return state();
}

// One cast: cast, wait for the bite, hook it, reel it, dismiss the result. Returns the outcome.
async function playCast(index) {
  // Press until the cast actually starts; a press can land between frames and be dropped.
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const before = await state();
    if (before.cast) break;
    await tapSpace();
    const after = await until((current) => current.cast !== null, 10);
    if (after.cast) break;
  }
  const atBite = await until((current) => ['bite', 'missed'].includes(current.cast));
  if (atBite.cast === 'bite') {
    for (let attempt = 0; attempt < 4; attempt += 1) {
      await tapSpace();
      if ((await until((current) => current.cast !== 'bite', 6)).cast !== 'bite') break;
    }
  }
  for (let tries = 0; tries < 400; tries += 1) {
    const current = await state();
    if (current.cast !== 'fight') break;
    const tension = await page.evaluate('__stillwater.cast && __stillwater.cast.fight ? __stillwater.cast.fight.tension : 0');
    if (tension < 58) await holdField(640, 400, 140);
    else await page.wait(120);
  }
  const outcome = (await state()).cast;
  if (index === 0) await page.screenshot(`${outDir}/2-result.png`);
  await clickField(640, 453);
  await page.wait(300);
  return outcome;
}

// Tops the bag up in the shed: free worm packs, then a shrimp pack if affordable.
async function restock() {
  for (let pack = 0; pack < 3; pack += 1) {
    await clickField(1068, 230);
    await page.wait(120);
  }
  if (await page.evaluate('__stillwater.cash >= 14')) {
    await clickField(1068, 349);
    await page.wait(120);
  }
}

// Plans six casts and fishes them out. Returns the cast outcomes.
async function playDay(day) {
  const bands = [1, 0, 2, 1, 0, 2].map((band) => (band + day) % 3);
  for (let cast = 0; cast < 6; cast += 1) {
    await clickField(100 + cast * 108 + 52, 176 + bands[cast] * 84 + 39);
  }
  check(`day ${day} plans six cells`, await page.evaluate('__stillwater.plan.every((band) => band >= 0)'));
  await clickField(1024, 562);
  await page.wait(200);
  check(`day ${day} planner starts fishing`, (await state()).screen === 'fishing');
  const outcomes = [];
  for (let cast = 0; cast < 6; cast += 1) outcomes.push(await playCast(cast));
  console.log(`     day ${day} cast outcomes: ${outcomes.join(', ')}`);
  check(`day ${day} every cast ends`, outcomes.every((outcome) => ['landed', 'missed', 'snapped', 'escaped'].includes(outcome)), outcomes.join(', '));
  return outcomes;
}

try {
  // Each launch gets a fresh browser profile, so the season starts from the title.
  await page.wait(600);
  check('starts on the title', (await state()).screen === 'title');

  // Click SET OUT (centre of the button).
  await clickField(640, 415);
  await page.wait(300);
  check('title button opens the planner', (await state()).screen === 'planner');
  await page.screenshot(`${outDir}/1-planner.png`);

  const day1 = await playDay(1);
  const end = await state();
  check('day 1 ends at the market', end.screen === 'market', `screen ${end.screen}`);
  await page.screenshot(`${outDir}/4-market.png`);

  // The fork: before an order the ghost is quiet or an earlier auction, and no stamp has been
  // drawn yet, so both cards still show TODAY.
  check('day 1 ghost has no auction yet', end.ghost.amount === 0, JSON.stringify(end.ghost));

  // Take the auction. One order only: the wholesale card is voided and stamped, the auction card
  // is taken and shows the day's hammer.
  await clickField(1048, 354);
  await page.wait(300);
  const taken = await state();
  check('auction taken', taken.market === 'auction');
  check('the taken auction has a hammer', Number.isFinite(taken.hammer) && taken.hammer > 0, `${taken.hammer}`);
  await page.screenshot(`${outDir}/5-fork-taken.png`);
  await clickField(852, 670);
  await page.wait(300);
  check('market closes into the shed', (await state()).screen === 'shop');
  check('the order is on the ledger', (await state()).orders === 1, `${(await state()).orders} orders`);
  await page.screenshot(`${outDir}/6-shop.png`);

  // Restock bait (a cast spends one), then next day.
  await restock();
  await clickField(640, 660);
  await page.wait(300);
  const day2 = await state();
  check('next day starts', day2.day === 2 && day2.screen === 'planner', `day ${day2.day} screen ${day2.screen}`);

  // Day 2: the ghost race now has a prior auction to race against.
  await playDay(2);
  const end2 = await state();
  check('day 2 ends at the market', end2.screen === 'market', `screen ${end2.screen}`);
  check('day 2 ghost is the day 1 auction', end2.ghost.amount === taken.hammer && end2.ghost.day === 1, JSON.stringify(end2.ghost));
  await clickField(1048, 354);
  await page.wait(300);
  const taken2 = await state();
  check('day 2 race knows whether it beat the ghost', taken2.newBest === (taken2.hammer > end2.ghost.amount), `hammer ${taken2.hammer} ghost ${end2.ghost.amount} newBest ${taken2.newBest}`);
  await page.screenshot(`${outDir}/7-day2-fork.png`);
  await clickField(852, 670);
  await page.wait(300);
  await restock();
  await clickField(640, 660);
  await page.wait(300);

  // Day 3: wholesale this time, so the voided card is the auction.
  await playDay(3);
  const end3 = await state();
  check('day 3 ends at the market', end3.screen === 'market', `screen ${end3.screen}`);
  check('day 3 ghost is the best prior auction', end3.ghost.amount === Math.max(taken.hammer, taken2.hammer), JSON.stringify(end3.ghost));
  await clickField(656, 354);
  await page.wait(300);
  const taken3 = await state();
  check('wholesale taken', taken3.market === 'wholesale');
  await page.screenshot(`${outDir}/8-day3-fork.png`);
  await clickField(852, 670);
  await page.wait(300);
  check('three days on the ledger', (await state()).orders === 3, `${(await state()).orders} orders`);
} finally {
  page.close();
}

console.log(failures.length ? `\n${failures.length} failed: ${failures.join(', ')}` : '\nall playtest steps passed');
process.exit(failures.length ? 1 : 0);
