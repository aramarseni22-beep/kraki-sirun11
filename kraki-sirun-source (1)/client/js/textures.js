// Procedural տեքստուրաներ՝ կոդով (canvas): map + roughnessMap + normalMap
// Արտաքին նկարներ չկան, ուստի լիցենզիայի խնդիր էլ չկա։
import * as THREE from 'three';

const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);
const mk = (s) => { const c = document.createElement('canvas'); c.width = c.height = s; return [c, c.getContext('2d')]; };

// Նկարում է մի քանի անգամ՝ ±s շեղումով, որպեսզի տեքստուրան անդորրագիր (seamless) կրկնվի
function wrapDraw(g, s, fn) { for (const ox of [-s, 0, s]) for (const oy of [-s, 0, s]) fn(ox, oy); }

function blotches(g, s, n, rMin, rMax, aMax, dark = true) {
  for (let i = 0; i < n; i++) {
    const x = rnd(0, s), y = rnd(0, s), r = rnd(rMin, rMax), a = rnd(0.02, aMax);
    wrapDraw(g, s, (ox, oy) => {
      const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
      gr.addColorStop(0, `rgba(${dark ? '0,0,0' : '255,255,255'},${a})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
    });
  }
}
function speckles(g, s, n, aMax) {
  for (let i = 0; i < n; i++) { const v = Math.random() < 0.5 ? 0 : 255; g.fillStyle = `rgba(${v},${v},${v},${rnd(0.02, aMax)})`; g.fillRect(rnd(0, s), rnd(0, s), rnd(1, 2.5), rnd(1, 2.5)); }
}

// Բարձրության քարտեզից (grayscale) normal map (Sobel)
function heightToNormal(hc, strength = 2) {
  const s = hc.width, src = hc.getContext('2d').getImageData(0, 0, s, s).data;
  const [nc, ng] = mk(s), out = ng.createImageData(s, s), o = out.data;
  const h = (x, y) => src[(((y + s) % s) * s + ((x + s) % s)) * 4] / 255;
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const dx = (h(x + 1, y - 1) + 2 * h(x + 1, y) + h(x + 1, y + 1)) - (h(x - 1, y - 1) + 2 * h(x - 1, y) + h(x - 1, y + 1));
    const dy = (h(x - 1, y + 1) + 2 * h(x, y + 1) + h(x + 1, y + 1)) - (h(x - 1, y - 1) + 2 * h(x, y - 1) + h(x + 1, y - 1));
    let nx = -dx * strength, ny = dy * strength, nz = 1; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    const i = (y * s + x) * 4; o[i] = (nx * 0.5 + 0.5) * 255; o[i + 1] = (ny * 0.5 + 0.5) * 255; o[i + 2] = (nz * 0.5 + 0.5) * 255; o[i + 3] = 255;
  }
  ng.putImageData(out, 0, 0); return nc;
}

function tex(canvas, srgb) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const pack = (color, rough, height, normalStrength) => ({ map: tex(color, true), roughnessMap: tex(rough, false), normalMap: tex(heightToNormal(height, normalStrength), false) });

// Բետոն՝ բծեր, ճաքեր, վահանակների կարեր, պտուտակներ
function concrete(s = 512) {
  const [c, g] = mk(s), [r, rg] = mk(s), [h, hg] = mk(s);
  g.fillStyle = '#d9dadc'; g.fillRect(0, 0, s, s); rg.fillStyle = '#d0d0d0'; rg.fillRect(0, 0, s, s); hg.fillStyle = '#808080'; hg.fillRect(0, 0, s, s);
  blotches(g, s, 40, 40, 140, 0.1); blotches(g, s, 25, 30, 100, 0.08, false); blotches(rg, s, 30, 30, 100, 0.25);
  speckles(g, s, s * 30, 0.12); speckles(hg, s, s * 50, 0.5);
  for (let i = 0; i < 6; i++) { // ճաքեր
    let x = rnd(0, s), y = rnd(0, s); g.strokeStyle = 'rgba(40,40,45,.35)'; hg.strokeStyle = 'rgba(0,0,0,.7)'; g.lineWidth = hg.lineWidth = 1;
    g.beginPath(); hg.beginPath(); g.moveTo(x, y); hg.moveTo(x, y);
    for (let k = 0; k < 14; k++) { x += rnd(-14, 14); y += rnd(2, 16); g.lineTo(x, y); hg.lineTo(x, y); }
    g.stroke(); hg.stroke();
  }
  const half = s / 2;
  for (const [ctx, col, w] of [[g, 'rgba(50,55,65,.55)', 3], [hg, '#000', 4], [rg, '#fff', 4]]) { // կարեր
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.strokeRect(0, 0, s, s); ctx.beginPath(); ctx.moveTo(half, 0); ctx.lineTo(half, s); ctx.moveTo(0, half); ctx.lineTo(s, half); ctx.stroke();
  }
  for (const [px, py] of [[14, 14], [half - 14, 14], [half + 14, 14], [s - 14, 14], [14, half - 14], [half - 14, half - 14], [14, half + 14], [half + 14, half + 14], [s - 14, half + 14], [14, s - 14], [half - 14, s - 14], [half + 14, s - 14], [s - 14, s - 14], [s - 14, half - 14]]) { // պտուտակներ
    g.fillStyle = 'rgba(60,62,70,.7)'; g.beginPath(); g.arc(px, py, 4, 0, 7); g.fill();
    hg.fillStyle = '#fff'; hg.beginPath(); hg.arc(px, py, 4, 0, 7); hg.fill();
  }
  return pack(c, r, h, 2.2);
}

// Մետաղ՝ խոզանակված գծեր, վահանակներ, գամեր, քերծվածքներ
function metal(s = 512) {
  const [c, g] = mk(s), [r, rg] = mk(s), [h, hg] = mk(s);
  g.fillStyle = '#c9ced6'; g.fillRect(0, 0, s, s); rg.fillStyle = '#6a6a6a'; rg.fillRect(0, 0, s, s); hg.fillStyle = '#808080'; hg.fillRect(0, 0, s, s);
  for (let i = 0; i < s * 3; i++) { // խոզանակված շերտեր
    const y = rnd(0, s), x = rnd(0, s), l = rnd(30, 200), v = Math.random() < 0.5 ? 0 : 255;
    for (const [ctx, a] of [[g, 0.06], [rg, 0.1], [hg, 0.25]]) { ctx.strokeStyle = `rgba(${v},${v},${v},${rnd(0.02, a)})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + l, y); ctx.stroke(); }
  }
  blotches(g, s, 20, 50, 160, 0.07); blotches(rg, s, 25, 30, 90, 0.3);
  for (let i = 0; i < 30; i++) { // քերծվածքներ
    const x = rnd(0, s), y = rnd(0, s), a = rnd(0, 6.28), l = rnd(10, 60);
    for (const [ctx, col] of [[g, 'rgba(255,255,255,.35)'], [rg, 'rgba(255,255,255,.7)'], [hg, 'rgba(0,0,0,.6)']]) { ctx.strokeStyle = col; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); ctx.stroke(); }
  }
  const q = s / 2, m = 10;
  for (let px = 0; px < 2; px++) for (let py = 0; py < 2; py++) { // 4 վահանակ՝ նստված եզրերով ու գամերով
    const x0 = px * q, y0 = py * q;
    g.strokeStyle = 'rgba(30,35,45,.65)'; g.lineWidth = 3; g.strokeRect(x0 + 2, y0 + 2, q - 4, q - 4);
    hg.strokeStyle = '#000'; hg.lineWidth = 5; hg.strokeRect(x0 + 2, y0 + 2, q - 4, q - 4);
    rg.strokeStyle = '#fff'; rg.lineWidth = 5; rg.strokeRect(x0 + 2, y0 + 2, q - 4, q - 4);
    for (const [rx, ry] of [[m + 6, m + 6], [q - m - 6, m + 6], [m + 6, q - m - 6], [q - m - 6, q - m - 6]]) {
      g.fillStyle = 'rgba(90,96,110,.9)'; g.beginPath(); g.arc(x0 + rx, y0 + ry, 4.5, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.arc(x0 + rx - 1.2, y0 + ry - 1.2, 1.6, 0, 7); g.fill();
      hg.fillStyle = '#fff'; hg.beginPath(); hg.arc(x0 + rx, y0 + ry, 5, 0, 7); hg.fill();
      rg.fillStyle = '#444'; rg.beginPath(); rg.arc(x0 + rx, y0 + ry, 5, 0, 7); rg.fill();
    }
  }
  return pack(c, r, h, 2.6);
}

// Հատակ՝ սալիկներ, նյարդաչափություն, մաշվածք, ցանց (grating) ակոսներ
function floor(s = 512) {
  const [c, g] = mk(s), [r, rg] = mk(s), [h, hg] = mk(s);
  const t = s / 4;
  g.fillStyle = '#e4e8ee'; g.fillRect(0, 0, s, s); rg.fillStyle = '#9a9a9a'; rg.fillRect(0, 0, s, s); hg.fillStyle = '#909090'; hg.fillRect(0, 0, s, s);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { // յուրաքանչյուր սալիկ՝ թեթևակի այլ երանգ/փայլ
    const v = rnd(-14, 10), rv = rnd(110, 200);
    g.fillStyle = `rgb(${228 + v},${232 + v},${238 + v})`; g.fillRect(i * t + 2, j * t + 2, t - 4, t - 4);
    rg.fillStyle = `rgb(${rv},${rv},${rv})`; rg.fillRect(i * t + 2, j * t + 2, t - 4, t - 4);
    hg.fillStyle = '#9a9a9a'; hg.fillRect(i * t + 2, j * t + 2, t - 4, t - 4);
  }
  g.strokeStyle = 'rgba(70,85,100,.6)'; g.lineWidth = 4; hg.strokeStyle = '#000'; hg.lineWidth = 5; rg.strokeStyle = '#fff'; rg.lineWidth = 5;
  for (const ctx of [g, hg, rg]) { ctx.beginPath(); for (let k = 0; k <= 4; k++) { ctx.moveTo(k * t, 0); ctx.lineTo(k * t, s); ctx.moveTo(0, k * t); ctx.lineTo(s, k * t); } ctx.stroke(); }
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if ((i + j) % 3 === 0) { // փոքր ցանցավոր դետալ
    for (let k = 0; k < 8; k++) { const y = j * t + 14 + k * 6; for (const [ctx, col] of [[g, 'rgba(50,60,75,.35)'], [hg, '#000']]) { ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(i * t + 14, y); ctx.lineTo(i * t + t - 14, y); ctx.stroke(); } }
  }
  blotches(g, s, 30, 30, 120, 0.08); blotches(rg, s, 30, 30, 90, 0.35); speckles(g, s, s * 25, 0.1); speckles(hg, s, s * 40, 0.4);
  return pack(c, r, h, 1.8);
}

// Արկղ՝ շրջանակ, անկյունագծային կապանք, գծավոր նախազգուշացում
function crate(s = 512) {
  const [c, g] = mk(s), [r, rg] = mk(s), [h, hg] = mk(s);
  g.fillStyle = '#e6e6e6'; g.fillRect(0, 0, s, s); rg.fillStyle = '#7a7a7a'; rg.fillRect(0, 0, s, s); hg.fillStyle = '#808080'; hg.fillRect(0, 0, s, s);
  const f = 36; // շրջանակ
  g.fillStyle = '#bfc4cc'; g.fillRect(0, 0, s, f); g.fillRect(0, s - f, s, f); g.fillRect(0, 0, f, s); g.fillRect(s - f, 0, f, s);
  hg.fillStyle = '#b0b0b0'; hg.fillRect(0, 0, s, f); hg.fillRect(0, s - f, s, f); hg.fillRect(0, 0, f, s); hg.fillRect(s - f, 0, f, s);
  for (const [ctx, col, w] of [[g, 'rgba(25,30,40,.7)', 4], [hg, '#000', 6], [rg, '#fff', 6]]) {
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.strokeRect(f, f, s - 2 * f, s - 2 * f);
    ctx.beginPath(); ctx.moveTo(f, f); ctx.lineTo(s - f, s - f); ctx.moveTo(s - f, f); ctx.lineTo(f, s - f); ctx.stroke();
  }
  g.save(); g.beginPath(); g.rect(0, s - f - 2, s, f + 2); g.clip(); g.fillStyle = 'rgba(30,30,30,.55)'; // նախազգուշացնող շերտեր
  for (let x = -s; x < s * 2; x += 36) { g.beginPath(); g.moveTo(x, s); g.lineTo(x + 18, s); g.lineTo(x + 18 + f, s - f); g.lineTo(x + f, s - f); g.fill(); } g.restore();
  for (const [px, py] of [[18, 18], [s - 18, 18], [18, s - 18], [s - 18, s - 18]]) { g.fillStyle = 'rgba(40,45,55,.85)'; g.beginPath(); g.arc(px, py, 6, 0, 7); g.fill(); hg.fillStyle = '#fff'; hg.beginPath(); hg.arc(px, py, 6, 0, 7); hg.fill(); }
  blotches(g, s, 25, 40, 130, 0.09); blotches(rg, s, 20, 30, 90, 0.3); speckles(g, s, s * 20, 0.1);
  return pack(c, r, h, 2.4);
}

// Զենքի մետաղ (փոքր, հերթագրվող)
function gunMetal(s = 128) {
  const [c, g] = mk(s), [r, rg] = mk(s), [h, hg] = mk(s);
  g.fillStyle = '#9aa0aa'; g.fillRect(0, 0, s, s); rg.fillStyle = '#505050'; rg.fillRect(0, 0, s, s); hg.fillStyle = '#808080'; hg.fillRect(0, 0, s, s);
  for (let i = 0; i < s * 2; i++) { const y = rnd(0, s), x = rnd(0, s), l = rnd(10, 60), v = Math.random() < 0.5 ? 0 : 255; for (const [ctx, a] of [[g, 0.08], [rg, 0.15], [hg, 0.3]]) { ctx.strokeStyle = `rgba(${v},${v},${v},${rnd(0.02, a)})`; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + l, y); ctx.stroke(); } }
  return pack(c, r, h, 1.2);
}

let cache = null;
export function getTextures() {
  return (cache ||= { concrete: concrete(), metal: metal(), floor: floor(), crate: crate(), gunMetal: gunMetal() });
}
