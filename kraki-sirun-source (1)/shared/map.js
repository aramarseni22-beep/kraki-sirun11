// 10 քարտեզ՝ AABB արկղերից. Սերվերը և կլիենտը նույն կոդով են փոխում ակտիվ քարտեզը (setMap)։
// Արկղ՝ x,z (կենտրոն), w,d (չափ), h (վերին երես)։ Մինչև ~1.8 մ բարձրությունը կարելի է ցատկել։

export const MAP_COUNT = 10;
export let ARENA = 40;
export const BOXES = [];   // ակտիվ քարտեզի արկղեր (նույն զանգվածը՝ կենդանի)
export const SPAWNS = [];  // ակտիվ քարտեզի վերածննդի կետեր
export const MAP = { id: 0, name: '', theme: null };

// ---------- օգնականներ ----------
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const box = (x, z, w, d, h, c) => ({ x, z, w, d, h, c });
function stairs(x0, z0, dir, n, width, c, base = 0) {
  const out = [], dx = dir === '+x' ? 1 : dir === '-x' ? -1 : 0, dz = dir === '+z' ? 1 : dir === '-z' ? -1 : 0;
  for (let i = 0; i < n; i++) { const t = i + 0.5; out.push({ x: x0 + dx * t, z: z0 + dz * t, w: dx ? 1 : width, d: dz ? 1 : width, h: base + 0.5 * (i + 1), c, step: true }); }
  return out;
}
const perimeter = (a, c, h = 7) => [
  { x: 0, z: -a - 0.5, w: a * 2 + 2, d: 1, h, c, wall: true }, { x: 0, z: a + 0.5, w: a * 2 + 2, d: 1, h, c, wall: true },
  { x: -a - 0.5, z: 0, w: 1, d: a * 2, h, c, wall: true }, { x: a + 0.5, z: 0, w: 1, d: a * 2, h, c, wall: true },
];
// Տեռասներ՝ ամեն աստիճան 1.5 մ (ցատկելով բարձրանալու համար)
function terraces(x, z, sizes, c, step = 1.5, cs = null) {
  return sizes.map(([w, d], i) => box(x, z, w, d, step * (i + 1), cs ? cs[i % cs.length] : c));
}

// ---------- թեմաներ ----------
const T = {
  day:    { sky: [0xe0f2ff, 0x80bdff, 0x2e73eb], fog: [0xcfe6f7, 0.0045], sun: [0xfff1dc, 2.5, [30, 50, 20]], hemi: [0xcfe8ff, 0xb9a890, 0.8], exposure: 0.82, floor: 0xffffff, ground: 0x8fa9c0, accent: 0xff8a2a, neon: 0x4cc9f0, clouds: 1, stars: 0 },
  sunset: { sky: [0xffc58a, 0xe58aa8, 0x4a3b8f], fog: [0xf2b99a, 0.006], sun: [0xffb066, 2.4, [-40, 14, 25]], hemi: [0xffd2b0, 0x7a5a6a, 0.75], exposure: 0.85, floor: 0xffe1cc, ground: 0x7a5a6a, accent: 0xff5a36, neon: 0xffd36e, clouds: 0.8, stars: 0 },
  night:  { sky: [0x4a52a0, 0x242a6a, 0x0a0c2a], fog: [0x242a5a, 0.009], sun: [0xaabcff, 2.0, [-20, 60, 10]], hemi: [0x8a9aea, 0x2a3060, 1.5], exposure: 1.2, floor: 0xaab4e0, ground: 0x0b0e22, accent: 0xff2d95, neon: 0x23f0ff, clouds: 0, stars: 1 },
  desert: { sky: [0xfff0c8, 0xa8d4ff, 0x4a8fe0], fog: [0xf0dcb0, 0.006], sun: [0xfff0d0, 2.8, [40, 55, -20]], hemi: [0xfff0d0, 0xc9a070, 0.85], exposure: 0.85, floor: 0xf6dfae, ground: 0xc9a070, accent: 0xd9531e, neon: 0xffd36e, clouds: 0.5, stars: 0 },
  snow:   { sky: [0xf4fbff, 0xbfdcff, 0x7fb2f0], fog: [0xe6f1fa, 0.008], sun: [0xf4f8ff, 2.2, [20, 45, 30]], hemi: [0xe8f4ff, 0xc8d8e8, 1.0], exposure: 0.8, floor: 0xf2f8ff, ground: 0xdfe9f2, accent: 0x2aa7ff, neon: 0x7be0ff, clouds: 0.9, stars: 0 },
  dusk:   { sky: [0xffb08a, 0x7a5a9a, 0x1c1840], fog: [0x6a5470, 0.01], sun: [0xff9a5a, 2.0, [50, 12, 10]], hemi: [0xb89ac8, 0x3a2f48, 0.7], exposure: 0.95, floor: 0xcfc4d8, ground: 0x2a2236, accent: 0xffa028, neon: 0xff6ad5, clouds: 0.4, stars: 0.4 },
  jungle: { sky: [0xe8fff0, 0x8fe0c0, 0x3a9ad8], fog: [0xc8ecd4, 0.006], sun: [0xfffbe0, 2.6, [25, 55, 25]], hemi: [0xd8ffe8, 0x6a8a58, 0.85], exposure: 0.82, floor: 0xd4f0c4, ground: 0x5a8a5a, accent: 0xff9a2a, neon: 0x7bff9a, clouds: 0.9, stars: 0 },
  candy:  { sky: [0xffe6f4, 0xffb8e0, 0xb48cff], fog: [0xffd6ee, 0.007], sun: [0xfff0f8, 2.4, [30, 50, 30]], hemi: [0xffe8f8, 0xd8a8d8, 0.95], exposure: 0.8, floor: 0xfff0fa, ground: 0xe8b0d8, accent: 0xff4fa0, neon: 0x6af0ff, clouds: 1, stars: 0 },
};

