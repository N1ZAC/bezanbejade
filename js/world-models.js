/* ═══════════════════════════════════════════════════════════
   شتاب — models: low-poly 3D vehicles, pickups, hazards, props
   (used by the Three.js world renderer)
   ═══════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const G = window.G;
  const THREE = window.THREE;
  if (!THREE) return;
  const Models = (G.Models = {});

  /* ───────────── materials ───────────── */
  const paints = new Map();
  Models.paint = function (color) {
    let m = paints.get(color);
    if (!m) {
      m = new THREE.MeshPhongMaterial({ color: new THREE.Color(color), shininess: 78, specular: 0x777777 });
      paints.set(color, m);
    }
    return m;
  };
  const L = (color, opts) => new THREE.MeshLambertMaterial(Object.assign({ color: new THREE.Color(color) }, opts || {}));
  const B = (color, opts) => new THREE.MeshBasicMaterial(Object.assign({ color: new THREE.Color(color) }, opts || {}));

  const M = (Models.mats = {
    glass: new THREE.MeshPhongMaterial({ color: 0x0b121b, shininess: 90, specular: 0x2b3d55, transparent: true, opacity: 0.95 }),
    dark: L(0x15171c),
    tire: L(0x0d0e11),
    hub: new THREE.MeshPhongMaterial({ color: 0x8f96a1, shininess: 70, specular: 0xb8c4d4 }),
    chrome: new THREE.MeshPhongMaterial({ color: 0xb3bcc7, shininess: 110, specular: 0xf2f6fb }),
    head: B(0xfff3c4),
    tail: B(0xff2a33),
    tailDim: B(0x7a1218),
    amber: B(0xffa726),
    cyan: B(0x38f2ff),
    red: B(0xff3355),
    blue: B(0x2a7bff),
    white: B(0xffffff),
    rim: L(0x8b919b),
    plate: L(0xe9edf1),
    plateY: L(0xe7b02a),
    trunk: L(0x6b4a2e),
    palmLeaf: L(0x2f8f4e, { side: THREE.DoubleSide }),
    pine: new THREE.MeshPhongMaterial({ color: 0x1d5a3a, flatShading: true, shininess: 6, specular: 0x1a2a22 }),
    snow: new THREE.MeshPhongMaterial({ color: 0xf2f6fa, flatShading: true, shininess: 30, specular: 0x99aabb }),
    bush: new THREE.MeshPhongMaterial({ color: 0x2f7a44, flatShading: true, shininess: 6, specular: 0x1a2a22 }),
    cactus: new THREE.MeshPhongMaterial({ color: 0x3f8a58, flatShading: true, shininess: 10, specular: 0x223322 }),
    rock: new THREE.MeshPhongMaterial({ color: 0x7b746c, flatShading: true, shininess: 4, specular: 0x222222 })
  });

  const GEO = (Models.geo = {});
  function cached(key, make) {
    if (!GEO[key]) GEO[key] = make();
    return GEO[key];
  }
  function box(w, h, d) { return cached('b' + w + '_' + h + '_' + d, () => new THREE.BoxGeometry(w, h, d)); }
  function cylG(rt, rb, h, seg) { return cached('c' + rt + '_' + rb + '_' + h + '_' + seg, () => new THREE.CylinderGeometry(rt, rb, h, seg)); }
  function coneG(r, h, seg) { return cached('k' + r + '_' + h + '_' + seg, () => new THREE.ConeGeometry(r, h, seg)); }

  function mesh(geo, mat, x, y, z) {
    const m = new THREE.Mesh(geo, mat);
    if (x !== undefined) m.position.set(x, y || 0, z || 0);
    return m;
  }

  /* ───────────── canvas textures ───────────── */
  const TEX = (Models.tex = {});
  function canvasTex(key, w, h, draw, opts) {
    if (TEX[key]) return TEX[key];
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    if (opts && opts.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
    t.anisotropy = 2;
    TEX[key] = t;
    return t;
  }
  Models.glowTex = () => canvasTex('glow', 64, 64, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.35, 'rgba(255,255,255,.55)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
  Models.blobTex = () => canvasTex('blob', 64, 64, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    gr.addColorStop(0, 'rgba(0,0,0,.62)');
    gr.addColorStop(0.6, 'rgba(0,0,0,.34)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
  const blobMat = () => new THREE.MeshBasicMaterial({ map: Models.blobTex(), transparent: true, depthWrite: false, opacity: 0.85 });
  const glowMat = (color) => new THREE.SpriteMaterial({ map: Models.glowTex(), color: new THREE.Color(color), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  Models.glowSprite = function (color, scale) {
    const s = new THREE.Sprite(glowMat(color));
    s.scale.set(scale, scale, 1);
    return s;
  };
  function blobShadow(w, l) {
    const m = new THREE.Mesh(cached('blob', () => new THREE.PlaneGeometry(1, 1)), blobMat());
    m.rotation.x = -Math.PI / 2;
    m.scale.set(w * 1.28, l * 1.16, 1);
    m.position.y = 6;
    m.renderOrder = 1;
    return m;
  }

  /* ───────────── car dimensions & build helpers ───────────── */
  Models.CAR_DIMS = {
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

  const unitBox = () => cached('ub1', () => new THREE.BoxGeometry(1, 1, 1));

  // box with explicit size + position (+ optional rotations)
  function bx(g, mat, w, h, d, x, y, z, rx, ry, rz) {
    const m = new THREE.Mesh(unitBox(), mat);
    m.scale.set(w, h, d);
    m.position.set(x || 0, y || 0, z || 0);
    if (rx) m.rotation.x = rx;
    if (ry) m.rotation.y = ry;
    if (rz) m.rotation.z = rz;
    g.add(m);
    return m;
  }
  // beam between two points in the Z-Y plane at lateral position x
  function bar(g, mat, x, y1, z1, y2, z2, thick, wide) {
    const dy = y2 - y1, dz = z2 - z1;
    const len = Math.sqrt(dy * dy + dz * dz) + 4;
    const m = bx(g, mat, wide || thick, thick, len, x, (y1 + y2) / 2, (z1 + z2) / 2);
    m.rotation.x = Math.atan2(-dy, dz);
    return m;
  }
  // cylinder with its axis along Z (front/back)
  function cylZ(g, mat, r, len, x, y, z, seg) {
    const geo = cached('cz' + Math.round(r) + '_' + Math.round(len) + '_' + (seg || 16), () => new THREE.CylinderGeometry(r, r, len, seg || 16));
    const m = new THREE.Mesh(geo, mat);
    m.rotation.x = Math.PI / 2;
    m.position.set(x, y, z);
    g.add(m);
    return m;
  }
  // side silhouette [z, y] extruded across the width (front = -Z, rear = +Z)
  function extrudeSide(pts, width, bevel, bs) {
    const sh = new THREE.Shape();
    sh.moveTo(-pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) sh.lineTo(-pts[i][0], pts[i][1]);
    sh.closePath();
    const b = bevel === undefined ? 10 : bevel;
    const depth = Math.max(6, width - b * 2);
    const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b * 0.9, bevelSegments: bs || 2, curveSegments: 2 });
    g.translate(0, 0, -depth / 2);
    g.rotateY(Math.PI / 2);
    return g;
  }
  // wheel: tire + rim + center cap
  function wheelAt(g, x, y, z, r, ww, hubRatio, capMat) {
    const tg = cached('ct' + Math.round(r) + '_' + Math.round(ww), () => new THREE.CylinderGeometry(r, r, ww, 18));
    const t = new THREE.Mesh(tg, M.tire);
    t.rotation.z = Math.PI / 2;
    t.position.set(x, y, z);
    g.add(t);
    const s = Math.sign(x) || 1;
    const hr = r * (hubRatio || 0.58);
    const hg = cached('chr' + Math.round(hr), () => new THREE.CylinderGeometry(hr, hr, 1, 18));
    const h = new THREE.Mesh(hg, M.rim);
    h.scale.y = 8;
    h.rotation.z = Math.PI / 2;
    h.position.set(x + s * (ww * 0.5 - 2), y, z);
    g.add(h);
    const cr = Math.max(8, Math.round(hr * 0.36));
    const cg = cached('cc' + cr, () => new THREE.CylinderGeometry(cr, cr, 1, 12));
    const c = new THREE.Mesh(cg, capMat || M.dark);
    c.scale.y = 5;
    c.rotation.z = Math.PI / 2;
    c.position.set(x + s * (ww * 0.5 + 2), y, z);
    g.add(c);
  }
  // wheel-arch ring sitting above a wheel
  function archAt(g, mat, x, y, z, radius, tube) {
    const key = 'ar' + Math.round(radius) + '_' + Math.round(tube);
    const geo = cached(key, () => new THREE.TorusGeometry(radius, tube, 6, 14, Math.PI));
    const m = new THREE.Mesh(geo, mat);
    m.rotation.y = Math.PI / 2;
    m.position.set(x, y, z);
    g.add(m);
    return m;
  }
  // simple door handles on both sides
  function handles(g, mat, x, y, z) {
    for (const s of [-1, 1]) {
      bx(g, mat, 24, 6, 6, s * x, y, z - 44);
      bx(g, mat, 24, 6, 6, s * x, y, z + 62);
    }
  }
  // amber side markers
  function markers(g, x, y, z) {
    for (const s of [-1, 1]) bx(g, M.amber, 5, 8, 18, s * x, y, z);
  }

  /* legacy helpers kept for truck / bus */
  function extrudedCarProfile(pts, width, bevel) {
    const sh = new THREE.Shape();
    sh.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) sh.lineTo(pts[i][0], pts[i][1]);
    sh.closePath();
    const b = bevel || 10;
    const depth = Math.max(6, width - b * 2);
    const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: b, bevelSize: b * 0.9, bevelSegments: 1, curveSegments: 1 });
    g.translate(0, 0, -depth / 2);
    g.rotateY(Math.PI / 2);
    return g;
  }
  function wheels(group, Wd, Ln, H, r, zFront, zRear, dually) {
    const ww = Math.max(34, Wd * 0.14);
    const wg = cached('wh' + Math.round(r), () => new THREE.CylinderGeometry(r, r, 1, 14));
    const hg = cached('hub' + Math.round(r), () => new THREE.CylinderGeometry(r * 0.56, r * 0.56, 1, 10));
    const xs = [-(Wd / 2 - ww * 0.32), Wd / 2 - ww * 0.32];
    const zs = [zFront, zRear];
    for (const x of xs) for (const z of zs) {
      const w = mesh(wg, M.tire, x, r, z);
      w.scale.y = ww; w.rotation.z = Math.PI / 2;
      group.add(w);
      const h = mesh(hg, M.hub, x + Math.sign(x) * 2, r, z);
      h.scale.y = ww + 4; h.rotation.z = Math.PI / 2;
      group.add(h);
      if (dually && z === zRear) {
        const w2 = mesh(wg, M.tire, x - Math.sign(x) * ww * 0.9, r, z);
        w2.scale.y = ww; w2.rotation.z = Math.PI / 2;
        group.add(w2);
      }
    }
  }
  function addLights(group, Wd, Ln, H, noseY, tailY) {
    const hw = Wd * 0.19, hh = Math.max(22, H * 0.075);
    const hg = cached('hl', () => new THREE.BoxGeometry(1, 1, 1));
    for (const s of [-1, 1]) {
      const hl = mesh(hg, M.head, s * Wd * 0.31, noseY, -Ln / 2 - 3);
      hl.scale.set(hw, hh, 16); group.add(hl);
      const tl = mesh(hg, M.tail, s * Wd * 0.31, tailY, Ln / 2 + 3);
      tl.scale.set(hw * 1.05, hh * 0.9, 16); group.add(tl);
    }
  }

  /* ═══════════════════════════════════════════════════════════
     V6 CAR DESIGN KIT + four Iranian cars redesigned from photos
     (front = -Z, rear = +Z; x = ±width, y = up from road)
     ═══════════════════════════════════════════════════════════ */
  // double-sided flat polygon (fan) for glass, trims and shaped lenses
  function poly(g, mat, pts) {
    const pos = [];
    for (let i = 1; i < pts.length - 1; i++) {
      const a = pts[0], b = pts[i], c = pts[i + 1];
      pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
      pos.push(a[0], a[1], a[2], c[0], c[1], c[2], b[0], b[1], b[2]);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat);
    g.add(m);
    return m;
  }
  // flat panel mirrored on both sides of the car; pts = [[z, y], ...]
  function sidePoly(g, mat, xoff, pts) {
    for (const s of [-1, 1]) poly(g, mat, pts.map((p) => [s * xoff, p[1], p[0]]));
  }
  // sloped quad across the width (windscreen / rear glass), pushed outward along its own normal
  function slopeQuad(g, mat, zA, yA, wA, zB, yB, wB, off) {
    const ez = zB - zA, ey = yB - yA, L = Math.hypot(ez, ey) || 1;
    let nz = -ey / L, ny = ez / L;
    const zm = (zA + zB) / 2;
    if ((nz > 0) !== (zm > 0)) { nz = -nz; ny = -ny; }
    const o = off || 2;
    const az = zA + nz * o, ay = yA + ny * o, bz = zB + nz * o, by = yB + ny * o;
    poly(g, mat, [
      [-wA / 2, ay, az], [wA / 2, ay, az], [wB / 2, by, bz], [-wB / 2, by, bz]
    ]);
  }
  // wheel-arch cut-out pushed into the bottom contour of a side profile (going rear -> front)
  function archCut(pts, zc, yc, rad, baseY, n) {
    const s = Math.max(-1, Math.min(1, (baseY - yc) / rad));
    const t0 = Math.asin(s), t1 = Math.PI - t0;
    for (let i = 0; i <= n; i++) {
      const th = t0 + ((t1 - t0) * i) / n;
      pts.push([zc + Math.cos(th) * rad, yc + Math.sin(th) * rad]);
    }
    return pts;
  }
  // cylinder whose axis is X (wheels, dishes, hubcaps, well liners)
  function discX(g, mat, rad, thick, x, y, z, seg) {
    const key = 'dx' + Math.round(rad * 2) + '_' + thick + '_' + (seg || 14);
    const geo = cached(key, () => new THREE.CylinderGeometry(rad, rad, thick, seg || 14));
    const m = new THREE.Mesh(geo, mat);
    m.rotation.z = Math.PI / 2;
    m.position.set(x, y, z);
    g.add(m);
    return m;
  }
  // complete wheel: tyre + hubcap or spoked alloy
  function wheel2(g, s, x, y, z, r, ww, kind) {
    const tg = cached('w2t' + Math.round(r) + '_' + Math.round(ww), () => new THREE.CylinderGeometry(r, r, ww, 20));
    const t = new THREE.Mesh(tg, M.tire);
    t.rotation.z = Math.PI / 2;
    t.position.set(x, y, z);
    g.add(t);
    const xf = x + s * (ww * 0.5);
    if (kind === 'hubcap') {
      discX(g, M.dark, r * 0.63, 3, xf + s * 0.6, y, z, 16);
      discX(g, M.chrome, r * 0.54, 4, xf + s * 2.2, y, z, 18);
      discX(g, M.chrome, r * 0.18, 4, xf + s * 4.6, y, z, 10);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.4;
        bx(g, M.dark, 1.6, r * 0.2, 4, xf + s * 4.4, y + Math.cos(a) * r * 0.36, z + Math.sin(a) * r * 0.36, a);
      }
    } else {
      discX(g, M.hub, r * 0.67, 4, xf - s * 0.8, y, z, 18);
      discX(g, M.dark, r * 0.57, 3, xf + s * 1.6, y, z, 16);
      const nSp = kind === 'spoke5' ? 5 : kind === 'spoke7' ? 7 : 6;
      const d = r * 0.31;
      for (let i = 0; i < nSp; i++) {
        const a = (i / nSp) * Math.PI * 2 + 0.35;
        bx(g, M.hub, 3.6, r * 0.57, kind === 'spoke7' ? 7.5 : 9.5, xf + s * 3.2, y + Math.cos(a) * d, z + Math.sin(a) * d, a);
      }
      discX(g, M.hub, r * 0.18, 5, xf + s * 4.4, y, z, 10);
    }
  }
  // tyre + arch lip + dark well liner at a corner (both sides)
  function axle4(g, paint, hw, y, zF, zR, r, ww, R, kind, lipMat) {
    for (const s of [-1, 1]) {
      for (const z of [zF, zR]) {
        wheel2(g, s, s * (hw - Math.round(ww * 0.5) - 1), y, z, r, ww, kind);
        discX(g, M.dark, R + 3, 8, s * (hw - 20), y, z, 20);       // dark wheel well
        archAt(g, lipMat || paint, s * (hw + 0.6), y, z, R + 1.5, 3.3); // painted arch lip
      }
    }
  }
  // licence plate with dark recess
  function addPlate(g, mat, w, h, x, y, z, front) {
    const s = front ? -1 : 1;
    bx(g, M.dark, w + 8, h + 6, 4, x, y, z);
    bx(g, mat, w, h, 3, x, y, z + s * 3);
    bx(g, M.dark, w * 0.5, 2.4, 1.4, x + w * 0.08, y, z + s * 4.8);
    bx(g, M.dark, w * 0.15, h * 0.46, 1.4, x - w * 0.35, y, z + s * 4.8);
  }
  // side glass with dark rubber surround (trim = big polygon, glass = inset polygon)
  function glassSide(g, xoff, trimPts, glassPts) {
    sidePoly(g, M.dark, xoff + 1.2, trimPts);
    sidePoly(g, M.glass, xoff + 2.6, glassPts);
  }
  // windscreen or hatch glass with surround
  function glassSlope(g, zA, yA, wA, zB, yB, wB, b) {
    const bulge = 0.9 * (b || 8); // extrude bevel pushes the prism wall outward by 0.9 * bevel
    slopeQuad(g, M.dark, zA, yA, wA + 12, zB, yB, wB + 12, bulge + 2.0);
    slopeQuad(g, M.glass, zA + (zB - zA) * 0.05, yA + (yB - yA) * 0.05 + (yB > yA ? 2 : -2), wA - 8,
      zB - (zB - zA) * 0.05, yB - (yB - yA) * 0.05 - (yB > yA ? 2 : -2), wB - 8, bulge + 3.4);
  }
  // small door mirror (paint housing + dark base and mirror face)
  function mirrorAt(g, hw, y, z, housingMat) {
    for (const s of [-1, 1]) {
      bx(g, M.dark, 12, 5, 7, s * (hw + 4), y - 4, z);
      bx(g, housingMat, 23, 14, 13, s * (hw + 12), y, z);
      bx(g, M.dark, 16, 9, 2, s * (hw + 12), y, z + 7.2);
    }
  }

  /* ── پیکان (Hillman Hunter): سدان کلاسیک با جلوپنجرهٔ کرومی و چراغ‌های مستطیلی دوتایی ── */
  function buildPaykan(color) {
    const D = Models.CAR_DIMS.paykan;
    const W = D.w, Ln = D.len, H = D.h, hw = W / 2;
    const g = new THREE.Group();
    const paint = Models.paint(color);
    const wheelR = 46, zF = -186, zR = 184, archR = 56;

    // lower body shell with real wheel-arch cut-outs
    const hull = [
      [-272, 42], [-288, 48], [-298, 62], [-300, 86], [-297, 110], [-286, 122],
      [-220, 128], [-150, 133], [-128, 136],
      [122, 140], [268, 141], [288, 137], [296, 124],
      [297, 88], [293, 60], [280, 42]
    ];
    archCut(hull, zR, wheelR, archR, 42, 10);
    archCut(hull, zF, wheelR, archR, 42, 10);
    g.add(new THREE.Mesh(extrudeSide(hull, W, 8, 2), paint));

    // paint-coloured greenhouse prism
    const cabW = W * 0.86, cx = cabW / 2;
    g.add(new THREE.Mesh(extrudeSide([[-126, 136], [-60, 202], [76, 203], [138, 140]], cabW, 8, 2), paint));
    // side windows: chrome frames + glass + vent-window divider
    sidePoly(g, M.chrome, cx + 1.2, [[-108, 140], [-66, 195], [-5, 196], [-5, 140]]);
    sidePoly(g, M.glass, cx + 2.6, [[-103, 143], [-63, 192], [-9, 193], [-9, 143]]);
    sidePoly(g, M.chrome, cx + 1.2, [[-2, 140], [-2, 196], [48, 197], [82, 190], [118, 150], [124, 140]]);
    // rear door glass (separate so both frames render cleanly)
    sidePoly(g, M.glass, cx + 2.6, [[3, 143], [3, 192], [46, 193], [78, 186], [111, 148], [116, 143]]);
    for (const s of [-1, 1]) {
      bx(g, M.chrome, 3, 48, 4, s * (cx + 3.0), 167, -78);         // vent-window divider
      bx(g, M.chrome, 4, 5, 142, s * (cx - 3), 204, 10);            // drip rail
      bx(g, M.chrome, 4, 5, 262, s * (hw + 1), 142, 12);            // belt-line chrome
      bx(g, M.chrome, 4, 4, 510, s * (hw + 0.8), 118, 2);           // body side trim
      bx(g, M.chrome, 4, 4, 430, s * (hw + 0.8), 52, 0);            // rocker trim
      bx(g, M.chrome, 26, 6, 6, s * (hw + 2.4), 128, -24);          // handles
      bx(g, M.chrome, 26, 6, 6, s * (hw + 2.4), 128, 68);
      bx(g, M.dark, 1.6, 66, 2.2, s * (hw + 0.9), 96, -8);          // door seams
      bx(g, M.dark, 1.6, 66, 2.2, s * (hw + 0.9), 96, 62);
    }
    // windscreen + rear glass (chrome-framed)
    slopeQuad(g, M.chrome, -125, 137, 182, -62, 200, 156, 9.2);
    slopeQuad(g, M.glass, -122, 140, 170, -65, 197, 146, 10.6);
    slopeQuad(g, M.chrome, 134, 142, 174, 81, 199, 152, 9.2);
    slopeQuad(g, M.glass, 132, 145, 162, 83, 196, 142, 10.6);
    mirrorAt(g, hw, 143, -106, M.chrome);
    markers(g, hw + 2, 92, -166);

    // wheels: tall sidewall tyres + chrome hubcaps
    axle4(g, paint, hw, wheelR, zF, zR, wheelR, 28, archR, 'hubcap', paint);

    // front: chrome bumper, over-riders, slatted grille, twin rectangular lamps per side
    bx(g, M.chrome, W + 6, 24, 22, 0, 58, -309);
    bx(g, M.dark, W * 0.84, 5, 4, 0, 63, -320);
    for (const s of [-1, 1]) {
      bx(g, M.chrome, 14, 54, 16, s * 64, 79, -314);
      bx(g, M.dark, 15, 9, 18, s * 64, 105, -314);
    }
    addPlate(g, M.plateY, 52, 13, 0, 54, -320, true);
    // grille
    bx(g, M.dark, 132, 44, 12, 0, 99, -301);
    for (let i = -3; i <= 3; i++) bx(g, M.chrome, 5, 37, 8, i * 18, 99, -307);
    bx(g, M.chrome, 138, 5, 12, 0, 122, -302);
    bx(g, M.chrome, 138, 5, 12, 0, 76, -302);
    bx(g, M.chrome, 7, 50, 12, -67, 99, -302);
    bx(g, M.chrome, 7, 50, 12, 67, 99, -302);
    // headlamp clusters (chrome-framed twin rectangular lamps + amber corner)
    for (const s of [-1, 1]) {
      bx(g, M.dark, 54, 31, 10, s * 97, 101, -301);
      bx(g, M.head, 20, 24, 8, s * 85, 101, -306);
      bx(g, M.head, 15, 24, 8, s * 110, 101, -306);
      bx(g, M.chrome, 58, 4, 11, s * 97, 118.5, -302);
      bx(g, M.chrome, 58, 4, 11, s * 97, 83.5, -302);
      bx(g, M.chrome, 4, 38, 11, s * 69, 101, -302);
      bx(g, M.chrome, 4, 38, 11, s * 125, 101, -302);
      bx(g, M.chrome, 3, 31, 10, s * 98, 101, -303);
      bx(g, M.amber, 10, 12, 8, s * 113, 77, -304);
    }
    bar(g, M.chrome, 0, 122.5, -282, 135, -134, 3, 5);

    // rear: chrome bumper, horizontal lamps in chrome frames, trunk trim, exhaust
    bx(g, M.chrome, W + 6, 24, 22, 0, 58, 309);
    bx(g, M.dark, W * 0.84, 5, 4, 0, 63, 320);
    for (const s of [-1, 1]) {
      bx(g, M.chrome, 14, 54, 16, s * 64, 79, 314);
      bx(g, M.dark, 15, 9, 18, s * 64, 105, 314);
      bx(g, M.chrome, 66, 32, 12, s * 88, 111, 300);
      bx(g, M.tail, 38, 20, 8, s * 80, 111, 307);
      bx(g, M.amber, 17, 20, 8, s * 105, 111, 307);
    }
    bx(g, M.chrome, 152, 5, 9, 0, 132, 301);
    addPlate(g, M.plateY, 52, 13, 0, 108, 301, false);
    bx(g, M.chrome, 20, 5, 5, 0, 132, 304);
    cylZ(g, M.dark, 7, 40, -72, 36, 318, 12);

    g.add(blobShadow(W, Ln));
    g.userData.dims = { w: W, len: Ln, h: H };
    return g;
  }

  /* ── پراید (SAIPA Pride 131): سدان شهری با چراغ‌های مستطیلی، جلوپنجرهٔ مشکی باریک و رینگ هفت‌پره ── */
  function buildPride(color) {
    const D = Models.CAR_DIMS.pride;
    const W = D.w, Ln = D.len, H = D.h, hw = W / 2;
    const g = new THREE.Group();
    const paint = Models.paint(color);
    const wheelR = 45, zF = -176, zR = 172, archR = 55;

    const hull = [
      [-262, 40], [-280, 46], [-290, 58], [-292, 84], [-288, 104], [-274, 114],
      [-220, 120], [-150, 128], [-126, 133],
      [118, 138], [262, 141], [282, 136], [290, 122],
      [291, 86], [287, 58], [272, 40]
    ];
    archCut(hull, zR, wheelR, archR, 40, 10);
    archCut(hull, zF, wheelR, archR, 40, 10);
    g.add(new THREE.Mesh(extrudeSide(hull, W, 8, 2), paint));

    // upright three-box greenhouse
    const cabW = W * 0.86, cx = cabW / 2;
    g.add(new THREE.Mesh(extrudeSide([[-126, 132], [-60, 213], [74, 214], [160, 141]], cabW, 8, 2), paint));
    // front door glass
    sidePoly(g, M.dark, cx + 1.2, [[-113, 137], [-75, 201], [-4, 202], [-4, 137]]);
    sidePoly(g, M.glass, cx + 2.6, [[-108, 141], [-72, 197], [-8, 198], [-8, 141]]);
    // rear door glass + quarter (pentagon)
    sidePoly(g, M.dark, cx + 1.2, [[-4, 137], [-4, 202], [54, 203], [94, 197], [125, 164], [140, 138]]);
    sidePoly(g, M.glass, cx + 2.6, [[2, 141], [2, 198], [52, 199], [88, 193], [117, 162], [130, 143]]);
    for (const s of [-1, 1]) {
      bx(g, M.dark, 3, 60, 10, s * (cx + 1.8), 170, -4);           // black B pillar
      bx(g, M.dark, 4, 3, 244, s * (cx + 1.4), 136, 12);           // belt seal
      bx(g, M.dark, 4, 6, 304, s * (hw + 1.0), 86, 10);            // side rubbing strip
      bx(g, M.dark, 4, 8, 386, s * (hw + 0.7), 47, 0);             // sill
      bx(g, M.dark, 23, 6, 6, s * (hw + 2.4), 128, -24);           // handles
      bx(g, M.dark, 23, 6, 6, s * (hw + 2.4), 128, 68);
      bx(g, M.dark, 1.6, 66, 2.2, s * (hw + 0.9), 97, -6);         // door seams
      bx(g, M.dark, 1.6, 66, 2.2, s * (hw + 0.9), 97, 62);
    }
    // windscreen + rear glass
    glassSlope(g, -123, 136, 176, -65, 207, 152, 8);
    glassSlope(g, 154, 146, 170, 86, 204, 146, 8);
    mirrorAt(g, hw, 146, -104, M.dark);
    markers(g, hw + 2, 93, -168);

    // wheels: 7-spoke silver alloys
    axle4(g, paint, hw, wheelR, zF, zR, wheelR, 28, archR, 'spoke7', paint);
    // black mudguards behind the wheels
    for (const s of [-1, 1]) {
      bx(g, M.dark, 34, 46, 6, s * (hw - 19), 35, zR + wheelR + 9);
      bx(g, M.dark, 30, 34, 6, s * (hw - 19), 38, zF - wheelR - 9);
    }

    // front: bumper, dark lower insert, slim black grille with chrome strips + red badge
    bx(g, paint, W + 2, 34, 26, 0, 62, -292);
    bx(g, M.dark, 172, 13, 10, 0, 48, -301);
    addPlate(g, M.plate, 48, 13, 0, 67, -302, true);
    bx(g, M.dark, 88, 21, 10, 0, 100, -296);
    bx(g, M.chrome, 86, 3, 8, 0, 106, -300);
    bx(g, M.chrome, 86, 3, 8, 0, 94, -300);
    bx(g, M.tail, 15, 13, 8, 0, 100, -302);
    for (const s of [-1, 1]) {
      bx(g, M.dark, 64, 28, 10, s * 84, 101, -296, 0, s * -0.08);
      bx(g, M.head, 46, 20, 8, s * 79, 101, -301, 0, s * -0.08);
      bx(g, M.amber, 15, 20, 9, s * 114, 100, -290, 0, s * -0.46);
      bx(g, M.chrome, 48, 2.5, 8, s * 79, 111, -299, 0, s * -0.08);
    }

    // rear: rectangular lamps, plate recess on trunk, body bumper with black insert
    for (const s of [-1, 1]) {
      bx(g, M.dark, 66, 30, 10, s * 84, 112, 295);
      bx(g, M.tail, 45, 22, 8, s * 78, 112, 300);
      bx(g, M.amber, 15, 22, 8, s * 112, 111, 291, 0, s * 0.42);
      bx(g, M.white, 8, 9, 8, s * 58, 112, 300);
    }
    addPlate(g, M.plate, 52, 13, 0, 116, 297, false);
    bx(g, M.chrome, 76, 4, 6, 0, 136, 296);
    bx(g, paint, W + 2, 34, 26, 0, 62, 291);
    bx(g, M.dark, 172, 13, 10, 0, 48, 301);
    cylZ(g, M.dark, 6, 34, -62, 36, 309, 12);

    g.add(blobShadow(W, Ln));
    g.userData.dims = { w: W, len: Ln, h: H };
    return g;
  }

  /* ── پژو ۲۰۶: هاچ‌بک جمع‌وجور با کاپوت شیب‌دار، چراغ‌های گربه‌ای و چراغ‌های عقب مثلثی ── */
  function buildPe206(color) {
    const D = Models.CAR_DIMS.pe206;
    const W = D.w, Ln = D.len, H = D.h, hw = W / 2;
    const g = new THREE.Group();
    const paint = Models.paint(color);
    const wheelR = 45, zF = -178, zR = 168, archR = 56;

    const hull = [
      [-244, 40], [-262, 45], [-272, 56], [-276, 74], [-274, 92], [-264, 106],
      [-232, 116], [-176, 124], [-138, 130],
      [150, 142], [210, 146], [232, 142], [246, 128], [250, 108], [246, 86], [236, 58], [230, 40]
    ];
    archCut(hull, zR, wheelR, archR, 40, 10);
    archCut(hull, zF, wheelR, archR, 40, 10);
    g.add(new THREE.Mesh(extrudeSide(hull, W, 9, 2), paint));

    // rounded hatchback greenhouse
    const cabW = W * 0.86, cx = cabW / 2;
    g.add(new THREE.Mesh(extrudeSide([[-138, 130], [-70, 206], [22, 216], [84, 208], [226, 148]], cabW, 8.5, 2), paint));
    // 3-door side glazing: long door window + rear quarter
    sidePoly(g, M.dark, cx + 1.2, [[-119, 133], [-81, 199], [-18, 200], [-18, 133]]);
    sidePoly(g, M.glass, cx + 2.6, [[-114, 136], [-78, 195], [-22, 196], [-22, 136]]);
    sidePoly(g, M.dark, cx + 1.2, [[-18, 133], [-18, 200], [48, 200], [102, 190], [146, 167], [166, 152]]);
    sidePoly(g, M.glass, cx + 2.6, [[-14, 137], [-14, 196], [46, 196], [98, 186], [140, 163], [158, 150]]);
    for (const s of [-1, 1]) {
      bx(g, M.dark, 3.4, 62, 11, s * (cx + 1.9), 168, -18);        // black B pillar
      bx(g, M.dark, 4, 4, 236, s * (cx + 1.4), 134, 18);           // belt seal
      bx(g, M.dark, 4, 8, 310, s * (hw + 0.7), 46, 2);             // dark sill
      bx(g, M.dark, 3.6, 5, 196, s * (hw + 0.9), 86, 22);          // door rubbing strip
      bx(g, M.dark, 22, 6, 6, s * (hw + 2.4), 130, -34);           // door handle
      bx(g, M.dark, 1.6, 66, 2.2, s * (hw + 0.9), 97, -54);        // door seam
      bx(g, M.dark, 1.6, 48, 2.2, s * (hw + 0.9), 84, 128);        // quarter seam
    }
    // raked windscreen + big hatch glass, roof spoiler, wiper, antenna
    glassSlope(g, -134, 134, 180, -73, 201, 158, 8.5);
    glassSlope(g, 218, 151, 176, 93, 204, 160, 8.5);
    bx(g, paint, 178, 9, 34, 0, 213, 78, -0.2);
    bar(g, M.dark, 0, 203, 112, 190, 144, 5, 5);
    bar(g, M.dark, 44, 221, 44, 238, 58, 3, 3);
    mirrorAt(g, hw, 146, -110, paint);
    markers(g, hw + 2, 98, -184);

    // wheels: silver multi-spoke alloys with painted arch lips
    axle4(g, paint, hw, wheelR, zF, zR, wheelR, 28, archR, 'spoke7', paint);

    // front: swept cat-eye lamps lying on the fender tops
    for (const s of [-1, 1]) {
      bx(g, M.dark, 66, 23, 16, s * 88, 108, -276, -0.12, s * -0.42);
      bx(g, M.head, 54, 15, 9, s * 88, 108.5, -284, -0.12, s * -0.42);
      bx(g, M.chrome, 10, 11, 6, s * 70, 106.5, -292, -0.12, s * -0.3);
      bx(g, M.amber, 10, 12, 9, s * 123, 100, -256, 0, s * -0.66);
    }
    bx(g, M.dark, 66, 10, 10, 0, 103, -275);
    bx(g, M.chrome, 11, 10, 5, 0, 102, -280);
    // front bumper with wide dark "smile" intake + fog lamps
    bx(g, paint, W - 2, 36, 30, 0, 64, -278);
    bx(g, M.dark, 122, 20, 10, 0, 64, -292);
    bx(g, M.dark, 34, 20, 10, -88, 64, -281, 0, 0.42);
    bx(g, M.dark, 34, 20, 10, 88, 64, -281, 0, -0.42);
    for (const s of [-1, 1]) {
      cylZ(g, M.dark, 12, 8, s * 86, 64, -291, 14);
      cylZ(g, M.head, 8, 8, s * 86, 64, -294, 12);
    }
    addPlate(g, M.plate, 44, 11, 0, 65, -292, true);
    bx(g, M.dark, 216, 8, 8, 0, 45, -279);

    // rear: boomerang lamps wrapping the quarter panels
    for (const s of [-1, 1]) {
      bx(g, M.dark, 34, 46, 12, s * 97, 124, 250, 0, s * 0.3);
      bx(g, M.tail, 24, 30, 8, s * 97, 127, 254, 0, s * 0.3);
      bx(g, M.amber, 18, 12, 8, s * 97, 108, 253, 0, s * 0.3);
      bx(g, M.white, 11, 8, 8, s * 97, 124, 255, 0, s * 0.3);
      // wrap-around side triangle
      sidePoly(g, M.dark, hw + 0.5, [[214, 140], [250, 140], [256, 112], [238, 108]]);
      sidePoly(g, M.tail, hw + 1.3, [[222, 135], [245, 136], [249, 118], [236, 114]]);
    }
    bx(g, M.dark, 62, 8, 6, 0, 143, 237);                          // hatch handle strip
    bx(g, paint, W - 2, 42, 30, 0, 66, 272);
    bx(g, M.dark, 190, 20, 10, 0, 52, 289);
    addPlate(g, M.plate, 54, 13, 0, 78, 285, false);
    cylZ(g, M.chrome, 8, 30, -70, 40, 290, 12);
    cylZ(g, M.dark, 10, 12, -70, 40, 293, 12);

    g.add(blobShadow(W, Ln));
    g.userData.dims = { w: W, len: Ln, h: H };
    return g;
  }

  /* ── سمند LX: سدان میان‌رده با جلوپنجرهٔ پهن کرومی، چراغ‌های کشیده و رینگ پنج‌پره ── */
  function buildSamand(color) {
    const D = Models.CAR_DIMS.samand;
    const W = D.w, Ln = D.len, H = D.h, hw = W / 2;
    const g = new THREE.Group();
    const paint = Models.paint(color);
    const wheelR = 49, zF = -214, zR = 206, archR = 60;

    const hull = [
      [-292, 42], [-314, 48], [-324, 60], [-328, 82], [-326, 102], [-316, 116],
      [-278, 122], [-212, 130], [-146, 135],
      [118, 146], [282, 150], [304, 146], [318, 134], [322, 112], [320, 82], [312, 58], [298, 42]
    ];
    archCut(hull, zR, wheelR, archR, 42, 12);
    archCut(hull, zF, wheelR, archR, 42, 12);
    g.add(new THREE.Mesh(extrudeSide(hull, W, 10, 2), paint));

    // smooth sedan greenhouse
    const cabW = W * 0.86, cx = cabW / 2;
    g.add(new THREE.Mesh(extrudeSide([[-142, 132], [-72, 212], [10, 218], [104, 214], [206, 150]], cabW, 9, 2), paint));
    // front door glass
    sidePoly(g, M.dark, cx + 1.2, [[-120, 138], [-82, 202], [-6, 203], [-6, 138]]);
    sidePoly(g, M.glass, cx + 2.6, [[-114, 141], [-78, 198], [-10, 199], [-10, 141]]);
    // rear door glass + kinked quarter
    sidePoly(g, M.dark, cx + 1.2, [[-6, 138], [-6, 203], [60, 204], [106, 199], [143, 179], [164, 161], [182, 148]]);
    sidePoly(g, M.glass, cx + 2.6, [[-2, 141], [-2, 199], [58, 200], [102, 195], [138, 175], [158, 158], [170, 149]]);
    for (const s of [-1, 1]) {
      bx(g, M.dark, 4, 4, 258, s * (cx + 1.4), 139, 14);            // belt seal
      bx(g, M.dark, 4, 6, 404, s * (hw + 0.9), 88, 14);             // black rubbing strip
      bx(g, M.dark, 4, 8, 444, s * (hw + 0.7), 47, 0);              // sill
      bx(g, paint, 25, 6, 6, s * (hw + 2.4), 132, -28);             // body-colour handles
      bx(g, paint, 25, 6, 6, s * (hw + 2.4), 132, 82);
      bx(g, M.dark, 1.6, 66, 2.2, s * (hw + 0.9), 97, -4);          // door seams
      bx(g, M.dark, 1.6, 66, 2.2, s * (hw + 0.9), 97, 68);
      bx(g, M.dark, 1.6, 66, 2.2, s * (hw + 0.9), 97, 144);
    }
    // windscreen + rear glass
    glassSlope(g, -136, 136, 190, -78, 206, 166, 9);
    glassSlope(g, 195, 155, 182, 119, 204, 156, 9);
    mirrorAt(g, hw, 150, -108, paint);
    markers(g, hw + 2, 104, -196);

    // wheels: 5-spoke alloys + red caliper glimpse at the front axle
    axle4(g, paint, hw, wheelR, zF, zR, wheelR, 31, archR, 'spoke5', paint);
    for (const s of [-1, 1]) bx(g, M.tail, 4, 27, 11, s * (hw - 2), 51, zF - 23, 0.45);

    // front: wide chrome-slatted grille, swept lamps, bumper with dark intake + fog lamps
    bx(g, M.dark, 106, 34, 12, 0, 105, -330);
    bx(g, M.chrome, 112, 5, 12, 0, 123, -330);
    bx(g, M.chrome, 112, 5, 12, 0, 87, -330);
    bx(g, M.chrome, 7, 42, 12, -54, 105, -330);
    bx(g, M.chrome, 7, 42, 12, 54, 105, -330);
    for (const y of [96, 102, 108, 114]) bx(g, M.chrome, 100, 3.4, 8, 0, y, -334);
    bx(g, M.chrome, 18, 18, 6, 0, 105, -336);
    for (const s of [-1, 1]) {
      bx(g, M.dark, 80, 23, 16, s * 94, 113, -322, -0.2, s * -0.36);
      bx(g, M.head, 66, 14, 10, s * 94, 114, -330, -0.2, s * -0.36);
      bx(g, M.chrome, 14, 11, 6, s * 76, 111, -339, -0.2, s * -0.3);
      bx(g, M.chrome, 7, 14, 6, s * 110, 112, -332, -0.2, s * -0.36);
      bx(g, M.amber, 11, 13, 9, s * 126, 104, -310, 0, s * -0.6);
    }
    bx(g, paint, W - 3, 36, 28, 0, 62, -330);
    bx(g, M.dark, 240, 6, 4, 0, 77, -345);
    bx(g, M.dark, 114, 15, 10, 0, 52, -343);
    for (const s of [-1, 1]) {
      cylZ(g, M.dark, 12, 8, s * 84, 61, -343, 14);
      cylZ(g, M.head, 8, 8, s * 84, 61, -346, 12);
    }
    addPlate(g, M.plate, 48, 12, 0, 66, -342, true);

    // rear: wrap-around horizontal lamps, recessed plate on trunk, bumper with dark insert
    for (const s of [-1, 1]) {
      bx(g, M.dark, 86, 28, 12, s * 98, 133, 331, 0, s * 0.14);
      bx(g, M.tail, 62, 20, 8, s * 92, 133, 336, 0, s * 0.14);
      bx(g, M.amber, 15, 20, 8, s * 122, 133, 329, 0, s * 0.22);
      bx(g, M.white, 11, 11, 8, s * 70, 133, 337, 0, s * 0.14);
      sidePoly(g, M.dark, hw + 0.5, [[270, 150], [322, 143], [324, 123], [282, 127]]);
      sidePoly(g, M.tail, hw + 1.3, [[278, 144], [317, 139], [319, 129], [287, 132]]);
      bx(g, M.tail, 16, 6, 4, s * 96, 55, 341);
    }
    bx(g, M.chrome, 62, 4, 6, 0, 143, 331);
    addPlate(g, M.plate, 56, 14, 0, 121, 331, false);
    bx(g, paint, W - 3, 36, 28, 0, 62, 326);
    bx(g, M.dark, 240, 6, 4, 0, 77, 341);
    bx(g, M.dark, 110, 14, 10, 0, 51, 339);
    cylZ(g, M.chrome, 8, 30, -72, 38, 342, 12);
    cylZ(g, M.dark, 10, 10, -72, 38, 345, 12);

    g.add(blobShadow(W, Ln));
    g.userData.dims = { w: W, len: Ln, h: H };
    return g;
  }

  /* ── پاترول (Nissan Patrol Y60): شاسی‌بلند بلند و جعبه‌ای با زاپاس عقب ── */
  function buildPatrol(color) {
    const D = Models.CAR_DIMS.patrol;
    const W = D.w, Ln = D.len, H = D.h, hw = W / 2;
    const Wc = 266, hc = Wc / 2;
    const g = new THREE.Group();
    const paint = Models.paint(color);

    const hull = [
      [-318, 88], [-336, 98], [-338, 166], [-331, 185], [-312, 192], [-176, 198], [-150, 204],
      [316, 206], [334, 199], [338, 110], [322, 88]
    ];
    g.add(new THREE.Mesh(extrudeSide(hull, Wc, 11), paint));

    const cabW = Wc * 0.9;
    g.add(new THREE.Mesh(extrudeSide([[-146, 206], [-118, 289], [326, 293], [326, 208]], cabW, 8), M.glass));
    bx(g, paint, cabW * 0.97, 16, 468, 0, 294, 104);
    for (const s of [-1, 1]) {
      const px = s * (cabW / 2 - 2);
      bar(g, paint, px, 208, -142, 291, -116, 15, 13);   // A
      bar(g, paint, px, 208, -22, 293, -22, 14, 12);     // B
      bar(g, paint, px, 208, 118, 293, 118, 14, 12);     // C
      bar(g, paint, px, 208, 319, 294, 319, 18, 14);     // D
      bar(g, M.dark, s * (cabW / 2 + 2), 295, -118, 297, 326, 5, 5);
      // roof-rack rails + legs
      bx(g, M.rim, 8, 9, 390, s * 86, 311, 110);
      for (const z of [-56, 98, 252]) bx(g, M.dark, 10, 12, 12, s * 86, 302, z);
      // fender flares (chunky dark arches), running boards, moldings
      bx(g, M.dark, 20, 20, 156, s * (hw - 10), 99, -222);
      bx(g, M.dark, 20, 20, 156, s * (hw - 10), 99, 212);
      archAt(g, M.dark, s * (hw - 9), 58, -222, 69, 15);
      archAt(g, M.dark, s * (hw - 9), 58, 212, 69, 15);
      bx(g, M.dark, 20, 10, 232, s * (hw - 12), 86, -4);
      bx(g, M.dark, 4, 10, 440, s * (hc + 1), 128, 0);
      markers(g, hc + 2, 130, -196);
      bx(g, M.dark, 22, 6, 6, s * (hc + 2), 172, -52);
      bx(g, M.dark, 22, 6, 6, s * (hc + 2), 172, 52);
      bx(g, M.dark, 22, 6, 6, s * (hc + 2), 172, 168);
      // big SUV mirror
      bx(g, M.dark, 18, 8, 10, s * (hw - 2), 220, -128);
      bx(g, paint, 20, 28, 14, s * (hw + 7), 224, -132);
      bx(g, M.plate, 14, 20, 4, s * (hw + 7), 224, -138);
    }
    // roof-rack cross bars
    for (const z of [-22, 58, 138, 218]) bx(g, M.rim, 186, 7, 10, 0, 313, z);

    // wheels
    for (const s of [-1, 1]) {
      wheelAt(g, s * 119, 58, -222, 58, 46, 0.56, M.rim);
      wheelAt(g, s * 119, 58, 212, 58, 46, 0.56, M.rim);
      // mudflaps behind front and rear wheels
      bx(g, M.dark, 44, 66, 7, s * 119, 42, 272);
      bx(g, M.dark, 42, 52, 7, s * 119, 46, -274);
    }

    // front: steel bumper + bull-bar, slatted grille, rectangular lamps
    bx(g, M.chrome, 274, 24, 36, 0, 112, -346);
    for (const s of [-1, 1]) bx(g, M.chrome, 12, 72, 12, s * 56, 142, -366);
    bx(g, M.chrome, 148, 12, 12, 0, 170, -366);
    bx(g, M.chrome, 148, 10, 10, 0, 140, -366);
    bx(g, M.dark, 104, 40, 10, 0, 150, -337);
    for (let i = -2; i <= 2; i++) bx(g, M.chrome, 6, 36, 6, i * 20, 150, -342);
    bx(g, M.chrome, 112, 5, 8, 0, 172, -339);
    bx(g, M.chrome, 112, 5, 8, 0, 128, -339);
    for (const s of [-1, 1]) {
      bx(g, M.dark, 50, 34, 6, s * 102, 152, -334);
      bx(g, M.head, 44, 28, 10, s * 102, 152, -338);
      bx(g, M.amber, 16, 24, 10, s * 127, 148, -326);
    }
    bx(g, M.chrome, 162, 8, 30, 0, 92, -344);
    bx(g, M.dark, 52, 17, 4, 0, 112, -364);
    bx(g, M.plate, 44, 12, 3, 0, 112, -368);

    // rear: vertical lamps, chrome bumper, tailgate-mounted spare wheel, plate
    bx(g, M.chrome, 274, 24, 36, 0, 112, 346);
    for (const s of [-1, 1]) {
      bx(g, M.chrome, 28, 84, 6, s * 118, 162, 345);
      bx(g, M.tail, 22, 54, 8, s * 118, 174, 348);
      bx(g, M.amber, 22, 16, 8, s * 118, 138, 348);
      bx(g, M.plate, 22, 9, 8, s * 118, 125, 348);
    }
    // spare wheel on the rear door (iconic)
    bx(g, M.dark, 92, 92, 10, 44, 186, 337);
    cylZ(g, M.tire, 57, 30, 44, 186, 352, 20);
    cylZ(g, M.rim, 34, 8, 44, 186, 369, 18);
    cylZ(g, M.dark, 12, 6, 44, 186, 374, 12);
    bx(g, M.dark, 52, 17, 4, -80, 136, 337);
    bx(g, M.plate, 44, 12, 3, -80, 136, 340);
    bx(g, M.dark, 26, 8, 6, -10, 150, 338);
    cylZ(g, M.dark, 8, 36, -110, 96, 362, 12);

    g.add(blobShadow(W, Ln));
    g.userData.dims = { w: W, len: Ln, h: H };
    return g;
  }

  /* ── شتابِ ویژه: سوپراسپرت گوه‌ای با بال بزرگ، چراغ نواری و چهار اگزوز ── */
  function buildSport(color) {
    const D = Models.CAR_DIMS.sport;
    const W = D.w, Ln = D.len, H = D.h, hw = W / 2;
    const g = new THREE.Group();
    const paint = Models.paint(color);

    const hull = [
      [-322, 38], [-346, 48], [-350, 66], [-340, 84], [-306, 96], [-238, 106], [-130, 116], [-102, 124],
      [118, 130], [284, 132], [338, 138], [350, 128], [350, 70], [334, 46], [310, 38]
    ];
    g.add(new THREE.Mesh(extrudeSide(hull, W, 14), paint));

    const cabW = W * 0.8;
    g.add(new THREE.Mesh(extrudeSide([[-108, 126], [-22, 175], [84, 174], [208, 134]], cabW, 8), M.glass));
    bx(g, paint, cabW * 0.94, 13, 138, 0, 178, 31);
    // twin white racing stripes on roof + hood + rear deck
    for (const s of [-1, 1]) {
      bx(g, M.plate, 22, 3, 132, s * 22, 186, 31);
      bx(g, M.plate, 20, 3, 164, s * 20, 126.2, -180, -0.0926);
      bx(g, M.plate, 22, 3, 190, s * 22, 146, 236, -0.012);
    }
    for (const s of [-1, 1]) {
      const px = s * (cabW / 2 - 2);
      bar(g, paint, px, 128, -104, 176, -20, 12, 11);   // A
      bar(g, M.dark, px + s, 130, 32, 176, 32, 9, 9);   // B
      bar(g, paint, px, 176, 86, 136, 206, 16, 13);     // C
      // skirts, side intakes, mirror, marker
      bx(g, M.dark, 13, 16, 432, s * (hw - 4), 44, 4);
      bx(g, M.dark, 10, 46, 96, s * (hw - 2), 100, 146);
      markers(g, hw + 1, 108, -120);
      bx(g, paint, 20, 10, 12, s * (hw + 6), 136, -92);
      bx(g, M.dark, 10, 5, 8, s * (hw + 1), 134, -92);
      archAt(g, M.dark, s * (hw + 1), 48, -224, 54, 4.2);
      archAt(g, M.dark, s * (hw + 1), 48, 216, 54, 4.2);
    }
    for (const s of [-1, 1]) {
      wheelAt(g, s * 134, 48, -224, 48, 34, 0.72, M.dark);
      wheelAt(g, s * 134, 48, 216, 48, 34, 0.72, M.dark);
    }

    // big rear wing on slim pylons with endplates
    for (const s of [-1, 1]) {
      bx(g, M.dark, 10, 44, 18, s * 84, 164, 300);
      bx(g, M.dark, 6, 34, 70, s * 134, 184, 300, 0.14);
    }
    bx(g, M.dark, 8, 12, 40, 0, 170, 302);
    bx(g, paint, 276, 9, 74, 0, 184, 300, 0.14);

    // front: splitter, slim LED lamps, dark intakes
    bx(g, M.dark, 274, 10, 46, 0, 38, -338);
    for (const s of [-1, 1]) {
      bx(g, M.dark, 64, 16, 12, s * 92, 95, -330, 0.36, s * -0.45);
      bx(g, M.cyan, 54, 7, 11, s * 92, 96, -337, 0.36, s * -0.45);
      bx(g, M.dark, 46, 24, 10, s * 100, 58, -360);
      bx(g, M.chrome, 40, 4, 8, s * 100, 71, -361);
    }
    bx(g, M.dark, 88, 16, 8, 0, 60, -360);

    // rear: full-width light bar, diffuser fins, quad exhausts
    bx(g, M.dark, 250, 30, 8, 0, 130, 360);
    bx(g, M.tail, 232, 9, 8, 0, 141, 363);
    for (const s of [-1, 1]) bx(g, M.tail, 10, 34, 10, s * 104, 126, 362);
    bx(g, M.dark, 246, 30, 24, 0, 52, 353);
    for (let i = -2; i <= 2; i++) bx(g, M.dark, 6, 34, 28, i * 56, 48, 360);
    for (const x of [-94, -62, 62, 94]) cylZ(g, M.chrome, 10, 28, x, 54, 362, 14);
    bx(g, M.dark, 48, 17, 4, 0, 104, 364);
    bx(g, M.plate, 40, 12, 3, 0, 104, 367);

    g.add(blobShadow(W, Ln));
    g.userData.dims = { w: W, len: Ln, h: H };
    return g;
  }

  /* ── خودروی پلیس (بر پایهٔ سمند با رنگ‌آمیزی پلیس و چراغ گردان) ── */
  function buildPolice(color) {
    const g = buildSamand(color || '#16264a');
    const W = 272;
    // white door livery + blue stripe (sits proud of the rubbing strip and door seams)
    for (const s of [-1, 1]) {
      bx(g, M.plate, 4, 42, 230, s * (W / 2 + 2.2), 113, 12);
      bx(g, M.blue, 4, 10, 230, s * (W / 2 + 2.4), 87, 12);
      bx(g, M.plate, 4, 10, 230, s * (W / 2 + 2.4), 77, 12);
    }
    // roof light-bar (kept out of the static bake so it can strobe)
    const barG = new THREE.Group();
    const lr = B(0xff2a3a), lb = B(0x2a7bff);
    bx(barG, lr, 96, 32, 44, -52, 0, 0);
    bx(barG, lb, 96, 32, 44, 52, 0, 0);
    bx(barG, M.dark, 244, 12, 62, 0, -18, 0);
    barG.position.set(0, 244, 20);
    barG.userData.noBake = true;
    g.add(barG);
    g.userData.lightbar = { red: lr, blue: lb };
    const gr = Models.glowSprite(0xff2a3a, 340); gr.position.set(-52, 254, 20); g.add(gr);
    const gb = Models.glowSprite(0x2a7bff, 340); gb.position.set(52, 254, 20); g.add(gb);
    g.userData.glows = [gr, gb];
    g.userData.dims = { w: 272, len: 686, h: 256 };
    return g;
  }

  const CAR_BUILDERS = {
    paykan: buildPaykan, boxy: buildPaykan,
    pride: buildPride,
    pe206: buildPe206, hatch: buildPe206,
    samand: buildSamand, sedan: buildSamand,
    patrol: buildPatrol, suv: buildPatrol,
    sport: buildSport,
    police: buildPolice,
    truck: buildTruck, bus: buildBus, bike: buildBike
  };

  function buildTruck(color, o) {
    const Wd = 336, Ln = 1220, H = 330;
    const g = new THREE.Group();
    const paint = Models.paint(color);
    // chassis
    const ch = mesh(box(1, 1, 1), M.dark, 0, 74, 0); ch.scale.set(Wd * 0.62, 46, Ln * 0.92); g.add(ch);
    // cab
    const cabLen = Ln * 0.26;
    const cab = mesh(box(1, 1, 1), paint, 0, 110 + H * 0.265, -Ln / 2 + cabLen / 2 + 12);
    cab.scale.set(Wd * 0.92, H * 0.54, cabLen); g.add(cab);
    const wind = mesh(box(1, 1, 1), M.glass, 0, 110 + H * 0.42, -Ln / 2 + 16);
    wind.scale.set(Wd * 0.8, H * 0.2, 14); g.add(wind);
    const grille = mesh(box(1, 1, 1), M.dark, 0, 110 + H * 0.2, -Ln / 2 + 4);
    grille.scale.set(Wd * 0.62, H * 0.2, 14); g.add(grille);
    // cargo box
    const cargoLen = Ln * 0.68;
    const cargo = mesh(box(1, 1, 1), Models.paint(o.cargo || '#e9ecf0'), 0, 104 + H * 0.40, Ln / 2 - cargoLen / 2 - 14);
    cargo.scale.set(Wd, H * 0.80, cargoLen); g.add(cargo);
    const stripe = mesh(box(1, 1, 1), paint, 0, 104 + H * 0.16, Ln / 2 - cargoLen / 2 - 14);
    stripe.scale.set(Wd + 8, 54, cargoLen * 0.98); g.add(stripe);
    const r = H * 0.265;
    wheels(g, Wd, Ln, H, r, -Ln * 0.34, Ln * 0.26, true);
    addLights(g, Wd, Ln, H, 110 + H * 0.26, 110 + H * 0.2);
    // cab roof marker lights
    for (const s of [-1, 0, 1]) g.add(mesh(box(26, 16, 18), M.amber, s * 70, 110 + H * 0.55 + 8, -Ln / 2 + 30));
    g.add(blobShadow(Wd, Ln));
    g.userData.dims = { w: Wd, len: Ln, h: H };
    return g;
  }

  function buildBus(color, o) {
    const Wd = 336, Ln = 1360, H = 330;
    const g = new THREE.Group();
    const paint = Models.paint(color);
    const body = mesh(box(1, 1, 1), paint, 0, 86 + H * 0.44, 0);
    body.scale.set(Wd, H * 0.88, Ln); g.add(body);
    const roof = mesh(box(1, 1, 1), Models.paint(o.roof || '#eef0f2'), 0, 86 + H * 0.90, 0);
    roof.scale.set(Wd * 0.96, 26, Ln * 0.98); g.add(roof);
    // window bands
    for (const s of [-1, 1]) {
      const wb = mesh(box(1, 1, 1), M.glass, s * (Wd / 2 + 2), 86 + H * 0.63, 0);
      wb.scale.set(8, H * 0.26, Ln * 0.88); g.add(wb);
      const st = mesh(box(1, 1, 1), Models.paint(o.stripe || '#ffd24a'), s * (Wd / 2 + 3), 86 + H * 0.42, 0);
      st.scale.set(6, 34, Ln * 0.93); g.add(st);
    }
    const wind = mesh(box(1, 1, 1), M.glass, 0, 86 + H * 0.62, -Ln / 2 - 3);
    wind.scale.set(Wd * 0.86, H * 0.30, 12); g.add(wind);
    const rearW = mesh(box(1, 1, 1), M.glass, 0, 86 + H * 0.66, Ln / 2 + 3);
    rearW.scale.set(Wd * 0.8, H * 0.22, 12); g.add(rearW);
    const ac = mesh(box(1, 1, 1), M.dark, 0, 86 + H * 0.95, Ln * 0.05);
    ac.scale.set(Wd * 0.55, 34, Ln * 0.28); g.add(ac);
    const r = H * 0.255;
    wheels(g, Wd, Ln, H, r, -Ln * 0.32, Ln * 0.30, false);
    addLights(g, Wd, Ln, H, 86 + H * 0.22, 86 + H * 0.26);
    g.add(blobShadow(Wd, Ln));
    g.userData.dims = { w: Wd, len: Ln, h: H };
    return g;
  }

  function buildBike(color) {
    const g = new THREE.Group();
    const paint = Models.paint(color);
    const r = 46;
    const wg = cached('bikewh', () => new THREE.CylinderGeometry(r, r, 26, 14));
    for (const z of [-72, 72]) {
      const w = mesh(wg, M.tire, 0, r, z); w.rotation.z = Math.PI / 2; g.add(w);
      const h = mesh(wg, M.hub, 0, r, z); h.scale.set(0.52, 1.08, 0.52); h.rotation.z = Math.PI / 2; g.add(h);
    }
    const frame = mesh(box(1, 1, 1), M.dark, 0, 84, 0); frame.scale.set(44, 46, 150); g.add(frame);
    const tank = mesh(box(1, 1, 1), paint, 0, 116, -10); tank.scale.set(58, 42, 96); g.add(tank);
    const seat = mesh(box(1, 1, 1), M.dark, 0, 112, 62); seat.scale.set(46, 22, 78); g.add(seat);
    const fork = mesh(box(1, 1, 1), M.chrome, 0, 88, -74); fork.scale.set(16, 84, 16); fork.rotation.x = 0.3; g.add(fork);
    const bar = mesh(box(1, 1, 1), M.dark, 0, 138, -58); bar.scale.set(112, 12, 14); g.add(bar);
    // rider
    const jacket = L('#2d3340');
    const torso = mesh(box(1, 1, 1), jacket, 0, 158, 8); torso.scale.set(72, 92, 50); torso.rotation.x = -0.25; g.add(torso);
    const head = mesh(cached('rhead', () => new THREE.SphereGeometry(32, 10, 8)), paint, 0, 224, -12); g.add(head);
    for (const s of [-1, 1]) {
      const arm = mesh(box(1, 1, 1), jacket, s * 44, 166, -34); arm.scale.set(22, 22, 86); arm.rotation.x = 0.5; g.add(arm);
      const leg = mesh(box(1, 1, 1), M.dark, s * 30, 104, 24); leg.scale.set(24, 66, 40); g.add(leg);
    }
    const hl = mesh(box(1, 1, 1), M.head, 0, 112, -86); hl.scale.set(36, 30, 14); g.add(hl);
    const tl = mesh(box(1, 1, 1), M.tail, 0, 106, 96); tl.scale.set(28, 20, 12); g.add(tl);
    g.add(blobShadow(120, 280));
    g.userData.dims = { w: 126, len: 300, h: 190 };
    return g;
  }

  /* ───────────── static geometry baker (cuts draw calls) ───────────── */
  function bakeGroup(root) {
    const list = [];
    (function walk(o, rel) {
      if (o !== root) {
        if (o.userData && o.userData.noBake) return;
        o.updateMatrix();
        rel = new THREE.Matrix4().multiplyMatrices(rel, o.matrix);
      }
      if (o.isMesh && o.material && !Array.isArray(o.material)) {
        list.push({ mesh: o, mat: rel });
        return;
      }
      if (o.isSprite) return;
      for (const c of o.children) walk(c, rel);
    })(root, new THREE.Matrix4());

    const buckets = new Map();
    for (const it of list) {
      let arr = buckets.get(it.mesh.material);
      if (!arr) { arr = []; buckets.set(it.mesh.material, arr); }
      let g = it.mesh.geometry;
      if (g.index) g = g.toNonIndexed();
      const cg = g.clone();
      cg.applyMatrix4(it.mat);
      if (!cg.attributes.normal) cg.computeVertexNormals();
      if (!cg.attributes.uv) {
        const n = cg.attributes.position.count;
        cg.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
      }
      arr.push(cg);
    }
    if (list.length < 2) return root;

    const toRemove = list.map((it) => it.mesh);
    for (const m of toRemove) if (m.parent) m.parent.remove(m);

    for (const [mat, geos] of buckets) {
      let total = 0;
      for (const g of geos) total += g.attributes.position.count;
      const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), uv = new Float32Array(total * 2);
      let off = 0;
      for (const g of geos) {
        const n = g.attributes.position.count;
        pos.set(g.attributes.position.array, off * 3);
        const na = g.attributes.normal.array;
        for (let i = 0; i < n * 3; i++) { const v = na[i]; nor[off * 3 + i] = isFinite(v) ? v : (i % 3 === 1 ? 1 : 0); }
        uv.set(g.attributes.uv.array, off * 2);
        off += n;
        g.dispose();
      }
      const mg = new THREE.BufferGeometry();
      mg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      mg.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      mg.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      const mesh = new THREE.Mesh(mg, mat);
      mesh.frustumCulled = true;
      root.add(mesh);
    }
    return root;
  }
  Models.bake = bakeGroup;

  const carCache = new Map();
  Models.buildCar = function (style, color, opts) {
    opts = opts || {};
    let g;
    if (style === 'truck') g = buildTruck(color, opts);
    else if (style === 'bus') g = buildBus(color, opts);
    else if (style === 'bike') g = buildBike(color);
    else g = (CAR_BUILDERS[style] || buildSamand)(color, opts);
    bakeGroup(g);
    return g;
  };
  /* cached template + instance (geometry & materials shared) */
  Models.carInstance = function (key, style, color, opts) {
    let tpl = carCache.get(key);
    if (!tpl) {
      tpl = Models.buildCar(style, color, opts);
      carCache.set(key, tpl);
    }
    const g = tpl.clone(true);
    g.userData = tpl.userData; // shared userData (lightbar mats etc.)
    return g;
  };

  /* ───────────── pickups & hazards ───────────── */
  const goldMat = new THREE.MeshPhongMaterial({ color: 0xffcc33, emissive: 0x7a5200, shininess: 110, specular: 0xfff2b0 });
  const goldEdge = new THREE.MeshPhongMaterial({ color: 0xffe680, emissive: 0x5a3c00, shininess: 100 });
  const shieldMat = new THREE.MeshPhongMaterial({ color: 0x3fd8ff, emissive: 0x0a3a5a, shininess: 120, specular: 0xbdf4ff, flatShading: true });
  const dblMat = new THREE.MeshPhongMaterial({ color: 0xff5ad1, emissive: 0x5a0a3f, shininess: 110, specular: 0xffd6f4 });
  const boostMat = new THREE.MeshBasicMaterial({ color: 0x55f2ff, transparent: true, opacity: 0.9 });
  const boostDim = new THREE.MeshBasicMaterial({ color: 0x1fb8e0, transparent: true, opacity: 0.55 });
  Models.buildPickup = function (type) {
    const g = new THREE.Group();
    if (type === 'coin') {
      const c = mesh(new THREE.CylinderGeometry(58, 58, 16, 18), goldMat);
      c.rotation.x = Math.PI / 2; g.add(c);
      const r = mesh(new THREE.TorusGeometry(42, 9, 6, 18), goldEdge, 0, 0, -10); g.add(r);
      const r2 = r.clone(); r2.position.z = 10; g.add(r2);
      const glow = Models.glowSprite(0xffcc55, 260); glow.position.y = 0; g.add(glow);
      g.userData.spin = 'coin';
    } else if (type === 'repair') {
      const b = mesh(new THREE.BoxGeometry(116, 116, 116), L('#22c98a', { emissive: 0x0a3a26 })); g.add(b);
      const c1 = mesh(new THREE.BoxGeometry(74, 24, 130), M.white); g.add(c1);
      const c2 = mesh(new THREE.BoxGeometry(24, 74, 130), M.white); g.add(c2);
      const glow = Models.glowSprite(0x38ffa8, 320); g.add(glow);
      g.userData.spin = 'box';
    } else if (type === 'nitro') {
      const tank = mesh(new THREE.CylinderGeometry(44, 44, 126, 12), L('#23c8f0', { emissive: 0x0a4a60 })); g.add(tank);
      const cap = mesh(new THREE.CylinderGeometry(26, 26, 30, 10), M.cyan, 0, 76, 0); g.add(cap);
      const band = mesh(new THREE.CylinderGeometry(48, 48, 26, 12), M.white, 0, 6, 0); g.add(band);
      const glow = Models.glowSprite(0x44eaff, 340); g.add(glow);
      g.userData.spin = 'can';
    } else if (type === 'shield') {
      // blue crystal shield: octahedron + white belt
      const gem = mesh(new THREE.OctahedronGeometry(64, 0), shieldMat); gem.scale.set(0.86, 1.12, 0.86); g.add(gem);
      const belt = mesh(new THREE.CylinderGeometry(74, 74, 14, 6), M.white); belt.rotation.x = 0.3; g.add(belt);
      const core = mesh(new THREE.OctahedronGeometry(28, 0), M.white); g.add(core);
      const glow = Models.glowSprite(0x55dcff, 350); g.add(glow);
      g.userData.spin = 'gem';
    } else if (type === 'x2') {
      // pink diamond card with a painted ×2
      const tex = canvasTex('pickup_x2', 128, 128, (c, w, h) => {
        c.clearRect(0, 0, w, h);
        c.fillStyle = '#7a1c66'; c.beginPath(); c.arc(w / 2, h / 2, 56, 0, 7); c.fill();
        c.fillStyle = '#ff5ad1'; c.beginPath(); c.arc(w / 2, h / 2, 48, 0, 7); c.fill();
        c.fillStyle = '#fff';
        c.font = 'bold 66px Shabnam, Tahoma, sans-serif';
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText('2×', w / 2, h / 2 + 4);
      });
      const card = new THREE.Mesh(new THREE.PlaneGeometry(138, 138), new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide }));
      g.add(card);
      const card2 = card.clone(); card2.rotation.y = Math.PI / 2; g.add(card2);
      const glow = Models.glowSprite(0xff66d8, 340); g.add(glow);
      g.userData.spin = 'card';
    } else {
      // boost pad: flat cyan chevrons lying on the road
      for (let i = 0; i < 3; i++) {
        const z = -150 + i * 150;
        const m1 = mesh(box(1, 1, 1), boostMat, -54, 6, z); m1.scale.set(112, 6, 26); m1.rotation.y = -0.62; g.add(m1);
        const m2 = mesh(box(1, 1, 1), boostMat, 54, 6, z); m2.scale.set(112, 6, 26); m2.rotation.y = 0.62; g.add(m2);
      }
      for (let i = 0; i < 2; i++) {
        const s = mesh(box(1, 1, 1), boostDim, 0, 3, -210 + i * 150); s.scale.set(300, 4, 8); g.add(s);
      }
      g.userData.flat = true;
      g.userData.spin = 'flat';
    }
    return bakeGroup(g);
  };
  Models.buildHazard = function (type) {
    type = type || 'cone';
    const g = new THREE.Group();
    if (type === 'barrier') {
      // striped road-works barrier: two feet, orange plank with white stripes
      for (const s of [-1, 1]) {
        bx(g, M.dark, 42, 26, 130, s * 118, 13, 0);
        bx(g, L('#8b919b'), 20, 112, 26, s * 118, 74, 0);
      }
      bx(g, L('#ff6a1a', { emissive: 0x3a1400 }), 320, 84, 30, 0, 104, 0);
      for (let i = -1; i <= 1; i++) {
        bx(g, M.white, 46, 84, 32, i * 96, 104, 0);
      }
      bx(g, M.amber, 34, 34, 34, -176, 150, 0);
      bx(g, M.amber, 34, 34, 34, 176, 150, 0);
      g.userData.solid = true;
    } else if (type === 'oil') {
      // glossy black puddle with a faint rainbow sheen
      const oilMat = new THREE.MeshPhongMaterial({ color: 0x0b0c12, shininess: 120, specular: 0x7a8cff, transparent: true, opacity: 0.9 });
      const p1 = mesh(new THREE.CircleGeometry(1, 20), oilMat, 0, 3, 0);
      p1.rotation.x = -Math.PI / 2; p1.scale.set(142, 215, 1); g.add(p1);
      const p2 = mesh(new THREE.CircleGeometry(1, 14), oilMat, 55, 4, 60); p2.rotation.x = -Math.PI / 2; p2.scale.set(74, 98, 1); g.add(p2);
      const sheen = new THREE.MeshBasicMaterial({ color: 0x9b6bff, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false });
      const sh = mesh(new THREE.CircleGeometry(1, 12), sheen, -24, 5, -30); sh.rotation.x = -Math.PI / 2; sh.scale.set(58, 82, 1); g.add(sh);
      g.userData.flat = true;
    } else if (type === 'ramp') {
      // yellow launch ramp: slab rising toward the far end (-Z), dark stripes
      const rampG = new THREE.Group();
      const slab = mesh(box(1, 1, 1), L('#f5c542', { emissive: 0x3a2c00 }), 0, 0, 0);
      slab.scale.set(300, 26, 540); rampG.add(slab);
      for (let i = 0; i < 4; i++) {
        const st = mesh(box(1, 1, 1), M.dark, 0, 15, -185 + i * 124);
        st.scale.set(304, 6, 36); rampG.add(st);
      }
      for (const s of [-1, 1]) {
        const rail = mesh(box(1, 1, 1), L('#20232a'), s * 154, 6, 0); rail.scale.set(12, 42, 544); rampG.add(rail);
      }
      const chev = mesh(box(1, 1, 1), boostMat, 0, 18, -210); chev.scale.set(190, 7, 30); rampG.add(chev);
      const chev2 = mesh(box(1, 1, 1), boostMat, 0, 18, 180); chev2.scale.set(150, 7, 24); rampG.add(chev2);
      rampG.position.y = 76;
      rampG.rotation.x = 0.29; // +Z end low, -Z end high
      g.add(rampG);
      const base = mesh(box(1, 1, 1), L('#3a3d46'), 0, 10, -180); base.scale.set(300, 20, 180); g.add(base);
    } else {
      const cone = mesh(new THREE.ConeGeometry(72, 190, 12), L('#ff6a1a', { emissive: 0x3a1400 }), 0, 118, 0); g.add(cone);
      const band = mesh(new THREE.CylinderGeometry(43, 54, 32, 12), M.white, 0, 116, 0); g.add(band);
      const base = mesh(new THREE.BoxGeometry(150, 24, 150), L('#2a2c31'), 0, 12, 0); g.add(base);
    }
    g.userData.hazardType = type;
    return bakeGroup(g);
  };

  /* ───────────── props ───────────── */
  const leafGeo = () => cached('palmleaf', () => {
    const geo = new THREE.ConeGeometry(96, 520, 4, 1, true);
    geo.scale(1, 1, 0.22);
    geo.translate(0, 260, 0); // base at origin
    return geo;
  });
  function buildPalm(v) {
    const g = new THREE.Group();
    const h = 900 + (v % 3) * 170;
    const trunk = mesh(cylG(24, 40, h, 7), M.trunk, 0, h / 2, 0);
    trunk.rotation.z = ((v % 5) - 2) * 0.045; g.add(trunk);
    const top = new THREE.Group(); top.position.set(-Math.sin(trunk.rotation.z) * h, h, 0); g.add(top);
    const n = 8;
    for (let i = 0; i < n; i++) {
      const leaf = mesh(leafGeo(), M.palmLeaf);
      leaf.rotation.y = (i / n) * Math.PI * 2 + v;
      leaf.rotation.x = 1.15 + (i % 2) * 0.25;
      top.add(leaf);
    }
    for (let i = 0; i < 3; i++) top.add(mesh(cached('coco', () => new THREE.SphereGeometry(38, 7, 6)), M.trunk, Math.cos(i * 2.1) * 34, -26, Math.sin(i * 2.1) * 34));
    return g;
  }
  function buildPine(v, snowy) {
    const g = new THREE.Group();
    const th = 430 + (v % 3) * 70;
    g.add(mesh(cylG(26, 42, th, 6), M.trunk, 0, th / 2, 0));
    const cols = 3;
    for (let i = 0; i < cols; i++) {
      const r = 300 - i * 72;
      const hh = 520 - i * 50;
      const col = mesh(coneG(r, hh, 8), (snowy && i === cols - 1) ? M.snow : M.pine, 0, th + i * 270 + hh / 2 - 40, 0);
      col.rotation.y = i * 0.5 + v; g.add(col);
      if (snowy && i < cols - 1) {
        const cap = mesh(coneG(r * 0.5, hh * 0.52, 8), M.snow, 0, th + i * 270 + hh * 0.82 - 40, 0);
        cap.rotation.y = i * 0.5 + v; g.add(cap);
      }
    }
    return g;
  }
  function buildBush(v) {
    const g = new THREE.Group();
    const sph = cached('bushg', () => new THREE.IcosahedronGeometry(150, 0));
    for (let i = 0; i < 3; i++) {
      const s = mesh(sph, M.bush, (i - 1) * 150 + (v % 2) * 30, 100 + (i === 1 ? 70 : 0), (i % 2) * 80 - 40);
      s.scale.setScalar(0.75 + (i % 2) * 0.35 + (v % 3) * 0.08);
      s.rotation.set(v, i, v * 0.5); g.add(s);
    }
    return g;
  }
  function buildCactus(v) {
    const g = new THREE.Group();
    const h = 500 + (v % 3) * 110;
    g.add(mesh(cylG(62, 68, h, 9), M.cactus, 0, h / 2, 0));
    const cap = mesh(cached('cacctop', () => new THREE.SphereGeometry(62, 9, 7)), M.cactus, 0, h, 0); g.add(cap);
    for (const s of [-1, 1]) {
      const ay = h * (0.42 + (s > 0 ? 0.12 : 0));
      const armH = mesh(cylG(40, 40, 190, 8), M.cactus, s * 108, ay, 0); armH.rotation.z = Math.PI / 2; g.add(armH);
      const armV = mesh(cylG(40, 42, 210, 8), M.cactus, s * 196, ay + 95, 0); g.add(armV);
      const tip = mesh(cached('cacctop', () => new THREE.SphereGeometry(62, 9, 7)), M.cactus, s * 196, ay + 200, 0); tip.scale.setScalar(0.66); g.add(tip);
    }
    return g;
  }
  function buildRock(v) {
    const g = new THREE.Group();
    const d = cached('rockg', () => new THREE.DodecahedronGeometry(210, 0));
    const r = mesh(d, M.rock, 0, 100, 0);
    r.scale.set(1.2 + (v % 3) * 0.25, 0.75 + (v % 2) * 0.3, 1 + ((v >> 1) % 3) * 0.2);
    r.rotation.set(v * 0.7, v * 1.3, v * 0.4); g.add(r);
    const r2 = mesh(d, M.rock, 200, 66, 90); r2.scale.setScalar(0.55); r2.rotation.set(v, v * 2, 0); g.add(r2);
    return g;
  }
  Models.signTex = function (key, title, sub, bg, fg) {
    return canvasTex('sign_' + key, 512, 320, (g, w, h) => {
      g.fillStyle = bg; g.fillRect(0, 0, w, h);
      g.strokeStyle = fg; g.lineWidth = 14; g.strokeRect(14, 14, w - 28, h - 28);
      g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = 'bold 112px Shabnam, Tahoma, sans-serif';
      g.fillText(title, w / 2, h * 0.42);
      g.font = 'bold 48px Shabnam, Tahoma, sans-serif';
      g.fillText(sub, w / 2, h * 0.76);
    });
  };
  function buildSign(env, v) {
    const g = new THREE.Group();
    const titles = [['شتاب', 'مسابقه بی‌پایان', '#0e1730', '#ffd24a'], ['احتیاط!', 'پیچ تند', '#ffd24a', '#1b1d24'], ['سرعت', 'محدودیت ۱۲۰', '#f4f6f8', '#c0392b']];
    const t = titles[v % titles.length];
    const tex = Models.signTex(v % titles.length, t[0], t[1], t[2], t[3]);
    g.add(mesh(cylG(22, 26, 760, 6), M.rim, -150, 380, 0), mesh(cylG(22, 26, 760, 6), M.rim, 150, 380, 0));
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(520, 325), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
    panel.position.set(0, 660, 22); g.add(panel);
    return g;
  }
  function buildLamp(night, v) {
    const g = new THREE.Group();
    const h = 1080;
    g.add(mesh(cylG(18, 28, h, 6), M.rim, 0, h / 2, 0));
    const arm = mesh(box(1, 1, 1), M.rim, -150, h + 10, 0); arm.scale.set(340, 20, 24); g.add(arm);
    const headMesh = mesh(box(1, 1, 1), night ? B(0xffe8b0) : L(0xdfe4ea), -300, h - 14, 0); headMesh.scale.set(120, 34, 70); g.add(headMesh);
    if (night) {
      const glow = Models.glowSprite(0xffdf9a, 760); glow.position.set(-300, h - 30, 0); g.add(glow);
      const pool = new THREE.Mesh(cached('pool', () => new THREE.PlaneGeometry(1, 1)),
        new THREE.MeshBasicMaterial({ map: Models.glowTex(), color: 0xffe0a0, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false }));
      pool.rotation.x = -Math.PI / 2; pool.scale.set(1500, 1500, 1); pool.position.set(-420, 14, 0); g.add(pool);
    }
    return g;
  }
  function buildGuard(v) {
    const g = new THREE.Group();
    const beam = mesh(box(1, 1, 1), L('#b3bdc8'), 0, 214, 0); beam.scale.set(22, 78, 3200); g.add(beam);
    const beam2 = mesh(box(1, 1, 1), L('#7e8995'), 0, 152, 0); beam2.scale.set(34, 26, 3200); g.add(beam2);
    const posts = mesh(box(1, 1, 1), M.rim, 0, 76, 0); posts.scale.set(40, 152, 3200); g.add(posts);
    return g;
  }
  /* ── تبلیغ نیلاین روی بیلبوردهای جاده ── */
  // لوگو به‌صورت data URI است تا روی file:// هم بوم بوم رنگ‌آمیزی نشود و WebGL خطا ندهد
  const NILINE_LOGO_URI = 'data:image/webp;base64,UklGRuwQAABXRUJQVlA4WAoAAAAQAAAAXwAAXwAAQUxQSEsGAAABsIXtnyFJ1i/+ETk217Zt27Zt27Zt27ZtXo1tr3q3OyPi/7vo7qqIrDrnOiImAP9vGysAjLWmOUkBQMQCENeMBBi4xS0ffv7NK4esbGFN07Hof+oP7PjPV7YHpMk4bPM7GUOIMXjlv/cNgG0qFkf8Rx+UHaqP/GohmCZisX+pgbWq53cDjGkaYlaZzsg6Pe+EbR7ueZasV33LlmiWFhu1Bq2LJR93zUJwNz3rj5y8RJMw6PqbxgQauU8SY0REjDEVEiz9FzUBA6+pS1xh0aktnJjKrFKmiXy2NmMdAPQevPhSSy84qCcAiDUVWbE11Wu1GAEw/3ZnP/j5L5NmzBz+08ePX7LnUgDEmiqsUqYJvLcGa9Bj26dG/8uaw6SPTlwAsDabwYKzU53YmUXXPX+LJH3pQ4wxBO99JDn1jjUAlwtG3tOQQLVlvY6MYIO3SQ1RWbPGEMmWB5cFbCaLo+gTeP2oRwdicPo8hsikGpSTTxXYPAbzj9RQl5Y8Bu2N6fYwWSpTa0m+uRysyQGHI1nWFfhVLwFgpOdz9JE5Y+DkbWFNDiPuOZZ1eM5ZFQIYi8dZMrfnn3tATAYYDPiUIdQQ2/jnrhAADqey1GwM5C2FmAwQDHie9CGqqgavHLkNCgCCDeb5yArGyAcLIxlggcN/Y+d/3bsILABjun7FwEqq5wMCyQAjGLLnfT9NmjR5zLvnrw4IADgcyMiqlnywsCYDjAPQZdCgIX0FsIL20v0bhspo4P0QkwEwrhC0d4Wg423aolaG6nkRXBZnAPTq378HACcd3MKSFdbA89ElnXGwq53y1LBx44Y9cezygADo9Ql9lagxHgyXSoDNX/mbnU67YSAssPg4xkpRtWVfdElj0O36v0gfYowxePLH1WCxSSu1WoycsxlcCkH/N6ilstNYcvQSkD0Yq8bAqWvBpSheYKmsueTb3expDKx84IilYeuyOIue9XrdG1c0Aj1/WwSuDovlp8dYH9/scmlDsOTn/cXWJnIPS9atOmvFBmHg290htQgWnayxPkbu2ij0fLCwpgaLPRg1yZkNo553OyudCS6gZ8LAay5rFKrnxbC13MGQ5spLGoYaeC6cyXbVg4yNQo16JFy+FxqIGlv2QZHtmUZiZOtecJmufLahGHTu+nCNFTUPI6etD5ch8qlcSmoeBk5aAy7Hq7nmnf0bfR56DlscLsMreZQzFllqJH0eBv68OIp0z+WauQ5WGUWfh54/DoG5PU3gNblmrCZYcRR9Hnq+3w/3pLoyH7pgheEMeRj4Zo/r6dNcVQFbYOVx9HlY8rG3GBsGBTaYrSEPIxNXBRbb/cOYhyE2FBwOaw2aJ3V1jMOZDNrEYAq5lb6ZwZjiGYZmBpHen7FsgKtzzVy9M1gsNIyhelfkmr5KDbBYcw61YpEH5Jq7bi1w2LUlxEpFjl8iDwNPRFEDCpxOr5XSvzfN5HlGbcbiVvoqMfCgPBrj/nC1wEjXN+irFLlvLr9LHRAM/oG+UvvlCrvVA4fVpzI2Mzhs1xK1Ss9XDg4nMmiFHquecbiVvkKXMVQNYnu8Rl+dS3LtngKCgd8xVGX/SzP5XZLAYrnJjBXZ/ZJMcT8UKVBgqz9irMaFV+TR1l3hksDiQKpWIPDCU7JEjh4CSQOHM9VrNtV/Vl+/jZrjx64mlbG4nkFzRf4+dKHhjOkCH4NFamOL2+lzlXxM5An6dFH3ygAD3MqgeUI8CNi7DMmiTugLkw4i5naGmCPqyIFGev3CkCrwSghyGmtvZ4wZAi+Cs9g9pgo6Y1GTB8bgksiQLHLEYDEQPMoyjeeZsMgsgiPm0GsaDWEXCCBmyE9sS1HytS7O5IKxWO9Hqk/Sys+6iQFgscZE+voCf14AggoW6Ht3K32sz3P4SkbQ3mKNXxiC1qRtHL80LCppge0/JzVErUFD4M/LQ9CxxZDHSC2DdqChjRy5ASwqaix6H/WjktFHDSGUZUnqQ4Mh6NwB+33nSfrgvVdy9v0LwqK6BdBl1xcnBnb+zxe7ARa1ikG3Xe/88l+2b/v55rUBiyobC2CpPe+Y8s+IH7565OG7trAwgjqtAfpuesp5N5120FqDAGdQdWsBLLHKggP7AoBY1G+cQ+fOohHFWbS31jmDtEZsezFoWLFijDH4nwoAVlA4IHoKAACwLQCdASpgAGAAPjUUiEMiISEaPN+sIANEtgbg/EA/mf+QD83xmol0r8jvyV+Seof3X+t/oTkiC19zWTL1MeYJ+on+x6wnma/an1ePRT/jfUG/lf+h6yf0AP2A9Mz9qvgl/b79ufgE/mn+D/+fWAcBf+AH6c/GnxV/CeIr7Pxd8VdrnXAd93id+uPmm8WxQA/l39s9Vj+Z/8HlQ+jv/R7gf8h/oP/F/vX7yd4D9pPZB/Xhkym09yJiZQiAFg+ycBHDBroHFX18RwLQxSvY+zfVOZ2JNb9z+tLv4+/iyEjU9X2lIMBC9f+R77Blea7HKACKJ+vnqgk1XTXylbJlGjkJB0w94Jp8ko0w0MU80gk4tx0jRyKP7/9He/RFemB87rLIxSK+xnj4ZtXtDQ8EcMLejEA3Y3t3mDobeRNRs4baXOgAj6kHEbfOMQjS5tAPgpTQ1Q5TomdAUy2ycszjZrGIP05/EwVTOxJ+GxPDu60Yj7veo79YAAD++g3Jn8ABHP7VyaNaiuWDrIpGXRyp8EdSskhj3cv893O8wf9rc//xT5PCrLAg3V3CV+aceTX5/GGspNpVrvfnCR9IQDcBFZ5r/q/QFr3+62Sywus5rO85SoAo2f48XD5hV9s1rWP6nnaxo6in94uaAA7bNyEndCTjWBprvXtIcgBVmLcG+YtEWdhWe14awm9/82/y8US7mZ3HmR6la2/0IWaTVB9CfjQOli6xGciRafmUM4rb+bysT/9s64VKbfZE70186PvFz05WIQdQjKm6Fk0PNLnuNlv2zRZ3MghrsiP4H3gBE/5GARDcwWVz98+D+BuGloo3sNf5885Gc+cl3OSH81smEf11Ojk7DiVi5asXfcXAsSql7RiCRHUcLO2KGlEht7sPjonH8xAHWDp3APQKpOuf1plb1Gyu1wo/LnUkKCOobSDsIppXR2sCt6ZiAhHF20c3PsnA5JvalQnJYMwve3tvxoWct/N3u2GdkRMZMjN7yVY+vmQ2CaU9Gq8NsqiNBh2vx6+s625nqe32/7T+W75Lwq5h5kJyMGkOySA5UF5rb/LJKjpuBXOabL4TMbFad4xTVYDr3rvW1zJq4DvRiw9+JtGhnBlzDZcBnYCPLZXE7DSaab7g3/F47lrbd16dIZO1pkaR2Yc9L7c6Uu+XOWD6w8QOBlb2BCLBG5zjm/xvtnAFvwZc57EbJr69WSyvv3uHl3JsLrq5Rl3Vy73QVPII58nQs458P5NW/fzKsccLhNaIawGodaio8x+mL7epS19AP/Bcmya3sxru+YTFSpH8DcKYMbQsCh6QTs44jeWK9+KpX2fEgdNcaj7klg8iytn/PQcZPmrJDUanar9FXXZ+wSx5BOH41D98R4ik9d/mWKYCsxJLBVHRwXGJIGQqRh2uEfgGDCu7juch3LzJsl4IU5svOdrzPhX8CKDUaNSiLOiyAJ77dlG16sOkIXt65/EcfSd2J3McJlXRp93gESXVtqrlUxxxFRxB3ANGOHOGB3miCbAZiZmOqpbL7wikGdV2qFHu+PufR2f/uNpeWSX4WZIJhWZbOvIyLsowbqv+uDo/m98a3nV8SgZEUojpJO8lcj8eXT3MRAJ1CKX2JGJDYMWNK+fpOqHRvP860PThtxi2TSEzMwKM5ZGFL8DOOY6QknMWZOA8UtBDFNV5kavsx6tFY1Q/ftpDUwYL+cK9gdSPp5KMJUQwoWTw3uiS+NohaLCVyqUqG1HNol2YBhFw7PUTJosvfVsykRF5TfkEiC2yYHcBMdm4DIZ2oOaCovFMvUsmZncIzpYcQg2euSBS6s8+FG3RpUHJTdGo0GwOF2pL1qKIv55SKk5JxCND+tK7N857Zn6NDmIOGaVJMpX0r36/1Ojazg9Gd3dTbjRftd+0NIrRorvHtDS9dk6Cy/8s/xSkS4buFVUjjsqf8kW70Fw9VNeZLrMdokVTWju5dFe6mz+xlzb0HEhaa7DAjQe+9m5HACvsukiHADHlwMd4GvJmMkFhhHQ3MVn3EDYW2TpPKILFdaKLlvDxc4HjejKhosmTD7oMiLD/YeP2jPtLqcEGWRC6aLiIQGMTx5UIl2Sdl+j6w9Y0SlVFXCLsq8eWQGXaS/62LuW3wCyK+ibYz0frGKN4ENvIUNorOkspRj4YiuyRVBwsX2z4mkOSrfrqQq2itBPF5avgOzQ3e3Um+ftBTy0WFbeQESqGe637UBj6U0TE5IZM/GBbwT+DCzIIV8Jy33V2NbyfbomoQBiycyS+NDcqf+Il02jZtkqDn+WLn5YRRwhRwTVMS8zEa/o85zFdDG3N0RMFAqinBA7PNRZoCxWutQXjRduxzW39XxqeViWox7QW2MBaQvpvsq84TQ2lJj6SBytVZ8HJJaS4Y4gx84VMDsn9Z/4S8uxeVR5vySyYxiyncaHuRRglkfDDnOrVuyP9rmI37Hd2VDeBPsAwyuWt2JX5nyO1PJiqKTEhXWR+nEGzZ/XeyNNOTjEVz7z9BMFDg2jkbhVVCrlPFtsjsouF56FSKAG4EYtJ3l/9mXp6MG0Q5QG6wIIxObHAXfbw/dQQXoC8ArxfeTgps94JKsdTJYxSuD0b3UhwSlPTJhzngJ1vGSPtIfsEQz/fTcuyQJYa2TjN+7f//5dF3/+1mpDqwyNuTz/G/fVVuAvq6/2ELEz/8xXQNGsXTmWwsn4hDZH8xyec8pE+84/Vb+mni0RVxoYia82b1+UQ+fe4lHx3vyHKnf8Y2nFH91+A8DNvlFSKFJna7rKqZuwI3qKBf0hWGR5S/oAhnF7gvAJLYChkJZMp9R+ZtesrAvWR9Vu+v3Iitl0csBTutDJsYZjG/YmcPPOy92AbgmrXbeZT+S0cbbgETTBnIqrbA1a5y4737dLdX2hPOAHDSm/iy1/MbfFi5Mkk72BuQ/NRSih6r0vtcIoFxl4czIScWtLa/AosnzvAFH3chSs/MKumW+5Ny4fnaeQV6DnGRboXpn0iho9CqqI5YLtNefCeEtTgyF2y55YshWRdGP/UVDOUusFSMG/3npS0eZJk31gY+YuSaNQOHm71i9mlJz3H1p4fJPPcDpRIQZTJ3U+sIWl6csKr5DIH2m+tONJWJH+2MpIVfMVAa8+dB3PM0zr4OuyQxtP80iGt8fZ3/rgI2pXowXswcdgqSSWPpB2mUE/B/ZOn3wxmZWloMwUD5X0L9LDPHInR4+O974xuTjO/VIYoYH7iirD3/6Y3//gTv/4C7//4ATn9OtVW/h3mI1ll7+pL3hIJGmgvyFEo4FPZHwWI2ZbVPi3MmsdXC4YWGVZJKBuRLJqyzjYJ1aH+C2uvPRUQDIDPb75yfnnprRZXHfCZaBfCvYEwJcA6LrXv/crULiBiPMjyq2eFDtDF0L/X9olgervVFOLrT7X4HfShcIYn0sKCGeY9PBByV44QPQDF63seYIyZS3dqz3XB6ZZHBda0DtgGz0USNC60QeV9+6bPpEMS0WK9f91sXQjrDtwYD9JmERZMZkoheyC5dOmPOCKdmvT327acY//74IYDkq671VwpS3/XnT6wn384/ad3YriDOfUVRBriiDIAAAA=';
  let nilineLogo = null;
  function roundRectPath(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }
  function drawNilineAd(c, w, h, img) {
    c.clearRect(0, 0, w, h);
    const gr = c.createLinearGradient(0, 0, w, h);
    gr.addColorStop(0, '#081a44'); gr.addColorStop(0.52, '#0c2f74'); gr.addColorStop(1, '#050c1e');
    c.fillStyle = gr; c.fillRect(0, 0, w, h);
    // soft blue halo behind the brand mark
    const rg = c.createRadialGradient(w - 150, h / 2, 10, w - 150, h / 2, 270);
    rg.addColorStop(0, 'rgba(96,166,255,.55)'); rg.addColorStop(1, 'rgba(96,166,255,0)');
    c.fillStyle = rg; c.fillRect(0, 0, w, h);
    // frame
    c.strokeStyle = '#4d8dff'; c.lineWidth = 10; c.strokeRect(12, 12, w - 24, h - 24);
    // logo tile (right side)
    const s = 198, lx = w - 252, ly = (h - s) / 2;
    roundRectPath(c, lx, ly, s, s, 34);
    c.fillStyle = 'rgba(255,255,255,.08)'; c.fill();
    c.strokeStyle = 'rgba(156,194,255,.55)'; c.lineWidth = 5; c.stroke();
    if (img && img.complete && img.naturalWidth) {
      c.drawImage(img, lx + 24, ly + 24, s - 48, s - 48);
    } else {
      c.fillStyle = '#5aa2ff'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = 'bold 112px Shabnam, Tahoma, sans-serif';
      c.fillText('N', lx + s / 2, ly + s / 2 + 4);
    }
    // text block (left side)
    const cx = (lx - 6) / 2;
    c.direction = 'rtl';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = '#f3f8ff';
    c.font = 'bold 106px Shabnam, Tahoma, sans-serif';
    c.fillText('نیلاین', cx, 122);
    c.fillStyle = '#ffb020';
    c.fillRect(cx - 54, 176, 108, 6);
    const sub = 'فالوور، ممبر، لایک و ویو';
    let fs = 42;
    c.font = 'bold ' + fs + 'px Shabnam, Tahoma, sans-serif';
    while (c.measureText(sub).width > 452 && fs > 24) { fs -= 2; c.font = 'bold ' + fs + 'px Shabnam, Tahoma, sans-serif'; }
    c.fillStyle = '#b5d2ff';
    c.fillText(sub, cx, 228);
    c.direction = 'ltr';
    c.fillStyle = '#ffd24a';
    c.font = 'bold 46px Shabnam, Tahoma, sans-serif';
    c.fillText('niline.ir', cx, 310);
  }
  function nilineAdTex() {
    const t = canvasTex('ad_niline', 768, 384, (c, w, h) => {
      drawNilineAd(c, w, h, nilineLogo && nilineLogo.complete && nilineLogo.naturalWidth ? nilineLogo : null);
    });
    const refresh = () => {
      const tx = TEX.ad_niline;
      if (!tx || !tx.image || !tx.image.getContext) return;
      drawNilineAd(tx.image.getContext('2d'), tx.image.width, tx.image.height, nilineLogo);
      tx.needsUpdate = true;
    };
    if (!nilineLogo) {
      nilineLogo = new Image();
      nilineLogo.onload = refresh;
      nilineLogo.src = NILINE_LOGO_URI;
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(refresh).catch(() => {});
    }
    return t;
  }
  function buildBillboard(env, v, night) {
    const g = new THREE.Group();
    const ads = [
      { key: 'niline' }, { key: 'shtab', a: ['شتاب', 'مسابقه بی‌پایان', '#101a3a', '#3df2ff', '#ffd24a'] },
      { key: 'niline' }, { key: 'paykan', a: ['پیکان', 'افسانه جاده‌ها', '#7a1f1f', '#fff0d0', '#ffd24a'] },
      { key: 'niline' }, { key: 'pe206', a: ['پژو ۲۰۶', 'چابک و بی‌باک', '#123f6b', '#eaf6ff', '#3df2ff'] },
      { key: 'samand', a: ['سمند', 'پادشاه جاده', '#153f2a', '#eafff2', '#ffd24a'] }
    ];
    const ad = ads[v % ads.length];
    let tex;
    if (ad.key === 'niline') tex = nilineAdTex();
    else {
      const a = ad.a;
      tex = canvasTex('ad_' + ad.key, 768, 384, (c, w, h) => {
        const gr = c.createLinearGradient(0, 0, w, h);
        gr.addColorStop(0, a[2]); gr.addColorStop(1, '#070b18');
        c.fillStyle = gr; c.fillRect(0, 0, w, h);
        c.strokeStyle = a[3]; c.lineWidth = 10; c.strokeRect(10, 10, w - 20, h - 20);
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillStyle = a[4]; c.font = 'bold 150px Shabnam, Tahoma, sans-serif';
        c.fillText(a[0], w / 2, h * 0.40);
        c.fillStyle = a[3]; c.font = 'bold 64px Shabnam, Tahoma, sans-serif';
        c.fillText(a[1], w / 2, h * 0.76);
      });
    }
    for (const x of [-430, 430]) g.add(mesh(cylG(30, 36, 840, 6), M.rim, x, 420, 0));
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(1360, 680), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
    panel.position.set(0, 1020, 0); g.add(panel);
    const frame = mesh(box(1, 1, 1), M.dark, 0, 1020, -14); frame.scale.set(1420, 740, 24); g.add(frame);
    if (night) {
      const s = Models.glowSprite(ad.key === 'niline' ? 0x5fa8ff : 0x5fd8ff, 1300); s.position.set(0, 1000, 40); g.add(s);
    }
    return g;
  }
  function facadeTex(kind, night) {
    const key = 'fac_' + kind + (night ? '_n' : '_d');
    const palettes = [
      ['#1b2436', '#0d1322', '#49e6ff', '#ffd76a'],
      ['#2a2036', '#120c1f', '#ff5fa2', '#ffd76a'],
      ['#16262a', '#0a1518', '#6dffcf', '#ffe08a'],
      ['#242833', '#10131b', '#9a7bff', '#ffcf6a']
    ];
    const p = palettes[kind % palettes.length];
    return canvasTex(key, 256, 512, (g, w, h) => {
      g.fillStyle = p[0]; g.fillRect(0, 0, w, h);
      g.fillStyle = p[1]; g.fillRect(0, 0, w, h * 0.03);
      const cols = 4, rows = 11;
      const cw = w / cols, ch = h / rows;
      let seed = (kind + 3) * 977;
      const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const on = rnd() < (night ? 0.62 : 0.22);
          if (on && night) {
            g.fillStyle = rnd() < 0.7 ? p[2] : p[3];
            g.globalAlpha = 0.55 + rnd() * 0.45;
          } else {
            g.fillStyle = night ? '#0a0f1c' : '#7f97b4';
            g.globalAlpha = 0.75;
          }
          g.fillRect(c * cw + cw * 0.14, r * ch + ch * 0.18, cw * 0.72, ch * 0.6);
        }
      }
      g.globalAlpha = 1;
      if (night) {
        g.fillStyle = p[2]; g.fillRect(0, 0, w, 9);
        g.fillStyle = p[3]; g.fillRect(0, h - 14, w, 8);
      }
    });
  }
  const buildingCache = new Map();
  function buildBuilding(kind, night, v) {
    const key = 'bld_' + kind + (night ? 'n' : 'd');
    let tpl = buildingCache.get(key);
    if (!tpl) {
      tpl = new THREE.Group();
      const W = kind === 0 ? 2200 : kind === 1 ? 2700 : 1900;
      const D = kind === 0 ? 1800 : 2100;
      const H = kind === 0 ? 5600 : kind === 1 ? 3600 : 2900;
      const map = facadeTex(kind, night);
      const sideMat = new THREE.MeshLambertMaterial({
        map, color: night ? 0xdfe6ff : 0xffffff,
        emissive: 0xffffff, emissiveMap: map, emissiveIntensity: night ? 0.9 : 0.12
      });
      const roofMat = L(night ? '#0b0f1a' : '#4a5262');
      const b = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), [sideMat, sideMat, roofMat, roofMat, sideMat, sideMat]);
      b.position.y = H / 2; tpl.add(b);
      if (night) {
        const neonCols = [0x38f2ff, 0xff4fa0, 0xffd24a, 0x8a6bff];
        const nc = neonCols[kind % neonCols.length];
        for (const y of [H - 40]) {
          const strip = mesh(box(1, 1, 1), B(nc), 0, y, 0); strip.scale.set(W + 30, 46, D + 30); tpl.add(strip);
        }
        const strip2 = mesh(box(1, 1, 1), B(nc), 0, H * 0.78, 0); strip2.scale.set(W + 12, 20, D + 12); tpl.add(strip2);
        const glow = Models.glowSprite(nc, Math.max(W, H) * 0.5); glow.position.y = H; tpl.add(glow);
      }
      tpl.userData.dims = { W, D, H };
    }
    const g = tpl.clone(true);
    g.userData = tpl.userData;
    return g;
  }

  /* ── نشانه‌های ویژهٔ هر جاده: فانوس دریایی، توربین بادی و برج مخابراتی ── */
  function buildLighthouse(v) {
    const g = new THREE.Group();
    const white = L('#ece7dc'), red = L('#c23b32'), stone = L('#7d828b');
    g.add(mesh(cylG(230, 270, 170, 12), stone, 0, 85, 0));
    const bands = [[178, 158, 230], [156, 138, 230], [136, 118, 230], [116, 98, 230]];
    let y = 170;
    for (let i = 0; i < bands.length; i++) {
      const [rb, rt, hh] = bands[i];
      g.add(mesh(cylG(rt, rb, hh, 14), i % 2 ? red : white, 0, y + hh / 2, 0));
      y += hh;
    }
    g.add(mesh(cylG(150, 150, 34, 14), M.dark, 0, y + 17, 0));
    const lampMat = B(0xffe9a6);
    g.add(mesh(cylG(86, 92, 150, 12), lampMat, 0, y + 110, 0));
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2;
      g.add(mesh(cached('lhpost', () => new THREE.BoxGeometry(12, 150, 12)), M.dark, Math.cos(a) * 92, y + 110, Math.sin(a) * 92));
    }
    g.add(mesh(coneG(132, 170, 14), red, 0, y + 270, 0));
    g.add(mesh(cylG(14, 22, 110, 8), M.dark, 0, y + 390, 0));
    const glow = Models.glowSprite(0xffe2a0, 1100 + (v % 3) * 160);
    glow.position.set(0, y + 112, 0); g.add(glow);
    return g;
  }
  function buildTurbine(v) {
    const g = new THREE.Group();
    const white = L('#e8edf2'), grey = L('#aeb7c2'), dark = L('#3a4049');
    g.add(mesh(cylG(160, 200, 70, 14), L('#b8b0a2'), 0, 35, 0));
    g.add(mesh(cylG(42, 78, 1480, 10), white, 0, 70 + 740, 0));
    g.add(mesh(box(112, 98, 240), white, 0, 1560, 6));
    g.add(mesh(box(96, 18, 130), grey, 0, 1622, 20));
    const hubY = 1560, hubZ = -138;
    g.add(mesh(cached('turbhub', () => new THREE.SphereGeometry(54, 10, 8)), grey, 0, hubY, hubZ));
    const blade = () => cached('turbblade', () => new THREE.BoxGeometry(64, 660, 24));
    const tip = () => cached('turbtip', () => new THREE.BoxGeometry(68, 54, 28));
    for (let i = 0; i < 3; i++) {
      const a = v * 0.7 + i * (Math.PI * 2 / 3);
      const b = mesh(blade(), white, -Math.sin(a) * 350, hubY + Math.cos(a) * 350, hubZ);
      b.rotation.z = a; g.add(b);
      const t = mesh(tip(), L('#c23b32'), -Math.sin(a) * 680, hubY + Math.cos(a) * 680, hubZ);
      t.rotation.z = a; g.add(t);
    }
    const beacon = Models.glowSprite(0xff5a4a, 260); beacon.position.set(0, 1630, 20); g.add(beacon);
    return g;
  }
  function buildTower(v, night) {
    const g = new THREE.Group();
    const steel = L('#6f7a8a'), light = L('#c9d1dc');
    g.add(mesh(cylG(180, 210, 130, 10), L('#656b75'), 0, 65, 0));
    g.add(mesh(cylG(42, 128, 2800, 4), steel, 0, 130 + 1400, 0));
    // lattice bands + platforms
    for (let i = 0; i < 5; i++) {
      const yy = 500 + i * 560;
      const r = 128 - i * 18;
      g.add(mesh(cylG(r, r + 8, 34, 8), light, 0, yy, 0));
    }
    g.add(mesh(cylG(26, 54, 180, 8), light, 0, 3020, 0));
    g.add(mesh(cylG(8, 14, 620, 6), steel, 0, 3400, 0));
    g.add(mesh(cached('twrbeacon', () => new THREE.SphereGeometry(34, 8, 6)), B(0xff3344), 0, 3726, 0));
    const glow = Models.glowSprite(0xff3b4a, night ? 760 : 380);
    glow.position.set(0, 3726, 0); g.add(glow);
    if (v % 2) {
      const dish = mesh(cylG(110, 110, 36, 12), light, 118, 2480, 0);
      dish.rotation.z = Math.PI / 2; g.add(dish);
    }
    return g;
  }

  Models.buildProp = function (type, env, v) {
    let g;
    switch (type) {
      case 'palm': g = buildPalm(v); break;
      case 'pine': g = buildPine(v, env.weather === 'snow' || env.id === 'mountain'); break;
      case 'bush': g = buildBush(v); break;
      case 'cactus': g = buildCactus(v); break;
      case 'rock': g = buildRock(v); break;
      case 'sign': g = buildSign(env, v); break;
      case 'lamp': g = buildLamp(!!env.night, v); break;
      case 'guard': g = buildGuard(v); break;
      case 'billboard': g = buildBillboard(env, v, !!env.night); break;
      case 'building': g = buildBuilding(v % 3, !!env.night, v); break;
      case 'lighthouse': g = buildLighthouse(v); break;
      case 'turbine': g = buildTurbine(v); break;
      case 'tower': g = buildTower(v, !!env.night); break;
      default: g = buildRock(v);
    }
    return bakeGroup(g);
  };
})();
