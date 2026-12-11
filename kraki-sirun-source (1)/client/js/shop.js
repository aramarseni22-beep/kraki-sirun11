// Խանութի UI՝ կատեգորիաներով (զենքեր / սարքավորում / թարմացումներ)
import { SHOP, UPGRADES } from '../../shared/config.js';
import { t } from './i18n.js';

const label = (s) => t(s.type === 'weapon' ? 'w_' + s.ref : 'item_' + s.id);
const CATS = ['weapons', 'gear', 'upgrades'];

export class Shop {
  constructor(net, sound) {
    this.net = net; this.sound = sound; this.el = document.getElementById('shop'); this.open = false;
    this.items = document.getElementById('shopItems'); this.msg = document.getElementById('shopMsg');
    this.localize();
    this.items.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) net.send({ t: 'buy', id: b.dataset.id }); });
  }
  localize() {
    this.items.innerHTML = CATS.map((c) => `<h3>${t('cat_' + c)}</h3>` + SHOP.filter((s) => s.cat === c)
      .map((s) => `<button data-id="${s.id}"><span>${label(s)}<em></em></span><b>🪙 ${s.price}</b></button>`).join('')).join('');
  }
  toggle(v = !this.open) { this.open = v; this.el.hidden = !v; this.msg.textContent = ''; }
  refresh(coins, you) {
    for (const b of this.items.querySelectorAll('button')) {
      const s = SHOP.find((x) => x.id === b.dataset.id);
      let dis = s.price > coins, note = '';
      if (s.type === 'up') { const lvl = you?.up?.[s.up] || 0, max = UPGRADES[s.up].max; note = `${lvl}/${max}`; if (lvl >= max) dis = true; }
      if (s.type === 'weapon' && you?.weapons?.includes(s.ref)) note = '✓';
      b.disabled = dis; b.querySelector('em').textContent = note;
    }
  }
  result(m) { this.msg.textContent = m.msg; if (m.ok) this.sound.buy(); }
}
