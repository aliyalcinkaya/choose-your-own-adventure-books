import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { build, readBook, validate } from './export.mjs';
import { voiceIndex } from '../reader/audio.mjs';
import { makePrintedEdition } from '../reader/edition.mjs';

const read = (file) => readFile(new URL('../' + file, import.meta.url), 'utf8');
const id = 'the-light-below';
const { edition, tracks, sheet } = await readBook(id);
// Run the same pair of scripts in the same module scope as the standalone HTML.
const source = [
  await read('reader/runtime.js'),
  await read('reader/engine.js'),
  'export { Voyage };',
].join('\n');
const { Voyage } = await import(
  'data:text/javascript;base64,' + Buffer.from(source).toString('base64')
);

test('a single exit advances, then playback waits for a decision', () => {
  const trip = new Voyage(edition);
  trip.start();
  trip.next();
  assert.equal(trip.id, '2');
  trip.previous();
  assert.equal(trip.id, '1');
  trip.skip();
  assert.equal(trip.deciding, true);
  assert.deepEqual(
    trip.routes.map((e) => e.data.label),
    ['Open the door', 'Answer the radio'],
  );
  const fork = trip.snapshot();
  trip.next();
  assert.deepEqual(trip.snapshot(), fork);
});

test('both endings allow replay and a return to the other choice', () => {
  for (const n of [0, 1]) {
    const trip = new Voyage(edition);
    trip.start();
    trip.skip();
    trip.follow(trip.routes[n]);
    const start = trip.snapshot();
    trip.skip();
    assert.equal(trip.terminal, true);
    assert.equal(trip.id, String(3 + n));
    trip.replay();
    assert.deepEqual(trip.snapshot(), start);
    trip.skip();
    const alternate = trip.chooseAgain();
    assert.equal(alternate, 1 - n);
    assert.equal(trip.id, '2');
    trip.follow(trip.routes[alternate]);
    trip.skip();
    assert.equal(trip.id, String(4 - n));
    assert.ok(trip.terminal);
  }
});

test('bookmark restoration is atomic and rejects impossible turns', () => {
  const trip = new Voyage(edition);
  const good = { path: ['1', '2', '4'], index: 1 };
  assert.ok(trip.restore(good));
  for (const invalid of [
    null,
    { path: ['1', '4'], index: 0 },
    { ...good, index: 100 },
    { path: ['unknown'], index: 0 },
  ]) {
    assert.equal(trip.restore(invalid), false);
    assert.deepEqual(trip.snapshot(), good);
  }
});

test('narration covers every caption and rejects stale text', async () => {
  const dir = new URL('../books/' + id + '/narration/', import.meta.url);
  for (const [n, scene] of Object.entries(edition.scenes)) {
    assert.equal(tracks[n].starts.length, scene.beats.length);
    assert.ok(sheet['voice-' + n].startsWith('data:audio/mpeg;base64,'));
  }
  const edited = structuredClone(edition);
  edited.scenes['2'].beats[0].copy += ' Another call.';
  await assert.rejects(voiceIndex(edited, {}, true, dir), /stale narration for page 2/);
  assert.equal(await voiceIndex(edited, {}, true, new URL('../art/', dir)), null);
});

test('the exporter catches broken scene directions before playback', async () => {
  const loop = structuredClone(edition);
  loop.graph.edges[0].target = '1';
  assert.throws(() => validate(loop), /Automatic loop/);
  const duplicate = structuredClone(edition);
  duplicate.graph.edges[2].target = '3';
  assert.throws(() => validate(duplicate), /Duplicate choice/);
  const missing = structuredClone(edition);
  delete missing.cinema.plates['ink-start'];
  assert.throws(() => validate(missing), /Missing illustration/);
  const book = JSON.parse(await read('books/' + id + '/edition.json'));
  const board = JSON.parse(await read('books/' + id + '/storyboard.json'));
  board['2'][2] = 'receiver|ink-start=missing cue';
  assert.throws(() => makePrintedEdition(book, board), /Missing or overlapping shot/);
  await assert.rejects(readBook('../example'), /Invalid file name/);
  await assert.rejects(readBook('index'), /Reserved book id/);
});

test('standalone files include the title, embedded assets, licenses and valid scripts', async () => {
  await build();
  const shelf = await read('dist/index.html');
  assert.ok(shelf.includes('href="' + id + '.html"'));
  for (const name of ['index', id, 'styles']) {
    const html = await read('dist/' + name + '.html');
    for (const license of ['reader-license', 'font-licenses', 'story-license']) {
      assert.ok(html.includes('id="' + license + '"'), license);
    }
    assert.ok(html.includes('data:font/woff2;base64,'));
    assert.ok(html.includes('data:image/webp;base64,'));
    assert.ok(!/(?:src|href)=["']https?:|url\(["']?https?:/i.test(html));
    assert.ok(!html.includes('<!-- js -->'));
    if (name === 'index') continue;
    const chapter = html.match(/<div class="chapter">([\s\S]*?)<\/div>/)?.[1];
    assert.equal(chapter?.replace(/<[^>]*>/g, '').trim(), 'The Light Below');
    assert.equal(html.includes('data:audio/mpeg;base64,'), name === id);
    const module = html.match(/<script type="module">([\s\S]*?)<\/script>/)?.[1];
    assert.ok(module);
    execFileSync(process.execPath, ['--check', '--input-type=module'], { input: module });
  }
});
