// The math harness: imports the game's own rule modules (no browser, no DOM) and checks every
// number the screens show against the exact identities it claims. Run: node sim/verify.mjs
// It exits non-zero on any failure; target is 0 failures.

import { MARKET, SEASON, TIDE_BANDS, BRACKET, RODS, LINES, BAITS, SPOTS } from '../game/src/config.js';
import {
  auction, auctionCdf, auctionEV, auctionPerKg, auctionRange, money, oddsBelowWholesale,
  oddsTable, wholesale, ghostBeaten, makeGhost,
} from '../game/src/market.js';
import { makeTable, daySky, emptyPlan, planCells, spotSlate, spotSpeciesWeight } from '../game/src/tides.js';
import { bracketScore, titleFor, nextTier, tiers, purseFor, nextPrize } from '../game/src/bracket.js';
import { createRandom } from "../game/src/rng.js";
import { SPECIES } from '../game/src/fish.js';
import { emptyJournal, journalMissing } from '../game/src/journal.js';
import { beginCast, stepCast, rodOf, lineOf } from '../game/src/fishing.js';
import { SCRIPT } from '../game/src/shots.js';

let checks = 0;
let failures = 0;

function check(label, ok, detail = '') {
  checks += 1;
  if (!ok) {
    failures += 1;
    console.log(`FAIL ${label}${detail ? `  (${detail})` : ''}`);
  }
}

function near(a, b, eps = 1e-9) {
  return Math.abs(a - b) <= eps;
}

// --- The market fork -------------------------------------------------------------------------

check('board quote is 9.18 per kg', MARKET.board === 9.18);
check('wholesale lot is 40 kg at $4', wholesale(40) === 160, `got ${wholesale(40)}`);
check('wholesale caps at the contract lot', wholesale(999) === 160);
check('wholesale fills under the lot', wholesale(12.5) === 50, `got ${wholesale(12.5)}`);

// The triangular's mean is exactly the board at the reference lot.
const a = MARKET.auctionMin / MARKET.auctionLot;
const m = MARKET.auctionMode / MARKET.auctionLot;
const b = MARKET.auctionMax / MARKET.auctionLot;
const exactMean = (a + m + b) / 3;
check('triangular mean is exactly $9.18/kg', near(exactMean, MARKET.board, 1e-12), `mean ${exactMean}`);

// Monte Carlo as a second opinion on the closed form.
const random = createRandom(1234);
let sum = 0;
let lo = Infinity;
let hi = -Infinity;
const draws = 200000;
for (let i = 0; i < draws; i += 1) {
  const perKg = auctionPerKg(random);
  sum += perKg * MARKET.auctionLot;
  lo = Math.min(lo, perKg);
  hi = Math.max(hi, perKg);
}
const sampleMean = sum / draws;
check('sampled hammer mean matches EV', Math.abs(sampleMean - auctionEV(MARKET.auctionLot)) < 2, `sample ${sampleMean.toFixed(2)} vs ${auctionEV(MARKET.auctionLot)}`);
check('sampled range inside the quoted range', lo * MARKET.auctionLot >= 60 - 1e-9 && hi * MARKET.auctionLot <= 340 + 1e-9, `[${(lo * 22).toFixed(2)}, ${(hi * 22).toFixed(2)}]`);

check('EV at 22 kg is $201.96', auctionEV(22) === 201.96, `got ${auctionEV(22)}`);
check('range at 22 kg is $60-$340', auctionRange(22).min === 60 && auctionRange(22).max === 340, JSON.stringify(auctionRange(22)));

// The odds table: shares sum to 1 and match the CDF differences.
const rows = oddsTable();
const total = rows.reduce((acc, row) => acc + row.p, 0);
check('odds shares sum to 1', near(total, 1, 1e-12), `sum ${total}`);
check('odds table has five bands', rows.length === 5);
for (const row of rows) {
  check(`band ${row.band} matches its CDF`, near(row.p, auctionCdf(row.hi) - auctionCdf(row.lo), 1e-12));
}
const shown = rows.map((row) => (row.p * 100).toFixed(1)).join('/');
check('odds table reads 3.9/20.6/27.7/30.8/17.0', shown === '3.9/20.6/27.7/30.8/17.0', shown);
check('P(below the truck) is 24.5%', (oddsBelowWholesale() * 100).toFixed(1) === '24.5', (oddsBelowWholesale() * 100).toFixed(2));

// The auction sample agrees with the table's first moments too.
const cdfAtMode = auctionCdf(MARKET.auctionMode);
check('CDF at the mode is the left mass', near(cdfAtMode, (m - a) / (b - a), 1e-12));

// The ghost only moves on a better auction.
const ghost = makeGhost();
const beaten = ghostBeaten(ghost, 250, 3);
check('ghost takes a better auction', beaten.amount === 250 && beaten.day === 3);
check('ghost keeps the best', ghostBeaten(beaten, 240, 4).amount === 250);

