// Ստեղնաշար/մկնիկ + pointer lock
const SENS = 0.0022;

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set(); this.edges = new Set();
    this.yaw = 0; this.pitch = 0; this.fire = false;
    this.blocked = false; // չատ/խանութ բացված է
    this.onLockChange = () => {};
    this.onKey = () => {};

    addEventListener('keydown', (e) => {
      if (this.onKey(e)) return;
      if (this.blocked || e.repeat) return;
      this.keys.add(e.code); this.edges.add(e.code);
      if (['Space', 'Tab', 'ShiftLeft'].includes(e.code)) e.preventDefault();
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => { this.keys.clear(); this.fire = false; });
    addEventListener('mousedown', (e) => { if (e.button === 0 && this.locked) this.fire = true; });
    addEventListener('mouseup', (e) => { if (e.button === 0) this.fire = false; });
    addEventListener('mousemove', (e) => {
      if (!this.locked || this.blocked) return;
      this.yaw -= e.movementX * SENS;
      this.pitch = Math.max(-1.5, Math.min(1.5, this.pitch - e.movementY * SENS));
    });
    document.addEventListener('pointerlockchange', () => { if (!this.locked) this.fire = false; this.onLockChange(this.locked); });
  }
  get locked() { return document.pointerLockElement === this.canvas; }
  lock() { this.canvas.requestPointerLock?.(); }
  unlock() { document.exitPointerLock?.(); }
  down(c) { return !this.blocked && this.keys.has(c); }
  edge(c) { return this.edges.has(c); }

  // Ձևավորում է մեկ կադրի մուտքը սերվերի համար
  build(seq, dt) {
    const b = this.blocked || !this.locked;
    const slot = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8'].findIndex((c) => this.edge(c)) + 1;
    const o = {
      t: 'in', seq, dt,
      f: !b && this.down('KeyW'), b: !b && this.down('KeyS'), l: !b && this.down('KeyA'), r: !b && this.down('KeyD'),
      jump: !b && this.down('Space'), dash: !b && this.edge('ShiftLeft'),
      yaw: this.yaw, pitch: this.pitch, fire: !b && this.fire,
      reload: !b && this.edge('KeyR'), heal: !b && this.edge('KeyE'), shield: !b && this.edge('KeyF'),
      ult: !b && this.edge('KeyQ'), bomb: !b && this.edge('KeyG'), slot: b ? 0 : slot,
    };
    this.edges.clear();
    return o;
  }
}
