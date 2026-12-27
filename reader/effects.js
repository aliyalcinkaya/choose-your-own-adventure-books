// The paintings and camera cues live with each book. These are the moving
// layers between the artwork and the captions, drawn in panel coordinates.
const { plates, reactions = {}, lights = {}, strips = {}, current: currents = {} } = edition.cinema;
const layered = {};

function airborne(c, t, kind) {
  const dust = kind === 'dust',
    ash = kind === 'ash',
    stars = kind === 'stars';
  const colors = dust
    ? ['#fff4ad', '#e6a152']
    : ash
      ? ['#ffdb6a', '#fe672a']
      : ['#fff6c5', '#ffe5a8'];
  const count = stars ? 80 : dust ? 78 : 42;
  for (let i = 0; i < count; i++) {
    const z = seed(i + 19),
      phase = seed(i + 11);
    const size = (0.35 + z * z * 2.7) * (dust ? 1.35 : 1);
    const blink = 0.5 + 0.5 * Math.sin(phase * TAU + t * (1 + z * 1.8));
    if (stars) {
      const x = seed(i + 8) * 1600,
        y = phase * 600;
      const glow = blink ** 8;
      c.globalAlpha = 0.18 + glow * 0.7;
      c.fillStyle = i % 3 ? '#fff6df' : '#6ae5ff';
      c.fillRect(x - size / 2, y - size / 2, size, size);
      if (i % 8 === 0 && glow > 0.34) {
        c.fillRect(x - size * 3, y - 0.55, size * 6, 1.1);
        c.fillRect(x - 0.55, y - size * 3, 1.1, size * 6);
      }
      continue;
    }
    const x =
      wrap(seed(i + 77) + t * (dust ? 0.055 + z * 0.18 : ash ? 0.035 + z * 0.027 : 0.01 * z)) *
      1600;
    const age = wrap(phase + t * (ash ? 0.045 + z * 0.13 : 0.009 + z * 0.019));
    const y = (1 - age) * (dust ? 640 : 910) + (dust ? 260 : 0) + Math.sin(z * 13 + t * 1.55) * 18;
    c.globalAlpha =
      (0.25 + 0.65 * blink) * Math.sin(age * Math.PI) * (dust ? 0.54 : ash ? 0.94 : 0.64);
    c.fillStyle = colors[i % 2];
    c.fillRect(x, y, size * (dust ? 4.8 : 1), size * (ash ? 1.8 : 0.91));
  }
  c.globalAlpha = 1;
}

// Foreground leaves twist around the midrib while following the breeze.
// The larger, nearer leaves traverse the panel first.
function canopy(c, t, gust) {
  for (let i = 0; i < 14; i++) {
    const z = 0.2 + 0.8 * seed(i + 40),
      phase = seed(i),
      a = wrap(phase + t * (gust ? 0.16 : 0.048) * z);
    const x = a * 1940 - 160,
      y = wrap(seed(i + 3) + a * 0.56) * 1040 - 55 + Math.sin(16 * a + phase) * 55 * z;
    c.save();
    c.translate(x, y);
    c.rotate(phase * TAU + a * 8 + Math.sin(t * z * 2.8));
    c.scale(z * 1.05, z * Math.cos(a * 18));
    c.globalAlpha = 0.32 + 0.54 * z;
    c.fillStyle = ['#cccb51', '#a5b734', '#e98121', '#5ba45a'][i % 4];
    c.beginPath();
    c.moveTo(-18, 0);
    c.quadraticCurveTo(-6, -11, 19, 0);
    c.quadraticCurveTo(-9, 14, -18, 0);
    c.fill();
    c.fillStyle = '#122e27';
    c.beginPath();
    c.moveTo(-18, 0);
    c.lineTo(17, 0.4);
    c.quadraticCurveTo(-9, 13, -18, 0);
    c.fill();
    c.restore();
  }
}

function lightTrails(c, t, mode) {
  const jump = mode === 'jump',
    trench = mode === 'trench',
    tunnel = mode === 'drop';
  c.save();
  c.translate(800, tunnel ? 460 : jump ? 386 : 380);
  for (let i = 0; i < (jump ? 145 : 68); i++) {
    const a = TAU * seed(i + 29);
    const age = wrap(seed(i) + t * (0.55 + seed(i + 51) * 0.6));
    const radius = 50 + age ** 2 * 1060;
    const size = (jump ? 128 : 65) * age * age;
    const x = Math.cos(a),
      y = Math.sin(a) * 0.67;
    if (trench && Math.abs(x) < 0.7) continue;
    c.strokeStyle = tunnel ? '#edffe4' : trench ? '#ffae61' : i % 3 ? '#c3f7ff' : '#71c4fd';
    c.lineWidth = 0.58 + age * age * 2.5;
    c.globalAlpha = (jump ? 0.64 : 0.42) * Math.sin(Math.PI * age);
    c.beginPath();
    c.moveTo(radius * x, radius * y);
    c.lineTo((radius + size) * x, (radius + size) * y);
    c.stroke();
  }
  c.restore();
}

