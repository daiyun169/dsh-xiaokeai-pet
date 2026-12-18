    // Xiaokeai full-frame spritesheet animation specs (matches 8x11 xiaokeai-christmas-sheet.png)
    const XKA_SHEET_ANIMS = {
      idle:    { row: 0, count: 6, delay: 0.160 },
      right:   { row: 1, count: 8, delay: 0.088 },
      left:    { row: 2, count: 8, delay: 0.088 },
      wave:    { row: 3, count: 4, delay: 0.125 },
      jump:    { row: 4, count: 5, delay: 0.115 },
      failed:  { row: 5, count: 8, delay: 0.140 },
      waiting: { row: 6, count: 6, delay: 0.170 },
      working: { row: 7, count: 6, delay: 0.130 },
      review:  { row: 8, count: 6, delay: 0.145 },
    };

    // Unified 60fps 7-Character + Movable Physics Props Christmas Sandbox World
    // Background dynamic snowdrift accumulates behind actors; all actors & props move smoothly on the flat composer top edge!
    class ChristmasSandboxWorld {
      constructor(stageWidth, height, getConfig, callbacks) {
        this.padX = 90; // Horizontal cliff drop zone on BOTH left & right sides of composer!
        this.stageW = Math.max(260, stageWidth);
        this.W = this.stageW + this.padX * 2;
        this.H = height; // 360px canvas: 0..200 above composer top edge, 200..360 side cliff drop zone!
        this.platLeft = this.padX;
        this.platRight = this.padX + this.stageW;
        this.groundBaseY = 197; // Flat top edge of chat composer window!
        this.dropFloorY = height - 16; // Bottom recovery floor of side cliff drop zone
        this.getConfig = getConfig;
        this.cb = callbacks; // { onSummonSanta, onSnowMeter }

        this.snowMap = new SnowHeightmap(this.stageW, getConfig().snowMaxDepth, this.padX);
        this.plow = new SnowplowController();

        this.time = 0;
        this.gravity = 560;
        this.flakes = [];
        this.snowballs = [];
        this.particles = [];
        this.bubbles = [];
        this.cannons = [];
        this.props = [];
        this.buddies = [];

        this.dragTarget = null;
        this.chimneyTimer = 4;
        this.chimneyUp = false;
        this.meterAcc = 0;
        this.lastBuddyKey = '';
        this.lastRichness = '';
        this.sessionStatus = 'idle';
        this.pendingPlow = null; // { livery, dir, boardX } while Xiaokeai runs to board the snowplow!

        this.initProps(getConfig());
        this.syncBuddies(getConfig());
      }

      isOnPlatform(x) {
        return x >= this.platLeft - 6 && x <= this.platRight + 6;
      }

      platformX(frac) {
        return this.platLeft + Math.max(26, Math.min(this.stageW - 26, this.stageW * frac));
      }

      // Flat composer top edge for crisp grounded running & prop placement!
      floorY() {
        return this.groundBaseY;
      }

      // Snow surface Y strictly for snowflake landing & accumulation
      snowSurfaceYAt(x) {
        return this.groundBaseY - this.snowMap.heightAt(x);
      }

      resize(newStageWidth) {
        const sw = Math.max(260, Math.round(newStageWidth));
        if (Math.abs(sw - this.stageW) < 2) return;
        const ratio = sw / this.stageW;
        this.stageW = sw;
        this.W = sw + this.padX * 2;
        this.platLeft = this.padX;
        this.platRight = this.padX + sw;
        this.snowMap.originX = this.padX;
        this.snowMap.resize(sw, false);
        for (const p of this.props) {
          const rel = p.x - this.padX;
          p.x = this.padX + Math.max(24, Math.min(sw - 24, rel * ratio));
          if (!p.airborne) p.y = this.floorY();
        }
        for (const b of this.buddies) {
          const rel = b.x - this.padX;
          b.x = this.padX + Math.max(22, Math.min(sw - 22, rel * ratio));
          if (!b.airborne && !b.perchTree) b.y = this.floorY();
        }
      }

      setSessionStatus(st) {
        const prev = this.sessionStatus;
        this.sessionStatus = st;
        if (st === 'review' && prev !== 'review') {
          const xka = this.buddies.find((b) => b.isXiaokeai);
          if (xka && !xka.airborne && !xka.hiddenDriving) {
            xka.vy = -205;
            xka.airborne = true;
            xka.sheetAnim = 'jump';
            xka.sheetFrame = 0;
            this.addBubble(xka.x, xka.y - 56, '任务完成! ✨');
            this.spawnParticles(xka.x, xka.y - 26, 'star', 8);
          }
        }
      }

      initProps(cfg) {
        const rich = cfg.stageRichness || 'standard';
        this.lastRichness = rich;
        const compact = this.stageW < 480;
        const props = [];

        const makeProp = (id, type, src, xFrac, hPx, opts = {}) => {
          const x = this.platformX(xFrac);
          return {
            id,
            type,
            src,
            x,
            y: this.floorY(),
            vx: 0,
            vy: 0,
            rot: 0,
            vRot: 0,
            hPx,
            wPx: opts.wPx || hPx * 0.72,
            scale: 1,
            jellyT: 0,
            airborne: false,
            draggable: opts.draggable !== false,
            canKick: Boolean(opts.canKick),
            canPerch: Boolean(opts.canPerch),
            giftsHung: 0,
            clickable: Boolean(opts.clickable),
            ...opts,
          };
        };

        props.push(makeProp('tree-main', 'tree', A.tree, compact ? 0.89 : 0.91, 62, {
          wPx: 42, canKick: true, canPerch: true, clickable: true,
        }));
        props.push(makeProp('snow-fort', 'fort', A.snowFort, compact ? 0.10 : 0.11, 34, {
          wPx: 42, clickable: true,
        }));
        props.push(makeProp('snowman-init', 'snowman', A.snowmanGreen, 0.72, 44, {
          wPx: 30, clickable: true,
        }));

        if (rich !== 'minimal' && !compact) {
          props.push(makeProp('lamppost', 'lamppost', A.lamppost, 0.045, 56, { wPx: 24, draggable: true }));
          props.push(makeProp('xmas-sign', 'sign', A.xmasSign, 0.21, 30, { wPx: 24, draggable: true }));
          props.push(makeProp('jingle-bell', 'bell', A.jingleBell, 0.81, 24, { wPx: 22, clickable: true, draggable: true }));
        }

        if (rich === 'rich' && !compact) {
          props.push(makeProp('tree-left', 'tree', A.tree, 0.30, 52, {
            wPx: 36, canKick: true, canPerch: true, clickable: true,
          }));
          props.push(makeProp('hot-cocoa', 'cocoa', A.hotCocoa, 0.25, 22, { wPx: 18, draggable: true }));
        }

        this.props = props;
      }

      syncBuddies(cfg) {
        const enabledIds = Array.isArray(cfg.enabledBuddies) ? cfg.enabledBuddies : ALL_BUDDY_IDS;
        const key = enabledIds.join(',');
        if (key === this.lastBuddyKey && this.buddies.length > 0) return;
        this.lastBuddyKey = key;

        const existingMap = new Map(this.buddies.map((b) => [b.id, b]));
        const nextList = [];

        const prevXka = existingMap.get('xiaokeai');
        nextList.push(prevXka || this.createActor({
          id: 'xiaokeai',
          label: '小可爱',
          isXiaokeai: true,
          src: A.uWave,
          height: 58, // Crisp size matching 96x104 spritesheet proportions cleanly
          speed: 74,  // Natural smooth running pace matching 8-frame run cycle!
          cheeky: 0.72,
          x: this.platformX(0.44),
        }));

        const maxBuddies = this.stageW < 460 ? 3 : 6;
        const activeDefs = BUDDY_DEFS.filter((d) => enabledIds.includes(d.id)).slice(0, maxBuddies);
        activeDefs.forEach((def, idx) => {
          const prev = existingMap.get(def.id);
          if (prev) {
            nextList.push(prev);
          } else {
            const frac = 0.16 + ((idx + 1) / (activeDefs.length + 1)) * 0.68;
            nextList.push(this.createActor({
              id: def.id,
              label: def.label,
              isXiaokeai: false,
              src: def.src,
              height: def.height,
              speed: def.speed,
              cheeky: def.cheeky,
              x: this.platformX(frac),
            }));
          }
        });

        this.buddies = nextList;
      }

      createActor(opts) {
        const x = Math.max(this.platLeft + 28, Math.min(this.platRight - 28, opts.x));
        return {
          id: opts.id,
          label: opts.label,
          isXiaokeai: Boolean(opts.isXiaokeai),
          baseSrc: opts.src,
          specialPose: null, // e.g., A.uPush / A.uBuild during snowman building
          specialTimer: 0,
          sheetAnim: 'idle',
          sheetFrame: 0,
          sheetAcc: 0,
          height: opts.height,
          width: opts.height * 0.82,
          speed: opts.speed,
          cheeky: opts.cheeky || 0.65,
          x,
          y: this.floorY(),
          vx: 0,
          vy: 0,
          dir: Math.random() > 0.5 ? 1 : -1,
          airborne: false,
          hasParachute: false,
          fallingOffEdge: false,
          cliffDecided: false,
          recoveringFromCliff: false,
          cliffWait: 0,
          cliffCd: 4 + Math.random() * 8,
          perchTree: null,
          perchTimer: 0,
          jellyT: 0,
          rot: 0,
          walkPhase: Math.random() * 6.28,
          state: 'walk', // 'walk' | 'idle' | 'build_roll' | 'perch' | 'board_plow'
          stateTimer: 1.8 + Math.random() * 2.6,
          actionCd: 2.5 + Math.random() * 4.5,
          treeCd: 4 + Math.random() * 6,
          cannonCd: 10 + Math.random() * 10,
          rollingBall: null,
          throwSeq: null, // Realistic side-profile 3-phase throw: { t, dur, releaseAt, released, targetX, targetY }
          hiddenDriving: false,
        };
      }

      addBubble(x, y, text) {
        if (this.bubbles.some((b) => b.text === text && b.life < 1.3)) return;
        const clampedX = Math.max(54, Math.min(this.W - 54, x));
        let targetY = Math.max(24, y);
        if (this.bubbles.some((b) => Math.abs(b.x - clampedX) < 95 && Math.abs(b.y - targetY) < 22)) {
          targetY = Math.max(20, targetY - 24);
        }
        this.bubbles.push({
          x: clampedX,
          y: targetY,
          text,
          life: 0,
          maxLife: 2.0,
        });
        if (this.bubbles.length > 3) this.bubbles.shift();
      }

      spawnParticles(x, y, kind, count = 6, extra = {}) {
        for (let i = 0; i < count; i++) {
          const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.6;
          const spd = (extra.speed || 55) * (0.55 + Math.random() * 0.75);
          this.particles.push({
            kind,
            x,
            y,
            vx: extra.vx !== undefined ? extra.vx + (Math.random() - 0.5) * 40 : Math.cos(ang) * spd,
            vy: extra.vy !== undefined ? extra.vy + (Math.random() - 0.5) * 35 : Math.sin(ang) * spd - 35,
            size: extra.size || (kind === 'star' ? 11 + Math.random() * 5 : 8 + Math.random() * 5),
            rot: Math.random() * 6.28,
            vr: (Math.random() - 0.5) * 5,
            life: 0,
            maxLife: extra.maxLife || (0.65 + Math.random() * 0.45),
            src: extra.src || null,
          });
        }
      }

      dropStageGifts(count = 2) {
        const giftSrcs = [A.giftRed, A.giftGreen, A.giftGold];
        for (let i = 0; i < count; i++) {
          if (this.props.filter((p) => p.type === 'gift').length >= 4) break;
          const x = this.platLeft + 60 + Math.random() * Math.max(40, this.stageW - 120);
          this.props.push({
            id: 'gift-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
            type: 'gift',
            src: giftSrcs[Math.floor(Math.random() * giftSrcs.length)],
            x,
            y: 26 + Math.random() * 35,
            vx: (Math.random() - 0.5) * 36,
            vy: 30,
            rot: (Math.random() - 0.5) * 0.5,
            vRot: (Math.random() - 0.5) * 2.4,
            hPx: 22,
            wPx: 22,
            scale: 1,
            jellyT: 0,
            airborne: true,
            draggable: true,
            clickable: true,
            claimed: false,
          });
        }
      }

      // Initiate realistic side-profile snowball throw (wind-up -> release -> follow-through)
      startRealisticThrow(actor, targetX, targetY) {
        actor.dir = targetX >= actor.x ? 1 : -1;
        actor.throwSeq = {
          t: 0,
          dur: 0.64,
          releaseAt: 0.30,
          released: false,
          targetX,
          targetY,
        };
        actor.state = 'idle';
        actor.stateTimer = 0.72;
      }

      launchSnowball(fromX, fromY, toX, toY, shooterId, giant = false) {
        const dx = toX - fromX;
        const dy = toY - fromY;
        const flightT = Math.max(0.42, Math.min(0.85, Math.abs(dx) / 380 + 0.25));
        const vx = dx / flightT;
        const vy = (dy - 0.5 * this.gravity * flightT * flightT) / flightT;
        this.snowballs.push({
          x: fromX,
          y: fromY,
          vx,
          vy,
          r: giant ? 7.5 : 4.8,
          shooterId,
          giant,
        });
      }

      deployCannon(buddy, targetX, targetY) {
        const dir = targetX >= buddy.x ? 1 : -1;
        buddy.dir = dir;
        const cx = Math.max(this.platLeft + 30, Math.min(this.platRight - 30, buddy.x + dir * 24));
        const cy = this.floorY();
        this.cannons.push({
          x: cx,
          y: cy,
          dir,
          recoil: 0,
          life: 0,
          maxLife: 2.3,
          fired: false,
          targetX,
          targetY,
          ownerId: buddy.id,
        });
        this.addBubble(buddy.x, buddy.y - 46, '雪球大炮发射! 💥');
        this.spawnParticles(cx, cy - 14, 'star', 5);
      }

      kickTree(buddy, tree) {
        if (!this.getConfig().propsMovable || tree.airborne) return;
        const kickDir = (tree.x < this.platformX(0.35)) ? 1 : (tree.x > this.platformX(0.65)) ? -1 : (buddy.dir || 1);
        buddy.dir = kickDir;
        buddy.vy = -135;
        buddy.airborne = true;
        buddy.jellyT = 0.45;

        tree.airborne = true;
        tree.vx = kickDir * (140 + Math.random() * 90);
        tree.vy = -(210 + Math.random() * 65);
        tree.vRot = kickDir * (5.5 + Math.random() * 3.5);
        tree.jellyT = 0.55;

        for (const other of this.buddies) {
          if (other.perchTree === tree) {
            other.perchTree = null;
            other.state = 'walk';
            other.airborne = true;
            other.vy = -150;
            other.vx = kickDir * 70;
            other.hasParachute = true;
          }
        }

        this.addBubble(buddy.x, buddy.y - 48, '看我一脚踢飞圣诞树! 🎄');
        this.spawnParticles(tree.x, tree.y - 30, 'star', 9);
        if (Math.random() < 0.65) this.dropStageGifts(1);
      }

      jumpOntoTree(buddy, tree) {
        if (tree.airborne) return;
        if (this.buddies.some((other) => other.perchTree === tree)) return;
        const perchY = tree.y - tree.hPx * tree.scale * 0.78;
        buddy.dir = tree.x >= buddy.x ? 1 : -1;
        buddy.x = tree.x;
        buddy.y = perchY;
        buddy.vx = 0;
        buddy.vy = 0;
        buddy.airborne = false;
        buddy.perchTree = tree;
        buddy.perchTimer = 3.4 + Math.random() * 2.4;
        buddy.state = 'perch';
        buddy.jellyT = 0.42;
        tree.jellyT = 0.38;
        this.addBubble(tree.x, perchY - 40, '跳上树顶看风景 ✨');
        this.spawnParticles(tree.x, perchY, 'star', 6);
      }

      spawnBuiltSnowman(x) {
        const existing = this.props.filter((p) => p.type === 'snowman');
        if (existing.length >= 2) {
          const old = existing[0];
          this.spawnParticles(old.x, old.y - 20, 'snow', 10);
          const idx = this.props.indexOf(old);
          if (idx >= 0) this.props.splice(idx, 1);
        }
        const src = Math.random() > 0.45 ? A.snowmanRedStar : A.snowmanGreen;
        const sx = Math.max(this.platLeft + 36, Math.min(this.platRight - 36, x));
        this.props.push({
          id: 'snowman-' + Date.now(),
          type: 'snowman',
          src,
          x: sx,
          y: this.floorY(),
          vx: 0,
          vy: 0,
          rot: 0,
          vRot: 0,
          hPx: 44,
          wPx: 30,
          scale: 1,
          jellyT: 0.55,
          airborne: false,
          draggable: true,
          clickable: true,
        });
        this.spawnParticles(sx, this.floorY() - 22, 'star', 9);
      }

      unwrapGift(gift, buddy) {
        if (gift.claimed) return;
        gift.claimed = true;
        const idx = this.props.indexOf(gift);
        if (idx >= 0) this.props.splice(idx, 1);

        const tree = this.props.find((p) => p.type === 'tree' && !p.airborne);
        if (tree && Math.random() < 0.5) {
          tree.giftsHung = (tree.giftsHung || 0) + 1;
          tree.src = A.treeLoaded;
          tree.scale = Math.min(1.16, 1 + tree.giftsHung * 0.04);
          tree.jellyT = 0.5;
          this.spawnParticles(tree.x, tree.y - 38, 'star', 10);
          this.addBubble(buddy.x, buddy.y - 46, '给圣诞树挂上礼物! 🎁');
        } else {
          const prizeSrcs = [A.prizeTeddy, A.prizeCandyCane, A.star, A.jingleBell];
          const pSrc = prizeSrcs[Math.floor(Math.random() * prizeSrcs.length)];
          this.particles.push({
            kind: 'prize',
            x: gift.x,
            y: gift.y - 14,
            vx: 0,
            vy: -36,
            size: 24,
            rot: 0,
            vr: 0.6,
            life: 0,
            maxLife: 1.85,
            src: pSrc,
          });
          this.spawnParticles(gift.x, gift.y - 12, 'heart', 5);
          this.addBubble(buddy.x, buddy.y - 46, '拆到圣诞礼物啦! 🎉');
        }
        buddy.vy = -165;
        buddy.airborne = true;
        buddy.jellyT = 0.45;
      }

      // Triggered from Settings or Right-Click Menu: ❄️ Snowball Fight
      triggerManualSnowballFight() {
        const active = this.buddies.filter((b) => !b.hiddenDriving);
        if (active.length < 2) {
          const b = active[0];
          if (b) {
            this.launchSnowball(this.platformX(0.12), this.floorY() - 20, b.x, b.y - 24, 'fort', false);
            this.addBubble(b.x, b.y - 54, '雪球大战开始! ❄️');
          }
          return;
        }
        const a = active[0];
        const b = active[1 + Math.floor(Math.random() * (active.length - 1))];
        this.addBubble(a.x, a.y - 56, '雪球大战开始! ❄️');
        this.startRealisticThrow(a, b.x, b.y - 22);
        setTimeout(() => {
          this.startRealisticThrow(b, a.x, a.y - 26);
          if (active.length > 2) {
            const c = active[active.length - 1];
            this.deployCannon(c, a.x, a.y - 22);
          }
        }, 720);
      }

      // Triggered from Settings or Right-Click Menu: ⛄ Build Snowman
      triggerManualBuildSnowman() {
        const candidates = this.buddies.filter((b) => !b.hiddenDriving && !b.airborne && !b.perchTree);
        const actor = candidates[Math.floor(Math.random() * candidates.length)];
        if (!actor) return;
        const midX = this.platformX(0.5);
        const targetX = Math.max(this.platLeft + 76, Math.min(this.platRight - 76, actor.x + (actor.x > midX ? -90 : 90)));
        actor.state = 'build_roll';
        actor.stateTimer = 2.6;
        actor.rollingBall = { r: 4.5, targetX };
        this.addBubble(actor.x, actor.y - 52, '滚雪球堆雪人啦 ⛄');
      }

      // Triggered from Settings, Right-Click Menu, or Snow Fullness: 🚜 Xiaokeai runs to board & drive Snowplow!
      triggerManualPlow(livery) {
        if (this.plow.isRunning() || this.pendingPlow) return;
        const xka = this.buddies.find((b) => b.isXiaokeai);
        const midX = this.platformX(0.5);
        const dir = xka && xka.x < midX ? 1 : -1;
        const boardX = dir > 0 ? this.platLeft + 44 : this.platRight - 44;

        if (xka && !xka.hiddenDriving && !xka.airborne) {
          xka.perchTree = null;
          xka.throwSeq = null;
          xka.rollingBall = null;
          xka.specialPose = null;
          xka.state = 'board_plow';
          this.pendingPlow = { livery, dir, boardX };
          this.addBubble(xka.x, xka.y - 56, '去开铲雪车咯! 🚜');
        } else {
          const started = this.plow.start(this.platLeft, this.platRight, livery, dir, (bx, by, txt) => this.addBubble(bx, by, txt));
          if (started && xka) xka.hiddenDriving = true;
        }
      }

      // Triggered from Settings or Right-Click Menu: 💨 Shake Snow
      triggerShakeSnow() {
        const samples = this.snowMap.clearAndSample();
        for (const s of samples) {
          this.spawnParticles(s.x, this.groundBaseY - s.h * 0.5, 'snow', 2, {
            vx: (Math.random() - 0.5) * 180,
            vy: -(120 + Math.random() * 140),
            maxLife: 1.1,
          });
        }
        this.addBubble(this.platformX(0.5), 110, '💨 抖落全部积雪!');
      }

      canvasPointFromEvent(clientX, clientY, rect) {
        const x = clientX - rect.left + this.padX;
        const y = 200 - (rect.bottom - clientY);
        return { x, y };
      }

      findHit(px, py) {
        for (let i = this.buddies.length - 1; i >= 0; i--) {
          const b = this.buddies[i];
          if (b.hiddenDriving) continue;
          const halfW = b.width * 0.62;
          if (px >= b.x - halfW && px <= b.x + halfW && py >= b.y - b.height - 6 && py <= b.y + 8) {
            return { kind: 'buddy', entity: b };
          }
        }
        for (let i = this.props.length - 1; i >= 0; i--) {
          const p = this.props[i];
          const halfW = (p.wPx * p.scale) * 0.62;
          const h = p.hPx * p.scale;
          if (px >= p.x - halfW && px <= p.x + halfW && py >= p.y - h - 6 && py <= p.y + 8) {
            return { kind: 'prop', entity: p };
          }
        }
        return null;
      }

      onPointerDown(clientX, clientY, rect) {
        const cfg = this.getConfig();
        if (!cfg.stageInteractive) return false;
        const pt = this.canvasPointFromEvent(clientX, clientY, rect);
        const hit = this.findHit(pt.x, pt.y);
        if (!hit) return false;
        if (hit.kind === 'prop' && !cfg.propsMovable && !hit.entity.clickable) return false;

        this.dragTarget = {
          kind: hit.kind,
          entity: hit.entity,
          startX: pt.x,
          startY: pt.y,
          offX: hit.entity.x - pt.x,
          offY: hit.entity.y - pt.y,
          lastX: pt.x,
          lastY: pt.y,
          vx: 0,
          vy: 0,
          moved: false,
          canDrag: hit.kind === 'buddy' ? cfg.propsMovable : (cfg.propsMovable && hit.entity.draggable),
        };
        if (hit.kind === 'buddy') {
          hit.entity.perchTree = null;
          hit.entity.hasParachute = false;
          hit.entity.fallingOffEdge = false;
          hit.entity.cliffDecided = false;
          hit.entity.recoveringFromCliff = false;
          hit.entity.throwSeq = null;
          hit.entity.jellyT = 0.4;
        }
        return true;
      }

      onPointerMove(clientX, clientY, rect) {
        if (!this.dragTarget) return;
        const pt = this.canvasPointFromEvent(clientX, clientY, rect);
        const d = this.dragTarget;
        if (!d.moved && Math.hypot(pt.x - d.startX, pt.y - d.startY) > 5) {
          if (!d.canDrag) return;
          d.moved = true;
          d.entity.airborne = true;
        }
        if (!d.moved) return;

        // Allow dragging all the way past the left/right edges so users can drop buddies off the cliff!
        const nx = Math.max(20, Math.min(this.W - 20, pt.x + d.offX));
        const ny = Math.max(32, Math.min(this.floorY(), pt.y + d.offY));
        d.vx = (nx - d.entity.x) * 28;
        d.vy = (ny - d.entity.y) * 28;
        d.entity.x = nx;
        d.entity.y = ny;
        d.entity.vx = 0;
        d.entity.vy = 0;
        d.entity.rot = Math.max(-0.38, Math.min(0.38, d.vx * 0.0012));
        d.entity.jellyT = 0.3;
        d.lastX = pt.x;
        d.lastY = pt.y;
      }

      onPointerUp() {
        const d = this.dragTarget;
        if (!d) return;
        this.dragTarget = null;
        const ent = d.entity;

        if (d.moved) {
          ent.vx = Math.max(-340, Math.min(340, d.vx));
          ent.vy = Math.max(-320, Math.min(240, d.vy));
          ent.airborne = true;
          ent.jellyT = 0.5;
          if (d.kind === 'prop') {
            ent.vRot = Math.max(-7, Math.min(7, ent.vx * 0.025));
          } else if (d.kind === 'buddy' && ent.y < this.floorY() - 90) {
            ent.hasParachute = true;
          }
          return;
        }

        if (d.kind === 'prop') {
          if (ent.type === 'fort') {
            const target = this.buddies.find((b) => !b.hiddenDriving);
            if (target) {
              this.launchSnowball(ent.x + 10, ent.y - 22, target.x, target.y - 24, 'fort', false);
              ent.jellyT = 0.35;
            }
          } else if (ent.type === 'tree') {
            ent.jellyT = 0.45;
            this.spawnParticles(ent.x, ent.y - 36, 'star', 10);
            this.addBubble(ent.x, ent.y - 68, '🎄 Merry Xmas!');
            if (Math.random() < 0.55) this.dropStageGifts(1);
          } else if (ent.type === 'bell') {
            ent.jellyT = 0.45;
            this.addBubble(ent.x, ent.y - 36, '🔔 召唤圣诞小可爱雪橇!');
            if (this.cb.onSummonSanta) this.cb.onSummonSanta();
          } else if (ent.type === 'snowman') {
            ent.jellyT = 0.45;
            this.spawnParticles(ent.x, ent.y - 24, 'snow', 7);
            this.addBubble(ent.x, ent.y - 50, '⛄ 嘿嘿好痒~');
          } else if (ent.type === 'gift') {
            const b = this.buddies.find((x) => !x.hiddenDriving) || { x: ent.x, y: ent.y, vy: 0, airborne: false, jellyT: 0 };
            this.unwrapGift(ent, b);
          }
        } else if (d.kind === 'buddy') {
          if (ent.isXiaokeai) {
            ent.sheetAnim = 'wave';
            ent.sheetFrame = 0;
            ent.sheetAcc = 0;
            ent.state = 'idle';
            ent.stateTimer = 0.85;
            this.spawnParticles(ent.x, ent.y - 36, 'heart', 4);
            this.addBubble(ent.x, ent.y - 60, '小可爱: 一起玩雪吧! ❄️');
          } else {
            ent.vy = -175;
            ent.airborne = true;
            ent.jellyT = 0.45;
            this.spawnParticles(ent.x, ent.y - 26, 'heart', 4);
            this.addBubble(ent.x, ent.y - 50, `${ent.label}: 一起玩雪吧! ❄️`);
          }
        }
      }

      step(dt) {
        const cfg = this.getConfig();
        const reduced = isReducedMotion(cfg);
        this.time += dt;

        this.snowMap.setMaxDepthMode(cfg.snowMaxDepth || 'medium');
        if (cfg.stageRichness !== this.lastRichness) this.initProps(cfg);
        this.syncBuddies(cfg);

        if (reduced) return;

        this.snowMap.step(dt);
        this.stepSnowflakes(dt, cfg);

        const fullness = this.snowMap.getFullness();
        const thresh = (cfg.plowAutoThreshold ?? 72) / 100;
        if (thresh > 0 && fullness >= thresh && !this.plow.isRunning() && !this.pendingPlow && performance.now() - this.plow.lastTripAt > 12_000) {
          this.triggerManualPlow(cfg.plowLivery);
        }

        this.meterAcc += dt;
        if (this.meterAcc > 0.45) {
          this.meterAcc = 0;
          if (this.cb.onSnowMeter) this.cb.onSnowMeter(Math.round(fullness * 100));
        }

        this.plow.step(
          dt,
          this.platLeft,
          this.platRight,
          this.floorY(),
          this.snowMap,
          (x, y, vx, vy) => this.spawnParticles(x, y, 'snow', 1, { vx, vy, size: 7 + Math.random() * 5, maxLife: 0.95 }),
          (exitDir) => {
            // Xiaokeai realistically hops out of the snowplow cab back onto the composer edge!
            const xka = this.buddies.find((b) => b.isXiaokeai);
            if (xka) {
              xka.hiddenDriving = false;
              xka.x = exitDir > 0 ? this.platRight - 52 : this.platLeft + 52;
              xka.y = this.floorY() - 28;
              xka.vx = -exitDir * 68;
              xka.vy = -135;
              xka.dir = -exitDir;
              xka.airborne = true;
              xka.fallingOffEdge = false;
              xka.cliffDecided = false;
              xka.recoveringFromCliff = false;
              xka.state = 'idle';
              xka.stateTimer = 1.4;
              xka.sheetAnim = 'jump';
              xka.sheetFrame = 0;
              this.spawnParticles(xka.x, xka.y, 'star', 7);
              this.addBubble(xka.x, xka.y - 44, '铲雪完成啦 ✨');
            }
          }
        );

        this.chimneyTimer -= dt;
        if (this.chimneyTimer <= 0) {
          this.chimneyUp = !this.chimneyUp && cfg.stageRichness !== 'minimal';
          this.chimneyTimer = this.chimneyUp ? 7.5 : 13.0;
        }

        this.stepProps(dt);
        this.stepBuddies(dt, cfg);
        this.stepCannons(dt);
        this.stepSnowballs(dt);
        this.stepEffects(dt);
      }

      stepSnowflakes(dt, cfg) {
        const targetCount = cfg.snowDensity === 'off' ? 0
          : cfg.snowDensity === 'light' ? 14
          : cfg.snowDensity === 'heavy' ? 42 : 24;

        const sizeRange = cfg.snowFlakeSize === 'small' ? [4.5, 7.5]
          : cfg.snowFlakeSize === 'large' ? [9.5, 14.5] : [6.5, 10.5];

        while (this.flakes.length < targetCount) {
          const sz = sizeRange[0] + Math.random() * (sizeRange[1] - sizeRange[0]);
          this.flakes.push({
            x: this.platLeft - 24 + Math.random() * (this.stageW + 48),
            y: Math.random() * (this.groundBaseY - 20),
            vy: 20 + sz * 2.4 + Math.random() * 14,
            vx: (Math.random() - 0.5) * 14,
            size: sz,
            phase: Math.random() * 6.28,
            crystal: Math.random() < 0.35,
          });
        }
        if (this.flakes.length > targetCount) this.flakes.length = targetCount;

        const rateMul = cfg.snowDensity === 'heavy' ? 1.35 : cfg.snowDensity === 'light' ? 0.65 : 1.0;

        for (const f of this.flakes) {
          f.phase += dt * 2.1;
          f.x += (f.vx + Math.sin(f.phase) * 11) * dt;
          f.y += f.vy * dt;
          if (f.x < this.platLeft - 36) f.x = this.platRight + 32;
          if (f.x > this.platRight + 36) f.x = this.platLeft - 32;

          const landedOnPlatform = this.isOnPlatform(f.x) && f.y >= this.snowSurfaceYAt(f.x);
          const fellOffBottom = !this.isOnPlatform(f.x) && f.y >= this.H - 8;
          if (landedOnPlatform || fellOffBottom) {
            if (landedOnPlatform && !this.plow.isRunning()) {
              this.snowMap.deposit(f.x, f.size, rateMul);
            }
            const sz = sizeRange[0] + Math.random() * (sizeRange[1] - sizeRange[0]);
            f.y = -6 - Math.random() * 24;
            f.x = this.platLeft - 24 + Math.random() * (this.stageW + 48);
            f.size = sz;
            f.vy = 20 + sz * 2.4 + Math.random() * 14;
          }
        }
      }

      stepProps(dt) {
        const floor = this.floorY();
        for (const p of this.props) {
          if (p.jellyT > 0) p.jellyT = Math.max(0, p.jellyT - dt);
          if (this.dragTarget?.entity === p && this.dragTarget.moved) continue;

          if (p.airborne) {
            p.vy += this.gravity * dt;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.rot += p.vRot * dt;

            const outerPad = Math.max(18, p.wPx * 0.5);
            if (p.x < outerPad) { p.x = outerPad; p.vx = Math.abs(p.vx) * 0.58; p.vRot *= -0.7; }
            if (p.x > this.W - outerPad) { p.x = this.W - outerPad; p.vx = -Math.abs(p.vx) * 0.58; p.vRot *= -0.7; }
            if (p.y < 28) { p.y = 28; p.vy = Math.abs(p.vy) * 0.45; }

            if (this.isOnPlatform(p.x) && p.y >= floor && p.y <= floor + 34 && p.vy >= 0) {
              p.y = floor;
              if (Math.abs(p.vy) > 95) {
                p.vy = -p.vy * 0.36;
                p.vx *= 0.65;
                p.vRot *= 0.45;
                p.jellyT = 0.45;
                this.spawnParticles(p.x, floor - 4, 'snow', 5);
              } else {
                p.vy = 0;
                p.vx = 0;
                p.vRot = 0;
                p.airborne = false;
                p.jellyT = 0.45;
              }
            } else if (!this.isOnPlatform(p.x) && p.y >= this.dropFloorY) {
              // Prop dropped off cliff edge -> springy bounce right back up onto the composer top!
              p.y = this.dropFloorY;
              const side = p.x < this.platLeft ? -1 : 1;
              p.vx = -side * (92 + Math.random() * 35);
              p.vy = -445;
              p.vRot = -side * 3.5;
              p.jellyT = 0.5;
              this.spawnParticles(p.x, this.dropFloorY - 4, 'snow', 7);
            }
          } else {
            p.y = floor;
            if (Math.abs(p.rot) > 0.01) {
              p.rot *= Math.pow(0.08, dt);
              if (Math.abs(p.rot) < 0.015) p.rot = 0;
            }
          }
        }
      }

      advanceXiaokeaiAnim(b, desiredAnim, dt) {
        if (b.sheetAnim !== desiredAnim) {
          b.sheetAnim = desiredAnim;
          b.sheetFrame = 0;
          b.sheetAcc = 0;
        }
        const spec = XKA_SHEET_ANIMS[desiredAnim] || XKA_SHEET_ANIMS.idle;
        b.sheetAcc += dt;
        if (b.sheetAcc >= spec.delay) {
          b.sheetAcc -= spec.delay;
          b.sheetFrame = (b.sheetFrame + 1) % spec.count;
        }
      }

      stepBuddies(dt, cfg) {
        const freqMul = cfg.playFrequency === 'lively' ? 1.55 : cfg.playFrequency === 'quiet' ? 0.52 : 1.0;
        const floor = this.floorY();

        for (const b of this.buddies) {
          if (b.hiddenDriving) continue;
          if (b.jellyT > 0) b.jellyT = Math.max(0, b.jellyT - dt);
          if (b.cliffCd > 0) b.cliffCd = Math.max(0, b.cliffCd - dt);
          if (b.specialTimer > 0) {
            b.specialTimer -= dt;
            if (b.specialTimer <= 0) b.specialPose = null;
          }
          if (this.dragTarget?.entity === b && this.dragTarget.moved) {
            if (b.isXiaokeai) this.advanceXiaokeaiAnim(b, this.dragTarget.vx >= 0 ? 'right' : 'left', dt);
            continue;
          }

          // Special Xiaokeai sequence: smoothly run to edge & hop into arriving Snowplow cab!
          if (b.isXiaokeai && b.state === 'board_plow' && this.pendingPlow) {
            const targetX = this.pendingPlow.boardX;
            const dx = targetX - b.x;
            if (Math.abs(dx) > 10) {
              b.dir = dx >= 0 ? 1 : -1;
              b.x += b.dir * (b.speed * 1.45) * dt;
              b.y = floor;
              this.advanceXiaokeaiAnim(b, b.dir > 0 ? 'right' : 'left', dt);
            } else {
              const { livery, dir } = this.pendingPlow;
              this.pendingPlow = null;
              b.hiddenDriving = true;
              b.state = 'walk';
              this.spawnParticles(b.x, b.y - 24, 'star', 6);
              this.plow.start(this.platLeft, this.platRight, livery, dir, (bx, by, txt) => this.addBubble(bx, by, txt));
            }
            continue;
          }

          // Dodge incoming Snowplow!
          if (this.plow.active && !b.airborne && !b.perchTree) {
            const dist = Math.abs(b.x - this.plow.active.x);
            if (dist < 62) {
              b.vy = -255;
              b.vx = (b.x >= this.plow.active.x ? 1 : -1) * 52;
              b.airborne = true;
              b.jellyT = 0.45;
              this.addBubble(b.x, b.y - 50, '哇! 闪开铲雪车 🚜');
            }
          }

          // Realistic side-profile snowball throw animation
          if (b.throwSeq && !b.airborne) {
            const ts = b.throwSeq;
            ts.t += dt;
            if (!ts.released && ts.t >= ts.releaseAt) {
              ts.released = true;
              const handX = b.x + b.dir * (b.isXiaokeai ? 20 : 14);
              const handY = b.y - b.height * (b.isXiaokeai ? 0.50 : 0.56);
              this.launchSnowball(handX, handY, ts.targetX, ts.targetY, b.id, false);
            }
            if (!b.isXiaokeai) {
              // Subtle lean for the 6 pixel buddies (Xiaokeai has dedicated side-profile windup & release sprites!)
              if (ts.t < ts.releaseAt) b.rot = -b.dir * 0.12;
              else if (ts.t < ts.releaseAt + 0.2) b.rot = b.dir * 0.16;
              else b.rot *= 0.85;
            } else {
              b.rot = 0;
            }
            if (ts.t >= ts.dur) {
              b.throwSeq = null;
              b.rot = 0;
            }
            continue;
          }

          // Airborne physics + Cliff-Edge Direct Drop / Parachute Drop + Climb-Back Recovery!
          if (b.airborne) {
            // Brief bottom pause after landing in cliff drop zone before hopping back up!
            if (b.cliffWait > 0) {
              b.cliffWait -= dt;
              if (b.cliffWait <= 0) {
                const side = b.x < this.platLeft ? -1 : 1;
                b.vx = -side * (88 + Math.random() * 24);
                b.vy = -445;
                b.dir = -side;
                b.hasParachute = false;
                b.fallingOffEdge = false;
                b.cliffDecided = false;
                b.recoveringFromCliff = true;
                b.cliffCd = 11 + Math.random() * 10;
                b.jellyT = 0.4;
                this.spawnParticles(b.x, b.y - 8, 'star', 5);
                this.addBubble(b.x, Math.max(48, b.y - 46), '跳回舞台啦! ✨');
              }
              continue;
            }

            // Detect walking/flying past the composer left/right cliff edge!
            if (!this.isOnPlatform(b.x) && !b.recoveringFromCliff) {
              b.fallingOffEdge = true;
              if (!b.cliffDecided && b.y >= floor - 24) {
                b.cliffDecided = true;
                if (Math.random() < 0.56) {
                  // ~56% Parachute slow drift alongside the composer box!
                  b.hasParachute = true;
                  b.vy = Math.min(b.vy, 38);
                  this.spawnParticles(b.x, b.y - b.height, 'star', 5);
                  this.addBubble(b.x, Math.max(36, b.y - 54), '降落伞降落~ 🪂');
                } else {
                  // ~44% Direct free-fall drop alongside the composer box!
                  b.hasParachute = false;
                  this.addBubble(b.x, Math.max(36, b.y - 50), '哇啊掉下去啦!');
                }
              }
            }

            // Auto-deploy parachute when falling from high above the platform too
            if (!b.hasParachute && !b.fallingOffEdge && !b.recoveringFromCliff && b.vy > 35 && b.y < floor - 82) {
              b.hasParachute = true;
              this.spawnParticles(b.x, b.y - b.height, 'star', 4);
            }

            if (b.hasParachute) {
              b.vy += (54 - b.vy) * Math.min(1, dt * 6);
              b.vx *= Math.pow(0.25, dt);
              b.x += (b.vx + Math.sin(this.time * 4.2 + b.walkPhase) * 20) * dt;
              b.rot = Math.sin(this.time * 4.2 + b.walkPhase) * 0.14;
            } else {
              b.vy += this.gravity * dt;
              b.x += b.vx * dt;
              b.rot = Math.max(-0.28, Math.min(0.28, b.vx * 0.0012));
            }
            b.y += b.vy * dt;

            // Keep within outer expanded cliff canvas walls
            if (b.x < 24) { b.x = 24; b.vx = Math.abs(b.vx) * 0.45; }
            if (b.x > this.W - 24) { b.x = this.W - 24; b.vx = -Math.abs(b.vx) * 0.45; }
            if (b.y < 32) { b.y = 32; b.vy = Math.abs(b.vy) * 0.35; }

            // Gently steer off-edge parachute buddy clear of composer side wall so they stay fully visible
            if (b.fallingOffEdge && b.y > floor + 8) {
              if (b.x < this.platLeft && b.x > this.platLeft - 24) b.x = this.platLeft - 24;
              if (b.x > this.platRight && b.x < this.platRight + 24) b.x = this.platRight + 24;
            }

            if (b.isXiaokeai) this.advanceXiaokeaiAnim(b, 'jump', dt);

            // Land cleanly back onto the composer top edge!
            if (this.isOnPlatform(b.x) && b.vy >= 0 && b.y >= floor && b.y <= floor + 38) {
              b.y = floor;
              b.vx = 0;
              b.vy = 0;
              b.rot = 0;
              b.airborne = false;
              b.hasParachute = false;
              b.fallingOffEdge = false;
              b.cliffDecided = false;
              b.recoveringFromCliff = false;
              b.jellyT = b.isXiaokeai ? 0.25 : 0.48;
            } else if (!this.isOnPlatform(b.x) && b.y >= this.dropFloorY) {
              // Hit bottom of the side cliff drop zone!
              b.y = this.dropFloorY;
              b.vx = 0;
              b.vy = 0;
              b.rot = 0;
              b.hasParachute = false;
              b.jellyT = 0.52;
              b.cliffWait = 0.34;
              this.spawnParticles(b.x, this.dropFloorY - 4, 'snow', 8);
            }
            continue;
          }

          // Perched on top of Christmas tree!
          if (b.perchTree) {
            if (b.perchTree.airborne || !this.props.includes(b.perchTree)) {
              b.perchTree = null;
              b.airborne = true;
              b.hasParachute = true;
              continue;
            }
            b.x = b.perchTree.x;
            b.y = b.perchTree.y - b.perchTree.hPx * b.perchTree.scale * 0.78;
            b.rot = Math.sin(this.time * 3.4 + b.walkPhase) * 0.07;
            if (b.isXiaokeai) this.advanceXiaokeaiAnim(b, 'wave', dt);
            b.perchTimer -= dt;
            if (b.perchTimer <= 0) {
              const jumpDir = b.x > this.platformX(0.5) ? -1 : 1;
              b.perchTree = null;
              b.state = 'walk';
              b.airborne = true;
              b.hasParachute = true;
              b.vx = jumpDir * (55 + Math.random() * 40);
              b.vy = -125;
              b.jellyT = 0.35;
              this.addBubble(b.x, b.y - 36, '降落伞起飞~ 🪂');
            }
            continue;
          }

          // Grounded firmly on flat chat composer edge!
          b.y = floor;
          b.rot = 0;
          b.stateTimer -= dt;
          b.actionCd -= dt * freqMul;
          b.treeCd -= dt * freqMul;
          b.cannonCd -= dt * freqMul;

          // Priority 1: Chase resting gifts dropped in the stage!
          const restingGift = this.props.find((p) => p.type === 'gift' && !p.airborne && !p.claimed);
          if (restingGift && b.state !== 'build_roll') {
            const dx = restingGift.x - b.x;
            if (Math.abs(dx) < 24) {
              this.unwrapGift(restingGift, b);
              continue;
            } else if (Math.abs(dx) < 230) {
              b.dir = dx >= 0 ? 1 : -1;
              b.x += b.dir * b.speed * 1.25 * dt;
              if (b.isXiaokeai) this.advanceXiaokeaiAnim(b, b.dir > 0 ? 'right' : 'left', dt);
              else b.walkPhase += dt * 13;
              continue;
            }
          }

          // Priority 2: Rolling a snowball to build a snowman!
          if (b.state === 'build_roll' && b.rollingBall) {
            const dx = b.rollingBall.targetX - b.x;
            b.dir = dx >= 0 ? 1 : -1;
            b.x += b.dir * b.speed * 0.72 * dt;
            b.rot = b.dir * 0.06; // subtle realistic pushing lean
            b.rollingBall.r = Math.min(11, b.rollingBall.r + dt * 3.2);
            if (b.isXiaokeai) {
              b.specialPose = A.uPush;
              b.specialTimer = 0.2;
            } else {
              b.walkPhase += dt * 9;
            }
            if (Math.abs(dx) < 10 || b.stateTimer <= 0) {
              const buildX = b.x + b.dir * 16;
              b.rollingBall = null;
              b.rot = 0;
              b.state = 'idle';
              b.stateTimer = 1.6;
              if (b.isXiaokeai) {
                b.specialPose = A.uBuild;
                b.specialTimer = 1.4;
              }
              this.spawnBuiltSnowman(buildX);
              this.addBubble(b.x, b.y - 52, '堆好一个像素雪人! ⛄');
            }
            continue;
          }

          // Priority 3: Interact with nearby Christmas tree (Kick it flying OR Jump & perch on top!)
          if (b.treeCd <= 0) {
            const nearTree = this.props.find((p) => p.type === 'tree' && !p.airborne && Math.abs(p.x - b.x) < 34);
            if (nearTree) {
              b.treeCd = 9 + Math.random() * 10;
              const r = Math.random();
              if (cfg.propsMovable && r < 0.42 * b.cheeky) {
                this.kickTree(b, nearTree);
                continue;
              } else if (r < 0.80) {
                this.jumpOntoTree(b, nearTree);
                continue;
              } else {
                nearTree.jellyT = 0.4;
                this.spawnParticles(nearTree.x, nearTree.y - 34, 'star', 7);
                this.addBubble(b.x, b.y - 46, '圣诞树亮晶晶 ✨');
              }
            }
          }

          // Priority 4: Autonomous fun actions (Realistic Snowball Fight, Snowball Cannon, Roll Snowman)
          if (b.actionCd <= 0) {
            b.actionCd = 5.5 + Math.random() * 6.5;
            const others = this.buddies.filter((o) => o !== b && !o.hiddenDriving && !o.airborne);
            const r = Math.random();

            if (r < 0.44 && others.length > 0) {
              const target = others[Math.floor(Math.random() * others.length)];
              this.startRealisticThrow(b, target.x, target.y - 22);
              if (Math.random() < 0.45) {
                this.addBubble(b.x, b.y - 52, Math.random() > 0.5 ? '接雪球! ❄️' : '看招~ ⚪');
              }
              continue;
            } else if (r < 0.58 && b.cannonCd <= 0 && others.length > 0 && !b.isXiaokeai) {
              b.cannonCd = 16 + Math.random() * 12;
              const target = others[Math.floor(Math.random() * others.length)];
              this.deployCannon(b, target.x, target.y - 20);
            } else if (r < 0.78 && this.props.filter((p) => p.type === 'snowman').length < 2) {
              const midX = this.platformX(0.5);
              const targetX = Math.max(this.platLeft + 70, Math.min(this.platRight - 70, b.x + (b.x > midX ? -80 : 80)));
              b.state = 'build_roll';
              b.stateTimer = 2.6;
              b.rollingBall = { r: 4.5, targetX };
              this.addBubble(b.x, b.y - 52, '滚雪球堆雪人啦 ⚪');
            } else if (b.isXiaokeai) {
              b.state = 'idle';
              b.stateTimer = 1.2;
              this.advanceXiaokeaiAnim(b, 'wave', dt);
            } else {
              b.vy = -145;
              b.airborne = true;
              b.jellyT = 0.35;
            }
          }

          // Standard patrol: Xiaokeai smoothly runs with 8-frame animation; buddies bounce playfully!
          if (b.stateTimer <= 0) {
            if (b.state === 'walk') {
              b.state = 'idle';
              b.stateTimer = 1.4 + Math.random() * 2.2;
            } else {
              b.state = 'walk';
              b.stateTimer = 2.4 + Math.random() * 3.6;
              if (Math.random() < 0.5) b.dir = -b.dir;
            }
          }

          if (b.state === 'walk') {
            b.x += b.dir * b.speed * dt;
            // Near composer cliff edges: sometimes curiously walk right off the cliff (direct drop or parachute)!
            if (b.x < this.platLeft + 12 && b.dir < 0) {
              if (b.cliffCd <= 0 && Math.random() < (b.isXiaokeai ? 0.25 : 0.42)) {
                b.x = this.platLeft - 14;
                b.vx = -42;
                b.vy = -35;
                b.airborne = true;
                b.fallingOffEdge = true;
                b.cliffDecided = false;
                b.cliffCd = 12 + Math.random() * 10;
              } else {
                b.x = this.platLeft + 12;
                b.dir = 1;
              }
            } else if (b.x > this.platRight - 12 && b.dir > 0) {
              if (b.cliffCd <= 0 && Math.random() < (b.isXiaokeai ? 0.25 : 0.42)) {
                b.x = this.platRight + 14;
                b.vx = 42;
                b.vy = -35;
                b.airborne = true;
                b.fallingOffEdge = true;
                b.cliffDecided = false;
                b.cliffCd = 12 + Math.random() * 10;
              } else {
                b.x = this.platRight - 12;
                b.dir = -1;
              }
            }
            if (b.isXiaokeai) {
              this.advanceXiaokeaiAnim(b, b.dir > 0 ? 'right' : 'left', dt);
            } else {
              b.walkPhase += dt * 10.5;
            }
          } else if (b.isXiaokeai) {
            const idleAnim = this.sessionStatus === 'working' ? 'working'
              : this.sessionStatus === 'waiting' ? 'waiting' : 'idle';
            this.advanceXiaokeaiAnim(b, idleAnim, dt);
          }
        }
      }

      stepCannons(dt) {
        for (let i = this.cannons.length - 1; i >= 0; i--) {
          const c = this.cannons[i];
          c.life += dt;
          c.recoil *= Math.pow(0.02, dt);
          if (!c.fired && c.life >= 0.45) {
            c.fired = true;
            c.recoil = 7;
            const muzzleX = c.x + c.dir * 20;
            const muzzleY = c.y - 20;
            this.launchSnowball(muzzleX, muzzleY, c.targetX, c.targetY, c.ownerId, true);
            this.spawnParticles(muzzleX, muzzleY, 'smoke', 5, { vx: c.dir * 35, vy: -30, maxLife: 0.7 });
            this.spawnParticles(muzzleX, muzzleY, 'snow', 7, { vx: c.dir * 90, vy: -60, maxLife: 0.65 });
          }
          if (c.life >= c.maxLife) this.cannons.splice(i, 1);
        }
      }

      stepSnowballs(dt) {
        const floor = this.floorY();
        for (let i = this.snowballs.length - 1; i >= 0; i--) {
          const sb = this.snowballs[i];
          sb.vy += this.gravity * dt;
          sb.x += sb.vx * dt;
          sb.y += sb.vy * dt;

          let hit = false;
          for (const b of this.buddies) {
            if (b.hiddenDriving || b.id === sb.shooterId) continue;
            if (Math.abs(sb.x - b.x) < b.width * 0.55 && sb.y > b.y - b.height && sb.y < b.y) {
              hit = true;
              this.spawnParticles(sb.x, sb.y, 'snow', sb.giant ? 12 : 8);
              b.jellyT = b.isXiaokeai ? 0.3 : 0.5;
              if (!b.airborne && !b.perchTree) {
                b.vy = sb.giant ? -185 : -115;
                b.airborne = true;
              }
              if (Math.random() < 0.55) {
                this.addBubble(b.x, b.y - 50, sb.giant ? '好大一颗雪球! ❄️' : '哎呀砸中啦!');
              }
              break;
            }
          }

          if (!hit) {
            for (const p of this.props) {
              if (p.type === 'tree' && !p.airborne && Math.abs(sb.x - p.x) < 24 && sb.y > p.y - p.hPx && sb.y < p.y) {
                hit = true;
                this.spawnParticles(sb.x, sb.y, 'star', 7);
                p.jellyT = 0.45;
                if (sb.giant && this.getConfig().propsMovable) {
                  p.airborne = true;
                  p.vx = (sb.vx >= 0 ? 1 : -1) * 120;
                  p.vy = -175;
                  p.vRot = (sb.vx >= 0 ? 1 : -1) * 4.5;
                }
                break;
              }
            }
          }

          if (!hit && this.isOnPlatform(sb.x) && sb.y >= floor && sb.y <= floor + 26) {
            hit = true;
            this.snowMap.deposit(sb.x, sb.r * 1.6, 1.2);
            this.spawnParticles(sb.x, floor - 2, 'snow', 6);
          }

          if (hit || sb.x < -30 || sb.x > this.W + 30 || sb.y > this.H + 20) {
            this.snowballs.splice(i, 1);
          }
        }
      }

      stepEffects(dt) {
        for (let i = this.particles.length - 1; i >= 0; i--) {
          const p = this.particles[i];
          p.life += dt;
          if (p.life >= p.maxLife) {
            this.particles.splice(i, 1);
            continue;
          }
          if (p.kind === 'snow') p.vy += 180 * dt;
          else if (p.kind === 'prize' || p.kind === 'heart' || p.kind === 'smoke') p.vy *= 0.96;
          else p.vy += 90 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.rot += p.vr * dt;
        }
        for (let i = this.bubbles.length - 1; i >= 0; i--) {
          this.bubbles[i].life += dt;
          if (this.bubbles[i].life >= this.bubbles[i].maxLife) this.bubbles.splice(i, 1);
        }
      }

      draw(ctx) {
        const cfg = this.getConfig();
        const floor = this.floorY();
        ctx.clearRect(0, 0, this.W, this.H);
        ctx.imageSmoothingEnabled = false;

        // 1. Background dynamic accumulating snowdrift layer (strictly backdrop behind characters & props!)
        this.snowMap.draw(ctx, this.groundBaseY);

        // 2. Lamppost warm glow + Chimney Santa peekaboo
        for (const p of this.props) {
          if (p.type === 'lamppost') {
            const pulse = 0.72 + 0.28 * Math.sin(this.time * 2.5);
            const g = ctx.createRadialGradient(p.x, p.y - p.hPx * 0.76, 2, p.x, p.y - p.hPx * 0.76, 26 * pulse);
            g.addColorStop(0, 'rgba(255, 218, 118, 0.42)');
            g.addColorStop(1, 'rgba(255, 200, 80, 0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(p.x, p.y - p.hPx * 0.76, 26 * pulse, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        if (this.chimneyUp && cfg.stageRichness !== 'minimal') {
          const cImg = getImg(A.santaChimney);
          if (cImg.complete && cImg.naturalWidth) {
            const cx = this.platformX(0.56);
            const ch = 36;
            const cw = ch * (cImg.naturalWidth / cImg.naturalHeight);
            const bob = Math.sin(this.time * 4) * 1.5;
            ctx.drawImage(cImg, Math.round(cx - cw / 2), Math.round(floor - ch + bob), Math.round(cw), Math.round(ch));
          }
        }

        // 3. Movable Physical Props resting cleanly on chat composer edge
        for (const p of this.props) {
          const img = getImg(p.src);
          if (!img.complete || !img.naturalWidth) continue;
          const drawH = p.hPx * p.scale;
          const drawW = drawH * (img.naturalWidth / img.naturalHeight);
          const wob = p.jellyT > 0 ? Math.sin(this.time * 28) * 0.14 * (p.jellyT / 0.45) : 0;

          ctx.save();
          ctx.translate(Math.round(p.x), Math.round(p.y + 1));
          ctx.rotate(p.rot);
          ctx.scale(1 + wob, 1 - wob * 0.8);
          ctx.drawImage(img, Math.round(-drawW / 2), Math.round(-drawH), Math.round(drawW), Math.round(drawH));

          if (p.type === 'tree' && !isReducedMotion(cfg)) {
            const dots = [
              [-7, -drawH * 0.64, '#fde047', 0],
              [8, -drawH * 0.48, '#f87171', 1.4],
              [-5, -drawH * 0.34, '#60a5fa', 2.8],
            ];
            for (const [dx, dy, col, ph] of dots) {
              ctx.globalAlpha = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(this.time * 4 + ph));
              ctx.fillStyle = col;
              ctx.fillRect(Math.round(dx), Math.round(dy), 3, 3);
            }
          }
          ctx.restore();
        }

        // 4. Snowball Cannons
        const cImg = getImg(A.cannon);
        for (const c of this.cannons) {
          if (!cImg.complete || !cImg.naturalWidth) continue;
          const pop = Math.min(1, c.life * 6) * (c.life > c.maxLife - 0.25 ? Math.max(0, (c.maxLife - c.life) / 0.25) : 1);
          const ch = 28 * pop;
          const cw = ch * (cImg.naturalWidth / cImg.naturalHeight);
          ctx.save();
          ctx.translate(Math.round(c.x - c.dir * c.recoil), Math.round(c.y + 1));
          if (c.dir < 0) ctx.scale(-1, 1);
          ctx.drawImage(cImg, Math.round(-cw / 2), Math.round(-ch), Math.round(cw), Math.round(ch));
          ctx.restore();
        }

        // 5. 7 Living Characters (Xiaokeai full-frame spritesheet runner + 6 bouncy pixel buddies)
        const paraImg = getImg(A.parachute);
        const xkaSheet = getImg(A.petChristmasSheet);

        for (const b of this.buddies) {
          if (b.hiddenDriving) continue;

          // Draw rolling snowball ahead of actor during snowman building
          if (b.rollingBall) {
            const bx = b.x + b.dir * (b.width * 0.45 + b.rollingBall.r * 0.6);
            const by = floor - b.rollingBall.r;
            ctx.fillStyle = '#FFFFFF';
            ctx.strokeStyle = '#8BAAC9';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(bx, by, b.rollingBall.r, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }

          const throwCrouch = (!b.isXiaokeai && b.throwSeq && b.throwSeq.t < 0.22) ? 0.90 : 1.0;

          // Xiaokeai dedicated SIDE-PROFILE Snowball Throw (wind-up -> release, flipped cleanly by b.dir!)
          if (b.isXiaokeai && b.throwSeq) {
            const tSrc = b.throwSeq.t < b.throwSeq.releaseAt ? A.uThrowWindup : A.uThrowRelease;
            const tImg = getImg(tSrc);
            if (tImg.complete && tImg.naturalWidth) {
              const drawH = b.height * 1.04;
              const drawW = drawH * (tImg.naturalWidth / tImg.naturalHeight);
              ctx.save();
              ctx.imageSmoothingEnabled = true;
              ctx.translate(Math.round(b.x), Math.round(b.y + 3));
              ctx.scale(b.dir < 0 ? -1 : 1, 1);
              ctx.drawImage(tImg, Math.round(-drawW / 2), Math.round(-drawH), Math.round(drawW), Math.round(drawH));
              ctx.restore();
              continue;
            }
          }

          // Draw Xiaokeai with her full 76-frame Christmas spritesheet (silky running, ZERO silly hop!)
          if (b.isXiaokeai && !b.specialPose && xkaSheet.complete && xkaSheet.naturalWidth) {
            const cellW = xkaSheet.naturalWidth / 8;
            const cellH = xkaSheet.naturalHeight / 11;
            const spec = XKA_SHEET_ANIMS[b.sheetAnim] || XKA_SHEET_ANIMS.idle;
            const col = b.sheetFrame % spec.count;
            const drawH = b.height;
            const drawW = drawH * (cellW / cellH);
            const wob = b.jellyT > 0 ? Math.sin(this.time * 28) * 0.08 * (b.jellyT / 0.3) : 0;

            ctx.save();
            ctx.imageSmoothingEnabled = true;
            ctx.translate(Math.round(b.x), Math.round(b.y + 2));
            ctx.rotate(b.rot);

            if (b.hasParachute && paraImg.complete && paraImg.naturalWidth) {
              ctx.imageSmoothingEnabled = false;
              const ph = 36;
              const pw = ph * (paraImg.naturalWidth / paraImg.naturalHeight);
              ctx.drawImage(paraImg, Math.round(-pw / 2), Math.round(-drawH - ph + 10), Math.round(pw), Math.round(ph));
              ctx.imageSmoothingEnabled = true;
            }

            ctx.scale(1 + wob, (1 - wob * 0.7));
            ctx.drawImage(
              xkaSheet,
              col * cellW, spec.row * cellH, cellW, cellH,
              Math.round(-drawW / 2), Math.round(-drawH), Math.round(drawW), Math.round(drawH)
            );
            ctx.restore();
            continue;
          }

          // Special Xiaokeai pose (pushing snowball / building snowman) OR the 6 pixel buddies
          const spriteSrc = b.isXiaokeai ? (b.specialPose || A.uWave) : b.baseSrc;
          const img = getImg(spriteSrc);
          if (!img.complete || !img.naturalWidth) continue;

          const drawH = b.isXiaokeai ? 52 : b.height;
          const drawW = drawH * (img.naturalWidth / img.naturalHeight);
          const walkBob = (!b.isXiaokeai && !b.airborne && !b.perchTree && b.state === 'walk')
            ? Math.abs(Math.sin(b.walkPhase)) * 3.5 : 0;
          const wob = b.jellyT > 0 ? Math.sin(this.time * 30) * 0.16 * (b.jellyT / 0.48) : 0;

          ctx.save();
          ctx.imageSmoothingEnabled = false;
          ctx.translate(Math.round(b.x), Math.round(b.y + 1 - walkBob));
          ctx.rotate(b.rot);

          if (b.hasParachute && paraImg.complete && paraImg.naturalWidth) {
            const ph = 34;
            const pw = ph * (paraImg.naturalWidth / paraImg.naturalHeight);
            ctx.drawImage(paraImg, Math.round(-pw / 2), Math.round(-drawH - ph + 10), Math.round(pw), Math.round(ph));
          }

          const flipX = b.dir < 0 ? -1 : 1;
          ctx.scale(flipX * (1 + wob), (1 - wob * 0.85) * throwCrouch);
          ctx.drawImage(img, Math.round(-drawW / 2), Math.round(-drawH), Math.round(drawW), Math.round(drawH));

          if (b.throwSeq && !b.throwSeq.released) {
            ctx.fillStyle = '#FFFFFF';
            ctx.strokeStyle = '#7AA8D8';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.arc(11, -drawH * 0.48, 4.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
          ctx.restore();
        }

        // 6. Xiaokeai 4-Livery Snowplow gliding smoothly along the composer top edge
        this.plow.draw(ctx, floor);

        // 7. Flying Snowballs
        for (const sb of this.snowballs) {
          ctx.fillStyle = '#FFFFFF';
          ctx.strokeStyle = '#7AA8D8';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(sb.x, sb.y, sb.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        // 8. Snowflakes & Particles
        const snowImg = getImg(A.snowflake);
        const starImg = getImg(A.star);

        for (const f of this.flakes) {
          ctx.globalAlpha = f.crystal ? 0.88 : 0.72;
          if (f.crystal && snowImg.complete && snowImg.naturalWidth) {
            ctx.drawImage(snowImg, Math.round(f.x - f.size / 2), Math.round(f.y - f.size / 2), Math.round(f.size), Math.round(f.size));
          } else {
            ctx.fillStyle = '#FFFFFF';
            const s = Math.max(2, Math.round(f.size * 0.48));
            ctx.fillRect(Math.round(f.x), Math.round(f.y), s, s);
          }
        }

        for (const p of this.particles) {
          const prog = p.life / p.maxLife;
          ctx.globalAlpha = Math.max(0, 1 - prog);
          if (p.kind === 'prize' && p.src) {
            const pImg = getImg(p.src);
            if (pImg.complete && pImg.naturalWidth) {
              const ph = p.size;
              const pw = ph * (pImg.naturalWidth / pImg.naturalHeight);
              ctx.save();
              ctx.translate(p.x, p.y);
              ctx.rotate(Math.sin(p.life * 6) * 0.16);
              ctx.drawImage(pImg, -pw / 2, -ph / 2, pw, ph);
              ctx.restore();
            }
          } else if (p.kind === 'star' && starImg.complete && starImg.naturalWidth) {
            ctx.drawImage(starImg, p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
          } else if (p.kind === 'heart') {
            ctx.font = '12px sans-serif';
            ctx.fillText('❤️', p.x - 6, p.y);
          } else if (p.kind === 'smoke') {
            ctx.fillStyle = 'rgba(235, 242, 250, 0.75)';
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size * (0.6 + prog), 0, Math.PI * 2);
            ctx.fill();
          } else if (snowImg.complete && snowImg.naturalWidth) {
            ctx.drawImage(snowImg, p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
          }
        }
        ctx.globalAlpha = 1;

        // 9. Crisp Floating Micro Speech Bubbles
        ctx.font = '500 11px -apple-system, BlinkMacSystemFont, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (const b of this.bubbles) {
          const prog = b.life / b.maxLife;
          const alpha = prog < 0.15 ? prog / 0.15 : prog > 0.78 ? (1 - prog) / 0.22 : 1;
          const yOff = prog * 10;
          const tw = ctx.measureText(b.text).width + 14;
          const bh = 20;
          const bx = Math.max(tw / 2 + 6, Math.min(this.W - tw / 2 - 6, b.x));
          const by = Math.max(16, b.y - yOff);

          ctx.save();
          ctx.globalAlpha = Math.max(0, alpha);
          ctx.fillStyle = 'rgba(20, 24, 34, 0.88)';
          ctx.beginPath();
          ctx.roundRect(bx - tw / 2, by - bh / 2, tw, bh, 10);
          ctx.fill();
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
          ctx.lineWidth = 0.8;
          ctx.stroke();
          ctx.fillStyle = '#FFFFFF';
          ctx.fillText(b.text, bx, by + 0.5);
          ctx.restore();
        }
      }
    }
