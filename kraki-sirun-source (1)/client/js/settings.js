// Գրաֆիկայի որակ և FPS: «Ավտո»-ն ինքն է իջեցնում որակը, եթե FPS-ը ցածր է
export const QUALITY = {
  low:    { pixelRatio: 0.85, shadows: false, shadowSize: 0,    bloom: false, msaa: 0, motes: false },
  medium: { pixelRatio: 1.25, shadows: true,  shadowSize: 2048, bloom: false, msaa: 0, motes: true },
  high:   { pixelRatio: 2,    shadows: true,  shadowSize: 4096, bloom: true,  msaa: 4, motes: true },
};
const ORDER = ['low', 'medium', 'high'];
const TARGET_FPS = 110; // ձգտում ենք 120 FPS-ի

export class Settings {
  constructor() {
    this.mode = localStorage.getItem('ks-quality') || 'auto';
    this.level = this.mode === 'auto' ? 'high' : this.mode;
    this.onChange = () => {};
    this.fps = 0; this._frames = 0; this._acc = 0; this._low = 0; this.refreshHz = 60;
  }
  get q() { return QUALITY[this.level]; }
  setMode(mode) {
    this.mode = mode; localStorage.setItem('ks-quality', mode);
    this.level = mode === 'auto' ? 'high' : mode; this._low = 0; this.onChange(this.q);
  }
  // կանչվում է ամեն կադր
  tick(dt) {
    this._frames++; this._acc += dt;
    if (this._acc < 1) return;
    this.fps = Math.round(this._frames / this._acc);
    this.refreshHz = Math.max(this.refreshHz, this.fps);
    this._frames = 0; this._acc = 0;
    if (this.mode !== 'auto') return;
    // եթե էկրանը թույլ է տալիս ավելի, քան մենք ենք տալիս, 3 վայրկյան անընդմեջ → որակը իջեցնել
    const want = Math.min(TARGET_FPS, this.refreshHz - 5);
    this._low = this.fps < want ? this._low + 1 : 0;
    const i = ORDER.indexOf(this.level);
    if (this._low >= 3 && i > 0) { this.level = ORDER[i - 1]; this._low = 0; this.onChange(this.q); }
  }
}
