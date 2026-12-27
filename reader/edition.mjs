// Captions and story graph shared by the interactive editions. The book owns
// its text, printed destinations, illustrations and scene direction.
const sentences = new Intl.Segmenter('en', { granularity: 'sentence' });
const count = (s) => s.trim().split(/\s+/).length;
function invariant(ok, msg) {
  if (!ok) throw new Error(msg);
}

// Keep a full sentence together where possible. For the few especially long
// sentences break on a clause or a phrase, never in the middle of a word.
function splitLong(s) {
  if (s.length <= 180 && count(s) <= 34) return [s];
  const mid = s.length / 2;
  const candidates = [...s.matchAll(/\s+/g)]
    .map(({ index: i }) => ({
      i,
      score:
        Math.abs(i - mid) +
        (/[,;:—]$/.test(s.slice(0, i))
          ? 0
          : /^(and|because|but|as|or|that|if|when|while|so|with|to) /.test(s.slice(i + 1))
            ? 18
            : 48),
    }))
    .sort((a, b) => a.score - b.score);
  invariant(candidates.length, 'Caption contains a word longer than 180 characters');
  const at = candidates[0].i;
  return [...splitLong(s.slice(0, at)), ...splitLong(s.slice(at).trim())];
}
export function captions(text) {
  const lines = [...sentences.segment(text)].flatMap((x) => splitLong(x.segment.trim()));
  // Balance line lengths and avoid very short closing captions.
  const best = Array(lines.length + 1);
  best[lines.length] = { cost: 0, lines: [] };
  for (let i = lines.length - 1; i >= 0; i--) {
    for (let j = i + 1; j <= lines.length; j++) {
      const s = lines.slice(i, j).join(' ');
      if (s.length > 180 || count(s) > 34) break;
      const cost =
        best[j].cost + 0.74 + Math.pow((s.length - 113) / 91, 2) + (s.length < 32 ? 0.43 : 0);
      if (!best[i] || best[i].cost > cost) best[i] = { cost, lines: [s, ...best[j].lines] };
    }
  }
  return best[0].lines;
}

function planShots(number, text, screenplay) {
  invariant(text?.trim(), 'Missing text on p.' + number);
  // An array cues art panel by panel. Keep the same caption
  // boundaries when changing the camera or artwork for a recorded passage.
  const frames = Array.isArray(screenplay) ? screenplay : null;
  const shots = [];
  let cursor = 0;
  for (const chunk of frames ? [frames[0]] : screenplay.split('|')) {
    const [art, anchor] = chunk.split('=');
    const from = anchor ? text.indexOf(anchor, cursor) : 0;
    invariant(
      from >= 0 && (!shots.length || from > shots.at(-1).from),
      'Missing or overlapping shot on p.' + number + ' ' + anchor,
    );
    shots.push({ art, from });
    cursor = from + (anchor?.length || 1);
  }
  const beats = shots.flatMap(({ art, from }, i) => {
    const passage = text.slice(from, shots[i + 1]?.from).trim();
    return captions(passage).map((copy) => ({
      art,
      copy,
      seconds: Math.min(
        11.8,
        Math.max(3.0, 0.95 + count(copy) * 0.298 + (copy.match(/[.?!]/g)?.length || 0) * 0.13),
      ),
    }));
  });
  invariant(beats.map((b) => b.copy).join(' ') === text, 'Lost text in p.' + number);
  if (frames) {
    invariant(beats.length === frames.length, 'Caption and frame counts differ on p.' + number);
    beats.forEach((beat, i) => {
      beat.art = frames[i];
    });
  }
  return beats;
}

export function compileScenes(book, storyboard) {
  const nodes = [],
    edges = [],
    scenes = {};
  for (const [n, source] of Object.entries(book.pages)) {
    const row = storyboard[n];
    invariant(row, 'Missing page ' + n);
    const [name, labels, script, still] = row;
    const title = name.replace('/', ' ');
    const beats = planShots(n, source.text, script);
    const ending = !!source.ending;
    const flow = !!source.links[0]?.flow || (source.links.length === 1 && !ending);
    scenes[n] = { name, beats, still: still || beats.at(-1).art, ending, flow };
    // A decision can land in the middle of a long captioned sentence. Let
    // the printed text supply a complete closing thought for the card.
    if (source.cardFrom) {
      const start = source.text.lastIndexOf(source.cardFrom);
      invariant(!flow && start >= 0, 'Missing closing passage on p.' + n);
      scenes[n].card = source.text.slice(start);
      scenes[n].showLast = scenes[n].card.length < beats.at(-1).copy.length;
    }
    nodes.push({
      id: n,
      position: { x: (n % 10) * 330, y: Math.floor(n / 10) * 180 },
      data: {
        title,
        nodeType: ending ? 'ending' : 'scene',
        contentHtml: '<p>' + source.text + '</p>',
      },
    });
    const routes = labels ? labels.split('|') : [];
    invariant(routes.length === source.links.length, 'Choice count p.' + n);
    for (const [order, label] of routes.entries()) {
      const link = source.links[order];
      const [target, ...words] = label.split(' ');
      invariant(
        (target === 'end' ? null : Number(target)) === link.page,
        'Incorrect turn on p.' + n,
      );
      const id = target === 'end' ? n + '-end' : target;
      edges.push({
        id: n + '-' + id,
        source: n,
        target: id,
        data: {
          label: words.join(' ') || 'Continue',
          order,
          conditions: [],
          effects: [],
          printed: link.printed || '',
        },
      });
    }
  }
  return { nodes, edges, scenes };
}

export function makePrintedEdition(book, storyboard) {
  const { nodes, edges, scenes } = compileScenes(book, storyboard);
  const {
    title,
    author,
    presentation,
    first,
    leaves,
    offset,
    last,
    illustrations = {},
    continuations = {},
    pageStarts = {},
  } = book;
  invariant(scenes[first], 'Missing opening page');
  for (const { source, target } of edges)
    invariant(scenes[target], 'Broken turn ' + source + ' to ' + target);
  // Printed sections may span several leaves. Keep the whole passage together
  // in the player, and retain every physical leaf in the original book.
  for (let n = Number(first); n <= last; n++) {
    const owner = continuations[n] || illustrations[n]?.[0] || n;
    invariant(scenes[owner], 'No scene for original page ' + n);
  }
  return {
    title,
    author,
    presentation,
    first,
    leaves,
    offset,
    last,
    illustrations,
    continuations,
    pageStarts,
    scenes,
    graph: { nodes, edges },
  };
}