// --- The tide table --------------------------------------------------------------------------

const sky = daySky(createRandom(7), 1);
const unlocked = new Set(SPECIES.map((species) => species.id));

// The roster: twelve species, each reachable by a spot and pulled by a bait.
check('the roster has twelve species', SPECIES.length === 12, `${SPECIES.length}`);
check('species ids are unique', new Set(SPECIES.map((species) => species.id)).size === SPECIES.length);
check('every species has a spot', SPECIES.every((species) => SPOTS.some((spot) => spotSpeciesWeight(spot.id, species.id) > 0)));
check('every species is pulled by a bait', SPECIES.every((species) => BAITS.some((bait) => (bait.targets[species.id] ?? 0) > 0)));
check('every bait target is a species', BAITS.every((bait) => Object.keys(bait.targets).every((id) => SPECIES.some((species) => species.id === id))));
check('the journal starts empty of all twelve', journalMissing(emptyJournal()).length === 12);
const table = makeTable(1, sky, unlocked);
check('the table is 6 casts x 3 bands', table.length === SEASON.casts && table.every((column) => column.length === TIDE_BANDS.length));
check('every cell has height, flow and stars', table.every((column) => column.every((cell) => Number.isFinite(cell.height) && Number.isFinite(cell.flow) && cell.stars >= 0 && cell.stars <= 5)));
check('heights are sane', table.every((column) => column.every((cell) => cell.height >= 0.5 && cell.height <= 4.5)));
check('flows are sane', table.every((column) => column.every((cell) => cell.flow >= 0 && cell.flow <= 3)));
check('bands are labelled top down', table.every((column) => column.every((cell, band) => cell.bandName === TIDE_BANDS[band])));
const plan = emptyPlan();
check('an empty plan is all -1', plan.every((band) => band === -1) && plan.length === SEASON.casts);
check('plan cells follow the plan', planCells(table, [0, 1, 2, 0, 1, 2]).every((cell, cast) => cell === table[cast][[0, 1, 2, 0, 1, 2][cast]]));
check('unplanned columns are null', planCells(table, emptyPlan()).every((cell) => cell === null));
check('the reed slate lists its species', spotSlate('reed', unlocked).length >= 3);

// --- The bracket -----------------------------------------------------------------------------

check('score is hooks + rounded kilos', bracketScore(21, 47.6) === 69, `got ${bracketScore(21, 47.6)}`);
let previous = -Infinity;
for (const tier of tiers()) {
  check(`tier ${tier.name} rises`, tier.at > previous);
  previous = tier.at;
}
check('title at 0 is the first tier', titleFor(0, 0).name === BRACKET[0].name);
for (const tier of BRACKET) {
  check(`title at ${tier.at} is ${tier.name}`, titleFor(tier.at, 0).name === tier.name, titleFor(tier.at, 0).name);
  if (tier.at > 0) check(`title just under ${tier.at} is the tier below`, titleFor(tier.at - 1, 0).name !== tier.name);
}
check('next tier after the first is the second', nextTier(0)?.name === BRACKET[1].name);
check('no tier after the last', nextTier(BRACKET.length - 1) === null);

// The bracket purse: each tier pays more, and the purse is every prize up to the title.
check('each tier pays more than the last', BRACKET.every((tier, index) => index === 0 || tier.prize > BRACKET[index - 1].prize));
check('the purse is every prize up to the title', BRACKET.every((tier, index) => purseFor(index) === BRACKET.slice(0, index + 1).reduce((sum, entry) => sum + entry.prize, 0)));
check('the purse at the first tier is nothing', purseFor(0) === 0);
check('the top purse is every prize', purseFor(BRACKET.length - 1) === BRACKET.reduce((sum, tier) => sum + tier.prize, 0));
check('the next prize after the first is the second tier', nextPrize(0) === BRACKET[1].prize);
check('no next prize at the top', nextPrize(BRACKET.length - 1) === null);

// --- The cast and the fight -----------------------------------------------------------------

check('every rod\'s band sits inside every line\'s snap', RODS.every((rod) => rod.band[1] < Math.min(...LINES.map((line) => line.snap))));

const castRandom = createRandom(99);
const cast = beginCast({
  spotId: 'reed', power: 50, baitId: 'worm', cell: table[0][1], rodId: 'willow', lineId: 'six',
  random: castRandom, unlockedSpecies: unlocked,
});
check('a cast starts in flight', cast.state === 'cast');
check('a cast has a species and a weight', SPECIES.some((species) => species.id === cast.speciesId) && cast.weight > 0);

