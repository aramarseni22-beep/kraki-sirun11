// Տրասերներ, կայծեր, կարողությունների օղակներ
import * as THREE from 'three';

const UP = new THREE.Vector3(0, 1, 0);

export class Effects {
  constructor(scene) { this.scene = scene; this.items = []; this.cyl = new THREE.CylinderGeometry(0.02, 0.02, 1, 6); this.ringGeo = new THREE.RingGeometry(0.92, 1, 48); }

  tracer(a, b, color = 0xfff1a8) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), dir = B.clone().sub(A), len = dir.length();
    const mesh = new THREE.Mesh(this.cyl, new THREE.MeshBasicMaterial({ color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    mesh.scale.y = len; mesh.position.copy(A).addScaledVector(dir, 0.5);
    mesh.quaternion.setFromUnitVectors(UP, dir.normalize());
    this._add(mesh, 0.09, (m, k) => { m.material.opacity = 1 - k; }, false);
  }

  sparks(p, color = 0xffd27a) {
    const n = 12, pos = new Float32Array(n * 3), vel = [];
    for (let i = 0; i < n; i++) { pos.set(p, i * 3); vel.push(new THREE.Vector3(Math.random() - .5, Math.random() * .8, Math.random() - .5).multiplyScalar(5)); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ color, size: 0.12, transparent: true, depthWrite: false }));
    this._add(pts, 0.4, (o, k, dt) => {
      const a = o.geometry.attributes.position;
      for (let i = 0; i < n; i++) { a.setXYZ(i, a.getX(i) + vel[i].x * dt, a.getY(i) + vel[i].y * dt, a.getZ(i) + vel[i].z * dt); vel[i].y -= 12 * dt; }
      a.needsUpdate = true; o.material.opacity = 1 - k;
    }, true);
  }

  ring(p, r, color, dur = 0.6) {
    const m = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color, transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(p.x, p.y + 0.1, p.z);
    this._add(m, dur, (o, k) => { const s = Math.max(0.01, r * Math.min(1, k * 1.6)); o.scale.set(s, s, 1); o.material.opacity = 1 - k; }, false);
  }

  // Պայթյուն՝ կրակե գունդ, փայլ, հարվածային ալիք, ծուխ, կայծեր, լույս
  explosion(p, r) {
    const pos = new THREE.Vector3(p.x, p.y, p.z);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshBasicMaterial({ color: 0xff7a1a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    ball.position.copy(pos); this._add(ball, 0.55, (o, k) => { const s = r * 0.55 * Math.sqrt(k) + 0.1; o.scale.setScalar(s); o.material.color.setHex(k < 0.3 ? 0xffe9a0 : 0xff6a10); o.material.opacity = 1 - k * k; }, true);
    const core = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false }));
    core.position.copy(pos); this._add(core, 0.2, (o, k) => { o.scale.setScalar(r * 0.3 * (0.5 + k)); o.material.opacity = 1 - k; }, true);
    this.ring({ x: p.x, y: Math.max(p.y, 0) - 0.05, z: p.z }, r, 0xffb347, 0.5);
    for (let i = 0; i < 9; i++) { // ծուխ
      const sm = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: 0x3b3b44, transparent: true, depthWrite: false }));
      const off = new THREE.Vector3((Math.random() - 0.5) * r * 0.7, Math.random() * 1.2, (Math.random() - 0.5) * r * 0.7);
      sm.position.copy(pos).add(off);
      this._add(sm, 1.1 + Math.random() * 0.6, (o, k, dt) => { o.position.y += dt * 1.6; o.scale.setScalar(0.4 + k * 1.8); o.material.opacity = (1 - k) * 0.55; }, true);
    }
    for (let i = 0; i < 4; i++) this.sparks([p.x, p.y + 0.3, p.z], 0xffc15a);
    const light = new THREE.PointLight(0xff9a3c, 120, 28); light.position.copy(pos).y += 0.8;
    this._add(light, 0.5, (o, k) => { o.intensity = 120 * (1 - k) ** 2; }, false);
  }

  _add(obj, life, fn, disposeGeo) { this.scene.add(obj); this.items.push({ obj, life, t: 0, fn, disposeGeo }); }

  update(dt) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i]; it.t += dt;
      it.fn(it.obj, Math.min(1, it.t / it.life), dt);
      if (it.t >= it.life) { this.scene.remove(it.obj); it.obj.material?.dispose(); if (it.disposeGeo) it.obj.geometry.dispose(); this.items.splice(i, 1); }
    }
  }
}