// A banked pass by a wedge of small courier craft, independent of the
// camera move. Project each hull face so the far wing foreshortens.
const hull = [
  [1, 0, 0],
  [-0.9, -0.08, 0],
  [-0.7, 0.16, 0],
  [-0.98, 0.04, -0.87],
  [-0.98, 0.04, 0.87],
  [0.05, -0.24, 0],
  [-0.87, -0.44, 0],
  [-0.78, 0, 0.12],
];
const facets = [
  [3, 1, 0, '#dcc994'],
  [2, 4, 0, '#425b63'],
  [1, 2, 0, '#193039'],
  [1, 5, 0, '#fff0c8'],
  [1, 6, 7, '#c45b25'],
  [7, 5, 1, '#6396a0'],
];
function flyby(c, t, pass) {
  const battle = pass === 'battle';
  const n = battle ? 2 : 3;
  for (let i = 0; i < n; i++) {
    const a = wrap((t + (battle ? 2 : 1.1)) / (battle ? 5.8 : 12.9) - i * 0.018);
    if (a > 0.52) continue;
    const u = a / 0.52;
    const z = 1 / (1.48 - u * 0.87);
    const x = (u * z * 0.78 - 0.08) * 1640;
    const y =
      (battle ? 650 : 350) - u * 265 + Math.sin(u * TAU - 0.3) * (battle ? 120 : 39) + i * 35;
    const bank = Math.sin(u * 4.1 - 0.7) * 0.87 - 0.16;
    const scale = (battle ? 46 : 25) * z * (1 - i * 0.13);
    const slope = battle ? -0.52 + 0.54 * Math.cos(u * TAU) : -0.16;
    const points = hull.map(([xx, yy, zz]) => {
      const depth = zz * Math.cos(bank) - yy * Math.sin(bank);
      return [
        (xx + depth * 0.3) / (1 + 0.18 * depth),
        (yy * Math.cos(bank) + zz * Math.sin(bank)) / (1 + 0.18 * depth),
      ];
    });
    c.save();
    c.translate(x, y);
    c.rotate(slope);
    c.scale(scale, scale);
    c.fillStyle = '#ffd082bc';
    c.beginPath();
    c.moveTo(-1, -0.033);
    c.lineTo(-4.5 - seed(i) * Math.cos(t * 9), 0);
    c.lineTo(-1, 0.046);
    c.fill();
    for (const [a, b, d, color] of facets) {
      c.beginPath();
      c.moveTo(...points[a]);
      c.lineTo(...points[b]);
      c.lineTo(...points[d]);
      c.closePath();
      c.fillStyle = color;
      c.fill();
      c.lineWidth = 0.029;
      c.strokeStyle = '#071923';
      c.stroke();
    }
    flare(c, -0.91, 0, 0.55, '255,153,48', 0.85);
    c.restore();
  }
}

function salvo(c, t, green) {
  for (let i = 0; i < 7; i++) {
    const start = seed(i + 32),
      u = wrap(t * 0.36 + start) * 9;
    if (u > 1) continue;
    const left = i % 2 === 0;
    const x = left ? -80 : 1680;
    const y = seed(i + 71) * 850;
    c.save();
    c.translate(x, y);
    c.rotate(Math.atan2(235 + start * 400 - y, left ? 1690 : -1690));
    c.lineCap = 'round';
    const a = u * 2100 - 280,
      b = a + 120 + 95 * start;
    for (const [w, color] of [
      [18, green ? '#58ed5e47' : '#f7482e5c'],
      [8, green ? '#88ff69' : '#ff5029'],
      [2.6, '#fff6ce'],
    ]) {
      c.beginPath();
      c.moveTo(a, 0);
      c.lineTo(b, 0);
      c.strokeStyle = color;
      c.lineWidth = w;
      c.stroke();
    }
    c.restore();
  }
}

