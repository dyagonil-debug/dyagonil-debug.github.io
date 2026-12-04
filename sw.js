// ============================================================================
// SERVICE WORKER: NETWORK-FIRST UPDATES & OFFLINE FALLBACK (sw.js)
// ============================================================================
const CACHE_NAME = 'subterranean-ascension-v76.0.0';
const PRECACHE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './assets/images/dyagonil-logo.png',
  './assets/icons/icon-manifest.json',
  './assets/icons/hud/backpack.svg',
  './assets/icons/hud/book.svg',
  './assets/icons/hud/cards.svg',
  './assets/icons/hud/eye.svg',
  './assets/icons/hud/fullscreen.svg',
  './assets/icons/hud/gem_blue.svg',
  './assets/icons/hud/gem_easy.svg',
  './assets/icons/hud/gem_hard.svg',
  './assets/icons/hud/gem_medium.svg',
  './assets/icons/hud/gem_purple.svg',
  './assets/icons/hud/haptics.svg',
  './assets/icons/hud/keyboard.svg',
  './assets/icons/hud/launch.svg',
  './assets/icons/hud/mountain.svg',
  './assets/icons/hud/music.svg',
  './assets/icons/hud/muted.svg',
  './assets/icons/hud/reset.svg',
  './assets/icons/hud/sfx.svg',
  './assets/icons/hud/sparkle.svg',
  './assets/icons/hud/timer.svg',
  './assets/icons/hud/touch.svg',
  './assets/icons/hud/trash.svg',
  './assets/icons/hud/wrench.svg',
  './assets/icons/cards/pebble.svg',
  './assets/icons/cards/oracle_peek.svg',
  './assets/icons/cards/loaded_knucklebones.svg',
  './assets/icons/cards/leech_lancet.svg',
  './assets/icons/cards/petrified.svg',
  './assets/icons/cards/jar_of_flies.svg',
  './assets/icons/cards/pickaxe.svg',
  './assets/icons/cards/guano_fertilizer.svg',
  './assets/icons/cards/rusty_bear_trap.svg',
  './assets/icons/cards/divining_wishbone.svg',
  './assets/icons/cards/tar_bubble.svg',
  './assets/icons/cards/tectonic_anchor.svg',
  './assets/icons/cards/sinkhole_chute.svg',
  './assets/icons/cards/lodestone.svg',
  './assets/icons/cards/hibachi.svg',
  './assets/icons/cards/alchemy_crucible.svg',
  './assets/icons/cards/guillotine_blade.svg',
  './assets/icons/cards/mercury_siphon.svg',
  './assets/icons/cards/mimic_tooth.svg',
  './assets/icons/cards/inversion.svg',
  './assets/icons/cards/pendulum_scythe.svg',
  './assets/icons/cards/wax_effigy.svg',
  './assets/icons/cards/transmute.svg',
  './assets/icons/cards/echo_drop.svg',
  './assets/icons/cards/hydraulic_piston.svg',
  './assets/icons/cards/abyssal_upheaval.svg',
  './assets/icons/cards/ouroboros_fang.svg',
  './assets/icons/cards/croupier_jackpot.svg',
  './assets/icons/cards/brimstone_beam.svg',
  './assets/icons/cards/basilisk_gaze.svg',
  './assets/icons/cards/seraphim_halo.svg',
  './assets/icons/cards/dead_weight.svg',
  './assets/icons/cards/chalk_line.svg',
  './assets/icons/cards/miner_canary.svg',
  './assets/icons/cards/flint_striker.svg',
  './assets/icons/cards/piton_spike.svg',
  './assets/icons/cards/copper_diviner.svg',
  './assets/icons/cards/bat_whistle.svg',
  './assets/icons/cards/shale_wedge.svg',
  './assets/icons/cards/cobweb_spindle.svg',
  './assets/icons/cards/fool_magnet.svg',
  './assets/icons/cards/lantern_oil.svg',
  './assets/icons/cards/seismic_tambourine.svg',
  './assets/icons/cards/mushroom_ring.svg',
  './assets/icons/cards/slag_ladle.svg',
  './assets/icons/cards/grappling_hook.svg',
  './assets/icons/cards/prism_lens.svg',
  './assets/icons/cards/centrifuge_drum.svg',
  './assets/icons/cards/leech_jar.svg',
  './assets/icons/cards/powder_charge.svg',
  './assets/icons/cards/mirror_shard.svg',
  './assets/icons/cards/gold_pan.svg',
  './assets/icons/cards/tesla_pylon.svg',
  './assets/icons/cards/sandworm_lure.svg',
  './assets/icons/cards/astral_compass.svg',
  './assets/icons/cards/vampiric_siphon.svg',
  './assets/icons/cards/tectonic_press.svg',
  './assets/icons/cards/twin_eclipse.svg',
  './assets/icons/cards/chronos_rewind.svg',
  './assets/icons/cards/philosopher_stone.svg',
  './assets/icons/cards/void_singularity.svg',
  './assets/icons/cards/ophanim_wheel.svg',
  './assets/icons/cards/ragnarok_anvil.svg',
  './assets/icons/reserves/fools_penny.svg',
  './assets/icons/reserves/loaded_die.svg',
  './assets/icons/reserves/anvil.svg',
  './assets/icons/reserves/cave_bat.svg',
  './assets/icons/reserves/jalapeno_bomb.svg',
  './assets/icons/reserves/acid_slug.svg',
  './assets/icons/reserves/parasite_egg.svg',
  './assets/icons/reserves/powder_keg.svg',
  './assets/icons/reserves/quicksilver_glob.svg',
  './assets/icons/reserves/midas_eye.svg',
  './assets/icons/reserves/eclipse_idol.svg',
  './assets/icons/gambits/shrinking_shroom.svg',
  './assets/icons/gambits/lucky_rabbit_paw.svg',
  './assets/icons/gambits/butter_crust.svg',
  './assets/icons/gambits/amber_flea.svg',
  './assets/icons/gambits/plumb_bob.svg',
  './assets/icons/gambits/dali_clock.svg',
  './assets/icons/gambits/echo_bell.svg',
  './assets/icons/gambits/coaster_apex.svg',
  './assets/icons/gambits/copper_retort.svg',
  './assets/icons/gambits/obsidian_cat.svg',
  './assets/icons/gambits/jalapeno_overdrive.svg',
  './assets/icons/gambits/jeweler_loupe.svg',
  './assets/icons/gambits/crimson_chalice.svg',
  './assets/icons/gambits/flywheel_coil.svg',
  './assets/icons/gambits/sacred_heart_prism.svg',
  './assets/icons/gambits/alkahest_vial.svg',
  './assets/icons/gambits/miner_helmet.svg',
  './assets/icons/gambits/tin_lunchbox.svg',
  './assets/icons/gambits/lodestone_ring.svg',
  './assets/icons/gambits/chalk_pouch.svg',
  './assets/icons/gambits/spore_filter.svg',
  './assets/icons/gambits/brass_sextant.svg',
  './assets/icons/gambits/smuggler_dice.svg',
  './assets/icons/gambits/spider_brooch.svg',
  './assets/icons/gambits/quicksilver_hourglass.svg',
  './assets/icons/gambits/blast_goggles.svg',
  './assets/icons/gambits/gilded_pickaxe_head.svg',
  './assets/icons/gambits/void_prism_monocle.svg',
  './assets/icons/gambits/blood_anvil_crest.svg',
  './assets/icons/gambits/ouroboros_signet.svg',
  './assets/icons/gambits/phoenix_cinder.svg',
  './assets/icons/gambits/crown_of_magnificence.svg',
  './assets/icons/bosses/sentinel.svg',
  './assets/icons/bosses/spore_queen.svg',
  './assets/icons/bosses/chronos_dali.svg',
  './assets/icons/bosses/petrifier_archon.svg',
  './assets/icons/bosses/mirror_virtuoso.svg',
  './assets/icons/bosses/magma_leviathan.svg',
  './assets/icons/bosses/tectonic_behemoth.svg',
  './assets/icons/bosses/abyssal_lodestone.svg',
  './assets/icons/bosses/void_weaver.svg',
  './assets/icons/bosses/sovereign_tesseract.svg',
  './assets/icons/topologies/classic_grid.svg',
  './assets/icons/topologies/step_ziggurat.svg',
  './assets/icons/topologies/twin_spires.svg',
  './assets/icons/topologies/stalactite_arch.svg',
  './assets/icons/topologies/surrealist_chalice.svg',
  './assets/icons/topologies/sunken_caldera.svg',
  './assets/icons/topologies/obsidian_citadel.svg',
  './assets/icons/topologies/basalt_colonnade.svg',
  './assets/icons/topologies/crystalline_gorge.svg',
  './assets/icons/topologies/dwarven_anvil.svg',
  './assets/icons/topologies/catacomb_nave.svg',
  './assets/icons/topologies/tectonic_mesa.svg',
  './assets/icons/topologies/wyrm_fang_maw.svg',
  './assets/icons/topologies/sheared_escarpment.svg',
  './assets/icons/topologies/cyclops_monolith.svg',
  './assets/icons/slots/gilded.svg',
  './assets/icons/slots/spice.svg',
  './assets/icons/slots/web.svg',
  './assets/icons/slots/amplifier.svg',
  './assets/icons/slots/cursed_spore.svg',
  './assets/icons/wheel/jackpot_hoard.svg',
  './assets/icons/wheel/pickpocket_gremlin.svg',
  './assets/icons/wheel/relic_vault.svg',
  './assets/icons/wheel/cave_in_hazard.svg',
  './assets/icons/wheel/arcane_surge.svg',
  './assets/icons/wheel/hex_of_abyss.svg',
  './assets/icons/wheel/gilded_blessing.svg',
  './assets/icons/wheel/ai_headstart.svg',
  './assets/icons/wheel/tectonic_reinforce.svg',
  './assets/icons/hud/coin.svg',
  './assets/icons/hud/stability.svg',
  './assets/icons/hud/mana.svg',
  './assets/icons/hud/trophy.svg',
  './assets/icons/hud/skull.svg',
  './assets/icons/hud/heart_full.svg',
  './assets/icons/hud/heart_empty.svg',
  './assets/icons/hud/wheel.svg',
  './assets/icons/hud/chest.svg',
  './assets/icons/hud/reroll.svg',
  './assets/icons/hud/lock.svg',
  './assets/icons/hud/warning.svg',
  './assets/icons/loadouts/spelunker.svg',
  './assets/icons/loadouts/bloodletter.svg',
  './assets/icons/loadouts/croupier.svg',
  './assets/icons/loadouts/bastion.svg',
  './assets/icons/loadouts/chronomancer.svg',
  './assets/icons/loadouts/paradox.svg',
  './css/main.css',
  './css/animations.css',
  './css/overlays.css',
  './css/icons.css',
  './css/tokens.css',
  './js/config/constants.js',
  './js/config/topologies.js',
  './js/config/catalogs.js',
  './js/config/loadouts.js',
  './js/config/difficulty.js',
  './js/config/ascension.js',
  './js/engine/seededRng.js',
  './js/state/settings.js',
  './js/state/gameState.js',
  './js/state/persistence.js',
  './js/audio/sfx.js',
  './js/audio/bgm.js',
  './js/engine/ai.js',
  './js/engine/boardLogic.js',
  './js/engine/rouletteSim.js',
  './js/graphics/scene3d.js',
  './js/graphics/vfx3d.js',
  './js/graphics/loop.js',
  './js/ui/iconSystem.js',
  './js/ui/emojiReplacer.js',
  './js/ui/notifications.js',
  './js/ui/hud.js',
  './js/ui/tacticalInspector.js',
  './js/ui/runReceipt.js',
  './js/engine/duelMode.js',
  './js/ui/modals.js',
  './js/ui/input.js',
  './js/ui/introSequence.js',
  './js/ui/tutorial.js',
  './js/ui/debugMenu.js',
  './js/main.js'
];

