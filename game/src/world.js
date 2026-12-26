// Ember Isles — Lantern Courier: the island itself. One seeded world holds
// the terrain (grass, forest, beach, mountain, lake and sea), the road loop
// that joins every landmark, the two bridges, the trees, the houses and the
// villagers. Nothing here draws; render.js reads this state.
import { WORLD, LANDMARKS, CYCLE_START } from './config.js';
import { mulberry32, makeNoise } from './random.js';

// Terrain kinds, in the order the painter checks them.
export const T = { WATER: 0, SAND: 1, GRASS: 2, MEADOW: 3, FOREST: 4, ROCK: 5, MOUNTAIN: 6 };

const ROAD_POINTS = [
  // The main loop, depot -> market -> observatory -> shrine -> lighthouse
  // -> windmill -> depot. The three lake points are collinear, so one
  // straight bridge carries the road over the water.
  [560, 2050], [850, 2100], [1150, 2130], [1500, 2150], [1900, 2120],
  [2350, 2080], [2700, 2030], [2950, 1950], [3050, 1700], [3000, 1400],
  [2850, 1150], [2650, 950], [2620, 930], [2380, 790], [2140, 650],
  [1950, 470], [1800, 320], [1650, 500], [1400, 650], [1150, 800], [900, 950],
  [700, 1150], [620, 1400], [560, 1700], [560, 2050],
];

const LAKE = { x: 2400, y: 760, rx: 220, ry: 140 };

const BRIDGES = [
  // The causeway over the east lake, laid exactly on the road's line
  // through the water (direction atan2(-280, -480), i.e. 0.53 rad).
  { x: 2356, y: 776, w: 400, h: 64, angle: 0.53 },
];

export function buildWorld() {
  const rand = mulberry32(WORLD.seed);
  const elevation = makeNoise(WORLD.seed + 11, 520);
  const moisture = makeNoise(WORLD.seed + 47, 380);
  const cols = Math.ceil(WORLD.width / WORLD.tile);
  const rows = Math.ceil(WORLD.height / WORLD.tile);
  const tiles = new Uint8Array(cols * rows);
  const tileAt = (cx, cy) => tiles[cy * cols + cx];

  for (let cy = 0; cy < rows; cy += 1) {
    for (let cx = 0; cx < cols; cx += 1) {
      const x = cx * WORLD.tile + WORLD.tile / 2;
      const y = cy * WORLD.tile + WORLD.tile / 2;
      // The island fades into the sea toward its edges.
      const nx = x / WORLD.width - 0.5;
      const ny = y / WORLD.height - 0.5;
      const edge = Math.max(Math.abs(nx) * 1.9, Math.abs(ny) * 1.9);
      const e = elevation(x, y) * 0.75 + (1 - edge) * 0.55;
      const m = moisture(x, y);
      let kind = T.GRASS;
      if (e < 0.34) kind = T.WATER;
      else if (e < 0.40) kind = T.SAND;
      else if (e > 0.86) kind = T.MOUNTAIN;
      else if (e > 0.74) kind = T.ROCK;
      else if (m > 0.62 && e > 0.45) kind = T.FOREST;
      else if (m > 0.45) kind = T.MEADOW;
      tiles[cy * cols + cx] = kind;
    }
  }

  // The east lake: a calm oval of water the causeway crosses.
  carveLake(tiles, cols, rows, LAKE.x, LAKE.y, LAKE.rx, LAKE.ry);
  // Keep the landmark clearings and the road corridor walkable grass,
  // except where the road crosses the lake: there the bridge is the way.
  // The corridor is flattened along every road segment, not just around
  // its points, so no mountain or pond ever sits on the road itself.
  for (const lm of LANDMARKS) flatten(tiles, cols, rows, lm.x, lm.y, 150, T.GRASS);
  flatten(tiles, cols, rows, CYCLE_START.x, CYCLE_START.y, 90, T.GRASS);
  flattenRoadCorridor(tiles, cols, rows);

  const trees = scatterTrees(rand, tiles, cols, rows);
  const rocks = scatterRocks(rand, tiles, cols, rows);
  const houses = buildHouses(rand);
  const villagers = buildVillagers(rand);
  const gulls = buildGulls(rand);

  return {
    cols, rows, tiles, tileAt, trees, rocks, houses, villagers, gulls,
    roadPoints: ROAD_POINTS, bridges: BRIDGES,
    // Waypoints the courier follows when the route line is drawn.
    routeWaypoints: ROAD_POINTS,
  };
}

