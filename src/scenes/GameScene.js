import { prepareHeavy, stepHeavy } from './sanctuary.js';
import { stepSmall, imminent, separate } from './encounter.js';
// Living Bellvale Village (4 reactive NPCs, Shop, Inn, Lost Bell Belfry, cat & birds)
// <-> Sunlit Meadow (Slimes, bushes, secret chest, Thorn Whip find)
// <-> Mossy Bell Brook (Shell Beetles, Whip drawbridge bell switch, cliff chest, Lost Bell heirloom, east road).

import {
  createInitialPlayerState,
  resolvePlayerHit,
  resolveEnemyHitPlayer,
  awardVictoryRewards,
  WEAPONS,
  ITEMS,
  ENEMY_DEFS,
} from '../core/rules.js';
import { ZONES, getNpcDialogue } from '../core/worldData.js';
import { openRoads, splitBorder, roadEnd, arrival } from '../core/roads.js';
import { marker, objectives, landscapes } from '../core/trail.js';
import { createRng } from '../core/rng.js';
import { saveGame, loadGame } from '../core/save.js';
import { RingMenu } from '../engine/ringMenu.js';

export class GameScene extends Phaser.Scene {
  constructor() {
    super('GameScene');
  }

  init(data) {
    this.startNewGame = !data || data.newGame !== false;
  }

  create() {
    this.rng = createRng(0x50be11a1);
    this.inputCtrl = this.registry.get('inputCtrl');
    this.soundEngine = this.registry.get('soundEngine');
    this.hud = this.registry.get('hud');
    this.heroMeta = this.cache.json.get('hero_meta');
    this.frameIdx = (name) => this.heroMeta.frames[name].index;

    const loaded = !this.startNewGame ? loadGame() : null;
    this.state = loaded || createInitialPlayerState();
    if (!ZONES[this.state.zone]) this.state.zone = 'village';

    // Show touch controls on touch devices once in-game; hide title version badge unless update ready
    this.inputCtrl.setInGame(true);
    const badge = document.getElementById('sw-badge');
    if (badge && !badge.dataset.updateReady) badge.style.display = 'none';
    this.interactCooldown = 0;
    this.promptMuteTimer = 0;

    this.worldGroup = this.add.group();
    this.shadowGfx = this.add.graphics().setDepth(5);
    this.warning = this.add.graphics().setDepth(6);
    this.focus = this.add.graphics().setDepth(7);
    this.surface = this.add.graphics().setDepth(2);
    this.ambientTime = 0;
    this.fxGfx = this.add.graphics().setDepth(800);

    // Floating interaction prompt above nearby NPC / Chest / Sign / Bell
    this.promptText = this.add.text(0, 0, '', {
      fontFamily: 'Trebuchet MS, sans-serif',
      fontSize: '10px',
      fontStyle: 'bold',
      color: '#fff6c8',
      stroke: '#241614',
      strokeThickness: 3,
      backgroundColor: 'rgba(36,22,20,0.72)',
      padding: { x: 5, y: 2 },
    }).setOrigin(0.5).setDepth(1400).setVisible(false);

    // Hero entity (origin matched to exact foot pivot 56/112 = 0.5, 86/96 = 0.8958)
    this.hero = {
      x: this.state.spawnX,
      y: this.state.spawnY,
      vx: 0,
      vy: 0,
      facing: 'down',
      state: 'idle',
      timer: 0,
      phaseTimer: 0,
      hitApplied: false,
      power: 1.0,
      charge: 0.0,
      charging: false,
      isChargedSwing: false,
      invuln: 0,
      boostTimer: 0,
      dodgeDx: 0,
      dodgeDy: 0,
      sprite: this.add.sprite(this.state.spawnX, this.state.spawnY, this._heroTexKey(), this.frameIdx('idle_down_0'))
        .setOrigin(0.5, 86 / 96),
    };

    this.ringMenu = new RingMenu(this);
    this.whipFx = null;
    this.particles = [];
    this.floaters = [];
    this.hitstop = 0;
    this.transitionLock = false;

    this.cameras.main.setRoundPixels(true);
    this.scale.on('resize', this._frameHero, this);
    this.events.once('shutdown', () => this.scale.off('resize', this._frameHero, this));

    this.hud.show();
    document.getElementById('btn-quests').onclick = () => {
      if (!this.hud.dlgOpen && !this.ringMenu.open) this._journal();
    };
    this.loadZone(this.state.zone, this.state.spawnX, this.state.spawnY, false);

    // Expose clean test/verification hooks (never alters normal gameplay)
    window.__BELLVALE = {
      scene: this,
      state: this.state,
      loadZone: (id, x, y) => this.loadZone(id, x, y, false),
      setArmor: (id) => { this.state.armorId = id; this._syncHeroTexture(); },
      setWeapon: (id) => { this.state.activeWeapon = id; },
      openRing: () => this._toggleRing(),
      interact: () => this._tryInteract(),
      attack: (charged = false) => this._startAttack(charged),
    };
  }

  _journal(index=0) {
    const pages = objectives(this.state);
    const [title,goal] = pages[index];
    const exits = this.roads.map(r=>this._roadDirection(r)+' → '+ZONES[r.toZone].name);
    for(const p of this.zone.portals) exits.push((p.x<100?'west':'east')+' → '+ZONES[p.toZone].name);
    const route = exits.length ? '   •   '+exits.join(' / ') : '';
    this.hud.openDialogue(title+'   '+(index+1)+'/'+pages.length,goal+route,[
      {label:'Previous',action:()=>this._journal((index+pages.length-1)%pages.length)},
      {label:'Next',action:()=>this._journal((index+1)%pages.length)},
      {label:'Close',primary:true,action:()=>this.hud.closeDialogue()}
    ]);
  }

  _heroTexKey() {
    return this.state.armorId === 'bronze_mail' ? 'hero_bronze' : 'hero_tunic';
  }

  _syncHeroTexture() {
    const key = this._heroTexKey();
    const h = this.hero;
    h.sprite.anims.stop();
    const dir = ['left','right'].includes(h.facing) ? 'side' : h.facing;
    h.sprite.setTexture(key,this.frameIdx('idle_'+dir+'_0')).setOrigin(.5,86/96);
  }

  _pose(move,frame,facing=this.hero.facing,lift=0) {
    const sprite=this.hero.sprite;
    const row=facing==='down' ? 1 : facing==='up' ? 2 : 0;
    const tex=move+'_'+(this.state.armorId==='bronze_mail'?'bronze':'tunic');
    const index=move==='stride'?frame:row*4+frame;
    if(sprite.texture.key!==tex) sprite.setTexture(tex,index);
    else if(sprite.frame.name!==index) sprite.setFrame(index);
    sprite.setFlipX(facing==='left').setOrigin(.5,(98+lift)/112);
  }

  _frameHero() {
    if (!this.zone) return;
    const cam = this.cameras.main;
    if (this.zone.id === 'sanctum') {
      cam.stopFollow().centerOn(512, 320);
      return;
    }
    // Keep room below the player even on short landscape viewports.
    const lead = this.zone.id === 'village' ? Math.round(cam.height * 0.20) : 18;
    cam.startFollow(this.hero.sprite, true, .14, .14, 0, lead)
      .centerOn(this.hero.x, this.hero.y - lead);
  }

