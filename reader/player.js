const voyage = new Voyage(edition);
const totalEndings = Object.values(edition.scenes).filter((s) => s.ending).length;
const info = edition.presentation;
const storageKey = info.storageKey;
const link = new URLSearchParams(location.search || location.hash.slice(1));
// Page links are self-contained previews. They never overwrite a reader's save.
const direct = voyage.isPage(link.get('page'));
let canSave = !direct;
let saved = null;
let running = false;
let readAloud = false;
const voiceButton = $('#read-aloud');
const narration = new Narrator(tracks, voiceUnavailable);
const voiceKey = storageKey + ':voice';
let unlocked = new Set();
let onCover = true,
  activeDialog = null,
  oldPause = false,
  printPage = 1 - edition.offset;
let shot = null,
  previousShot = null,
  elapsed = 0,
  transitionTime = 0,
  sameShot = false;
let needsImage = false,
  transition = null;
const archive = $('#facsimile');
const logbook = $('#logbook');
const artLabel = (a) =>
  a === info.cover
    ? info.description
    : illustrationLabels[a] || 'An illustration from ' + edition.title + '.';
const illustrations = edition.illustrations;
const artPages = new Map(Object.entries(illustrations).map(([n, [scene]]) => [scene, Number(n)]));
const playableLeaf = (n) => String(illustrations[n]?.[0] ?? edition.continuations?.[n] ?? n);

