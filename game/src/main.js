// Ember Isles — Lantern Courier: the game itself. One state object holds
// the world, the courier, the quests and the clock; the loop steps the
// simulation at a fixed rate and draws every animation frame. Screens:
// title -> play -> win / lost, with R to start again.
import { VIEW, WORLD, DAY, LANDMARKS } from './config.js';
import { buildWorld } from './world.js';
import { createPlayer, stepPlayer, toggleCycle, nearCycle } from './player.js';
import { createQuests, tryDeliver, nearestUndelivered, routeTo } from './quests.js';
import { createRenderer, drawGame, updateCamera, sunHeight } from './render.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');

function newState() {
  const world = buildWorld();
  const player = createPlayer();
  const quests = createQuests();
  const renderer = createRenderer(world);
  const state = {
    world,
    player,
    quests,
    renderer,
    screen: 'title',
    elapsed: 0,
    time: 0,
    mapOpen: false,
    routeCache: [],
    routeDash: 0,
    nearCycle: false,
    nearDeliver: false,
    audio: createAudio(),
    refreshRoute() {
      const target = nearestUndelivered(this.quests, this.player.x, this.player.y);
      this.routeCache = target
        ? routeTo(this.world, this.player.x, this.player.y, target.landmark)
        : [];
    },
  };
  state.refreshRoute();
  updateCamera(renderer, player, 1);
  return state;
}

let state = newState();

function reset() {
  state = newState();
  state.screen = 'play';
  state.audio.unlock();
  state.audio.startWind();
}

const input = createInput(canvas, {
  onKey(key) {
    if (key === 'enter' && state.screen === 'title') {
      state.screen = 'play';
      state.audio.unlock();
      state.audio.startWind();
      return;
    }
    if (key === 'r' && (state.screen === 'win' || state.screen === 'lost')) {
      reset();
      return;
    }
    if (state.screen !== 'play') return;
    if (key === 'm') {
      state.mapOpen = !state.mapOpen;
      state.audio.click();
      return;
    }
    if (key === 'e') {
      const delivered = tryDeliver(state.quests, state.player, DAY.lengthSeconds - state.elapsed);
      if (delivered) {
        state.audio.chime();
        state.refreshRoute();
        if (state.quests.done) {
          state.screen = 'win';
          state.audio.fanfare();
        }
        return;
      }
      const result = toggleCycle(state.player);
      if (result === 'on' || result === 'off') state.audio.mount();
      state.refreshRoute();
    }
  },
  onClick(x, y) {
    if (state.screen === 'title') {
      state.screen = 'play';
      state.audio.unlock();
      state.audio.startWind();
      return;
    }
    if (state.screen !== 'play') return;
    // A click on the minimap (top-right) or the full map drops a waypoint.
    const mw = 200;
    const mh = 146;
    const mx = VIEW.width - 214;
    const my = 88;
    if (!state.mapOpen && x >= mx && x <= mx + mw && y >= my && y <= my + mh) {
      const wx = ((x - (mx + 8)) / (mw - 16)) * WORLD.width;
      const wy = ((y - (my + 8)) / (mh - 16)) * WORLD.height;
      state.player.waypoint = { x: wx, y: wy };
      state.audio.click();
      return;
    }
    if (state.mapOpen) {
      const mapW = 980;
      const mapH = 600;
      const ox = (VIEW.width - mapW) / 2 + 20;
      const oy = 52 + 4;
      if (x >= ox && x <= ox + mapW - 40 && y >= oy && y <= oy + mapH) {
        const wx = ((x - ox) / (mapW - 40)) * WORLD.width;
        const wy = ((y - oy) / mapH) * WORLD.height;
        state.player.waypoint = { x: wx, y: wy };
        state.mapOpen = false;
        state.audio.click();
      }
    }
  },
});

// ---- the loop: fixed-step simulation, draw every frame ----
let last = performance.now();
let acc = 0;
const STEP = 1 / 60;

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (state.screen === 'play') {
    acc += dt;
    while (acc >= STEP) {
      acc -= STEP;
      step(state, STEP);
    }
  } else {
    // The title screen still breathes: gulls fly, the windmill turns.
    state.time += dt;
  }
  drawGame(ctx, state.renderer, state);
  requestAnimationFrame(frame);
}

function step(s, dt) {
  s.elapsed += dt;
  s.time += dt;
  s.routeDash += dt * 26;
  const move = input.moveVector();
  stepPlayer(s.player, s.world, move, dt);
  updateCamera(s.renderer, s.player, dt);
  // Villagers wander around their home landmark.
  for (const v of s.world.villagers) {
    v.wander += dt;
    v.angle += Math.sin(v.wander * 0.7) * dt * 0.8;
    const nx = v.x + Math.cos(v.angle) * v.speed * dt;
    const ny = v.y + Math.sin(v.angle) * v.speed * dt;
    const dh = Math.hypot(nx - v.homeX, ny - v.homeY);
    if (dh < 220) {
      v.x = nx;
      v.y = ny;
    } else {
      v.angle += Math.PI * 0.9;
    }
  }
  s.nearCycle = !s.player.riding && nearCycle(s.player);
  s.nearDeliver = nearestUndelivered(s.quests, s.player.x, s.player.y) !== null
    && s.quests.parcels.some((p) => !p.delivered
      && Math.hypot(p.landmark.x - s.player.x, p.landmark.y - s.player.y) < 110);
  // The route line follows the courier, so refresh it as they move.
  if (Math.floor(s.time * 2) !== Math.floor((s.time - dt) * 2)) s.refreshRoute();
  if (s.elapsed >= DAY.lengthSeconds && !s.quests.done) {
    s.screen = 'lost';
  }
  void sunHeight;
}

// A ?shot= name stages a screenshot scene instead of the title screen.
const shot = new URLSearchParams(location.search).get('shot');
if (shot) stageShot(state, shot);

requestAnimationFrame(frame);

// Keep the canvas crisp on a hidpi display without changing its layout size.
function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();
