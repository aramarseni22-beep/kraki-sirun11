// Մուտքի կետ
import { Game } from './game.js';
import { Platform } from './platform.js';
import { LANGS, getLang, setLang, applyDom, t } from './i18n.js';

const $ = (id) => document.getElementById(id);

function renderMenu(game) {
  applyDom();
  $('helpList').innerHTML = [
    `<b>WASD</b> ${t('move')} · <b>Space</b> ${t('jump')} · <b>🖱</b> ${t('aimFire')} · <b>R</b> ${t('reload')}`,
    `<b>Shift</b> ${t('dash')} · <b>E</b> ${t('heal')} · <b>F</b> ${t('shield')} · <b>Q</b> ${t('ult')}`,
    `<b>1–8</b> / <b>G</b> 💣 ${t('weapons')} · <b>B</b> ${t('shop')} · <b>Tab</b> ${t('scores')} · <b>Enter</b> ${t('chat')} (/help)`,
  ].map((s) => `<li>${s}</li>`).join('');
  $('qualSel').innerHTML = ['auto', 'low', 'medium', 'high'].map((q) => `<option value="${q}">${t('q_' + q)}</option>`).join('');
  $('qualSel').value = game.settings.mode;
}

(async () => {
  Platform.loadingStart();
  await Platform.init();
  const game = new Game($('view'));
  window.__game = game; // dev/screenshot hook

  $('langSel').innerHTML = Object.entries(LANGS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
  $('langSel').value = getLang();
  $('langSel').addEventListener('change', (e) => { setLang(e.target.value); renderMenu(game); });
  $('qualSel').addEventListener('change', (e) => game.settings.setMode(e.target.value));
  renderMenu(game);

  const nameInput = $('nameInput');
  nameInput.value = localStorage.getItem('ks-name') || '';
  const play = async () => {
    const name = nameInput.value.trim() || 'Player' + Math.floor(Math.random() * 99);
    localStorage.setItem('ks-name', name);
    $('menuErr').textContent = t('connecting');
    try { await game.start(name); $('menu').hidden = true; $('menuErr').textContent = ''; }
    catch { $('menuErr').textContent = t('connectFail'); }
  };
  $('playBtn').addEventListener('click', play);
  nameInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') play(); });
  Platform.loadingStop();
})();
