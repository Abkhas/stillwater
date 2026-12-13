// Every tuning number, name and colour STILLWATER uses, in one place. The playfield is a fixed
// 1280x720 logical area and the renderer scales it to the window, so no rule depends on the screen.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds. */
export const STEP = 1 / 60;

/** A season is 7 days, and every day is 6 casts on a 6 x 3 tide table. */
export const SEASON = { days: 7, casts: 6 };

/** The tide table's three bands, top row first. A cast is planned into exactly one band. */
export const TIDE_BANDS = ['FLOOD', 'SLACK', 'EBB'];

/** The three spots. Each unlocks on its day and favours its own species. */
export const SPOTS = [
  { id: 'reed', name: 'REED BANK', short: 'REED', unlockDay: 1, tint: '#8fd3ab' },
  { id: 'jetty', name: 'SUNKEN JETTY', short: 'JETTY', unlockDay: 2, tint: '#8ec3e0' },
  { id: 'hole', name: 'DEEP HOLE', short: 'HOLE', unlockDay: 3, tint: '#9db2e8' },
];

/** Rods: the safe tension band and how fast the reel turns it. */
export const RODS = [
  { id: 'willow', name: 'WILLOW ROD', band: [30, 70], reel: 1.0, price: 0 },
  { id: 'tide', name: 'TIDE ROD', band: [26, 74], reel: 1.18, price: 140 },
  { id: 'glass', name: 'GLASS ROD', band: [22, 78], reel: 1.36, price: 320 },
  { id: 'deep', name: 'DEEPWATER ROD', band: [18, 82], reel: 1.55, price: 560 },
];

/** Lines: the tension that snaps them. A wider, stronger line forgives a hard pull. */
export const LINES = [
  { id: 'six', name: '6 LB LINE', snap: 90, price: 0 },
  { id: 'ten', name: '10 LB LINE', snap: 96, price: 90 },
  { id: 'sixteen', name: '16 LB LINE', snap: 102, price: 220 },
];

/** Baits: a cast spends one, and each bait pulls its species. */
export const BAITS = [
  { id: 'worm', name: 'WORM', pack: 6, price: 0, targets: { minnow: 2, perch: 2, bream: 1.4, carp: 1.4, roach: 2.2, tench: 1.6 } },
  { id: 'shrimp', name: 'SHRIMP', pack: 5, price: 14, targets: { perch: 2.2, bream: 2.2, flounder: 1.6, eel: 1.2, tench: 2.4, ray: 1.2 } },
  { id: 'minnow', name: 'MINNOW', pack: 4, price: 26, targets: { pike: 2.6, carp: 1.6, sturgeon: 1.4, gar: 2.4, ray: 1.6 } },
  { id: 'glow', name: 'GLOW GRUB', pack: 4, price: 40, targets: { eel: 2.8, sturgeon: 2.0, flounder: 1.8, ray: 2.6, gar: 1.4 } },
];

/** The market fork, exactly as the board quotes it. */
export const MARKET = {
  board: 9.18, // $/kg reference quote
  wholesaleRate: 4.0, // $/kg
  wholesaleLot: 40, // kg reference contract
  auctionLot: 22, // kg reference lot
  auctionMin: 60, // $ at the 22 kg reference
  auctionMode: 205.88, // $ triangular mode at the reference, set so the mean is exactly 22 x 9.18
  auctionMax: 340, // $ at the 22 kg reference
};

/** The bracket: title tiers counted from hook + scale. Each tier needs that many points. */
export const BRACKET = [
  { at: 0, name: 'DITCH MINNOW', prize: 0 },
  { at: 24, name: 'REED RUNNER', prize: 10 },
  { at: 56, name: 'SLACKWATER HAND', prize: 20 },
  { at: 96, name: 'TIDE READER', prize: 35 },
  { at: 144, name: 'EBB CHASER', prize: 55 },
  { at: 200, name: 'FLOOD RIDER', prize: 80 },
  { at: 264, name: 'STILLWATER MASTER', prize: 110 },
  { at: 340, name: 'TIDEKEEPER', prize: 150 },
];

/** Bright, dense, legible: cream paper panels, ink rules, sunlit water. */
export const PALETTE = {
  backdrop: '#0f2f36',
  ink: '#17252b',
  paper: '#fffaf0',
  paper2: '#f4ead6',
  rule: '#c9bda3',
  muted: '#6c7a70',
  accent: '#e4572e',
  accent2: '#f2a541',
  good: '#1f8a5b',
  bad: '#b8342a',
  warn: '#c9861a',
  sky1: '#fff3cf',
  sky2: '#ffd79a',
  sun: '#fff6c9',
  hill1: '#bfd9b4',
  hill2: '#93bfa8',
  hill3: '#6ba28f',
  water1: '#a7e6d9',
  water2: '#57b5b4',
  water3: '#2b8394',
  deep: '#145a70',
  reed: '#4f7d4a',
  reedDark: '#2f5a38',
  wood: '#b9834f',
  woodDark: '#7d5228',
  silver: '#d9e4e6',
  gold: '#f2c14e',
};

export const FONT = {
  ui: '"Segoe UI", system-ui, -apple-system, sans-serif',
  num: 'Consolas, "Cascadia Mono", Menlo, monospace',
  serif: 'Georgia, "Times New Roman", serif',
};

/** Where the season's best is kept between visits (this browser only). */
export const BEST_KEY = 'stillwater.best-season';

/** Where the last closed season's profile is kept (this browser only). */
export const LATEST_KEY = 'stillwater.latest-season';
