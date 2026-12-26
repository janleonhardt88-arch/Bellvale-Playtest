// Pure game rules, combat math, economy, and progression (zero Phaser dependency).

export const LEVELS = [
  { level: 1, xp: 0,   maxHp: 24, bonusAtk: 0 },
  { level: 2, xp: 30,  maxHp: 30, bonusAtk: 1 },
  { level: 3, xp: 75,  maxHp: 36, bonusAtk: 2 },
  { level: 4, xp: 140, maxHp: 44, bonusAtk: 3 },
];

export const WEAPONS = {
  rustic_sword: {
    id: 'rustic_sword',
    name: 'Oakblade',
    kind: 'sword',
    atk: 4,
    reach: 46,
    arcDeg: 128,
    price: 0,
    desc: 'Light training blade. Cuts brush cleanly.',
  },
  iron_sword: {
    id: 'iron_sword',
    name: 'Iron Sword',
    kind: 'sword',
    atk: 6,
    reach: 50,
    arcDeg: 132,
    price: 50,
    desc: 'Forged in Bellvale. Drops meadow slimes in two strikes.',
  },
  thorn_whip: {
    id: 'thorn_whip',
    name: 'Thorn Whip',
    kind: 'whip',
    atk: 4,
    reach: 74,
    arcDeg: 44,
    price: 0, // Story / chest find, never behind a shop gold wall
    desc: 'Flips armored beetles and rings distant bell switches.',
  },
};

export const ARMORS = {
  moss_tunic: {
    id: 'moss_tunic',
    name: 'Traveler Tunic',
    def: 0,
    price: 0,
    palette: 'tunic',
    desc: 'Simple leather tabard over warm linen.',
  },
  bronze_mail: {
    id: 'bronze_mail',
    name: 'Bronze Mail',
    def: 3,
    price: 80,
    palette: 'bronze',
    desc: 'Sunlit bronze plates. Cuts heavy hits cleanly.',
  },
};

export const ITEMS = {
  honey_candy: {
    id: 'honey_candy',
    name: 'Honey Candy',
    price: 15,
    maxStack: 6,
    heal: 16,
    desc: 'Warm wildflower candy. Restores 16 HP.',
  },
  dew_tonic: {
    id: 'dew_tonic',
    name: 'Dew Tonic',
    price: 20,
    maxStack: 4,
    boostSec: 12,
    desc: 'Fills Power to 100% and speeds charge for 12s.',
  },
};

export const SHOP_STOCK = [
  { type: 'weapon', id: 'iron_sword',  price: WEAPONS.iron_sword.price },
  { type: 'armor',  id: 'bronze_mail', price: ARMORS.bronze_mail.price },
  { type: 'item',   id: 'honey_candy', price: ITEMS.honey_candy.price },
  { type: 'item',   id: 'dew_tonic',   price: ITEMS.dew_tonic.price },
];

export const ENEMY_DEFS = {
  slime: {
    id: 'slime',
    name: 'Meadow Slime',
    maxHp: 12,
    atk: 4,
    gold: 8,
    xp: 7,
    speed: 44,
    armored: false,
    heavy: false,
  },
  fang: {
    id:'fang',name:'Bonehound',maxHp:20,atk:6,gold:13,xp:13,speed:70,
    armored:false,heavy:false,
  },
  beetle: {
    id: 'beetle',
    name: 'Shell Beetle',
    maxHp: 18,
    atk: 6,
    gold: 14,
    xp: 12,
    speed: 52,
    armored: true,
    flipDuration: 4.5,
    heavy: false,
  },
  bruiser: {
    id: 'bruiser',
    name: 'Bramble Boar',
    maxHp: 32,
    atk: 9,
    gold: 24,
    xp: 20,
    speed: 60,
    armored: false,
    heavy: true,
  },
  mossbell_boss: {
    id: 'mossbell_boss',
    name: 'Mossbell Guardian',
    maxHp: 96,
    atk: 11,
    gold: 100,
    xp: 55,
    speed: 68,
    armored: true,
    boss: true,
  },
};