  loadZone(zoneId, spawnX, spawnY, doSave = true) {
    const z = ZONES[zoneId];
    if (!z) return;

    // Clear previous zone world objects
    this.worldGroup.clear(true, true);
    this.focus.clear();
    this.surface.clear();
    this.target=null;
    this.slowTime=0;
    this.approach=0;
    this.warning.clear();
    this.hud.setBossBar(false);
    this.bellWard = zoneId === 'sanctum' && this.state.flags.returnedLostBell;
    this.promptText.setVisible(false);
    if (zoneId === 'ruins') this.state.flags.shortcut = true;
    for (const f of this.floaters) f.text.destroy();
    this.floaters = [];
    this.particles = [];
    this.whipFx = null;

    this.zone = z;
    this.state.zone = zoneId;
    if (zoneId==='coast') this.state.flags.ferry=true;
    this.state.spawnX = spawnX;
    this.state.spawnY = spawnY;
    this.mapW = z.width;
    this.mapH = z.height;

    if (doSave) saveGame(this.state);

    // Ground map
    const bg = this.add.image(0, 0, z.mapKey).setOrigin(0, 0).setDepth(0);
    this.worldGroup.add(bg);

    // Colliders (skip bridge blocker if bridge is lowered!)
    this.roads=openRoads(z,this.state).map(r=>({...r}));
    this._drawRoads();
    this.solids = [];
    for (const s of z.solids) {
      if (s.bridgeBlocker && this.state.flags.bridgeLowered) continue;
      this.solids.push(...splitBorder(s,this.roads));
    }

    // Drawbridge in Mossy Bell Brook
    this.bridgeSprite = null;
    if (z.bridge) {
      const tex = this.state.flags.bridgeLowered ? 'prop_bridge_open' : 'prop_bridge_closed';
      this.bridgeSprite = this.add.image(z.bridge.x, z.bridge.y, tex).setOrigin(0.5, 0.5).setDepth(4);
      this.worldGroup.add(this.bridgeSprite);
    }

    // Organic y-sorted props
    this.props = [];
    this.belfryProp = null;
    this.bridgeSwitch = null;
    for (const p of z.props) {
      let texKey = `prop_${p.key}`;
      if (p.key === 'belfry') {
        texKey = this.state.flags.returnedLostBell ? 'prop_belfry_bell' : 'prop_belfry_empty';
      }
      const spr = this.add.image(p.x, p.y, texKey).setOrigin(0.5, 0.88).setDepth(p.y);
      this.worldGroup.add(spr);
      const obj = { ...p, sprite: spr, ringCooldown: 0 };
      if (p.solid) {
        const s = p.solid;
        this.solids.push({ x: p.x - s.rx, y: p.y + s.oy - s.ry, w: s.rx * 2, h: s.ry * 2 });
      }
      if (p.key === 'belfry') this.belfryProp = obj;
      if (p.isBridgeSwitch) this.bridgeSwitch = obj;
      this.props.push(obj);
    }

    // Cuttable wild bushes
    this.bushes = [];
    for (const b of z.bushes) {
      const spr = this.add.image(b.x, b.y, 'prop_bush_full').setOrigin(0.5, 0.88).setDepth(b.y);
      this.worldGroup.add(spr);
      this.bushes.push({ x: b.x, y: b.y, cut: false, sprite: spr });
    }

    // Treasure chests
    this.chests = [];
    for (const c of z.chests) {
      const opened = !!this.state.openedChests[c.id];
      const spr = this.add.image(c.x, c.y, opened ? 'prop_chest_open' : 'prop_chest_closed')
        .setOrigin(0.5, 0.88).setDepth(c.y);
      this.worldGroup.add(spr);
      this.solids.push({ x: c.x - 15, y: c.y - 16, w: 30, h: 16 });
      this.chests.push({ ...c, opened, sprite: spr });
    }

    // Lost Village Bell heirloom pickup (Mossy Bell Brook east fern nook!)
    this.lostBell = null;
    if (z.lostBell && !this.state.flags.foundLostBell && !this.state.flags.returnedLostBell) {
      const spr = this.add.image(z.lostBell.x, z.lostBell.y, 'prop_lost_bell').setOrigin(0.5, 0.85).setDepth(z.lostBell.y);
      this.worldGroup.add(spr);
      this.lostBell = { x: z.lostBell.x, y: z.lostBell.y, picked: false, sprite: spr, phase: 0 };
    }

    // Living reactive NPCs
    this.npcs = [];
    for (const n of z.npcs) {
      const spr = this.add.sprite(n.x, n.y, n.sprite, 0).setOrigin(0.5, 66 / 72).setDepth(n.y);
      spr.anims.play(`${n.sprite}_idle`);
      this.worldGroup.add(spr);
      const badge = this.add.image(n.x,n.y-83,'prop_quest').setDepth(805);
      this.worldGroup.add(badge);
      this.npcs.push({
        badge,
        ...n,
        curX: n.x,
        curY: n.y,
        patrolIdx: 0,
        pauseTimer: 1.5,
        sprite: spr,
      });
    }

    // Non-hostile living wildlife (village cat, songbirds, brook frogs)
    this.critters = [];
    for (const cr of z.critters) {
      const tex = `critter_${cr.kind}`;
      const spr = this.add.sprite(cr.x, cr.y, tex, 0).setOrigin(0.5, 0.85).setDepth(cr.y);
      if (cr.kind === 'cat') spr.anims.play('cat_idle');
      this.worldGroup.add(spr);
      this.critters.push({
        ...cr,
        homeX: cr.x,
        homeY: cr.y,
        vx: 0,
        vy: 0,
        timer: 1 + this.rng.next() * 2,
        sprite: spr,
      });
    }

    // Enemies (respawn fresh on zone re-entry for natural Mana grinding!)
    this.enemies = [];
    for (const e of z.enemies) {
      this.enemies.push(this._spawnEnemy(e.kind, e.x, e.y));
    }
    if(zoneId==='grave' && !this.state.openedChests.grave) {
      const leader=this.enemies[0];
      leader.alphaWolf=true;
      leader.hp=leader.maxHp=44;
      leader.sprite.setScale(1.35);
      this.hud.setBossBar(true,'The Crown Hound',1);
    }

    // Floating warm sunlit pollen motes
    this.motes = [];
    for (let i = 0; i < 28; i++) {
      this.motes.push({
        x: this.rng.next() * this.mapW,
        y: this.rng.next() * this.mapH,
        vx: 4 + this.rng.next() * 7,
        phase: this.rng.next() * Math.PI * 2,
      });
    }

    // Place hero & camera
    this.hero.x = spawnX;
    this.hero.y = spawnY;
    this.hero.state = 'idle';
    Object.assign(this.hero,{queue:null, combo:0, chainTime:0, counterTime:0, rollGrace:0, rollRest:0, invuln:0});
    this.hero.charging = false;
    this.hero.charge = 0;
    this._syncHeroTexture();
    this._placeHeroSprite();

    this.cameras.main.setBounds(0, 0, this.mapW, this.mapH);
    this._frameHero();
    this.cameras.main.fadeIn(220, 24, 30, 20);

    // Switch per-zone short SNES music loop cleanly
    this.soundEngine.playZoneMusic(z.musicKey, z.musicUrl);
    this.hud.toastEl.hidden=true;
    this.hud.hud.dataset.zone=zoneId;
    if(zoneId==='ruins') this.hud.toast('South to village • East to Guardian', 1800);
    if(zoneId==='coast') this.hud.toast('North road to village open',1350);
    else if(landscapes.includes(zoneId) && innerWidth<=740) this.hud.toast(z.name,1350);
  }

  _spawnEnemy(kind, x, y) {
    const def = ENEMY_DEFS[kind];
    const tex = kind;
    const originY = kind === 'slime' ? 38/44 : .91;
    const spr = this.add.sprite(x, y, tex, 0).setOrigin(0.5, originY).setDepth(y);
    if (kind === 'slime') spr.anims.play('slime_idle');
    this.worldGroup.add(spr);
    const enemy = {
      kind,
      x, y, homeX: x, homeY: y,
      hp: def.maxHp, maxHp: def.maxHp,
      atk: def.atk, speed: def.speed,
      vx: 0, vy: 0,
      flipped: false, flipTimer: 0,
      hurtTimer: 0,
      hopTimer: 0.6 + this.rng.next() * 1.0,
      hopActive: 0,
      hopDx: 0, hopDy: 0,
      alive: true,
      sprite: spr,
    };
    if (def.heavy || def.boss) prepareHeavy(enemy);
    return enemy;
  }

  _toggleRing() {
    this.soundEngine.unlock();
    this.ringMenu.toggle(
      this.state,
      this.hero.x,
      this.hero.y,
      (itemId, res) => this._onUseRingItem(itemId, res),
      (weaponId) => {
        this.soundEngine.playSfx('ring');
        this.hud.toast(`Equipped ${WEAPONS[weaponId].name}`, 1200);
      }
    );
  }

  _onUseRingItem(itemId, res) {
    if (itemId === 'honey_candy') {
      this.soundEngine.playSfx('inn');
      this._spawnFloater(this.hero.x, this.hero.y - 44, `+${res.healed} HP`, '#9ef27e');
    } else if (itemId === 'dew_tonic') {
      this.soundEngine.playSfx('ring');
      this.hero.power = 1.0;
      this.hero.boostTimer = res.boostSec;
      this._spawnFloater(this.hero.x, this.hero.y - 44, 'POWER SURGE!', '#8ce8ff');
    }
  }

  update(time, deltaMs) {
    const realDt = Math.min(0.05, deltaMs / 1000);
    const dt = this.slowTime>0 ? realDt*.38 : realDt;
    const input = this.inputCtrl.consumeFrame();

    if (this.interactCooldown > 0) this.interactCooldown -= dt;
    if (this.promptMuteTimer > 0) this.promptMuteTimer -= dt;

    if (this.hud.dlgOpen) {
      if (this.hud.dlgIsSimple && (input.attackPressed || input.interactPressed || input.dodgePressed || input.cancelPressed)) {
        this.hud.closeDialogue();
        this.interactCooldown = 0.26;
      } else if (!this.hud.dlgIsSimple && (input.dodgePressed || input.cancelPressed)) {
        this.hud.closeDialogue();
        this.interactCooldown = 0.26;
      }
      this.hud.update(this.state, this.hero.power, this.hero.charge, this.zone.name);
      return;
    }

    if (this.ringMenu.open) {
      this._updatePrompt();
      this.ringMenu.step(
        dt,
        input,
        this.state,
        (itemId, res) => this._onUseRingItem(itemId, res),
        (weaponId) => {
          this.soundEngine.playSfx('ring');
          this.hud.toast(`Equipped ${WEAPONS[weaponId].name}`, 1200);
        }
      );
      this.hud.update(this.state, this.hero.power, this.hero.charge, this.zone.name);
      return;
    }

    if (input.ringPressed) {
      this._toggleRing();
      return;
    }

    // Keep a thumb press made during impact or recovery. A roll takes precedence.
    const h = this.hero;
    if (this.hitstop > 0 || ['attack','whip','dodge'].includes(h.state)) {
      if (input.dodgePressed) h.queue = {roll:true,move:input.move,life:.32};
      else if (input.attackPressed && !h.queue?.roll) h.queue = {roll:false,move:input.move,life:.24};
    }
    if (this.hitstop > 0) {
      this.hitstop -= dt;
      this._renderFx(dt);
      return;
    }

    this.slowTime=Math.max(0,this.slowTime-realDt);
    this._combatFocus(dt,input);
    // Keep the player's roll and input buffer responsive while enemies slow down.
    this._updateHero(realDt, input);
    this._updateNpcs(dt);
    this._updateCritters(dt);
    this._updateEnemies(dt);
    this._clearSightlines();
    this._updatePrompt();
    this._checkPortals();
    this._renderShadows();
    this._renderFx(dt);
    this.hud.update(this.state, this.hero.power, this.hero.charge, this.zone.name);
  }

