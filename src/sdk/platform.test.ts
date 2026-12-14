import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AdSenseBreakOptions,
  CrazyGamesAdCallbacks,
  PlatformManager,
} from './platform';

test('CrazyGames SDK v3 uses callback-based requestAd and clears banners on gameplayStart', async () => {
  const events: string[] = [];
  let nowMs = 100_000;

  const pm = new PlatformManager(
    'crazygames',
    () => ({
      CrazyGames: {
        SDK: {
          environment: 'crazygames',
          init: async () => {
            events.push('init');
          },
          game: {
            loadingStart: () => events.push('loadingStart'),
            loadingStop: () => events.push('loadingStop'),
            gameplayStart: () => events.push('gameplayStart'),
            gameplayStop: () => events.push('gameplayStop'),
            happytime: () => events.push('happytime'),
          },
          ad: {
            requestAd: (type: 'midgame' | 'rewarded', callbacks?: CrazyGamesAdCallbacks) => {
              events.push(`requestAd:${type}`);
              callbacks?.adStarted?.();
              callbacks?.adFinished?.();
            },
          },
          banner: {
            requestResponsiveBanner: (id: string) => {
              events.push(`banner:${id}`);
            },
            clearAllBanners: () => {
              events.push('clearBanners');
            },
          },
        },
      },
    }),
    0,
    60_000,
    () => nowMs
  );

  await pm.init();
  pm.loadingFinished();
  assert.equal(pm.supportsBanner, true);
  await pm.requestResponsiveBanner('cg-gameover-banner');

  pm.gameplayStart();
  assert.ok(events.includes('clearBanners'));
  assert.ok(events.includes('gameplayStart'));

  let paused = 0;
  let resumed = 0;
  const shown = await pm.commercialBreak(
    () => {
      paused++;
    },
    () => {
      resumed++;
    },
    { lastRunSeconds: 25 }
  );
  assert.equal(shown, true);
  assert.equal(paused, 1);
  assert.equal(resumed, 1);
  assert.ok(events.includes('requestAd:midgame'));

  // Cooldown blocks immediate second midgame break
  nowMs += 20_000;
  const blocked = await pm.commercialBreak(
    () => {
      paused++;
    },
    () => {
      resumed++;
    },
    { lastRunSeconds: 30 }
  );
  assert.equal(blocked, false);

  // Rewarded ad still works regardless of midgame cooldown
  const rewarded = await pm.rewardedBreak(
    () => {
      paused++;
    },
    () => {
      resumed++;
    },
    'revive_run'
  );
  assert.equal(rewarded, true);
  assert.ok(events.includes('requestAd:rewarded'));
});

test('Google AdSense H5 Games Ads handles next and rewarded breaks accurately', async () => {
  const calls: string[] = [];
  let simulateView = true;

  const pm = new PlatformManager(
    'adsense',
    () => ({
      adConfig: (opts) => {
        calls.push(`config:${opts.sound ?? 'default'}`);
      },
      adBreak: (opts: AdSenseBreakOptions) => {
        calls.push(`break:${opts.type}:${opts.name}`);
        if (opts.type === 'next') {
          opts.beforeAd?.();
          opts.afterAd?.();
          opts.adBreakDone?.({ breakStatus: 'viewed' });
        } else if (opts.type === 'reward') {
          opts.beforeReward?.(() => {
            opts.beforeAd?.();
            if (simulateView) {
              opts.adViewed?.();
            } else {
              opts.adDismissed?.();
            }
            opts.afterAd?.();
            opts.adBreakDone?.({ breakStatus: simulateView ? 'viewed' : 'dismissed' });
          });
        }
      },
    }),
    0,
    60_000,
    () => 100_000
  );

  await pm.init();
  assert.ok(calls.includes('config:on'));

  let audioEvents: string[] = [];
  const mid = await pm.commercialBreak(
    () => audioEvents.push('pause'),
    () => audioEvents.push('resume'),
    { lastRunSeconds: 20, placementName: 'retry_run' }
  );
  assert.equal(mid, true);
  assert.deepEqual(audioEvents, ['pause', 'resume']);

  // Short runs (<10s) skip commercial break
  const skippedShort = await pm.commercialBreak(
    () => audioEvents.push('pause'),
    () => audioEvents.push('resume'),
    { lastRunSeconds: 4 }
  );
  assert.equal(skippedShort, false);

  // Viewed rewarded ad returns true
  simulateView = true;
  const rewardOk = await pm.rewardedBreak(
    () => {},
    () => {},
    'double_score'
  );
  assert.equal(rewardOk, true);

  // Dismissed rewarded ad returns false
  simulateView = false;
  const rewardDismissed = await pm.rewardedBreak(
    () => {},
    () => {},
    'double_score'
  );
  assert.equal(rewardDismissed, false);
});

