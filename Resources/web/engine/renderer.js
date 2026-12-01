'use strict';

const SQ_OUT = [0, -1, 2, -1, 2, 1, 0, 1];
const HEX_OUT = [0, 1, -1.732, 2, -3.464, 1, -3.464, -1, -1.732, -2, 0, -1];
const SQ_FILL = [2, -1, 2, 1, 0, 1, 0, -1];
const HEX_FILL = [0, 1, -1.732, 2, -3.464, 1, -3.464, -1, -1.732, -2, 0, -1];
const SEAM = [0, -1, 0, 1];
const PERIM = [[0, -1], [2, -1], [2, 1], [0, 1], [-1.732, 2], [-3.464, 1], [-3.464, -1], [-1.732, -2], [0, -1]];

Crawler.vectors = (scene, paths = []) => {
  paths.length = 0;
  scene.lastFx = { tuples: 0, vertices: 0 };
  const palette = Crawler.palette;
  const weight = Crawler.limit(Math.min(scene.width, scene.height) *
    0.106 * scene.options.size * 0.014, 0.8, 1.85);
  const line = (color, width, alpha, points, closed = false, fill = '') =>
    paths.push([color, width, alpha, points, closed, fill]);

  for (const thread of scene.threads) {
    const { spider, target } = thread;
    if (thread.sample) {
      const age = (scene.time - thread.start) / thread.life;
      if (age >= 1) continue;
      const anchorX = target.x + thread.adx, anchorY = target.y + thread.ady;
      const out = Crawler.ease(Math.min(1, age * 4.5));
      const retract = age > 0.78 ? Crawler.ease((age - 0.78) / 0.22) : 0;
      const tip = out * (1 - retract);
      const x = Crawler.mix(spider.x, anchorX, tip);
      const y = Crawler.mix(spider.y, anchorY, tip);
      const alpha = (1 - age) * 0.86;
      line('#b8d1dc', 1.15, alpha, [spider.x, spider.y,
        (spider.x + x) / 2, (spider.y + y) / 2 + 2, x, y]);
      line('#080a0c', 1.7, alpha, [anchorX - 4, anchorY, anchorX, anchorY - 4,
        anchorX + 4, anchorY, anchorX, anchorY + 4], true, '#0b1013');
      line(thread.ink, 1.25, alpha, [anchorX - 2.7, anchorY, anchorX, anchorY - 2.7,
        anchorX + 2.7, anchorY, anchorX, anchorY + 2.7], true);
      const joint = thread.joint;
      if (joint && joint.solution && joint.solution.length === 4) {
        const beadT = Crawler.limit((age - 0.22) / 0.5, 0, 1);
        if (beadT > 0 && beadT < 1) {
          const bx = Crawler.mix(anchorX, joint.solution[2], Crawler.ease(beadT));
          const by = Crawler.mix(anchorY, joint.solution[3], Crawler.ease(beadT));
          const r = Math.max(1.6, weight * 1.25);
          line('#080a0c', 1.3, 0.95, [bx - r, by, bx, by - r, bx + r, by, bx, by + r], true, '#0b1013');
          line(thread.ink, 1.0, 1, [bx - r * 0.62, by, bx, by - r * 0.62, bx + r * 0.62, by, bx, by + r * 0.62], true);
        }
        if (beadT >= 1) {
          joint.beadInk = thread.ink;
          joint.beadUntil = scene.time + 0.5;
        }
      }
      continue;
    }
    const age = (scene.time - thread.start) / thread.life;
    const extension = Crawler.ease(Math.min(1, age * 5.5));
    const x = Crawler.mix(spider.x, target.x, extension);
    const y = Crawler.mix(spider.y, target.y, extension);
    const bend = thread.pull ? 0 : Math.sin(age * Math.PI) * Math.min(13, Crawler.distance(spider, target) * 0.035);
    const alpha = (thread.pull ? 0.96 : 0.82) * Math.min(1, (1 - age) * 2.5);
    line(spider.color || palette[spider.ink], thread.pull ? 1.55 : 1.2, alpha,
      [spider.x, spider.y, (spider.x+x)/2, (spider.y+y)/2+bend, x, y]);
    if (extension === 1 && age < 0.76) {
      line(spider.color || palette[spider.ink], 1, alpha, [x-3,y,x,y-3,x+3,y,x,y+3], true);
    }
  }

  for (const grip of scene.grips) {
    const target = grip.target;
    if (!target || target.hidden) continue;
    const age = (scene.time - grip.start) / grip.life;
    if (age >= 1) continue;
    const gx = target.x + grip.dx, gy = target.y + grip.dy;
    const alpha = (1 - age) * 0.96;
    const r = Math.max(3.2, weight * 2.9);
    if (scene.isImage(target) && target.w > 8 && target.h > 8) {
      const left = target.x - target.w / 2, right = target.x + target.w / 2;
      const top = target.y - target.h / 2, bottom = target.y + target.h / 2;
      const corner = Math.max(7, Math.min(Math.min(target.w, target.h) * 0.14, 24));
      line('#080a0c', 3.8, alpha * 0.8, [left, top, right, top, right, bottom, left, bottom], true);
      line(grip.ink, 2.2, alpha, [left, top, left + corner, top, left, top, left, top + corner,
        right - corner, top, right, top, right, top + corner,
        right, bottom - corner, right, bottom, right - corner, bottom,
        left + corner, bottom, left, bottom, left, bottom - corner], false);
      const sweep = age < 0.72 ? age / 0.72 : 1 - (age - 0.72) / 0.28;
      const scanY = top + target.h * Crawler.limit(sweep, 0.04, 0.96);
      line('#e7fbff', 1.7, alpha * 0.78, [left + corner * 0.5, scanY, right - corner * 0.5, scanY]);
      line(grip.ink, 1.2, alpha * 0.52, [left + corner * 0.5, scanY + 3, right - corner * 0.5, scanY + 3]);
    }
    line('#080a0c', 2, alpha, [gx - r, gy, gx, gy - r, gx + r, gy, gx, gy + r], true, '#0b1013');
    line(grip.ink, 1.6, alpha, [gx - r * 0.72, gy, gx, gy - r * 0.72, gx + r * 0.72, gy, gx, gy + r * 0.72], true);
  }

  for (const egg of scene.eggs) {
    const t = Crawler.limit(egg.age / Math.max(0.001, egg.hatchAt), 0, 1);
    const sprout = Crawler.ease(Math.min(1, egg.age / Math.max(0.001, egg.hatchAt * 0.18)));
    const s = egg.unit * sprout * (1.04 + Math.sin(scene.time * 1.7) * 0.08 * Math.min(1, t * 4));
    const cy = egg.y + s * 0.85;
    if (s < 0.5) continue;
    line(egg.ink, 1.5, 0.9, [egg.x, egg.y, egg.x, cy - s]);
    const lobes = [[0,-1],[0.62,-0.55],[0.78,0.1],[0.5,0.75],[0,1],[-0.5,0.75],[-0.78,0.1],[-0.62,-0.55]];
    const shell = [];
    for (const [u, v] of lobes) shell.push(egg.x + u*s, cy + v*s);
    line(egg.ink, 1.9, 1, shell, true, '#11191e');
    line(egg.ink, 1.1, 0.92, [egg.x - s*0.66, cy - s*0.25, egg.x + s*0.66, cy - s*0.25]);
    line(egg.ink, 1.1, 0.92, [egg.x - s*0.55, cy + s*0.35, egg.x + s*0.55, cy + s*0.35]);
    line(egg.ink, 1.0, 0.92, [egg.x, cy - s, egg.x, cy + s]);
    const hatch = 0.7 + t * 0.3;
    const pulse = s * (1.38 + Math.sin(scene.time * 1.45) * 0.05);
    const orbit = [];
    for (let i = 0; i <= 12; i++) {
      const a = (Math.PI * 2 * i / 12) - Math.PI / 2;
      orbit.push(egg.x + Math.cos(a) * pulse * hatch, cy + Math.sin(a) * pulse * 0.72);
    }
    line(egg.ink, 1.15, 0.78, orbit);
    for (let i = 0; i < 3; i++) {
      const a = scene.time * 0.7 + i * Math.PI * 2 / 3;
      const px = egg.x + Math.cos(a) * pulse * hatch, py = cy + Math.sin(a) * pulse * 0.72;
      line(egg.ink, 1.0, 0.9, [px - 1.5, py, px, py - 1.5, px + 1.5, py, px, py + 1.5], true);
    }
  }

  for (const spider of scene.spiders) {
    for (const leg of spider.legs) {
      Crawler.solve(leg.hip.x, leg.hip.y, leg.foot.x, leg.foot.y, leg.upper, leg.lower, -leg.side, leg.solution);
    }
  }

  for (const reaction of scene.reactions) {
    const target = reaction.target;
    if (!target || target.hidden) continue;
    const age = (scene.time - reaction.start) / reaction.life;
    if (age >= 1) continue;
    const wl = target.x - target.w / 2 + reaction.dx, wt = target.y - target.h / 2 + reaction.dy;
    const alpha = (age < 0.78 ? 1 : (1 - age) / 0.22) * 0.96;
    const cx = wl + reaction.w / 2, cy = wt + reaction.h / 2;
    const ring = (rx, ry, a, width) => {
      const pts = [];
      for (let i = 0; i < 8; i++) {
        const theta = Math.PI / 4 * i + Math.PI / 8;
        pts.push(cx + Math.cos(theta) * rx, cy + Math.sin(theta) * ry);
      }
      line(reaction.ink, width, a, pts, true);
    };
    if (reaction.style === 'arcs') {
      const pulse = 1 + Math.sin(age * Math.PI) * 0.12;
      ring(reaction.w / 2 + 6, reaction.h / 2 + 6, alpha, 2.25);
      ring((reaction.w / 2 + 6) * pulse * 1.34, (reaction.h / 2 + 6) * pulse * 1.34, alpha * 0.78, 1.65);
    } else if (reaction.style === 'nodes') {
      const spots = [[-0.5,-0.5],[0,-0.62],[0.5,-0.5],[0.42,0.1],[-0.42,0.1]];
      let prev = null;
      spots.forEach(([u, v], index) => {
        if (age < index * 0.07) return;
        const nx = cx + u * reaction.w, ny = cy + v * reaction.h - reaction.h * 0.55;
        if (prev) line(reaction.ink, 1.25, alpha * 0.9, [prev[0], prev[1], nx, ny]);
        const r = Math.max(2, weight * 1.35);
        line('#080a0c', 1.5, alpha, [nx - r, ny, nx, ny - r, nx + r, ny, nx, ny + r], true, '#0b1013');
        line(reaction.ink, 1.3, alpha, [nx - r * 0.7, ny, nx, ny - r * 0.7, nx + r * 0.7, ny, nx, ny + r * 0.7], true);
        prev = [nx, ny];
      });
    } else if (reaction.style === 'strokes') {
      const step = Math.min(1, age * 3);
      line(reaction.ink, 1.6, alpha, [wl - 5, wt + reaction.h * 0.2, wl - 5, wt - reaction.h * 0.2 * step]);
      line(reaction.ink, 1.7, alpha, [wl, wt + reaction.h + 4, wl + reaction.w * step, wt + reaction.h + 4]);
      line(reaction.ink, 1.6, alpha * 0.9, [wl + reaction.w + 5, wt + reaction.h * 0.8, wl + reaction.w + 5, wt + reaction.h * (0.8 - 0.5 * step)]);
    } else {
      const lean = reaction.h * 0.35;
      line(reaction.ink, 1.8, alpha, [wl - 4, wt + reaction.h + lean * 0.5,
        wl + reaction.w * 0.5, wt - lean * 1.4, wl + reaction.w + 4, wt + reaction.h * 0.6]);
    }
    const knee = reaction.knee;
    if (knee && knee.solution && knee.solution.length === 4) {
      const pulseT = Crawler.limit(age / 0.42, 0, 1);
      if (pulseT > 0 && pulseT < 1) {
        const px = Crawler.mix(cx, knee.solution[2], Crawler.ease(pulseT));
        const py = Crawler.mix(cy, knee.solution[3], Crawler.ease(pulseT));
        const r = Math.max(1.2, weight * 0.9);
        line('#080a0c', 1.1, alpha, [px - r, py, px, py - r, px + r, py, px, py + r], true, '#0b1013');
        line(reaction.ink, 0.8, alpha, [px - r * 0.6, py, px, py - r * 0.6, px + r * 0.6, py, px, py + r * 0.6], true);
      }
      if (age >= 0.42) {
        knee.beadInk = reaction.ink;
        knee.beadUntil = scene.time + 0.4;
      }
    }
  }

  for (const spider of scene.spiders) {
    const unit = spider.unit;
    const weight = Crawler.limit(unit * 0.014, 0.8, 1.85);
    const angle = spider.angle;
    const c = Math.cos(angle), s = Math.sin(angle);
    const box = (spider.leanX || 0) + (spider.weightX || 0) - (spider.dip || 0) * unit * 0.02 * c;
    let boy = (spider.leanY || 0) + (spider.weightY || 0) + (spider.dip || 0) * unit * 0.042;
    if (spider.metabolism && spider.metabolism.kind === 'weighted')
      boy += unit * 0.03 * Crawler.limit(spider.metabolicAlpha || 0, 0, 1);
    const shx = Crawler.limit(unit * 0.045, 2, 10) + box, shy = Crawler.limit(unit * 0.045, 2, 10) * 0.8 + boy;
    for (const leg of spider.legs) {
      const [kx, ky, fx, fy] = leg.solution;
      if (![kx, ky, fx, fy].every(Number.isFinite)) continue;
      const lift = leg.progress < 1 ? Math.sin(leg.progress * Math.PI) * unit * 0.05 : 0;
      line('#000000', weight * 1.8, 0.34,
        [leg.hip.x + shx, leg.hip.y + shy + lift * 0.4,
         kx + shx, ky + shy + lift * 0.6, fx + shx, fy + shy + lift]);
    }
    const q = unit * Crawler.fx.qScale;
    const uOff = 0.971 * q;
    const shadowPt = (u, v) => [spider.x + shx + (u * q + uOff) * c - v * q * s,
      spider.y + shy + (u * q + uOff) * s + v * q * c];
    const shadowPoly = (coords, fill) => {
      const point = [];
      for (let i = 0; i < coords.length; i += 2) {
        const p = shadowPt(coords[i], coords[i+1]);
        point.push(p[0], p[1]);
      }
      line('#000000', weight, 0.24, point, true, fill);
    };
    shadowPoly(SQ_FILL, '#000000');
    shadowPoly(HEX_FILL, '#000000');
  }

  for (const spider of scene.spiders) {
    const { x, y, angle, unit } = spider;
    const weight = Crawler.limit(unit * 0.014, 0.8, 1.85);
    const accent = spider.color || palette[spider.ink];
    const c = Math.cos(angle), s = Math.sin(angle);
    const ox = (spider.leanX || 0) + (spider.weightX || 0) - (spider.dip || 0) * unit * 0.02 * c;
    let oy = (spider.leanY || 0) + (spider.weightY || 0) + (spider.dip || 0) * unit * 0.042;
    if (spider.metabolism && spider.metabolism.kind === 'weighted') {
      oy += unit * 0.03 * Crawler.limit(spider.metabolicAlpha || 0, 0, 1);
    }
    const metaAlpha = Crawler.limit(spider.metabolicAlpha || 0, 0, 1);
    const seamAlpha = metaAlpha > 0.02 ? metaAlpha * (0.72 + 0.28 * Math.sin(scene.time * Math.PI * 1.6)) : 0;
    const seamColor = seamAlpha > 0 ? spider.metabolicInk : null;
    const strut = (ax, ay, bx, by, stroke, alpha, w) =>
      line(stroke, w, alpha, [ax, ay, bx, by]);
    for (const leg of spider.legs) {
      const { hip, foot, solution } = leg;
      const [kx, ky, fx, fy] = solution;
      const hx = hip.x + ox, hy = hip.y + oy;
      const gripping = spider.anchorLeg === leg && ['ATTACH', 'EXTRACT', 'LAYING'].includes(spider.state);
      const fore = leg.progress < 1;
      const stroke = gripping ? accent : fore ? '#eef5f9' : '#cdd9e1';
      const limbAlpha = gripping || fore ? 1 : 0.94;
      strut(hx, hy, kx, ky, stroke, limbAlpha, weight * 1.15);
      strut(kx, ky, fx, fy, stroke, limbAlpha * 0.96, weight * 0.8);
      const beaded = leg.beadUntil && leg.beadUntil > scene.time;
      let jointGlow = 0;
      if (spider.metabolism && spider.metabolism.kind === 'focused' && seamAlpha > 0.03)
        jointGlow = Math.max(0, Math.sin(scene.time * 2.2 - leg.socket * 1.1 - (leg.side === 1 ? 0.55 : 0))) * seamAlpha;
      const kneeColor = gripping ? accent : beaded ? leg.beadInk :
        jointGlow > 0.3 ? seamColor : '#dfe7ed';
      const kneeR = Math.max(1.4, weight * 1.25);
      const kneePts = [];
      for (let i = 0; i < 8; i++) {
        const a = Math.PI / 4 * i;
        kneePts.push(kx + Math.cos(a) * kneeR, ky + Math.sin(a) * kneeR);
      }
      line(kneeColor, weight * 0.65, gripping || beaded ? 1 : jointGlow > 0.3 ? 0.6 + 0.4 * jointGlow : 0.9,
        kneePts, true);
      const hipR = Math.max(0.9, weight * 0.7);
      line('#b8c4cc', weight * 0.5, 0.95, [hx - hipR, hy, hx, hy - hipR, hx + hipR, hy, hx, hy + hipR],
        true, '#0c1216');
      const footR = Math.max(0.8, weight * 0.55);
      line(leg.target ? (gripping ? accent : '#9ed5c5') : '#aabbc4', weight * 0.5, 0.95,
        [fx - footR, fy, fx, fy - footR, fx + footR, fy, fx, fy + footR], true, '#0c1216');
    }
    const mixHex = (a, b, t) => {
      const pa = [1, 3, 5].map(i => parseInt(a.slice(i, i + 2), 16));
      const pb = [1, 3, 5].map(i => parseInt(b.slice(i, i + 2), 16));
      const mixed = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
      return '#' + mixed.map(v => v.toString(16).padStart(2, '0')).join('');
    };
    const kind = spider.metabolism && spider.metabolism.kind;
    const warm = kind === 'pigmented';
    const q = unit * Crawler.fx.qScale;
    const uOff = 0.971 * q;
    const pt = (u, v) => [x + ox + (u * q + uOff) * c - v * q * s, y + oy + (u * q + uOff) * s + v * q * c];
    const poly = (coords, stroke, fill, close, width, alpha) => {
      const point = [];
      for (let i = 0; i < coords.length; i += 2) {
        const p = pt(coords[i], coords[i+1]);
        point.push(p[0], p[1]);
      }
      line(stroke, width, alpha, point, close, fill);
    };
    const thoraxFill = metaAlpha > 0.02 ? mixHex('#101820', warm ? '#e8b063' : spider.metabolicInk, 0.52 * metaAlpha) : '#101820';
    const abdomenFill = metaAlpha > 0.02 ? mixHex('#101820', warm ? '#ec87bf' : spider.metabolicInk, 0.58 * metaAlpha) : '#101820';
    const seamOn = seamAlpha > 0;
    const edgeColor = seamOn ? seamColor : '#d3dfe6';
    const edgeAlpha = seamOn ? 0.72 + 0.28 * seamAlpha : 0.95;
    poly(SQ_FILL, '', thoraxFill, true, 1, 1);
    poly(HEX_FILL, '', abdomenFill, true, 1, 1);
    poly(SQ_OUT, edgeColor, '', false, weight * 1.05, edgeAlpha);
    poly(HEX_OUT, edgeColor, '', false, weight * 1.05, edgeAlpha);
    poly(SEAM, seamOn ? seamColor : '#9fb0ba', '', false, weight * (seamOn ? 1.35 : 0.85), seamOn ? 0.72 + 0.28 * seamAlpha : 0.85);
    const fxTuples = { n: 0, v: 0 };
    const dot = (px, py, r, color, alpha) => {
      line('#080a0c', 1, Math.min(1, alpha * 1.2), [px - r, py, px, py - r, px + r, py, px, py + r], true, '#0b1013');
      line(color, 0.9, alpha, [px - r * 0.6, py, px, py - r * 0.6, px + r * 0.6, py, px, py + r * 0.6], true);
      fxTuples.n += 2; fxTuples.v += 8;
    };
    const hexOut = (cx, cy, r, color, alpha, rot) => {
      if (alpha <= 0.02 || r <= 0.5) return;
      const pts = [];
      for (let i = 0; i < 6; i++) {
        const a = rot + Math.PI / 3 * i;
        pts.push(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      }
      line(color, weight * 0.9, alpha, pts, true);
      fxTuples.n++; fxTuples.v += 6;
    };
    const arcStroke = (cx, cy, r, a0, a1, color, width, alpha, steps) => {
      if (alpha <= 0.02) return;
      const pts = [];
      for (let i = 0; i <= steps; i++) {
        const a = a0 + (a1 - a0) * (i / steps);
        pts.push(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      }
      line(color, width, alpha, pts);
      fxTuples.n++; fxTuples.v += steps + 1;
    };
    const elapsed = spider.metabolism ? scene.time - spider.metabolism.start : 0;
    const act = (k, span) => Crawler.limit((elapsed - 0.25 - k * span) / 0.25, 0, 1);
    if (kind && seamAlpha > 0.03) {
      for (let orbit = 0; orbit < 2; orbit++) {
        const radius = q * (4.25 + orbit * 0.72);
        const start = scene.time * (orbit ? -0.24 : 0.18) + orbit * 1.15;
        const sweep = Math.PI * (1.42 + orbit * 0.12);
        arcStroke(x + ox, y + oy, radius, start, start + sweep, spider.metabolicInk,
          weight * (orbit ? 1.25 : 1.75), seamAlpha * (orbit ? 0.62 : 0.84), 10);
        const marker = start + sweep * (0.35 + 0.12 * Math.sin(scene.time * 0.8 + orbit));
        const mr = radius + weight * 1.5;
        hexOut(x + ox + Math.cos(marker) * radius, y + oy + Math.sin(marker) * radius,
          Math.max(2, weight * 1.4), orbit ? '#f2d7a0' : spider.metabolicInk,
          seamAlpha * 0.95, marker);
        arcStroke(x + ox, y + oy, mr, marker - 0.10, marker + 0.10,
          '#f2e7cf', weight * 1.1, seamAlpha * 0.85, 3);
      }
    }
    const routeOf = () => {
      const pts = [];
      const it = spider.intake;
      if (it && it.leg && it.leg.solution && it.leg.solution.length === 4) {
        const [kx, ky, fx2, fy2] = it.leg.solution;
        if (it.origin) pts.push([it.origin[0], it.origin[1]]);
        pts.push([fx2, fy2], [kx, ky], [it.leg.hip.x + ox, it.leg.hip.y + oy]);
      } else if (it) pts.push([it.x, it.y]);
      pts.push([x + ox, y + oy]);
      return pts;
    };
    const along = (route, f) => {
      if (route.length === 1) return route[0];
      let total = 0;
      const lens = [];
      for (let i = 1; i < route.length; i++) {
        const l = Math.hypot(route[i][0] - route[i-1][0], route[i][1] - route[i-1][1]);
        lens.push(l); total += l;
      }
      let d = Crawler.limit(f, 0, 1) * total;
      for (let i = 0; i < lens.length; i++) {
        if (d <= lens[i]) {
          const t = lens[i] ? d / lens[i] : 0;
          return [route[i][0] + (route[i+1][0] - route[i][0]) * t,
            route[i][1] + (route[i+1][1] - route[i][1]) * t];
        }
        d -= lens[i];
      }
      return route[route.length - 1];
    };
    if (spider.intake && scene.time < spider.intake.until) {
      const it = spider.intake;
      const p = Crawler.limit(1 - (it.until - scene.time) / Crawler.fx.intakeDuration, 0, 1);
      const route = routeOf();
      for (let k = 0; k < Crawler.fx.intakeDots; k++) {
        const sPos = p * 1.2 - k * 0.1;
        if (sPos <= 0.02 || sPos > 1) continue;
        const [ix, iy] = along(route, sPos);
        dot(ix, iy, Math.max(1.1, weight * (1.35 - k * 0.2)), it.ink, (1 - k * 0.22) * 0.95);
      }
    }
    if (kind && seamAlpha > 0.03 && spider.metabolicInk) {
      const ink = spider.metabolicInk;
      if (kind === 'energized') {
        const walk = [0, 0], walk2 = [0, 0];
        for (let k = 0; k < 6; k++) {
          const ramp = act(k, 0.06);
          if (ramp <= 0) continue;
          const phase = (scene.time * 0.16 + k / 6) % 1;
          let d = phase * 8, i = Math.min(7, Math.floor(d));
          const f = d - i;
          const ax = PERIM[i][0] + (PERIM[i+1][0] - PERIM[i][0]) * f;
          const ay = PERIM[i][1] + (PERIM[i+1][1] - PERIM[i][1]) * f;
          let d2 = ((phase + 0.05) % 1) * 8, j = Math.min(7, Math.floor(d2));
          const f2 = d2 - j;
          const bx = PERIM[j][0] + (PERIM[j+1][0] - PERIM[j][0]) * f2;
          const by = PERIM[j][1] + (PERIM[j+1][1] - PERIM[j][1]) * f2;
          const p1 = pt(ax, ay), p2 = pt(bx, by);
          line(k % 3 === 0 ? '#c9f6fb' : ink, weight * 1.4, 0.85 * seamAlpha * ramp,
            [p1[0], p1[1], p2[0], p2[1]]);
          fxTuples.n++; fxTuples.v += 2;
        }
        for (let arc = 0; arc < 2; arc++) {
          const ramp = act(3 + arc, 0.09);
          if (ramp <= 0) continue;
          const r = q * (3.3 + arc * 0.85) + Math.sin(scene.time * 1.2 + arc * 2) * q * 0.12;
          const sweep = 1.9, base = angle + Math.PI - sweep / 2 + arc * 0.14;
          arcStroke(x, y, r, base, base + sweep, ink, weight * 1.1, 0.7 * seamAlpha * ramp, 5);
          for (let d = 0; d < 3; d++) {
            const dp = (scene.time * 0.32 + d / 3 + arc * 0.45) % 1;
            const da = base + sweep * dp;
            dot(x + Math.cos(da) * (r + weight), y + Math.sin(da) * (r + weight),
              Math.max(1.1, weight * 0.95), ink, 0.9 * seamAlpha * ramp);
          }
        }
      } else if (kind === 'weighted') {
        for (let k = 0; k < 3; k++) {
          const ramp = act(k, 0.12);
          if (ramp <= 0) continue;
          const cyc = (scene.time * 0.42 + k * 0.34) % 1;
          const drop = q * (1.3 + cyc * 2.1);
          const w = q * (2.3 - k * 0.45);
          const cy = y + oy + drop;
          for (let part = 0; part < 2; part++) {
            const a0 = Math.PI * (0.72 + part * 0.31), a1 = a0 + Math.PI * 0.17;
            arcStroke(x + ox, cy, w, a0, a1, ink, weight * 1.1,
              (1 - cyc) * 0.7 * seamAlpha * ramp, 2);
          }
        }
        const ripples = spider.ripples || [];
        for (const rp of ripples) {
          const t = (scene.time - rp.start) / Crawler.fx.rippleLife;
          if (t < 0 || t > 1 || !rp.leg) continue;
          const r = unit * (0.1 + 0.34 * Crawler.ease(t));
          const cxr = rp.leg.foot.x, cyr = rp.leg.foot.y;
          const pts = [];
          for (let i = 0; i < 8; i++) {
            const a = Math.PI / 4 * i;
            pts.push(cxr + Math.cos(a) * r, cyr + Math.sin(a) * r * 0.45);
          }
          line(ink, weight * 0.8, (1 - t) * 0.55 * seamAlpha, pts, true);
          fxTuples.n++; fxTuples.v += 8;
        }
        for (let k = 0; k < 3; k++) {
          const ramp = act(k + 2, 0.1);
          if (ramp <= 0) continue;
          const cyc = (scene.time * 0.2 + k * 0.37) % 1;
          const base = pt(-1.732 + (k - 1) * 0.55, (k - 1) * 0.7);
          hexOut(base[0], base[1] + cyc * q * 1.4, Math.max(1.6, q * (0.52 - cyc * 0.2)),
            ink, (1 - cyc) * 0.65 * seamAlpha * ramp, k * 0.5);
        }
      } else if (kind === 'focused') {
        const route = routeOf();
        let prev = null;
        for (let k = 0; k < 6; k++) {
          const ramp = act(k, 0.11);
          if (ramp <= 0) continue;
          const [nx, ny] = along(route, 0.1 + 0.85 * (k / 5));
          if (prev && ramp > 0.5) {
            line(ink, weight * 0.8, 0.6 * seamAlpha * ramp, [prev[0], prev[1], nx, ny]);
            fxTuples.n++; fxTuples.v += 2;
          }
          dot(nx, ny, Math.max(1.1, weight * 0.9), k % 2 ? '#b7f0c5' : ink, 0.9 * seamAlpha * ramp);
          prev = [nx, ny];
        }
        const corners = [[2, -1], [2, 1], [0, 1], [0, -1]];
        for (let k = 0; k < 4; k++) {
          const ramp = act(3 + k, 0.13);
          if (ramp <= 0) continue;
          const p = pt(corners[k][0], corners[k][1]);
          dot(p[0], p[1], Math.max(1.1, weight * 0.85), ink, 0.85 * seamAlpha * ramp);
        }
        for (const legIdx of [0, 4]) {
          const ramp = act(6, 0.14);
          if (ramp <= 0) break;
          const leg = spider.legs[legIdx];
          dot(leg.hip.x + ox, leg.hip.y + oy, Math.max(1.1, weight * 0.85), ink, 0.8 * seamAlpha * ramp);
        }
      } else if (kind === 'pigmented') {
        const route = routeOf();
        const origin = route[0], goal = pt(-1.732, 0);
        const scale = unit / 90;
        for (let k = 0; k < 8; k++) {
          const ramp = act(k, 0.06);
          if (ramp <= 0) continue;
          const stream = k % 2;
          const t = (scene.time * 0.26 + k * 0.125) % 1;
          const mx = (origin[0] + goal[0]) / 2 + (stream ? 34 : -30) * scale;
          const my = (origin[1] + goal[1]) / 2 + (stream ? -20 : 24) * scale;
          const it = 1 - t;
          const hx = it * it * origin[0] + 2 * it * t * mx + t * t * goal[0];
          const hy = it * it * origin[1] + 2 * it * t * my + t * t * goal[1];
          const fade = t > 0.82 ? (1 - t) / 0.18 : 1;
          hexOut(hx, hy, Math.max(1.5, q * (stream ? 0.55 : 0.36)),
            stream ? '#ec87bf' : '#d8a06b', 0.8 * seamAlpha * ramp * fade, k * 0.42);
        }
        for (let a = 0; a < 2; a++) {
          const ramp = act(4 + a, 0.1);
          if (ramp <= 0) continue;
          const r = q * (3.5 + a * 0.7);
          const sweep = 0.75, base = angle + Math.PI - 0.4 + a * 1.15;
          arcStroke(x, y, r, base, base + sweep, a ? '#d8a06b' : ink, weight * 1.0,
            0.55 * seamAlpha * ramp, 3);
        }
      }
    }
    if (scene.lastFx) {
      scene.lastFx.tuples += fxTuples.n;
      scene.lastFx.vertices += fxTuples.v;
    }
  }
  return paths;
};

Crawler.effects = (scene) => {
  const palette = Crawler.palette;
  const affected = [];
  for (const spider of scene.spiders) {
    const t = spider.target;
    if (!scene.valid(t) || !['INSPECT', 'ATTACH', 'EXTRACT'].includes(spider.state)) continue;
    const word = scene.wordFor(t);
    if (word) {
      affected.push([t.id, t.left + word.dx, t.top + word.dy, word.w, word.h, word.ink, false]);
    } else {
      affected.push([t.id, t.left, t.top, t.w, t.h, spider.color || palette[spider.ink], false]);
    }
  }
  for (const grip of scene.grips) {
    const target = grip.target;
    if (!target || !scene.isImage(target)) continue;
    const age = Crawler.limit((scene.time - grip.start) / grip.life, 0, 1);
    affected.push([target.id, target.left, target.top, target.w, target.h,
      grip.ink, false, 1 - age, true, age]);
  }
  const flying = [];
  for (const f of scene.fragments) {
    const target = f.target;
    const age = (scene.time - f.start) / f.life;
    const alpha = Crawler.limit((1 - age) * 2.8, 0, 1);
    const left = target.left + f.dx, top = target.top + f.dy;
    affected.push([target.id, left, top, f.ww || target.w, f.wh || target.h, f.ink, true,
      Crawler.limit((1.07-age)*1.6,0,0.77)]);
    if (age >= 1) continue;
    const jump = Crawler.ease(Math.min(1, age * 7));
    const drift = age * (2 - age);
    const intensity = scene.options.glitch === 'strong' ? 1.8 : 1;
    const pulse = scene.options.glitch !== 'off' && age < 0.18 ? Math.floor(age * 69) % 4 : 0;
    const glitch = pulse === 1 || pulse === 3 ? pulse * intensity : 0;
    flying.push([f.id, f.text, left + drift * (f.dxdrift || 0) + glitch,
      top + drift * (f.dydrift || 0) - jump * 6, 1 + jump * ((f.zoom || 1.5)-1), f.turn * drift,
      alpha, f.ink, glitch, f.font || 0]);
  }
  return [affected, flying];
};

Crawler.nativeDocument = scene => scene.sections.map(section => section.rows.flat().map(t =>
  [t.text, t.kind, t.left, t.top]));
