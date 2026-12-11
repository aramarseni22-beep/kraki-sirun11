// Խաղի սերվերային տրամաբանություն (authoritative)
import { PLAYER, WEAPONS, ABILITIES, ULT, ECON, SHOP, BOMB, ROUND, UPGRADES } from '../shared/config.js';
import { SPAWNS, MAP, MAP_COUNT, setMap } from '../shared/map.js';
import { stepPlayer, stepGrenade } from '../shared/physics.js';
import { dirFrom, rayWorld, rayPlayer } from '../shared/geometry.js';
import { createPlayer, cleanName } from './player.js';
import { Bots } from './bots.js';
import { runCommand } from './commands.js';

const RESPAWN = 3;
const BOT_NAMES = ['Մաշա', 'Արամ', 'Լիլիթ', 'Նարեկ', 'Անի', 'Տիգրան', 'Մարի', 'Հայկ'];

export class Game {
  constructor() {
    this.players = new Map();
    this.nextId = 1;
    this.bots = new Bots(this);
    this.grenades = []; this.nextGid = 1;
    this.round = { n: 0, phase: 'warm', t: ROUND.warmup, map: Math.floor(Math.random() * MAP_COUNT), winner: null };
    setMap(this.round.map);
    this.last = this.now();
  }

  now() { return performance.now() / 1000; }

  // ---------- ցանց ----------
  send(p, msg) { if (p.ws && p.ws.readyState === 1) p.ws.send(JSON.stringify(msg)); }
  broadcast(msg) { const s = JSON.stringify(msg); for (const p of this.players.values()) if (p.ws?.readyState === 1) p.ws.send(s); }

  // ---------- խաղացողներ ----------
  addPlayer(ws, name) {
    const p = createPlayer(this.nextId++, cleanName(name), { ws });
    this.players.set(p.id, p);
    this.respawn(p);
    this.send(p, { t: 'welcome', id: p.id, map: this.round.map });
    this.broadcast({ t: 'chat', sys: true, key: 'joined', args: { n: p.name } });
    return p;
  }
  addBot() {
    const used = new Set([...this.players.values()].map((q) => q.name));
    const name = BOT_NAMES.find((n) => !used.has(n)) || 'Բոտ' + this.nextId;
    const b = createPlayer(this.nextId++, name, { bot: true });
    this.players.set(b.id, b);
    this.respawn(b);
    return b;
  }
  removePlayer(id) {
    const p = this.players.get(id);
    if (!p) return;
    this.players.delete(id);
    if (!p.bot) this.broadcast({ t: 'chat', sys: true, key: 'left', args: { n: p.name } });
  }

  respawn(p) {
    let best = SPAWNS[0], bestD = -1;
    for (const s of SPAWNS.slice().sort(() => Math.random() - 0.5).slice(0, 5)) {
      let d = 1e9;
      for (const q of this.players.values()) if (q !== p && q.alive) d = Math.min(d, Math.hypot(q.x - s[0], q.z - s[1]));
      if (d > bestD) { bestD = d; best = s; }
    }
    Object.assign(p, { x: best[0], z: best[1], y: 0, vx: 0, vy: 0, vz: 0, dashT: 0, dashCd: 0 });
    p.hp = this.maxHp(p); p.armor = 0; p.shield = 0; p.shieldT = 0; p.healT = 0;
    p.cd.heal = 0; p.cd.shield = 0; p.reloadT = 0; p.alive = true; p.protectT = 3;
    for (const w of p.weapons) p.ammo[w] = WEAPONS[w].mag;
    p.cur = p.weapons.includes(p.cur) ? p.cur : 'pistol';
    p.bombs = Math.max(p.bombs, BOMB.start);
  }

  maxHp(p) { return PLAYER.maxHp + (p.up?.hp || 0) * UPGRADES.hp.add; }
  cdMul(p) { return 1 - (p.up?.cd || 0) * UPGRADES.cd.mul; }

  // ---------- մուտք ----------
  input(p, i) {
    if (i.seq) p.lastSeq = i.seq;
    if (!p.alive) return;
    const dt = Math.min(Math.max(+i.dt || 0, 0), 0.06);
    stepPlayer(p, i, dt);
    if (i.slot) this.switchWeapon(p, i.slot);
    if (i.reload) this.startReload(p);
    if (i.heal) this.useHeal(p);
    if (i.shield) this.useShield(p);
    if (i.ult) this.useUlt(p);
    if (i.bomb) this.throwBomb(p);
    if (i.fire) this.tryFire(p);
    p.fireHeld = !!i.fire;
  }

