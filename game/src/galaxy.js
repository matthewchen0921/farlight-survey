// The Veridia Reach: seven star systems, nineteen planets, two derelict hulks and three
// asteroid belts, all placed from the seeded random so the same seed gives the same map.
// Every planet carries one discovery — a name, a line of flavour and an effect that changes
// the next move — and one of them hides the First Light Relic.

import { WORLD } from './config.js';
import { pick, range, shuffle } from './random.js';

// System, planet and discovery names are invented for this game.
const SYSTEMS = [
  {
    name: 'Helios',
    star: { x: 600, y: 1800, color: '#ffd166', radius: 46 },
    planets: [
      { name: 'Cinder', type: 'barren', orbit: 260, angle: 0.6, radius: 26, discovery: { title: 'Old survey markers', text: 'Cinder holds the first expedition\u2019s markers — someone charted this rock and never came home.', effect: 'archive' } },
      { name: 'Tidefall', type: 'azure', orbit: 420, angle: 2.6, radius: 34, discovery: { title: 'Tidefall\u2019s warm seas', text: 'Liquid water, mild weather, and something large moving under the ice at the poles.', effect: 'archive' } },
    ],
  },
  {
    name: 'Veyra',
    star: { x: 1500, y: 900, color: '#ffb454', radius: 52 },
    planets: [
      { name: 'Veyra Prime', type: 'verdant', orbit: 300, angle: 1.2, radius: 38, discovery: { title: 'A living world', text: 'Forests cover Veyra Prime pole to pole. The canopy hums — the trees are singing to each other.', effect: 'archive' } },
      { name: 'Ashen Veyra', type: 'ember', orbit: 460, angle: 3.9, radius: 30, discovery: { title: 'Volcano glass', text: 'Ashen Veyra\u2019s eruptions leave glass fields. The glass holds heat for days — a natural battery.', effect: 'ore' } },
      { name: 'Veyra\u2019s Veil', type: 'frost', orbit: 610, angle: 5.4, radius: 28, discovery: { title: 'Frozen signal', text: 'A repeating signal sleeps under Veyra\u2019s Veil\u2019s ice. It counts down. Nobody knows to what.', effect: 'beacon' } },
    ],
  },
  {
    name: 'Kestrel Reach',
    star: { x: 2600, y: 700, color: '#9be15d', radius: 48 },
    planets: [
      { name: 'Kestrel\u2019s Maw', type: 'gas', orbit: 320, angle: 2.1, radius: 58, ring: true, discovery: { title: 'A fuel sea', text: 'Kestrel\u2019s Maw is mostly hydrogen. Scoop fuel straight from its clouds — the Reach provides.', effect: 'fuel' } },
      { name: 'Kestrel Dune', type: 'dune', orbit: 520, angle: 4.6, radius: 30, discovery: { title: 'Buried depot', text: 'A fuel depot lies under Kestrel Dune\u2019s sands, left by a freighter that never returned. It still works.', effect: 'fuel' } },
    ],
  },
  {
    name: 'Ondine Deep',
    star: { x: 3600, y: 1100, color: '#7fd4ff', radius: 54 },
    planets: [
      { name: 'Ondine', type: 'azure', orbit: 300, angle: 0.4, radius: 40, discovery: { title: 'The drowned city', text: 'Ondine\u2019s oceans hide a city of black stone, drowned long before any ship reached here.', effect: 'archive' } },
      { name: 'Ondine\u2019s Garden', type: 'verdant', orbit: 470, angle: 2.8, radius: 34, discovery: { title: 'Seed vault', text: 'Ondine\u2019s Garden grows food that survives vacuum. The vault seeds are worth more than ore.', effect: 'ore' } },
      { name: 'Ondine\u2019s Tooth', type: 'barren', orbit: 640, angle: 5.1, radius: 24, discovery: { title: 'A tooth of iron', text: 'Ondine\u2019s Tooth is one solid iron mountain. Mining it would take a fleet — or a very patient pilot.', effect: 'ore' } },
    ],
  },
  {
    name: 'Sable Expanse',
    star: { x: 4400, y: 1800, color: '#ff8a5c', radius: 56 },
    planets: [
      { name: 'Sable Heart', type: 'ember', orbit: 310, angle: 1.6, radius: 36, discovery: { title: 'The Heart\u2019s forge', text: 'Sable Heart\u2019s lava flows in perfect circles, as if poured. Something shaped this world.', effect: 'beacon' } },
      { name: 'Sable Shroud', type: 'frost', orbit: 480, angle: 3.5, radius: 28, discovery: { title: 'Whispering ice', text: 'Sable Shroud\u2019s ice sings when the star rises. The song is a map of the Reach, in a language no one speaks.', effect: 'beacon' } },
      { name: 'Sable Drift', type: 'dune', orbit: 650, angle: 0.2, radius: 30, discovery: { title: 'A caravan\u2019s trail', text: 'Wheel tracks cross Sable Drift for a thousand kilometres and stop at nothing at all.', effect: 'archive' } },
    ],
  },
  {
    name: 'Ilyra',
    star: { x: 3300, y: 2600, color: '#e8b8f0', radius: 50 },
    planets: [
      { name: 'Ilyra\u2019s Crown', type: 'gas', orbit: 330, angle: 3.1, radius: 56, ring: true, discovery: { title: 'Crown of storms', text: 'Ilyra\u2019s Crown wears a storm wider than a moon. Its lightning charges the air — free power, if you dare.', effect: 'fuel' } },
      { name: 'Ilyra Blue', type: 'azure', orbit: 510, angle: 5.6, radius: 36, discovery: { title: 'Blue, all the way down', text: 'Ilyra Blue\u2019s ocean is a kilometre deep and perfectly clear. The bottom is lit by something alive.', effect: 'archive' } },
      { name: 'Ilyra\u2019s Bloom', type: 'verdant', orbit: 680, angle: 1.1, radius: 32, discovery: { title: 'The Bloom', text: 'Once a century Ilyra\u2019s Bloom flowers all at once, and the whole night side glows gold. You are early.', effect: 'ore' } },
    ],
  },
  {
    name: 'Tarn Moor',
    star: { x: 1500, y: 2800, color: '#c9b8a8', radius: 44 },
    planets: [
      { name: 'Tarn', type: 'barren', orbit: 280, angle: 2.4, radius: 26, discovery: { title: 'A quiet rock', text: 'Tarn is quiet, grey and honest. Every survey needs one rock that asks nothing of you.', effect: 'archive' } },
      { name: 'Tarn\u2019s Forge', type: 'ember', orbit: 450, angle: 4.9, radius: 32, discovery: { title: 'Forge of the first', text: 'Tarn\u2019s Forge is littered with worked metal — tools, not wreckage. Someone built here, carefully.', effect: 'beacon' } },
      { name: 'Tarn\u2019s Mirror', type: 'frost', orbit: 620, angle: 0.9, radius: 30, discovery: { title: 'THE FIRST LIGHT RELIC', text: 'Under Tarn\u2019s Mirror\u2019s ice: a relic older than the Reach, still warm, still lit from inside.', effect: 'relic' } },
    ],
  },
];

