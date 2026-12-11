import { SERVER_URL } from './config.js';
// WebSocket կապ
export class Net {
  constructor() { this.handlers = {}; this.ws = null; this.ping = 0; }
  on(type, fn) { this.handlers[type] = fn; return this; }
  connect(name) {
    return new Promise((resolve, reject) => {
      this.ws = new WebSocket(SERVER_URL);
      this.ws.onopen = () => { this.send({ t: 'join', name }); resolve(); this._pingLoop(); };
      this.ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.t === 'pong') this.ping = Date.now() - m.c; this.handlers[m.t]?.(m); };
      this.ws.onclose = () => this.handlers.close?.();
      this.ws.onerror = reject;
    });
  }
  send(o) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(o)); }
  _pingLoop() { setInterval(() => this.send({ t: 'ping', c: Date.now() }), 2000); }
}