// ---------- քարտեզներ ----------
const PAL = {
  day: { white: 0xeef4fa, blue: 0xa9cbe8, steel: 0x8fa8c0, deep: 0x5f86b0, orange: 0xff8a2a, sand: 0xf3e3c3 },
};

function mapArena() { // 1. Arena (դասական)
  const C = PAL.day, B = [];
  B.push(box(0, 0, 16, 16, 2, C.blue), box(0, 0, 5, 5, 4, C.white),
    ...stairs(12, 0, '-x', 4, 3, C.blue), ...stairs(-12, 0, '+x', 4, 3, C.blue), ...stairs(0, 12, '-z', 4, 3, C.blue), ...stairs(0, -12, '+z', 4, 3, C.blue),
    box(5, 5, 2, 2, 3, C.orange), box(-5, -5, 2, 2, 3, C.orange), box(5, -5, 2, 2, 3, C.steel), box(-5, 5, 2, 2, 3, C.steel),
    box(-24, -24, 8, 8, 3, C.white), ...stairs(-14, -24, '-x', 6, 3, C.blue), box(24, -24, 8, 8, 3, C.blue), ...stairs(14, -24, '+x', 6, 3, C.blue),
    box(-24, 24, 8, 8, 3, C.blue), ...stairs(-14, 24, '-x', 6, 3, C.blue), box(24, 24, 8, 8, 3, C.white), ...stairs(14, 24, '+x', 6, 3, C.blue),
    box(0, -20, 14, 1.5, 4, C.steel), box(0, 20, 14, 1.5, 4, C.steel), box(-32, 0, 3, 10, 3.5, C.deep), box(32, 0, 3, 10, 3.5, C.deep),
    box(-12, -10, 2, 2, 1, C.orange), box(12, 10, 2, 2, 1, C.orange), box(-12, 10, 2, 2, 1, C.sand), box(12, -10, 2, 2, 1, C.sand),
    box(-6, -26, 3, 3, 2, C.blue), box(6, 26, 3, 3, 2, C.blue), box(6, -26, 3, 3, 2, C.steel), box(-6, 26, 3, 3, 2, C.steel),
    box(-18, 0, 1.5, 6, 2, C.white), box(18, 0, 1.5, 6, 2, C.white), box(-34, -14, 2, 2, 1, C.orange), box(34, 14, 2, 2, 1, C.orange));
  return { arena: 40, theme: 'day', wall: C.white, boxes: B, spawns: [[-34, -34], [34, -34], [-34, 34], [34, 34], [0, -27], [0, 27], [-26, 0], [26, 0], [-14, -32], [14, 32], [-14, 32], [14, -32]] };
}

