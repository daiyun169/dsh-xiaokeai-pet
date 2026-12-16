window.__ModuleLoader__.load({
  id: 'dsh-xiaokeai-pet',
  factory: () => {
    const animations = {
      idle: [0, 6, 160], right: [1, 8, 95], left: [2, 8, 95],
      wave: [3, 4, 145], jump: [4, 5, 125], failed: [5, 8, 145],
      waiting: [6, 6, 175], working: [7, 6, 135], review: [8, 6, 155],
    };
    const once = new Set(['wave', 'jump', 'failed', 'review']);
    const width = 96;
    const height = 104;

    function apply(ctx) {
      ctx.effect(() => {
        const listeners = new AbortController();
        const { signal } = listeners;
        const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
        const pet = document.createElement('button');
        pet.type = 'button';
        pet.setAttribute('aria-label', '小可爱，点击挥手，双击跳跃，可拖动');
        pet.title = '小可爱 · 点击挥手 · 双击跳跃 · 拖动换位置';
        pet.dataset.xiaokeaiPet = 'true';
        Object.assign(pet.style, {
          position: 'fixed', right: '20px', bottom: '20px', zIndex: '40',
          width: width + 'px', height: height + 'px', margin: '0', padding: '0',
          border: '0', backgroundColor: 'transparent', backgroundRepeat: 'no-repeat',
          backgroundImage: 'url("/plugins/dsh-xiaokeai-pet/assets/xiaokeai-38a063ad118e.png")',
          backgroundSize: '768px 1144px', cursor: 'grab', touchAction: 'none',
        });

        let state = '';
        let timer;
        let gazeTimer;
        let looking = false;
        let drag;
        let ignoreClick = false;
        let statusState = 'idle';
        let lastStatus;

        function draw(row, column) {
          pet.style.backgroundPosition = (-width * column) + 'px ' + (-height * row) + 'px';
        }

        function play(next) {
          if (next === state && !looking) return;
          clearTimeout(timer);
          clearTimeout(gazeTimer);
          looking = false;
          state = next;
          const [row, count, delay] = animations[next];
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
          if (reducedMotion.matches) {
            draw(row, 0);
            if (once.has(next)) timer = setTimeout(() => play(statusState), count * delay);
          } else {
            step();
          }
        }

        const status = ctx.uiSession.sessionStatus;
        const sessions = ctx.sessions.list;
        function syncStatus() {
          const active = Object.values(sessions.getSnapshot().byId)
            .find(session => (session.retainedBy.mainView ?? 0) > 0);
          const next = status.getSnapshot().get(active?.id);
          const completed = active?.id && lastStatus?.id === active.id &&
            lastStatus.running && next?.running === false;
          const failed = next?.completionFailed &&
            (lastStatus?.id !== active?.id || !lastStatus?.failed);
          lastStatus = { id: active?.id, running: next?.running, failed: next?.completionFailed };
          const previous = statusState;
          statusState = next?.pendingInteraction ? 'waiting' : next?.running ? 'working' : 'idle';
          if (drag) return;
          if (statusState === 'idle' && (failed || completed)) {
            play(failed ? 'failed' : 'review');
          } else if (statusState !== previous) {
            play(statusState);
          }
        }

        window.addEventListener('pointermove', event => {
          if (drag || state !== 'idle' || reducedMotion.matches || event.pointerType !== 'mouse') return;
          const bounds = pet.getBoundingClientRect();
          const dx = event.clientX - (bounds.left + width / 2);
          const dy = event.clientY - (bounds.top + height * 0.38);
          if (Math.hypot(dx, dy) < 8 || Math.hypot(dx, dy) > 290) return;
          const index = (Math.round(Math.atan2(dx, -dy) * 8 / Math.PI) + 16) % 16;
          clearTimeout(timer);
          clearTimeout(gazeTimer);
          looking = true;
          draw(9 + Math.floor(index / 8), index % 8);
          gazeTimer = setTimeout(() => play(statusState), 550);
        }, { passive: true, signal });

        function moveTo(left, top) {
          pet.style.right = 'auto';
          pet.style.bottom = 'auto';
          pet.style.left = Math.max(0, Math.min(left, window.innerWidth - width)) + 'px';
          pet.style.top = Math.max(0, Math.min(top, window.innerHeight - height)) + 'px';
        }

        pet.addEventListener('pointerdown', event => {
          if (event.button !== 0 || drag) return;
          const bounds = pet.getBoundingClientRect();
          drag = {
            id: event.pointerId, startX: event.clientX, startY: event.clientY,
            offsetX: event.clientX - bounds.left, offsetY: event.clientY - bounds.top,
            lastX: event.clientX, moved: false,
          };
          ignoreClick = false;
          pet.setPointerCapture(event.pointerId);
        }, { signal });
        pet.addEventListener('pointermove', event => {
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
          if (ignoreClick || event.type !== 'pointerup') play(statusState);
        }
        for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
          pet.addEventListener(type, finishDrag, { signal });
        }
        pet.addEventListener('click', () => {
          if (ignoreClick) {
            ignoreClick = false;
            return;
          }
          play('wave');
        }, { signal });
        pet.addEventListener('dblclick', () => play('jump'), { signal });
        window.addEventListener('resize', () => {
          if (!pet.style.left) return;
          const bounds = pet.getBoundingClientRect();
          moveTo(bounds.left, bounds.top);
        }, { signal });
        reducedMotion.addEventListener('change', () => {
          const previous = state;
          state = '';
          play(previous);
        }, { signal });

        document.body.append(pet);
        play('idle');
        syncStatus();
        const offSessions = sessions.subscribe(syncStatus);
        const offStatus = status.subscribe(syncStatus);
        return () => {
          offSessions();
          offStatus();
          listeners.abort();
          clearTimeout(timer);
          clearTimeout(gazeTimer);
          pet.remove();
        };
      }, 'mount 小可爱');
    }

    return {
      name: 'xiaokeai-pet',
      inject: ['sessions', 'uiSession', 'uiSession.sessionStatus'],
      apply,
    };
  },
});
