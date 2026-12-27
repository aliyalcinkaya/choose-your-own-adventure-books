// One recording per printed passage. The next caption is a cue in that
// recording, not a new player. Never queue or play a possible branch.
class Narrator {
  constructor(tracks, onError) {
    this.tracks = tracks;
    this.onError = onError;
    this.session = null;
    this.held = true;
  }

  async load(track) {
    const response = await fetch(sources['voice-' + track.id]);
    if (!response.ok) throw Error('Missing narration');
    const buffer = await this.context.decodeAudioData(await response.arrayBuffer());
    if (Math.abs(buffer.duration - track.duration) > 0.2 || track.starts.at(-1) >= buffer.duration)
      throw Error('Incomplete recording');
    return buffer;
  }
  // Called in the original keyboard or pointer gesture, before images load.
  play(id, index, continuous) {
    if (continuous && this.session?.id === id && this.session.index + 1 === index) {
      this.session.index = index;
      return;
    }
    this.stop();
    const track = { id, ...this.tracks[id] };
    const page = { id, index, track, offset: track.starts[index], source: null };
    this.session = page;
    this.loadPage(page).catch(() => {
      if (this.session !== page) return;
      this.last = null;
      this.stop();
      this.onError();
    });
  }
  async loadPage(page) {
    this.context ??= new AudioContext();
    const ctx = this.context;
    const ready = ctx.state === 'running' ? null : ctx.resume();
    let timer;
    try {
      const pending = new Promise((_, reject) => {
        timer = setTimeout(() => reject(Error('Narration unavailable')), 30000);
      });
      // A fast series of arrow presses on the same page shares one decode.
      if (this.last?.id !== page.id) this.last = { id: page.id, decoded: this.load(page.track) };
      const [buffer] = await Promise.race([Promise.all([this.last.decoded, ready]), pending]);
      if (this.session !== page) return;
      page.buffer = buffer;
      this.sync(this.held);
    } finally {
      clearTimeout(timer);
    }
  }
  position(page) {
    if (!page.source) return page.offset;
    const time = Math.max(0, this.context.currentTime - page.started);
    return Math.min(page.buffer.duration, page.offset + time);
  }
  // Stop the scheduled source on pause. Resume with the exact sample offset
  // even if the user spent a long time in the original book or Dive Log.
  sync(hold) {
    this.held = hold;
    const page = this.session;
    if (!page?.buffer) return;
    const ctx = this.context;
    if (hold && page.source) {
      page.offset = this.position(page);
      page.volume.gain.cancelScheduledValues(ctx.currentTime);
      page.volume.gain.setTargetAtTime(0, ctx.currentTime, 0.003);
      page.source.stop(ctx.currentTime + 0.018);
      page.source = null;
    } else if (!hold && !page.source && page.offset < page.buffer.duration) {
      if (ctx.state !== 'running')
        ctx.resume().catch(() => {
          if (this.session === page) this.onError();
        });
      const node = ctx.createBufferSource();
      node.buffer = page.buffer;
      page.volume = ctx.createGain();
      page.source = node;
      page.started = ctx.currentTime + (page.offset ? 0.015 : 0.125);
      page.volume.gain.setValueAtTime(0, page.started);
      page.volume.gain.linearRampToValueAtTime(1, page.started + 0.008);
      node.connect(page.volume).connect(ctx.destination);
      node.start(page.started, page.offset);
    }
  }
  clock() {
    const page = this.session;
    if (!page) return null;
    if (!page.buffer) return { elapsed: 0, fraction: 0, done: false };
    const start = page.track.starts[page.index];
    const end = page.track.starts[page.index + 1] ?? page.buffer.duration;
    const position = this.position(page);
    const elapsed = Math.max(0, position - start);
    return { elapsed, fraction: Math.min(1, elapsed / (end - start)), done: position >= end };
  }
  stop() {
    this.sync(true);
    this.session = null;
  }
}
