// Sunlit SNES HUD + Dialogue + Shop + Inn controller (crisp DOM layer above Phaser canvas).
import { WEAPONS, ARMORS, ITEMS, SHOP_STOCK, canBuyShopEntry, buyShopEntry } from '../core/rules.js';

export class HudController {
  constructor(sound) {
    this.sound = sound;
    this.hud = document.getElementById('hud');
    this.lvEl = document.getElementById('hud-lv');
    this.hpTxt = document.getElementById('hud-hp-txt');
    this.hpFill = document.getElementById('hud-hp-fill');
    this.pwrFill = document.getElementById('hud-pwr-fill');
    this.chgFill = document.getElementById('hud-chg-fill');
    this.goldEl = document.getElementById('hud-gold');
    this.weaponEl = document.getElementById('hud-weapon');
    this.armorEl = document.getElementById('hud-armor');
    this.zoneEl = document.getElementById('hud-zone');
    this.swapLbl = document.getElementById('touch-swap-lbl');
    this.toastEl = document.getElementById('toast');
    this.bossBar = document.getElementById('boss-bar');
    this.bossName = document.getElementById('boss-name');
    this.bossFill = document.getElementById('boss-fill');

    this.dlgBox = document.getElementById('dialog-box');
    this.dlgSpeaker = document.getElementById('dialog-speaker');
    this.dlgHint = document.getElementById('dialog-hint');
    this.dlgText = document.getElementById('dialog-text');
    this.dlgActions = document.getElementById('dialog-actions');
    this.dlgOpen = false;
    this.dlgIsSimple = false;
    this.dlgOnClose = null;
    this.toastTimer = null;

    if (this.dlgBox) {
      this.dlgBox.addEventListener('click', (e) => {
        if (this.dlgOpen && this.dlgIsSimple && !e.target.closest('button')) {
          this.closeDialogue();
        }
      });
    }

    const muteBtn = document.getElementById('btn-mute');
    if (muteBtn) {
      muteBtn.onclick = () => {
        this.sound.unlock();
        this.sound.setMuted(!this.sound.muted);
        muteBtn.textContent = this.sound.muted ? 'MUTE' : 'SFX';
      };
    }
  }

  show() {
    if (this.hud) this.hud.hidden = false;
  }

  hide() {
    if (this.hud) this.hud.hidden = true;
  }

  update(state, powerRatio, chargeRatio, zoneName) {
    this.lvEl.textContent = `LV ${state.level}`;
    this.hpTxt.textContent = `${state.hp} / ${state.maxHp}`;
    this.hpFill.style.width = `${Math.max(0, Math.min(100, (state.hp / state.maxHp) * 100))}%`;
    this.pwrFill.style.width = `${Math.max(0, Math.min(100, powerRatio * 100))}%`;
    this.chgFill.style.width = `${Math.max(0, Math.min(100, chargeRatio * 100))}%`;
    this.goldEl.textContent = `${state.gold} G`;
    const w = WEAPONS[state.activeWeapon] || WEAPONS.rustic_sword;
    const a = ARMORS[state.armorId] || ARMORS.moss_tunic;
    this.weaponEl.textContent = w.name;
    this.armorEl.textContent = a.id === 'bronze_mail' ? 'Bronze Mail' : 'Tunic';
    if (this.swapLbl) this.swapLbl.textContent = state.hasWhip ? (w.kind === 'whip' ? 'SWORD' : 'WHIP') : 'SWAP';
    if (zoneName) this.zoneEl.textContent = zoneName;
  }

  setBossBar(visible, name = '', ratio = 1) {
    if (!this.bossBar) return;
    this.bossBar.hidden = !visible;
    if (visible) {
      this.bossName.textContent = name;
      this.bossFill.style.width = `${Math.max(0, Math.min(100, ratio * 100))}%`;
    }
  }

  toast(msg, ms = 2400) {
    if (!this.toastEl) return;
    this.toastEl.textContent = msg;
    this.toastEl.hidden = false;
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => { this.toastEl.hidden = true; }, ms);
  }

  openDialogue(speaker, text, buttons = null, onClose = null) {
    this.dlgOpen = true;
    this.dlgIsSimple = !(buttons && buttons.length > 1);
    this.dlgOnClose = onClose;
    this.dlgSpeaker.textContent = speaker;
    if (this.dlgHint) {
      const isTouch = matchMedia('(pointer: coarse)').matches;
      this.dlgHint.textContent = this.dlgIsSimple ? (isTouch ? 'Tap to continue' : 'Space / Enter') : (isTouch ? 'Choose' : 'Click / Esc');
    }
    this.dlgText.textContent = text;
    this.dlgActions.innerHTML = '';
    const list = buttons && buttons.length ? buttons : [{ label: 'Continue', primary: true, action: () => this.closeDialogue() }];
    for (const b of list) {
      const el = document.createElement('button');
      el.className = 'dlg-btn' + (b.primary ? ' primary' : '');
      el.textContent = b.label;
      if (b.disabled) el.disabled = true;
      el.onclick = () => {
        this.sound.unlock();
        b.action();
      };
      this.dlgActions.appendChild(el);
    }
    this.dlgBox.hidden = false;
    const tl = document.getElementById('touch-layer');
    if (tl) tl.style.visibility = 'hidden';
  }

  openShop(state, onBought, onClose) {
    const render = () => {
      this.dlgOpen = true;
      this.dlgIsSimple = false;
      this.dlgOnClose = onClose;
      this.dlgSpeaker.textContent = `Bram's Forge & Goods (${state.gold} G)`;
      if (this.dlgHint) this.dlgHint.textContent = matchMedia('(pointer: coarse)').matches ? 'Tap item' : 'Click / Esc';
      this.dlgText.textContent = 'Fine iron, warm bronze plates, and sweet honey candy for the road.';
      this.dlgActions.innerHTML = '';

      for (const entry of SHOP_STOCK) {
        const def = entry.type === 'weapon' ? WEAPONS[entry.id] : entry.type === 'armor' ? ARMORS[entry.id] : ITEMS[entry.id];
        const chk = canBuyShopEntry(state, entry);
        const btn = document.createElement('button');
        btn.className = 'dlg-btn' + (chk.ok ? ' primary' : '');
        const extra = entry.type === 'item' ? ` (${state.items[entry.id] || 0}/${def.maxStack})` : '';
        btn.textContent = `${def.name}${extra} — ${entry.price}G [${chk.reason}]`;
        btn.disabled = !chk.ok;
        btn.onclick = () => {
          const res = buyShopEntry(state, entry);
          if (res.ok) {
            this.sound.playSfx('coin');
            if (onBought) onBought(entry, def);
            render();
          }
        };
        this.dlgActions.appendChild(btn);
      }
      const closeBtn = document.createElement('button');
      closeBtn.className = 'dlg-btn';
      closeBtn.textContent = 'Leave Shop';
      closeBtn.onclick = () => this.closeDialogue();
      this.dlgActions.appendChild(closeBtn);
      this.dlgBox.hidden = false;
      const tl = document.getElementById('touch-layer');
      if (tl) tl.style.visibility = 'hidden';
    };
    render();
  }

  closeDialogue() {
    if (!this.dlgOpen) return;
    this.dlgOpen = false;
    this.dlgBox.hidden = true;
    const tl = document.getElementById('touch-layer');
    if (tl) tl.style.visibility = '';
    const cb = this.dlgOnClose;
    this.dlgOnClose = null;
    if (cb) cb();
  }
}
