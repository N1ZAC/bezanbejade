/* ═══════════════════════════════════════════════════════════
   شتاب — garage3d: real 3D turntable preview for the garage
   (WebGL / Three.js; falls back to the 2D sprite if unavailable)
   ═══════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const G = window.G;
  const THREE = window.THREE;
  if (!THREE || !G.Models) return;
  const Garage = (G.Garage3D = {});
  const DIMS = {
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

  let renderer = null, scene = null, camera = null, carRoot = null, carMesh = null;
  let carKey = '', failed = false, spinners = [];
  let keyLight = null, rimLight = null, warmLight = null, hemi = null;

  function build(cv) {
    try {
      renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch (e) {
      failed = true;
      renderer = null;
      return false;
    }
    const q = (G.P && G.P.settings && G.P.settings.quality) || 'auto';
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.shadowMap.enabled = q !== 'low';
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(31, 720 / 520, 10, 8000);
    camera.position.set(0, 430, -1420);
    camera.lookAt(0, 205, 0);

    hemi = new THREE.HemisphereLight(0xfff1dc, 0x241c30, 0.72);
    scene.add(hemi);

    keyLight = new THREE.DirectionalLight(0xfff0d2, 1.12);
    keyLight.position.set(760, 1400, -1000);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -900;
    keyLight.shadow.camera.right = 900;
    keyLight.shadow.camera.top = 900;
    keyLight.shadow.camera.bottom = -900;
    keyLight.shadow.camera.near = 100;
    keyLight.shadow.camera.far = 4000;
    keyLight.shadow.bias = -0.0008;
    scene.add(keyLight);
    scene.add(keyLight.target);

    rimLight = new THREE.DirectionalLight(0x6d9bff, 1.0);
    rimLight.position.set(-950, 620, 1000);
    scene.add(rimLight);

    warmLight = new THREE.PointLight(0xffb347, 1.05, 4200, 1);
    warmLight.position.set(0, 200, -900);
    scene.add(warmLight);

    // turntable
    const plat = new THREE.Mesh(
      new THREE.CylinderGeometry(640, 670, 28, 64),
      new THREE.MeshPhongMaterial({ color: 0x0d111c, shininess: 96, specular: 0x44557a })
    );
    plat.position.y = -14;
    plat.receiveShadow = true;
    scene.add(plat);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xffb020, transparent: true, opacity: 0.85 });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(642, 7, 8, 90), ringMat);
    ring.rotation.x = Math.PI / 2; ring.position.y = 3;
    scene.add(ring);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(560, 3, 6, 90), new THREE.MeshBasicMaterial({ color: 0x59d8ff, transparent: true, opacity: 0.4 }));
    ring2.rotation.x = Math.PI / 2; ring2.position.y = 4;
    scene.add(ring2);
    spinners.push(ring2);

    // (نور پس‌زمینه با گرادیان CSS پشت بوم تأمین می‌شود؛ اسپرایت‌های افزودنی بزرگ
    //  روی بوم شفاف WebGL لایهٔ خاکستری می‌ساختند و حذف شدند)

    carRoot = new THREE.Group();
    scene.add(carRoot);
    return true;
  }

  function setCar(style, color) {
    const key = style + '|' + color;
    if (key === carKey && carMesh) return;
    if (carMesh) carRoot.remove(carMesh);
    const dims = DIMS[style] || DIMS.sedan;
    carMesh = G.Models.carInstance('G3|' + key, style, color, dims);
    carMesh.position.y = 20;
    carMesh.traverse((o) => {
      if (o.isMesh) {
        const m = o.material;
        if (m && !Array.isArray(m) && !m.transparent) { o.castShadow = true; o.receiveShadow = true; }
      }
    });
    carRoot.add(carMesh);
    carKey = key;
  }

  Garage.draw = function (cv, style, color, t) {
    if (failed) return false;
    if (!renderer) {
      if (!build(cv)) return false;
    }
    const rect = cv.getBoundingClientRect();
    const w = Math.round(rect.width), h = Math.round(rect.height);
    if (w < 8 || h < 8) return true;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const bw = Math.round(w * dpr), bh = Math.round(h * dpr);
    if (cv.width !== bw || cv.height !== bh) {
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    setCar(style || 'sedan', color || '#eef1f3');
    // gentle turntable sway (shows front 3/4 and profile)
    carRoot.rotation.y = 0.32 + Math.sin((t || 0) * 0.6) * 0.62;
    carRoot.position.y = Math.sin((t || 0) * 1.7) * 10;
    for (const s of spinners) s.rotation.z = (t || 0) * 0.22;
    renderer.render(scene, camera);
    return true;
  };
})();
