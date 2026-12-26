// Bellvale and the eastern sanctuary
// 1) village — living Bellvale Village (4 reactive NPCs, Shop, Inn, Lost Bell Belfry, cat & songbirds)
// 2) meadow  — Sunlit Meadow (4 Slimes, cuttable bushes, Pip's secret chest 25G, Thorn Whip chest!)
// 3) brook   — Mossy Bell Brook (3 Shell Beetles, 2 Slimes, Whip Bell-Pillar bridge switch, cliff chest 35G+Tonic, Clara's Lost Bell!)

import { buildTrail } from './trail.js';
export const ZONES = {
  village: {
    id: 'village',
    name: 'Bellvale Village',
    mapKey: 'map_village',
    musicKey: 'village',
    musicUrl: './assets/audio/village.wav',
    width: 1024,
    height: 640,
    solids: [
      { x: 0, y: 0, w: 1024, h: 64 },
      { x: 0, y: 590, w: 1024, h: 50 },
      { x: 0, y: 0, w: 48, h: 640 },
      // East wall leaves wide open road exit (y=280..410) -> Sunlit Meadow
      { x: 980, y: 0, w: 44, h: 276 },
      { x: 980, y: 414, w: 44, h: 226 },
    ],
    props: [
      { key: 'cottage_shop',  x: 248, y: 215, solid: { rx: 68, ry: 34, oy: -20 } },
      { key: 'cottage_elder', x: 512, y: 175, solid: { rx: 68, ry: 34, oy: -20 } },
      { key: 'cottage_inn',   x: 758, y: 210, solid: { rx: 68, ry: 34, oy: -20 } },
      { key: 'belfry',        x: 512, y: 342, solid: { rx: 36, ry: 18, oy: -12 } },
      { key: 'signpost',      x: 878, y: 300, solid: { rx: 10, ry: 8,  oy: -4 }, signText: 'EAST → Sunlit Meadow · Beyond lies Mossy Bell Brook.' },
      { key: 'tree_lush',     x: 112, y: 162, solid: { rx: 24, ry: 12, oy: -6 } },
      { key: 'tree_lush',     x: 912, y: 158, solid: { rx: 24, ry: 12, oy: -6 } },
      { key: 'tree_lush',     x: 138, y: 512, solid: { rx: 24, ry: 12, oy: -6 } },
      { key: 'tree_lush',     x: 882, y: 522, solid: { rx: 24, ry: 12, oy: -6 } },
      { key: 'boulder',       x: 356, y: 486, solid: { rx: 14, ry: 9,  oy: -5 } },
    ],
    bushes: [
      { x: 178, y: 374 }, { x: 212, y: 392 }, { x: 842, y: 456 },
    ],
    chests: [],
    enemies: [],
    npcs: [
      { id: 'elder',     name: 'Elder Maren',     sprite: 'npc_elder',     x: 472, y: 246, patrol: [{ x: 472, y: 246 }, { x: 548, y: 246 }] },
      { id: 'smith',     name: 'Bram the Smith',  sprite: 'npc_smith',     x: 248, y: 266, role: 'shop' },
      { id: 'innkeeper', name: 'Clara (Inn)',     sprite: 'npc_innkeeper', x: 758, y: 262, role: 'inn' },
      { id: 'kid',       name: 'Pip',             sprite: 'npc_kid',       x: 468, y: 452, patrol: [{ x: 428, y: 440 }, { x: 586, y: 432 }] },
    ],
    critters: [
      { kind: 'cat',  x: 682, y: 282, name: 'Marmalade' },
      { kind: 'bird', x: 396, y: 358 },
      { kind: 'bird', x: 632, y: 376 },
      { kind: 'bird', x: 318, y: 452 },
    ],
    portals: [
      { x: 970, y: 278, w: 54, h: 136, toZone: 'meadow', toX: 82, toY: 345 },
    ],
  },

  meadow: {
    id: 'meadow',
    name: 'Sunlit Meadow',
    mapKey: 'map_meadow',
    musicKey: 'meadow',
    musicUrl: './assets/audio/meadow.wav',
    width: 1024,
    height: 640,
    solids: [
      { x: 0, y: 0, w: 1024, h: 56 },
      { x: 0, y: 594, w: 1024, h: 46 },
      // West opening -> Village (y=280..410)
      { x: 0, y: 0, w: 40, h: 276 },
      { x: 0, y: 414, w: 40, h: 226 },
      // East opening -> Mossy Bell Brook (y=260..390)
      { x: 984, y: 0, w: 40, h: 256 },
      { x: 984, y: 394, w: 40, h: 246 },
    ],
    props: [
      { key: 'fallen_bell', x: 472, y: 146, solid: { rx: 38, ry: 20, oy: -12 } },
      { key: 'tree_lush',   x: 184, y: 148, solid: { rx: 24, ry: 12, oy: -6 } },
      { key: 'tree_lush',   x: 782, y: 158, solid: { rx: 24, ry: 12, oy: -6 } },
      { key: 'tree_lush',   x: 246, y: 528, solid: { rx: 24, ry: 12, oy: -6 } },
      { key: 'tree_lush',   x: 388, y: 548, solid: { rx: 28, ry: 22, oy: -8 } },
      { key: 'boulder',     x: 392, y: 584, solid: { rx: 28, ry: 22, oy: -6 } },
      { key: 'boulder',     x: 416, y: 492, solid: { rx: 22, ry: 18, oy: -6 } },
      { key: 'boulder',     x: 458, y: 472, solid: { rx: 24, ry: 16, oy: -6 } },
      { key: 'boulder',     x: 506, y: 472, solid: { rx: 24, ry: 16, oy: -6 } },
      { key: 'tree_lush',   x: 842, y: 518, solid: { rx: 24, ry: 12, oy: -6 } },
      { key: 'boulder',     x: 688, y: 258, solid: { rx: 14, ry: 9,  oy: -5 } },
      { key: 'boulder',     x: 342, y: 454, solid: { rx: 14, ry: 9,  oy: -5 } },
      { key: 'signpost',    x: 142, y: 294, solid: { rx: 10, ry: 8,  oy: -4 }, signText: 'WEST ← Bellvale · NORTH → Bell Clearing · EAST → Mossy Bell Brook.' },
    ],
    bushes: [
      // Road bushes
      { x: 246, y: 392 }, { x: 286, y: 408 }, { x: 642, y: 312 }, { x: 742, y: 416 },
      // Pip's secret clover thicket — unbroken wall sealing the south 25G chest alcove!
      { x: 542, y: 504 }, { x: 542, y: 536 }, { x: 542, y: 568 }, { x: 576, y: 522 },
    ],
    chests: [
      {
        id: 'meadow_whip',
        x: 584,
        y: 176,
        reward: { type: 'whip' },
        label: 'Found the Thorn Whip! Press Q / SWAP to switch — flips armored beetles and rings bell switches!',
      },
      {
        id: 'meadow_secret_gold',
        x: 458,
        y: 540,
        reward: { type: 'gold', amount: 25 },
        label: 'Pip was right! Found 25 Gold tucked behind the clover thicket!',
      },
    ],
    enemies: [
      { kind: 'slime', x: 312, y: 320 },
      { kind: 'slime', x: 512, y: 266 },
      { kind: 'slime', x: 674, y: 378 },
      { kind: 'slime', x: 838, y: 318 },
    ],
    npcs: [],
    critters: [
      { kind: 'bird', x: 406, y: 214 },
      { kind: 'bird', x: 760, y: 466 },
    ],
    portals: [
      { x: 0,   y: 278, w: 46, h: 136, toZone: 'village', toX: 936, toY: 345 },
      { x: 974, y: 258, w: 50, h: 136, toZone: 'brook',   toX: 84,  toY: 325 },
    ],
  },

  brook: {
    id: 'brook',
    name: 'Mossy Bell Brook',
    mapKey: 'map_brook',
    musicKey: 'brook',
    musicUrl: './assets/audio/brook.wav',
    width: 1024,
    height: 640,
    solids: [
      { x: 0, y: 0, w: 1024, h: 56 },
      { x: 0, y: 594, w: 1024, h: 46 },
      // West opening -> Sunlit Meadow
      { x: 0, y: 0, w: 40, h: 256 },
      { x: 0, y: 394, w: 40, h: 246 },
      { x: 984, y: 0, w: 40, h: 640 },
      // Brook water north & south of drawbridge
      { x: 450, y: 0,   w: 94, h: 294 },
      { x: 450, y: 368, w: 94, h: 272 },
      // Bridge water blocker (removed permanently once bridgeLowered = true!)
      { x: 450, y: 294, w: 94, h: 74, bridgeBlocker: true },
    ],
    props: [
      { key: 'fallen_bell',    x: 214, y: 176, solid: { rx: 38, ry: 20, oy: -12 } },
      { key: 'bell_pillar',    x: 566, y: 280, solid: { rx: 16, ry: 10, oy: -6 }, isBridgeSwitch: true },
      { key: 'sanctuary_gate', x: 896, y: 158, solid: { rx: 52, ry: 22, oy: -8 }, isSanctuaryGate: true, label: 'Enter the ruins', dest: ['ruins', 104, 330] },
      { key: 'tree_lush',      x: 138, y: 518, solid: { rx: 24, ry: 12, oy: -6 } },
      { key: 'tree_lush',      x: 912, y: 516, solid: { rx: 24, ry: 12, oy: -6 } },
      { key: 'boulder',        x: 342, y: 234, solid: { rx: 14, ry: 9,  oy: -5 } },
      { key: 'boulder',        x: 686, y: 412, solid: { rx: 14, ry: 9,  oy: -5 } },
      { key: 'signpost',       x: 378, y: 280, solid: { rx: 10, ry: 8,  oy: -4 }, signText: 'The bridge is raised! Ring the bronze bell across the brook with a Whip.' },
    ],
    bridge: { x: 496, y: 332 },
    lostBell: { x: 834, y: 456 },
    bushes: [
      { x: 292, y: 432 }, { x: 644, y: 236 }, { x: 810, y: 446 }, { x: 856, y: 472 },
    ],
    chests: [
      {
        id: 'brook_cliff_chest',
        x: 626,
        y: 526,
        reward: { type: 'bundle', gold: 35, item: 'dew_tonic' },
        label: 'Found 35 Gold and a Dew Tonic across the brook!',
      },
    ],
    enemies: [
      { kind: 'beetle', x: 266, y: 346 },
      { kind: 'slime',  x: 332, y: 512 },
      { kind: 'beetle', x: 696, y: 318 },
      { kind: 'beetle', x: 766, y: 486 },
      { kind: 'slime',  x: 822, y: 256 },
    ],
    npcs: [],
    critters: [
      { kind: 'frog', x: 422, y: 442 },
      { kind: 'frog', x: 566, y: 478 },
      { kind: 'bird', x: 654, y: 184 },
    ],
    portals: [
      { x: 0, y: 258, w: 46, h: 136, toZone: 'meadow', toX: 938, toY: 325 },
    ],
  },
};

