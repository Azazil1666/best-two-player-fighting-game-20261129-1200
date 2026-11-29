// fighters.js — fighter definitions: stats, poses, silhouette geometry for Bara and Petir

// Fighter state machine states
const FSTATE = {
  IDLE: 'idle',
  WALK: 'walk',
  JUMP: 'jump',
  JAB: 'jab',
  HEAVY: 'heavy',
  SPECIAL: 'special',
  AIR_JAB: 'airjab',
  FINISHER: 'finisher',
  BLOCK: 'block',
  HIT: 'hit',
  KO: 'ko',
};

// Shared fighter prototype — all runtime state lives here
function createFighter(defName, playerNum) {
  const def = CONFIG.FIGHTER[defName];
  return {
    defName,
    playerNum,
    name: def.name,
    maxHp: def.maxHp,
    hp: def.maxHp,
    meter: 0,
    x: def.startX,
    y: CONFIG.FLOOR_Y,
    vy: 0,          // vertical velocity
    facing: def.facing,
    state: FSTATE.IDLE,
    frameTimer: 0,  // frames remaining in current move
    statePhase: 'startup', // 'startup' | 'active' | 'recovery'
    hitConnected: false,   // has this move already hit this swing?
    isAirborne: false,
    roundWins: 0,

    // Active projectile (Bara only)
    projectile: null,

    // Dash state (Petir special)
    dashTimer: 0,
    dashDir: 0,

    // Visual effects
    hitFlashTimer: 0,
    shakeX: 0,
    shakeY: 0,

    // Convenience getters
    get def() { return CONFIG.FIGHTER[this.defName]; },
    get move() { return this.def.moves[this.state] || null; },
    get isAlive() { return this.hp > 0; },
    get hpFraction() { return Math.max(0, this.hp / this.maxHp); },
    get meterFraction() { return Math.min(1, this.meter / CONFIG.FINISHER_METER); },
    get canFinish() {
      return this.meter >= CONFIG.FINISHER_METER;
    },
    get isInMoveState() {
      return this.state === FSTATE.JAB || this.state === FSTATE.HEAVY ||
             this.state === FSTATE.SPECIAL || this.state === FSTATE.AIR_JAB ||
             this.state === FSTATE.FINISHER;
    },
    get isBlocking() { return this.state === FSTATE.BLOCK; },
    get isInHitStun() { return this.state === FSTATE.HIT; },
  };
}

// Body dimensions in world units for hitbox / mesh building
const BODY_DEF = {
  BARA: {
    bodyW: 0.72,  bodyH: 1.1,  bodyD: 0.5,
    headR: 0.26,
    shoulderW: 0.95, shoulderH: 0.22, shoulderD: 0.5,
    legH: 0.6,   legW: 0.28,
    armW: 0.22,  armH: 0.55,
    // Colour palette
    bodyColor:    0xc0320a,
    accentColor:  0xff6a1a,
    glowColor:    0xff9900,
    headColor:    0xaa2200,
    legColor:     0x551100,
    eyeColor:     0xffee44,
  },
  PETIR: {
    bodyW: 0.52,  bodyH: 1.0,  bodyD: 0.4,
    headR: 0.22,
    shoulderW: 0.56, shoulderH: 0.16, shoulderD: 0.4,
    legH: 0.65,  legW: 0.22,
    armW: 0.16,  armH: 0.58,
    bodyColor:    0x1a4e99,
    accentColor:  0x88ddff,
    glowColor:    0x66aaff,
    headColor:    0x1a3a77,
    legColor:     0x0d2255,
    eyeColor:     0xaaddff,
  },
};

// Body hitbox half-extents for collision (not attack hitboxes)
const BODY_BOX = {
  BARA:  { hw: 0.44, hh: 0.9 },
  PETIR: { hw: 0.33, hh: 0.85 },
};

// Push fighters apart if they overlap
function separateFighters(f1, f2) {
  const b1 = BODY_BOX[f1.defName];
  const b2 = BODY_BOX[f2.defName];
  const minDist = b1.hw + b2.hw;
  const dx = f2.x - f1.x;
  if (Math.abs(dx) < minDist) {
    const push = (minDist - Math.abs(dx)) * 0.5 + 0.001;
    const dir = dx >= 0 ? 1 : -1;
    f1.x -= push * dir;
    f2.x += push * dir;
    // Clamp to arena bounds
    const half = CONFIG.WORLD_WIDTH * 0.5 - 0.5;
    f1.x = Math.max(-half, Math.min(half, f1.x));
    f2.x = Math.max(-half, Math.min(half, f2.x));
  }
}