function blast(c, t, loc, level, space) {
  const x = loc[0] * 1600,
    y = loc[1] * 900;
  const pulse = level > 0 && level < 1 ? Math.sin(level * Math.PI) : 0;
  c.save();
  c.translate(x, y);
  c.globalCompositeOperation = 'screen';
  flare(c, 0, 0, 288 + 141 * pulse, '255,100,24', 0.26 + 0.13 * Math.sin(t * 8) + pulse * 0.57);
  for (let i = 0; i < 54; i++) {
    const a = seed(i) * TAU,
      age = wrap(t * (0.76 + seed(i + 24) * 0.46) + seed(i + 27));
    const r = 50 + (180 + seed(i + 32) * 430) * (1 - (1 - age) ** 1.7);
    const fall = space ? 0 : 310 * age * age;
    const dx = Math.cos(a),
      dy = Math.sin(a);
    c.globalAlpha = (1 - age) * 0.91;
    c.strokeStyle = i % 2 ? '#fff5a9' : '#ff981c';
    c.lineWidth = 1.4 + seed(i + 15) * 3;
    c.beginPath();
    c.moveTo(r * dx, r * dy + fall);
    c.lineTo((r - 17) * dx, (r - 17) * dy + fall * (1 - 0.04 * age));
    c.stroke();
  }
  c.restore();
}

function rocks(c, t) {
  for (let i = 0; i < 18; i++) {
    const age = wrap(t * (0.047 + seed(i) * 0.15) + seed(i + 34));
    const a = seed(i + 42) * TAU;
    const z = age ** 3;
    const r = seed(i + 18) * 900 * z;
    c.save();
    c.translate(790 + Math.cos(a) * r, 352 + Math.sin(a) * r * 0.71);
    const h = (1 + seed(i + 22) * 0.7) * (3 + z * 30);
    c.scale(h, h * (0.52 + seed(i + 40) * 0.3));
    c.rotate(t * 1.4 + seed(i) * TAU);
    c.globalAlpha = smooth(age * 4) * smooth((1 - age) * 7);
    c.fillStyle = '#101e28';
    c.strokeStyle = '#b0835b';
    c.lineWidth = 0.065;
    c.beginPath();
    c.moveTo(-0.93, -0.2);
    c.lineTo(-0.4, -0.84);
    c.lineTo(0.45, -0.71);
    c.lineTo(0.97, 0.1);
    c.lineTo(0.17, 0.92);
    c.lineTo(-0.88, 0.52);
    c.closePath();
    c.fill();
    c.stroke();
    c.restore();
  }
}

// Instrument glows are anchored to the drawn surface and move with it.
function displaySweep(c, t, x, y, r, color) {
  c.save();
  c.translate(1600 * x, 900 * y);
  const beam = t * 1.85;
  c.rotate(beam);
  c.globalCompositeOperation = 'screen';
  for (let i = 0; i < 12; i++) {
    c.fillStyle = 'rgba(' + color + ',' + (0.23 - i * 0.018) + ')';
    c.beginPath();
    c.moveTo(0, 0);
    c.arc(0, 0, r, -0.065 * (i + 1), -0.065 * i);
    c.closePath();
    c.fill();
  }
  c.strokeStyle = 'rgba(' + color + ',.55)';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(r, 0);
  c.stroke();
  c.restore();
}
function interference(c, t, loc, red) {
  const [x, y, r] = loc;
  c.save();
  c.translate(1600 * x, 900 * y);
  c.globalCompositeOperation = 'screen';
  const color = red ? '255,53,10' : '51,195,255';
  const radius = 1600 * r;
  flare(c, 0, 0, radius, color, 0.27 + 0.05 * Math.sin(t * 6));
  c.beginPath();
  c.ellipse(0, 0, radius * 0.62, radius * 0.7, 0, 0, TAU);
  c.clip();
  for (let i = 0; i < 50; i++) {
    const age = wrap(i / 50 + t * 0.6);
    c.fillStyle = 'rgba(' + color + ',' + (0.07 + 0.16 * seed(i)) + ')';
    c.fillRect(-radius, (age * 2 - 1) * radius, 2 * radius, 1.3 + 1.3 * seed(i + 2));
  }
  c.restore();
}
function downpour(c, t) {
  c.save();
  for (let i = 0; i < 50; i++) {
    const age = wrap(seed(i) + t * (0.15 + 0.52 * seed(i + 2)));
    c.fillStyle = '#c8faff73';
    c.fillRect(seed(i + 91) * 1600, age * 920 - 25, 1.45, 10 + 19 * age);
  }
  c.restore();
}
function arc(c, t, light) {
  c.save();
  c.translate(light[0] * 1600, light[1] * 900);
  c.globalCompositeOperation = 'screen';
  const phase = Math.floor(t * 12);
  for (let i = 0; i < 4; i++) {
    const p = TAU * seed(i + Math.floor(t * 3));
    for (let b = 0; b < 2; b++) {
      c.beginPath();
      c.moveTo(0, 0);
      c.strokeStyle = b ? '#e7fbff' : '#56a2fa77';
      c.lineWidth = b ? 2.2 : 10;
      for (let k = 1; k < 14; k++) {
        const n = p + 0.28 * (seed(k * 7 + i + phase) - 0.5);
        c.lineTo(Math.cos(n) * k * 22, Math.sin(n) * k * 22);
      }
      c.stroke();
    }
  }
  c.restore();
}