  // ---------- զենք ----------
  switchWeapon(p, slot) {
    const w = p.weapons[slot - 1];
    if (!w || w === p.cur) return;
    p.cur = w; p.reloadT = 0; p.nextFire = this.now() + 0.25;
  }
  startReload(p) {
    const w = WEAPONS[p.cur];
    if (p.reloadT > 0 || p.ammo[p.cur] >= w.mag) return;
    p.reloadT = w.reload * (1 - (p.up?.reload || 0) * UPGRADES.reload.mul);
  }
  tryFire(p) {
    const w = WEAPONS[p.cur], now = this.now();
    if (p.reloadT > 0 || now < p.nextFire) return;
    if (!w.auto && p.fireHeld) return;
    if (p.ammo[p.cur] <= 0) { this.startReload(p); return; }
    p.ammo[p.cur]--;
    p.nextFire = now + 60 / w.rpm;
    const o = { x: p.x, y: p.y + PLAYER.eye, z: p.z };
    for (let n = 0; n < w.pellets; n++) {
      const d = dirFrom(p.yaw + (Math.random() - 0.5) * 2 * w.spread, p.pitch + (Math.random() - 0.5) * 2 * w.spread);
      this.shoot(p, w, o, d);
    }
    if (p.ammo[p.cur] <= 0) this.startReload(p);
  }
  shoot(p, w, o, d) {
    let bt = rayWorld(o, d, w.range), hit = null;
    for (const q of this.players.values()) {
      if (q === p || !q.alive) continue;
      const h = rayPlayer(o, d, q, bt);
      if (h && h.t < bt) { bt = h.t; hit = { q, head: h.head }; }
    }
    this.broadcast({ t: 'shot', id: p.id, w: p.cur, o: [o.x, o.y, o.z], e: [o.x + d.x * bt, o.y + d.y * bt, o.z + d.z * bt], hit: !!hit });
    if (hit) this.damage(hit.q, w.damage * (1 + (p.up?.dmg || 0) * UPGRADES.dmg.mul) * (hit.head ? 2 : 1), p, hit.head, p.cur);
  }

  // ---------- վնաս ու մահ ----------
  damage(victim, amount, attacker, head, weapon) {
    if (!victim.alive || victim.protectT > 0 || this.round.phase !== 'live') return;
    let d = amount;
    if (victim.shield > 0) { const a = Math.min(victim.shield, d); victim.shield -= a; d -= a; }
    if (d > 0 && victim.armor > 0) { const a = Math.min(victim.armor, d * 0.5); victim.armor -= a; d -= a; }
    victim.hp -= d;
    if (attacker !== victim) {
      attacker.coins += amount * ECON.perDamage;
      attacker.ult = Math.min(ULT.max, attacker.ult + amount * ULT.perDamage);
      this.send(attacker, { t: 'hit', head, kill: victim.hp <= 0 });
      this.send(victim, { t: 'dmg', x: attacker.x, z: attacker.z });
    }
    if (victim.hp <= 0) this.kill(victim, attacker, weapon, head);
  }
  kill(v, k, weapon, head) {
    v.alive = false; v.hp = 0; v.deadAt = this.now(); v.deaths++; v.fireHeld = false;
    if (k !== v) {
      k.kills++; k.coins += ECON.kill + (head ? ECON.headshot : 0);
      k.ult = Math.min(ULT.max, k.ult + ULT.perKill);
    }
    this.broadcast({ t: 'kill', killer: k.name, victim: v.name, weapon, head: !!head, vid: v.id, kid: k.id });
  }

  // ---------- կարողություններ ----------
  useHeal(p) {
    if (!p.alive || p.cd.heal > 0) return;
    p.cd.heal = ABILITIES.heal.cd * this.cdMul(p); p.healT = ABILITIES.heal.time;
    this.broadcast({ t: 'fx', k: 'heal', id: p.id });
  }
  useShield(p) {
    if (!p.alive || p.cd.shield > 0) return;
    p.cd.shield = ABILITIES.shield.cd * this.cdMul(p); p.shield = ABILITIES.shield.amount; p.shieldT = ABILITIES.shield.time;
    this.broadcast({ t: 'fx', k: 'shield', id: p.id });
  }
  useUlt(p) {
    if (!p.alive || p.ult < ULT.max) return;
    p.ult = 0;
    this.broadcast({ t: 'fx', k: 'nova', x: p.x, y: p.y, z: p.z, r: ULT.radius });
    for (const q of [...this.players.values()]) {
      if (q === p || !q.alive) continue;
      const dist = Math.hypot(q.x - p.x, q.z - p.z);
      if (dist < ULT.radius) this.damage(q, ULT.damage * (1 - (dist / ULT.radius) * 0.5), p, false, 'ult');
    }
  }

