// Ձայնային շարժիչ՝ CC0 նմուշներ (Kenney, տես CREDITS.md) + Web Audio սինթեզ
const FILES = ['blaster', 'blaster_repeater', 'enemy_destroy', 'enemy_hurt', 'weapon_change', 'jump_a', 'land', 'walking', 'coin', 'break'];
const SHOT = { pistol: ['blaster_repeater', 1.5], rifle: ['blaster_repeater', 1.15], shotgun: ['blaster', 0.7], sniper: ['blaster', 0.55] };

export class Sound {
  constructor() { this.ctx = null; this.buf = {}; this.steps = null; this.volume = Number(localStorage.getItem('ks-vol') ?? 0.8); }

  async init() {
    if (this.ctx) { this.ctx.resume?.(); return; }
    this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.master = this.ctx.createGain(); this.master.gain.value = this.volume;
    const comp = this.ctx.createDynamicsCompressor(); this.master.connect(comp).connect(this.ctx.destination);
    await Promise.all(FILES.map(async (f) => {
      try { const r = await fetch(`sounds/${f}.mp3`); this.buf[f] = await this.ctx.decodeAudioData(await r.arrayBuffer()); } catch (e) { console.warn('sound', f, e); }
    }));
  }
  setVolume(v) { this.volume = v; localStorage.setItem('ks-vol', v); if (this.master) this.master.gain.value = v; }

  _out(pan) { if (!pan) return this.master; const p = this.ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); p.connect(this.master); return p; }
  _play(name, { rate = 1, vol = 1, pan = 0 } = {}) {
    const b = this.buf[name]; if (!this.ctx || !b) return null;
    const s = this.ctx.createBufferSource(); s.buffer = b; s.playbackRate.value = rate * (0.97 + Math.random() * 0.06);
    const g = this.ctx.createGain(); g.gain.value = vol; s.connect(g).connect(this._out(pan)); s.start(); return s;
  }
  _noise(dur, freq, vol, pan = 0) {
    const c = this.ctx; if (!c) return;
    const buf = c.createBuffer(1, Math.floor(c.sampleRate * dur), c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
    const s = c.createBufferSource(); s.buffer = buf;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
    const g = c.createGain(); g.gain.value = vol; s.connect(f).connect(g).connect(this._out(pan)); s.start();
  }
  _tone(f0, f1, dur, vol, type = 'sine') {
    const c = this.ctx; if (!c) return;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, c.currentTime); o.frequency.exponentialRampToValueAtTime(f1, c.currentTime + dur);
    g.gain.setValueAtTime(vol, c.currentTime); g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    o.connect(g).connect(this.master); o.start(); o.stop(c.currentTime + dur);
  }

  // կրակոց՝ նմուշ + սինթեզ (կոկորդային «հարված»), հեռավորությամբ ու պանորամայով
  shoot(w, vol = 0.35, pan = 0) {
    const [name, rate] = SHOT[w] || SHOT.pistol;
    this._play(name, { rate, vol: vol * 1.6, pan });
    this._noise(w === 'shotgun' ? 0.28 : w === 'sniper' ? 0.4 : 0.14, w === 'sniper' ? 2200 : 3800, vol, pan);
    if (w === 'sniper' || w === 'shotgun') this._tone(120, 40, 0.25, vol * 0.6, 'sine');
  }
  hit(head) { this._tone(head ? 1800 : 1100, 600, 0.08, 0.15, 'square'); }
  hurt() { this._play('enemy_hurt', { vol: 0.9 }); }
  kill() { this._play('coin', { rate: 1.2, vol: 0.8 }); }
  buy() { this._play('coin', { vol: 0.7 }); }
  weaponSwitch() { this._play('weapon_change', { vol: 0.6 }); }
  jump() { this._play('jump_a', { vol: 0.5 }); }
  land() { this._play('land', { vol: 0.6 }); }
  ability(k) {
    if (k === 'nova') { this._play('enemy_destroy', { rate: 0.6, vol: 1 }); this._tone(90, 900, 0.6, 0.2, 'triangle'); }
    else if (k === 'heal') this._play('coin', { rate: 0.7, vol: 0.7 });
    else this._play('weapon_change', { rate: 0.6, vol: 0.8 });
  }
  throwBomb() { this._noise(0.25, 1500, 0.25); this._tone(300, 120, 0.25, 0.15, 'triangle'); }
  boom(vol = 1, pan = 0) {
    this._play('enemy_destroy', { rate: 0.5, vol: vol * 1.2, pan }); this._play('break', { rate: 0.6, vol: vol * 0.8, pan });
    this._noise(0.9, 900, vol * 0.8, pan); this._tone(80, 25, 0.7, vol * 0.7, 'sine');
  }
  beep() { this._tone(1500, 1500, 0.04, 0.05, 'square'); }

  // քայլերի հանգույց (walking.mp3)՝ միանում/անջատվում է շարժման հետ
  stepsOn(on) {
    if (!this.ctx || !this.buf.walking) return;
    if (on && !this.steps) {
      const s = this.ctx.createBufferSource(); s.buffer = this.buf.walking; s.loop = true; s.playbackRate.value = 1.25;
      const g = this.ctx.createGain(); g.gain.value = 0.35; s.connect(g).connect(this.master); s.start(); this.steps = s;
    } else if (!on && this.steps) { try { this.steps.stop(); } catch {} this.steps = null; }
  }
}
