// A track belongs to an entire passage. Only enable recorded narration
// when the whole book is present and every caption still matches the audio.
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
const hash = (data) => createHash('sha256').update(data).digest('hex');
const linesFor = (scene) => scene.beats.map((b) => b.copy);
export const scriptId = (scene) => hash(JSON.stringify(linesFor(scene)));
const trackName = (id) => 'p-' + id + '.mp3';

export async function voiceIndex(edition, sheet, offline, folder) {
  let index;
  try {
    index = JSON.parse(await readFile(new URL('timing.json', folder), 'utf8'));
  } catch (e) {
    if (e.code === 'ENOENT') return null;
    throw e;
  }
  const files = new Set(await readdir(folder));
  const tracks = {};
  for (const [id, scene] of Object.entries(edition.scenes)) {
    const track = index.tracks[id];
    const filename = trackName(id);
    if (
      !files.has(filename) ||
      !track ||
      track.script !== scriptId(scene) ||
      track.starts?.length !== scene.beats.length ||
      track.starts[0] !== 0 ||
      !Number.isFinite(track.duration) ||
      track.duration <= track.starts.at(-1) ||
      !track.starts.every((s, i, a) => Number.isFinite(s) && (i === 0 || s > a[i - 1]))
    ) {
      throw Error('Incomplete or stale narration for page ' + id);
    }
    if (offline) {
      const bytes = await readFile(new URL(filename, folder));
      if (!bytes.length || hash(bytes) !== track.audio)
        throw Error('Damaged recording for page ' + id);
      sheet['voice-' + id] = 'data:audio/mpeg;base64,' + bytes.toString('base64');
    } else sheet['voice-' + id] = 'narration/' + filename;
    tracks[id] = { starts: track.starts, duration: track.duration };
  }
  return tracks;
}
