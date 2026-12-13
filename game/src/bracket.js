// The bracket: a fisher's title is counted from their own data, hook + scale (fish landed plus
// kilos on the scale), against the tier thresholds. Pure functions so the harness can check them.

import { BRACKET } from './config.js';

/** The bracket score the tiers count: one point a hook, one a kilo. */
export function bracketScore(hooks, scale) {
  return hooks + Math.round(scale);
}

/** The fisher's title for a score: the last tier whose threshold it reaches. */
export function titleFor(hooks, scale) {
  const score = bracketScore(hooks, scale);
  let index = 0;
  for (let at = 0; at < BRACKET.length; at += 1) if (score >= BRACKET[at].at) index = at;
  return { index, name: BRACKET[index].name, score };
}

/** What the next tier needs, or null at the top of the bracket. */
export function nextTier(index) {
  return index + 1 < BRACKET.length ? BRACKET[index + 1] : null;
}

/** Every tier's at, for drawing the bracket ladder. */
export function tiers() {
  return BRACKET;
}

/** The purse a title has earned: every tier's prize up to and including it. */
export function purseFor(index) {
  let total = 0;
  for (let at = 0; at <= index && at < BRACKET.length; at += 1) total += BRACKET[at].prize ?? 0;
  return total;
}

/** The next tier's prize, or null at the top of the bracket. */
export function nextPrize(index) {
  return index + 1 < BRACKET.length ? BRACKET[index + 1].prize : null;
}