const gate = (x, y, label, ...dest) => ({
  key: 'sanctuary_gate', x, y, label, dest, isSanctuaryGate: true,
  solid: { rx: 46, ry: 16, oy: -8 },
});
const walls = (left, top, right, bottom) => [
  { x: 0, y: 0, w: 1024, h: top }, { x: 0, y: bottom, w: 1024, h: 640-bottom },
  { x: 0, y: 0, w: left, h: 640 }, { x: right, y: 0, w: 1024-right, h: 640 },
];
ZONES.village.props.push({ ...gate(132, 320, 'Echo path to ruins', 'ruins', 478, 208), shortcut: true });
ZONES.ruins = {
  id: 'ruins', name: 'Ruin Approaches', mapKey: 'map_ruins', width: 1024, height: 640,
  musicKey: 'brook', musicUrl: './assets/audio/brook.wav',
  solids: walls(48, 96, 976, 562),
  props: [
    gate(104, 264, 'Back to the brook', 'brook', 896, 226),
    gate(478, 142, 'Echo path to Bellvale', 'village', 124, 399),
    gate(898, 288, 'Mossbell Sanctuary', 'sanctum', 512, 419),
    { key: 'signpost', x: 210, y: 294, signText: 'Hold a sword swing, then release to stun a charging boar. The north arch leads home. The Guardian sleeps east.' },
    { key: 'fallen_bell', x: 492, y: 408, solid: {rx:38, ry:20, oy:-12} },
    { key: 'tree_lush', x: 734, y: 210, solid: {rx:24, ry:12, oy:-6} },
  ],
  bushes: [{x:676,y:480},{x:704,y:466},{x:733,y:466},{x:762,y:480}],
  chests: [{id:'ruin_cache',x:718,y:520,reward:{type:'bundle',gold:20,item:'honey_candy'},label:'A bell keeper left 20 Gold and a Honey Candy wrapped in waxed cloth.'}],
  enemies: [{kind:'bruiser',x:388,y:324},{kind:'bruiser',x:728,y:342}],
  critters: [], npcs: [], portals: [],
};
ZONES.sanctum = {
  id:'sanctum', name:'Mossbell Sanctuary', mapKey:'map_sanctum', width:1024, height:640,
  musicKey:'meadow', musicUrl:'./assets/audio/meadow.wav',
  solids: walls(294, 214, 730, 442),
  props: [390,634].map(x => ({key:'bell_pillar',x,y:342, pillar:true,solid:{rx:12,ry:8,oy:-4}})),
  enemies:[{kind:'mossbell_boss',x:512,y:272}], bushes:[], chests:[], critters:[], npcs:[], portals:[],
};

