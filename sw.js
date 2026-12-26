// Bellvale diff-aware Service Worker (v 508f6a6d9f)
const CACHE_NAME = 'bellvale-508f6a6d9f';
const ASSET_MANIFEST = {
  "./assets/audio/brook.wav": "215c2f95",
  "./assets/audio/meadow.wav": "9a6cb595",
  "./assets/audio/village.wav": "8bde9a2e",
  "./assets/maps/map_brook.png": "772a8705",
  "./assets/maps/map_meadow.png": "15e9e76a",
  "./assets/maps/map_ruins.jpg": "068f0b9b",
  "./assets/maps/map_sanctum.jpg": "02badbf1",
  "./assets/maps/map_village.png": "93d9d3cd",
  "./assets/maps/meadow_gate1.png": "e8e1dddc",
  "./assets/sprites/beetle.json": "7d35b941",
  "./assets/sprites/beetle.png": "fc42caee",
  "./assets/sprites/bruiser.png": "69ff0106",
  "./assets/sprites/critter_bird.png": "398fd8b5",
  "./assets/sprites/critter_cat.png": "77588782",
  "./assets/sprites/critter_frog.png": "d7289a94",
  "./assets/sprites/hero.json": "e4ee4e5a",
  "./assets/sprites/hero_bronze.png": "7ed742ae",
  "./assets/sprites/hero_tunic.png": "352db100",
  "./assets/sprites/icon_candy.png": "87172dc5",
  "./assets/sprites/icon_sword.png": "3e868f3f",
  "./assets/sprites/icon_tonic.png": "88d3f846",
  "./assets/sprites/icon_whip.png": "5ce5b188",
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
  "./assets/sprites/prop_lost_bell.png": "9a7bcf14",
  "./assets/sprites/prop_sanctuary_gate.png": "cafb6c36",
  "./assets/sprites/prop_signpost.png": "94c166b5",
  "./assets/sprites/prop_tree_lush.png": "66aaa66a",
  "./assets/sprites/slime.png": "4d9c91c7",
  "./index.html": "3f27f776",
  "./manifest.webmanifest": "1e1b7e67",
  "./src/core/rng.js": "b66b0f7b",
  "./src/core/rules.js": "a6785ee6",
  "./src/core/save.js": "5eb804ae",
  "./src/core/worldData.js": "a826c3bd",
  "./src/engine/audio.js": "3edf3893",
  "./src/engine/hud.js": "0209c206",
  "./src/engine/input.js": "eb5dffcd",
  "./src/engine/ringMenu.js": "51f0d36c",
  "./src/engine/scale.js": "1a5bc858",
  "./src/main.js": "8832d293",
  "./src/scenes/BootScene.js": "a79206a5",
  "./src/scenes/GameScene.js": "e0378d96",
  "./src/scenes/sanctuary.js": "6c762cea",
  "./src/scenes/TitleScene.js": "5c565318",
  "./styles.css": "31eb48c6",
  "./vendor/phaser.min.js": "e92ddef1",
  "./vendor/PHASER_LICENSE.txt": "080f3d55"
};

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const newCache = await caches.open(CACHE_NAME);
    const oldKeys = (await caches.keys()).filter((k) => k.startsWith('bellvale-') && k !== CACHE_NAME);
    const oldCache = oldKeys.length ? await caches.open(oldKeys[oldKeys.length - 1]) : null;
    for (const [url, hash] of Object.entries(ASSET_MANIFEST)) {
      const tagged = url + '?h=' + hash;
      let hit = oldCache ? await oldCache.match(tagged) : null;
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
    await Promise.all(keys.filter((k) => k.startsWith('bellvale-') && k !== CACHE_NAME).map((k) => caches.delete(k)));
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
