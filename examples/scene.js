// Locations in the original paintings, before camera framing. The light and
// the first air bubble should stay on their subjects on phones and wide displays.
const framing = {
  ink: {
    start: {
      lamp: [0.625, 0.241, 0.074],
      bubbles: [0.84, 0.285],
      crop: [0.65, 0.16],
      narrow: 0.92,
    },
    door: {
      lamp: [0.433, 0.267],
      bubbles: [0.81, 0.27],
      crop: [0.7, 0.29],
      narrow: 0.99,
      glass: [0.731, 0.365, 0.198],
    },
    radio: {
      lamp: [0.729, 0.087, 0.043],
      bubbles: [0.282, 0.55],
      crop: [0.57, 0.07],
      narrow: 0.75,
      eye: [0.668, 0.466, 0.019],
    },
    bulb: [0.495, 0.58],
    crack: [0.91, 0.744],
    reflection: [0.713, 0.298, 0.28],
  },
  cel: {
    start: {
      lamp: [0.687, 0.213, 0.445],
      bubbles: [0.379, 0.422],
      crop: [0.55, 0.18],
      narrow: 0.545,
    },
    door: {
      lamp: [0.129, 0.225],
      bubbles: [0.48, 0.19],
      crop: [0.51, 0.23],
      narrow: 0.51,
      glass: [0.5, 0.286, 0.238],
    },
    radio: {
      lamp: [0.669, 0.092, 0.385],
      bubbles: [0.204, 0.501],
      crop: [0.54, 0.04],
      narrow: 0.688,
      eye: [0.638, 0.458, 0.013],
    },
    bulb: [0.682, 0.28],
    crack: [0.864, 0.803],
    reflection: [0.772, 0.328, 0.27],
  },
  noir: {
    start: {
      lamp: [0.757, 0.11, 0.048],
      bubbles: [0.265, 0.37],
      crop: [0.526, 0.09],
      narrow: 0.54,
    },
    door: {
      lamp: [0.578, 0.775],
      bubbles: [0.575, 0.26],
      crop: [0.53, 0.34],
      narrow: 0.51,
      glass: [0.49, 0.359, 0.226],
    },
    radio: {
      lamp: [0.62, 0.077, 0.013],
      bubbles: [0.165, 0.463],
      crop: [0.423, 0.03],
      narrow: 0.54,
      eye: [0.581, 0.46, 0.017],
    },
    bulb: [0.596, 0.242],
    crack: [0.883, 0.731],
    reflection: [0.81, 0.244, -0.065],
  },
};

function watchful(c, eye, t, w, h, mode, opening) {
  const [px, py, r] = eye;
  const pupil = w * r;
  const diameter = 1.18 + 0.12 * Math.sin(t * 1.1) + 0.79 * (1 - opening);
  c.save();
  c.translate(px * w, py * h);
  c.rotate(-0.68);
  c.scale(mode === 'ink' ? 0.96 : 1.18, 0.98);
  const rim = pupil * diameter;
  const shade = mode === 'noir' ? '12,8,10' : mode === 'ink' ? '7,22,27' : '50,35,34';
  const iris = c.createRadialGradient(0, 0, rim * 0.57, 0, 0, rim);
  iris.addColorStop(0, 'rgba(' + shade + ',.99)');
  iris.addColorStop(0.64, 'rgba(' + shade + ',.87)');
  iris.addColorStop(1, 'rgba(' + shade + ',0)');
  c.fillStyle = iris;
  c.beginPath();
  c.arc(0, 0, rim, 0, TAU);
  c.fill();
  if (opening < 1) {
    // A shadow retreats along the two lids, leaving the painted texture visible.
    c.save();
    c.scale(1, 0.79);
    const shadow = c.createRadialGradient(0, 0, w * 0.059, 0, 0, w * 0.145);
    shadow.addColorStop(0, 'rgba(5,11,17,.98)');
    shadow.addColorStop(0.48, 'rgba(5,11,17,.81)');
    shadow.addColorStop(1, 'rgba(5,11,17,0)');
    const slit = opening * w * 0.159;
    c.fillStyle = shadow;
    c.globalAlpha *= 1 - opening ** 3;
    for (const dir of [-1, 1]) {
      c.beginPath();
      c.moveTo(w * 0.142, 0);
      c.bezierCurveTo(w * 0.06, slit * dir, -w * 0.06, slit * dir, -w * 0.142, 0);
      c.lineTo(-w * 0.16, dir * w * 0.16);
      c.lineTo(w * 0.16, dir * w * 0.16);
      c.fill();
    }
    c.restore();
  }
  c.globalCompositeOperation = 'screen';
  flare(c, -pupil * 0.58, -pupil * 0.62, pupil * 0.33, '255,225,151', 0.33 * opening);
  c.restore();
}

