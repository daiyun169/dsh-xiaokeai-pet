    // 4-Livery Xiaokeai Snowplow Controller (smooth acceleration, headlight glow, blade + tire spray, curved snow crest)
    class SnowplowController {
      constructor() {
        this.active = null;
        this.lastTripAt = 0;
        this.nextLiveryIdx = 0;
      }

      isRunning() {
        return Boolean(this.active);
      }

      pickLivery(pref) {
        if (pref && pref !== 'random') {
          const found = PLOW_LIVERIES.find((l) => l.id === pref);
          if (found) return found;
        }
        const chosen = PLOW_LIVERIES[this.nextLiveryIdx % PLOW_LIVERIES.length];
        this.nextLiveryIdx += 1;
        return chosen;
      }

      start(platLeft, platRight, prefLivery, dirHint, onBubble) {
        if (this.active) return false;
        const livery = this.pickLivery(prefLivery);
        const dir = dirHint === 1 || dirHint === -1 ? dirHint : (Math.random() > 0.35 ? -1 : 1);
        const margin = 76;
        const startX = dir < 0 ? platRight + margin : platLeft - margin;
        const endX = dir < 0 ? platLeft - margin : platRight + margin;
        const maxSpeed = 128 + Math.random() * 18;
        this.active = {
          x: startX,
          endX,
          platLeft,
          platRight,
          dir, // -1 = moving left (native sprite facing), +1 = moving right (flipX)
          maxSpeed,
          speed: maxSpeed * 0.4,
          livery,
          waveSize: 0,
          prevBladeX: startX + dir * 36,
          elapsed: 0,
          drawH: 68, // Prominent front-seated Xiaokeai snowplow!
          tireSprayAcc: 0,
          edgeSpillAcc: 0,
        };
        this.lastTripAt = performance.now();
        if (onBubble) {
          const edgeX = dir < 0 ? platRight - 78 : platLeft + 78;
          onBubble(edgeX, 74, `🚜 小可爱驾驶「${livery.label}」来铲雪啦!`);
        }
        return true;
      }

      step(dt, platLeft, platRight, groundY, snowMap, spawnSnowSpray, onFinish) {
        const p = this.active;
        if (!p) return;

        p.elapsed += dt;
        const distLeft = Math.abs(p.endX - p.x);
        const rampIn = Math.min(1, 0.35 + p.elapsed * 1.4);
        const rampOut = distLeft < 75 ? Math.max(0.45, distLeft / 75) : 1;
        p.speed = p.maxSpeed * rampIn * rampOut;
        p.x += p.dir * p.speed * dt;

        // Blade leads ahead of truck center
        const bladeX = p.x + p.dir * 38;
        const { collected, points } = snowMap.scoopRange(p.prevBladeX, bladeX);
        p.prevBladeX = bladeX;

        if (collected > 0) {
          p.waveSize = Math.min(20, p.waveSize + collected * 0.24);
          for (const pt of points) {
            if (Math.random() < 0.78) {
              spawnSnowSpray(
                pt.x,
                groundY - Math.min(14, pt.h),
                p.dir * (65 + Math.random() * 85),
                -(75 + Math.random() * 105)
              );
            }
          }
        } else {
          // Waterfall snow spill when blade passes off the composer cliff edge!
          const pastEdge = (p.dir < 0 && bladeX < platLeft) || (p.dir > 0 && bladeX > platRight);
          if (pastEdge && p.waveSize > 1.2) {
            p.edgeSpillAcc += dt;
            if (p.edgeSpillAcc > 0.04) {
              p.edgeSpillAcc = 0;
              const edgeX = p.dir < 0 ? platLeft - 4 : platRight + 4;
              for (let k = 0; k < 2; k++) {
                spawnSnowSpray(
                  edgeX + p.dir * Math.random() * 14,
                  groundY - 6 + Math.random() * 8,
                  p.dir * (36 + Math.random() * 58),
                  12 + Math.random() * 45
                );
              }
            }
            p.waveSize = Math.max(0, p.waveSize - dt * 28);
          } else {
            p.waveSize = Math.max(0, p.waveSize - dt * 15);
          }
        }

        // Subtle rear tire / runner snow kick spray while cruising across platform
        p.tireSprayAcc += dt;
        if (p.tireSprayAcc > 0.14 && p.x > platLeft + 12 && p.x < platRight - 12) {
          p.tireSprayAcc = 0;
          spawnSnowSpray(
            p.x - p.dir * 22,
            groundY - 3,
            -p.dir * (25 + Math.random() * 35),
            -(28 + Math.random() * 38)
          );
        }

        if ((p.dir < 0 && p.x <= p.endX) || (p.dir > 0 && p.x >= p.endX)) {
          const exitDir = p.dir;
          this.active = null;
          this.lastTripAt = performance.now();
          if (onFinish) onFinish(exitDir);
        }
      }

      draw(ctx, groundY) {
        const p = this.active;
        if (!p) return;
        const img = getImg(p.livery.src);
        if (!img.complete || !img.naturalWidth) return;

        const drawH = p.drawH;
        const drawW = drawH * (img.naturalWidth / img.naturalHeight);
        // Subtle realistic diesel engine suspension hum
        const rumble = Math.sin(p.elapsed * 24) * 0.75;
        const pitch = p.waveSize > 6 ? -0.025 : 0;

        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.translate(Math.round(p.x), Math.round(groundY + 1 + rumble));
        if (p.dir > 0) ctx.scale(-1, 1);
        ctx.rotate(pitch);

        // Soft warm headlight beam shining ahead of the cab
        const headX = -drawW * 0.34;
        const headY = -drawH * 0.36;
        const beam = ctx.createRadialGradient(headX - 10, headY, 2, headX - 24, headY + 4, 34);
        beam.addColorStop(0, 'rgba(255, 240, 170, 0.32)');
        beam.addColorStop(1, 'rgba(255, 232, 140, 0)');
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.arc(headX - 18, headY + 2, 34, 0, Math.PI * 2);
        ctx.fill();

        // Draw dynamic pushed curved 3-tier pixel snow crest right in front of the plow blade
        if (p.waveSize > 1.5) {
          const wR = Math.min(20, p.waveSize);
          const bx = -drawW * 0.44;
          const tiers = [
            { dx: -wR * 1.15, w: wR * 1.25, h: wR * 0.42 },
            { dx: -wR * 0.92, w: wR * 0.95, h: wR * 0.72 },
            { dx: -wR * 0.65, w: wR * 0.62, h: wR * 0.95 },
          ];
          ctx.fillStyle = '#8BAAC9';
          for (const t of tiers) {
            ctx.fillRect(Math.round(bx + t.dx) - 2, Math.round(-t.h) - 2, Math.round(t.w) + 4, Math.round(t.h) + 2);
          }
          ctx.fillStyle = p.livery.waveTint || '#F7FBFF';
          for (const t of tiers) {
            ctx.fillRect(Math.round(bx + t.dx), Math.round(-t.h), Math.round(t.w), Math.round(t.h));
          }
        }

        ctx.drawImage(img, Math.round(-drawW / 2), Math.round(-drawH), Math.round(drawW), Math.round(drawH));
        ctx.restore();
      }
    }