  // ---------- ռումբեր ----------
  throwBomb(p) {
    const now = this.now();
    if (!p.alive || p.bombs <= 0 || now < p.nextBomb) return;
    p.bombs--; p.nextBomb = now + BOMB.cooldown;
    const d = dirFrom(p.yaw, p.pitch + 0.12);
    const gr = { gid: this.nextGid++, owner: p.id, t: 0, x: p.x + d.x * 0.5, y: p.y + PLAYER.eye - 0.1, z: p.z + d.z * 0.5,
      vx: d.x * BOMB.speed + p.vx * 0.5, vy: d.y * BOMB.speed + 2.5, vz: d.z * BOMB.speed + p.vz * 0.5 };
    this.grenades.push(gr);
    this.broadcast({ t: 'bomb', gid: gr.gid, id: p.id, o: [gr.x, gr.y, gr.z], v: [gr.vx, gr.vy, gr.vz] });
  }
  explode(gr) {
    this.broadcast({ t: 'boom', gid: gr.gid, x: gr.x, y: gr.y, z: gr.z, r: BOMB.radius });
    const owner = this.players.get(gr.owner);
    for (const q of [...this.players.values()]) {
      if (!q.alive) continue;
      const dx = q.x - gr.x, dy = q.y + 1 - gr.y, dz = q.z - gr.z, dist = Math.hypot(dx, dy, dz);
      if (dist >= BOMB.radius) continue;
      const o = { x: gr.x, y: gr.y + 0.1, z: gr.z }, dir = { x: dx / dist, y: dy / dist, z: dz / dist };
      if (dist > 0.6 && rayWorld(o, dir, dist) < dist - 0.4) continue; // պատը պաշտպանում է
      let dmg = BOMB.damage * (1 - (dist / BOMB.radius) * 0.85);
      if (q === owner) dmg *= 0.5;
      this.damage(q, dmg, owner || q, false, 'bomb');
    }
  }

  // ---------- խանութ ----------
  buy(p, id, silent = false) {
    const item = SHOP.find((s) => s.id === id);
    const reply = (ok, key, args) => { if (!silent) this.send(p, { t: 'buy', ok, key, args }); };
    if (!item) return reply(false, 'unknownItem');
    if (p.coins < item.price) return reply(false, 'noMoney');
    switch (item.type) {
      case 'weapon':
        if (!p.weapons.includes(item.ref)) p.weapons.push(item.ref);
        p.ammo[item.ref] = WEAPONS[item.ref].mag; p.cur = item.ref; p.reloadT = 0; break;
      case 'armor': if (p.armor >= 50) return reply(false, 'armorFull'); p.armor = 50; break;
      case 'armor2': if (p.armor >= 100) return reply(false, 'armorFull'); p.armor = 100; break;
      case 'medkit': if (p.hp >= this.maxHp(p)) return reply(false, 'hpFull'); p.hp = Math.min(this.maxHp(p), p.hp + 50); break;
      case 'heal': if (p.hp >= this.maxHp(p)) return reply(false, 'hpFull'); p.hp = this.maxHp(p); break;
      case 'bombs': if (p.bombs >= BOMB.max) return reply(false, 'bombsFull'); p.bombs = Math.min(BOMB.max, p.bombs + item.n); break;
      case 'ult': p.ult = ULT.max; break;
      case 'up': {
        p.up ||= { dmg: 0, reload: 0, cd: 0, hp: 0 };
        if (p.up[item.up] >= UPGRADES[item.up].max) return reply(false, 'maxLevel');
        p.up[item.up]++;
        if (item.up === 'hp') p.hp += UPGRADES.hp.add;
        break;
      }
    }
    p.coins -= item.price;
    reply(true, 'bought', { item: item.id });
  }

  chat(p, text) {
    text = String(text || '').slice(0, 140).trim();
    if (!text) return;
    if (text[0] === '/') return runCommand(this, p, text);
    this.broadcast({ t: 'chat', from: p.name, text });
  }

  // ---------- ցիկլ ----------
  tick() {
    const now = this.now(), dt = Math.min(0.2, now - this.last);
    this.last = now;
    this.bots.ensure();
    for (let i = this.grenades.length - 1; i >= 0; i--) {
      const gr = this.grenades[i]; stepGrenade(gr, dt); gr.t += dt;
      if (gr.t >= BOMB.fuse) { this.grenades.splice(i, 1); this.explode(gr); }
    }
    for (const p of this.players.values()) {
      if (p.bot && p.alive) this.bots.think(p, dt);
      if (!p.alive) { if (now - p.deadAt > RESPAWN) this.respawn(p); continue; }
      p.protectT = Math.max(0, (p.protectT || 0) - dt);
      p.cd.heal = Math.max(0, p.cd.heal - dt);
      p.cd.shield = Math.max(0, p.cd.shield - dt);
      if (p.healT > 0) { p.healT -= dt; p.hp = Math.min(this.maxHp(p), p.hp + (ABILITIES.heal.amount / ABILITIES.heal.time) * dt); }
      if (p.shieldT > 0) { p.shieldT -= dt; if (p.shieldT <= 0) p.shield = 0; }
      if (p.reloadT > 0) { p.reloadT -= dt; if (p.reloadT <= 0) { p.reloadT = 0; p.ammo[p.cur] = WEAPONS[p.cur].mag; } }
    }
    this.updateRound(dt);
    this.snapshot(now);
  }

