// combat.js — hitboxes, hit detection, block, meter, finisher, round logic, timer

const COMBAT = (() => {
  // Attack hitbox — computed fresh each frame from fighter state
  function getAttackBox(fighter) {
    if (!fighter.isInMoveState) return null;
    if (fighter.state === FSTATE.SPECIAL && fighter.defName === 'PETIR') {
      // Dash strike: hitbox moves with the fighter during dash frames
      if (fighter.dashTimer <= 0) return null;
      const mv = fighter.def.moves.special;
      return {
        cx: fighter.x + fighter.facing * mv.range,
        cy: fighter.y + 0.3,
        hw: mv.range,
        hh: mv.rangeY,
      };
    }
    if (fighter.state === FSTATE.SPECIAL && fighter.defName === 'BARA') {
      // Projectile handled separately
      return null;
    }
    if (fighter.statePhase !== 'active') return null;

    const mv = fighter.move;
    if (!mv) return null;
    return {
      cx: fighter.x + fighter.facing * mv.range * 0.9,
      cy: fighter.y + (fighter.state === FSTATE.AIR_JAB ? 0.1 : 0.3),
      hw: mv.range,
      hh: mv.rangeY,
    };
  }

  function getBodyBox(fighter) {
    const b = BODY_BOX[fighter.defName];
    return {
      cx: fighter.x,
      cy: fighter.y + b.hh,
      hw: b.hw,
      hh: b.hh,
    };
  }

  function boxesOverlap(a, b) {
    return Math.abs(a.cx - b.cx) < a.hw + b.hw &&
           Math.abs(a.cy - b.cy) < a.hh + b.hh;
  }

  // Returns true if `attacker` is correctly facing `defender` for blocking
  function isFacingOpponent(blocker, attacker) {
    // Blocker faces opponent if their facing points toward attacker
    const dir = attacker.x - blocker.x;
    return (dir * blocker.facing) > 0;
  }

  // Apply damage to a fighter, respecting block
  function applyDamage(game, attacker, defender, mv, isProjectile) {
    if (!defender.isAlive) return false;

    // Check block
    const defending = defender.isBlocking && !defender.isAirborne;
    const facingRight = isFacingOpponent(defender, attacker);
    const blocked = defending && facingRight;

    const rawDmg = mv.damage;
    const dmg = blocked ? Math.max(1, Math.round(rawDmg * CONFIG.BLOCK_CHIP_MULTIPLIER)) : rawDmg;

    defender.hp = Math.max(0, defender.hp - dmg);

    // Meter gain
    const meterForAttacker = CONFIG.METER_ON_DEAL;
    const meterForDefender = CONFIG.METER_ON_TAKE;
    attacker.meter = Math.min(CONFIG.FINISHER_METER, attacker.meter + meterForAttacker);
    defender.meter = Math.min(CONFIG.FINISHER_METER, defender.meter + meterForDefender);

    if (!blocked) {
      // Knockback
      const kbDir = attacker.facing;
      defender.x += kbDir * mv.knockback * 0.08;
      // Enter hit stun (unless KO)
      if (defender.hp > 0) {
        defender.state = FSTATE.HIT;
        defender.frameTimer = mv.hitstop + 4;
        defender.statePhase = 'recovery';
        defender.hitConnected = false;
      }
    }

    // Hit flash
    defender.hitFlashTimer = CONFIG.HIT_FLASH_FRAMES;

    // Hitstop on both fighters
    game.hitstopFrames = mv.hitstop;

    // Screen shake
    game.shakeIntensity = Math.max(game.shakeIntensity, mv.screenShake);

    // Trigger KO if hp == 0
    if (defender.hp <= 0) {
      defender.state = FSTATE.KO;
      defender.frameTimer = 999;
      game.koTriggered = true;
      game.koSlowTimer = CONFIG.KO_SLOWMO_DURATION;
    }

    return true;
  }

  // Check projectile hits
  function checkProjectile(game, attacker, defender) {
    const proj = attacker.projectile;
    if (!proj || proj.hit) return;
    const mv = attacker.def.moves.special;
    const projBox = { cx: proj.x, cy: proj.y, hw: mv.range, hh: mv.rangeY };
    const defBox = getBodyBox(defender);
    if (boxesOverlap(projBox, defBox)) {
      proj.hit = true;
      proj.hitX = proj.x;
      proj.hitY = proj.y;
      applyDamage(game, attacker, defender, mv, true);
      // Spawn hit spark at projectile position
      game.sparks.push({ x: proj.x, y: proj.y + 0.3, timer: 0.3, isBlock: false });
    }
  }

  // Main per-frame combat resolution
  function resolve(game, dt, f1, f2) {
    const pairs = [
      { atk: f1, def: f2 },
      { atk: f2, def: f1 },
    ];
    for (const { atk, def } of pairs) {
      if (atk.hitConnected) continue; // only one hit per swing
      if (!atk.isAlive || !def.isAlive) continue;

      const atkBox = getAttackBox(atk);
      if (!atkBox) continue;

      const defBox = getBodyBox(def);
      if (boxesOverlap(atkBox, defBox)) {
        const mv = atk.move;
        if (!mv) continue;
        const hit = applyDamage(game, atk, def, mv, false);
        if (hit) {
          atk.hitConnected = true;
          // Spark at contact point
          const sx = (atkBox.cx + defBox.cx) * 0.5;
          const sy = (atkBox.cy + defBox.cy) * 0.5;
          game.sparks.push({ x: sx, y: sy, timer: 0.35, isBlock: def.isBlocking });
        }
      }

      // Projectiles
      checkProjectile(game, atk, def);
    }
  }

  // Check if the finisher condition is met for a fighter
  function canTriggerFinisher(attacker, defender) {
    return attacker.canFinish &&
           (defender.hpFraction <= CONFIG.FINISHER_HP_THRESHOLD);
  }

  return { resolve, getAttackBox, getBodyBox, canTriggerFinisher, applyDamage, boxesOverlap };
})();
