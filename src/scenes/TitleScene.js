// Warm sunlit SNES Title Screen over live Bellvale Village vista (native DOM buttons for rock-solid touch & mouse!).
import { hasSave } from '../core/save.js';

async function enterFullscreen() {
  if (document.fullscreenElement || document.webkitFullscreenElement ||
      matchMedia('(display-mode: fullscreen)').matches) return;
  // Keep the DOM controls and the canvas together. Request during the launch gesture.
  const root = document.documentElement;
  try {
    if (root.requestFullscreen) await root.requestFullscreen({ navigationUI: 'hide' });
    else root.webkitRequestFullscreen?.();
  } catch {
    // A browser can deny fullscreen. The adventure still starts in the tab.
  }
}

export class TitleScene extends Phaser.Scene {
  constructor() {
    super('TitleScene');
  }

  create() {
    const hud = this.registry.get('hud');
    const sound = this.registry.get('soundEngine');
    const inputCtrl = this.registry.get('inputCtrl');
    if (hud) hud.hide();
    if (inputCtrl) inputCtrl.setInGame(false);

    const w = this.scale.width;
    const h = this.scale.height;
    const saved = hasSave();

    // Live sunlit village backdrop framed around the central plaza & belfry
    this.add.image(w / 2, h / 2 + 24, 'map_village').setOrigin(0.5, 0.5);
    this.add.image(w / 2 - 224, h / 2 - 24, 'prop_cottage_shop').setOrigin(0.5, 0.85);
    this.add.image(w / 2 + 224, h / 2 - 24, 'prop_cottage_inn').setOrigin(0.5, 0.85);
    this.add.image(w / 2, h / 2 + 28, 'prop_belfry_bell').setOrigin(0.5, 0.85);
    this.add.sprite(w / 2 - 44, h / 2 + 48, 'hero_tunic', 0).setOrigin(0.5, 86 / 96);
    this.add.sprite(w / 2 + 56, h / 2 + 52, 'critter_cat', 0).setOrigin(0.5, 0.85).anims.play('cat_idle');

    // Show crisp DOM Title Overlay (100% reliable mobile tap + PC click + Space/Enter)
    const overlay = document.getElementById('title-overlay');
    const btnStart = document.getElementById('btn-start');
    const btnCont = document.getElementById('btn-continue');
    const hint = document.getElementById('title-hint');
    const badge = document.getElementById('sw-badge');
    if (badge) badge.style.display = '';

    const launch = (newGame) => {
      if (this._launched) return;
      this._launched = true;
      if (overlay) overlay.hidden = true;
      sound.unlock();
      void enterFullscreen();
      sound.playSfx('bell');
      this.scene.start('GameScene', { newGame });
    };

    if (btnCont && btnStart) {
      btnCont.hidden = !saved;
      btnStart.textContent = saved ? 'New Adventure' : 'Start Adventure';
      btnStart.className = saved ? 'title-btn' : 'title-btn primary';
      btnCont.onclick = () => launch(false);
      btnStart.onclick = () => launch(true);
    }

    if (hint) {
      const isTouch = inputCtrl && inputCtrl.touchActive;
      hint.textContent = isTouch
        ? 'Stick: Move · ATK (Hold Charge) · ROLL · SWAP · RING'
        : 'WASD Move · Space/J Attack (Hold Charge) · K Roll · Q Swap · E Talk · Tab Ring';
    }

    if (overlay) overlay.hidden = false;

    const onKey = (e) => {
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        launch(!saved);
      }
    };
    window.addEventListener('keydown', onKey);
    const cleanup = () => {
      window.__BELLVALE_TITLE = false;
      window.removeEventListener('keydown', onKey);
      if (overlay) overlay.hidden = true;
    };
    this.events.once('shutdown', cleanup);
    this.events.once('destroy', cleanup);
    window.__BELLVALE_TITLE = true;
  }
}
