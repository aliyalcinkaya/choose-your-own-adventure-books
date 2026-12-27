// Camera, panel continuity, and split-screen staging shared by all printed editions.
const illustrationLabels = Object.fromEntries(
  Object.entries(plates).map(([id, info]) => [id, info[3]]),
);
function plateFor(id) {
  const name = strips[id]?.[0] ?? id.replace(/[ABCD]$/, '');
  const img = imageFor(name);
  // Limit decoded images retained by long sessions with many alternate routes.
  images.delete(name);
  images.set(name, img);
  if (images.size > 10) images.delete(images.keys().next().value);
  return img;
}

// Track a continuous shot across caption changes. Narration can span a number
// of panels, but the camera and any foreground action run on a single clock.
function compose(art, mode, number, index, scene, readLast = false) {
  const [fx, fy, environment, , sound, word] = plates[art];
  let first = index,
    last = index,
    offset = 0,
    span = 1;
  if (mode === 'read' && scene) {
    const beats = scene.beats;
    const end = beats.length - (scene.flow || readLast ? 0 : 1);
    while (first > 0 && beats[first - 1].art === art) first--;
    while (last + 1 < end && beats[last + 1].art === art) last++;
    const duration = beats.slice(first, last + 1).reduce((total, b) => total + b.seconds, 0);
    offset = beats.slice(first, index).reduce((total, b) => total + b.seconds, 0) / duration;
    span = beats[index].seconds / duration;
  }
  const reverse = (number + first) % 2 === 1;
  return {
    art,
    mode,
    number,
    index,
    x: fx / 100,
    y: fy / 100,
    environment,
    fx: sound || 'paper',
    word: index === first ? word : null,
    reverse,
    offset,
    span,
    at: 0,
    impact:
      index === first &&
      ['thunder', 'shock', 'pulse', 'rush', 'drill', 'blast', 'jump', 'strike', 'volley'].includes(
        sound,
      ),
  };
}

// The foreground has its own timing. The camera never stretches the drawings.
function drawPlate(view, s, t, progress, still) {
  const { W, H, c } = view;
  const img = plateFor(s.art);
  c.fillStyle = '#03141d';
  c.fillRect(0, 0, W, H);
  if (!img.naturalWidth) return;
  // A named strip contains two stacked shots. A sheet has four quadrants.
  const strip = strips[s.art];
  const index = strip ? -1 : 'ABCD'.indexOf(s.art.slice(-1));
  const grid = index >= 0;
  const inset = grid || strip ? 5 : 0;
  const iw = img.naturalWidth / (grid ? 2 : 1);
  const ih = img.naturalHeight / (grid || strip ? 2 : 1);
  const left = grid ? (index % 2) * iw : 0;
  const top = (strip ? strip[1] : grid ? Math.floor(index / 2) : 0) * ih;
  // Keep the ink drawing inside its original paper margins.
  const cropX = s.environment === 'print' ? iw * 0.102 : inset;
  const cropY = s.environment === 'print' ? ih * 0.12 : inset;
  const ratio = (iw - cropX * 2) / (ih - cropY * 2);
  const choice = s.mode === 'choice',
    cover = s.mode === 'cover';
  const portrait = !view.panel && ((W / H <= 1.1 && H >= 610) || W <= H);
  const heroHeight = portrait ? (cover ? 0.66 : choice ? 0.606 : 0.785) : 1;
  const visibleWidth = choice && !portrait ? 0.773 : 1;
  const scale = Math.max(W * visibleWidth, H * ratio * heroHeight);
  const clock = still ? 0 : t;
  const steady = 0.5 - 0.5 * Math.cos(clock * 0.37);
  const travel = still ? 0.5 : smooth(s.offset + s.span * progress);
  const pace = still
    ? 0
    : choice || cover
      ? 0.016 * steady
      : 0.026 * steady + 0.088 * (s.reverse ? 1 - travel : travel);
  const w = scale * (1 + pace),
    h = w / ratio;
  const focusX = cover ? (portrait ? s.x : 0.7) : Math.max(0.2, Math.min(0.8, s.x));
  const target = (choice && !portrait ? 0.705 : 0.5) * W;
  const x = Math.max(W - w, Math.min(0, target - w * focusX));
  const xChoice =
    choice && !portrait ? Math.max(W - w, Math.min(0.227 * W, target - w * focusX)) : x;
  const y = Math.min(
    0,
    Math.max(heroHeight * H - h, (cover ? 0.47 : 0.42) * heroHeight * H - h * s.y),
  );
  c.save();
  c.beginPath();
  c.rect(0, 0, W, H * heroHeight);
  c.clip();
  c.translate(xChoice, y);
  c.drawImage(img, left + cropX, top + cropY, iw - cropX * 2, ih - cropY * 2, 0, 0, w, h);
  environment(c, s, t, w, h, travel);
  c.restore();
  if (xChoice > 0) {
    const seam = c.createLinearGradient(xChoice, 0, xChoice + W * 0.16, 0);
    seam.addColorStop(0, '#03141d');
    seam.addColorStop(1, '#03141d00');
    c.fillStyle = seam;
    c.fillRect(0, 0, Math.ceil(xChoice + W * 0.16), H);
  }
  if (portrait) {
    const shadow = c.createLinearGradient(0, H * (heroHeight - 0.18), 0, H * heroHeight);
    shadow.addColorStop(0, '#04141d00');
    shadow.addColorStop(1, '#04141d');
    c.fillStyle = shadow;
    c.fillRect(0, H * (heroHeight - 0.18), W, H);
  }
}

function loadShot(art, number) {
  const result = [plateFor(art)];
  const extra = layered[art];
  if (extra) result.push(plateFor(extra));
  const reaction = reactions[number + ':' + art];
  if (reaction) result.push(plateFor(reaction));
  return result;
}

function paint(view, s, t, progress, still) {
  const { c, W, H } = view;
  const side = s.mode === 'read' && W / H > 1.32 && reactions[s.number + ':' + s.art];
  const inkDrawing = s.environment === 'print';
  const amount = side
    ? still || inkDrawing
      ? 1
      : smooth((s.offset + s.span * progress - 0.16) / 0.104)
    : 0;
  if (amount === 0 || !plateFor(side).naturalWidth) {
    drawPlate(view, s, t, progress, still);
    return;
  }
  // A tall illustration from the book occupies the narrow left panel.
  const second = compose(side, 'read', s.number, 0);
  const main = inkDrawing ? second : s;
  const cut = inkDrawing ? s : second;
  const joint = W * 0.343 * amount;
  const rake = W * 0.067 * amount;
  const boundary = joint - rake;
  c.save();
  c.translate(boundary, 0);
  drawPlate({ c, W: W - boundary, H, panel: true }, main, t, progress, still);
  c.restore();
  c.save();
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(joint + rake, 0);
  c.lineTo(boundary, H);
  c.lineTo(0, H);
  c.closePath();
  c.clip();
  const panelWidth = 0.41 * W;
  c.translate(joint + rake - panelWidth, 0);
  drawPlate({ c, W: panelWidth, H, panel: true }, cut, t, progress, still);
  c.restore();
  c.save();
  c.beginPath();
  c.moveTo(joint + rake, 0);
  c.lineTo(boundary, H);
  c.strokeStyle = '#02131c';
  c.lineWidth = W * 0.013;
  c.stroke();
  c.strokeStyle = '#fbe5ae';
  c.lineWidth = W * 0.003;
  c.stroke();
  c.restore();
}
