// Ember Isles — Lantern Courier: everything the eye sees. The island is
// painted once to an offscreen canvas; each frame draws the camera's slice
// of it, then the roads, bridges, houses, trees, landmarks, villagers,
// gulls, the courier and the route line, then the dusk light, then the HUD
// (quest list, sun dial, minimap and prompts) on top.
import { WORLD, VIEW, PALETTE, HUD, LANDMARKS, DAY } from './config.js';
import { T, terrainAt, onBridge } from './world.js';
import { mulberry32 } from './random.js';

const TILE_COLOURS = {
  [T.WATER]: PALETTE.water,
  [T.SAND]: PALETTE.sand,
  [T.GRASS]: PALETTE.grass,
  [T.MEADOW]: PALETTE.meadow,
  [T.FOREST]: PALETTE.forestFloor,
  [T.ROCK]: PALETTE.rock,
  [T.MOUNTAIN]: PALETTE.mountain,
};

export function createRenderer(world) {
  const terrain = document.createElement('canvas');
  terrain.width = WORLD.width;
  terrain.height = WORLD.height;
  paintTerrain(terrain.getContext('2d'), world);
  return { terrain, camera: { x: 0, y: 0 }, time: 0 };
}

function paintTerrain(ctx, world) {
  const rand = mulberry32(WORLD.seed + 99);
  for (let cy = 0; cy < world.rows; cy += 1) {
    for (let cx = 0; cx < world.cols; cx += 1) {
      const kind = world.tileAt(cx, cy);
      ctx.fillStyle = TILE_COLOURS[kind];
      ctx.fillRect(cx * WORLD.tile, cy * WORLD.tile, WORLD.tile, WORLD.tile);
      // A little mottling so flat colour never reads as flat.
      if (kind === T.GRASS || kind === T.MEADOW) {
        ctx.fillStyle = rand() < 0.5 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.05)';
        ctx.fillRect(cx * WORLD.tile + rand() * 28, cy * WORLD.tile + rand() * 28, 10 + rand() * 14, 6 + rand() * 8);
      }
      if (kind === T.FOREST) {
        ctx.fillStyle = 'rgba(20,50,20,0.25)';
        ctx.beginPath();
        ctx.arc(cx * WORLD.tile + 10 + rand() * 20, cy * WORLD.tile + 10 + rand() * 20, 7 + rand() * 8, 0, Math.PI * 2);
        ctx.fill();
      }
      if (kind === T.WATER) {
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        ctx.fillRect(cx * WORLD.tile + rand() * 30, cy * WORLD.tile + rand() * 30, 18, 2);
      }
      if (kind === T.MOUNTAIN) {
        // Only a few peaks carry snow, so the high ground reads as rock
        // with caps, not as polka dots.
        if (rand() < 0.22) {
          ctx.fillStyle = PALETTE.snow;
          ctx.beginPath();
          ctx.arc(cx * WORLD.tile + 12 + rand() * 16, cy * WORLD.tile + 8 + rand() * 16, 4 + rand() * 4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = 'rgba(0,0,0,0.12)';
        ctx.fillRect(cx * WORLD.tile + rand() * 24, cy * WORLD.tile + rand() * 24, 8 + rand() * 10, 5 + rand() * 6);
      }
      if (kind === T.ROCK) {
        ctx.fillStyle = 'rgba(0,0,0,0.10)';
        ctx.fillRect(cx * WORLD.tile + rand() * 24, cy * WORLD.tile + rand() * 24, 8 + rand() * 10, 5 + rand() * 6);
        ctx.fillStyle = 'rgba(255,255,255,0.07)';
        ctx.fillRect(cx * WORLD.tile + rand() * 24, cy * WORLD.tile + rand() * 24, 6 + rand() * 8, 4 + rand() * 5);
      }
    }
  }
  // The shoreline: pale sand ringing the island where grass meets the sea.
  ctx.strokeStyle = 'rgba(227,205,142,0.9)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.ellipse(WORLD.width / 2, WORLD.height / 2, WORLD.width / 2 - 90, WORLD.height / 2 - 90, 0, 0, Math.PI * 2);
  ctx.stroke();
}

// The camera eases after the courier and peeks ahead in the direction of travel.
export function updateCamera(renderer, player, dt) {
  const tx = player.x + Math.cos(player.facing) * 46 - VIEW.width / 2;
  const ty = player.y + Math.sin(player.facing) * 46 - VIEW.height / 2;
  const k = 1 - Math.exp(-4.5 * dt);
  renderer.camera.x += (tx - renderer.camera.x) * k;
  renderer.camera.y += (ty - renderer.camera.y) * k;
  renderer.camera.x = Math.max(-80, Math.min(WORLD.width - VIEW.width + 80, renderer.camera.x));
  renderer.camera.y = Math.max(-80, Math.min(WORLD.height - VIEW.height + 80, renderer.camera.y));
}

export function drawGame(ctx, renderer, state) {
  const { world, player, quests } = state;
  const cam = renderer.camera;
  renderer.time += 1 / 60;
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  ctx.save();
  ctx.translate(-Math.round(cam.x), -Math.round(cam.y));

  ctx.drawImage(renderer.terrain, 0, 0);
  drawRoads(ctx, world);
  drawBridges(ctx, world);
  drawHouses(ctx, world);
  drawLandmarks(ctx, world, quests, renderer.time);
  drawTreesAndRocks(ctx, world, renderer.time);
  drawVillagers(ctx, world, renderer.time);
  drawGulls(ctx, world, renderer.time);
  drawCycle(ctx, player.cycle, renderer.time);
  drawRoute(ctx, state);
  drawPlayer(ctx, player, renderer.time);
  ctx.restore();

  drawDusk(ctx, state);
  drawHud(ctx, state);
  if (state.mapOpen) drawMapOverlay(ctx, state);
}

function drawRoads(ctx, world) {
  const pts = world.roadPoints;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = PALETTE.roadEdge;
  ctx.lineWidth = 26;
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = PALETTE.road;
  ctx.lineWidth = 20;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.setLineDash([14, 18]);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawBridges(ctx, world) {
  for (const b of world.bridges) {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.angle);
    ctx.fillStyle = PALETTE.bridge;
    ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
    ctx.strokeStyle = PALETTE.bridgeRail;
    ctx.lineWidth = 5;
    ctx.strokeRect(-b.w / 2, -b.h / 2 + 4, b.w, b.h - 8);
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 2;
    for (let x = -b.w / 2 + 12; x < b.w / 2; x += 24) {
      ctx.beginPath();
      ctx.moveTo(x, -b.h / 2 + 4);
      ctx.lineTo(x, b.h / 2 - 4);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawHouses(ctx, world) {
  for (const h of world.houses) {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(h.x - h.w / 2 + 4, h.y - h.h / 2 + 6, h.w, h.h);
    ctx.fillStyle = PALETTE.wall;
    ctx.fillRect(h.x - h.w / 2, h.y - h.h / 2, h.w, h.h);
    ctx.fillStyle = h.roof;
    ctx.beginPath();
    ctx.moveTo(h.x - h.w / 2 - 6, h.y - h.h / 2 + 8);
    ctx.lineTo(h.x, h.y - h.h / 2 - 22);
    ctx.lineTo(h.x + h.w / 2 + 6, h.y - h.h / 2 + 8);
    ctx.closePath();
    ctx.fill();
    if (h.chimney) {
      ctx.fillStyle = PALETTE.rockDark;
      ctx.fillRect(h.x + h.w / 4, h.y - h.h / 2 - 26, 8, 18);
    }
    ctx.fillStyle = '#3a2c1c';
    ctx.fillRect(h.x - 7, h.y + h.h / 2 - 22, 14, 22);
    ctx.fillStyle = '#ffe9a8';
    ctx.fillRect(h.x - h.w / 2 + 10, h.y - 6, 12, 12);
    ctx.fillRect(h.x + h.w / 2 - 22, h.y - 6, 12, 12);
  }
}

function drawLandmarks(ctx, world, quests, time) {
  for (const lm of LANDMARKS) {
    const parcel = quests.parcels.find((p) => p.landmark.id === lm.id);
    const done = parcel ? parcel.delivered : lm.id === 'depot';
    ctx.save();
    ctx.translate(lm.x, lm.y);
    // The yard: a pale ring that marks where a parcel is handed over.
    ctx.fillStyle = done ? 'rgba(143,208,122,0.25)' : 'rgba(255,209,102,0.22)';
    ctx.beginPath();
    ctx.arc(0, 0, 104, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = done ? PALETTE.good : HUD.route;
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.arc(0, 0, 104, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    if (lm.kind === 'lighthouse') drawLighthouse(ctx, time);
    if (lm.kind === 'windmill') drawWindmill(ctx, time);
    if (lm.kind === 'shrine') drawShrine(ctx, time);
    if (lm.kind === 'observatory') drawObservatory(ctx, time);
    if (lm.kind === 'market') drawMarket(ctx, time);
    if (lm.kind === 'depot') drawDepot(ctx, time);
    // A floating lantern marks an undelivered stop; a tick marks a done one.
    const bob = Math.sin(time * 2 + lm.x) * 5;
    if (parcel && !parcel.delivered) {
      drawLantern(ctx, 0, -86 + bob, 1);
    } else if (parcel && parcel.delivered) {
      ctx.fillStyle = '#2f7d3a';
      ctx.font = 'bold 26px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('✓', 0, -72 + bob);
    }
    ctx.restore();
    // The name, always legible over the world.
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(20,26,34,0.75)';
    ctx.strokeText(lm.name, lm.x, lm.y + 78);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(lm.name, lm.x, lm.y + 78);
  }
}

function drawLighthouse(ctx, time) {
  ctx.fillStyle = '#e8e2d2';
  ctx.beginPath();
  ctx.moveTo(-22, 40);
  ctx.lineTo(-14, -58);
  ctx.lineTo(14, -58);
  ctx.lineTo(22, 40);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#b4503c';
  ctx.fillRect(-17, -34, 34, 16);
  ctx.fillRect(-19, 6, 38, 16);
  ctx.fillStyle = '#2e3a4a';
  ctx.fillRect(-12, -78, 24, 20);
  const glow = 0.5 + 0.5 * Math.sin(time * 2.4);
  ctx.fillStyle = `rgba(255, 200, 90, ${0.55 + glow * 0.4})`;
  ctx.beginPath();
  ctx.arc(0, -68, 10 + glow * 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,200,90,0.18)';
  ctx.beginPath();
  ctx.moveTo(0, -68);
  ctx.lineTo(90, -100);
  ctx.lineTo(90, -36);
  ctx.closePath();
  ctx.fill();
}

function drawWindmill(ctx, time) {
  ctx.fillStyle = '#efe3c2';
  ctx.fillRect(-16, -40, 32, 78);
  ctx.fillStyle = '#8a5a38';
  ctx.beginPath();
  ctx.moveTo(-20, -40);
  ctx.lineTo(0, -62);
  ctx.lineTo(20, -40);
  ctx.closePath();
  ctx.fill();
  ctx.save();
  ctx.translate(0, -30);
  ctx.rotate(time * 0.5);
  ctx.strokeStyle = '#5f4630';
  ctx.lineWidth = 5;
  for (let i = 0; i < 4; i += 1) {
    ctx.rotate(Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -46);
    ctx.stroke();
    ctx.fillStyle = 'rgba(239,227,194,0.9)';
    ctx.fillRect(-4, -46, 14, 26);
  }
  ctx.restore();
}

function drawShrine(ctx, time) {
  ctx.fillStyle = '#7a5a38';
  ctx.fillRect(-26, -6, 52, 40);
  ctx.fillStyle = '#b4503c';
  ctx.beginPath();
  ctx.moveTo(-34, -6);
  ctx.lineTo(0, -38);
  ctx.lineTo(34, -6);
  ctx.closePath();
  ctx.fill();
  const flicker = 0.75 + 0.25 * Math.sin(time * 5);
  ctx.fillStyle = `rgba(255,179,71,${flicker})`;
  ctx.beginPath();
  ctx.arc(-14, 14, 7, 0, Math.PI * 2);
  ctx.arc(14, 14, 7, 0, Math.PI * 2);
  ctx.fill();
  drawLantern(ctx, -34, -18, 0.8);
  drawLantern(ctx, 34, -18, 0.8);
}

function drawObservatory(ctx) {
  ctx.fillStyle = '#dfe6ea';
  ctx.fillRect(-24, -10, 48, 44);
  ctx.fillStyle = '#3f6d8e';
  ctx.beginPath();
  ctx.arc(0, -10, 26, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(-4, -52, 8, 14);
}

function drawMarket(ctx, time) {
  ctx.fillStyle = '#c98a3c';
  ctx.fillRect(-40, -34, 80, 10);
  ctx.fillStyle = '#efe3c2';
  for (let i = -1; i <= 1; i += 1) {
    ctx.fillRect(i * 26 - 10, -24, 20, 58);
  }
  ctx.fillStyle = '#c96a5a';
  ctx.beginPath();
  ctx.arc(-22, -40, 7, 0, Math.PI * 2);
  ctx.arc(0, -40, 7, 0, Math.PI * 2);
  ctx.arc(22, -40, 7, 0, Math.PI * 2);
  ctx.fill();
  const bob = Math.sin(time * 3) * 2;
  drawLantern(ctx, -30, -52 + bob, 0.7);
  drawLantern(ctx, 30, -52 - bob, 0.7);
}

function drawDepot(ctx, time) {
  ctx.fillStyle = '#8a6b4a';
  ctx.fillRect(-46, -8, 92, 42);
  ctx.fillStyle = '#5f4630';
  ctx.fillRect(-46, -8, 92, 8);
  ctx.fillStyle = '#c9a45a';
  ctx.fillRect(-36, 6, 20, 16);
  ctx.fillRect(-8, 6, 20, 16);
  ctx.fillRect(20, 6, 20, 16);
  ctx.fillStyle = '#b4503c';
  ctx.beginPath();
  ctx.moveTo(-50, -8);
  ctx.lineTo(0, -44);
  ctx.lineTo(50, -8);
  ctx.closePath();
  ctx.fill();
  const bob = Math.sin(time * 2) * 3;
  drawLantern(ctx, -52, -26 + bob, 0.8);
  drawLantern(ctx, 52, -26 - bob, 0.8);
}

function drawLantern(ctx, x, y, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(255,179,71,0.35)';
  ctx.beginPath();
  ctx.arc(0, 0, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.arc(0, 0, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8a4a1a';
  ctx.fillRect(-2, -12, 4, 4);
  ctx.restore();
}

function drawTreesAndRocks(ctx, world, time) {
  const items = [];
  for (const t of world.trees) items.push({ y: t.y, kind: 'tree', t });
  for (const r of world.rocks) items.push({ y: r.y, kind: 'rock', r });
  items.sort((a, b) => a.y - b.y);
  for (const item of items) {
    if (item.kind === 'tree') {
      const { x, y, size, pine, sway } = item.t;
      const lean = Math.sin(time * 0.9 + sway) * 1.5;
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      ctx.beginPath();
      ctx.ellipse(x + 3, y + size * 0.3, size * 0.7, size * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#6b4a2a';
      ctx.fillRect(x - 3, y - size * 0.2, 6, size * 0.5);
      if (pine) {
        ctx.fillStyle = PALETTE.leaf;
        for (let i = 0; i < 3; i += 1) {
          const w = size * (1 - i * 0.26);
          ctx.beginPath();
          ctx.moveTo(x - w / 2 + lean * i, y - size * 0.1 - i * size * 0.42);
          ctx.lineTo(x + lean * i, y - size * 0.55 - i * size * 0.42);
          ctx.lineTo(x + w / 2 + lean * i, y - size * 0.1 - i * size * 0.42);
          ctx.closePath();
          ctx.fill();
        }
      } else {
        ctx.fillStyle = PALETTE.leafLight;
        ctx.beginPath();
        ctx.arc(x + lean, y - size * 0.55, size * 0.62, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = PALETTE.leaf;
        ctx.beginPath();
        ctx.arc(x - size * 0.3 + lean, y - size * 0.35, size * 0.4, 0, Math.PI * 2);
        ctx.arc(x + size * 0.3 + lean, y - size * 0.35, size * 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      const { x, y, size } = item.r;
      ctx.fillStyle = PALETTE.rockDark;
      ctx.beginPath();
      ctx.ellipse(x, y, size, size * 0.6, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.beginPath();
      ctx.ellipse(x - size * 0.25, y - size * 0.2, size * 0.45, size * 0.22, 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawVillagers(ctx, world, time) {
  for (const v of world.villagers) {
    const wobble = Math.sin(time * 1.4 + v.wander) * 4;
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath();
    ctx.ellipse(v.x, v.y + 12, 10, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = v.colour;
    ctx.beginPath();
    ctx.arc(v.x, v.y + wobble * 0.2, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2c89b';
    ctx.beginPath();
    ctx.arc(v.x, v.y - 12 + wobble * 0.2, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3a2c1c';
    ctx.beginPath();
    ctx.arc(v.x, v.y - 15 + wobble * 0.2, 7, Math.PI, 0);
    ctx.fill();
  }
}

function drawGulls(ctx, world, time) {
  ctx.strokeStyle = 'rgba(40,50,60,0.8)';
  ctx.lineWidth = 2;
  for (const g of world.gulls) {
    const x = ((g.x + time * g.speed) % (WORLD.width + 200)) - 100;
    const y = g.y + Math.sin(time + g.phase) * 26;
    const flap = Math.sin(time * 6 + g.phase) * 5;
    ctx.beginPath();
    ctx.moveTo(x - g.size, y + flap);
    ctx.quadraticCurveTo(x, y - 4, x, y);
    ctx.quadraticCurveTo(x, y - 4, x + g.size, y + flap);
    ctx.stroke();
  }
}

function drawCycle(ctx, cycle) {
  ctx.save();
  ctx.translate(cycle.x, cycle.y);
  ctx.rotate(cycle.angle);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 8, 26, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2e3a4a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(-14, 4, 9, 0, Math.PI * 2);
  ctx.arc(16, 4, 9, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#e2574c';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-14, 4);
  ctx.lineTo(2, 4);
  ctx.lineTo(12, -8);
  ctx.stroke();
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.arc(20, -6, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawRoute(ctx, state) {
  const { player, quests, world } = state;
  const target = quests.parcels.find((p) => !p.delivered);
  if (!target || quests.done) return;
  const route = state.routeCache ?? [];
  if (route.length < 2) return;
  ctx.save();
  ctx.strokeStyle = HUD.route;
  ctx.lineWidth = 4;
  ctx.setLineDash([12, 10]);
  ctx.lineDashOffset = -state.routeDash;
  ctx.beginPath();
  route.forEach((pt, i) => (i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
  ctx.stroke();
  ctx.setLineDash([]);
  const end = route[route.length - 1];
  const pulse = 1 + 0.12 * Math.sin(state.time * 4);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(end.x, end.y, 16 * pulse, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  void world;
  void player;
}

function drawPlayer(ctx, player, time) {
  const bob = player.moving ? Math.sin(time * 12) * 2 : Math.sin(time * 2) * 1;
  ctx.save();
  ctx.translate(player.x, player.y + bob * 0.3);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 14, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(player.facing + Math.PI / 2);
  if (player.riding) {
    // Seated on the cycle: draw the rider above the frame.
    ctx.fillStyle = '#2e6d8e';
    ctx.fillRect(-8, -14, 16, 20);
    ctx.fillStyle = '#f2c89b';
    ctx.beginPath();
    ctx.arc(0, -20, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e2574c';
    ctx.beginPath();
    ctx.arc(0, -22, 9, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#ffb347';
    ctx.fillRect(-4, -6, 8, 8);
  } else {
    // On foot: a courier with a satchel and a red cap.
    ctx.fillStyle = '#2e6d8e';
    ctx.beginPath();
    ctx.arc(0, 0, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2c89b';
    ctx.beginPath();
    ctx.arc(0, -16, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e2574c';
    ctx.beginPath();
    ctx.arc(0, -18, 10, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#ffb347';
    ctx.fillRect(-10, -2, 9, 12);
    ctx.fillStyle = '#8a5a38';
    ctx.fillRect(-14, 2, 5, 8);
  }
  ctx.restore();
}

// ---- light: the day warms toward sunset as the timer runs down ----
export function sunHeight(state) {
  const t = state.elapsed / DAY.lengthSeconds;
  return DAY.startSun + (DAY.endSun - DAY.startSun) * Math.min(1, t);
}

function drawDusk(ctx, state) {
  const t = Math.min(1, state.elapsed / DAY.lengthSeconds);
  if (t < 0.45) return;
  const dusk = (t - 0.45) / 0.55;
  ctx.fillStyle = `rgba(255, 122, 61, ${0.16 * dusk})`;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  if (t > 0.75) {
    ctx.fillStyle = `rgba(24, 28, 74, ${0.22 * ((t - 0.75) / 0.25)})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
}

// ---- HUD: quest list, sun dial, minimap, prompts ----
function drawHud(ctx, state) {
  const { quests } = state;
  panel(ctx, 14, 12, 300, 34 + quests.parcels.length * 24);
  ctx.fillStyle = HUD.accent;
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('🏮 Ember Isles — Lantern Courier', 26, 36);
  quests.parcels.forEach((p, i) => {
    const y = 62 + i * 24;
    ctx.font = '14px sans-serif';
    ctx.fillStyle = p.delivered ? HUD.good : HUD.text;
    ctx.fillText(p.delivered ? '✓' : '○', 26, y);
    ctx.fillStyle = p.delivered ? HUD.muted : HUD.text;
    ctx.fillText(`Deliver to ${p.landmark.name}`, 48, y);
  });

  // The sun dial: how much daylight is left.
  const t = Math.min(1, state.elapsed / DAY.lengthSeconds);
  const left = Math.max(0, DAY.lengthSeconds - state.elapsed);
  const mm = Math.floor(left / 60);
  const ss = Math.floor(left % 60).toString().padStart(2, '0');
  panel(ctx, VIEW.width - 214, 12, 200, 64);
  ctx.fillStyle = HUD.text;
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText(`☀ ${mm}:${ss} of daylight`, VIEW.width - 202, 36);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(VIEW.width - 202, 46, 176, 8);
  ctx.fillStyle = t > 0.8 ? '#e2574c' : HUD.accent;
  ctx.fillRect(VIEW.width - 202, 46, 176 * (1 - t), 8);

  // The minimap and the bottom prompt hide while the full map is open,
  // so they never peek out from behind it.
  if (!state.mapOpen) drawMinimap(ctx, state, VIEW.width - 214, 88, 200, 146);
  if (!state.mapOpen) drawPrompt(ctx, state);

  if (state.screen === 'title') drawTitle(ctx, state);
  if (state.screen === 'win') drawWin(ctx, state);
  if (state.screen === 'lost') drawLost(ctx, state);
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = HUD.panel;
  ctx.strokeStyle = HUD.panelBorder;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
}

function drawPrompt(ctx, state) {
  const { player, quests } = state;
  let text = '';
  if (state.nearDeliver) text = 'Press E — deliver the lantern parcel';
  else if (!player.riding && state.nearCycle) text = 'Press E — mount the gull-cycle (faster!)';
  else if (player.riding) text = 'E — dismount   •   M — full map   •   Click the map to set a waypoint';
  else text = 'WASD / arrows — walk   •   E — interact   •   M — full map';
  ctx.font = '14px sans-serif';
  const w = ctx.measureText(text).width + 28;
  panel(ctx, (VIEW.width - w) / 2, VIEW.height - 44, w, 32);
  ctx.fillStyle = HUD.text;
  ctx.textAlign = 'center';
  ctx.fillText(text, VIEW.width / 2, VIEW.height - 23);
}

function drawMinimap(ctx, state, x, y, w, h) {
  const { world, player, quests } = state;
  panel(ctx, x, y, w, h);
  const sx = (w - 16) / WORLD.width;
  const sy = (h - 16) / WORLD.height;
  const ox = x + 8;
  const oy = y + 8;
  ctx.save();
  ctx.beginPath();
  ctx.rect(ox, oy, w - 16, h - 16);
  ctx.clip();
  ctx.fillStyle = PALETTE.waterDeep;
  ctx.fillRect(ox, oy, w - 16, h - 16);
  // Land, roughly: grass where the terrain is not water.
  for (let cy = 0; cy < world.rows; cy += 2) {
    for (let cx = 0; cx < world.cols; cx += 2) {
      const kind = world.tileAt(cx, cy);
      if (kind === T.WATER) continue;
      ctx.fillStyle = kind === T.FOREST ? PALETTE.forest : kind === T.MOUNTAIN || kind === T.ROCK ? PALETTE.rock : kind === T.SAND ? PALETTE.sand : PALETTE.grass;
      ctx.fillRect(ox + cx * WORLD.tile * sx, oy + cy * WORLD.tile * sy, WORLD.tile * sx * 2 + 1, WORLD.tile * sy * 2 + 1);
    }
  }
  // Roads, route, landmarks, player.
  ctx.strokeStyle = PALETTE.road;
  ctx.lineWidth = 2;
  ctx.beginPath();
  world.roadPoints.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(ox + px * sx, oy + py * sy) : ctx.lineTo(ox + px * sx, oy + py * sy)));
  ctx.closePath();
  ctx.stroke();
  const route = state.routeCache ?? [];
  if (route.length > 1 && !quests.done) {
    ctx.strokeStyle = HUD.route;
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    route.forEach((pt, i) => (i === 0 ? ctx.moveTo(ox + pt.x * sx, oy + pt.y * sy) : ctx.lineTo(ox + pt.x * sx, oy + pt.y * sy)));
    ctx.stroke();
    ctx.setLineDash([]);
  }
  for (const lm of LANDMARKS) {
    const done = quests.parcels.find((p) => p.landmark.id === lm.id)?.delivered;
    ctx.fillStyle = lm.id === 'depot' ? '#ffffff' : done ? HUD.good : HUD.accent;
    ctx.beginPath();
    ctx.arc(ox + lm.x * sx, oy + lm.y * sy, lm.id === 'depot' ? 4 : 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,26,34,0.8)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  if (player.waypoint) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ox + player.waypoint.x * sx, oy + player.waypoint.y * sy, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = HUD.playerDot;
  ctx.strokeStyle = '#20242c';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(ox + player.x * sx, oy + player.y * sy, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = HUD.text;
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('MAP — click to set a waypoint', x + 10, y + h - 8);
}

function drawMapOverlay(ctx, state) {
  const { world, player, quests } = state;
  ctx.fillStyle = 'rgba(12, 16, 22, 0.82)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const mw = 980;
  const mh = 600;
  const mx = (VIEW.width - mw) / 2;
  const my = 52;
  panel(ctx, mx, my, mw, mh + 8);
  const sx = (mw - 40) / WORLD.width;
  const sy = mh / WORLD.height;
  const ox = mx + 20;
  const oy = my + 4;
  ctx.save();
  ctx.beginPath();
  ctx.rect(ox, oy, mw - 40, mh);
  ctx.clip();
  ctx.fillStyle = PALETTE.waterDeep;
  ctx.fillRect(ox, oy, mw - 40, mh);
  for (let cy = 0; cy < world.rows; cy += 1) {
    for (let cx = 0; cx < world.cols; cx += 1) {
      const kind = world.tileAt(cx, cy);
      if (kind === T.WATER) continue;
      ctx.fillStyle = kind === T.FOREST ? PALETTE.forest : kind === T.MOUNTAIN || kind === T.ROCK ? PALETTE.rock : kind === T.SAND ? PALETTE.sand : PALETTE.grass;
      ctx.fillRect(ox + cx * WORLD.tile * sx, oy + cy * WORLD.tile * sy, WORLD.tile * sx + 1, WORLD.tile * sy + 1);
    }
  }
  ctx.strokeStyle = PALETTE.road;
  ctx.lineWidth = 3;
  ctx.beginPath();
  world.roadPoints.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(ox + px * sx, oy + py * sy) : ctx.lineTo(ox + px * sx, oy + py * sy)));
  ctx.closePath();
  ctx.stroke();
  const route = state.routeCache ?? [];
  if (route.length > 1 && !quests.done) {
    ctx.strokeStyle = HUD.route;
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    route.forEach((pt, i) => (i === 0 ? ctx.moveTo(ox + pt.x * sx, oy + pt.y * sy) : ctx.lineTo(ox + pt.x * sx, oy + pt.y * sy)));
    ctx.stroke();
    ctx.setLineDash([]);
  }
  for (const lm of LANDMARKS) {
    const done = quests.parcels.find((p) => p.landmark.id === lm.id)?.delivered;
    ctx.fillStyle = lm.id === 'depot' ? '#ffffff' : done ? HUD.good : HUD.accent;
    ctx.beginPath();
    ctx.arc(ox + lm.x * sx, oy + lm.y * sy, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#20242c';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'left';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(20,26,34,0.85)';
    ctx.strokeText(lm.name, ox + lm.x * sx + 12, oy + lm.y * sy + 5);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(lm.name, ox + lm.x * sx + 12, oy + lm.y * sy + 5);
  }
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#20242c';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(ox + player.x * sx, oy + player.y * sy, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = HUD.text;
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('THE EMBER ISLES — press M to close', VIEW.width / 2, my + mh + 32);
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(12, 16, 22, 0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 54px Georgia, serif';
  ctx.fillText('Ember Isles', VIEW.width / 2, 240);
  ctx.fillStyle = '#f5efe0';
  ctx.font = '28px Georgia, serif';
  ctx.fillText('— Lantern Courier —', VIEW.width / 2, 282);
  ctx.font = '17px sans-serif';
  ctx.fillStyle = '#e8e0cc';
  ctx.fillText('Five lantern parcels. Five far landmarks. One sunset.', VIEW.width / 2, 330);
  ctx.fillText('Walk the roads or ride the gull-cycle — deliver them all before dark.', VIEW.width / 2, 356);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('Press ENTER or click to begin', VIEW.width / 2, 420);
  ctx.fillStyle = '#c9c2ae';
  ctx.font = '14px sans-serif';
  ctx.fillText('WASD / arrows to move · E to deliver and mount · M for the full map · click the map for a waypoint', VIEW.width / 2, 452);
  void state;
}

function drawWin(ctx, state) {
  ctx.fillStyle = 'rgba(12, 16, 22, 0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#8fd07a';
  ctx.font = 'bold 44px Georgia, serif';
  ctx.fillText('Every lantern delivered!', VIEW.width / 2, 300);
  ctx.fillStyle = '#f5efe0';
  ctx.font = '20px sans-serif';
  const left = Math.max(0, Math.round(state.quests.timeLeftOnFinish));
  ctx.fillText(`All five landmarks lit with ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')} of daylight to spare.`, VIEW.width / 2, 348);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText('Press R to play again', VIEW.width / 2, 396);
}

function drawLost(ctx) {
  ctx.fillStyle = 'rgba(12, 16, 22, 0.65)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e2574c';
  ctx.font = 'bold 44px Georgia, serif';
  ctx.fillText('The sun has set…', VIEW.width / 2, 300);
  ctx.fillStyle = '#f5efe0';
  ctx.font = '20px sans-serif';
  ctx.fillText('The lanterns went undelivered. The isles will wait for tomorrow.', VIEW.width / 2, 348);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText('Press R to try again', VIEW.width / 2, 396);
}
