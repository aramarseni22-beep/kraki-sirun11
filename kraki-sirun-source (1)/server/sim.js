// Արագացված սիմուլյացիա (վիրտուալ ժամանակ)՝ ռաունդների և բոտերի ստուգում
import { Game } from './game.js';
import { MAP } from '../shared/map.js';
const g = new Game(); let vt = 0; g.now = () => vt; g.last = 0;
const fake = { readyState: 1, send() {} }; const me = g.addPlayer(fake, 'Tester'); me.ws = fake;
const log = [];
const origRound = g.endRound.bind(g);
g.endRound = () => { origRound(); const r = g.ranking().slice(0, 3).map((p) => `${p.name}:${p.kills}/${p.deaths}`).join(' '); log.push(`round ${g.round.n} map=${MAP.name} -> ${r} winner=${g.round.winner}`); };
const stats = { shots: 0, maps: new Set() };
for (let i = 0; i < 20 * 1700; i++) { vt += 0.05; g.tick(); stats.maps.add(MAP.name); }
console.log(log.join('\n')); console.log('maps visited:', [...stats.maps].join(', '));
const bots = [...g.players.values()].filter((p) => p.bot); console.log('bots', bots.length, 'total kills in last round', bots.reduce((a, b) => a + b.kills, 0));
