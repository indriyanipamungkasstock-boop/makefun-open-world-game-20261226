// Ember Isles — Lantern Courier: every tunable number for the world, the
// courier, the gull-cycle and the day cycle lives here, so the other files
// only say how things behave, never how big or how fast they are.
export const WORLD = {
  width: 3600,
  height: 2600,
  seed: 20261224,
  tile: 40,
};

export const DAY = {
  // One full day, morning to sunset, in seconds of play.
  lengthSeconds: 420,
  // The sun is this high (0..1) when the day starts and when it ends.
  startSun: 0.95,
  endSun: 0.08,
};

export const PLAYER = {
  walkSpeed: 210,
  rideSpeed: 430,
  radius: 16,
  accel: 1800,
  friction: 1400,
};

export const CAMERA = {
  // How fast the camera catches the courier, per second.
  follow: 4.5,
  // The camera looks this far ahead of the courier's movement.
  lookAhead: 46,
};

export const VIEW = { width: 1280, height: 720 };

// The five lantern stops. Each one is a place on the map with a job: the
// courier carries one parcel for each, and the route visits them in the
// order the player chooses. `kind` picks its drawing in render.js.
export const LANDMARKS = [
  { id: 'depot', name: 'Harbor Depot', kind: 'depot', x: 560, y: 2050, blurb: 'Parcels leave from here' },
  { id: 'market', name: 'Tide Market', kind: 'market', x: 1150, y: 2130, blurb: 'Fish stalls and lantern sellers' },
  { id: 'windmill', name: 'Old Windmill', kind: 'windmill', x: 700, y: 1150, blurb: 'Grinds the island grain' },
  { id: 'shrine', name: 'Lantern Shrine', kind: 'shrine', x: 2650, y: 950, blurb: 'Where the lanterns are blessed' },
  { id: 'observatory', name: 'Star Observatory', kind: 'observatory', x: 2950, y: 1950, blurb: 'Watches the evening sky' },
  { id: 'lighthouse', name: 'Ember Lighthouse', kind: 'lighthouse', x: 1800, y: 320, blurb: 'Guides the night boats home' },
];

// The gull-cycle (the rideable vehicle) waits at the depot.
export const CYCLE_START = { x: 640, y: 1990 };

export const PALETTE = {
  grass: '#7fae56',
  grassDry: '#a8b45e',
  meadow: '#8fb95f',
  forest: '#4f7d3a',
  forestFloor: '#5d8a44',
  sand: '#e3cd8e',
  rock: '#8d8578',
  rockDark: '#6e675c',
  mountain: '#7a7268',
  snow: '#e8e4da',
  water: '#3f7f9e',
  waterDeep: '#2e5f7d',
  waterShallow: '#6fa8bd',
  road: '#c9b183',
  roadEdge: '#a68f66',
  bridge: '#8a6b4a',
  bridgeRail: '#5f4630',
  roofRed: '#b4503c',
  roofBlue: '#3f6d8e',
  wall: '#efe3c2',
  wood: '#7a5a38',
  leaf: '#3e6b2f',
  leafLight: '#5d8f43',
  lanternGlow: '#ffb347',
  skyDusk: 'rgba(255, 122, 61, 0.20)',
  skyNight: 'rgba(24, 28, 74, 0.30)',
};

// Colours the HUD and the minimap reuse so the two always agree.
export const HUD = {
  panel: 'rgba(20, 26, 34, 0.72)',
  panelBorder: 'rgba(255, 255, 255, 0.22)',
  text: '#f5efe0',
  muted: '#c9c2ae',
  accent: '#ffb347',
  good: '#8fd07a',
  route: '#ffd166',
  playerDot: '#ffffff',
};