function mapFortress() { // 2. Fortress՝ ամրոց մայրամուտին
  const c = { stone: 0xe8d4c0, dark: 0xb89a88, red: 0xd9674a, gold: 0xf2c46a }, B = [];
  // ներքին բակ՝ 4 պատ՝ կենտրոնում անցքերով
  for (const s of [-1, 1]) {
    B.push(box(s * 9, -7, 8, 1.5, 4, c.stone), box(s * 9, 7, 8, 1.5, 4, c.stone), box(-7, s * 9, 1.5, 8, 4, c.stone), box(7, s * 9, 1.5, 8, 4, c.stone));
  }
  for (const [x, z] of [[-9, -9], [9, -9], [-9, 9], [9, 9]]) B.push(box(x * 1.0, z * 1.0, 3.5, 3.5, 5.5, c.dark));
  B.push(box(0, 0, 4, 4, 3, c.gold), box(0, 0, 8, 8, 1.5, c.dark));
  // արտաքին ամրություններ՝ աշտարակներ աստիճաններով
  for (const [x, z, d] of [[-28, -28, '+x'], [28, -28, '-x'], [-28, 28, '+x'], [28, 28, '-x']]) {
    B.push(box(x, z, 7, 7, 3.5, c.stone), ...stairs(x + (d === '+x' ? 3.5 : -3.5), z, d === '+x' ? '+x' : '-x', 0, 3, c.dark));
    const ex = x + (x < 0 ? 3.5 : -3.5); B.push(...stairs(ex, z, x < 0 ? '+x' : '-x', 7, 3, c.dark));
  }
  B.push(box(-30, 0, 2, 12, 2.5, c.red), box(30, 0, 2, 12, 2.5, c.red), box(0, -30, 12, 2, 2.5, c.red), box(0, 30, 12, 2, 2.5, c.red));
  for (const [x, z] of [[-18, 0], [18, 0], [0, -18], [0, 18], [-18, -18], [18, 18], [-18, 18], [18, -18]]) B.push(box(x, z, 2.2, 2.2, 1.6, c.gold));
  return { arena: 40, theme: 'sunset', wall: c.dark, boxes: B, spawns: [[-36, -14], [36, 14], [-36, 14], [36, -14], [-14, -36], [14, 36], [14, -36], [-14, 36], [-22, 0], [22, 0], [0, -24], [0, 24]] };
}

function mapNeon() { // 3. Neon City՝ գիշերային քաղաք
  const c = [0x5a6ab8, 0x7a5ab8, 0x3a86b8, 0x9a4a9a], r = rng(7), B = [];
  const cs = [-27, -9, 9, 27];
  for (const x of cs) for (const z of cs) {
    if (Math.abs(x) < 10 && Math.abs(z) < 10 && x === 9 && z === 9) continue;
    const h = [3, 4.5, 3, 6, 4.5][Math.floor(r() * 5)];
    B.push(box(x, z, 9, 9, h, c[Math.floor(r() * 4)]));
  }
  // մի քանի շենք՝ աստիճաններով
  B.push(...stairs(-9, -22.5 - 0, '+z', 0, 3, c[0]));
  const roofStairs = (bx, bz, dir) => { const e = dir === '+x' ? bx + 4.5 : dir === '-x' ? bx - 4.5 : bx; const f = dir === '+z' ? bz + 4.5 : dir === '-z' ? bz - 4.5 : bz; return stairs(e, f, dir, 6, 3, 0x6a6aa8); };
  B.push(...roofStairs(-27, -27, '+x'), ...roofStairs(27, 27, '-x'), ...roofStairs(-9, 27, '-z'));
  return { arena: 40, theme: 'night', wall: 0x4a5aa0, boxes: B.filter((b) => !(Math.abs(b.x - -27) < 0.1 && Math.abs(b.z - -27) < 0.1 && b.h > 3.01) || true), spawns: [[-18, -18], [18, 18], [-18, 18], [18, -18], [0, 0], [-18, 0], [18, 0], [0, -18], [0, 18], [-36, -36], [36, 36], [36, -36]] };
}

