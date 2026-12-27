// A passage with one outgoing edge advances automatically.
class Voyage {
  constructor(edition) {
    this.scenes = edition.scenes;
    this.first = edition.first;
    this.edges = new Map();
    for (const edge of edition.graph.edges) {
      if (!this.edges.has(edge.source)) this.edges.set(edge.source, []);
      this.edges.get(edge.source).push(edge);
    }
    this.state = createInitialRuntimeState();
    this.index = 0;
  }
  get id() {
    return this.state.history.at(-1);
  }
  get scene() {
    return this.scenes[this.id];
  }
  get beat() {
    return this.scene.beats[this.index];
  }
  get deciding() {
    return !this.scene.flow && this.index === this.scene.beats.length - 1;
  }
  get terminal() {
    return this.deciding && this.scene.ending;
  }
  get number() {
    return parseInt(this.id, 10);
  }
  get routes() {
    return (this.edges.get(this.id) || []).filter((edge) =>
      evaluateConditions(this.state, edge.data.conditions),
    );
  }
  isPage(id) {
    return typeof id === 'string' && Object.hasOwn(this.scenes, id);
  }
  start(id = this.first) {
    if (!this.isPage(id)) throw Error('Unknown page');
    this.state = applyChoice(createInitialRuntimeState(), id, []);
    this.index = 0;
  }
  follow(edge) {
    if (!this.routes.includes(edge)) throw Error('Invalid page turn');
    this.state = applyChoice(this.state, edge.target, edge.data.effects);
    this.index = 0;
  }
  next() {
    if (this.deciding) return;
    if (this.index < this.scene.beats.length - 1) this.index++;
    else this.follow(this.routes[0]);
  }
  get canReadBack() {
    return this.index > 0 || Boolean(this.scenes[this.state.history.at(-2)]?.flow);
  }
  previous() {
    if (this.index > 0) this.index--;
    else if (this.canReadBack) {
      this.rewind(this.state.history.length - 2);
      this.index = this.scene.beats.length - 1;
    }
  }
  skip() {
    while (this.scene.flow) this.follow(this.routes[0]);
    this.index = this.scene.beats.length - 1;
  }
  rewind(n) {
    const ids = this.state.history.slice(0, n + 1);
    this.start(ids[0]);
    for (const id of ids.slice(1)) this.follow(this.routes.find((e) => e.target === id));
  }
  get checkpoint() {
    return this.state.history.findLastIndex(
      (id, i, path) => i < path.length - 1 && !this.scenes[id].flow,
    );
  }
  chooseAgain() {
    // Optional continuations are still endings. Go back to the last
    // actual fork so that a different route is selected when one exists.
    const fork = this.state.history.findLastIndex(
      (id, i, path) => i < path.length - 1 && this.edges.get(id)?.length > 1,
    );
    const i = fork >= 0 ? fork : this.checkpoint;
    if (i < 0) return 0;
    const taken = this.state.history[i + 1];
    this.rewind(i);
    this.skip();
    return (this.routes.findIndex((e) => e.target === taken) + 1) % this.routes.length;
  }
  replay() {
    this.rewind(this.checkpoint + 1);
  }
  snapshot() {
    return { path: this.state.history, index: this.index };
  }
  restore(saved) {
    if (!Array.isArray(saved?.path) || !saved.path.length || !this.isPage(saved.path[0]))
      return false;
    const candidate = new Voyage({
      first: this.first,
      scenes: this.scenes,
      graph: { edges: [...this.edges.values()].flat() },
    });
    candidate.start(saved.path[0]);
    for (const id of saved.path.slice(1)) {
      const edge = candidate.routes.find((e) => e.target === id);
      if (!edge) return false;
      candidate.follow(edge);
    }
    const i = saved.index;
    if (!Number.isInteger(i) || i < 0 || i >= candidate.scene.beats.length) return false;
    this.state = candidate.state;
    this.index = i;
    return true;
  }
}