  // ---------- ռաունդներ ----------
  updateRound(dt) {
    const R = this.round; R.t -= dt;
    const humans = [...this.players.values()].filter((p) => !p.bot).length;
    if (R.phase === 'warm') {
      if (R.t <= 0) this.startRound();
    } else if (R.phase === 'live') {
      const top = this.ranking()[0];
      if (R.t <= 0 || (top && top.kills >= ROUND.killLimit)) this.endRound();
    } else if (R.phase === 'end') {
      if (R.t <= 0) this.nextRound();
    }
    if (humans === 0 && R.phase === 'live') { R.phase = 'warm'; R.t = ROUND.warmup; }
  }
  ranking() { return [...this.players.values()].sort((a, b) => b.kills - a.kills || a.deaths - b.deaths); }
  startRound() {
    const R = this.round; R.phase = 'live'; R.t = ROUND.time; R.n++; R.winner = null;
    for (const p of this.players.values()) {
      p.kills = 0; p.deaths = 0; p.up = { dmg: 0, reload: 0, cd: 0, hp: 0 }; p.armor = 0; p.ult = 0; p.bombs = BOMB.start;
      p.weapons = ['pistol']; p.cur = 'pistol'; p.ammo = { pistol: WEAPONS.pistol.mag }; p.coins = Math.max(p.coins, ECON.start);
      this.respawn(p);
    }
    this.grenades.length = 0;
    this.broadcast({ t: 'round', phase: 'live', n: R.n });
  }
  endRound() {
    const R = this.round, rank = this.ranking();
    R.phase = 'end'; R.t = ROUND.end;
    const top = rank[0], tie = rank[1] && rank[1].kills === top?.kills && rank[1].deaths === top.deaths;
    R.winner = top && !tie ? top.name : null;
    for (const p of rank) p.coins += ROUND.baseBonus + (p === top && !tie ? ROUND.winBonus : 0);
    this.broadcast({ t: 'roundEnd', winner: R.winner, board: rank.slice(0, 5).map((p) => [p.name, p.kills, p.deaths, p.bot ? 1 : 0]) });
  }
  nextRound() {
    const R = this.round; R.map = (R.map + 1) % MAP_COUNT; setMap(R.map);
    R.phase = 'warm'; R.t = ROUND.warmup; this.grenades.length = 0;
    for (const p of this.players.values()) { p.protectT = 0; this.respawn(p); }
    this.broadcast({ t: 'map', i: R.map });
  }

  snapshot(now) {
    const list = [...this.players.values()].map((p) => ({
      id: p.id, n: p.name, b: p.bot ? 1 : 0, x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2),
      yaw: +p.yaw.toFixed(3), pitch: +p.pitch.toFixed(3), hp: Math.round(p.hp), sh: p.shield > 0 || p.protectT > 0 ? 1 : 0,
      w: p.cur, a: p.alive ? 1 : 0, k: p.kills, d: p.deaths, c: Math.floor(p.coins),
    }));
    for (const p of this.players.values()) {
      if (!p.ws) continue;
      this.send(p, {
        t: 'snap', ts: now, players: list, rd: { ph: this.round.phase, left: Math.max(0, this.round.t), n: this.round.n, map: this.round.map, kl: ROUND.killLimit, win: this.round.winner },
        you: {
          seq: p.lastSeq, alive: p.alive, x: p.x, y: p.y, z: p.z, vx: p.vx, vy: p.vy, vz: p.vz,
          dashT: p.dashT, dashCd: p.dashCd, dx: p.dx, dz: p.dz,
          hp: p.hp, maxHp: this.maxHp(p), up: p.up || null, bombs: p.bombs, armor: p.armor, shield: p.shield, cd: [p.cd.heal, p.cd.shield], ult: p.ult,
          coins: Math.floor(p.coins), weapons: p.weapons, cur: p.cur, ammo: p.ammo[p.cur], reload: p.reloadT,
          respawn: p.alive ? 0 : Math.max(0, RESPAWN - (now - p.deadAt)),
        },
      });
    }
  }
}
