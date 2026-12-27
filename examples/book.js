// Which treatment best tells the same scene? ?variant=ink, cel, noir.
// The three scenes use the same choice runtime as the narrated reader.
// Art, playback and style are presentation state only. No account or saves.
const variants = new Map([
  ['ink', 'Pulp Comic'],
  ['cel', 'Painted Film'],
  ['noir', 'Noir Manga'],
]);
const graph = {
  nodes: [
    {
      id: 'start',
      position: { x: 140, y: 0 },
      data: {
        title: 'The Light Below',
        nodeType: 'scene',
        contentHtml:
          '<p>Six hundred metres down, a lighthouse flickers on. Your own voice crackles over the radio.</p><blockquote>“Don’t open the door.”</blockquote>',
      },
    },
    {
      id: 'door',
      position: { x: 0, y: 210 },
      data: {
        title: 'The Keeper',
        nodeType: 'ending',
        contentHtml:
          '<p>You’re dry. Outside the glass, another you reaches for the door. You grab the microphone.</p><blockquote>“Don’t open the door.”</blockquote>',
      },
    },
    {
      id: 'radio',
      position: { x: 280, y: 210 },
      data: {
        title: 'The Lure',
        nodeType: 'ending',
        contentHtml:
          '<p>The reef opens one enormous eye. The lighthouse swings towards you.</p><blockquote>It was bait.</blockquote>',
      },
    },
  ],
  edges: [
    {
      id: 'hatch',
      source: 'start',
      target: 'door',
      data: { label: 'Open the door', order: 0, conditions: [], effects: [] },
    },
    {
      id: 'signal',
      source: 'start',
      target: 'radio',
      data: { label: 'Answer the radio', order: 1, conditions: [], effects: [] },
    },
  ],
};
const descriptions = {
  start: 'A lone diver sees a lighthouse shining from the ocean floor.',
  door: 'A diver reaches through the water towards the porthole of the radio room.',
  radio: 'A gigantic fish opens its eye. The lighthouse sits on its head.',
};
const endings = [
  { target: 'back', data: { label: 'Choose again' } },
  { target: 'retry', data: { label: 'Replay scene' } },
];
const isFile = location.protocol === 'file:';
const query = new URLSearchParams(isFile ? location.hash.slice(1) : location.search);
let variant = variants.has(query.get('variant')) ? query.get('variant') : 'ink';
let state = createInitialRuntimeState();
const sequence = $('#sequence');
let storyId = 'start',
  transit = null,
  paintStart = 0;
function refreshPage(animate) {
  const node = graph.nodes.find((node) => node.id === storyId);
  root.dataset.variant = variant;
  root.dataset.page = storyId;
  ocean.setAttribute('aria-label', descriptions[storyId]);
  $('#style-label').textContent = variants.get(variant);
  $('#style-number').textContent =
    [...variants.keys()].indexOf(variant) + 1 + ' / ' + variants.size;
  const heading = $('h1');
  const split = node.data.title.lastIndexOf(' ');
  heading.innerHTML =
    '<span>' +
    node.data.title.slice(0, split) +
    '</span> <span>' +
    node.data.title.slice(split + 1) +
    '</span>';
  $('#story-copy').innerHTML = node.data.contentHtml; // Fixed local story above, never remote HTML.
  const quote = $('#story-copy blockquote');
  if (storyId !== 'radio') quote.insertAdjacentHTML('afterbegin', icon('waves'));
  const ending = node.data.nodeType === 'ending';
  options = ending
    ? endings
    : graph.edges
        .filter(
          (edge) => edge.source === storyId && evaluateConditions(state, edge.data.conditions),
        )
        .sort((a, b) => a.data.order - b.data.order);
  const refocus = choices.contains(document.activeElement);
  choices.replaceChildren();
  options.forEach(({ target, data }, i) => {
    const button = document.createElement('button');
    button.className = 'choice';
    button.type = 'button';
    if (variant === 'noir') {
      const crop = document.createElement('div');
      const source = target === 'retry' ? storyId : target;
      crop.className =
        'crop ' + (source === 'back' ? 'establishing' : source === 'radio' ? 'bottom' : 'top');
      const art = imageFor(source === 'back' ? 'noir-start' : 'noir-inserts').cloneNode();
      art.alt = '';
      crop.append(art);
      button.append(crop);
    }
    button.insertAdjacentHTML(
      'beforeend',
      '<span class="label">' + icon(target, 'mark') + data.label + icon('arrow', 'go') + '</span>',
    );
    bindChoice(button, i, confirmChoice);
  });
  highlight(selected);
  if (refocus) choices.children[selected].focus({ preventScroll: true });
  page.classList.remove('page-in');
  if (animate && !paused) {
    void page.offsetWidth;
    page.classList.add('page-in');
  }
  dirty = true;
  draw();
}
function changeStyle(delta) {
  const keys = [...variants.keys()];
  variant = keys[(keys.indexOf(variant) + delta + keys.length) % keys.length];
  query.set('variant', variant);
  // Some browsers do not allow history.replaceState on documents opened from disk.
  if (isFile) location.replace('#' + query.toString());
  else history.replaceState(null, '', '?' + query.toString());
  refreshPage(!transit);
  announce(variants.get(variant) + ', style ' + (keys.indexOf(variant) + 1) + ' of ' + keys.length);
  if (!paused) audio.tick();
}
function back() {
  const taken = transit?.dest || storyId;
  const previous = Boolean(transit);
  transit = null;
  movie.hidden = true;
  root.dataset.playing = 'false';
  audio.stopFX();
  if (paused) pause(false);
  state = createInitialRuntimeState();
  storyId = 'start';
  // Returning from an ending places the other route under the cursor.
  selected = Number(previous ? taken === 'radio' : taken === 'door');
  paintStart = time;
  refreshPage(true);
  announce('Back at the lighthouse. ' + options[selected].data.label);
}
function confirmChoice() {
  if (transit) {
    complete(true);
    return;
  }
  const option = options[selected];
  if (option.target === 'back') {
    back();
    return;
  }
  if (option.target === 'retry') {
    play(storyId);
    return;
  }
  state = applyChoice(state, option.target, option.data.effects);
  play(option.target);
}
function play(dest) {
  if (paused) pause(false);
  audio.stopFX();
  transit = { dest, at: time, nextCue: 0 };
  root.dataset.playing = 'true';
  movie.hidden = false;
  document.activeElement?.blur();
  announce(descriptions.start + ' Press Enter to skip this scene.');
  dirty = true;
  draw();
}
function complete(skip = false) {
  if (!transit) return;
  storyId = transit.dest;
  selected = 0;
  transit = null;
  movie.hidden = true;
  root.dataset.playing = 'false';
  paintStart = time;
  if (skip) audio.stopFX();
  refreshPage(true);
  announce(
    $('h1').textContent +
      '. ' +
      $('#story-copy p').textContent +
      ' ' +
      $('#story-copy blockquote').textContent +
      ' Choose again or replay the scene.',
  );
}
function setText(element, text) {
  if (element.textContent === text) return;
  element.textContent = text;
  if (!text || reduced.matches || paused) return;
  element.animate(
    [
      { opacity: 0, scale: variant === 'cel' ? '1' : '1.13', translate: '0 5px' },
      { opacity: 1, scale: '1', translate: '0 0' },
    ],
    { duration: variant === 'cel' ? 390 : 190, easing: 'ease-out' },
  );
}

