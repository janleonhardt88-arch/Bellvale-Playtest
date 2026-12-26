// Bellvale diff-aware Service Worker (v dbbc30f59f)
const CACHE_PREFIX = 'bv:' + self.registration.scope + ':';
const CACHE_NAME = CACHE_PREFIX + 'dbbc30f59f';
const ASSET_MANIFEST = {
  "./assets/audio/brook.wav": "215c2f95",
  "./assets/audio/meadow.wav": "9a6cb595",
  "./assets/audio/village.wav": "8bde9a2e",
  "./assets/maps/map_amber.jpg": "21ebd363",
  "./assets/maps/map_ash.jpg": "1de6fa5a",
  "./assets/maps/map_birch.jpg": "14bd8c8a",
  "./assets/maps/map_brook.png": "eeddd7d8",
  "./assets/maps/map_coast.jpg": "daa2a996",
  "./assets/maps/map_grave.jpg": "0e8ada49",
  "./assets/maps/map_hollow.jpg": "a9ca9ba4",
  "./assets/maps/map_meadow.png": "ae2e3ff8",
  "./assets/maps/map_pass.jpg": "ab559dd5",
  "./assets/maps/map_quarry.jpg": "c71d19fd",
  "./assets/maps/map_ruins.jpg": "068f0b9b",
  "./assets/maps/map_sanctum.jpg": "02badbf1",
  "./assets/maps/map_village.png": "1701a224",
  "./assets/maps/meadow_gate1.png": "e8e1dddc",
  "./assets/sprites/beetle.json": "7d35b941",
  "./assets/sprites/beetle.png": "fc42caee",
  "./assets/sprites/bruiser.png": "69ff0106",
  "./assets/sprites/critter_bird.png": "398fd8b5",
  "./assets/sprites/critter_cat.png": "77588782",
  "./assets/sprites/critter_frog.png": "d7289a94",
  "./assets/sprites/cut_bronze.png": "6920f847",
  "./assets/sprites/cut_tunic.png": "d22ac86c",
  "./assets/sprites/fang.png": "4c68db87",
  "./assets/sprites/guard_bronze.png": "c3f18193",
  "./assets/sprites/guard_tunic.png": "bd46c75f",
  "./assets/sprites/heavy_bronze.png": "141657dc",
  "./assets/sprites/heavy_tunic.png": "0902391d",
  "./assets/sprites/hero.json": "e4ee4e5a",
  "./assets/sprites/hero_bronze.png": "7ed742ae",
  "./assets/sprites/hero_tunic.png": "352db100",
  "./assets/sprites/icon_candy.png": "87172dc5",
  "./assets/sprites/icon_sword.png": "3e868f3f",
  "./assets/sprites/icon_tonic.png": "88d3f846",
  "./assets/sprites/icon_whip.png": "5ce5b188",
  "./assets/sprites/lash_bronze.png": "408ce915",
  "./assets/sprites/lash_tunic.png": "c9360650",
  "./assets/sprites/mossbell_boss.png": "4c240279",
  "./assets/sprites/npc_elder.png": "3c15004a",
  "./assets/sprites/npc_innkeeper.png": "dceb31e6",
  "./assets/sprites/npc_kid.png": "26bfccac",
  "./assets/sprites/npc_smith.png": "bcc8de45",
  "./assets/sprites/prop_belfry_bell.png": "a1064e04",
  "./assets/sprites/prop_belfry_empty.png": "a9aef37a",
  "./assets/sprites/prop_bell_pillar.png": "0920e0fa",
  "./assets/sprites/prop_boulder.png": "eb1c2ac9",
  "./assets/sprites/prop_bridge_closed.png": "cd872c91",
  "./assets/sprites/prop_bridge_open.png": "4306f31d",
  "./assets/sprites/prop_bush_cut.png": "08d0e95e",
  "./assets/sprites/prop_bush_full.png": "760bb33c",
  "./assets/sprites/prop_chest_closed.png": "49686cb5",
  "./assets/sprites/prop_chest_open.png": "5a83701a",
  "./assets/sprites/prop_cottage_elder.png": "ff9805e2",
  "./assets/sprites/prop_cottage_inn.png": "0064b6df",
  "./assets/sprites/prop_cottage_shop.png": "b08874f9",
  "./assets/sprites/prop_fallen_bell.png": "4f7489b3",
  "./assets/sprites/prop_helm.png": "0f19374b",
  "./assets/sprites/prop_lost_bell.png": "9a7bcf14",
  "./assets/sprites/prop_quest.png": "eec9360a",
  "./assets/sprites/prop_sanctuary_gate.png": "cafb6c36",
  "./assets/sprites/prop_signpost.png": "94c166b5",
  "./assets/sprites/prop_skull.png": "e510c70e",
  "./assets/sprites/prop_tree_lush.png": "66aaa66a",
  "./assets/sprites/prop_turnin.png": "65f539ba",
  "./assets/sprites/road_earth.png": "05d3c204",
  "./assets/sprites/road_sand.png": "5498c1da",
  "./assets/sprites/road_snow.png": "b5584610",
  "./assets/sprites/road_stone.png": "91bf9fdb",
  "./assets/sprites/roll_bronze.png": "e2bff772",
  "./assets/sprites/roll_tunic.png": "cd4867a1",
  "./assets/sprites/run_bronze.png": "1f64e649",
  "./assets/sprites/run_tunic.png": "2fdfc829",
  "./assets/sprites/slime.png": "4d9c91c7",
  "./assets/sprites/stride_bronze.png": "5f14bffa",
  "./assets/sprites/stride_tunic.png": "c51b7e3f",
  "./assets/sprites/thrust_bronze.png": "94ae96da",
  "./assets/sprites/thrust_tunic.png": "334805c0",
  "./index.html": "9e0f6767",
  "./manifest.webmanifest": "5c2b2db1",
  "./src/core/rng.js": "b66b0f7b",
  "./src/core/roads.js": "b0f30962",
  "./src/core/rules.js": "d2e5ce8c",
  "./src/core/save.js": "835da9d3",
  "./src/core/trail.js": "8a225c63",
  "./src/core/worldData.js": "22c0d38a",
  "./src/engine/audio.js": "3edf3893",
  "./src/engine/hud.js": "0209c206",
  "./src/engine/input.js": "eb5dffcd",
  "./src/engine/ringMenu.js": "51f0d36c",
  "./src/engine/scale.js": "a5034f4c",
  "./src/main.js": "f0ceb041",
  "./src/scenes/BootScene.js": "59d18cb3",
  "./src/scenes/encounter.js": "8169f262",
  "./src/scenes/GameScene.js": "bfb89852",
  "./src/scenes/landscape.js": "c46e3b6d",
  "./src/scenes/sanctuary.js": "225833bf",
  "./src/scenes/TitleScene.js": "6eaa24ab",
  "./styles.css": "57047c17",
  "./vendor/phaser.min.js": "e92ddef1",
  "./vendor/PHASER_LICENSE.txt": "080f3d55"
};

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const newCache = await caches.open(CACHE_NAME);
    const oldKeys = (await caches.keys()).filter((k) => k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME);
    const oldCache = oldKeys.length ? await caches.open(oldKeys[oldKeys.length - 1]) : null;
    for (const [url, hash] of Object.entries(ASSET_MANIFEST)) {
      const tagged = url + '?h=' + hash;
      let hit = oldCache && url !== './index.html' ? await oldCache.match(tagged) : null;
      if (hit) {
        await newCache.put(url, hit.clone());
        await newCache.put(tagged, hit);
      } else {
        const resp = await fetch(new Request(url, { cache: 'reload' }));
        if (resp.ok) {
          await newCache.put(url, resp.clone());
          await newCache.put(tagged, resp);
        }
      }
    }
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', (e) => {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith((async () => {
    const url = new URL(event.request.url);
    const key = url.pathname.endsWith('/') ? './index.html' : '.' + url.pathname.replace(/^.*?(\/(?:index\.html|styles\.css|manifest\.webmanifest|vendor\/.*|src\/.*|assets\/.*))$/, '$1');
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(event.request, { ignoreSearch: true }) || await cache.match(key);
    return cached || fetch(event.request);
  })());
});
