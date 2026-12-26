// Classic Secret of Mana pause-on-open Ring Menu with crisp custom pixel icons + touch tap-to-use!
import { ITEMS, WEAPONS, useConsumable } from '../core/rules.js';

export class RingMenu {
  constructor(scene) {
    this.scene = scene;
    this.open = false;
    this.entries = [];
    this.selected = 0;
    this.anim = 0;
    this.angleOffset = 0;
    this.targetAngleOffset = 0;
    this.navCooldown = 0;
    this.container = scene.add.container(0, 0).setDepth(9000).setVisible(false);
    this.gfx = scene.add.graphics();
    this.container.add(this.gfx);
    this.iconSprites = [];
    this.badgeTexts = [];

    this.titleText = scene.add.text(0, -68, '', {
      fontFamily: 'Trebuchet MS, sans-serif',
      fontSize: '12px',
      fontStyle: 'bold',
      color: '#fff2c2',
      stroke: '#241614',
      strokeThickness: 4,
      align: 'center',
    }).setOrigin(0.5);

    this.subText = scene.add.text(0, 58, '', {
      fontFamily: 'Trebuchet MS, sans-serif',
      fontSize: '10px',
      fontStyle: 'bold',
      color: '#f5e4bc',
      stroke: '#241614',
      strokeThickness: 3,
      align: 'center',
    }).setOrigin(0.5);

    this.container.add([this.titleText, this.subText]);
  }

  buildEntries(state) {
    const out = [
      {
        id: 'honey_candy',
        kind: 'item',
        tex: 'icon_candy',
        badge: `${state.items.honey_candy || 0}`,
        name: `Honey Candy ×${state.items.honey_candy || 0}`,
        desc: ITEMS.honey_candy.desc,
      },
      {
        id: 'dew_tonic',
        kind: 'item',
        tex: 'icon_tonic',
        badge: `${state.items.dew_tonic || 0}`,
        name: `Dew Tonic ×${state.items.dew_tonic || 0}`,
        desc: ITEMS.dew_tonic.desc,
      },
      {
        id: state.swordId,
        kind: 'weapon',
        tex: 'icon_sword',
        badge: state.activeWeapon === state.swordId ? 'EQ' : '',
        name: WEAPONS[state.swordId].name,
        desc: WEAPONS[state.swordId].desc,
      },
    ];
    if (state.hasWhip) {
      out.push({
        id: 'thorn_whip',
        kind: 'weapon',
        tex: 'icon_whip',
        badge: state.activeWeapon === 'thorn_whip' ? 'EQ' : '',
        name: WEAPONS.thorn_whip.name,
        desc: WEAPONS.thorn_whip.desc,
      });
    }
    return out;
  }

  toggle(state, heroX, heroY, onUseItem, onEquipWeapon) {
    if (this.open) {
      this.close();
      return false;
    }
    this._onUseItem = onUseItem;
    this._onEquipWeapon = onEquipWeapon;
    this._stateRef = state;
    this.entries = this.buildEntries(state);
    this.selected = 0;
    this.anim = 0;
    this.angleOffset = 0;
    this.targetAngleOffset = 0;
    this.open = true;
    this.container.setPosition(Math.round(heroX), Math.round(heroY - 22));
    this.container.setVisible(true);
    this._rebuildIcons();
    this.scene.soundEngine.playSfx('ring');
    return true;
  }

  close() {
    this.open = false;
    this.container.setVisible(false);
  }

  _activate(index) {
    const cur = this.entries[index];
    const state = this._stateRef;
    if (!cur || !state) return;
    if (cur.kind === 'item') {
      const res = useConsumable(state, cur.id);
      if (res.ok) {
        if (this._onUseItem) this._onUseItem(cur.id, res);
        this.close();
      } else {
        this.scene.hud.toast(res.reason, 1200);
      }
    } else if (cur.kind === 'weapon') {
      state.activeWeapon = cur.id;
      if (this._onEquipWeapon) this._onEquipWeapon(cur.id);
      this.close();
    }
  }