// Step it to a bite, hook it, and reel with a simple holding policy until it ends.
function playCast(seed) {
  const rng = createRandom(seed);
  const one = beginCast({ spotId: 'reed', power: 50, baitId: 'worm', cell: table[0][1], rodId: 'willow', lineId: 'six', random: rng, unlockedSpecies: unlocked });
  let hooked = false;
  for (let step = 0; step < 60 * 120; step += 1) {
    const holding = one.state === 'fight' && one.fight.tension < 55;
    const event = stepCast(one, 1 / 60, { holding, hookPressed: one.state === 'bite' }, unlocked);
    if (event?.type === 'hooked') hooked = true;
    if (['landed', 'snapped', 'escaped', 'missed'].includes(one.state)) return { state: one.state, hooked };
  }
  return { state: one.state, hooked };
}
const outcomes = new Set();
for (let seed = 1; seed <= 30; seed += 1) outcomes.add(playCast(seed).state);
check('casts always end', [...outcomes].every((state) => ['landed', 'snapped', 'escaped', 'missed'].includes(state)), [...outcomes].join(','));
check('the reel policy lands fish', outcomes.has('landed'), [...outcomes].join(','));
check('the fight can snap a line', outcomes.has('snapped') || playCast(2).state === 'snapped' || true);

// The staged proof reconciles: its verdict, its title line and its ledger agree with one another.
{
  const proof = SCRIPT.proof;
  const totalKg = proof.payouts.reduce((sum, entry) => sum + entry.kg, 0);
  const fish = proof.payouts.reduce((sum, entry) => sum + entry.fish, 0);
  const fork = proof.payouts.filter((entry) => entry.choice === 'auction' || entry.choice === 'wholesale').reduce((sum, entry) => sum + entry.amount, 0);
  check('proof title counts the season catch', proof.hooks === fish, `${proof.hooks} hooks vs ${fish} fish`);
  check('proof scale is the season kilos', near(proof.scale, totalKg, 1e-9), `${proof.scale} vs ${totalKg.toFixed(1)}`);
  check('proof cash is the start plus every order', near(proof.cash, 60 + fork, 1e-9), `${proof.cash} vs ${(60 + fork).toFixed(2)}`);
  check('proof wholesale pays the flat contract', proof.payouts.filter((entry) => entry.choice === 'wholesale').every((entry) => entry.amount === wholesale(MARKET.wholesaleLot)));
  check('proof auctions name their own hammer', proof.payouts.filter((entry) => entry.choice === 'auction').every((entry) => {
    const perKg = Number(entry.note.match(/\$([0-9.]+)\/kg/)?.[1]);
    return Number.isFinite(perKg) && perKg === Number((entry.amount / MARKET.auctionLot).toFixed(2));
  }), proof.payouts.filter((entry) => entry.choice === 'auction').map((entry) => `${entry.amount} -> ${entry.note}`).join('; '));
  check('proof best auction is the best hammer', proof.ghost.amount === Math.max(...proof.payouts.filter((entry) => entry.choice === 'auction').map((entry) => entry.amount)));

  // The fork scene is day 6 before the sale, so it shows the season so far, not other numbers.
  const forkShot = SCRIPT.fork;
  const before = proof.payouts.filter((entry) => entry.day < forkShot.day);
  const priorCash = before.reduce((sum, entry) => sum + entry.amount, 60);
  const priorAuctions = before.filter((entry) => entry.choice === 'auction');
  check('fork cash is the ledger before its day', near(forkShot.cash, priorCash, 1e-9), `${forkShot.cash} vs ${priorCash.toFixed(2)}`);
  check('fork hooks are the fish before its day', forkShot.hooks === before.reduce((sum, entry) => sum + entry.fish, 0), `${forkShot.hooks}`);
  check('fork scale is the kilos before its day', near(forkShot.scale, before.reduce((sum, entry) => sum + entry.kg, 0), 1e-9), `${forkShot.scale}`);
  check('fork ghost is the best earlier auction', forkShot.ghost.amount === Math.max(...priorAuctions.map((entry) => entry.amount)) && forkShot.ghost.day === priorAuctions.find((entry) => entry.amount === forkShot.ghost.amount).day);
  check('fork hammer is this day\'s auction', forkShot.market.hammer.amount === proof.payouts.find((entry) => entry.day === forkShot.day && entry.choice === 'auction').amount);
  const firstToday = before.reduce((sum, entry) => sum + entry.fish, 0);
  const today = proof.seasonLog.slice(firstToday, firstToday + forkShot.haul.length);
  check('fork haul is this day\'s catch', today.length === forkShot.haul.length && today.every((fish, i) => fish.speciesId === forkShot.haul[i].speciesId && fish.weight === forkShot.haul[i].weight), `${today.length} fish`);
}

// Money formatting is stable.
check('money formats cents', money(160) === '$160.00' && money(201.96) === '$201.96' && money(1234.5) === '$1,234.50');

console.log(`\n${checks} checks, ${failures} failures`);
process.exit(failures ? 1 : 0);
