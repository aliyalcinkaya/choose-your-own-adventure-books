// Build a shelf and independent single-file books using only Node's standard library.
import { readFile, writeFile, mkdir, rename } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { makePrintedEdition } from '../reader/edition.mjs';
import { voiceIndex } from '../reader/audio.mjs';

const root = new URL('../', import.meta.url);
const output = new URL('dist/', root);
const text = (file) => readFile(new URL(file, root), 'utf8');
const json = async (file) => JSON.parse(await text(file));
const inline = (value) => JSON.stringify(value).replaceAll('<', '\\u003c');
const escapeText = (value) =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
const heading = (title) =>
  title
    .split('/')
    .map((line) => '<span>' + escapeText(line) + '</span>')
    .join(' ');
const core = ['runtime.js', 'sound.js', 'ocean.js', 'controls.js'].map((f) => 'reader/' + f);
const playback = ['effects.js', 'panels.js', 'engine.js', 'narrator.js', 'player.js'].map(
  (f) => 'reader/' + f,
);

function check(ok, context) {
  if (!ok) throw new Error(context);
}
function checkName(name) {
  check(
    typeof name === 'string' && /^[a-z0-9][a-z0-9_-]*$/.test(name),
    'Invalid file name ' + name,
  );
}
async function embed(file, type) {
  const data = await readFile(new URL(file, root));
  check(data.length > 0, 'Empty asset ' + file);
  return 'data:' + type + ';base64,' + data.toString('base64');
}
async function loadTheme() {
  let css = await text('reader/reader.css');
  const licenses = [];
  const faces = new Set([...css.matchAll(/url\(assets\/([-a-z0-9]+)\.woff2\)/g)].map((m) => m[1]));
  for (const family of faces) {
    const file = 'reader/fonts/' + family;
    css = css.replaceAll('assets/' + family + '.woff2', await embed(file + '.woff2', 'font/woff2'));
    licenses.push(await text(file + '-LICENSE.txt'));
  }
  const noticeBlock = (id, content) =>
    '<script type="text/plain" id="' +
    id +
    '">\n' +
    content.replace(/<\/script/gi, '<\\/script') +
    '\n</script>';
  const notice = [
    noticeBlock('reader-license', await text('LICENSE')),
    noticeBlock('story-license', await text('CONTENT-LICENSE.md')),
    noticeBlock('font-licenses', licenses.join('\n')),
  ].join('\n');
  return { css, notice };
}
function template(html, data) {
  return html.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    check(Object.hasOwn(data, key), 'Missing title field ' + key);
    return key === 'heading' ? heading(data[key]) : escapeText(data[key]);
  });
}
export function validate(edition) {
  const { presentation: p, graph, scenes, cinema, first } = edition;
  check(edition.title?.trim() && edition.author?.trim(), 'Missing book title or author');
  check(['sub', 'ship'].includes(p.glyph), 'Use the sub or ship cover icon');
  check(
    p.storageKey && p.cover && p.heading,
    'A book needs its own storage key, cover and heading',
  );
  const edges = new Map(Object.keys(scenes).map((id) => [id, []]));
  for (const edge of graph.edges) edges.get(edge.source).push(edge.target);
  const visited = new Set(),
    todo = [first];
  while (todo.length) {
    const id = todo.pop();
    if (visited.has(id)) continue;
    visited.add(id);
    const exits = edges.get(id);
    const scene = scenes[id];
    check(
      scene.beats.length && scene.beats.every((b) => b.copy.trim()),
      'Missing caption at ' + id,
    );
    check(
      scene.ending === !exits.length && scene.flow === (exits.length === 1),
      'Invalid branch at ' + id,
    );
    check(new Set(exits).size === exits.length, 'Duplicate choice at ' + id);
    todo.push(...exits);
    // A loop through voluntary choices is fine. A loop with no stops would hang Skip.
    const chain = new Set();
    let next = id;
    while (scenes[next].flow) {
      check(!chain.has(next), 'Automatic loop at ' + next);
      chain.add(next);
      next = edges.get(next)[0];
    }
  }
  check(visited.size === edges.size, 'Unreachable scene');
  const used = new Set([p.cover]);
  for (const scene of Object.values(scenes)) {
    used.add(scene.still);
    for (const beat of scene.beats) used.add(beat.art);
  }
  for (const [key, art] of Object.entries(cinema.reactions || {})) {
    const [id, primary] = key.split(':');
    check(
      scenes[id]?.beats.some((b) => b.art === primary) && primary !== art,
      'Invalid inset ' + key,
    );
    used.add(art);
  }
  const images = new Set();
  for (const key of used) {
    check(Object.hasOwn(cinema.plates, key), 'Missing illustration ' + key);
    const [x, y, env, description] = cinema.plates[key];
    check(
      x >= 0 && x <= 100 && y >= 0 && y <= 100 && description && env,
      'Invalid illustration ' + key,
    );
    const strip = cinema.strips?.[key];
    if (strip) check(strip[1] === 0 || strip[1] === 1, 'Invalid strip row for ' + key);
    const file = strip?.[0] ?? key.replace(/[ABCD]$/, '');
    checkName(file);
    images.add(file);
  }
  check(images.has(p.cover), 'The cover must be a full image');
  for (let leaf = 1; leaf <= edition.leaves; leaf++) images.add('print-' + leaf);
  return images;
}
export async function readBook(id) {
  checkName(id);
  check(!['index', 'styles'].includes(id), 'Reserved book id ' + id);
  const folder = 'books/' + id + '/';
  const [book, board, cinema] = await Promise.all(
    ['edition', 'storyboard', 'art'].map((name) => json(folder + name + '.json')),
  );
  for (const n of Object.keys(book.pages)) check(/^[1-9]\d*$/.test(n), 'Invalid passage id ' + n);
  const edition = { ...makePrintedEdition(book, board), cinema };
  const images = validate(edition);
  const sheet = {};
  for (const name of images)
    sheet[name] = await embed(folder + 'art/' + name + '.webp', 'image/webp');
  const tracks = await voiceIndex(edition, sheet, true, new URL(folder + 'narration/', root));
  return { id, edition, sheet, tracks };
}

