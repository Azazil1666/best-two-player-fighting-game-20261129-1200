// audio.js — synthesised sound effects with Web Audio API, mute toggle

const AUDIO = (() => {
  let ctx = null;
  let muted = false;
  let masterGain = null;

  function init() {
    if (ctx) return;
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    masterGain = ctx.createGain();
    masterGain.gain.value = 0.6;
    masterGain.connect(ctx.destination);
  }

  function resume() {
    if (ctx && ctx.state === 'suspended') ctx.resume();
  }

  function toggleMute() {
    muted = !muted;
    if (masterGain) masterGain.gain.value = muted ? 0 : 0.6;
    return muted;
  }

  // Generic synthesiser helpers
  function osc(type, freq, gain, start, dur, dest) {
    if (!ctx) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, start);
    g.gain.setValueAtTime(gain, start);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    o.connect(g);
    g.connect(dest || masterGain);
    o.start(start);
    o.stop(start + dur + 0.01);
  }

  function noise(gain, start, dur, lpFreq, dest) {
    if (!ctx) return;
    const bufSize = ctx.sampleRate * Math.min(dur, 1.0);
    const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = lpFreq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, start);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    src.connect(lp);
    lp.connect(g);
    g.connect(dest || masterGain);
    src.start(start);
    src.stop(start + dur + 0.01);
  }

  // Sound effects
  function playJabHit() {
    if (!ctx) return;
    const t = ctx.currentTime;
    noise(0.35, t, 0.07, 1800);
    osc('square', 180, 0.18, t, 0.06);
  }

  function playHeavyHit() {
    if (!ctx) return;
    const t = ctx.currentTime;
    noise(0.6, t, 0.14, 900);
    osc('sawtooth', 90, 0.3, t, 0.1);
    osc('square', 60, 0.2, t, 0.14);
  }

  function playBlockSpark() {
    if (!ctx) return;
    const t = ctx.currentTime;
    noise(0.2, t, 0.05, 3500);
    osc('sine', 440, 0.1, t, 0.08);
  }

  function playEmberBolt() {
    if (!ctx) return;
    const t = ctx.currentTime;
    osc('sawtooth', 320, 0.25, t, 0.05);
    osc('sawtooth', 280, 0.15, t + 0.03, 0.18);
    noise(0.1, t, 0.22, 2200);
  }

  function playLightningDash() {
    if (!ctx) return;
    const t = ctx.currentTime;
    osc('square', 660, 0.3, t, 0.04);
    osc('sine', 880, 0.2, t + 0.02, 0.1);
    noise(0.25, t, 0.12, 4000);
  }

  function playFinisher() {
    if (!ctx) return;
    const t = ctx.currentTime;
    // Big boom
    noise(0.9, t, 0.4, 400);
    osc('sawtooth', 55, 0.5, t, 0.5);
    osc('square', 110, 0.3, t + 0.05, 0.4);
    // Flash tone
    osc('sine', 880, 0.4, t, 0.08);
    osc('sine', 1760, 0.2, t + 0.06, 0.1);
  }

  function playKO() {
    if (!ctx) return;
    const t = ctx.currentTime;
    // Descending whoosh
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(400, t);
    o.frequency.exponentialRampToValueAtTime(60, t + 0.5);
    g.gain.setValueAtTime(0.4, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
    o.connect(g);
    g.connect(masterGain);
    o.start(t);
    o.stop(t + 0.65);
    noise(0.5, t, 0.5, 600);
  }

  function playRoundStart() {
    if (!ctx) return;
    const t = ctx.currentTime;
    osc('square', 440, 0.3, t, 0.1);
    osc('square', 660, 0.3, t + 0.12, 0.1);
    osc('square', 880, 0.35, t + 0.24, 0.18);
  }

  function playTitleJingle() {
    if (!ctx) return;
    const t = ctx.currentTime;
    const melody = [220, 277, 330, 415, 494, 554, 659, 554];
    for (let i = 0; i < melody.length; i++) {
      osc('square', melody[i], 0.2, t + i * 0.12, 0.1);
    }
  }

  function playWinFanfare() {
    if (!ctx) return;
    const t = ctx.currentTime;
    osc('square', 523, 0.25, t, 0.1);
    osc('square', 659, 0.25, t + 0.1, 0.1);
    osc('square', 784, 0.25, t + 0.2, 0.1);
    osc('square', 1047, 0.3, t + 0.3, 0.3);
  }

  return {
    init, resume, toggleMute,
    playJabHit, playHeavyHit, playBlockSpark,
    playEmberBolt, playLightningDash,
    playFinisher, playKO, playRoundStart,
    playTitleJingle, playWinFanfare,
  };
})();
