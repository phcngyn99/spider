'use strict';

(() => {
  if (window.crawlerOverlayLoaded) return;
  window.crawlerOverlayLoaded = true;

  const options = window.crawlerOptions || {};
  const seed = window.crawlerSeed || 1;
  const scene = new Crawler.Scene(seed, options);
  scene.wikiMode = true;
  scene.continuousCrawl = true;
  scene.nextRevision = Infinity;

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { alpha: true });
  const host = document.documentElement;
  Object.assign(canvas.style, {
    position: 'fixed', left: '0px', top: '0px', width: '100vw', height: '100vh',
    zIndex: '2147483647', pointerEvents: 'none'
  });
  host.append(canvas);

  const skipTags = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'SVG', 'MATH', 'SUP', 'TEMPLATE', 'TEXTAREA']);
  const skipClasses = ['mw-editsection', 'reference', 'mw-editpage', 'vector-dropdown',
    'vector-menu', 'vector-user-links', 'vector-page-tools', 'noprint', 'mw-jump-link'];
  const toneTags = 'a, code, tt, cite, h1, h2, h3, h4, b, strong, th';

  const targets = [];
  const byID = new Map();
  let width = 0, height = 0, ratio = 1, glyph = 8, fontPx = 14, dirty = true;
  let maxTargetHeight = 0, lastPublishedScroll = NaN;
  let version = -1, fragmentLayer = new Map(), nextID = 1;
  let scrollPacer = null, lastScroll = 0, pacerY = -1;
  let crawlMinX = Infinity, crawlMaxX = -Infinity;
  let nextWalkingGrab = 0;
  const layStats = { attempts: 0, ok: 0 };
  let geometryPasses = 0;

  function hexFrom(rgb) {
    const m = String(rgb).match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
    if (!m) return null;
    return '#' + m.slice(1).map(v => Number(v).toString(16).padStart(2, '0')).join('');
  }

  function skipNode(node) {
    for (let parent = node.parentElement; parent; parent = parent.parentElement) {
      const tag = parent.tagName;
      if (skipTags.has(tag)) return true;
      const cls = parent.classList;
      if (cls) for (const name of skipClasses) if (cls.contains(name)) return true;
      if (parent.id === 'footer' || parent.id === 'mw-navigation') return true;
    }
    return false;
  }

  function buildTargets() {
    targets.length = 0;
    byID.clear();
    wordCache.clear();
    const root = document.getElementById('mw-content-text') || document.body;
    if (!root) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        return skipNode(node) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
      }
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const node of nodes) {
      const value = node.nodeValue;
      const words = value.trim().split(/\s+/);
      if (!words.length) continue;
      const toneOwner = node.parentElement && node.parentElement.closest(toneTags);
      const color = toneOwner ? hexFrom(getComputedStyle(toneOwner).color) : null;
      const leading = value.match(/^\s*/)[0].length;
      const trailing = value.length - (value.match(/\s*$/)[0].length);
      let cursor = leading;
      for (let i = 0; i < words.length;) {
        let text = words[i++];
        while (i < words.length && (text.length + 1 + words[i].length) <= 38) text += ' ' + words[i++];
        const start = value.indexOf(text, cursor);
        const end = start + text.length;
        cursor = end;
        if (start < 0) continue;
        const range = document.createRange();
        range.setStart(node, start);
        range.setEnd(node, end);
        const id = nextID++;
        targets.push({ id, text, node, start, pageLeft: 0, pageTop: 0, w: 0, h: 0, color, range, until: 0 });
        byID.set(id, targets[targets.length - 1]);
      }
    }
    for (const image of root.querySelectorAll('img')) {
      if (!image.complete || !image.naturalWidth) continue;
      const id = nextID++;
      const color = sampleImage(image);
      targets.push({ id, text: '', pageLeft: 0, pageTop: 0, w: 0, h: 0, color, image, until: 0 });
      byID.set(id, targets[targets.length - 1]);
    }
    dirty = true;
  }

  function sampleImage(image) {
    try {
      const side = 12;
      const probe = document.createElement('canvas');
      probe.width = probe.height = side;
      const pctx = probe.getContext('2d', { willReadFrequently: true });
      pctx.drawImage(image, 0, 0, side, side);
      const data = pctx.getImageData(0, 0, side, side).data;
      let r = 0, g = 0, b = 0, weight = 0;
      for (let i = 0; i < data.length; i += 4) {
        const R = data[i] / 255, G = data[i + 1] / 255, B = data[i + 2] / 255;
        const peak = Math.max(R, G, B), low = Math.min(R, G, B);
        const sat = peak <= 0 ? 0 : (peak - low) / peak;
        const contribution = sat * sat;
        if (contribution > 0.02) { r += R * contribution; g += G * contribution; b += B * contribution; weight += contribution; }
      }
      if (weight < 0.9) return null;
      const lighten = v => v + (1 - v) * 0.4;
      const channel = v => Math.round(lighten(v) * 255).toString(16).padStart(2, '0');
      return '#' + channel(r / weight) + channel(g / weight) + channel(b / weight);
    } catch (error) {
      return null;
    }
  }

  function measureTargets() {
    geometryPasses++;
    maxTargetHeight = 0;
    for (const target of targets) {
      if (target.image) {
        const rect = target.image.getBoundingClientRect();
        target.pageLeft = rect.left + scrollX;
        target.pageTop = rect.top + scrollY;
        target.w = rect.width;
        target.h = rect.height;
      } else {
        const rects = target.range.getClientRects();
        if (!rects.length) { target.w = target.h = 0; continue; }
        let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
        for (const rect of rects) {
          left = Math.min(left, rect.left); top = Math.min(top, rect.top);
          right = Math.max(right, rect.right); bottom = Math.max(bottom, rect.bottom);
        }
        target.pageLeft = left + scrollX;
        target.pageTop = top + scrollY;
        target.w = right - left;
        target.h = bottom - top;
      }
      maxTargetHeight = Math.max(maxTargetHeight, target.h);
    }
    targets.sort((a, b) => a.pageTop - b.pageTop);
    dirty = false;
  }

  function publishLive() {
    const live = new Map();
    const top = scrollY, bottom = top + height;
    let lo = 0, hi = targets.length;
    const firstTop = top - maxTargetHeight;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (targets[mid].pageTop < firstTop) lo = mid + 1;
      else hi = mid;
    }
    for (let i = lo; i < targets.length && targets[i].pageTop < bottom; i++) {
      const target = targets[i];
      if (!target.w || !target.h) continue;
      const left = target.pageLeft - scrollX;
      const screenTop = target.pageTop - top;
      if (left + target.w > 0 && left < width && screenTop + target.h > 0 && screenTop < height) {
        live.set(target.id, { left, top: screenTop, width: target.w, height: target.h });
      }
    }
    scene.indexTargets(live);
    const spider = scene.spiders[0];
    const target = spider && spider.target;
    if (target && target.text && target.range && !target.hidden) {
      if (!scene.wordFor(target)) selectWord(target);
      const word = scene.wordFor(target);
      if (word) scene.reanchorWordTarget(target, word);
    }
    lastPublishedScroll = top;
  }

  function resize() {
    width = innerWidth; height = innerHeight;
    ratio = Math.min(devicePixelRatio || 1, 2, Math.sqrt(8000000 / Math.max(1, width * height)));
    canvas.width = Math.max(1, Math.round(width * ratio));
    canvas.height = Math.max(1, Math.round(height * ratio));
    const layout = Crawler.layout(width, height, scene.options);
    fontPx = Math.max(10, layout.font);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const probe = document.createElement('canvas').getContext('2d');
    probe.font = fontPx + 'px sans-serif';
    glyph = Math.max(4, probe.measureText('M').width * 0.62);
    scene.resize(width, height, glyph, fontPx);
    scene.wikiMode = true;
    scene.nextRevision = Infinity;
    scene.targets = targets;
    scene.indexTargets(new Map());
    dirty = true;
  }

  function advance(now, elapsed) {
    scene.noteScroll(scrollY - lastScroll);
    lastScroll = scrollY;
    scene.advance(Math.min(0.075, elapsed / 1000));
    const spider = scene.spiders[0];
    if (spider) {
      crawlMinX = Math.min(crawlMinX, spider.x);
      crawlMaxX = Math.max(crawlMaxX, spider.x);
    }
    resolveWordSelections();
    grabPassingWord(spider);
    const travel = Math.max(0, document.documentElement.scrollHeight - innerHeight);
    if (!travel || scene.scrollHoldActive()) return;
    if (!scrollPacer) {
      scrollPacer = Crawler.scrollPacer((seed * 2654435761) >>> 0, scene.options.scroll * (window.crawlerTestPace || 1));
      lastScroll = scrollY;
    }
    const next = scrollPacer.update(Math.min(0.075, elapsed / 1000), travel, innerHeight);
    pacerY = next;
    if (Math.abs(scrollY - next) >= 1) {
      scrollTo({ left: 0, top: next, behavior: 'instant' });
    }
    if (scrollPacer.done) {
      if (window.webkit?.messageHandlers?.crawler) {
        window.webkit.messageHandlers.crawler.postMessage({ event: 'pageDone' });
      }
      scrollPacer = null;
      resetPage();
    }
  }

  function resetPage() {
    scene.resetExternalPage();
    wordCache.clear();
    fragmentLayer.forEach(e => e.remove());
    fragmentLayer.clear();
  }

  const wordCache = new Map();

  function resolveWordRect(target, token) {
    if (!target || !target.node || !target.text || !target.range) return null;
    const raw = target.node.nodeValue || '';
    const lo = raw.toLowerCase();
    let start = -1, end = -1, pickedText = null;
    if (token) {
      const needle = scene.normalizeToken(token);
      if (!needle) return null;
      let at = target.start;
      for (;;) {
        at = lo.indexOf(needle, at);
        if (at < 0 || at > target.range.endOffset) return null;
        const before = at > 0 ? lo[at - 1] : ' ';
        const after = lo[at + needle.length] || ' ';
        if (!/[\p{L}\p{N}]/u.test(before) && !/[\p{L}\p{N}]/u.test(after)) { start = at; end = at + needle.length; break; }
        at += 1;
      }
    } else {
      const words = [];
      let cursor = target.start;
      for (const match of target.text.matchAll(/\S+/g)) {
        const index = lo.indexOf(match[0].toLowerCase(), cursor);
        if (index < 0 || index > target.range.endOffset) return null;
        cursor = index + match[0].length;
        words.push({ text: match[0], index });
      }
      if (!words.length) return null;
      const pick = words[(((target.id * 2654435761) >>> 3) % words.length + words.length) % words.length];
      start = pick.index;
      end = start + pick.text.length;
      pickedText = pick.text;
    }
    if (start < 0) return null;
    const range = document.createRange();
    try {
      range.setStart(target.node, start);
      range.setEnd(target.node, end);
    } catch (error) { return null; }
    const rects = range.getClientRects();
    if (rects.length !== 1) return null;
    const rect = rects[0];
    if (rect.width < 1 || rect.height < 3) return null;
    if (rect.bottom < 0 || rect.top > height) return null;
    const wordText = token ? null : pickedText;
    return { text: token || wordText,
      dx: (rect.left + scrollX) - target.pageLeft,
      dy: (rect.top + scrollY) - target.pageTop,
      w: rect.width, h: rect.height, key: `${start}:${end}` };
  }

  function resolveWordOptions(target) {
    if (!target || !target.node || !target.text || !target.range) return [];
    const raw = target.node.nodeValue || '';
    const lower = raw.toLowerCase();
    const options = [];
    let cursor = target.start;
    for (const match of target.text.matchAll(/\S+/g)) {
      const token = match[0];
      const index = lower.indexOf(token.toLowerCase(), cursor);
      if (index < 0 || index + token.length > target.range.endOffset) continue;
      cursor = index + token.length;
      const range = document.createRange();
      try {
        range.setStart(target.node, index);
        range.setEnd(target.node, index + token.length);
      } catch (error) { continue; }
      const rects = range.getClientRects();
      if (rects.length !== 1) continue;
      const rect = rects[0];
      if (rect.width < 1 || rect.height < 3 || rect.bottom < 0 || rect.top > height) continue;
      options.push({ text: token, dx: rect.left + scrollX - target.pageLeft,
        dy: rect.top + scrollY - target.pageTop, w: rect.width, h: rect.height,
        key: `${index}:${index + token.length}` });
    }
    return options;
  }

  function resolveWordSelections() {
    const spider = scene.spiders[0];
    const target = spider && spider.target;
    if (!target || !target.text || !target.range || target.node === undefined ||
        (spider.state !== 'ATTACH' && spider.state !== 'INSPECT')) return;
    if (selectWord(target)) scene.reanchorWordTarget(target, scene.wordFor(target));
  }

  function selectWord(target) {
    const active = scene.wordFor(target);
    if (active && !target.extractedWords?.has(active.key)) return true;
    let entries = wordCache.get(target.id);
    if (!entries) {
      entries = resolveWordOptions(target);
      wordCache.set(target.id, entries);
    }
    if (!target.extractedWords) target.extractedWords = new Set();
    const available = entries.filter(entry => !target.extractedWords.has(entry.key));
    target.wordCount = entries.length;
    target.remainingWords = available.length;
    if (!available.length) return false;
    const short = available.filter(entry => [...scene.normalizeToken(entry.text)].length <= 4);
    const pool = short.length && target.extractedWords.size % 3 !== 2 ? short : available;
    const seed = Math.imul((target.id | 0) + 1, 2654435761) >>> 0;
    const index = (seed + target.extractedWords.size * 2246822519) % pool.length;
    const entry = pool[index];
    return scene.setWordSelection({ targetId: target.id, text: entry.text,
      dx: entry.dx, dy: entry.dy, w: entry.w, h: entry.h, key: entry.key });
  }

  function grabPassingWord(spider) {
    if (!spider || spider.state !== 'WALK' || scene.time < nextWalkingGrab ||
        scene.fragments.length >= scene.options.fragments) return;
    for (const leg of spider.legs) {
      const target = leg.target;
      if (leg.progress < 1 || leg.socket > 1 || !target?.text || !target.range ||
          target === spider.target ||
          !scene.valid(target) || !selectWord(target)) continue;
      scene.reanchorWordTarget(target, scene.wordFor(target));
      scene.tear(spider, target);
      nextWalkingGrab = scene.time + 0.45 + scene.random() * 0.25;
      return;
    }
  }

  function refineReactions() {
    for (const reaction of scene.reactions) {
      if (reaction.refined) continue;
      const target = reaction.target;
      if (!target || !target.node) { reaction.refined = true; continue; }
      const entry = resolveWordRect(target, reaction.token) || resolveWordRect(target, null);
      reaction.refined = true;
      if (entry) scene.refineReaction(reaction.id, entry);
    }
  }

  function roundedRect(left, top, w, h, r) {
    ctx.beginPath();
    if (ctx.roundRect) { ctx.roundRect(left, top, w, h, r); return; }
    ctx.moveTo(left + r, top);
    ctx.arcTo(left + w, top, left + w, top + h, r);
    ctx.arcTo(left + w, top + h, left, top + h, r);
    ctx.arcTo(left, top + h, left, top, r);
    ctx.arcTo(left, top, left + w, top, r);
    ctx.closePath();
  }

  function paintMarks(marks) {
    for (const [id, markLeft, markTop, markWidth, markHeight, ink, torn, strength, imageTouch, imageAge] of marks) {
      const target = byID.get(id);
      if (!target) continue;
      const left = Number.isFinite(markLeft) ? markLeft : target.pageLeft - scrollX;
      const top = Number.isFinite(markTop) ? markTop : target.pageTop - scrollY;
      const markW = Number.isFinite(markWidth) ? markWidth : target.w;
      const markH = Number.isFinite(markHeight) ? markHeight : target.h;
      if (top + markH < 0 || top > height) continue;
      const color = typeof ink === 'string' ? ink : Crawler.palette[ink];
      if (imageTouch) {
        const alpha = Crawler.limit(strength ?? 1, 0, 1);
        const scan = top + markH * Crawler.limit(imageAge < 0.72 ? imageAge / 0.72
          : 1 - (imageAge - 0.72) / 0.28, 0.04, 0.96);
        ctx.save();
        roundedRect(left, top, markW, markH, 4);
        ctx.clip();
        ctx.globalAlpha = 0.18 * alpha;
        ctx.fillStyle = color;
        ctx.fillRect(left, top, markW, markH);
        ctx.globalAlpha = 0.7 * alpha;
        ctx.fillStyle = '#e7fbff';
        ctx.fillRect(left, scan - 1, markW, Math.max(2, markH * 0.012));
        ctx.globalAlpha = 0.38 * alpha;
        ctx.fillStyle = color;
        ctx.fillRect(left, scan + 2, markW, Math.max(2, markH * 0.018));
        ctx.restore();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = '#080a0c';
        ctx.lineWidth = 4;
        roundedRect(left, top, markW, markH, 4);
        ctx.stroke();
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.2;
        roundedRect(left + 1, top + 1, markW - 2, markH - 2, 3);
        ctx.stroke();
        ctx.globalAlpha = 1;
        continue;
      }
      if (torn) {
        const progress = 1 - Math.min(1, strength / 0.77);
        const kept = Math.max(markW * Math.max(0.08, 1 - progress * 0.92), 6);
        ctx.fillStyle = 'rgba(8,10,12,0.85)';
        roundedRect(left - 1, top - 1, markW + 2, markH + 2, 3);
        ctx.fill();
        ctx.globalAlpha = Math.min(0.46, strength);
        ctx.fillStyle = color;
        roundedRect(left, top, kept, markH, 3);
        ctx.fill();
        ctx.globalAlpha = Math.min(0.9, strength * 2);
        ctx.strokeStyle = color;
        ctx.lineWidth = 1;
        roundedRect(left + 0.5, top + 0.5, kept, markH, 3);
        ctx.stroke();
        ctx.globalAlpha = 1;
      } else {
        ctx.globalAlpha = 0.3;
        ctx.fillStyle = color;
        roundedRect(left - 3, top - 3, markW + 6, markH + 6, 4);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.5;
        roundedRect(left - 1.5, top - 1.5, markW + 3, markH + 3, 4);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }
  }

  function paintFragments(fragments) {
    for (const [id, text, x, y, scale, angle, alpha, ink, glitch, font] of fragments) {
      const color = typeof ink === 'string' ? ink : Crawler.palette[ink];
      const size = font > 4 ? font : fontPx;
      ctx.font = size + 'px sans-serif';
      const metrics = ctx.measureText(text);
      const rectW = metrics.width + 4, rectH = size * 1.4;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.scale(scale, scale);
      ctx.globalAlpha = alpha;
      if (glitch > 0) { ctx.beginPath(); ctx.rect(0, -rectH * 0.3, rectW, rectH * 0.7); ctx.clip(); }
      ctx.fillStyle = 'rgba(8,10,12,0.92)';
      ctx.fillRect(0, -rectH + 2, rectW, rectH);
      ctx.globalAlpha = alpha * 0.36;
      ctx.fillStyle = color;
      ctx.fillRect(0, -rectH + 2, rectW, rectH);
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.8;
      ctx.strokeRect(0, -rectH + 2, rectW, rectH);
      ctx.shadowColor = color;
      ctx.shadowBlur = 10;
      ctx.fillStyle = color;
      ctx.fillText(text, 2, -4);
      ctx.shadowBlur = 0;
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  function paint() {
    ctx.clearRect(0, 0, width, height);
    const [marks, fragments] = Crawler.effects(scene);
    paintMarks(marks);
    paintFragments(fragments);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.lineJoin = ctx.lineCap = 'round';
    for (const [color, lineWidth, alpha, points, closed, fill] of Crawler.vectors(scene)) {
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.moveTo(points[0], points[1]);
      for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
      if (closed) ctx.closePath();
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function stats() {
    return {
      targets: targets.length,
      spiders: scene.spiders.length,
      eggs: scene.eggs.length,
      visited: scene.spiders[0] && scene.spiders[0].visited ? scene.spiders[0].visited.size : 0,
      wordsEaten: scene.spiders[0] ? scene.spiders[0].wordsEaten || 0 : 0,
      wordsToEgg: scene.eggThreshold,
      growth: scene.spiders[0] ? Number(scene.spiders[0].growth.toFixed(3)) : 0,
      layIntent: scene.spiders[0] && scene.spiders[0].layIntent ? 1 : 0,
      cap: scene.populationCap(),
      layAttempts: layStats.attempts,
      layOk: layStats.ok,
      threads: scene.threads.length,
      grips: scene.grips.length,
      reactions: scene.reactions.length,
      samples: scene.samples || 0,
      sampleInk: (() => { const t = scene.threads.find(x => x.sample); return t && typeof t.ink === 'string' ? parseInt(t.ink.slice(1), 16) : 0; })(),
      reactionInk: (() => { const r = scene.reactions[scene.reactions.length - 1]; return r ? parseInt(r.ink.slice(1), 16) : 0; })(),
      fragments: scene.fragments.length,
      tears: scene.tears,
      scrollY: Math.round(scrollY),
      pacerY: scrollPacer ? Math.round(pacerY) : -1,
      engineTime: Math.round(scene.time * 1000),
      pageHeight: Math.round(document.documentElement.scrollHeight),
      viewHeight: Math.round(innerHeight),
      width: Math.round(width),
      geometryPasses,
      crawlSpanX: Number.isFinite(crawlMaxX - crawlMinX) ? Math.round(crawlMaxX - crawlMinX) : 0
    };
  }

  window.crawlerProbe = { stats, scene, rebuild: () => { buildTargets(); measureTargets(); publishLive(); } };

  function tick(now) {
    requestAnimationFrame(tick);
    frame(now);
  }

  function frame(now) {
    const interval = 1000 / Math.max(1, scene.options.fps);
    if (frame.next !== undefined && now + 0.8 < frame.next) return;
    const elapsed = frame.previous === undefined ? interval : now - frame.previous;
    frame.previous = now;
    frame.next = frame.next === undefined || now - frame.next > interval * 1.5 ? now + interval : frame.next + interval;
    try {
      if (dirty) { measureTargets(); publishLive(); }
      else if (Math.abs(scrollY - lastPublishedScroll) >= 4) publishLive();
      advance(now, elapsed);
      if (Math.abs(scrollY - lastPublishedScroll) >= 4) publishLive();
      refineReactions();
      paint();
    } catch (error) {
      if (!frame.reported) {
        frame.reported = true;
        if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.crawler) {
          window.webkit.messageHandlers.crawler.postMessage({ event: 'error', message: String(error && error.message || error) });
        }
      }
    }
  }

  function start() {
    const root = document.documentElement;
    root.className = root.className.replace(/skin-theme-clientpref-(day|os|light)\b/g, 'skin-theme-clientpref-night');
    if (!/skin-theme-clientpref-night/.test(root.className)) root.classList.add('skin-theme-clientpref-night');
    root.classList.add('crawler-active');
    if (window.crawlerWordFast) {
      const originalSelectWord = scene.select.bind(scene);
      const specialList = [];
      for (const entry of Crawler.specialWords) for (const word of entry.words) specialList.push(word);
      scene.select = (spider) => {
        if (Math.random() < 0.6) {
          const matches = scene.targets.filter(t => {
            if (!t.text || t.hidden || !scene.valid(t)) return false;
            for (const token of t.text.split(/\s+/)) {
              const clean = scene.normalizeToken(token);
              if (clean && specialList.includes(clean)) return true;
            }
            return false;
          });
          const pick = matches[Math.floor(Math.random() * matches.length)];
          if (pick) return pick;
        }
        return originalSelectWord(spider);
      };
    }
    if (window.crawlerEggFast) {
      scene.eggThreshold = 2;
      scene.eggCooldown = 8;
      scene.incubation = 6;
    }
    if (window.crawlerImageFast) {
      scene.sampleChance = 0.9;
      scene.sampleCooldown = 4;const originalSelect = scene.select.bind(scene);
      scene.select = (spider) => {
        if (Math.random() < 0.5) {
          const images = scene.targets.filter(t => !t.text && !t.hidden &&
            t.x > spider.unit && t.x < innerWidth - spider.unit &&
            t.y > spider.unit && t.y < innerHeight - spider.unit);
          const pick = images[Math.floor(Math.random() * images.length)];
          if (pick) return pick;
        }
        return originalSelect(spider);
      };
      const originalGrip = scene.noteGrip.bind(scene);
      scene.noteGrip = (spider, leg) => {
        const before = scene.grips.length;
        originalGrip(spider, leg);
        if (scene.grips.length > before) scene.grips[scene.grips.length - 1].life = 2.5;
      };
    }
    const originalLay = scene.layEgg.bind(scene);
    scene.layEgg = (spider, target) => {
      layStats.attempts++;
      const egg = originalLay(spider, target);
      if (egg) layStats.ok++;
      return egg;
    };
    window.crawlerFrame = frame;
    lastScroll = scrollY;
    resize();
    buildTargets();
    measureTargets();
    publishLive();
    const nativeDriven = !!(window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.crawler);
    if (!nativeDriven) requestAnimationFrame(tick);
    addEventListener('resize', () => { resize(); measureTargets(); publishLive(); });
    document.fonts && document.fonts.ready.then(() => { buildTargets(); measureTargets(); publishLive(); });
    addEventListener('load', () => { buildTargets(); measureTargets(); publishLive(); });
    for (const image of document.images) {
      if (!image.complete) image.addEventListener('load', () => { buildTargets(); measureTargets(); publishLive(); }, { once: true });
    }
    if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.crawler) {
      setInterval(() => {
        window.webkit.messageHandlers.crawler.postMessage({ event: 'stats', stats: stats() });
      }, 1000);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
})();
