'use strict';

(() => {
  const params = new URLSearchParams(location.search);
  const debug = params.get('debug') === '1' && !window.crawlerNative;
  const testMode = params.get('test') === '1';
  const surface = document.querySelector('main');
  const canvas = document.querySelector('canvas');
  const ctx = canvas.getContext('2d', { alpha: true });
  const fragmentLayer = document.querySelector('#fragments');
  const info = document.querySelector('#debug');
  const native = Boolean(window.crawlerNative);
  const elements = new Map(), effects = new Map(), styled = new Set(), articles = new Map();
  let scene, frame = null, previous, next, ratio, dirty, geometryDirty, version, sample, frameCount, frameMS;
  let wikiTargets = [], activePage = null, pageSection = null, pageStarted = 0, pageDuration = 90;
  let scrollPacer = null, lastScrollStep = 0;
  let wanted = false;
  let observer;

  function resize() {
    const w = innerWidth, h = innerHeight;
    ratio = Math.min(devicePixelRatio || 1, 2, Math.sqrt(8000000 / Math.max(1, w*h)));
    canvas.width = Math.max(1, Math.round(w * ratio));
    canvas.height = Math.max(1, Math.round(h * ratio));
    const font = Crawler.layout(w, h, scene.options).font;
    surface.style.fontSize = fragmentLayer.style.fontSize = Math.max(8, font) + 'px';
    ctx.font = font + 'px Menlo, ui-monospace, monospace';
    scene.resize(w, h, ctx.measureText('M').width, font);
    articles.clear(); effects.clear(); styled.clear();
    fragmentLayer.replaceChildren();
    if (scene.wikiMode && activePage) bindWikiTargets();
    else { surface.replaceChildren(); elements.clear(); wikiTargets = []; }
    version = -1;
    geometryDirty = dirty = true;
  }

  function renderDocument() {
    if (scene.wikiMode) { version = scene.version; return; }
    if (scene.version === version) return;
    version = scene.version;
    for (const section of scene.sections) {
      const previous = articles.get(section);
      if (previous?.revision === section.revision) continue;
      const article = document.createElement('article');
      for (const tokens of section.rows) {
        if (!tokens.length) continue;
        const first = tokens[0];
        const line = document.createElement(first.kind === 'heading' ? 'h2' : 'p');
        line.className = 'line';
        line.style.left = first.left + 'px';
        line.style.top = first.top + 'px';
        for (const target of tokens) {
          const kind = target.kind;
          const element = document.createElement(kind === 'cite' ? 'cite' : kind === 'link' ? 'a' :
            ['code','command'].includes(kind) ? 'code' : 'span');
          element.dataset.kind = kind;
          element.textContent = target.text;
          if (kind === 'link' && target.text.startsWith('https://')) element.href = target.text;
          if (target.hold) {
            element.dataset.crawlTarget = target.id;
            elements.set(target.id, element);
          }
          line.append(element);
        }
        article.append(line);
      }
      article.revision = section.revision;
      if (previous) {
        for (const e of previous.querySelectorAll('[data-crawl-target]')) elements.delete(Number(e.dataset.crawlTarget));
        article.className = 'renew';
        previous.replaceWith(article);
      } else surface.append(article);
      articles.set(section, article);
    }
    dirty = true;
  }

  function bindWikiTargets() {
    scene.wikiMode = true;
    scene.nextRevision = Infinity;
    scene.targets = wikiTargets;
    scene.indexTargets(new Map());
    geometryDirty = dirty = true;
  }

  function makeWikiTargets(article) {
    const skip = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'SVG', 'MATH', 'SUP']);
    const walker = document.createTreeWalker(article, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!node.nodeValue?.trim()) return NodeFilter.FILTER_REJECT;
        for (let parent = node.parentElement; parent && parent !== article; parent = parent.parentElement) {
          if (skip.has(parent.tagName) || parent.classList.contains('mw-editsection') ||
              parent.classList.contains('reference')) return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    wikiTargets = [];
    elements.clear();
    pageSection = { id: article.dataset.pageId, page: article.dataset.pageTitle };
    for (const node of nodes) {
      const value = node.nodeValue;
      const words = value.trim().split(/\s+/);
      if (!words.length) continue;
      const tone = (() => {
        const owner = node.parentElement?.closest('a, code, tt, cite, h1, h2, h3, h4, b, strong, th');
        if (!owner) return null;
        const rgb = getComputedStyle(owner).color.match(/\d+/g);
        return rgb ? '#' + rgb.slice(0, 3).map(v => Number(v).toString(16).padStart(2, '0')).join('') : null;
      })();
      const leading = value.match(/^\s*/)?.[0] || '';
      const trailing = value.match(/\s*$/)?.[0] || '';
      const fragment = document.createDocumentFragment();
      if (leading) fragment.append(document.createTextNode(leading));
      for (let i = 0; i < words.length;) {
        let text = words[i++];
        while (i < words.length && (text.length + 1 + words[i].length) <= 38) text += ' ' + words[i++];
        const id = ++scene.serial;
        const target = { id, text, left: 0, top: 0, w: 0, h: 0, x: 0, y: 0, until: 0,
          hold: true, section: pageSection, hidden: true, color: tone };
        const span = document.createElement('span');
        span.className = 'wiki-crawl-target';
        span.dataset.crawlTarget = String(id);
        span.dataset.kind = 'text';
        span.textContent = text;
        span.crawlerTarget = target;
        fragment.append(span);
        elements.set(id, span);
        wikiTargets.push(target);
        if (i < words.length) fragment.append(document.createTextNode(' '));
      }
      if (trailing) fragment.append(document.createTextNode(trailing));
      node.replaceWith(fragment);
    }
    bindWikiTargets();
  }

  function loadWikiPage() {
    const pages = Crawler.wikipediaPages.filter(page => scene.options.content === 'technical' ||
      Crawler.wikipediaArticles.find(article => article[1] === page.title)?.[0] === scene.options.content);
    if (!pages?.length) throw Error('Bundled Wikipedia page pack missing');
    const previousPage = activePage;
    let index = Math.floor(scene.random() * pages.length);
    if (pages.length > 1 && activePage) while (pages[index].title === activePage.title) index = (index + 1) % pages.length;
    activePage = pages[index];
    if (previousPage) scene.revisions++;
    const article = document.createElement('article');
    article.className = 'wiki-page page-arrive';
    article.dataset.pageId = activePage.title;
    article.dataset.pageTitle = activePage.title;
    const title = document.createElement('h1');
    title.className = 'wiki-title';
    title.textContent = activePage.title;
    article.append(title);
    const body = document.createElement('div');
    body.className = 'wiki-content';
    body.innerHTML = activePage.html;
    article.append(body);
    surface.replaceChildren(article);
    surface.classList.add('wiki-mode');
    surface.scrollTop = 0;
    makeWikiTargets(article);
    pageStarted = scene.time;
    pageDuration = testMode ? 8 + scene.random() * 2 : 96 + scene.random() * 72;
    for (const image of article.querySelectorAll('img')) {
      if (!image.complete) image.addEventListener('load', () => { geometryDirty = dirty = true; }, { once: true });
    }
    scene.fragments.length = 0;
    scene.threads.length = 0;
    scrollPacer = Crawler.scrollPacer(Math.floor(scene.random() * 4294967296), scene.options.scroll);
    lastScrollStep = scene.time;
  }

  function advanceWikiPage() {
    if (scene.time - pageStarted >= pageDuration || scrollPacer?.done) { loadWikiPage(); return; }
    const travel = Math.max(0, surface.scrollHeight - innerHeight);
    if (!travel) return;
    const dt = Math.min(0.075, Math.max(0, scene.time - lastScrollStep));
    lastScrollStep = scene.time;
    const position = scrollPacer.update(dt, travel, innerHeight);
    if (Math.abs(surface.scrollTop - position) >= 2) {
      surface.scrollTop = position;
      dirty = true;
    }
  }

  function measureTargets() {
    if (geometryDirty) {
      for (const [id, element] of elements) {
        const target = element.crawlerTarget;
        if (!target || !element.isConnected) continue;
        const rect = element.getBoundingClientRect();
        target.pageLeft = rect.left + surface.scrollLeft;
        target.pageTop = rect.top + surface.scrollTop;
        target.w = rect.width;
        target.h = rect.height;
      }
      geometryDirty = false;
    }
    const live = new Map();
    for (const target of wikiTargets) {
      const left = target.pageLeft - surface.scrollLeft;
      const top = target.pageTop - surface.scrollTop;
      if (target.w > 1 && target.h > 1 && left + target.w > 0 && left < innerWidth &&
          top + target.h > 0 && top < innerHeight) {
        live.set(target.id, { left, top, width: target.w, height: target.h });
      }
    }
    scene.indexTargets(live);
    dirty = false;
  }

  function paintPaths() {
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, scene.width, scene.height);
    ctx.lineJoin = ctx.lineCap = 'round';
    for (const [color, width, alpha, points, closed, fill] of Crawler.vectors(scene)) {
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.moveTo(points[0], points[1]);
      for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i+1]);
      if (closed) ctx.closePath();
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function paintEffects() {
    const [marks, fragments] = Crawler.effects(scene);
    const active = new Set();
    for (const [id,,,,,ink,torn,strength] of marks) {
      const e = elements.get(id);
      if (!e) continue;
      active.add(e);
      e.classList.toggle('grip', !torn);
      e.classList.toggle('torn', torn);
      e.style.setProperty('--ink', typeof ink === 'string' ? ink : Crawler.palette[ink]);
      if (torn) e.style.setProperty('--strength', strength);
    }
    for (const e of styled) if (!active.has(e)) {
      e.classList.remove('grip', 'torn');
      e.style.removeProperty('--ink');
      e.style.removeProperty('--strength');
    }
    styled.clear();
    for (const e of active) styled.add(e);
    const visible = new Set();
    for (const [id, text, x, y, scale, angle, alpha, ink, glitch] of fragments) {
      visible.add(id);
      if (!effects.has(id)) {
        const element = document.createElement('span');
        element.className = 'fragment';
        element.textContent = text;
        element.style.setProperty('--ink', typeof ink === 'string' ? ink : Crawler.palette[ink]);
        fragmentLayer.append(element);
        effects.set(id, element);
      }
      const e = effects.get(id);
      e.style.transform = 'translate(' + x + 'px,' + y + 'px) rotate(' + angle + 'rad) scale(' + scale + ')';
      e.style.opacity = alpha;
      e.style.clipPath = glitch ? 'inset(' + glitch * 10 + '% 0 0)' : '';
    }
    for (const [id, e] of effects) if (!visible.has(id)) {
      e.remove();
      effects.delete(id);
    }
  }

  function tick(now) {
    frame = null;
    if (!wanted || document.hidden) return;
    frame = requestAnimationFrame(tick);
    const interval = 1000 / scene.options.fps;
    if (next !== undefined && now + 0.8 < next) return;
    const elapsed = previous === undefined ? interval : now - previous;
    previous = now;
    next = next === undefined || now - next > interval * 1.5 ? now + interval : next + interval;
    const started = debug ? performance.now() : 0;
    renderDocument();
    if (dirty) measureTargets();
    scene.advance(Math.min(0.075, elapsed / 1000));
    if (scene.wikiMode) advanceWikiPage();
    if (dirty) measureTargets();
    if (scene.version !== version) { renderDocument(); measureTargets(); }
    paintEffects();
    paintPaths();
    if (debug) {
      ctx.fillStyle = '#51cad46b';
      for (const t of scene.targets) if (scene.valid(t)) ctx.fillRect(t.x - 1, t.y - 1, 2, 2);
      frameCount++;
      frameMS += performance.now() - started;
      if (now - sample >= 500) {
        info.textContent = Math.round(frameCount * 1000 / (now - sample)) + ' FPS | ' +
          (frameMS / frameCount).toFixed(2) + ' ms JS | ' + document.querySelectorAll('*').length + ' nodes\n' +
          'Wikipedia: ' + (activePage?.title || 'loading') + '\n' +
          scene.spiders.map(s => s.state + (s.target ? ' (' + Math.round(s.target.x) + ', ' +
            Math.round(s.target.y) + ')' : '')).join(' / ') + '\n' +
          scene.threads.length + ' silk | ' + scene.fragments.length + ' fragments | ' +
          scene.tears + ' extracted | ' + scene.revisions + ' revisions';
        sample = now; frameCount = frameMS = 0;
      }
    }
  }

  function suspend() {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    previous = next = undefined;
    sample = performance.now();
    frameCount = frameMS = 0;
  }
  function visibility() {
    suspend();
    if (wanted && !document.hidden) frame = requestAnimationFrame(tick);
  }
  const invalidate = () => { dirty = true; };

  function stop() {
    if (!wanted) return;
    wanted = false;
    suspend();
    removeEventListener('resize', resize);
    removeEventListener('scroll', invalidate);
    document.removeEventListener('visibilitychange', visibility);
    observer.disconnect();
    surface.replaceChildren(); fragmentLayer.replaceChildren();
    articles.clear(); elements.clear(); effects.clear(); styled.clear();
    wikiTargets = []; activePage = null; pageSection = null;
    canvas.width = canvas.height = 1;
  }

  function start(options, seed = Math.floor(Math.random() * 4294967296)) {
    if (wanted) return;
    wanted = true;
    scene = new Crawler.Scene(seed, options, window.crawlerDisplay || null);
    scene.wikiMode = true;
    scene.nextRevision = Infinity;
    document.documentElement.classList.toggle('graphite', scene.options.theme === 'graphite');
    info.hidden = !debug;
    resize();
    loadWikiPage();
    addEventListener('resize', resize);
    addEventListener('scroll', invalidate, { passive: true });
    document.addEventListener('visibilitychange', visibility);
    observer = new MutationObserver(invalidate);
    observer.observe(surface, { childList: true, subtree: true, characterData: true });
    visibility();
  }

  window.crawlerPreview = { start, stop };
  if (!native) {
    const opts = Object.fromEntries(params);
    for (const key of ['count','fps','size','speed','fragments','scroll']) if (key in opts) opts[key] = Number(opts[key]);
    if ('silk' in opts) opts.silk = opts.silk !== '0';
    start(opts, params.has('seed') ? Number(params.get('seed')) : undefined);
  }
})();