function mapCanyon() { // 4. Canyon՝ անապատ, տեռասային մեսաներ
  const c = [0xe8b87a, 0xd9a066, 0xc98a54, 0xb97848], B = [];
  B.push(...terraces(-24, -22, [[18, 12], [12, 8], [6, 4]], 0, 1.5, c), ...terraces(24, 22, [[18, 12], [12, 8], [6, 4]], 0, 1.5, c));
  B.push(...terraces(24, -22, [[12, 16], [8, 10], [4, 4]], 0, 1.5, c), ...terraces(-24, 22, [[12, 16], [8, 10], [4, 4]], 0, 1.5, c));
  B.push(...terraces(0, 0, [[10, 10], [6, 6]], 0, 1.5, c));
  for (const [x, z, h] of [[-8, -8, 3.5], [8, 8, 3.5], [-8, 8, 2.5], [8, -8, 2.5], [0, -30, 4], [0, 30, 4], [-34, 0, 3], [34, 0, 3]]) B.push(box(x, z, 2.4, 2.4, h, 0xa86a40));
  for (const [x, z] of [[-16, 0], [16, 0], [0, -16], [0, 16]]) B.push(box(x, z, 3, 1.5, 1.2, 0xc98a54));
  return { arena: 40, theme: 'desert', wall: 0xc98a54, boxes: B, spawns: [[-36, -4], [36, 4], [-4, -36], [4, 36], [-34, -34], [34, 34], [-34, 34], [34, -34], [-14, -14], [14, 14], [-14, 14], [14, -14]] };
}

function mapFrost() { // 5. Frost Base՝ երկու բազա սառույցի վրա
  const c = { ice: 0xcfe8ff, snow: 0xf4f8ff, steel: 0x8fb0d0, red: 0xe05a5a, blue: 0x4a8ae0 }, B = [];
  for (const s of [-1, 1]) {
    const x = s * 28, col = s < 0 ? c.red : c.blue;
    B.push(box(x, -9, 12, 1.5, 3.5, c.steel), box(x, 9, 12, 1.5, 3.5, c.steel), box(x + s * 6, 0, 1.5, 12, 3.5, c.steel), box(x, 0, 4, 4, 3, col));
    B.push(...stairs(x - s * 1.5, 0, s < 0 ? '+z' : '-z', 0, 3, c.snow));
    B.push(box(x - s * 4, -4.5, 2, 2, 1.5, c.ice), box(x - s * 4, 4.5, 2, 2, 1.5, c.ice));
    B.push(box(s * 14, -22, 6, 3, 2.5, c.snow), box(s * 14, 22, 6, 3, 2.5, c.snow));
  }
  B.push(box(0, 0, 10, 10, 1.5, c.ice), box(0, 0, 4, 4, 3, c.snow), box(0, -14, 3, 3, 1.5, c.ice), box(0, 14, 3, 3, 1.5, c.ice), box(-8, -8, 2, 2, 2.5, c.ice), box(8, 8, 2, 2, 2.5, c.ice), box(-8, 8, 2, 2, 2.5, c.ice), box(8, -8, 2, 2, 2.5, c.ice));
  for (const [x, z] of [[-18, -14], [18, 14], [-18, 14], [18, -14], [-4, 24], [4, -24]]) B.push(box(x, z, 4, 1.5, 1.5, c.ice));
  return { arena: 40, theme: 'snow', wall: c.snow, boxes: B, spawns: [[-36, -4], [-36, 4], [36, -4], [36, 4], [-22, -30], [22, 30], [-22, 30], [22, -30], [0, -34], [0, 34]] };
}

function mapPyramid() { // 6. Pyramid
  const c = [0xf0d890, 0xe6c878, 0xdcb860, 0xd0a850, 0xc49a42], B = [];
  B.push(...terraces(0, 0, [[28, 28], [22, 22], [16, 16], [10, 10], [4, 4]], 0, 1.5, c));
  for (const [x, z] of [[-30, -30], [30, 30], [-30, 30], [30, -30]]) B.push(...terraces(x, z, [[8, 8], [4, 4]], 0, 1.5, c));
  for (const [x, z] of [[-18, 0], [18, 0], [0, -34], [0, 34]]) B.push(box(x, z, 1.6, 1.6, 5, 0xc49a42));
  for (const [x, z] of [[-34, 0], [34, 0], [-18, 18], [18, -18], [-18, -18], [18, 18]]) B.push(box(x, z, 3, 3, 1.5, c[1]));
  return { arena: 40, theme: 'desert', wall: 0xdcb860, boxes: B, spawns: [[-36, -14], [36, 14], [-36, 14], [36, -14], [-14, -36], [14, 36], [14, -36], [-14, 36], [-24, 0], [24, 0]] };
}