// Frame each location in its native aspect ratio. The camera moves as one rigid shot.
function drawPage(view, mode, id, t, zoom = 1, focus = null, opening = 1) {
  const { c, W, H } = view;
  const image = imageFor(mode + '-' + id);
  if (!image.naturalWidth) return;
  const f = framing[mode][id];
  const [ax, ay] = focus || [0.5, 0.5];
  const ratio = image.naturalWidth / image.naturalHeight;
  const wide = Math.max(W, H * ratio),
    tall = wide / ratio;
  const [cx, cy] = f.crop;
  const narrow = smooth((1.19 - W / H) / 0.34);
  const offsetX = (W - wide) * (cx + narrow * (f.narrow - cx));
  const offsetY = (H - tall) * cy;
  const w = wide * zoom,
    h = tall * zoom;
  c.save();
  const center =
    id === 'start'
      ? mode === 'ink'
        ? 0.734
        : mode === 'cel'
          ? 0.53
          : 0.64
      : (f.eye?.[0] ?? f.glass[0]);
  const x = offsetX + (wide - w) * ax;
  const tight = smooth((0.795 - W / H) / 0.23);
  c.translate(x + (W / 2 - w * center - x) * tight, offsetY + (tall - h) * ay);
  c.drawImage(image, 0, 0, w, h);
  beacon(c, mode, f.lamp, t, w, h);
  if (f.eye) watchful(c, f.eye, t, w, h, mode, opening);
  if (f.glass) {
    const [x, y, r] = f.glass;
    c.beginPath();
    c.arc(w * x, h * y, r * w * 0.96, 0, TAU);
    c.clip();
  }
  if (id !== 'radio') shoal(c, mode, t, w, h, Boolean(f.glass));
  if (mode === 'cel' && id === 'start') medusae(c, t, w, h);
  current(c, t, w, h, f.bubbles, mode);
  c.restore();
}

function detail(view, mode, id, t, progress, reaction = false) {
  const { c, W, H } = view;
  const art = imageFor(mode + (reaction ? '-reaction' : '-inserts'));
  const door = id === 'door';
  if (!art.naturalWidth) return;
  const sourceH = art.naturalHeight * 0.5 - 4;
  const sourceY = door ? 2 : art.naturalHeight * 0.5 + 2;
  const zoom = 1 + progress * (mode === 'cel' ? 0.095 : 0.15);
  const w = Math.max(W, (H * art.naturalWidth) / sourceH) * zoom;
  const h = (w * sourceH) / art.naturalWidth;
  // Keep the latch or transmitter in frame, even on a narrow phone.
  const x = (W - w) * (reaction && door ? 0.51 : door ? 0.49 : 0.55);
  const y = (H - h) * (reaction && door ? 0.57 : door ? 0.48 : 0.37);
  c.save();
  c.translate(x, y);
  c.drawImage(art, 0, sourceY, art.naturalWidth, sourceH, 0, 0, w, h);
  if (reaction) {
    if (door) {
      c.save();
      c.globalCompositeOperation = 'screen';
      const light = mode === 'noir' ? '255,245,223' : '255,175,53';
      flare(
        c,
        0.506 * w,
        h * 0.445,
        w * (0.135 + 0.24 * progress ** 3),
        light,
        0.2 + 0.58 * progress ** 3,
      );
      flare(c, 0.55 * w, h * 0.76, w * 0.14, light, 0.18 + 0.11 * Math.sin(9 * t));
      c.restore();
    } else {
      beacon(c, mode, framing[mode].reflection, t, w, h);
    }
    current(c, t, w, h, door ? [0.509, 0.452] : [0.18, 0.78], mode);
    c.restore();
    return;
  }
  if (door) {
    const [a, b] = framing[mode].crack;
    const leak = progress ** 4;
    c.save();
    c.globalCompositeOperation = 'screen';
    const gradient = c.createLinearGradient(a * w, 0, a * w - w * 0.33, h * 0.12);
    const rgb = mode === 'noir' ? '255,245,220' : '255,179,65';
    gradient.addColorStop(0, 'rgba(' + rgb + ',' + leak * 0.87 + ')');
    gradient.addColorStop(1, 'rgba(' + rgb + ',0)');
    c.fillStyle = gradient;
    c.beginPath();
    c.moveTo(a * w, 0);
    c.lineTo(b * w, h);
    c.lineTo(0, h);
    c.lineTo(0, 0);
    c.fill();
    flare(c, a * w * 0.95, h * 0.39, w * (0.1 + leak * 0.48), rgb, 0.18 + leak * 0.79);
    c.restore();
  } else {
    const [a, b] = framing[mode].bulb;
    const level = Math.max(
      0.05,
      Math.cos(progress * 33) * 0.34 + 0.48 + Math.sin(progress * 112) * 0.27,
    );
    c.save();
    c.globalCompositeOperation = 'screen';
    flare(c, a * w, b * h, w * 0.076, '255,42,6', level);
    flare(c, a * w, b * h, w * 0.023, '255,202,114', level * 0.95);
    c.restore();
  }
  current(c, t, w, h, door ? [0.12, 0.44] : [0.82, 0.43], mode, 1.25);
  c.restore();
}