async function readerPage(bundle, theme) {
  const { id, edition, sheet, tracks } = bundle;
  const styleDemo = !edition;
  const html = await text(styleDemo ? 'examples/reader.html' : 'reader/reader.html');
  let css = theme.css;
  let page = html;
  if (edition) {
    css += '\n' + (await text('reader/playback.css'));
    const emblem =
      "%3Cpath fill='%23ffc444' d='M2 6l18 6 18-6v25l-18 6-18-6z'/%3E%3Cpath stroke='%23051525' stroke-width='2' d='M20 12v25'/%3E";
    page = template(page, {
      id,
      ...edition.presentation,
      title: edition.title,
      author: edition.author,
      last: edition.last,
      emblem,
    });
  }
  const files = core.concat(styleDemo ? ['examples/scene.js', 'examples/book.js'] : playback);
  const scripts = await Promise.all(files.map(text));
  const source = [
    "const sources=JSON.parse(document.querySelector('#artwork').textContent);document.querySelector('#artwork').remove();",
    edition ? 'const edition=' + inline(edition) + ';\nconst tracks=' + inline(tracks) + ';' : '',
    ...scripts,
  ].join('\n');
  const symbols = await text('reader/icons.svg'),
    toolbar = await text('reader/toolbar.html');
  const packed = '<script type="application/json" id="artwork">' + inline(sheet) + '</script>';
  return page
    .replace('<!-- symbols -->', () => symbols)
    .replace('<!-- playback -->', () => toolbar)
    .replace('<!-- css -->', () => '<style>' + css + '</style>')
    .replace('<!-- licenses -->', () => theme.notice)
    .replace('<!-- js -->', () => packed + '<script type="module">\n' + source + '\n</script>');
}

function bookLink({ id, edition, sheet }) {
  const { title, author, presentation: p, scenes } = edition;
  const count = Object.values(scenes).filter((s) => s.ending).length;
  const label = count + (count === 1 ? ' ending' : ' endings');
  return (
    '<a class="book" href="' +
    id +
    '.html" aria-label="' +
    escapeText(title + ' by ' + author + ', ' + label) +
    '">\n' +
    '<img src="' +
    sheet[p.cover] +
    '" alt="">\n' +
    (p.badge ? '<span class="badge">' + escapeText(p.badge) + '</span>' : '') +
    '<span class="binding"><span class="title">' +
    heading(p.heading) +
    '</span>' +
    '<span class="byline">' +
    escapeText(author) +
    '</span><span class="count">' +
    label +
    '</span></span></a>'
  );
}

async function save(file, html) {
  const tmp = new URL(file + '.tmp', output);
  await writeFile(tmp, html);
  await rename(tmp, new URL(file, output));
  console.log('dist/' + file);
}
export async function build() {
  const ids = await json('books.json');
  check(Array.isArray(ids) && ids.length > 0, 'Add a book to books.json');
  const keys = new Set(),
    cards = [],
    theme = await loadTheme();
  await mkdir(output, { recursive: true });
  for (const id of ids) {
    const book = await readBook(id);
    const key = book.edition.presentation.storageKey;
    check(!keys.has(key), 'Duplicate bookmark key ' + key);
    keys.add(key);
    cards.push(bookLink(book));
    await save(id + '.html', await readerPage(book, theme));
  }
  const faces = theme.css.match(/@font-face\s*\{[^}]+\}/g).join('\n');
  const shelf = template(await text('reader/library.html'), { columns: Math.min(ids.length, 3) });
  await save(
    'index.html',
    shelf
      .replace('<!-- fonts -->', () => '<style>' + faces + '</style>')
      .replace('<!-- books -->', () => cards.join('\n'))
      .replace('<!-- licenses -->', () => theme.notice),
  );
  if (ids.includes('the-light-below')) {
    // The style study uses its own two transitions and the same original artwork.
    const sheet = {};
    for (const variant of ['ink', 'cel', 'noir'])
      for (const shot of ['start', 'door', 'radio', 'inserts', 'reaction']) {
        const name = variant + '-' + shot;
        sheet[name] = await embed('books/the-light-below/art/' + name + '.webp', 'image/webp');
      }
    await save('styles.html', await readerPage({ sheet }, theme));
  }
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) await build();