const DERELICTS = [
  { name: 'Wreck of the Meridian', x: 2100, y: 1500, discovery: { title: 'Salvage: the Meridian', text: 'The Meridian drifted for a century. Her hold is full of sealed ore canisters — and her log ends mid-sentence.', effect: 'salvage' } },
  { name: 'Wreck of the Lantern', x: 3900, y: 2200, discovery: { title: 'Salvage: the Lantern', text: 'The Lantern\u2019s crew left in good order, and left everything behind. A tidy mystery, and a full hold.', effect: 'salvage' } },
];

const BELTS = [
  { x: 2100, y: 1900, radius: 380 },
  { x: 3100, y: 1800, radius: 320 },
  { x: 4100, y: 2600, radius: 360 },
];

/**
 * Build the galaxy from the seeded random: stars for the backdrop, the systems' planets
 * placed on their orbits, the two derelicts, the home station, and the asteroid belts.
 * Planet orbits get a small seeded jitter so no two maps feel identical in layout.
 */
export function createGalaxy(random) {
  const stars = [];
  for (let i = 0; i < 240; i += 1) {
    stars.push({
      x: random() * WORLD.width,
      y: random() * WORLD.height,
      size: 0.6 + random() * 1.8,
      layer: random() < 0.5 ? 0.25 : 0.55,
      twinkle: random() * Math.PI * 2,
    });
  }

  const systems = [];
  const planets = [];
  let id = 0;
  for (const system of SYSTEMS) {
    systems.push({ name: system.name, x: system.star.x, y: system.star.y, color: system.star.color, radius: system.star.radius });
    for (const spec of system.planets) {
      const orbit = spec.orbit + range(random, -30, 30);
      const angle = spec.angle + range(random, -0.12, 0.12);
      planets.push({
        id: id++,
        name: spec.name,
        system: system.name,
        type: spec.type,
        x: system.star.x + Math.cos(angle) * orbit,
        y: system.star.y + Math.sin(angle) * orbit,
        radius: spec.radius,
        ring: Boolean(spec.ring),
        scanned: false,
        discovery: spec.discovery,
      });
    }
  }

  const derelicts = DERELICTS.map((d, index) => ({
    id: 100 + index,
    name: d.name,
    type: 'barren',
    x: d.x,
    y: d.y,
    radius: 26,
    ring: false,
    scanned: false,
    derelict: true,
    discovery: d.discovery,
  }));

  const asteroids = [];
  for (const belt of BELTS) {
    const count = 15;
    for (let i = 0; i < count; i += 1) {
      const angle = random() * Math.PI * 2;
      const dist = belt.radius * (0.55 + random() * 0.45);
      const speed = range(random, 8, 26);
      const drift = random() * Math.PI * 2;
      asteroids.push({
        active: true,
        x: belt.x + Math.cos(angle) * dist,
        y: belt.y + Math.sin(angle) * dist,
        vx: Math.cos(drift) * speed,
        vy: Math.sin(drift) * speed,
        radius: 10 + random() * 20,
        spin: range(random, -0.6, 0.6),
        angle: random() * Math.PI * 2,
        belt,
      });
    }
  }
  // One stray rock near the home station, so mining is possible from the start.
  asteroids.push({
    active: true, x: 900, y: 1650, vx: 10, vy: 6, radius: 16, spin: 0.3, angle: 1, belt: null,
  });

  const station = { name: 'Helios Gate', x: 600, y: 1800, radius: 40 };

  return { stars, systems, planets, derelicts, station, asteroids, belts: BELTS };
}

/** Every scannable site: planets first, then the derelicts. */
export function scanTargets(galaxy) {
  return galaxy.planets.concat(galaxy.derelicts);
}

/** A shuffled copy of the planet list, for the autopilot to work through. */
export function shuffledPlanets(random, galaxy) {
  return shuffle(random, galaxy.planets);
}

export { pick };

