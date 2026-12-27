// Shared optical effects, bubbles, fish, and the ink texture.
const TAU = Math.PI * 2;
const bound = (t) => Math.min(1, Math.max(0, t));
const smooth = (t) => bound(t) ** 2 * (3 - 2 * bound(t));
const wrap = (t) => t - Math.floor(t);
const seed = (n) => wrap(Math.sin(n * 423.77 + 4) * 5547.43);
const images = new Map();
const imageFor = (key) => {
  if (!images.has(key)) {
    const image = new Image();
    image.src = sources[key];
    images.set(key, image);
  }
  return images.get(key);
};

function filmGrain() {
  const tex = document.createElement('canvas');
  tex.width = tex.height = 230;
  const c = tex.getContext('2d');
  c.fillRect(0, 0, 230, 230);
  c.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 4600; i++) {
    c.globalAlpha = 0.14 + seed(i) * 0.65;
    c.fillRect(
      seed(i + 1) * 230,
      seed(i + 5) * 230,
      0.5 + seed(i + 2) ** 8 * 3,
      0.6 + seed(i + 8) ** 6 * 1.6,
    );
  }
  document.documentElement.style.setProperty('--flecks', 'url(' + tex.toDataURL() + ')');
}

function surface(canvas) {
  const W = canvas.clientWidth,
    H = canvas.clientHeight;
  const res = Math.min(2, devicePixelRatio, 2400 / Math.max(W, H));
  const x = Math.round(W * res),
    y = Math.round(H * res);
  if (x !== canvas.width || y !== canvas.height) {
    canvas.width = x;
    canvas.height = y;
  }
  const c = canvas.getContext('2d', { alpha: false });
  c.setTransform(res, 0, 0, res, 0, 0);
  c.globalAlpha = 1;
  return { c, W, H };
}

function flare(c, x, y, r, color, alpha) {
  if (alpha <= 0) return;
  const glow = c.createRadialGradient(x, y, 0, x, y, r);
  glow.addColorStop(0, 'rgba(' + color + ',' + alpha + ')');
  glow.addColorStop(0.22, 'rgba(' + color + ',' + alpha * 0.48 + ')');
  glow.addColorStop(1, 'rgba(' + color + ',0)');
  c.fillStyle = glow;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}

function beacon(c, mode, loc, t, w, h) {
  const [lx, ly, angle] = loc;
  const x = w * lx,
    y = h * ly;
  const hue = mode === 'noir' ? '255,31,28' : '255,192,69';
  const phase = t * 0.95;
  const pulse = (0.5 + 0.5 * Math.cos(phase)) ** 7;
  c.save();
  c.globalCompositeOperation = 'screen';
  if (angle !== undefined) {
    c.save();
    c.translate(x, y);
    c.rotate(-angle - Math.sin(phase) * 0.052);
    const span = w * (0.44 + pulse * 0.16);
    const grad = c.createLinearGradient(0, 0, -span, 0);
    grad.addColorStop(0, 'rgba(' + hue + ',' + (0.2 + pulse * 0.43) + ')');
    grad.addColorStop(1, 'rgba(' + hue + ',0)');
    c.fillStyle = grad;
    c.beginPath();
    c.moveTo(0, -h * 0.017);
    c.lineTo(-span, -span * 0.155);
    c.lineTo(-span, span * 0.15);
    c.lineTo(0, h * 0.017);
    c.fill();
    c.restore();
    flare(c, x, y, w * (0.068 + 0.11 * pulse), hue, 0.3 + pulse * 0.51);
    if (pulse > 0.05) {
      c.save();
      c.translate(x, y);
      c.scale(1, 0.028);
      flare(c, 0, 0, w * 0.26, '255,234,181', pulse * 0.85);
      c.restore();
    }
  } else {
    flare(
      c,
      x,
      y,
      w * (mode === 'noir' ? 0.05 : 0.105),
      hue,
      0.22 + 0.1 * Math.cos(t * 4.5) + pulse * 0.28,
    );
  }
  c.restore();
}

