// Farlight Survey — every tuning number and colour in one place. The galaxy is a fixed
// 5200x3600 world; the renderer shows a 1280x720 window that follows the ship, so no rule
// below depends on the screen size.

export const WORLD = { width: 5200, height: 3600 };
export const VIEW = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const SHIP = {
  radius: 14,
  turnSpeed: 3.4,
  thrust: 260,
  brake: 320,
  drag: 0.12,
  maxSpeed: 420,
  fuelMax: 100,
  fuelBurn: 7,
  brakeBurn: 2,
  hullMax: 100,
};

export const SCAN = {
  range: 170,
  seconds: 2.5,
};

export const LASER = {
  speed: 760,
  life: 0.9,
  cooldown: 0.22,
  range: 560,
};

export const ASTEROID = {
  count: 46,
  minRadius: 10,
  maxRadius: 30,
  speed: 26,
  oreMin: 2,
  oreMax: 4,
  hitDamage: 12,
  respawnSeconds: 14,
};

export const STATION = {
  dockRadius: 240,
  refuelRate: 30,
  repairRate: 12,
  gasScoopRate: 14,
};

export const SCORE = {
  discovery: 150,
  relic: 500,
  ore: 5,
  complete: 1000,
};

export const PLANET_TYPES = {
  ember: { color: '#e2574c', glow: '#ff9a3c', label: 'Ember world' },
  verdant: { color: '#58b368', glow: '#9be15d', label: 'Verdant world' },
  azure: { color: '#3f8fd2', glow: '#7fd4ff', label: 'Ocean world' },
  frost: { color: '#bcd8e8', glow: '#e8f4ff', label: 'Ice world' },
  dune: { color: '#d9a45b', glow: '#f2d492', label: 'Desert world' },
  gas: { color: '#c98fd2', glow: '#e8b8f0', label: 'Gas giant' },
  barren: { color: '#9a8f85', glow: '#c9b8a8', label: 'Barren world' },
};

export const PALETTE = {
  space: '#05070f',
  star: '#ffffff',
  panel: 'rgba(10, 16, 32, 0.82)',
  panelEdge: '#2c3a5e',
  text: '#e8eefc',
  muted: '#93a1c0',
  accent: '#ffd166',
  fuel: '#ffb454',
  hull: '#6ee7a0',
  ore: '#f2c94c',
  scan: '#7fd4ff',
  danger: '#ff6b6b',
  waypoint: '#ffd166',
  logGood: '#8fe3a8',
  logInfo: '#a8c4f0',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'farlight-survey.best';

/** How far a planet's name label sits from its edge, and the minimap's size on screen. */
export const LABEL_OFFSET = 14;
export const MINIMAP = { width: 196, height: 136, margin: 16 };

/** Seconds adrift with an empty tank before the mission is called lost. */
export const STRANDED_SECONDS = 10;
