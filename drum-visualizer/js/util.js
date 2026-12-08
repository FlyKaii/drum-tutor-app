// Shared helpers and the scene registry.
window.DV = window.DV || {};
(function (DV) {
  const U = (DV.util = {});
  U.TAU = Math.PI * 2;
  U.rand = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
  U.randInt = (a, b) => Math.floor(U.rand(a, b + 1));
  U.pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  U.clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  U.lerp = (a, b, t) => a + (b - a) * t;
  U.sign = () => (Math.random() < 0.5 ? -1 : 1);
  U.wrapHue = (h) => ((h % 360) + 360) % 360;
  U.hsl = (h, s, l, a = 1) => `hsla(${U.wrapHue(h) | 0},${s}%,${l}%,${a})`;
  U.decay = (v, rate, dt) => v * Math.exp(-rate * dt);

  // Shortest-path hue interpolation.
  U.lerpHue = (a, b, t) => {
    let d = ((b - a + 540) % 360) - 180;
    return U.wrapHue(a + d * t);
  };

  // HSL (0-360, 0-1, 0-1) -> [r,g,b] 0-255
  U.hslToRgb = (h, s, l) => {
    h = U.wrapHue(h) / 360;
    const f = (n) => {
      const k = (n + h * 12) % 12;
      const a = s * Math.min(l, 1 - l);
      return 255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
    };
    return [f(0), f(8), f(4)];
  };

  // Frame-rate independent "trail" fade: paints a translucent layer so that
  // after one 60fps frame, `alpha` of the previous image is covered.
  U.fade = (ctx, W, H, rgb, alpha, dt) => {
    const a = 1 - Math.pow(1 - alpha, dt * 60);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.fillStyle = `rgba(${rgb},${a})`;
    ctx.fillRect(0, 0, W, H);
  };

  U.polygon = (ctx, x, y, r, sides, rot = 0) => {
    for (let i = 0; i <= sides; i++) {
      const a = rot + (i / sides) * U.TAU;
      const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
  };

  // Scenes register themselves here; app.js builds the menu from this list.
  DV.scenes = [];
  DV.registerScene = (def) => DV.scenes.push(def);
})(window.DV);
