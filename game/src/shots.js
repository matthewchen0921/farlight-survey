// The screenshot scenes behind ?shot=cover|explore|scan|complete. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a simple autopilot
// (turn toward the nearest unscanned planet, thrust when lined up, scan when in range), so
// the frame is what a short game really looks like and the same seed always gives the same
// frame. The complete scene stages the finished state directly, as a camp is staged in
// other games: every planet marked scanned, the log written, the score counted.

import { SCAN, STEP } from './config.js';
import { scanTargets } from './galaxy.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const COVER_SECONDS = 10;
const EXPLORE_SECONDS = 45;
const SCAN_LIMIT_SECONDS = 150;

/** Angle difference wrapped to (-PI, PI]. */
function angleDiff(target, current) {
  let d = target - current;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d <= -Math.PI) d += Math.PI * 2;
  return d;
}

/** Steer toward the nearest unscanned site and scan it when close enough. */
function autopilot(state) {
  const ship = state.ship;
  let best = null;
  let bestDist = Infinity;
  for (const target of scanTargets(state.galaxy)) {
    if (target.scanned) continue;
    const d = Math.hypot(target.x - ship.x, target.y - ship.y);
    if (d < bestDist) {
      best = target;
      bestDist = d;
    }
  }
  if (!best) return { turn: 0, thrust: false, brake: false, scan: false, fire: false, fireX: 0, fireY: 0 };
  const desired = Math.atan2(best.y - ship.y, best.x - ship.x);
  const diff = angleDiff(desired, ship.angle);
  const inRange = bestDist < best.radius + SCAN.range;
  // Cruise at ~240: thrust only up to cruising speed, then coast — the tank is finite,
  // and a pilot who burns the whole tank crossing the Reach ends up adrift.
  const speed = Math.hypot(ship.vx, ship.vy);
  return {
    turn: Math.abs(diff) < 0.12 ? 0 : diff > 0 ? 1 : -1,
    thrust: !inRange && Math.abs(diff) < 0.6 && speed < 240,
    brake: inRange,
    scan: inRange,
    fire: false,
    fireX: best.x,
    fireY: best.y,
  };
}

/**
 * Set `world` to the named scene (cover, explore, scan or complete) and return the screen
 * to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  const state = world.state;
  world.reset();
  if (name === 'complete') {
    for (const planet of state.galaxy.planets) {
      if (!planet.scanned) {
        planet.scanned = true;
        state.discovered += 1;
        state.score += 150;
      }
    }
    state.relicFound = true;
    state.score += 500 + 1000;
    state.ore = 46;
    state.elapsed = 1187;
    state.ship.x = state.galaxy.station.x + 120;
    state.ship.y = state.galaxy.station.y + 60;
    state.ship.fuel = 62;
    state.ship.hull = 88;
    world.addLog('THE FIRST LIGHT RELIC — Tarn\u2019s Mirror. +500.', 'good');
    world.addLog('SURVEY COMPLETE — all 19 planets charted. Return to Helios Gate a hero.', 'good');
    state.complete = true;
    return { screen: SCREEN_WIN, best: state.score };
  }
  if (name === 'scan') {
    for (let i = 0; i < SCAN_LIMIT_SECONDS / STEP; i += 1) {
      world.step(STEP, autopilot(state), false);
      if (state.scanTarget && state.scanProgress > 0.45) break;
      if (state.over) break;
    }
    return { screen: SCREEN_PLAY, best: Math.max(state.score, 320) };
  }
  const seconds = name === 'explore' ? EXPLORE_SECONDS : COVER_SECONDS;
  for (let i = 0; i < seconds / STEP; i += 1) {
    world.step(STEP, autopilot(state), false);
    if (state.over) break;
  }
  if (name === 'explore') return { screen: SCREEN_PLAY, best: state.score };
  if (state.over) return { screen: SCREEN_OVER, best: state.score };
  return { screen: SCREEN_TITLE, best: 0 };
}