  _rebuildIcons() {
    for (const s of this.iconSprites) s.destroy();
    for (const b of this.badgeTexts) b.destroy();
    this.iconSprites = [];
    this.badgeTexts = [];
    for (let i = 0; i < this.entries.length; i++) {
      const entry = this.entries[i];
      const spr = this.scene.add.image(0, 0, entry.tex).setScale(1.1);
      spr.setInteractive({ useHandCursor: true });
      spr.on('pointerdown', () => {
        if (this.selected === i) {
          this._activate(i);
        } else {
          const n = this.entries.length;
          this.selected = i;
          this.targetAngleOffset = -(i * Math.PI * 2) / n;
          this.scene.soundEngine.playSfx('ring');
        }
      });
      const badge = this.scene.add.text(0, 0, entry.badge, {
        fontFamily: 'Trebuchet MS, sans-serif',
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#fff6d2',
        stroke: '#241614',
        strokeThickness: 3,
      }).setOrigin(0.5);
      this.container.add([spr, badge]);
      this.iconSprites.push(spr);
      this.badgeTexts.push(badge);
    }
  }

  step(dt, input, state, onUseItem, onEquipWeapon) {
    if (!this.open) return;
    this._onUseItem = onUseItem;
    this._onEquipWeapon = onEquipWeapon;
    this._stateRef = state;
    this.anim = Math.min(1, this.anim + dt * 7.5);
    const n = this.entries.length;

    if (this.navCooldown > 0) this.navCooldown -= dt;
    if (this.navCooldown <= 0) {
      if (input.move.x > 0.45) {
        this.selected = (this.selected + 1) % n;
        this.targetAngleOffset -= (Math.PI * 2) / n;
        this.navCooldown = 0.20;
        this.scene.soundEngine.playSfx('ring');
      } else if (input.move.x < -0.45) {
        this.selected = (this.selected - 1 + n) % n;
        this.targetAngleOffset += (Math.PI * 2) / n;
        this.navCooldown = 0.20;
        this.scene.soundEngine.playSfx('ring');
      }
    }

    this.angleOffset += (this.targetAngleOffset - this.angleOffset) * Math.min(1, dt * 16);

    if (input.ringPressed || input.dodgePressed || input.cancelPressed) {
      this.close();
      return;
    }

    if (input.attackPressed || input.interactPressed) {
      this._activate(this.selected);
      return;
    }

    const r = 40 * this.anim;
    this.gfx.clear();
    this.gfx.lineStyle(2, 0xf2c85c, 0.58 * this.anim);
    this.gfx.strokeCircle(0, 0, r);

    for (let i = 0; i < n; i++) {
      const baseAngle = -Math.PI / 2 + (i * Math.PI * 2) / n + this.angleOffset;
      const ix = Math.round(Math.cos(baseAngle) * r);
      const iy = Math.round(Math.sin(baseAngle) * r * 0.78);
      const isSel = i === this.selected;
      const rad = isSel ? 15 : 12;

      this.gfx.fillStyle(0x241614, 0.92);
      this.gfx.fillCircle(ix, iy + 1, rad + 2);
      this.gfx.fillStyle(isSel ? 0xf7e7b4 : 0x5c422c, 1);
      this.gfx.fillCircle(ix, iy, rad);
      if (isSel) {
        this.gfx.lineStyle(2, 0xffdf6b, 1);
        this.gfx.strokeCircle(ix, iy, rad + 2);
      }
      this.iconSprites[i].setPosition(ix, iy).setScale(isSel ? 1.15 : 0.92);
      this.badgeTexts[i].setPosition(ix + 10, iy + 9);
    }

    const cur = this.entries[this.selected];
    const isTouch = this.scene.inputCtrl && this.scene.inputCtrl.touchActive;
    const hint = isTouch ? '[Tap/ATK: Use · ROLL: Close]' : '[Space: Use · K/Tab: Close]';
    this.titleText.setText(cur.name);
    this.subText.setText(`${cur.desc}  ${hint}`);
    // Clamp subText horizontally inside visible camera bounds so it never clips at screen edges!
    const cam = this.scene.cameras.main;
    const halfW = Math.ceil(this.subText.width / 2) + 12;
    const worldX = this.container.x;
    const clampedX = Math.max(cam.scrollX + halfW, Math.min(cam.scrollX + cam.width - halfW, worldX));
    this.subText.setX(Math.round(clampedX - worldX));
  }
}
