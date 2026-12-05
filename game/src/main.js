// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The
// game moves between five screens: title, play, paused, game over and survey complete.
//
// ?seed=N fixes the galaxy. ?shot=cover|explore|scan|complete (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.

import { BEST_KEY, MINIMAP, STEP, VIEW, WORLD } from './config.js';
import { createRandom } from './random.js';
import { EVENT_DISCOVERY, EVENT_HIT, EVENT_LASER, EVENT_ORE, EVENT_OVER, EVENT_WIN, createWorld } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN, createRenderer } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

/** Canvas-relative CSS pixels to logical view pixels, undoing the renderer's letterbox. */
function toView(x, y) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / VIEW.width, rect.height / VIEW.height);
  const offsetX = (rect.width - VIEW.width * scale) / 2;
  const offsetY = (rect.height - VIEW.height * scale) / 2;
  return { x: (x - offsetX) / scale, y: (y - offsetY) / scale };
}

/** Logical view pixels to galaxy coordinates, through the camera. */
function toWorld(x, y) {
  const v = toView(x, y);
  return { x: v.x + world.state.camera.x, y: v.y + world.state.camera.y };
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, null, performance.now() / 1000);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, toWorld);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let lastScanTick = 0;
  let wasDocked = false;

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    audio.unlock();
    audio.pad(false);
    world.reset();
    accumulator = 0;
    lastScanTick = 0;
    wasDocked = false;
    screen = SCREEN_PLAY;
    announce('Playing. Chart every planet in the Veridia Reach.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    audio.thrust(false);
    audio.lose();
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(`Mission failed. Score ${world.state.score}. Best ${best}.`);
  }

  function winGame() {
    screen = SCREEN_WIN;
    audio.thrust(false);
    audio.win();
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(`Survey complete. Score ${world.state.score}. Best ${best}.`);
  }

  /** A click on the minimap sets a nav waypoint there. */
  function handleClick() {
    const click = input.takeClick();
    if (!click || screen !== SCREEN_PLAY) return;
    const v = toView(click.x, click.y);
    const mx = VIEW.width - MINIMAP.width - MINIMAP.margin;
    const my = MINIMAP.margin;
    if (v.x >= mx && v.x <= mx + MINIMAP.width && v.y >= my && v.y <= my + MINIMAP.height) {
      world.setWaypoint(((v.x - mx) / MINIMAP.width) * WORLD.width, ((v.y - my) / MINIMAP.height) * WORLD.height);
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM) {
      audio.unlock();
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN) startGame();
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        audio.thrust(false);
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { turn: 0, thrust: false, brake: false, scan: false, fire: false, fireX: 0, fireY: 0 }, true);
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    handleClick();
    const controls = input.controls();
    const events = world.step(STEP, controls, false);
    audio.thrust(world.state.ship.thrusting);
    if (world.state.scanTarget) {
      if (world.state.elapsed - lastScanTick > 0.5) {
        lastScanTick = world.state.elapsed;
        audio.scanTick();
      }
    }
    if (events & EVENT_DISCOVERY) {
      audio.discovery();
      announce(world.state.log[world.state.log.length - 1]?.text ?? 'Discovery logged.');
    }
    if (events & EVENT_ORE) audio.ore();
    if (events & EVENT_HIT) audio.hit();
    if (events & EVENT_LASER) audio.laser();
    if (world.state.docked && !wasDocked) audio.dock();
    wasDocked = world.state.docked;
    if (events & EVENT_WIN) winGame();
    else if (events & EVENT_OVER) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    const mouse = screen === SCREEN_PLAY ? toView(input.mouse().x, input.mouse().y) : null;
    renderer.draw(world.state, screen, best, mouse, now / 1000);
  }

  // Leaving the tab pauses a running game rather than letting the ship drift unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      audio.thrust(false);
      announce('Paused.');
    }
  });

  audio.pad(true);
  announce('Farlight Survey. Press Space or click to launch.');
  // A handle for headless playtests (and curious pilots): the live world state.
  window.__farlight = { world, get screen() { return screen; } };
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
