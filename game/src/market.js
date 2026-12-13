// The market fork's exact math: the wholesale contract, the auction's triangular hammer, its
// odds table and the ghost of the best auction day. Every number the screens show comes from
// here, and the sim harness imports this same file, so the game and the check cannot drift.

import { MARKET } from './config.js';

/** Wholesale: the contract fills at 40 kg, at $4.00 a kilo. */
export function wholesale(kg) {
  const lot = Math.min(Math.max(kg, 0), MARKET.wholesaleLot);
  return Math.round(lot * MARKET.wholesaleRate * 100) / 100;
}

/** The auction's price per kilo, a triangular draw with mean exactly the board: $9.18. */
export function auctionPerKg(random) {
  const a = MARKET.auctionMin / MARKET.auctionLot;
  const m = MARKET.auctionMode / MARKET.auctionLot;
  const b = MARKET.auctionMax / MARKET.auctionLot;
  const u = random();
  const f = (m - a) / (b - a);
  if (u < f) return a + Math.sqrt(u * (b - a) * (m - a));
  return b - Math.sqrt((1 - u) * (b - a) * (b - m));
}

/** One auction: the hammer price per kilo times the lot. */
export function auction(kg, random) {
  const perKg = auctionPerKg(random);
  return { perKg, amount: Math.round(kg * perKg * 100) / 100 };
}

/** The board's expected value for a lot: kg x $9.18. */
export function auctionEV(kg) {
  return Math.round(kg * MARKET.board * 100) / 100;
}

/** The exact min and max of a lot's hammer: kg x the triangular's ends. */
export function auctionRange(kg) {
  return {
    min: Math.round(kg * (MARKET.auctionMin / MARKET.auctionLot) * 100) / 100,
    max: Math.round(kg * (MARKET.auctionMax / MARKET.auctionLot) * 100) / 100,
  };
}

/** The triangular CDF in dollars at the 22 kg reference lot. */
export function auctionCdf(dollars) {
  const a = MARKET.auctionMin;
  const m = MARKET.auctionMode;
  const b = MARKET.auctionMax;
  if (dollars <= a) return 0;
  if (dollars >= b) return 1;
  if (dollars <= m) return ((dollars - a) * (dollars - a)) / ((m - a) * (b - a));
  return 1 - ((b - dollars) * (b - dollars)) / ((b - m) * (b - a));
}

/** The one odds table: five hammer bands at the 22 kg reference, each with its exact share. */
export function oddsTable() {
  const edges = [MARKET.auctionMin, 100, 160, 206, 260, MARKET.auctionMax];
  const rows = [];
  for (let index = 0; index < edges.length - 1; index += 1) {
    const lo = edges[index];
    const hi = edges[index + 1];
    rows.push({
      lo,
      hi,
      band: `${money(lo)}-${money(hi)}`,
      p: auctionCdf(hi) - auctionCdf(lo),
    });
  }
  return rows;
}

/** P(hammers below the wholesale guarantee) at the reference lot. */
export function oddsBelowWholesale() {
  return auctionCdf(MARKET.wholesaleLot * MARKET.wholesaleRate);
}

export function money(value) {
  const sign = value < 0 ? '-' : '';
  const abs = Math.abs(value);
  const whole = Math.floor(abs);
  const cents = Math.round((abs - whole) * 100);
  return `${sign}$${whole.toLocaleString('en-US')}.${String(cents).padStart(2, '0')}`;
}

/** Money without the cents when they are zero, for headlines. */
export function moneyShort(value) {
  return Number.isInteger(value) ? `$${value.toLocaleString('en-US')}` : money(value);
}

/** The ghost of the best prior auction day: replaced whenever an auction beats it. */
export function makeGhost() {
  return { amount: 0, day: 0 };
}

export function ghostBeaten(ghost, amount, day) {
  if (amount > ghost.amount) return { amount, day };
  return ghost;
}
