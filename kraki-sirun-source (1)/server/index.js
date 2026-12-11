// HTTP (ստատիկ ֆայլեր) + WebSocket սերվեր
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { NET } from '../shared/config.js';
import { Game } from './game.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MOUNTS = [
  ['/vendor/', path.join(root, 'node_modules/three/build')],
  ['/addons/', path.join(root, 'node_modules/three/examples/jsm')],
  ['/shared/', path.join(root, 'shared')],
  ['/', path.join(root, 'client')],
];
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.mp3': 'audio/mpeg' };

const server = http.createServer((req, res) => {
  let url = decodeURIComponent(req.url.split('?')[0]);
  if (url === '/') url = '/index.html';
  for (const [prefix, dir] of MOUNTS) {
    if (!url.startsWith(prefix)) continue;
    const file = path.normalize(path.join(dir, url.slice(prefix.length)));
    if (!file.startsWith(dir)) break;
    return fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404); return res.end('Not found'); }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
      res.end(data);
    });
  }
  res.writeHead(404); res.end('Not found');
});

const game = new Game();
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 4096 });

wss.on('connection', (ws) => {
  let me = null;
  ws.on('message', (raw) => {
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (m.t === 'join' && !me) { me = game.addPlayer(ws, m.name); return; }
    if (!me) return;
    switch (m.t) {
      case 'in': game.input(me, m); break;
      case 'buy': game.buy(me, m.id); break;
      case 'chat': game.chat(me, m.text); break;
      case 'ping': ws.send(JSON.stringify({ t: 'pong', c: m.c })); break;
    }
  });
  ws.on('close', () => me && game.removePlayer(me.id));
});

setInterval(() => game.tick(), NET.TICK_MS);
const port = process.env.PORT || NET.PORT;
server.listen(port, () => console.log(`ԿՐԱԿՈՑԻ ՍԻՐՈՒՆ → http://localhost:${port}`));
