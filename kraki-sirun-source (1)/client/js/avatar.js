// Այլ խաղացողների 3Դ մոդելներ + ինտերպոլյացիա
import * as THREE from 'three';
import { buildCharacter, buildGun } from './models.js';

const INTERP_MS = 100;
const PALETTE = [0xff8a2a, 0xe8505b, 0x6c5ce7, 0x2ec4b6, 0xf6c744, 0xe06fc0, 0x5aa9ff, 0x7bd05a];

export class Avatar {
  constructor(scene, info) {
    this.scene = scene; this.id = info.id; this.buf = []; this.alive = true; this.weaponId = null;
    this.group = new THREE.Group();
    this.model = buildCharacter(PALETTE[info.id % PALETTE.length]);
    this.parts = this.model.userData;
    this.group.add(this.model);
    this.gunSlot = new THREE.Group(); this.gunSlot.position.set(0.32, 1.12, -0.12); this.model.add(this.gunSlot);
    this.shieldMesh = new THREE.Mesh(new THREE.SphereGeometry(1.2, 20, 14), new THREE.MeshBasicMaterial({ color: 0x4cc9f0, transparent: true, opacity: 0.25, depthWrite: false }));
    this.shieldMesh.position.y = 0.9; this.shieldMesh.visible = false;
    this.group.add(this.shieldMesh);
    this.label = this._label(info.n); this.group.add(this.label);
    this.px = info.x; this.pz = info.z; this.swing = 0; this.pitch = 0;
    scene.add(this.group);
  }

  _label(text) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 64;
    const g = c.getContext('2d'); g.font = 'bold 34px sans-serif'; g.textAlign = 'center';
    g.lineWidth = 6; g.strokeStyle = '#10243a'; g.strokeText(text, 128, 44); g.fillStyle = '#fff'; g.fillText(text, 128, 44);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true }));
    s.scale.set(2, 0.5, 1); s.position.y = 2.3; s.renderOrder = 10;
    return s;
  }

  push(p, now) {
    this.buf.push({ t: now, x: p.x, y: p.y, z: p.z, yaw: p.yaw }); if (this.buf.length > 20) this.buf.shift();
    this.alive = !!p.a; this.shieldMesh.visible = !!p.sh; this.pitch = p.pitch;
    if (p.w !== this.weaponId) {
      this.weaponId = p.w; this.gunSlot.clear(); this.gunSlot.add(buildGun(p.w));
    }
  }

  update() {
    const rt = performance.now() - INTERP_MS, b = this.buf;
    let s = b[b.length - 1];
    for (let i = b.length - 1; i > 0; i--) {
      if (b[i - 1].t <= rt && rt <= b[i].t) {
        const a = b[i - 1], c = b[i], k = (rt - a.t) / (c.t - a.t || 1);
        s = { x: a.x + (c.x - a.x) * k, y: a.y + (c.y - a.y) * k, z: a.z + (c.z - a.z) * k, yaw: a.yaw + Math.atan2(Math.sin(c.yaw - a.yaw), Math.cos(c.yaw - a.yaw)) * k };
        break;
      }
    }
    if (!s) return;
    const sp = Math.hypot(s.x - this.px, s.z - this.pz) * 60; this.px = s.x; this.pz = s.z;
    this.swing += Math.min(sp, 10) * 0.05;
    const amp = Math.min(1, sp / 5) * 0.8, P = this.parts;
    P.legs[0].rotation.x = Math.sin(this.swing) * amp; P.legs[1].rotation.x = -Math.sin(this.swing) * amp;
    P.armL.rotation.x = -Math.sin(this.swing) * amp * 0.5;
    P.armR.rotation.x = -1.35 + this.pitch * 0.9;           // ձեռքը զենքով առաջ
    P.head.rotation.x = -this.pitch * 0.6;
    this.gunSlot.rotation.x = this.pitch * 0.9;
    this.group.position.set(s.x, s.y, s.z); this.group.rotation.y = s.yaw;
    const target = this.alive ? 0 : Math.PI / 2;
    this.group.rotation.z += (target - this.group.rotation.z) * 0.2;
    this.label.visible = this.alive;
  }

  position() { return this.group.position; }
  dispose() { this.scene.remove(this.group); this.group.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); }); }
}
