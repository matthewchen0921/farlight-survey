// The game's rules and state, with no drawing and no browser in it: the ship, the galaxy,
// scanning, mining, fuel, hull, the discovery log and the win condition. step() advances one
// fixed step and returns what happened as bit flags, so the caller can react (sound, speech)
// without the world knowing about screens or sound. Nothing here allocates after createWorld
// returns, except the log's short strings.

import { ASTEROID, LASER, SCORE, SCAN, SHIP, STATION, STRANDED_SECONDS, VIEW, WORLD } from './config.js';
import { createGalaxy, scanTargets } from './galaxy.js';
import { createShip, resetShip, stepShip, shipSpeed, distanceTo } from './ship.js';

export const EVENT_DISCOVERY = 1;
export const EVENT_ORE = 2;
export const EVENT_HIT = 4;
export const EVENT_OVER = 8;
export const EVENT_WIN = 16;
export const EVENT_FUEL_LOW = 32;
export const EVENT_DOCK = 64;
export const EVENT_LASER = 128;

const LOG_MAX = 8;
const PICKUP_MAGNET = 150;
const PICKUP_COLLECT = 28;

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

export function createWorld(random) {
  const galaxy = createGalaxy(random);
  const ship = createShip(galaxy.station.x + 120, galaxy.station.y + 60);
  const projectiles = [];
  for (let i = 0; i < 24; i += 1) projectiles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0 });
  const pickups = [];
  for (let i = 0; i < 48; i += 1) pickups.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, ore: 1 });

  const state = {
    galaxy, ship, projectiles, pickups,
    camera: { x: ship.x - VIEW.width / 2, y: ship.y - VIEW.height / 2 },
    score: 0, ore: 0, elapsed: 0,
    log: [],
    scanTarget: null, scanProgress: 0,
    fuelDepots: new Set(),
    revealedSystems: new Set(),
    relicFound: false,
    discovered: 0,
    totalPlanets: galaxy.planets.length,
    waypoint: null,
    laserCooldown: 0,
    respawnTimer: 0,
    strandedTimer: 0,
    fuelLowWarned: false,
    docked: false,
    scooping: false,
    complete: false,
    over: false,
    overReason: '',
  };

  function addLog(text, kind) {
    state.log.push({ t: formatTime(state.elapsed), text, kind: kind || 'info' });
    if (state.log.length > LOG_MAX) state.log.shift();
  }

  function reset() {
    const fresh = createGalaxy(random);
    state.galaxy.stars = fresh.stars;
    state.galaxy.systems = fresh.systems;
    state.galaxy.planets = fresh.planets;
    state.galaxy.derelicts = fresh.derelicts;
    state.galaxy.station = fresh.station;
    state.galaxy.asteroids = fresh.asteroids;
    resetShip(ship, fresh.station.x + 120, fresh.station.y + 60);
    for (const p of projectiles) p.active = false;
    for (const p of pickups) p.active = false;
    state.camera.x = ship.x - VIEW.width / 2;
    state.camera.y = ship.y - VIEW.height / 2;
    state.score = 0;
    state.ore = 0;
    state.elapsed = 0;
    state.log = [];
    state.scanTarget = null;
    state.scanProgress = 0;
    state.fuelDepots = new Set();
    state.revealedSystems = new Set();
    state.relicFound = false;
    state.discovered = 0;
    state.totalPlanets = fresh.planets.length;
    state.waypoint = null;
    state.laserCooldown = 0;
    state.respawnTimer = 0;
    state.strandedTimer = 0;
    state.fuelLowWarned = false;
    state.docked = false;
    state.scooping = false;
    state.complete = false;
    state.over = false;
    state.overReason = '';
    addLog('Farlight Survey launched from Helios Gate. Chart every planet in the Reach.', 'good');
  }

  function nearestScannable() {
    let best = null;
    let bestDist = Infinity;
    for (const target of scanTargets(state.galaxy)) {
      if (target.scanned) continue;
      const d = distanceTo(ship, target.x, target.y) - target.radius;
      if (d < SCAN.range && d < bestDist) {
        best = target;
        bestDist = d;
      }
    }
    return best;
  }

  function applyDiscovery(target) {
    target.scanned = true;
    const effect = target.discovery.effect;
    let extra = '';
    state.score += SCORE.discovery;
    if (effect === 'ore') {
      state.ore += 20;
      extra = ' Ore cache secured: +20 ore.';
    } else if (effect === 'salvage') {
      state.ore += 30;
      extra = ' Salvaged 30 ore from the hold.';
    } else if (effect === 'fuel') {
      state.fuelDepots.add(target.id);
      extra = ' Fuel depot marked — refuel here any time.';
    } else if (effect === 'beacon') {
      state.revealedSystems.add(target.system);
      extra = ' Survey beacon: the whole system is marked on your map.';
    } else if (effect === 'relic') {
      state.relicFound = true;
      state.score += SCORE.relic;
      extra = ' THE FIRST LIGHT RELIC — +500.';
    }
    if (!target.derelict) state.discovered += 1;
    addLog(`${target.discovery.title} — ${target.name}.${extra}`, 'good');
    return EVENT_DISCOVERY;
  }

  function freeProjectile() {
    for (const p of projectiles) if (!p.active) return p;
    return null;
  }

  function freePickup() {
    for (const p of pickups) if (!p.active) return p;
    return null;
  }

  function spawnOre(x, y, count) {
    for (let i = 0; i < count; i += 1) {
      const p = freePickup();
      if (!p) return;
      const angle = random() * Math.PI * 2;
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * 40;
      p.vy = Math.sin(angle) * 40;
      p.ore = 1;
    }
  }

  function fireLaser(targetX, targetY) {
    const p = freeProjectile();
    if (!p) return 0;
    const angle = Math.atan2(targetY - ship.y, targetX - ship.x);
    p.active = true;
    p.x = ship.x + Math.cos(ship.angle) * (SHIP.radius + 6);
    p.y = ship.y + Math.sin(ship.angle) * (SHIP.radius + 6);
    p.vx = Math.cos(angle) * LASER.speed;
    p.vy = Math.sin(angle) * LASER.speed;
    p.life = LASER.life;
    state.laserCooldown = LASER.cooldown;
    return EVENT_LASER;
  }

  /**
   * One fixed step. `controls` is { turn, thrust, brake, scan, fire, fireX, fireY }.
   * With `harmless` set (the title screen's backdrop) the asteroids drift and nothing
   * scores, breaks or ends.
   */
  function step(dt, controls, harmless) {
    let events = 0;
    if (harmless) {
      for (const rock of state.galaxy.asteroids) {
        rock.x += rock.vx * dt;
        rock.y += rock.vy * dt;
        rock.angle += rock.spin * dt;
      }
      return 0;
    }
    state.elapsed += dt;
    if (state.laserCooldown > 0) state.laserCooldown -= dt;

    stepShip(ship, dt, controls);

    // Docking at Helios Gate refuels the ship and patches the hull.
    const stationDist = distanceTo(ship, state.galaxy.station.x, state.galaxy.station.y);
    state.docked = stationDist < STATION.dockRadius;
    if (state.docked) {
      if (ship.fuel < SHIP.fuelMax || ship.hull < SHIP.hullMax) events |= EVENT_DOCK;
      ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + STATION.refuelRate * dt);
      ship.hull = Math.min(SHIP.hullMax, ship.hull + STATION.repairRate * dt);
    }

    // Scooping fuel: gas giants, and any planet whose discovery marked a depot.
    state.scooping = false;
    for (const planet of state.galaxy.planets) {
      const scoopable = planet.type === 'gas' || state.fuelDepots.has(planet.id);
      if (!scoopable) continue;
      if (distanceTo(ship, planet.x, planet.y) < planet.radius + 110) {
        ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + STATION.gasScoopRate * dt);
        state.scooping = true;
      }
    }

    // Scanning: hold the scan key near an unscanned site.
    const target = nearestScannable();
    if (controls.scan && target) {
      if (state.scanTarget !== target) {
        state.scanTarget = target;
        state.scanProgress = 0;
      }
      state.scanProgress += dt / SCAN.seconds;
      if (state.scanProgress >= 1) {
        events |= applyDiscovery(target);
        state.scanTarget = null;
        state.scanProgress = 0;
        if (state.discovered >= state.totalPlanets && !state.complete) {
          state.complete = true;
          state.score += SCORE.complete;
          addLog(`SURVEY COMPLETE — all ${state.totalPlanets} planets charted. Return to Helios Gate a hero.`, 'good');
          events |= EVENT_WIN;
        }
      }
    } else {
      state.scanTarget = null;
      state.scanProgress = 0;
    }

    // Mining laser.
    if (controls.fire && state.laserCooldown <= 0) {
      events |= fireLaser(controls.fireX, controls.fireY);
    }

    // Projectiles fly and crack asteroids into ore.
    for (const p of projectiles) {
      if (!p.active) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) { p.active = false; continue; }
      for (const rock of state.galaxy.asteroids) {
        if (!rock.active) continue;
        if (Math.hypot(p.x - rock.x, p.y - rock.y) < rock.radius + 4) {
          p.active = false;
          rock.active = false;
          state.respawnTimer = ASTEROID.respawnSeconds;
          spawnOre(rock.x, rock.y, ASTEROID.oreMin + Math.floor(random() * (ASTEROID.oreMax - ASTEROID.oreMin + 1)));
          break;
        }
      }
    }

    // Asteroids drift; a rock that wanders too far from its belt turns back.
    for (const rock of state.galaxy.asteroids) {
      if (!rock.active) continue;
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.angle += rock.spin * dt;
      if (rock.belt) {
        const dx = rock.x - rock.belt.x;
        const dy = rock.y - rock.belt.y;
        const d = Math.hypot(dx, dy);
        if (d > rock.belt.radius * 1.5) {
          rock.vx -= (dx / d) * 12 * dt;
          rock.vy -= (dy / d) * 12 * dt;
        }
      }
      // A rock that hits the ship dents the hull and bounces off.
      if (ship.invulnerable <= 0 && Math.hypot(rock.x - ship.x, rock.y - ship.y) < rock.radius + SHIP.radius) {
        ship.hull -= ASTEROID.hitDamage;
        ship.invulnerable = 1;
        const push = Math.atan2(ship.y - rock.y, ship.x - rock.x);
        ship.vx += Math.cos(push) * 160;
        ship.vy += Math.sin(push) * 160;
        rock.vx -= Math.cos(push) * 60;
        rock.vy -= Math.sin(push) * 60;
        addLog(`Hull hit by an asteroid — ${Math.max(0, Math.round(ship.hull))} hull left.`, 'info');
        events |= EVENT_HIT;
        if (ship.hull <= 0) {
          ship.hull = 0;
          state.over = true;
          state.overReason = 'destroyed';
          return events | EVENT_OVER;
        }
      }
    }

    // A destroyed asteroid is replaced after a while, so the belts never run dry.
    if (state.respawnTimer > 0) {
      state.respawnTimer -= dt;
      if (state.respawnTimer <= 0) {
        for (const rock of state.galaxy.asteroids) {
          if (rock.active) continue;
          const belt = rock.belt;
          if (!belt) { rock.active = true; break; }
          const angle = random() * Math.PI * 2;
          rock.x = belt.x + Math.cos(angle) * belt.radius;
          rock.y = belt.y + Math.sin(angle) * belt.radius;
          rock.vx = Math.cos(angle + Math.PI / 2) * 14;
          rock.vy = Math.sin(angle + Math.PI / 2) * 14;
          rock.active = true;
          break;
        }
      }
    }

    // Ore pickups drift, then magnet in and pay out.
    for (const p of pickups) {
      if (!p.active) continue;
      const d = Math.hypot(ship.x - p.x, ship.y - p.y);
      if (d < PICKUP_MAGNET) {
        p.vx += ((ship.x - p.x) / d) * 420 * dt;
        p.vy += ((ship.y - p.y) / d) * 420 * dt;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (d < PICKUP_COLLECT) {
        p.active = false;
        state.ore += p.ore;
        state.score += SCORE.ore * p.ore;
        events |= EVENT_ORE;
      }
    }

    // Fuel warnings, and the stranded clock.
    if (ship.fuel < 20 && !state.fuelLowWarned) {
      state.fuelLowWarned = true;
      addLog('Fuel low — find a gas giant, a depot, or Helios Gate.', 'info');
      events |= EVENT_FUEL_LOW;
    }
    if (ship.fuel >= 25) state.fuelLowWarned = false;
    if (ship.fuel <= 0 && shipSpeed(ship) < 25 && !state.docked) {
      state.strandedTimer += dt;
      if (state.strandedTimer > STRANDED_SECONDS) {
        state.over = true;
        state.overReason = 'stranded';
        return events | EVENT_OVER;
      }
    } else {
      state.strandedTimer = 0;
    }

    // The camera follows the ship and stays inside the galaxy.
    state.camera.x = Math.min(WORLD.width - VIEW.width, Math.max(0, ship.x - VIEW.width / 2));
    state.camera.y = Math.min(WORLD.height - VIEW.height, Math.max(0, ship.y - VIEW.height / 2));
    return events;
  }

  function setWaypoint(x, y) {
    state.waypoint = { x, y };
  }

  reset();
  return { state, reset, step, setWaypoint, addLog, formatTime };
}
