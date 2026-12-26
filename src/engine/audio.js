// Lightweight SNES-inspired Web Audio SFX & per-zone short loop manager.
// Keeps memory tiny by unloading unused zone buffers and playing warm synthesized SFX immediately.

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.currentZone = null;
    this.trackRequest = 0;
    this.musicNode = null;
    this.musicGain = null;
    this.buffers = new Map();
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.28;
      this.musicGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(m) {
    this.muted = !!m;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this.muted ? 0 : 0.28, this.ctx.currentTime, 0.05);
    }
  }

  async playZoneMusic(trackKey, url) {
    if (!this.ctx || this.currentZone === trackKey) return;
    const request = ++this.trackRequest;
    this.currentZone = trackKey;
    try {
      if (this.musicNode) {
        try { this.musicNode.stop(); } catch {}
        this.musicNode.disconnect();
        this.musicNode = null;
      }
      // Keep only the active zone's decoded audio buffer to stay light on mobile RAM
      this.buffers.clear();
      if (!url) return;
      const resp = await fetch(url);
      if (!resp.ok) throw new Error('Track unavailable');
      const arr = await resp.arrayBuffer();
      const buf = await this.ctx.decodeAudioData(arr);
      if (this.trackRequest !== request) return;
      this.buffers.set(trackKey, buf);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.connect(this.musicGain);
      src.start();
      this.musicNode = src;
    } catch {
      if (this.trackRequest === request) this.currentZone = null;
    }
  }

  playSfx(name) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    const osc = (type, f0, f1, dur, vol = 0.16, delay = 0) => {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f0, t + delay);
      if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + delay + dur);
      g.gain.setValueAtTime(vol, t + delay);
      g.gain.exponentialRampToValueAtTime(0.001, t + delay + dur);
      o.connect(g);
      g.connect(this.ctx.destination);
      o.start(t + delay);
      o.stop(t + delay + dur + 0.01);
    };

    switch (name) {
      case 'wave':
        osc('sine', 155, 48, .34, .18);
        break;
      case 'roll_warning':
        osc('triangle', 390, 1420, .13, .2);
        break;
      case 'sword':
        osc('triangle', 540, 170, 0.10, 0.17);
        osc('sawtooth', 980, 260, 0.07, 0.06);
        break;
      case 'charge_release':
        osc('sawtooth', 320, 880, 0.16, 0.16);
        osc('triangle', 660, 220, 0.22, 0.18, 0.04);
        break;
      case 'whip':
        osc('sawtooth', 420, 1480, 0.08, 0.12);
        osc('square', 1600, 320, 0.06, 0.14, 0.07);
        break;
      case 'clink':
        osc('square', 1320, 1760, 0.06, 0.13);
        osc('triangle', 2180, 1960, 0.11, 0.10, 0.03);
        break;
      case 'flip':
        osc('triangle', 260, 620, 0.14, 0.18);
        osc('sine', 520, 880, 0.12, 0.12, 0.06);
        break;
      case 'hit':
        osc('sawtooth', 190, 70, 0.12, 0.22);
        break;
      case 'hurt':
        osc('sawtooth', 260, 110, 0.18, 0.22);
        osc('square', 160, 85, 0.14, 0.14, 0.05);
        break;
      case 'bush':
        osc('triangle', 460, 180, 0.09, 0.11);
        break;
      case 'coin':
        osc('sine', 987, 987, 0.07, 0.13);
        osc('sine', 1318, 1318, 0.14, 0.13, 0.06);
        break;
      case 'bell':
        osc('sine', 523.25, 520, 0.65, 0.18);
        osc('triangle', 1046.5, 1040, 0.45, 0.10);
        osc('sine', 1568, 1555, 0.30, 0.06);
        break;
      case 'chest':
        osc('triangle', 523.25, 523.25, 0.12, 0.16, 0.00);
        osc('triangle', 659.25, 659.25, 0.12, 0.16, 0.10);
        osc('triangle', 783.99, 783.99, 0.14, 0.16, 0.20);
        osc('triangle', 1046.5, 1046.5, 0.32, 0.18, 0.32);
        break;
      case 'inn':
        osc('sine', 392, 392, 0.16, 0.14, 0.00);
        osc('sine', 493.88, 493.88, 0.16, 0.14, 0.15);
        osc('sine', 587.33, 587.33, 0.18, 0.14, 0.30);
        osc('sine', 783.99, 783.99, 0.42, 0.16, 0.46);
        break;
      case 'ring':
        osc('sine', 640, 880, 0.08, 0.11);
        break;
      case 'dodge':
        osc('triangle', 340, 140, 0.10, 0.12);
        break;
    }
  }
}
