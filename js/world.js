/* ═══════════════════════════════════════════════════════════
   شتاب — world: REAL 3D engine (WebGL / Three.js r128, local)
   curved & hilly road ribbon, chase camera, 3D traffic,
   scenery, pickups, hazards, weather, particles
   ═══════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const G = window.G;
  const Art = G.Art;
  const THREE = window.THREE;

  const SEG = 1000;
  let ROAD_W = 900; // half-width; 4 lanes = 900, 6 lanes = 1350
  const LANE_W = 450;

  const World = (G.World = {});
  World.ROAD_W = ROAD_W;
  World.SEG = SEG;
  World.LANE_W = LANE_W;
  World.LANES = 4;
  World.curveAt = (i) => Math.sin(i * 0.35) * 2;

  if (!THREE) {
    World.init = () => {};
    World.render = () => {};
    World.resize = () => {};
    World.setEnv = () => {};
    World.setScale = () => {};
    World.setQuality = () => {};
    World.reset = () => {};
    World.impact = () => {};
    World.flashGood = () => {};
    World.burst = () => {};
    World.dimensions = () => ({ W: innerWidth, H: innerHeight, horizonY: innerHeight * 0.4 });
    World.isReady = () => false;
    return;
  }

  /* ───────────── road centerline (world units, ~150u = 1m) ───────────── */
  // Every environment shapes its own road (width/amplitude of bends and hills).
  let roadShape = Object.assign(
    { a: 760, fa: 0.000105, b: 155, fb: 0.000305, ph: 2.0, ha: 190, hfa: 0.000085, hb: 64, hfb: 0.000265, hph: 1.2 },
    (Art.ENVS.coast && Art.ENVS.coast.roadShape) || {}
  );
  function centerX(s) {
    const r = roadShape;
    return r.a * Math.sin(s * r.fa) + r.b * Math.sin(s * r.fb + r.ph);
  }
  function centerSlope(s) {
    const r = roadShape;
    return r.a * r.fa * Math.cos(s * r.fa) + r.b * r.fb * Math.cos(s * r.fb + r.ph);
  }
  function roadH(s) {
    const r = roadShape;
    return 420 + r.ha * Math.sin(s * r.hfa) + r.hb * Math.sin(s * r.hfb + r.hph);
  }
  function roadPoint(s, lat, h) {
    const sl = centerSlope(s);
    const rl = 1 / Math.sqrt(1 + sl * sl);
    return {
      x: centerX(s) + lat * rl,
      y: roadH(s) + (h || 0),
      z: -s + lat * sl * rl
    };
  }
  function roadYaw(s) { return -Math.atan(centerSlope(s)); }

  /* ───────────── state ───────────── */
  let renderer = null, scene = null, camera = null, canvas = null;
  let W = 1, H = 1, dpr = 1, scaleMul = 1, quality = 'high';
  let envId = 'coast', env = Art.envById('coast');
  let drawDist = 84000, roadStep = 1400, roadRows = 74, propDist = 48000;
  let time = 0, shake = 0, flash = 0, flashKind = 'red', snapCam = true;
  let fog = null, hemi = null, dir = null, fill = null;
  let skyGroup = null, skyDome = null, stars = null, sunGroup = null;
  let mountains = null, farFloor = null, auroraGroup = null;
  let roadMesh = null, markMesh = null, groundMesh = null, seaMesh = null;
  let roadGeo = null, markGeo = null, groundGeo = null, seaGeo = null;
  let roadRowsS = [];
  const ROAD_COLS = [
    { u: -1.46, dy: -12, kind: 'ground' },
    { u: -1.14, dy: -4, kind: 'ground' },
    { u: -1.14, dy: 6, kind: 'rumble' },
    { u: -1.0, dy: 6, kind: 'rumble' },
    { u: -1.0, dy: 0, kind: 'road' },
    { u: 0, dy: 0, kind: 'road' },
    { u: 1.0, dy: 0, kind: 'road' },
    { u: 1.0, dy: 6, kind: 'rumble' },
    { u: 1.14, dy: 6, kind: 'rumble' },
    { u: 1.14, dy: -4, kind: 'ground' },
    { u: 1.46, dy: -12, kind: 'ground' }
  ];
  let groundOuter = 900;
  function groundColsNow() {
    const inner = ROAD_W + 600;
    return [
      { lat: -17000, dy: 0, outer: true },
      { lat: -inner, dy: -52, outer: false },
      { lat: inner, dy: -52, outer: false },
      { lat: 17000, dy: 0, outer: true }
    ];
  }
  const SEA_COLS = [
    { lat: 14500, dy: -280 },
    { lat: 40000, dy: -330 },
    { lat: 100000, dy: -380 }
  ];
  let playerRoot = null, playerModel = null, playerKey = '', playerGhost = false, ghostMeshes = [], ghostAura = null;
  let playerPos = new THREE.Vector3();
  let playerDims = { w: 270, len: 600, h: 205 };
  let flames = [], brakeGlows = [];
  let heli = null, heliRotor = null, heliBeam = null, heliSpot = null;
  let carPool = new Map(), activeCars = new Set();
  let pickupPool = { coin: [], repair: [], nitro: [], shield: [], x2: [], boost: [] }, pickupMeshes = new Map();
  let hazardPool = {}, hazardMeshes = new Map();
  let propSlots = new Map(), propFree = new Map(), propCache = new Map();
  let propList = [];
  let particles = [], particleIdx = 0;
  let weather = null, weatherGroup = null;
  let camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), camRoll = 0;
  let stRef = null;
  let flashEl = null;
  const _tmp = new THREE.Vector3();
  const _col = new THREE.Color();
  const _col2 = new THREE.Color();
  let asphaltTex = null, markTex = null, skyTex = null;
  let marksMats = null, roadMat = null, groundMat = null, seaMat = null;

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function mixHex(a, b, t) {
    _col.set(a); _col2.set(b);
    return '#' + _col.lerp(_col2, t).getHexString();
  }
  function hash(a, b) {
    let h = (a | 0) * 374761393 + (b | 0) * 668265263;
    h = (h ^ (h >> 13)) * 1274126177;
    h ^= h >> 16;
    return ((h >>> 0) % 100000) / 100000;
  }

  /* ───────────── screen flash overlay ───────────── */
  function ensureFlashEl() {
    if (flashEl) return;
    flashEl = document.createElement('div');
    flashEl.id = 'worldFlash';
    flashEl.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:40;opacity:0;' +
      'background:radial-gradient(ellipse at 50% 55%, rgba(255,60,80,0) 38%, rgba(255,40,60,.6) 100%);';
    document.body.appendChild(flashEl);
  }

  /* ───────────── textures ───────────── */
  function makeAsphaltTex(lanes) {
    const n = lanes === 6 ? 6 : 4;
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#c9cdd6'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 5200; i++) {
      const v = 150 + Math.floor(Math.random() * 100);
      g.fillStyle = 'rgba(' + v + ',' + v + ',' + (v + 6) + ',' + (0.10 + Math.random() * 0.3) + ')';
      const s = 1 + Math.random() * 2.4;
      g.fillRect(Math.random() * 256, Math.random() * 256, s, s);
    }
    // tire wear bands near lane centres
    const bands = n === 4 ? [64, 192] : [21, 64, 107, 149, 192, 235];
    for (const x of bands) {
      const gr = g.createLinearGradient(x - 16, 0, x + 16, 0);
      gr.addColorStop(0, 'rgba(60,64,74,0)');
      gr.addColorStop(0.5, 'rgba(60,64,74,.30)');
      gr.addColorStop(1, 'rgba(60,64,74,0)');
      g.fillStyle = gr; g.fillRect(x - 16, 0, 32, 256);
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    return t;
  }
  function makeMarkTex(lanes, twoWay) {
    const n = lanes === 6 ? 6 : 4;
    const c = document.createElement('canvas');
    c.width = 1024; c.height = 1024;
    const g = c.getContext('2d');
    g.clearRect(0, 0, 1024, 1024);
    const white = '#f6f7ef', amber = '#ffcf5a';
    // solid edge lines
    g.fillStyle = white;
    g.fillRect(34, 0, 26, 1024);
    g.fillRect(964, 0, 26, 1024);
    // dashed lane dividers on every interior boundary; two-way roads keep a solid double centre line instead
    g.fillStyle = white;
    for (let i = 1; i < n; i++) {
      if (twoWay && i === n / 2) continue;
      const x = Math.round(512 + (2 * i / n - 1) * 512);
      g.fillRect(x - 14, 40, 28, 400);
      g.fillRect(x - 14, 572, 28, 400);
    }
    if (twoWay) {
      g.fillStyle = amber;
      g.fillRect(498, 0, 10, 1024);
      g.fillRect(516, 0, 10, 1024);
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.ClampToEdgeWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    return t;
  }
  function makeSkyTex() {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 512;
    const g = c.getContext('2d');
    const cols = env.sky;
    const gr = g.createLinearGradient(0, 0, 0, 512);
    const stops = env.night ? [[0, cols[0]], [0.38, cols[1]], [0.47, cols[2] || cols[1]], [0.515, cols[3] || env.fog], [0.56, env.fog], [1, env.fog]]
      : [[0, cols[0]], [0.26, cols[1]], [0.44, cols[2] || cols[1]], [0.515, cols[3] || env.fog], [0.545, env.fog], [1, env.fog]];
    for (const st of stops) gr.addColorStop(st[0], st[1]);
    g.fillStyle = gr; g.fillRect(0, 0, 128, 512);
    const t = new THREE.CanvasTexture(c);
    t.anisotropy = 2;
    return t;
  }

  /* ───────────── sky / lights ───────────── */
  function buildSky() {
    if (skyDome) { scene.remove(skyDome); skyDome.geometry.dispose(); skyDome.material.map.dispose(); skyDome.material.dispose(); }
    if (skyTex) skyTex.dispose();
    skyTex = makeSkyTex();
    const geo = new THREE.SphereGeometry(140000, 24, 16);
    const mat = new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, depthWrite: false });
    skyDome = new THREE.Mesh(geo, mat);
    skyDome.renderOrder = -20;
    skyGroup.add(skyDome);

    if (stars) { skyGroup.remove(stars); stars.geometry.dispose(); stars.material.dispose(); stars = null; }
    if ((env.stars || 0) > 0.02) {
      const n = 420, pos = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const e = 0.06 + Math.random() * 0.9;
        const r = 125000;
        const ce = Math.cos(e * Math.PI / 2);
        pos[i * 3] = Math.cos(a) * ce * r;
        pos[i * 3 + 1] = Math.sin(e * Math.PI / 2) * r;
        pos[i * 3 + 2] = Math.sin(a) * ce * r;
      }
      const g2 = new THREE.BufferGeometry();
      g2.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const m2 = new THREE.PointsMaterial({ color: 0xdfe9ff, size: 1.8, sizeAttenuation: false, transparent: true, opacity: env.stars, depthWrite: false, fog: false });
      stars = new THREE.Points(g2, m2);
      skyGroup.add(stars);
    }

    // sun / moon
    if (sunGroup) { skyGroup.remove(sunGroup); sunGroup = null; }
    sunGroup = new THREE.Group();
    const sx = (env.sunX - 0.5) * 2;
    const el = 0.10 + env.sunY * 0.42;
    const r = 118000;
    const dist = Math.cos(el * Math.PI / 2) * r;
    sunGroup.position.set(sx * dist * 0.9, Math.sin(el * Math.PI / 2) * r, -Math.sqrt(Math.max(0.02, 1 - sx * sx * 0.5)) * dist);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: G.Models.glowTex(), color: new THREE.Color(env.sun), transparent: true, opacity: env.night ? 0.35 : 0.75, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    glow.scale.set(34000, 34000, 1);
    sunGroup.add(glow);
    const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: G.Models.glowTex(), color: new THREE.Color(env.sun), transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    core.scale.set(env.night ? 7000 : 12500, env.night ? 7000 : 12500, 1);
    sunGroup.add(core);
    skyGroup.add(sunGroup);
  }

  function buildAurora() {
    if (auroraGroup) {
      if (auroraGroup.parent) auroraGroup.parent.remove(auroraGroup);
      auroraGroup.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } });
      auroraGroup = null;
    }
    if (!env.aurora) return;
    const c = document.createElement('canvas');
    c.width = 256; c.height = 64;
    const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 256, 0);
    gr.addColorStop(0, 'rgba(60,255,190,0)');
    gr.addColorStop(0.2, 'rgba(60,255,190,.55)');
    gr.addColorStop(0.45, 'rgba(80,255,190,.85)');
    gr.addColorStop(0.68, 'rgba(120,190,255,.6)');
    gr.addColorStop(0.86, 'rgba(190,130,255,.42)');
    gr.addColorStop(1, 'rgba(190,130,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 64);
    // soft fade top/bottom
    const fade = g.createLinearGradient(0, 0, 0, 64);
    fade.addColorStop(0, 'rgba(0,0,0,1)'); fade.addColorStop(0.45, 'rgba(0,0,0,0)'); fade.addColorStop(1, 'rgba(0,0,0,1)');
    g.globalCompositeOperation = 'destination-out';
    g.fillStyle = fade; g.fillRect(0, 0, 256, 64);
    const tex = new THREE.CanvasTexture(c);
    auroraGroup = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const geo = new THREE.PlaneGeometry(56000 + i * 13000, 6800 + i * 1500, 1, 1);
      const mat = new THREE.MeshBasicMaterial({
        map: tex, transparent: true, opacity: 0.34 - i * 0.045,
        color: i % 2 ? 0x9fffe0 : 0xbca8ff,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false
      });
      const m = new THREE.Mesh(geo, mat);
      m.position.set((i - 1.5) * 15000, 25000 + i * 3600, -82000 - i * 4200);
      m.rotation.z = (i % 2 ? 1 : -1) * (0.16 + i * 0.045);
      m.rotation.x = -0.36 + i * 0.05;
      m.userData.baseOp = mat.opacity;
      auroraGroup.add(m);
    }
    skyGroup.add(auroraGroup);
  }

  function buildMountains() {
    if (mountains) { scene.remove(mountains); mountains = null; }
    mountains = new THREE.Group();
    if (env.id === 'city' || env.id === 'highway') { scene.add(mountains); return; }
    const baseCol = new THREE.Color(env.far);
    const fogCol = new THREE.Color(env.fog);
    const mat = new THREE.MeshBasicMaterial({ color: baseCol.clone().lerp(fogCol, 0.42), fog: false });
    const mat2 = new THREE.MeshBasicMaterial({ color: baseCol.clone().lerp(fogCol, 0.6), fog: false });
    const geo = new THREE.ConeGeometry(1, 1, 5);
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2 + hash(i, 7) * 0.22;
      const rad = 66000 + hash(i, 3) * 14000;
      const hgt = 9000 + hash(i, 11) * 15000;
      const w = 8000 + hash(i, 5) * 12000;
      const m = new THREE.Mesh(geo, i % 2 ? mat2 : mat);
      m.position.set(Math.cos(a) * rad, hgt * 0.32, Math.sin(a) * rad);
      m.scale.set(w, hgt, w * 0.8);
      m.rotation.y = hash(i, 9) * 3;
      mountains.add(m);
    }
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + 0.4;
      const rad = 42000 + hash(i, 21) * 8000;
      const hgt = 5000 + hash(i, 23) * 7000;
      const m = new THREE.Mesh(geo, mat2);
      m.position.set(Math.cos(a) * rad, hgt * 0.3, Math.sin(a) * rad);
      m.scale.set(7000 + hash(i, 25) * 6000, hgt, 6000);
      mountains.add(m);
    }
    scene.add(mountains);
  }

  function buildFarFloor() {
    if (farFloor) { scene.remove(farFloor); farFloor.geometry.dispose(); farFloor.material.dispose(); }
    const g = new THREE.PlaneGeometry(600000, 600000, 1, 1);
    const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(env.ground[1]).lerp(new THREE.Color(env.fog), 0.62), fog: true });
    farFloor = new THREE.Mesh(g, m);
    farFloor.rotation.x = -Math.PI / 2;
    farFloor.renderOrder = -5;
    scene.add(farFloor);
  }

  function applyLights() {
    const night = !!env.night;
    if (hemi) scene.remove(hemi);
    if (dir) { scene.remove(dir); if (dir.target) scene.remove(dir.target); }
    if (fill) { scene.remove(fill); if (fill.target) scene.remove(fill.target); }
    hemi = new THREE.HemisphereLight(new THREE.Color(env.sky[2] || env.sky[1]), new THREE.Color(env.ground[1]), night ? 0.86 : 1.0);
    scene.add(hemi);
    dir = new THREE.DirectionalLight(new THREE.Color(env.sun), night ? 0.68 : 0.95);
    dir.target = new THREE.Object3D();
    scene.add(dir); scene.add(dir.target);
    fill = new THREE.DirectionalLight(night ? 0x7f9dff : new THREE.Color(env.fog), night ? 0.48 : 0.3);
    fill.target = new THREE.Object3D();
    scene.add(fill); scene.add(fill.target);
    scene.fog = new THREE.Fog(new THREE.Color(env.fog), night ? 14000 : 16000, drawDist * (night ? 0.82 : 0.95));
    renderer.setClearColor(new THREE.Color(env.fog));
  }

  /* ───────────── road / ground meshes ───────────── */
  function rowsFor(z) {
    const s0 = Math.floor((z - 5000) / roadStep) * roadStep;
    const out = [];
    for (let i = 0; i < roadRows; i++) out.push(s0 + i * roadStep);
    roadRowsS = out;
    return out;
  }

  function buildRoadGeo() {
    if (roadMesh) { scene.remove(roadMesh); roadGeo.dispose(); roadGeo = null; }
    if (markMesh) { scene.remove(markMesh); markGeo.dispose(); markGeo = null; }
    if (groundMesh) { scene.remove(groundMesh); groundGeo.dispose(); groundGeo = null; }
    if (seaMesh) { scene.remove(seaMesh); if (seaGeo) seaGeo.dispose(); seaGeo = null; seaMesh = null; seaMat = null; }

    const R = roadRows, C = ROAD_COLS.length;
    roadGeo = new THREE.BufferGeometry();
    roadGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(R * C * 3), 3));
    roadGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(R * C * 3), 3));
    roadGeo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(R * C * 2), 2));
    const idx = [];
    for (let r = 0; r < R - 1; r++) for (let c = 0; c < C - 1; c++) {
      const a = r * C + c, b = a + 1, d = a + C, e = d + 1;
      idx.push(a, b, d, b, e, d);
    }
    roadGeo.setIndex(idx);
    roadMat = new THREE.MeshLambertMaterial({ vertexColors: true, map: asphaltTex });
    roadMesh = new THREE.Mesh(roadGeo, roadMat);
    roadMesh.frustumCulled = false;
    scene.add(roadMesh);

    // markings ribbon
    markGeo = new THREE.BufferGeometry();
    markGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(R * 2 * 3), 3));
    markGeo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(R * 2 * 2), 2));
    const mi = [];
    for (let r = 0; r < R - 1; r++) {
      const a = r * 2, b = a + 1, d = a + 2, e = a + 3;
      mi.push(a, b, d, b, e, d);
    }
    markGeo.setIndex(mi);
    marksMats = new THREE.MeshBasicMaterial({
      map: markTex, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, color: 0xffffff
    });
    markMesh = new THREE.Mesh(markGeo, marksMats);
    markMesh.frustumCulled = false;
    markMesh.renderOrder = 2;
    scene.add(markMesh);

    // ground
    const gcols = groundColsNow();
    const GC = gcols.length;
    groundGeo = new THREE.BufferGeometry();
    groundGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(R * GC * 3), 3));
    groundGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(R * GC * 3), 3));
    const gi = [];
    for (let r = 0; r < R - 1; r++) for (let c = 0; c < GC - 1; c++) {
      const a = r * GC + c, b = a + 1, d = a + GC, e = d + 1;
      gi.push(a, b, d, b, e, d);
    }
    groundGeo.setIndex(gi);
    groundMat = new THREE.MeshLambertMaterial({ vertexColors: true });
    groundMesh = new THREE.Mesh(groundGeo, groundMat);
    groundMesh.frustumCulled = false;
    scene.add(groundMesh);

    // sea (coast only)
    if (env.sea) {
      const SC = SEA_COLS.length;
      seaGeo = new THREE.BufferGeometry();
      seaGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(R * SC * 3), 3));
      const si = [];
      for (let r = 0; r < R - 1; r++) for (let c = 0; c < SC - 1; c++) {
        const a = r * SC + c, b = a + 1, d = a + SC, e = d + 1;
        si.push(a, b, d, b, e, d);
      }
      seaGeo.setIndex(si);
      seaMat = new THREE.MeshPhongMaterial({ color: new THREE.Color(env.seaColor || '#1d5f8c'), shininess: 120, specular: 0xbfe6ff });
      seaMesh = new THREE.Mesh(seaGeo, seaMat);
      seaMesh.frustumCulled = false;
      scene.add(seaMesh);
    }
    paintRoadColors();
  }

  function paintRoadColors() {
    if (!roadGeo) return;
    const R = roadRows, C = ROAD_COLS.length;
    const colors = roadGeo.attributes.color.array;
    const rumbleA = new THREE.Color(env.rumble[0]);
    const rumbleB = new THREE.Color(env.rumble[1]);
    const roadA = new THREE.Color(env.road[0]);
    const roadB = new THREE.Color(env.road[1]);
    const shoulder = new THREE.Color(env.ground[1]).multiplyScalar(0.82);
    for (let r = 0; r < R; r++) {
      const s = roadRowsS[r] || 0;
      const alt = Math.floor(s / 900) % 2 === 0;
      for (let c = 0; c < C; c++) {
        const kind = ROAD_COLS[c].kind;
        let col;
        if (kind === 'road') {
          const t = hash(Math.floor(s / roadStep), c) * 0.55;
          col = roadA.clone().lerp(roadB, t);
        } else if (kind === 'rumble') {
          col = alt ? rumbleA : rumbleB;
        } else {
          col = shoulder;
        }
        const i = (r * C + c) * 3;
        colors[i] = col.r; colors[i + 1] = col.g; colors[i + 2] = col.b;
      }
    }
    roadGeo.attributes.color.needsUpdate = true;

    if (groundGeo) {
      const gcols = groundColsNow();
      const GC = gcols.length;
      const gc = groundGeo.attributes.color.array;
      const gA = new THREE.Color(env.ground[0]);
      const gB = new THREE.Color(env.ground[1]);
      for (let r = 0; r < R; r++) {
        for (let c = 0; c < GC; c++) {
          const outer = gcols[c].outer;
          const col = outer ? gB : gA;
          const t = hash(r, c) * 0.25;
          _col.copy(col).multiplyScalar(1 - t * 0.35);
          const i = (r * GC + c) * 3;
          gc[i] = _col.r; gc[i + 1] = _col.g; gc[i + 2] = _col.b;
        }
      }
      groundGeo.attributes.color.needsUpdate = true;
    }
    if (marksMats) marksMats.color = new THREE.Color(env.lane).lerp(new THREE.Color(0xffffff), 0.45);
    if (seaMat) seaMat.color = new THREE.Color(env.seaColor || '#1d5f8c');
  }

  function updateRoad(z) {
    if (!roadGeo) return;
    const rows = rowsFor(z);
    const C = ROAD_COLS.length;
    const pos = roadGeo.attributes.position.array;
    const uv = roadGeo.attributes.uv.array;
    for (let r = 0; r < rows.length; r++) {
      const s = rows[r];
      const cx = centerX(s), sl = centerSlope(s), rl = 1 / Math.sqrt(1 + sl * sl);
      const y0 = roadH(s);
      for (let c = 0; c < C; c++) {
        const col = ROAD_COLS[c];
        const lat = col.u * ROAD_W;
        const i = (r * C + c) * 3;
        pos[i] = cx + lat * rl;
        pos[i + 1] = y0 + col.dy;
        pos[i + 2] = -s + lat * sl * rl;
        const j = (r * C + c) * 2;
        uv[j] = (col.u + 1) * 0.5;
        uv[j + 1] = s / 2400;
      }
    }
    roadGeo.attributes.position.needsUpdate = true;
    roadGeo.attributes.uv.needsUpdate = true;
    roadGeo.computeVertexNormals();
    paintRoadColors();

    // markings
    const mp = markGeo.attributes.position.array;
    const mu = markGeo.attributes.uv.array;
    for (let r = 0; r < rows.length; r++) {
      const s = rows[r];
      const cx = centerX(s), sl = centerSlope(s), rl = 1 / Math.sqrt(1 + sl * sl);
      const y0 = roadH(s) + 7;
      for (let k = 0; k < 2; k++) {
        const lat = (k === 0 ? -1 : 1) * ROAD_W;
        const i = (r * 2 + k) * 3;
        mp[i] = cx + lat * rl;
        mp[i + 1] = y0;
        mp[i + 2] = -s + lat * sl * rl;
        const j = (r * 2 + k) * 2;
        mu[j] = k;
        mu[j + 1] = s / 4300;
      }
    }
    markGeo.attributes.position.needsUpdate = true;
    markGeo.attributes.uv.needsUpdate = true;
    markGeo.computeVertexNormals();

    // ground
    const gcols = groundColsNow();
    const GC = gcols.length;
    const gp = groundGeo.attributes.position.array;
    for (let r = 0; r < rows.length; r++) {
      const s = rows[r];
      const cx = centerX(s), sl = centerSlope(s), rl = 1 / Math.sqrt(1 + sl * sl);
      const y0 = roadH(s);
      for (let c = 0; c < GC; c++) {
        const col = gcols[c];
        const dy = col.outer ? groundOuter : col.dy;
        const i = (r * GC + c) * 3;
        gp[i] = cx + col.lat * rl;
        gp[i + 1] = y0 + dy;
        gp[i + 2] = -s + col.lat * sl * rl;
      }
    }
    groundGeo.attributes.position.needsUpdate = true;
    groundGeo.computeVertexNormals();

    if (seaMesh) {
      const SC = SEA_COLS.length;
      const sp = seaGeo.attributes.position.array;
      for (let r = 0; r < rows.length; r++) {
        const s = rows[r];
        const cx = centerX(s), sl = centerSlope(s), rl = 1 / Math.sqrt(1 + sl * sl);
        const y0 = roadH(s);
        for (let c = 0; c < SC; c++) {
          const col = SEA_COLS[c];
          const i = (r * SC + c) * 3;
          sp[i] = cx + col.lat * rl;
          sp[i + 1] = y0 + col.dy + Math.sin(s * 0.002 + c) * 12;
          sp[i + 2] = -s + col.lat * sl * rl;
        }
      }
      seaGeo.attributes.position.needsUpdate = true;
      seaGeo.computeVertexNormals();
    }

    if (farFloor) {
      farFloor.position.set(centerX(z), roadH(z) - 2600, -z);
    }
  }

  /* ───────────── weather ───────────── */
  function initWeather() {
    if (weatherGroup) {
      scene.remove(weatherGroup);
      weatherGroup.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) o.material.dispose();
      });
      weatherGroup = null; weather = null;
    }
    if (!env.weather) return;
    weatherGroup = new THREE.Group();
    const n = quality === 'low' ? 120 : quality === 'mid' ? 300 : 520;
    if (env.weather === 'rain') {
      const pos = new Float32Array(n * 6);
      for (let i = 0; i < n; i++) {
        const x = (Math.random() - 0.5) * 26000;
        const y = Math.random() * 14000;
        const z = -Math.random() * 34000;
        pos[i * 6] = x; pos[i * 6 + 1] = y; pos[i * 6 + 2] = z;
        pos[i * 6 + 3] = x + 26; pos[i * 6 + 4] = y - 420; pos[i * 6 + 5] = z + 40;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const m = new THREE.LineBasicMaterial({ color: 0xbcd6ff, transparent: true, opacity: 0.42 });
      const ls = new THREE.LineSegments(g, m);
      ls.frustumCulled = false;
      weatherGroup.add(ls);
      weather = { type: 'rain', mesh: ls, n, pos, fall: 5200 };
    } else {
      const isSnow = env.weather === 'snow';
      const isPetal = env.weather === 'petals';
      const pos = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        pos[i * 3] = (Math.random() - 0.5) * 26000;
        pos[i * 3 + 1] = Math.random() * 12000;
        pos[i * 3 + 2] = -Math.random() * 34000;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const m = new THREE.PointsMaterial({
        color: isSnow ? 0xffffff : isPetal ? 0xffa8d4 : 0xe8c48a,
        size: isSnow ? 2.6 : isPetal ? 3.2 : 3.4,
        sizeAttenuation: false,
        transparent: true,
        opacity: isSnow ? 0.72 : isPetal ? 0.8 : 0.24,
        depthWrite: false
      });
      const ps = new THREE.Points(g, m);
      ps.frustumCulled = false;
      weatherGroup.add(ps);
      weather = { type: isSnow ? 'snow' : isPetal ? 'petals' : 'dust', mesh: ps, n, pos, fall: isSnow ? 900 : isPetal ? 560 : 60, phase: Math.random() * 10 };
    }
    scene.add(weatherGroup);
  }
  function updateWeather(dt) {
    if (!weather || !weatherGroup) return;
    weatherGroup.position.set(camera.position.x, roadH(0) * 0 + camera.position.y - 2600, camera.position.z);
    const p = weather.pos, n = weather.n;
    if (weather.type === 'rain') {
      for (let i = 0; i < n; i++) {
        let y = p[i * 6 + 1] - weather.fall * dt;
        let x = p[i * 6] + 700 * dt;
        let z = p[i * 6 + 2] + 520 * dt;
        if (y < 0) { y += 14000; x = (Math.random() - 0.5) * 26000; z = -Math.random() * 34000; }
        if (z > 4000) z -= 38000;
        p[i * 6] = x; p[i * 6 + 1] = y; p[i * 6 + 2] = z;
        p[i * 6 + 3] = x + 26; p[i * 6 + 4] = y - 420; p[i * 6 + 5] = z + 40;
      }
    } else {
      const sway = Math.sin(time * 0.7 + (weather.phase || 0)) * (weather.type === 'snow' ? 380 : weather.type === 'petals' ? 520 : 120);
      for (let i = 0; i < n; i++) {
        let y = p[i * 3 + 1] - weather.fall * dt;
        let x = p[i * 3] + (sway + (weather.type === 'dust' ? 900 : weather.type === 'petals' ? 640 : 0)) * dt;
        if (y < 0) { y += 12000; x = (Math.random() - 0.5) * 26000; }
        if (x > 13000) x -= 26000;
        if (x < -13000) x += 26000;
        p[i * 3] = x; p[i * 3 + 1] = y;
      }
    }
    weather.mesh.geometry.attributes.position.needsUpdate = true;
  }

  /* ───────────── particles ───────────── */
  function initParticles() {
    const max = quality === 'low' ? 48 : quality === 'mid' ? 72 : 96;
    for (let i = 0; i < max; i++) {
      const mat = new THREE.SpriteMaterial({
        map: G.Models.glowTex(), color: 0xffffff, transparent: true,
        opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false
      });
      const sp = new THREE.Sprite(mat);
      sp.visible = false;
      scene.add(sp);
      particles.push({ sp, life: 0, max: 1, vx: 0, vy: 0, vz: 0, size: 1, grav: 0 });
    }
  }
  function spawnParticle(x, y, z, vx, vy, vz, life, size, color, grav) {
    if (!particles.length) return;
    const p = particles[particleIdx % particles.length];
    particleIdx++;
    p.sp.visible = true;
    p.sp.position.set(x, y, z);
    p.sp.material.color.set(color);
    p.sp.material.opacity = 1;
    p.sp.scale.setScalar(size);
    p.life = life; p.max = life;
    p.vx = vx; p.vy = vy; p.vz = vz;
    p.size = size;
    p.grav = grav === undefined ? 2400 : grav;
  }
  function updateParticles(dt) {
    for (const p of particles) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) { p.sp.visible = false; p.sp.material.opacity = 0; continue; }
      p.vy -= p.grav * dt;
      p.sp.position.x += p.vx * dt;
      p.sp.position.y += p.vy * dt;
      p.sp.position.z += p.vz * dt;
      const t = p.life / p.max;
      p.sp.material.opacity = t * t;
      p.sp.scale.setScalar(p.size * (0.55 + t * 0.8));
    }
  }
  World.spawnParticle = function (x, y, vx, vy, life, size, rgb) {
    spawnParticle(playerPos.x + x, playerPos.y + (y || 0), playerPos.z + 200, vx, vy, 300, life, size, rgb || '#ffcc66', 0);
  };

  /* ───────────── scenery props ───────────── */
  const PROP_STEP = 3200;
  function clearProps() {
    for (const slot of propSlots.values()) { scene.remove(slot.g); }
    propSlots.clear();
    propFree.clear();
    propList = [];
  }
  function acquireProp(tplKey, type, variant) {
    let arr = propFree.get(tplKey);
    let g = arr && arr.pop();
    if (!g) {
      let tpl = propCache.get(tplKey);
      if (!tpl) { tpl = G.Models.buildProp(type, env, variant); propCache.set(tplKey, tpl); }
      g = tpl.clone(true);
      g.userData = tpl.userData;
    }
    g.visible = true;
    scene.add(g);
    return g;
  }
  function propLat(type, side, rnd) {
    let m;
    if (type === 'guard') m = 1.185;
    else if (type === 'lamp') m = 1.48;
    else if (type === 'sign') m = 1.66;
    else if (type === 'billboard') m = 2.72;
    // buildings can be 2700x2100: half-diagonal ~1710. Keep the whole footprint
    // well outside the tarmac (ROAD_W) even after a small yaw jitter; the enlarged
    // NiLine billboard is ~1725 wide, so its slot starts further out as well.
    else if (type === 'building') m = 3.45 + rnd * 1.15;
    else if (type === 'lighthouse' || type === 'turbine' || type === 'tower') m = 3.10 + rnd * 1.10;
    else m = (env.propOffset || 1.5) * 1.05 + rnd * 0.80;
    return side * ROAD_W * m;
  }
  function placePropSlot(k, side, tag, type, needed, forced) {
    const key = k + ':' + side + ':' + tag;
    const rnd = hash(k * 17 + (side > 0 ? 5 : 9) + tag.charCodeAt(0), 131);
    const rnd2 = hash(k * 23 + (side > 0 ? 7 : 3) + tag.charCodeAt(0), 177);
    const variant = Math.floor(rnd2 * 12) % 12;
    const scale = (type === 'building' || type === 'guard' || type === 'lamp' || type === 'billboard') ? 1 : 0.82 + rnd * 0.5;
    const lat = propLat(type, side, rnd);
    const s = k * PROP_STEP;
    const p = roadPoint(s, lat, 0);
    const y = roadH(s) - 46 + (side > 0 ? 0 : 0);
    needed.add(key);
    const tplKey = type + '|' + variant + (type === 'building' ? '' : '|' + envId);
    let slot = propSlots.get(key);
    if (slot && slot.tplKey !== tplKey) {
      scene.remove(slot.g);
      propSlots.delete(key);
      slot = null;
    }
    if (!slot) {
      const g = acquireProp(tplKey, type, variant);
      g.scale.setScalar(scale);
      slot = { g, tplKey, type, side };
      propSlots.set(key, slot);
    }
    const g = slot.g;
    g.position.set(p.x, y, p.z);
    let ry = roadYaw(s);
    if (type === 'lamp') ry += (side > 0 ? 0 : Math.PI);
    else if (type === 'guard' || type === 'sign' || type === 'billboard' || type === 'lighthouse' || type === 'tower') { /* faces / follows the road */ }
    else if (type === 'building') {
      // face the road with only a slight yaw jitter so no corner can reach the tarmac
      ry += (rnd2 - 0.5) * 0.22;
    } else ry += rnd2 * Math.PI * 2;
    g.rotation.y = ry;
    if (type === 'sign' || type === 'billboard') {
      // face the approaching driver: +Z of the prop points back along the road
      g.rotation.y = ry;
    }
  }
  function updateProps(z) {
    const k0 = Math.floor((z - 5200) / PROP_STEP);
    const k1 = Math.ceil((z + propDist) / PROP_STEP);
    const density = (env.propDensity || 0.5) * (quality === 'low' ? 0.5 : quality === 'mid' ? 0.78 : 1);
    const needed = new Set();
    const propsArr = env.props || [];
    const hasGuard = propsArr.indexOf('guard') >= 0;
    const hasBillboard = propsArr.indexOf('billboard') >= 0;
    for (let k = k0; k <= k1; k++) {
      const mod = ((k % 6) + 6) % 6;
      for (const side of [-1, 1]) {
        if (hasGuard) placePropSlot(k, side, 'g', 'guard', needed, true);
        // بیلبوردهای نیلاین در همهٔ جاده‌ها با فاصلهٔ منظم و مستقل از تراکم دکور گذاشته می‌شوند
        if (hasBillboard && mod === (side > 0 ? 1 : 4)) placePropSlot(k, side, 'bb', 'billboard', needed, true);
        if (hash(k * 29 + (side > 0 ? 13 : 17), 199) > density) continue;
        const idx = Math.floor(hash(k * 31 + (side > 0 ? 19 : 23), 211) * propsArr.length) % propsArr.length;
        let type = propsArr[idx];
        if (type === 'guard' || type === 'billboard') continue; // handled separately when present
        // avoid duplicate type in same segment/side
        placePropSlot(k, side, 'r', type, needed, false);
      }
    }
    for (const [key, slot] of propSlots) {
      if (!needed.has(key)) {
        scene.remove(slot.g);
        propSlots.delete(key);
      }
    }
  }

  /* ───────────── traffic ───────────── */
  const STYLE_DIMS = {
    paykan: { w: 252, len: 636, h: 212 },
    pride: { w: 250, len: 610, h: 222 },
    pe206: { w: 258, len: 592, h: 226 },
    samand: { w: 272, len: 680, h: 230 },
    patrol: { w: 290, len: 680, h: 314 },
    sport: { w: 286, len: 700, h: 186 },
    police: { w: 272, len: 690, h: 256 },
    sedan: { w: 272, len: 680, h: 230 },
    hatch: { w: 258, len: 592, h: 226 },
    boxy: { w: 252, len: 636, h: 212 },
    suv: { w: 290, len: 680, h: 314 }
  };
  let policeMat = null;
  function acquireCar(style, color) {
    const dims = STYLE_DIMS[style] || null;
    const key = style + '|' + color + '|' + (dims ? dims.w + 'x' + dims.len + 'x' + dims.h : 'x');
    let arr = carPool.get(key);
    let g = arr && arr.pop();
    if (!g) {
      g = G.Models.carInstance(key, style, color, dims || undefined);
      g.userData = g.userData || {};
      g.userData.poolKey = key;
      g.userData.styleName = style;
    }
    g.visible = true;
    scene.add(g);
    return g;
  }
  function releaseCar(g) {
    g.visible = false;
    scene.remove(g);
    const k = g.userData.poolKey;
    let arr = carPool.get(k);
    if (!arr) { arr = []; carPool.set(k, arr); }
    if (arr.length < 6) arr.push(g);
  }
  function updateTraffic(list, dt) {
    const seen = new Set();
    for (const c of list) {
      const style = c.style || 'sedan';
      const color = c.color || '#dfe3e8';
      let g = c._wg;
      if (!g || g.userData.styleName !== style || g.userData.poolColor !== color) {
        if (g) { seen.delete(g); releaseCar(g); }
        g = acquireCar(style, color);
        g.userData.poolColor = color;
        c._wg = g;
      }
      seen.add(g);
      const dz = c.z - stRef.z;
      if (dz > drawDist * 0.96 || dz < -9000) { g.visible = false; continue; }
      g.visible = true;
      const p = roadPoint(c.z, c.x, 6);
      // پرش رقیب/ماشین‌ها، چرخش و تکان بعد از برخورد در دنیای سه‌بعدی واقعی دیده می‌شود
      const jumpMax = c.jumpMax || 1.55;
      const jump = c.jumpT > 0 ? Math.sin(Math.PI * clamp(1 - c.jumpT / jumpMax, 0, 1)) : 0;
      const spinT = c.spinT || 0;
      const ph = c.phase || 0;
      const spin = spinT > 0 ? Math.min(1, spinT / 0.8) : 0;
      const bounce = spin > 0 ? Math.abs(Math.sin(time * 21 + ph)) * 18 * spin : 0;
      const roll = spin > 0 ? Math.sin(time * 24 + ph) * 0.30 * spin : (c.wobble || 0) * Math.sin(time * 20 + ph) * 0.12;
      const yawWob = spin > 0 ? Math.sin(time * 18 + ph) * 0.16 * spin : (c.wobble || 0) * Math.sin(time * 17 + ph) * 0.07;
      g.position.set(p.x, p.y + jump * 520 + bounce, p.z);
      const slope = (roadH(c.z + 400) - roadH(c.z - 400)) / 800;
      const dirSign = c.dir < 0 ? -1 : 1;
      g.rotation.order = 'YXZ';
      g.rotation.set(Math.atan(slope) * dirSign + jump * 0.20 * dirSign, roadYaw(c.z) + (c.dir < 0 ? Math.PI : 0) + yawWob, roll);
      if (c.style === 'police' && g.userData.lightbar) {
        policeMat = g.userData.lightbar;
      }
    }
    for (const g of activeCars) if (!seen.has(g)) releaseCar(g);
    activeCars = seen;
  }

  /* ───────────── pickups & hazards ───────────── */
  let pickupActive = new Set();
  function acquirePickup(type) {
    let arr = pickupPool[type] || (pickupPool[type] = []);
    let g = arr.pop();
    if (!g) {
      g = G.Models.buildPickup(type);
      g.userData.type = type;
      scene.add(g);
    }
    g.visible = true;
    return g;
  }
  function updatePickups(list, dt) {
    const seen = new Set();
    for (const k of list) {
      let g = k._wg;
      if (!g) { g = acquirePickup(k.type || 'coin'); k._wg = g; }
      seen.add(g);
      const dz = k.z - stRef.z;
      if (dz > drawDist * 0.78 || dz < -3500) { g.visible = false; continue; }
      g.visible = true;
      const bob = Math.sin(time * 4 + k.z * 0.012) * 26;
      const flat = !!g.userData.flat;
      const p = roadPoint(k.z, k.x, flat ? 5 : 150 + bob);
      g.position.set(p.x, p.y, p.z);
      if (g.userData.spin === 'coin') g.rotation.y = time * 5.0 + k.z * 0.013;
      else if (g.userData.spin === 'box') { g.rotation.y = time * 2.8; g.rotation.x = 0.3; }
      else if (g.userData.spin === 'flat') { g.rotation.y = roadYaw(k.z); g.rotation.x = 0; }
      else if (g.userData.spin === 'card') { g.rotation.y = time * 2.8 + k.z * 0.01; }
      else if (g.userData.spin === 'gem') { g.rotation.y = time * 3.2; g.rotation.z = Math.sin(time * 2 + k.z) * 0.2; }
      else { g.rotation.y = time * 2.6; }
      // هالهٔ نور ملایم و پالس‌دار پیکاپ‌ها (کم‌نور تا مزاحم دید نشود)
      const glows = g.userData.glows;
      if (glows) {
        const pulse = 1 + 0.1 * Math.sin(time * 5.4 + k.z * 0.011);
        for (let j = 0; j < glows.length; j++) {
          const it = glows[j];
          it.s.scale.set(it.w * pulse, it.h * pulse, 1);
        }
      }
    }
    for (const g of pickupActive) if (!seen.has(g)) { g.visible = false; pickupPool[g.userData.type].push(g); }
    pickupActive = seen;
  }
  let hazardActive = new Set();
  function acquireHazard(type) {
    type = type || 'cone';
    let arr = hazardPool[type] || (hazardPool[type] = []);
    let g = arr.pop();
    if (!g) {
      g = G.Models.buildHazard(type);
      g.userData.hazardType = type;
      scene.add(g);
    }
    g.visible = true;
    return g;
  }
  function updateHazards(list, dt) {
    const seen = new Set();
    for (const h of list) {
      const type = h.type || 'cone';
      let g = h._wg;
      if (!g || g.userData.hazardType !== type) {
        if (g) { seen.delete(g); g.visible = false; (hazardPool[g.userData.hazardType] || (hazardPool[g.userData.hazardType] = [])).push(g); }
        g = acquireHazard(type); h._wg = g;
      }
      seen.add(g);
      const dz = h.z - stRef.z;
      if (dz > drawDist * 0.7 || dz < -3000) { g.visible = false; continue; }
      g.visible = true;
      const p = roadPoint(h.z, h.x, 4);
      g.position.set(p.x, p.y + (type === 'barrier' && h.hit ? 14 : 0), p.z);
      g.rotation.order = 'YXZ';
      g.rotation.y = roadYaw(h.z) + (type === 'cone' && h.hit ? 0.9 : 0);
      g.rotation.x = 0;
      if (type === 'oil') g.rotation.z = 0;
      else if (type === 'barrier') g.rotation.z = h.hit ? 0.42 : 0;
      else if (type === 'ramp') g.rotation.z = 0;
      else g.rotation.z = h.hit ? 1.25 : Math.sin(time * 3 + h.z) * 0.03;
    }
    for (const g of hazardActive) if (!seen.has(g)) { g.visible = false; (hazardPool[g.userData.hazardType] || (hazardPool[g.userData.hazardType] = [])).push(g); }
    hazardActive = seen;
  }

  /* ───────────── player car & extras ───────────── */
  const flameOuterMat = new THREE.MeshBasicMaterial({ color: 0x39b7ff, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false });
  const flameInnerMat = new THREE.MeshBasicMaterial({ color: 0xe6f8ff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
  function buildPlayerExtras() {
    for (const f of flames) playerRoot.remove(f.g);
    for (const s of brakeGlows) playerRoot.remove(s);
    flames = []; brakeGlows = [];
    const fd = playerDims;
    const cone = new THREE.ConeGeometry(46, 320, 8, 1, true);
    cone.translate(0, 160, 0); // base at origin, tip up
    cone.rotateX(Math.PI / 2);  // tip points +Z (backwards)
    for (const sx of [-1, 1]) {
      const fg = new THREE.Group();
      const outer = new THREE.Mesh(cone, flameOuterMat);
      const inner = new THREE.Mesh(cone, flameInnerMat);
      inner.scale.set(0.55, 0.55, 0.75);
      fg.add(outer, inner);
      fg.position.set(sx * fd.w * 0.24, 78, fd.len / 2 - 10);
      fg.visible = false;
      playerRoot.add(fg);
      flames.push({ g: fg, outer, inner, phase: Math.random() * 6 });
      const bg = new THREE.Sprite(new THREE.SpriteMaterial({ map: G.Models.glowTex(), color: 0xff2a33, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false }));
      bg.scale.set(300, 300, 1);
      bg.position.set(sx * fd.w * 0.30, fd.h * 0.5, fd.len / 2 + 40);
      playerRoot.add(bg);
      brakeGlows.push(bg);
    }
  }
  function ensurePlayer(style, color) {
    const key = style + '|' + color;
    if (key === playerKey && playerModel) return;
    if (playerModel) playerRoot.remove(playerModel);
    const dims = STYLE_DIMS[style] || STYLE_DIMS.sedan;
    playerModel = G.Models.carInstance('P|' + key, style, color, dims);
    playerDims = playerModel.userData.dims || dims;
    playerRoot.add(playerModel);
    playerKey = key;
    // آماده‌سازی نسخهٔ نیمه‌شفاف و آبی‌فام برای حالت روح (بدون دست‌زدن به متریال مشترک بقیهٔ ماشین‌ها)
    ghostMeshes = [];
    playerGhost = false;
    const ghostTint = new THREE.Color(0x63e6ff);
    const ghostEmit = new THREE.Color(0x1c6f9a);
    playerModel.traverse((o) => {
      if (!o.isMesh) return;
      const orig = o.material;
      const toGhost = (mat) => {
        const g = mat.clone();
        g.transparent = true;
        g.opacity = Math.min(mat.opacity != null ? mat.opacity : 1, 0.36);
        g.depthWrite = false;
        if (g.color) g.color = g.color.clone().lerp(ghostTint, 0.38);
        if (g.emissive) g.emissive = g.emissive.clone().lerp(ghostEmit, 0.6);
        g.needsUpdate = true;
        return g;
      };
      o.userData._ghostOrig = orig;
      o.userData._ghostMat = Array.isArray(orig) ? orig.map(toGhost) : toGhost(orig);
      ghostMeshes.push(o);
    });
    buildPlayerExtras();
    if (!ghostAura) {
      ghostAura = new THREE.Sprite(new THREE.SpriteMaterial({
        map: G.Models.glowTex(), color: 0x66e8ff, transparent: true, opacity: 0.28,
        blending: THREE.AdditiveBlending, depthWrite: false, fog: false
      }));
      ghostAura.scale.set(1150, 860, 1);
      ghostAura.position.set(0, 175, 20);
      ghostAura.visible = false;
      playerRoot.add(ghostAura);
    }
    applyGhost(false);
  }
  function applyGhost(on) {
    if (playerGhost === on) return;
    playerGhost = on;
    for (const m of ghostMeshes) {
      if (!m.userData._ghostOrig) continue;
      m.material = on ? m.userData._ghostMat : m.userData._ghostOrig;
    }
  }
  let smokeTimer = 0, lastPlayerJump = 0;
  function updatePlayer(st, dt) {
    const pl = st.player || {};
    ensurePlayer(pl.style || 'sedan', pl.color || '#dfe3e8');
    const p = roadPoint(st.z, st.x, 8);
    playerPos.set(p.x, p.y, p.z);
    const speedN = clamp(st.speedNorm || 0, 0, 1.4);
    const jump = clamp(pl.jump || 0, 0, 1.25);
    lastPlayerJump = jump;
    const bob = Math.sin(time * 31) * Math.min(5, (st.bump || 0) * 0.55) * (jump > 0 ? 0.2 : 1) + Math.sin(time * 17 + 1) * 1.4 * speedN;
    playerRoot.position.set(p.x, p.y + 2 + Math.abs(bob) * 0.6 + jump * 520, p.z);
    const slope = (roadH(st.z + 400) - roadH(st.z - 400)) / 800;
    const drift = clamp(pl.drift || 0, -1.4, 1.4);
    playerRoot.rotation.order = 'YXZ';
    playerRoot.rotation.set(
      Math.atan(slope) - (pl.braking ? 0.028 : 0) - (pl.nitro ? 0.022 : 0) + jump * 0.20,
      roadYaw(st.z) - drift * 0.085,
      -drift * 0.15 + Math.sin(time * 9) * 0.006 * speedN
    );
    // حالت روح: بدنهٔ نیمه‌شفاف آبی و هالهٔ پالس‌دار
    const ghostOn = !!pl.ghost;
    applyGhost(ghostOn);
    if (ghostAura) {
      ghostAura.visible = ghostOn;
      if (ghostOn) {
        const gp = 0.5 + 0.5 * Math.sin(time * 7.5);
        ghostAura.material.opacity = 0.2 + 0.2 * gp;
        ghostAura.scale.set(1080 + gp * 300, 780 + gp * 220, 1);
      }
    }
    // nitro flames
    const nitroOn = !!pl.nitro;
    for (const f of flames) {
      f.g.visible = nitroOn;
      if (nitroOn) {
        const fl = 0.75 + Math.random() * 0.55 + Math.sin(time * 55 + f.phase) * 0.16;
        f.g.scale.set(0.9 + Math.random() * 0.25, 0.9 + Math.random() * 0.2, fl);
      }
    }
    const br = !!pl.braking;
    for (const s of brakeGlows) s.material.opacity = br ? 0.85 : 0.22;
    // damage smoke
    smokeTimer -= dt;
    const dmg = pl.damage || 0;
    if (dmg > 0.42 && smokeTimer <= 0) {
      smokeTimer = 0.06 + (1 - dmg) * 0.12;
      const dark = dmg > 0.72;
      spawnParticle(
        p.x + (Math.random() - 0.5) * 120, p.y + playerDims.h * 0.75, p.z + playerDims.len * 0.28,
        (Math.random() - 0.5) * 260, 300 + Math.random() * 260, 520 + Math.random() * 300,
        0.8 + Math.random() * 0.5, 230 + Math.random() * 160,
        dark ? 0x2b2b30 : 0x8b8f96, -120
      );
      if (dark && Math.random() < 0.5) spawnParticle(p.x, p.y + 120, p.z + playerDims.len * 0.1, (Math.random() - 0.5) * 420, 180, 120, 0.35, 150, 0xff8a3a, 500);
    }
  }

  /* ───────────── police helicopter ───────────── */
  function buildHeli() {
    heli = new THREE.Group();
    const bodyMat = new THREE.MeshPhongMaterial({ color: 0x1c2742, shininess: 70, specular: 0x6688aa });
    const body = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), bodyMat);
    body.scale.set(300, 200, 580); heli.add(body);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(148, 12, 10), G.Models.mats.glass);
    nose.scale.set(0.95, 0.9, 1.25); nose.position.set(0, -6, -300); heli.add(nose);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), bodyMat);
    tail.scale.set(66, 72, 660); tail.position.set(0, 40, 560); heli.add(tail);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), bodyMat);
    fin.scale.set(24, 220, 160); fin.position.set(0, 130, 860); heli.add(fin);
    const skidMat = G.Models.mats.dark;
    for (const sx of [-1, 1]) {
      const skid = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), skidMat);
      skid.scale.set(26, 22, 640); skid.position.set(sx * 150, -150, 0); heli.add(skid);
      const strut = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), skidMat);
      strut.scale.set(20, 110, 20); strut.position.set(sx * 130, -108, -90); heli.add(strut);
      const strut2 = strut.clone(); strut2.position.z = 90; heli.add(strut2);
    }
    // tail rotor
    const tr = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), skidMat);
    tr.scale.set(180, 20, 20); tr.position.set(70, 120, 860); tr.name = 'tailrotor'; heli.add(tr);
    // main rotor
    heliRotor = new THREE.Group();
    const bladeGeo = new THREE.BoxGeometry(1, 1, 1);
    const bladeMat = new THREE.MeshLambertMaterial({ color: 0x232733 });
    for (let i = 0; i < 2; i++) {
      const b = new THREE.Mesh(bladeGeo, bladeMat);
      b.scale.set(1900, 14, 74); b.rotation.y = i * Math.PI / 2; heliRotor.add(b);
    }
    const mast = new THREE.Mesh(bladeGeo, skidMat); mast.scale.set(40, 70, 40); heliRotor.add(mast);
    heliRotor.position.set(0, 150, 0);
    heli.add(heliRotor);
    // lightbar
    const lb1 = new THREE.Mesh(new THREE.BoxGeometry(60, 34, 50), new THREE.MeshBasicMaterial({ color: 0xff2a3a })); lb1.position.set(-80, -100, -200); heli.add(lb1);
    const lb2 = new THREE.Mesh(new THREE.BoxGeometry(60, 34, 50), new THREE.MeshBasicMaterial({ color: 0x2a7bff })); lb2.position.set(80, -100, -200); heli.add(lb2);
    // searchlight beam (cone pointing down)
    const beamGeo = new THREE.ConeGeometry(1, 1, 14, 1, true);
    beamGeo.translate(0, -0.5, 0); // tip at origin; base down: cone default tip +0.5, base -0.5; translate -0.5 moves tip to 0 and base to -1
    heliBeam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: 0xfff2c0, transparent: true, opacity: 0.09, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    heliBeam.scale.set(1250, 2700, 1250);
    heliBeam.position.set(0, -120, -200);
    heli.add(heliBeam);
    heli.visible = false;
    scene.add(heli);
    heliSpot = new THREE.Sprite(new THREE.SpriteMaterial({ map: G.Models.glowTex(), color: 0xffe9a8, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    heliSpot.scale.set(3600, 3600, 1);
    scene.add(heliSpot);
  }
  function updateHeli(st, dt) {
    if (!heli) return;
    const amt = clamp(st.heli || 0, 0, 1.2);
    if (amt < 0.03) { heli.visible = false; heliSpot.material.opacity = 0; return; }
    heli.visible = true;
    const hs = st.z - 2100 + Math.sin(time * 0.55) * 1500;
    const hlat = st.x + 1650 + Math.sin(time * 0.8 + 1) * 520;
    const hh = 2350 + Math.sin(time * 1.15) * 190;
    const hp = roadPoint(hs, hlat, hh);
    heli.position.set(hp.x, hp.y, hp.z);
    heli.rotation.set(0.16, roadYaw(hs) - 0.5, 0.13);
    const sc = 0.35 + amt * 0.65;
    heli.scale.setScalar(sc);
    heliRotor.rotation.y = time * 30;
    const tr = heli.getObjectByName('tailrotor');
    if (tr) tr.rotation.x = time * 40;
    heliBeam.material.opacity = 0.065 + 0.035 * Math.sin(time * 5) * 0.5;
    const gp = roadPoint(hs - 800 + Math.sin(time * 0.9) * 700, st.x + 800 + Math.sin(time * 1.3) * 600, 30);
    heliSpot.position.set(gp.x, gp.y, gp.z);
    heliSpot.material.opacity = 0.32 * amt;
  }

  /* ───────────── camera ───────────── */
  const _camT = new THREE.Vector3(), _lookT = new THREE.Vector3();
  let shakeX = 0, shakeY = 0, shakeRoll = 0;
  function updateCamera(st, dt) {
    const z = st.z, x = st.x, sn = clamp(st.speedNorm || 0, 0, 1.3);
    if (st.attract) {
      // پرواز سینمایی آرام دوربین روی جاده و ترافیک (نمای پس‌زمینهٔ منو)
      const t = time;
      const lat = (Math.sin(t * 0.16) * 0.5 + Math.sin(t * 0.063 + 1) * 0.22) * ROAD_W * 0.72;
      const cp = roadPoint(z - 2300 - Math.sin(t * 0.11) * 520, lat, 0);
      _camT.set(cp.x, cp.y + 780 + Math.sin(t * 0.19) * 220, cp.z);
      const lp = roadPoint(z + 2700 + Math.sin(t * 0.09) * 600, Math.sin(t * 0.12 + 2) * ROAD_W * 0.28, 0);
      _lookT.set(lp.x, lp.y + 260, lp.z);
      if (snapCam || _camT.distanceToSquared(camPos) > 9e8) {
        camPos.copy(_camT); camLook.copy(_lookT); camRoll = 0; snapCam = false;
      } else {
        camPos.lerp(_camT, 1 - Math.exp(-dt * 3.2));
        camLook.lerp(_lookT, 1 - Math.exp(-dt * 4));
      }
      camera.position.copy(camPos);
      camera.up.set(0, 1, 0);
      camera.lookAt(camLook);
      const aspect = W / Math.max(1, H);
      let vfov = 2 * Math.atan(Math.tan((29 * Math.PI) / 180) / aspect) * (180 / Math.PI);
      vfov = clamp(vfov, 50, 88);
      camera.fov = vfov + 3;
      camera.updateProjectionMatrix();
      return;
    }
    const back = 1820 + sn * 460;
    const cp = roadPoint(z - back, x * 0.6, 0);
    _camT.set(cp.x, cp.y + 700 + sn * 75, cp.z);
    const lp = roadPoint(z + 2250 + sn * 850, x * 0.8, 0);
    _lookT.set(lp.x, lp.y + 205, lp.z);
    if (snapCam || _camT.distanceToSquared(camPos) > 9e8) {
      camPos.copy(_camT); camLook.copy(_lookT); camRoll = 0; snapCam = false;
    } else {
      camPos.lerp(_camT, 1 - Math.exp(-dt * 7.5));
      camLook.lerp(_lookT, 1 - Math.exp(-dt * 10));
    }
    shake = Math.max(0, shake - dt * (2.6 + shake * 1.5));
    const sh = Math.min(1.5, shake);
    shakeX = (Math.random() * 2 - 1) * 46 * sh;
    shakeY = (Math.random() * 2 - 1) * 34 * sh;
    shakeRoll = (Math.random() * 2 - 1) * 0.018 * sh;

    camera.position.set(camPos.x + shakeX, camPos.y + shakeY, camPos.z);
    camera.up.set(0, 1, 0);
    camera.lookAt(camLook);

    const yawA = roadYaw(z + 2200), yawB = roadYaw(z - 2200);
    const pl = st.player || {};
    const rollT = clamp((yawA - yawB) * 0.26, -0.055, 0.055) - (pl.tilt || 0) * 0.022 - (pl.drift || 0) * 0.022;
    camRoll += (rollT - camRoll) * (1 - Math.exp(-dt * 4));
    camera.rotateZ(camRoll + shakeRoll);

    const aspect = W / Math.max(1, H);
    let vfov = 2 * Math.atan(Math.tan((29 * Math.PI) / 180) / aspect) * (180 / Math.PI);
    vfov = clamp(vfov, 50, 88);
    camera.fov = vfov + sn * 5.5 + (st.nitro ? 6.5 : 0);
    camera.updateProjectionMatrix();
  }
  function followWorld() {
    skyGroup.position.copy(camera.position);
    if (mountains) mountains.position.set(camera.position.x, camera.position.y - 2600, camera.position.z);
    if (weatherGroup && stRef) weatherGroup.position.set(camera.position.x, roadH(stRef.z) - 700, camera.position.z);
    if (dir) {
      dir.position.set(camera.position.x + 13000, camera.position.y + 26000, camera.position.z + 7000);
      dir.target.position.set(camera.position.x, camera.position.y - 1500, camera.position.z - 12000);
      dir.target.updateMatrixWorld();
      fill.position.set(camera.position.x - 14000, camera.position.y + 9000, camera.position.z - 6000);
      fill.target.position.set(camera.position.x, camera.position.y, camera.position.z - 5000);
      fill.target.updateMatrixWorld();
    }
  }

  /* ───────────── fx api ───────────── */
  function setFlash(kind, amount) {
    flashKind = kind; flash = Math.max(flash, amount);
    if (flashEl) {
      flashEl.style.background = kind === 'green'
        ? 'radial-gradient(ellipse at 50% 55%, rgba(60,255,170,0) 36%, rgba(40,240,160,.5) 100%)'
        : 'radial-gradient(ellipse at 50% 55%, rgba(255,60,80,0) 38%, rgba(255,40,60,.62) 100%)';
    }
  }
  function updateFlash(dt) {
    if (flash > 0) {
      flash = Math.max(0, flash - dt * 2.4);
      if (flashEl) flashEl.style.opacity = (flash * 0.85).toFixed(3);
    } else if (flashEl && flashEl.style.opacity !== '0') {
      flashEl.style.opacity = '0';
    }
  }
  World.impact = function (strength) {
    const s = Math.max(0.35, Math.min(2, strength || 1));
    shake = Math.max(shake, s);
    setFlash('red', 0.35 * s);
    burst('spark');
  };
  World.flashGood = function () {
    setFlash('green', 0.28);
    burst('coin');
  };
  World.burst = function (kind) { burst(kind || 'spark'); };
  function burst(kind) {
    const px = playerPos.x, py = playerPos.y, pz = playerPos.z;
    if (kind === 'spark') {
      for (let i = 0; i < 16; i++) {
        spawnParticle(px + (Math.random() - 0.5) * 180, py + 90 + Math.random() * 120, pz - 120 + (Math.random() - 0.5) * 120,
          (Math.random() - 0.5) * 2600, 500 + Math.random() * 2300, -500 + Math.random() * 2800,
          0.4 + Math.random() * 0.45, 120 + Math.random() * 170, Math.random() < 0.5 ? 0xffc14d : 0xff6a2a, 3200);
      }
    } else if (kind === 'dust') {
      for (let i = 0; i < 5; i++) {
        spawnParticle(px + (Math.random() - 0.5) * 220, py + 30, pz + 260 + Math.random() * 200,
          (Math.random() - 0.5) * 520, 140 + Math.random() * 260, 500 + Math.random() * 500,
          0.5 + Math.random() * 0.4, 240 + Math.random() * 160, 0xc9b089, 120);
      }
    } else if (kind === 'coin') {
      for (let i = 0; i < 10; i++) {
        spawnParticle(px + (Math.random() - 0.5) * 140, py + 140 + Math.random() * 80, pz - 60,
          (Math.random() - 0.5) * 1500, 700 + Math.random() * 1500, (Math.random() - 0.5) * 900,
          0.45 + Math.random() * 0.35, 120 + Math.random() * 120, i % 2 ? 0xffd75a : 0xfff3b0, 1400);
      }
    } else if (kind === 'crash') {
      for (let i = 0; i < 22; i++) {
        spawnParticle(px + (Math.random() - 0.5) * 250, py + 100 + Math.random() * 150, pz - 100 + (Math.random() - 0.5) * 200,
          (Math.random() - 0.5) * 3400, 600 + Math.random() * 2800, (Math.random() - 0.5) * 3000,
          0.5 + Math.random() * 0.6, 150 + Math.random() * 200, i % 3 ? 0xff8a2a : 0xffdd66, 3200);
      }
    } else {
      for (let i = 0; i < 10; i++) {
        spawnParticle(px + (Math.random() - 0.5) * 140, py + 60, pz + 200,
          (Math.random() - 0.5) * 900, 200 + Math.random() * 800, 600 + Math.random() * 900,
          0.35 + Math.random() * 0.3, 150 + Math.random() * 100, 0x4fd8ff, 400);
      }
    }
  }

  /* ───────────── resize / quality / env ───────────── */
  function resize() {
    if (!renderer) return;
    W = Math.max(1, window.innerWidth);
    H = Math.max(1, window.innerHeight);
    const base = Math.min(window.devicePixelRatio || 1, 2);
    dpr = Math.max(0.5, base * scaleMul);
    renderer.setPixelRatio(dpr);
    renderer.setSize(W, H, false);
    if (camera) {
      camera.aspect = W / H;
      camera.updateProjectionMatrix();
    }
  }
  World.resize = resize;
  World.setScale = function (s) {
    if (Math.abs(s - scaleMul) < 0.02) return;
    scaleMul = s;
    resize();
  };
  function applyQualityParams() {
    if (quality === 'low') { drawDist = 48000; roadStep = 2000; roadRows = 48; propDist = 26000; }
    else if (quality === 'mid') { drawDist = 66000; roadStep = 1700; roadRows = 60; propDist = 36000; }
    else { drawDist = 84000; roadStep = 1400; roadRows = 74; propDist = 48000; }
  }
  World.setQuality = function (q) {
    q = q === 'low' || q === 'mid' ? q : 'high';
    if (q === quality && roadGeo) return;
    quality = q;
    applyQualityParams();
    if (!scene) return;
    buildRoadGeo();
    initWeather();
    applyLights();
    if (stRef) snapCam = false;
  };
  function clearCars() {
    for (const g of activeCars) if (g.parent === scene) scene.remove(g);
    activeCars = new Set();
    carPool.clear();
    policeMat = null;
  }
  function clearPickupFx() {
    for (const g of pickupActive) {
      g.visible = false;
      const t = g.userData.type || 'coin';
      (pickupPool[t] || (pickupPool[t] = [])).push(g);
    }
    pickupActive = new Set();
    for (const g of hazardActive) {
      g.visible = false;
      const t = g.userData.hazardType || 'cone';
      (hazardPool[t] || (hazardPool[t] = [])).push(g);
    }
    hazardActive = new Set();
  }
  World.setEnv = function (id) {
    envId = Art.ENVS[id] ? id : 'coast';
    env = Art.envById(envId);
    const lanes = env.lanes === 6 ? 6 : 4;
    ROAD_W = (lanes * LANE_W) / 2;
    World.ROAD_W = ROAD_W;
    World.LANES = lanes;
    if (markTex) { markTex.dispose(); markTex = null; }
    if (asphaltTex) { asphaltTex.dispose(); asphaltTex = null; }
    markTex = makeMarkTex(lanes, env.trafficMode === 'mixed');
    asphaltTex = makeAsphaltTex(lanes);
    roadShape = Object.assign({}, env.roadShape || { a: 760, fa: 0.000105, b: 155, fb: 0.000305, ph: 2.0, ha: 190, hfa: 0.000085, hb: 64, hfb: 0.000265, hph: 1.2 });
    if (!scene) return;
    groundOuter = env.groundOuter != null ? env.groundOuter
      : env.sea ? -320
      : env.id === 'mountain' ? 1500
      : env.id === 'desert' ? 220
      : env.id === 'forest' ? 720
      : env.id === 'coast' ? 420 : 0;
    snapCam = true;
    applyLights();
    buildSky();
    buildAurora();
    buildMountains();
    buildFarFloor();
    clearProps();
    buildRoadGeo();
    initWeather();
    clearPickupFx();
    if (heli) { heli.visible = false; if (heliSpot) heliSpot.material.opacity = 0; }
  };
  World.env = () => env;
  World.dimensions = () => ({ W, H, horizonY: H * 0.42 });
  World.isReady = () => !!renderer;
  World.debug = () => {
    if (!renderer) return null;
    let billboards = 0;
    for (const sl of propSlots.values()) if (sl.type === 'billboard') billboards++;
    return {
      calls: renderer.info.render.calls, tris: renderer.info.render.triangles,
      geos: renderer.info.memory.geometries, tex: renderer.info.memory.textures,
      props: propSlots.size, billboards, cars: activeCars.size,
      lanes: World.LANES, roadW: ROAD_W, env: envId, weather: env.weather || null,
      aurora: !!(auroraGroup && auroraGroup.children.length),
      ghost: playerGhost, ghostMeshes: ghostMeshes.length,
      ghostAura: !!(ghostAura && ghostAura.visible),
      ghostOpacity: ghostMeshes.length ? ghostMeshes[0].material.opacity : 0,
      playerVisible: !!(playerRoot && playerRoot.visible),
      playerY: playerRoot ? playerRoot.position.y : 0,
      playerPitch: playerRoot ? playerRoot.rotation.x : 0,
      playerJump: lastPlayerJump
    };
  };
  // footprint audit: how far every visible prop stays from the tarmac edge (world units, >0 means clear)
  World.auditProps = function () {
    const box = new THREE.Box3();
    const tmp = new THREE.Box3();
    const worst = {};
    for (const [key, slot] of propSlots) {
      const g = slot.g;
      g.updateMatrixWorld(true);
      box.makeEmpty();
      // only solid geometry counts: glow sprites and additive ground light pools are skipped
      g.traverse((o) => {
        if (!o.isMesh || o.isSprite) return;
        if (o.material && (o.material.blending === THREE.AdditiveBlending || o.userData.noAudit)) return;
        tmp.setFromObject(o);
        box.union(tmp);
      });
      if (box.isEmpty()) continue;
      // evaluate the centreline over the prop's z-range so curved sections are covered too
      let clearance = Infinity;
      const z0 = box.min.z, z1 = box.max.z;
      for (let i = 0; i <= 4; i++) {
        const zz = z0 + (z1 - z0) * (i / 4);
        const s = -zz;
        const cx = centerX(s);
        const c = slot.side > 0 ? (box.min.x - (cx + ROAD_W)) : ((cx - ROAD_W) - box.max.x);
        if (c < clearance) clearance = c;
      }
      const rec = worst[slot.type] || (worst[slot.type] = { min: Infinity, count: 0, key: '' });
      rec.count++;
      if (clearance < rec.min) { rec.min = clearance; rec.key = key; }
    }
    return worst;
  };

  World.reset = function () {
    shake = 0; flash = 0; lastPlayerJump = 0;
    for (const p of particles) { p.life = 0; p.sp.visible = false; p.sp.material.opacity = 0; }
    clearPickupFx();
    clearCars();
    for (const c of (stRef && stRef.traffic) ? stRef.traffic : []) c._wg = null;
    snapCam = true;
    if (flashEl) flashEl.style.opacity = '0';
  };

  /* ───────────── init ───────────── */
  World.init = function (cv) {
    if (renderer) return;
    canvas = cv || document.getElementById('stage');
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    } catch (e) {
      renderer = null;
      return;
    }
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.22;
    renderer.autoClear = true;
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(62, 1, 40, 260000);
    scene.add(camera);
    asphaltTex = makeAsphaltTex(4);
    markTex = makeMarkTex(4, false);
    skyGroup = new THREE.Group();
    scene.add(skyGroup);
    initParticles();
    playerRoot = new THREE.Group();
    scene.add(playerRoot);
    buildHeli();
    applyQualityParams();
    scaleMul = 1;
    resize();
    ensureFlashEl();
    World.setEnv(envId);
    // try to lock quality params used by boot/ui
    if (document.body) document.body.classList.add('webgl-on');
  };

  /* ───────────── frame ───────────── */
  World.render = function (st) {
    if (!renderer || !scene) return;
    stRef = st;
    const dt = clamp(st.dt || 0.016, 0.001, 0.05);
    time += dt;
    const z = st.z;

    updateRoad(z);
    if (st.attract) {
      if (playerRoot) playerRoot.visible = false;
    } else {
      if (playerRoot) playerRoot.visible = true;
      updatePlayer(st, dt);
    }
    if (auroraGroup) {
      for (let i = 0; i < auroraGroup.children.length; i++) {
        const m = auroraGroup.children[i];
        m.position.x = (i - 1.5) * 15000 + Math.sin(time * 0.07 + i * 1.3) * 4200;
        m.material.opacity = (m.userData.baseOp || 0.25) + Math.sin(time * 0.32 + i * 1.7) * 0.07;
      }
    }
    updateTraffic(st.traffic || [], dt);
    updatePickups(st.pickups || [], dt);
    updateHazards(st.hazards || [], dt);
    updateProps(z);
    updateHeli(st, dt);
    updateCamera(st, dt);
    updateWeather(dt);
    updateParticles(dt);
    followWorld();
    updateFlash(dt);

    // police lightbar strobe
    if (policeMat) {
      const on = Math.floor(time * 3.4) % 2 === 0;
      const half = Math.floor(time * 6.8) % 2 === 0;
      if (half) {
        policeMat.red.color.setHex(on ? 0xff2a3a : 0x3a0508);
        policeMat.blue.color.setHex(on ? 0x102a4a : 0x2a7bff);
      } else {
        policeMat.red.color.setHex(on ? 0x102a4a : 0x2a7bff);
        policeMat.blue.color.setHex(on ? 0x3a0508 : 0xff2a3a);
      }
      policeMat = null;
    }
    renderer.render(scene, camera);
  };
})();
