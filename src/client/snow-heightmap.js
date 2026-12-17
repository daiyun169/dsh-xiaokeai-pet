    // Real 1D Pixel-Art Snow Heightmap Engine (inspired by SnowTale/SnowPhysics.swift)
    class SnowHeightmap {
      constructor(width, maxDepthMode = 'medium', originX = 0) {
        this.colW = 4;
        this.inset = 10;
        this.originX = originX;
        this.maxDepthMode = maxDepthMode;
        this.maxH = this.depthPx(maxDepthMode);
        this.width = Math.max(120, width);
        this.cols = 0;
        this.h = new Float32Array(0);
        this.caps = new Float32Array(0);
        this.glints = []; // brief warm golden landing glints
        this.footprints = []; // subtle light-blue footprints in snow
        this.resize(this.width, true);
      }

      depthPx(mode) {
        if (mode === 'thin') return 14;
        if (mode === 'thick') return 30;
        return 22;
      }

      setMaxDepthMode(mode) {
        if (this.maxDepthMode === mode) return;
        this.maxDepthMode = mode;
        this.maxH = this.depthPx(mode);
        this.rebuildCaps();
        for (let i = 0; i < this.cols; i++) {
          if (this.h[i] > this.caps[i]) this.h[i] = this.caps[i];
        }
      }

      rebuildCaps() {
        const n = this.cols;
        this.caps = new Float32Array(n);
        for (let i = 0; i < n; i++) {
          const edgeDist = Math.min(i + 0.5, n - i - 0.5) * this.colW;
          const t = Math.min(1, edgeDist / Math.max(18, this.maxH * 2.1));
          this.caps[i] = this.maxH * Math.sqrt(t);
        }
      }

      resize(newWidth, seedInitial = false) {
        const w = Math.max(120, Math.round(newWidth));
        const usable = Math.max(40, w - this.inset * 2);
        const nextCols = Math.max(10, Math.ceil(usable / this.colW));
        const prevH = this.h;
        const prevCols = this.cols;

        this.width = w;
        this.cols = nextCols;
        this.h = new Float32Array(nextCols);
        this.rebuildCaps();

        if (prevCols > 0 && !seedInitial) {
          for (let i = 0; i < nextCols; i++) {
            const src = Math.min(prevCols - 1, Math.floor((i / nextCols) * prevCols));
            this.h[i] = Math.min(this.caps[i], prevH[src]);
          }
        } else {
          // Gentle initial thin winter frost layer (~22% full) so stage looks inviting right away
          for (let i = 0; i < nextCols; i++) {
            const wave = 0.72 + 0.28 * Math.sin(i * 0.24) + 0.16 * Math.cos(i * 0.53);
            this.h[i] = Math.min(this.caps[i], this.caps[i] * 0.24 * wave);
          }
        }
      }

      colIndex(x) {
        const idx = Math.floor((x - this.originX - this.inset) / this.colW);
        return Math.max(0, Math.min(this.cols - 1, idx));
      }

      colX(i) {
        return this.originX + this.inset + (i + 0.5) * this.colW;
      }

      heightAt(x) {
        if (this.cols === 0) return 0;
        if (x < this.originX || x > this.originX + this.width) return 0;
        const i = this.colIndex(x);
        return this.h[i];
      }

      // Deposit snow proportional to falling flake size & settle naturally
      deposit(x, flakeSize, rateMultiplier = 1.0) {
        if (this.cols === 0) return;
        if (x < this.originX + this.inset || x > this.originX + this.width - this.inset) return;
        const c = this.colIndex(x);
        // Bigger snowflakes deposit noticeably more snow volume
        const amount = (0.14 + flakeSize * flakeSize * 0.011) * rateMultiplier;
        const spread = [
          [c - 1, amount * 0.26],
          [c, amount * 0.56],
          [c + 1, amount * 0.26],
        ];
        for (const [idx, amt] of spread) {
          if (idx >= 0 && idx < this.cols) {
            this.h[idx] = Math.min(this.caps[idx], this.h[idx] + amt);
          }
        }
        // Angle-of-repose relaxation around c so snow forms smooth organic drifts
        const lo = Math.max(0, c - 4);
        const hi = Math.min(this.cols - 2, c + 4);
        const maxDiff = 2.0;
        for (let i = lo; i <= hi; i++) {
          const diff = this.h[i] - this.h[i + 1];
          if (diff > maxDiff) {
            const transfer = (diff - maxDiff) * 0.35;
            this.h[i] -= transfer;
            this.h[i + 1] = Math.min(this.caps[i + 1], this.h[i + 1] + transfer);
          } else if (diff < -maxDiff) {
            const transfer = (-diff - maxDiff) * 0.35;
            this.h[i + 1] -= transfer;
            this.h[i] = Math.min(this.caps[i], this.h[i] + transfer);
          }
        }
        if (Math.random() < 0.22 && this.glints.length < 18) {
          this.glints.push({ x, yOff: this.h[c], life: 0, maxLife: 0.48 });
        }
      }

      addFootprint(x) {
        if (this.heightAt(x) < 4) return;
        this.footprints.push({ x, life: 0, maxLife: 7.5 });
        if (this.footprints.length > 26) this.footprints.shift();
      }

      // Scoop snow columns swept by snowplow blade; returns total scooped height
      scoopRange(xLo, xHi) {
        const lo = Math.min(xLo, xHi);
        const hi = Math.max(xLo, xHi);
        let collected = 0;
        const points = [];
        for (let i = 0; i < this.cols; i++) {
          const cx = this.colX(i);
          if (cx >= lo && cx <= hi && this.h[i] > 0.4) {
            collected += this.h[i];
            if (Math.random() < 0.6) points.push({ x: cx, h: this.h[i] });
            this.h[i] = 0;
          }
        }
        // Clear footprints inside swept range
        this.footprints = this.footprints.filter((fp) => fp.x < lo || fp.x > hi);
        return { collected, points };
      }

      // Compute average snow fill level 0..1 across central columns
      getFullness() {
        let sum = 0;
        let cnt = 0;
        for (let i = 2; i < this.cols - 2; i++) {
          if (this.caps[i] > 2) {
            sum += this.h[i] / this.caps[i];
            cnt += 1;
          }
        }
        return cnt > 0 ? sum / cnt : 0;
      }

      // Release all snow into bursts (Shake It Off)
      clearAndSample() {
        const samples = [];
        for (let i = 0; i < this.cols; i += 2) {
          if (this.h[i] > 1.2) {
            samples.push({ x: this.colX(i), h: this.h[i] });
          }
          this.h[i] = 0;
          if (i + 1 < this.cols) this.h[i + 1] = 0;
        }
        this.footprints = [];
        return samples;
      }

      step(dt) {
        for (let i = this.glints.length - 1; i >= 0; i--) {
          this.glints[i].life += dt;
          if (this.glints[i].life >= this.glints[i].maxLife) this.glints.splice(i, 1);
        }
        for (let i = this.footprints.length - 1; i >= 0; i--) {
          this.footprints[i].life += dt;
          if (this.footprints[i].life >= this.footprints[i].maxLife) this.footprints.splice(i, 1);
        }
      }

      // Render crisp Q-version pixel-staircase snowdrift mound!
      draw(ctx, groundY) {
        if (this.cols === 0) return;
        const cw = this.colW;
        const pxStep = 2; // crisp 2px vertical quantization for charming pixel art stair-step!

        // 1. Soft underside shadow along composer edge
        const baseOff = this.originX + this.inset;
        ctx.fillStyle = '#8FB2D9';
        for (let i = 0; i < this.cols; i++) {
          const qh = Math.round(this.h[i] / pxStep) * pxStep;
          if (qh < 2) continue;
          const x = baseOff + i * cw;
          ctx.fillRect(x, groundY - Math.min(qh, 6), cw + 0.4, Math.min(qh, 6) + 2);
        }

        // 2. Main snow body (crisp snow white)
        ctx.fillStyle = '#F7FBFF';
        for (let i = 0; i < this.cols; i++) {
          const qh = Math.round(this.h[i] / pxStep) * pxStep;
          if (qh < 2) continue;
          const x = baseOff + i * cw;
          const topY = groundY - qh;
          const bodyH = Math.max(2, qh - 3);
          ctx.fillRect(x, topY + 2, cw + 0.4, bodyH);
        }

        // 3. Lower ice-blue shading strip inside snowdrift (gives Q-version pixel depth)
        ctx.fillStyle = '#DCEBF8';
        for (let i = 0; i < this.cols; i++) {
          const qh = Math.round(this.h[i] / pxStep) * pxStep;
          if (qh < 6) continue;
          const x = baseOff + i * cw;
          const shadeH = Math.min(6, Math.floor(qh * 0.36));
          ctx.fillRect(x, groundY - shadeH, cw + 0.4, shadeH);
        }

        // 4. Crisp cool-blue top pixel outline (matching snowdrift_wave_long.png palette!)
        ctx.fillStyle = '#8BAAC9';
        for (let i = 0; i < this.cols; i++) {
          const qh = Math.round(this.h[i] / pxStep) * pxStep;
          if (qh < 2) continue;
          const x = baseOff + i * cw;
          const topY = groundY - qh;
          ctx.fillRect(x, topY, cw + 0.4, 2);
        }

        // 5. Subtle pixel footprints on snow surface
        for (const fp of this.footprints) {
          const h = this.heightAt(fp.x);
          if (h < 4) continue;
          const alpha = Math.max(0, 1 - fp.life / fp.maxLife) * 0.65;
          ctx.fillStyle = `rgba(128, 166, 206, ${alpha.toFixed(2)})`;
          ctx.fillRect(Math.round(fp.x - 2), Math.round(groundY - h + 3), 4, 2);
        }

        // 6. Warm golden landing glints
        for (const g of this.glints) {
          const p = g.life / g.maxLife;
          const a = Math.sin(p * Math.PI) * 0.9;
          ctx.fillStyle = `rgba(255, 232, 148, ${a.toFixed(2)})`;
          ctx.fillRect(Math.round(g.x - 1), Math.round(groundY - g.yOff - 2), 3, 3);
        }
      }
    }
