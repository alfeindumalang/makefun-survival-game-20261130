// Every tuning number and colour in one place. The island is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule
// below depends on the screen size.
//
// The game: a castaway on Pulau Harapan must survive 3 days. Hunger drains
// all the time; food (kelapa, ikan) refills it; wood (kayu) builds a campfire
// (api unggun) that keeps the night tiger away and cooks fish better. A wild
// boar roams by day, a tiger hunts by night. Health hits zero and the run ends.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One day lasts this long; survive DAYS_TO_WIN days to win. */
export const DAY_SECONDS = 45;
export const DAYS_TO_WIN = 3;
/** Fraction of a day that is night (the sky darkens, the tiger comes out). */
export const NIGHT_START = 0.55;

export const PLAYER = {
  radius: 16,
  speed: 265,
  /** Seconds of mercy after a hit, during which the boar and tiger cannot hurt you again. */
  invulnerable: 1.5,
};

export const HEALTH = { max: 100, starveDrain: 2.5 };
export const HUNGER = { max: 100, drain: 1.2 };

export const FOOD = {
  coconut: { hunger: 18, points: 5, radius: 13 },
  fish: { hunger: 26, cookedHunger: 42, points: 8, radius: 12 },
  wood: { points: 3, radius: 12 },
};

/** A campfire costs this much wood; it lights a safe circle at night. */
export const CAMPFIRE = { woodCost: 3, radius: 150, max: 3 };

export const BOAR = {
  radius: 18,
  wanderSpeed: 90,
  chargeSpeed: 225,
  /** How close the player must get before the boar charges. */
  trigger: 140,
  chargeTime: 1.1,
  restTime: 2.5,
  /** Seconds after a rest during which the boar will not charge again. */
  calmTime: 2.5,
  damage: 10,
};

export const TIGER = {
  radius: 20,
  huntSpeed: 244,
  damage: 18,
  /** The tiger will not step inside a lit campfire's circle. */
  fearRadius: 170,
  /** Seconds of hunting without a touch before the tiger slinks off. */
  giveUp: 14,
  /** Seconds after giving up before it may return, same night. */
  returnDelay: 8,
};

export const SPAWN = {
  /** Seconds between spawn attempts for each kind, and the most alive at once. */
  coconut: { interval: 2.6, max: 6 },
  fish: { interval: 3.4, max: 5 },
  wood: { interval: 3.0, max: 6 },
  boar: { interval: 9, max: 2 },
};

export const SCORE = { dayBonus: 25, winBonus: 50 };

export const PALETTE = {
  sand: '#e8d28a',
  sandDark: '#d9c078',
  grass: '#5da244',
  grassDark: '#4c8a38',
  jungle: '#2f6b2a',
  pond: '#3d9ec4',
  pondDeep: '#2b7ea3',
  palmTrunk: '#8a5a2b',
  palmLeaf: '#2e7d32',
  player: '#ff8f3d',
  playerDark: '#d96f1e',
  coconut: '#7a4a21',
  fish: '#e8e8e8',
  wood: '#9c6b30',
  boar: '#6d4c41',
  tiger: '#f57c00',
  tigerStripe: '#3e2723',
  fire: '#ff9800',
  fireCore: '#ffeb3b',
  night: '#0a1428',
  panel: '#1d2b1f',
  panelEdge: '#3d5a40',
  text: '#f5f2e7',
  muted: '#b8c4a8',
  good: '#8ee08a',
  bad: '#ff6b5e',
  gold: '#ffd54f',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'pulau-harapan.best';
