// Առաջին դեմքի զենք՝ ձեռքերով, հետքաշում, օրորում, բռնկում, լիցքավորում
import * as THREE from 'three';
import { WEAPONS } from '../../shared/config.js';
import { buildGun } from './models.js';

const skin = new THREE.MeshStandardMaterial({ color: 0xffd2b0, roughness: 0.7 });
const sleeve = new THREE.MeshStandardMaterial({ color: 0xff8a2a, roughness: 0.6 });

export class WeaponView {
  constructor(camera) {
    this.root = new THREE.Group(); this.camera = camera;
    camera.add(this.root);
    this.kick = 0; this.bob = 0; this.reload = 0; this.cur = null; this.flashT = 0;
    this.flash = new THREE.Group();
    for (const r of [0, Math.PI / 2]) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.12), new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      p.rotation.z = r; this.flash.add(p);
    }
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    this.flash.add(core);
    this.flashLight = new THREE.PointLight(0xffb347, 0, 8); this.flash.visible = false;
  }

  set(id) {
    if (this.cur === id) return;
    this.cur = id; this.root.clear();
    const gun = buildGun(id);
    gun.traverse((o) => { o.castShadow = false; });
    const box = (m, w, h, d, x, y, z, rx = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.rotation.x = rx; gun.add(o); };
    box(skin, 0.09, 0.09, 0.12, 0, -0.02, 0.0);                        // աջ ձեռք (բռնակ)
    box(sleeve, 0.12, 0.12, 0.5, 0.05, -0.1, 0.32, -0.25);            // աջ նախաբազուկ
    const front = Math.min(-0.3, gun.userData.muzzle * 0.55);
    box(skin, 0.09, 0.09, 0.12, -0.02, -0.05, front);                  // ձախ ձեռք
    box(sleeve, 0.12, 0.12, 0.5, -0.2, -0.22, front + 0.3, -0.1);     // ձախ նախաբազուկ
    this.gun = gun; this.mags = []; this.slides = [];
    gun.traverse((o) => { if (o.name === 'mag') this.mags.push(o); if (o.name === 'slide') this.slides.push(o); });
    this.root.add(gun);
    this.root.position.set(0.26, -0.25, -0.35);
    this.flash.position.set(0, 0.03, gun.userData.muzzle - 0.05); this.flashLight.position.copy(this.flash.position);
    gun.add(this.flash, this.flashLight);
    this.base = this.root.position.clone();
  }

  shoot(recoil) {
    this.kick = Math.min(0.22, this.kick + recoil * 6);
    this.flash.visible = true; this.flash.rotation.z = Math.random() * 6; this.flash.scale.setScalar(0.8 + Math.random() * 0.6);
    this.flashLight.intensity = 45; this.flashT = 0.05;
  }
  startReload() { this.reload = 1; }

  update(dt, moving) {
    if (!this.base) return;
    this.kick *= Math.exp(-dt * 18);
    this.bob += dt * (moving ? 9 : 2);
    this.reload = Math.max(0, this.reload - dt / 1.2);
    const r = Math.sin(this.reload * Math.PI), a = moving ? 2 : 0.5;
    this.root.position.set(this.base.x + Math.sin(this.bob) * 0.008 * a, this.base.y + Math.abs(Math.cos(this.bob)) * 0.01 * a - r * 0.2, this.base.z + this.kick);
    this.root.rotation.set(this.kick * 2.2 + r * 0.9, 0, r * 0.3);
    // պահեստատուփը ընկնում է և նորը մտնում է; սահքը/պոմպը հետ է գնում կրակելիս
    const mag = this.reload > 0.15 && this.reload < 0.85 ? Math.sin(((this.reload - 0.15) / 0.7) * Math.PI) : 0;
    for (const o of this.mags) { o.position.y = o.userData.home.y - mag * 0.22; o.position.z = o.userData.home.z - mag * 0.04; o.visible = mag < 0.98; }
    for (const o of this.slides) o.position.z = o.userData.home.z + Math.min(0.06, this.kick * 0.5);
    if (this.flashT > 0 && (this.flashT -= dt) <= 0) { this.flash.visible = false; this.flashLight.intensity = 0; }
  }
}
