// stage.js — Ember Colosseum: floor, pillars, torches, embers, fog, background

const STAGE = (() => {
  // Seeded random number generator (mulberry32)
  function makeRNG(seed) {
    let s = seed >>> 0;
    return function() {
      s += 0x6d2b79f5;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const rng = makeRNG(CONFIG.PARTICLE_SEED);

  // Ember particles — drifting upward with gentle wobble
  const NUM_EMBERS = 60;
  const embers = [];
  for (let i = 0; i < NUM_EMBERS; i++) {
    embers.push({
      x: (rng() - 0.5) * CONFIG.WORLD_WIDTH,
      y: CONFIG.FLOOR_Y + rng() * 5.0,
      vy: 0.4 + rng() * 0.8,
      vx: (rng() - 0.5) * 0.3,
      life: rng(),   // 0-1 phase
      size: 0.03 + rng() * 0.05,
      bright: 0.6 + rng() * 0.4,
    });
  }

  // Torch flicker state
  const NUM_TORCHES = 6;
  const torches = [];
  const torchRNG = makeRNG(CONFIG.PARTICLE_SEED + 7);
  const torchXPositions = [-5.5, -3.5, -1.0, 1.0, 3.5, 5.5];
  for (let i = 0; i < NUM_TORCHES; i++) {
    torches.push({
      x: torchXPositions[i],
      flicker: torchRNG(),
      flickerSpeed: 1.5 + torchRNG() * 2.5,
      phase: torchRNG() * Math.PI * 2,
    });
  }

  // Fog layers (slow horizontal drift)
  const NUM_FOG = 4;
  const fogLayers = [];
  const fogRNG = makeRNG(CONFIG.PARTICLE_SEED + 13);
  for (let i = 0; i < NUM_FOG; i++) {
    fogLayers.push({
      x: (fogRNG() - 0.5) * CONFIG.WORLD_WIDTH * 1.5,
      y: CONFIG.FLOOR_Y + fogRNG() * 1.5,
      vx: (fogRNG() - 0.5) * 0.15,
      alpha: 0.06 + fogRNG() * 0.08,
      width: 3 + fogRNG() * 4,
    });
  }

  function update(dt, totalTime) {
    // Update embers
    for (const e of embers) {
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.life += dt * 0.5;
      if (e.y > CONFIG.FLOOR_Y + 6 || e.life > 1) {
        // Reset ember to bottom
        e.x = (rng() - 0.5) * CONFIG.WORLD_WIDTH;
        e.y = CONFIG.FLOOR_Y;
        e.life = 0;
        e.vy = 0.4 + rng() * 0.8;
        e.vx = (rng() - 0.5) * 0.3;
      }
    }

    // Update fog
    for (const fog of fogLayers) {
      fog.x += fog.vx * dt;
      if (fog.x > CONFIG.WORLD_WIDTH) fog.x = -CONFIG.WORLD_WIDTH;
      if (fog.x < -CONFIG.WORLD_WIDTH) fog.x = CONFIG.WORLD_WIDTH;
    }

    // Torch flicker: update phase
    for (const t of torches) {
      t.flicker = 0.7 + 0.3 * Math.sin(totalTime * t.flickerSpeed + t.phase);
    }
  }

  return { embers, torches, fogLayers, update, torchXPositions };
})();