export function levelForXp(xp) {
  let cur = LEVELS[0];
  for (const row of LEVELS) {
    if (xp >= row.xp) cur = row;
  }
  return cur;
}

export function nextLevelInfo(xp) {
  for (const row of LEVELS) {
    if (xp < row.xp) return row;
  }
  return null;
}

export function createInitialPlayerState() {
  return {
    level: 1,
    xp: 0,
    hp: LEVELS[0].maxHp,
    maxHp: LEVELS[0].maxHp,
    gold: 10,
    swordId: 'rustic_sword',
    hasWhip: false,
    activeWeapon: 'rustic_sword',
    armorId: 'moss_tunic',
    items: {
      honey_candy: 2,
      dew_tonic: 0,
    },
    flags: {
      talkedElder: false,
      gotWhip: false,
      bridgeLowered: false,
      foundLostBell: false,
      returnedLostBell: false,
      bossDefeated: false,
      shortcut: false,
    },
    openedChests: {},
    zone: 'village',
    spawnX: 512,
    spawnY: 398,
  };
}

export function getHeroStats(state) {
  const lv = levelForXp(state.xp);
  const weapon = WEAPONS[state.activeWeapon] || WEAPONS.rustic_sword;
  const armor = ARMORS[state.armorId] || ARMORS.moss_tunic;
  return {
    level: lv.level,
    maxHp: lv.maxHp,
    atk: weapon.atk + lv.bonusAtk,
    def: armor.def,
    weapon,
    armor,
  };
}

/**
 * Secret of Mana power-meter & tool resolution:
 * - Sword: normal slash cuts bushes & hits exposed enemies; bounces off upright Shell Beetles & Boss Phase 1 shell.
 * - Whip: flips upright Shell Beetles (exposing belly), hits distant bell switches, deals light damage.
 * - Charge Strike: 2.2x damage on exposed targets & staggers heavy Bruisers; still bounces off Boss Phase 1 shell (pillar required).
 */
export function resolvePlayerHit({ state, weaponId, powerRatio, isCharged, target, combo=0, counter=false }) {
  const lv = levelForXp(state.xp);
  const weapon = WEAPONS[weaponId] || WEAPONS.rustic_sword;
  const baseAtk = weapon.atk + lv.bonusAtk;

  // Power meter scaling (Secret of Mana feel: 100% power hits full, spamming hits weakly)
  let powerMult = 1.0;
  if (isCharged) {
    powerMult = 2.2;
  } else if (powerRatio >= 0.88) {
    powerMult = 1.0;
  } else {
    powerMult = 0.3 + 0.45 * Math.max(0, Math.min(1, powerRatio / 0.88));
  }

  // Boss Phase 1 armored shell: ONLY bronze bell pillars can break the shell
  if (target.kind === 'mossbell_boss' && target.phase === 1 && !target.shellCracked) {
    return {
      damage: 0,
      bounced: true,
      flipped: false,
      staggered: false,
      reason: 'boss_shell',
    };
  }

  // Only the whip flips the shell. A precisely timed riposte can hit the exposed legs.
  if (target.kind === 'beetle' && !target.flipped) {
    if (weapon.kind === 'whip') {
      return {
        damage: Math.max(1, Math.round(baseAtk * 0.5)),
        bounced: false,
        flipped: true,
        staggered: true,
        reason: 'whip_flip',
      };
    }
    if (!counter) return {
      damage: 0, bounced: true, flipped: false, staggered: false, reason: 'beetle_shell',
    };
  }

  // Flipped beetle takes 2x bonus damage from sword/charge
  let vulnMult = 1.0;
  if (target.kind === 'beetle' && target.flipped) {
    vulnMult = weapon.kind === 'sword' ? 1.8 : 1.0;
  }
  if (target.kind === 'mossbell_boss' && target.shellCracked) {
    vulnMult = 1.35;
  }

  // Heavy bruiser takes half damage unless staggered or hit by Charge Strike
  let staggered = false;
  if (target.kind === 'bruiser') {
    if (isCharged) {
      staggered = true;
    } else if (!target.staggered) {
      vulnMult *= 0.6;
    }
  } else if (isCharged) {
    staggered = true;
  }

  // Chaining trades recovery for a stronger third cut. Shell checks above still apply.
  if (counter) powerMult = state.flags?.toolsReturned ? 1.8 : 1.4;
  else if (!isCharged && weapon.kind==='sword' && combo===2) powerMult=1;
  else if (!isCharged && weapon.kind==='sword' && combo===3) powerMult=1.25;
  const raw = baseAtk * powerMult * vulnMult;
  const damage = Math.max(1, Math.round(raw));

  return {
    damage,
    bounced: false,
    flipped: false,
    staggered,
    reason: isCharged ? 'charge' : 'hit',
  };
}

