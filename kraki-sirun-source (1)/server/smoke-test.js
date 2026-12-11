// Արագ թեստ՝ միանում է, շարժվում, կրակում, գնում
import { WebSocket } from 'ws';
const ws = new WebSocket(`ws://localhost:${process.env.PORT || 3000}/ws`);
let snaps = 0, seq = 0, got = {};
ws.on('open', () => ws.send(JSON.stringify({ t: 'join', name: 'Թեստ' })));
ws.on('message', (d) => {
  const m = JSON.parse(d); got[m.t] = (got[m.t] || 0) + 1;
  if (m.t === 'snap' && ++snaps === 20) {
    ws.send(JSON.stringify({ t: 'buy', id: 'w_rifle' }));
    ws.send(JSON.stringify({ t: 'chat', text: '/stats' }));
  }
  if (m.t === 'snap' && snaps === 40) {
    console.log('you:', JSON.stringify(m.you), 'players:', m.players.length, got);
    process.exit(m.players.length >= 4 && m.you.seq > 0 ? 0 : 1);
  }
  if (m.t === 'buy') console.log('buy:', m.msg);
});
setInterval(() => ws.readyState === 1 && ws.send(JSON.stringify({ t: 'in', seq: ++seq, dt: 0.016, f: true, yaw: 0.5, pitch: 0, fire: seq % 10 < 5 })), 16);
