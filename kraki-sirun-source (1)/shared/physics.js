// Շարժման ընդհանուր ֆիզիկա: սերվերն ու կլիենտը օգտագործում են նույն կոդը (prediction)
import { PLAYER, DASH } from './config.js';
import { BOXES, ARENA } from './map.js';

export function newBody(x = 0, z = 0) {
  return { x, y: 0, z, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, dashT: 0, dashCd: 0, dx: 0, dz: 0 };
}

export const STEP = 0.55; // մինչև այսքան բարձրությունը քայլում է առանց ցատկի (աստիճաններ)

// Խաղացողի տակի հենարանի բարձրությունը (արկղի վերին երես, որին կարող է կանգնել)
export function groundAt(p) {
  const r = PLAYER.radius; let g = 0;
  for (const b of BOXES) {
    if (b.h > p.y + STEP || b.h <= g) continue;
    const cx = Math.max(b.x - b.w / 2, Math.min(p.x, b.x + b.w / 2));
    const cz = Math.max(b.z - b.d / 2, Math.min(p.z, b.z + b.d / 2));
    if ((p.x - cx) ** 2 + (p.z - cz) ** 2 < r * r) g = b.h;
  }
  return g;
}

export function collide(p) {
  const r = PLAYER.radius;
  for (const b of BOXES) {
    if (b.h - p.y <= STEP) continue;
    const cx = Math.max(b.x - b.w / 2, Math.min(p.x, b.x + b.w / 2));
    const cz = Math.max(b.z - b.d / 2, Math.min(p.z, b.z + b.d / 2));
    const dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
    if (d2 >= r * r) continue;
    if (d2 > 1e-8) {
      const d = Math.sqrt(d2), k = (r - d) / d;
      p.x += dx * k; p.z += dz * k;
    } else {
      const ox = b.w / 2 + r - Math.abs(p.x - b.x), oz = b.d / 2 + r - Math.abs(p.z - b.z);
      if (ox < oz) p.x += (p.x >= b.x ? 1 : -1) * ox; else p.z += (p.z >= b.z ? 1 : -1) * oz;
    }
  }
  const lim = ARENA - r;
  p.x = Math.max(-lim, Math.min(lim, p.x));
  p.z = Math.max(-lim, Math.min(lim, p.z));
}

// i = { f,b,l,r,jump,dash,yaw,pitch }
export function stepPlayer(p, i, dt) {
  p.yaw = i.yaw || 0; p.pitch = i.pitch || 0;
  p.dashCd = Math.max(0, p.dashCd - dt);

  let mx = (i.r ? 1 : 0) - (i.l ? 1 : 0), mz = (i.b ? 1 : 0) - (i.f ? 1 : 0);
  const len = Math.hypot(mx, mz);
  if (len > 0) { mx /= len; mz /= len; }
  const s = Math.sin(p.yaw), c = Math.cos(p.yaw);
  const wx = mx * c + mz * s, wz = -mx * s + mz * c;

  if (i.dash && p.dashCd <= 0 && p.dashT <= 0) {
    p.dashT = DASH.time; p.dashCd = DASH.cd;
    p.dx = len > 0 ? wx : -s; p.dz = len > 0 ? wz : -c;
  }
  const grounded = p.y <= groundAt(p) + 0.001 && p.vy <= 0;
  if (p.dashT > 0) {
    p.vx = p.dx * DASH.speed; p.vz = p.dz * DASH.speed; p.dashT -= dt;
  } else {
    const k = Math.min(1, dt * (grounded ? PLAYER.accelGround : PLAYER.accelAir));
    p.vx += (wx * PLAYER.speed - p.vx) * k;
    p.vz += (wz * PLAYER.speed - p.vz) * k;
  }
  if (i.jump && grounded) p.vy = PLAYER.jump;
  p.vy -= PLAYER.gravity * dt;
  p.y += p.vy * dt;
  p.x += p.vx * dt; p.z += p.vz * dt;
  collide(p);
  const gy = groundAt(p);
  if (p.y < gy) { p.y = gy; p.vy = 0; }
}

// Ռումբի (նռնակի) ֆիզիկա՝ ձգողություն, ցատկոց պատերից ու հատակից. նույն կոդը սերվերում և կլիենտում
export function stepGrenade(g, dt) {
  g.vy -= 20 * dt;
  const R = 0.14, hit = (x, y, z) => {
    if (y < R) return true;
    for (const b of BOXES) if (x > b.x - b.w / 2 - R && x < b.x + b.w / 2 + R && z > b.z - b.d / 2 - R && z < b.z + b.d / 2 + R && y < b.h + R) return true;
    return false;
  };
  const nx = g.x + g.vx * dt; if (hit(nx, g.y, g.z)) g.vx *= -0.45; else g.x = nx;
  const nz = g.z + g.vz * dt; if (hit(g.x, g.y, nz)) g.vz *= -0.45; else g.z = nz;
  const ny = g.y + g.vy * dt;
  if (hit(g.x, ny, g.z)) { g.vy *= -0.4; g.vx *= 0.8; g.vz *= 0.8; if (Math.abs(g.vy) < 1) g.vy = 0; } else g.y = ny;
  if (g.y < R) g.y = R;
}
