// Ճառագայթների հատումներ (hitscan)
import { BOXES } from './map.js';
import { PLAYER } from './config.js';

export function dirFrom(yaw, pitch) {
  const cp = Math.cos(pitch);
  return { x: -Math.sin(yaw) * cp, y: Math.sin(pitch), z: -Math.cos(yaw) * cp };
}

// Վերադարձնում է մոտակա հատման t-ն (կամ maxT, եթե չկա)
export function rayWorld(o, d, maxT) {
  let best = maxT;
  const oo = [o.x, o.y, o.z], dd = [d.x, d.y, d.z];
  for (const b of BOXES) {
    const min = [b.x - b.w / 2, 0, b.z - b.d / 2], max = [b.x + b.w / 2, b.h, b.z + b.d / 2];
    let t0 = 0, t1 = best, ok = true;
    for (let i = 0; i < 3; i++) {
      if (Math.abs(dd[i]) < 1e-9) {
        if (oo[i] < min[i] || oo[i] > max[i]) { ok = false; break; }
      } else {
        let a = (min[i] - oo[i]) / dd[i], c = (max[i] - oo[i]) / dd[i];
        if (a > c) [a, c] = [c, a];
        t0 = Math.max(t0, a); t1 = Math.min(t1, c);
        if (t0 > t1) { ok = false; break; }
      }
    }
    if (ok && t0 < best) best = t0;
  }
  if (d.y < 0) { const tg = -o.y / d.y; if (tg > 0 && tg < best) best = tg; }
  return best;
}

// Ճառագայթ ընդդեմ խաղացողի (ուղղահայաց գլան)
export function rayPlayer(o, d, q, maxT) {
  const r = PLAYER.radius, ox = o.x - q.x, oz = o.z - q.z;
  const a = d.x * d.x + d.z * d.z;
  if (a < 1e-9) return null;
  const b = ox * d.x + oz * d.z, c = ox * ox + oz * oz - r * r, disc = b * b - a * c;
  if (disc < 0) return null;
  const s = Math.sqrt(disc);
  let t = (-b - s) / a;
  if (t < 0) { t = (-b + s) / a; if (t < 0) return null; }
  if (t > maxT) return null;
  const y = o.y + d.y * t;
  if (y < q.y || y > q.y + PLAYER.height) return null;
  return { t, head: y > q.y + PLAYER.headY };
}
