    function createPetStore() {
      let state = {
        config: loadLocalConfig(),
        platform: navigator.platform || '',
        nativeSupported: false,
        nativeRunning: false,
        nativeError: null,
        hostConnected: false,
        sessionStatus: 'idle',
      };
      const listeners = new Set();
      const eventHandlers = new Set();
      let sse = null;
      let disposed = false;

      function emit() {
        for (const fn of listeners) {
          try { fn(state); } catch {}
        }
      }

      function emitEvent(type, payload) {
        for (const fn of eventHandlers) {
          try { fn(type, payload); } catch {}
        }
      }

      function applyHostPayload(payload) {
        if (!payload || !payload.config) return;
        state = {
          ...state,
          config: {
            ...DEFAULT_CONFIG,
            ...payload.config,
            enabledBuddies: Array.isArray(payload.config.enabledBuddies)
              ? payload.config.enabledBuddies
              : DEFAULT_CONFIG.enabledBuddies,
          },
          platform: payload.platform ?? state.platform,
          nativeSupported: Boolean(payload.nativeSupported),
          nativeRunning: Boolean(payload.nativeRunning),
          nativeError: payload.nativeError ?? null,
          hostConnected: true,
        };
        saveLocalConfig(state.config);
        emit();
      }

      async function fetchState() {
        try {
          const res = await fetch(API_BASE + '/state', { credentials: 'same-origin' });
          if (!res.ok) return;
          const data = await res.json();
          if (!disposed) applyHostPayload(data);
        } catch {}
      }

      function connectSSE() {
        if (disposed || typeof EventSource === 'undefined') return;
        try {
          sse = new EventSource(API_BASE + '/events', { withCredentials: true });
          sse.addEventListener('config', (ev) => {
            try { applyHostPayload(JSON.parse(ev.data)); } catch {}
          });
          sse.addEventListener('reset_position', () => emitEvent('reset_position', {}));
          sse.addEventListener('santa_flyover', (ev) => {
            try { emitEvent('santa_flyover', JSON.parse(ev.data)); } catch {}
            setTimeout(() => emitEvent('drop_stage_gifts', { count: 2 }), 1800);
          });
          sse.addEventListener('stage_action', (ev) => {
            try {
              const data = JSON.parse(ev.data);
              if (data?.action) emitEvent(data.action, data);
            } catch {}
          });
        } catch {}
      }

      async function patchConfig(partial) {
        const nextCfg = { ...state.config, ...partial };
        state = { ...state, config: nextCfg };
        saveLocalConfig(nextCfg);
        emit();
        try {
          const res = await fetch(API_BASE + '/config', {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(partial),
          });
          if (res.ok) {
            const data = await res.json();
            if (!disposed) applyHostPayload(data);
          }
        } catch {}
      }

      function setSessionStatus(nextStatus) {
        if (state.sessionStatus === nextStatus) return;
        state = { ...state, sessionStatus: nextStatus };
        emit();
        if (state.hostConnected) {
          fetch(API_BASE + '/status', {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ state: nextStatus }),
          }).catch(() => {});
        }
      }

      async function triggerSanta(direction = 'auto') {
        if (isReducedMotion(state.config)) {
          showToast('🎅 圣诞小可爱祝你圣诞快乐！（当前已开启减少动态效果）');
          return;
        }
        let nativeTriggered = false;
        if (state.hostConnected && state.config.santaFullscreenNative && state.nativeSupported) {
          try {
            const res = await fetch(API_BASE + '/santa', {
              method: 'POST',
              credentials: 'same-origin',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ direction }),
            });
            if (res.ok) {
              const data = await res.json();
              nativeTriggered = Boolean(data.nativeTriggered);
            }
          } catch {}
        }
        // Also drop 2–3 festive gifts into the composer stage for buddies to chase!
        setTimeout(() => emitEvent('drop_stage_gifts', { count: 2 }), 1800);
        if (nativeTriggered) {
          showToast('🎅 圣诞小可爱已驾驯鹿雪橇飞跃 macOS 全屏！', 2800);
        } else {
          emitEvent('in_window_santa', { direction });
        }
      }

      function triggerSnowballFight() {
        emitEvent('trigger_snowball_fight', {});
      }

      function triggerBuildSnowman() {
        emitEvent('trigger_build_snowman', {});
      }

      function triggerPlow(livery) {
        emitEvent('trigger_plow', { livery: livery || state.config.plowLivery });
      }

      function shakeSnow() {
        emitEvent('shake_snow', {});
      }

      async function resetPosition() {
        emitEvent('reset_position', {});
        try {
          const res = await fetch(API_BASE + '/reset-position', {
            method: 'POST',
            credentials: 'same-origin',
          });
          if (res.ok) {
            const data = await res.json();
            if (!disposed) applyHostPayload(data);
          }
        } catch {}
      }

      fetchState();
      connectSSE();

      return {
        getSnapshot: () => state,
        subscribe: (fn) => {
          listeners.add(fn);
          return () => listeners.delete(fn);
        },
        onEvent: (fn) => {
          eventHandlers.add(fn);
          return () => eventHandlers.delete(fn);
        },
        patchConfig,
        setSessionStatus,
        triggerSanta,
        triggerSnowballFight,
        triggerBuildSnowman,
        triggerPlow,
        shakeSnow,
        resetPosition,
        dispose: () => {
          disposed = true;
          if (sse) { sse.close(); sse = null; }
          listeners.clear();
          eventHandlers.clear();
        },
      };
    }
