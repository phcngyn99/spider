'use strict';
globalThis.Crawler = {
  palette: ['#7de1eb', '#8edeb1', '#ec87bf', '#eac277'],
  wordPalette: ['#4fc7d8', '#5bc88a', '#d56cab', '#d8a94e', '#659be5', '#9c7be2'],
  kindColors: { heading: '#a0adb6', meta: '#5c6a75', cite: '#8a8fa9',
    code: '#7ea79b', command: '#92a8b7', link: '#819fb2' },
  specialWords: [
    { ink: '#7de1eb', style: 'arcs', words: ['atom', 'atomic', 'quantum', 'gravity', 'energy', 'photon', 'molecule', 'electron', 'proton', 'neutron', 'wave', 'radiation', 'magnetic', 'electric', 'force', 'mass', 'light', 'laser', 'nuclear', 'particle', 'plasma', 'field', 'thermodynamics', 'entropy', 'momentum', 'voltage', 'current', 'charge', 'spectrum', 'frequency'] },
    { ink: '#8edeb1', style: 'nodes', words: ['neural', 'neuron', 'brain', 'learning', 'algorithm', 'intelligence', 'computation', 'network', 'data', 'model', 'machine', 'computer', 'software', 'memory', 'logic', 'search', 'graph', 'language', 'vision', 'signal', 'system', 'information', 'artificial', 'training', 'inference', 'reasoning', 'distributed', 'database', 'protocol', 'code'] },
    { ink: '#eac277', style: 'strokes', words: ['engine', 'circuit', 'turbine', 'bridge', 'robot', 'mechanism', 'machine', 'gear', 'steel', 'structure', 'construction', 'design', 'engineering', 'motor', 'bearing', 'vehicle', 'aircraft', 'rocket', 'satellite', 'pump', 'valve', 'sensor', 'material', 'concrete', 'electricity', 'generator', 'pipeline', 'architecture', 'tool', 'manufacturing'] },
    { ink: '#ec87bf', style: 'stroke', words: ['art', 'painting', 'pigment', 'color', 'colour', 'sculpture', 'artist', 'canvas', 'drawing', 'image', 'photograph', 'music', 'design', 'museum', 'visual', 'composition', 'texture', 'light', 'form', 'print', 'ceramic', 'architecture', 'craft', 'portrait', 'landscape', 'abstract', 'brush', 'ink', 'film', 'palette'] }
  ],
  metabolism: [
    { kind: 'energized', ink: '#7de1eb', words: ['energy', 'photon', 'electric', 'acceleration', 'electron', 'proton', 'laser', 'light', 'radiation', 'voltage', 'current', 'charge', 'energy', 'energies', 'photons', 'electrons', 'protons', 'accelerations'], speed: 1.25, duration: 8 },
    { kind: 'weighted', ink: '#eac277', words: ['gravity', 'mass', 'inertia', 'weight', 'force', 'momentum', 'density', 'pressure', 'gravity', 'gravities', 'masses', 'inertias', 'weights', 'forces', 'momenta', 'densities', 'pressures'], speed: 0.78, duration: 8 },
    { kind: 'focused', ink: '#8edeb1', words: ['neural', 'algorithm', 'intelligence', 'computation', 'network', 'data', 'model', 'learning', 'memory', 'signal', 'graph', 'algorithms', 'computations', 'networks', 'models', 'learnings', 'memories', 'signals', 'graphs'], speed: 1.1, duration: 7 },
    { kind: 'pigmented', ink: '#ec87bf', words: ['art', 'painting', 'pigment', 'color', 'colour', 'sculpture', 'artist', 'canvas', 'drawing', 'image', 'visual', 'composition', 'texture', 'paintings', 'pigments', 'colors', 'colours', 'sculptures', 'artists', 'canvases', 'drawings', 'images', 'visuals', 'compositions', 'textures'], speed: 1.0, duration: 9 }
  ],
  limit: (n, min, max) => Math.max(min, Math.min(max, n)),
  mix: (a, b, t) => a + (b - a) * t,
  ease: t => t * t * (3 - 2 * t),
  fx: {
    qScale: 0.1,
    intakeDots: 4,
    intakeDuration: 0.7,
    tupleBudget: 48,
    vertexBudget: 192,
    rippleCooldown: 0.9,
    rippleLife: 0.6
  },
  distance: (a, b) => Math.hypot(a.x-b.x, a.y-b.y),
  random(seed) {
    let state = (seed >>> 0) || 0x6d2b79f5;
    return () => {
      state ^= state << 13;
      state ^= state >>> 17;
      state ^= state << 5;
      return (state >>> 0) / 4294967296;
    };
  },
  settings(raw = {}) {
    const number = (key, choices, fallback) => choices.includes(raw[key]) ? raw[key] : fallback;
    const choice = (key, choices, fallback) => choices.includes(raw[key]) ? raw[key] : fallback;
    return {
      count: number('count', [1, 2, 3], 1),
      size: number('size', [0.78, 1, 1.24], 1),
      speed: number('speed', [0.7, 1, 1.35], 1),
      scroll: number('scroll', [0.55, 1, 1.6], 1),
      fps: number('fps', [15, 30, 60], 30),
      theme: choice('theme', ['dark', 'graphite'], 'dark'),
      content: choice('content', ['technical', 'systems', 'data'], 'technical'),
      density: choice('density', ['low', 'medium', 'high'], 'high'),
      glitch: choice('glitch', ['off', 'subtle', 'strong'], 'subtle'),
      reproduction: typeof raw.reproduction === 'boolean' ? raw.reproduction : true,
      wordEffects: typeof raw.wordEffects === 'boolean' ? raw.wordEffects : true,
      effectFrequency: choice('effectFrequency', ['occasional', 'normal', 'frequent'], 'normal'),
      silk: typeof raw.silk === 'boolean' ? raw.silk : true,
      fragments: Number.isInteger(raw.fragments) ? Crawler.limit(raw.fragments, 1, 8) : 5
    };
  },
  layout(width, height, options) {
    const pad = Math.max(10, Math.min(width * 0.046, 92));
    const gap = Math.max(14, Math.min(width * 0.036, 74));
    const columns = width >= 1450 ? 3 : width >= 760 ? 2 : 1;
    const factor = options.density === 'high' ? 0.88 : options.density === 'low' ? 1.14 : 1;
    const font = Math.max(5.5, Math.min(13.5, height * 0.018)) * factor;
    return { pad, gap, columns, font, step: font * 1.74, top: Math.max(9, height * 0.047),
      column: (width - 2 * pad - (columns - 1) * gap) / columns };
  },
  scrollPacer(seed, pace = 1) {
    const random = Crawler.random(seed);
    const clamp = Crawler.limit, mix = Crawler.mix, ease = Crawler.ease;
    const dwellTop = 3.5 + random() * 3.5;
    const dwellBottom = 12 + random() * 9;
    let mode = 'top', y = 0, from = 0, to = 0, start = 0, duration = 0.5, until = 0, time = 0;
    const step = {
      done: false,
      update(dt, maxScroll, viewport) {
        maxScrollCache = maxScroll; viewportCache = viewport;
        time += dt;
        if (maxScroll <= 1) { this.done = false; return y; }
        if (mode === 'top') {
          if (time >= dwellTop) begin();
        } else if (mode === 'gesture') {
          const t = clamp((time - start) / duration, 0, 1);
          y = clamp(mix(from, to, ease(t)), 0, maxScroll);
          if (t >= 1) { mode = 'pause'; until = time + rest(); }
        } else if (mode === 'pause') {
          if (time >= until) begin();
        } else if (mode === 'bottom') {
          this.done = time >= until;
        }
        return y;
      }
    };
    function rest() {
      return random() < 0.3 ? 2.2 + random() * 4.6 : 0.35 + random() * 1.15;
    }
    function begin() {
      const remaining = maxScrollCache - y;
      if (remaining < viewportCache * 0.035) {
        mode = 'bottom';
        until = time + dwellBottom;
        return;
      }
      let distance;
      if (y > viewportCache * 0.8 && random() < 0.07) {
        distance = -viewportCache * (0.05 + random() * 0.06);
      } else {
        distance = viewportCache * (0.11 + random() * 0.26) * pace;
      }
      from = y;
      to = clamp(y + distance, 0, maxScrollCache);
      duration = (0.42 + Math.abs(to - from) / viewportCache * 0.85) / pace;
      start = time;
      mode = 'gesture';
    }
    let maxScrollCache = 0, viewportCache = 900;
    return step;
  }
};