buildTrail(ZONES, gate, walls);

export function getNpcDialogue(npcId, state) {
  const f = state.flags;
  if (f.bossDefeated) {
    if (npcId === 'elder') return 'All my life I thought the stone bells were graves. Listen. The little ones are answering from the hills.';
    if (npcId === 'smith') return 'Did you hear my anvil sing? I put my hammer down a full minute ago.';
    if (npcId === 'kid') return 'I rang a spoon against my cup and the mountain rang back! Mum took my spoon.';
    if (npcId === 'innkeeper' && f.returnedLostBell) return 'Grandfather always set a second place when the mountain sang. Tonight it is yours.';
  }
  if (f.shortcut && !f.bossDefeated && npcId === 'elder') return 'Take the west arch back to the ruins. When the Guardian rolls, lead it into both bronze bells. Roll through the echo.';
  if (npcId === 'elder') {
    if (f.returnedLostBell) {
      return 'Hear that warm bronze chime? Bellvale feels alive again! When you are ready, the Sanctuary Gate past Mossy Bell Brook awaits.';
    }
    if (f.bridgeLowered) {
      return 'You lowered the brook bridge with the Thorn Whip! Search the mossy ferns on the far bank — Clara’s lost village bell may still be there.';
    }
    if (state.hasWhip) {
      return 'That Thorn Whip belonged to Bellvale’s old wardens. Crack it at armored beetles to flip them over, and ring the bell pillar across the Brook!';
    }
    return 'Welcome, young traveler! Take the east road into Sunlit Meadow. Clear slimes for coin, and check the mossy bell clearing to the north for a useful tool.';
  }

  if (npcId === 'kid') {
    if (f.returnedLostBell) {
      return 'Whoa, you actually brought back the village bell! Now I can hear it all the way from the meadow!';
    }
    if (!state.openedChests.meadow_secret_gold) {
      return 'Psst! I saw a shiny chest hidden behind the thick clover bushes on the south edge of Sunlit Meadow. Slash right through ’em!';
    }
    if (!state.openedChests.brook_cliff_chest) {
      return 'You found my meadow stash! Bet you noticed the chest across Mossy Bell Brook too — lower the drawbridge and grab it!';
    }
    return 'You found EVERY secret stash! Bram says Bronze Mail makes you look like a real Mana knight!';
  }

  if (npcId === 'smith') {
    if (state.swordId === 'iron_sword' && state.armorId === 'bronze_mail') {
      return 'Look at you — gleaming Bronze Mail and my finest Iron Sword! Need Honey Candy or Dew Tonic before heading east?';
    }
    if (state.swordId === 'iron_sword') {
      return 'That Iron Sword drops meadow slimes in two clean hits! Save 80 Gold and I’ll fit you in sunlit Bronze Mail.';
    }
    return 'Finest forge in Bellvale! Bring 50 Gold from the meadow and I’ll trade that Oakblade for real Iron.';
  }

  if (npcId === 'innkeeper') {
    if (f.returnedLostBell) {
      return 'Thank you again for bringing grandfather’s bell home! Rest here at the Golden Leaf Inn anytime — on the house!';
    }
    if (f.foundLostBell) {
      return 'Wait — is that our grandfather’s bronze bell?! You found it in the ferns! Let me hang it in the belfry right now!';
    }
    return 'Welcome to the Golden Leaf Inn! Rest here anytime to heal and save. Oh — if you cross Mossy Bell Brook, keep an eye out for our lost bronze village bell!';
  }

  return 'Lovely sunny day in Bellvale.';
}