// A depth-sorted school. Each fish's flexible tail trails its changing heading.
function shoal(c, mode, t, w, h, room) {
  const n = room ? 8 : 17;
  const pass = wrap(t / 25 + 0.11);
  const heading = mode === 'cel' ? -1 : 1;
  const x0 = -w * 0.09 + pass * w * 0.69;
  const y0 = room ? 0.263 : 0.485;
  c.save();
  c.globalAlpha *= bound(pass * 8) * bound((1 - pass) * 9) * (mode === 'noir' ? 0.66 : 0.8);
  for (let i = 0; i < n; i++) {
    const d = 0.48 + (0.5 * i) / n;
    const f = t * (4.5 + seed(i) * 2.8) + i * 3.5;
    const x = x0 + seed(i + 41) * w * 0.148;
    const y =
      h *
      (y0 -
        0.26 * pass +
        0.048 * Math.sin(pass * TAU) +
        (seed(i + 13) - 0.5) * 0.087 +
        0.005 * Math.sin(f * 0.52));
    c.save();
    const dx = mode === 'cel' ? w * 0.77 - x * 0.72 : x;
    c.translate(room ? dx + w * 0.14 : dx, y);
    c.rotate(heading * (-0.28 + 0.17 * Math.cos(pass * TAU) + 0.05 * Math.sin(f)));
    const size = w * 0.0162 * d * (room ? 0.72 : 1);
    c.scale(size * heading, size);
    c.fillStyle = mode === 'ink' ? '#031d26' : mode === 'cel' ? '#d5fcff' : '#fff1dd';
    const flick = Math.sin(f) * 0.105;
    c.beginPath();
    c.moveTo(0.62, 0);
    c.quadraticCurveTo(0.23, -0.16, -0.38, flick);
    c.lineTo(-0.63, flick * 1.4 - 0.136);
    c.lineTo(-0.57 + flick * 0.32, flick * 1.5);
    c.lineTo(-0.64, flick * 1.4 + 0.13);
    c.lineTo(-0.38, flick + 0.023);
    c.quadraticCurveTo(0.27, 0.18, 0.62, 0);
    c.fill();
    c.restore();
  }
  c.restore();
}

// The bell contracts first, then the arms drift up in its wake. Depth affects
// the bell's size, buoyancy, highlights and lateral drift independently.
function medusae(c, t, w, h) {
  c.save();
  const opacity = c.globalAlpha;
  c.globalCompositeOperation = 'screen';
  for (let i = 0; i < 3; i++) {
    const beat = t * (1.78 + i * 0.23) + i * 3.6;
    const pulse = (0.5 + 0.5 * Math.cos(beat)) ** 2;
    const travel = wrap(t / (36 + 7 * i) + [0.31, 0.69, 0.46][i]);
    const radius = w * [0.019, 0.012, 0.009][i];
    const x = w * ([0.246, 0.522, 0.8][i] + 0.022 * Math.sin(travel * 9 + i));
    const y = h * (0.72 - 0.93 * travel + 0.009 * Math.sin(beat));
    c.save();
    c.translate(x, y);
    c.rotate(0.28 * Math.cos(travel * 9 + i));
    c.scale(radius, radius);
    c.globalAlpha = opacity * smooth(travel * 6) * smooth((1 - travel) * 6) * [0.71, 0.57, 0.68][i];
    const bell = 1 - 0.19 * pulse;
    const height = 0.97 + 0.19 * pulse;
    const glow = c.createLinearGradient(0, -height, 0, 0.3);
    glow.addColorStop(0, 'rgba(233,175,187,.58)');
    glow.addColorStop(0.72, 'rgba(243,141,167,.19)');
    glow.addColorStop(1, 'rgba(242,151,113,.46)');
    c.fillStyle = glow;
    c.strokeStyle = 'rgba(255,185,165,.78)';
    c.lineWidth = 0.041;
    c.beginPath();
    c.ellipse(0, 0, bell, height, 0, Math.PI, TAU);
    c.bezierCurveTo(0.86, 0.27, -0.86, 0.27, -bell, 0);
    c.fill();
    c.stroke();
    for (let j = -4; j <= 4; j++) {
      const base = j * 0.173 * bell;
      const length = 1.55 + seed(j + 25 * i) * 1.9;
      c.lineWidth = j % 3 === 0 ? 0.052 : 0.023;
      c.strokeStyle = 'rgba(255,171,140,' + (0.41 + 0.23 * Math.cos(j * 1.2)) + ')';
      c.beginPath();
      c.moveTo(base, 0);
      for (let k = 1; k <= 18; k++) {
        const u = k / 18;
        const px =
          base * (1 - 0.46 * u) +
          u * 0.34 * Math.sin(7 * u - beat + j * 0.3) +
          u * u * 0.27 * Math.sin(3 * u - t);
        c.lineTo(px, length * u + u * 0.16 * Math.sin(beat - 4 * u));
      }
      c.stroke();
    }
    c.restore();
  }
  c.restore();
}

