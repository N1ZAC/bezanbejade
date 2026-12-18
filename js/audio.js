/* ═══════════════════════════════════════════════════════════
   شتاب — audio: procedural engine, wind, sfx, synth music
   ═══════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const G = window.G;

  let ctx = null;
  let master, sfxBus, musicBus;
  let engine = null;
  let wind = null;
  let started = false;
  let musicTimer = 0;
  let nextNoteTime = 0;
  let step = 0;
  let musicGain = null;

  const AC = window.AudioContext || window.webkitAudioContext;

  function makeNoiseBuffer(seconds) {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      // slight brown-ish smoothing for a warmer noise
      last = (last + 0.04 * white) / 1.04;
      d[i] = white * 0.7 + last * 2.2;
    }
    return buf;
  }

  /* ───────────── per-car engine profiles (distinct voice for every car) ───────────── */
  // هر ماشین امضای صوتی خودش را دارد: جنس موج، فرکانس پایه، کشش دور موتور، فیلتر و باد
  const ENGINE_PROFILES = {
    paykan: { key: 'paykan', o1: 'sawtooth', o2: 'square',   base: 43, span: 96,  ratio: 1.502, o2g: 0.42, cut0: 250, cutSpan: 760,  q: 2.7, vol: 0.070, volSpan: 0.050, nitroHz: 22, nitroCut: 360, wind: 0.90 },
    pride:  { key: 'pride',  o1: 'triangle', o2: 'sawtooth', base: 52, span: 118, ratio: 2.01,  o2g: 0.26, cut0: 390, cutSpan: 1020, q: 1.7, vol: 0.060, volSpan: 0.060, nitroHz: 28, nitroCut: 440, wind: 1.08 },
    pe206:  { key: 'pe206',  o1: 'square',   o2: 'sawtooth', base: 61, span: 136, ratio: 3.01,  o2g: 0.20, cut0: 540, cutSpan: 1280, q: 3.4, vol: 0.047, volSpan: 0.058, nitroHz: 34, nitroCut: 520, wind: 1.00 },
    samand: { key: 'samand', o1: 'sawtooth', o2: 'triangle', base: 49, span: 110, ratio: 2.00,  o2g: 0.32, cut0: 330, cutSpan: 1040, q: 2.1, vol: 0.062, volSpan: 0.056, nitroHz: 26, nitroCut: 410, wind: 1.02 },
    patrol: { key: 'patrol', o1: 'square',   o2: 'square',   base: 33, span: 74,  ratio: 0.501, o2g: 0.50, cut0: 190, cutSpan: 600,  q: 3.1, vol: 0.082, volSpan: 0.048, nitroHz: 16, nitroCut: 280, wind: 1.24 },
    sport:  { key: 'sport',  o1: 'sawtooth', o2: 'sawtooth', base: 68, span: 164, ratio: 2.995, o2g: 0.30, cut0: 640, cutSpan: 1940, q: 4.3, vol: 0.056, volSpan: 0.066, nitroHz: 42, nitroCut: 620, wind: 1.16 }
  };
  let carProfileId = 'samand';

  function applyCarProfile(id) {
    const p = ENGINE_PROFILES[id] || ENGINE_PROFILES.samand;
    carProfileId = p.key;
    if (!ctx || !engine) return;
    const now = ctx.currentTime;
    engine.o1.type = p.o1;
    engine.o2.type = p.o2;
    engine.o2g.gain.setTargetAtTime(p.o2g, now, 0.04);
    engine.eFilter.Q.setTargetAtTime(p.q, now, 0.06);
    engine.profile = p;
  }
  function setCar(style) {
    if (!ENGINE_PROFILES[style]) style = 'samand';
    if (style === carProfileId && engine && engine.profile === ENGINE_PROFILES[style]) return;
    applyCarProfile(style);
  }

  function init() {
    if (ctx || !AC) return;
    try {
      ctx = new AC();
    } catch (e) { ctx = null; return; }
    master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(ctx.destination);

    sfxBus = ctx.createGain();
    sfxBus.gain.value = 0.9;
    sfxBus.connect(master);

    musicBus = ctx.createGain();
    musicBus.gain.value = 0.42;
    musicBus.connect(master);

    // engine: two oscillators into a low-pass; profile shapes waveform, pitch and filter
    const eGain = ctx.createGain();
    eGain.gain.value = 0;
    const eFilter = ctx.createBiquadFilter();
    eFilter.type = 'lowpass';
    eFilter.frequency.value = 420;
    eFilter.Q.value = 2.2;
    const o1 = ctx.createOscillator();
    o1.type = 'sawtooth';
    o1.frequency.value = 55;
    const o2 = ctx.createOscillator();
    o2.type = 'square';
    o2.frequency.value = 110.5;
    const o2g = ctx.createGain();
    o2g.gain.value = 0.35;
    o1.connect(eFilter);
    o2.connect(o2g);
    o2g.connect(eFilter);
    eFilter.connect(eGain);
    eGain.connect(master);
    o1.start();
    o2.start();
    engine = { o1, o2, o2g, eGain, eFilter, targetVol: 0, targetFreq: 55, targetCut: 420, profile: null };
    applyCarProfile(carProfileId);

    // wind / road noise
    try {
      const src = ctx.createBufferSource();
      src.buffer = makeNoiseBuffer(2.2);
      src.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 900;
      bp.Q.value = 0.55;
      const wGain = ctx.createGain();
      wGain.gain.value = 0;
      src.connect(bp);
      bp.connect(wGain);
      wGain.connect(master);
      src.start();
      wind = { src, bp, wGain, targetVol: 0 };
    } catch (e) { wind = null; }

    started = true;
  }

  function resume() {
    if (!ctx) init();
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  const frequencies = {};

  function tone(freq, dur, type, vol, when, slideTo) {
    if (!ctx) return;
    const t = when || ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol || 0.1), t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(sfxBus);
    o.start(t);
    o.stop(t + dur + 0.03);
  }

  function noise(dur, vol, freq, q, slideTo, when) {
    if (!ctx) return;
    const t = when || ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = makeNoiseBuffer(Math.max(0.25, dur));
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(freq || 1000, t);
    f.Q.value = q || 1;
    if (slideTo) f.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.12, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(sfxBus);
    src.start(t);
    src.stop(t + dur + 0.04);
  }

  const SFX = {
    click() { resume(); tone(720, 0.06, 'triangle', 0.07); },
    back() { resume(); tone(420, 0.08, 'triangle', 0.06, 0, 300); },
    start() {
      resume();
      const t = ctx ? ctx.currentTime : 0;
      tone(392, 0.14, 'triangle', 0.1, t);
      tone(523, 0.14, 'triangle', 0.1, t + 0.11);
      tone(784, 0.3, 'triangle', 0.11, t + 0.22);
    },
    coin() { resume(); tone(1318, 0.07, 'sine', 0.09); tone(1760, 0.14, 'sine', 0.08, ctx && ctx.currentTime + 0.055); },
    near() { resume(); noise(0.24, 0.14, 500, 0.9, 2400); tone(240, 0.16, 'sine', 0.03, 0, 140); },
    crash() {
      resume();
      noise(0.55, 0.32, 260, 0.6, 70);
      tone(110, 0.4, 'square', 0.18, 0, 42);
      tone(58, 0.55, 'sawtooth', 0.16, 0, 30);
    },
    hit() {
      resume();
      noise(0.22, 0.2, 480, 0.7, 120);
      tone(150, 0.2, 'square', 0.12, 0, 70);
    },
    nitro() {
      resume();
      noise(0.7, 0.2, 380, 0.8, 3600);
      tone(160, 0.5, 'sawtooth', 0.08, 0, 520);
    },
    pickup() { resume(); tone(660, 0.08, 'triangle', 0.08); tone(990, 0.12, 'triangle', 0.08, ctx && ctx.currentTime + 0.07); },
    unlock() { resume(); const t = ctx ? ctx.currentTime : 0; [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.22, 'triangle', 0.09, t + i * 0.085)); },
    fail() { resume(); const t = ctx ? ctx.currentTime : 0; [420, 330, 247, 175].forEach((f, i) => tone(f, 0.28, 'triangle', 0.1, t + i * 0.13)); },
    police() { resume(); tone(760, 0.18, 'square', 0.05); tone(580, 0.18, 'square', 0.05, ctx && ctx.currentTime + 0.2); },
    mission() { resume(); const t = ctx ? ctx.currentTime : 0; [784, 988, 1318, 1568].forEach((f, i) => tone(f, 0.18, 'sine', 0.08, t + i * 0.07)); },
    tick() { resume(); tone(560, 0.07, 'square', 0.05); }
  };

  /* ───────────── procedural music ───────────── */
  // Am – F – C – G, 112 BPM, 16th-note arpeggio + soft kick
  const CHORDS = [
    [57, 60, 64, 69],  // Am
    [53, 57, 60, 65],  // F
    [48, 55, 60, 64],  // C
    [55, 59, 62, 67]   // G
  ];
  const BASS = [33, 29, 36, 31];
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const STEP_DUR = 60 / 112 / 4; // 16th note

  function pluck(freq, t, dur, vol, type) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    const f = ctx.createBiquadFilter();
    o.type = type || 'triangle';
    o.frequency.value = freq;
    f.type = 'lowpass';
    f.frequency.setValueAtTime(2400, t);
    f.frequency.exponentialRampToValueAtTime(700, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(f); f.connect(g); g.connect(musicBus);
    o.start(t); o.stop(t + dur + 0.03);
  }

  function kick(t) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(120, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
    g.gain.setValueAtTime(0.28, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    o.connect(g); g.connect(musicBus);
    o.start(t); o.stop(t + 0.22);
  }

  function scheduleMusic() {
    if (!ctx || !started) return;
    const p = G.P;
    if (!p.settings.music) return;
    const now = ctx.currentTime;
    if (nextNoteTime < now - 0.2) nextNoteTime = now + 0.05;
    while (nextNoteTime < now + 0.18) {
      const bar = Math.floor(step / 16) % 4;
      const s = step % 16;
      const chord = CHORDS[bar];
      const t = nextNoteTime;
      // arpeggio pattern
      const pattern = [0, 1, 2, 3, 2, 1, 0, 2, 0, 1, 2, 3, 3, 2, 1, 2];
      const note = chord[pattern[s]] + 12;
      pluck(mtof(note), t, 0.17, s % 4 === 0 ? 0.085 : 0.05, 'triangle');
      // bass on beats
      if (s % 4 === 0) {
        pluck(mtof(BASS[bar]), t, 0.35, 0.15, 'sawtooth');
      }
      if (s % 8 === 0) kick(t);
      // soft hat
      if (s % 2 === 1) {
        const g = ctx.createGain();
        const src = ctx.createBufferSource();
        src.buffer = makeNoiseBuffer(0.08);
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 6500;
        g.gain.setValueAtTime(0.012, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
        src.connect(hp); hp.connect(g); g.connect(musicBus);
        src.start(t); src.stop(t + 0.06);
      }
      nextNoteTime += STEP_DUR;
      step++;
    }
  }

  function startMusic() {
    if (!ctx || musicTimer) return;
    nextNoteTime = ctx.currentTime + 0.05;
    musicTimer = setInterval(scheduleMusic, 70);
  }
  function stopMusic() {
    if (musicTimer) { clearInterval(musicTimer); musicTimer = 0; }
  }

  /* ───────────── engine & wind continuous update ───────────── */
  let lastEngineUpdate = 0;
  function update(speedNorm, running, nitro) {
    if (!ctx || !engine) return;
    const now = ctx.currentTime;
    if (now - lastEngineUpdate < 0.05) return;
    lastEngineUpdate = now;
    const p = engine.profile || ENGINE_PROFILES.samand;
    const sfxOn = G.P.settings.sfx;
    const on = !!running && sfxOn;
    const targetVol = on ? p.vol + speedNorm * p.volSpan + (nitro ? 0.025 : 0) : 0;
    const targetFreq = p.base + speedNorm * p.span + (nitro ? p.nitroHz : 0);
    const targetCut = p.cut0 + speedNorm * p.cutSpan + (nitro ? p.nitroCut : 0);
    engine.eGain.gain.setTargetAtTime(targetVol, now, 0.08);
    engine.o1.frequency.setTargetAtTime(targetFreq, now, 0.06);
    engine.o2.frequency.setTargetAtTime(targetFreq * p.ratio, now, 0.06);
    engine.eFilter.frequency.setTargetAtTime(targetCut, now, 0.09);
    if (wind) {
      const wv = on ? (speedNorm * 0.075 + (nitro ? 0.03 : 0)) * p.wind : 0;
      wind.wGain.gain.setTargetAtTime(wv, now, 0.12);
      wind.bp.frequency.setTargetAtTime(500 + speedNorm * 1500, now, 0.1);
    }
    engine.targetVol = targetVol; engine.targetFreq = targetFreq; engine.targetCut = targetCut;
  }

  function silence() {
    if (!ctx || !engine) return;
    const now = ctx.currentTime;
    engine.eGain.gain.setTargetAtTime(0, now, 0.05);
    if (wind) wind.wGain.gain.setTargetAtTime(0, now, 0.05);
    engine.targetVol = 0;
    if (wind) wind.targetVol = 0;
  }

  function setMusicVolume(v) {
    if (musicBus) musicBus.gain.value = v;
  }

  G.Audio = {
    init, resume, sfx: SFX, update, silence, setCar, startMusic, stopMusic, setMusicVolume,
    profiles: ENGINE_PROFILES,
    get car() { return carProfileId; },
    get ctx() { return ctx; },
    get engine() { return engine; }
  };

  // attach the electronic-app bridge (optional, harmless elsewhere)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { silence(); stopMusic(); }
    else {
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
      if (started && G.P.settings.music) startMusic();
    }
  });
})();
