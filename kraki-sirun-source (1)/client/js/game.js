// Կլիենտի հիմնական խաղային ցիկլ
import * as THREE from 'three';
import { PLAYER, WEAPONS } from '../../shared/config.js';
import { newBody, stepPlayer, stepGrenade, groundAt } from '../../shared/physics.js';
import { World } from './world.js';
import { Avatar } from './avatar.js';
import { WeaponView } from './weaponView.js';
import { Effects } from './effects.js';
import { Hud } from './hud.js';
import { Shop } from './shop.js';
import { Sound } from './audio.js';
import { Input } from './input.js';
import { Net } from './net.js';
import { Platform } from './platform.js';
import { setMap, MAP } from '../../shared/map.js';
import { Settings } from './settings.js';
import { t, fmt } from './i18n.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.settings = new Settings();
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 0.82;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(78, 1, 0.05, 600);
    this.camera.rotation.order = 'YXZ'; this.scene.add(this.camera);

    this.world = new World(this.scene, this.renderer);
    this.settings.onChange = (q) => this._applyQuality(q);
    this.fx = new Effects(this.scene);
    this.weapon = new WeaponView(this.camera);
    this.hud = new Hud();
    this.sound = new Sound();
    this.input = new Input(canvas);
    this.net = new Net();
    this.shop = new Shop(this.net, this.sound);

    this.me = newBody(); this.myId = 0; this.you = null; this.pending = []; this.seq = 0;
    this.avatars = new Map(); this.players = []; this.chatOpen = false; this.running = false;
    this.cd = [0, 0]; this.lastWeapon = null; this.bombs = new Map(); this.shake = 0; this.wasGround = true; this.airT = 0;
    this.bombGeo = new THREE.SphereGeometry(0.14, 12, 10);
    this.bombMat = new THREE.MeshStandardMaterial({ color: 0x222831, roughness: 0.4, metalness: 0.6, emissive: 0xff5a1a, emissiveIntensity: 0.6 });
    this._bind(); this._applyQuality(this.settings.q); addEventListener('resize', () => this._resize());
  }

  // Որակի կիրառում: pixel ratio, ստվերներ, bloom (post-processing), մասնիկներ
  _applyQuality(q) {
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, q.pixelRatio));
    const sun = this.world.sun;
    sun.castShadow = q.shadows;
    if (q.shadows && sun.shadow.mapSize.x !== q.shadowSize) { sun.shadow.mapSize.set(q.shadowSize, q.shadowSize); sun.shadow.map?.dispose(); sun.shadow.map = null; }
    this.world.motes.visible = q.motes;
    this.composer?.dispose(); this.composer = null;
    if (q.bloom) {
      const rt = new THREE.WebGLRenderTarget(innerWidth, innerHeight, { type: THREE.HalfFloatType, samples: q.msaa });
      this.composer = new EffectComposer(this.renderer, rt);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), 0.2, 0.4, 0.98));
      this.composer.addPass(new OutputPass());
    }
    this._resize();
  }

  _resize() { this.renderer.setSize(innerWidth, innerHeight, false); this.composer?.setSize(innerWidth, innerHeight); this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix(); }

  async start(name) {
    await this.sound.init();
    await this.net.connect(name);
    this.hud.localize(); this.shop.localize();
    this.hud.show(true); this.running = true; this.input.lock();
    Platform.gameplayStart();
    this.last = performance.now();
    requestAnimationFrame((t) => this._loop(t));
  }

  _bind() {
    const n = this.net, hud = this.hud;
    n.on('welcome', (m) => { this.myId = m.id; this._setMap(m.map ?? 0); });
    n.on('map', (m) => this._setMap(m.i));
    n.on('roundEnd', (m) => hud.roundEnd(m));
    n.on('round', () => { this.sound.weaponSwitch(); });
    n.on('snap', (m) => this._onSnap(m));
    n.on('chat', (m) => hud.chat({ ...m, text: fmt(m) }));
    n.on('buy', (m) => this.shop.result({ ok: m.ok, msg: fmt(m) }));
    n.on('kill', (m) => {
      hud.killfeed(m);
      if (m.vid === this.myId) { Platform.gameplayStop(); Platform.midgameAd(() => Platform.gameplayStart()); }
    });
    n.on('hit', (m) => { hud.hitmarker(m.head); this.sound.hit(m.head); if (m.kill) this.sound.kill(); });
    n.on('dmg', (m) => {
      const dx = m.x - this.me.x, dz = m.z - this.me.z;
      hud.damage(Math.atan2(-dx, -dz) - this.input.yaw + Math.PI); this.sound.hurt();
    });
    n.on('shot', (m) => {
      this.fx.tracer(this._muzzleFor(m), m.e, m.id === this.myId ? 0xffe9a8 : 0xff9b4a);
      if (!m.hit) this.fx.sparks(m.e);
      const own = m.id === this.myId;
      if (own) { this.weapon.shoot(WEAPONS[m.w].recoil); this.input.pitch += WEAPONS[m.w].recoil * 0.5; this.sound.shoot(m.w, 0.3); }
      else {
        const dx = m.o[0] - this.me.x, dz = m.o[2] - this.me.z, d = Math.hypot(dx, dz);
        const rel = Math.atan2(-dx, -dz) - this.input.yaw; // -π..π, 0 = առջևում
        this.sound.shoot(m.w, Math.max(0.03, 0.34 - d / 80), -Math.sin(rel));
      }
    });
    n.on('bomb', (m) => {
      const mesh = new THREE.Mesh(this.bombGeo, this.bombMat); mesh.castShadow = true; this.scene.add(mesh);
      this.bombs.set(m.gid, { mesh, x: m.o[0], y: m.o[1], z: m.o[2], vx: m.v[0], vy: m.v[1], vz: m.v[2], t: 0 });
      if (m.id === this.myId) this.sound.throwBomb();
    });
    n.on('boom', (m) => {
      const b = this.bombs.get(m.gid); if (b) { this.scene.remove(b.mesh); this.bombs.delete(m.gid); }
      this.fx.explosion({ x: m.x, y: m.y, z: m.z }, m.r);
      const dx = m.x - this.me.x, dz = m.z - this.me.z, d = Math.hypot(dx, dz), vol = Math.max(0.15, 1 - d / 55);
      this.sound.boom(vol, Math.max(-1, Math.min(1, Math.sin(Math.atan2(-dx, -dz) - this.input.yaw + Math.PI) * -1)));
      this.shake = Math.max(this.shake, Math.max(0, 1 - d / 22) * 0.9);
    });
    n.on('fx', (m) => {
      this.sound.ability(m.k);
      if (m.k === 'nova') this.fx.ring({ x: m.x, y: m.y, z: m.z }, m.r, 0xff8a2a, 0.7);
      else { const a = m.id === this.myId ? this.me : this.avatars.get(m.id)?.position(); if (a) this.fx.ring(a, 1.4, m.k === 'heal' ? 0x7dff9e : 0x4cc9f0, 0.8); }
    });
    n.on('close', () => { this.running = false; this.input.unlock(); Platform.gameplayStop(); document.getElementById('menu').hidden = false; document.getElementById('menuErr').textContent = t('disconnected'); this.hud.show(false); });

    // ստեղնաշարի UI գործողություններ (մինչև խաղային մուտքը)
    const chatInput = document.getElementById('chatInput');
    this.input.onKey = (e) => {
      if (!this.running) return false;
      if (this.chatOpen) {
        if (e.code === 'Enter') { const t = chatInput.value.trim(); if (t) n.send({ t: 'chat', text: t }); this._chat(false); }
        else if (e.code === 'Escape') this._chat(false);
        return true;
      }
      if (e.code === 'Enter') { this._chat(true); e.preventDefault(); return true; }
      if (e.code === 'KeyB') { this._shop(!this.shop.open); return true; }
      if (e.code === 'Escape' && this.shop.open) { this._shop(false); return true; }
      if (e.code === 'Tab') { e.preventDefault(); this.board = e.type === 'keydown'; return true; }
      return false;
    };
    addEventListener('keyup', (e) => { if (e.code === 'Tab') this.board = false; });
    this.input.onLockChange = (locked) => { if (this.running) hud.pause(!locked && !this.shop.open && !this.chatOpen); };
    document.getElementById('pause').addEventListener('click', () => this.input.lock());
    this.canvas.addEventListener('click', () => { if (this.running && !this.input.locked && !this.shop.open) this.input.lock(); });
  }

  // Տրասերը սկսվում է զենքի փողից, ոչ թե աչքից
  _muzzleFor(m) {
    if (m.id === this.myId) {
      const v = new THREE.Vector3(0.22, -0.16, -1.0).applyQuaternion(this.camera.quaternion).add(this.camera.position);
      return [v.x, v.y, v.z];
    }
    const a = this.avatars.get(m.id);
    if (!a) return m.o;
    const v = new THREE.Vector3(0.32, 1.2, -1.0).applyAxisAngle(new THREE.Vector3(0, 1, 0), a.group.rotation.y).add(a.group.position);
    return [v.x, v.y, v.z];
  }

  // Քարտեզի փոփոխություն՝ ընդհանուր տվյալներ + 3Դ աշխարհի վերակառուցում
  _setMap(i) {
    if (this._mapLoaded && MAP.id === i) return;
    setMap(i); this._mapLoaded = true;
    this.world.load(); this.pending = [];
    for (const b of this.bombs.values()) this.scene.remove(b.mesh);
    this.bombs.clear();
  }

  _chat(open) {
    const el = document.getElementById('chatInput');
    this.chatOpen = open; this.input.blocked = open || this.shop.open; el.hidden = !open; el.value = '';
    if (open) { this.input.unlock(); setTimeout(() => el.focus(), 0); } else { el.blur(); this.input.lock(); }
  }
  _shop(open) {
    this.shop.toggle(open); this.input.blocked = open;
    if (open) this.input.unlock(); else this.input.lock();
  }

  _onSnap(m) {
    const now = performance.now();
    this.players = m.players;
    const seen = new Set();
    for (const p of m.players) {
      seen.add(p.id);
      if (p.id === this.myId) continue;
      let a = this.avatars.get(p.id);
      if (!a) this.avatars.set(p.id, (a = new Avatar(this.scene, p)));
      a.push(p, now);
    }
    for (const [id, a] of this.avatars) if (!seen.has(id)) { a.dispose(); this.avatars.delete(id); }

    const y = m.you; const wasAlive = this.you?.alive;
    this.you = y; this.cd = [y.cd[0], y.cd[1]];
    this.shop.refresh(y.coins, y);
    if (m.rd) { this.rd = m.rd; if (m.rd.map !== MAP.id) this._setMap(m.rd.map); }
    // reconciliation
    this.pending = this.pending.filter((i) => i.seq > y.seq);
    Object.assign(this.me, { x: y.x, y: y.y, z: y.z, vx: y.vx, vy: y.vy, vz: y.vz, dashT: y.dashT, dashCd: y.dashCd, dx: y.dx, dz: y.dz });
    if (y.alive) for (const i of this.pending) stepPlayer(this.me, i, i.dt);
    if (y.alive && !wasAlive) { this.pending = []; this.input.yaw = Math.atan2(y.x, y.z); this.input.pitch = 0; }
    if (y.cur !== this.lastWeapon) { if (this.lastWeapon) this.sound.weaponSwitch(); this.weapon.set(y.cur); this.lastWeapon = y.cur; }
    if (y.reload > 0 && !this._reloading) this.weapon.startReload();
    this._reloading = y.reload > 0;
  }

  _loop(t) {
    if (!this.running) return;
    requestAnimationFrame((x) => this._loop(x));
    const dt = Math.min(0.05, (t - this.last) / 1000); this.last = t;

    const inp = this.input.build(++this.seq, dt);
    if (this.you?.alive) {
      stepPlayer(this.me, inp, dt);
      this.pending.push(inp); if (this.pending.length > 120) this.pending.shift();
      this.cd[0] -= dt; this.cd[1] -= dt;
    } else { inp.f = inp.b = inp.l = inp.r = inp.fire = false; }
    this.net.send(inp);

    // ռումբերի տեսողական սիմուլյացիա (նույն ֆիզիկայով) + թարթող լույս
    for (const b of this.bombs.values()) {
      stepGrenade(b, dt); b.t += dt; b.mesh.position.set(b.x, b.y, b.z);
      b.mesh.rotation.x += dt * 8; b.mesh.rotation.z += dt * 5;
      const blink = Math.sin(b.t * (6 + b.t * 8)) > 0; this.bombMat.emissiveIntensity = blink ? 2.5 : 0.2;
    }
    // քայլերի/ցատկի/վայրէջքի ձայներ
    const alive = !!this.you?.alive, onGround = this.me.y <= groundAt(this.me) + 0.02 && this.me.vy <= 0.01;
    if (alive) {
      if (this.wasGround && !onGround && this.me.vy > 1) this.sound.jump();
      if (!onGround) this.airT += dt; else { if (!this.wasGround && this.airT > 0.25) this.sound.land(); this.airT = 0; }
      this.sound.stepsOn(onGround && Math.hypot(this.me.vx, this.me.vz) > 1.5 && this.me.dashT <= 0);
    } else this.sound.stepsOn(false);
    this.wasGround = onGround;

    // տեսախցիկ
    const speed = Math.hypot(this.me.vx, this.me.vz);
    this.camera.position.set(this.me.x, this.me.y + PLAYER.eye, this.me.z);
    this.shake *= Math.exp(-dt * 4);
    const sh = this.shake * 0.05;
    this.camera.rotation.set(this.input.pitch + (Math.random() - 0.5) * sh, this.input.yaw + (Math.random() - 0.5) * sh, 0);
    if (!this.you?.alive) { this.camera.position.y = 0.4; this.camera.rotation.z = 0.6; } else this.camera.rotation.z = 0;
    this.camera.fov += ((this.me.dashT > 0 ? 95 : 78) - this.camera.fov) * 0.2; this.camera.updateProjectionMatrix();

    if (this.hero) { // շապիկի/սքրինշոթի ռեժիմ՝ ազատ տեսախցիկ
      this.camera.position.set(...this.hero.pos); this.camera.lookAt(...this.hero.look); this.camera.fov = this.hero.fov || 70; this.camera.updateProjectionMatrix();
    }
    for (const a of this.avatars.values()) a.update();
    this.weapon.root.visible = !!this.you?.alive && !this.hero;
    this.weapon.update(dt, speed > 1 && this.me.y < 0.01);
    this.fx.update(dt); this.world.follow(this.camera.position); this.world.update(dt, t / 1000);
    if (this.composer) this.composer.render(); else this.renderer.render(this.scene, this.camera);
    this.settings.tick(dt);

    if (this.you) {
      this.hud.update({ ...this.you, cd: this.cd }, this.me.dashCd);
      this.hud.setNet(this.net.ping, this.players.length, this.settings.fps);
      this.hud.scoreboard(this.players, this.myId, !!this.board);
      if (this.rd) this.hud.round(this.rd, MAP.name);
    }
  }
}