function syncNarration() {
  narration.sync(paused || document.hidden || !!activeDialog || needsImage);
}
function setReadAloud(value) {
  readAloud = value;
  voiceButton.setAttribute('aria-pressed', String(value));
  voiceButton.title = (value ? 'Turn off' : 'Turn on') + ' narration (V)';
  audio.setNarrating(value && running);
}
function toggleReadAloud() {
  if (voiceButton.hidden) return;
  setReadAloud(!readAloud);
  if (canSave) {
    try {
      localStorage.setItem(voiceKey, readAloud ? 'on' : 'off');
    } catch {
      /* Session only. */
    }
  }
  showControls();
  if (!running) return;
  if (readAloud) {
    // Start where the reader is, without replaying the previous panels.
    elapsed = 0;
    lastFrame = 0;
    narration.play(voyage.id, voyage.index, false);
    syncNarration();
  } else {
    const clock = narration.clock();
    narration.stop();
    if (voyage.deciding && !voyage.scene.showLast) return presentDecision();
    if (clock) elapsed = clock.fraction * voyage.beat.seconds;
  }
  dirty = true;
}
function voiceUnavailable() {
  narration.stop();
  setReadAloud(false);
  if (running && voyage.deciding && !voyage.scene.showLast) presentDecision();
  else elapsed = 0;
  const note = $('#view-note');
  clearTimeout(noteTimer);
  note.textContent = 'Narration couldn’t play. Continuing with captions.';
  note.hidden = false;
  noteTimer = setTimeout(() => {
    note.hidden = true;
  }, 3900);
  lastFrame = 0;
  dirty = true;
}
function loadProgress() {
  if (!canSave) return;
  try {
    setReadAloud(!voiceButton.hidden && localStorage.getItem(voiceKey) === 'on');
    const progress = JSON.parse(localStorage.getItem(storageKey));
    if (!progress) return;
    if (Array.isArray(progress.found))
      unlocked = new Set(
        progress.found.filter((key) => voyage.isPage(key) && edition.scenes[key].ending),
      );
    if (voyage.restore(progress.bookmark))
      saved = { ...voyage.snapshot(), reading: progress.bookmark.reading === true };
  } catch {
    canSave = false;
  }
}
function remember() {
  if (!onCover) saved = { ...voyage.snapshot(), reading: running };
  if (!canSave || !saved) return;
  try {
    localStorage.setItem(storageKey, JSON.stringify({ bookmark: saved, found: [...unlocked] }));
  } catch {
    canSave = false;
  }
}
const action = (target, label, glyph) => ({ target, data: { label, glyph } });
function actions() {
  if (onCover) {
    const start = action('begin', saved ? 'Start again' : info.begin, info.glyph);
    return saved ? [action('resume', 'Continue', 'play'), start] : [start];
  }
  if (running) return [];
  const result = voyage.routes.slice();
  if (voyage.terminal) {
    if (voyage.checkpoint >= 0) result.push(action('again', 'Choose again', 'back'));
    result.push(action('begin', info.restart, info.glyph));
  }
  return result;
}
function titleLines(name) {
  const heading = $('h1');
  heading.replaceChildren();
  for (const part of name.split('/')) {
    if (heading.childElementCount) heading.append(' ');
    const span = document.createElement('span');
    span.textContent = part;
    heading.append(span);
  }
}
function displayChoices(which) {
  options = actions();
  choices.replaceChildren();
  options.forEach((edge, i) => {
    const { data } = edge;
    const button = document.createElement('button');
    button.className = 'choice';
    button.type = 'button';
    const label = document.createElement('span');
    label.className = 'label';
    if (data.glyph) label.innerHTML = icon(data.glyph, 'mark');
    const words = document.createElement('span');
    words.textContent = data.label;
    label.append(words);
    label.insertAdjacentHTML('beforeend', icon('arrow', 'go'));
    // Keep the printed wording, without telling the reader to turn pages.
    if (data.printed && !edition.offset)
      button.title = data.printed.replace(/, turn to page \d+\.$/i, '…');
    button.append(label);
    bindChoice(button, i, confirm);
  });
  if (options.length) highlight(which);
}
function chapter() {
  root.dataset.playing = String(running);
  root.dataset.page = onCover ? 'start' : !running && voyage.terminal ? 'ending' : 'decision';
  root.dataset.compact = String(
    !onCover && (voyage.routes.length > 2 || (voyage.terminal && voyage.routes.length > 0)),
  );
  $('#cover').hidden = onCover;
  $('#original').hidden = onCover || !edition.leaves;
  $('#open-print').hidden = !onCover || !edition.leaves;
  $('#log').hidden = running;
  $('#total').textContent = unlocked.size + ' / ' + totalEndings;
  $('#transport').hidden = !running;
  $('#skip').hidden = !running;
  $('#replay').hidden = onCover || running;
  $('#position').textContent = running ? voyage.index + 1 + ' / ' + voyage.scene.beats.length : '';
  $('#earlier').disabled = onCover || !voyage.canReadBack;
  $('#arrow-help').hidden = onCover && !saved;
  $('#arrow-action').textContent = running ? 'Panels' : 'Select';
  $('#enter-action').textContent = running ? 'Skip scene' : onCover && !saved ? 'Begin' : 'Confirm';
  $('#arrow-help').classList.toggle('sideways', running);
  movie.hidden = !running;
  page.hidden = running;
}
function textPanel(how) {
  if (running) {
    announce('');
    caption.textContent = voyage.beat.copy;
    if (!reduced.matches && !paused)
      caption.animate(
        [
          { opacity: 0, translate: '-14px 8px' },
          { opacity: 1, translate: '0 0' },
        ],
        { duration: 230, delay: how === 'turn' ? 180 : 20, fill: 'backwards', easing: 'ease-out' },
      );
    return;
  }
  caption.textContent = '';
  $('#ending').hidden = onCover || !voyage.terminal;
  titleLines(onCover ? info.heading : voyage.scene.name);
  const copy = $('#story-copy');
  if (onCover) {
    const author = document.createElement('p');
    author.className = 'author';
    author.textContent = 'By ' + edition.author;
    const intro = document.createElement('p');
    intro.textContent = info.intro;
    copy.replaceChildren(author, intro);
  } else {
    const body = document.createElement('p');
    body.textContent = voyage.scene.card || voyage.beat.copy;
    copy.replaceChildren(body);
  }
  page.classList.remove('page-in');
  if (!reduced.matches && !paused) {
    void page.offsetWidth;
    page.classList.add('page-in');
  }
}
function playCue() {
  if (paused || activeDialog || sameShot) return;
  if (!onCover && !running && voyage.terminal) playSound(audio, 'resolve');
  else if (shot.art !== previousShot?.art) playSound(audio, shot.fx);
  else audio.tick();
}
// The final printed line normally shares the decision card. In read-aloud
// mode it plays as one last panel before the decision becomes interactive.
function presentDecision(which = 0) {
  display('turn', which, false);
}
function display(how = 'turn', which = 0, readFinal = true) {
  if (document.activeElement?.closest('.choice, footer,header')) document.activeElement.blur();
  const playLast = readAloud || (!onCover && !!voyage.scene.showLast);
  running = !onCover && (!voyage.deciding || (playLast && readFinal));
  const spoken = running && readAloud;
  if (spoken) narration.play(voyage.id, voyage.index, how === 'advance');
  else narration.stop();
  audio.setNarrating(spoken);
  if (how === 'advance') how = 'step';
  if (!onCover && !running && voyage.terminal) unlocked.add(voyage.id);
  previousShot = shot;
  const art = onCover ? info.cover : running ? voyage.beat.art : voyage.scene.still;
  const mode = onCover ? 'cover' : running ? 'read' : 'choice';
  sameShot = how === 'step' && previousShot?.art === art && previousShot.mode === mode;
  shot = compose(
    art,
    mode,
    onCover ? 0 : voyage.number,
    onCover ? 0 : voyage.index,
    onCover ? null : voyage.scene,
    playLast,
  );
  elapsed = 0;
  transitionTime = 0;
  transition =
    !previousShot || reduced.matches || paused || how === 'still'
      ? null
      : how === 'turn'
        ? 'turn'
        : sameShot
          ? null
          : 'panel';
  if (!transition) previousShot = null;
  lastFrame = 0;
  dirty = true;
  if (!onCover) remember();
  chapter();
  displayChoices(which);
  textPanel(how);
  ocean.setAttribute('aria-label', artLabel(art));
  lettering.textContent = '';
  showControls();
  if (!running)
    announce(
      $('h1').textContent +
        '. ' +
        [...$('#story-copy').children].map((el) => el.textContent).join('. ') +
        ' ' +
        options.map((o) => o.data.label).join(' or '),
    );
  if (!sameShot) audio.stopFX();
  beginPlate();
  prepareNext();
  draw();
}
function beginPlate() {
  const stamp = shot;
  const images = loadShot(stamp.art, stamp.number);
  $('#view-note').hidden = true;
  needsImage = images.some((img) => !img.naturalWidth);
  syncNarration();
  if (!needsImage) {
    playCue();
    return;
  }
  Promise.all(images.map((img) => img.decode()))
    .then(() => {
      if (stamp !== shot) return;
      lastFrame = 0;
      needsImage = false;
      syncNarration();
      dirty = true;
      playCue();
    })
    .catch(() => {
      if (stamp !== shot) return;
      const note = $('#view-note');
      note.textContent =
        'Unable to load this illustration.' +
        (edition.leaves ? ' Open the original page with B.' : '');
      note.hidden = false;
      needsImage = false;
      syncNarration();
      dirty = true;
    });
}
function prepareNext() {
  const upcoming = onCover
    ? [edition.scenes[edition.first].beats[0].art]
    : voyage.deciding
      ? []
      : voyage.scene.beats.slice(voyage.index + 1, voyage.index + 3).map((b) => b.art);
  if (!onCover) {
    if (voyage.index >= voyage.scene.beats.length - 3) upcoming.push(voyage.scene.still);
    if (voyage.deciding || voyage.scene.flow) {
      for (const r of voyage.routes) upcoming.push(edition.scenes[r.target].beats[0].art);
    }
  }
  for (const a of upcoming) loadShot(a, onCover ? Number(edition.first) : voyage.number);
}
function startAt(id = edition.first) {
  onCover = false;
  voyage.start(id);
  if (paused) pause(false);
  display();
}
function toCover() {
  if (onCover) return;
  remember();
  onCover = true;
  if (paused) pause(false);
  display();
}
function confirm() {
  if (activeDialog) return;
  if (running) {
    jump();
    return;
  }
  const next = options[selected];
  if (!next) return;
  if (paused) pause(false);
  switch (next.target) {
    case 'begin':
      startAt();
      return;
    case 'resume':
      if (!voyage.restore(saved)) {
        startAt();
        return;
      }
      onCover = false;
      display('turn', 0, saved.reading);
      return;
    case 'again':
      presentDecision(voyage.chooseAgain());
      return;
    default:
      voyage.follow(next);
  }
  display();
}
function jump() {
  if (!running) return;
  voyage.skip();
  presentDecision();
}
function read(delta) {
  if (onCover) return;
  if (delta < 0) {
    if (!voyage.canReadBack) return;
    voyage.previous();
  } else if (running && voyage.deciding) return presentDecision();
  else if (running) voyage.next();
  else return;
  display('step');
}
function replay() {
  if (onCover) return;
  if (paused) pause(false);
  voyage.replay();
  display('turn');
}
function draw() {
  dirty = false;
  if (!shot) return;
  const voiceTime = narration.clock();
  if (voiceTime) elapsed = voiceTime.elapsed;
  if (
    !needsImage &&
    running &&
    !paused &&
    !document.hidden &&
    (voiceTime ? voiceTime.done : elapsed >= voyage.beat.seconds)
  ) {
    if (voyage.deciding) return presentDecision();
    voyage.next();
    display('advance');
    return;
  }
  const view = surface(ocean);
  const still = reduced.matches;
  const t = still ? 2.5 : time;
  const fraction = running ? (voiceTime?.fraction ?? bound(elapsed / voyage.beat.seconds)) : 0;
  const switching = transition && !still;
  const transitionDuration = transition === 'turn' ? 0.61 : 0.39;
  const blend = switching ? bound(transitionTime / transitionDuration) : 1;
  shot.at = fraction;
  if (needsImage && previousShot) paint(view, previousShot, t, previousShot.at, still);
  else if (!needsImage) {
    if (switching && blend < 1) {
      paint(view, previousShot, t, previousShot.at, still);
      comicWipe(view, smooth(blend), shot.reverse, () => paint(view, shot, t, fraction, still));
    } else {
      previousShot = null;
      transition = null;
      paint(view, shot, t, fraction, still);
    }
    if (running && shot.impact && !still)
      speedLines(view, t, 0.62 * Math.max(0, 1 - Math.abs(elapsed - 0.56) * 2.2));
  }
  if (!running) return;
  const punch = !still && shot.word && elapsed > 0.42 && elapsed < 1.98;
  const word = punch ? shot.word : '';
  if (lettering.textContent !== word) {
    lettering.textContent = word;
    if (word)
      lettering.animate([{ scale: 0.45, rotate: '-16deg' }, { scale: 1.12 }, { scale: 1 }], {
        duration: 195,
      });
  }
  $('#progress').style.transform =
    'scaleX(' + (voyage.index + fraction) / voyage.scene.beats.length + ')';
}
function frame(now) {
  if (!lastFrame) lastFrame = now;
  const run = !paused && !document.hidden && !activeDialog && (!reduced.matches || running);
  if (dirty || (run && now - lastFrame >= 1000 / 31)) {
    const dt = run ? Math.min(0.14, (now - lastFrame) / 1000) : 0;
    time += dt;
    if (!needsImage) {
      elapsed += dt;
      transitionTime += dt;
    }
    lastFrame = now;
    draw();
  }
  requestAnimationFrame(frame);
}

