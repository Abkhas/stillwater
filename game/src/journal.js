// The journal: the season's record kept between days. It counts what the lake has given up so
// far (species, kilos, the best strike streak) and what the next day's plan needs (which bait
// pulls which species). Pure data, so the sim harness can check it without a browser.

import { SPECIES, speciesById } from './fish.js';

/** A fresh journal for a new season. */
export function emptyJournal() {
  return { species: {}, bestStreak: 0, fish: 0, kg: 0 };
}

/** Records one landed fish: its species count and its kilos. */
export function noteCatch(journal, speciesId, weight) {
  journal.species[speciesId] = (journal.species[speciesId] ?? 0) + 1;
  journal.fish += 1;
  journal.kg = Math.round((journal.kg + weight) * 10) / 10;
  return journal;
}

/** Keeps the best strike streak of any fight this season. */
export function noteStreak(journal, streak) {
  journal.bestStreak = Math.max(journal.bestStreak, streak);
  return journal.bestStreak;
}

/** Every species the journal has landed, most caught first, as [species, count] rows. */
export function journalRows(journal) {
  return Object.entries(journal.species)
    .map(([id, count]) => [speciesById(id), count])
    .sort((a, b) => b[1] - a[1] || a[0].name.localeCompare(b[0].name));
}

/** The species still missing from the journal. */
export function journalMissing(journal) {
  return SPECIES.filter((species) => !journal.species[species.id]);
}

/**
 * The bite index: the best bait for one species, from each bait's target multiplier,
 * as { baitId, mult } or null when the species is not in the journal yet.
 */
export function bestBaitFor(speciesId, baits) {
  let best = null;
  for (const bait of baits) {
    const mult = bait.targets[speciesId] ?? 0;
    if (mult > (best?.mult ?? 0)) best = { baitId: bait.id, mult };
  }
  return best;
}