function draw() {
  dirty = false;
  const motion = reduced.matches;
  const tick = motion ? 2.4 : time;
  if (!transit) {
    const drift = motion ? 0 : Math.sin((time - paintStart) * 0.215) ** 2;
    drawPage(
      surface(ocean),
      variant,
      storyId,
      tick,
      1 + drift * (variant === 'cel' ? 0.033 : 0.017),
    );
    return;
  }
  const at = time - transit.at;
  if (at >= sequenceDuration) return complete();
  if (at >= cueTimes[transit.nextCue]) audio.cue(transit.dest, transit.nextCue++);
  const beat = interlude(surface(sequence), variant, transit.dest, at, tick, motion);
  setText(caption, beat.caption);
  setText(lettering, beat.lettering);
  $('#progress').style.transform = 'scaleX(' + at / sequenceDuration + ')';
}
function frame(now) {
  if (!lastFrame) lastFrame = now;
  if ((!paused && (!reduced.matches || transit) && now - lastFrame >= 1000 / 31) || dirty) {
    if (!paused && !document.hidden) time += Math.min((now - lastFrame) / 1000, 0.14);
    lastFrame = now;
    draw();
  }
  requestAnimationFrame(frame);
}

$('#prev').onclick = () => changeStyle(-1);
$('#next-style').onclick = () => changeStyle(1);
$('#skip').onclick = () => complete(true);
document.addEventListener('keydown', (e) => {
  if (
    e.metaKey ||
    e.ctrlKey ||
    e.altKey ||
    e.target.closest('input,textarea,select,[contenteditable]')
  )
    return;
  const key = e.key.toLowerCase();
  const button = e.target.closest('button');
  // Tab users can always activate a focused utility button with the standard keys.
  if (
    button &&
    !button.classList.contains('choice') &&
    button.matches(':focus-visible') &&
    [' ', 'enter'].includes(key)
  )
    return;
  if (
    !['arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'enter', ' ', 'escape', 'm', 'f'].includes(
      key,
    )
  )
    return;
  e.preventDefault();
  if (e.repeat) return;
  if (key.startsWith('arrow')) {
    if (button) button.blur();
    if (key === 'arrowleft' || key === 'arrowright') changeStyle(key === 'arrowleft' ? -1 : 1);
    else if (!transit) highlight(selected + (key === 'arrowup' ? -1 : 1), true);
  } else if (key === 'enter') confirmChoice();
  else if (key === ' ') pause(!paused);
  else if (key === 'm' && !$('#audio').hidden) sound();
  else if (key === 'f') toggleFull();
  else if (key === 'escape' && inTab) toggleFull();
  else if (key === 'escape' && !full() && (transit || storyId !== 'start')) back();
});
initControls();
await Promise.all([document.fonts.ready, imageFor(variant + '-start').decode()]);
refreshPage(true);
for (const key of Object.keys(sources)) {
  imageFor(key).addEventListener(
    'load',
    () => {
      dirty = true;
    },
    { once: true },
  );
}
requestAnimationFrame(frame);
