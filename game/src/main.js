// main.js — game loop, state machine, shot staging, round management

(function() {
  // ── Game states ───────────────────────────────────────────────────────────
  const GSTATE = {
    TITLE:     'title',
    ROUND_IN:  'round_in',   // "ROUND X" banner
    FIGHT:     'fight',
    ROUND_END: 'round_end',  // KO/timeout resolution + banner
    MATCH_END: 'match_end',  // winner screen
    PAUSED:    'paused',
  };

  // ── Staged shot mode ──────────────────────────────────────────────────────
  const urlParams = new URLSearchParams(window.location.search);
  const shotMode = urlParams.get('shot'); // 'start' | 'play' | 'finisher' | 'end'

  // ── Game world state ──────────────────────────────────────────────────────
  let state = GSTATE.TITLE;
  let prevState = null;
  let roundNumber = 1;
  let roundTimer = CONFIG.ROUND_TIME; // seconds remaining
  let bannerText = '';
  let bannerTimer = 0;
  let bannerSubText = '';
  let matchWinner = null; // 'BARA' | 'PETIR' | null

  let f1, f2;

  // Global effect state
  const game = {
    f1: null,
    f2: null,
    hitstopFrames: 0,
    shakeIntensity: 0,
    koTriggered: false,
    koSlowTimer: 0,
    sparks: [],
    totalTime: 0,
    finisherActive: false,
    finisherTimer: 0,
  };

  let muted = false;
  let paused = false;
  let lastTimestamp = 0;
  let accumulator = 0;

  // ── HUD element references ────────────────────────────────────────────────
  const hudEl = {
    hp1:          document.getElementById('hp1-fill'),
    hp2:          document.getElementById('hp2-fill'),
    meter1:       document.getElementById('meter1-fill'),
    meter2:       document.getElementById('meter2-fill'),
    timer:        document.getElementById('timer'),
    banner:       document.getElementById('banner'),
    bannerSub:    document.getElementById('banner-sub'),
    pips1:        document.getElementById('pips1'),
    pips2:        document.getElementById('pips2'),
    overlay:      document.getElementById('overlay'),
    overlayTitle: document.getElementById('overlay-title'),
    overlaySub:   document.getElementById('overlay-sub'),
    overlayMsg:   document.getElementById('overlay-msg'),
    muteBadge:    document.getElementById('mute-badge'),
  };

  // ── Initialise ────────────────────────────────────────────────────────────
  function initRound() {
    f1 = createFighter('BARA', 1);
    f2 = createFighter('PETIR', 2);
    if (matchWinner === null) {
      // Preserve round wins across rounds
    } else {
      f1.roundWins = 0;
      f2.roundWins = 0;
    }
    if (game.f1) { f1.roundWins = game.f1.roundWins; }
    if (game.f2) { f2.roundWins = game.f2.roundWins; }
    game.f1 = f1;
    game.f2 = f2;
    game.hitstopFrames = 0;
    game.shakeIntensity = 0;
    game.koTriggered = false;
    game.koSlowTimer = 0;
    game.sparks = [];
    game.finisherActive = false;
    game.finisherTimer = 0;
    roundTimer = CONFIG.ROUND_TIME;
    updatePips();
  }

  function resetMatch() {
    matchWinner = null;
    roundNumber = 1;
    game.f1 = null;
    game.f2 = null;
    initRound();
  }

  // ── HUD helpers ───────────────────────────────────────────────────────────
  function updateHUD() {
    if (hudEl.hp1) hudEl.hp1.style.width = (f1.hpFraction * 100).toFixed(1) + '%';
    if (hudEl.hp2) hudEl.hp2.style.width = (f2.hpFraction * 100).toFixed(1) + '%';
    if (hudEl.meter1) hudEl.meter1.style.width = (f1.meterFraction * 100).toFixed(1) + '%';
    if (hudEl.meter2) hudEl.meter2.style.width = (f2.meterFraction * 100).toFixed(1) + '%';
    if (hudEl.timer) hudEl.timer.textContent = Math.ceil(roundTimer);
  }

  function showBanner(text, sub, duration) {
    bannerText = text;
    bannerSubText = sub || '';
    bannerTimer = duration || CONFIG.BANNER_DURATION;
    if (hudEl.banner) {
      hudEl.banner.textContent = text;
      hudEl.banner.style.display = 'block';
    }
    if (hudEl.bannerSub) {
      hudEl.bannerSub.textContent = sub || '';
      hudEl.bannerSub.style.display = sub ? 'block' : 'none';
    }
  }

  function hideBanner() {
    bannerText = '';
    if (hudEl.banner) hudEl.banner.style.display = 'none';
    if (hudEl.bannerSub) hudEl.bannerSub.style.display = 'none';
  }

  function showOverlay(msg, titleText) {
    if (hudEl.overlay) hudEl.overlay.style.display = 'flex';
    if (hudEl.overlayMsg) hudEl.overlayMsg.textContent = msg;
    if (hudEl.overlayTitle) {
      hudEl.overlayTitle.textContent = titleText !== undefined ? titleText : 'EMBER CLASH';
      hudEl.overlayTitle.style.display = 'block';
    }
    if (hudEl.overlaySub) {
      hudEl.overlaySub.style.display = titleText !== undefined ? 'none' : 'block';
    }
    const startBtn = document.getElementById('start-btn');
    if (startBtn) {
      startBtn.textContent = titleText !== undefined ? 'REMATCH' : 'START';
    }
  }

  function hideOverlay() {
    if (hudEl.overlay) hudEl.overlay.style.display = 'none';
  }

  function updatePips() {
    function pips(el, wins) {
      if (!el) return;
      el.innerHTML = '';
      for (let i = 0; i < CONFIG.ROUNDS_TO_WIN; i++) {
        const pip = document.createElement('span');
        pip.className = 'pip' + (i < wins ? ' pip-filled' : '');
        el.appendChild(pip);
      }
    }
    pips(hudEl.pips1, f1 ? f1.roundWins : 0);
    pips(hudEl.pips2, f2 ? f2.roundWins : 0);
  }

  // ── Fighter physics & movement ─────────────────────────────────────────────
  function updateFighterPhysics(fighter, opponent, inp, dt) {
    // Auto-face opponent if not in a move
    if (!fighter.isInMoveState && fighter.state !== FSTATE.KO) {
      fighter.facing = fighter.x < opponent.x ? 1 : -1;
    }

    // Gravity
    if (fighter.isAirborne || fighter.y > CONFIG.FLOOR_Y + 0.001) {
      fighter.vy -= CONFIG.GRAVITY * dt;
      fighter.y += fighter.vy * dt;
      if (fighter.y <= CONFIG.FLOOR_Y) {
        fighter.y = CONFIG.FLOOR_Y;
        fighter.vy = 0;
        fighter.isAirborne = false;
        if (fighter.state === FSTATE.AIR_JAB || fighter.state === FSTATE.JUMP) {
          fighter.state = FSTATE.IDLE;
          fighter.frameTimer = 0;
        }
      } else {
        fighter.isAirborne = true;
      }
    }

    if (fighter.state === FSTATE.KO) return; // no input when KO'd

    // Advance frame timer for moves
    if (fighter.isInMoveState || fighter.state === FSTATE.HIT) {
      fighter.frameTimer--;

      // Phase transitions for attack states
      if (fighter.isInMoveState) {
        const mv = fighter.move;
        if (mv) {
          const totalFrames = mv.startup + mv.active + mv.recovery;
          const remaining = fighter.frameTimer;
          const elapsed = totalFrames - remaining;
          if (elapsed < mv.startup) {
            fighter.statePhase = 'startup';
          } else if (elapsed < mv.startup + mv.active) {
            fighter.statePhase = 'active';
          } else {
            fighter.statePhase = 'recovery';
          }
        }
      }

      if (fighter.frameTimer <= 0) {
        // Move finished
        fighter.state = fighter.isAirborne ? FSTATE.JUMP : FSTATE.IDLE;
        fighter.frameTimer = 0;
        fighter.hitConnected = false;
        fighter.statePhase = 'startup';
        // Cancel Petir dash
        fighter.dashTimer = 0;
        fighter.dashDir = 0;
      }
      return; // No new input during a move or hit stun
    }

    // Handle block
    if (inp.block && !fighter.isAirborne) {
      fighter.state = FSTATE.BLOCK;
      return;
    } else if (fighter.state === FSTATE.BLOCK && !inp.block) {
      fighter.state = FSTATE.IDLE;
    }

    // Movement
    if (!fighter.isInMoveState) {
      let moved = false;
      if (inp.left) {
        fighter.x -= fighter.def.walkSpeed * dt;
        if (!fighter.isAirborne) { fighter.state = FSTATE.WALK; moved = true; }
      }
      if (inp.right) {
        fighter.x += fighter.def.walkSpeed * dt;
        if (!fighter.isAirborne) { fighter.state = FSTATE.WALK; moved = true; }
      }
      if (!moved && fighter.state === FSTATE.WALK) fighter.state = FSTATE.IDLE;

      // Arena clamp
      const half = CONFIG.WORLD_WIDTH * 0.5 - 0.45;
      fighter.x = Math.max(-half, Math.min(half, fighter.x));
    }

    // Jump
    if (inp.jump && !fighter.isAirborne) {
      fighter.vy = fighter.def.jumpVelocity || CONFIG.JUMP_VELOCITY;
      fighter.isAirborne = true;
      fighter.state = FSTATE.JUMP;
    }

    // Attacks — priority: finisher > special > heavy > jab > air jab
    function startMove(moveName, isAir) {
      const mv = fighter.def.moves[moveName];
      if (!mv) return;
      fighter.state = moveName === 'airJab' ? FSTATE.AIR_JAB :
                      moveName === 'finisher' ? FSTATE.FINISHER :
                      moveName === 'special' ? FSTATE.SPECIAL :
                      moveName === 'heavy' ? FSTATE.HEAVY : FSTATE.JAB;
      fighter.frameTimer = mv.startup + mv.active + mv.recovery;
      fighter.hitConnected = false;
      fighter.statePhase = 'startup';
    }

    // Determine if finisher is available
    const finisherAvailable = COMBAT.canTriggerFinisher(fighter, opponent);

    if (inp.special) {
      const mv = finisherAvailable ? fighter.def.moves.finisher : fighter.def.moves.special;
      if (mv && fighter.meter >= (mv.meterCost || 0)) {
        if (finisherAvailable) {
          fighter.meter = 0;
          startMove('finisher');
          game.finisherActive = true;
          game.finisherTimer = 1.5;
          AUDIO.playFinisher();
        } else if (fighter.meter >= mv.meterCost) {
          fighter.meter -= mv.meterCost;
          startMove('special');
          if (fighter.defName === 'BARA') {
            // Spawn projectile
            fighter.projectile = {
              x: fighter.x + fighter.facing * 0.6,
              y: fighter.y,
              vx: fighter.facing * fighter.def.moves.special.projectileSpeed,
              hit: false,
            };
            AUDIO.playEmberBolt();
          } else {
            // Petir dash
            fighter.dashTimer = fighter.def.moves.special.dashDuration;
            fighter.dashDir = fighter.facing;
            AUDIO.playLightningDash();
          }
        }
      }
    } else if (inp.heavy && !fighter.isAirborne) {
      startMove('heavy');
    } else if (inp.jab) {
      if (fighter.isAirborne) startMove('airJab', true);
      else startMove('jab');
    }

    // Audio for moves
    if (inp.jab && fighter.state === FSTATE.JAB) AUDIO.playJabHit();
    if (inp.heavy && fighter.state === FSTATE.HEAVY) AUDIO.playHeavyHit();
  }

  // ── Projectile update ─────────────────────────────────────────────────────
  function updateProjectile(fighter, dt) {
    const proj = fighter.projectile;
    if (!proj || proj.hit) {
      fighter.projectile = null;
      return;
    }
    proj.x += proj.vx * dt;
    // Off screen → remove
    if (Math.abs(proj.x) > CONFIG.WORLD_WIDTH * 0.6) {
      fighter.projectile = null;
    }
  }

  // ── Petir dash update ─────────────────────────────────────────────────────
  function updateDash(fighter, dt) {
    if (fighter.dashTimer > 0 && fighter.state === FSTATE.SPECIAL) {
      fighter.dashTimer--;
      fighter.x += fighter.dashDir * fighter.def.moves.special.dashSpeed * dt;
      const half = CONFIG.WORLD_WIDTH * 0.5 - 0.45;
      fighter.x = Math.max(-half, Math.min(half, fighter.x));
    }
  }

  // ── Round-end logic ───────────────────────────────────────────────────────
  function resolveRoundEnd(winner) {
    state = GSTATE.ROUND_END;
    let winnerFighter = null;

    if (winner === 'f1') {
      f1.roundWins++;
      winnerFighter = f1;
      showBanner('K.O.', f1.name + ' WINS!', CONFIG.ROUND_END_DELAY);
    } else if (winner === 'f2') {
      f2.roundWins++;
      winnerFighter = f2;
      showBanner('K.O.', f2.name + ' WINS!', CONFIG.ROUND_END_DELAY);
    } else {
      // Draw — both take small damage / replay
      showBanner('DRAW', 'ROUND REPLAYS', CONFIG.ROUND_END_DELAY);
    }

    updatePips();

    // Check for match win
    if (f1.roundWins >= CONFIG.ROUNDS_TO_WIN) {
      matchWinner = 'f1';
    } else if (f2.roundWins >= CONFIG.ROUNDS_TO_WIN) {
      matchWinner = 'f2';
    }

    setTimeout(() => {
      hideBanner();
      if (matchWinner) {
        const winName = matchWinner === 'f1' ? f1.name : f2.name;
        if (matchWinner === 'f1') f2.hp = 0; else f1.hp = 0;
        updateHUD();
        hideBanner();
        showOverlay('PRESS ENTER TO PLAY AGAIN', winName + ' WINS!');
        state = GSTATE.MATCH_END;
        AUDIO.playWinFanfare();
      } else {
        // Start next round
        roundNumber++;
        const roundWins1 = f1.roundWins;
        const roundWins2 = f2.roundWins;
        initRound();
        f1.roundWins = roundWins1;
        f2.roundWins = roundWins2;
        updatePips();
        startRound();
      }
    }, CONFIG.ROUND_END_DELAY * 1000);
  }

  function startRound() {
    state = GSTATE.ROUND_IN;
    hideBanner();
    hideOverlay();
    showBanner('ROUND ' + roundNumber, '', 1.2);
    setTimeout(() => {
      hideBanner();
      showBanner('FIGHT!', '', 0.6);
      setTimeout(() => {
        hideBanner();
        state = GSTATE.FIGHT;
        AUDIO.playRoundStart();
      }, 600);
    }, 1200);
  }

  // ── Staged screenshot setup ───────────────────────────────────────────────
  function setupShotMode(mode) {
    switch (mode) {
      case 'start':
      case null:
      case undefined:
        // Title screen — just show overlay
        state = GSTATE.TITLE;
        break;
      case 'play': {
        // Mid-fight: both fighters mid-attack, partly drained health, sparks
        resetMatch();
        state = GSTATE.FIGHT;
        game.stagedFreeze = true;
        hideOverlay();
        f1.x = -1.2;
        f2.x = 1.2;
        f1.facing = 1;
        f2.facing = -1;
        f1.hp = Math.round(f1.maxHp * 0.55);
        f2.hp = Math.round(f2.maxHp * 0.42);
        f1.meter = 60;
        f2.meter = 40;
        f1.state = FSTATE.HEAVY;
        f1.frameTimer = 10;
        f1.statePhase = 'active';
        f2.state = FSTATE.JAB;
        f2.frameTimer = 10;
        f2.statePhase = 'active';
        // Force a spark at contact point
        game.sparks.push({ x: 0, y: CONFIG.FLOOR_Y + 1.0, timer: 1.0, isBlock: false });
        hideBanner();
        break;
      }
      case 'finisher': {
        resetMatch();
        state = GSTATE.FIGHT;
        game.stagedFreeze = true;
        hideOverlay();
        f1.x = -1.2;
        f2.x = 1.2;
        f1.facing = 1;
        f2.facing = -1;
        f1.hp = Math.round(f1.maxHp * 0.70);
        f2.hp = Math.round(f2.maxHp * 0.08); // opponent near-dead
        f1.meter = 100;
        f1.state = FSTATE.FINISHER;
        f1.frameTimer = 18;
        f1.statePhase = 'active';
        f2.state = FSTATE.HIT;
        f2.frameTimer = 20;
        game.finisherActive = true;
        game.finisherTimer = 99;
        game.shakeIntensity = 8;
        game.sparks.push({ x: 0, y: CONFIG.FLOOR_Y + 1.0, timer: 1.0, isBlock: false });
        showBanner('FINAL RITE', 'EMBERFALL', 999);
        break;
      }
      case 'end': {
        resetMatch();
        f1.roundWins = CONFIG.ROUNDS_TO_WIN;
        matchWinner = 'f1';
        f2.hp = 0;
        f2.state = FSTATE.KO;
        state = GSTATE.MATCH_END;
        updateHUD();
        hideBanner();
        showOverlay('PRESS ENTER TO PLAY AGAIN', f1.name + ' WINS!');
        updatePips();
        break;
      }
    }
  }

  // ── Main loop ─────────────────────────────────────────────────────────────
  function loop(timestamp) {
    requestAnimationFrame(loop);

    const rawDt = Math.min((timestamp - lastTimestamp) / 1000, 0.05);
    lastTimestamp = timestamp;
    game.totalTime += rawDt;

    // Consume global input
    if (INPUT.consumeMute()) {
      muted = AUDIO.toggleMute();
      if (hudEl.muteBadge) hudEl.muteBadge.style.display = muted ? 'block' : 'none';
    }
    if (INPUT.consumePause() && state === GSTATE.FIGHT) {
      paused = !paused;
    }

    if (paused) {
      RENDER.update(game, 0);
      INPUT.flush();
      return;
    }

    // Slow-motion for KO / finisher
    let timeScale = 1;
    if (game.koSlowTimer > 0) {
      timeScale = CONFIG.KO_SLOWMO_SCALE;
      game.koSlowTimer -= rawDt;
    }
    if (game.finisherActive) {
      timeScale = 0.35;
      game.finisherTimer -= rawDt;
      if (game.finisherTimer <= 0) {
        game.finisherActive = false;
        timeScale = 1;
      }
    }

    const dt = rawDt * timeScale;

    switch (state) {
      case GSTATE.TITLE: {
        if (INPUT.consumeStart()) {
          hideOverlay();
          AUDIO.resume();
          AUDIO.playTitleJingle();
          resetMatch();
          startRound();
        }
        // Fighters idle on title
        if (f1 && f2) RENDER.update(game, dt);
        break;
      }

      case GSTATE.ROUND_IN:
      case GSTATE.ROUND_END:
      case GSTATE.MATCH_END: {
        if (state === GSTATE.MATCH_END && INPUT.consumeStart()) {
          hideOverlay();
          hideBanner();
          matchWinner = null;
          roundNumber = 1;
          resetMatch();
          startRound();
        }
        RENDER.update(game, dt);
        break;
      }

      case GSTATE.FIGHT: {
        if (INPUT.consumeRestart()) {
          hideBanner();
          hideOverlay();
          matchWinner = null;
          roundNumber = 1;
          resetMatch();
          startRound();
          break;
        }

        const inp1 = INPUT.getPlayerState(1);
        const inp2 = INPUT.getPlayerState(2);

        // Hitstop: freeze game logic
        if (game.hitstopFrames > 0) {
          game.hitstopFrames--;
          RENDER.update(game, 0);
          INPUT.flush();
          return;
        }

        if (game.stagedFreeze) {
          updateHUD();
          RENDER.update(game, 0);
          return;
        }

        // Update fighters
        updateFighterPhysics(f1, f2, inp1, dt);
        updateFighterPhysics(f2, f1, inp2, dt);

        // Dash (Petir)
        updateDash(f2, dt);

        // Projectile (Bara)
        updateProjectile(f1, dt);

        // Separate overlapping fighters
        separateFighters(f1, f2);

        // Combat resolution
        game.koTriggered = false;
        COMBAT.resolve(game, dt, f1, f2);

        // Round timer
        if (!game.koTriggered) {
          roundTimer -= rawDt;
          if (roundTimer <= 0) {
            roundTimer = 0;
            // Timeout: higher HP wins
            if (f1.hp > f2.hp) resolveRoundEnd('f1');
            else if (f2.hp > f1.hp) resolveRoundEnd('f2');
            else resolveRoundEnd('draw');
          }
        } else {
          // KO
          AUDIO.playKO();
          if (!f1.isAlive) resolveRoundEnd('f2');
          else if (!f2.isAlive) resolveRoundEnd('f1');
        }

        updateHUD();
        RENDER.update(game, dt);
        break;
      }
    }

    INPUT.flush();
  }

  // ── Boot ──────────────────────────────────────────────────────────────────
  function boot() {
    AUDIO.init();
    const canvas = document.getElementById('game-canvas');
    RENDER.init(canvas);

    // Create idle fighters for title screen
    game.f1 = createFighter('BARA', 1);
    game.f2 = createFighter('PETIR', 2);
    f1 = game.f1;
    f2 = game.f2;
    updatePips();

    if (shotMode && shotMode !== 'start') {
      setupShotMode(shotMode);
    } else {
      showOverlay('PRESS ENTER OR CLICK TO PLAY');
    }

    // Start button binding
    INPUT.bindButton('start-btn', () => {
      AUDIO.resume();
      if (state === GSTATE.TITLE) {
        hideOverlay();
        AUDIO.playTitleJingle();
        resetMatch();
        startRound();
      } else if (state === GSTATE.MATCH_END) {
        hideOverlay();
        hideBanner();
        matchWinner = null;
        roundNumber = 1;
        resetMatch();
        startRound();
      }
    });

    lastTimestamp = performance.now();
    requestAnimationFrame(loop);
  }

  window.addEventListener('DOMContentLoaded', boot);
})();
