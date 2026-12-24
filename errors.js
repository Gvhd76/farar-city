// Shows one short Persian message when the game hits an uncaught error.
// Loaded before app.js so it catches problems during startup too.
(function () {
  var shown = false;
  var text = 'خطایی پیش آمد. اگر بازی درست کار نکرد، صفحه را دوباره باز کن.';

  function show() {
    try {
      if (shown) return;
      shown = true;
      var el = document.getElementById('fararError');
      if (!el) {
        el = document.createElement('div');
        el.id = 'fararError';
        el.setAttribute('role', 'alert');
        el.style.cssText =
          'position:fixed;left:50%;bottom:calc(4vh + env(safe-area-inset-bottom,0px));' +
          'transform:translateX(-50%);z-index:2147483647;max-width:min(92vw,420px);' +
          'padding:12px 16px;border-radius:14px;background:#101c29f2;color:#fff;' +
          'border:1px solid #ffffff33;font:500 15px Vazir,Arial,sans-serif;' +
          'text-align:center;line-height:1.7;box-shadow:0 8px 24px #0008;pointer-events:none';
        el.textContent = text;
        document.body.appendChild(el);
      }
    } catch (e) {}
  }

  window.addEventListener('error', function (event) {
    try {
      console.error(event.error || event.message || event);
    } catch (e) {}
    show();
  });

  window.addEventListener('unhandledrejection', function (event) {
    try {
      console.error(event.reason);
    } catch (e) {}
    show();
  });
})();
