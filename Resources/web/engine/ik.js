'use strict';

Crawler.solve = (hx, hy, fx, fy, upper, lower, bend, out = []) => {
  const dx = fx - hx;
  const dy = fy - hy;
  const distance = Math.hypot(dx, dy);
  const ux = distance > 1e-8 ? dx / distance : 1;
  const uy = distance > 1e-8 ? dy / distance : 0;
  const length = Crawler.limit(distance, Math.abs(upper - lower) + 0.0001, upper + lower - 0.0001);
  const along = (upper * upper - lower * lower + length * length) / (2 * length);
  const across = Math.sqrt(Math.max(0, upper * upper - along * along)) * bend;
  out[0] = hx + along * ux - across * uy;
  out[1] = hy + along * uy + across * ux;
  out[2] = hx + length * ux;
  out[3] = hy + length * uy;
  return out;
};
