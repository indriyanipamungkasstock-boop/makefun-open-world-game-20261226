// Ember Isles — Lantern Courier: the delivery task. Five lantern parcels,
// one for each landmark beyond the depot, in any order, before the sun sets.
// The route line always points at the nearest undelivered stop, following
// the road loop, so the player is never lost — only late.
import { LANDMARKS } from './config.js';
import { distanceToSegment } from './world.js';

export function createQuests() {
  return {
    parcels: LANDMARKS.filter((lm) => lm.id !== 'depot').map((lm) => ({
      landmark: lm,
      delivered: false,
      deliveredAt: null,
    })),
    deliveredCount: 0,
    done: false,
    // Seconds left in the day when the last parcel landed, for the score.
    timeLeftOnFinish: 0,
  };
}

export function nextParcel(quests) {
  return quests.parcels.find((p) => !p.delivered) ?? null;
}

export function nearestUndelivered(quests, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const p of quests.parcels) {
    if (p.delivered) continue;
    const d = Math.hypot(p.landmark.x - x, p.landmark.y - y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

// Try to hand a parcel over: the courier must stand in the landmark's yard.
export function tryDeliver(quests, player, timeLeft) {
  for (const p of quests.parcels) {
    if (p.delivered) continue;
    const d = Math.hypot(p.landmark.x - player.x, p.landmark.y - player.y);
    if (d < 110) {
      p.delivered = true;
      p.deliveredAt = timeLeft;
      quests.deliveredCount += 1;
      if (quests.deliveredCount === quests.parcels.length) {
        quests.done = true;
        quests.timeLeftOnFinish = timeLeft;
      }
      return p;
    }
  }
  return null;
}

// The route from the courier to the target, traced along the road loop:
// walk to the nearest road point, follow the loop the short way round,
// then leave the road at the stop. Returns world points for the dashed line.
export function routeTo(world, fromX, fromY, target) {
  // Already at the stop: walk straight there, never take the road away.
  if (Math.hypot(target.x - fromX, target.y - fromY) < 160) {
    return [{ x: fromX, y: fromY }, { x: target.x, y: target.y }];
  }
  const pts = world.roadPoints;
  const n = pts.length;
  const segOf = (x, y) => {
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < n; i += 1) {
      const [ax, ay] = pts[i];
      const [bx, by] = pts[(i + 1) % n];
      const d = distanceToSegment(x, y, ax, ay, bx, by);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  };
  const fromSeg = segOf(fromX, fromY);
  const toSeg = segOf(target.x, target.y);
  const forward = [];
  for (let i = fromSeg; ; i = (i + 1) % n) {
    forward.push(pts[(i + 1) % n]);
    if (i === toSeg) break;
    if (forward.length > n + 1) break;
  }
  const backward = [];
  for (let i = fromSeg; ; i = (i - 1 + n) % n) {
    backward.push(pts[i]);
    if (i === (toSeg + 1) % n) break;
    if (backward.length > n + 1) break;
  }
  const pick = forward.length <= backward.length ? forward : backward;
  return [{ x: fromX, y: fromY }, ...pick.map(([x, y]) => ({ x, y })), { x: target.x, y: target.y }];
}
