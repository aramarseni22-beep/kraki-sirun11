// Ընդհանուր կարգավորումներ (սերվեր + կլիենտ)
export const NET = { PORT: 3000, TICK_MS: 50 };

export const PLAYER = {
  radius: 0.45, height: 1.8, eye: 1.62, headY: 1.45,
  speed: 7, jump: 7.6, gravity: 22, maxHp: 100,
  accelGround: 14, accelAir: 3,
};

export const DASH = { speed: 24, time: 0.18, cd: 5 };

export const ABILITIES = {
  dash:   { name: 'Սուրք',        key: 'Shift', cd: DASH.cd },
  heal:   { name: 'Բուժում',      key: 'E', cd: 12, amount: 40, time: 5 },
  shield: { name: 'Վահան',        key: 'F', cd: 15, amount: 60, time: 5 },
  ult:    { name: 'Կրակե անձրև',  key: 'Q' },
};

export const ULT = { radius: 9, damage: 70, max: 100, perDamage: 0.5, perKill: 25 };

export const BOMB = { start: 2, max: 8, speed: 15, fuse: 2.2, radius: 6.5, damage: 110, cooldown: 0.8 };

// Ռաունդներ՝ տաքացում → խաղ → ավարտ, ամեն ռաունդ նոր քարտեզ
export const ROUND = { warmup: 8, time: 150, end: 9, killLimit: 15, winBonus: 800, baseBonus: 250 };

// Թարմացումներ (մինչև ռաունդի վերջ)
export const UPGRADES = { dmg: { max: 2, mul: 0.15 }, reload: { max: 1, mul: 0.3 }, cd: { max: 1, mul: 0.3 }, hp: { max: 2, add: 25 } };

export const ECON = { start: 500, kill: 150, headshot: 50, perDamage: 0.5 };

export const WEAPONS = {
  pistol:  { name: 'Ատրճանակ', damage: 22, rpm: 360, mag: 12, reload: 1.2, spread: 0.008, pellets: 1, range: 90, auto: false, recoil: 0.012, color: 0xffb3d9, len: 0.35 },
  rifle:   { name: 'Ավտոմատ',  damage: 18, rpm: 600, mag: 30, reload: 2.0, spread: 0.02,  pellets: 1, range: 100, auto: true,  recoil: 0.01,  color: 0x7de3ff, len: 0.6 },
  shotgun: { name: 'Որսորդական', damage: 9, rpm: 70,  mag: 6,  reload: 2.4, spread: 0.07,  pellets: 8, range: 40,  auto: false, recoil: 0.04,  color: 0xffd36e, len: 0.5 },
  smg:     { name: 'SMG',       damage: 11, rpm: 900, mag: 32, reload: 1.6, spread: 0.035, pellets: 1, range: 70,  auto: true,  recoil: 0.007, color: 0xffd36e, len: 0.4 },
  magnum:  { name: 'Magnum',    damage: 58, rpm: 140, mag: 6,  reload: 2.0, spread: 0.004, pellets: 1, range: 120, auto: false, recoil: 0.045, color: 0xff8a2a, len: 0.45 },
  lmg:     { name: 'LMG',       damage: 15, rpm: 720, mag: 70, reload: 3.6, spread: 0.03,  pellets: 1, range: 100, auto: true,  recoil: 0.012, color: 0x7bd05a, len: 0.7 },
  dmr:     { name: 'DMR',       damage: 40, rpm: 220, mag: 10, reload: 2.2, spread: 0.003, pellets: 1, range: 160, auto: false, recoil: 0.03,  color: 0xb69cff, len: 0.8 },
  sniper:  { name: 'Դիպուկահար', damage: 90, rpm: 45, mag: 5,  reload: 2.8, spread: 0.001, pellets: 1, range: 200, auto: false, recoil: 0.05,  color: 0xb69cff, len: 0.85 },
};

export const SHOP = [
  // զենքեր
  { id: 'w_smg',     cat: 'weapons', type: 'weapon', ref: 'smg',     price: 500 },
  { id: 'w_magnum',  cat: 'weapons', type: 'weapon', ref: 'magnum',  price: 700 },
  { id: 'w_shotgun', cat: 'weapons', type: 'weapon', ref: 'shotgun', price: 600 },
  { id: 'w_rifle',   cat: 'weapons', type: 'weapon', ref: 'rifle',   price: 800 },
  { id: 'w_dmr',     cat: 'weapons', type: 'weapon', ref: 'dmr',     price: 1200 },
  { id: 'w_lmg',     cat: 'weapons', type: 'weapon', ref: 'lmg',     price: 1800 },
  { id: 'w_sniper',  cat: 'weapons', type: 'weapon', ref: 'sniper',  price: 1500 },
  // սարքավորում
  { id: 'armor',     cat: 'gear', type: 'armor',  price: 400 },
  { id: 'armor2',    cat: 'gear', type: 'armor2', price: 900 },
  { id: 'medkit',    cat: 'gear', type: 'medkit', price: 250 },
  { id: 'heal',      cat: 'gear', type: 'heal',   price: 500 },
  { id: 'bombs',     cat: 'gear', type: 'bombs',  price: 300, n: 2 },
  { id: 'bombs2',    cat: 'gear', type: 'bombs',  price: 550, n: 4 },
  { id: 'ult',       cat: 'gear', type: 'ult',    price: 1000 },
  // թարմացումներ
  { id: 'up_dmg',    cat: 'upgrades', type: 'up', up: 'dmg',    price: 900 },
  { id: 'up_reload', cat: 'upgrades', type: 'up', up: 'reload', price: 600 },
  { id: 'up_cd',     cat: 'upgrades', type: 'up', up: 'cd',     price: 700 },
  { id: 'up_hp',     cat: 'upgrades', type: 'up', up: 'hp',     price: 800 },
];
