// Ember Isles — Lantern Courier: a tiny seeded random source so the island,
// the trees and every screenshot scene are the same on every run.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A value-noise field: smooth, tileable-ish bumps from a seeded grid, used
// for elevation and for where the forest grows.
export function makeNoise(seed, cell) {
  const rand = mulberry32(seed);
  const cols = 96;
  const rows = 96;
  const grid = new Float32Array((cols + 1) * (rows + 1));
  for (let i = 0; i < grid.length; i += 1) grid[i] = rand();
  const smooth = (t) => t * t * (3 - 2 * t);
  return function noise(x, y) {
    const gx = (x / cell) % cols;
    const gy = (y / cell) % rows;
    const x0 = Math.floor(gx);
    const y0 = Math.floor(gy);
    const x1 = (x0 + 1) % cols;
    const y1 = (y0 + 1) % rows;
    const fx = smooth(gx - x0);
    const fy = smooth(gy - y0);
    const a = grid[y0 * (cols + 1) + x0];
    const b = grid[y0 * (cols + 1) + x1];
    const c = grid[y1 * (cols + 1) + x0];
    const d = grid[y1 * (cols + 1) + x1];
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };
}
