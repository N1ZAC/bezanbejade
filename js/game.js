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
  const LANES = [-World.LANE_W * 1.5, -World.LANE_W * 0.5, World.LANE_W * 0.5, World.LANE_W * 1.5];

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
    shieldT: 0, dblT: 0, jumpT: 0, jumpMax: 0.9, slipT: 0, slipDir: 1,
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
    S.spawnZ = S.z + 26000;
    S.spawnOn = S.z + 34000;
    S.coinZ = S.z + 8000;
    S.hazardZ = S.z + 17000;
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

  function setupDuel(rivalId) {
    const rival = Art.rivalById(rivalId);
    const car = Art.carById(rival.car);
    const dims = rivalDims(car.style);
    const d = {
      id: rival.id, name: rival.name, title: rival.title, carId: rival.car, style: car.style,
      color: rival.color, dist: rival.dist, rivalDist: 0, speed: 0, pace: rival.pace,
      reward: rival.reward, xp: rival.xp, done: false, won: false, settled: false, reason: 'rival',
      gap: 0, time: 0, bumpCool: 0, laneX: laneFwd[1]
    };
    S.duel = d;
    S.rivalDist = 0;
    // line up beside the player, in the other forward lane, so the start is a real race
    const c = {
      x: laneFwd[1], baseX: laneFwd[1], z: S.z + 140,
      w: dims.w, h: dims.h, len: dims.len,
      style: car.style, color: rival.color, dir: 1, speed: 0, weave: 0, phase: 0, weaveAmp: 0,
      passed: true, hit: false, police: false, rival: true, rivalId: rival.id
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
    S.speed = 82 * KMH;
    S.invuln = 999;
    S.damage = 0;
    S.attractT = 0;
    S.attractNext = 0;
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
    // seed the road
    for (let i = 0; i < 4; i++) {
      S.spawnZ = S.z + 18000 + i * 9000;
      spawnGroup(true);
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

    // oncoming lane = risk
    const inOncoming = S.x < -60 && Math.abs(S.x) < World.ROAD_W * 0.98;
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
  const laneFwd = [World.LANE_W * 0.5, World.LANE_W * 1.5];
  const laneOn = [-World.LANE_W * 0.5, -World.LANE_W * 1.5];

  function weightedType(allowBike) {
    const list = Art.TRAFFIC;
    const bias = Art.envById(S.envId).trafficBias || {};
    let total = 0;
    const w = (t) => t.weight * (bias[t.id] == null ? 1 : bias[t.id]) * (t.id === 'bike' && allowBike === false ? 0 : 1);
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
      if (type.id === 'bike') {
        // bikes are quick, stay in their own lane and only sway a little
        c.speed = G.rand(95, 130) * KMH;
        c.weave = G.rand(0.9, 1.7);
        c.weaveAmp = G.rand(44, 72);
      } else if (type.id !== 'truck' && type.id !== 'bus' && Math.random() < 0.34) {
        c.lcDelay = G.rand(1.4, 4.6); // some drivers change lane once, a little later
      }
    } else {
      c.speed = -G.rand(58, 92) * KMH;
    }
    S.traffic.push(c);
    return c;
  }

  function spawnGroup(initial) {
    const diff = Art.envById(S.envId).diff || 1;
    const ramp = Math.min(1, S.distance / 3500);
    const density = (0.46 + diff * 0.3 + ramp * 0.34);
    const baseZ = S.spawnZ;

    // forward lanes: 1-2 cars, never both lanes too close (keep an escape)
    const fwdCount = Math.random() < 0.46 + density * 0.32 ? 2 : 1;
    const lanes = fwdCount === 2 ? [0, 1] : [Math.random() < 0.5 ? 0 : 1];
    for (const li of lanes) {
      if (Math.random() > 0.86) continue;
      const type = weightedType(true);
      const x = laneFwd[li] + G.rand(-34, 34);
      addTraffic(x, baseZ + G.rand(-700, 700), type, 1);
    }

    // oncoming traffic never uses bikes
    const onChance = 0.28 + diff * 0.24;
    if (Math.random() < onChance) {
      const count = Math.random() < 0.28 ? 2 : 1;
      for (let i = 0; i < count; i++) {
        const type = weightedType(false);
        const x = laneOn[i === 0 ? 0 : 1] + G.rand(-34, 34);
        addTraffic(x, baseZ + G.rand(-900, 900), type, -1);
      }
    }

    const gapBase = 15200 - diff * 2400 - ramp * 4000;
    S.spawnZ += Math.max(5000, gapBase + G.rand(-2200, 3400));
    if (S.spawnZ < S.z + 22000) S.spawnZ = S.z + 22000;
  }

  // a forward driver checks the other forward lane and starts one smooth lane change
  function startLaneChange(c) {
    if (c.rival || c.police || c.lcTo != null || c.dir <= 0) { c.lcDelay = null; return; }
    const cur = c.baseX != null ? c.baseX : c.x;
    const target = Math.abs(cur - laneFwd[0]) < Math.abs(cur - laneFwd[1]) ? laneFwd[1] : laneFwd[0];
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
      } else if (c.weave) {
        // motorbikes stay inside their own lane and sway gently (never snap into another lane)
        c.x = c.baseX + Math.sin(S.time * c.weave + c.phase) * c.weaveAmp;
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
      if (S.invuln <= 0 && !c.hit && S.jumpT <= 0 && gapZ < (c.len / 2 + 300) * 0.8 && dx < (c.w / 2 + 132) * 0.86) {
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

  function collide(c) {
    c.hit = true;
    c.hitT = 0.6;
    // closing speed in km/h: an oncoming or high-speed crash is deadly, a low-speed nudge barely hurts
    const relKmh = Math.abs(S.speed - c.speed) / KMH;
    const oncoming = c.dir < 0;
    let dmg = G.clamp(0.12 + (relKmh / 110) * 0.72, 0.14, oncoming ? 1.02 : 0.86) * armorFactor;
    let shielded = false;
    if (S.shieldT > 0) { shielded = true; dmg = 0; }
    const steel = perkId === 'steel' && !S.steelUsed;
    if (steel) { S.steelUsed = true; dmg *= 0.5; }
    S.damage = Math.min(1, S.damage + dmg);
    S.invuln = 1.7;
    S.speed *= perkId === 'crush' ? 0.52 : 0.42;
    S.slowmo = 0.32;
    S.bump = 14;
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
    let note;
    if (shielded) note = 'سپر فعال! بدون آسیب';
    else {
      note = (oncoming || dmg >= 0.42 ? 'تصادف شدید! ' : dmg >= 0.2 ? 'تصادف! ' : 'ضربهٔ جزئی ') + '−' + Math.round(dmg * 100) + '٪ سلامت';
      if (steel) note = 'ورق فولادی! ' + note;
    }
    G.emit('float', { text: note, kind: shielded ? 'cyan' : 'red' });
    if (S.damage >= 1) finish(true);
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

  function updateSpawn() {
    const ahead = S.z + 150000;
    let guard = 0;
    while (S.spawnZ < ahead && S.traffic.length < 30 && guard++ < 4) spawnGroup();
    // pickups
    while (S.coinZ < S.z + 90000) spawnCoins();
    while (S.hazardZ < S.z + 70000) spawnHazard();
  }

  function pushHazard(type, x, z) {
    S.hazards.push({ type: type, x: x, z: z, hit: false, hitT: 0 });
  }

  function pushPickup(type, x, z) {
    S.pickups.push({ type: type, x: x, z: z, taken: false });
  }

  function spawnCoins() {
    const lane = Math.random() < 0.5 ? laneFwd[0] : laneFwd[1];
    const other = lane === laneFwd[0] ? laneFwd[1] : laneFwd[0];
    const n = G.randInt(4, 7);
    const startZ = S.coinZ;
    // a nitro boost pad just before the coin line when the roll allows it
    const hasPad = Math.random() < 0.22;
    if (hasPad) pushPickup('boost', lane, startZ - 620);
    for (let i = 0; i < n; i++) {
      pushPickup('coin', lane + G.rand(-28, 28), startZ + i * 700);
    }
    // special pickup in one of the forward lanes
    if (Math.random() < 0.42) {
      const roll = Math.random();
      const type = roll < 0.22 ? 'repair' : roll < 0.44 ? 'nitro' : roll < 0.64 ? 'shield' : roll < 0.86 ? 'x2' : 'boost';
      const px = type === 'boost' ? (hasPad ? other : lane) : (Math.random() < 0.55 ? other : lane);
      const pz = startZ + (type === 'boost' ? G.rand(400, 1600) : G.rand(300, 3200));
      pushPickup(type, px, pz);
    }
    S.coinZ += G.rand(8500, 15000);
  }

  function spawnHazard() {
    const diff = Art.envById(S.envId).diff || 1;
    const z0 = S.hazardZ;
    const lane = Math.random() < 0.5 ? laneFwd[0] : laneFwd[1];
    const other = lane === laneFwd[0] ? laneFwd[1] : laneFwd[0];
    const r = Math.random();
    if (r < 0.34) {
      // cone strip in one lane
      const n = G.randInt(2, 4);
      for (let i = 0; i < n; i++) pushHazard('cone', lane + (i - (n - 1) / 2) * 122, z0 + i * 300);
    } else if (r < 0.58) {
      // road-works barrier with two warning cones on the approach
      pushHazard('barrier', lane, z0);
      pushHazard('cone', lane + 150, z0 - 560);
      pushHazard('cone', lane - 150, z0 - 920);
    } else if (r < 0.75) {
      // oil slick, marked by cones on both sides
      pushHazard('oil', lane, z0);
      pushHazard('cone', lane - 165, z0 - 760);
      pushHazard('cone', lane + 165, z0 - 760);
    } else if (r < 0.92) {
      // jump ramp: airtime clears whatever comes next
      pushHazard('ramp', lane, z0);
    } else {
      // construction zone: one lane walled off, the other narrowed by cones
      pushHazard('barrier', lane, z0);
      pushHazard('cone', other - 115, z0 - 720);
      pushHazard('cone', other + 115, z0 + 140);
      pushHazard('cone', other - 105, z0 + 880);
      if (diff > 1.2) pushHazard('oil', other, z0 + 2100);
    }
    S.hazardZ += Math.max(9000, G.rand(15000, 27000) - diff * 1400);
  }

  function updatePickups(dt) {
    const arr = S.pickups;
    for (let i = arr.length - 1; i >= 0; i--) {
      const k = arr[i];
      if (k.z < S.z - 2500) { arr.splice(i, 1); continue; }
      if (k.taken) { arr.splice(i, 1); continue; }
      const type = k.type || 'coin';
      const magnet = perkId === 'magnet' ? 245 : 190;
      const reachX = type === 'coin' ? magnet : type === 'boost' ? 275 : 220;
      const reachZ = type === 'boost' ? 520 : 420;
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
          G.haptic('medium');
          G.emit('float', { text: 'تعمیر شد؛ سلامت بیشتر', kind: 'mint' });
        } else if (type === 'shield') {
          S.shieldT = 9;
          G.Audio.sfx.pickup();
          G.haptic('medium');
          G.emit('float', { text: 'سپر ۹ ثانیه‌ای فعال شد', kind: 'cyan' });
        } else if (type === 'x2') {
          S.dblT = 10;
          G.Audio.sfx.pickup();
          G.haptic('medium');
          G.emit('float', { text: '۲ برابر! امتیاز و سکه تا ۱۰ ثانیه', kind: 'amber' });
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
        if (Math.abs(h.z - S.z) < 470 && Math.abs(h.x - S.x) < 215 && S.jumpT <= 0) {
          h.hit = true; h.hitT = 4;
          S.jumpT = S.jumpMax;
          S.invuln = Math.max(S.invuln, 0.25);
          const bonus = Math.round(60 + Math.min(80, S.kmh * 0.35));
          scoreAdd(bonus);
          S.nitro = Math.min(1, S.nitro + 0.15);
          G.Audio.sfx.pickup();
          G.Audio.sfx.nitro();
          G.haptic('medium');
          G.emit('float', { text: 'پرش! +' + bonus, kind: 'amber' });
          G.emit('bump', 'score');
        }
        continue;
      }
      if (S.jumpT > 0) continue; // airborne: clears ground hazards

      if (type === 'oil') {
        if (Math.abs(h.z - S.z) < 420 && Math.abs(h.x - S.x) < 195 && S.speed > 30 * KMH) {
          h.hit = true; h.hitT = 2.2;
          S.slipT = 1.25;
          S.slipDir = Math.random() < 0.5 ? -1 : 1;
          S.speed *= 0.97;
          S.bump = 6;
          G.Audio.sfx.near();
          G.haptic('light');
          G.emit('float', { text: 'روغن! فرمان سُر می‌خورد', kind: 'amber' });
        }
        continue;
      }

      if (type === 'barrier') {
        if (Math.abs(h.z - S.z) < 400 && Math.abs(h.x - S.x) < 245) {
          h.hit = true; h.hitT = 0.9;
          S.bump = 14;
          World.impact(0.9);
          World.burst('spark');
          G.Audio.sfx.hit();
          G.haptic('heavy');
          if (perkId === 'crush') {
            S.speed *= 0.74;
            scoreAdd(70);
            G.emit('float', { text: 'راه‌بند پودر شد! +۷۰', kind: 'amber' });
          } else {
            let dmg = 0.22 * armorFactor;
            let shielded = false;
            if (S.shieldT > 0) { shielded = true; dmg = 0; }
            if (perkId === 'shield') dmg *= 0.6;
            S.damage = Math.min(1, S.damage + dmg);
            S.speed *= shielded ? 0.7 : 0.48;
            if (!shielded) S.slowmo = 0.2;
            S.invuln = Math.max(S.invuln, 0.9);
            S.slipT = 0;
            S.combo = 0; S.mult = 1; S.comboTimer = 0;
            S.wanted = Math.max(0, S.wanted - 15);
            G.emit('crash', { damage: S.damage });
            G.emit('float', { text: shielded ? 'سپر فعال! راه‌بند را رد کردی' : 'برخورد با راه‌بند! −' + Math.round(dmg * 100) + '٪', kind: shielded ? 'cyan' : 'red' });
            if (S.damage >= 1) finish(true);
          }
        }
        continue;
      }

      // cone
      if (Math.abs(h.z - S.z) < 380 && Math.abs(h.x - S.x) < 170) {
        h.hit = true; h.hitT = 0.4;
        S.bump = 8;
        World.impact(0.5);
        G.Audio.sfx.hit();
        if (perkId === 'crush') {
          S.speed *= 0.95;
          scoreAdd(15);
          G.emit('float', { text: 'له شد! +۱۵', kind: 'amber' });
        } else {
          S.speed *= 0.86;
          let hd = 0.045 * armorFactor;
          const shielded = S.shieldT > 0;
          if (shielded) hd = 0;
          if (perkId === 'shield') hd *= 0.6;
          S.damage = Math.min(1, S.damage + hd);
          G.haptic('light');
          G.emit('float', { text: shielded ? 'سپر فعال!' : 'مخزن! −' + Math.round(hd * 100) + '٪', kind: shielded ? 'cyan' : 'red' });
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
        if (pc.ramCool <= 0 && S.jumpT <= 0 && S.invuln <= 0 && gap > -180 && gap < (pc.len / 2 + 300) * 0.86 && dx < (pc.w / 2 + 132) * 0.9) {
          pc.ramCool = 2.6;
          pc.speed = S.speed * 0.9;
          pc.z = Math.min(pc.z, S.z - pc.len * 0.55);
          let dmg = 0.16 * armorFactor;
          let shielded = false;
          if (S.shieldT > 0) { shielded = true; dmg = 0; }
          if (perkId === 'shield') dmg *= 0.6;
          S.damage = Math.min(1, S.damage + dmg);
          S.speed *= shielded ? 0.94 : 0.88;
          S.bump = 14;
          S.slipT = 0;
          S.combo = 0; S.mult = 1; S.comboTimer = 0;
          S.invuln = Math.max(S.invuln, 0.9);
          World.impact(0.9);
          World.burst('spark');
          G.Audio.sfx.hit();
          G.haptic('heavy');
          G.emit('crash', { damage: S.damage });
          G.emit('float', { text: shielded ? 'سپر فعال! ضربهٔ پلیس مهار شد' : 'ضربهٔ پلیس! −' + Math.round(dmg * 100) + '٪', kind: shielded ? 'cyan' : 'red' });
          if (S.damage >= 1) finish(true);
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

  /* ───────────── rival duel ───────────── */
  // clearance ahead of the rival in a lane: forward traffic plus the player's car
  function rivalLaneClearance(d, c, lx) {
    let clear = 12000, spd = 0;
    const myZ = c.z;
    for (const o of S.traffic) {
      if (o === c || o.rival || o.police || o.dir <= 0) continue;
      if (Math.abs(o.x - lx) > 335) continue;
      const dz = o.z - myZ;
      if (dz > 60 && dz < clear) { clear = dz; spd = o.speed; }
    }
    if (Math.abs(S.x - lx) < 355) {
      const rel = (d.rivalDist - S.distance) * 150; // rival ahead (+), player behind
      if (rel < 1500) {
        const cl = Math.max(0, -rel);
        if (cl < clear) { clear = cl; spd = S.speed; }
      }
    }
    return { clear: clear, spd: spd };
  }

  function rivalBump(c, d) {
    const away = S.x <= c.x ? -1 : 1; // push the player away from the rival
    S.x = G.clamp(S.x + away * 46, -World.ROAD_W * 1.22, World.ROAD_W * 1.22);
    S.targetX = G.clamp(S.targetX + away * 190, -World.ROAD_W * 1.22, World.ROAD_W * 1.22);
    S.vx += away * 520;
    c.x = G.clamp(c.x - away * 34, laneFwd[0] - 60, laneFwd[1] + 60);
    d.laneX = c.x >= S.x ? laneFwd[1] : laneFwd[0];
    S.bump = 10;
    World.impact(0.55);
    World.burst('spark');
    if (S.invuln > 0) { d.bumpCool = 0.55; return; }
    let dmg = 0.07 * armorFactor;
    let shielded = false;
    if (S.shieldT > 0) { shielded = true; dmg = 0; }
    if (perkId === 'shield') dmg *= 0.6;
    S.damage = Math.min(1, S.damage + dmg);
    S.speed *= shielded ? 0.96 : 0.9;
    d.bumpCool = 1.6;
    G.Audio.sfx.hit();
    G.haptic('medium');
    G.emit('float', { text: shielded ? 'سپر فعال! برخورد با رقیب' : 'برخورد با رقیب! −' + Math.round(dmg * 100) + '٪', kind: shielded ? 'cyan' : 'red' });
    if (S.damage >= 1) finish(true);
  }

  function updateDuel(dt) {
    const d = S.duel;
    if (!d) return;
    const c = S.duelCar;
    if (d.done || S.mode !== 'play') {
      if (c && S.mode !== 'over') c.z = S.z + G.clamp((d.rivalDist - S.distance) * 150, -3400, 33000);
      return;
    }
    if (d.bumpCool > 0) d.bumpCool = Math.max(0, d.bumpCool - dt);
    // rival pace follows the current car's top speed so every duel stays close
    let want = maxKmh * (0.865 + (d.pace - 0.78) * 0.08);
    const gap = d.rivalDist - S.distance;
    if (gap > 55) want *= 0.95;
    else if (gap > 25) want *= 0.98;
    else if (gap < -45) want *= 1.09;
    else if (gap < -15) want *= 1.04;
    if (d.rivalDist > d.dist - 150) want *= 1.03;
    if (c) {
      // pick the forward lane with the most room ahead; the rival never drives through traffic
      const l0 = laneFwd[0], l1 = laneFwd[1];
      const cl0 = rivalLaneClearance(d, c, l0), cl1 = rivalLaneClearance(d, c, l1);
      const curIs0 = Math.abs(d.laneX - l0) < Math.abs(d.laneX - l1);
      const s0 = Math.min(cl0.clear, 12000) + (curIs0 ? 1800 : 0);
      const s1 = Math.min(cl1.clear, 12000) + (curIs0 ? 0 : 1800);
      d.laneX = s0 >= s1 ? l0 : l1;
      const mine = d.laneX === l0 ? cl0 : cl1;
      // tuck in behind a slower car when both lanes are blocked
      if (mine.clear < 3400 && mine.spd > 0) want = Math.min(want, Math.max(34, mine.spd / KMH + 1));
    }
    d.speed = G.damp(d.speed, want * KMH, 1.25, dt);
    d.rivalDist = Math.min(d.dist, d.rivalDist + (d.speed * dt) / 150);
    d.time += dt;
    d.gap = d.rivalDist - S.distance;
    S.rivalDist = d.rivalDist;
    if (c) {
      const rel = (d.rivalDist - S.distance) * 150;
      c.z = S.z + G.clamp(rel, -3400, 33000);
      c.x = G.damp(c.x, d.laneX, 3.6, dt);
      c.x = G.clamp(c.x, laneFwd[0] - 60, laneFwd[1] + 60);
      c.speed = d.speed;
      // the rival car is solid: a side-swipe shoves both cars apart and hurts a little
      const dx = Math.abs(c.x - S.x);
      const dz = Math.abs(c.z - S.z);
      if (d.bumpCool <= 0 && S.jumpT <= 0 && dx < (c.w / 2 + 132) * 0.88 && dz < (c.len / 2 + 300) * 0.78) {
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
      if (S.overTimer <= 0 && !S.emittedOver) {
        S.emittedOver = true;
        G.emit('showresults', S.result);
      }
      render(dt);
      return;
    }

    if (S.mode === 'play' || S.mode === 'attract') {
      if (S.mode === 'attract') attractAI(dt);
      updatePlayer(sim, S.mode === 'attract');
      updateTraffic(sim);
      updatePickups(sim);
      updateHazards(sim);
      updateSpawn();
      if (S.mode === 'play') {
        updateChase(sim);
        updateScore(sim);
        updateDuel(sim);
      }
      // audio: engine only while actually driving; silent behind the home menu / countdown
      if (S.mode === 'play') G.Audio.update(S.speedNorm, true, S.nitroOn);
      else G.Audio.update(0, false, false);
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
      player: {
        style: playerStyle(),
        color: playerColor(),
        drift: S.drift,
        tilt: S.tilt,
        braking: S.braking,
        nitro: S.nitroOn,
        damage: S.damage,
        jump: S.jumpT > 0 ? Math.sin(Math.PI * (1 - S.jumpT / S.jumpMax)) : 0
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
