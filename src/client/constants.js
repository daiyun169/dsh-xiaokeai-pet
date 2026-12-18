    const ASSET_BASE = '/plugins/dsh-xiaokeai-pet/assets';
    const XMAS_BASE = ASSET_BASE + '/christmas';
    const V21_BASE = XMAS_BASE + '/v21';
    const STORAGE_KEY = 'dsh-xiaokeai-pet:v21:config';
    const API_BASE = '/api/xiaokeai-pet';

    const A = {
      petSheet: ASSET_BASE + '/xiaokeai-38a063ad118e.png',
      petChristmasSheet: ASSET_BASE + '/xiaokeai-christmas-sheet.png',
      icon: ASSET_BASE + '/icon.png',
      pluginIcon: ASSET_BASE + '/plugin-icon.svg',

      // 01 Xiaokeai Christmas poses
      uWave: XMAS_BASE + '/01_character_unicorn_kid/unicorn_kid_wave.png',
      uPush: XMAS_BASE + '/01_character_unicorn_kid/unicorn_kid_push_snowball.png',
      uBuild: XMAS_BASE + '/01_character_unicorn_kid/unicorn_kid_build_snowman.png',
      uCheer: XMAS_BASE + '/01_character_unicorn_kid/unicorn_kid_cheer_snow.png',
      uJump: XMAS_BASE + '/01_character_unicorn_kid/unicorn_kid_jump_celebrate.png',
      uSnowplow: XMAS_BASE + '/01_character_unicorn_kid/unicorn_kid_snowplow.png',

      // 02 Vehicles & Santa (v2.1.2: Santa Xiaokeai riding reindeer sleigh!)
      santaSleigh: V21_BASE + '/xiaokeai/xiaokeai_santa_sleigh.png',
      santaChimney: XMAS_BASE + '/02_vehicles_and_santa/santa_stuck_chimney.png',
      yellowPlow: XMAS_BASE + '/02_vehicles_and_santa/yellow_snowplow_truck.png',
      giftSleigh: XMAS_BASE + '/02_vehicles_and_santa/gift_sleigh.png',

      // 03 Props & Snowmen
      snowmanGreen: XMAS_BASE + '/03_props_and_snowmen/snowman_green_hat.png',
      snowmanRedStar: XMAS_BASE + '/03_props_and_snowmen/snowman_red_hat_star.png',
      snowmanBlank: XMAS_BASE + '/03_props_and_snowmen/snowman_blank_3ball.png',
      bigSnowball: XMAS_BASE + '/03_props_and_snowmen/big_snowball.png',
      snowballPile: XMAS_BASE + '/03_props_and_snowmen/snowball_pile_shovel.png',
      tree: XMAS_BASE + '/03_props_and_snowmen/christmas_tree_gifts.png',
      lamppost: XMAS_BASE + '/03_props_and_snowmen/candy_cane_lamppost.png',
      xmasSign: XMAS_BASE + '/03_props_and_snowmen/merry_xmas_sign.png',

      // 05 Decorations & particles
      giftRed: XMAS_BASE + '/05_decorations_and_particles/gift_box_red.png',
      giftGreen: XMAS_BASE + '/05_decorations_and_particles/gift_box_green.png',
      giftGold: XMAS_BASE + '/05_decorations_and_particles/gift_box_gold.png',
      stocking: XMAS_BASE + '/05_decorations_and_particles/christmas_stocking.png',
      gingerbreadOld: XMAS_BASE + '/05_decorations_and_particles/gingerbread_man.png',
      holly: XMAS_BASE + '/05_decorations_and_particles/holly_berries.png',
      star: XMAS_BASE + '/05_decorations_and_particles/golden_star.png',
      snowflake: XMAS_BASE + '/05_decorations_and_particles/pixel_snowflake.png',
      footprints: XMAS_BASE + '/05_decorations_and_particles/snow_footprints.png',
      jingleBell: XMAS_BASE + '/05_decorations_and_particles/jingle_bell.png',
      hotCocoa: XMAS_BASE + '/05_decorations_and_particles/hot_cocoa_mug.png',

      // v2.1.0 Q-version Pixel Buddies (6 SnowTale Christmas friends)
      buddyPuppy: V21_BASE + '/buddies/buddy_puppy.png',
      buddyPenguin: V21_BASE + '/buddies/buddy_penguin.png',
      buddyReindeer: V21_BASE + '/buddies/buddy_reindeer.png',
      buddyGingerbread: V21_BASE + '/buddies/buddy_gingerbread.png',
      buddyPolarBear: V21_BASE + '/buddies/buddy_polar_bear.png',
      buddyElf: V21_BASE + '/buddies/buddy_elf.png',

      // v2.1.1 Side-Profile Throw & Oversized Front-Cab Snowplows
      uThrowWindup: V21_BASE + '/xiaokeai/throw_windup.png',
      uThrowRelease: V21_BASE + '/xiaokeai/throw_release.png',
      plowYellowFront: V21_BASE + '/snowplows/plow_yellow_front.png',
      plowRedFront: V21_BASE + '/snowplows/plow_red_front.png',
      plowGingerbreadFront: V21_BASE + '/snowplows/plow_gingerbread_front.png',
      plowIceFront: V21_BASE + '/snowplows/plow_ice_front.png',

      // v2.1.0 3 New Xiaokeai Snowplow Liveries (plus uSnowplow as Yellow)
      plowRed: V21_BASE + '/snowplows/plow_santa_red.png',
      plowGingerbread: V21_BASE + '/snowplows/plow_gingerbread.png',
      plowIce: V21_BASE + '/snowplows/plow_ice_crystal.png',

      // v2.1.0 Interactive Pixel Props
      cannon: V21_BASE + '/props/snowball_cannon.png',
      parachute: V21_BASE + '/props/christmas_parachute.png',
      treeLoaded: V21_BASE + '/props/tree_loaded.png',
      prizeTeddy: V21_BASE + '/props/prize_teddy.png',
      prizeCandyCane: V21_BASE + '/props/prize_candy_cane.png',
      snowFort: V21_BASE + '/props/snow_fort.png',
    };

    const BUDDY_DEFS = [
      { id: 'puppy', label: '小萌狗', emoji: '🐶', src: A.buddyPuppy, height: 36, speed: 46, cheeky: 0.75 },
      { id: 'penguin', label: '小企鹅', emoji: '🐧', src: A.buddyPenguin, height: 35, speed: 38, cheeky: 0.55 },
      { id: 'reindeer', label: '小麋鹿', emoji: '🦌', src: A.buddyReindeer, height: 38, speed: 50, cheeky: 0.8 },
      { id: 'gingerbread', label: '姜饼人', emoji: '🍪', src: A.buddyGingerbread, height: 34, speed: 44, cheeky: 0.65 },
      { id: 'polarBear', label: '北极熊', emoji: '🐻‍❄️', src: A.buddyPolarBear, height: 39, speed: 40, cheeky: 0.6 },
      { id: 'elf', label: '小精灵', emoji: '🧝', src: A.buddyElf, height: 37, speed: 54, cheeky: 0.9 },
    ];

    const ALL_BUDDY_IDS = BUDDY_DEFS.map((b) => b.id);

    const PLOW_LIVERIES = [
      { id: 'yellow', label: '经典工程黄', src: A.plowYellowFront, waveTint: '#f8fbff' },
      { id: 'red', label: '圣诞红快车', src: A.plowRedFront, waveTint: '#fff7f7' },
      { id: 'gingerbread', label: '姜饼糖果车', src: A.plowGingerbreadFront, waveTint: '#fffaf0' },
      { id: 'ice', label: '冰晶雪橇铲', src: A.plowIceFront, waveTint: '#eff8ff' },
    ];

    const DEFAULT_CONFIG = Object.freeze({
      // 1. Base main pet
      petEnabled: true,
      placementMode: 'window',
      petScale: 1.0,
      petOpacity: 1.0,
      syncSessionStatus: true,
      petFestivalSkin: true,
      desktopX: null,
      desktopY: null,

      // 2. Christmas theme master
      christmasMode: 'on',

      // 3. Composer snow stage & buddies (v2.1.0)
      composerStageEnabled: true,
      stageRichness: 'standard',
      snowDensity: 'medium',
      snowFlakeSize: 'medium',
      snowMaxDepth: 'medium',
      playFrequency: 'normal',
      stageInteractive: true,
      propsMovable: true,
      enabledBuddies: ALL_BUDDY_IDS,

      // 4. Snowplow settings (v2.1.0)
      plowLivery: 'random',
      plowAutoThreshold: 72,

      // 5. Fullscreen Santa sleigh flyover
      santaEnabled: true,
      santaTriggerMode: 'both',
      santaIntervalMinutes: 15,
      santaFullscreenNative: true,

      // 6. Focus & performance
      focusAutoDim: true,
      reducedMotionMode: 'system',
    });

    const WISHES = [
      '🎄 圣诞快乐！愿你的代码一次通过、零 Bug！',
      '🎁 叮咚！小可爱送你一杯热腾腾的圣诞热可可 ☕',
      '✨ 圣诞小可爱说：今天也要开心写代码呀！',
      '❄️ 下雪啦！和独角兽小可爱还有 6 位小伙伴打雪仗吧！',
      '🦌 驯鹿快递已签收：好运 +100%，灵感 +100%！',
    ];

    function isChristmasActive(cfg) {
      if (cfg.christmasMode === 'on') return true;
      if (cfg.christmasMode === 'off') return false;
      const now = new Date();
      const m = now.getMonth() + 1;
      const d = now.getDate();
      return m === 12 || (m === 1 && d <= 5);
    }

    function isReducedMotion(cfg) {
      if (cfg.reducedMotionMode === 'on') return true;
      if (cfg.reducedMotionMode === 'off') return false;
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }

    // Shared image cache for 60fps canvas rendering
    const imageCache = new Map();
    function getImg(src) {
      let entry = imageCache.get(src);
      if (!entry) {
        const img = new Image();
        img.src = src;
        entry = img;
        imageCache.set(src, entry);
      }
      return entry;
    }
    function preloadStageImages() {
      for (const src of Object.values(A)) {
        if (typeof src === 'string' && src.endsWith('.png')) getImg(src);
      }
    }

    function loadLocalConfig() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem('dsh-xiaokeai-pet:v2:config');
        if (!raw) return { ...DEFAULT_CONFIG };
        const parsed = JSON.parse(raw);
        return {
          ...DEFAULT_CONFIG,
          ...parsed,
          enabledBuddies: Array.isArray(parsed.enabledBuddies) ? parsed.enabledBuddies : DEFAULT_CONFIG.enabledBuddies,
        };
      } catch {
        return { ...DEFAULT_CONFIG };
      }
    }

    function saveLocalConfig(cfg) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
      } catch {}
    }
