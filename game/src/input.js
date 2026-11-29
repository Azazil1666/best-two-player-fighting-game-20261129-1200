// input.js — keyboard and mouse state for both players

const INPUT = (() => {
  // Key maps
  const P1_MAP = {
    left:    'KeyA',
    right:   'KeyD',
    jump:    'KeyW',
    block:   'KeyS',
    jab:     'KeyF',
    heavy:   'KeyG',
    special: 'KeyH',
  };
  const P2_MAP = {
    left:    'ArrowLeft',
    right:   'ArrowRight',
    jump:    'ArrowUp',
    block:   'ArrowDown',
    jab:     'KeyJ',
    heavy:   'KeyK',
    special: 'KeyL',
  };

  // Pressed = just pressed this frame; held = currently held
  const held = {};
  const justPressed = {};
  const justReleased = {};

  // Global action keys (not per-player)
  let startPressed = false;
  let restartPressed = false;
  let pausePressed = false;
  let mutePressed = false;

  function onKeyDown(e) {
    if (held[e.code]) return; // ignore repeat
    held[e.code] = true;
    justPressed[e.code] = true;
    if (e.code === 'Enter' || e.code === 'NumpadEnter') startPressed = true;
    if (e.code === 'KeyR') restartPressed = true;
    if (e.code === 'KeyP') pausePressed = true;
    if (e.code === 'KeyM') mutePressed = true;
    // Prevent browser default for game keys
    const gameCodes = new Set([
      'KeyA','KeyD','KeyW','KeyS','KeyF','KeyG','KeyH',
      'ArrowLeft','ArrowRight','ArrowUp','ArrowDown',
      'KeyJ','KeyK','KeyL','Space',
    ]);
    if (gameCodes.has(e.code)) e.preventDefault();
  }

  function onKeyUp(e) {
    held[e.code] = false;
    justReleased[e.code] = true;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  // Returns current state for a player (1 or 2)
  function getPlayerState(playerNum) {
    const map = playerNum === 1 ? P1_MAP : P2_MAP;
    return {
      left:    !!held[map.left],
      right:   !!held[map.right],
      jump:    !!justPressed[map.jump],
      block:   !!held[map.block],
      jab:     !!justPressed[map.jab],
      heavy:   !!justPressed[map.heavy],
      special: !!justPressed[map.special],
    };
  }

  function consumeStart() {
    const v = startPressed;
    startPressed = false;
    return v;
  }
  function consumeRestart() {
    const v = restartPressed;
    restartPressed = false;
    return v;
  }
  function consumePause() {
    const v = pausePressed;
    pausePressed = false;
    return v;
  }
  function consumeMute() {
    const v = mutePressed;
    mutePressed = false;
    return v;
  }

  // Clear just-pressed/just-released at end of each frame
  function flush() {
    for (const k in justPressed) delete justPressed[k];
    for (const k in justReleased) delete justReleased[k];
  }

  // On-screen button handling
  function bindButton(id, action) {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('pointerdown', () => { action(); });
  }

  return {
    getPlayerState,
    consumeStart,
    consumeRestart,
    consumePause,
    consumeMute,
    flush,
    bindButton,
  };
})();