function mapWarehouse() { // 7. Warehouse
  const shelf = 0x9aa6b8, crate = 0xd9a84a, c2 = 0x6a7c92, B = [];
  for (const z of [-24, -12, 12, 24]) { B.push(box(-14, z, 22, 2, 2.6, shelf), box(14, z, 22, 2, 2.6, shelf)); }
  for (const [x, z] of [[-4, 0], [4, 0], [0, -4], [0, 4]]) B.push(box(x * 1.3, z * 1.3, 4, 4, 1.5, crate));
  B.push(box(0, 0, 4, 4, 3, c2));
  for (const [x, z] of [[-33, -33], [33, 33], [-33, 33], [33, -33], [-33, 0], [33, 0], [0, -33], [0, 33]]) B.push(box(x, z, 3, 3, 3, crate));
  // մեզանին՝ ուղղակի բարձրացված հարթակ հյուսիսային պատի մոտ՝ աստիճաններով
  B.push(box(0, -35, 30, 8, 3, c2), ...stairs(-15, -35, '-x', 0, 3, c2), ...stairs(-15, -33, '-x', 0, 3, c2));
  B.push(...stairs(15, -35, '-x', 6, 3, 0x8a9ab0, 0), ...stairs(-15, -35, '+x', 6, 3, 0x8a9ab0, 0));
  return { arena: 38, theme: 'dusk', wall: 0x7a8798, boxes: B, spawns: [[-34, -18], [34, 18], [-34, 18], [34, -18], [0, -18], [0, 18], [-22, 0], [22, 0], [0, 28]] };
}

function mapColosseum() { // 8. Colosseum
  const s = [0xead9b2, 0xd9c590, 0xc9b078], B = [], r = 22;
  for (let i = 0; i < 12; i++) { // պատի սեգմենտներ՝ անցքերով
    if (i % 3 === 0) continue;
    const a = (i / 12) * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r;
    B.push(box(x, z, 9, 2, 4, s[i % 3])); B[B.length - 1].rot = a;
  }
  // ռոտացիա չկա (AABB). Փոխարենը՝ ուղղանկյուն «օղակ»՝ 8 սեգմենտ
  B.length = 0;
  const seg = (x, z, w, d, h = 4) => B.push(box(x, z, w, d, h, s[(Math.abs(x + z) | 0) % 3]));
  seg(-16, -24, 10, 2); seg(16, -24, 10, 2); seg(-16, 24, 10, 2); seg(16, 24, 10, 2);
  seg(-24, -16, 2, 10); seg(-24, 16, 2, 10); seg(24, -16, 2, 10); seg(24, 16, 2, 10);
  for (const [x, z] of [[-10, -10], [10, -10], [-10, 10], [10, 10], [0, -13], [0, 13], [-13, 0], [13, 0]]) B.push(box(x, z, 2, 2, 4.5, s[0]));
  B.push(box(0, 0, 8, 8, 1.5, s[1]), box(0, 0, 3, 3, 3, s[2]));
  for (const [x, z] of [[-33, -33], [33, 33], [-33, 33], [33, -33]]) B.push(...terraces(x, z, [[6, 6], [3, 3]], 0, 1.5, s));
  return { arena: 38, theme: 'desert', wall: s[1], boxes: B, spawns: [[-30, 0], [30, 0], [0, -30], [0, 30], [-18, -18], [18, 18], [-18, 18], [18, -18], [-27, -30], [27, 30]] };
}

function mapSky() { // 9. Sky Bridges՝ կղզիներ ու կամուրջներ
  const g = [0x8fd89a, 0x6cc27a, 0x4aa65c], wood = 0xc8a070, B = [];
  for (const [x, z] of [[-22, -22], [22, -22], [-22, 22], [22, 22]]) B.push(...terraces(x, z, [[14, 14], [10, 10], [6, 6]], 0, 1.5, g));
  // կամուրջներ՝ բարձր (4.5)
  B.push(box(0, -22, 30, 3, 4.5, wood), box(0, 22, 30, 3, 4.5, wood), box(-22, 0, 3, 30, 4.5, wood), box(22, 0, 3, 30, 4.5, wood));
  B.push(...terraces(0, 0, [[10, 10], [6, 6]], 0, 1.5, g));
  for (const [x, z] of [[-10, -10], [10, 10], [-10, 10], [10, -10]]) B.push(box(x, z, 2, 2, 3, 0x6a8a58));
  return { arena: 40, theme: 'jungle', wall: 0x6a8a58, boxes: B, spawns: [[-36, 0], [36, 0], [0, -36], [0, 36], [-10, 0], [10, 0], [0, -10], [0, 10], [-36, -36], [36, 36]] };
}

