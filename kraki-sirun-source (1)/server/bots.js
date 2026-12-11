// Բոտեր՝ ճանապարհ գտնելով (BFS ցանցով), հմտության մակարդակներով և կարողություններով
import { WEAPONS, SHOP, ABILITIES, ULT, BOMB } from '../shared/config.js';
import { BOXES, ARENA, MAP } from '../shared/map.js';
import { rayWorld } from '../shared/geometry.js';

const CELL = 2, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const DIFF = { easy: 0.55, normal: 0.8, hard: 1.0 };
const PREFER = { shotgun: 8, smg: 12, pistol: 16, magnum: 20, rifle: 22, lmg: 24, dmr: 32, sniper: 40 };
const BUY_ORDER = ['armor', 'w_smg', 'w_rifle', 'w_shotgun', 'medkit', 'w_magnum', 'armor2', 'bombs', 'w_dmr', 'up_dmg', 'w_lmg', 'w_sniper', 'up_hp', 'ult'];

// ---------- նավիգացիոն ցանց (հատակի մակարդակ) ----------
let nav = null;
function buildNav() {
  const n = Math.ceil((ARENA * 2) / CELL), blk = new Uint8Array(n * n);
  for (let gx = 0; gx < n; gx++) for (let gz = 0; gz < n; gz++) {
    const x = -ARENA + (gx + 0.5) * CELL, z = -ARENA + (gz + 0.5) * CELL;
    for (const b of BOXES) if (b.h > 0.6 && Math.abs(x - b.x) < b.w / 2 + 0.9 && Math.abs(z - b.z) < b.d / 2 + 0.9) { blk[gx * n + gz] = 1; break; }
  }
  nav = { id: MAP.id, n, blk };
}
const cellOf = (v) => Math.max(0, Math.min(nav.n - 1, Math.floor((v + ARENA) / CELL)));
const center = (g) => -ARENA + (g + 0.5) * CELL;

function nearestFree(gx, gz) {
  const { n, blk } = nav;
  if (!blk[gx * n + gz]) return [gx, gz];
  for (let r = 1; r < 6; r++) for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
    const x = gx + dx, z = gz + dz;
    if (x >= 0 && z >= 0 && x < n && z < n && !blk[x * n + z]) return [x, z];
  }
  return [gx, gz];
}
// BFS՝ վերադարձնում է կետերի ցուցակ (աշխարհի կոորդինատներով)
function findPath(sx, sz, tx, tz) {
  const { n, blk } = nav;
  const [a, b] = nearestFree(cellOf(sx), cellOf(sz)), [c, d] = nearestFree(cellOf(tx), cellOf(tz));
  const start = a * n + b, goal = c * n + d, prev = new Int32Array(n * n).fill(-1);
  prev[start] = start;
  const q = [start]; let h = 0;
  while (h < q.length) {
    const cur = q[h++]; if (cur === goal) break;
    const cx = (cur / n) | 0, cz = cur % n;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const x = cx + dx, z = cz + dz;
      if (x < 0 || z < 0 || x >= n || z >= n) continue;
      const k = x * n + z;
      if (prev[k] !== -1 || blk[k]) continue;
      if (dx && dz && (blk[(cx + dx) * n + cz] || blk[cx * n + cz + dz])) continue;
      prev[k] = cur; q.push(k);
    }
  }
  if (prev[goal] === -1) return null;
  const path = []; let k = goal;
  while (k !== start) { path.push([center((k / n) | 0), center(k % n)]); k = prev[k]; }
  return path.reverse();
}

export class Bots {
  constructor(game) { this.game = game; this.fixed = null; this.minPlayers = 8; this.difficulty = 'normal'; }

  ensure() {
    const g = this.game, all = [...g.players.values()];
    const humans = all.filter((p) => !p.bot).length, bots = all.filter((p) => p.bot);
    const want = this.fixed ?? (humans === 0 ? 0 : Math.max(0, this.minPlayers - humans));
    while (bots.length < want) bots.push(g.addBot());
    while (bots.length > want) g.removePlayer(bots.pop().id);
  }