function flattenRoadCorridor(tiles, cols, rows) {
  const pts = ROAD_POINTS;
  for (let i = 0; i < pts.length; i += 1) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[(i + 1) % pts.length];
    const len = Math.hypot(bx - ax, by - ay);
    const steps = Math.max(1, Math.ceil(len / 25));
    for (let s = 0; s <= steps; s += 1) {
      const x = ax + ((bx - ax) * s) / steps;
      const y = ay + ((by - ay) * s) / steps;
      // Wide enough that a tile whose centre is just off the road can
      // never poke mountain or water into the courier's path.
      if (!inLake(x, y)) flatten(tiles, cols, rows, x, y, 95, T.GRASS);
    }
  }
}

function inLake(x, y) {
  return ((x - LAKE.x) / LAKE.rx) ** 2 + ((y - LAKE.y) / LAKE.ry) ** 2 < 1;
}

function carveLake(tiles, cols, rows, cx, cy, rx, ry) {
  const x0 = Math.max(0, Math.floor((cx - rx) / WORLD.tile));
  const x1 = Math.min(cols - 1, Math.ceil((cx + rx) / WORLD.tile));
  const y0 = Math.max(0, Math.floor((cy - ry) / WORLD.tile));
  const y1 = Math.min(rows - 1, Math.ceil((cy + ry) / WORLD.tile));
  for (let ty = y0; ty <= y1; ty += 1) {
    for (let tx = x0; tx <= x1; tx += 1) {
      const px = tx * WORLD.tile + WORLD.tile / 2;
      const py = ty * WORLD.tile + WORLD.tile / 2;
      const d = ((px - cx) / rx) ** 2 + ((py - cy) / ry) ** 2;
      if (d < 1) tiles[ty * cols + tx] = T.WATER;
    }
  }
}

function flatten(tiles, cols, rows, cx, cy, r, kind) {
  const x0 = Math.max(0, Math.floor((cx - r) / WORLD.tile));
  const x1 = Math.min(cols - 1, Math.ceil((cx + r) / WORLD.tile));
  const y0 = Math.max(0, Math.floor((cy - r) / WORLD.tile));
  const y1 = Math.min(rows - 1, Math.ceil((cy + r) / WORLD.tile));
  for (let ty = y0; ty <= y1; ty += 1) {
    for (let tx = x0; tx <= x1; tx += 1) {
      const px = tx * WORLD.tile + WORLD.tile / 2;
      const py = ty * WORLD.tile + WORLD.tile / 2;
      if ((px - cx) ** 2 + (py - cy) ** 2 < r * r) tiles[ty * cols + tx] = kind;
    }
  }
}

function scatterTrees(rand, tiles, cols, rows) {
  const trees = [];
  for (let i = 0; i < 900; i += 1) {
    const x = 60 + rand() * (WORLD.width - 120);
    const y = 60 + rand() * (WORLD.height - 120);
    const cx = Math.floor(x / WORLD.tile);
    const cy = Math.floor(y / WORLD.tile);
    const kind = tiles[cy * cols + cx];
    if (kind !== T.FOREST && kind !== T.GRASS && kind !== T.MEADOW) continue;
    if (nearLandmark(x, y, 170) || nearRoad(x, y, 60)) continue;
    trees.push({ x, y, size: 14 + rand() * 16, pine: rand() < 0.45, sway: rand() * Math.PI * 2 });
  }
  return trees;
}

function scatterRocks(rand, tiles, cols, rows) {
  const rocks = [];
  for (let i = 0; i < 260; i += 1) {
    const x = 60 + rand() * (WORLD.width - 120);
    const y = 60 + rand() * (WORLD.height - 120);
    const cx = Math.floor(x / WORLD.tile);
    const cy = Math.floor(y / WORLD.tile);
    const kind = tiles[cy * cols + cx];
    if (kind !== T.ROCK && kind !== T.MOUNTAIN && kind !== T.SAND) continue;
    if (nearRoad(x, y, 55)) continue;
    rocks.push({ x, y, size: 8 + rand() * 18 });
  }
  return rocks;
}

