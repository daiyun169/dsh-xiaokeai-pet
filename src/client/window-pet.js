    // Independent Window-Mode Main Pet with Dedicated Christmas Costume Skin & 6-State Living Idle Machine
    function mountWindowPet(store) {
      const animations = {
        idle: [0, 6, 160], right: [1, 8, 95], left: [2, 8, 95],
        wave: [3, 4, 145], jump: [4, 5, 125], failed: [5, 8, 145],
        waiting: [6, 6, 175], working: [7, 6, 135], review: [8, 6, 155],
      };
      const once = new Set(['wave', 'jump', 'failed', 'review']);
      const baseW = 96;
      const baseH = 104;

      const listeners = new AbortController();
      const { signal } = listeners;

      const wrap = document.createElement('div');
      wrap.className = 'xka-pet-wrap';
      wrap.dataset.xiaokeaiPet = 'true';
      wrap.style.right = '20px';
      wrap.style.bottom = '20px';

      const snowBase = document.createElement('div');
      snowBase.className = 'xka-pet-snow-base';

      const aura = document.createElement('div');
      aura.className = 'xka-pet-aura';
      const flakeSpecs = [
        { left: '4%', top: '8%', size: 12, delay: '0s', dur: '3.2s' },
        { left: '84%', top: '14%', size: 10, delay: '1.1s', dur: '3.8s' },
        { left: '18%', top: '38%', size: 9, delay: '2.0s', dur: '3.5s' },
        { left: '78%', top: '42%', size: 11, delay: '0.6s', dur: '4.0s' },
      ];
      const flakeEls = flakeSpecs.map((spec) => {
        const img = document.createElement('img');
        img.src = A.snowflake;
        img.alt = '';
        img.className = 'xka-pixel xka-pet-flake';
        img.style.left = spec.left;
        img.style.top = spec.top;
        img.style.animationDelay = spec.delay;
        img.style.animationDuration = spec.dur;
        aura.appendChild(img);
        return { el: img, baseSize: spec.size };
      });

      const idleFx = document.createElement('div');
      idleFx.className = 'xka-pet-idle-fx';

      const pet = document.createElement('button');
      pet.type = 'button';
      pet.className = 'xka-pet-btn';
      pet.setAttribute('aria-label', '小可爱桌宠，点击挥手，双击跳跃，拖动换位置，右键菜单');
      pet.title = '小可爱 · 点击挥手 · 双击跳跃 · 拖动换位置 · 右键菜单';

      wrap.append(snowBase, pet, aura, idleFx);
      document.body.append(wrap);

      let state = '';
      let timer;
      let drag;
      let ignoreClick = false;
      let statusState = 'idle';
      let curScale = 1.0;
      let ctxMenuEl = null;

      // 6-State Living Idle Machine state
      let idleScheduleTimer = null;
      let idleActionTimers = [];
      let patrolRaf = 0;
      let activeIdleMode = 'breathing'; // 'breathing' | 'look_around' | 'happy_hop' | 'patrol_step' | 'cozy_cocoa' | 'sleepy_doze'
      let lastIdlePick = '';
      let lastActiveAt = performance.now();

      function closeCtxMenu() {
        if (ctxMenuEl) { ctxMenuEl.remove(); ctxMenuEl = null; }
      }

      function currentW() { return Math.round(baseW * curScale); }
      function currentH() { return Math.round(baseH * curScale); }

      function draw(row, col) {
        const w = currentW();
        const hPx = currentH();
        pet.style.backgroundPosition = (-w * col) + 'px ' + (-hPx * row) + 'px';
      }

      function clearIdleFx() {
        idleFx.innerHTML = '';
      }

      function cancelIdleChoreography(resetAnchor = false) {
        for (const t of idleActionTimers) clearTimeout(t);
        idleActionTimers = [];
        if (patrolRaf) {
          cancelAnimationFrame(patrolRaf);
          patrolRaf = 0;
        }
        if (resetAnchor && wrap.dataset.patrolHomeLeft) {
          if (wrap.dataset.patrolHomeWasCorner === '1') {
            wrap.style.left = '';
            wrap.style.top = '';
            wrap.style.right = '20px';
            wrap.style.bottom = '20px';
          } else {
            wrap.style.left = wrap.dataset.patrolHomeLeft;
            wrap.style.top = wrap.dataset.patrolHomeTop;
          }
          delete wrap.dataset.patrolHomeLeft;
          delete wrap.dataset.patrolHomeTop;
          delete wrap.dataset.patrolHomeWasCorner;
        }
        activeIdleMode = 'breathing';
        clearIdleFx();
      }

      function addIdleTimer(fn, ms) {
        const id = setTimeout(() => {
          idleActionTimers = idleActionTimers.filter((x) => x !== id);
          fn();
        }, ms);
        idleActionTimers.push(id);
        return id;
      }

      function scheduleNextIdleBehavior(delayMs) {
        clearTimeout(idleScheduleTimer);
        const wait = delayMs ?? (5600 + Math.random() * 5800);
        idleScheduleTimer = setTimeout(runLivingIdleBehavior, wait);
      }

      function showSparkleFx() {
        clearIdleFx();
        const star = document.createElement('img');
        star.src = A.star;
        star.alt = '';
        star.className = 'xka-pixel xka-pet-sparkle';
        idleFx.appendChild(star);
      }

      function showCocoaFx() {
        clearIdleFx();
        const mug = document.createElement('img');
        mug.src = A.hotCocoa;
        mug.alt = '';
        mug.className = 'xka-pixel xka-pet-cocoa';
        mug.style.width = Math.round(24 * curScale) + 'px';
        const steam = document.createElement('span');
        steam.className = 'xka-pet-steam';
        steam.textContent = Math.random() > 0.45 ? '☕ ♪' : '〰 ❄️';
        idleFx.append(mug, steam);
      }

      function showZzzFx() {
        clearIdleFx();
        const z = document.createElement('span');
        z.className = 'xka-pet-zzz';
        z.textContent = 'Zzz';
        idleFx.appendChild(z);
      }

      function canRunLivingIdle() {
        const cfg = store.getSnapshot().config;
        return (
          wrap.style.display !== 'none' &&
          !drag &&
          !ctxMenuEl &&
          statusState === 'idle' &&
          state === 'idle' &&
          !isReducedMotion(cfg) &&
          !document.hidden
        );
      }

      function runLivingIdleBehavior() {
        if (!canRunLivingIdle()) {
          scheduleNextIdleBehavior(5000);
          return;
        }
        cancelIdleChoreography(false);

        const cfg = store.getSnapshot().config;
        const xmasOn = isChristmasActive(cfg);
        const quietSec = (performance.now() - lastActiveAt) / 1000;

        // 6) Sleepy Doze after 35s+ of peaceful quiet idle
        if (quietSec >= 35) {
          activeIdleMode = 'sleepy_doze';
          clearTimeout(timer);
          showZzzFx();
          let blink = false;
          const dozeStep = () => {
            if (activeIdleMode !== 'sleepy_doze' || drag || statusState !== 'idle') return;
            blink = !blink;
            // Alternate peaceful eyes-closed frame (row 0 col 3) & gentle breath (row 0 col 0)
            draw(0, blink ? 3 : 0);
            addIdleTimer(dozeStep, blink ? 980 : 520);
          };
          dozeStep();
          scheduleNextIdleBehavior(12000);
          return;
        }

        // Weighted random pick across 5 active idle states (avoid repeating the same state twice)
        const pool = [
          { id: 'look_around', w: 26 },
          { id: 'happy_hop', w: 20 },
          { id: 'patrol_step', w: 20 },
          { id: xmasOn ? 'cozy_cocoa' : 'look_around', w: 22 },
          { id: 'breathing', w: 12 },
        ].filter((p) => p.id !== lastIdlePick || p.id === 'breathing');

        const total = pool.reduce((s, p) => s + p.w, 0);
        let roll = Math.random() * total;
        let pick = 'breathing';
        for (const p of pool) {
          roll -= p.w;
          if (roll <= 0) { pick = p.id; break; }
        }
        lastIdlePick = pick;
        activeIdleMode = pick;

        if (pick === 'breathing') {
          scheduleNextIdleBehavior(5200 + Math.random() * 4200);
          return;
        }

        if (pick === 'look_around') {
          // Autonomous curious look left -> curious tilt -> look right -> back to idle (ZERO mouse tracking!)
          clearTimeout(timer);
          const firstLeft = Math.random() > 0.5;
          draw(firstLeft ? 10 : 9, 4);
          addIdleTimer(() => {
            if (activeIdleMode !== 'look_around') return;
            draw(8, firstLeft ? 1 : 2);
          }, 560);
          addIdleTimer(() => {
            if (activeIdleMode !== 'look_around') return;
            draw(firstLeft ? 9 : 10, 4);
          }, 1180);
          addIdleTimer(() => {
            if (activeIdleMode !== 'look_around') return;
            activeIdleMode = 'breathing';
            state = '';
            play(statusState);
            scheduleNextIdleBehavior();
          }, 1820);
          return;
        }

        if (pick === 'happy_hop') {
          showSparkleFx();
          play('jump');
          addIdleTimer(() => {
            clearIdleFx();
            activeIdleMode = 'breathing';
            scheduleNextIdleBehavior();
          }, 820);
          return;
        }

        if (pick === 'cozy_cocoa') {
          showCocoaFx();
          addIdleTimer(() => {
            clearIdleFx();
            activeIdleMode = 'breathing';
            scheduleNextIdleBehavior();
          }, 4200);
          return;
        }

        if (pick === 'patrol_step') {
          const bounds = wrap.getBoundingClientRect();
          const wasCorner = !wrap.style.left;
          const homeX = bounds.left;
          const homeY = bounds.top;
          wrap.dataset.patrolHomeLeft = homeX + 'px';
          wrap.dataset.patrolHomeTop = homeY + 'px';
          wrap.dataset.patrolHomeWasCorner = wasCorner ? '1' : '0';

          // Pick a direction with safe viewport margin (24-36px stroll)
          const stepDist = 24 + Math.random() * 12;
          let dir = Math.random() > 0.5 ? -1 : 1;
          if (homeX + dir * stepDist < 12 || homeX + dir * stepDist > window.innerWidth - currentW() - 12) {
            dir = -dir;
          }
          const targetX = Math.max(8, Math.min(window.innerWidth - currentW() - 8, homeX + dir * stepDist));
          if (Math.abs(targetX - homeX) < 10) {
            cancelIdleChoreography(false);
            scheduleNextIdleBehavior();
            return;
          }

          const glide = (fromX, toX, durMs, onDone) => {
            const startTs = performance.now();
            play(toX > fromX ? 'right' : 'left');
            const tick = (now) => {
              if (activeIdleMode !== 'patrol_step' || drag || statusState !== 'idle') {
                patrolRaf = 0;
                return;
              }
              const p = Math.min(1, (now - startTs) / durMs);
              const eased = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
              moveTo(fromX + (toX - fromX) * eased, homeY);
              if (p < 1) {
                patrolRaf = requestAnimationFrame(tick);
              } else {
                patrolRaf = 0;
                onDone();
              }
            };
            patrolRaf = requestAnimationFrame(tick);
          };

          glide(homeX, targetX, 760, () => {
            play('wave');
            addIdleTimer(() => {
              if (activeIdleMode !== 'patrol_step') return;
              glide(targetX, homeX, 760, () => {
                if (wasCorner) {
                  wrap.style.left = '';
                  wrap.style.top = '';
                  wrap.style.right = '20px';
                  wrap.style.bottom = '20px';
                }
                delete wrap.dataset.patrolHomeLeft;
                delete wrap.dataset.patrolHomeTop;
                delete wrap.dataset.patrolHomeWasCorner;
                activeIdleMode = 'breathing';
                play(statusState);
                scheduleNextIdleBehavior();
              });
            }, 680);
          });
        }
      }

      function play(next) {
        if (!animations[next]) next = 'idle';
        if (next === state && activeIdleMode !== 'sleepy_doze' && activeIdleMode !== 'look_around') return;
        clearTimeout(timer);
        state = next;
        const [row, count, delay] = animations[next];
        const cfg = store.getSnapshot().config;
        const reduced = isReducedMotion(cfg);
        let frame = 0;

        function step() {
          draw(row, frame);
          frame += 1;
          if (frame === count && once.has(next)) {
            timer = setTimeout(() => play(statusState), delay);
          } else {
            frame %= count;
            timer = setTimeout(step, delay);
          }
        }

        if (reduced) {
          draw(row, 0);
          if (once.has(next)) timer = setTimeout(() => play(statusState), count * delay);
        } else {
          step();
        }
      }

      function moveTo(left, top) {
        wrap.style.right = 'auto';
        wrap.style.bottom = 'auto';
        wrap.style.left = Math.max(0, Math.min(left, window.innerWidth - currentW())) + 'px';
        wrap.style.top = Math.max(0, Math.min(top, window.innerHeight - currentH())) + 'px';
      }

      function resetPos() {
        cancelIdleChoreography(false);
        wrap.style.left = '';
        wrap.style.top = '';
        wrap.style.right = '20px';
        wrap.style.bottom = '20px';
      }

      function wakeUp() {
        lastActiveAt = performance.now();
        if (activeIdleMode !== 'breathing') {
          cancelIdleChoreography(false);
          state = '';
          play(statusState);
        }
        scheduleNextIdleBehavior();
      }

      function applyStoreSnapshot(snap) {
        const cfg = snap.config;
        const inDesktopNative = cfg.placementMode === 'desktop' && snap.nativeRunning;
        const visible = cfg.petEnabled && !inDesktopNative;
        wrap.style.display = visible ? 'block' : 'none';
        if (!visible) {
          closeCtxMenu();
          cancelIdleChoreography(false);
          return;
        }

        curScale = cfg.petScale || 1.0;
        const w = currentW();
        const hPx = currentH();
        wrap.style.width = w + 'px';
        wrap.style.height = hPx + 'px';
        wrap.style.opacity = String(cfg.petOpacity ?? 1);

        const useChristmasSkin = isChristmasActive(cfg) && cfg.petFestivalSkin !== false;
        const targetSheet = useChristmasSkin ? A.petChristmasSheet : A.petSheet;
        pet.style.backgroundImage = `url("${targetSheet}")`;
        pet.style.width = w + 'px';
        pet.style.height = hPx + 'px';
        pet.style.backgroundSize = (w * 8) + 'px ' + (hPx * 11) + 'px';
        wrap.dataset.festivalSkin = useChristmasSkin ? 'christmas' : 'default';

        const reduced = isReducedMotion(cfg);
        snowBase.style.display = useChristmasSkin ? 'block' : 'none';
        aura.style.display = useChristmasSkin && !reduced ? 'block' : 'none';
        for (const f of flakeEls) {
          f.el.style.width = Math.round(f.baseSize * curScale) + 'px';
        }
        if (reduced) cancelIdleChoreography(true);

        const targetStatus = cfg.syncSessionStatus ? snap.sessionStatus : 'idle';
        if (targetStatus !== 'idle') {
          lastActiveAt = performance.now();
          cancelIdleChoreography(true);
        }
        if (targetStatus === 'failed' || targetStatus === 'review') {
          statusState = 'idle';
          if (!drag) play(targetStatus);
        } else {
          const prev = statusState;
          statusState = targetStatus;
          if (!drag && statusState !== prev) play(statusState);
        }

        if (state && activeIdleMode === 'breathing') {
          const cur = state;
          state = '';
          play(cur);
        }
      }

      pet.addEventListener('pointerdown', (event) => {
        closeCtxMenu();
        wakeUp();
        if (event.button !== 0 || drag) return;
        const bounds = wrap.getBoundingClientRect();
        drag = {
          id: event.pointerId,
          startX: event.clientX,
          startY: event.clientY,
          offsetX: event.clientX - bounds.left,
          offsetY: event.clientY - bounds.top,
          lastX: event.clientX,
          moved: false,
        };
        ignoreClick = false;
        pet.setPointerCapture(event.pointerId);
      }, { signal });

      pet.addEventListener('pointermove', (event) => {
        if (!drag || event.pointerId !== drag.id) return;
        if (!drag.moved && Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 5) return;
        drag.moved = true;
        pet.style.cursor = 'grabbing';
        if (event.clientX !== drag.lastX) play(event.clientX > drag.lastX ? 'right' : 'left');
        drag.lastX = event.clientX;
        moveTo(event.clientX - drag.offsetX, event.clientY - drag.offsetY);
      }, { signal });

      function finishDrag(event) {
        if (!drag || event.pointerId !== drag.id) return;
        ignoreClick = drag.moved;
        drag = undefined;
        pet.style.cursor = 'grab';
        lastActiveAt = performance.now();
        if (ignoreClick || event.type !== 'pointerup') play(statusState);
        scheduleNextIdleBehavior();
      }
      for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
        pet.addEventListener(type, finishDrag, { signal });
      }

      pet.addEventListener('click', () => {
        if (ignoreClick) { ignoreClick = false; return; }
        wakeUp();
        play('wave');
      }, { signal });

      pet.addEventListener('dblclick', () => {
        wakeUp();
        showSparkleFx();
        play('jump');
        addIdleTimer(() => clearIdleFx(), 780);
      }, { signal });

      pet.addEventListener('contextmenu', (event) => {
        event.preventDefault();
        closeCtxMenu();
        wakeUp();
        const snap = store.getSnapshot();
        const menu = document.createElement('div');
        menu.className = 'xka-ctx-menu';

        const items = [
          {
            label: '🎅 召唤圣诞小可爱雪橇飞跃',
            action: () => store.triggerSanta('auto'),
          },
          {
            label: '🚜 召唤小可爱开铲雪车铲雪',
            action: () => store.triggerPlow(),
          },
          {
            label: '❄️ 触发雪景伙伴打雪仗',
            action: () => store.triggerSnowballFight(),
          },
          {
            label: '⛄ 召唤伙伴滚雪球堆雪人',
            action: () => store.triggerBuildSnowman(),
          },
          {
            label: '💨 一键抖落全部积雪',
            action: () => store.shakeSnow(),
          },
          { sep: true },
        ];
        if (snap.nativeSupported) {
          items.push({
            label: '🖥️ 脱离窗口，放到 macOS 桌面',
            action: () => store.patchConfig({ placementMode: 'desktop' }),
          });
        }
        items.push({ label: '📍 重置到右下角', action: () => store.resetPosition() });
        items.push({ label: '🙈 暂时隐藏桌宠', action: () => store.patchConfig({ petEnabled: false }) });

        for (const it of items) {
          if (it.sep) {
            const sep = document.createElement('div');
            sep.className = 'xka-ctx-sep';
            menu.appendChild(sep);
            continue;
          }
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'xka-ctx-item';
          btn.textContent = it.label;
          btn.onclick = () => { closeCtxMenu(); it.action(); };
          menu.appendChild(btn);
        }

        document.body.appendChild(menu);
        const rect = menu.getBoundingClientRect();
        menu.style.left = Math.max(8, Math.min(event.clientX, window.innerWidth - rect.width - 8)) + 'px';
        menu.style.top = Math.max(8, Math.min(event.clientY - rect.height, window.innerHeight - rect.height - 8)) + 'px';
        ctxMenuEl = menu;
      }, { signal });

      window.addEventListener('pointerdown', (e) => {
        if (ctxMenuEl && !ctxMenuEl.contains(e.target)) closeCtxMenu();
      }, { signal });

      window.addEventListener('resize', () => {
        if (!wrap.style.left) return;
        const bounds = wrap.getBoundingClientRect();
        moveTo(bounds.left, bounds.top);
      }, { signal });

      const offStore = store.subscribe(applyStoreSnapshot);
      const offEvents = store.onEvent((type) => {
        if (type === 'reset_position') resetPos();
      });

      play('idle');
      applyStoreSnapshot(store.getSnapshot());
      scheduleNextIdleBehavior(5000);

      return () => {
        offStore();
        offEvents();
        closeCtxMenu();
        cancelIdleChoreography(false);
        clearTimeout(idleScheduleTimer);
        listeners.abort();
        clearTimeout(timer);
        wrap.remove();
      };
    }
