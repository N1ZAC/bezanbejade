/* ═══════════════════════════════════════════════════════════
   شتاب — core: utils, storage, profile, missions, toast
   ═══════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  const G = (window.G = window.G || {});
  const KEY = 'shtab.v2';

  /* ───────────── math & misc ───────────── */
  G.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  G.lerp = (a, b, t) => a + (b - a) * t;
  G.damp = (a, b, rate, dt) => G.lerp(a, b, 1 - Math.exp(-rate * dt));
  G.rand = (a, b) => a + Math.random() * (b - a);
  G.randInt = (a, b) => Math.floor(G.rand(a, b + 1));
  G.pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  G.chance = (p) => Math.random() < p;
  G.easeOut = (t) => 1 - Math.pow(1 - t, 3);
  G.fmt = (n) => Math.round(n).toLocaleString('en-US');
  G.now = () => performance.now();

  // deterministic 0..1 hash
  G.hash = function (n) {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
    return x - Math.floor(x);
  };

  G.seeded = function (seed) {
    let s = seed >>> 0;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  };

  G.todayKey = function () {
    const d = new Date();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  };

  G.yesterdayKey = function () {
    const d = new Date(Date.now() - 86400000);
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  };

  /* ───────────── color helpers ───────────── */
  G.hexToRgb = function (hex) {
    if (typeof hex !== 'string') hex = '#ffffff';
    hex = hex.replace('#', '');
    if (hex.length === 3) hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
    const n = parseInt(hex, 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  };
  G.rgb = (r, g, b, a) => (a === undefined ? `rgb(${r | 0},${g | 0},${b | 0})` : `rgba(${r | 0},${g | 0},${b | 0},${a})`);
  G.shade = function (hex, amt, alpha) {
    const c = G.hexToRgb(hex);
    let r, g, b;
    if (amt >= 0) {
      r = c.r + (255 - c.r) * amt;
      g = c.g + (255 - c.g) * amt;
      b = c.b + (255 - c.b) * amt;
    } else {
      r = c.r * (1 + amt);
      g = c.g * (1 + amt);
      b = c.b * (1 + amt);
    }
    return G.rgb(r, g, b, alpha);
  };
  G.mixHex = function (a, b, t) {
    const ca = G.hexToRgb(a), cb = G.hexToRgb(b);
    return G.rgb(ca.r + (cb.r - ca.r) * t, ca.g + (cb.g - ca.g) * t, ca.b + (cb.b - ca.b) * t);
  };

  /* ───────────── storage / profile ───────────── */
  const DEFAULTS = {
    v: 2,
    coins: 250,
    best: 0,
    bestDist: 0,
    runs: 0,
    totalDist: 0,
    xp: 0,
    rivals: {},
    car: 'paykan',
    cars: {
      paykan: { color: '#e27c12', up: { engine: 0, handling: 0, nitro: 0, armor: 0 } }
    },
    env: 'coast',
    envs: ['coast', 'city'],
    missions: { day: '', list: [] },
    streak: { count: 0, last: '' },
    settings: {
      sfx: true,
      music: true,
      haptics: true,
      quality: 'auto',
      tilt: false,
      shake: true
    },
    seenTutorial: false
  };

  function deepMerge(target, src) {
    for (const k in src) {
      if (src[k] && typeof src[k] === 'object' && !Array.isArray(src[k])) {
        if (!target[k] || typeof target[k] !== 'object') target[k] = {};
        deepMerge(target[k], src[k]);
      } else if (target[k] === undefined) {
        target[k] = src[k];
      }
    }
    return target;
  }

  let profile = null;
  let saveTimer = 0;

  function load() {
    let raw = null;
    try { raw = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { raw = null; }
    profile = raw && typeof raw === 'object' ? raw : {};
    deepMerge(profile, JSON.parse(JSON.stringify(DEFAULTS)));
    if (!profile.cars) profile.cars = {};
    if (!profile.cars.paykan) profile.cars.paykan = { color: '#e27c12', up: { engine: 0, handling: 0, nitro: 0, armor: 0 } };
    // ensure every owned car has a color/up record
    for (const id in profile.cars) {
      const c = profile.cars[id];
      if (!c.up) c.up = { engine: 0, handling: 0, nitro: 0, armor: 0 };
      for (const k of ['engine', 'handling', 'nitro', 'armor']) c.up[k] = G.clamp(c.up[k] | 0, 0, 5);
      if (!c.color) c.color = '#c9ced6';
    }
    if (!profile.cars[profile.car]) profile.car = 'paykan';
    if (!profile.envs || !profile.envs.length) profile.envs = ['coast'];
    if (!profile.missions) profile.missions = { day: '', list: [] };
    profile.xp = Math.max(0, Math.floor(Number(profile.xp) || 0));
    if (!profile.rivals || typeof profile.rivals !== 'object') profile.rivals = {};
    return profile;
  }

  function save(immediate) {
    if (saveTimer && !immediate) return;
    const doSave = () => {
      saveTimer = 0;
      try { localStorage.setItem(KEY, JSON.stringify(profile)); } catch (e) {}
    };
    if (immediate) { doSave(); return; }
    saveTimer = setTimeout(doSave, 220);
  }

  function reset() {
    try { localStorage.removeItem(KEY); } catch (e) {}
    profile = null;
    load();
    save(true);
  }

  G.Store = {
    load: () => profile || load(),
    get p() { return profile || load(); },
    save,
    reset
  };
  Object.defineProperty(G, 'P', { get() { return profile || load(); } });

  /* ───────────── haptics & toast ───────────── */
  G.haptic = function (kind) {
    const p = G.P;
    if (!p || !p.settings.haptics) return;
    try {
      if (kind === 'light' && navigator.vibrate) navigator.vibrate(8);
      else if (kind === 'medium' && navigator.vibrate) navigator.vibrate(18);
      else if (kind === 'heavy' && navigator.vibrate) navigator.vibrate([30, 30, 60]);
      if (window.Eitaa && window.Eitaa.WebApp && window.Eitaa.WebApp.HapticFeedback) {
        window.Eitaa.WebApp.HapticFeedback.impactOccurred(kind || 'light');
      }
    } catch (e) {}
  };

  let toastTimer = 0;
  G.toast = function (msg, ms) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('on'), ms || 1900);
  };

  /* ───────────── missions ───────────── */
  const MISSION_GENS = [
    {
      type: 'dist', w: 1.1,
      make(r) {
        const km = [2, 3, 4, 5, 6][Math.floor(r() * 5)];
        return { type: 'dist', target: km * 1000, unit: 'm', title: `مسافت ${km} کیلومتر را رانندگی کن`, reward: 160 + km * 55, fmt: (n) => (n / 1000).toFixed(1) + ' / ' + km + ' km' };
      }
    },
    {
      type: 'overtake', w: 1.2,
      make(r) {
        const n = [25, 35, 45, 60, 75][Math.floor(r() * 5)];
        return { type: 'overtake', target: n, unit: '', title: `${n} خودرو را سبقت بگیر`, reward: 150 + n * 4, fmt: (n2) => n2 + ' / ' + n };
      }
    },
    {
      type: 'near', w: 1.0,
      make(r) {
        const n = [10, 15, 20, 25, 30][Math.floor(r() * 5)];
        return { type: 'near', target: n, unit: '', title: `${n} بار نزدیک رد شو (ریسک کن!)`, reward: 180 + n * 8, fmt: (n2) => n2 + ' / ' + n };
      }
    },
    {
      type: 'coins', w: 1.0,
      make(r) {
        const n = [50, 80, 110, 150][Math.floor(r() * 4)];
        return { type: 'coins', target: n, unit: '', title: `${n} سکه جمع کن`, reward: 140 + n * 3, fmt: (n2) => n2 + ' / ' + n };
      }
    },
    {
      type: 'oncoming', w: 0.9,
      make(r) {
        const n = [400, 600, 900, 1200][Math.floor(r() * 4)];
        return { type: 'oncoming', target: n, unit: '', title: `${n} متر در لاین مخالف بران`, reward: 200 + Math.round(n / 3), fmt: (n2) => n2 + ' / ' + n + 'm' };
      }
    },
    {
      type: 'nitro', w: 0.9,
      make(r) {
        const n = [8, 12, 16, 20][Math.floor(r() * 4)];
        return { type: 'nitro', target: n, unit: '', title: `${n} بار از نیترو استفاده کن`, reward: 140 + n * 8, fmt: (n2) => n2 + ' / ' + n };
      }
    },
    {
      type: 'clean', w: 0.8,
      make() {
        return { type: 'clean', target: 1, unit: '', title: 'یک دست بدون تصادف تمام کن', reward: 400, fmt: (n) => (n >= 1 ? 'انجام شد' : 'هنوز نه') };
      }
    }
  ];

  function buildMissions(day) {
    let seed = 7;
    for (let i = 0; i < day.length; i++) seed = (seed * 31 + day.charCodeAt(i)) >>> 0;
    const r = G.seeded(seed);
    const pool = MISSION_GENS.slice();
    const list = [];
    for (let i = 0; i < 3 && pool.length; i++) {
      let total = 0;
      for (const g of pool) total += g.w;
      let pick = r() * total;
      let idx = 0;
      for (; idx < pool.length; idx++) { pick -= pool[idx].w; if (pick <= 0) break; }
      if (idx >= pool.length) idx = pool.length - 1;
      const g = pool.splice(idx, 1)[0];
      const m = g.make(r);
      m.progress = 0;
      m.done = false;
      m.claimed = false;
      list.push(m);
    }
    return list;
  }

  G.Missions = {
    ensure() {
      const p = G.P;
      const day = G.todayKey();
      if (!p.missions || p.missions.day !== day || !p.missions.list || p.missions.list.length !== 3) {
        p.missions = { day, list: buildMissions(day) };
        save();
      }
      return p.missions.list;
    },
    add(type, amount) {
      const list = G.Missions.ensure();
      const done = [];
      for (const m of list) {
        if (m.type !== type || m.done) continue;
        m.progress = Math.min(m.target, m.progress + amount);
        if (m.progress >= m.target) {
          m.done = true;
          done.push(m);
        }
      }
      if (done.length) save();
      return done;
    },
    claim(m) {
      const p = G.P;
      if (!m || !m.done || m.claimed) return false;
      m.claimed = true;
      p.coins += m.reward;
      save();
      return true;
    },
    pendingCount() {
      return G.Missions.ensure().filter((m) => m.done && !m.claimed).length;
    }
  };

  /* ───────────── daily streak ───────────── */
  G.Daily = {
    isAvailable() {
      return G.P.streak.last !== G.todayKey();
    },
    nextCount() {
      const s = G.P.streak;
      if (s.last === G.todayKey()) return s.count;
      return s.last === G.yesterdayKey() ? s.count + 1 : 1;
    },
    reward() {
      return 100 + 50 * Math.min(G.Daily.nextCount(), 7);
    },
    claim() {
      if (!G.Daily.isAvailable()) return 0;
      const s = G.P.streak;
      s.count = s.last === G.yesterdayKey() ? s.count + 1 : 1;
      s.last = G.todayKey();
      const r = G.Daily.reward();
      G.P.coins += r;
      save();
      return r;
    }
  };

  /* ───────────── driver level / xp ───────────── */
  const LEVEL_TITLES = ['تازه‌کار', 'رانندهٔ محلی', 'جوان‌جاده', 'سبقت‌گیر', 'حرفه‌ای', 'استاد پیچ', 'اسرار شهر', 'پادشاه اتوبان', 'افسانهٔ جاده', 'شتابِ بی‌پایان'];
  const LEVEL_XP = [0, 250, 650, 1200, 1900, 2800, 3900, 5200, 6800, 8600];
  function xpForLevel(level) {
    if (level <= 10) return LEVEL_XP[Math.max(0, level - 1)];
    let xp = LEVEL_XP[LEVEL_XP.length - 1];
    let step = 2200;
    for (let l = 10; l < level; l++) { xp += step; step += 450; }
    return xp;
  }
  function levelFromXp(xp) {
    xp = Math.max(0, xp || 0);
    let l = 1;
    while (l < 60 && xp >= xpForLevel(l + 1)) l++;
    return l;
  }
  G.Progress = {
    xpForLevel,
    levelFromXp,
    title(level) { return LEVEL_TITLES[Math.min(LEVEL_TITLES.length - 1, Math.max(0, level - 1))]; },
    info(xp) {
      xp = Math.max(0, Math.floor(xp == null ? (G.P.xp || 0) : xp));
      const level = levelFromXp(xp);
      const base = xpForLevel(level), next = xpForLevel(level + 1);
      return { xp, level, title: G.Progress.title(level), base, next, cur: xp - base, need: next - base, pct: G.clamp((xp - base) / (next - base), 0, 1) };
    },
    addXp(amount, opts) {
      opts = opts || {};
      const p = G.P;
      const before = G.Progress.info(p.xp);
      const gain = Math.max(0, Math.round(amount || 0));
      p.xp = Math.max(0, Math.floor((p.xp || 0) + gain));
      const after = G.Progress.info(p.xp);
      let bonus = 0;
      if (after.level > before.level && !opts.silent) {
        bonus = 0;
        for (let l = before.level + 1; l <= after.level; l++) bonus += 120 + l * 60;
        p.coins += bonus;
        if (!opts.deferSave) save();
      } else if (!opts.deferSave) save();
      return { gain, before, after, levelUp: after.level > before.level, levels: after.level - before.level, bonus };
    },
    rivalState(id) {
      const p = G.P;
      const r = p.rivals[id] || { wins: 0, plays: 0 };
      r.wins = r.wins | 0; r.plays = r.plays | 0;
      return r;
    },
    rivalUnlocked(rival) {
      return G.Progress.info().level >= (rival.level || 1);
    },
    rivalReward(rival, firstWin) {
      return {
        coins: firstWin ? rival.reward : Math.round(rival.reward * 0.35),
        xp: firstWin ? rival.xp : Math.round(rival.xp * 0.3)
      };
    },
    recordRival(id, won) {
      const p = G.P;
      if (!p.rivals[id]) p.rivals[id] = { wins: 0, plays: 0 };
      const r = p.rivals[id];
      const first = won && !(r.wins > 0);
      r.plays = (r.plays || 0) + 1;
      if (won) r.wins = (r.wins || 0) + 1;
      save();
      return first;
    },
    pendingRivals() {
      const level = G.Progress.info().level;
      return ((G.Art && G.Art.RIVALS) || []).filter((r) => {
        const s = G.P.rivals[r.id];
        return level >= (r.level || 1) && !(s && s.wins);
      }).length;
    }
  };

  /* ───────────── generic event bus ───────────── */
  const listeners = {};
  G.on = function (ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); };
  G.emit = function (ev, data) { (listeners[ev] || []).forEach((fn) => { try { fn(data); } catch (e) { console.error(e); } }); };
})();
