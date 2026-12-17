/* ═══════════════════════════════════════════════════════════
   شتاب — eitaa: آماده‌سازی برای مینی‌اپ / وب‌اپ ایتا + کانال
   (همان سازوکار نسخهٔ اصلی: SDK ایتا، کانال NiZAC_WorkSpace)
   ═══════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const G = (window.G = window.G || {});
  const E = (G.Eitaa = {});
  E.CHANNEL_URL = 'https://eitaa.com/NiZAC_WorkSpace';
  E.CHANNEL_NAME = 'کانال نی‌زک';

  function app() {
    try {
      return window.Eitaa && window.Eitaa.WebApp ? window.Eitaa.WebApp : null;
    } catch (e) { return null; }
  }

  // درخواست آماده‌سازی و تمام‌صفحه‌شدن وب‌اپ ایتا (مثل نسخهٔ اصلی)
  E.ready = function () {
    const a = app();
    if (!a) return false;
    try {
      if (typeof a.ready === 'function') a.ready();
      if (typeof a.expand === 'function') a.expand();
      return true;
    } catch (e) { return false; }
  };

  // بازکردن کانال: داخل ایتا با openEitaaLink، بیرون با لینک جدید
  E.openChannel = function () {
    const url = E.CHANNEL_URL;
    const a = app();
    try {
      if (a && typeof a.openEitaaLink === 'function') {
        a.openEitaaLink(url);
        return 'eitaa';
      }
    } catch (e) {}
    try {
      const w = window.open(url, '_blank');
      if (!w) {
        // بعضی مرورگرها/وب‌ویوها پنجرهٔ جدید را می‌بندند
        location.href = url;
        return 'location';
      }
      return 'window';
    } catch (e) {
      try { location.href = url; } catch (e2) {}
      return 'location';
    }
  };

  // اگر SDK ایتا دیرتر از اسکریپت‌های بازی لود شد، در رویداد load دوباره آماده‌سازی کن
  window.addEventListener('load', function () { E.ready(); });

  // لرزش با اولویت ایتا (G.haptic هم جداگانه ایتا را صدا می‌زند)
  E.haptic = function (kind) {
    const a = app();
    if (!a || !a.HapticFeedback || typeof a.HapticFeedback.impactOccurred !== 'function') return;
    try { a.HapticFeedback.impactOccurred(kind || 'light'); } catch (e) {}
  };

})();
