// Ember Isles — Lantern Courier: the courier on foot and on the gull-cycle.
// Movement has weight: acceleration, friction and a slower climb on rock,
// and the cycle is twice as fast but cannot leave the road for long.
import { PLAYER, CYCLE_START } from './config.js';
import { isWalkable, terrainAt, T } from './world.js';

export function createPlayer() {
  return {
    x: CYCLE_START.x - 60,
    y: CYCLE_START.y + 60,
    vx: 0,
    vy: 0,
    facing: -Math.PI / 2,
    moving: false,
    riding: false,
    cycle: { x: CYCLE_START.x, y: CYCLE_START.y, angle: 0 },
    // Where the courier is headed when the mouse sets a waypoint.
    waypoint: null,
  };
}

export function playerSpeed(player, world) {
  const base = player.riding ? PLAYER.rideSpeed : PLAYER.walkSpeed;
  if (player.riding) return base;
  return terrainAt(world, player.x, player.y) === T.ROCK ? base * 0.7 : base;
}

// One fixed step of movement. `move` is a unit vector (or zero) from the
// keys or the autopilot; the mouse waypoint steers toward its target.
export function stepPlayer(player, world, move, dt) {
  let mx = move.x;
  let my = move.y;
  if ((mx === 0 && my === 0) && player.waypoint) {
    const dx = player.waypoint.x - player.x;
    const dy = player.waypoint.y - player.y;
    const d = Math.hypot(dx, dy);
    if (d < 24) player.waypoint = null;
    else {
      mx = dx / d;
      my = dy / d;
    }
  }
  const speed = playerSpeed(player, world);
  const accel = PLAYER.accel;
  if (mx !== 0 || my !== 0) {
    player.vx += mx * accel * dt;
    player.vy += my * accel * dt;
    const v = Math.hypot(player.vx, player.vy);
    if (v > speed) {
      player.vx = (player.vx / v) * speed;
      player.vy = (player.vy / v) * speed;
    }
    player.facing = Math.atan2(player.vy, player.vx);
    player.moving = true;
  } else {
    const v = Math.hypot(player.vx, player.vy);
    const drop = PLAYER.friction * dt;
    if (v <= drop) {
      player.vx = 0;
      player.vy = 0;
    } else {
      player.vx -= (player.vx / v) * drop;
      player.vy -= (player.vy / v) * drop;
    }
    player.moving = false;
  }

  // Move axis by axis so the courier slides along walls and shores.
  const nx = player.x + player.vx * dt;
  if (isWalkable(world, nx + Math.sign(player.vx) * PLAYER.radius, player.y)) player.x = nx;
  else player.vx = 0;
  const ny = player.y + player.vy * dt;
  if (isWalkable(world, player.x, ny + Math.sign(player.vy) * PLAYER.radius)) player.y = ny;
  else player.vy = 0;

  if (player.riding) {
    player.cycle.x = player.x;
    player.cycle.y = player.y;
    player.cycle.angle = player.facing;
  }
}

export function nearCycle(player) {
  return Math.hypot(player.x - player.cycle.x, player.y - player.cycle.y) < 52;
}

// Mount or dismount the gull-cycle. Mounting only works beside it.
export function toggleCycle(player) {
  if (player.riding) {
    player.riding = false;
    player.cycle.x = player.x + Math.cos(player.facing + Math.PI) * 30;
    player.cycle.y = player.y + Math.sin(player.facing + Math.PI) * 30;
    return 'off';
  }
  if (nearCycle(player)) {
    player.riding = true;
    return 'on';
  }
  return 'far';
}