  think(b, dt) {
    const g = this.game;
    if (!nav || nav.id !== MAP.id) buildNav();
    const ai = (b.ai ||= { skill: 0.55 + Math.random() * 0.45, path: [], pathT: 0, strafe: 1, st: 0, react: 0, lastSeen: 0, lx: b.x, lz: b.z, stuck: 0, hp: b.hp, wanderT: 0, goal: null });
    const skill = ai.skill * DIFF[this.difficulty], eye = { x: b.x, y: b.y + 1.6, z: b.z }, now = g.now();

    // թիրախ՝ տեսանելի ամենամոտը; եթե չկա՝ որսի թիրախ (մոտակա թշնամի)
    let tgt = null, vis = false, best = 55, hunt = null, huntD = 1e9;
    for (const q of g.players.values()) {
      if (q === b || !q.alive) continue;
      const d = Math.hypot(q.x - b.x, q.z - b.z);
      if (d < huntD) { huntD = d; hunt = q; }
      if (d >= best) continue;
      const v = { x: q.x - eye.x, y: q.y + 1.2 - eye.y, z: q.z - eye.z }, L = Math.hypot(v.x, v.y, v.z);
      v.x /= L; v.y /= L; v.z /= L;
      if (rayWorld(eye, v, L) >= L) { tgt = q; best = d; vis = true; }
    }
    const inp = { dt, f: false, b: false, l: false, r: false, jump: false, dash: false, fire: false, yaw: b.yaw, pitch: b.pitch * 0.9 };
    ai.st -= dt; ai.pathT -= dt; ai.react -= dt;
    const turn = (2 + 4 * skill) * dt;

    // կարողություններ
    const hurt = b.hp < ai.hp - 1; ai.hp = b.hp;
    if (vis && b.hp < 60 && b.cd.shield <= 0 && b.shield <= 0) g.useShield(b);
    if (b.hp < 50 && b.cd.heal <= 0) g.useHeal(b);
    if (vis && b.ult >= ULT.max && best < ULT.radius - 1) g.useUlt(b);
    if (vis && hurt && b.dashCd <= 0 && Math.random() < 0.4 * skill) inp.dash = true;

    if (vis && tgt) {
      if (!ai.seen) { ai.seen = true; ai.react = 0.5 - 0.35 * skill; }
      const dx = tgt.x - b.x, dz = tgt.z - b.z, dy = tgt.y + 1.25 - eye.y, hd = Math.hypot(dx, dz);
      const lead = 0.06 * skill; // թեթև կանխատեսում
      const tx = dx + tgt.vx * lead, tz = dz + tgt.vz * lead;
      const diff = wrap(Math.atan2(-tx, -tz) - b.yaw);
      inp.yaw = b.yaw + Math.max(-turn, Math.min(turn, diff));
      inp.pitch = Math.atan2(dy, hd) + (Math.random() - 0.5) * 0.14 * (1 - skill);
      if (ai.st <= 0) { ai.strafe = Math.random() < 0.5 ? -1 : 1; ai.st = 0.5 + Math.random() * 0.9; }
      inp.l = ai.strafe < 0; inp.r = ai.strafe > 0;
      const want = PREFER[b.cur] || 18;
      inp.f = hd > want * 1.2; inp.b = hd < want * 0.5;
      if (Math.random() < dt * 0.15) inp.jump = true;
      const aimOk = Math.abs(diff) < 0.06 + 0.1 * (1 - skill), w = WEAPONS[b.cur];
      if (ai.react <= 0 && aimOk && hd < w.range * 0.7) inp.fire = !(b.fireHeld && !w.auto);
      if (hd > 8 && hd < 24 && b.bombs > 0 && Math.random() < dt * 0.1 * skill) inp.bomb = true;
      ai.lastSeen = now; ai.goal = [tgt.x, tgt.z];
    } else {
      ai.seen = false;
      // ճանապարհով գնում ենք՝ դեպի որսի թիրախը կամ պատահական կետ
      if (hunt && now - ai.lastSeen > 2 && Math.random() < 0.7) ai.goal = [hunt.x, hunt.z];
      if (!ai.goal || ai.path.length === 0 && ai.pathT <= 0) {
        ai.goal = hunt && Math.random() < 0.6 ? [hunt.x, hunt.z] : [(Math.random() * 2 - 1) * (ARENA - 4), (Math.random() * 2 - 1) * (ARENA - 4)];
      }
      if (ai.pathT <= 0 && ai.goal) { ai.path = findPath(b.x, b.z, ai.goal[0], ai.goal[1]) || []; ai.pathT = 1.2; }
      while (ai.path.length && Math.hypot(ai.path[0][0] - b.x, ai.path[0][1] - b.z) < 1.4) ai.path.shift();
      if (ai.path.length) {
        const [px, pz] = ai.path[Math.min(1, ai.path.length - 1)];
        const diff = wrap(Math.atan2(-(px - b.x), -(pz - b.z)) - b.yaw);
        inp.yaw = b.yaw + Math.max(-turn * 1.5, Math.min(turn * 1.5, diff)); inp.f = Math.abs(diff) < 1.2;
      } else ai.goal = null;
      inp.pitch = 0;
      if (b.ammo[b.cur] < WEAPONS[b.cur].mag * 0.4) g.startReload(b);
    }

    // խրվելու հայտնաբերում
    ai.stuck += dt;
    if (ai.stuck > 1) {
      if (Math.hypot(b.x - ai.lx, b.z - ai.lz) < 0.8 && (inp.f || inp.l || inp.r)) { inp.jump = true; ai.pathT = 0; ai.goal = null; ai.strafe *= -1; }
      ai.lx = b.x; ai.lz = b.z; ai.stuck = 0;
    }

    // գնումներ՝ ըստ առաջնահերթության
    if (Math.random() < dt * 0.3) {
      for (const id of BUY_ORDER) {
        const item = SHOP.find((s) => s.id === id);
        if (!item || item.price > b.coins) continue;
        if (item.type === 'weapon' && b.weapons.includes(item.ref)) continue;
        if (item.type === 'armor' && b.armor >= 50) continue;
        if (item.type === 'armor2' && b.armor >= 100) continue;
        if (item.type === 'medkit' && b.hp > 60) continue;
        if (item.type === 'bombs' && b.bombs >= BOMB.max - 1) continue;
        if (item.type === 'up' && b.up[item.up] >= 1) continue;
        g.buy(b, id, true);
        if (item.type === 'weapon') b.cur = item.ref;
        break;
      }
      // լավագույն զենքի ընտրություն
      const rank = ['lmg', 'rifle', 'dmr', 'smg', 'shotgun', 'magnum', 'sniper', 'pistol'];
      const pick = rank.find((w) => b.weapons.includes(w));
      if (pick && b.cur !== pick && !vis) { b.cur = pick; b.reloadT = 0; }
    }
    g.input(b, inp);
  }
}
