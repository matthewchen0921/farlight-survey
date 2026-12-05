// Everything the player sees: the starfield, the systems and planets, the ship, the HUD
// (fuel, hull, ore, score, survey progress), the minimap with its fog of war, the discovery
// log, and the title, pause, game-over and survey-complete screens. All art is drawn on
// the canvas — no images, no network.

import { FONT, LABEL_OFFSET, MINIMAP, PALETTE, PLANET_TYPES, SCAN, VIEW, WORLD } from './config.js';
import { shipSpeed } from './ship.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

function clamp(v, min, max) {
  return Math.min(max, Math.max(min, v));
}

function bar(ctx, x, y, w, h, frac, color, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x + 1, y + 1, Math.max(0, (w - 2) * clamp(frac, 0, 1)), h - 2);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `600 12px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 6, y + h / 2 + 0.5);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    scale = Math.min(w / VIEW.width, h / VIEW.height) * dpr;
    offsetX = (canvas.width - VIEW.width * scale) / 2;
    offsetY = (canvas.height - VIEW.height * scale) / 2;
  }
  resize();
  window.addEventListener('resize', resize);

  function drawStarfield(state, time) {
    const cam = state.camera;
    ctx.fillStyle = PALETTE.space;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    for (const star of state.galaxy.stars) {
      const sx = star.x - cam.x * star.layer;
      const sy = star.y - cam.y * star.layer;
      const wx = ((sx % VIEW.width) + VIEW.width) % VIEW.width;
      const wy = ((sy % VIEW.height) + VIEW.height) % VIEW.height;
      const tw = 0.55 + 0.45 * Math.sin(time * 1.7 + star.twinkle);
      ctx.globalAlpha = tw;
      ctx.fillStyle = PALETTE.star;
      ctx.fillRect(wx, wy, star.size, star.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawSystem(state, system, time, labels) {
    const cam = state.camera;
    const x = system.x - cam.x;
    const y = system.y - cam.y;
    const glow = ctx.createRadialGradient(x, y, 4, x, y, system.radius * 2.4);
    glow.addColorStop(0, system.color);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.5 + 0.12 * Math.sin(time * 2);
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, system.radius * 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = system.color;
    ctx.beginPath();
    ctx.arc(x, y, system.radius, 0, Math.PI * 2);
    ctx.fill();
    if (!labels) return;
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(system.name, x, y + system.radius + 8);
  }

  function drawPlanet(state, planet, time, labels) {
    const cam = state.camera;
    const x = planet.x - cam.x;
    const y = planet.y - cam.y;
    const type = PLANET_TYPES[planet.type];
    if (planet.ring) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-0.35);
      ctx.strokeStyle = type.glow;
      ctx.globalAlpha = 0.75;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.ellipse(0, 0, planet.radius * 1.9, planet.radius * 0.55, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      ctx.globalAlpha = 1;
    }
    const grad = ctx.createRadialGradient(x - planet.radius * 0.35, y - planet.radius * 0.35, 2, x, y, planet.radius);
    grad.addColorStop(0, type.glow);
    grad.addColorStop(0.55, type.color);
    grad.addColorStop(1, '#0a0d18');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, planet.radius, 0, Math.PI * 2);
    ctx.fill();
    // Surface detail: a few darker patches, placed deterministically from the planet id.
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    for (let i = 0; i < 4; i += 1) {
      const a = planet.id * 1.7 + i * 1.9;
      const px = x + Math.cos(a) * planet.radius * 0.45;
      const py = y + Math.sin(a * 1.3) * planet.radius * 0.45;
      ctx.beginPath();
      ctx.arc(px, py, planet.radius * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = planet.scanned ? type.glow : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = planet.scanned ? 2 : 1;
    ctx.beginPath();
    ctx.arc(x, y, planet.radius + 1.5, 0, Math.PI * 2);
    ctx.stroke();
    if (!labels) return;
    ctx.fillStyle = planet.scanned ? PALETTE.text : PALETTE.muted;
    ctx.font = `600 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(planet.name, x, y + planet.radius + LABEL_OFFSET);
    if (!planet.scanned) {
      ctx.fillStyle = PALETTE.accent;
      ctx.font = `600 11px ${FONT}`;
      ctx.fillText('UNSURVEYED', x, y + planet.radius + LABEL_OFFSET + 15);
    }
  }

  function drawDerelict(state, wreck, labels) {
    const cam = state.camera;
    const x = wreck.x - cam.x;
    const y = wreck.y - cam.y;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(0.5);
    ctx.fillStyle = '#7a7468';
    ctx.fillRect(-26, -7, 52, 14);
    ctx.fillStyle = '#5a554b';
    ctx.fillRect(-14, -13, 22, 6);
    ctx.fillRect(4, 4, 16, 9);
    ctx.strokeStyle = '#a89f8d';
    ctx.lineWidth = 1;
    ctx.strokeRect(-26.5, -7.5, 52, 14);
    ctx.restore();
    if (!labels) return;
    ctx.fillStyle = wreck.scanned ? PALETTE.text : PALETTE.muted;
    ctx.font = `600 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(wreck.name, x, y + 34);
    if (!wreck.scanned) {
      ctx.fillStyle = PALETTE.accent;
      ctx.font = `600 11px ${FONT}`;
      ctx.fillText('UNSURVEYED', x, y + 49);
    }
  }

  function drawStation(state, time, labels) {
    const cam = state.camera;
    const s = state.galaxy.station;
    const x = s.x - cam.x;
    const y = s.y - cam.y;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(time * 0.25);
    ctx.strokeStyle = '#c9d4e8';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, s.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#8fa3c8';
    for (let i = 0; i < 4; i += 1) {
      const a = (i * Math.PI) / 2;
      ctx.fillRect(Math.cos(a) * s.radius - 5, Math.sin(a) * s.radius - 5, 10, 10);
    }
    ctx.restore();
    ctx.fillStyle = '#e8eefc';
    ctx.beginPath();
    ctx.arc(x, y, 12, 0, Math.PI * 2);
    ctx.fill();
    if (!labels) return;
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('Helios Gate — refuel & repair', x, y + s.radius + LABEL_OFFSET);
  }

  function drawAsteroid(state, rock) {
    const cam = state.camera;
    const x = rock.x - cam.x;
    const y = rock.y - cam.y;
    ctx.fillStyle = '#8d8578';
    ctx.strokeStyle = '#5d574c';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < 9; i += 1) {
      const a = rock.angle + (i / 9) * Math.PI * 2;
      const r = rock.radius * (0.78 + 0.22 * Math.sin(i * 2.7 + rock.angle * 3));
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  function drawShip(state, time) {
    const cam = state.camera;
    const ship = state.ship;
    const x = ship.x - cam.x;
    const y = ship.y - cam.y;
    if (ship.invulnerable > 0 && Math.floor(time * 12) % 2 === 0) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ship.angle);
    if (ship.thrusting) {
      const flame = 16 + Math.sin(time * 40) * 6;
      ctx.fillStyle = '#ffb454';
      ctx.beginPath();
      ctx.moveTo(-12, 6);
      ctx.lineTo(-12 - flame, 0);
      ctx.lineTo(-12, -6);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#e8eefc';
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-12, 11);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-12, -11);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#7fd4ff';
    ctx.beginPath();
    ctx.arc(4, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawWaypoint(state) {
    if (!state.waypoint) return;
    const cam = state.camera;
    const ship = state.ship;
    const wx = state.waypoint.x - cam.x;
    const wy = state.waypoint.y - cam.y;
    ctx.save();
    ctx.setLineDash([8, 8]);
    ctx.strokeStyle = PALETTE.waypoint;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(ship.x - cam.x, ship.y - cam.y);
    ctx.lineTo(wx, wy);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = PALETTE.waypoint;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(wx, wy, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(wx - 14, wy);
    ctx.lineTo(wx + 14, wy);
    ctx.moveTo(wx, wy - 14);
    ctx.lineTo(wx, wy + 14);
    ctx.stroke();
    ctx.restore();
    const dist = Math.round(Math.hypot(state.waypoint.x - ship.x, state.waypoint.y - ship.y));
    ctx.fillStyle = PALETTE.waypoint;
    ctx.font = `600 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(`${dist} km`, wx, wy - 16);
  }

  function drawScan(state, time) {
    if (!state.scanTarget) return;
    const cam = state.camera;
    const t = state.scanTarget;
    const x = t.x - cam.x;
    const y = t.y - cam.y;
    const r = t.radius + 22;
    ctx.strokeStyle = 'rgba(127,212,255,0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = PALETTE.scan;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + state.scanProgress * Math.PI * 2);
    ctx.stroke();
    const pulse = 0.6 + 0.4 * Math.sin(time * 6);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = PALETTE.scan;
    ctx.font = `600 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    // Below the planet's name and UNSURVEYED lines, clear of the ship above it.
    ctx.fillText(`SCANNING ${t.name.toUpperCase()}… ${Math.round(state.scanProgress * 100)}%`, x, y + r + 32);
    ctx.globalAlpha = 1;
  }

  function drawMinimap(state) {
    const mx = VIEW.width - MINIMAP.width - MINIMAP.margin;
    const my = MINIMAP.margin;
    const sx = MINIMAP.width / WORLD.width;
    const sy = MINIMAP.height / WORLD.height;
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(mx - 6, my - 6, MINIMAP.width + 12, MINIMAP.height + 12);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.strokeRect(mx - 5.5, my - 5.5, MINIMAP.width + 11, MINIMAP.height + 11);
    ctx.fillStyle = '#0a1020';
    ctx.fillRect(mx, my, MINIMAP.width, MINIMAP.height);
    for (const system of state.galaxy.systems) {
      ctx.fillStyle = system.color;
      ctx.beginPath();
      ctx.arc(mx + system.x * sx, my + system.y * sy, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const planet of state.galaxy.planets) {
      const revealed = planet.scanned || state.revealedSystems.has(planet.system);
      if (!revealed) continue;
      ctx.fillStyle = planet.scanned ? PLANET_TYPES[planet.type].color : '#5a6a8a';
      ctx.beginPath();
      ctx.arc(mx + planet.x * sx, my + planet.y * sy, planet.scanned ? 3 : 2, 0, Math.PI * 2);
      ctx.fill();
    }
    const s = state.galaxy.station;
    ctx.fillStyle = '#e8eefc';
    ctx.fillRect(mx + s.x * sx - 3, my + s.y * sy - 3, 6, 6);
    if (state.waypoint) {
      ctx.strokeStyle = PALETTE.waypoint;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(mx + state.waypoint.x * sx, my + state.waypoint.y * sy, 4, 0, Math.PI * 2);
      ctx.stroke();
    }
    const ship = state.ship;
    ctx.save();
    ctx.translate(mx + ship.x * sx, my + ship.y * sy);
    ctx.rotate(ship.angle);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.lineTo(-4, 4);
    ctx.lineTo(-4, -4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 11px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillText('THE VERIDIA REACH', mx + MINIMAP.width, my + MINIMAP.height + 10);
  }

  function drawHud(state) {
    const ship = state.ship;
    const px = 16;
    let py = 16;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    bar(ctx, px, py, 220, 20, ship.fuel / 100, PALETTE.fuel, `FUEL ${Math.round(ship.fuel)}`);
    py += 26;
    bar(ctx, px, py, 220, 20, ship.hull / 100, PALETTE.hull, `HULL ${Math.round(ship.hull)}`);
    py += 30;
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 15px ${FONT}`;
    ctx.fillText(`ORE  ${state.ore}`, px, py);
    ctx.fillText(`SCORE  ${state.score}`, px + 110, py);
    py += 24;
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 13px ${FONT}`;
    ctx.fillText(`SURVEY  ${state.discovered}/${state.totalPlanets} planets`, px, py);
    if (state.relicFound) {
      ctx.fillStyle = PALETTE.accent;
      ctx.fillText('RELIC FOUND', px + 190, py);
    }
    py += 22;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`TIME  ${formatClock(state.elapsed)}   SPEED  ${Math.round(shipSpeed(ship))}`, px, py);
    if (state.docked) {
      ctx.fillStyle = PALETTE.logGood;
      ctx.font = `600 13px ${FONT}`;
      ctx.fillText('DOCKED AT HELIOS GATE — refuelling & repairs', px, py + 22);
    } else if (state.scooping) {
      ctx.fillStyle = PALETTE.logGood;
      ctx.font = `600 13px ${FONT}`;
      ctx.fillText('SCOOPING FUEL', px, py + 22);
    }
    const objective = state.complete
      ? 'SURVEY COMPLETE — return to Helios Gate a hero'
      : `Chart every planet: ${state.discovered} of ${state.totalPlanets} surveyed`;
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 14px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(objective, VIEW.width / 2, 24);
  }

  function formatClock(seconds) {
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  }

  function drawLog(state) {
    const entries = state.log.slice(-5);
    if (entries.length === 0) return;
    const px = 16;
    const lineH = 18;
    const maxWidth = 440;
    const wrapped = [];
    for (const entry of entries) {
      const words = `[${entry.t}] ${entry.text}`.split(' ');
      let line = '';
      for (const word of words) {
        const test = line ? `${line} ${word}` : word;
        if (ctx.measureText(test).width > maxWidth && line) {
          wrapped.push({ text: line, kind: entry.kind });
          line = word;
        } else {
          line = test;
        }
      }
      wrapped.push({ text: line, kind: entry.kind });
    }
    const shown = wrapped.slice(-6);
    const height = shown.length * lineH + 14;
    const py = VIEW.height - height - 14;
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(px, py, 460, height);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.strokeRect(px + 0.5, py + 0.5, 460, height);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.font = `13px ${FONT}`;
    shown.forEach((entry, i) => {
      ctx.fillStyle = entry.kind === 'good' ? PALETTE.logGood : PALETTE.logInfo;
      ctx.fillText(entry.text, px + 10, py + 20 + i * lineH);
    });
  }

  function drawReticle(mouse) {
    if (!mouse) return;
    ctx.strokeStyle = 'rgba(232,238,252,0.7)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(mouse.x, mouse.y, 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(mouse.x - 13, mouse.y);
    ctx.lineTo(mouse.x - 5, mouse.y);
    ctx.moveTo(mouse.x + 5, mouse.y);
    ctx.lineTo(mouse.x + 13, mouse.y);
    ctx.moveTo(mouse.x, mouse.y - 13);
    ctx.lineTo(mouse.x, mouse.y - 5);
    ctx.moveTo(mouse.x, mouse.y + 5);
    ctx.lineTo(mouse.x, mouse.y + 13);
    ctx.stroke();
  }

  function panel(width, height) {
    const x = (VIEW.width - width) / 2;
    const y = (VIEW.height - height) / 2;
    ctx.fillStyle = 'rgba(5,8,18,0.86)';
    ctx.fillRect(x, y, width, height);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, width, height);
    return { x, y };
  }

  function drawTitle(state, best) {
    const p = panel(760, 480);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `700 54px ${FONT}`;
    ctx.fillText('FARLIGHT SURVEY', VIEW.width / 2, p.y + 80);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 19px ${FONT}`;
    ctx.fillText('Chart every world of the uncharted Veridia Reach', VIEW.width / 2, p.y + 124);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `15px ${FONT}`;
    const lines = [
      'W / Up — thrust      A D / arrows — steer      S / Down — brake',
      'Hold E near a planet to scan it      Space or click — mining laser',
      'Click the map to set a nav waypoint      P — pause      M — mute',
      'Fuel burns when you thrust. Refuel at Helios Gate, scoop gas giants,',
      'or find a depot. Mine asteroids for ore. Hull 0 or an empty tank adrift: lost.',
      'Survey all 19 planets to complete the mission. One world hides the First Light Relic.',
    ];
    lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, p.y + 176 + i * 24));
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 18px ${FONT}`;
    ctx.fillText('Press Space or click to launch', VIEW.width / 2, p.y + 348);
    if (best > 0) {
      ctx.fillStyle = PALETTE.accent;
      ctx.font = `600 15px ${FONT}`;
      ctx.fillText(`Best survey score: ${best}`, VIEW.width / 2, p.y + 380);
    }
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `13px ${FONT}`;
    ctx.fillText('A survey ship, nineteen worlds, and one relic older than the Reach.', VIEW.width / 2, p.y + 420);
  }

  function drawPaused() {
    const p = panel(420, 170);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 34px ${FONT}`;
    ctx.fillText('PAUSED', VIEW.width / 2, p.y + 68);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `15px ${FONT}`;
    ctx.fillText('Press P or Escape to keep flying', VIEW.width / 2, p.y + 110);
  }

  function drawOver(state, best) {
    const p = panel(620, 300);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.danger;
    ctx.font = `700 40px ${FONT}`;
    ctx.fillText(state.overReason === 'stranded' ? 'ADRIFT IN THE DARK' : 'SHIP LOST', VIEW.width / 2, p.y + 72);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `16px ${FONT}`;
    const reason = state.overReason === 'stranded'
      ? 'The tank ran dry far from any fuel, and the Reach does not send rescue.'
      : 'The hull gave out under the asteroid storm.';
    ctx.fillText(reason, VIEW.width / 2, p.y + 112);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 17px ${FONT}`;
    ctx.fillText(`Score ${state.score}   •   Surveyed ${state.discovered}/${state.totalPlanets}   •   Ore ${state.ore}`, VIEW.width / 2, p.y + 158);
    if (best > 0) {
      ctx.fillStyle = PALETTE.accent;
      ctx.fillText(`Best score: ${best}`, VIEW.width / 2, p.y + 190);
    }
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 17px ${FONT}`;
    ctx.fillText('Press Space or click to fly again', VIEW.width / 2, p.y + 240);
  }

  function drawWin(state, best) {
    const p = panel(680, 320);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `700 40px ${FONT}`;
    ctx.fillText('SURVEY COMPLETE', VIEW.width / 2, p.y + 72);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `16px ${FONT}`;
    ctx.fillText('Every planet of the Veridia Reach is charted. Helios Gate', VIEW.width / 2, p.y + 110);
    ctx.fillText('is already printing your name on the survey charts.', VIEW.width / 2, p.y + 134);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 17px ${FONT}`;
    const relic = state.relicFound ? '   •   Relic found' : '   •   Relic still out there';
    ctx.fillText(`Score ${state.score}   •   Time ${formatClock(state.elapsed)}   •   Ore ${state.ore}${relic}`, VIEW.width / 2, p.y + 180);
    if (best > 0) {
      ctx.fillStyle = PALETTE.accent;
      ctx.fillText(`Best score: ${best}`, VIEW.width / 2, p.y + 212);
    }
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 17px ${FONT}`;
    ctx.fillText('Press Space or click to survey it all again', VIEW.width / 2, p.y + 262);
  }

  function draw(state, screen, best, mouse, time) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
    drawStarfield(state, time);
    // On the title, game-over and survey-complete screens the world is a backdrop: no
    // name labels, so none of them show through the panel.
    const labels = screen === SCREEN_PLAY || screen === SCREEN_PAUSED;
    for (const system of state.galaxy.systems) drawSystem(state, system, time, labels);
    for (const planet of state.galaxy.planets) drawPlanet(state, planet, time, labels);
    for (const wreck of state.galaxy.derelicts) drawDerelict(state, wreck, labels);
    drawStation(state, time, labels);
    for (const rock of state.galaxy.asteroids) if (rock.active) drawAsteroid(state, rock);
    for (const p of state.pickups) {
      if (!p.active) continue;
      const x = p.x - state.camera.x;
      const y = p.y - state.camera.y;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(time * 3);
      ctx.fillStyle = '#f2c94c';
      ctx.fillRect(-4, -4, 8, 8);
      ctx.restore();
    }
    for (const p of state.projectiles) {
      if (!p.active) continue;
      const x = p.x - state.camera.x;
      const y = p.y - state.camera.y;
      ctx.strokeStyle = '#ffe08a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x - p.vx * 0.02, y - p.vy * 0.02);
      ctx.lineTo(x, y);
      ctx.stroke();
    }
    drawWaypoint(state);
    drawShip(state, time);
    drawScan(state, time);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) {
      drawHud(state);
      drawMinimap(state);
      drawLog(state);
      if (screen === SCREEN_PLAY) drawReticle(mouse);
    }
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawOver(state, best);
    else if (screen === SCREEN_WIN) drawWin(state, best);
  }

  return { draw, resize };
}