function mapCandy() { // 10. Candy Maze՝ լաբիրինթոս (ֆիքս seed)
  const N = 8, cell = 8, a = (N * cell) / 2, r = rng(2024), B = [];
  const col = [0xff9ccc, 0xffc2e2, 0xb8e6ff, 0xd6c2ff, 0xfff0a8];
  const vis = Array.from({ length: N }, () => Array(N).fill(false)), wallsV = Array.from({ length: N + 1 }, () => Array(N).fill(true)), wallsH = Array.from({ length: N }, () => Array(N + 1).fill(true));
  const stack = [[0, 0]]; vis[0][0] = true;
  while (stack.length) {
    const [x, y] = stack[stack.length - 1], nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [x + dx, y + dy, dx, dy]).filter(([nx, ny]) => nx >= 0 && ny >= 0 && nx < N && ny < N && !vis[nx][ny]);
    if (!nb.length) { stack.pop(); continue; }
    const [nx, ny, dx, dy] = nb[Math.floor(r() * nb.length)]; vis[nx][ny] = true;
    if (dx) wallsV[Math.max(x, nx)][y] = false; else wallsH[x][Math.max(y, ny)] = false;
    stack.push([nx, ny]);
  }
  for (let k = 0; k < 14; k++) { const i = 1 + Math.floor(r() * (N - 1)), j = Math.floor(r() * N); wallsV[i][j] = false; const i2 = Math.floor(r() * N), j2 = 1 + Math.floor(r() * (N - 1)); wallsH[i2][j2] = false; } // օղակներ
  for (let i = 1; i < N; i++) for (let j = 0; j < N; j++) if (wallsV[i][j]) B.push(box(-a + i * cell, -a + j * cell + cell / 2, 1, cell + 1, 3, col[(i + j) % 5]));
  for (let i = 0; i < N; i++) for (let j = 1; j < N; j++) if (wallsH[i][j]) B.push(box(-a + i * cell + cell / 2, -a + j * cell, cell + 1, 1, 3, col[(i * 2 + j) % 5]));
  for (const [x, z] of [[0, 0]]) B.push(box(x, z, 4, 4, 1.5, 0xffe066));
  const ctr = (i) => -a + i * cell + cell / 2;
  return { arena: a, theme: 'candy', wall: 0xff9ccc, boxes: B, spawns: [[ctr(0), ctr(0)], [ctr(7), ctr(0)], [ctr(0), ctr(7)], [ctr(7), ctr(7)], [ctr(3), ctr(3)], [ctr(4), ctr(4)], [ctr(3), ctr(4)], [ctr(4), ctr(3)]], wallH: 4 };
}

const GENS = [
  ['Arena', mapArena], ['Fortress', mapFortress], ['Neon City', mapNeon], ['Canyon', mapCanyon], ['Frost Base', mapFrost],
  ['Pyramid', mapPyramid], ['Warehouse', mapWarehouse], ['Colosseum', mapColosseum], ['Sky Bridges', mapSky], ['Candy Maze', mapCandy],
];
export const MAP_NAMES = GENS.map((g) => g[0]);

// Ակտիվացնում է քարտեզը (զանգվածները փոխվում են տեղում, որ import-ները կենդանի մնան)
export function setMap(i) {
  i = ((i % MAP_COUNT) + MAP_COUNT) % MAP_COUNT;
  const m = GENS[i][1]();
  ARENA = m.arena;
  BOXES.length = 0; BOXES.push(...perimeter(m.arena, m.wall, m.wallH || 7), ...m.boxes.filter((b) => !(b.w <= 0 || b.d <= 0)));
  SPAWNS.length = 0; SPAWNS.push(...m.spawns);
  MAP.id = i; MAP.name = GENS[i][0]; MAP.theme = T[m.theme]; MAP.themeName = m.theme;
  return MAP;
}
setMap(0);
