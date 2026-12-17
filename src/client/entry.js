    function apply(ctx) {
      const store = createPetStore();

      ctx.effect(() => {
        const removeStyles = injectStyles();
        const unmountPet = mountWindowPet(store);
        const santaCtrl = mountSantaOverlay(store);

        const status = ctx.uiSession?.sessionStatus;
        const sessions = ctx.sessions?.list;
        let lastStatus;
        let runningStartAt = 0;

        function syncSession() {
          if (!status || !sessions) return;
          const active = Object.values(sessions.getSnapshot().byId)
            .find((session) => (session.retainedBy.mainView ?? 0) > 0);
          const next = status.getSnapshot().get(active?.id);
          const completed = Boolean(
            active?.id && lastStatus?.id === active.id &&
            lastStatus.running && next?.running === false
          );
          const failed = Boolean(
            next?.completionFailed &&
            (lastStatus?.id !== active?.id || !lastStatus?.failed)
          );

          if (next?.running && !lastStatus?.running) {
            runningStartAt = Date.now();
          }

          lastStatus = { id: active?.id, running: next?.running, failed: next?.completionFailed };
          const baseState = next?.pendingInteraction ? 'waiting' : next?.running ? 'working' : 'idle';
          if (baseState === 'idle' && (failed || completed)) {
            store.setSessionStatus(failed ? 'failed' : 'review');
            if (completed && !failed && Date.now() - runningStartAt > 8_000) {
              santaCtrl.maybeTriggerOnCompletion();
            }
          } else {
            store.setSessionStatus(baseState);
          }
        }

        const offSessions = sessions ? sessions.subscribe(syncSession) : () => {};
        const offStatus = status ? status.subscribe(syncSession) : () => {};
        syncSession();

        return () => {
          offSessions();
          offStatus();
          santaCtrl.dispose();
          unmountPet();
          removeStyles();
          store.dispose();
        };
      }, 'xiaokeai-pet: core runtime');

      if (ctx.slots) {
        ctx.slots.inject('settings.section', () =>
          ctx.slots.register(
            {
              name: 'settings.section',
              id: 'xiaokeai-pet',
              order: 65,
              label: () => '小可爱桌宠',
            },
            () => h(PetSettingsSection, { store })
          )
        );

        ctx.slots.inject('settings.section.icon', () =>
          ctx.slots.register(
            {
              name: 'settings.section.icon',
              id: 'xiaokeai-pet',
            },
            PetSettingsIcon
          )
        );

        ctx.slots.inject('conversation.input.dock', () =>
          ctx.slots.register(
            {
              name: 'conversation.input.dock',
              id: 'xiaokeai-christmas-stage',
              order: 999,
            },
            () => h(ChristmasStage, { store })
          )
        );
      }
    }

    return {
      name: 'xiaokeai-pet',
      inject: ['sessions', 'uiSession', 'uiSession.sessionStatus', 'slots'],
      apply,
    };
