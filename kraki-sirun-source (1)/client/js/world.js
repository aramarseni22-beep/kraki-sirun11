// 3Դ աշխարհ՝ լույսեր, ստվերներ, մառախուղ, քարտեզի արկղեր
import * as THREE from 'three';
import { BOXES, ARENA, MAP } from '../../shared/map.js';
import { getTextures } from './textures.js';

function canvasTex(size, draw, repeat = 1) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
const noise = (g, s, a) => { for (let i = 0; i < s * 40; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? 0 : 255},${Math.random() < .5 ? 0 : 255},255,${Math.random() * a})`; g.fillRect(Math.random() * s, Math.random() * s, 2, 2); } };

export class World {
  constructor(scene, renderer) {
    this.scene = scene; this.renderer = renderer;
    scene.fog = new THREE.FogExp2(0xcfe6f7, 0.0045);
    this.group = new THREE.Group(); scene.add(this.group);
    this._sky(); this._lights(); this._motes();
    this.load();
  }

  // Բեռնում է ակտիվ քարտեզը (MAP/BOXES-ը արդեն setMap-ով փոխված են)
  load() {
    this.group.traverse((o) => { o.geometry?.dispose(); });
    this.group.clear();
    this._floor(); this._boxes(); this._props();
    this._resetMotes();
    this.applyTheme(MAP.theme);
  }

  applyTheme(th) {
    const u = this.skyMat.uniforms;
    u.uHor.value.setHex(th.sky[0]); u.uMid.value.setHex(th.sky[1]); u.uTop.value.setHex(th.sky[2]);
    u.uSunDir.value.set(...th.sun[2]).normalize(); u.uClouds.value = th.clouds; u.uStars.value = th.stars;
    this.scene.fog.color.setHex(th.fog[0]); this.scene.fog.density = th.fog[1];
    this.sun.color.setHex(th.sun[0]); this.sun.intensity = th.sun[1]; this.sun.position.set(...th.sun[2]).normalize().multiplyScalar(70);
    this.hemi.color.setHex(th.hemi[0]); this.hemi.groundColor.setHex(th.hemi[1]); this.hemi.intensity = th.hemi[2];
    this.renderer.toneMappingExposure = th.exposure;
    this.scene.environment?.dispose(); this._env();
  }

  _sky() {
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { uHor: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uTop: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3(0.5, 0.8, 0.3) }, uClouds: { value: 1 }, uStars: { value: 0 } },
      vertexShader: 'varying vec3 p; void main(){ p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 p; uniform vec3 uHor, uMid, uTop, uSunDir; uniform float uClouds, uStars;
        float h2(vec2 x){return fract(sin(dot(x,vec2(127.1,311.7)))*43758.5453);}
        float n(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
        float fbm(vec2 x){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n(x);x*=2.;a*=.5;}return s;}
        void main(){
          vec3 d=normalize(p); float h=d.y;
          vec3 col=mix(uHor,uMid,smoothstep(-.05,.3,h)); col=mix(col,uTop,smoothstep(.3,.95,h));
          float s=max(dot(d,normalize(uSunDir)),0.);
          col+=mix(vec3(1.,.9,.7),uHor,.3)*(pow(s,700.)*4.+pow(s,10.)*.25);
          if(h>.02){ vec2 uv=d.xz/(h+.25)*2.; float c=smoothstep(.5,.8,fbm(uv+3.)); col=mix(col,mix(uHor,vec3(1.),.7),c*.8*uClouds*smoothstep(0.,.3,h)); }
          if(uStars>0.&&h>0.){ vec2 g=floor(d.xz/(h+.3)*90.); float st=step(.992,h2(g)); col+=vec3(1.)*st*uStars*smoothstep(.0,.3,h); }
          gl_FragColor=vec4(col,1.);
        }`,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 20), this.skyMat);
    this.scene.add(this.sky);
  }

  _env() { // երկնքից ստացված միջավայրի լույս/անդրադարձում (PBR)
    const es = new THREE.Scene();
    es.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 20), this.skyMat));
    const pm = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pm.fromScene(es, 0, 1, 200).texture;
    this.scene.environmentIntensity = 0.35;
    pm.dispose();
  }

  _motes() { // լողացող փայլուն մասնիկներ
    const n = 250, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { pos[i * 3] = (Math.random() * 2 - 1) * ARENA; pos[i * 3 + 1] = Math.random() * 10; pos[i * 3 + 2] = (Math.random() * 2 - 1) * ARENA; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.motes = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 0.08, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.scene.add(this.motes);
  }

  _resetMotes() {
    const a = this.motes.geometry.attributes.position;
    for (let i = 0; i < a.count; i++) a.setXYZ(i, (Math.random() * 2 - 1) * ARENA, Math.random() * 10, (Math.random() * 2 - 1) * ARENA);
    a.needsUpdate = true;
  }

  update(dt, t) {
    const a = this.motes.geometry.attributes.position;
    for (let i = 0; i < a.count; i++) {
      let y = a.getY(i) + dt * 0.25; if (y > 10) y = 0;
      a.setXYZ(i, a.getX(i) + Math.sin(t * 0.5 + i) * dt * 0.3, y, a.getZ(i) + Math.cos(t * 0.4 + i) * dt * 0.3);
    }
    a.needsUpdate = true;
  }

  _lights() {
    this.hemi = new THREE.HemisphereLight(0xcfe8ff, 0xb9a890, 0.8); this.scene.add(this.hemi);
    const sun = new THREE.DirectionalLight(0xfff1dc, 2.5);
    sun.position.set(30, 50, 20);
    sun.castShadow = true;
    sun.shadow.mapSize.set(4096, 4096); sun.shadow.radius = 3; sun.shadow.normalBias = 0.03;
    Object.assign(sun.shadow.camera, { left: -55, right: 55, top: 55, bottom: -55, near: 1, far: 140 });
    sun.shadow.bias = -0.0004;
    this.scene.add(sun); this.sun = sun;
  }

  _floor() {
    const T = getTextures().floor, rep = (ARENA * 2) / 4;
    for (const k of ['map', 'roughnessMap', 'normalMap']) T[k].repeat.set(rep, rep);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(ARENA * 2, ARENA * 2),
      new THREE.MeshStandardMaterial({ ...T, color: MAP.theme.floor, roughness: 1, metalness: 0.15, normalScale: new THREE.Vector2(0.8, 0.8) }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
    this.group.add(floor);
    const outer = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), new THREE.MeshStandardMaterial({ color: MAP.theme.ground, roughness: 1 }));
    outer.rotation.x = -Math.PI / 2; outer.position.y = -0.05; this.group.add(outer);
  }

  // BoxGeometry-ի UV-ները՝ աշխարհի չափով (m), որ տեքստուրան ամենուր նույն մասշտաբով լինի
  _boxGeo(w, h, d, tile) {
    const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv;
    const spans = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]; // px nx py ny pz nz
    for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) {
      const k = f * 4 + i; uv.setXY(k, uv.getX(k) * spans[f][0] / tile, uv.getY(k) * spans[f][1] / tile);
    }
    return g;
  }

  _kind(b) {
    if (b.wall || b.step) return 'concrete';
    if (b.h <= 2.2 && b.w <= 3.6 && b.d <= 3.6) return 'crate';
    if (b.w >= 12 && b.d >= 12 && b.h <= 2.2) return 'concrete';
    return (Math.round(b.x * 7 + b.z * 3) & 1) ? 'metal' : 'concrete';
  }

  _boxes() {
    const TX = getTextures(), mats = new Map();
    const SPEC = { concrete: { tile: 3, metalness: 0.02 }, metal: { tile: 2, metalness: 0.55 }, crate: { tile: 2, metalness: 0.25 } };
    const matFor = (kind, color) => {
      const key = kind + color;
      if (!mats.has(key)) mats.set(key, new THREE.MeshStandardMaterial({ ...TX[kind], color, roughness: 1, metalness: SPEC[kind].metalness, normalScale: new THREE.Vector2(1, 1) }));
      return mats.get(key);
    };
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: MAP.theme.accent, emissiveIntensity: 2.2, roughness: 0.4 });
    const neonMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: MAP.theme.neon, emissiveIntensity: 2.4, roughness: 0.4 });
    for (const b of BOXES) {
      const kind = this._kind(b);
      const m = new THREE.Mesh(this._boxGeo(b.w, b.h, b.d, SPEC[kind].tile), matFor(kind, b.c));
      m.position.set(b.x, b.h / 2, b.z);
      m.castShadow = !b.wall; m.receiveShadow = true;
      this.group.add(m);
      if (b.step) continue;
      if (!b.wall && b.h >= 1.5) { // նարնջագույն նեոն եզր վերևում
        const t = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.05, 0.07, b.d + 0.05), trimMat);
        t.position.set(b.x, b.h + 0.01, b.z); this.group.add(t);
      }
      if (b.wall) { // պատերի վրա կապույտ նեոն շերտ
        const n = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.04, 0.1, b.d + 0.04), neonMat);
        n.position.set(b.x, 3.2, b.z); this.group.add(n);
      }
    }
  }

  _props() { // ամպեր-գնդեր հեռվում և դրոշներ պատերին
    const cloudMat = new THREE.MeshStandardMaterial({ color: MAP.theme.sky[0], roughness: 1, fog: false });
    for (let i = 0; i < (MAP.theme.clouds > 0.3 ? 14 : 0); i++) {
      const a = (i / 14) * Math.PI * 2, r = 150 + Math.random() * 60, cl = new THREE.Group();
      for (let k = 0; k < 5; k++) {
        const s = new THREE.Mesh(new THREE.BoxGeometry(8 + Math.random() * 10, 4 + Math.random() * 4, 6 + Math.random() * 6), cloudMat);
        s.position.set((Math.random() - 0.5) * 16, Math.random() * 4, (Math.random() - 0.5) * 8); cl.add(s);
      }
      cl.position.set(Math.cos(a) * r, 25 + Math.random() * 30, Math.sin(a) * r); cl.lookAt(0, cl.position.y, 0);
      this.group.add(cl);
    }
    const flagMat = [0xff8a2a, 0x4cc9f0].map((c) => new THREE.MeshStandardMaterial({ color: c, side: THREE.DoubleSide, roughness: 0.8 }));
    for (let i = -3; i <= 3; i++) for (const side of [-1, 1]) {
      const f = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 3.4), flagMat[(i + 3 + (side > 0 ? 1 : 0)) % 2]);
      f.position.set(i * 10, 4.6, side * (ARENA - 0.02)); f.rotation.y = side > 0 ? Math.PI : 0;
      this.group.add(f);
    }
  }

  follow(camPos) { this.sky.position.copy(camPos); }
}
