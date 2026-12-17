    // React Wrapper for the Composer Christmas Sandbox Stage
    function ChristmasStage({ store }) {
      const [snap, setSnap] = React.useState(() => store.getSnapshot());
      const [dimmed, setDimmed] = React.useState(false);
      const [snowPct, setSnowPct] = React.useState(22);

      const innerRef = React.useRef(null);
      const canvasRef = React.useRef(null);
      const worldRef = React.useRef(null);
      const snapRef = React.useRef(snap);
      snapRef.current = snap;

      React.useEffect(() => store.subscribe(setSnap), [store]);

      React.useEffect(() => {
        if (worldRef.current) {
          worldRef.current.setSessionStatus(snap.sessionStatus);
        }
      }, [snap.sessionStatus]);

      // Focus auto-dim when typing in composer
      React.useEffect(() => {
        function isComposerInput(target) {
          if (!target || !(target instanceof HTMLElement)) return false;
          return target.tagName === 'TEXTAREA' || target.isContentEditable;
        }
        const onFocusIn = (e) => {
          if (snapRef.current.config.focusAutoDim && isComposerInput(e.target)) setDimmed(true);
        };
        const onFocusOut = (e) => {
          if (isComposerInput(e.target)) setDimmed(false);
        };
        document.addEventListener('focusin', onFocusIn, true);
        document.addEventListener('focusout', onFocusOut, true);
        return () => {
          document.removeEventListener('focusin', onFocusIn, true);
          document.removeEventListener('focusout', onFocusOut, true);
        };
      }, []);

      // Mount sandbox engine & 60fps Canvas loop
      const active = isChristmasActive(snap.config) && snap.config.composerStageEnabled;

      React.useEffect(() => {
        if (!active) return;
        preloadStageImages();
        const inner = innerRef.current;
        const canvas = canvasRef.current;
        if (!inner || !canvas) return;

        const initW = inner.clientWidth || 680;
        const world = new ChristmasSandboxWorld(
          initW,
          360,
          () => snapRef.current.config,
          {
            onSummonSanta: () => store.triggerSanta('auto'),
            onSnowMeter: (pct) => setSnowPct(pct),
          }
        );
        worldRef.current = world;

        const ro = typeof ResizeObserver !== 'undefined'
          ? new ResizeObserver((entries) => {
              for (const entry of entries) {
                if (entry.contentRect.width > 0) world.resize(entry.contentRect.width);
              }
            })
          : null;
        if (ro) ro.observe(inner);

        const offEvents = store.onEvent((type, payload) => {
          if (type === 'trigger_snowball_fight') world.triggerManualSnowballFight();
          else if (type === 'trigger_plow') world.triggerManualPlow(payload?.livery);
          else if (type === 'trigger_build_snowman') world.triggerManualBuildSnowman();
          else if (type === 'shake_snow') world.triggerShakeSnow();
          else if (type === 'drop_stage_gifts') world.dropStageGifts(payload?.count || 2);
        });

        let raf = 0;
        let lastTs = performance.now();

        function frame(now) {
          const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
          lastTs = now;

          const cw = inner.clientWidth || world.stageW;
          if (Math.abs(cw - world.stageW) > 2) world.resize(cw);

          const dpr = Math.min(2, window.devicePixelRatio || 1);
          const targetW = Math.round(world.W * dpr);
          const targetH = Math.round(world.H * dpr);
          if (canvas.width !== targetW || canvas.height !== targetH) {
            canvas.width = targetW;
            canvas.height = targetH;
          }

          if (!document.hidden) {
            world.step(dt);
          }
          const ctx = canvas.getContext('2d');
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          world.draw(ctx);

          raf = requestAnimationFrame(frame);
        }

        raf = requestAnimationFrame(frame);
        return () => {
          cancelAnimationFrame(raf);
          offEvents();
          if (ro) ro.disconnect();
          worldRef.current = null;
        };
      }, [active, store]);

      if (!active) return null;

      const onPointerDown = (e) => {
        if (e.button !== 0 || !worldRef.current || !innerRef.current) return;
        const rect = innerRef.current.getBoundingClientRect();
        const hit = worldRef.current.onPointerDown(e.clientX, e.clientY, rect);
        if (hit) {
          e.currentTarget.setPointerCapture(e.pointerId);
        }
      };

      const onPointerMove = (e) => {
        if (!worldRef.current || !innerRef.current) return;
        const rect = innerRef.current.getBoundingClientRect();
        if (worldRef.current.dragTarget) {
          worldRef.current.onPointerMove(e.clientX, e.clientY, rect);
          innerRef.current.style.cursor = 'grabbing';
        } else if (snapRef.current.config.stageInteractive) {
          const pt = worldRef.current.canvasPointFromEvent(e.clientX, e.clientY, rect);
          const hit = worldRef.current.findHit(pt.x, pt.y);
          innerRef.current.style.cursor = hit ? 'grab' : 'default';
        }
      };

      const onPointerUp = (e) => {
        if (!worldRef.current) return;
        if (worldRef.current.dragTarget) {
          worldRef.current.onPointerUp();
          if (innerRef.current) innerRef.current.style.cursor = 'default';
          try { e.currentTarget.releasePointerCapture(e.pointerId); } catch {}
        }
      };

      return h(
        'div',
        {
          className: 'xka-stage-outer' + (dimmed ? ' xka-dimmed' : ''),
          'data-xiaokeai-christmas-stage': 'true',
        },
        h(
          'div',
          {
            ref: innerRef,
            className: 'xka-stage-inner',
            onPointerDown,
            onPointerMove,
            onPointerUp,
            onPointerCancel: onPointerUp,
          },
          h('canvas', {
            ref: canvasRef,
            className: 'xka-sandbox-canvas xka-pixel',
          }),
          h('div', { className: 'xka-stage-meter' }, `❄️ 积雪 ${snowPct}% · 可拖拽伙伴与道具`)
        )
      );
    }