function buildHouses(rand) {
  // A little harbour town around the depot and market, each house a box
  // with a roof colour and a door that faces the road.
  const spots = [
    [430, 1980, '#b4503c'], [480, 2160, '#3f6d8e'], [700, 2140, '#b4503c'],
    [980, 2050, '#c98a3c'], [1050, 2210, '#3f6d8e'], [1300, 2060, '#b4503c'],
    [1250, 2220, '#c98a3c'], [2100, 1990, '#3f6d8e'], [2500, 1900, '#b4503c'],
    [750, 850, '#c98a3c'], [2900, 1000, '#3f6d8e'],
  ];
  // A house never sits on the road: drop any spot too close to it.
  const clear = spots.filter(([x, y]) => !nearRoad(x, y, 130));
  return clear.map(([x, y, roof], i) => ({
    x, y, w: 64 + rand() * 22, h: 52 + rand() * 16, roof, chimney: rand() < 0.6, id: i,
  }));
}

function buildVillagers(rand) {
  const names = ['Mara', 'Tomas', 'Ila', 'Bram', 'Sari', 'Kito'];
  return names.map((name, i) => {
    const home = LANDMARKS[1 + (i % 5)];
    return {
      name,
      x: home.x + (rand() - 0.5) * 260,
      y: home.y + (rand() - 0.5) * 260,
      homeX: home.x, homeY: home.y,
      angle: rand() * Math.PI * 2,
      speed: 22 + rand() * 18,
      colour: ['#c96a5a', '#5a8ec9', '#7ac96a', '#c9a45a', '#9a6ac9', '#5ac9b8'][i],
      wander: rand() * 100,
    };
  });
}

function buildGulls(rand) {
  return Array.from({ length: 9 }, (_, i) => ({
    x: rand() * WORLD.width,
    y: rand() * WORLD.height * 0.7,
    speed: 40 + rand() * 50,
    phase: rand() * Math.PI * 2,
    size: 10 + rand() * 6,
    id: i,
  }));
}

function nearLandmark(x, y, r) {
  return LANDMARKS.some((lm) => (lm.x - x) ** 2 + (lm.y - y) ** 2 < r * r);
}

function nearRoad(x, y, r) {
  for (let i = 0; i < ROAD_POINTS.length; i += 1) {
    const [ax, ay] = ROAD_POINTS[i];
    const [bx, by] = ROAD_POINTS[(i + 1) % ROAD_POINTS.length];
    if (distanceToSegment(x, y, ax, ay, bx, by) < r) return true;
  }
  return false;
}

export function distanceToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + t * dx;
  const cy = ay + t * dy;
  return Math.hypot(px - cx, py - cy);
}

// ---- collision: what the courier can and cannot walk or ride through ----
export function terrainAt(world, x, y) {
  const cx = Math.floor(x / WORLD.tile);
  const cy = Math.floor(y / WORLD.tile);
  if (cx < 0 || cy < 0 || cx >= world.cols || cy >= world.rows) return T.WATER;
  return world.tileAt(cx, cy);
}

export function onBridge(world, x, y) {
  return world.bridges.some((b) => {
    const dx = x - b.x;
    const dy = y - b.y;
    const cos = Math.cos(-b.angle);
    const sin = Math.sin(-b.angle);
    const lx = dx * cos - dy * sin;
    const ly = dx * sin + dy * cos;
    return Math.abs(lx) < b.w / 2 && Math.abs(ly) < b.h / 2;
  });
}

export function isWalkable(world, x, y) {
  if (onBridge(world, x, y)) return true;
  const kind = terrainAt(world, x, y);
  if (kind === T.WATER || kind === T.MOUNTAIN) return false;
  for (const h of world.houses) {
    if (Math.abs(x - h.x) < h.w / 2 + 6 && Math.abs(y - h.y) < h.h / 2 + 6) return false;
  }
  return true;
}

// The road loop as a polyline the route line and the autopilot can follow.
export function nearestRoadPoint(world, x, y) {
  let best = null;
  let bestD = Infinity;
  const pts = world.roadPoints;
  for (let i = 0; i < pts.length; i += 1) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[(i + 1) % pts.length];
    const d = distanceToSegment(x, y, ax, ay, bx, by);
    if (d < bestD) {
      bestD = d;
      best = { segment: i, distance: d };
    }
  }
  return best;
}
