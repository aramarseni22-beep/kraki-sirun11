import { PLAYER, ECON, BOMB } from '../shared/config.js';
import { newBody } from '../shared/physics.js';

export function createPlayer(id, name, { bot = false, ws = null } = {}) {
  return {
    ...newBody(), id, name, bot, ws,
    alive: false, hp: PLAYER.maxHp, armor: 0, shield: 0, shieldT: 0, healT: 0,
    cd: { heal: 0, shield: 0 }, ult: 0, coins: ECON.start, kills: 0, deaths: 0,
    up: { dmg: 0, reload: 0, cd: 0, hp: 0 }, weapons: ['pistol'], cur: 'pistol', ammo: { pistol: 12 },
    bombs: BOMB.start, nextBomb: 0, reloadT: 0, nextFire: 0, fireHeld: false, deadAt: 0, lastSeq: 0,
  };
}

export const cleanName = (s) =>
  String(s || '').replace(/[^\p{L}\p{N} _\-]/gu, '').trim().slice(0, 16) || 'Խաղացող';