const EXTERNAL_CDN_ASSETS = [
  'https://cdn.tailwindcss.com',
  'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js',
  'https://unpkg.com/lucide@0.454.0/dist/umd/lucide.min.js',
  'https://fonts.googleapis.com/css2?family=Cinzel:wght@600;700&family=Instrument+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@500;700&display=swap'
];

async function matchPrecachedOrRuntime(request, url, isSameOrigin) {
  const exact = await caches.match(request);
  if (exact) return exact;
  if (isSameOrigin && url.search) {
    const cleanUrl = `${url.origin}${url.pathname}`;
    const cleanMatch = await caches.match(cleanUrl);
    if (cleanMatch) return cleanMatch;
    const ignored = await caches.match(request, { ignoreSearch: true });
    if (ignored) return ignored;
  }
  return null;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await cache.addAll(PRECACHE_ASSETS);
      await Promise.allSettled(
        EXTERNAL_CDN_ASSETS.map(async (cdnUrl) => {
          try {
            const req = new Request(cdnUrl, { mode: 'no-cors' });
            const res = await fetch(req);
            if (res && (res.status === 200 || res.type === 'opaque')) {
              await cache.put(cdnUrl, res);
            }
          } catch (_) {}
        })
      );
      await self.skipWaiting();
    })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  if (event.request.cache === 'only-if-cached' && event.request.mode !== 'same-origin') return;

  let url;
  try {
    url = new URL(event.request.url);
  } catch (_) {
    return;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  const isSameOrigin = url.origin === self.location.origin;

  // Cross-origin CDN & Google Fonts: Stale-While-Revalidate for instant boot & reliable offline play
  if (!isSameOrigin) {
    event.respondWith(
      (async () => {
        const cached = await caches.match(event.request) || await caches.match(event.request.url);
        const networkPromise = fetch(event.request)
          .then((networkResponse) => {
            if (networkResponse && (networkResponse.status === 200 || networkResponse.type === 'opaque')) {
              const clone = networkResponse.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone).catch(() => {}));
            }
            return networkResponse;
          })
          .catch(() => null);

        if (cached) return cached;
        const fresh = await networkPromise;
        if (fresh) return fresh;

        if (event.request.destination === 'style' || url.hostname.includes('fonts.googleapis.com')) {
          return new Response('/* offline stylesheet fallback */', {
            status: 200,
            headers: { 'Content-Type': 'text/css; charset=utf-8' }
          });
        }
        return new Response('Offline', { status: 503, statusText: 'Service Unavailable (Offline)' });
      })()
    );
    return;
  }

  // Same-origin app shell & modular JS/CSS/SVGs: Network-First with ignoreSearch fallback for ?v=67 URLs
  event.respondWith(
    fetch(event.request, { cache: 'no-cache' })
      .then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200) {
          const responseClone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseClone).catch(() => {});
          });
        }
        return networkResponse;
      })
      .catch(async () => {
        const cached = await matchPrecachedOrRuntime(event.request, url, true);
        if (cached) return cached;
        if (event.request.mode === 'navigate' || event.request.destination === 'document') {
          const fallbackDoc = await caches.match('./index.html', { ignoreSearch: true }) || await caches.match('./');
          if (fallbackDoc) return fallbackDoc;
        }
        return new Response('Offline', {
          status: 503,
          statusText: 'Service Unavailable (Offline)'
        });
      })
  );
});