  _findNearestInteractable() {
    const h = this.hero;
    let best = null;
    let bestD = 54;

    // 1. Lost Bronze Bell pickup
    if (this.lostBell && !this.lostBell.picked) {
      const d = Math.hypot(h.x - this.lostBell.x, h.y - this.lostBell.y);
      if (d < bestD) { bestD = d; best = { type: 'lost_bell', obj: this.lostBell, x: this.lostBell.x, y: this.lostBell.y - 26, label: 'Pick up Lost Bell' }; }
    }
    // 2. Unopened Chests
    for (const c of this.chests) {
      if (c.opened || (c.id==='grave' && this.enemies.some(e=>e.alive))) continue;
      const d = Math.hypot(h.x - c.x, h.y - c.y);
      if (d < bestD) { bestD = d; best = { type: 'chest', obj: c, x: c.x, y: c.y - 34, label: 'Open Chest' }; }
    }
    // 3. NPCs
    for (const n of this.npcs) {
      const d = Math.hypot(h.x - n.curX, h.y - n.curY);
      if (d < bestD) {
        bestD = d;
        const top = Math.min(n.curY - 68, h.y - 62);
        best = { type: 'npc', obj: n, x: n.curX, y: top - 13, label: n.name };
      }
    }
    // 4. Marmalade the Cat
    for (const cr of this.critters) {
      if (cr.kind !== 'cat') continue;
      const d = Math.hypot(h.x - cr.x, h.y - cr.y);
      if (d < 44 && d < bestD) { bestD = d; best = { type: 'cat', obj: cr, x: cr.x, y: cr.y - 28, label: `Pet ${cr.name}` }; }
    }
    // 5. Signposts (skip signpost mid-combat if an enemy is close!)
    const enemyClose = this.enemies.some((e) => e.alive && Math.hypot(e.x - h.x, e.y - h.y) < 145);
    for (const p of this.props) {
      if (!p.signText) continue;
      if (p.signText && enemyClose) continue;
      const d = Math.hypot(h.x - p.x, h.y - p.y);
      if (d < 44 && d < bestD) {
        bestD = d;
        best = {
          type: 'sign',
          obj: p,
          x: p.x,
          y: p.y - 38,
          label: p.label || 'Read Sign',
        };
      }
    }
    return best;
  }

  _updatePrompt() {
    const atkBtn = document.querySelector('.btn-atk');
    for (const n of this.npcs) {
      const key=marker(n.id,this.state);
      n.badge.setVisible(!!key && Math.hypot(n.curX-this.hero.x,n.curY-this.hero.y)>=54);
      if(key) {
        const cam=this.cameras.main;
        const nearControls=(n.curX-cam.scrollX)*innerWidth/cam.width>innerWidth-246 &&
          (n.curY-96-cam.scrollY)*innerHeight/cam.height<52;
        n.badge.setTexture('prop_'+key).setPosition(n.curX-(nearControls?34:0),
          Math.max(cam.scrollY+16,n.curY-(nearControls?35:84)+2*Math.sin(this.time.now*.004)));
      }
    }
    atkBtn?.classList.toggle('ready', this.hero.counterTime>0);
    if (this.hud.dlgOpen || this.ringMenu.open || this.promptMuteTimer > 0 || (this.hero.state !== 'idle' && this.hero.state !== 'walk')) {
      this.promptText.setVisible(false);
      if (atkBtn) {
        atkBtn.classList.remove('context-interact');
        this._attackLabel(atkBtn);
      }
      return;
    }
    const near = this.hero.counterTime>0 ? null : this._findNearestInteractable();
    if (near) {
      const action = {chest:'OPEN',sign:'READ',lost_bell:'TAKE',cat:'PET'}[near.type] || 'TALK';
      const keyHint = this.inputCtrl.touchActive ? action : 'E';
      const verb = near.type==='npc' && !this.inputCtrl.touchActive ? 'Talk to ' : '';
      this.promptText.setText(`[${keyHint}] ${verb}${near.label}`);
      this.promptText.setPosition(Math.round(near.x), Math.round(near.y)).setVisible(true);
      if (atkBtn && this.inputCtrl.touchActive) {
        const shortWord = action;
        atkBtn.classList.add('context-interact');
        if(atkBtn.firstElementChild.textContent!==shortWord) atkBtn.innerHTML = `<span>${shortWord}</span><small>TAP</small>`;
      }
    } else {
      this.promptText.setVisible(false);
      if (atkBtn) {
        atkBtn.classList.remove('context-interact');
        this._attackLabel(atkBtn);
      }
    }
  }

  _attackLabel(btn) {
    const ready=this.hero.counterTime>0;
    const label=ready?'RIPOSTE':'ATK';
    if(btn.firstElementChild.textContent!==label)
      btn.innerHTML=ready?'<span>RIPOSTE</span><small>TAP</small>':'<span>ATK</span><small>HOLD</small>';
  }

  _tryInteract() {
    const near = this._findNearestInteractable();
    if (!near) return false;
    this.soundEngine.unlock();

    if (near.type === 'lost_bell') {
      this._pickupLostBell();
      return true;
    }
    if (near.type === 'chest') {
      this._openChest(near.obj);
      return true;
    }
    if (near.type === 'cat') {
      this.soundEngine.playSfx('ring');
      if(near.obj.name==='Brine') {
        const found=this.state.flags.brine;
        this.state.flags.brine=true;
        this.state.hp=this.state.maxHp;
        if(!found) this.state.gold+=24;
        saveGame(this.state);
        this.hud.openDialogue('Brine',found?'You nap on the warm sand together. HP restored.':'Brine digs up a purse under the sand! +24 G. You nap together. HP restored.');
        return true;
      }
      this._spawnFloater(near.obj.x, near.obj.y - 24, 'Mrrrow! ♥', '#ffd4a8');
      this.hud.openDialogue('Marmalade', 'Purrr... Marmalade leans warmly against your boots.');
      return true;
    }
    if (near.type === 'sign') {
      this.hud.openDialogue('Wooden Signpost', near.obj.signText);
      return true;
    }
    if (near.type === 'npc') {
      this._talkToNpc(near.obj);
      return true;
    }
    return false;
  }

  _talkToNpc(npc) {
    const f=this.state.flags;
    const first=!f['met_'+npc.id];
    const status=marker(npc.id,this.state);
    f['met_'+npc.id]=true;
    const intros={
      elder:'Veit gave Brandolf the crown to bring his dragon back. Now the dead are running. Take the southwest path to Birchwood, then south. Bring me his orders.',
      kid:'I lost my wooden boat in Birchwood! Try the northeast bushes, along the southwest village road. I saved 20 gold.',
      smith:'My tongs are in Bone Quarry, south of Amber Rise. Bring them back and I’ll sharpen your counterattacks.',
      innkeeper:'My grandfather’s bell is across the brook, beyond the meadow. Bring it home and I can shield you from the Guardian.'
    };
    const rewards={
      elder:['pageReturned',80,'He knew the bones would rise. Veit needs to see this order. I’ll send a rider tonight. +80 G'],
      kid:['boatReturned',20,'You found my fox boat! Next time I’ll tie a string to it. +20 G'],
      smith:['toolsReturned',0,'That bone still bites! I’ve set a tooth on your blades. Perfect counters now deal extra damage.']
    };
    if(status==='turnin' && rewards[npc.id]) {
      const [flag,gold,text]=rewards[npc.id];
      f[flag]=true;
      this.state.gold+=gold;
      saveGame(this.state);
      this.soundEngine.playSfx('chest');
      this.hud.openDialogue(npc.name,text);
      return;
    }
    if(first) saveGame(this.state);
    const line = first && status==='quest'
      ? intros[npc.id] : getNpcDialogue(npc.id, this.state);

    if (npc.role === 'shop') {
      this.hud.openDialogue(npc.name, line, [
        {
          label: 'Browse Shop',
          primary: true,
          action: () => {
            this.hud.openShop(
              this.state,
              (entry, def) => {
                if (entry.type === 'armor') {
                  this._syncHeroTexture();
                  this._spawnSparks(this.hero.x, this.hero.y - 24, 0xffe484, 14);
                  this.hud.toast(`Equipped ${def.name}!`, 2000);
                } else if (entry.type === 'weapon') {
                  this._spawnSparks(this.hero.x, this.hero.y - 24, 0xd8f0ff, 12);
                  this.hud.toast(`Equipped ${def.name}!`, 2000);
                }
                saveGame(this.state);
              },
              null
            );
          },
        },
        { label: 'Later', action: () => this.hud.closeDialogue() },
      ]);
      return;
    }

    if (npc.role === 'inn') {
      // Personal side quest payoff: returning Clara's Lost Village Bell!
      if (this.state.flags.foundLostBell && !this.state.flags.returnedLostBell) {
        this.state.flags.returnedLostBell = true;
        this.state.gold += 30;
        this.state.items.honey_candy = Math.min(6, (this.state.items.honey_candy || 0) + 2);
        if (this.belfryProp) {
          this.belfryProp.sprite.setTexture('prop_belfry_bell');
          this.particles.push({ kind: 'ring', x: this.belfryProp.x, y: this.belfryProp.y - 48, r: 10, maxR: 110, timer: 0.75, maxTimer: 0.75, color: 0xffe484 });
        }
        this.soundEngine.playSfx('bell');
        this.hero.state = 'victory';
        this.hero.timer = 1.0;
        saveGame(this.state);
        this.hud.openDialogue(
          npc.name,
          `${line} Take 30 Gold. I packed what candy would fit. Our bell will shield you from one hit each time you face the Guardian.`
        );
        return;
      }

      this.hud.openDialogue(npc.name, line, [
        {
          label: 'Rest & Save (Free)',
          primary: true,
          action: () => {
            this.state.hp = this.state.maxHp;
            saveGame(this.state);
            this.soundEngine.playSfx('inn');
            this.hud.closeDialogue();
            this.promptMuteTimer = 1.0;
            this.cameras.main.flash(280, 255, 240, 190);
            this._spawnFloater(this.hero.x, this.hero.y - 60, 'HP Restored · Saved!', '#a4f584');
          },
        },
        { label: 'Not Now', action: () => this.hud.closeDialogue() },
      ]);
      return;
    }

    if (npc.id === 'elder') this.state.flags.talkedElder = true;
    this.hud.openDialogue(npc.name, line);
  }

