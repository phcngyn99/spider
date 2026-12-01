'use strict';

Crawler.Spider = class {
  constructor(index, scene, spawn) {
    this.index = index;
    this.growth = 0.28;
    this.growthTarget = 0.28;
    this.wordsEaten = 0;
    this.wordsSinceEgg = 0;
    if (spawn) {
      this.x = spawn.x;
      this.y = spawn.y;
      this.offspring = true;
    } else if (scene.displayIndex !== null && scene.displayCount > 1) {
      const lane = (scene.displayIndex % scene.displayCount + 1) / (scene.displayCount + 1);
      this.x = scene.width * (lane + (scene.random() - 0.5) * 0.06);
      this.y = scene.height * (0.30 + scene.random() * 0.40);
    } else {
      this.x = scene.width * (0.25 + index * 0.20 + scene.random() * 0.18);
      this.y = scene.height * (0.30 + scene.random() * 0.40);
    }
    this.angle = scene.random() * Math.PI * 2 - Math.PI;
    this.turnRate = 0;
    this.vx = this.vy = 0;
    this.phase = 0;
    this.state = 'IDLE';
    this.until = scene.time + 0.55 + index * 0.5;
    this.target = null;
    this.anchorLeg = null;
    this.ink = index % Crawler.palette.length;
    this.color = null;
    this.tintUntil = 0;
    this.layIntent = false;
    this.reached = false;
    this.leanX = 0;
    this.leanY = 0;
    this.dip = 0;
    this.weightX = 0;
    this.weightY = 0;
    this.metabolism = null;
    this.currentSpeed = 1;
    this.metabolicInk = null;
    this.metabolicAlpha = 0;
    this.lastExtractionId = 0;
    this.refractoryUntil = 0;
    this.intake = null;
    this.visited = new Set();
    this.legs = [];
    for (const side of [-1, 1]) {
      for (let socket = 0; socket < 4; socket++) {
        this.legs.push({ side, socket, group: (socket + (side === 1 ? 1 : 0)) % 2,
          progress: 1, delay: 0, foot: {}, hip: {}, rest: {}, from: {}, end: {}, solution: [], target: null });
      }
    }
    this.resize(scene);
  }

  computeUnit(scene) {
    return Math.max(3.2, Math.min(scene.width, scene.height) * 0.106 *
      scene.options.size * (this.growth ?? 1));
  }

  resize(scene) {
    this.unit = this.computeUnit(scene);
    this.x = Crawler.limit(this.x, this.unit, scene.width - this.unit);
    this.y = Crawler.limit(this.y, this.unit, scene.height - this.unit);
    this.target = null;
    this.anchorLeg = null;
    this.leanX = this.leanY = 0;
    this.dip = 0;
    this.weightX = this.weightY = 0;
    for (const leg of this.legs) {
      leg.upper = this.unit * 0.52;
      leg.lower = this.unit * 0.60;
      this.geometry(leg);
      Object.assign(leg.foot, leg.rest);
      leg.progress = 1;
      leg.delay = 0;
      leg.target = null;
    }
    this.state = 'RECOVER';
    this.until = scene.time + 0.35;
  }

  metabolize(entry, now, extractionId, contact) {
    if (this.lastExtractionId === extractionId) return false;
    this.lastExtractionId = extractionId;
    if (this.metabolism && this.metabolism.kind === entry.kind) return false;
    if (now < this.refractoryUntil) return false;
    this.metabolism = { kind: entry.kind, ink: entry.ink, speed: entry.speed,
      duration: entry.duration, start: now, originSpeed: this.currentSpeed || 1,
      expiry: now + entry.duration };
    if (contact && contact.foot) this.intake = { leg: contact, until: now + 0.7, ink: entry.ink };
    else if (contact) this.intake = { x: contact.x, y: contact.y, until: now + 0.7, ink: entry.ink };
    return true;
  }

  metabolicStep(scene, dt) {
    const state = this.metabolism;
    if (!state) {
      this.currentSpeed += (1 - this.currentSpeed) * (1 - Math.exp(-dt * 6));
      if (Math.abs(this.currentSpeed - 1) < 0.002) this.currentSpeed = 1;
      this.metabolicAlpha = Math.max(0, this.metabolicAlpha - dt * 2);
      if (this.metabolicAlpha <= 0) this.metabolicInk = null;
      return;
    }
    const elapsed = scene.time - state.start;
    if (elapsed >= state.duration || scene.time >= state.expiry) {
      this.refractoryUntil = scene.time + 3;
      this.metabolism = null;
      this.metabolicStep(scene, dt);
      return;
    }
    let mult;
    if (state.fastFade) {
      mult = Crawler.mix(state.cutSpeed, 1, Crawler.limit((scene.time - state.cutAt) / 0.6, 0, 1));
    } else if (elapsed < 0.8) {
      mult = Crawler.mix(state.originSpeed, state.speed, Crawler.ease(elapsed / 0.8));
    } else if (elapsed > state.duration - 1.5) {
      mult = Crawler.mix(state.speed, 1, Crawler.ease((elapsed - (state.duration - 1.5)) / 1.5));
    } else mult = state.speed;
    this.currentSpeed = mult;
    let alpha = elapsed < 0.8 ? Crawler.ease(elapsed / 0.8) :
      elapsed > state.duration - 1.5 ? 1 - Crawler.ease((elapsed - (state.duration - 1.5)) / 1.5) : 1;
    this.metabolicAlpha = alpha;
    this.metabolicInk = state.ink;
  }

  geometry(leg) {
    const c = Math.cos(this.angle), s = Math.sin(this.angle);
    const forward = this.unit * [0.15, 0.05, -0.075, -0.21][leg.socket];
    const lateral = leg.side * this.unit * [0.1, 0.1, 0.15, 0.12][leg.socket];
    leg.hip.x = this.x + forward * c - lateral * s;
    leg.hip.y = this.y + forward * s + lateral * c;
    const theta = this.angle + leg.side * [0.42, 1.05, 1.98, 2.62][leg.socket];
    const extend = this.unit * [0.95, 0.87, 0.87, 0.95][leg.socket];
    leg.rest.x = this.x + extend * Math.cos(theta);
    leg.rest.y = this.y + extend * Math.sin(theta);
  }

  step(leg, x, y, target, duration) {
    Object.assign(leg.from, leg.foot);
    leg.end.x = x;
    leg.end.y = y;
    leg.target = target;
    leg.progress = 0;
    leg.delay = 0;
    leg.rescue = false;
    leg.duration = duration;
  }

  gait(scene, dt) {
    const scroll = scene.scrollDY || 0;
    let moving = false;
    let landed = false;
    for (const leg of this.legs) {
      leg.upper = this.unit * 0.52;
      leg.lower = this.unit * 0.60;
      this.geometry(leg);
      if (leg.target && !scene.valid(leg.target)) leg.target = null;
      if (leg.progress >= 1) {
        leg.foot.y -= scroll;
        continue;
      }
      leg.from.y -= scroll;
      leg.end.y -= scroll;
      if (leg.delay > 0) {
        leg.delay -= dt;
        moving = true;
        continue;
      }
      const before = leg.progress;
      leg.progress = Math.min(1, leg.progress + dt / leg.duration);
      const p = leg.progress;
      const t = p * p * p * (p * (p * 6 - 15) + 10);
      const lift = Math.sin(leg.progress * Math.PI);
      leg.foot.x = Crawler.mix(leg.from.x, leg.end.x, t);
      leg.foot.y = Crawler.mix(leg.from.y, leg.end.y, t) - this.unit * 0.105 * lift;
      const gripping = this.anchorLeg === leg &&
        ['ATTACH', 'EXTRACT', 'LAYING'].includes(this.state);
      const stretch = Crawler.distance(leg.hip, leg.foot);
      if (stretch > this.unit * 1.08 && !gripping) {
        const k = this.unit * 1.08 / stretch;
        leg.foot.x = leg.hip.x + (leg.foot.x - leg.hip.x) * k;
        leg.foot.y = leg.hip.y + (leg.foot.y - leg.hip.y) * k;
      }
      moving = true;
      if (leg.progress === 1 && before < 1) {
        landed = true;
        if (this.metabolism && this.metabolism.kind === 'weighted' &&
            (this.metabolicAlpha || 0) > 0.25 && !gripping) {
          if (scene.time - (leg.lastRipple || -9) > 0.9) {
            leg.lastRipple = scene.time;
            this.ripples = this.ripples || [];
            this.ripples.push({ leg, start: scene.time });
            if (this.ripples.length > 6) this.ripples.shift();
          }
        }
        if (leg.target && scene.isImage(leg.target)) {
          scene.noteGrip(this, leg);
          if (scene.canSample() && scene.random() < scene.sampleChance) {
            scene.sampleImage(this, leg.target);
          }
        } else if (leg.target && leg.target.text) {
          scene.noteWordReaction(this, leg);
        }
      }
    }
    let sx = 0, sy = 0, planted = 0;
    for (const leg of this.legs) {
      if (leg.progress === 1) { sx += leg.foot.x; sy += leg.foot.y; planted++; }
    }
    if (planted) {
      const reach = this.unit * 0.05;
      const tx = Crawler.limit((sx / planted - this.x) * 0.06, -reach, reach);
      const ty = Crawler.limit((sy / planted - this.y) * 0.06, -reach, reach);
      const settle = 1 - Math.exp(-dt * 5);
      this.weightX = (this.weightX || 0) + (tx - (this.weightX || 0)) * settle;
      this.weightY = (this.weightY || 0) + (ty - (this.weightY || 0)) * settle;
    }
    if (landed) this.dip = Math.min(1.5, this.dip + 0.4);
    const gripping = leg => this.anchorLeg === leg &&
      ['ATTACH', 'EXTRACT', 'LAYING'].includes(this.state);
    let urgent = null, worst = this.unit * 1.08;
    for (const leg of this.legs) {
      if (leg.progress < 1 || gripping(leg)) continue;
      const stretch = Crawler.distance(leg.foot, leg.hip);
      if (stretch > worst) { worst = stretch; urgent = leg; }
    }
    if (urgent) {
      this.plant(urgent, scene, 0.18 / scene.options.speed, 0);
      urgent.rescue = true;
      this.rescues = (this.rescues || 0) + 1;
      return;
    }
    if (moving) return;
    let rescued = 0;
    for (const leg of this.legs) {
      if (rescued >= 2) break;
      if (gripping(leg) || Crawler.distance(leg.foot, leg.hip) <= this.unit * 1.02) continue;
      this.plant(leg, scene, 0.2 / scene.options.speed, rescued++ * 0.045);
      leg.rescue = true;
    }
    if (rescued) { this.rescues = (this.rescues || 0) + rescued; return; }
    if (this.state === 'ATTACH' && !this.anchorLeg && scene.valid(this.target)) {
      let best = null, bestScore = Infinity;
      const socketBias = [0, 0.55, 1.6, 2.6];
      for (const leg of this.legs) {
        const distance = Crawler.distance(leg.hip, this.target);
        if (distance > this.unit * 1.03) continue;
        const score = distance + socketBias[leg.socket] * this.unit;
        if (score < bestScore) { bestScore = score; best = leg; }
      }
      if (best) {
        this.anchorLeg = best;
        this.step(best, this.target.x, this.target.y, this.target, 0.24);
      }
      return;
    }
    if (this.state === 'ATTACH' || this.state === 'EXTRACT') return;
    const needsStep = this.legs.some(leg =>
      Crawler.distance(leg.foot, leg.rest) > this.unit * 0.32 ||
      Crawler.distance(leg.foot, leg.hip) > this.unit * 1.04);
    if (!needsStep) return;
    const claimed = new Set();
    for (const leg of this.legs) {
      if (leg.group !== this.phase) continue;
      const x = Crawler.limit(leg.rest.x + this.vx * 0.15, 2, scene.width - 2);
      const y = Crawler.limit(leg.rest.y + this.vy * 0.15, 2, scene.height - 2);
      const hold = scene.near(x, y, this.unit * 0.29, leg.hip, this.unit);
      if (hold && claimed.has(hold.id)) hold = null;
      if (hold) claimed.add(hold.id);
      if (hold?.color) scene.touch(this, hold);
      this.step(leg, hold?.x ?? x, hold?.y ?? y, hold,
        Crawler.limit(0.22 / (scene.options.speed * Crawler.limit(this.currentSpeed || 1, 0.5, 2)), 0.12, 0.6));
      leg.delay = (leg.side === 1 ? 0.03 : 0) + leg.socket * 0.03;
    }
    this.phase = 1 - this.phase;
  }

  plant(leg, scene, duration, delay) {
    const tx = leg.rest.x + this.vx * 0.15, ty = leg.rest.y + this.vy * 0.15;
    const ddx = tx - leg.hip.x, ddy = ty - leg.hip.y;
    const dd = Math.hypot(ddx, ddy) || 1;
    const span = Math.min(dd, this.unit * 0.92);
    const x = leg.hip.x + ddx / dd * span, y = leg.hip.y + ddy / dd * span;
    const hold = scene.near(x, y, this.unit * 0.29, leg.hip, this.unit);
    if (hold?.color) scene.touch(this, hold);
    this.step(leg, hold?.x ?? x, hold?.y ?? y, hold, duration);
    leg.delay = delay;
  }

  reach() {
    const point = this.target;
    if (!point) return;
    for (const leg of this.legs) {
      if (leg.socket !== 0 || leg.progress < 1) continue;
      const dx = point.x - leg.hip.x, dy = point.y - leg.hip.y;
      const length = Math.hypot(dx, dy) || 1;
      const span = Math.min(this.unit * 0.92, length * 0.85);
      const x = leg.hip.x + dx / length * span;
      const y = leg.hip.y + dy / length * span;
      if (Crawler.distance(leg.foot, { x, y }) > this.unit * 0.16) {
        this.step(leg, x, y, null, 0.3);
        leg.delay = leg.side === 1 ? 0.02 : 0.085;
      }
    }
  }

  move(scene, dt) {
    const continuous = scene.continuousCrawl;
    const target = this.target;
    if (this.color && scene.time > this.tintUntil) this.color = null;
    if (target && !scene.valid(target)) {
      if (this.state === 'ATTACH' || this.state === 'EXTRACT') scene.releaseScrollHold();
      this.state = 'RECOVER';
      this.until = scene.time + (continuous ? 0.1 : 0.45);
      this.target = null;
      this.reached = false;
    }
    const distance = this.target ? Crawler.distance(this, this.target) : 0;
    const now = scene.time;
    switch (this.state) {
      case 'IDLE':
      case 'RECOVER':
        if (now >= this.until) {
          this.state = 'SEEK';
          this.layIntent = scene.canLayEgg(this);
        }
        break;
      case 'SEEK':
        this.target = scene.select(this);
        this.anchorLeg = null;
        if (!this.target) {
          this.state = 'IDLE';
          this.until = now + (continuous ? 0.18 : 0.6);
          break;
        }
        this.ink = Math.floor(scene.random() * Crawler.palette.length);
        const growthPace = 1 + (1 - this.growth) * 0.42;
        this.pace = (continuous ? 1.1 + scene.random() * 0.3 : 0.56 + scene.random() * 0.42) * growthPace;
        this.state = 'WALK';
        if (this.layIntent || scene.random() < 0.74) scene.shoot(this, this.target, false);
        break;
      case 'WALK':
        if (distance < this.unit * 0.71) {
          const ahead = Math.atan2(this.target.y - this.y, this.target.x - this.x) - this.angle;
          if (Math.abs(Math.atan2(Math.sin(ahead), Math.cos(ahead))) < 1.0 || distance < this.unit * 0.3) {
            this.state = 'INSPECT';
            this.until = now + (continuous ? 0.16 + scene.random() * 0.22 : 0.25 + scene.random() * 0.80);
            this.reached = false;
          }
        }
        break;
      case 'INSPECT':
        if (!this.reached && !this.legs.some(leg => leg.progress < 1)) {
          this.reached = true;
          this.reach();
        }
        if (now >= this.until) {
          this.state = 'ATTACH';
          this.until = now + 0.85;
        }
        break;
      case 'ATTACH':
        if (this.anchorLeg?.progress === 1) {
          scene.noteVisit(this, this.target);
          if (this.layIntent && scene.canLayEgg(this)) {
            this.layIntent = false;
            this.state = 'LAYING';
            this.until = now + 1.3;
            scene.layEgg(this, this.target);
            scene.shoot(this, this.target, true);
            scene.requestScrollHold(this, 1.2);
          } else {
            this.state = 'EXTRACT';
            this.extractFor = continuous ? 0.32 + scene.random() * 0.28
              : this.until - now + 0.48 + scene.random() * 0.62;
            this.until = now + this.extractFor;
            scene.touch(this, this.target);
            scene.shoot(this, this.target, true);
            if (this.target.text) {
              this.holdGranted = scene.requestScrollHold(this, this.extractFor + 0.18);
            }
          }
        } else if (now >= this.until) {
          scene.releaseScrollHold();
          this.state = 'RECOVER';
          this.until = now + (continuous ? 0.1 : 0.45);
          this.target = null;
        }
        break;
      case 'LAYING':
        if (now >= this.until) {
          this.state = 'RECOVER';
          this.until = now + 0.45 + scene.random() * 0.6;
          this.target = null;
          this.dip = Math.max(0, this.dip - 0.55);
        }
        break;
      case 'EXTRACT':
        if (now >= this.until) {
          scene.tear(this, this.target);
          this.state = 'RECOVER';
          this.until = now + (continuous ? 0.1 + scene.random() * 0.17 : 0.42 + scene.random() * 1.1);
          this.target = null;
          this.vx += Math.cos(this.angle) * this.unit * 0.75;
          this.vy += Math.sin(this.angle) * this.unit * 0.75;
          this.dip = Math.max(0, this.dip - 0.5);
        }
        break;
    }

    let vx = 0, vy = 0;
    this.metabolicStep(scene, dt);
    if (this.growth < this.growthTarget) {
      this.growth += (this.growthTarget - this.growth) * (1 - Math.exp(-dt * 1.8));
      if (this.growthTarget - this.growth < 0.001) this.growth = this.growthTarget;
      this.unit = this.computeUnit(scene);
    }
    if (this.target && distance > 0.01) {
      const delta = Math.atan2(this.target.y - this.y, this.target.x - this.x) - this.angle;
      const turn = Math.atan2(Math.sin(delta), Math.cos(delta));
      const desiredTurn = Crawler.limit(turn * 2.2, -1.65, 1.65);
      this.turnRate += (desiredTurn - this.turnRate) * (1 - Math.exp(-dt * 3.8));
      this.angle += this.turnRate * dt;
      if (Math.abs(turn) < 0.002 && Math.abs(this.turnRate) < 0.008) this.turnRate = 0;
      if (this.state === 'WALK') {
        const speed = this.unit * this.pace * scene.options.speed *
          (this.currentSpeed || 1) *
          Crawler.limit((distance / this.unit - 0.48) * 1.35, 0.22, 1) *
          (1 - Math.min(0.56, Math.abs(turn) * 0.18));
        vx = Math.cos(this.angle) * speed;
        vy = Math.sin(this.angle) * speed;
      }
      if (this.state === 'EXTRACT') {
        const stage = Crawler.limit(1 - (this.until - now) / Math.max(0.001, this.extractFor || 1), 0, 1);
        const pull = this.unit * 0.14 * Math.min(1, stage * 2.6) *
          (1 - Crawler.limit((stage - 0.85) / 0.15, 0, 1) * 0.7);
        vx = -Math.cos(this.angle) * pull;
        vy = -Math.sin(this.angle) * pull;
      }
    }
    const response = 1 - Math.exp(-dt * 4.6);
    this.vx += (vx - this.vx) * response;
    this.vy += (vy - this.vy) * response;
    const edge = this.unit * 0.68;
    this.x = Crawler.limit(this.x + this.vx * dt, edge, scene.width - edge);
    this.y = Crawler.limit(this.y + this.vy * dt, edge, scene.height - edge);
    this.gait(scene, dt);
    let dipTarget = 0;
    if (this.state === 'ATTACH') dipTarget = 0.35;
    else if (this.state === 'EXTRACT') dipTarget = 0.9;
    else if (this.state === 'LAYING') dipTarget = 1.1;
    this.dip += (dipTarget - this.dip) * (1 - Math.exp(-dt * 4.5));
    const settle = 1 - Math.exp(-dt * 6.5);
    this.leanX += (-this.vx * 0.052 - this.leanX) * settle;
    this.leanY += (-this.vy * 0.052 - this.leanY) * settle;
    const lean = this.unit * 0.09;
    this.leanX = Crawler.limit(this.leanX, -lean, lean);
    this.leanY = Crawler.limit(this.leanY, -lean, lean);
  }
};
