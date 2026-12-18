/* ═══════════════════════════════════════════════════════════
   شتاب — game: physics, traffic, scoring, events, main loop
   ═══════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const G = window.G;
  const Art = G.Art;
  const World = G.World;

  const KMH = 41.6667;          // world units / s per km/h
  const START_Z = 0;
  // dynamic lane layout: 4-lane roads keep the classic lanes, 6-lane roads expand symmetrically
  let LANES = [];
  let laneFwd = [];
  let laneOn = [];
  let laneCenters = [];
  let forwardLanes = [];
  let laneCount = 4;
  let maxRowLanes = 2;
  function refreshLanes(envId) {
    const env = Art.envById(envId || S.envId);
    const n = env.lanes === 6 ? 6 : 4;
    const lw = World.LANE_W || 450;
    const half = (n * lw) / 2;
    laneCount = n;
    laneCenters = [];
    for (let i = 0; i < n; i++) laneCenters.push(-half + lw * 0.5 + i * lw);
    LANES = laneCenters;
    const mid = n / 2;
    laneOn = laneCenters.slice(0, mid);
    laneFwd = laneCenters.slice(mid);
    const mode = env.trafficMode || 'mixed';
    forwardLanes = mode === 'oneway' ? laneCenters.slice() : laneFwd.slice();
    maxRowLanes = n <= 4 ? 2 : 3;
  }

  const S = (G.Game = {
    mode: 'attract',
    envId: 'coast',
    z: 0, x: 0, vx: 0, targetX: 0,
    speed: 0, speedNorm: 0, kmh: 0,
    nitro: 1, nitroOn: false, nitroHeld: 0,
    braking: false,
    damage: 0, invuln: 0,
    score: 0, coins: 0, distance: 0,
    combo: 0, comboTimer: 0, mult: 1,
    overtakes: 0, nearMisses: 0, oncomingMeters: 0, nitroUses: 0,
    time: 0, dt: 0, timeScale: 1, slowmo: 0,
    traffic: [], pickups: [], hazards: [],
    spawnZ: 0, spawnOn: 0, coinZ: 0, hazardZ: 0,
    bump: 0, drift: 0, tilt: 0, draft: false, draftPulse: 0,
    steelUsed: false, coinAcc: 0,
    shieldT: 0, dblT: 0, jumpT: 0, jumpMax: 1.55, slipT: 0, slipDir: 1,
    duel: null, rivalDist: 0, duelCar: null,
    wanted: 0, chase: 0, chaseCar: null, heli: 0, chaseMax: 18,
    countdown: 0, overTimer: 0,
    attractT: 0, attractNext: 0,
    result: null,
    started: false,
    paused: false,
    pausedFrom: null
  });

  let last = 0;
  let acc = 0;
  let rafId = 0;
  let stats = { speed: 0.5, handling: 0.6, armor: 0.5, nitro: 0.5 };
  let maxKmh = 150;
  let nitroBoost = 1.24, nitroDrain = 0.36, nitroRegen = 0.055, accelRate = 1.3, armorFactor = 0.8;
  let perkId = '', perk = {};
  let missionDist = 0, missionOncoming = 0, missionCoins = 0;
  let hudAcc = 0;

  /* ───────────── car stats ───────────── */
  function computeStats() {
    const p = G.P;
    const car = Art.carById(p.car);
    const rec = p.cars[p.car] || { up: {} };
    const up = rec.up || {};
    stats = {
      speed: G.clamp(car.stats.speed + (up.engine || 0) * 0.055, 0.2, 1.25),
      handling: G.clamp(car.stats.handling + (up.handling || 0) * 0.06, 0.2, 1.25),
      armor: G.clamp(car.stats.armor + (up.armor || 0) * 0.07, 0.2, 1.25),
      nitro: G.clamp(car.stats.nitro + (up.nitro || 0) * 0.07, 0.2, 1.25)
    };
    maxKmh = Math.round(car.topKmh + (up.engine || 0) * car.engineStep);
    // Every point of the nitro stat makes the boost stronger and longer lasting.
    nitroBoost = 1.08 + stats.nitro * 0.20;
    nitroDrain = 0.56 - stats.nitro * 0.14;
    nitroRegen = 0.040 + stats.nitro * 0.028;
    accelRate = (car.accel || 1.3) + (up.engine || 0) * 0.045;
    armorFactor = 1 - stats.armor * 0.42;
    perkId = (car.perk && car.perk.id) || '';
    perk = car.perk || {};
    if (perkId === 'overboost') {
      nitroBoost += 0.07;         // about +10% of the base boost
      nitroRegen *= 1.45;
    }
  }


  function playerStyle() {
    return Art.carById(G.P.car).style;
  }
  function playerColor() {
    const rec = G.P.cars[G.P.car];
    return (rec && rec.color) || Art.carById(G.P.car).colors[0];
  }

  /* ───────────── lifecycle ───────────── */
  function resetRun() {
    refreshLanes(S.envId);
    S.z = START_Z;
    S.x = World.LANE_W * 0.5;
    S.vx = 0;
    S.targetX = S.x;
    S.speed = 0;
    S.kmh = 0;
    S.speedNorm = 0;
    S.nitro = 1;
    S.nitroOn = false;
    S.braking = false;
    S.damage = 0;
    S.invuln = 1;
    S.score = 0;
    S.coins = 0;
    S.distance = 0;
    S.combo = 0;
    S.comboTimer = 0;
    S.mult = 1;
    S.overtakes = 0;
    S.nearMisses = 0;
    S.oncomingMeters = 0;
    S.nitroUses = 0;
    S.time = 0;
    S.timeScale = 1;
    S.slowmo = 0;
    S.traffic.length = 0;
    S.pickups.length = 0;
    S.hazards.length = 0;
    S.spawnZ = S.z + 30000;
    S.spawnOn = S.z + 38000;
    S.coinZ = S.z + 9500;
    S.hazardZ = S.z + 23000;
    S.bump = 0;
    S.drift = 0;
    S.tilt = 0;
    S.draft = false;
    S.draftPulse = 0;
    S.steelUsed = false;
    S.coinAcc = 0;
    S.shieldT = 0;
    S.dblT = 0;
    S.jumpT = 0;
    S.slipT = 0;
    S.slipDir = 1;
    S.duel = null;
    S.rivalDist = 0;
    S.duelCar = null;
    S.wanted = 0;
    S.chase = 0;
    S.chaseCar = null;
    S.heli = 0;
    S.result = null;
    S.overTimer = 0;
    S.emittedOver = false;
    S.risk = false;
    missionDist = 0;
    missionOncoming = 0;
    missionCoins = 0;
    computeStats();
  }

  function rivalDims(style) {
    const d = (G.Models && G.Models.CAR_DIMS && G.Models.CAR_DIMS[style]) || { w: 272, len: 660, h: 230 };
    return { w: d.w + 6, len: d.len, h: d.h };
  }

  // لاین‌های مجاز رقیب: در جاده‌های یک‌طرفه همهٔ لاین‌ها، در بقیه لاین‌های هم‌جهت
  function rivalPool() {
    return forwardLanes.length ? forwardLanes : laneFwd;
  }
  function laneClampX(x) {
    const pool = rivalPool();
    return G.clamp(x, pool[0] - 60, pool[pool.length - 1] + 60);
  }
  function nearestForwardLane(x) {
    const pool = rivalPool();
    let best = pool[0], bd = Infinity;
    for (const l of pool) { const d = Math.abs(l - x); if (d < bd) { bd = d; best = l; } }
    return best;
  }

  function setupDuel(rivalId) {
    const rival = Art.rivalById(rivalId);
    const car = Art.carById(rival.car);
    const dims = rivalDims(car.style);
    const beside = laneFwd[1] != null ? laneFwd[1] : laneFwd[0];
    const ai = Object.assign({ skill: 0.7, aggression: 0.45, jump: 0.55, nitro: 0.25 }, rival.ai || {});
    const d = {
      id: rival.id, name: rival.name, title: rival.title, carId: rival.car, style: car.style,
      color: rival.color, dist: rival.dist, rivalDist: 0, speed: 0, pace: rival.pace,
      speedKmh: rival.speedKmh || 0, ai: ai, crush: !!(car.perk && car.perk.id === 'crush'),
      reward: rival.reward, xp: rival.xp, done: false, won: false, settled: false, reason: 'rival',
      gap: 0, time: 0, bumpCool: 0, laneX: beside,
      // وضعیت رانندگی هوشمند رقیب: واکنش، پرش، نیترو، لغزش و برخوردهای واقعی
      planT: 0, jumpT: 0, jumpMax: 1.55, jumpCool: 0, slipT: 0, slipDir: 1, crashT: 0, wobble: 0,
      invuln: 1.0, nitroT: 0, nitroCool: 2.2, nitroRoll: 2.0, msgCool: 0, events: 0, lastEvent: null,
      aiStats: { laneChanges: 0, jumps: 0, crashes: 0, traffic: 0, barriers: 0, cones: 0, oils: 0, crush: 0, nitros: 0 }
    };
    S.duel = d;
    S.rivalDist = 0;
    // line up beside the player, in the other forward lane, so the start is a real race
    const c = {
      x: beside, baseX: beside, z: S.z + 140,
      w: dims.w, h: dims.h, len: dims.len,
      style: car.style, color: rival.color, dir: 1, speed: 0, weave: 0, phase: 0, weaveAmp: 0,
      passed: true, hit: false, police: false, rival: true, rivalId: rival.id,
      jumpT: 0, jumpMax: 1.55, spinT: 0, wobble: 0
    };
    S.traffic.push(c);
    S.duelCar = c;
    G.emit('banner', { text: 'رقیب: ' + rival.name + ' — ' + G.fmt(rival.dist) + ' متر', kind: 'duel', ms: 2400 });
  }

  function setAttract(envId) {
    S.mode = 'attract';
    S.envId = envId || G.P.env || 'coast';
    World.setEnv(S.envId);
    resetRun();
    S.speed = 84 * KMH;
    S.kmh = 84;
    S.speedNorm = 84 / 240;
    S.invuln = 999;
    S.damage = 0;
    S.attractT = 0;
    S.attractNext = 0;
    // نمای پس‌زمینه: پرواز سینمایی دوربین روی ترافیک زنده؛ نه ماشین بازیکن، نه سکه و مانع
    S.pickups.length = 0;
    S.hazards.length = 0;
    S.coinZ = S.z + 9999999;
    S.hazardZ = S.z + 9999999;
    S.spawnZ = S.z + 7000;
    S.spawnOn = S.z + 10000;
    for (let i = 0; i < 8; i++) { spawnForwardGroup(); spawnOncomingGroup(); }
    updateSpawn(true);
    G.P.env = S.envId;
  }

  function start(envId, opts) {
    opts = opts || {};
    computeStats();
    S.envId = envId || G.P.env || 'coast';
    G.P.env = S.envId;
    G.P.runs = (G.P.runs || 0) + 1;
    G.Store.save();
    World.setEnv(S.envId);
    resetRun();
    S.mode = 'countdown';
    S.countdown = 3.1;
    S.started = true;
    S.paused = false;
    S.invuln = 1.6;
    // seed the road for both directions (opposite lanes are never left empty)
    S.spawnZ = S.z + 20000;
    S.spawnOn = S.z + 26000;
    for (let i = 0; i < 5; i++) {
      spawnForwardGroup();
      spawnOncomingGroup();
    }
    if (opts.duel) setupDuel(opts.duel);
    G.Audio.resume();
    G.Audio.sfx.start();
    G.Audio.startMusic();
    G.emit('runstart', S);
  }

  function settleDuel(crashed) {
    const d = S.duel;
    if (!d || d.settled) return null;
    d.settled = true;
    d.done = true;
    const won = !!d.won && !crashed;
    const first = G.Progress.recordRival(d.id, won);
    const rw = won ? G.Progress.rivalReward(Art.rivalById(d.id), first) : { coins: 0, xp: 0 };
    return {
      id: d.id, name: d.name, title: d.title, dist: d.dist, rivalDist: Math.round(d.rivalDist),
      won, first, coins: rw.coins, xp: rw.xp, reason: crashed ? 'crash' : (won ? 'finish' : (d.reason || 'rival'))
    };
  }

  function finish(crashed) {
    if (S.mode === 'over') return;
    S.mode = 'over';
    S.overTimer = crashed ? 1.15 : 0.2;
    S.nitroOn = false;
    G.Audio.silence();
    // a finished run never keeps the patrol car or helicopter hanging around
    clearChase();
    S.chase = 0;
    S.wanted = 0;
    S.heli = 0;
    S.slipT = 0;
    if (crashed) {
      G.Audio.sfx.crash();
      World.impact(1.3);
      World.burst('spark');
      G.haptic('heavy');
    }
    const p = G.P;
    const duelRes = settleDuel(crashed);
    const earned = S.coins + Math.floor(S.score / 55) + (duelRes ? duelRes.coins : 0);
    p.coins += earned;
    p.totalDist = (p.totalDist || 0) + Math.round(S.distance);
    const isRecord = Math.round(S.score) > (p.best || 0);
    if (isRecord) p.best = Math.round(S.score);
    if (S.distance > (p.bestDist || 0)) p.bestDist = Math.round(S.distance);

    // missions
    if (S.distance > 400) {
      G.Missions.add('dist', Math.round(S.distance));
      if (S.damage <= 0.001) G.Missions.add('clean', 1);
    }

    // driver xp + level
    let xpGain = Math.floor(S.distance / 22) + S.overtakes * 2 + S.nearMisses * 3 + (crashed ? 0 : 80);
    if (duelRes) xpGain += duelRes.xp + (duelRes.won ? 50 : 0);
    xpGain = Math.max(5, xpGain);
    const xpRes = G.Progress.addXp(xpGain, { deferSave: true });
    G.Store.save(true);

    S.result = {
      score: Math.round(S.score),
      distance: Math.round(S.distance),
      coins: earned,
      best: p.best,
      record: isRecord,
      overtakes: S.overtakes,
      near: S.nearMisses,
      crashed: !!crashed,
      xp: xpGain,
      xpTotal: xpRes.after.xp,
      level: xpRes.after.level,
      levelTitle: xpRes.after.title,
      levelUp: xpRes.levelUp,
      levelBonus: xpRes.bonus,
      duel: duelRes
    };
    G.emit('runend', S.result);
  }

  function pause() {
    if (S.mode !== 'play' && S.mode !== 'countdown') return;
    S.pausedFrom = S.mode;
    S.mode = 'paused';
    S.paused = true;
    S.nitroOn = false;
    S.braking = false;
    G.Audio.silence();
    G.Audio.stopMusic();
    G.emit('paused', S);
  }

  function resume() {
    if (S.mode !== 'paused') return;
    S.mode = S.pausedFrom || 'play';
    S.paused = false;
    G.Audio.resume();
    G.Audio.startMusic();
    G.emit('resumed', S);
  }

  function quit() {
    S.mode = 'attract';
    G.Audio.silence();
    G.Audio.stopMusic();
    setAttract(G.P.env);
    G.emit('quit', S);
  }

  /* ───────────── player physics ───────────── */
  function updatePlayer(dt, attract) {
    if (S.jumpT > 0) S.jumpT = Math.max(0, S.jumpT - dt);
    if (!attract && S.mode === 'play' && !S.paused) {
      if (S.shieldT > 0) S.shieldT = Math.max(0, S.shieldT - dt);
      if (S.dblT > 0) S.dblT = Math.max(0, S.dblT - dt);
      if (S.slipT > 0) S.slipT = Math.max(0, S.slipT - dt);
      // steering target from input; an oil slick weakens grip and slides the car sideways
      const steerPerk = perkId === 'steer';
      const maxLat = (1250 + stats.handling * 900) * (steerPerk ? 1.15 : 1);
      const k = 26 * (steerPerk ? 1.15 : 1), c = 9.2;
      let ax;
      if (S.slipT > 0) {
        ax = (S.targetX - S.x) * k * 0.2 - S.vx * 2.4 + (S.slipDir || 1) * 980;
      } else {
        ax = (S.targetX - S.x) * k - S.vx * c;
      }
      S.vx += ax * dt;
      const vmax = maxLat * (S.nitroOn ? 1.12 : 1) * (S.braking ? 0.7 : 1) * (S.slipT > 0 ? 1.5 : 1);
      S.vx = G.clamp(S.vx, -vmax, vmax);
      S.x += S.vx * dt;
    } else if (attract) {
      const k = 18, c = 7.5;
      S.vx += ((S.targetX - S.x) * k - S.vx * c) * dt;
      S.vx = G.clamp(S.vx, -1200, 1200);
      S.x += S.vx * dt;
    }

    // hard limits + shoulder
    const lim = World.ROAD_W * 1.22;
    if (S.x < -lim) { S.x = -lim; S.vx = Math.abs(S.vx) * 0.3; }
    if (S.x > lim) { S.x = lim; S.vx = -Math.abs(S.vx) * 0.3; }

    const offroad = Math.abs(S.x) > World.ROAD_W * 0.985;

    // slipstream (کوران): tuck in behind a forward car to refill nitro faster
    let drafting = false;
    if (!attract && S.mode === 'play' && S.speed > 55 * KMH) {
      for (const c of S.traffic) {
        if (c.dir <= 0 || c.rival || c.hit) continue;
        const dz = c.z - S.z;
        if (dz > 200 && dz < 1700 && Math.abs(c.x - S.x) < 240) { drafting = true; break; }
      }
    }
    S.draft = drafting;
    if (S.draftPulse > 0) S.draftPulse -= dt;

    // speed model
    let targetKmh;
    if (attract) {
      targetKmh = 86;
    } else if (S.braking) {
      targetKmh = 18;
    } else {
      targetKmh = maxKmh;
      if (S.nitroOn) targetKmh *= nitroBoost;
      if (S.draft) targetKmh *= 1.045;
      if (offroad) targetKmh *= 0.58;
      if (S.slipT > 0) targetKmh *= 0.94;
      if (S.damage > 0.75) targetKmh *= 0.9;
    }
    const targetSpeed = targetKmh * KMH;
    const rate = S.speed < targetSpeed ? (attract ? 1.4 : accelRate) : (S.braking ? 4.4 : 2.2);
    S.speed += (targetSpeed - S.speed) * Math.min(1, rate * dt);
    if (S.speed < 0) S.speed = 0;

    // nitro: drains while held, refills from the nitro stat (+ slipstream)
    if (S.nitroOn && !attract) {
      S.nitro = Math.max(0, S.nitro - dt * nitroDrain);
      if (S.nitro <= 0) { S.nitroOn = false; S.nitroHeld = 0; }
    } else if (!attract) {
      const regen = nitroRegen + (drafting ? 0.11 : 0);
      S.nitro = Math.min(1, S.nitro + dt * regen);
      if (drafting && S.draftPulse <= 0 && S.nitro < 0.97) {
        S.draftPulse = 2.6;
        G.emit('float', { text: 'کوران! نیترو پر می‌شود', kind: 'cyan' });
      }
    }

    S.kmh = S.speed / KMH;
    S.speedNorm = G.clamp(S.speed / (240 * KMH), 0, 1);
    S.prevZ = S.z;
    S.z += S.speed * dt;
    if (!attract) {
      S.distance += (S.speed * dt) / 150;
      S.time += dt;
    }

    // oncoming lane = risk; on a one-way road there is no oncoming danger at all
    const tmode = trafficMode();
    const roadHalf = laneCount * (World.LANE_W || 450) / 2;
    const inOncoming = tmode !== 'oneway' && Math.abs(S.x) < roadHalf * 0.98 && (tmode === 'oncoming' || S.x < -60);
    if (!attract && inOncoming) {
      const dm = (S.speed * dt) / 150;
      S.oncomingMeters += dm;
      missionOncoming += dm;
      if (missionOncoming >= 100) {
        G.Missions.add('oncoming', Math.round(missionOncoming));
        missionOncoming = 0;
      }
      S.wanted = Math.min(100, S.wanted + dt * 13);
      S.risk = true;
    } else {
      S.risk = false;
      // while a pursuit is live the heat only resets once you actually escape it
      if (!attract && S.chase <= 0) S.wanted = Math.max(0, S.wanted - dt * 4);
    }

    // visual
    S.drift = G.clamp(S.vx / 1400, -1, 1);
    S.tilt = G.damp(S.tilt, S.drift * 0.9, 8, dt);
    S.bump = G.damp(S.bump, 0, 9, dt);
    if (offroad && S.speed > 20 && !attract && S.jumpT <= 0) {
      if (Math.random() < 0.5) World.burst('dust');
      S.bump = Math.sin(S.time * 40) * 2.2;
    }

    if (S.invuln > 0) S.invuln -= dt;
    if (S.slowmo > 0) {
      S.slowmo -= dt;
      S.timeScale = S.slowmo > 0 ? 0.35 : 1;
    } else S.timeScale = 1;
  }

  /* ───────────── traffic ───────────── */

  function weightedType() {
    const list = Art.TRAFFIC;
    const bias = Art.envById(S.envId).trafficBias || {};
    let total = 0;
    const w = (t) => t.weight * (bias[t.id] == null ? 1 : bias[t.id]);
    for (const t of list) total += w(t);
    let r = Math.random() * total;
    for (const t of list) { r -= w(t); if (r <= 0) return t; }
    return list[0];
  }

  function addTraffic(x, z, type, dir) {
    const c = {
      x, baseX: x, z,
      w: type.w, h: type.h, len: type.len,
      style: type.style,
      color: G.pick(type.colors),
      dir: dir,
      speed: 0,
      weave: 0, weaveAmp: 0,
      phase: Math.random() * 6.28,
      passed: false,
      hit: false,
      police: false,
      lcDelay: null, lcFrom: null, lcTo: null, lcT: 0, lcDur: 1.4
    };
    if (dir > 0) {
      const f = G.rand(type.speed[0], type.speed[1]);
      c.speed = f * 100 * KMH;
      if (type.id !== 'truck' && type.id !== 'bus' && Math.random() < 0.34) {
        c.lcDelay = G.rand(1.4, 4.6); // some drivers change lane once, a little later
      }
    } else {
      c.speed = -G.rand(58, 92) * KMH;
    }
    c.cruise = c.speed; // سرعت مطلوب برای رانندگی هوشمند (صف کشیدن و باز نگذاشتن هر دو لاین)
    S.traffic.push(c);
    return c;
  }

  // آیا در این نقطه از همان لاین و جهت، ماشین دیگری در فاصلهٔ ناامن است؟
  function laneBusy(x, z, dir, span) {
    for (const o of S.traffic) {
      if (o.rival || o.dir !== dir) continue;
      if (Math.abs(o.x - x) > 300) continue;
      if (Math.abs(o.z - z) < span + ((o.len || 600) - 600) * 0.5) return true;
    }
    return false;
  }

  // شمارهٔ لاین از روی مختصات افقی؛ برای شمردن لاین‌های بستهٔ هر ردیف
  function laneOfX(x) {
    let best = -1, bd = 460;
    for (let i = 0; i < laneCenters.length; i++) {
      const d = Math.abs(x - laneCenters[i]);
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }
  function rowLaneMask(z, radius) {
    let mask = 0;
    for (const c of S.traffic) {
      if (c.rival) continue;
      if (Math.abs(c.z - z) > radius) continue;
      const li = laneOfX(c.x);
      if (li >= 0) mask |= (1 << li);
    }
    return mask;
  }
  function popcount(m) { let n = 0; while (m) { m &= m - 1; n++; } return n; }

  // در هر برش از جاده حداکثر چند لاین بسته می‌شود تا همیشه لاین فرار باز بماند (۳ از ۴ یا ۴ از ۶)
  const ROW_RADIUS = 2500;
  function rowHasRoom(z) {
    return popcount(rowLaneMask(z, ROW_RADIUS)) < maxRowLanes;
  }
  function spawnCar(x, z, dir, type, minLaneGap) {
    if (!rowHasRoom(z)) return false;
    if (laneBusy(x, z, dir, minLaneGap)) return false;
    addTraffic(x, z, type, dir);
    return true;
  }

  // تولید ماشین‌های هم‌جهت؛ در جاده‌های یک‌طرفه همهٔ لاین‌ها هم‌جهت‌اند و تراکم هر جاده فرق دارد
  function spawnForwardGroup() {
    const env = Art.envById(S.envId);
    const mode = env.trafficMode || 'mixed';
    if (mode === 'oncoming') return;
    const diff = env.diff || 1;
    const ramp = Math.min(1, S.distance / 3500);
    const baseZ = S.spawnZ;
    const one = mode === 'oneway';
    const pool = one ? forwardLanes : laneFwd;
    let head;
    if (one) {
      head = (env.trafficHead || (laneCount > 4 ? 9800 : 9600)) - diff * 400 - ramp * 1200;
    } else {
      head = 10600 - diff * 450 - ramp * 1900;
    }
    const minGap = one ? 5200 : 7000;
    const gap = Math.max(minGap, head * G.rand(0.82, 1.2));
    let want;
    if (one) {
      const twoChance = env.trafficTwo != null ? env.trafficTwo : 0.58;
      const threeChance = pool.length > 4 ? 0.16 + ramp * 0.08 : 0;
      want = 1 + (Math.random() < twoChance ? 1 : 0) + (Math.random() < threeChance ? 1 : 0);
    } else {
      want = Math.random() < 0.22 + ramp * 0.08 ? 2 : 1;
    }
    want = Math.min(want, pool.length);
    // انتخاب لاین‌های متمایز و تصادفی از لاین‌های مجاز
    const order = pool.map((v, i) => i);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = order[i]; order[i] = order[j]; order[j] = t;
    }
    for (let i = 0; i < want; i++) {
      if (Math.random() < 0.04) continue;
      const type = weightedType();
      const x = pool[order[i]] + G.rand(-28, 28);
      // ماشین‌های بعدی ردیف کمی عقب‌تر می‌آیند تا کنار هم قفل نشوند و راه فرار بماند
      const z = baseZ + G.rand(-280, 280) + (i === 0 ? 0 : G.rand(1900, 3400) * i);
      spawnCar(x, z, 1, type, Math.max(3000, type.len + 1900));
    }
    S.spawnZ = baseZ + gap;
    if (S.spawnZ < S.z + 22000) S.spawnZ = S.z + 22000;
  }

  // تولید ماشین‌های روبه‌رو؛ در جاده‌های دوطرفه در لاین‌های مخالف و در اتوبان در هر چهار لاین
  function spawnOncomingGroup() {
    const env = Art.envById(S.envId);
    const mode = env.trafficMode || 'mixed';
    if (mode === 'oneway') return;
    const diff = env.diff || 1;
    const ramp = Math.min(1, S.distance / 3500);
    const baseZ = S.spawnOn;
    let head, minGap;
    if (mode === 'oncoming') {
      // اتوبان: فاصلهٔ بیشتری بین ردیف‌ها هست تا با سرعت بالا فرصت مانور بماند
      head = (env.trafficOnHead || 7200) - ramp * 400;
      minGap = env.trafficOnGap || 5200;
    } else {
      head = (env.oncomingHead || 10600) - diff * 420 - ramp * 1800;
      minGap = 7200;
    }
    const gap = Math.max(minGap, head * G.rand(0.84, 1.22));

    if (mode === 'oncoming') {
      // اتوبان شبانه: همهٔ ماشین‌ها (در هر چهار لاین) روبه‌رو می‌آیند؛
      // هر ردیف یکی از دو نیمهٔ جاده شروع می‌کند تا لاین‌های ما و مخالف هر دو پر باشند
      const two = Math.random() < (env.trafficOnTwo != null ? env.trafficOnTwo : 0.34) + ramp * 0.05;
      const sideFirst = Math.random() < 0.5 ? 0 : 1;
      const sides = two ? [sideFirst, 1 - sideFirst] : [sideFirst];
      for (let i = 0; i < sides.length; i++) {
        if (Math.random() < 0.04) continue;
        const pool = sides[i] === 0 ? laneOn : laneFwd;
        const z = baseZ + G.rand(-240, 240) + (i === 1 ? G.rand(2600, 3800) : 0);
        const type = weightedType();
        const first = Math.random() < 0.5 ? 0 : 1;
        // اگر لاین اول پر بود، همان ردیف در لاین دیگر همان سمت امتحان می‌شود تا دو لاین متعادل بمانند
        for (const li of [first, 1 - first]) {
          if (spawnCar(pool[li] + G.rand(-28, 28), z, -1, type, 4200)) break;
        }
      }
    } else {
      // دوطرفه: فقط لاین‌های مخالف؛ گاهی دو ماشین با فاصلهٔ طولی
      const two = Math.random() < 0.20 + ramp * 0.10;
      const order = Math.random() < 0.5 ? [0, 1] : [1, 0];
      const lanes = two ? order : [order[Math.random() < 0.5 ? 0 : 1]];
      for (let i = 0; i < lanes.length; i++) {
        if (Math.random() < 0.04) continue;
        const x = laneOn[lanes[i]] + G.rand(-28, 28);
        const z = baseZ + G.rand(-260, 260) + (i === 1 ? G.rand(3000, 4600) : 0);
        spawnCar(x, z, -1, weightedType(), 4200);
      }
    }
    S.spawnOn = baseZ + gap;
    if (S.spawnOn < S.z + 22000) S.spawnOn = S.z + 22000;
  }

  // a forward driver checks the neighbouring forward lane and starts one smooth lane change
  function startLaneChange(c) {
    if (c.rival || c.police || c.lcTo != null || c.dir <= 0) { c.lcDelay = null; return; }
    const pool = forwardLanes.length ? forwardLanes : laneFwd;
    const cur = c.baseX != null ? c.baseX : c.x;
    let idx = 0, bd = Infinity;
    for (let i = 0; i < pool.length; i++) {
      const d = Math.abs(pool[i] - cur);
      if (d < bd) { bd = d; idx = i; }
    }
    const cands = [];
    if (idx > 0) cands.push(pool[idx - 1]);
    if (idx < pool.length - 1) cands.push(pool[idx + 1]);
    if (!cands.length) { c.lcDelay = null; return; }
    const target = cands[Math.floor(Math.random() * cands.length)];
    for (const o of S.traffic) {
      if (o === c || o.dir <= 0) continue;
      if (Math.abs(o.x - target) > 300) continue;
      const dz = o.z - c.z;
      if (dz > -2200 && dz < 5200) { c.lcDelay = G.rand(0.5, 1.1); return; }
    }
    c.lcFrom = c.x; c.lcTo = target; c.lcT = 0; c.lcDur = G.rand(1.3, 1.9); c.lcDelay = null;
  }

  function updateTraffic(dt) {
    const arr = S.traffic;
    const pz = S.z;
    // swept player span this frame so fast oncoming cars cannot tunnel through on a slow frame
    const pzPrev = typeof S.prevZ === 'number' ? S.prevZ : pz;
    const pzLo = Math.min(pzPrev, pz), pzHi = Math.max(pzPrev, pz);
    for (let i = arr.length - 1; i >= 0; i--) {
      const c = arr[i];
      if (c.rival) continue; // rival pacing is fully driven by updateDuel()
      if (c.police) continue; // police car is driven by updateChase (position, speed, ram, cleanup)
      if (c.spinT > 0) c.spinT = Math.max(0, c.spinT - dt);
      if (c.wobble > 0) c.wobble = Math.max(0, c.wobble - dt * 1.6);
      // رانندگی هوشمند: هر ماشین پشت ماشین جلویی در همان لاین صف می‌کشد و در لاین بغلی دقیقاً کنارش قفل نمی‌شود
      // (برای هر دو جهت) تا لاین‌ها هم‌زمان بسته نشوند و بازیکن همیشه راه عبور داشته باشد
      if (!c.hit && c.cruise) {
        const dirSign = c.dir > 0 ? 1 : -1;
        // ماشین‌های روبه‌رو فاصلهٔ طولی بیشتری با هم‌جهت‌های لاین بغلی نگه می‌دارند (سرعت نسبی بالاست)
        const sameSpan = dirSign < 0 ? 8500 : 5600;
        const sideSpan = dirSign < 0 ? 9000 : 4600;
        let mag = Math.abs(c.cruise);
        for (const o of arr) {
          if (o === c || o.dir !== c.dir || o.rival) continue;
          const ahead = (o.z - c.z) * dirSign;
          if (ahead <= 0) continue;
          const dx = Math.abs(o.x - c.x);
          if (dx <= 300) {
            if (ahead < sameSpan) mag = Math.min(mag, Math.max(0, Math.abs(o.speed) * 0.97));
          } else if (dx < 700) {
            if (ahead < sideSpan) mag = Math.min(mag, Math.max(28 * KMH, Math.abs(o.speed) - 50));
          }
        }
        c.speed = G.damp(c.speed, mag * dirSign, 1.4, dt);
      }
      const czPrev = c.z;
      c.z += c.speed * dt;
      if (c.lcTo != null) {
        // smooth lane change with easing
        c.lcT += dt / (c.lcDur || 1.4);
        const t = G.clamp(c.lcT, 0, 1);
        const e = t * t * (3 - 2 * t);
        c.x = G.lerp(c.lcFrom, c.lcTo, e);
        if (t >= 1) { c.baseX = c.lcTo; c.lcTo = null; c.lcFrom = null; c.lcT = 0; }
      } else if (c.lcDelay != null) {
        c.lcDelay -= dt;
        if (c.lcDelay <= 0) startLaneChange(c);
      }
      if (c.hit) {
        c.z -= 300 * dt;
      }
      // removal
      if (c.z < pz - 4000 || c.z > pz + 190000) {
        arr.splice(i, 1);
        continue;
      }
      if (S.mode !== 'play') continue;
      // collision (not while airborne from a ramp); z gap uses the swept spans of both cars
      const dx = Math.abs(c.x - S.x);
      const czLo = Math.min(czPrev, c.z), czHi = Math.max(czPrev, c.z);
      const gapZ = czLo > pzHi ? czLo - pzHi : (pzLo > czHi ? pzLo - czHi : 0);
      if (S.shieldT <= 0 && S.invuln <= 0 && !c.hit && S.jumpT <= 0 && gapZ < (c.len / 2 + 300) * 0.8 && dx < (c.w / 2 + 132) * 0.86) {
        collide(c);
      }
      // pass detection
      if (!c.passed && c.z < pz - 200) {
        c.passed = true;
        const closeDx = Math.abs(c.x - S.x);
        const nearT = (c.w / 2 + 132) * 2.05;
        if (closeDx < nearT) {
          nearMiss(c);
        } else if (c.dir > 0) {
          overtake(c);
        }
      }
    }
  }

  function scoreAdd(pts) {
    S.score += Math.round(pts) * (S.dblT > 0 ? 2 : 1);
  }

  // حالت روح کوتاه پس از هر تصادف واقعی (۲ ثانیه) تا بازی منصفانه‌تر باشد
  function grantCrashGhost() {
    S.shieldT = Math.max(S.shieldT, 2);
  }

  function collide(c) {
    if (S.shieldT > 0) return; // حالت روح: هیچ برخوردی ثبت نمی‌شود
    c.hit = true;
    c.hitT = 0.6;
    c.spinT = 0.85;
    c.wobble = 1;
    // closing speed in km/h: an oncoming or high-speed crash hurts more, a low-speed nudge barely dents
    const relKmh = Math.abs(S.speed - c.speed) / KMH;
    const oncoming = c.dir < 0;
    let dmg = G.clamp(0.07 + (relKmh / 145) * 0.56, 0.09, oncoming ? 0.82 : 0.66) * armorFactor;
    const steel = perkId === 'steel' && !S.steelUsed;
    if (steel) { S.steelUsed = true; dmg *= 0.5; }
    S.damage = Math.min(1, S.damage + dmg);
    S.invuln = 1.2;
    S.speed *= perkId === 'crush' ? 0.68 : 0.60;
    S.slowmo = 0.2;
    S.bump = 13;
    S.slipT = 0;
    S.combo = 0;
    S.mult = 1;
    S.comboTimer = 0;
    S.wanted = Math.max(0, S.wanted - 30);
    World.impact(1.1);
    World.burst('spark');
    G.Audio.sfx.hit();
    G.haptic('heavy');
    G.emit('crash', { damage: S.damage });
    if (S.damage >= 1) { finish(true); return; }
    grantCrashGhost();
    let note = (oncoming || dmg >= 0.34 ? 'تصادف شدید! ' : dmg >= 0.16 ? 'تصادف! ' : 'ضربهٔ جزئی ') + '−' + Math.round(dmg * 100) + '٪ سلامت؛ ۲ ثانیه روح';
    if (steel) note = 'ورق فولادی! ' + note;
    G.emit('float', { text: note, kind: 'red' });
  }

  function bumpCombo() {
    S.combo++;
    S.comboTimer = 4.2;
    S.mult = Math.min(4, 1 + S.combo * 0.1);
    if (S.combo % 10 === 0) {
      S.coins += 5;
      scoreAdd(120);
      G.Audio.sfx.mission();
      G.haptic('medium');
      G.emit('float', { text: 'زنجیرهٔ ' + S.combo + 'تایی! +۵ سکه', kind: 'amber' });
    }
  }

  function nearMiss(c) {
    S.nearMisses++;
    bumpCombo();
    const pts = Math.round(45 * S.mult);
    scoreAdd(pts);
    S.wanted = Math.min(100, S.wanted + 5);
    G.Audio.sfx.near();
    G.haptic('light');
    G.emit('float', { text: '+' + (pts * (S.dblT > 0 ? 2 : 1)) + ' نزدیک!', kind: 'cyan' });
    G.emit('bump', 'score');
    G.Missions.add('near', 1);
  }

  function overtake(c) {
    S.overtakes++;
    bumpCombo();
    scoreAdd(22 * S.mult);
    G.Missions.add('overtake', 1);
  }

  function trafficMode() {
    return Art.envById(S.envId).trafficMode || 'mixed';
  }

  function updateSpawn(attractOnly) {
    const env = Art.envById(S.envId);
    const mode = env.trafficMode || 'mixed';
    // اتوبان افق تولید بیشتری دارد تا جادهٔ پر سرعت خالی به نظر نرسد
    const ahead = S.z + (mode === 'oncoming' ? 162000 : 140000);
    // سقف هر جهت جداست تا با پر شدن یک طرف، طرف دیگر گرسنه نماند
    let fwdCap, onCap;
    if (mode === 'oncoming') { fwdCap = 0; onCap = env.trafficCap || 25; }
    else if (mode === 'oneway') {
      fwdCap = env.trafficCap || (laneCount > 4 ? 30 : 28);
      onCap = 0;
    } else {
      fwdCap = env.trafficCap || 15;
      onCap = env.trafficCapOn || 11;
    }
    let guard = 0;
    while (guard++ < 24) {
      let fwdN = 0, onN = 0;
      for (const c of S.traffic) {
        if (c.rival) continue;
        if (c.dir > 0) fwdN++; else onN++;
      }
      let did = false;
      if (fwdN < fwdCap && S.spawnZ < ahead) { spawnForwardGroup(); did = true; }
      if (onCap > 0 && onN < onCap && S.spawnOn < ahead) { spawnOncomingGroup(); did = true; }
      if (!did) break;
    }
    // اگر سقف اجازهٔ تولید نداد، زمان‌بندی خیلی عقب نیفتد تا ماشین ناگهانی جلوی بازیکن ظاهر نشود
    const minSched = S.z + 65000;
    if (S.spawnZ < minSched) S.spawnZ = minSched;
    if (S.spawnOn < minSched) S.spawnOn = minSched;
    if (attractOnly) return;
    // pickups: fewer, farther apart so the road stays readable
    while (S.coinZ < S.z + 70000) spawnCoins();
    let hguard = 0;
    while (S.hazardZ < S.z + 55000 && hguard++ < 6) spawnHazard();
  }

  function pushHazard(type, x, z) {
    S.hazards.push({ type: type, x: x, z: z, hit: false, hitT: 0 });
  }

  function pushPickup(type, x, z) {
    S.pickups.push({ type: type, x: x, z: z, taken: false });
  }

  function spawnCoins() {
    const pool = forwardLanes.length ? forwardLanes : laneFwd;
    const lane = pool[Math.floor(Math.random() * pool.length)];
    const others = pool.filter((v) => v !== lane);
    const other = others.length ? others[Math.floor(Math.random() * others.length)] : lane;
    const n = G.randInt(4, 7);
    const startZ = S.coinZ;
    // a nitro boost pad just before the coin line when the roll allows it
    const hasPad = Math.random() < 0.18;
    if (hasPad) pushPickup('boost', lane, startZ - 620);
    for (let i = 0; i < n; i++) {
      pushPickup('coin', lane + G.rand(-28, 28), startZ + i * 760);
    }
    // special pickup in one of the forward lanes (rare enough to stay special)
    if (Math.random() < 0.3) {
      const roll = Math.random();
      const type = roll < 0.18 ? 'repair' : roll < 0.38 ? 'nitro' : roll < 0.60 ? 'shield' : roll < 0.84 ? 'x2' : 'boost';
      const px = type === 'boost' ? (hasPad ? other : lane) : (Math.random() < 0.55 ? other : lane);
      const pz = startZ + (type === 'boost' ? G.rand(400, 1600) : G.rand(300, 3400));
      pushPickup(type, px, pz);
    }
    S.coinZ += G.rand(14000, 24000);
  }

  function spawnHazard() {
    const diff = Art.envById(S.envId).diff || 1;
    const z0 = S.hazardZ;
    const pool = forwardLanes.length ? forwardLanes : laneFwd;
    let lane = pool[Math.floor(Math.random() * pool.length)];
    const others = pool.filter((v) => v !== lane);
    let other = others.length ? others[Math.floor(Math.random() * others.length)] : lane;
    // محاسبهٔ هوشمندانه: مانع را در لاینی بگذار که ماشین نزدیکش نیست تا ترکیب مانع و ترافیک راه را نبندد
    const nearTraffic = (lx) => S.traffic.some((c) => !c.rival && Math.abs(c.x - lx) < 300 && Math.abs(c.z - z0) < 2300);
    if (nearTraffic(lane)) {
      if (!nearTraffic(other)) { const t = lane; lane = other; other = t; }
      else { S.hazardZ += 2600; return; } // هر دو لاین شلوغ است؛ کمی جلوتر امتحان کن
    }
    // مانع فقط جایی گذاشته می‌شود که با ترافیک همان حوالی، هر چهار لاین هم‌زمان بسته نشوند
    if (popcount(rowLaneMask(z0, 2300)) > 2) { S.hazardZ += 2600; return; }
    const r = Math.random();
    if (r < 0.34) {
      // jump ramp: airtime clears whatever comes next
      pushHazard('ramp', lane, z0);
    } else {
      // فقط چند مخروط کم‌تعداد در یک لاین؛ چاله و راه‌بند حذف شده‌اند تا جاده آرام‌تر و منصفانه‌تر باشد
      const n = Math.random() < 0.6 ? 1 : 2;
      for (let i = 0; i < n; i++) pushHazard('cone', lane + (i - (n - 1) / 2) * 170, z0 + i * 390);
    }
    S.hazardZ += Math.max(13000, G.rand(19500, 33000) - diff * 1000);
  }

  function updatePickups(dt) {
    if (S.mode !== 'play') return;
    const arr = S.pickups;
    for (let i = arr.length - 1; i >= 0; i--) {
      const k = arr[i];
      if (k.z < S.z - 2500) { arr.splice(i, 1); continue; }
      if (k.taken) { arr.splice(i, 1); continue; }
      const type = k.type || 'coin';
      const magnet = perkId === 'magnet' ? 285 : 215;
      const reachX = type === 'coin' ? magnet : type === 'boost' ? 330 : 255;
      const reachZ = type === 'boost' ? 620 : 470;
      if (type === 'boost' && S.jumpT > 0) continue;
      if (Math.abs(k.z - S.z) < reachZ && Math.abs(k.x - S.x) < reachX) {
        k.taken = true;
        if (type === 'coin') {
          const two = S.dblT > 0;
          S.coins += two ? 2 : 1;
          if (perkId === 'magnet') {
            S.coinAcc = (S.coinAcc || 0) + 0.25;
            if (S.coinAcc >= 1) { S.coinAcc -= 1; S.coins++; }
          }
          scoreAdd(8);
          S.combo = Math.min(60, S.combo + 0.25);
          S.comboTimer = Math.max(S.comboTimer, 1.5);
          G.Audio.sfx.coin();
          World.burst('coin');
          G.emit('coin', S.coins);
          missionCoins++;
          if (missionCoins >= 10) { G.Missions.add('coins', missionCoins); missionCoins = 0; }
        } else if (type === 'repair') {
          S.damage = Math.max(0, S.damage - 0.28);
          G.Audio.sfx.pickup();
          World.flashGood();
          World.burst('coin');
          G.haptic('medium');
          G.emit('float', { text: 'تعمیر شد؛ سلامت بیشتر', kind: 'mint' });
        } else if (type === 'shield') {
          S.shieldT = 10;
          G.Audio.sfx.pickup();
          World.flashGood();
          World.burst('coin');
          G.haptic('medium');
          G.emit('float', { text: 'حالت روح! ۱۰ ثانیه', kind: 'cyan' });
          G.emit('banner', { text: 'حالت روح فعال شد — از ماشین‌ها و موانع رد شو', kind: 'cyan', ms: 2100 });
        } else if (type === 'x2') {
          S.dblT = 10;
          G.Audio.sfx.pickup();
          World.flashGood();
          World.burst('coin');
          G.haptic('medium');
          G.emit('float', { text: '۲ برابر! امتیاز و سکه تا ۱۰ ثانیه', kind: 'amber' });
          G.emit('banner', { text: 'کارت ۲ برابر فعال شد — بزن به دل جاده', kind: 'amber', ms: 1900 });
        } else if (type === 'boost') {
          const cap = maxKmh * KMH * 1.12;
          S.speed = Math.min(cap, Math.max(S.speed + 16 * KMH, S.speed * 1.04));
          S.nitro = Math.min(1, S.nitro + 0.2);
          scoreAdd(50);
          G.Audio.sfx.nitro();
          G.haptic('medium');
          World.burst('coin');
          G.emit('float', { text: 'شتاب‌گیر! +۵۰', kind: 'cyan' });
        } else {
          S.nitro = Math.min(1, S.nitro + 0.6);
          G.Audio.sfx.pickup();
          World.flashGood();
          World.burst('coin');
          G.emit('float', { text: 'نیترو پر شد', kind: 'cyan' });
        }
      }
    }
  }

  function updateHazards(dt) {
    const arr = S.hazards;
    for (let i = arr.length - 1; i >= 0; i--) {
      const h = arr[i];
      const type = h.type || 'cone';
      if (h.hit) {
        h.hitT -= dt;
        if (h.z < S.z - 2200 || (h.hitT <= 0 && type !== 'ramp')) arr.splice(i, 1);
        continue;
      }
      if (h.z < S.z - 2200) { arr.splice(i, 1); continue; }
      if (S.mode !== 'play') continue;

      if (type === 'ramp') {
        if (Math.abs(h.z - S.z) < 560 && Math.abs(h.x - S.x) < 285 && S.jumpT <= 0) {
          h.hit = true; h.hitT = 4;
          S.jumpT = S.jumpMax;
          S.invuln = Math.max(S.invuln, 0.25);
          const bonus = Math.round(60 + Math.min(80, S.kmh * 0.35));
          scoreAdd(bonus);
          S.nitro = Math.min(1, S.nitro + 0.15);
          G.Audio.sfx.pickup();
          G.Audio.sfx.nitro();
          G.haptic('medium');
          G.emit('float', { text: 'پرش بلند! +' + bonus, kind: 'amber' });
          G.emit('bump', 'score');
        }
        continue;
      }
      if (S.jumpT > 0) continue; // airborne: clears ground hazards
      if (S.shieldT > 0) continue; // حالت روح: از همهٔ خطرهای زمینی رد می‌شوی

      // cone (تنها مانع زمینی باقی‌مانده؛ چاله و راه‌بند حذف شده‌اند)
      if (Math.abs(h.z - S.z) < 380 && Math.abs(h.x - S.x) < 170) {
        h.hit = true; h.hitT = 0.4;
        S.bump = 7;
        World.impact(0.45);
        G.Audio.sfx.hit();
        if (perkId === 'crush') {
          S.speed *= 0.97;
          scoreAdd(15);
          G.emit('float', { text: 'له شد! +۱۵', kind: 'amber' });
        } else {
          S.speed *= 0.91;
          let hd = 0.028 * armorFactor;
          if (perkId === 'shield') hd *= 0.6;
          S.damage = Math.min(1, S.damage + hd);
          G.haptic('light');
          G.emit('float', { text: 'مخروط! −' + Math.round(hd * 100) + '٪', kind: 'red' });
          if (S.damage >= 1) finish(true);
        }
      }
    }
  }

  /* ───────────── police chase ───────────── */
  const CHASE_TIME = 18;
  function clearChase() {
    if (S.chaseCar) {
      const i = S.traffic.indexOf(S.chaseCar);
      if (i >= 0) S.traffic.splice(i, 1);
      S.chaseCar = null;
    }
  }

  function startChase() {
    clearChase();
    S.chase = CHASE_TIME;
    S.wanted = 100;
    const z0 = S.z - 3600;
    const x0 = G.clamp(S.x + (Math.random() < 0.5 ? -1 : 1) * 300, -World.ROAD_W * 0.72, World.ROAD_W * 0.72);
    const p = {
      x: x0, baseX: x0, z: z0, w: 272, h: 256, len: 690,
      style: 'police', color: '#1b2a4a', dir: 1, speed: Math.max(S.speed * 0.9, 60 * KMH),
      weave: 0, weaveAmp: 0, phase: 0,
      passed: true, hit: false, police: true, rival: false,
      lcDelay: null, lcFrom: null, lcTo: null, lcT: 0, lcDur: 1.5,
      ramCool: 1.4
    };
    S.traffic.push(p);
    S.chaseCar = p;
    S.heli = 1;
    G.Audio.sfx.police();
    G.haptic('medium');
    G.emit('banner', { text: 'تعقیب پلیس! ' + CHASE_TIME + ' ثانیه دوام بیار', kind: 'danger', ms: 2600 });
  }

  function updateChase(dt) {
    if (S.chase > 0) {
      S.chase -= dt;
      S.heli = G.damp(S.heli, 1, 3, dt);
      const pc = S.chaseCar;
      if (pc) {
        if (pc.ramCool > 0) pc.ramCool = Math.max(0, pc.ramCool - dt);
        // how far the player is ahead of the patrol car
        let dz = S.z - pc.z;
        if (dz > 4600) { pc.z = S.z - 4600; dz = 4600; }
        if (dz < -520) { pc.z = S.z + 520; dz = -520; }
        // closes the gap fast, but a nitro burst pulls it out of reach
        let target;
        if (S.nitroOn) target = S.speed * 0.9 - 250;
        else target = S.speed + G.clamp((dz - 680) * 0.95, -700, 2600) + 420;
        target = G.clamp(target, 0, maxKmh * KMH * 1.12);
        pc.speed = G.damp(pc.speed, target, 2.6, dt);
        pc.z += pc.speed * dt;
        // lateral pursuit with light traffic avoidance
        let tx = S.x + G.clamp(S.vx * 0.12, -150, 150);
        for (const o of S.traffic) {
          if (o === pc || o.dir <= 0) continue;
          const odz = o.z - pc.z;
          if (odz > 0 && odz < 1900 && Math.abs(o.x - tx) < 300) {
            tx = o.x + (tx >= o.x ? 330 : -330);
          }
        }
        tx = G.clamp(tx, -World.ROAD_W * 0.86, World.ROAD_W * 0.86);
        pc.x = G.damp(pc.x, tx, 2.3, dt);
        // ram the player's rear corner when close enough
        const dx = Math.abs(pc.x - S.x);
        const gap = S.z - pc.z;
        if (pc.ramCool <= 0 && S.shieldT <= 0 && S.jumpT <= 0 && S.invuln <= 0 && gap > -180 && gap < (pc.len / 2 + 300) * 0.86 && dx < (pc.w / 2 + 132) * 0.9) {
          pc.ramCool = 2.6;
          pc.speed = S.speed * 0.9;
          pc.z = Math.min(pc.z, S.z - pc.len * 0.55);
          let dmg = 0.10 * armorFactor;
          if (perkId === 'shield') dmg *= 0.6;
          S.damage = Math.min(1, S.damage + dmg);
          S.speed *= 0.93;
          S.bump = 13;
          S.slipT = 0;
          S.combo = 0; S.mult = 1; S.comboTimer = 0;
          S.invuln = Math.max(S.invuln, 0.9);
          World.impact(0.9);
          World.burst('spark');
          G.Audio.sfx.hit();
          G.haptic('heavy');
          G.emit('crash', { damage: S.damage });
          if (S.damage >= 1) { finish(true); return; }
          grantCrashGhost();
          G.emit('float', { text: 'ضربهٔ پلیس! −' + Math.round(dmg * 100) + '٪؛ ۲ ثانیه روح', kind: 'red' });
        }
      }
      if (S.mode === 'play' && S.chase <= 0) {
        S.chase = 0;
        S.wanted = 0;
        clearChase();
        scoreAdd(400);
        S.coins += 40;
        G.Audio.sfx.mission();
        G.haptic('medium');
        G.emit('banner', { text: 'فرار کردی! +۴۰ سکه', kind: 'good', ms: 2200 });
        G.Missions.add('coins', 40);
      }
    } else {
      S.heli = G.damp(S.heli, 0, 2, dt);
      // wanted is decayed by a few hundredths before this check runs, so trigger just under 100
      if (S.mode === 'play' && S.chase <= 0 && S.wanted >= 99.5) startChase();
    }
  }

  function rivalBump(c, d) {
    if (S.shieldT > 0) { d.bumpCool = 0.6; return; }
    const away = S.x <= c.x ? -1 : 1; // push the player away from the rival
    const edge = World.ROAD_W * 1.22;
    S.x = G.clamp(S.x + away * 46, -edge, edge);
    S.targetX = G.clamp(S.targetX + away * 190, -edge, edge);
    S.vx += away * 520;
    c.x = laneClampX(c.x - away * 34);
    d.laneX = nearestForwardLane(c.x);
    c.wobble = Math.max(c.wobble || 0, 0.7);
    S.bump = 9;
    World.impact(0.55);
    World.burst('spark');
    if (S.invuln > 0) { d.bumpCool = 0.55; return; }
    let dmg = 0.045 * armorFactor;
    if (perkId === 'shield') dmg *= 0.6;
    S.damage = Math.min(1, S.damage + dmg);
    S.speed *= 0.94;
    d.bumpCool = 1.6;
    G.Audio.sfx.hit();
    G.haptic('medium');
    if (S.damage >= 1) { finish(true); return; }
    grantCrashGhost();
    G.emit('float', { text: 'برخورد با رقیب! −' + Math.round(dmg * 100) + '٪؛ ۲ ثانیه روح', kind: 'red' });
  }

  /* ───────────── rival duel ───────────── */
  function rivalEvent(d, type, text, kind) {
    d.events++;
    d.lastEvent = { type: type, text: text, t: S.time };
    if (d.msgCool > 0 || S.mode !== 'play') return;
    d.msgCool = 2.0;
    G.emit('float', { text: d.name + ': ' + text, kind: kind || 'amber' });
  }

  // clearance ahead of the rival in a lane: traffic (both directions) plus the player's car
  function rivalLaneClearance(d, c, lx) {
    let clear = 14000, spd = 0;
    const myZ = c.z;
    const mySpd = Math.max(30 * KMH, d.speed);
    for (const o of S.traffic) {
      if (o === c || o.rival || o.police || o.hit) continue;
      if (Math.abs(o.x - lx) > 335) continue;
      const dz = o.z - myZ;
      if (dz <= 60 || dz > 16000) continue;
      if (o.dir > 0) {
        const closing = mySpd - o.speed;
        if (closing <= 20) continue; // same speed or faster: it pulls away
        const eff = dz * (mySpd / Math.max(1, closing));
        if (eff < clear) { clear = eff; spd = o.speed; }
      } else {
        // oncoming traffic closes much faster, so give it extra room
        const closing = mySpd - o.speed;
        const eff = dz * (mySpd / Math.max(1, closing)) * 0.55;
        if (eff < clear) { clear = eff; spd = o.speed; }
      }
    }
    if (Math.abs(S.x - lx) < 355) {
      const rel = (d.rivalDist - S.distance) * 150; // rival ahead (+), player behind (-)
      if (rel < 0) {
        const cl = -rel;
        if (cl < clear) { clear = cl; spd = S.speed; }
      }
    }
    return { clear: clear, spd: spd };
  }

  // choose a lane like a real driver: avoid traffic and hazards, chase ramps when daring
  function rivalLanePlan(d, c) {
    const pool = rivalPool();
    const cur = nearestForwardLane(c.x);
    const look = 5200 + d.ai.skill * 5200;
    let bestL = d.laneX != null ? nearestForwardLane(d.laneX) : cur;
    let bestScore = -Infinity, bestClear = { clear: 0, spd: 0 };
    for (const lx of pool) {
      const cl = rivalLaneClearance(d, c, lx);
      let hzPen = 0, rampBonus = 0;
      for (const h of S.hazards) {
        if (h.hit) continue;
        const type = h.type || 'cone';
        if (Math.abs(h.x - lx) > 270) continue;
        const dz = h.z - c.z;
        if (dz < -300 || dz > look) continue;
        if (type === 'ramp') {
          if (d.ai.jump >= 0.5 && d.jumpCool <= 0 && d.jumpT <= 0 && d.crashT <= 0 && dz > 80) {
            rampBonus = Math.max(rampBonus, (1 - dz / look) * (2600 + d.ai.jump * 3600));
          }
          continue;
        }
        const hRange = 3000 + d.ai.skill * 4200;
        if (dz > hRange) continue;
        const urgency = 1 - Math.max(0, dz) / hRange;
        const base = type === 'barrier' ? 4600 : type === 'oil' ? 3600 : 2800;
        hzPen += (base + urgency * 5200) * (0.55 + d.ai.skill * 0.45);
      }
      const steps = Math.abs(lx - cur) / Math.max(1, World.LANE_W || 450);
      let score = Math.min(cl.clear, 13000) - hzPen + rampBonus - steps * 650 * (1.15 - d.ai.skill * 0.55);
      if (lx === cur) score += 1200;
      if (score > bestScore) { bestScore = score; bestL = lx; bestClear = cl; }
    }
    return { lane: bestL, cl: bestClear };
  }

  function rivalRamp(d, c, dt) {
    if (d.jumpT > 0) {
      d.jumpT = Math.max(0, d.jumpT - dt);
      if (d.jumpT <= 0) c.wobble = Math.max(c.wobble || 0, 0.35);
      return;
    }
    if (d.jumpCool > 0 || d.crashT > 0) return;
    for (const h of S.hazards) {
      if (h.hit || (h.type || 'cone') !== 'ramp') continue;
      const dz = h.z - c.z;
      if (Math.abs(dz) >= 560 || Math.abs(h.x - c.x) >= 285) continue;
      const willJump = d.ai.jump >= 0.5 || Math.random() < d.ai.jump;
      if (willJump) {
        d.jumpT = d.jumpMax;
        d.jumpCool = 2.4;
        d.invuln = Math.max(d.invuln || 0, 0.4);
        d.aiStats.jumps++;
        rivalEvent(d, 'jump', 'از رمپ پرید!', 'cyan');
      } else {
        d.jumpCool = 1.4;
      }
      break;
    }
  }

  function rivalTrafficHit(d, c, dt) {
    if ((d.invuln || 0) > 0 || d.jumpT > 0) return;
    for (const o of S.traffic) {
      if (o === c || o.rival || o.police || o.hit) continue;
      if (Math.abs(o.x - c.x) > (c.w + o.w) * 0.5 * 0.86) continue;
      const reach = (c.len + o.len) * 0.5 * 0.8 + Math.abs(d.speed - o.speed) * dt * 0.8;
      if (Math.abs(o.z - c.z) > reach) continue;
      d.invuln = Math.max(d.invuln || 0, 1.15);
      d.crashT = Math.max(d.crashT || 0, 1.0);
      d.speed *= 0.6;
      d.nitroT = 0;
      d.slipT = 0;
      c.spinT = 0.95;
      c.wobble = 1;
      d.aiStats.traffic++;
      d.aiStats.crashes++;
      o.hit = true; o.hitT = 1.0; o.spinT = 0.85; o.wobble = 1;
      o.cruise = 0;
      o.speed *= 0.75;
      rivalEvent(d, 'traffic', 'به ماشین زد و پیچ خورد!', 'red');
      break;
    }
  }

  function rivalHazardHit(d, c, dt) {
    if ((d.invuln || 0) > 0 || d.jumpT > 0) return;
    for (const h of S.hazards) {
      if (h.hit) continue;
      const type = h.type || 'cone';
      if (type === 'ramp') continue;
      if (Math.abs(h.x - c.x) > (c.w / 2 + 150)) continue;
      const halfLen = type === 'barrier' ? 230 : type === 'oil' ? 280 : 150;
      const reach = c.len / 2 + halfLen + Math.abs(d.speed) * dt * 0.75;
      if (Math.abs(h.z - c.z) > reach) continue;
      h.hit = true;
      if (type === 'oil') {
        h.hitT = 2.2;
        d.slipT = 1.05;
        d.slipDir = Math.random() < 0.5 ? -1 : 1;
        d.wobble = 1;
        c.wobble = 1;
        d.invuln = Math.max(d.invuln || 0, 0.6);
        d.speed *= 0.96;
        d.aiStats.oils++;
        rivalEvent(d, 'oil', 'روی روغن لیز خورد!', 'amber');
      } else if (type === 'barrier') {
        h.hitT = 0.9;
        d.crashT = Math.max(d.crashT || 0, 1.0);
        d.speed *= 0.6;
        d.nitroT = 0;
        d.slipT = 0;
        d.invuln = Math.max(d.invuln || 0, 1.1);
        c.spinT = 0.95;
        c.wobble = 1;
        d.aiStats.barriers++;
        d.aiStats.crashes++;
        rivalEvent(d, 'barrier', 'به راه‌بند خورد و پیچ خورد!', 'red');
      } else {
        h.hitT = 0.4;
        d.speed *= 0.9;
        d.wobble = 0.6;
        c.wobble = Math.max(c.wobble || 0, 0.6);
        d.invuln = Math.max(d.invuln || 0, 0.45);
        d.aiStats.cones++;
        rivalEvent(d, 'cone', 'مخروط را زد!', 'amber');
      }
      break;
    }
  }

  function updateDuel(dt) {
    const d = S.duel;
    if (!d) return;
    const c = S.duelCar;
    if (c) {
      if (c.spinT > 0) c.spinT = Math.max(0, c.spinT - dt);
      if (c.wobble > 0) c.wobble = Math.max(0, c.wobble - dt * 1.7);
    }
    if (d.done || S.mode !== 'play') {
      if (c && S.mode !== 'over') c.z = S.z + G.clamp((d.rivalDist - S.distance) * 150, -3400, 33000);
      if (d.jumpT > 0) {
        d.jumpT = Math.max(0, d.jumpT - dt);
        if (c) c.jumpT = d.jumpT;
      }
      return;
    }
    if (d.bumpCool > 0) d.bumpCool = Math.max(0, d.bumpCool - dt);
    if (d.msgCool > 0) d.msgCool = Math.max(0, d.msgCool - dt);
    if (d.invuln > 0) d.invuln = Math.max(0, d.invuln - dt);
    if (d.crashT > 0) d.crashT = Math.max(0, d.crashT - dt);
    if (d.jumpCool > 0) d.jumpCool = Math.max(0, d.jumpCool - dt);
    if (d.slipT > 0) d.slipT = Math.max(0, d.slipT - dt);
    if (d.nitroT > 0) d.nitroT = Math.max(0, d.nitroT - dt);
    if (d.nitroCool > 0) d.nitroCool = Math.max(0, d.nitroCool - dt);
    d.nitroRoll = (d.nitroRoll == null ? 1.8 : d.nitroRoll) - dt;
    // سرعت پایهٔ هر رقیب از دادهٔ خودش می‌آید (speedKmh)، نه از سقف سرعت ماشین بازیکن؛
    // پس با پیکانِ کارخانه‌ای نمی‌توان رقیب‌های قوی را برد و باید ماشین/ارتقا/نیترو داشت
    const rcar = Art.carById(d.carId);
    let want = d.speedKmh > 0 ? d.speedKmh : rcar.topKmh * (0.84 + (d.pace - 0.78) * 0.45);
    const gap = d.rivalDist - S.distance;
    // تعقیب و گریز ملایم: اگر بازیکن جلو زد رقیب کمی تندتر می‌رود، اگر خیلی عقب افتاد کمی آرام‌تر
    if (gap < -140) want *= 1.05;
    else if (gap < -40) want *= 1.025;
    else if (gap > 180) want *= 0.96;
    else if (gap > 70) want *= 0.98;
    if (d.rivalDist > d.dist - 150) want *= 1.04;
    if (d.crashT > 0) {
      want *= 0.55;
      d.nitroT = 0;
    } else if (d.slipT > 0) {
      want *= 0.88;
    }
    // نیتروی هوشمند: گاهی وقتی عقب است یا لاین باز است گاز بیشتری می‌دهد
    if (d.nitroT <= 0 && d.nitroCool <= 0 && d.crashT <= 0 && d.slipT <= 0 && d.jumpT <= 0 && d.nitroRoll <= 0) {
      d.nitroRoll = 1.5 + Math.random() * 1.4;
      const wants = gap < -6 ? d.ai.nitro * 1.9 : d.ai.nitro * 0.55;
      if (Math.random() < wants) {
        d.nitroT = 1.0 + d.ai.aggression * 1.1;
        d.nitroCool = d.nitroT + 3.8 + Math.random() * 2.2;
        d.aiStats.nitros++;
        rivalEvent(d, 'nitro', 'نیترو زد!', 'cyan');
      }
    }
    if (d.nitroT > 0 && d.crashT <= 0) want *= 1.10 + d.ai.aggression * 0.04;
    if (c) {
      // انتخاب لاین با فاصلهٔ واکنش متناسب با مهارت راننده
      d.planT -= dt;
      if (d.planT <= 0) {
        d.planT = 0.16 + (1 - d.ai.skill) * 0.30;
        if (d.crashT <= 0 && d.jumpT <= 0) {
          const prev = nearestForwardLane(d.laneX);
          const plan = rivalLanePlan(d, c);
          d.laneX = plan.lane;
          if (prev !== plan.lane) d.aiStats.laneChanges++;
        }
      }
      const mine = rivalLaneClearance(d, c, d.laneX);
      if (mine.clear < 2600) {
        const base = Math.abs(mine.spd) / KMH;
        want = Math.min(want, Math.max(38, base + (mine.spd < 0 ? 0 : 2)));
      }
    }
    d.speed = G.damp(d.speed, want * KMH, d.crashT > 0 ? 2.2 : 1.25, dt);
    d.rivalDist = Math.min(d.dist, d.rivalDist + (d.speed * dt) / 150);
    d.time += dt;
    d.gap = d.rivalDist - S.distance;
    S.rivalDist = d.rivalDist;
    if (c) {
      const rel = (d.rivalDist - S.distance) * 150;
      c.z = S.z + G.clamp(rel, -3400, 33000);
      const latRate = 1.7 + d.ai.skill * 2.3;
      c.x = G.damp(c.x, d.laneX, latRate, dt);
      if (d.slipT > 0) c.x += (d.slipDir || 1) * 360 * dt;
      c.x = laneClampX(c.x);
      c.speed = d.speed;
      rivalRamp(d, c, dt);
      c.jumpT = d.jumpT;
      c.jumpMax = d.jumpMax;
      rivalTrafficHit(d, c, dt);
      rivalHazardHit(d, c, dt);
      // the rival car is solid: a side-swipe shoves both cars apart and hurts a little
      const dx = Math.abs(c.x - S.x);
      const dz = Math.abs(c.z - S.z);
      if (d.bumpCool <= 0 && S.shieldT <= 0 && S.jumpT <= 0 && d.jumpT <= 0 && dx < (c.w / 2 + 132) * 0.88 && dz < (c.len / 2 + 300) * 0.78) {
        rivalBump(c, d);
        if (S.mode !== 'play') return;
      }
    }
    if (S.distance >= d.dist) {
      d.done = true; d.won = true; d.reason = 'finish';
      S.score += 200;
      S.coins += 12;
      G.emit('banner', { text: 'خط پایان! بردی', kind: 'good', ms: 1600 });
      finish(false);
    } else if (d.rivalDist >= d.dist) {
      d.done = true; d.won = false; d.reason = 'rival';
      G.emit('banner', { text: 'رقیب زودتر رسید!', kind: 'danger', ms: 1600 });
      finish(false);
    }
  }

  /* ───────────── attract AI ───────────── */
  function attractAI(dt) {
    S.attractT += dt;
    if (S.attractT < S.attractNext) return;
    S.attractNext = 0.55 + Math.random() * 0.5;
    S.attractT = 0;
    const lanes = [laneFwd[0], laneFwd[1], laneFwd[1] + World.LANE_W * 0.5];
    let best = lanes[0], bestD = -1;
    for (const lx of lanes) {
      let d = 99999;
      for (const c of S.traffic) {
        const dz = c.z - S.z;
        if (dz > 0 && dz < 40000 && Math.abs(c.x - lx) < 260) d = Math.min(d, dz);
      }
      if (d > bestD) { bestD = d; best = lx; }
    }
    S.targetX = best + G.rand(-60, 60);
  }

  /* ───────────── scoring / hud ───────────── */
  function updateScore(dt) {
    const riskMult = S.risk ? 1.9 : 1;
    S.score += (S.speed * dt / 150) * riskMult;
    if (S.comboTimer > 0) {
      S.comboTimer -= dt;
      if (S.comboTimer <= 0) { S.combo = 0; S.mult = 1; }
    }
    S.mult = Math.min(4, 1 + S.combo * 0.1);
    missionDist += (S.speed * dt) / 150;
    if (missionDist > 200) {
      G.Missions.add('dist', Math.round(missionDist));
      missionDist = 0;
    }
  }

  function syncHud() {
    if (!G.HUD) return;
    G.HUD.update(S);
  }

  /* ───────────── main loop ───────────── */
  function frame(ts) {
    rafId = requestAnimationFrame(frame);
    if (!last) last = ts;
    let dt = (ts - last) / 1000;
    last = ts;
    if (dt > 0.06) dt = 0.06;
    if (dt <= 0) dt = 0.016;

    S.dt = dt;
    const sim = dt * S.timeScale;

    if (S.mode === 'paused') {
      // keep rendering the frozen scene
      render(dt);
      return;
    }

    if (S.mode === 'countdown') {
      S.countdown -= dt;
      if (S.countdown <= 0) {
        S.mode = 'play';
        S.invuln = 0.9;
        G.emit('go');
      }
    }

    if (S.mode === 'over') {
      S.overTimer -= dt;
      S.speed *= Math.pow(0.02, dt);
      S.z += S.speed * dt;
      updateTraffic(dt);
      G.Audio.update(0, false, false);
      if (S.overTimer <= 0 && !S.emittedOver) {
        S.emittedOver = true;
        G.emit('showresults', S.result);
      }
      render(dt);
      return;
    }

    if (S.mode === 'play' || S.mode === 'attract') {
      if (S.mode === 'attract') {
        // نمای پس‌زمینه سینمایی: پرواز آرام دوربین روی ترافیک زنده، بدون ماشین بازیکن، سکه، مانع یا صدا
        S.attractT += dt;
        S.speed = 84 * KMH;
        S.kmh = 84;
        S.speedNorm = 84 / 240;
        S.prevZ = S.z;
        S.z += S.speed * sim;
        S.time += sim;
        updateTraffic(sim);
        updateSpawn(true);
        S.pickups.length = 0;
        S.hazards.length = 0;
        G.Audio.update(0, false, false);
      } else {
        updatePlayer(sim, false);
        updateTraffic(sim);
        updatePickups(sim);
        updateHazards(sim);
        updateSpawn(false);
        updateChase(sim);
        updateScore(sim);
        updateDuel(sim);
        // صدای موتور اختصاصی هر ماشین؛ فقط هنگام رانندگی واقعی
        G.Audio.setCar(playerStyle());
        G.Audio.update(S.speedNorm, true, S.nitroOn);
      }
    } else if (S.mode === 'countdown') {
      updateTraffic(dt * 0.25);
      G.Audio.update(0, false, false);
    }

    hudAcc += dt;
    if (hudAcc > 0.09) {
      hudAcc = 0;
      syncHud();
    }

    render(dt);
  }

  function render(dt) {
    World.render({
      z: S.z,
      x: S.x,
      speed: S.speed,
      speedNorm: S.speedNorm,
      time: S.time,
      dt,
      nitro: S.nitroOn,
      bump: S.bump,
      traffic: S.traffic,
      pickups: S.pickups,
      hazards: S.hazards,
      heli: S.heli,
      attract: S.mode === 'attract',
      player: {
        style: playerStyle(),
        color: playerColor(),
        drift: S.drift,
        tilt: S.tilt,
        braking: S.braking,
        nitro: S.nitroOn,
        damage: S.damage,
        jump: S.jumpT > 0 ? Math.sin(Math.PI * (1 - S.jumpT / S.jumpMax)) : 0,
        ghost: S.shieldT > 0
      }
    });
  }

  /* ───────────── input ───────────── */
  let dragging = false, dragStartX = 0, dragStartTarget = 0, dragPointer = null, dragMoved = false;
  let keys = { left: false, right: false };
  let tiltBase = null;

  function worldPerPixel() {
    return (World.ROAD_W * 2.15) / Math.max(240, window.innerWidth);
  }

  // nearest lane centre in the tapped direction (uses current car x, not the old target)
  function laneTarget(x, dir) {
    let best = null;
    for (const l of LANES) {
      if (dir > 0 ? l > x + 70 : l < x - 70) {
        if (best === null || Math.abs(l - x) < Math.abs(best - x)) best = l;
      }
    }
    if (best === null) best = dir > 0 ? LANES[LANES.length - 1] : LANES[0];
    return best;
  }

  function bindInput() {
    const cv = document.getElementById('stage');
    if (!cv) return;

    cv.addEventListener('pointerdown', (e) => {
      if (S.mode !== 'play') return;
      dragging = true;
      dragMoved = false;
      dragPointer = e.pointerId;
      dragStartX = e.clientX;
      dragStartTarget = S.targetX;
      try { cv.setPointerCapture(e.pointerId); } catch (err) {}
      G.Audio.resume();
      hideHint();
    });

    cv.addEventListener('pointermove', (e) => {
      if (!dragging || e.pointerId !== dragPointer) return;
      const dx = e.clientX - dragStartX;
      if (Math.abs(dx) > 7) dragMoved = true;
      S.targetX = dragStartTarget + dx * worldPerPixel() * 1.35;
      S.targetX = G.clamp(S.targetX, -World.ROAD_W * 1.2, World.ROAD_W * 1.2);
    });

    const up = (e) => {
      if (e && dragPointer !== null && e.pointerId !== dragPointer) return;
      dragging = false;
      dragPointer = null;
    };
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);
    window.addEventListener('pointerup', up);

    // tap left/right = quick lane change (snaps cleanly to lane centres)
    cv.addEventListener('click', (e) => {
      if (S.mode !== 'play') return;
      if (dragMoved) { dragMoved = false; return; }
      const half = window.innerWidth / 2;
      const dir = e.clientX < half ? -1 : 1;
      S.targetX = laneTarget(S.x, dir);
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { if (S.mode === 'play') pause(); else if (S.mode === 'paused') resume(); return; }
      if (S.mode !== 'play') return;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { keys.left = true; e.preventDefault(); }
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { keys.right = true; e.preventDefault(); }
      if (e.key === ' ' || e.key === 'Shift') { setNitro(true); e.preventDefault(); }
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') { setBrake(true); e.preventDefault(); }
    });
    window.addEventListener('keyup', (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = false;
      if (e.key === ' ' || e.key === 'Shift') setNitro(false);
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') setBrake(false);
    });

    // pedals
    const nitroBtn = document.getElementById('btnNitro');
    const brakeBtn = document.getElementById('btnBrake');
    const hold = (el, on, off) => {
      if (!el) return;
      el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); on(); });
      el.addEventListener('pointerup', (e) => { e.preventDefault(); e.stopPropagation(); off(); });
      el.addEventListener('pointerleave', () => off());
      el.addEventListener('pointercancel', () => off());
    };
    hold(nitroBtn, () => setNitro(true), () => setNitro(false));
    hold(brakeBtn, () => setBrake(true), () => setBrake(false));

    // tilt
    window.addEventListener('deviceorientation', (e) => {
      if (!G.P.settings.tilt || S.mode !== 'play') return;
      const g = e.gamma;
      if (g == null) return;
      if (tiltBase == null) tiltBase = g;
      const d = G.clamp((g - tiltBase) / 26, -1, 1);
      if (Math.abs(d) > 0.08) {
        S.targetX = G.clamp(S.targetX + d * 1500 * 0.016, -World.ROAD_W * 1.2, World.ROAD_W * 1.2);
      }
    }, true);
  }

  function setNitro(on) {
    if (S.mode !== 'play') return;
    if (on && !S.nitroOn && S.nitro > 0.05) {
      S.nitroUses++;
      G.Missions.add('nitro', 1);
      G.Audio.sfx.nitro();
      G.haptic('light');
    }
    S.nitroOn = on && S.nitro > 0;
    const btn = document.getElementById('btnNitro');
    if (btn) btn.classList.toggle('held', S.nitroOn);
  }

  function setBrake(on) {
    if (S.mode !== 'play') return;
    S.braking = on;
    const btn = document.getElementById('btnBrake');
    if (btn) btn.classList.toggle('held', on);
  }

  function hideHint() {
    const h = document.getElementById('hint');
    if (h && !h.classList.contains('hide')) {
      h.classList.add('hide');
      setTimeout(() => h.classList.add('is-hidden'), 400);
    }
  }

  /* keyboard steering applied each frame */
  function applyKeys() {
    if (keys.left) S.targetX -= 1500 * S.dt;
    if (keys.right) S.targetX += 1500 * S.dt;
    S.targetX = G.clamp(S.targetX, -World.ROAD_W * 1.2, World.ROAD_W * 1.2);
  }

  /* ───────────── boot ───────────── */
  function init() {
    bindInput();
    computeStats();
    setAttract(G.P.env);
    setInterval(applyKeys, 16);
    rafId = requestAnimationFrame(frame);
  }

  G.Game.start = start;
  G.Game.pause = pause;
  G.Game.resume = resume;
  G.Game.quit = quit;
  G.Game.finish = finish;
  G.Game.attract = setAttract;
  G.Game.init = init;
  G.Game.stats = () => stats;
  G.Game.maxKmh = () => maxKmh;
  G.Game.nitroSpec = () => ({ boost: nitroBoost, drain: nitroDrain, regen: nitroRegen });
  G.Game.perk = () => ({ id: perkId, name: perk.name || '', desc: perk.desc || '' });
  G.Game.laneTarget = laneTarget;
  G.Game.duelState = () => S.duel;
  G.Game.refreshStats = computeStats;
  G.Game.setNitro = setNitro;
  G.Game.setBrake = setBrake;
  G.Game.hideHint = hideHint;
  G.Game.reset = function () { resetRun(); S.emittedOver = false; };
})();