function current(c, t, w, h, origin, mode, fast = 1) {
  c.save();
  const opacity = c.globalAlpha;
  c.fillStyle = mode === 'ink' ? '#bafff3' : '#fff';
  for (let i = 0; i < 138; i++) {
    const d = seed(i + 161);
    const y = wrap(seed(i + 7) - t * (0.004 + d * 0.018) * fast);
    const x = wrap(seed(i + 505) + 0.014 * Math.cos(y * 8 + i) + t * d * 0.003);
    c.globalAlpha = opacity * (0.09 + 0.56 * seed(i + 17)) * (0.7 + 0.3 * Math.cos(t * 1.33 + i));
    const r = (0.00022 + 0.00105 * d * d) * w;
    if (i % 15 === 1 && mode === 'cel') {
      flare(c, x * w, y * h, r * 6, '145,240,255', 0.65);
      c.fillStyle = '#fff6cd';
    }
    c.beginPath();
    c.arc(x * w, y * h, r, 0, TAU);
    c.fill();
  }
  if (origin) {
    for (let i = 0; i < 22; i++) {
      // Small bubbles rise more slowly. A slight cross current pulls each breath to the right.
      const d = seed(i + 48);
      const age = wrap(t * (0.13 + 0.096 * d) + seed(i + 24));
      const r = w * (0.0007 + 0.0028 * d ** 2) * (1 + 0.5 * age);
      const x =
        w *
        (origin[0] +
          (seed(i) - 0.5) * (0.021 + age * 0.033) +
          Math.sin(age * 11 + i) * 0.007 +
          age * 0.039);
      const y = h * (origin[1] - 0.49 * age);
      c.globalAlpha = opacity * 0.78 * bound(age * 18) * bound((1 - age) * 9);
      c.strokeStyle = mode === 'ink' ? '#c5fff2' : '#fff';
      c.lineWidth = Math.max(0.55, r * 0.15);
      c.beginPath();
      c.ellipse(x, y, r, r * (0.92 + 0.16 * Math.cos(age * 24)), 0.4, 0, TAU);
      c.stroke();
      c.fillStyle = '#fff';
      c.beginPath();
      c.arc(x - r * 0.35, y - r * 0.44, 0.29 * r, 0, TAU);
      c.fill();
    }
  }
  c.restore();
}

function speedLines(view, t, alpha) {
  if (alpha <= 0) return;
  const { c, W, H } = view;
  c.save();
  c.globalAlpha = alpha;
  c.translate(W * 0.5, H * 0.5);
  c.scale(W, H);
  for (let i = 0; i < 135; i++) {
    c.save();
    c.rotate(i * 2.39996);
    const end = 0.22 + 0.31 * seed(i + 5 + Math.floor(t * 12));
    c.fillStyle = i % 3 === 0 ? '#141011' : '#fff6dc';
    c.beginPath();
    c.moveTo(end, 0);
    c.lineTo(0.89, 0.001 + seed(i) * 0.009);
    c.lineTo(0.9, -0.002);
    c.fill();
    c.restore();
  }
  c.restore();
}

// Turn the card with a diagonal, inked page edge.
function comicWipe(view, amount, reverse, render) {
  const { c, W, H } = view;
  const slant = W * 0.153,
    edge = (W + slant) * amount;
  c.save();
  if (reverse) {
    c.translate(W, 0);
    c.scale(-1, 1);
  }
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(edge, 0);
  c.lineTo(edge - slant, H);
  c.lineTo(0, H);
  c.closePath();
  c.save();
  c.clip();
  if (reverse) {
    c.scale(-1, 1);
    c.translate(-W, 0);
  }
  render();
  c.restore();
  c.beginPath();
  c.moveTo(edge, 0);
  c.lineTo(edge - slant, H);
  c.lineWidth = W * 0.022;
  c.strokeStyle = '#03141b';
  c.stroke();
  c.lineWidth = W * 0.009;
  c.strokeStyle = '#ffc44a';
  c.stroke();
  c.restore();
}