// A small ink star catches the light on a metal edge or a crystal facet.
// Give each reflection a separate phase so a whole chest never flashes at once.
function glints(c, t, radius) {
  for (let i = 0; i < 4; i++) {
    const phase = wrap(t * 0.23 + i * 0.25);
    if (phase > 0.19) continue;
    const size = Math.sin((Math.PI * phase) / 0.19) ** 2;
    c.save();
    c.translate((seed(i + 17) - 0.5) * radius, (seed(i + 92) - 0.5) * radius * 0.51);
    c.rotate(0.29 + 0.71 * phase);
    c.scale(radius * 0.13 * size, radius * 0.15 * size);
    c.fillStyle = '#fffde1';
    c.beginPath();
    c.moveTo(1, 0);
    for (let j = 0; j < 4; j++) {
      c.quadraticCurveTo(0, 0, 0, 1);
      c.rotate(Math.PI / 2);
    }
    c.fill();
    c.restore();
  }
}

// The scene is laid out at 1600 by 900, then scaled to match the panel.
// Animation time is frozen by the player when reading is paused.
function environment(c, s, t, w, h, travel) {
  const env = s.environment;
  if (env === 'print') return;
  const point = lights[s.art];
  const loc = point || [s.x, s.y, 0.18];
  const cycle = t + s.number * 0.47;
  c.save();
  c.scale(w / 1600, h / 900);
  switch (env) {
    case 'sea':
    case 'glass': {
      if (env === 'sea') shoal(c, 'ink', t, 1600, 900, false);
      if (currents[s.art]) current(c, t, 1600, 900, currents[s.art], 'ink');
      if (point && env === 'sea' && s.fx === 'wind')
        beacon(c, 'ink', [loc[0], loc[1], 0.074], t, 1600, 900);
      break;
    }
    case 'sunset':
      airborne(c, t, 'dust');
      flyby(c, t + 1.9, 'formation');
      break;
    case 'airfield':
    case 'formation':
      flyby(c, cycle, 'formation');
      airborne(c, t, 'dust');
      break;
    case 'sand':
    case 'dunes':
    case 'market':
    case 'ride':
    case 'launch':
      airborne(c, t * (env === 'ride' || env === 'launch' ? 2.35 : 1), 'dust');
      break;
    case 'bedroom':
    case 'room':
    case 'hangar':
    case 'bench':
    case 'jewel':
      airborne(c, cycle, 'gold');
      break;
    case 'night':
    case 'stars':
      airborne(c, t, 'stars');
      break;
    case 'stream':
    case 'cabin':
    case 'cockpit':
    case 'training':
      airborne(c, t, 'gold');
      if (env === 'stream' || env === 'cockpit') {
        c.save();
        c.globalCompositeOperation = 'screen';
        flare(
          c,
          450 + 650 * Math.sin(t * 0.91),
          320,
          450,
          env === 'stream' ? '72,211,255' : '254,122,41',
          0.19,
        );
        c.restore();
      }
      break;
    case 'jungle':
    case 'forest':
    case 'chase':
    case 'grove':
      airborne(c, t, 'gold');
      canopy(c, t, env === 'chase');
      if (env === 'forest') salvo(c, cycle, false);
      if (env === 'grove') flyby(c, t + 1.45, 'formation');
      break;
    case 'fire':
    case 'smoke':
      airborne(c, t, 'ash');
      break;
    case 'battle':
    case 'laser':
    case 'trench':
    case 'missile':
      if (env === 'battle') flyby(c, cycle, 'battle');
      if (env === 'trench') lightTrails(c, t, 'trench');
      salvo(c, cycle, env === 'battle' || env === 'trench');
      break;
    case 'sparks':
    case 'detonate':
      blast(c, t, loc, travel * 4, env === 'detonate');
      airborne(c, t, 'ash');
      break;
    case 'jump':
    case 'drop':
      lightTrails(c, t, env);
      break;
    case 'debris':
      rocks(c, t);
      break;
    case 'water':
    case 'crush':
      downpour(c, t);
      if (env === 'crush') airborne(c, t, 'ash');
      break;
    case 'alarm':
      c.save();
      c.globalCompositeOperation = 'screen';
      flare(c, 1100, 160, 860, '255,34,10', 0.42 * (0.5 + 0.5 * Math.sin(t * 4)) ** 3);
      c.restore();
      break;
    case 'hologram':
    case 'redscreen':
    case 'map':
    case 'tractor':
      interference(c, t, loc, env === 'redscreen');
      break;
    case 'sight':
    case 'radar':
      displaySweep(
        c,
        t,
        loc[0],
        loc[1],
        loc[2] * 1600,
        env === 'radar' ? '138,255,77' : '255,141,15',
      );
      break;
    case 'electric':
      arc(c, t, loc);
      break;
  }
  if (point && env !== 'sight' && env !== 'radar') {
    const [x, y, r = 0.14, color = '255,175,65'] = point;
    const bright = 0.27 + 0.18 * (0.5 + 0.5 * Math.sin(t * 2.64)) + 0.08 * Math.sin(t * 8.6);
    c.save();
    c.globalCompositeOperation = 'screen';
    flare(c, x * 1600, y * 900, r * 1600, color, bright);
    c.translate(x * 1600, y * 900);
    if (env === 'jewel') glints(c, cycle, r * 1600);
    c.scale(1, 0.041);
    flare(c, 0, 0, r * 1890, color, 0.78 * bright);
    c.restore();
  }
  c.restore();
}

