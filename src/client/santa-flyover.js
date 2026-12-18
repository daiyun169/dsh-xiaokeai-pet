    // Fullscreen Santa Sleigh Flyover (In-Window mode with clickable gifts)
    function mountSantaOverlay(store) {
      let running = false;
      let rafId = 0;
      let overlayEl = null;
      let giftButtons = [];
      let autoTimer = null;
      let lastSantaAt = 0;

      function loadImage(src) {
        return new Promise((resolve) => {
          const img = new Image();
          img.onload = () => resolve(img);
          img.onerror = () => resolve(null);
          img.src = src;
        });
      }

      const imgsPromise = Promise.all([
        loadImage(A.santaSleigh),
        loadImage(A.star),
        loadImage(A.snowflake),
      ]);

      function cleanupOverlay() {
        cancelAnimationFrame(rafId);
        running = false;
        for (const g of giftButtons) g.el.remove();
        giftButtons = [];
        if (overlayEl) {
          overlayEl.remove();
          overlayEl = null;
        }
      }

      async function playInWindowFlyover(direction = 'auto') {
        if (running) return;
        running = true;
        lastSantaAt = Date.now();

        const [sleighImg, starImg, snowImg] = await imgsPromise;
        const giftSrcs = [A.giftRed, A.giftGreen, A.giftGold];
        if (!running) return;

        overlayEl = document.createElement('div');
        overlayEl.className = 'xka-santa-overlay';
        const canvas = document.createElement('canvas');
        canvas.className = 'xka-santa-canvas';
        overlayEl.appendChild(canvas);
        document.body.appendChild(overlayEl);

        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const W = window.innerWidth;
        const H = window.innerHeight;
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
        const ctx = canvas.getContext('2d');
        ctx.scale(dpr, dpr);
        ctx.imageSmoothingEnabled = false;

        const ltr = direction === 'rtl' ? false : direction === 'ltr' ? true : Math.random() > 0.5;
        const duration = 7.0;
        let elapsed = 0;
        let lastTs = performance.now();
        let nextGiftAt = 0.85;
        let frameCounter = 0;
        const particles = [];

        for (let i = 0; i < 24; i++) {
          particles.push({
            kind: 'snow',
            x: Math.random() * W,
            y: Math.random() * H * 0.5,
            vx: (Math.random() - 0.5) * 40,
            vy: 55 + Math.random() * 65,
            size: 12 + Math.random() * 14,
            rot: Math.random() * Math.PI * 2,
            vr: (Math.random() - 0.5) * 2.2,
            life: 0,
            maxLife: 4.5 + Math.random() * 2.5,
          });
        }

        function sleighPos(t) {
          const margin = 280;
          const x0 = ltr ? -margin : W + margin;
          const x1 = ltr ? W + margin : -margin;
          const x = x0 + (x1 - x0) * t;
          const baseY = H * 0.25;
          const arc = -Math.sin(t * Math.PI) * (H * 0.12);
          const bob = Math.sin(t * Math.PI * 5) * 14;
          const y = baseY + arc + bob;

          const t2 = Math.min(1, t + 0.005);
          const x2 = x0 + (x1 - x0) * t2;
          const y2 = baseY - Math.sin(t2 * Math.PI) * (H * 0.12) + Math.sin(t2 * Math.PI * 5) * 14;
          const angle = Math.max(-0.18, Math.min(0.18, Math.atan2(y2 - y, Math.abs(x2 - x)) * 0.6));
          return { x, y, angle: ltr ? angle : -angle };
        }

        function spawnClickableGift(x, y) {
          const src = giftSrcs[Math.floor(Math.random() * giftSrcs.length)];
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'xka-gift-btn';
          btn.title = '点我拆开圣诞礼物！';
          const img = document.createElement('img');
          img.src = src;
          img.className = 'xka-pixel';
          img.style.width = '36px';
          img.style.height = 'auto';
          btn.appendChild(img);
          document.body.appendChild(btn);

          const g = {
            el: btn,
            x,
            y,
            vx: (ltr ? 24 : -24) + (Math.random() - 0.5) * 28,
            vy: 68 + Math.random() * 34,
            rot: (Math.random() - 0.5) * 0.4,
            vr: (Math.random() - 0.5) * 1.4,
            life: 0,
            maxLife: 4.4,
            clicked: false,
          };
          btn.onclick = () => {
            g.clicked = true;
            btn.remove();
            showToast(WISHES[Math.floor(Math.random() * WISHES.length)]);
          };
          giftButtons.push(g);
        }

        function tick(now) {
          if (!running) return;
          const dt = Math.min(0.05, (now - lastTs) / 1000);
          lastTs = now;
          elapsed += dt;
          frameCounter += 1;

          ctx.clearRect(0, 0, W, H);
          const t = elapsed / duration;

          if (t <= 1) {
            const pos = sleighPos(t);
            const tailX = pos.x + (ltr ? -85 : 85);
            if (frameCounter % 2 === 0) {
              particles.push({
                kind: 'star',
                x: tailX + (Math.random() - 0.5) * 32,
                y: pos.y + (Math.random() - 0.5) * 28,
                vx: (ltr ? -50 : 50) + (Math.random() - 0.5) * 30,
                vy: (Math.random() - 0.3) * 35,
                size: 13 + Math.random() * 14,
                rot: Math.random() * Math.PI * 2,
                vr: (Math.random() - 0.5) * 5,
                life: 0,
                maxLife: 0.75 + Math.random() * 0.65,
              });
            }
            if (frameCounter % 5 === 0) {
              particles.push({
                kind: 'snow',
                x: Math.random() * W,
                y: -18,
                vx: (ltr ? 24 : -24) + (Math.random() - 0.5) * 28,
                vy: 65 + Math.random() * 65,
                size: 12 + Math.random() * 14,
                rot: 0,
                vr: (Math.random() - 0.5) * 2,
                life: 0,
                maxLife: 4.5 + Math.random() * 2,
              });
            }
            if (elapsed >= nextGiftAt && t > 0.12 && t < 0.86) {
              nextGiftAt += 0.78 + Math.random() * 0.45;
              spawnClickableGift(pos.x + (ltr ? -32 : 32), pos.y + 18);
            }
          }

          for (let i = particles.length - 1; i >= 0; i--) {
            const p = particles[i];
            p.life += dt;
            if (p.life >= p.maxLife || p.y > H + 50) {
              particles.splice(i, 1);
              continue;
            }
            p.x += (p.vx + (p.kind === 'snow' ? Math.sin(p.life * 2.5) * 18 : 0)) * dt;
            p.y += p.vy * dt;
            p.rot += p.vr * dt;

            const prog = p.life / p.maxLife;
            const alpha = Math.min(1, p.life * 4) * (prog > 0.7 ? Math.max(0, 1 - (prog - 0.7) / 0.3) : 1);
            const img = p.kind === 'star' ? starImg : snowImg;
            if (!img) continue;
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.translate(p.x, p.y);
            ctx.rotate(p.rot);
            ctx.drawImage(img, -p.size / 2, -p.size / 2, p.size, p.size * (img.height / img.width));
            ctx.restore();
          }

          for (let i = giftButtons.length - 1; i >= 0; i--) {
            const g = giftButtons[i];
            if (g.clicked) { giftButtons.splice(i, 1); continue; }
            g.life += dt;
            if (g.life >= g.maxLife || g.y > H + 40) {
              g.el.remove();
              giftButtons.splice(i, 1);
              continue;
            }
            g.vx *= 0.992;
            g.vy = Math.min(185, g.vy + 32 * dt);
            g.x += (g.vx + Math.sin(g.life * 3.2) * 18) * dt;
            g.y += g.vy * dt;
            g.rot += g.vr * dt;
            const prog = g.life / g.maxLife;
            const alpha = prog > 0.78 ? Math.max(0, 1 - (prog - 0.78) / 0.22) : 1;
            g.el.style.left = Math.round(g.x - 18) + 'px';
            g.el.style.top = Math.round(g.y - 18) + 'px';
            g.el.style.opacity = String(alpha);
            g.el.style.transform = `rotate(${g.rot.toFixed(2)}rad)`;
          }

          if (t <= 1 && sleighImg) {
            const pos = sleighPos(t);
            const drawW = Math.min(310, Math.max(215, W * 0.22));
            const drawH = drawW * (sleighImg.height / sleighImg.width);
            ctx.save();
            ctx.imageSmoothingEnabled = true;
            ctx.translate(pos.x, pos.y);
            ctx.rotate(pos.angle);
            if (!ltr) ctx.scale(-1, 1);
            ctx.drawImage(sleighImg, -drawW / 2, -drawH / 2, drawW, drawH);
            ctx.restore();
          }

          if (t > 1 && particles.length === 0 && giftButtons.length === 0) {
            cleanupOverlay();
            return;
          }
          rafId = requestAnimationFrame(tick);
        }

        rafId = requestAnimationFrame(tick);
      }

      function scheduleAutoSanta() {
        clearInterval(autoTimer);
        autoTimer = null;
        const cfg = store.getSnapshot().config;
        if (!isChristmasActive(cfg) || !cfg.santaEnabled) return;
        if (cfg.santaTriggerMode !== 'timer' && cfg.santaTriggerMode !== 'both') return;
        const intervalMs = Math.max(1, cfg.santaIntervalMinutes || 15) * 60_000;
        autoTimer = setInterval(() => {
          const cur = store.getSnapshot().config;
          if (!isChristmasActive(cur) || !cur.santaEnabled || isReducedMotion(cur)) return;
          if (document.hidden) return;
          if (Date.now() - lastSantaAt < 45_000) return;
          lastSantaAt = Date.now();
          store.triggerSanta('auto');
        }, intervalMs);
      }

      const offEvents = store.onEvent((type, payload) => {
        if (type === 'in_window_santa') {
          playInWindowFlyover(payload?.direction || 'auto');
        }
      });

      let lastTimerKey = '';
      const offStore = store.subscribe((snap) => {
        const c = snap.config;
        const key = `${c.christmasMode}|${c.santaEnabled}|${c.santaTriggerMode}|${c.santaIntervalMinutes}`;
        if (key !== lastTimerKey) {
          lastTimerKey = key;
          scheduleAutoSanta();
        }
      });

      scheduleAutoSanta();

      return {
        maybeTriggerOnCompletion: () => {
          const cfg = store.getSnapshot().config;
          if (!isChristmasActive(cfg) || !cfg.santaEnabled || isReducedMotion(cfg)) return;
          if (cfg.santaTriggerMode !== 'completion' && cfg.santaTriggerMode !== 'both') return;
          if (Date.now() - lastSantaAt < 90_000) return;
          lastSantaAt = Date.now();
          store.triggerSanta('auto');
        },
        dispose: () => {
          clearInterval(autoTimer);
          offEvents();
          offStore();
          cleanupOverlay();
        },
      };
    }
