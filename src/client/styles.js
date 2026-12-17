    function injectStyles() {
      const id = 'xka-pet-v21-styles';
      if (document.getElementById(id)) return () => {};
      const style = document.createElement('style');
      style.id = id;
      style.textContent = `
        .xka-pixel { image-rendering: pixelated; image-rendering: crisp-edges; user-select: none; -webkit-user-drag: none; }

        /* Window Main Pet */
        .xka-pet-wrap {
          position: fixed;
          z-index: 45;
          user-select: none;
          touch-action: none;
        }
        .xka-pet-btn {
          display: block;
          margin: 0;
          padding: 0;
          border: 0;
          background-color: transparent;
          background-repeat: no-repeat;
          cursor: grab;
          touch-action: none;
          outline: none;
        }
        .xka-pet-btn:focus-visible {
          outline: 2px solid rgba(99, 179, 237, 0.8);
          border-radius: 12px;
        }
        .xka-pet-aura {
          position: absolute;
          inset: -14px;
          pointer-events: none;
          overflow: visible;
        }
        .xka-pet-flake {
          position: absolute;
          pointer-events: none;
          animation: xka-float-snow 3.4s ease-in-out infinite;
        }
        .xka-pet-snow-base {
          position: absolute;
          left: 12%;
          right: 12%;
          bottom: -2px;
          height: 10px;
          border-radius: 50%;
          background: radial-gradient(ellipse at center, rgba(224, 242, 254, 0.58) 0%, rgba(186, 230, 253, 0) 75%);
          pointer-events: none;
        }
        .xka-pet-idle-fx {
          position: absolute;
          inset: -24px -20px 0 -20px;
          pointer-events: none;
          overflow: visible;
        }
        .xka-pet-cocoa {
          position: absolute;
          right: 10px;
          bottom: 24px;
          width: 24px;
          height: auto;
          filter: drop-shadow(0 2px 3px rgba(0,0,0,0.22));
          animation: xka-cocoa-bob 1.8s ease-in-out infinite;
        }
        .xka-pet-steam {
          position: absolute;
          right: 17px;
          bottom: 46px;
          font-size: 11px;
          line-height: 1;
          color: rgba(255, 250, 240, 0.92);
          text-shadow: 0 1px 4px rgba(15, 23, 42, 0.55);
          animation: xka-steam-rise 2.0s ease-out infinite;
        }
        .xka-pet-zzz {
          position: absolute;
          right: 16px;
          top: 8px;
          font-size: 12px;
          font-weight: 700;
          letter-spacing: 1px;
          color: #93c5fd;
          text-shadow: 0 1px 4px rgba(15, 23, 42, 0.7);
          animation: xka-zzz-float 2.4s ease-in-out infinite;
        }
        .xka-pet-sparkle {
          position: absolute;
          left: 50%;
          top: 4px;
          width: 20px;
          height: 20px;
          margin-left: -10px;
          animation: xka-sparkle-pop 0.72s ease-out forwards;
        }
        .xka-ctx-menu {
          position: fixed;
          z-index: 10020;
          min-width: 204px;
          padding: 6px;
          border-radius: 12px;
          background: var(--dsw-menu-surface-fill, var(--dsw-alias-bg-base, #ffffff));
          border: 0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.22));
          box-shadow: 0 12px 32px rgba(0, 0, 0, 0.22);
          color: var(--dsw-alias-label-primary);
          font-size: 13px;
          backdrop-filter: var(--dsw-menu-backdrop-filter, blur(16px));
          -webkit-backdrop-filter: var(--dsw-menu-backdrop-filter, blur(16px));
        }
        .xka-ctx-item {
          display: flex;
          align-items: center;
          gap: 8px;
          width: 100%;
          padding: 7px 10px;
          border: 0;
          border-radius: 8px;
          background: transparent;
          color: var(--dsw-alias-label-primary);
          font-size: 13px;
          text-align: left;
          cursor: pointer;
        }
        .xka-ctx-item:hover {
          background: var(--dsw-alias-interactive-bg-hover, rgba(128,128,128,0.12));
        }
        .xka-ctx-sep {
          height: 1px;
          margin: 4px 6px;
          background: var(--dsw-alias-border-l2, rgba(128,128,128,0.18));
        }

        /* Composer Christmas Sandbox Stage (78px compact slot, 220px upward transparent overflow!) */
        .xka-stage-outer {
          position: relative;
          display: block !important;
          flex: 0 0 78px !important;
          width: 100% !important;
          min-height: 78px !important;
          height: 78px !important;
          padding: 0 var(--dsh-composer-side-clearance, 16px);
          margin: 10px auto -6px;
          pointer-events: none;
          overflow: visible;
          transition: opacity 260ms ease;
          z-index: 6;
          box-sizing: border-box;
        }
        .xka-stage-outer.xka-dimmed {
          opacity: 0.45;
        }
        .xka-stage-inner {
          position: relative;
          width: 100%;
          max-width: var(--dsh-composer-card-max-width, 760px);
          margin: 0 auto;
          height: 100%;
          overflow: visible;
          pointer-events: auto;
          touch-action: none;
        }
        .xka-sandbox-canvas {
          position: absolute;
          left: -90px;
          bottom: -160px;
          width: calc(100% + 180px);
          height: 360px;
          pointer-events: none;
          display: block;
          z-index: 5;
        }
        .xka-stage-meter {
          position: absolute;
          right: 10px;
          top: 2px;
          display: inline-flex;
          align-items: center;
          gap: 5px;
          padding: 1px 7px;
          border-radius: 999px;
          background: var(--dsw-alias-tooltip-bg, rgba(20, 24, 34, 0.72));
          color: var(--dsw-alias-tooltip-label, #ffffff);
          font-size: 10px;
          line-height: 15px;
          opacity: 0;
          transition: opacity 200ms ease;
          pointer-events: none;
          z-index: 12;
        }
        .xka-stage-inner:hover .xka-stage-meter {
          opacity: 0.86;
        }

        /* Fullscreen Santa Sleigh (In-Window) */
        .xka-santa-overlay {
          position: fixed;
          inset: 0;
          pointer-events: none;
          z-index: 9998;
          overflow: hidden;
        }
        .xka-santa-canvas {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          pointer-events: none;
        }
        .xka-gift-btn {
          position: fixed;
          z-index: 9999;
          padding: 0;
          border: 0;
          background: transparent;
          cursor: pointer;
          pointer-events: auto;
          transition: transform 120ms ease;
        }
        .xka-gift-btn:hover {
          transform: scale(1.18) !important;
        }
        .xka-toast {
          position: fixed;
          left: 50%;
          top: 22px;
          transform: translateX(-50%);
          z-index: 10030;
          padding: 9px 16px;
          border-radius: 999px;
          background: var(--dsw-alias-toast-bg, #1f2430);
          border: 0.5px solid var(--dsw-alias-border-l2, rgba(255, 215, 128, 0.4));
          color: var(--dsw-alias-toast-label, #ffffff);
          font-size: 13px;
          font-weight: 500;
          box-shadow: 0 10px 30px rgba(0, 0, 0, 0.25);
          pointer-events: none;
          animation: xka-toast-in 260ms ease;
        }

        /* Settings Page (Light & Dark Theme Native Contrast) */
        .xka-settings {
          display: flex;
          flex-direction: column;
          gap: 18px;
          padding-bottom: 28px;
          color: var(--dsw-alias-label-primary);
          font-size: 14px;
        }
        .xka-hero-card {
          display: flex;
          align-items: center;
          gap: 20px;
          padding: 18px 20px;
          border-radius: var(--dsw-radius-xl, 14px);
          border: 0.5px solid var(--dsw-alias-settings-card-stroke, var(--dsw-alias-border-l2));
          background:
            radial-gradient(circle at 12% 50%, rgba(56, 178, 172, 0.16) 0%, transparent 56%),
            radial-gradient(circle at 92% 20%, rgba(220, 68, 78, 0.11) 0%, transparent 52%),
            var(--dsw-alias-settings-card-fill, var(--dsw-alias-card-fill));
        }
        .xka-hero-stage {
          position: relative;
          width: 98px;
          height: 112px;
          border-radius: 16px;
          background:
            radial-gradient(circle at 50% 42%, rgba(72, 202, 192, 0.22) 0%, rgba(72, 202, 192, 0.04) 70%),
            var(--dsw-alias-button-elevated-fill, var(--dsw-alias-bg-layer-1));
          border: 0.5px solid var(--dsw-alias-border-l2);
          box-shadow: 0 6px 18px rgba(0, 0, 0, 0.08);
          display: flex;
          align-items: flex-end;
          justify-content: center;
          padding-bottom: 8px;
          flex-shrink: 0;
          overflow: visible;
          box-sizing: border-box;
        }
        .xka-hero-mascot {
          height: 94px;
          width: auto;
          filter: drop-shadow(0 5px 8px rgba(15, 45, 55, 0.22));
          transition: transform 200ms ease;
        }
        .xka-hero-stage:hover .xka-hero-mascot {
          transform: translateY(-4px) scale(1.04);
        }
        .xka-hero-content {
          display: flex;
          flex-direction: column;
          gap: 12px;
          min-width: 0;
          flex: 1;
        }
        .xka-hero-title {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 8px;
          font-size: 16px;
          font-weight: 600;
          line-height: 22px;
          color: var(--dsw-alias-label-primary);
          margin: 0 0 4px;
        }
        .xka-hero-sub {
          font-size: 12.5px;
          color: var(--dsw-alias-label-secondary);
          margin: 0;
          line-height: 19px;
        }
        .xka-hero-actions {
          display: flex;
          align-items: center;
          gap: 8px;
          flex-wrap: wrap;
        }
        .xka-btn {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 6px 12px;
          border-radius: 8px;
          border: 0.5px solid var(--dsw-alias-border-l2);
          background: var(--dsw-alias-button-elevated-fill, var(--dsw-alias-bg-layer-1));
          color: var(--dsw-alias-label-primary);
          font-size: 12.5px;
          font-weight: 500;
          cursor: pointer;
          transition: background 140ms ease, border-color 140ms ease, transform 120ms ease;
          box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
        }
        .xka-btn:hover {
          background: var(--dsw-alias-interactive-bg-hover);
          border-color: var(--dsw-alias-border-l1);
        }
        .xka-btn-primary {
          background: #CC3B44;
          border-color: rgba(160, 30, 38, 0.35);
          color: #FFFFFF;
          box-shadow: 0 1px 3px rgba(204, 59, 68, 0.28);
        }
        .xka-btn-primary:hover {
          background: #B52F38;
          border-color: rgba(160, 30, 38, 0.5);
          color: #FFFFFF;
        }
        .xka-group-title {
          font-size: 13px;
          font-weight: 600;
          color: var(--dsw-alias-label-primary);
          margin: 0 0 8px;
        }
        .xka-card {
          border: 0.5px solid var(--dsw-alias-settings-card-stroke, var(--dsw-alias-border-l2));
          border-radius: var(--dsw-radius-xl, 14px);
          background: var(--dsw-alias-settings-card-fill, var(--dsw-alias-card-fill));
          padding: 0 16px;
        }
        .xka-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 20px;
          padding: 14px 0;
          border-bottom: 0.5px solid var(--dsw-alias-border-l2);
        }
        .xka-row:last-child {
          border-bottom: none;
        }
        .xka-row-col {
          flex-direction: column;
          align-items: stretch;
          gap: 10px;
        }
        .xka-row-info {
          min-width: 0;
          flex: 1;
        }
        .xka-row-label {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 6px;
          font-size: 14px;
          line-height: 20px;
          font-weight: 500;
          color: var(--dsw-alias-label-primary);
        }
        .xka-row-desc {
          margin-top: 3px;
          font-size: 12px;
          line-height: 18px;
          color: var(--dsw-alias-label-secondary);
        }
        .xka-badge {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          padding: 2px 8px;
          border-radius: 999px;
          font-size: 11px;
          font-weight: 500;
          line-height: 16px;
          background: var(--dsw-alias-state-business-tertiary, rgba(59, 130, 246, 0.14));
          color: var(--dsw-alias-brand-text, var(--dsw-alias-label-primary));
          border: 0.5px solid var(--dsw-alias-border-l3, rgba(128, 128, 128, 0.16));
        }
        .xka-badge-ok {
          background: var(--dsw-alias-state-success-tertiary, rgba(22, 163, 74, 0.14));
          color: color-mix(in srgb, var(--dsw-alias-state-success-primary, #16a34a) 78%, var(--dsw-alias-label-primary));
          border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary, #16a34a) 28%, transparent);
        }
        .xka-badge-warn {
          background: var(--dsw-alias-state-warn-tertiary, rgba(217, 119, 6, 0.15));
          color: color-mix(in srgb, var(--dsw-alias-state-warn-label, #d97706) 80%, var(--dsw-alias-label-primary));
          border-color: color-mix(in srgb, var(--dsw-alias-state-warn-label, #d97706) 28%, transparent);
        }
        .xka-switch {
          position: relative;
          width: 40px;
          height: 22px;
          border-radius: 999px;
          border: 0;
          padding: 2px;
          background: var(--dsw-alias-border-l1, rgba(148, 163, 184, 0.45));
          cursor: pointer;
          transition: background 180ms ease;
          flex-shrink: 0;
        }
        .xka-switch[data-checked="true"] {
          background: var(--dsw-alias-brand-primary, #3b82f6);
        }
        .xka-switch-thumb {
          display: block;
          width: 18px;
          height: 18px;
          border-radius: 50%;
          background: #ffffff;
          transition: transform 180ms ease, background 180ms ease;
          box-shadow: 0 1px 3px rgba(0, 0, 0, 0.28);
        }
        .xka-switch[data-checked="true"] .xka-switch-thumb {
          transform: translateX(18px);
          background: var(--dsw-alias-label-primary-inverted, #ffffff);
        }
        .xka-seg {
          display: inline-flex;
          padding: 3px;
          border-radius: 9px;
          background: var(--dsw-alias-interactive-bg-hover, rgba(128, 128, 128, 0.12));
          border: 0.5px solid var(--dsw-alias-border-l3, rgba(128, 128, 128, 0.16));
          gap: 2px;
          flex-shrink: 0;
          flex-wrap: wrap;
        }
        .xka-seg-btn {
          border: 0.5px solid transparent;
          background: transparent;
          color: var(--dsw-alias-label-secondary);
          padding: 5px 10px;
          border-radius: 6px;
          font-size: 12px;
          font-weight: 400;
          cursor: pointer;
          white-space: nowrap;
          transition: background 140ms ease, color 140ms ease, box-shadow 140ms ease;
        }
        .xka-seg-btn:hover:not(:disabled):not([data-active="true"]) {
          color: var(--dsw-alias-label-primary);
          background: var(--dsw-alias-interactive-bg-hover);
        }
        .xka-seg-btn[data-active="true"] {
          background: var(--dsw-alias-button-elevated-fill, var(--dsw-alias-bg-base));
          border-color: var(--dsw-alias-border-l2);
          color: var(--dsw-alias-label-primary);
          font-weight: 600;
          box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
        }
        .xka-seg-btn:disabled {
          opacity: 0.42;
          cursor: not-allowed;
        }
        .xka-slider-wrap {
          display: flex;
          align-items: center;
          gap: 10px;
          flex-shrink: 0;
        }
        .xka-slider {
          width: 112px;
          accent-color: #3b82f6;
          cursor: pointer;
        }
        .xka-slider-val {
          width: 38px;
          text-align: right;
          font-size: 12px;
          color: var(--dsw-alias-label-secondary);
          font-variant-numeric: tabular-nums;
        }

        /* Buddy Picker Grid & Plow Livery Cards */
        .xka-buddy-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(112px, 1fr));
          gap: 8px;
        }
        .xka-buddy-chip {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 7px 10px;
          border-radius: 10px;
          border: 0.5px solid var(--dsw-alias-border-l2);
          background: var(--dsw-alias-interactive-bg-hover, rgba(128,128,128,0.06));
          color: var(--dsw-alias-label-secondary);
          cursor: pointer;
          font-size: 12.5px;
          transition: background 140ms ease, border-color 140ms ease, color 140ms ease;
        }
        .xka-buddy-chip[data-active="true"] {
          background: var(--dsw-alias-button-elevated-fill, var(--dsw-alias-bg-base));
          border-color: var(--dsw-alias-border-selected, #3b82f6);
          color: var(--dsw-alias-label-primary);
          font-weight: 600;
          box-shadow: 0 1px 4px rgba(0, 0, 0, 0.08);
        }
        .xka-buddy-chip img {
          height: 26px;
          width: auto;
          flex-shrink: 0;
        }

        .xka-plow-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(126px, 1fr));
          gap: 8px;
        }
        .xka-plow-card {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 5px;
          padding: 8px 6px;
          border-radius: 10px;
          border: 0.5px solid var(--dsw-alias-border-l2);
          background: var(--dsw-alias-interactive-bg-hover, rgba(128,128,128,0.06));
          color: var(--dsw-alias-label-secondary);
          cursor: pointer;
          font-size: 12px;
          transition: background 140ms ease, border-color 140ms ease, color 140ms ease;
        }
        .xka-plow-card[data-active="true"] {
          background: var(--dsw-alias-button-elevated-fill, var(--dsw-alias-bg-base));
          border-color: var(--dsw-alias-border-selected, #3b82f6);
          color: var(--dsw-alias-label-primary);
          font-weight: 600;
          box-shadow: 0 1px 4px rgba(0, 0, 0, 0.08);
        }
        .xka-plow-card img {
          height: 36px;
          width: auto;
        }

        @keyframes xka-float-snow {
          0% { opacity: 0; transform: translateY(-4px) scale(0.8); }
          35% { opacity: 0.88; }
          100% { opacity: 0; transform: translateY(34px) scale(1); }
        }
        @keyframes xka-cocoa-bob {
          0%, 100% { transform: translateY(0) rotate(-4deg); }
          50% { transform: translateY(-3px) rotate(4deg); }
        }
        @keyframes xka-steam-rise {
          0% { opacity: 0; transform: translateY(4px) scale(0.8); }
          35% { opacity: 0.95; }
          100% { opacity: 0; transform: translateY(-18px) scale(1.1); }
        }
        @keyframes xka-zzz-float {
          0% { opacity: 0; transform: translate(0, 6px) scale(0.82); }
          30% { opacity: 0.95; }
          100% { opacity: 0; transform: translate(10px, -16px) scale(1.12); }
        }
        @keyframes xka-sparkle-pop {
          0% { opacity: 0; transform: translateY(8px) scale(0.5) rotate(-18deg); }
          40% { opacity: 1; transform: translateY(-8px) scale(1.15) rotate(12deg); }
          100% { opacity: 0; transform: translateY(-20px) scale(0.75) rotate(28deg); }
        }
        @keyframes xka-toast-in {
          from { opacity: 0; transform: translate(-50%, -10px); }
          to { opacity: 1; transform: translate(-50%, 0); }
        }
      `;
      document.head.appendChild(style);
      return () => style.remove();
    }

    function showToast(text, durationMs = 3400) {
      const el = document.createElement('div');
      el.className = 'xka-toast';
      el.textContent = text;
      document.body.appendChild(el);
      setTimeout(() => {
        el.style.transition = 'opacity 280ms ease';
        el.style.opacity = '0';
        setTimeout(() => el.remove(), 300);
      }, durationMs);
    }