  _openChest(c) {
    c.opened = true;
    this.state.openedChests[c.id] = true;
    c.sprite.setTexture('prop_chest_open');
    this.soundEngine.playSfx('chest');
    this.hero.state = 'victory';
    this.hero.timer = 1.05;
    this._spawnSparks(c.x, c.y - 20, 0xffe484, 16);

    if (c.reward.type === 'whip') {
      this.state.hasWhip = true;
      this.state.flags.gotWhip = true;
      this.state.activeWeapon = 'thorn_whip';
    } else if (c.reward.type === 'gold') {
      this.state.gold += c.reward.amount;
    } else if (c.reward.type === 'bundle') {
      this.state.gold += c.reward.gold || 0;
      if (c.reward.item) {
        this.state.items[c.reward.item] = Math.min(ITEMS[c.reward.item].maxStack, (this.state.items[c.reward.item] || 0) + 1);
      }
    }
    saveGame(this.state);
    this.hud.openDialogue('Treasure Found!', c.label);
  }

  _pickupLostBell() {
    this.lostBell.picked = true;
    this.lostBell.sprite.setVisible(false);
    this.state.flags.foundLostBell = true;
    this.soundEngine.playSfx('bell');
    this.hero.state = 'victory';
    this.hero.timer = 1.05;
    this._spawnSparks(this.lostBell.x, this.lostBell.y - 14, 0xffe484, 18);
    saveGame(this.state);
    this.hud.openDialogue(
      'Clara’s Lost Village Bell!',
      'A gleaming bronze heirloom bell tucked beneath the ferns! Bring it back to Clara at the Golden Leaf Inn in Bellvale.'
    );
  }

  _clearSightlines() {
    const cam=this.cameras.main;
    const sx=window.innerWidth/cam.width, sy=window.innerHeight/cam.height;
    const points=[this.hero,...this.enemies.filter(e=>e.alive),...this.npcs];
    let left=false,right=false,stick=false,actions=false,center=false;
    for (const p of points) {
      const x=((p.curX??p.x)-cam.scrollX)*sx;
      const y=((p.curY??p.y)-cam.scrollY)*sy;
      if(x<-22 || x>innerWidth+22 || y<0 || y>innerHeight+65) continue;
      const head=y-(p.kind==='mossbell_boss'?95:61)*sy;
      left ||= x<200 && head<84;
      center ||= Math.abs(x-innerWidth/2)<112 && head<84;
      right ||= x>innerWidth-205 && head<52;
      stick ||= x<165 && y>innerHeight-162;
      actions ||= x>innerWidth-188 && y>innerHeight-167;
    }
    this.hud.hud.classList.toggle('clear-left',left);
    this.hud.hud.classList.toggle('clear-center',left && center);
    this.hud.hud.classList.toggle('clear-right',right);
    document.getElementById('stick-zone').classList.toggle('see-through',stick);
    document.getElementById('btn-cluster').classList.toggle('see-through',actions);
  }

