// Unified Keyboard + Virtual Thumbstick + 4-Button Touch Input.
// Implements Claude's exact touch-friendly Attack rule:
// - Attack fires immediately on press (zero release-lag).
// - Holding Attack after the swing feeds charge; releasing at >= 85% triggers Charge Break Strike.

export class InputController {
  constructor() {
    this.keys = new Set();
    this.justPressed = { attack: false, dodge: false, swap: false, ring: false, interact: false, cancel: false };
    this.justReleased = { attack: false };
    this.held = { attack: false };

    this.stickVec = { x: 0, y: 0 };
    this.stickTouchId = null;
    this.stickOrigin = { x: 0, y: 0 };
    this.touchActive = matchMedia('(pointer: coarse)').matches;
    this.inGame = false;

    this._bindKeyboard();
    this._bindTouch();
  }

  setInGame(active) {
    this.inGame = !!active;
    const layer = document.getElementById('touch-layer');
    if (layer) layer.hidden = !(this.inGame && this.touchActive);
  }

  _bindKeyboard() {
    window.addEventListener('keydown', (e) => {
      const code = e.code;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(code)) {
        e.preventDefault();
      }
      if (!this.keys.has(code)) {
        if (code === 'Space' || code === 'KeyJ') {
          this.justPressed.attack = true;
          this.held.attack = true;
        }
        if (code === 'KeyK' || code === 'ShiftLeft' || code === 'ShiftRight') this.justPressed.dodge = true;
        if (code === 'KeyQ') this.justPressed.swap = true;
        if (code === 'Tab' || code === 'KeyI') this.justPressed.ring = true;
        if (code === 'Escape') this.justPressed.cancel = true;
        if (code === 'KeyE' || code === 'Enter') this.justPressed.interact = true;
      }
      this.keys.add(code);
    }, { passive: false });

    window.addEventListener('keyup', (e) => {
      const code = e.code;
      this.keys.delete(code);
      if (code === 'Space' || code === 'KeyJ') {
        if (!this.keys.has('Space') && !this.keys.has('KeyJ')) {
          this.held.attack = false;
          this.justReleased.attack = true;
        }
      }
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      this.held.attack = false;
      this.stickVec.x = 0;
      this.stickVec.y = 0;
    });
  }

  _bindTouch() {
    const layer = document.getElementById('touch-layer');
    const zone = document.getElementById('stick-zone');
    const knob = document.getElementById('stick-knob');
    if (!layer || !zone || !knob) return;

    const showTouch = () => {
      this.touchActive = true;
      if (this.inGame) layer.hidden = false;
    };
    window.addEventListener('touchstart', showTouch, { once: true, passive: true });
    layer.hidden = true;

    const maxR = 42;
    const updateStick = (tx, ty) => {
      const dx = tx - this.stickOrigin.x;
      const dy = ty - this.stickOrigin.y;
      const dist = Math.hypot(dx, dy);
      const clamped = Math.min(maxR, dist);
      const nx = dist > 6 ? (dx / dist) * (clamped / maxR) : 0;
      const ny = dist > 6 ? (dy / dist) * (clamped / maxR) : 0;
      this.stickVec.x = nx;
      this.stickVec.y = ny;
      knob.style.transform = `translate(calc(-50% + ${nx * maxR}px), calc(-50% + ${ny * maxR}px))`;
    };

    const resetStick = () => {
      this.stickTouchId = null;
      this.stickVec.x = 0;
      this.stickVec.y = 0;
      knob.style.transform = 'translate(-50%, -50%)';
    };

    zone.addEventListener('touchstart', (e) => {
      e.preventDefault();
      if (this.stickTouchId !== null) return;
      const t = e.changedTouches[0];
      const rect = zone.getBoundingClientRect();
      this.stickTouchId = t.identifier;
      this.stickOrigin = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      updateStick(t.clientX, t.clientY);
    }, { passive: false });

    zone.addEventListener('touchmove', (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier === this.stickTouchId) updateStick(t.clientX, t.clientY);
      }
    }, { passive: false });

    zone.addEventListener('touchend', (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.stickTouchId) resetStick();
      }
    });
    zone.addEventListener('touchcancel', resetStick);

    document.querySelectorAll('.act-btn').forEach((btn) => {
      const act = btn.dataset.act;
      const press = (e) => {
        e.preventDefault();
        btn.classList.add('pressed');
        this.justPressed[act] = true;
        if (act === 'attack') {
          this.held.attack = true;
          this.justPressed.interact = true;
        }
      };
      const release = (e) => {
        e.preventDefault();
        btn.classList.remove('pressed');
        if (act === 'attack') {
          this.held.attack = false;
          this.justReleased.attack = true;
        }
      };
      btn.addEventListener('touchstart', press, { passive: false });
      btn.addEventListener('touchend', release, { passive: false });
      btn.addEventListener('touchcancel', release, { passive: false });
      btn.addEventListener('mousedown', press);
      btn.addEventListener('mouseup', release);
    });
  }

  getMoveVector() {
    let x = this.stickVec.x;
    let y = this.stickVec.y;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft'))  x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp'))    y -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown'))  y += 1;
    const len = Math.hypot(x, y);
    if (len > 1) { x /= len; y /= len; }
    return { x, y };
  }

  consumeFrame() {
    const out = {
      move: this.getMoveVector(),
      attackPressed: this.justPressed.attack,
      attackHeld: this.held.attack,
      attackReleased: this.justReleased.attack,
      dodgePressed: this.justPressed.dodge,
      swapPressed: this.justPressed.swap,
      ringPressed: this.justPressed.ring,
      interactPressed: this.justPressed.interact,
      cancelPressed: this.justPressed.cancel,
    };
    this.justPressed.attack = false;
    this.justPressed.dodge = false;
    this.justPressed.swap = false;
    this.justPressed.ring = false;
    this.justPressed.interact = false;
    this.justPressed.cancel = false;
    this.justReleased.attack = false;
    return out;
  }
}
