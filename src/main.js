// Entry point: wires integer-zoom Phaser 3 viewport, TitleScene, GameScene, Input, Sound, HUD.
import { computeViewport } from './engine/scale.js';
import { InputController } from './engine/input.js';
import { SoundEngine } from './engine/audio.js';
import { HudController } from './engine/hud.js';
import { BootScene } from './scenes/BootScene.js';
import { TitleScene } from './scenes/TitleScene.js';
import { GameScene } from './scenes/GameScene.js';

const inputCtrl = new InputController();
const soundEngine = new SoundEngine();
const hud = new HudController(soundEngine);

const vp = computeViewport();

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game-root',
  width: vp.width,
  height: vp.height,
  backgroundColor: '#25331e',
  pixelArt: true,
  antialias: false,
  roundPixels: true,
  scale: {
    mode: Phaser.Scale.NONE,
    autoCenter: Phaser.Scale.NO_CENTER,
  },
  scene: [BootScene, TitleScene, GameScene],
});

game.registry.set('inputCtrl', inputCtrl);
game.registry.set('soundEngine', soundEngine);
game.registry.set('hud', hud);

function applyIntegerViewport() {
  const next = computeViewport();
  game.scale.resize(next.width, next.height);
  const canvas = game.canvas;
  if (canvas) {
    canvas.style.width = `${next.cssWidth}px`;
    canvas.style.height = `${next.cssHeight}px`;
  }
  const rot = document.getElementById('rotate-msg');
  if (rot) rot.hidden = !(inputCtrl.touchActive && next.portrait);
}

window.addEventListener('resize', applyIntegerViewport);
document.addEventListener('fullscreenchange', applyIntegerViewport);
document.addEventListener('webkitfullscreenchange', applyIntegerViewport);
game.events.once('ready', applyIntegerViewport);
setTimeout(applyIntegerViewport, 50);
