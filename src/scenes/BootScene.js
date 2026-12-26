// BootScene: loads all split pixel-art atlases with strict NEAREST filtering.
import { landscapes } from '../core/trail.js';
export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  preload() {
    for (const move of ['run','cut','roll','lash','thrust','heavy','guard','stride']) {
      for (const armour of ['tunic','bronze']) {
        const key = move+'_'+armour;
        this.load.spritesheet(key,'./assets/sprites/'+key+'.png',{frameWidth:144,frameHeight:112});
      }
    }
    for (const [name, size] of [['bruiser',80],['mossbell_boss',112]]) {
      this.load.spritesheet(name, './assets/sprites/'+name+'.png', {frameWidth:size,frameHeight:size});
    }
    for (const key of ['map_ruins','map_sanctum']) this.load.image(key,'./assets/maps/'+key+'.jpg');
    for (const id of landscapes) this.load.image('map_'+id,'./assets/maps/map_'+id+'.jpg');
    for (const id of ['earth','sand','stone','snow']) this.load.image('road_'+id,'./assets/sprites/road_'+id+'.png');
    this.load.spritesheet('fang','./assets/sprites/fang.png',{frameWidth:100, frameHeight:72});
    this.load.json('hero_meta', './assets/sprites/hero.json');
    this.load.json('beetle_meta', './assets/sprites/beetle.json');

    this.load.spritesheet('hero_tunic',  './assets/sprites/hero_tunic.png',  { frameWidth: 112, frameHeight: 96 });
    this.load.spritesheet('hero_bronze', './assets/sprites/hero_bronze.png', { frameWidth: 112, frameHeight: 96 });
    this.load.spritesheet('beetle',      './assets/sprites/beetle.png',      { frameWidth: 80,  frameHeight: 64 });
    this.load.spritesheet('slime',       './assets/sprites/slime.png',       { frameWidth: 48,  frameHeight: 44 });

    for (const npc of ['elder', 'smith', 'innkeeper', 'kid']) {
      this.load.spritesheet(`npc_${npc}`, `./assets/sprites/npc_${npc}.png`, { frameWidth: 64, frameHeight: 72 });
    }
    this.load.spritesheet('critter_cat',  './assets/sprites/critter_cat.png',  { frameWidth: 32, frameHeight: 28 });
    this.load.spritesheet('critter_bird', './assets/sprites/critter_bird.png', { frameWidth: 20, frameHeight: 18 });
    this.load.spritesheet('critter_frog', './assets/sprites/critter_frog.png', { frameWidth: 22, frameHeight: 18 });

    const props = [
      'quest','turnin','skull','helm',
      'fallen_bell', 'tree_lush', 'bell_pillar',
      'bush_full', 'bush_cut', 'chest_closed', 'chest_open', 'boulder',
      'cottage_shop', 'cottage_inn', 'cottage_elder',
      'belfry_empty', 'belfry_bell', 'signpost', 'lost_bell',
      'bridge_open', 'bridge_closed', 'sanctuary_gate',
    ];
    for (const p of props) {
      this.load.image(`prop_${p}`, `./assets/sprites/prop_${p}.png`);
    }

    for (const ic of ['candy', 'tonic', 'sword', 'whip']) {
      this.load.image(`icon_${ic}`, `./assets/sprites/icon_${ic}.png`);
    }

    for (const m of ['map_village', 'map_meadow', 'map_brook']) {
      this.load.image(m, `./assets/maps/${m}.png`);
    }
  }

  create() {
    this.textures.each((tex) => {
      if (tex.setFilter) tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
    });

    const heroMeta = this.cache.json.get('hero_meta');
    const idx = (name) => heroMeta.frames[name].index;

    for (const key of ['hero_tunic', 'hero_bronze']) {
      for (const d of ['side', 'down', 'up']) {
        this.anims.create({
          key: `${key}_walk_${d}`,
          frames: [0, 1, 2, 3].map((i) => ({ key, frame: idx(`walk_${d}_${i}`) })),
          frameRate: 9,
          repeat: -1,
        });
      }
    }

    this.anims.create({
      key: 'beetle_flipped',
      frames: [{ key: 'beetle', frame: 2 }, { key: 'beetle', frame: 3 }],
      frameRate: 7,
      repeat: -1,
    });
    this.anims.create({
      key: 'slime_idle',
      frames: [{ key: 'slime', frame: 0 }, { key: 'slime', frame: 3 }],
      frameRate: 3,
      repeat: -1,
    });
    this.anims.create({
      key: 'slime_hop',
      frames: [{ key: 'slime', frame: 1 }, { key: 'slime', frame: 2 }, { key: 'slime', frame: 3 }],
      frameRate: 9,
      repeat: 0,
    });

    for (const npc of ['elder', 'smith', 'innkeeper', 'kid']) {
      this.anims.create({
        key: `npc_${npc}_idle`,
        frames: [{ key: `npc_${npc}`, frame: 0 }, { key: `npc_${npc}`, frame: 1 }],
        frameRate: 2.2,
        repeat: -1,
      });
    }
    this.anims.create({ key: 'cat_idle',  frames: [{ key: 'critter_cat',  frame: 0 }, { key: 'critter_cat',  frame: 1 }], frameRate: 2, repeat: -1 });
    this.anims.create({ key: 'bird_hop',  frames: [{ key: 'critter_bird', frame: 0 }, { key: 'critter_bird', frame: 1 }], frameRate: 6, repeat: -1 });
    this.anims.create({ key: 'frog_hop',  frames: [{ key: 'critter_frog', frame: 0 }, { key: 'critter_frog', frame: 1 }], frameRate: 4, repeat: -1 });

    // Skip title screen only when ?autostart=1 is passed by automated tests
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      this.scene.start('GameScene', { newGame: true });
    } else {
      this.scene.start('TitleScene');
    }
  }
}