function playSound(bank, fx) {
  if (!bank.enabled) return;
  const hit = (...args) => bank.event(...args);
  switch (fx) {
    case 'wind':
      hit(540, 210, 2.25, 0.21, 0, true, 0.49);
      break;
    case 'fly':
    case 'rush':
    case 'jump':
      hit(87, 41, 2.41, 0.18, 0, false, 0.51);
      hit(245, 1140, 1.21, 0.28, 0, true, 0.45);
      hit(fx === 'jump' ? 2360 : 880, 100, 2.13, 0.46, 0.34, true, 0.23);
      break;
    case 'strike':
    case 'blast':
      hit(165, 33, 1.01, 0.62, 0.04);
      hit(2930, 162, 0.98, 0.58, 0.03, true);
      hit(379, 44, fx === 'blast' ? 3 : 0.77, 0.81, 0.1, true, 0.09);
      break;
    case 'volley':
      for (const n of [0, 0.17, 0.52]) {
        hit(1190 - 400 * n, 71, 0.39, 0.19, n);
        hit(1640, 130, 0.32, 0.47, n, true);
      }
      break;
    case 'chirp':
      hit(1820, 1050, 0.085, 0.081);
      hit(760, 1880, 0.19, 0.076, 0.115);
      hit(2010, 1315, 0.084, 0.074, 0.32);
      break;
    case 'radio':
      hit(2090, 880, 0.32, 0.19, 0, true);
      hit(890, 2010, 0.18, 0.13, 0.22, true);
      hit(1772, 1670, 0.07, 0.065, 0.12);
      break;
    case 'pulse':
      hit(56, 109, 2.13, 0.21, 0.01, false, 0.32);
      hit(437, 2340, 1.83, 0.16, 0, true, 0.28);
      break;
    case 'howl':
      hit(340, 110, 2.1, 0.38, 0, true, 0.23);
      hit(107, 43, 1.85, 0.21, 0, false, 0.2);
      break;
    case 'step':
      for (let lag of [0, 0.48, 0.85]) {
        hit(137, 44, 0.34, 0.19, lag);
        hit(400, 75, 0.36, 0.32, lag, true);
      }
      break;
    case 'door':
      hit(251, 1180, 0.8, 0.24, 0.01, true, 0.16);
      hit(198, 45, 0.3, 0.31, 0.54);
      hit(525, 113, 0.32, 0.47, 0.53, true);
      break;
    case 'crush':
      for (let i = 0; i < 8; i++) hit(175 + seed(i) * 200, 50, 0.36, 0.21, 0.18 * i, true);
      hit(129, 66, 1.78, 0.13, 0.04, false, 0.15);
      break;
    case 'splash':
      hit(410, 81, 0.97, 0.55, 0.04, true);
      hit(2490, 413, 2.07, 0.34, 0.12, true, 0.12);
      break;
    case 'click':
    case 'tick':
      bank.tick();
      break;
    case 'resolve':
      hit(159, 46, 2.8, 0.21, 0.1, false, 0.14);
      hit(905, 170, 1.72, 0.19, 0, true, 0.14);
      break;
    default:
      hit(460, 1450, 0.23, 0.099, 0.02, true, 0.039);
  }
}
