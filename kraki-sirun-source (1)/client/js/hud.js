// DOM HUD՝ կյանք, զինամթերք, կարողություններ, չատ, արդյունքներ
import { WEAPONS, ABILITIES, ULT, PLAYER } from '../../shared/config.js';
import { t } from './i18n.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

export class Hud {
  constructor() {
    this.root = $('hud');
    this.localize();
  }

  localize() {
    const defs = [['dash', 'Shift'], ['heal', 'E'], ['shield', 'F'], ['ult', 'Q']];
    $('abilities').innerHTML = defs.map(([k, key]) => `<div class="ab" id="ab-${k}"><b>${key}</b><span>${t(k)}</span><div class="cd"></div><div class="t"></div></div>`).join('');
    this.ab = Object.fromEntries(defs.map(([k]) => [k, $('ab-' + k)]));
  }

  show(v) { this.root.hidden = !v; }

  update(you, dashCd) {
    const mh = you.maxHp || PLAYER.maxHp; $('hpFill').style.width = Math.min(100, (you.hp / mh) * 100) + '%'; $('hpText').textContent = Math.ceil(you.hp) + (you.shield > 0 ? ` +${Math.ceil(you.shield)}🛡` : '');
    $('armorFill').style.width = (you.armor / 50) * 100 + '%'; $('armorText').textContent = you.armor > 0 ? t('armor') + ' ' + Math.ceil(you.armor) : '';
    const w = WEAPONS[you.cur];
    $('weaponName').textContent = t('w_' + you.cur);
    $('ammo').textContent = you.reload > 0 ? '⟳' : `${you.ammo}/${w.mag}`;
    $('weaponList').innerHTML = you.weapons.map((id, i) => `<span class="${id === you.cur ? 'cur' : ''}">${i + 1}·${t('w_' + id)}</span>`).join(' ');
    $('coinsVal').textContent = you.coins;
    $('bombsVal').textContent = you.bombs;
    this._cd('dash', dashCd, ABILITIES.dash.cd);
    this._cd('heal', you.cd[0], ABILITIES.heal.cd);
    this._cd('shield', you.cd[1], ABILITIES.shield.cd);
    const ult = this.ab.ult; const k = Math.min(1, you.ult / ULT.max);
    ult.querySelector('.cd').style.height = (1 - k) * 100 + '%';
    ult.querySelector('.t').textContent = k >= 1 ? '' : Math.floor(k * 100) + '%';
    ult.classList.toggle('ready', k >= 1);
    const dead = !you.alive;
    $('deathScreen').hidden = !dead;
    if (dead) $('respawnT').textContent = Math.ceil(you.respawn);
  }

  _cd(k, left, total) {
    const el = this.ab[k]; left = Math.max(0, left);
    el.querySelector('.cd').style.height = (left / total) * 100 + '%';
    el.querySelector('.t').textContent = left > 0 ? Math.ceil(left) : '';
    el.classList.toggle('ready', left <= 0);
  }

  setNet(ping, online, fps) { $('ping').textContent = ping + ' ms'; $('online').textContent = online; $('fps').textContent = fps; }

  hitmarker(head) { const h = $('hitmarker'); h.className = 'on' + (head ? ' head' : ''); requestAnimationFrame(() => requestAnimationFrame(() => (h.className = ''))); }
  damage(angle) {
    const f = $('dmgFlash'), a = $('dmgArrow');
    a.style.transform = `rotate(${angle}rad)`;
    for (const e of [f, a]) { e.classList.add('on'); requestAnimationFrame(() => requestAnimationFrame(() => e.classList.remove('on'))); }
  }

  killfeed(m) {
    const d = document.createElement('div');
    d.textContent = `${m.killer} ${m.head ? '🎯' : '🔫'} ${m.victim}`;
    $('killfeed').prepend(d); setTimeout(() => d.remove(), 5000);
    while ($('killfeed').children.length > 5) $('killfeed').lastChild.remove();
  }

  chat(m) {
    const d = document.createElement('div');
    if (m.sys) { d.className = 'sys'; d.textContent = m.text; } else d.innerHTML = `<b>${esc(m.from)}</b>: ${esc(m.text)}`;
    $('chatLog').append(d);
    while ($('chatLog').children.length > 8) $('chatLog').firstChild.remove();
    setTimeout(() => d.remove(), 15000);
  }

  scoreboard(players, myId, show) {
    const t = $('scoreboard'); t.hidden = !show;
    if (!show) return;
    const rows = [...players].sort((a, b) => b.k - a.k || a.d - b.d);
    t.innerHTML = `<tr><th>${t('player')}</th><th>${t('kills')}</th><th>${t('deaths')}</th><th>${t('coins')}</th></tr>` +
      rows.map((p) => `<tr class="${p.id === myId ? 'me' : ''}"><td>${esc(p.n)}${p.b ? ' 🤖' : ''}</td><td>${p.k}</td><td>${p.d}</td><td>${p.c}</td></tr>`).join('');
  }

  // ռաունդի վահանակ և ավարտի ամփոփում
  roundEnd(m) { this.lastEnd = m; }
  round(rd, mapName, now = performance.now()) {
    const left = Math.max(0, rd.left), mm = Math.floor(left / 60), ss = String(Math.floor(left % 60)).padStart(2, '0');
    $('rdTime').textContent = `${mm}:${ss}`; $('rdTime').classList.toggle('low', rd.ph === 'live' && left < 15);
    $('rdMap').textContent = `${t('map')}: ${mapName}`;
    $('rdLabel').textContent = rd.ph === 'warm' ? t('warmup') : `${t('round')} ${rd.n} · ${t('firstTo', { n: rd.kl })}`;
    const ov = $('roundOverlay'), show = rd.ph === 'end' || rd.ph === 'warm';
    ov.hidden = !show;
    if (!show) return;
    if (rd.ph === 'warm') {
      $('roTitle').textContent = `${t('round')} ${rd.n + 1}`; $('roText').textContent = `${t('map')}: ${mapName} · ${t('firstTo', { n: rd.kl })}`;
      $('roBoard').innerHTML = ''; $('roNext').textContent = `${t('warmup')}: ${Math.ceil(left)}`;
    } else {
      $('roTitle').textContent = t('roundOver'); $('roText').textContent = rd.win ? `🏆 ${t('winner')}: ${rd.win}` : t('draw');
      const b = this.lastEnd?.board || [];
      $('roBoard').innerHTML = b.map(([n, k, d, bot]) => `<tr><td>${esc(n)}${bot ? ' 🤖' : ''}</td><td>${k}</td><td>${d}</td></tr>`).join('');
      $('roNext').textContent = `${t('nextRound')} ${Math.ceil(left)}`;
    }
  }

  pause(v) { $('pause').hidden = !v; }
}
