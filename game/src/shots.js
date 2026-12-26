// Ember Isles — Lantern Courier: the screenshot scenes behind
// ?shot=cover|map|ride|dusk. Each one sets the real game state — courier,
// cycle, parcels, time of day — then plays the real rules forward for a
// short while with a simple autopilot, so the frame is what a short game
// really looks like and the same scene always gives the same frame.
import { DAY } from './config.js';
import { stepPlayer } from './player.js';
import { nearestUndelivered, tryDeliver, routeTo } from './quests.js';
import { updateCamera } from './render.js';

// Steer toward the nearest undelivered landmark for `seconds`, one fixed
// step at a time, exactly as the game loop does — following the road route
// the game itself draws, so the courier crosses the bridge instead of
// walking into the lake.
function autopilot(state, seconds) {
  const dt = 1 / 60;
  const steps = Math.round(seconds / dt);
  let route = [];
  let leg = 1;
  for (let i = 0; i < steps; i += 1) {
    const target = nearestUndelivered(state.quests, state.player.x, state.player.y);
    if (!target) break;
    // A fresh route only when the old one is walked out: recomputing
    // mid-route would keep sending the courier back to the last waypoint.
    if (leg >= route.length) {
      route = routeTo(state.world, state.player.x, state.player.y, target.landmark);
      leg = 1;
    }
    const waypoint = route[Math.min(leg, route.length - 1)];
    const dx = waypoint.x - state.player.x;
    const dy = waypoint.y - state.player.y;
    const d = Math.hypot(dx, dy);
    if (leg >= route.length - 1 && d < 130) {
      tryDeliver(state.quests, state.player, DAY.lengthSeconds - state.elapsed);
      break;
    }
    if (d < 60) {
      leg += 1;
      continue;
    }
    stepPlayer(state.player, state.world, { x: dx / d, y: dy / d }, dt);
    state.elapsed += dt;
    state.time += dt;
  }
  updateCamera(state.renderer, state.player, 1);
}

function deliverUpTo(state, count) {
  // Mark parcels delivered in road order, as a player would reach them.
  const order = ['market', 'windmill', 'shrine', 'observatory'];
  for (const id of order.slice(0, count)) {
    const p = state.quests.parcels.find((q) => q.landmark.id === id);
    if (p && !p.delivered) {
      p.delivered = true;
      state.quests.deliveredCount += 1;
    }
  }
}

export function stageShot(state, name) {
  const p = state.player;
  state.screen = 'play';
  if (name === 'cover') {
    // Golden hour on the north road: riding the gull-cycle up toward the
    // lighthouse, two parcels already delivered, route line ahead.
    state.elapsed = DAY.lengthSeconds * 0.52;
    deliverUpTo(state, 2);
    p.x = 1500;
    p.y = 620;
    p.riding = true;
    p.cycle.x = p.x;
    p.cycle.y = p.y;
    p.facing = Math.atan2(-200, 150);
    autopilot(state, 0.3);
  } else if (name === 'map') {
    // The full map open: three parcels in, the courier on the east shore
    // walking the road toward the lake crossing.
    state.elapsed = DAY.lengthSeconds * 0.4;
    deliverUpTo(state, 3);
    p.x = 2500;
    p.y = 900;
    p.riding = false;
    state.mapOpen = true;
    autopilot(state, 0.8);
    state.mapOpen = true;
  } else if (name === 'ride') {
    // Midday on the causeway bridge, riding fast across the lake toward
    // the shrine, the water glittering on both sides.
    state.elapsed = DAY.lengthSeconds * 0.28;
    deliverUpTo(state, 1);
    p.x = 2220;
    p.y = 690;
    p.riding = true;
    p.cycle.x = p.x;
    p.cycle.y = p.y;
    p.facing = 0.53;
    autopilot(state, 0.5);
  } else if (name === 'dusk') {
    // Dusk at the Lantern Shrine: four parcels delivered, the last lantern
    // waiting, the shrine glowing in the low light.
    state.elapsed = DAY.lengthSeconds * 0.86;
    deliverUpTo(state, 4);
    p.x = 2580;
    p.y = 1010;
    p.riding = false;
    p.facing = Math.atan2(-60, 70);
    autopilot(state, 0.3);
  } else {
    // Unknown scene: the title screen, as a fresh player sees it.
    state.screen = 'title';
  }
  state.routeDash = 0;
  updateCamera(state.renderer, p, 1);
  state.refreshRoute();
}
