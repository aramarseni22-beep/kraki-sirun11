// Չատի հրամաններ: /help /name /stats /suicide /buy /players /bots
import { SHOP } from '../shared/config.js';
import { cleanName } from './player.js';

export function runCommand(game, p, text) {
  const [cmd, ...args] = text.slice(1).trim().split(/\s+/);
  const say = (msg) => game.send(p, { t: 'chat', sys: true, text: msg });
  const sayKey = (key, args) => game.send(p, { t: 'chat', sys: true, key, args });
  switch ((cmd || '').toLowerCase()) {
    case 'help':
      sayKey('commands');
      break;
    case 'name': {
      const n = cleanName(args.join(' '));
      game.broadcast({ t: 'chat', sys: true, text: `${p.name} → ${n}` });
      p.name = n;
      break;
    }
    case 'stats':
      sayKey('stats', { k: p.kills, d: p.deaths, c: Math.floor(p.coins) });
      break;
    case 'suicide':
      if (p.alive) game.damage(p, 9999, p, false, 'suicide');
      break;
    case 'shop':
      sayKey('shopList', { items: SHOP.map((s) => [s.id, s.price]) });
      break;
    case 'buy':
      game.buy(p, args[0]);
      break;
    case 'players':
      say([...game.players.values()].map((q) => q.name + (q.bot ? ' 🤖' : '')).join(', '));
      break;
    case 'bots': {
      const n = Math.max(0, Math.min(8, parseInt(args[0], 10) || 0));
      game.bots.fixed = n;
      sayKey('bots', { n });
      break;
    }
    case 'difficulty': {
      const d = (args[0] || '').toLowerCase();
      if (['easy', 'normal', 'hard'].includes(d)) game.bots.difficulty = d;
      sayKey('difficulty', { d: game.bots.difficulty });
      break;
    }
    default:
      sayKey('unknownCmd');
  }
}
