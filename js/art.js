/* ═══════════════════════════════════════════════════════════
   شتاب — art: data, vehicle/prop/sky painters (cached sprites)
   ═══════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const G = window.G;
  const Art = (G.Art = {});

  /* ───────────── data ───────────── */
  Art.CARS = [
    { id: 'paykan', name: 'پیکان', tag: 'کلاسیک', desc: 'افسانه‌ای؛ ورق‌های فولادی و چراغ‌های چهارگانه', price: 0, style: 'paykan',
      topKmh: 148, engineStep: 9, accel: 1.20,
      stats: { speed: 0.40, handling: 0.44, armor: 0.62, nitro: 0.34 },
      perk: { id: 'steel', name: 'ورق فولادی', desc: 'اولین تصادف هر مسیر نصف آسیب می‌زند' },
      colors: ['#e27c12', '#f2ede2', '#3d7ec9', '#2f2f35', '#e2b13c'] },
    { id: 'pride', name: 'پراید', tag: 'اقتصادی', desc: 'چابک و کم‌خرج؛ سدان شهری با چراغ‌های مستطیلی', price: 1200, style: 'pride',
      topKmh: 160, engineStep: 9, accel: 1.35,
      stats: { speed: 0.50, handling: 0.62, armor: 0.40, nitro: 0.45 },
      perk: { id: 'magnet', name: 'آهن‌ربای سکه', desc: 'سکه‌ها را از فاصلهٔ بیشتر می‌گیرد و هر سکه ۲۵٪ بیشتر می‌ارزد' },
      colors: ['#f5f5f0', '#b9c3cc', '#24272e', '#e63946', '#2e7dd1'] },
    { id: 'peugeot206', name: 'پژو ۲۰۶', tag: 'هاچبک', desc: 'فرمان‌پذیری تیز و دماغهٔ گرد؛ عاشق پیچ‌ها', price: 3200, style: 'pe206',
      topKmh: 190, engineStep: 10, accel: 1.55,
      stats: { speed: 0.64, handling: 0.88, armor: 0.46, nitro: 0.62 },
      perk: { id: 'steer', name: 'فرمان تیز', desc: 'فرمان‌پذیری ۱۵٪ بیشتر از حد معمول' },
      colors: ['#eef1f3', '#f4c430', '#e63946', '#1d3557', '#7b2cbf'] },
    { id: 'samand', name: 'سمند', tag: 'سدان', desc: 'پایدار در سرعت‌های بالا؛ چراغ‌های پهن و جلوپنجرهٔ کرومی', price: 5200, style: 'samand',
      topKmh: 204, engineStep: 10, accel: 1.50,
      stats: { speed: 0.72, handling: 0.68, armor: 0.72, nitro: 0.60 },
      perk: { id: 'shield', name: 'بدنهٔ مطمئن', desc: 'آسیب پلیس و موانع جاده ۴۰٪ کمتر می‌شود' },
      colors: ['#eef1f3', '#1c1f26', '#8d1b2a', '#1f4e79', '#c9b28a'] },
    { id: 'patrol', name: 'پاترول', tag: 'شاسی‌بلند', desc: 'غول جاده؛ زاپاس عقب، باربند و بدنهٔ نفوذناپذیر', price: 8500, style: 'patrol',
      topKmh: 156, engineStep: 8, accel: 1.15,
      stats: { speed: 0.56, handling: 0.46, armor: 0.96, nitro: 0.50 },
      perk: { id: 'crush', name: 'از هر چیزی رد شو', desc: 'موانع جاده بی‌اثرند و برخورد ۱۵٪ کمتر سرعتت را می‌گیرد' },
      colors: ['#3f5b43', '#c9c3b3', '#2b2f36', '#7a4a2b', '#33587a'] },
    { id: 'sport', name: 'شتابِ ویژه', tag: 'ابرقدرت', desc: 'ماشین رویایی؛ بال بزرگ، چراغ نواری و نیتروی وحشی', price: 16000, style: 'sport',
      topKmh: 248, engineStep: 11, accel: 1.90,
      stats: { speed: 0.94, handling: 0.92, armor: 0.52, nitro: 0.92 },
      perk: { id: 'overboost', name: 'نیتروی ویژه', desc: 'قدرت نیترو ۱۰٪ بیشتر و سریع‌تر از همیشه پر می‌شود' },
      colors: ['#ff3b3b', '#00d4ff', '#ffd400', '#b388ff', '#111318'] }
  ];
  Art.carById = (id) => Art.CARS.find((c) => c.id === id) || Art.CARS[0];

  /* رقیب‌های داستانی: هر کدام با ماشین، سرعت، شخصیت رانندگی و جایزهٔ خودشان */
  // ai: skill (دقت و سرعت واکنش)، aggression (ریسک و نیترو)، jump (اشتیاق پرش از رمپ)، nitro (احتمال نیترو)
  Art.RIVALS = [
    { id: 'dara', name: 'دارا', title: 'پسر کوچه', car: 'pride', color: '#b9c3cc', level: 1, dist: 900, pace: 0.78, speedKmh: 138, reward: 450, xp: 110, ai: { skill: 0.52, aggression: 0.25, jump: 0.35, nitro: 0.12 }, desc: 'با پرایدِ نقره‌ای؛ تازه‌کار ولی سرسخت' },
    { id: 'nazanin', name: 'نازنین', title: 'ملکهٔ شهر', car: 'peugeot206', color: '#f4c430', level: 3, dist: 1200, pace: 0.90, speedKmh: 176, reward: 900, xp: 190, ai: { skill: 0.76, aggression: 0.55, jump: 0.72, nitro: 0.30 }, desc: 'پژو ۲۰۶ زرد؛ در پیچ‌ها بی‌رحم است' },
    { id: 'kaveh', name: 'کاوه', title: 'رانندهٔ جاده', car: 'samand', color: '#1c1f26', level: 5, dist: 1500, pace: 1.00, speedKmh: 198, reward: 1600, xp: 300, ai: { skill: 0.86, aggression: 0.42, jump: 0.66, nitro: 0.38 }, desc: 'سمند مشکی؛ اهل ریسک و سرعت ثابت' },
    { id: 'sorkh', name: 'پاترول سرخ', title: 'غول کویر', car: 'patrol', color: '#7a4a2b', level: 7, dist: 1800, pace: 1.08, speedKmh: 184, reward: 2600, xp: 450, ai: { skill: 0.74, aggression: 0.70, jump: 0.55, nitro: 0.25 }, desc: 'شاسی‌بلند سنگین؛ جلوش را نگیر' },
    { id: 'shahab', name: 'شهاب', title: 'شاهِ اتوبان', car: 'sport', color: '#00d4ff', level: 9, dist: 2200, pace: 1.18, speedKmh: 266, reward: 4200, xp: 700, ai: { skill: 0.96, aggression: 0.80, jump: 0.95, nitro: 0.55 }, desc: 'شتابِ ویژهٔ آبی؛ آخرین آزمون تو' }
  ];
  Art.rivalById = (id) => Art.RIVALS.find((r) => r.id === id) || Art.RIVALS[0];

  Art.TRAFFIC = [
    { id: 'sedan', style: 'sedan', w: 272, len: 680, h: 230, colors: ['#e9edf0', '#9aa3ad', '#2a2e35', '#c0392b', '#2d6cdf', '#c9b28a'], weight: 3, speed: [0.52, 0.78] },
    { id: 'hatch', style: 'hatch', w: 258, len: 592, h: 226, colors: ['#f4f4ef', '#b8c2cc', '#1c1f25', '#e1b12c', '#3a8f6e', '#8e5bd0'], weight: 3, speed: [0.58, 0.85] },
    { id: 'boxy', style: 'boxy', w: 252, len: 636, h: 212, colors: ['#e27c12', '#e8dcc4', '#c7d0d8', '#4f6d8f', '#a23b2e'], weight: 2, speed: [0.5, 0.72] },
    { id: 'suv', style: 'suv', w: 290, len: 680, h: 314, colors: ['#2f3a33', '#c9c3b3', '#2b2f36', '#5a3b25', '#3a5a7a'], weight: 2, speed: [0.48, 0.7] },
    { id: 'truck', style: 'truck', w: 336, len: 1220, h: 330, colors: ['#e7e9ec', '#3d6fb4', '#c9532f', '#4d8f5a', '#e0b23a'], weight: 0.9, speed: [0.34, 0.5] },
    { id: 'bus', style: 'bus', w: 336, len: 1360, h: 330, colors: ['#f2f2ee', '#e8a33d', '#3e8ec4', '#c24a3f'], weight: 0.55, speed: [0.36, 0.52] }
  ];

  /* ───────────── environment palettes ───────────── */
  Art.ENVS = {
    coast: {
      id: 'coast', name: 'جاده ساحلی', desc: 'غروب کنار دریا؛ چهار لاین یک‌طرفه با ترافیک سبک، آسان برای شروع', price: 0, diff: 1, mult: 1, trafficMode: 'oneway',
      prog: 'warm', time: 'غروب',
      sky: ['#141a45', '#3c2d6e', '#b44a78', '#ff8a5c', '#ffd08a'],
      sun: '#fff0c2', sunGlow: 'rgba(255,170,90,.55)', sunY: 0.44, sunX: 0.68, stars: 0.25,
      far: '#4a2a63', mid: '#2b1c45',
      ground: ['#2f7466', '#286457'], rumble: ['#ff7a59', '#f6e7d6'],
      road: ['#3b3f52', '#343848'], lane: '#ffeccc',
      fog: '#ff9468', night: false,
      roadShape: { a: 700, fa: 0.000105, b: 150, fb: 0.000305, ph: 2.0, ha: 185, hfa: 0.000085, hb: 60, hfb: 0.000265, hph: 1.2 },
      trafficCap: 20, trafficHead: 10200, trafficTwo: 0.50,
      trafficBias: { sedan: 1.2, hatch: 1.15, boxy: 1.35, suv: 0.6, truck: 0.7, bus: 0.85 },
      props: ['palm', 'palm', 'rock', 'sign', 'lighthouse', 'billboard'], propDensity: 0.52, propOffset: 1.5,
      weather: null, sea: true
    },
    city: {
      id: 'city', name: 'شهر شبانه', desc: 'نئون و برج‌ها؛ چهار لاین یک‌طرفه با ترافیک سنگین شهری', price: 0, diff: 1.2, mult: 1.15, trafficMode: 'oneway',
      prog: 'neon', time: 'شب',
      sky: ['#04060f', '#0a1026', '#141f3f', '#243160'],
      sun: '#dfe9ff', sunGlow: 'rgba(140,170,255,.4)', sunY: 0.32, sunX: 0.3, stars: 0.9,
      far: '#0f1830', mid: '#0a1226',
      ground: ['#161c2c', '#121828'], rumble: ['#24d6e8', '#ff3d81'],
      road: ['#222838', '#1c2232'], lane: '#c9f4ff',
      fog: '#1b2848', night: true,
      roadShape: { a: 420, fa: 0.000080, b: 95, fb: 0.000240, ph: 1.4, ha: 105, hfa: 0.000072, hb: 34, hfb: 0.000210, hph: 0.6 },
      trafficCap: 28, trafficHead: 9000, trafficTwo: 0.62,
      trafficBias: { sedan: 1.15, hatch: 1.35, boxy: 0.95, suv: 0.65, truck: 0.75, bus: 1.5 },
      props: ['building', 'building', 'lamp', 'billboard', 'sign', 'building', 'lamp', 'tower'], propDensity: 0.72, propOffset: 2.2,
      weather: null, neon: true
    },
    mountain: {
      id: 'mountain', name: 'گردنه کوهستان', desc: 'مه، پیچ‌های تند و ترافیک دوطرفه؛ سبقت اینجا هنر است', price: 900, diff: 1.35, mult: 1.3, trafficMode: 'mixed',
      prog: 'alpine', time: 'سپیده‌دم',
      sky: ['#0b1a2a', '#213c55', '#5a7f96', '#c9d7de'],
      sun: '#fff4de', sunGlow: 'rgba(255,220,180,.4)', sunY: 0.38, sunX: 0.7, stars: 0.1,
      far: '#5e7386', mid: '#3d5163',
      ground: ['#c8d2d8', '#b6c3cb'], rumble: ['#e05a4a', '#f4f6f8'],
      road: ['#3a404c', '#333845'], lane: '#f2f6fa',
      fog: '#b7c8d2', night: false,
      roadShape: { a: 1120, fa: 0.000155, b: 240, fb: 0.000430, ph: 1.8, ha: 330, hfa: 0.000120, hb: 110, hfb: 0.000350, hph: 0.9 },
      trafficCap: 15, trafficCapOn: 11,
      trafficBias: { sedan: 1.0, hatch: 0.85, boxy: 0.9, suv: 1.6, truck: 1.35, bus: 0.45 },
      props: ['pine', 'pine', 'rock', 'sign', 'pine', 'billboard'], propDensity: 0.6, propOffset: 1.6,
      weather: 'snow', snow: 1, mountains: true
    },
    desert: {
      id: 'desert', name: 'کویر', desc: 'غبار، کاکتوس و جادهٔ دوطرفه تا افق بی‌انتها', price: 1800, diff: 1.5, mult: 1.45, trafficMode: 'mixed',
      prog: 'warm', time: 'ظهر',
      sky: ['#2c1a3a', '#8a3f4a', '#e07a3f', '#f6b25a'],
      sun: '#fff6d8', sunGlow: 'rgba(255,200,120,.55)', sunY: 0.4, sunX: 0.5, stars: 0,
      far: '#9a5a3c', mid: '#6e3e2c',
      ground: ['#c9954f', '#b98543'], rumble: ['#b84a2e', '#f2e2c0'],
      road: ['#4a4340', '#423c39'], lane: '#ffe9bd',
      fog: '#e8a55e', night: false,
      roadShape: { a: 900, fa: 0.000072, b: 75, fb: 0.000170, ph: 0.4, ha: 140, hfa: 0.000066, hb: 42, hfb: 0.000190, hph: 2.4 },
      trafficCap: 15, trafficCapOn: 11,
      trafficBias: { sedan: 0.85, hatch: 0.7, boxy: 1.25, suv: 1.35, truck: 1.65, bus: 0.9 },
      props: ['cactus', 'rock', 'cactus', 'sign', 'turbine', 'cactus', 'rock', 'billboard'], propDensity: 0.5, propOffset: 1.9,
      weather: 'dust', dust: 1
    },
    forest: {
      id: 'forest', name: 'جنگل بارانی', desc: 'باران، پیچ‌های خیس و ترافیک دوطرفه میان درختان', price: 2800, diff: 1.6, mult: 1.55, trafficMode: 'mixed',
      prog: 'green', time: 'بارانی',
      sky: ['#06110d', '#10281e', '#1f4032', '#3d6350'],
      sun: '#d6ffe9', sunGlow: 'rgba(130,255,200,.25)', sunY: 0.34, sunX: 0.35, stars: 0,
      far: '#1e3a2c', mid: '#13271d',
      ground: ['#1f4a33', '#1a3f2b'], rumble: ['#d9d2c0', '#26382c'],
      road: ['#2e343a', '#282e34'], lane: '#efe9d8',
      fog: '#3a5a4b', night: false,
      roadShape: { a: 860, fa: 0.000135, b: 215, fb: 0.000365, ph: 2.6, ha: 230, hfa: 0.000105, hb: 80, hfb: 0.000300, hph: 0.2 },
      trafficCap: 15, trafficCapOn: 11,
      trafficBias: { sedan: 0.9, hatch: 1.1, boxy: 1.3, suv: 1.45, truck: 0.8, bus: 0.5 },
      props: ['pine', 'pine', 'bush', 'pine', 'sign', 'billboard'], propDensity: 0.78, propOffset: 1.5,
      weather: 'rain', rain: 1
    },
    highway: {
      id: 'highway', name: 'اتوبان شبانه', desc: 'مسیر مستقیم؛ ترافیک روبه‌رو در همهٔ لاین‌ها و امتیاز بیشتر', price: 4200, diff: 1.85, mult: 1.75, trafficMode: 'oncoming',
      prog: 'neon', time: 'شب',
      sky: ['#03050c', '#081226', '#0f2340', '#1c3b60'],
      sun: '#e8f1ff', sunGlow: 'rgba(120,170,255,.35)', sunY: 0.3, sunX: 0.62, stars: 0.8,
      far: '#0c1a2e', mid: '#081224',
      ground: ['#141c22', '#10171d'], rumble: ['#f5c542', '#15191f'],
      road: ['#20262f', '#1b2129'], lane: '#ffe9a8',
      fog: '#152a44', night: true,
      roadShape: { a: 300, fa: 0.000050, b: 36, fb: 0.000130, ph: 1.0, ha: 72, hfa: 0.000060, hb: 22, hfb: 0.000180, hph: 2.0 },
      trafficCap: 25, trafficOnHead: 7200, trafficOnGap: 5200, trafficOnTwo: 0.34,
      trafficBias: { sedan: 1.25, hatch: 1.0, boxy: 0.7, suv: 1.3, truck: 1.65, bus: 1.5 },
      props: ['lamp', 'guard', 'sign', 'lamp', 'billboard', 'tower', 'building'], propDensity: 0.95, propOffset: 1.5,
      weather: null, neon: true
    },
    aurora: {
      id: 'aurora', name: 'درهٔ شفق', desc: 'شفق قطبی و شکوفه‌های صورتی؛ چهار لاین یک‌طرفه با پیچ‌های نرم و ترافیک متوسط', price: 5600, diff: 1.95, mult: 1.9, trafficMode: 'oneway',
      lanes: 4, trafficCap: 25, trafficHead: 10000, trafficTwo: 0.58,
      prog: 'alpine', time: 'شب قطبی',
      sky: ['#04101c', '#082434', '#0f3b4f', '#1d5a68'],
      sun: '#eafff4', sunGlow: 'rgba(120,255,220,.4)', sunY: 0.34, sunX: 0.62, stars: 0.85,
      far: '#1d3d52', mid: '#122c3c',
      ground: ['#14363f', '#0f2c35'], rumble: ['#ff7fbf', '#9cf7e0'],
      road: ['#232f3b', '#1e2934'], lane: '#e9fff8',
      fog: '#1b4654', night: true,
      roadShape: { a: 950, fa: 0.000145, b: 210, fb: 0.000405, ph: 2.2, ha: 280, hfa: 0.000112, hb: 96, hfb: 0.000335, hph: 0.5 },
      trafficBias: { sedan: 0.9, hatch: 1.0, boxy: 0.9, suv: 1.45, truck: 1.15, bus: 0.6 },
      props: ['pine', 'pine', 'bush', 'pine', 'rock', 'lamp', 'billboard', 'sign'], propDensity: 0.78, propOffset: 1.7,
      weather: 'petals', petals: 1, aurora: true, groundOuter: 1400
    },
    express: {
      id: 'express', name: 'بزرگراه نئون', desc: 'شش لاین یک‌طرفه با ترافیک سنگین و نور نئون؛ فقط برای ماشین‌های پرسرعت', price: 7600, diff: 2.15, mult: 2.2, trafficMode: 'oneway',
      lanes: 6, trafficCap: 30, trafficHead: 9800, trafficTwo: 0.66,
      prog: 'neon', time: 'شب',
      sky: ['#05030f', '#140a33', '#2a1055', '#4b1f80'],
      sun: '#f4e9ff', sunGlow: 'rgba(210,130,255,.45)', sunY: 0.34, sunX: 0.66, stars: 0.9,
      far: '#1b0f3a', mid: '#11082a',
      ground: ['#161226', '#100c1c'], rumble: ['#ff4fd8', '#5ff6ff'],
      road: ['#1c1b2c', '#171626'], lane: '#ffe1ff',
      fog: '#2a1550', night: true,
      roadShape: { a: 380, fa: 0.000060, b: 48, fb: 0.000155, ph: 0.7, ha: 90, hfa: 0.000070, hb: 26, hfb: 0.000190, hph: 2.2 },
      trafficBias: { sedan: 1.25, hatch: 1.1, boxy: 0.7, suv: 1.25, truck: 1.3, bus: 1.4 },
      props: ['lamp', 'billboard', 'tower', 'building', 'guard', 'sign', 'building', 'lamp'], propDensity: 0.9, propOffset: 2.0,
      weather: null, neon: true, groundOuter: 0
    }
  };
  Art.envById = (id) => Art.ENVS[id] || Art.ENVS.coast;

  /* ───────────── low-level helpers ───────────── */
  function mk(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.ceil(w);
    c.height = Math.ceil(h);
    return c;
  }
  Art.mk = mk;

  function rr(c, x, y, w, h, r) {
    r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    c.beginPath();
    c.moveTo(x + r, y);
    c.lineTo(x + w - r, y);
    c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r);
    c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    c.lineTo(x + r, y + h);
    c.quadraticCurveTo(x, y + h, x, y + h - r);
    c.lineTo(x, y + r);
    c.quadraticCurveTo(x, y, x + r, y);
    c.closePath();
  }
  Art.rr = rr;

  function ell(c, x, y, rx, ry) {
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  }

  function poly(c, pts) {
    c.beginPath();
    c.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
    c.closePath();
  }

  function grad(c, x0, y0, x1, y1, stops) {
    const g = c.createLinearGradient(x0, y0, x1, y1);
    for (const s of stops) g.addColorStop(s[0], s[1]);
    return g;
  }

  /* ═══════════════════════════════════════════════════════════
     VEHICLE PAINTER — every vehicle lives in a 230×200 sprite
     ═══════════════════════════════════════════════════════════ */
  const VW = 230, VH = 200, VCX = 115, VBASE = 186;

  function paintWheels(c, cx, base, w, wh, ww, metal) {
    for (const s of [-1, 1]) {
      const x = cx + s * (w * 0.34) - ww / 2;
      c.fillStyle = '#0b0c10';
      rr(c, x, base - wh, ww, wh, ww * 0.22);
      c.fill();
      // tire highlight
      c.fillStyle = 'rgba(255,255,255,.07)';
      rr(c, x + ww * 0.16, base - wh + wh * 0.12, ww * 0.2, wh * 0.72, ww * 0.08);
      c.fill();
      // rim
      c.fillStyle = metal || '#c8ccd4';
      ell(c, x + ww / 2, base - wh * 0.5, ww * 0.3, wh * 0.3);
      c.fill();
      c.fillStyle = 'rgba(0,0,0,.45)';
      ell(c, x + ww / 2, base - wh * 0.5, ww * 0.13, wh * 0.13);
      c.fill();
    }
  }

  function tailLights(c, x1, x2, y, w, h, glow) {
    c.save();
    c.shadowColor = 'rgba(255,40,40,.95)';
    c.shadowBlur = glow ? 18 : 8;
    for (const x of [x1, x2]) {
      c.fillStyle = grad(c, 0, y, 0, y + h, [[0, '#ff8a8a'], [0.45, '#ff2b3a'], [1, '#a30016']]);
      rr(c, x, y, w, h, h * 0.35);
      c.fill();
      c.fillStyle = 'rgba(255,255,255,.55)';
      rr(c, x + w * 0.12, y + h * 0.14, w * 0.5, h * 0.22, h * 0.1);
      c.fill();
    }
    c.restore();
  }

  function glass(c, x, y, w, h, topInset, r) {
    // trapezoid-ish windshield with dark gradient + reflection
    c.save();
    poly(c, [[x, y], [x + w, y], [x + w - topInset, y + h], [x + topInset, y + h]]);
    c.closePath();
    c.fillStyle = grad(c, 0, y, 0, y + h, [[0, '#4b6a8f'], [0.45, '#22364f'], [1, '#0c1522']]);
    c.fill();
    c.clip();
    c.fillStyle = 'rgba(255,255,255,.16)';
    poly(c, [[x + w * 0.08, y], [x + w * 0.32, y], [x + w * 0.18, y + h], [x - w * 0.05, y + h]]);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,.06)';
    poly(c, [[x + w * 0.5, y], [x + w * 0.6, y], [x + w * 0.42, y + h], [x + w * 0.32, y + h]]);
    c.fill();
    c.restore();
    // frame
    c.strokeStyle = 'rgba(0,0,0,.35)';
    c.lineWidth = 2;
    poly(c, [[x, y], [x + w, y], [x + w - topInset, y + h], [x + topInset, y + h]]);
    c.closePath();
    c.stroke();
  }

  function plate(c, x, y, w, h) {
    c.fillStyle = '#f2f2ea';
    rr(c, x, y, w, h, 2.5);
    c.fill();
    c.fillStyle = 'rgba(20,24,34,.72)';
    for (let i = 0; i < 5; i++) rr(c, x + w * 0.14 + i * w * 0.16, y + h * 0.28, w * 0.09, h * 0.44, 1), c.fill();
  }

  /* ── rear view ── */
  function paintRear(c, style, color) {
    const cx = VCX, base = VBASE;

    const spec = {
      boxy:  { w: 164, h: 120, roofW: 0.78, bodyTop: 0.6, glassH: 0.24 },
      hatch: { w: 162, h: 112, roofW: 0.72, bodyTop: 0.56, glassH: 0.26 },
      sedan: { w: 170, h: 110, roofW: 0.7, bodyTop: 0.58, glassH: 0.24 },
      suv:   { w: 178, h: 132, roofW: 0.8, bodyTop: 0.58, glassH: 0.26 },
      sport: { w: 188, h: 92, roofW: 0.66, bodyTop: 0.6, glassH: 0.22 },
      police:{ w: 170, h: 114, roofW: 0.72, bodyTop: 0.58, glassH: 0.24 },
      truck: { w: 176, h: 168, roofW: 0.96, bodyTop: 0.94, glassH: 0 },
      bus:   { w: 176, h: 172, roofW: 0.94, bodyTop: 0.92, glassH: 0 }
    }[style] || { w: 166, h: 112, roofW: 0.72, bodyTop: 0.58, glassH: 0.24 };

    const w = spec.w, h = spec.h;
    const wheelH = h * 0.27, wheelW = w * 0.17;

    // ground shadow
    c.fillStyle = 'rgba(0,0,0,.34)';
    ell(c, cx, base + 1, w * 0.56, h * 0.075);
    c.fill();

    paintWheels(c, cx, base, w, wheelH, wheelW);

    const bodyBottom = base - h * 0.11;
    const bodyTop = base - h * spec.bodyTop;
    const bodyH = bodyBottom - bodyTop;

    // lower body
    c.fillStyle = grad(c, 0, bodyTop, 0, bodyBottom, [
      [0, G.shade(color, 0.28)],
      [0.38, color],
      [0.82, G.shade(color, -0.28)],
      [1, G.shade(color, -0.5)]
    ]);
    rr(c, cx - w / 2, bodyTop, w, bodyH, w * 0.085);
    c.fill();
    c.strokeStyle = 'rgba(0,0,0,.25)';
    c.lineWidth = 1.5;
    c.stroke();

    // body highlight
    c.fillStyle = grad(c, 0, bodyTop, 0, bodyTop + bodyH * 0.4, [[0, 'rgba(255,255,255,.4)'], [1, 'rgba(255,255,255,0)']]);
    rr(c, cx - w / 2 + w * 0.05, bodyTop + 1.5, w * 0.9, bodyH * 0.32, w * 0.05);
    c.fill();

    if (style === 'truck') {
      // cargo box
      c.fillStyle = grad(c, 0, base - h, 0, base - h * 0.12, [[0, G.shade(color, 0.3)], [0.5, color], [1, G.shade(color, -0.3)]]);
      rr(c, cx - w / 2, base - h, w, h * 0.86, 6);
      c.fill();
      c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 2; c.stroke();
      // doors
      c.strokeStyle = 'rgba(0,0,0,.3)'; c.lineWidth = 2.5;
      c.beginPath(); c.moveTo(cx, base - h + 8); c.lineTo(cx, base - h * 0.18); c.stroke();
      c.strokeStyle = 'rgba(0,0,0,.16)'; c.lineWidth = 1.5;
      for (const s of [-1, 1]) {
        rr(c, cx + s * w * 0.2 - w * 0.15, base - h + 14, w * 0.3, h * 0.62, 4);
        c.stroke();
      }
      // reflective stripe
      c.fillStyle = 'rgba(255,255,255,.35)';
      c.fillRect(cx - w / 2 + 5, base - h * 0.2, w - 10, 5);
      tailLights(c, cx - w * 0.46, cx + w * 0.46 - w * 0.14, base - h * 0.14, w * 0.14, 8, true);
      c.fillStyle = grad(c, 0, base - h * 0.16, 0, base - h * 0.03, [[0, '#4a4f5a'], [1, '#22262e']]);
      rr(c, cx - w / 2 - 3, base - h * 0.16, w + 6, h * 0.1, 4); c.fill();
      plate(c, cx - w * 0.14, base - h * 0.145, w * 0.28, h * 0.055);
      return;
    }

    if (style === 'bus') {
      c.fillStyle = grad(c, 0, base - h, 0, base - h * 0.12, [[0, G.shade(color, 0.34)], [0.5, color], [1, G.shade(color, -0.3)]]);
      rr(c, cx - w / 2, base - h, w, h * 0.86, 9);
      c.fill();
      c.strokeStyle = 'rgba(0,0,0,.3)'; c.lineWidth = 2; c.stroke();
      // rear window
      c.fillStyle = grad(c, 0, base - h * 0.92, 0, base - h * 0.6, [[0, '#4a6a8f'], [1, '#0e1826']]);
      rr(c, cx - w * 0.36, base - h * 0.9, w * 0.72, h * 0.28, 8); c.fill();
      c.strokeStyle = 'rgba(255,255,255,.25)'; c.lineWidth = 2; c.stroke();
      // lights
      for (const s of [-1, 1]) {
        c.fillStyle = '#ffcc33';
        rr(c, cx + s * w * 0.42 - 7, base - h * 0.5, 14, 9, 3); c.fill();
        c.fillStyle = '#ff3344';
        rr(c, cx + s * w * 0.42 - 7, base - h * 0.38, 14, 9, 3); c.fill();
      }
      c.fillStyle = grad(c, 0, base - h * 0.16, 0, base - h * 0.02, [[0, '#50555f'], [1, '#242831']]);
      rr(c, cx - w / 2 - 2, base - h * 0.17, w + 4, h * 0.13, 6); c.fill();
      plate(c, cx - w * 0.15, base - h * 0.14, w * 0.3, h * 0.055);
      return;
    }

    if (style === 'sport') {
      // wide fenders
      c.fillStyle = G.shade(color, -0.4);
      rr(c, cx - w / 2 - 4, bodyBottom - bodyH * 0.35, w + 8, bodyH * 0.35, 8);
      c.fill();
      // diffuser
      c.fillStyle = '#0d0f14';
      rr(c, cx - w * 0.42, bodyBottom - 7, w * 0.84, 12, 5); c.fill();
      // quad exhaust
      for (const x of [-0.3, -0.18, 0.18, 0.3]) {
        c.fillStyle = '#7c8492';
        ell(c, cx + w * x, bodyBottom - 1, 5, 4); c.fill();
        c.fillStyle = '#0a0c10';
        ell(c, cx + w * x, bodyBottom - 1, 3, 2.4); c.fill();
      }
    }

    // greenhouse / roof
    if (spec.bodyTop < 0.9) {
      const roofBottom = bodyTop + 3;
      const roofTop = base - h * 0.985;
      const roofHW = (w * spec.roofW) / 2;
      const roofBW = w * 0.445;
      // roof + pillars silhouette
      c.fillStyle = grad(c, 0, roofTop, 0, roofBottom, [[0, G.shade(color, 0.16)], [1, G.shade(color, -0.34)]]);
      poly(c, [[cx - roofHW, roofTop + 6], [cx + roofHW, roofTop + 6], [cx + roofBW, roofBottom], [cx - roofBW, roofBottom]]);
      c.closePath();
      c.fill();
      // roof cap
      c.fillStyle = grad(c, 0, roofTop, 0, roofTop + 12, [[0, G.shade(color, 0.5)], [1, G.shade(color, 0.05)]]);
      rr(c, cx - roofHW, roofTop, roofHW * 2, 11, 5);
      c.fill();

      // rear glass
      const gTop = roofTop + 9;
      const gBot = roofBottom - 5;
      const gInset = style === 'boxy' ? 13 : 16;
      glass(c, cx - roofHW + 9, gTop, (roofHW - 9) * 2, gBot - gTop, gInset * 0.7, 4);

      // rear deck / trunk line
      c.strokeStyle = 'rgba(0,0,0,.22)';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(cx - w * 0.4, bodyTop + bodyH * 0.32);
      c.lineTo(cx + w * 0.4, bodyTop + bodyH * 0.32);
      c.stroke();
    }

    // taillights
    const tlY = bodyTop + bodyH * (style === 'sport' ? 0.3 : 0.34);
    const tlH = h * (style === 'boxy' ? 0.085 : 0.075);
    if (style === 'boxy') {
      // upright rectangular lamps like the classic Paykan
      tailLights(c, cx - w * 0.44, cx + w * 0.44 - w * 0.14, tlY - tlH * 0.2, w * 0.14, tlH * 1.5, true);
    } else if (style === 'sport') {
      // thin light bar
      c.save();
      c.shadowColor = 'rgba(255,40,40,.95)'; c.shadowBlur = 16;
      c.fillStyle = grad(c, 0, tlY, 0, tlY + tlH, [[0, '#ff9a9a'], [0.5, '#ff2b3a'], [1, '#9a0014']]);
      rr(c, cx - w * 0.43, tlY, w * 0.86, tlH * 0.85, 4); c.fill();
      c.restore();
    } else {
      tailLights(c, cx - w * 0.44, cx + w * 0.44 - w * 0.2, tlY, w * 0.2, tlH, true);
    }

    // bumper
    c.fillStyle = grad(c, 0, bodyBottom - bodyH * 0.2, 0, bodyBottom, [[0, 'rgba(0,0,0,0)'], [0.5, 'rgba(0,0,0,.22)'], [1, 'rgba(0,0,0,.5)']]);
    rr(c, cx - w / 2 + 2, bodyBottom - bodyH * 0.22, w - 4, bodyH * 0.22, w * 0.07);
    c.fill();

    // plate + exhaust
    plate(c, cx - w * 0.13, bodyTop + bodyH * 0.62, w * 0.26, bodyH * 0.17);
    if (style !== 'sport') {
      c.fillStyle = '#15181f';
      ell(c, cx - w * 0.26, bodyBottom - 2, 5.5, 3.6); c.fill();
      ell(c, cx + w * 0.26, bodyBottom - 2, 5.5, 3.6); c.fill();
    }

    // roof rails for suv
    if (style === 'suv') {
      c.fillStyle = '#1c1f26';
      for (const s of [-1, 1]) { rr(c, cx + s * w * 0.27 - 3, base - h * 1.0, 6, 10, 3); c.fill(); }
    }
    // spoiler
    if (style === 'sport' || style === 'hatch') {
      c.fillStyle = style === 'sport' ? '#101218' : G.shade(color, -0.25);
      rr(c, cx - w * 0.43, base - h * 0.8, w * 0.86, 8, 4); c.fill();
    }
    // police lightbar
    if (style === 'police') {
      c.fillStyle = '#15181f';
      rr(c, cx - w * 0.3, base - h * 1.04, w * 0.6, 9, 4); c.fill();
      c.save(); c.shadowBlur = 14;
      c.shadowColor = '#ff2b4a'; c.fillStyle = '#ff3b55';
      rr(c, cx - w * 0.28, base - h * 1.02, w * 0.26, 6, 3); c.fill();
      c.shadowColor = '#2d7dff'; c.fillStyle = '#3d8dff';
      rr(c, cx + w * 0.02, base - h * 1.02, w * 0.26, 6, 3); c.fill();
      c.restore();
    }
  }

  /* ── front view ── */
  function paintFront(c, style, color) {
    const cx = VCX, base = VBASE;

    const spec = {
      boxy:  { w: 164, h: 120, roofW: 0.78, bodyTop: 0.6, glassH: 0.24 },
      hatch: { w: 162, h: 112, roofW: 0.72, bodyTop: 0.56, glassH: 0.26 },
      sedan: { w: 170, h: 110, roofW: 0.7, bodyTop: 0.58, glassH: 0.24 },
      suv:   { w: 178, h: 132, roofW: 0.8, bodyTop: 0.58, glassH: 0.26 },
      sport: { w: 188, h: 92, roofW: 0.66, bodyTop: 0.6, glassH: 0.22 },
      police:{ w: 170, h: 114, roofW: 0.72, bodyTop: 0.58, glassH: 0.24 },
      truck: { w: 176, h: 168, roofW: 0.9, bodyTop: 0.9, glassH: 0 },
      bus:   { w: 176, h: 172, roofW: 0.92, bodyTop: 0.9, glassH: 0 }
    }[style] || { w: 166, h: 112, roofW: 0.72, bodyTop: 0.58, glassH: 0.24 };

    const w = spec.w, h = spec.h;
    const wheelH = h * 0.27, wheelW = w * 0.17;
    c.fillStyle = 'rgba(0,0,0,.34)';
    ell(c, cx, base + 1, w * 0.56, h * 0.075); c.fill();
    paintWheels(c, cx, base, w, wheelH, wheelW);

    const bodyBottom = base - h * 0.1;
    const bodyTop = base - h * spec.bodyTop;
    const bodyH = bodyBottom - bodyTop;

    c.fillStyle = grad(c, 0, bodyTop, 0, bodyBottom, [
      [0, G.shade(color, 0.3)], [0.38, color], [0.82, G.shade(color, -0.28)], [1, G.shade(color, -0.5)]
    ]);
    rr(c, cx - w / 2, bodyTop, w, bodyH, w * 0.085); c.fill();
    c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 1.5; c.stroke();
    c.fillStyle = grad(c, 0, bodyTop, 0, bodyTop + bodyH * 0.4, [[0, 'rgba(255,255,255,.4)'], [1, 'rgba(255,255,255,0)']]);
    rr(c, cx - w / 2 + w * 0.05, bodyTop + 1.5, w * 0.9, bodyH * 0.32, w * 0.05); c.fill();

    if (style === 'truck') {
      c.fillStyle = grad(c, 0, base - h, 0, base - h * 0.12, [[0, G.shade(color, 0.32)], [0.5, color], [1, G.shade(color, -0.3)]]);
      rr(c, cx - w / 2, base - h, w, h * 0.66, 12); c.fill();
      // windshield
      c.fillStyle = grad(c, 0, base - h * 0.9, 0, base - h * 0.62, [[0, '#4b6a8f'], [1, '#0c1522']]);
      rr(c, cx - w * 0.42, base - h * 0.92, w * 0.84, h * 0.25, 8); c.fill();
      // grille
      c.fillStyle = '#181b22';
      rr(c, cx - w * 0.32, base - h * 0.55, w * 0.64, h * 0.24, 6); c.fill();
      c.fillStyle = 'rgba(255,255,255,.14)';
      for (let i = 0; i < 4; i++) c.fillRect(cx - w * 0.28, base - h * 0.52 + i * h * 0.05, w * 0.56, 3);
      // lights
      c.save(); c.shadowColor = '#ffe9a0'; c.shadowBlur = 16;
      for (const s of [-1, 1]) {
        c.fillStyle = '#fff2c4';
        rr(c, cx + s * w * 0.44 - 10, base - h * 0.22, 20, 12, 4); c.fill();
      }
      c.restore();
      c.fillStyle = grad(c, 0, base - h * 0.17, 0, base - h * 0.02, [[0, '#4a4f5a'], [1, '#22262e']]);
      rr(c, cx - w / 2 - 3, base - h * 0.17, w + 6, h * 0.12, 5); c.fill();
      return;
    }
    if (style === 'bus') {
      c.fillStyle = grad(c, 0, base - h, 0, base - h * 0.12, [[0, G.shade(color, 0.34)], [0.5, color], [1, G.shade(color, -0.3)]]);
      rr(c, cx - w / 2, base - h, w, h * 0.86, 9); c.fill();
      c.fillStyle = grad(c, 0, base - h * 0.94, 0, base - h * 0.63, [[0, '#4a6a8f'], [1, '#0e1826']]);
      rr(c, cx - w * 0.42, base - h * 0.94, w * 0.84, h * 0.31, 8); c.fill();
      c.save(); c.shadowColor = '#ffe9a0'; c.shadowBlur = 14;
      for (const s of [-1, 1]) { c.fillStyle = '#fff2c0'; rr(c, cx + s * w * 0.4 - 9, base - h * 0.19, 18, 10, 4); c.fill(); }
      c.restore();
      c.fillStyle = grad(c, 0, base - h * 0.17, 0, base - h * 0.02, [[0, '#50555f'], [1, '#242831']]);
      rr(c, cx - w / 2 - 2, base - h * 0.17, w + 4, h * 0.13, 6); c.fill();
      return;
    }

    // greenhouse
    const roofBottom = bodyTop + 3;
    const roofTop = base - h * 0.985;
    const roofHW = (w * spec.roofW) / 2;
    const roofBW = w * 0.445;
    c.fillStyle = grad(c, 0, roofTop, 0, roofBottom, [[0, G.shade(color, 0.16)], [1, G.shade(color, -0.34)]]);
    poly(c, [[cx - roofHW, roofTop + 6], [cx + roofHW, roofTop + 6], [cx + roofBW, roofBottom], [cx - roofBW, roofBottom]]);
    c.closePath(); c.fill();
    c.fillStyle = grad(c, 0, roofTop, 0, roofTop + 11, [[0, G.shade(color, 0.5)], [1, G.shade(color, 0.05)]]);
    rr(c, cx - roofHW, roofTop, roofHW * 2, 11, 5); c.fill();
    glass(c, cx - roofHW + 9, roofTop + 9, (roofHW - 9) * 2, roofBottom - roofTop - 15, 13, 4);

    // hood line
    c.strokeStyle = 'rgba(0,0,0,.2)'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(cx - w * 0.4, bodyTop + 4); c.lineTo(cx + w * 0.4, bodyTop + 4); c.stroke();

    // headlights
    const hlY = bodyTop + bodyH * 0.32;
    const hlH = h * 0.08;
    c.save();
    c.shadowColor = 'rgba(255,235,170,.95)'; c.shadowBlur = 16;
    for (const s of [-1, 1]) {
      c.fillStyle = grad(c, 0, hlY, 0, hlY + hlH, [[0, '#ffffff'], [0.5, '#fff0b8'], [1, '#e8b048']]);
      rr(c, cx + s * w * 0.42 - (s > 0 ? w * 0.2 : 0), hlY, w * 0.2, hlH, hlH * 0.4);
      c.fill();
    }
    c.restore();
    // grille
    c.fillStyle = '#12151c';
    rr(c, cx - w * 0.2, hlY + hlH * 0.25, w * 0.4, hlH * 1.3, 5); c.fill();
    c.fillStyle = 'rgba(255,255,255,.16)';
    for (let i = 0; i < 3; i++) c.fillRect(cx - w * 0.16, hlY + hlH * 0.45 + i * hlH * 0.38, w * 0.32, 2);

    // bumper
    c.fillStyle = grad(c, 0, bodyBottom - bodyH * 0.22, 0, bodyBottom, [[0, 'rgba(0,0,0,0)'], [0.5, 'rgba(0,0,0,.26)'], [1, 'rgba(0,0,0,.55)']]);
    rr(c, cx - w / 2 + 2, bodyBottom - bodyH * 0.22, w - 4, bodyH * 0.22, w * 0.07); c.fill();
    plate(c, cx - w * 0.13, bodyTop + bodyH * 0.68, w * 0.26, bodyH * 0.15);

    if (style === 'sport') {
      c.fillStyle = '#0d0f14';
      rr(c, cx - w * 0.44, bodyBottom - 7, w * 0.88, 12, 5); c.fill();
    }
    if (style === 'police') {
      c.fillStyle = '#15181f';
      rr(c, cx - w * 0.3, base - h * 1.04, w * 0.6, 9, 4); c.fill();
      c.save(); c.shadowBlur = 14;
      c.shadowColor = '#2d7dff'; c.fillStyle = '#3d8dff';
      rr(c, cx - w * 0.28, base - h * 1.02, w * 0.26, 6, 3); c.fill();
      c.shadowColor = '#ff2b4a'; c.fillStyle = '#ff3b55';
      rr(c, cx + w * 0.02, base - h * 1.02, w * 0.26, 6, 3); c.fill();
      c.restore();
    }
  }

  /* ── public: get cached vehicle sprite ── */
  const vcache = new Map();
  Art.vehicleCanvas = function (style, color, view, hi) {
    const key = style + '|' + color + '|' + view + '|' + (hi ? 1 : 0);
    let c = vcache.get(key);
    if (c) return c;
    const scale = hi ? 2 : 1.5;
    c = mk(VW * scale, VH * scale);
    const x = c.getContext('2d');
    x.scale(scale, scale);
    if (view === 'front') paintFront(x, style, color);
    else paintRear(x, style, color);
    c._w = VW; c._h = VH;
    vcache.set(key, c);
    return c;
  };

  /* ═══════════════════════════════════════════════════════════
     PROPS (cached per type/seed/env)
     ═══════════════════════════════════════════════════════════ */
  const propCache = new Map();

  function propCanvas(type, seed, envId) {
    const key = type + '|' + seed + '|' + envId;
    let cached = propCache.get(key);
    if (cached) return cached;
    const env = Art.envById(envId);
    const r = G.seeded((seed + 1) * 977 + type.length * 131);
    let W = 160, H = 300;
    const c = mk(W, H);
    const x = c.getContext('2d');
    const R = (a, b) => a + r() * (b - a);

    if (type === 'palm') {
      H = 320; c.height = H; const cx = 80, base = H - 6;
      const lean = R(-18, 18);
      // trunk
      x.strokeStyle = '#6b4a2b'; x.lineWidth = 11; x.lineCap = 'round';
      x.beginPath(); x.moveTo(cx, base); x.quadraticCurveTo(cx + lean * 0.3, base - 130, cx + lean, base - 215); x.stroke();
      x.strokeStyle = 'rgba(0,0,0,.22)';
      for (let i = 0; i < 6; i++) {
        const t = i / 6;
        const px = cx + lean * t * t, py = base - 215 * t;
        x.lineWidth = 3; x.beginPath(); x.moveTo(px - 6, py); x.lineTo(px + 6, py - 2); x.stroke();
      }
      // fronds
      const fx = cx + lean, fy = base - 215;
      for (let i = 0; i < 9; i++) {
        const a = -Math.PI * 0.95 + (i / 8) * Math.PI * 0.9 + R(-0.1, 0.1);
        const len = R(62, 92);
        const ex = fx + Math.cos(a) * len, ey = fy + Math.sin(a) * len * 0.75 + 22;
        const mx = fx + Math.cos(a) * len * 0.55, my = fy + Math.sin(a) * len * 0.55 - 18;
        x.strokeStyle = i % 2 ? '#1f6b4a' : '#2b8557';
        x.lineWidth = 10; x.lineCap = 'round';
        x.beginPath(); x.moveTo(fx, fy); x.quadraticCurveTo(mx, my, ex, ey); x.stroke();
        x.strokeStyle = 'rgba(255,255,255,.14)'; x.lineWidth = 3;
        x.beginPath(); x.moveTo(fx, fy); x.quadraticCurveTo(mx, my - 2, ex, ey - 2); x.stroke();
      }
      // coconut
      x.fillStyle = '#4a3018';
      x.beginPath(); x.arc(fx - 4, fy + 10, 6, 0, 7); x.fill();
      x.beginPath(); x.arc(fx + 7, fy + 12, 5, 0, 7); x.fill();
    } else if (type === 'pine') {
      H = 300; c.height = H; const cx = 80, base = H - 4;
      const scale = R(0.85, 1.15);
      x.fillStyle = '#4a3320';
      rr(x, cx - 7 * scale, base - 60 * scale, 14 * scale, 60 * scale, 4); x.fill();
      const cols = env.prog === 'alpine' ? ['#2a5248', '#24635a', '#2f6e5f'] : ['#17452e', '#1c5538', '#256a45'];
      for (let i = 0; i < 4; i++) {
        const yy = base - (48 + i * 46) * scale;
        const ww = (72 - i * 13) * scale;
        const hh = (92 - i * 10) * scale;
        x.fillStyle = cols[i % cols.length];
        x.beginPath();
        x.moveTo(cx, yy - hh);
        x.lineTo(cx + ww, yy);
        x.lineTo(cx + ww * 0.55, yy - 12 * scale);
        x.lineTo(cx - ww * 0.55, yy - 12 * scale);
        x.lineTo(cx - ww, yy);
        x.closePath(); x.fill();
        x.fillStyle = 'rgba(255,255,255,.13)';
        x.beginPath(); x.moveTo(cx, yy - hh); x.lineTo(cx + ww, yy); x.lineTo(cx + ww * 0.3, yy); x.closePath(); x.fill();
        if (env.snow && i >= 2) {
          x.fillStyle = 'rgba(255,255,255,.85)';
          x.beginPath(); x.moveTo(cx, yy - hh); x.lineTo(cx + ww * 0.36, yy - hh * 0.64); x.lineTo(cx - ww * 0.36, yy - hh * 0.64); x.closePath(); x.fill();
        }
      }
    } else if (type === 'bush') {
      W = 160; H = 130; c.width = W; c.height = H;
      const cx = 80, base = H - 4;
      for (let i = 0; i < 5; i++) {
        const bx = cx + R(-36, 36), by = base - R(16, 38), rr2 = R(20, 34);
        x.fillStyle = ['#1f5c3a', '#256b44', '#2a7a4c'][i % 3];
        x.beginPath(); x.arc(bx, by, rr2, 0, 7); x.fill();
        x.fillStyle = 'rgba(255,255,255,.1)';
        x.beginPath(); x.arc(bx - rr2 * 0.25, by - rr2 * 0.3, rr2 * 0.5, 0, 7); x.fill();
      }
    } else if (type === 'cactus') {
      W = 140; H = 270; c.width = W; c.height = H;
      const cx = 70, base = H - 4;
      const hgt = R(150, 205);
      x.fillStyle = '#2f7a52';
      rr(x, cx - 15, base - hgt, 30, hgt, 15); x.fill();
      x.fillStyle = 'rgba(255,255,255,.14)';
      rr(x, cx - 9, base - hgt + 8, 6, hgt - 20, 3); x.fill();
      // arms
      const ay = base - hgt * R(0.45, 0.62);
      x.fillStyle = '#2a6e49';
      rr(x, cx - 52, ay, 40, 20, 10); x.fill();
      rr(x, cx - 52, ay - 56, 20, 70, 10); x.fill();
      rr(x, cx + 12, ay + 14, 44, 20, 10); x.fill();
      rr(x, cx + 36, ay - 40, 20, 70, 10); x.fill();
      x.fillStyle = 'rgba(255,255,255,.1)';
      rr(x, cx - 47, ay - 50, 4, 54, 2); x.fill();
      rr(x, cx + 41, ay - 34, 4, 54, 2); x.fill();
    } else if (type === 'rock') {
      W = 180; H = 140; c.width = W; c.height = H;
      const base = H - 4;
      x.fillStyle = grad(x, 0, 20, 0, base, [[0, '#9aa0a6'], [1, '#4e555c']]);
      poly(x, [[24, base], [40, base - 54], [86, base - 80], [132, base - 48], [156, base]]);
      x.closePath(); x.fill();
      x.fillStyle = 'rgba(255,255,255,.18)';
      poly(x, [[60, base - 68], [86, base - 80], [116, base - 58], [90, base - 52]]);
      x.closePath(); x.fill();
      x.fillStyle = 'rgba(0,0,0,.2)';
      poly(x, [[116, base - 58], [132, base - 48], [156, base], [100, base]]);
      x.closePath(); x.fill();
    } else if (type === 'lamp') {
      W = 160; H = 360; c.width = W; c.height = H;
      const cx = 40, base = H - 4;
      x.fillStyle = '#3a4152';
      rr(x, cx - 4, base - 320, 8, 320, 3); x.fill();
      x.strokeStyle = '#3a4152'; x.lineWidth = 8; x.lineCap = 'round';
      x.beginPath(); x.moveTo(cx, base - 318); x.quadraticCurveTo(cx + 20, base - 338, cx + 66, base - 326); x.stroke();
      // lamp head
      x.save();
      x.shadowColor = env.night ? 'rgba(255,210,130,.95)' : 'rgba(255,235,190,.4)';
      x.shadowBlur = env.night ? 34 : 10;
      x.fillStyle = env.night ? '#fff0c8' : '#e8e2d0';
      rr(x, cx + 52, base - 332, 34, 14, 6); x.fill();
      x.restore();
      if (env.night) {
        x.fillStyle = grad(x, 0, base - 320, 0, base - 60, [[0, 'rgba(255,210,130,.26)'], [1, 'rgba(255,210,130,0)']]);
        x.beginPath(); x.moveTo(cx + 58, base - 318); x.lineTo(cx + 104, base - 318); x.lineTo(cx + 130, base - 60); x.lineTo(cx + 24, base - 60); x.closePath(); x.fill();
      }
    } else if (type === 'sign') {
      W = 160; H = 280; c.width = W; c.height = H;
      const cx = 80, base = H - 4;
      x.fillStyle = '#5b6474';
      rr(x, cx - 4, base - 200, 8, 200, 3); x.fill();
      x.fillStyle = '#1d6fd1';
      rr(x, cx - 56, base - 264, 112, 74, 10); x.fill();
      x.strokeStyle = '#e9eef6'; x.lineWidth = 4; x.stroke();
      x.fillStyle = '#ffffff';
      rr(x, cx - 38, base - 246, 76, 10, 4); x.fill();
      rr(x, cx - 38, base - 226, 52, 10, 4); x.fill();
      x.fillStyle = '#ffd23d';
      poly(x, [[cx + 20, base - 205], [cx + 36, base - 228], [cx + 52, base - 205]]); x.fill();
    } else if (type === 'guard') {
      W = 260; H = 120; c.width = W; c.height = H;
      const base = H - 4;
      x.fillStyle = '#8d96a5';
      for (let i = 0; i < 4; i++) { rr(x, 12 + i * 72, base - 86, 12, 86, 3); x.fill(); }
      x.fillStyle = grad(x, 0, base - 82, 0, base - 30, [[0, '#d7dde6'], [0.5, '#9aa3b1'], [1, '#6d7584']]);
      rr(x, 0, base - 78, W, 26, 8); x.fill();
      rr(x, 0, base - 44, W, 18, 6); x.fill();
      x.save(); x.shadowColor = '#ff3344'; x.shadowBlur = 10; x.fillStyle = '#ff3d55';
      x.beginPath(); x.arc(18, base - 52, 7, 0, 7); x.fill();
      x.beginPath(); x.arc(W - 18, base - 52, 7, 0, 7); x.fill();
      x.restore();
    } else if (type === 'billboard') {
      W = 300; H = 360; c.width = W; c.height = H;
      const cx = 150, base = H - 4;
      x.fillStyle = '#39404f';
      rr(x, cx - 9, base - 190, 18, 190, 4); x.fill();
      // screen
      const neonCols = [['#ff2d78', '#7a2cff'], ['#00e0ff', '#0050ff'], ['#ffd23d', '#ff5a1f'], ['#35e0a1', '#0aa0c8']];
      const nc = neonCols[Math.floor(r() * neonCols.length)];
      x.fillStyle = '#0c1220';
      rr(x, cx - 132, base - 350, 264, 170, 14); x.fill();
      x.save();
      x.shadowColor = nc[0]; x.shadowBlur = 26;
      x.fillStyle = grad(x, cx - 120, base - 340, cx + 120, base - 190, [[0, nc[0]], [1, nc[1]]]);
      rr(x, cx - 120, base - 340, 240, 150, 10); x.fill();
      x.restore();
      x.fillStyle = 'rgba(4,6,14,.55)';
      rr(x, cx - 92, base - 312, 184, 26, 6); x.fill();
      rr(x, cx - 92, base - 272, 120, 16, 5); x.fill();
      x.fillStyle = 'rgba(255,255,255,.85)';
      rr(x, cx - 86, base - 307, 110, 16, 4); x.fill();
      rr(x, cx - 86, base - 268, 70, 8, 4); x.fill();
    } else if (type === 'building') {
      W = 300; H = 560; c.width = W; c.height = H;
      const base = H - 2;
      const cols = ['#101a30', '#131f38', '#0d162a', '#17233d'];
      const bw = R(190, 270), bh = R(330, 520);
      const bx = (W - bw) / 2;
      const bodyCol = cols[Math.floor(r() * cols.length)];
      x.fillStyle = grad(x, bx, base - bh, bx + bw, base, [[0, G.shade(bodyCol, 0.14)], [1, bodyCol]]);
      rr(x, bx, base - bh, bw, bh, 6); x.fill();
      // roof details
      x.fillStyle = '#0c1322';
      rr(x, bx + bw * 0.2, base - bh - 16, bw * 0.25, 18, 3); x.fill();
      x.fillRect(bx + bw * 0.72, base - bh - 44, 5, 46);
      x.save(); x.shadowColor = '#ff3344'; x.shadowBlur = 8; x.fillStyle = '#ff4d5e';
      x.beginPath(); x.arc(bx + bw * 0.72 + 2, base - bh - 46, 4, 0, 7); x.fill();
      x.restore();
      // windows grid
      const colsN = Math.max(4, Math.floor(bw / 34));
      const rowsN = Math.floor(bh / 38);
      const padX = 14, padY = 16;
      const cw = (bw - padX * 2) / colsN;
      const ch = (bh - padY * 2) / rowsN;
      for (let j = 0; j < rowsN; j++) {
        for (let i = 0; i < colsN; i++) {
          const lit = r() < (env.night ? 0.48 : 0.25);
          const wx = bx + padX + i * cw + cw * 0.12;
          const wy = base - bh + padY + j * ch + ch * 0.14;
          const ww = cw * 0.76, wh = ch * 0.66;
          if (lit) {
            const warm = r() < 0.72;
            x.fillStyle = warm ? (r() < 0.5 ? '#ffd98a' : '#ffe9b8') : '#8fe8ff';
            x.shadowColor = x.fillStyle; x.shadowBlur = 8;
            rr(x, wx, wy, ww, wh, 2); x.fill();
            x.shadowBlur = 0;
          } else {
            x.fillStyle = 'rgba(90,130,190,.16)';
            rr(x, wx, wy, ww, wh, 2); x.fill();
          }
        }
      }
      // neon strip
      if (r() < 0.55) {
        const ncol = ['#24d6e8', '#ff3d81', '#ffb020', '#9b7bff'][Math.floor(r() * 4)];
        x.save(); x.shadowColor = ncol; x.shadowBlur = 16; x.fillStyle = ncol;
        rr(x, bx + 10, base - bh + 6, bw - 20, 5, 3); x.fill();
        x.restore();
      }
    } else {
      // fallback tree
      x.fillStyle = '#2a6a45';
      x.beginPath(); x.arc(80, 200, 60, 0, 7); x.fill();
    }
    cached = c;
    cached._w = W; cached._h = H;
    propCache.set(key, cached);
    return cached;
  }
  Art.propCanvas = propCanvas;

  /* ═══════════════════════════════════════════════════════════
     SKY / PARALLAX BACKDROPS
     ═══════════════════════════════════════════════════════════ */
  const skyCache = new Map();

  Art.sky = function (envId, W, H, horizonY) {
    // W,H in device pixels; returns {far, mid} canvases of size W×H (horizon at horizonY)
    const key = envId + '|' + W + '|' + H;
    let s = skyCache.get(key);
    if (s) return s;
    const env = Art.envById(envId);
    const far = mk(W, H), fx = far.getContext('2d');
    const mid = mk(W, H), mx = mid.getContext('2d');
    const r = G.seeded(envId.length * 733 + W);

    // sky gradient
    const g = fx.createLinearGradient(0, 0, 0, horizonY + H * 0.05);
    env.sky.forEach((c, i) => g.addColorStop(Math.min(1, i / (env.sky.length - 1)), c));
    fx.fillStyle = g;
    fx.fillRect(0, 0, W, horizonY + 4);

    // stars
    if (env.stars > 0) {
      const n = Math.floor((W * H) / 9000 * env.stars);
      for (let i = 0; i < n; i++) {
        const x = r() * W, y = r() * horizonY * 0.9;
        const a = (0.25 + r() * 0.7) * env.stars * (1 - y / (horizonY * 1.1));
        const rad = r() < 0.85 ? 1 : 1.8;
        fx.fillStyle = `rgba(255,255,255,${a})`;
        fx.beginPath(); fx.arc(x, y, rad * (W / 420), 0, 7); fx.fill();
      }
    }

    // sun / moon
    const sx = W * env.sunX, sy = horizonY * env.sunY + horizonY * 0.1;
    const sr = Math.min(W, H) * 0.14;
    let rg = fx.createRadialGradient(sx, sy, 0, sx, sy, sr * 5);
    rg.addColorStop(0, env.sunGlow);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    fx.fillStyle = rg;
    fx.fillRect(sx - sr * 5, sy - sr * 5, sr * 10, sr * 10);
    fx.fillStyle = env.sun;
    fx.beginPath(); fx.arc(sx, sy, sr, 0, 7); fx.fill();
    if (env.night) {
      // crater / crescent shade
      fx.fillStyle = 'rgba(160,180,230,.25)';
      fx.beginPath(); fx.arc(sx - sr * 0.25, sy - sr * 0.15, sr * 0.22, 0, 7); fx.fill();
      fx.beginPath(); fx.arc(sx + sr * 0.3, sy + sr * 0.25, sr * 0.14, 0, 7); fx.fill();
    }

    // far silhouette (mountain range or skyline)
    const farY = horizonY - H * 0.005;
    if (env.mountains || envId === 'coast' || envId === 'desert') {
      // layered mountain silhouettes
      fx.fillStyle = env.far;
      fx.beginPath();
      fx.moveTo(0, farY);
      let px = 0;
      const step = W / 9;
      while (px <= W) {
        const hgt = H * (0.10 + r() * 0.17) * (env.mountains ? 1.5 : 0.7);
        fx.lineTo(px + step * 0.5, farY - hgt);
        fx.lineTo(px + step, farY - H * 0.01 * r());
        px += step;
      }
      fx.lineTo(W, farY); fx.closePath(); fx.fill();
      if (env.snow) {
        // little snow caps
        fx.fillStyle = 'rgba(255,255,255,.7)';
        px = 0;
        const step2 = W / 9;
        while (px <= W) {
          const hgt = H * (0.10 + r() * 0.17) * 1.5;
          const cx2 = px + step2 * 0.5, cy2 = farY - hgt;
          fx.beginPath(); fx.moveTo(cx2, cy2); fx.lineTo(cx2 + hgt * 0.12, cy2 + hgt * 0.22); fx.lineTo(cx2 - hgt * 0.12, cy2 + hgt * 0.22); fx.closePath(); fx.fill();
          px += step2;
        }
      }
    } else if (env.neon || envId === 'city' || envId === 'highway') {
      // city skyline
      let px = 0;
      for (let layer = 0; layer < 2; layer++) {
        px = 0;
        while (px < W) {
          const bw = W * (0.03 + r() * 0.055);
          const bh = H * (0.06 + r() * (layer ? 0.17 : 0.11));
          fx.fillStyle = layer ? env.far : env.far;
          fx.globalAlpha = layer ? 0.85 : 1;
          fx.fillRect(px, farY - bh, bw + 1, bh + 2);
          // lit windows
          if (layer) {
            const cols = Math.max(1, Math.floor(bw / (W * 0.011)));
            const rows = Math.floor(bh / (H * 0.018));
            for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
              if (r() < 0.32) {
                fx.fillStyle = r() < 0.7 ? 'rgba(255,214,130,.75)' : 'rgba(120,220,255,.7)';
                fx.fillRect(px + 3 + i * (bw - 4) / cols, farY - bh + 4 + j * (bh - 6) / rows, (bw - 4) / cols * 0.55, (bh - 6) / rows * 0.5);
              }
            }
          }
          px += bw + W * 0.004;
        }
      }
      fx.globalAlpha = 1;
    }

    // horizon haze glow on far layer
    rg = fx.createLinearGradient(0, horizonY - H * 0.09, 0, horizonY + 5);
    rg.addColorStop(0, 'rgba(0,0,0,0)');
    rg.addColorStop(1, env.fog);
    fx.globalAlpha = 0.7;
    fx.fillStyle = rg;
    fx.fillRect(0, horizonY - H * 0.09, W, H * 0.1);
    fx.globalAlpha = 1;

    // mid layer: near hills / treeline / low skyline (two tiles wide so it can wrap)
    const midY = horizonY;
    if (envId === 'forest' || envId === 'mountain') {
      mx.fillStyle = env.mid;
      for (let i = 0; i < 26; i++) {
        const x = r() * W, hh = H * (0.04 + r() * 0.08);
        const ww = W * (0.02 + r() * 0.025);
        mx.beginPath();
        mx.moveTo(x, midY + 4);
        mx.lineTo(x + ww * 0.5, midY - hh);
        mx.lineTo(x + ww, midY + 4);
        mx.closePath(); mx.fill();
      }
      mx.fillRect(0, midY - 2, W, 6);
    } else if (envId === 'city' || envId === 'highway') {
      mx.fillStyle = env.mid;
      let px2 = 0;
      while (px2 < W) {
        const bw = W * (0.05 + r() * 0.07);
        const bh = H * (0.04 + r() * 0.1);
        mx.fillRect(px2, midY - bh, bw + 1, bh + 4);
        px2 += bw + W * 0.01;
      }
    } else {
      // soft dune / hill line
      mx.fillStyle = env.mid;
      mx.beginPath();
      mx.moveTo(0, midY + 4);
      for (let x = 0; x <= W; x += W / 12) {
        mx.lineTo(x, midY - H * (0.02 + 0.035 * Math.sin(x * 0.004 + r() * 2)));
      }
      mx.lineTo(W, midY + 4); mx.closePath(); mx.fill();
    }

    // clouds
    if (!env.night) {
      fx.save();
      for (let i = 0; i < 5; i++) {
        const cx = r() * W, cy = horizonY * (0.16 + r() * 0.38), cw = W * (0.09 + r() * 0.1);
        fx.globalAlpha = 0.12 + r() * 0.1;
        fx.fillStyle = '#ffffff';
        for (let j = 0; j < 4; j++) {
          fx.beginPath();
          fx.ellipse(cx + (j - 1.5) * cw * 0.42, cy + (j % 2) * cw * 0.08, cw * 0.55, cw * 0.2, 0, 0, 7);
          fx.fill();
        }
      }
      fx.restore();
    }

    s = { far, mid };
    skyCache.set(key, s);
    if (skyCache.size > 14) {
      const first = skyCache.keys().next().value;
      skyCache.delete(first);
    }
    return s;
  };
})();
