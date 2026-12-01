'use strict';

Crawler.Scene = class {
  constructor(seed, raw, display = null) {
    this.random = Crawler.random(seed);
    this.options = Crawler.settings(raw);
    this.displayIndex = Number.isInteger(display?.index) ? Math.max(0, display.index) : null;
    this.displayCount = Number.isInteger(display?.count) ? Math.max(1, display.count) : 1;
    this.spiders = [];
    this.threads = [];
    this.fragments = [];
    this.eggs = [];
    this.grips = [];
    this.exploration = { targets: new Set(), extractions: 0 };
    this.nextEggTime = 0;
    this.nextSampleTime = 0;
    this.sampleChance = 0.3;
    this.sampleCooldown = 18;
    this.scrollHoldUntil = 0;
    this.nextHoldTime = 0;
    this.word = null;
    this.reactions = [];
    this.wordCooldowns = new Map();
    this.nextWordReactionTime = 0;
    this.reactionSerial = 0;
    this.pageSerial = 0;
    this.rows = [];
    this.targets = [];
    this.buckets = new Map();
    this.time = this.tears = this.launches = this.revisions = 0;
    this.serial = 0;
    this.version = 0;
    this.nextRevision = 16;
    this.eggThreshold = Number.isFinite(raw.eggThreshold) ? raw.eggThreshold : 6;
    this.eggCooldown = Number.isFinite(raw.eggCooldown) ? raw.eggCooldown : 45;
    this.incubation = Number.isFinite(raw.incubation) ? raw.incubation : 8;
    this.documents = Crawler.documents.filter(doc => this.options.content === 'technical' || doc[0] === this.options.content);
  }

  resize(width, height, glyph, font) {
    this.width = Math.max(20, width);
    this.height = Math.max(20, height);
    this.layout = Crawler.layout(this.width, this.height, this.options);
    this.font = font;
    this.glyph = glyph;
    this.sections = [];
    const { pad, top, step, columns, column, gap } = this.layout;
    const capacity = Math.min(110, Math.max(12, Math.floor((column - glyph * 2) / glyph)));
    for (let col = 0; col < columns; col++) {
      let y = top;
      while (y + step * 5 < this.height && this.sections.length < 21) {
        const doc = (Math.floor(this.random() * this.documents.length) + col) % this.documents.length;
        const count = Math.min(Crawler.documentLines(this.documents[doc], capacity, 0).length,
          Math.floor((this.height - y) / step));
        if (count < 6) break;
        const section = { x: pad + col * (column + gap), y, capacity, doc,
          revision: 0, count,
          offset: this.random() * Math.min(12, pad * 0.24) };
        this.sections.push(section);
        y += section.count * step + step * 0.28;
      }
    }
    this.threads.length = this.fragments.length = 0;
    this.eggs.length = 0;
    this.grips.length = 0;
    this.rebuild();
    for (const spider of this.spiders) spider.resize(this);
    while (this.spiders.length < 1) {
      this.spiders.push(new Crawler.Spider(this.spiders.length, this));
    }
  }

  rebuild(changed) {
    const { step } = this.layout;
    for (const section of this.sections) {
      if (section.rows && changed !== section) continue;
      const lines = Crawler.documentLines(this.documents[section.doc], section.capacity, section.revision);
      const oldX = section.rows?.[0]?.[0]?.x;
      const x = section.x + section.offset;
      if (oldX !== undefined) section.previousX = oldX;
      section.rows = Array.from({ length: section.count }, (_, index) => {
        let cursor = x;
        const y = section.y + index * step;
        return (lines[index] || []).map(({ text, kind }) => {
          const width = this.glyph * text.length;
          const id = ++this.serial;
          const item = { text, kind, left: cursor, top: y, w: width, h: this.font * 1.23,
            x: cursor + width / 2, y: y + this.font * 0.60, id, section, until: 0,
            color: Crawler.kindColors[kind] || null,
            hold: ['link','code','command','cite','heading'].includes(kind) || (kind === '' && index % 3 === 0) };
          cursor += width;
          return item;
        });
      });
    }
    this.rows = this.sections.flatMap(section => section.rows);
    this.targets = this.rows.flat().filter(target => target.hold);
    this.indexTargets();
    this.version++;
  }

  indexTargets(rectangles) {
    this.buckets.clear();
    this.byID = new Map();
    this.cell = Math.max(24, Math.min(this.width, this.height) * 0.065);
    for (const target of this.targets) {
      if (rectangles) {
        const r = rectangles.get(target.id);
        target.hidden = !r;
        if (!r) continue;
        target.left = r.left; target.top = r.top; target.w = r.width; target.h = r.height;
        target.x = r.left + r.width * 0.5; target.y = r.top + r.height * 0.5;
      }
      this.byID.set(target.id, target);
      const key = this.bucket(target.x, target.y);
      if (!this.buckets.has(key)) this.buckets.set(key, []);
      this.buckets.get(key).push(target);
    }
  }

  setExternalTargets(descriptors) {
    const previous = this.externalTargets || new Map();
    const next = new Map();
    this.targets = descriptors.map(item => {
      let target = previous.get(item.id);
      if (!target) target = { id: item.id, until: 0, hold: true };
      target.text = item.text;
      target.left = item.left;
      target.top = item.top;
      target.w = item.w ?? item.width;
      target.h = item.h ?? item.height;
      target.x = target.left + target.w * 0.5;
      target.y = target.top + target.h * 0.5;
      target.color = typeof item.color === 'string' && item.color.length === 7 ? item.color : null;
      target.hidden = false;
      next.set(target.id, target);
      return target;
    });
    this.externalTargets = next;
    this.rows = [];
    this.wikiMode = true;
    this.word = null;
    this.scrollHoldUntil = Math.min(this.scrollHoldUntil, this.time);
    this.pageSerial++;
    this.indexTargets();
  }

  touch(spider, target) {
    if (!target || typeof target.color !== 'string' || target.color.length !== 7) return;
    spider.color = target.color;
    spider.tintUntil = this.time + 5 + this.random() * 4;
  }

  resetExternalPage() {
    this.threads.length = 0;
    this.fragments.length = 0;
    this.eggs.length = 0;
    this.grips.length = 0;
    this.reactions.length = 0;
    this.wordCooldowns.clear();
    this.word = null;
    this.scrollHoldUntil = 0;
    this.fadeMetabolism();
    this.pageSerial++;
  }

  fadeMetabolism() {
    for (const spider of this.spiders) {
      if (spider.metabolism && !spider.metabolism.fastFade) {
        spider.metabolism.fastFade = true;
        spider.metabolism.cutAt = this.time;
        spider.metabolism.cutSpeed = spider.currentSpeed || 1;
        spider.metabolism.expiry = Math.min(spider.metabolism.expiry, this.time + 0.6);
      }
    }
  }

  setWordSelection(selection) {
    if (!selection || !Number.isFinite(selection.dx) || !Number.isFinite(selection.dy) ||
        !(selection.w > 0) || !(selection.h > 0) || !selection.text) return false;
    const target = this.byID.get(selection.targetId);
    if (!target || target.hidden || !target.text.includes(selection.text)) return false;
    const inkPalette = Crawler.wordPalette || Crawler.palette;
    const serial = ++this.serial;
    this.word = { targetId: selection.targetId, text: selection.text,
      dx: selection.dx, dy: selection.dy, w: selection.w, h: selection.h,
      key: selection.key || `${selection.dx}:${selection.text}`,
      ink: inkPalette[(selection.targetId + serial) % inkPalette.length],
      pageSerial: this.pageSerial, serial };
    return true;
  }

  reanchorWordTarget(target, word) {
    if (!target || !word || this.byID.get(target.id) !== target || target.hidden) return false;
    const oldKey = this.bucket(target.x, target.y);
    const oldBucket = this.buckets.get(oldKey);
    if (oldBucket) {
      const index = oldBucket.indexOf(target);
      if (index >= 0) oldBucket.splice(index, 1);
      if (!oldBucket.length) this.buckets.delete(oldKey);
    }
    target.x = target.left + word.dx + word.w / 2;
    target.y = target.top + word.dy + word.h / 2;
    const nextKey = this.bucket(target.x, target.y);
    if (!this.buckets.has(nextKey)) this.buckets.set(nextKey, []);
    this.buckets.get(nextKey).push(target);
    return true;
  }

  wordFor(target) {
    const word = this.word;
    if (!word || word.targetId !== target.id || word.pageSerial !== this.pageSerial) return null;
    if (!target.text || !target.text.includes(word.text)) return null;
    return word;
  }

  requestScrollHold(spider, duration) {
    if (!Number.isFinite(duration)) return false;
    const span = Crawler.limit(duration, 0.2, 1.2);
    const lead = this.spiders[0] === spider;
    if (this.time < this.scrollHoldUntil) return lead && this.time + span < this.scrollHoldUntil + 0.3;
    if (this.time < this.nextHoldTime) return false;
    this.scrollHoldUntil = this.time + span;
    this.nextHoldTime = this.scrollHoldUntil + 5;
    return true;
  }

  scrollHoldActive() {
    return this.time < this.scrollHoldUntil;
  }

  releaseScrollHold() {
    this.scrollHoldUntil = Math.min(this.scrollHoldUntil, this.time);
  }

  normalizeToken(token) {
    return String(token).toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
  }

  specialWordFor(text) {
    if (!this.options.wordEffects || !text) return null;
    for (const token of text.split(/\s+/)) {
      const clean = this.normalizeToken(token);
      if (!clean) continue;
      for (const entry of Crawler.specialWords) {
        if (entry.words.includes(clean)) return { token: clean, ink: entry.ink, style: entry.style };
        const singular = clean.length > 3 && clean.endsWith('s') ? clean.slice(0, -1) : null;
        if (singular && entry.words.includes(singular)) return { token: singular, ink: entry.ink, style: entry.style };
      }
    }
    return null;
  }

  noteWordReaction(spider, leg) {
    const target = leg.target;
    if (!target || !target.text || this.reactions.length >= 4) return null;
    if (this.time < this.nextWordReactionTime) return null;
    const tolerance = 3;
    if (Math.abs(leg.foot.x - target.x) > target.w / 2 + tolerance ||
        Math.abs(leg.foot.y - target.y) > target.h / 2 + tolerance) return null;
    const selected = this.wordFor(target);
    const match = (selected && this.specialWordFor(selected.text)) || this.specialWordFor(target.text);
    if (!match) return null;
    const key = target.id + ':' + match.token;
    if ((this.wordCooldowns.get(key) || -Infinity) > this.time) return null;
    if (this.wordCooldowns.size > 64) {
      for (const [old, until] of this.wordCooldowns) {
        if (until <= this.time) this.wordCooldowns.delete(old);
        if (this.wordCooldowns.size <= 48) break;
      }
    }
    const cooldown = this.options.effectFrequency === 'frequent' ? 5
      : this.options.effectFrequency === 'occasional' ? 36 : 20;
    const spacing = this.options.effectFrequency === 'frequent' ? 0.45
      : this.options.effectFrequency === 'occasional' ? 3 : 1.5;
    this.wordCooldowns.set(key, this.time + cooldown);
    this.nextWordReactionTime = this.time + spacing;
    const reaction = { id: ++this.reactionSerial, target,
      dx: selected ? selected.dx : 0, dy: selected ? selected.dy : 0,
      w: selected ? selected.w : target.w, h: selected ? selected.h : target.h,
      ink: match.ink, style: match.style, token: match.token, key,
      start: this.time, life: 1.55 + this.random() * 0.65, knee: leg, pageSerial: this.pageSerial };
    this.reactions.push(reaction);
    return reaction;
  }

  refineReaction(id, rect) {
    const reaction = this.reactions.find(r => r.id === id);
    if (!reaction || !rect || !(rect.w > 0) || !(rect.h > 0) ||
        !Number.isFinite(rect.dx) || !Number.isFinite(rect.dy)) return false;
    if (this.byID.get(reaction.target.id) !== reaction.target) return false;
    reaction.dx = rect.dx; reaction.dy = rect.dy;
    reaction.w = rect.w; reaction.h = rect.h;
    return true;
  }

  isImage(target) {
    return !!target && !target.text && this.byID.get(target.id) === target;
  }

  noteGrip(spider, leg) {
    const target = leg.target;
    if (!this.isImage(target)) return;
    if (this.grips.length >= 3) this.grips.shift();
    this.grips.push({ target, dx: leg.foot.x - target.x, dy: leg.foot.y - target.y,
      start: this.time, life: 1.55 + this.random() * 0.55,
      ink: target.color || Crawler.palette[spider.ink] });
  }

  canSample() {
    if (!this.options.silk || this.time < this.nextSampleTime) return false;
    let samples = 0;
    for (const thread of this.threads) if (thread.sample) samples++;
    return samples < 2;
  }

  sampleImage(spider, target) {
    if (!this.isImage(target) || !this.canSample()) return false;
    this.nextSampleTime = this.time + this.sampleCooldown + this.random() * 8;
    const left = target.x - target.w / 2, right = target.x + target.w / 2;
    const top = target.y - target.h / 2, bottom = target.y + target.h / 2;
    let ax = Crawler.limit(spider.x, left, right);
    let ay = Crawler.limit(spider.y, top, bottom);
    const dl = ax - left, dr = right - ax, dt = ay - top, db = bottom - ay;
    const nearest = Math.min(dl, dr, dt, db);
    if (nearest === dl) ax = left; else if (nearest === dr) ax = right;
    else if (nearest === dt) ay = top; else ay = bottom;
    let joint = null;
    let nearestJoint = Infinity;
    for (const leg of spider.legs) {
      const distance = Crawler.distance(leg.hip, { x: ax, y: ay });
      if (distance < nearestJoint) { nearestJoint = distance; joint = leg; }
    }
    this.threads.push({ spider, target, pull: false, sample: true, start: this.time,
      life: 1.1 + this.random() * 0.5, adx: ax - target.x, ady: ay - target.y,
      ink: target.color || '#7fc4c9', joint });
    this.samples = (this.samples || 0) + 1;
    return true;
  }

  populationCap() {
    return Math.max(1, this.options.count);
  }

  noteVisit(spider, target) {
    if (!target || this.spiders[0] !== spider) return;
    if (!spider.visited) spider.visited = new Set();
    if (!spider.visited.has(target.id)) {
      spider.visited.add(target.id);
      this.exploration.targets.add(target.id);
    }
  }

  canLayEgg(spider) {
    if (this.options.reproduction === false) return false;
    if (this.spiders[0] !== spider) return false;
    if (this.eggs.length >= 1) return false;
    if (this.spiders.length >= this.populationCap()) return false;
    if ((spider.wordsSinceEgg || 0) < this.eggThreshold || spider.growth < 0.995) return false;
    return this.time >= this.nextEggTime;
  }

  layEgg(spider, target) {
    if (!this.valid(target) || this.eggs.length >= 1) return null;
    if (this.spiders.length >= this.populationCap()) return null;
    this.nextEggTime = this.time + this.eggCooldown;
    const egg = { id: ++this.serial, x: target.x, y: target.y,
      start: this.time, hatchAt: this.incubation, age: 0,
      ink: spider.color || Crawler.palette[spider.ink],
      unit: spider.unit * 0.55, target, pageSerial: this.pageSerial };
    this.eggs.push(egg);
    spider.wordsSinceEgg = 0;
    target.until = this.time + this.incubation + 2;
    return egg;
  }

  bucket(x, y) {
    return Math.floor(x / this.cell) + ',' + Math.floor(y / this.cell);
  }

  valid(t) {
    return t && !t.hidden && this.byID.get(t.id) === t && t.until <= this.time &&
      t.x > 2 && t.x < this.width - 2 && t.y > 2 && t.y < this.height - 2;
  }

  near(x, y, radius, hip, reach) {
    let best = null, distance = radius;
    const cell = this.cell;
    for (let cx = Math.floor((x-radius)/cell); cx <= Math.floor((x+radius)/cell); cx++) {
      for (let cy = Math.floor((y-radius)/cell); cy <= Math.floor((y+radius)/cell); cy++) {
        const bucket = this.buckets.get(cx + ',' + cy);
        if (!bucket) continue;
        for (const target of bucket) {
          if (!this.valid(target)) continue;
          const d = Math.hypot(target.x-x, target.y-y);
          if (d < distance && Crawler.distance(hip, target) < reach) {
            distance = d;
            best = target;
          }
        }
      }
    }
    return best;
  }

  select(spider) {
    if (this.continuousCrawl) return this.selectCrawlTarget(spider);
    let best = null, score = Infinity;
    const edge = spider.unit * 0.83;
    const length = spider.unit * (1.3 + this.random() ** 1.6 * 7);
    for (const target of this.targets) {
      if (!this.valid(target) || target.x < edge || target.x > this.width-edge ||
          target.y < edge || target.y > this.height-edge ||
          this.spiders.some(other => other !== spider && other.target === target)) continue;
      const distance = Crawler.distance(target, spider);
      if (distance < spider.unit * 0.9) continue;
      const rank = Math.abs(distance - length) / spider.unit + this.random() * 2.1;
      if (rank < score) { score = rank; best = target; }
    }
    return best;
  }

  selectCrawlTarget(spider) {
    const unit = spider.unit;
    const edge = unit * 0.83;
    const hop = unit * (0.95 + this.random() * 0.65);
    const choices = spider.crawlChoices ?? 0;
    const sweep = choices % 3 === 2;
    const sweepIndex = Math.floor(choices / 3) % 4;
    if (spider.sweepStartTop === undefined) spider.sweepStartTop = spider.y < this.height * 0.5;
    const bands = spider.sweepStartTop
      ? [0.80, 0.22, 0.64, 0.38]
      : [0.20, 0.78, 0.36, 0.62];
    const sweepY = this.height * bands[sweepIndex];
    const side = spider.x < this.width / 2 ? 1 : -1;
    const edgeX = this.width * (side > 0 ? 0.88 : 0.12);
    let nearby = null, nearbyScore = Infinity, outer = null, outerScore = Infinity;
    for (const target of this.byID.values()) {
      if (!this.valid(target) || target.x < edge || target.x > this.width - edge ||
          target.y < edge || target.y > this.height - edge ||
          target.remainingWords === 0 ||
          this.spiders.some(other => other !== spider && other.target === target)) continue;
      const dx = target.x - spider.x, dy = target.y - spider.y;
      const distance = Math.hypot(dx, dy);
      if (distance < unit * 0.78) continue;
      const penalty = (spider.visited.has(target.id) ? 1.4 : 0) + (target.text ? 0 : 1.25);
      const score = Math.abs(distance - hop) / unit + Math.abs(dy) / unit * 0.45 + penalty + this.random() * 0.4;
      if (score < nearbyScore) { nearby = target; nearbyScore = score; }
      if (sweep && dx * side > unit * 0.45) {
        const score = Math.abs(target.x - edgeX) / this.width * 1.1 +
          Math.abs(target.y - sweepY) / this.height * 1.6 +
          Math.abs(dx) / this.width * 0.18 + penalty * 0.06 + this.random() * 0.08;
        if (score < outerScore) { outer = target; outerScore = score; }
      }
    }
    if (outer || nearby) spider.crawlChoices = choices + 1;
    return outer || nearby;
  }

  shoot(spider, target, pull) {
    if (!this.options.silk || !this.valid(target)) return;
    if (this.threads.length >= 4) this.threads.shift();
    this.threads.push({ spider, target, pull, start: this.time, life: pull ? 1.55 : 1.45 + this.random() * 0.85 });
    this.launches++;
  }

  metabolicEntryFor(token) {
    const clean = this.normalizeToken(token);
    if (!clean) return null;
    for (const entry of Crawler.metabolism) {
      if (entry.words.includes(clean)) return entry;
      const singular = clean.length > 3 && clean.endsWith('s') ? clean.slice(0, -1) : null;
      if (singular && entry.words.includes(singular)) return entry;
    }
    return null;
  }

  tear(spider, target) {
    if (!target.text || !this.valid(target) || this.fragments.length >= this.options.fragments) return;
    this.noteVisit(spider, target);
    this.exploration.extractions++;
    const word = this.wordFor(target);
    let text, dx = 0, dy = 0, ww = target.w, wh = target.h;
    if (word) {
      text = word.text;
      dx = word.dx; dy = word.dy; ww = word.w; wh = word.h;
      if (!target.extractedWords) target.extractedWords = new Set();
      target.extractedWords.add(word.key);
      target.remainingWords = Math.max(0, (target.wordCount || 0) - target.extractedWords.size);
    } else {
      const limit = 38;
      const offset = target.text.length > limit
        ? Math.floor(this.random() * (target.text.length - limit + 1)) : 0;
      text = target.text.slice(offset, offset + limit).trim();
      dx = offset * this.glyph;
      ww = text.length * this.glyph;
    }
    const life = 1.55 + this.random() * 0.45;
    target.until = this.time + life + 0.3;
    this.fragments.push({ id: ++this.serial, target, start: this.time, life,
      ink: word?.ink || spider.color || Crawler.palette[spider.ink], text, dx, dy, ww, wh,
      font: wh > 4 ? Math.min(wh * 0.92, this.font * 1.6) : 0,
      dxdrift: (target.x < this.width / 2 ? 1 : -1) * (14 + 34 * this.random()),
      dydrift: (target.y < this.height * 0.64 ? 1 : -1) * (10 + 22 * this.random()),
      turn: (this.random() - 0.5) * 0.22, zoom: 1.12 + this.random() * 0.24 });
    const extractionId = ++this.tears;
    const words = Math.max(1, text.trim().split(/\s+/).filter(Boolean).length);
    spider.wordsEaten = Math.min(1000000, (spider.wordsEaten || 0) + words);
    spider.wordsSinceEgg = Math.min(1000000, (spider.wordsSinceEgg || 0) + words);
    const growthSteps = Math.max(1, this.eggThreshold);
    spider.growthTarget = Math.max(spider.growthTarget || spider.growth,
      0.28 + 0.72 * Crawler.limit(spider.wordsEaten / growthSteps, 0, 1));
    if (word) {
      const entry = this.metabolicEntryFor(word.text);
      if (entry && spider.metabolize(entry, this.time, extractionId, spider.anchorLeg || { x: spider.x, y: spider.y }) &&
          spider.intake)
        spider.intake.origin = [target.x, target.y];
    }
  }

  noteScroll(delta) {
    this.scrollDY = Math.abs(delta) > 300 ? 0 : Crawler.limit(delta, -160, 160);
  }

  advance(dt) {
    this.time += Crawler.limit(dt, 0, 0.075);
    for (const spider of this.spiders) spider.move(this, dt);
    for (let i = this.eggs.length - 1; i >= 0; i--) {
      const egg = this.eggs[i];
      const anchor = egg.target;
      if (!anchor || egg.pageSerial !== this.pageSerial) { this.eggs.splice(i, 1); continue; }
      const tracked = this.byID.get(anchor.id) === anchor && !anchor.hidden;
      if (tracked) {
        egg.x = anchor.x;
        egg.y = anchor.y;
      } else if (this.wikiMode) egg.y -= this.scrollDY || 0;
      egg.age += Crawler.limit(dt, 0, 0.075);
      if (egg.age >= egg.hatchAt) {
        this.eggs.splice(i, 1);
        if (this.spiders.length < this.populationCap()) {
          this.spiders.push(new Crawler.Spider(this.spiders.length, this, { x: egg.x, y: egg.y }));
        }
      }
    }
    for (let i = this.threads.length - 1; i >= 0; i--) {
      const thread = this.threads[i];
      if (this.time > thread.start+thread.life || !this.byID.has(thread.target.id)) this.threads.splice(i, 1);
    }
    for (let i = this.grips.length - 1; i >= 0; i--) {
      const grip = this.grips[i];
      const target = grip.target;
      if (this.time > grip.start + grip.life || !target ||
          this.byID.get(target.id) !== target || target.hidden) this.grips.splice(i, 1);
    }
    for (let i = this.reactions.length - 1; i >= 0; i--) {
      const reaction = this.reactions[i];
      const target = reaction.target;
      if (this.time > reaction.start + reaction.life || !target ||
          this.byID.get(target.id) !== target || target.hidden ||
          reaction.pageSerial !== this.pageSerial) this.reactions.splice(i, 1);
    }
    for (let i = this.fragments.length - 1; i >= 0; i--) {
      const fragment = this.fragments[i];
      if (this.time > fragment.start+fragment.life+0.3) this.fragments.splice(i, 1);
    }
    this.scrollDY = 0;
    if (this.wikiMode || this.time < this.nextRevision || this.sections.length === 0) return;
    const available = this.sections.filter(section =>
      !this.spiders.some(spider => spider.target?.section === section) &&
      !this.fragments.some(fragment => fragment.target.section === section));
    if (!available.length) {
      this.nextRevision = this.time + 2;
      return;
    }
    const section = available[Math.floor(this.random() * available.length)];
    section.doc = (section.doc + 1 + Math.floor(this.random() * (this.documents.length - 1))) % this.documents.length;
    section.revision++;
    section.offset = this.random() * Math.min(12, this.layout.pad * 0.24);
    this.revisions++;
    this.rebuild(section);
    this.nextRevision = this.time + 10 + this.random() * 11;
  }
};
