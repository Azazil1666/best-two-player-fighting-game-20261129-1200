// config.js — all tuning constants in one place for Ember Clash

const CONFIG = {
  // Canvas / world dimensions
  CANVAS_WIDTH: 1280,
  CANVAS_HEIGHT: 720,
  WORLD_WIDTH: 12,     // Three.js world units wide
  FLOOR_Y: -2.0,       // y position of arena floor in world units

  // Physics
  GRAVITY: 28,         // downward acceleration in world units/s²
  JUMP_VELOCITY: 11,   // initial upward velocity on jump

  // Round settings
  ROUND_TIME: 60,      // seconds per round
  ROUNDS_TO_WIN: 2,    // rounds needed to win the match
  FINISHER_METER: 100, // meter required for finisher
  FINISHER_HP_THRESHOLD: 0.15, // opponent must be at or below this fraction

  // Meter gain
  METER_ON_DEAL: 15,   // meter gained per hit dealt
  METER_ON_TAKE: 8,    // meter gained per hit received

  // Fighter base stats (overridden per character below)
  FIGHTER: {
    BARA: {
      name: 'BARA',
      maxHp: 160,
      walkSpeed: 3.2,
      jumpVelocity: 10.5,
      color: 0xc0320a,       // deep crimson
      accentColor: 0xff6a1a, // burnt orange ember
      glowColor: 0xff9900,
      startX: -3.5,
      facing: 1,             // 1 = right
      moves: {
        jab: {
          damage: 7,
          startup: 4,         // frames before active
          active: 3,          // frames the hitbox is live
          recovery: 8,        // frames after active before neutral
          range: 1.1,         // hitbox half-width in world units
          rangeY: 0.5,
          knockback: 1.5,
          chipDamage: 1,
          hitstop: 6,
          screenShake: 1.5,
        },
        heavy: {
          damage: 22,
          startup: 14,
          active: 5,
          recovery: 22,
          range: 1.8,
          rangeY: 0.6,
          knockback: 4.0,
          chipDamage: 3,
          hitstop: 12,
          screenShake: 4.0,
        },
        special: {
          damage: 18,
          startup: 8,
          active: 999,  // projectile stays active until it hits or leaves screen
          recovery: 20,
          range: 0.4,   // projectile hitbox half-width
          rangeY: 0.4,
          knockback: 2.5,
          chipDamage: 2,
          hitstop: 10,
          screenShake: 3.0,
          meterCost: 25,
          isProjectile: true,
          projectileSpeed: 6.5,
        },
        airJab: {
          damage: 8,
          startup: 5,
          active: 4,
          recovery: 10,
          range: 1.0,
          rangeY: 0.6,
          knockback: 2.0,
          chipDamage: 1,
          hitstop: 6,
          screenShake: 1.5,
        },
        finisher: {
          damage: 999, // always kills
          startup: 12,
          active: 6,
          recovery: 30,
          range: 1.4,
          rangeY: 1.2,
          knockback: 6.0,
          chipDamage: 0,
          hitstop: 25,
          screenShake: 10.0,
          meterCost: 100,
          name: 'EMBERFALL',
        },
      },
    },
    PETIR: {
      name: 'PETIR',
      maxHp: 120,
      walkSpeed: 5.0,
      jumpVelocity: 11.5,
      color: 0x1a6ccc,       // electric blue
      accentColor: 0x88ddff, // pale lightning
      glowColor: 0x66aaff,
      startX: 3.5,
      facing: -1,            // -1 = left
      moves: {
        jab: {
          damage: 5,
          startup: 3,
          active: 2,
          recovery: 6,
          range: 1.0,
          rangeY: 0.5,
          knockback: 1.2,
          chipDamage: 1,
          hitstop: 5,
          screenShake: 1.0,
        },
        heavy: {
          damage: 16,
          startup: 12,
          active: 4,
          recovery: 18,
          range: 1.6,
          rangeY: 0.6,
          knockback: 3.5,
          chipDamage: 2,
          hitstop: 10,
          screenShake: 3.5,
        },
        special: {
          damage: 14,
          startup: 5,
          active: 999,
          recovery: 15,
          range: 0.8,   // dash strike — wide hitbox moves with fighter
          rangeY: 0.6,
          knockback: 3.0,
          chipDamage: 2,
          hitstop: 10,
          screenShake: 3.0,
          meterCost: 25,
          isDash: true,
          dashSpeed: 14,     // very fast dash
          dashDuration: 12,  // frames of dash travel
        },
        airJab: {
          damage: 6,
          startup: 3,
          active: 3,
          recovery: 8,
          range: 1.0,
          rangeY: 0.6,
          knockback: 1.8,
          chipDamage: 1,
          hitstop: 5,
          screenShake: 1.0,
        },
        finisher: {
          damage: 999,
          startup: 8,
          active: 8,
          recovery: 25,
          range: 1.0,
          rangeY: 1.4,
          knockback: 5.0,
          chipDamage: 0,
          hitstop: 25,
          screenShake: 10.0,
          meterCost: 100,
          name: 'SKYSTRIKE',
        },
      },
    },
  },

  // Hitstop and feel
  HIT_FLASH_FRAMES: 6,
  KO_SLOWMO_DURATION: 1.2,  // seconds
  KO_SLOWMO_SCALE: 0.3,
  BLOCK_CHIP_MULTIPLIER: 0.12, // fraction of full damage on block

  // Screen shake decay
  SHAKE_DECAY: 0.85,

  // Seeded RNG seed for reproducible particles
  PARTICLE_SEED: 42,

  // FPS cap for the game loop
  TARGET_FPS: 60,
  FIXED_DT: 1 / 60,

  // Finisher banner display time (seconds)
  BANNER_DURATION: 1.8,
  ROUND_END_DELAY: 2.0,

  // On-screen button positions (normalized 0-1)
  HUD_HEALTH_BAR_HEIGHT: 28,
  HUD_TOP_MARGIN: 14,
};

// Freeze for safety
Object.freeze(CONFIG);