test('CrazyGames SDK data module syncs safely when active and guards disabled env', async () => {
  const store = new Map<string, string>();
  let env: 'crazygames' | 'disabled' = 'crazygames';

  const pm = new PlatformManager('crazygames', () => ({
    CrazyGames: {
      SDK: {
        environment: env,
        init: async () => {},
        game: {
          loadingStart: () => {},
          loadingStop: () => {},
          gameplayStart: () => {},
          gameplayStop: () => {},
          happytime: () => {},
        },
        ad: {
          requestAd: () => {},
        },
        data: {
          getItem: (k: string) => store.get(k) ?? null,
          setItem: (k: string, v: string) => {
            store.set(k, v);
          },
        },
      },
    },
  }));

  await pm.init();
  assert.equal(pm.supportsPortalCloudData, true);
  assert.equal(pm.setDataItem('neon_pulse_local_board', '[{"score":100}]'), true);
  assert.equal(pm.getDataItem('neon_pulse_local_board'), '[{"score":100}]');

  // Disabled environment safely blocks data calls
  env = 'disabled';
  assert.equal(pm.supportsPortalCloudData, false);
  assert.equal(pm.setDataItem('neon_pulse_local_board', '[]'), false);
  assert.equal(pm.getDataItem('neon_pulse_local_board'), null);
});

test('CrazyGames SDK settings.muteAudio syncs portal mute and keeps loadingStart before loadingStop on slow init', async () => {
  const events: string[] = [];
  let listener: ((settings: { muteAudio?: boolean }) => void) | undefined;
  let resolveInit!: () => void;

  const pm = new PlatformManager('crazygames', () => ({
    CrazyGames: {
      SDK: {
        environment: 'crazygames',
        init: () =>
          new Promise<void>((resolve) => {
            resolveInit = resolve;
          }),
        game: {
          settings: { muteAudio: true },
          addSettingsChangeListener: (fn) => {
            listener = fn;
          },
          removeSettingsChangeListener: (fn) => {
            if (listener === fn) listener = undefined;
          },
          loadingStart: () => events.push('loadingStart'),
          loadingStop: () => events.push('loadingStop'),
          gameplayStart: () => events.push('gameplayStart'),
          gameplayStop: () => events.push('gameplayStop'),
          happytime: () => events.push('happytime'),
        },
        ad: {
          requestAd: () => {},
        },
      },
    },
  }));

  const muteHistory: boolean[] = [];
  const unsubscribe = pm.subscribePortalMute((m) => muteHistory.push(m));

  const initPromise = pm.init();
  // Simulate timeout firing loadingFinished() before SDK.init() settles
  pm.loadingFinished();
  assert.deepEqual(events, []);

  resolveInit();
  await initPromise;

  assert.deepEqual(events, ['loadingStart', 'loadingStop']);
  assert.equal(pm.portalMuteAudio, true);
  assert.deepEqual(muteHistory, [false, true]);

  listener?.({ muteAudio: false });
  assert.equal(pm.portalMuteAudio, false);
  assert.deepEqual(muteHistory, [false, true, false]);

  unsubscribe();
  pm.dispose();
  assert.equal(listener, undefined);
});
