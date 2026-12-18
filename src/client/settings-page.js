    // Crisp iconfont-style linear vector icon (matches DSH OutlineRegular icons)
    function PetSettingsIcon({ size = 16 }) {
      return h(
        'svg',
        {
          width: size,
          height: size,
          viewBox: '0 0 16 16',
          fill: 'none',
          xmlns: 'http://www.w3.org/2000/svg',
          style: { display: 'block', flexShrink: 0 },
        },
        h('path', {
          d: 'M8 1.5L6.55 4.65H9.45L8 1.5Z',
          stroke: 'currentColor',
          strokeWidth: '1.3',
          strokeLinejoin: 'round',
        }),
        h('path', {
          d: 'M5.2 4.8L3.4 3.1C2.9 2.65 2.2 3.1 2.45 3.75L3.3 6C2.65 6.95 2.3 8.1 2.3 9.3C2.3 12.25 4.75 14.3 8 14.3C11.25 14.3 13.7 12.25 13.7 9.3C13.7 8.1 13.35 6.95 12.7 6L13.55 3.75C13.8 3.1 13.1 2.65 12.6 3.1L10.8 4.8',
          stroke: 'currentColor',
          strokeWidth: '1.35',
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        }),
        h('circle', { cx: '6.1', cy: '9.1', r: '0.85', fill: 'currentColor' }),
        h('circle', { cx: '9.9', cy: '9.1', r: '0.85', fill: 'currentColor' }),
        h('path', {
          d: 'M6.6 11.15C7.05 11.7 8.95 11.7 9.4 11.15',
          stroke: 'currentColor',
          strokeWidth: '1.25',
          strokeLinecap: 'round',
        })
      );
    }

    function Toggle({ checked, onChange, label }) {
      return h(
        'button',
        {
          type: 'button',
          role: 'switch',
          'aria-checked': String(checked),
          'aria-label': label,
          'data-checked': String(checked),
          className: 'xka-switch',
          onClick: () => onChange(!checked),
        },
        h('span', { className: 'xka-switch-thumb' })
      );
    }

    function Segmented({ value, options, onChange }) {
      return h(
        'div',
        { className: 'xka-seg', role: 'radiogroup' },
        options.map((opt) =>
          h(
            'button',
            {
              key: String(opt.value),
              type: 'button',
              role: 'radio',
              'aria-checked': String(value === opt.value),
              'data-active': String(value === opt.value),
              disabled: Boolean(opt.disabled),
              title: opt.title,
              className: 'xka-seg-btn',
              onClick: () => onChange(opt.value),
            },
            opt.label
          )
        )
      );
    }

    function SettingRow({ label, desc, badge, badgeType, control, vertical = false }) {
      return h(
        'div',
        { className: 'xka-row' + (vertical ? ' xka-row-col' : '') },
        h(
          'div',
          { className: 'xka-row-info' },
          h(
            'div',
            { className: 'xka-row-label' },
            h('span', null, label),
            badge && h('span', {
              className: 'xka-badge' + (badgeType === 'ok' ? ' xka-badge-ok' : badgeType === 'warn' ? ' xka-badge-warn' : ''),
            }, badge)
          ),
          desc && h('div', { className: 'xka-row-desc' }, desc)
        ),
        control
      );
    }

    function PetSettingsSection({ store }) {
      const [snap, setSnap] = React.useState(() => store.getSnapshot());
      React.useEffect(() => store.subscribe(setSnap), [store]);

      const cfg = snap.config;
      const xmasActive = isChristmasActive(cfg);
      const set = (patch) => store.patchConfig(patch);

      const placementBadge = cfg.placementMode === 'desktop'
        ? (snap.nativeRunning ? 'macOS 原生桌面运行中' : (snap.nativeSupported ? '正在启动原生窗口' : '已自动回退窗口模式'))
        : '窗口内悬浮';

      const enabledBuddies = Array.isArray(cfg.enabledBuddies) ? cfg.enabledBuddies : ALL_BUDDY_IDS;
      const toggleBuddy = (id) => {
        const has = enabledBuddies.includes(id);
        const next = has ? enabledBuddies.filter((x) => x !== id) : [...enabledBuddies, id];
        set({ enabledBuddies: next });
      };

      return h(
        'div',
        { className: 'xka-settings', 'data-xiaokeai-settings': 'true' },

        // Hero Showcase Card
        h(
          'div',
          { className: 'xka-hero-card' },
          h(
            'div',
            { className: 'xka-hero-stage' },
            h('img', {
              src: xmasActive ? A.uWave : A.pluginIcon,
              alt: '小可爱',
              className: (xmasActive ? 'xka-pixel ' : '') + 'xka-hero-mascot',
            })
          ),
          h(
            'div',
            { className: 'xka-hero-content' },
            h(
              'div',
              null,
              h(
                'h3',
                { className: 'xka-hero-title' },
                h('span', null, '小可爱桌宠 · v2.1 圣诞像素沙盒'),
                h('span', {
                  className: 'xka-badge ' + (snap.nativeRunning ? 'xka-badge-ok' : ''),
                }, placementBadge)
              ),
              h(
                'p',
                { className: 'xka-hero-sub' },
                '小可爱与 6 位 Q 版像素圣诞伙伴同台互动，支持真实落雪积雪、4 款涂装铲雪车清雪、可拖拽物理道具与独立主桌宠圣诞换装。'
              )
            ),
            h(
              'div',
              { className: 'xka-hero-actions' },
              h('button', {
                type: 'button',
                className: 'xka-btn xka-btn-primary',
                onClick: () => store.triggerSanta('auto'),
              }, '🎅 试飞圣诞小可爱雪橇'),
              h('button', {
                type: 'button',
                className: 'xka-btn',
                onClick: () => {
                  store.triggerPlow();
                  showToast('🚜 小可爱已驾驶铲雪车出发，回到对话页观看清雪！', 2600);
                },
              }, '🚜 立即出车铲雪'),
              h('button', {
                type: 'button',
                className: 'xka-btn',
                onClick: () => {
                  store.triggerSnowballFight();
                  showToast('❄️ 雪景伙伴打雪仗已开启！', 2400);
                },
              }, '❄️ 触发打雪仗'),
              h('button', {
                type: 'button',
                className: 'xka-btn',
                onClick: () => {
                  store.shakeSnow();
                  showToast('💨 已震落对话框积雪', 2000);
                },
              }, '💨 震落积雪'),
              h('button', {
                type: 'button',
                className: 'xka-btn',
                onClick: () => {
                  store.resetPosition();
                  showToast('📍 已重置主桌宠位置', 2000);
                },
              }, '📍 重置位置')
            )
          )
        ),

        // Group 1: Main Pet Settings
        h(
          'section',
          null,
          h('h4', { className: 'xka-group-title' }, '独立主桌宠设置'),
          h(
            'div',
            { className: 'xka-card' },
            h(SettingRow, {
              label: '启用小可爱主桌宠',
              desc: '在桌面或 DSH 窗口右下角常驻一只小可爱陪伴工作（与对话框雪景小剧场独立）。',
              control: h(Toggle, {
                label: '启用小可爱主桌宠',
                checked: cfg.petEnabled,
                onChange: (v) => set({ petEnabled: v }),
              }),
            }),
            h(SettingRow, {
              label: '放置模式',
              desc: snap.nativeSupported
                ? '选择「macOS 独立桌面」将启动原生透明无边框桌宠，脱离浏览器自由拖放到桌面任意角落。'
                : '当前环境未检测到 macOS 原生桌宠支持，已自动保持在 DSH 窗口内悬浮。',
              badge: snap.nativeError ? '原生提示' : (snap.nativeSupported ? 'macOS 原生就绪' : '仅窗口内'),
              badgeType: snap.nativeError ? 'warn' : (snap.nativeSupported ? 'ok' : undefined),
              control: h(Segmented, {
                value: cfg.placementMode,
                onChange: (v) => set({ placementMode: v }),
                options: [
                  { value: 'window', label: '窗口内悬浮' },
                  {
                    value: 'desktop',
                    label: 'macOS 独立桌面',
                    disabled: !snap.nativeSupported,
                    title: snap.nativeSupported ? '脱离浏览器，原生透明悬浮到桌面' : '需要 macOS 本地 Host 环境',
                  },
                ],
              }),
            }),
            h(SettingRow, {
              label: '节日专属换装形象',
              desc: '圣诞主题开启时，为主桌宠换上红白圣诞围巾、冬青铃铛头饰与环绕像素雪花氛围（窗口与 macOS 原生同步）。',
              badge: xmasActive && cfg.petFestivalSkin !== false ? '圣诞限定装 🧣' : '日常装',
              badgeType: xmasActive && cfg.petFestivalSkin !== false ? 'ok' : undefined,
              control: h(Toggle, {
                label: '节日专属换装形象',
                checked: cfg.petFestivalSkin !== false,
                onChange: (v) => set({ petFestivalSkin: v }),
              }),
            }),
            h(SettingRow, {
              label: '桌宠大小',
              desc: '调整主桌宠显示缩放比例，桌面模式与窗口模式同步生效。',
              control: h(Segmented, {
                value: cfg.petScale,
                onChange: (v) => set({ petScale: v }),
                options: [
                  { value: 0.75, label: '小 (75%)' },
                  { value: 1.0, label: '标准 (100%)' },
                  { value: 1.25, label: '大 (125%)' },
                ],
              }),
            }),
            h(SettingRow, {
              label: '桌宠透明度',
              desc: '适当调低透明度可在编码/阅读时减少视觉遮挡。',
              control: h(
                'div',
                { className: 'xka-slider-wrap' },
                h('input', {
                  type: 'range',
                  min: 40,
                  max: 100,
                  step: 5,
                  value: Math.round((cfg.petOpacity ?? 1) * 100),
                  className: 'xka-slider',
                  onChange: (e) => set({ petOpacity: Number(e.target.value) / 100 }),
                }),
                h('span', { className: 'xka-slider-val' }, Math.round((cfg.petOpacity ?? 1) * 100) + '%')
              ),
            }),
            h(SettingRow, {
              label: '联动 DSH 会话状态',
              desc: '自动同步当前会话的工作、等待输入、完成检查与失败动作；空闲时小可爱会自动触发张望、小跳、踱步、喝热可可、打盹等灵动待机状态。',
              control: h(Toggle, {
                label: '联动 DSH 会话状态',
                checked: cfg.syncSessionStatus,
                onChange: (v) => set({ syncSessionStatus: v }),
              }),
            })
          )
        ),

        // Group 2: Christmas Sandbox & 6 Pixel Buddies
        h(
          'section',
          null,
          h('h4', { className: 'xka-group-title' }, '圣诞雪景沙盒与 6 位像素伙伴'),
          h(
            'div',
            { className: 'xka-card' },
            h(SettingRow, {
              label: '圣诞节主题总控',
              desc: '控制对话框雪景沙盒、主桌宠圣诞换装与圣诞小可爱雪橇全屏彩蛋的开启策略。',
              badge: xmasActive ? '已激活 🎄' : '已关闭',
              badgeType: xmasActive ? 'ok' : undefined,
              control: h(Segmented, {
                value: cfg.christmasMode,
                onChange: (v) => set({ christmasMode: v }),
                options: [
                  { value: 'on', label: '常驻开启' },
                  { value: 'seasonal', label: '圣诞季自动' },
                  { value: 'off', label: '关闭' },
                ],
              }),
            }),
            h(SettingRow, {
              label: '对话框上方雪景沙盒',
              desc: '在对话输入框顶边渲染动态积雪、可移动圣诞道具与 7 角色自主玩耍舞台。',
              control: h(Toggle, {
                label: '对话框上方雪景沙盒',
                checked: cfg.composerStageEnabled,
                onChange: (v) => set({ composerStageEnabled: v }),
              }),
            }),
            h(SettingRow, {
              label: '出场圣诞伙伴',
              desc: '点击自由挑选与小可爱同台玩耍、打雪仗、堆雪人、踢圣诞树和跳树顶的 Q 版像素伙伴。',
              badge: `已选 ${enabledBuddies.length} / 6 位`,
              badgeType: enabledBuddies.length > 0 ? 'ok' : undefined,
              vertical: true,
              control: h(
                'div',
                { className: 'xka-buddy-grid' },
                BUDDY_DEFS.map((b) =>
                  h(
                    'button',
                    {
                      key: b.id,
                      type: 'button',
                      className: 'xka-buddy-chip',
                      'data-active': String(enabledBuddies.includes(b.id)),
                      onClick: () => toggleBuddy(b.id),
                    },
                    h('img', { src: b.src, alt: b.label, className: 'xka-pixel' }),
                    h('span', null, b.label)
                  )
                )
              ),
            }),
            h(SettingRow, {
              label: '雪景布置丰满度',
              desc: '简约（雪堡+树+雪人）、标准（含路灯/木牌/铃铛/烟囱彩蛋）、热闹（双圣诞树+热可可）。',
              control: h(Segmented, {
                value: cfg.stageRichness,
                onChange: (v) => set({ stageRichness: v }),
                options: [
                  { value: 'minimal', label: '简约' },
                  { value: 'standard', label: '标准' },
                  { value: 'rich', label: '热闹' },
                ],
              }),
            }),
            h(SettingRow, {
              label: '可移动物理道具与顽皮互动',
              desc: '允许鼠标拖拽抛甩圣诞树/雪人/伙伴（高空自动开降落伞），并允许伙伴把圣诞树踢飞。',
              control: h(Toggle, {
                label: '可移动物理道具与顽皮互动',
                checked: cfg.propsMovable !== false,
                onChange: (v) => set({ propsMovable: v }),
              }),
            }),
            h(SettingRow, {
              label: '互动活跃频率',
              desc: '控制伙伴打雪仗、发射雪球大炮、滚雪球堆雪人与跳上圣诞树顶的节奏。',
              control: h(Segmented, {
                value: cfg.playFrequency,
                onChange: (v) => set({ playFrequency: v }),
                options: [
                  { value: 'quiet', label: '安静' },
                  { value: 'normal', label: '正常' },
                  { value: 'lively', label: '活泼' },
                ],
              }),
            })
          )
        ),

        // Group 3: Dynamic Snow Physics & 4-Livery Snowplow
        h(
          'section',
          null,
          h('h4', { className: 'xka-group-title' }, '真实积雪与 4 款涂装小可爱铲雪车'),
          h(
            'div',
            { className: 'xka-card' },
            h(SettingRow, {
              label: '飘雪密度',
              desc: '雪花落地后将随时间真实堆厚地面像素雪丘。',
              control: h(Segmented, {
                value: cfg.snowDensity,
                onChange: (v) => set({ snowDensity: v }),
                options: [
                  { value: 'off', label: '关闭' },
                  { value: 'light', label: '微雪' },
                  { value: 'medium', label: '适中' },
                  { value: 'heavy', label: '大雪' },
                ],
              }),
            }),
            h(SettingRow, {
              label: '雪花尺寸',
              desc: '雪花越大，单片落地带来的积雪增长越明显。',
              control: h(Segmented, {
                value: cfg.snowFlakeSize || 'medium',
                onChange: (v) => set({ snowFlakeSize: v }),
                options: [
                  { value: 'small', label: '细雪' },
                  { value: 'medium', label: '标准' },
                  { value: 'large', label: '鹅毛大雪' },
                ],
              }),
            }),
            h(SettingRow, {
              label: '最大积雪厚度',
              desc: '控制输入框顶边可堆积的最大像素雪丘高度。',
              control: h(Segmented, {
                value: cfg.snowMaxDepth || 'medium',
                onChange: (v) => set({ snowMaxDepth: v }),
                options: [
                  { value: 'thin', label: '薄雪' },
                  { value: 'medium', label: '适中' },
                  { value: 'thick', label: '厚雪' },
                ],
              }),
            }),
            h(SettingRow, {
              label: '小可爱铲雪车涂装',
              desc: '小可爱将亲自驾驶所选 Q 版像素涂装铲雪车登场清雪，支持 4 款涂装轮换。',
              vertical: true,
              control: h(
                'div',
                { className: 'xka-plow-grid' },
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'xka-plow-card',
                    'data-active': String((cfg.plowLivery || 'random') === 'random'),
                    onClick: () => set({ plowLivery: 'random' }),
                  },
                  h('span', { style: { fontSize: '24px', lineHeight: '36px' } }, '🎲'),
                  h('span', null, '四款轮换')
                ),
                ...PLOW_LIVERIES.map((l) =>
                  h(
                    'button',
                    {
                      key: l.id,
                      type: 'button',
                      className: 'xka-plow-card',
                      'data-active': String(cfg.plowLivery === l.id),
                      onClick: () => set({ plowLivery: l.id }),
                    },
                    h('img', { src: l.src, alt: l.label, className: 'xka-pixel' }),
                    h('span', null, l.label)
                  )
                )
              ),
            }),
            h(SettingRow, {
              label: '积雪自动出车阈值',
              desc: '当地面平均积雪达到该比例时，小可爱自动驾车出场推起雪浪清理积雪。',
              control: h(Segmented, {
                value: cfg.plowAutoThreshold ?? 72,
                onChange: (v) => set({ plowAutoThreshold: v }),
                options: [
                  { value: 55, label: '55% 勤快' },
                  { value: 72, label: '72% 标准' },
                  { value: 88, label: '88% 厚雪' },
                  { value: 0, label: '仅手动' },
                ],
              }),
            })
          )
        ),

        // Group 4: Fullscreen Santa Sleigh Flyover
        h(
          'section',
          null,
          h('h4', { className: 'xka-group-title' }, '全屏圣诞小可爱雪橇彩蛋'),
          h(
            'div',
            { className: 'xka-card' },
            h(SettingRow, {
              label: '启用圣诞小可爱雪橇飞跃',
              desc: '穿着圣诞老人装扮的小可爱驾驯鹿雪橇划过屏幕，洒落金色星尘并在雪景中空投可拆礼物盒。',
              control: h(Toggle, {
                label: '启用圣诞小可爱雪橇飞跃',
                checked: cfg.santaEnabled,
                onChange: (v) => set({ santaEnabled: v }),
              }),
            }),
            h(SettingRow, {
              label: '触发方式',
              desc: '选择定时自动随机触发、会话任务完成时庆祝触发，或仅在手动点击时触发。',
              control: h(Segmented, {
                value: cfg.santaTriggerMode,
                onChange: (v) => set({ santaTriggerMode: v }),
                options: [
                  { value: 'both', label: '定时+完成' },
                  { value: 'timer', label: '仅定时' },
                  { value: 'completion', label: '仅完成' },
                  { value: 'manual', label: '仅手动' },
                ],
              }),
            }),
            h(SettingRow, {
              label: '定时触发间隔',
              desc: '自动随机飞跃的时间间隔（仅在前台活跃时触发）。',
              control: h(Segmented, {
                value: cfg.santaIntervalMinutes,
                onChange: (v) => set({ santaIntervalMinutes: v }),
                options: [
                  { value: 5, label: '5 分钟' },
                  { value: 15, label: '15 分钟' },
                  { value: 30, label: '30 分钟' },
                ],
              }),
            }),
            h(SettingRow, {
              label: 'macOS 原生跨整个显示器全屏飞跃',
              desc: snap.nativeSupported
                ? '开启后圣诞小可爱将通过原生透明穿透层驾雪橇飞跃整个 macOS 屏幕；关闭则在 DSH 窗口内飞跃（可点击接礼物）。'
                : '非 macOS 环境将自动在 DSH 窗口内播放全屏雪橇飞跃（支持点击礼物拆祝福）。',
              control: h(Toggle, {
                label: 'macOS 原生跨整个显示器全屏飞跃',
                checked: cfg.santaFullscreenNative,
                onChange: (v) => set({ santaFullscreenNative: v }),
              }),
            })
          )
        ),

        // Group 5: Focus & Performance
        h(
          'section',
          null,
          h('h4', { className: 'xka-group-title' }, '专注与性能'),
          h(
            'div',
            { className: 'xka-card' },
            h(SettingRow, {
              label: '输入专注免打扰',
              desc: '在对话输入框打字时，自动柔化降低雪景透明度，减少注意力分散。',
              control: h(Toggle, {
                label: '输入专注免打扰',
                checked: cfg.focusAutoDim,
                onChange: (v) => set({ focusAutoDim: v }),
              }),
            }),
            h(SettingRow, {
              label: '减少动态效果',
              desc: '低耗能模式：暂停飘雪与自主走动动画，以静态像素场景呈现。',
              control: h(Segmented, {
                value: cfg.reducedMotionMode,
                onChange: (v) => set({ reducedMotionMode: v }),
                options: [
                  { value: 'system', label: '跟随系统' },
                  { value: 'on', label: '强制精简' },
                  { value: 'off', label: '完整动画' },
                ],
              }),
            })
          )
        )
      );
    }
