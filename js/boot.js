/* ═══════════════════════════════════════════════════════════
   شتاب — boot: init, resize, adaptive quality, lifecycle
   ═══════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const G = window.G;

  function ready(fn) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn);
    else fn();
  }

  /* ── adaptive resolution (quality: auto) ── */
  let autoScale = 1;
  let frameAvg = 16.7;
  let lastTs = 0;
  let windowTime = 0;
  let windowFrames = 0;
  let coolDown = 0;

  function autoLoop(ts) {
    requestAnimationFrame(autoLoop);
    if (document.hidden) { lastTs = 0; return; }
    if (!lastTs) { lastTs = ts; return; }
    const dt = ts - lastTs;
    lastTs = ts;
    if (dt > 250) return; // tab switch / stutter spike
    windowTime += dt;
    windowFrames++;
    if (windowTime < 1800) return;
    const avg = windowTime / windowFrames;
    windowTime = 0;
    windowFrames = 0;

    if (G.P.settings.quality !== 'auto') { autoScale = 1; return; }
    if (coolDown > 0) { coolDown--; return; }

    if (avg > 25 && autoScale > 0.56) {
      autoScale = Math.max(0.56, autoScale - 0.12);
      G.World.setScale(autoScale);
      coolDown = 1;
    } else if (avg < 13.5 && autoScale < 1) {
      autoScale = Math.min(1, autoScale + 0.08);
      G.World.setScale(autoScale);
      coolDown = 1;
    }
    frameAvg = avg;
  }

  ready(function () {
    G.Store.load();
    G.Missions.ensure();

    const stage = document.getElementById('stage');
    G.World.init(stage);
    G.Game.init();
    G.UI.bind();
    G.UI.applyQuality();
    G.UI.showScreen('home');
    if (G.Eitaa && G.Eitaa.ready) G.Eitaa.ready();

    // resize (debounced lightly via rAF)
    let resizeRaf = 0;
    const onResize = () => {
      if (resizeRaf) return;
      resizeRaf = requestAnimationFrame(() => {
        resizeRaf = 0;
        G.World.resize();
      });
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', () => setTimeout(onResize, 180));

    // pause automatically when the page is hidden mid-run
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && G.Game.mode === 'play') G.Game.pause();
    });

    // audio unlock on first gesture (mobile browsers)
    let unlocked = false;
    const unlock = () => {
      if (unlocked) return;
      unlocked = true;
      G.Audio.init();
      G.Audio.resume();
      if (G.Game.mode === 'attract' || G.Game.mode === 'countdown' || G.Game.mode === 'paused') {
        if (G.P.settings.music) G.Audio.startMusic();
      }
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock);
    window.addEventListener('touchstart', unlock, { passive: true });

    // keyboard start from home
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && G.Game.mode === 'attract') {
        const home = document.getElementById('screen-home');
        if (home && !home.classList.contains('is-hidden')) document.getElementById('btnPlay').click();
      }
    });

    // adaptive quality loop
    if (G.P.settings.quality === 'auto') requestAnimationFrame(autoLoop);

    // PWA service worker: bypass HTTP cache for sw.js and refresh once when a new build takes over
    if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
      const hadSW = !!navigator.serviceWorker.controller;
      let reloaded = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!hadSW || reloaded) return;
        try { if (sessionStorage.getItem('sw-refreshed') === '1') return; sessionStorage.setItem('sw-refreshed', '1'); } catch (e) {}
        reloaded = true;
        location.reload();
      });
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((reg) => {
          if (reg && reg.update) reg.update().catch(() => {});
        }).catch(() => {});
      });
    }
  });
})();