const sequenceDuration = 10.5;
const cueTimes = [0, 1.62, 4.19, 7.37];
const cutDialogue = {
  door: ['The lock clicks open.', 'The sea stops at the threshold.'],
  radio: ['“Why?” you ask.', '“Look under the light.”'],
};

// The same beats use a diagonal panel wipe, a dissolve or a succession of hard cuts.
function interlude(view, mode, id, seconds, t, still) {
  const { c, W, H } = view;
  const elapsed = seconds;
  const film = mode === 'cel',
    manga = mode === 'noir',
    door = id === 'door';
  const first = 1.36,
    second = 3.87,
    reveal = 6.72;
  const blend = still ? 0 : film ? 0.65 : manga ? 0.21 : 0.39;
  const cutIn = blend ? smooth((elapsed - first) / blend) : Number(elapsed >= first);
  const cutOut = blend ? smooth((elapsed - reveal) / blend) : Number(elapsed >= reveal);
  const between = blend ? smooth((elapsed - second) / blend) : Number(elapsed >= second);
  const detailTime = bound((elapsed - first) / (second - first));
  const finish = smooth((elapsed - reveal) / (sequenceDuration - reveal));
  const dest = framing[mode][id];
  const src = framing[mode].start;
  if (cutIn < 1) {
    const zoom = still ? 1 : 1 + smooth(seconds / (first + blend)) * (film ? 0.15 : 0.31);
    drawPage(view, mode, 'start', t, zoom, door ? src.lamp : src.bubbles);
  }
  function wipe(amount, reverse, render) {
    if (amount <= 0) return;
    if (amount >= 1) return render();
    c.save();
    if (film) {
      c.globalAlpha = amount;
    } else {
      const slant = W * (manga ? 0.27 : 0.15);
      const front = (W + slant) * amount;
      const edge = (p) => (reverse ? W - p : p);
      c.beginPath();
      c.moveTo(edge(0), 0);
      c.lineTo(edge(front), 0);
      c.lineTo(edge(front - slant), H);
      c.lineTo(edge(0), H);
      c.closePath();
      c.clip();
    }
    render();
    if (!film) {
      const d = (manga ? 0.27 : 0.15) * W;
      const p = (W + d) * amount;
      c.strokeStyle = '#040c10';
      c.lineWidth = W * 0.023;
      c.beginPath();
      c.moveTo(reverse ? W - p : p, 0);
      c.lineTo(reverse ? W - p + d : p - d, H);
      c.stroke();
      c.strokeStyle = manga ? '#fff4df' : '#ffcf58';
      c.lineWidth = W * 0.011;
      c.stroke();
    }
    c.restore();
  }
  if (between < 1) {
    wipe(cutIn, true, () => detail(view, mode, id, t, still ? 0 : detailTime));
  }
  if (cutOut < 1) {
    const reactionTime = bound((elapsed - second) / (reveal - second));
    wipe(between, false, () => detail(view, mode, id, t, still ? 0 : reactionTime, true));
  }
  if (cutOut > 0) {
    const amount = still ? 0 : (film ? 0.09 : 0.23) * (1 - finish);
    const eye = still ? 1 : smooth((elapsed - reveal - 0.37) / 0.61);
    wipe(cutOut, true, () =>
      drawPage(view, mode, id, t, 1 + amount, dest.eye || dest.bubbles, eye),
    );
  }
  if (film) {
    const edge = still
      ? 0
      : Math.min(smooth(elapsed / 0.9), smooth((sequenceDuration - elapsed) / 0.93));
    const bars = H * 0.065 * edge;
    c.fillStyle = '#01050c';
    c.fillRect(0, 0, W, bars);
    c.fillRect(0, H - bars, W, bars);
    const shade = c.createLinearGradient(0, H * 0.66, 0, H);
    shade.addColorStop(0, 'transparent');
    shade.addColorStop(1, 'rgba(0,7,16,' + 0.75 * edge + ')');
    c.fillStyle = shade;
    c.fillRect(0, H * 0.66, W, H * 0.34);
  } else if (!still) {
    const impact = Math.max(
      1 - Math.abs(elapsed - first - 0.24) * 2.4,
      1 - Math.abs(elapsed - second - 0.13) * 3.1,
      1 - Math.abs(elapsed - reveal - 0.67) * 1.8,
      0,
    );
    speedLines(view, elapsed, impact * (manga ? 0.97 : 0.54));
  }
  const which =
    elapsed < 1.72 ? -1 : elapsed < 3.84 ? 0 : elapsed < 4.17 ? -1 : elapsed < 6.7 ? 1 : -1;
  return {
    caption: which === -1 ? '' : cutDialogue[id][which],
    lettering: !film && elapsed > 1.75 && elapsed < 3.5 ? (door ? 'KLAK!' : 'KRRSH…') : '',
  };
}