  _combatFocus(dt,input) {
    const h=this.hero, g=this.focus.clear();
    const distance=e=>Math.hypot(e.x-h.x,e.y-h.y);
    let best=null, score=Infinity;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const d=distance(e);
      if (e.kind!=='mossbell_boss' && d>(this.target===e?143:115)) continue;
      if(this.zone.bridge && !this.state.flags.bridgeLowered && (e.x-496)*(h.x-496)<0) continue;
      const cost=d-(this.target===e?24:0);
      if (cost<score) {best=e;score=cost;}
    }
    if (this.target!==best) this.approach=0;
    this.target=best;
    if (!best) return;
    const d=distance(best), w=WEAPONS[this.state.activeWeapon];
    const x=best.x,y=best.y+6,r=best.kind==='mossbell_boss'?43:24;
    g.lineStyle(2,h.counterTime>0?0x9fffff:0xffe6a4,.92);
    for(const sign of [-1,1]) {
      g.beginPath().moveTo(x+sign*r,y-6).lineTo(x+sign*r,y+1).lineTo(x+sign*(r-7),y+1).strokePath();
    }
    if(best.kind!=='mossbell_boss' && best.hp<best.maxHp){
      g.fillStyle(0x26171b,.92).fillRect(x-16,y+5,32,4);
      g.fillStyle(0xf48b54,1).fillRect(x-15,y+6,30*best.hp/best.maxHp,2);
    }
    const steering=Math.hypot(input.move.x,input.move.y)>.15;
    this.approach=Math.max(0,this.approach-dt);
    if(steering || input.dodgePressed || input.interactPressed) this.approach=0;
    if(!['idle','walk'].includes(h.state)||steering||input.dodgePressed||h.counterTime>0) return;
    const dx=best.x-h.x,dy=best.y-h.y;
    const switchInReach=this.bridgeSwitch && !this.state.flags.bridgeLowered &&
      Math.hypot(h.x-this.bridgeSwitch.x,h.y-this.bridgeSwitch.y)<185;
    const cutting=w.kind==='sword' && this.bushes.some(b=>!b.cut && Math.hypot(h.x-b.x,h.y-b.y)<60);
    if (switchInReach || cutting && d>w.reach+26) return;
    if(input.attackPressed && !this._findNearestInteractable() && d>w.reach+23 &&
        d<w.reach+66 && !best.mode) this.approach=.48;
    if(this.approach>0) {
      if(d>w.reach+22) {
        input.move={x:dx/d,y:dy/d};
        input.attackPressed=false;
      } else {
        this.approach=0;
        input.attackPressed=true;
      }
    }
    if(input.attackPressed && !this._findNearestInteractable())
      h.facing=Math.abs(dx)>Math.abs(dy)?dx<0?'left':'right':dy<0?'up':'down';
  }

  _counterWindow(e) {
    const h=this.hero;
    if(e.kind==='mossbell_boss' && e.phase===1)return;
    // A perfectly evaded attack stays evaded even if it catches the roll from behind.
    if(e.mode==='pulse') {
      const wave=e.rings.find(w=>!w.spent);
      if(wave)wave.spent=true;
      else if(e.clock<.13)e.evadedPulse=true;
    } else if(e.mode) e.evadedDash=true;
    else if(e.wind>0) e.evadedWindup=true;
    else e.connected=true;
    h.rollGrace=0;
    h.counterTime=.72;
    this.slowTime=.28;
    h.counterTarget=e;
    this._spawnSparks(h.x,h.y-20,0xffefb5,8);
    this._spawnFloater(h.x,h.y-62,'Counter!', '#fff0a0');
    this.soundEngine.playSfx('ring');
  }

  _updateHero(dt, input) {
    const h = this.hero;
    h.chainTime = Math.max(0,h.chainTime-dt);
    h.counterTime = Math.max(0,h.counterTime-dt);
    h.rollGrace = Math.max(0,h.rollGrace-dt);
    h.rollRest = Math.max(0,h.rollRest-dt);
    if (h.queue && (h.queue.life -= dt)<=0) h.queue=null;
    if(h.state==='dodge' && h.queue && !h.queue.roll && h.counterTime>0 && h.timer<=.1) h.state='idle';
    if (h.queue?.roll && ['attack','whip'].includes(h.state) && h.phaseTimer>=.155) {
      h.state='idle';
      this.whipFx=null;
    }
    if (h.queue && ['idle','walk'].includes(h.state)) {
      input.dodgePressed ||= h.queue.roll;
      input.attackPressed = !input.dodgePressed;
      if(h.queue.roll) input.move=h.queue.move;
      h.queue=null;
    }
    if (h.invuln > 0) h.invuln -= dt;
    if (h.boostTimer > 0) h.boostTimer -= dt;
    if (this.bridgeSwitch && this.bridgeSwitch.ringCooldown > 0) this.bridgeSwitch.ringCooldown -= dt;

    const pwrRate = h.boostTimer > 0 ? 2.1 : 1.35;
    if (h.state !== 'attack' && h.state !== 'whip') {
      h.power = Math.min(1.0, h.power + dt * pwrRate);
    }

    if (input.swapPressed && this.state.hasWhip && (h.state === 'idle' || h.state === 'walk')) {
      this.soundEngine.unlock();
      this.state.activeWeapon = this.state.activeWeapon === 'thorn_whip' ? this.state.swordId : 'thorn_whip';
      this.soundEngine.playSfx('ring');
      this._spawnFloater(h.x, h.y - 46, WEAPONS[this.state.activeWeapon].name, '#daf6fa');
    }

    // Interact on E/Enter, OR on touch ATK whenever standing near any interactable!
    if ((h.state === 'idle' || h.state === 'walk') && this.interactCooldown <= 0) {
      if (input.interactPressed && this._tryInteract()) return;
      if (input.attackPressed && !input.dodgePressed && !h.counterTime) {
        const near = this._findNearestInteractable();
        if (near && (this.inputCtrl.touchActive || near.type !== 'sign' || this.zone.id === 'village')) {
          if (this._tryInteract()) return;
        }
      }
    }

    if (h.state === 'victory') {
      h.timer -= dt;
      h.sprite.anims.stop();
      h.sprite.setTexture(this._heroTexKey(),this.frameIdx('victory')).setOrigin(.5,86/96);
      h.sprite.setFlipX(false);
      if (h.timer <= 0) h.state = 'idle';
      this._placeHeroSprite();
      return;
    }

    if (h.state === 'hurt') {
      h.timer -= dt;
      this._moveEntity(h, h.vx * dt, h.vy * dt, 10);
      const damping = Math.pow(h.waveKnockback ? .95 : .85,dt*60);
      h.vx *= damping;
      h.vy *= damping;
      h.sprite.anims.stop();
      h.sprite.setTexture(this._heroTexKey(),this.frameIdx('hurt_side')).setOrigin(.5,86/96);
      h.sprite.setFlipX(h.facing === 'left');
      if (h.timer <= 0) h.state = 'idle';
      this._placeHeroSprite();
      return;
    }

    if (h.state === 'dodge') {
      h.timer -= dt;
      const spd = 215;
      this._moveEntity(h, h.dodgeDx * spd * dt, h.dodgeDy * spd * dt, 10);
      h.sprite.anims.stop();
      const t=1-Math.max(0,h.timer)/.22;
      if(t>=h.nextTrace) {
        h.nextTrace+=.29;
        const s=h.sprite;
        const trace=this.add.image(s.x,s.y,s.texture.key,s.frame.name)
          .setOrigin(s.originX,s.originY).setFlipX(s.flipX).setDepth(s.depth-2)
          .setTint(h.counterTime>0?0x83ffff:0xe9d5a5).setAlpha(.38);
        this.worldGroup.add(trace);
        this.tweens.add({targets:trace,alpha:0,duration:145,onComplete:()=>trace.destroy()});
      }
      this._pose('roll',t<.17?0:t<.44?1:t<.77?2:3,h.facing,Math.round(6*Math.sin(Math.PI*t)));
      if(t>=.77 && !h.landed) {
        h.landed=true;
        this._dust(h.x,h.y,6);
      }
      if (h.timer <= 0) h.state = 'idle';
      this._placeHeroSprite();
      return;
    }

    if (h.state === 'attack' || h.state === 'whip') {
      h.phaseTimer += dt;
      const isWhip = h.state === 'whip';
      const heavy = h.isChargedSwing || h.combo===3;
      const windupEnd = h.counter ? .115 : isWhip ? .075 : heavy ? .105 : .065;
      const activeEnd = windupEnd + (isWhip ? .135 : .095);
      const totalDur = isWhip ? .30 : heavy ? .335 : .26;

      h.sprite.anims.stop();
      const phase=h.phaseTimer<windupEnd*.43 ? 0 : h.phaseTimer<windupEnd ? 1 : h.phaseTimer<activeEnd ? 2 : 3;
      if(h.facing==='up' && phase===2 && ['cut','heavy'].includes(h.swing)) {
        h.sprite.setTexture(this._heroTexKey(),this.frameIdx('sword_up')).setOrigin(.5,86/96).setFlipX(false);
      } else this._pose(h.swing,phase);
      if(h.counter && !h.hitApplied && h.counterTarget.alive) {
        const dx=h.counterTarget.x-h.x,dy=h.counterTarget.y-h.y,d=Math.hypot(dx,dy);
        const step=Math.min(d-36,Math.min(dt,Math.max(0,windupEnd-h.phaseTimer+dt))*190/windupEnd);
        if(d>12)h.facing=Math.abs(dx)>Math.abs(dy)?dx<0?'left':'right':dy<0?'up':'down';
        for(let left=step;left>0;left-=5) this._moveEntity(h,dx/d*Math.min(left,5),dy/d*Math.min(left,5),10);
      }
      if (!h.counter && !isWhip && !h.hitApplied && this.target?.alive) {
        const v=this._facingVec(),dx=this.target.x-h.x,dy=this.target.y-h.y;
        const slice=Math.min(dt,Math.max(0,windupEnd-h.phaseTimer+dt))/windupEnd;
        const advance=Math.min((h.counter?22:12)*slice,Math.hypot(dx,dy)-42);
        if (advance>0 && dx*v.x+dy*v.y>0) this._moveEntity(h,v.x*advance,v.y*advance,10);
      }
      if (!h.hitApplied && phase===2) {
        h.hitApplied = true;
        this._applyAttackHit(isWhip);
      }

      if (h.phaseTimer >= windupEnd && h.phaseTimer < activeEnd) {
        const dir = this._facingVec();
        const drive = h.counter ? 175 : h.combo===3 || h.isChargedSwing ? 105 : 44;
        const room=this.target ? Math.max(0,Math.hypot(this.target.x-h.x,this.target.y-h.y)-29) : Infinity;
        const step=Math.min(room,drive*dt);
        this._moveEntity(h,dir.x*step,dir.y*step,10);
      }

      if (h.phaseTimer >= totalDur) {
        h.state = 'idle';
        if (input.attackHeld) {
          h.charging = true;
          h.charge = 0.05;
        }
      }
      this._placeHeroSprite();
      return;
    }

    if (input.dodgePressed && h.rollRest<=0) {
      this.soundEngine.unlock();
      this.soundEngine.playSfx('dodge');
      const mv = input.move;
      const danger=this.enemies.find(e=>imminent(e,h));
      const d = Math.hypot(mv.x, mv.y) > 0.15 ? mv : this._evadeDirection(danger || this.target);
      const len = Math.hypot(d.x, d.y) || 1;
      h.dodgeDx = d.x / len;
      h.dodgeDy = d.y / len;
      h.facing = Math.abs(d.x)>=Math.abs(d.y) ? d.x<0?'left':'right' : d.y<0?'up':'down';
      this._pose('roll',0);
      h.state = 'dodge';
      h.landed=false;
      h.nextTrace=.12;
      h.rollRest=.39;
      h.rollGrace = .17;
      if(danger)this._counterWindow(danger);
      h.timer = 0.22;
      h.invuln = 0.26;
      h.charging = false;
      h.charge = 0;
      return;
    }

    if (input.attackPressed) {
      this.soundEngine.unlock();
      const {x,y}=input.move;
      if(Math.hypot(x,y)>.2) h.facing=Math.abs(x)>=Math.abs(y)?x<0?'left':'right':y<0?'up':'down';
      this._startAttack(false);
      return;
    }

    if (h.charging) {
      if (input.attackHeld) {
        const chgRate = h.boostTimer > 0 ? 2.2 : 1.55;
        h.charge = Math.min(1.0, h.charge + dt * chgRate);
      } else {
        const ready = h.charge >= 0.85;
        h.charging = false;
        h.charge = 0;
        if (ready) {
          this._startAttack(true);
          return;
        }
      }
    }

    const mv = input.move;
    const mag = Math.hypot(mv.x, mv.y);
    const baseSpd = h.charging ? 58 : (h.boostTimer > 0 ? 132 : 112);
    if (mag > 0.12) {
      h.state = 'walk';
      const x=h.x,y=h.y;
      this._moveEntity(h, mv.x * baseSpd * dt, mv.y * baseSpd * dt, 10);
      const distance=Math.hypot(h.x-x,h.y-y);
      const oldStride=h.stride || 0;
      h.stride=(oldStride+distance)%40;
      if(Math.floor(h.stride/20)!==Math.floor(oldStride/20)) this._dust(h.x,h.y,2);
      if (Math.abs(mv.x) >= Math.abs(mv.y)) {
        h.facing = mv.x >= 0 ? 'right' : 'left';
      } else {
        h.facing = mv.y >= 0 ? 'down' : 'up';
      }
      const armed=this.target && this.state.activeWeapon!=='thorn_whip';
      if(distance<=.01) {
        if(armed) this._pose('guard',1);
        else this._syncHeroTexture();
      } else if(h.facing==='left' || h.facing==='right') {
        this._pose('stride',(armed?0:6)+Math.floor(h.stride*6/40));
      } else this._pose(armed?'guard':'run',Math.floor(h.stride/10));
    } else {
      h.state = 'idle';
      if(h.charging && h.charge>.22) this._pose(this.state.activeWeapon==='thorn_whip'?'lash':'heavy',1);
      else if(this.target && this.state.activeWeapon!=='thorn_whip') this._pose('guard',1);
      else this._syncHeroTexture();
      h.sprite.setFlipX(h.facing === 'left');
    }
    this._placeHeroSprite();
  }

  _evadeDirection(enemy) {
    if(!enemy) return this._facingVec();
    const dx=this.hero.x-enemy.x, dy=this.hero.y-enemy.y;
    if(Math.hypot(dx,dy)<1) return this._facingVec();
    if(enemy.mode==='pulse') return {x:-dx,y:-dy};
    const sign=dx*(this.mapH/2-this.hero.y)-dy*(this.mapW/2-this.hero.x)>=0?1:-1;
    return {x:-dy*sign,y:dx*sign};
  }

  _startAttack(isCharged) {
    const h = this.hero;
    const w = WEAPONS[this.state.activeWeapon] || WEAPONS.rustic_sword;
    h.counter = h.counterTime>0 && h.counterTarget?.alive;
    if (h.counter) {
      h.invuln=Math.max(h.invuln,.38);
      const {x,y}=h.counterTarget;
      h.facing = Math.abs(x-h.x)>Math.abs(y-h.y) ? x<h.x?'left':'right' : y<h.y?'up':'down';
      h.counterTime=0;
    }
    h.combo = w.kind==='sword' && !isCharged && !h.counter ? (h.chainTime>0 ? h.combo%3+1 : 1) : 0;
    h.chainTime = h.combo ? .67 : 0;
    h.state = w.kind === 'whip' ? 'whip' : 'attack';
    h.swing = w.kind==='whip'?'lash':isCharged || h.combo===3?'heavy':h.combo===2 || h.counter?'thrust':'cut';
    this._pose(h.swing,0);
    h.phaseTimer = 0;
    h.hitApplied = false;
    h.isChargedSwing = isCharged;
    h.charging = false;
    h.charge = 0;
    this.soundEngine.playSfx(isCharged ? 'charge_release' : w.kind === 'whip' ? 'whip' : 'sword');
  }

  _applyAttackHit(isWhip) {
    const h = this.hero;
    const w = WEAPONS[this.state.activeWeapon] || WEAPONS.rustic_sword;
    const dir = this._facingVec();
    const reach = w.reach + (h.counter ? 18 : h.isChargedSwing || h.combo===3 ? 10 : 0);
    const pwr = h.power;
    h.power = 0.05;

    if (isWhip) {
      const hx = h.x + dir.x * 44 + (dir.y<0?14:0);
      const hy = h.y - 34 + dir.y * 15;
      const toBell=this.bridgeSwitch && Math.hypot(h.x-this.bridgeSwitch.x,h.y-this.bridgeSwitch.y)<=185 &&
        (this.bridgeSwitch.x-h.x)*dir.x+(this.bridgeSwitch.y-h.y)*dir.y>0;
      const tx = toBell ? this.bridgeSwitch.x : h.x + dir.x * (reach+15);
      const ty = toBell ? this.bridgeSwitch.y-44 : h.y-18+dir.y*reach;
      this.whipFx = { x0: hx, y0: hy, x1: tx, y1: ty, timer: 0.17, maxTimer: 0.17 };
    }

    // 1) Sword cuts bushes cleanly (and can reveal Pip's secret path & coins!)
    if (!isWhip) {
      for (const b of this.bushes) {
        if (b.cut) continue;
        const dx = b.x - h.x;
        const dy = b.y - h.y;
        if (Math.hypot(dx, dy) <= reach + 16 && (dx * dir.x + dy * dir.y) > -6) {
          b.cut = true;
          b.sprite.setTexture('prop_bush_cut');
          this.soundEngine.playSfx('bush');
          this._spawnLeafBurst(b.x, b.y - 14);
          if (this.rng.next() < 0.45) {
            this.state.gold += 3;
            this.soundEngine.playSfx('coin');
            this._spawnFloater(b.x, b.y - 26, '+3 G', '#ffd966');
          }
        }
      }
    }

    // 2) Whip rings the Bronze Bell Pillar across Mossy Bell Brook -> lowers drawbridge permanently!
    if (isWhip && this.bridgeSwitch && this.bridgeSwitch.ringCooldown <= 0) {
      const dx = this.bridgeSwitch.x - h.x;
      const dy = this.bridgeSwitch.y - h.y;
      if (Math.hypot(dx, dy) <= 185 && dx * dir.x + dy * dir.y > 0) {
        this.bridgeSwitch.ringCooldown = 1.4;
        this.soundEngine.playSfx('bell');
        this.cameras.main.shake(150, 0.005);
        this.particles.push({ kind: 'ring', x: this.bridgeSwitch.x, y: this.bridgeSwitch.y - 44, r: 8, maxR: 84, timer: 0.55, maxTimer: 0.55, color: 0xffe484 });
        if (!this.state.flags.bridgeLowered) {
          this.state.flags.bridgeLowered = true;
          this.solids = this.solids.filter((s) => !s.bridgeBlocker);
          if (this.bridgeSprite) this.bridgeSprite.setTexture('prop_bridge_open');
          saveGame(this.state);
          this.soundEngine.playSfx('chest');
          this.hud.toast('DONG! The wooden bridge lowered across Mossy Bell Brook!', 3200);
        } else {
          this._spawnFloater(this.bridgeSwitch.x, this.bridgeSwitch.y - 64, 'DONG!', '#ffe484');
        }
      }
    }

    // 3) Enemies
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const dx = e.x - h.x;
      const dy = e.y - h.y;
      const dist = Math.hypot(dx, dy);
      const dot = dist > 0.01 ? (dx * dir.x + dy * dir.y) / dist : 1;
      const minDot = isWhip ? 0.45 : -0.15;
      const maxDist = reach + 26;
      if (dist <= maxDist && (dist <= 32 || dot >= minDot)) {
        const res = resolvePlayerHit({
          state: this.state,
          weaponId: this.state.activeWeapon,
          powerRatio: pwr,
          isCharged: h.isChargedSwing,
          combo: h.combo, counter: h.counter && e===h.counterTarget,
          target: e,
        });

        if (res.bounced) {
          this.soundEngine.playSfx('clink');
          this._spawnSparks(e.x, e.y - 18, 0xfff0b0, 6);
          this._spawnFloater(e.x, e.y - 36, res.reason === 'boss_shell' ? 'Lure into bells!' : this.state.hasWhip ? 'CLINK! (Use Whip)' : 'CLINK! (Armored)', '#e6eef5');
          this.hitstop = 0.035;
        } else if (res.flipped) {
          e.flipped = true;
          e.wind=e.hopActive=e.lift=0;
          e.hopTimer=.7;
          e.flipTimer = 4.5;
          e.hp -= res.damage;
          this.soundEngine.playSfx('flip');
          this._spawnSparks(e.x, e.y - 16, 0xffe07d, 9);
          this._spawnFloater(e.x, e.y - 40, `FLIPPED! -${res.damage}`, '#ffe07d');
          this.hitstop = 0.055;
          this.cameras.main.shake(100, 0.005);
        } else {
          e.hp -= res.damage;
          e.hurtTimer = 0.22;
          if (e.kind === 'bruiser' && (res.staggered || h.counter)) {
            e.staggered = true;
            e.clock = 1.65;
            this._spawnFloater(e.x,e.y-64,'Stunned!', '#ffdb69');
          }
          const kb = h.isChargedSwing || h.combo===3 || h.counter ? 148 : 65;
          e.vx = (dx / Math.max(1, dist)) * kb;
          e.vy = (dy / Math.max(1, dist)) * kb;
          this.soundEngine.playSfx('hit');
          const heavy = h.isChargedSwing || h.combo===3 || h.counter;
          const contact = e.kind==='mossbell_boss' ? 42 : e.kind==='bruiser' ? 24 : 16;
          this._spawnSparks(e.x, e.y-contact-(e.lift||0), h.counter?0x9fffff:heavy?0xffd95e:0xffffff, heavy?14:7);
          const dmgColor = h.isChargedSwing ? '#ffe45e' : (pwr >= 0.88 ? '#ffffff' : '#d6e2ec');
          const lead = h.counter ? 'Counter! ' : h.combo===3 ? 'III  ' : '';
          this._spawnFloater(e.x, e.y - contact*2-8-(e.lift||0), `${lead}-${res.damage}`, lead ? '#ffe685' : dmgColor);
          this.hitstop = heavy ? .07 : .04;
          this.cameras.main.shake(heavy ? 120 : 65, heavy ? .005 : .002);
        }

        if (e.hp <= 0) {
          e.alive = false;
          e.sprite.setVisible(false);
          if(e.alphaWolf) this.hud.setBossBar(false);
          if(this.zone.id==='grave' && !this.state.openedChests.grave) {
            const remaining=this.enemies.filter(other=>other.alive).length;
            this.hud.toast(remaining?'Guardians left: '+remaining:'The eastern chest is open',1350);
          }
          const replay = e.kind === 'mossbell_boss' && this.state.flags.bossDefeated;
          const rew = replay ? {gold:0,xp:0} : awardVictoryRewards(this.state, e.kind);
          if (e.kind === 'mossbell_boss') {
            this.state.flags.bossDefeated = true;
            this.state.hp = this.state.maxHp;
            this.warning.clear();
            this.hud.setBossBar(false);
            this.soundEngine.playSfx('bell');
            this.hero.state = 'victory';
            this.hero.timer = 1;
            saveGame({...this.state,zone:'village',spawnX:512,spawnY:392});
            this.hud.openDialogue('The answering bell',
              replay ? 'The echo fades. The little tree has grown another leaf. Back to Bellvale.'
                : 'The bronze shell falls away. A tiny green shoot uncurls from its heart. Far away, Bellvale answers. +100 Gold and 55 XP. Return to the square.',
              null,()=>this.loadZone('village',512,392));
          }
          this.soundEngine.playSfx('coin');
          this._spawnSparks(e.x, e.y - 14, 0xffdf6b, 14);
          if (!replay) this._spawnFloater(e.x, e.y - 42, `+${rew.gold} G  +${rew.xp} XP`, '#ffd966');
          if (rew.leveledUp) {
            this.soundEngine.playSfx('chest');
            this.hud.toast(`Level Up! Now LV ${rew.newLevel} (HP restored)`, 2600);
          }
        }
      }
    }
  }

  _updateNpcs(dt) {
    for (const n of this.npcs) {
      if (n.patrol && n.patrol.length > 1) {
        if (n.pauseTimer > 0) {
          n.pauseTimer -= dt;
        } else {
          const tgt = n.patrol[n.patrolIdx];
          const dx = tgt.x - n.curX;
          const dy = tgt.y - n.curY;
          const d = Math.hypot(dx, dy);
          if (d < 4) {
            n.patrolIdx = (n.patrolIdx + 1) % n.patrol.length;
            n.pauseTimer = 2.0 + this.rng.next() * 2.0;
          } else {
            const spd = n.id === 'kid' ? 34 : 18;
            n.stride = (n.stride || 0) + spd*dt/15;
            n.curX += (dx / d) * spd * dt;
            n.curY += (dy / d) * spd * dt;
            n.sprite.setFlipX(dx < -2);
          }
        }
      }
      const step = n.pauseTimer>0 ? 0 : Math.sin((n.stride || 0)*Math.PI);
      n.sprite.setPosition(Math.round(n.curX), Math.round(n.curY-2*Math.abs(step))).setDepth(n.curY);
    }
  }

  _updateCritters(dt) {
    const h = this.hero;
    for (const cr of this.critters) {
      if (cr.kind === 'cat') {
        cr.sprite.setDepth(cr.y);
        continue;
      }
      cr.timer -= dt;
      const dist = Math.hypot(h.x - cr.x, h.y - cr.y);
      if (cr.kind === 'bird') {
        if (dist < 62) {
          // Gently flutter away from footsteps
          const dx = cr.x - h.x;
          const dy = cr.y - h.y;
          const len = Math.max(1, dist);
          cr.vx = (dx / len) * 65;
          cr.vy = (dy / len) * 65;
          cr.timer = 0.55;
          cr.sprite.anims.play('bird_hop', true);
        } else if (cr.timer <= 0) {
          const a = this.rng.next() * Math.PI * 2;
          const hop = this.rng.next() < 0.55;
          cr.vx = hop ? Math.cos(a) * 18 : 0;
          cr.vy = hop ? Math.sin(a) * 18 : 0;
          cr.timer = 0.9 + this.rng.next() * 1.4;
          if (hop) cr.sprite.anims.play('bird_hop', true); else cr.sprite.anims.stop();
        }
        cr.x = Math.max(70, Math.min(this.mapW - 70, cr.x + cr.vx * dt));
        cr.y = Math.max(80, Math.min(this.mapH - 80, cr.y + cr.vy * dt));
        if (Math.abs(cr.vx) > 2) cr.sprite.setFlipX(cr.vx < 0);
        const lift=Math.hypot(cr.vx,cr.vy)>0?Math.abs(Math.sin(this.ambientTime*10))*5:0;
        cr.sprite.setPosition(Math.round(cr.x), Math.round(cr.y-lift)).setDepth(cr.y);
      } else if (cr.kind === 'frog') {
        if (cr.timer <= 0) {
          cr.timer = 1.4 + this.rng.next() * 1.6;
          cr.sprite.anims.play('frog_hop', true);
          cr.fromX=cr.x; cr.fromY=cr.y;
          cr.destX = cr.homeX + (this.rng.next() - 0.5) * 26;
          cr.destY = cr.homeY + (this.rng.next() - 0.5) * 20;
          cr.jump=0;
        }
        if(cr.jump<1){
          const t=cr.jump=Math.min(1,cr.jump+dt/.29);
          cr.x=cr.fromX+(cr.destX-cr.fromX)*t;
          cr.y=cr.fromY+(cr.destY-cr.fromY)*t;
          cr.sprite.setPosition(Math.round(cr.x), Math.round(cr.y-32*t*(1-t))).setDepth(cr.y);
        }
      }
    }
  }

  _updateEnemies(dt) {
    this.warning.clear();
    separate(this,dt);
    const h = this.hero;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      if (e.hurtTimer > 0) {
        e.hurtTimer -= dt;
        e.sprite.setTint(0xff9988);
        if (e.kind !== 'mossbell_boss') this._moveEntity(e, e.vx * dt, e.vy * dt, 13);
        e.vx *= 0.84;
        e.vy *= 0.84;
      } else {
        e.sprite.clearTint();
      }

      if (e.kind === 'beetle' && e.flipped) {
        e.flipTimer -= dt;
        e.sprite.anims.play('beetle_flipped', true);
        if (e.flipTimer <= 0) {
          e.flipped = false;
          e.sprite.anims.stop();
          e.sprite.setFrame(0);
          this._spawnFloater(e.x, e.y - 34, 'Righted!', '#d2e8cc');
        }
        e.sprite.setPosition(Math.round(e.x), Math.round(e.y)).setDepth(e.y);
        continue;
      }

      const dx = h.x - e.x;
      const dy = h.y - e.y;
      const dist = Math.hypot(dx, dy);

      if(e.alphaWolf) {
        const rage=e.hp<=e.maxHp/2;
        this.hud.setBossBar(true,rage?'Crown Hound • Double leap':'The Crown Hound',e.hp/e.maxHp);
        if(rage && e.hurtTimer<=0) e.sprite.setTint(0xff9966);
      }
      const hit=e.mode ? stepHeavy(this,e,dt) : stepSmall(this,e,dt);
      if(e.kind==='fang' && e.wind>0) e.sprite.setFrame(3);
      if(hit && h.rollGrace>0 && h.state==='dodge') this._counterWindow(e);
      if (hit && h.invuln <= 0 && h.state !== 'dodge' && h.state !== 'victory') {
        const protectedHit = this.bellWard;
        if (protectedHit) {
          this.bellWard = false;
          this.soundEngine.playSfx('bell');
          this._spawnSparks(h.x,h.y-20,0xffdd85,16);
          this._spawnFloater(h.x,h.y-54,'Clara’s bell!', '#fff8c4');
        }
        const dmg = protectedHit ? 0 : resolveEnemyHitPlayer(this.state, e.atk);
        this.state.hp = Math.max(0, this.state.hp - dmg);
        h.invuln = 0.85;
        h.state = 'hurt';
        h.queue=null;
        h.chainTime=h.counterTime=0;
        const wave = e.phase === 2;
        h.waveKnockback = wave;
        h.timer = wave ? .36 : .24;
        h.charging = false;
        h.charge = 0;
        // A missed wave pushes even a well-armoured hero out of sword range.
        const force = wave ? 560 : 130;
        h.vx = (dx / Math.max(1, dist)) * force;
        h.vy = (dy / Math.max(1, dist)) * force;
        if (wave && dist < 1) h.vy = force;
        if (dmg) this.soundEngine.playSfx('hurt');
        this.cameras.main.shake(140, 0.006);
        if (dmg) this._spawnFloater(h.x, h.y - 46, `-${dmg}`, '#ff3b3b');

        if (this.state.hp <= 0) {
          // Cozy Mana recovery at Golden Leaf Inn (never loses gold or items!)
          this.state.hp = this.state.maxHp;
          this.loadZone('village', 758, 304, true);
          this.hud.openDialogue('Clara (Inn)', 'Easy there! Pip helped carry you back to the Golden Leaf Inn. You are patched up and kept all your coin.');
          return;
        }
      }

      e.sprite.setPosition(Math.round(e.x), Math.round(e.y-(e.lift || 0))).setDepth(e.y);
    }
  }

  _roadDirection(r) {
    if(this.zone.id==='village' && r.side==='south') return r.at<512?'southwest':'southeast';
    return r.side;
  }

  _drawRoads() {
    const id=this.zone.id;
    const material={quarry:'sand',coast:'sand',grave:'sand',ruins:'stone',ash:'stone',hollow:'stone',pass:'snow'}[id] || 'earth';
    this.blockedRoad=false;
    for(const r of this.roads) {
      const {side,at}=r;
      const [x,y]=roadEnd(side,at);
      const vertical=side==='south'||side==='north';
      const edgeX=vertical?at:side==='west'?0:1024;
      const edgeY=vertical?(side==='south'?640:0):at;
      const length=vertical?(id==='village'?254:345):530;
      const path=this.add.image(edgeX,edgeY,'road_'+material).setOrigin(1,.5)
        .setDisplaySize(length,164).setAngle({east:0,west:180,north:-90,south:90}[side]).setDepth(1).setAlpha(.82);
      this.worldGroup.add(path);
      const label=this.add.text(vertical?x:side==='west'?96:928,vertical?(side==='north'?140:539):y-72,
        ZONES[r.toZone].name,{fontFamily:'Georgia',fontSize:'14px',color:'#ffeab1',stroke:'#271a0e',strokeThickness:4})
        .setOrigin(.5).setDepth(799).setVisible(false);
      this.worldGroup.add(label);
      r.label=label;
    }
  }

  _checkPortals() {
    if (this.transitionLock) return;
    const h = this.hero;
    let blocked=false;
    for(const r of this.roads) {
      const [x,y]=roadEnd(r.side,r.at);
      const vertical=r.side==='north'||r.side==='south';
      const offset=vertical?h.x-x:h.y-y;
      const remaining={west:h.x-x,east:x-h.x,north:h.y-y,south:y-h.y}[r.side];
      r.label.setVisible(Math.abs(offset)<110 && remaining<210 && remaining>8);
      if(Math.abs(offset)>58 || remaining>0)continue;
      if(r.lock==='seals') {
        const missing=['hollow','ash','pass'].filter(id=>!this.state.openedChests[id]);
        if(missing.length) {
          h.x=x;
          blocked=true;
          if(!this.blockedRoad) this.hud.toast('Find relics in '+missing.map(id=>ZONES[id].name).join(', '),3100);
          continue;
        }
      }
      if(r.toZone==='sanctum') {
        this.loadZone('sanctum',512,419);
        this.hud.toast('Lead the roll into both pillars. Dodge through waves.',3100);
      } else {
        const lane=r.at+Math.max(-48,Math.min(48,offset));
        this.loadZone(r.toZone,...arrival(r.side,vertical?lane:h.x,vertical?h.y:lane));
      }
      return;
    }
    this.blockedRoad=blocked;
    for (const p of this.zone.portals) {
      if (h.x >= p.x && h.x <= p.x + p.w && h.y >= p.y && h.y <= p.y + p.h) {
        this.transitionLock = true;
        this.loadZone(p.toZone, p.toX, p.toY, true);
        this.time.delayedCall(260, () => { this.transitionLock = false; });
        return;
      }
    }
  }

  _moveEntity(ent, dx, dy, rad) {
    const nx = ent.x + dx;
    if (!this._hitsSolid(nx, ent.y, rad)) ent.x = nx;
    const ny = ent.y + dy;
    if (!this._hitsSolid(ent.x, ny, rad)) ent.y = ny;
  }

  _hitsSolid(x, y, r) {
    if(x<r || y<r || x>this.mapW-r || y>this.mapH-r) return true;
    for (const b of this.solids) {
      if (x + r > b.x && x - r < b.x + b.w && y + r > b.y && y - r < b.y + b.h) return true;
    }
    // Uncut wild clover bushes physically block until slashed with the Sword!
    if (this.bushes) {
      for (const bush of this.bushes) {
        if (!bush.cut && Math.hypot(x - bush.x, y - (bush.y - 6)) < r + 13) return true;
      }
    }
    return false;
  }

  _facingVec() {
    switch (this.hero.facing) {
      case 'left': return { x: -1, y: 0 };
      case 'right': return { x: 1, y: 0 };
      case 'up': return { x: 0, y: -1 };
      default: return { x: 0, y: 1 };
    }
  }

  _placeHeroSprite() {
    const h = this.hero;
    h.sprite.setPosition(Math.round(h.x), Math.round(h.y));
    h.sprite.setDepth(h.y);
    h.sprite.setAlpha(h.invuln > 0 && Math.floor(h.invuln * 18) % 2 === 0 ? 0.55 : 1);
  }

  _renderShadows() {
    const g = this.shadowGfx.clear();
    const shade = (x,y,w,depth=1) => {
      x=Math.round(x); y=Math.round(y);
      g.fillStyle(0x1a1520,.14*depth).fillEllipse(x-4,y+2,w*1.35,w*.42);
      g.fillStyle(0x1a1520,.25*depth).fillEllipse(x,y,w,w*.32);
    };
    for (const p of this.props) {
      if (p.key==='signpost' || p.sprite.alpha<.5) continue;
      const w = p.sprite.width;
      shade(p.x,p.y-2,w*.75);
      if (p.key==='tree_lush' || p.key.startsWith('cottage')) {
        g.fillStyle(0x142331,.13).fillEllipse(p.x-w*.24,p.y+5,w*1.1,w*.38);
      }
    }
    for (const c of this.chests) shade(c.x,c.y,36);
    for (const b of this.bushes) if(!b.cut) shade(b.x,b.y,25);
    shade(this.hero.x,this.hero.y+1,28);
    for (const n of this.npcs) {
      shade(n.curX,n.curY+1,24);
    }
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const width = {mossbell_boss:76,bruiser:48,beetle:34}[e.kind] || 26;
      shade(e.x,e.y+2,width,1-(e.lift||0)/48);
    }
  }

  _dust(x,y,count) {
    for(let i=0;i<count;i++){
      const side=i%2 ? 1 : -1;
      this.particles.push({kind:'dust',x:x+side*5,y,vy:-15-3*i,vx:side*(9+i*5),
        timer:.22,maxTimer:.22,color:0xffda95});
    }
  }

  _spawnSparks(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const a = this.rng.next() * Math.PI * 2;
      const spd = 45 + this.rng.next() * 90;
      this.particles.push({ kind: 'dot', x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 20, timer: 0.35, maxTimer: 0.35, color });
    }
  }

  _spawnLeafBurst(x, y) {
    for (let i = 0; i < 10; i++) {
      const a = this.rng.next() * Math.PI * 2;
      const spd = 30 + this.rng.next() * 65;
      this.particles.push({ kind: 'dot', x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 35, timer: 0.42, maxTimer: 0.42, color: i % 2 === 0 ? 0x9eb844 : 0x5c8234 });
    }
  }

  _spawnFloater(x, y, text, color) {
    const t = this.add.text(Math.round(x), Math.round(y), text, {
      fontFamily: 'Trebuchet MS, sans-serif',
      fontSize: '11px',
      fontStyle: 'bold',
      color,
      stroke: '#241614',
      strokeThickness: 3,
    }).setOrigin(0.5).setDepth(1200);
    this.floaters.push({ text: t, vy: -26, timer: 0.9 });
  }

  _renderFx(dt) {
    this.fxGfx.clear();
    this.ambientTime+=dt;
    const time=this.ambientTime;
    if(this.zone.bridge) {
      const water=this.surface.clear();
      for(let i=0;i<36;i++) {
        const x=492+Math.round(Math.sin(i*17+time*.35)*23);
        const y=Math.round((i*57+time*16)%640);
        const light=Math.max(0,Math.sin(time*2.7+i*19));
        if(light<.1) continue;
        water.fillStyle(0xd2fff2,.55*light).fillRect(x,y,Math.round(3+light*6),1);
        water.fillStyle(0xfaffe7,.7*light).fillRect(x+4,y-2,3,1);
      }
    }
    if(this.hero.counterTime>0) {
      this.fxGfx.lineStyle(2,0xa6fafa,.85).strokeEllipse(this.hero.x,this.hero.y,42,14);
    }

    // Warm sunlit pollen motes
    for (const m of this.motes) {
      m.x = (m.x + m.vx * dt + this.mapW) % this.mapW;
      m.y = (m.y + Math.sin(m.phase) * 5 * dt + this.mapH) % this.mapH;
      m.phase += dt * 1.8;
      const alpha = 0.28 + 0.35 * (0.5 + 0.5 * Math.sin(m.phase * 1.3));
      this.fxGfx.fillStyle(0xfff0a6, alpha);
      this.fxGfx.fillRect(Math.round(m.x), Math.round(m.y), 2, 2);
    }

    // Subtle sparkle glint on Lost Bronze Bell so curious explorers spot it in the ferns!
    if (this.lostBell && !this.lostBell.picked) {
      this.lostBell.phase += dt * 4.5;
      if (Math.sin(this.lostBell.phase) > 0.3) {
        const bx = Math.round(this.lostBell.x + 5);
        const by = Math.round(this.lostBell.y - 18);
        this.fxGfx.fillStyle(0xfff4b0, 0.95);
        this.fxGfx.fillRect(bx - 3, by, 7, 1);
        this.fxGfx.fillRect(bx, by - 3, 1, 7);
      }
    }

    // Subtle shimmering signpost arrow at zone exits
    for (const p of this.zone.portals) {
      const mx = Math.round(p.x < 100 ? p.x + 14 : p.x + p.w - 14);
      const my = Math.round(p.y + p.h / 2);
      const pulse = 0.45 + 0.35 * Math.sin(this.time.now * 0.004);
      this.fxGfx.fillStyle(0xffe999, pulse);
      this.fxGfx.fillCircle(mx, my, 4);
    }

    if (this.hero.charging && this.hero.charge > 0.1) {
      const ready = this.hero.charge >= 0.85;
      this.fxGfx.lineStyle(2, ready ? 0xfff08a : 0x9ce066, 0.85);
      this.fxGfx.strokeCircle(Math.round(this.hero.x), Math.round(this.hero.y - 16), 14 + this.hero.charge * 10);
    }

    if (this.whipFx) {
      const w = this.whipFx;
      w.timer -= dt;
      const p = 1 - Math.max(0, w.timer / w.maxTimer);
      const extend = p < 0.45 ? p / 0.45 : Math.max(0, 1 - (p - 0.45) / 0.55);
      const steps = Math.ceil(Math.hypot(w.x1-w.x0,w.y1-w.y0)/2);
      for (let i = 1; i <= steps; i++) {
        const t = (i / steps) * extend;
        const wave = Math.sin(t * Math.PI * 2 + p * 8) * (4 * (1 - t));
        const px = Math.round(w.x0 + (w.x1 - w.x0) * t);
        const py = Math.round(w.y0 + (w.y1 - w.y0) * t + wave);
        this.fxGfx.fillStyle(0x241614, 1);
        this.fxGfx.fillRect(px - 2, py - 2, 4, 4);
        this.fxGfx.fillStyle(i % 2 === 0 ? 0xb8743c : 0x7a4422, 1);
        this.fxGfx.fillRect(px - 1, py - 1, 2, 2);
      }
      if (p > 0.25 && p < 0.65) {
        const tx = Math.round(w.x0 + (w.x1 - w.x0) * extend);
        const ty = Math.round(w.y0 + (w.y1 - w.y0) * extend);
        this.fxGfx.fillStyle(0xfff5c0, 1);
        this.fxGfx.fillRect(tx - 4, ty - 1, 9, 3);
        this.fxGfx.fillRect(tx - 1, ty - 4, 3, 9);
      }
      if (w.timer <= 0) this.whipFx = null;
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.timer -= dt;
      if (p.timer <= 0) { this.particles.splice(i, 1); continue; }
      const a = Math.max(0, p.timer / p.maxTimer);
      if (p.kind === 'ring') {
        const r = p.r + (p.maxR - p.r) * (1 - a);
        this.fxGfx.lineStyle(2, p.color, a);
        this.fxGfx.strokeCircle(Math.round(p.x), Math.round(p.y), Math.round(r));
      } else if (p.kind==='dust') {
        p.x+=p.vx*dt; p.y+=p.vy*dt;
        this.fxGfx.fillStyle(p.color,.48*a).fillEllipse(Math.round(p.x),Math.round(p.y),9-6*a,5-3*a);
      } else {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 120 * dt;
        this.fxGfx.fillStyle(p.color, a);
        this.fxGfx.fillRect(Math.round(p.x) - 1, Math.round(p.y) - 1, 3, 3);
      }
    }

    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const f = this.floaters[i];
      f.timer -= dt;
      f.text.y += f.vy * dt;
      f.text.setAlpha(Math.min(1, f.timer * 2));
      if (f.timer <= 0) {
        f.text.destroy();
        this.floaters.splice(i, 1);
      }
    }
  }
}