export function resolveEnemyHitPlayer(state, enemyAtk) {
  const { def } = getHeroStats(state);
  return Math.max(1, enemyAtk - def);
}

export function awardVictoryRewards(state, enemyKind) {
  const def = ENEMY_DEFS[enemyKind];
  if (!def) return { gold: 0, xp: 0, leveledUp: false };
  const oldLevel = state.level;
  state.gold += def.gold;
  state.xp += def.xp;
  const lv = levelForXp(state.xp);
  let leveledUp = false;
  if (lv.level > oldLevel) {
    state.level = lv.level;
    state.maxHp = lv.maxHp;
    state.hp = lv.maxHp; // Full heal on level-up (classic Mana joy!)
    leveledUp = true;
  }
  return { gold: def.gold, xp: def.xp, leveledUp, newLevel: state.level };
}

export function canBuyShopEntry(state, entry) {
  if (entry.type === 'weapon') {
    if (state.swordId === entry.id) return { ok: false, reason: 'Owned' };
    if (state.gold < entry.price) return { ok: false, reason: `Need ${entry.price - state.gold}g` };
    return { ok: true, reason: 'Buy' };
  }
  if (entry.type === 'armor') {
    if (state.armorId === entry.id) return { ok: false, reason: 'Equipped' };
    if (state.gold < entry.price) return { ok: false, reason: `Need ${entry.price - state.gold}g` };
    return { ok: true, reason: 'Buy' };
  }
  if (entry.type === 'item') {
    const def = ITEMS[entry.id];
    const cur = state.items[entry.id] || 0;
    if (cur >= def.maxStack) return { ok: false, reason: 'Full' };
    if (state.gold < entry.price) return { ok: false, reason: `Need ${entry.price - state.gold}g` };
    return { ok: true, reason: 'Buy' };
  }
  return { ok: false, reason: 'Unavailable' };
}

export function buyShopEntry(state, entry) {
  const check = canBuyShopEntry(state, entry);
  if (!check.ok) return check;
  state.gold -= entry.price;
  if (entry.type === 'weapon') {
    state.swordId = entry.id;
    if (state.activeWeapon === 'rustic_sword') state.activeWeapon = entry.id;
  } else if (entry.type === 'armor') {
    state.armorId = entry.id;
  } else if (entry.type === 'item') {
    state.items[entry.id] = (state.items[entry.id] || 0) + 1;
  }
  return { ok: true, reason: 'Bought' };
}

export function useConsumable(state, itemId) {
  const def = ITEMS[itemId];
  if (!def) return { ok: false, reason: 'Unknown' };
  const cur = state.items[itemId] || 0;
  if (cur <= 0) return { ok: false, reason: 'None left' };
  if (itemId === 'honey_candy') {
    if (state.hp >= state.maxHp) return { ok: false, reason: 'HP full' };
    state.items[itemId] = cur - 1;
    const before = state.hp;
    state.hp = Math.min(state.maxHp, state.hp + def.heal);
    return { ok: true, healed: state.hp - before };
  }
  if (itemId === 'dew_tonic') {
    state.items[itemId] = cur - 1;
    return { ok: true, boostSec: def.boostSec };
  }
  return { ok: false, reason: 'Cannot use' };
}
