// Shared keyboard focus, playback, and full-screen controls for both readers.
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const $ = (selector) => document.querySelector(selector);
const root = $('#reader'),
  page = $('#page'),
  ocean = $('#ocean'),
  movie = $('#movie');
const choices = $('#choices'),
  caption = $('#caption'),
  lettering = $('#lettering');
const audio = new DiveSounds();

let paused = false,
  selected = 0,
  options = [],
  time = 0,
  lastFrame = 0,
  dirty = true;
const icon = (key, css = '') =>
  '<svg class="' + css + '" aria-hidden="true"><use href="#' + key + '"/></svg>';

function announce(message) {
  $('#announce').textContent = message;
}
function control(selector, glyph, label, key) {
  const button = $(selector);
  button.querySelector('use').setAttribute('href', '#' + glyph);
  button.setAttribute('aria-label', label);
  button.title = label + ' (' + key + ')';
}
function highlight(index, voice = false) {
  selected = (index + options.length) % options.length;
  [...choices.children].forEach((item, i) => {
    item.classList.toggle('current', i === selected);
    item.tabIndex = i === selected ? 0 : -1;
    item.setAttribute('aria-pressed', String(i === selected));
  });
  if (voice) {
    announce(options[selected].data.label + ', ' + (selected + 1) + ' of ' + options.length);
    if (!paused) audio.tick();
  }
}
let playbackChanged;
function syncPlayback() {
  audio.sync(paused);
  playbackChanged?.(paused || document.hidden);
}
function pause(value) {
  paused = value;
  syncPlayback();
  root.classList.toggle('paused', paused);
  $('#paused').hidden = !paused;
  control(
    '#pause-button',
    paused ? 'play' : 'pause',
    paused ? 'Resume animation' : 'Pause animation',
    'Space',
  );
  lastFrame = 0;
  dirty = true;
  showControls();
}
function sound() {
  audio.toggle(paused);
  updateSoundButton();
  if (audio.enabled) audio.tick();
}
function updateSoundButton() {
  const name = $('#read-aloud') ? 'sound effects' : 'sound';
  control(
    '#audio',
    audio.enabled ? 'sound' : 'mute',
    (audio.enabled ? 'Mute ' : 'Turn on ') + name,
    'M',
  );
}
const full = () => Boolean(document.fullscreenElement || document.webkitFullscreenElement);
const supportsFull = Boolean(document.fullscreenEnabled || document.webkitFullscreenEnabled);
let inTab = false,
  idleTimer,
  noteTimer;
function showControls() {
  root.classList.remove('quiet');
  clearTimeout(idleTimer);
  if ((inTab || full()) && !paused) idleTimer = setTimeout(() => root.classList.add('quiet'), 2200);
}
function updateFull() {
  const reading = inTab || full();
  const label = inTab
    ? 'Show reader controls'
    : full()
      ? 'Exit full screen'
      : supportsFull
        ? 'Enter full screen'
        : 'Hide reader controls';
  control('#fullscreen', reading ? 'contract' : 'expand', label, 'F');
  showControls();
}
function fallback() {
  inTab = true;
  updateFull();
  const note = $('#view-note');
  note.textContent = 'Full screen is unavailable here. Press F or tap to show controls.';
  note.hidden = false;
  noteTimer = setTimeout(() => {
    note.hidden = true;
  }, 3200);
}
async function toggleFull() {
  if (inTab) {
    inTab = false;
    clearTimeout(noteTimer);
    $('#view-note').hidden = true;
    updateFull();
    return;
  }
  if (!supportsFull) return fallback();
  try {
    if (full()) await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else await (root.requestFullscreen || root.webkitRequestFullscreen).call(root);
  } catch {
    if (!full()) fallback();
  }
}

function bindChoice(button, i, activate) {
  button.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse' && selected !== i && (e.movementX || e.movementY)) highlight(i);
  });
  button.addEventListener('click', () => {
    highlight(i);
    activate();
  });
  button.addEventListener('focus', () => highlight(i));
  choices.append(button);
}

function initControls(onPlaybackChanged) {
  playbackChanged = onPlaybackChanged;
  updateSoundButton();
  $('#audio').hidden = !window.AudioContext;
  $('#audio').onclick = sound;
  $('#pause-button').onclick = () => pause(!paused);
  updateFull();
  $('#fullscreen').onclick = toggleFull;
  root.addEventListener('pointermove', showControls);
  root.addEventListener('pointerdown', showControls);
  root.addEventListener('focusin', showControls);
  document.addEventListener('fullscreenchange', updateFull);
  document.addEventListener('webkitfullscreenchange', updateFull);
  document.addEventListener('visibilitychange', () => {
    lastFrame = 0;
    syncPlayback();
  });
  new ResizeObserver(() => {
    dirty = true;
  }).observe(root);
  reduced.addEventListener('change', () => {
    dirty = true;
  });
  // Pointer-activated toolbar buttons must not intercept the next Enter.
  for (const button of document.querySelectorAll('nav button,#skip')) {
    button.addEventListener('click', (event) => {
      if (event.detail) button.blur();
    });
  }
  filmGrain();
}
