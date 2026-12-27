// All sound here is diegetic. The ambience, bubbles, radio and hatch share a
// filtered noise source and short pressure transients, started on a gesture.
class DiveSounds {
  enabled = false;
  narrating = false;
  setNarrating(value) {
    if (value === this.narrating) return;
    this.narrating = value;
    if (this.ctx && this.enabled) this.setLevel();
  }
  setLevel() {
    this.bus.gain.setTargetAtTime(this.narrating ? 0.115 : 0.39, this.ctx.currentTime, 0.09);
  }
  create() {
    const ctx = (this.ctx = new AudioContext());
    const bus = (this.bus = ctx.createGain());
    bus.gain.value = 0;
    const limit = ctx.createDynamicsCompressor();
    bus.connect(limit).connect(ctx.destination);
    this.noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 7), ctx.sampleRate);
    const samples = this.noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = 2 * Math.random() - 1;
    const bed = this.filtered('lowpass', 276, 0.76);
    const breath = ctx.createOscillator();
    const depth = ctx.createGain();
    breath.frequency.value = 0.16;
    depth.gain.value = 135;
    breath.connect(depth).connect(bed.filter.frequency);
    breath.start();
    bed.filter.connect(bus);
    bed.source.start();
    this.stream = ctx.createGain();
    this.stream.connect(bus);
  }
  filtered(type, hz, q) {
    const source = this.ctx.createBufferSource();
    source.buffer = this.noise;
    source.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = hz;
    filter.Q.value = q;
    source.connect(filter);
    return { source, filter };
  }
  toggle(paused) {
    if (!this.ctx) this.create();
    this.enabled = !this.enabled;
    this.sync(paused);
  }
  sync(paused) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    if (!this.enabled || paused || document.hidden) {
      ctx.suspend().catch(() => {});
    } else {
      ctx.resume().catch(() => {});
      this.setLevel();
    }
  }
  stopFX() {
    if (!this.ctx) return;
    const old = this.stream;
    old.gain.setTargetAtTime(0, this.ctx.currentTime, 0.018);
    setTimeout(() => old.disconnect(), 130);
    this.stream = this.ctx.createGain();
    this.stream.connect(this.bus);
  }
  event(from, to, duration, peak, delay = 0, noise = false, attack = 0.008) {
    if (!this.enabled || this.ctx.state === 'closed') return;
    const t = this.ctx.currentTime + delay;
    const volume = this.ctx.createGain();
    volume.connect(this.stream);
    volume.gain.setValueAtTime(0.0001, t);
    volume.gain.exponentialRampToValueAtTime(peak, t + attack);
    volume.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    const nodes = noise ? this.filtered('bandpass', from, 1.25) : null;
    const source = noise ? nodes.source : this.ctx.createOscillator();
    const out = noise ? nodes.filter : source;
    out.frequency.setValueAtTime(from, t);
    out.frequency.exponentialRampToValueAtTime(to, t + duration);
    out.connect(volume);
    source.start(t);
    source.stop(t + duration + 0.03);
  }
  tick() {
    this.event(520, 1580, 0.105, 0.064);
    this.event(260, 84, 0.074, 0.084, 0, true);
  }
  cue(id, number) {
    if (!this.enabled) return;
    const door = id === 'door';
    if (number === 0) {
      this.event(190, 42, 1.51, 0.45, 0.02, true, 0.16);
      for (let i = 0; i < 9; i++)
        this.event(240 + seed(i) * 780, 970 + seed(i) * 1250, 0.19, 0.039, i * 0.14);
    } else if (number === 1 && door) {
      this.event(820, 135, 0.22, 0.7, 0, true);
      this.event(138, 45, 0.47, 0.39, 0.04);
      this.event(1610, 1550, 0.84, 0.044, 0.05);
      this.event(372, 295, 1.85, 0.051, 0.08);
      this.event(215, 438, 1.56, 0.32, 0.42, true, 0.21);
    } else if (number === 1 || (number === 2 && !door)) {
      this.event(1500, 835, 0.14, 0.39, 0, true);
      this.event(2520, 1090, 1.23, 0.125, 0.045, true, 0.06);
      for (let i = 0; i < 11; i++)
        this.event(730 + seed(i) * 2000, 630, 0.14, 0.115, 0.09 + i * 0.066, true);
    } else if (number === 2) {
      this.event(185, 1090, 2.9, 0.53, 0.015, true, 0.42);
      this.event(84, 42, 2.5, 0.18, 0.11, false, 0.24);
    } else if (door) {
      for (const lag of [0, 0.39, 0.78]) {
        this.event(207, 131, 0.22, 0.235, lag);
        this.event(1140, 337, 0.19, 0.18, lag, true);
      }
    } else {
      this.event(167, 35, 3.12, 0.23, 0, false, 0.25);
      this.event(101, 30, 2.76, 0.36, 0.1, false, 0.32);
      this.event(210, 54, 2.6, 0.52, 0.02, true, 0.34);
    }
  }
}
