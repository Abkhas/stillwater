// The fish: each species' weight, tide and depth window, fight power, bait pull and the few
// numbers its drawing needs. Data only: rules live in fishing.js, art in render.js.

export const SPECIES = [
  {
    id: 'minnow', name: 'REED MINNOW', tier: 0, kg: [0.2, 0.9], tide: 'EBB', height: [1.1, 2.7],
    depth: 0, power: 0.55, speed: 1.6,
    art: { len: 46, h: 0.42, color: '#9fbf8a', belly: '#e8f0d8', fin: '#6f8f5e', eye: 0.9 },
  },
  {
    id: 'perch', name: 'COPPER PERCH', tier: 0, kg: [0.6, 2.4], tide: 'SLACK', height: [1.4, 3.1],
    depth: 0, power: 0.8, speed: 1.2,
    art: { len: 72, h: 0.5, color: '#e08a3c', belly: '#f7d9a8', fin: '#b05a22', stripes: 5, eye: 1 },
  },
  {
    id: 'bream', name: 'SILVER BREAM', tier: 1, kg: [1.2, 4.5], tide: 'EBB', height: [1.2, 2.9],
    depth: 1, power: 1.0, speed: 1.0,
    art: { len: 96, h: 0.58, color: '#c8d6d9', belly: '#f2f7f6', fin: '#8da4a8', eye: 1 },
  },
  {
    id: 'carp', name: 'MUD CARP', tier: 1, kg: [2.0, 7.0], tide: 'FLOOD', height: [0.9, 2.5],
    depth: 1, power: 1.25, speed: 0.8,
    art: { len: 112, h: 0.52, color: '#a8875c', belly: '#e2cfa9', fin: '#7a5d38', whiskers: true, eye: 0.8 },
  },
  {
    id: 'pike', name: 'TIDE PIKE', tier: 1, kg: [1.5, 6.0], tide: 'EBB', height: [1.5, 3.4],
    depth: 1, power: 1.5, speed: 1.3,
    art: { len: 128, h: 0.36, color: '#6f8f57', belly: '#dfe8c4', fin: '#4c6638', teeth: true, spots: 7, eye: 1 },
  },
  {
    id: 'eel', name: 'GLASS EEL', tier: 2, kg: [0.8, 3.0], tide: 'SLACK', height: [1.8, 3.6],
    depth: 2, power: 1.15, speed: 1.4,
    art: { len: 150, h: 0.18, color: '#9fc9b8', belly: '#d8efe4', fin: '#7fa898', eel: true, eye: 0.7 },
  },
  {
    id: 'flounder', name: 'SUN FLOUNDER', tier: 2, kg: [2.0, 8.0], tide: 'FLOOD', height: [1.0, 3.0],
    depth: 2, power: 1.05, speed: 0.9,
    art: { len: 104, h: 0.62, color: '#d9b45a', belly: '#f2e3b0', fin: '#a8842f', flat: true, spots: 4, eye: 0.8 },
  },
  {
    id: 'sturgeon', name: 'MOON STURGEON', tier: 3, kg: [8.0, 30.0], tide: 'SLACK', height: [2.0, 3.6],
    depth: 2, power: 2.2, speed: 0.7,
    art: { len: 190, h: 0.44, color: '#5c6e7d', belly: '#cdd8dd', fin: '#40505c', scutes: 6, whiskers: true, eye: 0.7 },
  },
  {
    id: 'roach', name: 'REED ROACH', tier: 0, kg: [0.3, 1.4], tide: 'FLOOD', height: [1.1, 2.8],
    depth: 0, power: 0.6, speed: 1.5,
    art: { len: 58, h: 0.44, color: '#a9c4a3', belly: '#eef3e4', fin: '#7f9a78', eye: 0.9 },
  },
  {
    id: 'tench', name: 'MOSS TENCH', tier: 1, kg: [1.0, 4.2], tide: 'SLACK', height: [1.3, 3.0],
    depth: 1, power: 1.1, speed: 0.75,
    art: { len: 108, h: 0.5, color: '#7d8f4e', belly: '#d9d8a0', fin: '#5c6b36', spots: 5, eye: 0.9 },
  },
  {
    id: 'gar', name: 'NEEDLE GAR', tier: 2, kg: [2.5, 9.0], tide: 'EBB', height: [1.4, 3.3],
    depth: 1, power: 1.6, speed: 1.25,
    art: { len: 168, h: 0.26, color: '#8a9a6b', belly: '#e2e8cc', fin: '#61704a', teeth: true, eye: 1 },
  },
  {
    id: 'ray', name: 'SHADOW RAY', tier: 3, kg: [5.0, 22.0], tide: 'FLOOD', height: [1.6, 3.5],
    depth: 2, power: 1.9, speed: 0.6,
    art: { len: 150, h: 0.55, color: '#6b6f86', belly: '#c9cede', fin: '#4a4e63', spots: 6, eye: 0.6 },
  },
];

export function speciesById(id) {
  for (const species of SPECIES) if (species.id === id) return species;
  return SPECIES[0];
}

/**
 * The weight of one landed fish, from its species' range and a 0..1 roll. A square-root roll
 * leans the day's log toward keepers without ever leaving the range.
 */
export function rollWeight(species, roll) {
  const [low, high] = species.kg;
  const t = Math.sqrt(roll);
  return Math.round((low + (high - low) * t) * 10) / 10;
}
