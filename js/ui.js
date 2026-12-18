/* ═══════════════════════════════════════════════════════════
   شتاب — ui: screens, garage, missions, hud, results
   ═══════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const G = window.G;
  const Art = G.Art;

  const $ = (id) => document.getElementById(id);
  const el = {};
  let currentScreen = 'home';
  let garageIdx = 0;
  let garageRaf = 0;
  let garageT = 0;
  let pendingRoads = false;

  /* ───────────── helpers ───────────── */
  function showScreen(name) {
    currentScreen = name;
    ['home', 'garage', 'roads'].forEach((s) => {
      const node = $('screen-' + s);
      if (!node) return;
      node.classList.toggle('is-hidden', s !== name);
    });
    $('scrim').classList.toggle('is-hidden', name !== 'home');
    if (name === 'garage') { startGarage(); renderGarage(); }
    else stopGarage();
    if (name === 'roads') renderRoads();
    if (name === 'home') {
      G.Game.attract(G.P.env);
      refreshHome();
      startTips();
      if (G.P.settings.music) G.Audio.startMusic();
    } else {
      stopTips();
    }
  }

  function openOverlay(name) {
    const o = $('overlay-' + name);
    if (o) o.classList.remove('is-hidden');
  }
  function closeOverlay(name) {
    const o = $('overlay-' + name);
    if (o) o.classList.add('is-hidden');
  }
  function closeAllOverlays() {
    ['pause', 'results', 'missions', 'settings', 'onboard', 'rivals'].forEach(closeOverlay);
  }

  function coins(n) {
    return '<i class="dot coin"></i>' + G.fmt(n);
  }

  /* ───────────── inline svg icons (no emoji anywhere) ───────────── */
  const ICON_PATHS = {
    coin: '<circle cx="12" cy="12" r="8"/><path d="M12 8v8M9.5 10.2h5M9.5 13.8h5"/>',
    nitro: '<path d="M13 3 5 13.5h5.5L9 21l8.5-11H12l1-7z"/>',
    road: '<path d="M4 21 8 3M20 21 16 3M12 5v3M12 11v3M12 17v3"/>',
    police: '<path d="M5 17h14v-5l-2-1.5V6.5h-3V9h-4V6.5H7V10l-2 1.5z"/><circle cx="8" cy="17.5" r="1.6"/><circle cx="16" cy="17.5" r="1.6"/><path d="M9.5 5.5h5"/>',
    fire: '<path d="M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2 1-3.2 2-4.2 0 1.4.8 2.2 1.6 2.2.6-2.6-.4-5.4 1.4-8z"/>',
    draft: '<path d="M4 15c3-2 5 2 8 0s5 2 8 0"/><path d="M4 10c3-2 5 2 8 0s5 2 8 0"/><path d="M15 5l3-2-1 3.4"/>',
    car: '<path d="M4 15.5V12l2.2-4.2A1.6 1.6 0 0 1 7.6 7h8.8a1.6 1.6 0 0 1 1.4.8L20 12v3.5"/><path d="M4 12h16"/><circle cx="7.5" cy="16.2" r="1.7"/><circle cx="16.5" cy="16.2" r="1.7"/>',
    trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 5.5H5v1.2A3.3 3.3 0 0 0 8.3 10M16 5.5h3v1.2A3.3 3.3 0 0 1 15.7 10"/><path d="M12 13v4M8.5 20h7M9.5 17h5"/>',
    map: '<path d="M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20z"/><path d="M9 4v13.5M15 6.5V20"/>',
    megaphone: '<path d="M4 10v4h3l7 3V7l-7 3z"/><path d="M7 14l1 4.5h2.5L9.5 14M17.5 9a4 4 0 0 1 0 6"/>',
    hand: '<path d="M8 12V6.2a1.4 1.4 0 0 1 2.8 0V11"/><path d="M10.8 10.6V8.8a1.4 1.4 0 0 1 2.8 0v1.8"/><path d="M13.6 10.8V9.8a1.4 1.4 0 0 1 2.8 0v4.1c0 3.1-2 5.1-5 5.1h-1.1c-2 0-3.2-1-4.2-2.6L4.9 14a1.4 1.4 0 0 1 2.3-1.6l.8 1.1"/>',
    sound: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/>',
    wrench: '<path d="M14.5 6.5a4 4 0 0 0-5 5L4 17l3 3 5.5-5.5a4 4 0 0 0 5-5l-2.6 2.6-2.5-.5-.5-2.5z"/>',
    rain: '<path d="M7 15.5a4 4 0 0 1 .4-8 5.5 5.5 0 0 1 10.4 1.6A3.4 3.4 0 0 1 17.2 16"/><path d="M8.5 18l-.8 2M12.5 18l-.8 2M16.5 18l-.8 2"/>',
    city: '<path d="M4 21V9l5-3v15M9 21V11l6-3v13M15 21V12l5 2v7"/><path d="M6.5 11.5h0M6.5 15h0M11.5 13h0M11.5 16.5h0M17.5 16h0"/>',
    shield: '<path d="M12 3l7 3v5c0 4.4-3 7.4-7 9-4-1.6-7-4.6-7-9V6z"/><path d="M9 12l2 2 4-4"/>',
    oil: '<path d="M12 3c3 4 5 6 5 9a5 5 0 0 1-10 0c0-3 2-5 5-9z"/><path d="M9.5 13.5a2.5 2.5 0 0 0 2.5 2.5"/>',
    ramp: '<path d="M3 19h18L14 7h-4z"/><path d="M9 19l3-6"/>',
    x2: '<path d="M7 8l4 4-4 4M17 8l-4 4 4 4"/>',
    boost: '<path d="M4 16h16M7 16l2.5-4h5L17 16"/><path d="M12 4v4M9 6l3 2 3-2"/>',
    save: '<path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/>'
  };
  function icon(name, size) {
    const s = size || 16;
    return `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[name] || ICON_PATHS.coin}</svg>`;
  }

  function refreshCoins() {
    const c = G.P.coins;
    ['homeCoins', 'garageCoins', 'roadsCoins'].forEach((id) => {
      const n = $(id);
      if (n) n.innerHTML = (id === 'homeCoins' ? '' : '') + G.fmt(c);
    });
    const gc = $('garageCoins');
    if (gc) gc.innerHTML = '<i class="dot coin"></i><span>' + G.fmt(c) + '</span>';
    const rc = $('roadsCoins');
    if (rc) rc.innerHTML = '<i class="dot coin"></i><span>' + G.fmt(c) + '</span>';
    const hc = $('homeCoins');
    if (hc) hc.textContent = G.fmt(c);
  }

  /* ───────────── home ───────────── */
  function refreshHome() {
    const p = G.P;
    refreshCoins();
    const best = $('homeBest');
    if (best) best.textContent = G.fmt(p.best || 0);
    const car = Art.carById(p.car);
    const nameEl = $('homeCarName');
    if (nameEl) nameEl.textContent = car.name;
    const meta = $('homeCarMeta');
    if (meta) meta.textContent = car.tag + ' · ' + Art.envById(p.env).name;
    const badge = $('dailyBadge');
    if (badge) badge.classList.toggle('is-hidden', !G.Daily.isAvailable());
    const mb = $('missionBadge');
    if (mb) mb.classList.toggle('is-hidden', G.Missions.pendingCount() === 0);
    const rb = $('rivalsBadge');
    if (rb) rb.classList.toggle('is-hidden', G.Progress.pendingRivals() === 0);
    // driver level / xp bar
    const info = G.Progress.info(p.xp || 0);
    const lvName = $('homeLevel'); if (lvName) lvName.textContent = G.fmt(info.level);
    const lvTitle = $('homeLevelTitle'); if (lvTitle) lvTitle.textContent = info.title;
    const xpText = $('homeXpText');
    if (xpText) xpText.textContent = G.fmt(info.xp) + ' از ' + G.fmt(info.next) + ' تجربه';
    const fill = $('homeXpFill');
    if (fill) fill.style.width = Math.round(info.pct * 100) + '%';
  }

  /* ───────────── garage ───────────── */
  function ownedList() {
    return Art.CARS;
  }

  function renderGarage() {
    const p = G.P;
    const cars = ownedList();
    if (garageIdx >= cars.length) garageIdx = 0;
    const car = cars[garageIdx];
    const owned = !!p.cars[car.id];
    const rec = p.cars[car.id];
    const color = rec ? rec.color : car.colors[0];

    $('garageCarName').textContent = car.name;
    $('garageCarDesc').textContent = car.desc;
    const triesEl = $('garageTries');
    if (triesEl) triesEl.textContent = G.fmt(p.runs || 0);

    // dots
    const dots = $('carDots');
    dots.innerHTML = '';
    cars.forEach((c, i) => {
      const d = document.createElement('i');
      d.className = (i === garageIdx ? 'on' : '') + (p.cars[c.id] ? '' : ' locked');
      d.addEventListener('click', () => { garageIdx = i; renderGarage(); G.Audio.sfx.click(); });
      dots.appendChild(d);
    });

    // perk line under the car name
    const perkEl = $('garagePerk');
    if (perkEl) {
      perkEl.innerHTML = car.perk
        ? `<b>ویژگی: ${car.perk.name}</b><span>${car.perk.desc}</span>`
        : '';
    }

    // stats: real speed (km/h) and 0-100 ratings for the other three
    const up = rec ? rec.up : { engine: 0, handling: 0, nitro: 0, armor: 0 };
    const vEngine = G.clamp(car.stats.speed + up.engine * 0.055, 0, 1.25);
    const vHandling = G.clamp(car.stats.handling + up.handling * 0.06, 0, 1.25);
    const vArmor = G.clamp(car.stats.armor + up.armor * 0.07, 0, 1.25);
    const vNitro = G.clamp(car.stats.nitro + up.nitro * 0.07, 0, 1.25);
    const topKmh = Math.round(car.topKmh + up.engine * car.engineStep);
    const rating = (v) => Math.round(Math.min(1, v / 1.2) * 100);
    const st = [
      ['سرعت', topKmh, 'km/h', vEngine / 1.2],
      ['فرمان', rating(vHandling), '', vHandling / 1.2],
      ['بدنه', rating(vArmor), '', vArmor / 1.2],
      ['نیترو', rating(vNitro), '', vNitro / 1.2]
    ];
    $('carStats').innerHTML = st.map(([n, val, unit, ratio]) => {
      const pct = Math.max(4, Math.min(100, ratio * 100));
      return `<div class="stat"><div class="stat-head"><span>${n}</span><b>${G.fmt(val)}${unit ? ' <small>' + unit + '</small>' : ''}</b></div><div class="stat-bar"><i style="width:${pct}%"></i></div></div>`;
    }).join('');

    // colors
    const colorsEl = $('carColors');
    colorsEl.innerHTML = '';
    car.colors.forEach((c) => {
      const b = document.createElement('button');
      b.className = 'swatch' + (color === c ? ' on' : '');
      b.style.background = `linear-gradient(150deg, ${G.shade(c, 0.35)}, ${c} 55%, ${G.shade(c, -0.35)})`;
      b.addEventListener('click', () => {
        if (!p.cars[car.id]) { G.toast('اول ماشین رو بخر'); return; }
        p.cars[car.id].color = c;
        G.Store.save();
        G.Audio.sfx.click();
        renderGarage();
        if (car.id === p.car) G.Game.attract(p.env);
      });
      colorsEl.appendChild(b);
    });

    // upgrades: every level shows what it changes on the real stat
    const upgEl = $('carUpgrades');
    upgEl.innerHTML = '';
    const upDefs = [
      ['engine', 'موتور', 'قدرت و سرعت نهایی'],
      ['handling', 'فرمان', 'چابکی در پیچ‌ها'],
      ['armor', 'بدنه', 'تحمل ضربه‌ها'],
      ['nitro', 'نیترو', 'قدرت و دوام نیترو']
    ];
    upDefs.forEach(([key, label, hint]) => {
      const lvl = up[key] || 0;
      const maxed = lvl >= 5;
      const cost = upgradeCost(car, lvl);
      const b = document.createElement('button');
      b.className = 'upg' + (maxed ? ' maxed' : '');
      let delta = '';
      if (key === 'engine') delta = maxed ? '' : '+' + car.engineStep + ' km/h';
      else {
        const cur = { handling: vHandling, armor: vArmor, nitro: vNitro }[key];
        const add = { handling: 0.06, armor: 0.07, nitro: 0.07 }[key];
        delta = maxed ? '' : '+' + Math.max(1, rating(Math.min(1.25, cur + add)) - rating(cur)) + ' ' + label;
      }
      b.title = hint;
      b.innerHTML =
        `<b>${label}</b>` +
        `<div class="pips">${[0, 1, 2, 3, 4].map((i) => `<i class="${i < lvl ? 'on' : ''}"></i>`).join('')}</div>` +
        `<span class="upg-cost">${maxed ? 'حداکثر' : `<i class="dot coin"></i>${G.fmt(cost)}`}</span>` +
        `<span class="upg-delta">${delta || hint}</span>`;
      b.addEventListener('click', () => buyUpgrade(car, key, lvl, cost));
      upgEl.appendChild(b);
    });

    // buy / select
    const btn = $('btnBuyCar');
    btn.className = 'btn-wide';
    if (!owned) {
      btn.classList.add('btn-buy');
      btn.textContent = 'خرید — ' + G.fmt(car.price) + ' سکه';
      btn.disabled = false;
    } else if (p.car === car.id) {
      btn.classList.add('btn-owned');
      btn.textContent = 'انتخاب‌شده';
      btn.disabled = false;
    } else {
      btn.classList.add('btn-buy');
      btn.textContent = 'انتخاب این ماشین';
      btn.disabled = false;
    }
    btn.onclick = () => {
      if (!owned) {
        if (G.P.coins < car.price) { G.toast('سکه کافی نداری — کمی رانندگی کن'); G.Audio.sfx.fail(); return; }
        G.P.coins -= car.price;
        G.P.cars[car.id] = { color: car.colors[0], up: { engine: 0, handling: 0, nitro: 0, armor: 0 } };
        G.P.car = car.id;
        G.Store.save(true);
        G.Audio.sfx.unlock();
        G.toast(car.name + ' خریداری شد!');
        G.haptic('medium');
        renderGarage();
        refreshCoins();
      } else if (G.P.car !== car.id) {
        G.P.car = car.id;
        G.Store.save(true);
        G.Audio.sfx.click();
        renderGarage();
        G.Game.attract(G.P.env);
      }
    };
    const startBtn = $('btnGarageStart');
    if (startBtn) startBtn.classList.toggle('is-locked', !owned);
  }

  function startFromGarage() {
    const p = G.P;
    const car = ownedList()[garageIdx];
    if (!car) return;
    if (!p.cars[car.id]) { G.toast('اول ماشین رو بخر'); G.Audio.sfx.fail(); return; }
    p.car = car.id;
    G.Store.save(true);
    G.Audio.sfx.click();
    if (!p.seenTutorial) {
      pendingRoads = false;
      showScreen('home');
      fillOnboard(false);
      openOverlay('onboard');
    } else {
      beginRun(p.env);
    }
  }

  function upgradeCost(car, lvl) {
    const tier = 1 + car.price / 9000;
    return Math.round([450, 900, 1600, 2600, 4200][lvl] * tier);
  }

  function buyUpgrade(car, key, lvl, cost) {
    const p = G.P;
    const rec = p.cars[car.id];
    if (!rec) { G.toast('اول ماشین رو بخر'); return; }
    if (lvl >= 5) return;
    if (p.coins < cost) { G.toast('سکه کافی نداری'); G.Audio.sfx.fail(); return; }
    p.coins -= cost;
    rec.up[key] = lvl + 1;
    G.Store.save(true);
    G.Audio.sfx.unlock();
    G.haptic('light');
    renderGarage();
    refreshCoins();
    G.Game.refreshStats();
  }

  function startGarage() {
    const cv = $('garageStage');
    if (!cv || garageRaf) return;
    const loop = () => {
      garageRaf = requestAnimationFrame(loop);
      garageT += 0.016;
      drawGarage(cv);
    };
    garageRaf = requestAnimationFrame(loop);
  }
  function stopGarage() {
    if (garageRaf) cancelAnimationFrame(garageRaf);
    garageRaf = 0;
  }

  function drawGarage(cv) {
    const p = G.P;
    const car = ownedList()[garageIdx];
    const rec = p.cars[car.id];
    const color = rec ? rec.color : car.colors[0];
    if (G.Garage3D && G.Garage3D.draw(cv, car.style, color, garageT)) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = cv.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    if (cv.width !== w * dpr || cv.height !== h * dpr) {
      cv.width = w * dpr;
      cv.height = h * dpr;
    }
    const c = cv.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, w, h);

    const cx = w / 2, base = h * 0.78;
    // glow
    const g = c.createRadialGradient(cx, base - h * 0.16, 0, cx, base - h * 0.16, w * 0.42);
    g.addColorStop(0, 'rgba(255,176,32,.22)');
    g.addColorStop(1, 'rgba(255,176,32,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);

    // platform
    c.fillStyle = 'rgba(255,255,255,.045)';
    c.beginPath();
    c.ellipse(cx, base, w * 0.3, h * 0.07, 0, 0, 7);
    c.fill();
    c.strokeStyle = 'rgba(255,176,32,.32)';
    c.lineWidth = 1.5;
    c.beginPath();
    c.ellipse(cx, base, w * 0.3, h * 0.07, 0, 0, 7);
    c.stroke();

    const float = Math.sin(garageT * 1.6) * h * 0.012;
    const fallbackStyle = ({ paykan: 'boxy', pride: 'sedan', pe206: 'hatch', samand: 'sedan', patrol: 'suv', sport: 'sport' })[car.style] || car.style;
    const spr = Art.vehicleCanvas(fallbackStyle, color, 'rear', true);
    const ch = h * 0.56;
    const cw = ch * 1.15;
    const cy = base - ch * 0.9 + float;

    // reflection
    c.save();
    c.globalAlpha = 0.16;
    c.translate(cx, base + 2);
    c.scale(1, -0.42);
    c.drawImage(spr, -cw / 2, -ch * 0.93, cw, ch);
    c.restore();
    const fade = c.createLinearGradient(0, base, 0, base + h * 0.22);
    fade.addColorStop(0, 'rgba(5,7,13,.1)');
    fade.addColorStop(1, 'rgba(5,7,13,.95)');
    c.fillStyle = fade;
    c.fillRect(0, base, w, h * 0.24);

    c.drawImage(spr, cx - cw / 2, cy - ch * 0.93, cw, ch);

    // shine sweep
    const sx = ((garageT * 0.16) % 1) * (w * 1.6) - w * 0.3;
    c.save();
    c.globalAlpha = 0.06;
    c.translate(sx, 0);
    c.rotate(-0.28);
    const sg = c.createLinearGradient(-40, 0, 40, 0);
    sg.addColorStop(0, 'rgba(255,255,255,0)');
    sg.addColorStop(0.5, 'rgba(255,255,255,1)');
    sg.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = sg;
    c.fillRect(-40, -h, 80, h * 2);
    c.restore();

    if (!rec) {
      c.fillStyle = 'rgba(5,7,13,.55)';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#ffd489';
      c.font = '700 14px Shabnam, sans-serif';
      c.textAlign = 'center';
      c.fillText('قفل است', cx, h * 0.5);
    }
  }

  /* ───────────── roads ───────────── */
  function renderRoads() {
    const list = $('roadsList');
    list.innerHTML = '';
    const p = G.P;
    Object.values(Art.ENVS).forEach((env) => {
      const owned = p.envs.indexOf(env.id) >= 0;
      const active = p.env === env.id;
      const card = document.createElement('button');
      card.className = 'road-card' + (active ? ' on' : '');
      const modeKey = env.trafficMode || 'mixed';
      const modeLbl = ({ oneway: 'یک‌طرفه', mixed: 'دوطرفه', oncoming: 'همه روبه‌رو' })[modeKey] || 'دوطرفه';
      const dens = env.trafficHead
        ? (env.trafficHead >= 9000 ? 'سبک' : env.trafficHead >= 7400 ? 'متوسط' : env.trafficHead >= 6500 ? 'سنگین' : 'خیلی سنگین')
        : (env.id === 'coast' ? 'سبک' : env.id === 'city' ? 'سنگین' : 'متوسط');
      const trafficLbl = modeKey === 'oneway' ? modeLbl + ' · ' + dens : modeLbl;
      const laneLbl = (env.lanes === 6 ? '۶' : '۴') + ' لاین';
      const modeMax = modeKey === 'oncoming' || (modeKey === 'oneway' && dens === 'خیلی سنگین');
      card.innerHTML = `
        <div class="road-art"><canvas width="232" height="224"></canvas></div>
        <div class="road-info">
          <h3>${env.name}</h3>
          <p>${env.desc}</p>
          <div class="road-chips">
            <span class="rchip ${env.diff >= 1.6 ? 'max' : 'hot'}">سختی ${['آسان', 'متوسط', 'سخت', 'خیلی سخت', 'بسیار سخت'][Math.min(4, Math.max(0, Math.round(env.diff * 2.4) - 1))]}</span>
            <span class="rchip">×${env.mult} امتیاز</span>
            <span class="rchip ${modeMax ? 'max' : ''}">${trafficLbl}</span>
            <span class="rchip lane-chip">${laneLbl}</span>
          </div>
        </div>
        <span class="road-play"><svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M5 3l14 9-14 9V3z"/></svg></span>
        ${owned ? '' : `<div class="road-lock"><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg> ${G.fmt(env.price)} سکه</div>`}
      `;
      card.addEventListener('click', () => {
        if (!owned) {
          if (G.P.coins < env.price) { G.toast('سکه کافی نداری'); G.Audio.sfx.fail(); return; }
          G.P.coins -= env.price;
          G.P.envs.push(env.id);
          G.P.env = env.id;
          G.Store.save(true);
          G.Audio.sfx.unlock();
          G.toast(env.name + ' باز شد!');
          G.haptic('medium');
        } else {
          G.P.env = env.id;
          G.Store.save();
          G.Audio.sfx.click();
        }
        renderRoads();
        refreshCoins();
        G.Game.attract(G.P.env);
      });
      list.appendChild(card);
      drawRoadArt(card.querySelector('canvas'), env);
    });
  }

  function drawRoadArt(cv, env) {
    const c = cv.getContext('2d');
    const w = cv.width, h = cv.height;
    const g = c.createLinearGradient(0, 0, 0, h);
    env.sky.forEach((col, i) => g.addColorStop(i / (env.sky.length - 1), col));
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    // sun
    const sx = w * 0.68, sy = h * 0.44;
    const rg = c.createRadialGradient(sx, sy, 0, sx, sy, w * 0.3);
    rg.addColorStop(0, env.sunGlow);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = rg;
    c.fillRect(0, 0, w, h);
    c.fillStyle = env.sun;
    c.beginPath(); c.arc(sx, sy, w * 0.08, 0, 7); c.fill();
    // hills
    c.fillStyle = env.far;
    c.beginPath();
    c.moveTo(0, h * 0.62);
    for (let x = 0; x <= w; x += w / 6) c.lineTo(x, h * (0.5 + Math.sin(x * 0.02) * 0.06));
    c.lineTo(w, h * 0.62); c.closePath(); c.fill();
    // road
    c.fillStyle = env.road[0];
    c.beginPath();
    c.moveTo(w * 0.5 - w * 0.05, h * 0.6);
    c.lineTo(w * 0.5 + w * 0.05, h * 0.6);
    c.lineTo(w * 0.92, h);
    c.lineTo(w * 0.08, h);
    c.closePath(); c.fill();
    // dashed lanes shrink as the road gains lanes: 4-lane vs 6-lane one-way roads
    const lanes = env.lanes === 6 ? 6 : 4;
    c.fillStyle = env.lane;
    for (let i = 1; i < lanes; i++) {
      const u = i / lanes; // 0..1 across the road at the horizon (w * 0.05 half-width)
      const topX = w * 0.5 + (u - 0.5) * w * 0.1;
      const botX = w * 0.5 + (u - 0.5) * w * 0.84;
      for (let s = 0; s < 3; s++) {
        const y0 = h * (0.66 + s * 0.12), y1 = y0 + h * 0.055;
        const t0 = (y0 - h * 0.6) / (h * 0.4), t1 = (y1 - h * 0.6) / (h * 0.4);
        c.beginPath();
        c.moveTo(topX + (botX - topX) * t0, y0);
        c.lineTo(topX + (botX - topX) * t1, y1);
        c.lineWidth = 1.2 + s * 1.3;
        c.strokeStyle = env.lane;
        c.globalAlpha = 0.85;
        c.stroke();
      }
    }
    c.globalAlpha = 1;
    // ground
    c.fillStyle = env.ground[1];
    c.fillRect(0, h * 0.61, w * 0.08, h * 0.4);
    c.fillRect(w * 0.92, h * 0.61, w * 0.08, h * 0.4);
    c.fillStyle = 'rgba(0,0,0,.18)';
    c.fillRect(0, 0, w, h);
  }

  /* ───────────── missions ───────────── */
  function renderMissions() {
    const list = G.Missions.ensure();
    const wrap = $('missionsList');
    wrap.innerHTML = '';
    list.forEach((m) => {
      const pct = Math.min(100, (m.progress / m.target) * 100);
      const div = document.createElement('div');
      div.className = 'mission' + (m.done ? ' done' : '');
      div.innerHTML = `
        <div class="mission-top">
          <span class="mission-title">${m.title}</span>
          <span class="mission-reward"><i class="dot coin"></i> ${G.fmt(m.reward)}</span>
        </div>
        <div class="mission-bar"><i style="width:${pct}%"></i></div>
        <div class="mission-meta"><span>${G.fmt(m.progress)}</span><span>${m.done ? (m.claimed ? 'دریافت شد' : 'کامل شد!') : ''}</span></div>
      `;
      if (m.done && !m.claimed) {
        const b = document.createElement('button');
        b.className = 'streak-claim';
        b.textContent = 'دریافت جایزه';
        b.style.marginTop = '2px';
        b.addEventListener('click', () => {
          if (G.Missions.claim(m)) {
            G.Audio.sfx.mission();
            G.toast('+' + G.fmt(m.reward) + ' سکه');
            renderMissions();
            refreshCoins();
            refreshHome();
          }
        });
        div.appendChild(b);
      }
      wrap.appendChild(div);
    });

    const s = $('streakBox');
    const avail = G.Daily.isAvailable();
    s.innerHTML = `<div>روزهای پیاپی<br><b>${G.P.streak.count || 0} روز</b></div>
      <button class="streak-claim" ${avail ? '' : 'disabled'}>${avail ? 'دریافت ' + G.fmt(G.Daily.reward()) + ' سکه' : 'امروز دریافت شد'}</button>`;
    const btn = s.querySelector('button');
    if (btn && avail) btn.addEventListener('click', () => {
      const r = G.Daily.claim();
      if (r) {
        G.Audio.sfx.mission();
        G.toast('+' + G.fmt(r) + ' سکه بابت حضور روزانه');
        G.haptic('medium');
        renderMissions();
        refreshCoins();
        refreshHome();
      }
    });
    const sub = $('missionsSub');
    if (sub) sub.textContent = 'هر روز سه مأموریت تازه — ' + G.todayKey();
  }

  /* ───────────── settings ───────────── */
  function renderSettings() {
    const p = G.P.settings;
    const wrap = $('settingsList');
    const rows = [];
    const toggle = (key, label, note) => {
      rows.push(`<div class="set-row"><div>${label}${note ? `<span class="set-note">${note}</span>` : ''}</div><div class="switch ${p[key] ? 'on' : ''}" data-key="${key}"></div></div>`);
    };
    toggle('sfx', 'صداها', 'موتور، برخورد و سکه');
    toggle('music', 'موسیقی', 'آهنگ پس‌زمینه');
    toggle('haptics', 'لرزش', 'بازخورد لمسی');
    toggle('shake', 'لرزش دوربین', 'حس شدت تصادف');
    toggle('tilt', 'فرمان با شیب گوشی', 'گوشی را کج کن');

    rows.push(`<div class="set-row"><div>کیفیت گرافیک<span class="set-note">خودکار برای گوشی‌های ضعیف تنظیم می‌شود</span></div>
      <div class="seg" id="qualitySeg">
        ${[['auto', 'خودکار'], ['low', 'کم'], ['mid', 'متوسط'], ['high', 'زیاد']].map(([v, t]) => `<button data-q="${v}" class="${G.P.settings.quality === v ? 'on' : ''}">${t}</button>`).join('')}
      </div></div>`);

    wrap.innerHTML = rows.join('');
    wrap.querySelectorAll('.switch').forEach((sw) => {
      sw.addEventListener('click', () => {
        const key = sw.dataset.key;
        G.P.settings[key] = !G.P.settings[key];
        sw.classList.toggle('on', G.P.settings[key]);
        G.Store.save();
        G.Audio.sfx.click();
        if (key === 'sfx' && !G.P.settings.sfx) G.Audio.silence();
        if (key === 'music') {
          if (G.P.settings.music) G.Audio.startMusic();
          else G.Audio.stopMusic();
        }
      });
    });
    const seg = wrap.querySelector('#qualitySeg');
    if (seg) {
      seg.querySelectorAll('button').forEach((b) => {
        b.addEventListener('click', () => {
          G.P.settings.quality = b.dataset.q;
          G.Store.save();
          G.Audio.sfx.click();
          seg.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
          applyQuality();
        });
      });
    }
  }

  function applyQuality() {
    const q = G.P.settings.quality;
    if (q === 'auto') { G.World.setScale(1); G.World.setQuality('high'); return; }
    if (q === 'low') { G.World.setScale(0.62); G.World.setQuality('low'); }
    else if (q === 'mid') { G.World.setScale(0.82); G.World.setQuality('mid'); }
    else { G.World.setScale(1); G.World.setQuality('high'); }
  }

  /* ───────────── tips (راهنمای کوتاه صفحهٔ اصلی) ───────────── */
  const TIPS = [
    { icon: 'coin', text: 'سکه‌ها را وسط جاده جمع کن؛ با پیکاپ ۲ برابر هر سکه دو تا حساب می‌شود.' },
    { icon: 'x2', text: 'کارت صورتی ۲ برابر، ده ثانیه هم امتیاز و هم سکه را دو برابر می‌کند؛ برای زنجیره‌های بزرگ نگهش دار.' },
    { icon: 'shield', text: 'حالت روح بلور آبی ده ثانیه بدنت را نیمه‌شفاف می‌کند: از ماشین‌ها، موانع و پلیس بی‌آسیب و بی‌افت سرعت رد می‌شوی. بعد از هر تصادف واقعی هم ۲ ثانیه حالت روح می‌گیری؛ شمارنده‌اش نبض می‌زند.' },
    { icon: 'boost', text: 'نوار شتاب روی جاده یک‌باره سرعت و نیترو می‌دهد؛ قبل از خط سکه‌ها از رویش رد شو.' },
    { icon: 'nitro', text: 'نیترو را نگه دار تا سرعتت بترکد؛ هر ارتقای نیترو هم قدرتش را بیشتر می‌کند هم دیرتر خالی می‌شود.' },
    { icon: 'road', text: 'در جاده‌های دوطرفه و اتوبان، لاین مخالف پرخطرتر است؛ در جاده‌های یک‌طرفهٔ ساحلی و شهری همهٔ لاین‌ها هم‌جهت‌اند و فقط تراکم فرق دارد.' },
    { icon: 'draft', text: 'پشت ماشین جلویی بچسب (کوران) تا نیترو سریع‌تر پر شود و کمی سریع‌تر بروی.' },
    { icon: 'fire', text: 'سبقت و رد شدن نزدیک زنجیره را چند برابر می‌کند؛ هر ده زنجیره پنج سکه جایزه دارد.' },
    { icon: 'ramp', text: 'از رمپ زرد با سرعت بالا بپر؛ پرش حالا بلندتر و طولانی‌تر است و در هوا از روی ترافیک و موانع رد می‌شوی.' },
    { icon: 'road', text: 'جاده‌ها آرام‌تر شده‌اند: چاله و راه‌بند حذف شده‌اند و فقط چند مخروط کم‌خطر و رمپ زرد می‌بینی؛ با خیال راحت‌تر لاین عوض کن.' },
    { icon: 'police', text: 'اگر زیاد در لاین مخالف بمانی پلیس دنبالت می‌افتد؛ هجده ثانیه دوام بیار یا با نیترو فاصله بگیر.' },
    { icon: 'car', text: 'هر ماشین یک ویژگی و صدای موتور خودش را دارد: ورق فولادی پیکان، آهن‌ربای سکهٔ پراید، فرمان تیز ۲۰۶، بدنهٔ مطمئن سمند، له‌کردن موانع با پاترول و نیتروی ویژهٔ شتاب.' },
    { icon: 'trophy', text: 'رقیب‌ها حالا هوشمندانه رانندگی می‌کنند: لاین خلوت را می‌بینند، از رمپ می‌پرند، نیترو می‌زنند و ممکن است با ترافیک یا مخروط‌ها تصادف کنند. برای رد کردن پاترول سرخ و شهاب اول ماشین و ارتقاهایت را قوی کن.' },
    { icon: 'map', text: 'درهٔ شفق با شفق قطبی و شکوفه‌ها و بزرگراه نئون شش‌لاینه دو جادهٔ تازه‌اند؛ شش لاین یعنی جای مانور بیشتر ولی ترافیک سنگین‌تر.' },
    { icon: 'trophy', text: 'هر روز سه مأموریت تازه و جایزهٔ حضور روزانه در انتظار توست.' },
    { icon: 'map', text: 'جاده‌ها را باز کن؛ هر جاده شکل پیچ‌ها، ترافیک و ضریب امتیاز خودش را دارد.' },
    { icon: 'megaphone', text: 'نکته‌ها و کدهای جایزه را در کانال ایتای ما دنبال کن؛ دکمهٔ «کانال ما» همیشه در دسترس است.' },
    { icon: 'hand', text: 'برای فرمان دقیق‌تر، انگشت را کوتاه و نرم بکش یا فقط چپ و راست صفحه را بزن تا ماشین به لاین کناری بپرد.' },
    { icon: 'sound', text: 'صدا، موسیقی، لرزش و کیفیت گرافیک را از تنظیمات یا منوی توقف تنظیم کن.' },
    { icon: 'wrench', text: 'جعبهٔ تعمیر با نشان سبز سلامت ماشین را بالا می‌برد؛ اگر سلامتت پایین است، اول سراغش برو.' },
    { icon: 'rain', text: 'در جنگل بارانی و گردنهٔ برفی جاده خیس است؛ برای پیچ‌های تند زودتر فرمان بده.' },
    { icon: 'city', text: 'شهر شبانه و اتوبان شبانه ترافیک سنگین و امتیاز بیشتری دارند؛ برای شروع، جادهٔ ساحلی آرام‌تر است.' },
    { icon: 'trophy', text: 'در بخش رقیب‌ها با راننده‌های جاده دوئل کن؛ رقیب هم مثل تو از رمپ می‌پرد و ممکن است تصادف کند، پس حواسش به ترافیک باشد و کنارش نچسب.' },
    { icon: 'save', text: 'رکورد، سطح، ماشین‌ها و پیشرفتت روی همین گوشی ذخیره می‌شود.' }
  ];
  let tipIdx = 0, tipAutoTimer = 0, tipRotateTimer = 0, resultTipIdx = 0;

  function renderTip(el, i) {
    const t = TIPS[((i % TIPS.length) + TIPS.length) % TIPS.length];
    const ic = $('tipsIcon');
    if (ic) ic.innerHTML = icon(t.icon, 16);
    $('tipsText').textContent = t.text;
    $('tipsCounter').textContent = G.fmt(i % TIPS.length + 1) + '/' + G.fmt(TIPS.length);
  }
  function stepTip(d) {
    tipIdx = (tipIdx + d + TIPS.length) % TIPS.length;
    renderTip(null, tipIdx);
    resetTipAuto();
  }
  function randomStepTip() {
    if (TIPS.length < 2) return;
    tipIdx = (tipIdx + 1 + Math.floor(Math.random() * (TIPS.length - 1))) % TIPS.length;
    renderTip(null, tipIdx);
    resetTipAuto();
  }
  function resetTipAuto() {
    clearInterval(tipRotateTimer);
    tipRotateTimer = 0;
    if (currentScreen !== 'home' || G.Game.mode !== 'attract') return;
    tipRotateTimer = setInterval(() => {
      const home = $('screen-home');
      if (!home || home.classList.contains('is-hidden')) return;
      stepTip(1);
    }, 6500);
  }
  function startTips() {
    clearTimeout(tipAutoTimer);
    tipAutoTimer = 0;
    renderTip(null, tipIdx);
    resetTipAuto();
  }
  function stopTips() {
    clearTimeout(tipAutoTimer);
    clearInterval(tipRotateTimer);
    tipAutoTimer = 0;
    tipRotateTimer = 0;
  }
  function resultTipHtml(t) {
    return `<b>${icon(t.icon, 15)} نکته:</b><span>${t.text}</span>`;
  }
  function renderResultTip() {
    const box = $('resultTip');
    if (!box) return;
    resultTipIdx = Math.floor(Math.random() * TIPS.length);
    box.innerHTML = resultTipHtml(TIPS[resultTipIdx]);
  }
  function nextResultTip() {
    if (!TIPS.length) return;
    resultTipIdx = (resultTipIdx + 1 + Math.floor(Math.random() * (TIPS.length - 1))) % TIPS.length;
    const box = $('resultTip');
    if (box) box.innerHTML = resultTipHtml(TIPS[resultTipIdx]);
  }

  /* ───────────── HUD ───────────── */
  const hud = { score: -1, coins: -1, dist: -1, kmh: -1, dmg: -1, nitro: -1, combo: '', cd: '', chaseOn: false, chaseSec: -1, chasePct: -1, shieldSec: -1, shieldUrgent: false, dblSec: -1 };

  function resetHudCaches() {
    hud.score = -1; hud.coins = -1; hud.dist = -1; hud.kmh = -1; hud.dmg = -1; hud.nitro = -1;
    hud.combo = ''; hud.cd = '';
    hud.chaseOn = false; hud.chaseSec = -1; hud.chasePct = -1;
    hud.shieldSec = -1; hud.shieldUrgent = false; hud.dblSec = -1;
    const scR = $('shieldChip'); if (scR) scR.classList.remove('urgent');
  }

  function updateHUD(S) {
    if (S.mode === 'attract') return;
    const score = Math.floor(S.score);
    if (score !== hud.score) {
      hud.score = score;
      el.score.textContent = G.fmt(score);
    }
    if (S.coins !== hud.coins) {
      hud.coins = S.coins;
      el.hudCoins.textContent = G.fmt(S.coins);
    }
    const dist = Math.floor(S.distance);
    if (dist !== hud.dist) {
      hud.dist = dist;
      el.hudDist.textContent = G.fmt(dist);
    }
    const kmh = Math.round(S.kmh);
    if (kmh !== hud.kmh) {
      hud.kmh = kmh;
      el.speedNum.textContent = kmh;
      const ratio = G.clamp(kmh / 300, 0, 1);
      el.speedArc.style.strokeDashoffset = String(157 * (1 - ratio));
      el.speedArc.style.stroke = kmh > 210 ? '#ff6a3d' : kmh > 160 ? '#ffb020' : '#8bf06b';
    }
    const dmg = Math.round((1 - S.damage) * 100);
    if (dmg !== hud.dmg) {
      hud.dmg = dmg;
      el.armorFill.style.width = dmg + '%';
      el.armorFill.className = 'armor-fill' + (dmg < 30 ? ' danger' : dmg < 60 ? ' warn' : '');
      el.armorLabel.textContent = dmg < 30 ? 'خطر! ' + dmg + '٪' : 'سلامت ' + dmg + '٪';
      const vg = $('damageVignette');
      if (vg) vg.classList.toggle('on', dmg < 28);
    }
    const nv = Math.round(S.nitro * 100) / 100;
    if (nv !== hud.nitro) {
      hud.nitro = nv;
      el.nitroFill.style.transform = `scaleY(${nv})`;
      el.nitroBtn.classList.toggle('empty', nv < 0.05);
      el.nitroBtn.classList.toggle('ready', nv > 0.99);
    }
    const combo = S.combo > 1 ? '×' + S.mult.toFixed(1) + '  ' + S.combo + ' زنجیره' : '';
    if (combo !== hud.combo) {
      hud.combo = combo;
      el.hudCombo.textContent = combo;
      el.hudCombo.classList.toggle('on', !!combo);
    }
    // slipstream chip
    const dch = $('draftChip');
    if (dch) dch.classList.toggle('is-hidden', !S.draft);

    // police pursuit timer
    const cc = $('chaseChip');
    if (cc) {
      const chasing = S.chase > 0;
      if (chasing !== hud.chaseOn) { hud.chaseOn = chasing; cc.classList.toggle('is-hidden', !chasing); }
      if (chasing) {
        const secs = Math.max(0, Math.ceil(S.chase));
        if (secs !== hud.chaseSec) { hud.chaseSec = secs; $('chaseTime').textContent = G.fmt(secs); }
        const pct = Math.round(G.clamp(S.chase / (S.chaseMax || 18), 0, 1) * 100);
        if (pct !== hud.chasePct) { hud.chasePct = pct; $('chaseFill').style.width = pct + '%'; }
      }
    }

    // حالت روح and double-score chips
    const shOn = S.shieldT > 0, dblOn = S.dblT > 0;
    const pr = $('powerRow');
    if (pr) pr.classList.toggle('is-hidden', !shOn && !dblOn);
    const sc = $('shieldChip');
    if (sc) {
      sc.classList.toggle('is-hidden', !shOn);
      if (shOn) {
        const secs = Math.ceil(S.shieldT);
        if (secs !== hud.shieldSec) { hud.shieldSec = secs; $('shieldTime').textContent = G.fmt(secs); }
        const urgent = secs <= 3;
        if (urgent !== hud.shieldUrgent) { hud.shieldUrgent = urgent; sc.classList.toggle('urgent', urgent); }
      }
    }
    const dc = $('dblChip');
    if (dc) {
      dc.classList.toggle('is-hidden', !dblOn);
      if (dblOn) {
        const secs = Math.ceil(S.dblT);
        if (secs !== hud.dblSec) { hud.dblSec = secs; $('dblTime').textContent = G.fmt(secs); }
      }
    }
    // rival duel bar
    const dh = $('duelHud');
    if (dh) {
      if (S.duel) {
        const d = S.duel;
        const total = Math.max(1, d.dist);
        const mePct = Math.round(G.clamp(S.distance / total, 0, 1) * 1000) / 10;
        const rvPct = Math.round(G.clamp(d.rivalDist / total, 0, 1) * 1000) / 10;
        const gap = Math.round(d.rivalDist - S.distance);
        const gapTxt = d.done
          ? (d.won ? 'بردی!' : 'باختی')
          : (gap > 0 ? 'عقب: ' + G.fmt(gap) + ' متر' : (gap < 0 ? 'جلو: ' + G.fmt(-gap) + ' متر' : 'کنار هم'));
        if (hud.duelName !== d.name) { hud.duelName = d.name; $('duelName').textContent = d.name; }
        if (hud.duelGap !== gapTxt) { hud.duelGap = gapTxt; $('duelGap').textContent = gapTxt; }
        if (hud.duelMe !== mePct) { hud.duelMe = mePct; $('duelMeDot').style.right = mePct + '%'; }
        if (hud.duelRv !== rvPct) { hud.duelRv = rvPct; $('duelRivalDot').style.right = rvPct + '%'; }
        const meTxt = G.fmt(Math.round(S.distance));
        if (hud.duelMeD !== meTxt) { hud.duelMeD = meTxt; $('duelMeDist').textContent = meTxt; }
        const finTxt = G.fmt(d.dist);
        if (hud.duelFin !== finTxt) { hud.duelFin = finTxt; $('duelFinish').textContent = finTxt; }
        if (!hud.duelOn) { hud.duelOn = true; dh.classList.remove('is-hidden'); }
      } else if (hud.duelOn) {
        hud.duelOn = false;
        dh.classList.add('is-hidden');
      }
    }
    // countdown
    let cd = '';
    if (S.mode === 'countdown') cd = S.countdown > 2.1 ? '۳' : S.countdown > 1.1 ? '۲' : '۱';
    if (cd !== hud.cd) {
      hud.cd = cd;
      const box = $('countdown');
      if (cd) {
        box.classList.remove('is-hidden');
        const span = box.querySelector('span');
        span.textContent = cd;
        span.classList.remove('go');
        // restart animation
        span.style.animation = 'none';
        void span.offsetWidth;
        span.style.animation = '';
        G.Audio.sfx.tick();
      } else {
        box.classList.add('is-hidden');
      }
    }
  }

  /* ───────────── results ───────────── */
  function showResults(res) {
    if (!res) return;
    $('resultScore').textContent = G.fmt(res.score);
    $('resultDist').textContent = G.fmt(res.distance);
    $('resultBest').textContent = G.fmt(res.best);
    $('resultCoins').textContent = G.fmt(res.coins);
    $('resultTries').textContent = G.fmt(G.P.runs || 0);
    $('recordTag').classList.toggle('is-hidden', !res.record);

    const ribbon = $('resultRibbon');
    if (res.duel) {
      ribbon.textContent = res.duel.won ? 'بردی!' : 'باختی';
      ribbon.style.color = res.duel.won ? '#8bf06b' : '#ff8a97';
    } else {
      ribbon.textContent = res.crashed ? 'تصادف!' : 'پایان مسیر';
      ribbon.style.color = res.crashed ? '#ff8a97' : '#ffd489';
    }

    // rival duel summary
    const duelEl = $('resultDuel');
    if (duelEl) {
      if (res.duel) {
        const d = res.duel;
        const why = d.won
          ? 'خط پایان را زودتر رد کردی'
          : (d.reason === 'crash' ? 'قبل از خط پایان تصادف کردی' : 'رقیب زودتر به خط پایان رسید');
        duelEl.className = 'result-duel' + (d.won ? ' win' : ' lose');
        duelEl.innerHTML =
          `<b>دوئل با ${d.name}</b><span>${why} · مسافت ${G.fmt(Math.round(res.distance))} از ${G.fmt(d.dist)} متر</span>` +
          (d.won ? `<i>${d.first ? 'اولین برد! جایزهٔ کامل' : 'جایزهٔ تکرار'} +${G.fmt(d.coins)} سکه و +${G.fmt(d.xp)} تجربه</i>` : '');
      } else {
        duelEl.className = 'result-duel is-hidden';
        duelEl.innerHTML = '';
      }
    }

    // xp / level bar
    const info = G.Progress.info(res.xpTotal || G.P.xp || 0);
    const rl = $('resultLevel'); if (rl) rl.textContent = G.fmt(info.level);
    const rlt = $('resultLevelTitle'); if (rlt) rlt.textContent = info.title;
    const rxg = $('resultXpGain'); if (rxg) rxg.textContent = '+' + G.fmt(res.xp || 0) + ' تجربه';
    const rxf = $('resultXpFill'); if (rxf) rxf.style.width = Math.round(info.pct * 100) + '%';
    const rxn = $('resultXpNote');
    if (rxn) {
      rxn.textContent = res.levelUp
        ? 'سطحت بالا رفت: سطح ' + G.fmt(res.level) + ' — جایزه +' + G.fmt(res.levelBonus || 0) + ' سکه'
        : G.fmt(Math.max(0, info.next - info.xp)) + ' تجربه تا سطح ' + G.fmt(info.level + 1);
    }

    // claim completed missions
    const list = G.Missions.ensure().filter((m) => m.done && !m.claimed);
    let bonus = 0;
    const wrap = $('resultMissions');
    wrap.innerHTML = '';
    list.forEach((m) => {
      if (G.Missions.claim(m)) {
        bonus += m.reward;
        const d = document.createElement('div');
        d.className = 'rm-item';
        d.innerHTML = `<span>${m.title}</span><b>+${G.fmt(m.reward)}</b>`;
        wrap.appendChild(d);
      }
    });
    const lvlBonus = res.levelBonus || 0;
    if (bonus > 0 || lvlBonus > 0) {
      $('resultCoins').textContent = G.fmt(res.coins + bonus + lvlBonus);
      if (bonus > 0) G.Audio.sfx.mission();
    }
    refreshCoins();
    refreshHome();
    renderResultTip();
    openOverlay('results');
  }

  /* ───────────── banners & floats ───────────── */
  let bannerTimer = 0, floatTimer = 0;
  function banner(text, kind, ms) {
    const b = $('banner');
    b.querySelector('span').textContent = text;
    b.className = 'banner on' + (kind ? ' ' + kind : '');
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => b.classList.remove('on'), ms || 1800);
  }
  function floatText(text, kind) {
    const f = $('floatText');
    f.textContent = text;
    f.className = 'toast-float on' + (kind ? ' ' + kind : '');
    clearTimeout(floatTimer);
    floatTimer = setTimeout(() => f.classList.remove('on'), 750);
  }

  /* ───────────── rivals (دوئل‌ها) ───────────── */
  function renderRivals() {
    const wrap = $('rivalsList');
    if (!wrap) return;
    const info = G.Progress.info();
    wrap.innerHTML = '';
    Art.RIVALS.forEach((r) => {
      const st = G.Progress.rivalState(r.id);
      const car = Art.carById(r.car);
      const unlocked = info.level >= r.level;
      const card = document.createElement('div');
      card.className = 'rival-card' + (unlocked ? '' : ' locked') + (st.wins ? ' beaten' : '');
      card.innerHTML = `
        <div class="rival-badge" style="--c:${r.color}"><span></span></div>
        <div class="rival-info">
          <div class="rival-name">${r.name} <small>${r.title}</small></div>
          <div class="rival-desc">${r.desc}</div>
          <div class="rival-meta">
            <span>${car.name}</span><span>${G.fmt(r.dist)} متر</span><span>جایزه ${G.fmt(r.reward)} سکه</span>
          </div>
        </div>
        <div class="rival-side">
          ${st.wins ? `<span class="rival-wins">${G.fmt(st.wins)} برد</span>` : ''}
          ${unlocked
            ? `<button class="rival-go" data-rival="${r.id}">دوئل</button>`
            : `<span class="rival-lock">${icon('trophy', 13)} سطح ${G.fmt(r.level)}</span>`}
        </div>`;
      wrap.appendChild(card);
      const go = card.querySelector('.rival-go');
      if (go) go.addEventListener('click', () => {
        G.Audio.sfx.click();
        closeOverlay('rivals');
        beginRun(G.P.env, { duel: r.id });
      });
    });
    const sub = $('rivalsSub');
    if (sub) sub.textContent = 'سطح تو: ' + G.fmt(info.level) + ' — با هر رقیب یک دوئل کوتاه بزن';
    const foot = $('rivalsFoot');
    if (foot) foot.textContent = 'برد اول جایزهٔ کامل دارد؛ برد دوباره هم سکه و تجربه می‌دهد ولی کمتر.';
    const badge = $('rivalsBadge');
    if (badge) badge.classList.toggle('is-hidden', G.Progress.pendingRivals() === 0);
  }

  /* ───────────── run flow ───────────── */
  let startEnv = null;
  let activeDuel = null;

  function beginRun(envId, opts) {
    activeDuel = opts && opts.duel ? opts.duel : null;
    closeAllOverlays();
    stopGarage();
    stopTips();
    currentScreen = 'game';
    $('screen-home').classList.add('is-hidden');
    $('screen-garage').classList.add('is-hidden');
    $('screen-roads').classList.add('is-hidden');
    $('scrim').classList.add('is-hidden');
    $('hint').classList.add('is-hidden', 'hide');
    $('banner').classList.remove('on');
    $('floatText').classList.remove('on');
    el.hud.classList.remove('is-hidden');
    hud.score = hud.coins = hud.dist = hud.kmh = hud.dmg = hud.nitro = -1;
    hud.combo = hud.cd = hud.duelGap = hud.duelName = hud.duelMe = hud.duelRv = hud.duelMeD = hud.duelFin = '';
    G.Game.start(envId || G.P.env, opts || {});
    G.Store.save();
    if (G.P.runs <= 2) {
      setTimeout(() => {
        if (G.Game.mode !== 'play' && G.Game.mode !== 'countdown') return;
        const h = $('hint');
        h.classList.remove('is-hidden', 'hide');
        setTimeout(() => G.Game.hideHint(), 6500);
      }, 3300);
    }
  }

  function goHome() {
    closeAllOverlays();
    stopGarage();
    $('countdown').classList.add('is-hidden');
    el.hud.classList.add('is-hidden');
    $('screen-home').classList.remove('is-hidden');
    $('scrim').classList.remove('is-hidden');
    showScreen('home');
    G.Game.quit();
    refreshHome();
    G.Audio.resume();
    if (G.P.settings.music) G.Audio.startMusic();
  }

  /* ───────────── onboarding / help ───────────── */
  let onboardHelp = false;
  const ONBOARD_INTRO = [
    ['فرمان', 'انگشتت را روی صفحه بکش؛ یا برای عوض‌کردن لاین، چپ و راست صفحه را بزن.'],
    ['نیترو', 'نگهش دار تا سرعت بترکد. پشت ماشین‌های جلو (کوران) سریع‌تر پر می‌شود.'],
    ['سلامت و موانع', 'هر تصادف واقعاً سلامتت را کم می‌کند؛ بعد از هر تصادف واقعی ۲ ثانیه حالت روح می‌گیری تا فرصت فرار داشته باشی. از رمپ بپر و از مخروط‌های کم‌تعداد دوری کن.']
  ];
  const ONBOARD_HELP = [
    ['فرمان', 'انگشتت را روی صفحه بکش تا ماشین نرم فرمان بگیرد، یا چپ و راست صفحه را بزن تا به لاین کناری بپرد.'],
    ['ترمز و نیترو', 'دکمهٔ ترمز سرعت را کم می‌کند. نیترو را نگه دار تا سرعت بالا برود؛ با ارتقای نیترو و کوران پشت ماشین‌های جلو سریع‌تر پر می‌شود.'],
    ['امتیاز و زنجیره', 'سبقت و رد شدن نزدیک امتیاز می‌دهد و زنجیره را چند برابر می‌کند. هر ده زنجیره پنج سکه جایزه دارد و کارت ۲ برابر ده ثانیه امتیاز و سکه را دو برابر می‌کند.'],
    ['موانع جاده', 'چاله و راه‌بند دیگر در جاده نیستند؛ فقط چند مخروط کم‌خطر و رمپ زرد می‌بینی. مخروط کمی سرعت را کم می‌کند و رمپ تو را با پرشی بلند از روی ترافیک و مخروط‌ها می‌پراند. در هوا یا در حالت روح هیچ برخوردی نمی‌گیری.'],
    ['جعبه‌ها', 'سکه، جعبهٔ تعمیر، نیترو، بلور حالت روح ده ثانیه‌ای، کارت ۲ برابر و نوار شتاب روی جاده پیدا می‌شوند؛ با هالهٔ ملایم از دور معلوم‌اند، هیچ‌کدام ضرر ندارند و جاده را شلوغ نمی‌کنند.'],
    ['ماشین‌ها', 'هر ماشین یک ویژگی و صدای موتور مخصوص خودش دارد؛ در گاراژ با سکه ارتقایش بده و رنگش را عوض کن. عددهای سرعت، فرمان، بدنه و نیترو همان چیزی است که در بازی حس می‌کنی.'],
    ['سطح و رقیب‌ها', 'با رانندگی تجربه بگیر و سطحت را بالا ببر. رقیب‌ها با رسیدن به سطح لازم باز می‌شوند و هوشمندانه رانندگی می‌کنند: لاین خلوت را انتخاب می‌کنند، از رمپ می‌پرند، نیترو می‌زنند و ممکن است تصادف کنند. سرعت واقعی‌شان بالاست، پس بدون ماشین و ارتقای مناسب سراغ پاترول سرخ و شهاب نرو.'],
    ['پلیس', 'اگر در لاین مخالف زیاد بمانی پلیس دنبالت می‌افتد. هجده ثانیه دوام بیار؛ نیترو تو را از دستش خارج می‌کند و ضربهٔ پلیس سلامتت را کم می‌کند.'],
    ['مأموریت و جایزه', 'هر روز سه مأموریت تازه و یک جایزهٔ حضور روزانه منتظر توست.']
  ];
  function fillOnboard(help) {
    onboardHelp = !!help;
    $('onboardTitle').textContent = help ? 'راهنمای بازی' : 'قبل از حرکت';
    $('onboardSub').textContent = help ? 'هر چیزی که برای رانندگی و پیشرفت لازم است' : 'سه چیز را بدان تا جاده دستت باشد';
    const items = help ? ONBOARD_HELP : ONBOARD_INTRO;
    $('onboardList').innerHTML = items.map(([t, d]) => `<li><b>${t}</b><span>${d}</span></li>`).join('');
    $('onboardList').classList.toggle('help', !!help);
    $('btnOnboardOk').textContent = help ? 'بستن' : 'فهمیدم، بزن بریم';
  }

  /* ───────────── wiring ───────────── */
  function bind() {
    el.hud = $('hud');
    el.score = $('hudScore');
    el.hudCoins = $('hudCoins');
    el.hudDist = $('hudDist');
    el.speedNum = $('speedNum');
    el.speedArc = $('speedArc');
    el.armorFill = $('armorFill');
    el.armorLabel = $('armorLabel');
    el.nitroFill = $('nitroFill');
    el.nitroBtn = $('btnNitro');
    el.hudCombo = $('hudCombo');

    // home
    $('btnPlay').addEventListener('click', () => {
      G.Audio.init();
      G.Audio.resume();
      G.Audio.sfx.click();
      if (!G.P.seenTutorial) {
        fillOnboard(false);
        openOverlay('onboard');
        pendingRoads = false;
      } else {
        beginRun(G.P.env);
      }
    });
    $('btnOnboardOk').addEventListener('click', () => {
      G.Audio.sfx.click();
      if (onboardHelp) {
        closeOverlay('onboard');
        return;
      }
      G.P.seenTutorial = true;
      G.Store.save();
      closeOverlay('onboard');
      beginRun(G.P.env);
    });
    $('btnHelp').addEventListener('click', () => {
      G.Audio.sfx.click();
      closeOverlay('settings');
      fillOnboard(true);
      openOverlay('onboard');
    });
    $('btnRivals').addEventListener('click', () => {
      G.Audio.sfx.click();
      renderRivals();
      openOverlay('rivals');
    });
    $('btnGarage').addEventListener('click', () => { G.Audio.sfx.click(); showScreen('garage'); });
    $('btnRoads').addEventListener('click', () => { G.Audio.sfx.click(); showScreen('roads'); });
    $('btnMissions').addEventListener('click', () => { G.Audio.sfx.click(); renderMissions(); openOverlay('missions'); });
    $('btnSettings').addEventListener('click', () => { G.Audio.sfx.click(); renderSettings(); openOverlay('settings'); });
    $('btnDaily').addEventListener('click', () => {
      if (G.Daily.isAvailable()) {
        const r = G.Daily.claim();
        G.Audio.sfx.mission();
        G.toast('+' + G.fmt(r) + ' سکه حضور روزانه');
        G.haptic('medium');
        refreshHome();
      } else {
        renderMissions();
        openOverlay('missions');
      }
    });
    $('btnShare').addEventListener('click', share);
    ['btnChannel', 'garageChannel', 'btnChannelResult'].forEach((id) => {
      const b = $(id);
      if (b) b.addEventListener('click', () => { G.Audio.sfx.click(); G.Eitaa.openChannel(); });
    });
    // sponsor links (NiLine)
    document.querySelectorAll('[data-site]').forEach((a) => {
      a.addEventListener('click', (e) => {
        e.preventDefault();
        G.Audio.sfx.click();
        openSite();
      });
    });
    // tips (home)
    $('tipsCard').addEventListener('click', (e) => {
      if (e.target.closest('.tips-btn')) return;
      G.Audio.sfx.click();
      randomStepTip();
    });
    $('tipsNext').addEventListener('click', (e) => { e.stopPropagation(); G.Audio.sfx.click(); randomStepTip(); });
    $('tipsPrev').addEventListener('click', (e) => { e.stopPropagation(); G.Audio.sfx.back(); randomStepTip(); });
    $('resultTip').addEventListener('click', () => { G.Audio.sfx.click(); nextResultTip(); });

    // back buttons
    document.querySelectorAll('[data-back]').forEach((b) => {
      b.addEventListener('click', () => { G.Audio.sfx.back(); showScreen(b.dataset.back); });
    });
    document.querySelectorAll('[data-close]').forEach((b) => {
      b.addEventListener('click', () => { G.Audio.sfx.back(); closeOverlay(b.dataset.close); });
    });
    document.querySelectorAll('.overlay').forEach((o) => {
      o.addEventListener('click', (e) => {
        if (e.target !== o) return;
        if (o.id === 'overlay-pause') return;
        o.classList.add('is-hidden');
      });
    });

    // garage carousel
    $('carPrev').addEventListener('click', () => {
      garageIdx = (garageIdx - 1 + Art.CARS.length) % Art.CARS.length;
      G.Audio.sfx.click();
      renderGarage();
    });
    $('carNext').addEventListener('click', () => {
      garageIdx = (garageIdx + 1) % Art.CARS.length;
      G.Audio.sfx.click();
      renderGarage();
    });
    $('btnGarageStart').addEventListener('click', startFromGarage);
    $('btnGarageSettings').addEventListener('click', () => { G.Audio.sfx.click(); renderSettings(); openOverlay('settings'); });

    // roads start button
    const go = $('btnRoadsGo');
    if (go) go.addEventListener('click', () => { G.Audio.sfx.click(); beginRun(G.P.env); });

    // pause
    $('btnPause').addEventListener('click', () => { G.Game.pause(); });
    $('btnResume').addEventListener('click', () => { G.Audio.sfx.click(); closeOverlay('pause'); G.Game.resume(); });
    $('btnRestartPause').addEventListener('click', () => { G.Audio.sfx.click(); closeOverlay('pause'); G.Game.resume(); beginRun(G.Game.envId, activeDuel ? { duel: activeDuel } : undefined); });
    $('btnQuit').addEventListener('click', () => { G.Audio.sfx.back(); closeOverlay('pause'); goHome(); });

    // results
    $('btnAgain').addEventListener('click', () => { G.Audio.sfx.click(); closeOverlay('results'); beginRun(G.Game.envId, activeDuel ? { duel: activeDuel } : undefined); });
    $('btnToGarage').addEventListener('click', () => { G.Audio.sfx.click(); closeOverlay('results'); G.Game.quit(); el.hud.classList.add('is-hidden'); $('screen-home').classList.remove('is-hidden'); showScreen('garage'); });
    $('btnToHome').addEventListener('click', () => { G.Audio.sfx.back(); closeOverlay('results'); goHome(); });
    $('btnShareResult').addEventListener('click', share);

    // settings reset
    $('btnReset').addEventListener('click', () => {
      if (!confirm('همهٔ پیشرفت، ماشین‌ها و سکه‌ها پاک شود؟')) return;
      G.Store.reset();
      G.Audio.sfx.fail();
      closeOverlay('settings');
      applyQuality();
      refreshHome();
      refreshCoins();
      G.Game.attract(G.P.env);
      G.toast('همه‌چیز از نو');
    });

    // events
    G.on('paused', () => {
      $('pauseScore').textContent = G.fmt(Math.floor(G.Game.score));
      $('pauseDist').textContent = G.fmt(Math.floor(G.Game.distance));
      $('pauseCoins').textContent = G.fmt(G.Game.coins);
      $('pauseSfx').classList.toggle('on', G.P.settings.sfx);
      $('pauseMusic').classList.toggle('on', G.P.settings.music);
      openOverlay('pause');
    });
    G.on('runend', () => {});
    G.on('showresults', (res) => {
      el.hud.classList.add('is-hidden');
      showResults(res);
    });
    G.on('float', (d) => floatText(d.text, d.kind));
    G.on('banner', (d) => banner(d.text, d.kind, d.ms));
    G.on('bump', () => {
      el.score.classList.remove('bump');
      void el.score.offsetWidth;
      el.score.classList.add('bump');
    });
    G.on('crash', () => {
      if (G.P.settings.shake) document.body.animate(
        [{ transform: 'translate(0,0)' }, { transform: 'translate(6px,-4px)' }, { transform: 'translate(-5px,3px)' }, { transform: 'translate(0,0)' }],
        { duration: 220, easing: 'ease-out' }
      );
    });
    G.on('runstart', () => {
      resetHudCaches();
      $('damageVignette').classList.remove('on');
      $('hint').classList.add('is-hidden');
      $('countdown').classList.remove('is-hidden');
      $('floatText').classList.remove('on');
    });

    $('pauseSfx').addEventListener('click', () => {
      G.P.settings.sfx = !G.P.settings.sfx;
      G.Store.save();
      $('pauseSfx').classList.toggle('on', G.P.settings.sfx);
      if (!G.P.settings.sfx) G.Audio.silence();
    });
    $('pauseMusic').addEventListener('click', () => {
      G.P.settings.music = !G.P.settings.music;
      G.Store.save();
      $('pauseMusic').classList.toggle('on', G.P.settings.music);
      if (G.P.settings.music) G.Audio.startMusic(); else G.Audio.stopMusic();
    });
  }

  function copyText(txt) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(() => G.toast('متن دعوت کپی شد؛ بفرست برای دوستات!')).catch(() => G.toast('کانال ما: ' + G.Eitaa.CHANNEL_URL, 3200));
      } else G.toast('کانال ما: ' + G.Eitaa.CHANNEL_URL, 3200);
    } catch (e) { G.toast('کانال ما: ' + G.Eitaa.CHANNEL_URL, 3200); }
  }
  function openSite() {
    const url = 'https://p0nz.ir/Niline';
    // در ایتا با try_browser در مرورگر پیش‌فرض گوشی (مثلاً کروم) باز می‌شود، نه داخل خود پیج
    const ea = window.Eitaa && window.Eitaa.WebApp;
    if (ea && typeof ea.openLink === 'function') {
      try { ea.openLink(url, { try_browser: true }); return; } catch (e) {}
    }
    try {
      const w = window.open(url, '_blank');
      if (w) { try { w.opener = null; } catch (e) {} }
      else location.href = url;
    } catch (e) {
      try { location.href = url; } catch (e2) {}
    }
  }

  function share() {
    const text = `من در «شتاب» ${G.fmt(G.P.best || 0)} امتیاز گرفتم! می‌تونی ببری؟\nنیلاین: https://p0nz.ir/Niline`;
    const url = location.protocol === 'file:' ? G.Eitaa.CHANNEL_URL : location.href;
    const payload = text + '\n' + url;
    try {
      if (navigator.share) {
        navigator.share({ title: 'شتاب — مسابقه بی‌پایان', text, url }).catch((err) => {
          if (err && err.name === 'AbortError') return;
          copyText(payload);
        });
        return;
      }
    } catch (e) {}
    copyText(payload);
  }

  /* ───────────── public ───────────── */
  G.HUD = { update: updateHUD };
  G.UI = {
    bind,
    showScreen,
    refreshHome,
    refreshCoins,
    renderGarage,
    renderRoads,
    renderMissions,
    renderSettings,
    renderRivals,
    applyQuality,
    updateHUD,
    showResults,
    banner,
    floatText,
    beginRun,
    goHome,
    startTips,
    stopTips,
    share,
    tips: TIPS,
    set garageIndex(i) { garageIdx = i; renderGarage(); }
  };
})();