// The original leaves, including the full-page drawings, are stored locally.
// Browsing them does not change the current route unless "Play this page" is used.
function openDialog(element) {
  if (activeDialog) return;
  activeDialog = element;
  oldPause = paused;
  pause(true);
  element.showModal();
}
function closeDialog() {
  if (!activeDialog) return;
  activeDialog.close();
  activeDialog = null;
  document.activeElement?.blur();
  pause(oldPause);
  showControls();
  lastFrame = 0;
}
function browse(n) {
  // The printed page number need not match the PDF leaf index.
  if (!Number.isInteger(n) || n < 1 - edition.offset || n > edition.leaves - edition.offset)
    n = printPage;
  printPage = n;
  const leaf = n + edition.offset;
  const numbered = n >= 1 && n <= edition.last;
  const section = playableLeaf(n);
  const playable = voyage.isPage(section);
  $('#print').src = sources['print-' + leaf];
  $('#page-picker').hidden = !numbered;
  const name = $('#leaf-name');
  name.hidden = numbered;
  name.textContent = numbered
    ? ''
    : leaf === 1
      ? 'Front cover'
      : leaf === edition.leaves
        ? 'Back cover'
        : n < 1
          ? 'Front matter · ' + leaf
          : 'Back matter · ' + (n - edition.last);
  $('#printed-number').value = numbered ? n : '';
  $('#earlier-print').disabled = leaf === 1;
  $('#later-print').disabled = leaf === edition.leaves;
  $('#play-print').hidden = !playable;
  const drawing = illustrations[n];
  const other = drawing ? drawing[0] : artPages.get(n);
  $('#plate-link').hidden = !other;
  $('#plate-link').textContent = other ? (drawing ? 'Text' : 'Art') + ' · p. ' + other : '';
  $('#play-print span').textContent =
    section !== String(n) ? 'Play p. ' + section : 'Play this page';
  const title = edition.graph.nodes.find((node) => node.id === section)?.data.contentHtml;
  const start = edition.pageStarts?.[n] ?? 0;
  const end = edition.pageStarts?.[n + 1];
  const excerpt = title
    ?.replace(/<\/?p>/g, '')
    .slice(start, end)
    .trim();
  const directions =
    drawing || end != null
      ? []
      : edition.graph.edges
          .filter((edge) => edge.source === section)
          .map((edge) => edge.data.printed);
  $('#print').alt = [
    (numbered ? 'Book page ' + n : name.textContent) + '.',
    drawing?.[1] ?? excerpt ?? edition.title,
    ...directions,
  ]
    .filter(Boolean)
    .join(' ');
  $('#paper').scrollTo(0, 0);
}
function focusPage() {
  const control = $('#play-print').hidden
    ? $('#later-print').disabled
      ? '#earlier-print'
      : '#later-print'
    : '#play-print';
  $(control).focus({ preventScroll: true });
}
function showBook() {
  if (!edition.leaves) return;
  archive.classList.remove('large');
  control('#zoom', 'resize', 'Zoom in', '+');
  browse(onCover ? 1 - edition.offset : voyage.number);
  openDialog(archive);
  focusPage();
}
function zoomPage() {
  const zoom = archive.classList.toggle('large');
  control('#zoom', zoom ? 'shrink' : 'resize', zoom ? 'Zoom out' : 'Zoom in', zoom ? '-' : '+');
}
function logEntry(dest, id, fn) {
  const b = document.createElement('button');
  b.type = 'button';
  const number = document.createElement('small');
  number.textContent = 'P. ' + parseInt(id, 10);
  b.append(number, document.createTextNode(edition.scenes[id].name.replace('/', ' ')));
  b.onclick = () => {
    closeDialog();
    fn();
  };
  dest.append(b);
}
// Read a visited page without discarding the route that led to it.
function revisit(index, fromStart = false) {
  if (!voyage.restore(saved)) return;
  onCover = false;
  if (fromStart || index !== saved.path.length - 1) {
    voyage.rewind(index);
    if (!fromStart && !voyage.scene.flow) voyage.skip();
  }
  if (paused) pause(false);
  display('turn', 0, fromStart || (index === saved.path.length - 1 && saved.reading));
}
function showLog() {
  const path = $('#route');
  path.replaceChildren();
  if (!saved)
    path.textContent = 'Your route will appear here after you begin your first ' + info.noun + '.';
  else saved.path.forEach((id, index) => logEntry(path, id, () => revisit(index)));
  const found = $('#found');
  found.replaceChildren();
  $('#found-title').textContent = 'Endings found · ' + unlocked.size + ' of ' + totalEndings;
  if (!unlocked.size) found.textContent = 'Finish a route to add its ending here.';
  for (const id of [...unlocked].sort((a, b) => parseInt(a, 10) - parseInt(b, 10))) {
    logEntry(found, id, () => startAt(id));
  }
  $('#saving').textContent = direct
    ? 'This single-page preview keeps your saved ' + info.noun + ' separate.'
    : canSave
      ? 'Your ' + info.noun + ' is saved in this browser. Choose a page to return to it.'
      : 'Your ' + info.noun + ' is kept only while this book stays open.';
  openDialog(logbook);
  path.lastElementChild?.focus();
}
function bindJourney() {
  $('#cover').onclick = toCover;
  voiceButton.onclick = (event) => {
    if (event.detail) voiceButton.blur();
    toggleReadAloud();
  };
  window.addEventListener('pagehide', () => narration.sync(true));
  window.addEventListener('pageshow', syncNarration);
  $('#original').onclick = $('#open-print').onclick = showBook;
  $('#log').onclick = showLog;
  $('#earlier').onclick = () => read(-1);
  $('#later').onclick = () => read(1);
  $('#skip').onclick = jump;
  $('#replay').onclick = replay;
  for (const dialog of [archive, logbook]) {
    dialog.addEventListener('cancel', (e) => {
      e.preventDefault();
      closeDialog();
    });
    dialog.addEventListener('click', (e) => {
      if (e.target === dialog) closeDialog();
    });
    dialog.querySelector('.dismiss').onclick = closeDialog;
  }
  $('#earlier-print').onclick = () => browse(printPage - 1);
  $('#later-print').onclick = () => browse(printPage + 1);
  const jumpToPrint = (input) => browse(input.validity.valid ? input.valueAsNumber : printPage);
  $('#printed-number').onchange = (e) => jumpToPrint(e.target);
  $('#printed-number').onfocus = (e) => e.target.select();
  $('#plate-link').onclick = () => browse(illustrations[printPage]?.[0] ?? artPages.get(printPage));
  $('#play-print').onclick = () => {
    const id = playableLeaf(printPage);
    if (!voyage.isPage(id)) return;
    const index = saved?.path.lastIndexOf(id) ?? -1;
    closeDialog();
    if (index >= 0) revisit(index, true);
    else startAt(id);
  };
  $('#zoom').onclick = $('#print').onclick = zoomPage;
  document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const key = e.key.toLowerCase();
    if (activeDialog) {
      if (key === 'escape') {
        e.preventDefault();
        closeDialog();
        return;
      }
      if (e.target.matches('input')) {
        if (key === 'enter') {
          e.preventDefault();
          jumpToPrint(e.target);
          focusPage();
        }
        return;
      }
      if ((key === 'b' && activeDialog === archive) || (key === 'l' && activeDialog === logbook)) {
        e.preventDefault();
        closeDialog();
        return;
      }
      if (activeDialog === logbook && key.startsWith('arrow')) {
        e.preventDefault();
        const entries = Array.from(logbook.querySelectorAll('.journal-text button'));
        if (!entries.length) return;
        const current = entries.indexOf(document.activeElement);
        const step = key === 'arrowup' || key === 'arrowleft' ? -1 : 1;
        const next =
          current < 0
            ? step < 0
              ? entries.length - 1
              : 0
            : (current + step + entries.length) % entries.length;
        entries[next].focus();
        return;
      }
      if (activeDialog === archive) {
        if (key === 'arrowleft' || key === 'arrowright') {
          e.preventDefault();
          browse(printPage + (key === 'arrowleft' ? -1 : 1));
          focusPage();
        } else if (['+', '-', '='].includes(key)) {
          e.preventDefault();
          zoomPage();
        }
      }
      return;
    }
    const btn = e.target.closest('button');
    if (
      btn &&
      !btn.matches('.choice') &&
      btn.matches(':focus-visible') &&
      [' ', 'enter'].includes(key)
    )
      return;
    if (
      ![
        'b',
        'l',
        'm',
        'v',
        'r',
        'f',
        ' ',
        'enter',
        'escape',
        'arrowright',
        'arrowleft',
        'arrowup',
        'arrowdown',
      ].includes(key)
    )
      return;
    e.preventDefault();
    if (e.repeat) return;
    if (btn) btn.blur();
    if (key.startsWith('arrow')) {
      if (!running) {
        highlight(selected + (['arrowup', 'arrowleft'].includes(key) ? -1 : 1), true);
      } else if (key === 'arrowleft' || key === 'arrowright') read(key === 'arrowleft' ? -1 : 1);
      else jump();
    } else if (key === 'enter') confirm();
    else if (key === ' ') pause(!paused);
    else if (key === 'b') showBook();
    else if (key === 'l') showLog();
    else if (key === 'r') replay();
    else if (key === 'm' && !$('#audio').hidden) sound();
    else if (key === 'v') toggleReadAloud();
    else if (key === 'f') toggleFull();
    else if (key === 'escape') {
      if (inTab) toggleFull();
      else if (!full()) toCover();
    }
  });
}

voiceButton.hidden = !tracks || !window.AudioContext;
setReadAloud(false);
loadProgress();
initControls(syncNarration);
bindJourney();
await Promise.allSettled([
  document.fonts.ready,
  ...loadShot(info.cover, 0).map((img) => img.decode()),
]);
if (direct) {
  voyage.start(link.get('page'));
  onCover = false;
  if (link.get('at') === 'choice') voyage.skip();
}
display('still', 0, false);
requestAnimationFrame(frame);
