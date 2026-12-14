export interface PokiSDKShape {
  init: () => Promise<void>;
  gameLoadingFinished: () => void;
  gameplayStart: () => void;
  gameplayStop: () => void;
  commercialBreak: (onStart?: () => void) => Promise<void>;
  rewardedBreak: (onStart?: () => void) => Promise<boolean>;
}

export interface CrazyGamesAdCallbacks {
  adStarted?: () => void;
  adFinished?: () => void;
  adError?: (error: unknown) => void;
}

export interface CrazyGamesSettings {
  muteAudio?: boolean;
  disableChat?: boolean;
}

export interface CrazyGamesSDKShape {
  SDK: {
    environment: 'crazygames' | 'local' | 'disabled';
    init: () => Promise<void>;
    game: {
      loadingStart: () => void;
      loadingStop: () => void;
      gameplayStart: () => void;
      gameplayStop: () => void;
      happytime: () => void;
      settings?: CrazyGamesSettings;
      addSettingsChangeListener?: (listener: (settings: CrazyGamesSettings) => void) => void;
      removeSettingsChangeListener?: (listener: (settings: CrazyGamesSettings) => void) => void;
    };
    ad: {
      requestAd: (
        type: 'midgame' | 'rewarded',
        callbacks?: CrazyGamesAdCallbacks
      ) => void | Promise<void>;
      hasAdblock?: () => Promise<boolean>;
    };
    banner?: {
      requestResponsiveBanner: (containerId: string) => Promise<void> | void;
      clearBanner?: (containerId: string) => void;
      clearAllBanners?: () => void;
    };
    data?: {
      getItem: (key: string) => string | null;
      setItem: (key: string, value: string) => void;
      removeItem?: (key: string) => void;
      clear?: () => void;
    };
  };
}

export interface AdSenseBreakOptions {
  type: 'start' | 'pause' | 'next' | 'browse' | 'reward';
  name: string;
  beforeAd?: () => void;
  afterAd?: () => void;
  beforeReward?: (showAdFn: () => void) => void;
  adDismissed?: () => void;
  adViewed?: () => void;
  adBreakDone?: (placementInfo: { breakStatus: string }) => void;
}

export interface AdSenseConfigOptions {
  preloadAdBreaks?: 'on' | 'auto';
  sound?: 'on' | 'off';
  onReady?: () => void;
}

declare global {
  interface Window {
    PokiSDK?: PokiSDKShape;
    CrazyGames?: CrazyGamesSDKShape;
    adBreak?: (options: AdSenseBreakOptions) => void;
    adConfig?: (options: AdSenseConfigOptions) => void;
  }
}

export type PlatformTarget = 'crazygames' | 'poki' | 'adsense' | 'local';

export interface PlatformHost {
  PokiSDK?: PokiSDKShape;
  CrazyGames?: CrazyGamesSDKShape;
  adBreak?: (options: AdSenseBreakOptions) => void;
  adConfig?: (options: AdSenseConfigOptions) => void;
}

export const DEFAULT_MIDGAME_COOLDOWN_MS = 60_000;
export const MIN_RUN_SECONDS_FOR_MIDGAME = 10;

function detectDefaultTarget(): PlatformTarget {
  try {
    const envTarget = (import.meta as unknown as { env?: Record<string, string> }).env
      ?.VITE_PLATFORM as PlatformTarget | undefined;
    if (
      envTarget === 'poki' ||
      envTarget === 'crazygames' ||
      envTarget === 'adsense' ||
      envTarget === 'local'
    ) {
      return envTarget;
    }
  } catch {
    // Fallback outside Vite runtime (e.g. unit tests)
  }
  return 'crazygames';
}

export class PlatformManager {
  private initialized = false;
  private initPromise: Promise<void> | null = null;
  private isGameplayActive = false;
  private lastMidgameAt = 0;
  private portalMute = false;
  private loadingStarted = false;
  private loadingFinishedRequested = false;
  private loadingStopSent = false;
  private readonly portalMuteListeners = new Set<(muted: boolean) => void>();
  private sdkSettingsListener: ((settings: CrazyGamesSettings) => void) | null = null;
  private readonly target: PlatformTarget;
  private readonly getHost: () => PlatformHost | undefined;
  private readonly localAdDelayMs: number;
  private readonly midgameCooldownMs: number;
  private readonly now: () => number;

  constructor(
    target: PlatformTarget = detectDefaultTarget(),
    getHost: () => PlatformHost | undefined = () =>
      typeof window !== 'undefined' ? window : undefined,
    localAdDelayMs = 260,
    midgameCooldownMs = DEFAULT_MIDGAME_COOLDOWN_MS,
    now: () => number = () => Date.now()
  ) {
    this.target = target;
    this.getHost = getHost;
    this.localAdDelayMs = localAdDelayMs;
    this.midgameCooldownMs = midgameCooldownMs;
    this.now = now;
  }

  get platformTarget(): PlatformTarget {
    return this.target;
  }

  get gameplayActive(): boolean {
    return this.isGameplayActive;
  }

  get supportsBanner(): boolean {
    return this.isCrazyGamesActive() && Boolean(this.getHost()?.CrazyGames?.SDK.banner);
  }

  get supportsPortalCloudData(): boolean {
    return this.isCrazyGamesActive() && Boolean(this.getHost()?.CrazyGames?.SDK.data);
  }

  get portalMuteAudio(): boolean {
    return this.portalMute;
  }

  subscribePortalMute(listener: (muted: boolean) => void): () => void {
    this.portalMuteListeners.add(listener);
    listener(this.portalMute);
    return () => {
      this.portalMuteListeners.delete(listener);
    };
  }

  private setPortalMute(muted: boolean): void {
    if (this.portalMute === muted) return;
    this.portalMute = muted;
    for (const listener of this.portalMuteListeners) {
      listener(muted);
    }
  }

  async init(): Promise<void> {
    if (this.initialized) return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      const host = this.getHost();
      try {
        if (this.target === 'poki' && host?.PokiSDK) {
          await host.PokiSDK.init();
        } else if (this.target === 'crazygames' && host?.CrazyGames?.SDK) {
          await host.CrazyGames.SDK.init();
          if (host.CrazyGames.SDK.environment !== 'disabled') {
            const game = host.CrazyGames.SDK.game;
            this.setPortalMute(Boolean(game.settings?.muteAudio));
            if (!this.sdkSettingsListener && game.addSettingsChangeListener) {
              this.sdkSettingsListener = (settings) => {
                this.setPortalMute(Boolean(settings?.muteAudio));
              };
              game.addSettingsChangeListener(this.sdkSettingsListener);
            }
            game.loadingStart();
            this.loadingStarted = true;
            if (this.loadingFinishedRequested && !this.loadingStopSent) {
              game.loadingStop();
              this.loadingStopSent = true;
            }
          }
        } else if (this.target === 'adsense' && host?.adConfig) {
          host.adConfig({ preloadAdBreaks: 'on', sound: 'on' });
        }
      } catch (err) {
        console.warn('[SDK] Init fallback (adblock or local mode):', err);
      } finally {
        this.initialized = true;
        this.initPromise = null;
      }
    })();

    return this.initPromise;
  }

  dispose(): void {
    if (!this.sdkSettingsListener) return;
    const host = this.getHost();
    try {
      host?.CrazyGames?.SDK?.game?.removeSettingsChangeListener?.(this.sdkSettingsListener);
    } catch {
      // Ignore cleanup errors
    } finally {
      this.sdkSettingsListener = null;
    }
  }

  private isCrazyGamesActive(): boolean {
    const host = this.getHost();
    return (
      this.target === 'crazygames' &&
      Boolean(host?.CrazyGames?.SDK) &&
      host?.CrazyGames?.SDK.environment !== 'disabled'
    );
  }

  private isPokiActive(): boolean {
    const host = this.getHost();
    return this.target === 'poki' && Boolean(host?.PokiSDK);
  }

  private isAdSenseActive(): boolean {
    const host = this.getHost();
    return this.target === 'adsense' && typeof host?.adBreak === 'function';
  }

  loadingFinished(): void {
    this.loadingFinishedRequested = true;
    if (this.loadingStopSent) return;
    if (this.target === 'crazygames' && !this.initialized) {
      return;
    }
    const host = this.getHost();
    try {
      if (this.isPokiActive()) {
        host!.PokiSDK!.gameLoadingFinished();
        this.loadingStopSent = true;
      } else if (this.isCrazyGamesActive() && this.loadingStarted) {
        host!.CrazyGames!.SDK.game.loadingStop();
        this.loadingStopSent = true;
      }
    } catch (e) {
      console.warn('[SDK] loadingFinished:', e);
    }
  }

  gameplayStart(): void {
    if (this.isGameplayActive) return;
    this.isGameplayActive = true;
    this.clearBanners();
    const host = this.getHost();
    try {
      if (this.isPokiActive()) {
        host!.PokiSDK!.gameplayStart();
      } else if (this.isCrazyGamesActive()) {
        host!.CrazyGames!.SDK.game.gameplayStart();
      }
    } catch (e) {
      console.warn('[SDK] gameplayStart:', e);
    }
  }

  gameplayStop(): void {
    if (!this.isGameplayActive) return;
    this.isGameplayActive = false;
    const host = this.getHost();
    try {
      if (this.isPokiActive()) {
        host!.PokiSDK!.gameplayStop();
      } else if (this.isCrazyGamesActive()) {
        host!.CrazyGames!.SDK.game.gameplayStop();
      }
    } catch (e) {
      console.warn('[SDK] gameplayStop:', e);
    }
  }

  happyTime(): void {
    const host = this.getHost();
    try {
      if (this.isCrazyGamesActive()) {
        host!.CrazyGames!.SDK.game.happytime();
      }
    } catch {
      // Optional celebration hook
    }
  }

  setAudioState(muted: boolean): void {
    const host = this.getHost();
    try {
      if (this.target === 'adsense' && host?.adConfig) {
        host.adConfig({ sound: muted ? 'off' : 'on' });
      }
    } catch {
      // Optional sound sync
    }
  }

  async requestResponsiveBanner(containerId: string): Promise<void> {
    if (!this.supportsBanner) return;
    const host = this.getHost();
    try {
      await host?.CrazyGames?.SDK.banner?.requestResponsiveBanner(containerId);
    } catch (e) {
      console.warn('[SDK] Banner skipped:', e);
    }
  }

  clearBanners(): void {
    if (!this.isCrazyGamesActive()) return;
    const host = this.getHost();
    try {
      host?.CrazyGames?.SDK.banner?.clearAllBanners?.();
    } catch {
      // Ignore cleanup errors
    }
  }

  getDataItem(key: string): string | null {
    if (!this.supportsPortalCloudData) return null;
    try {
      return this.getHost()?.CrazyGames?.SDK.data?.getItem(key) ?? null;
    } catch {
      return null;
    }
  }

  setDataItem(key: string, value: string): boolean {
    if (!this.supportsPortalCloudData) return false;
    try {
      this.getHost()?.CrazyGames?.SDK.data?.setItem(key, value);
      return true;
    } catch {
      return false;
    }
  }

  canShowCommercialBreak(lastRunSeconds?: number): boolean {
    if (
      typeof lastRunSeconds === 'number' &&
      lastRunSeconds < MIN_RUN_SECONDS_FOR_MIDGAME
    ) {
      return false;
    }
    const elapsed = this.now() - this.lastMidgameAt;
    if (this.lastMidgameAt > 0 && elapsed < this.midgameCooldownMs) {
      return false;
    }
    return true;
  }

  private async simulateLocalAdDelay(): Promise<void> {
    if (this.localAdDelayMs <= 0) return;
    await new Promise((resolve) => setTimeout(resolve, this.localAdDelayMs));
  }

  private requestCrazyGamesAd(
    type: 'midgame' | 'rewarded',
    onPauseAudio: () => void
  ): Promise<boolean> {
    const host = this.getHost();
    return new Promise((resolve) => {
      let settled = false;
      const done = (ok: boolean) => {
        if (settled) return;
        settled = true;
        resolve(ok);
      };

      try {
        const result = host!.CrazyGames!.SDK.ad.requestAd(type, {
          adStarted: () => {
            onPauseAudio();
          },
          adFinished: () => {
            done(true);
          },
          adError: () => {
            done(false);
          },
        });

        // Support promise-only mocks if callbacks weren't invoked
        if (result && typeof (result as Promise<void>).then === 'function') {
          (result as Promise<void>).then(
            () => done(true),
            () => done(false)
          );
        }
      } catch {
        done(false);
      }
    });
  }

  private requestAdSenseMidgame(
    placementName: string,
    onPauseAudio: () => void,
    onResumeAudio: () => void
  ): Promise<void> {
    const host = this.getHost();
    return new Promise((resolve) => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        resolve();
      };
      try {
        host!.adBreak!({
          type: 'next',
          name: placementName,
          beforeAd: () => onPauseAudio(),
          afterAd: () => onResumeAudio(),
          adBreakDone: () => finish(),
        });
      } catch {
        finish();
      }
    });
  }

  private requestAdSenseRewarded(
    placementName: string,
    onPauseAudio: () => void,
    onResumeAudio: () => void
  ): Promise<boolean> {
    const host = this.getHost();
    return new Promise((resolve) => {
      let settled = false;
      let rewarded = false;
      const finish = (ok: boolean) => {
        if (settled) return;
        settled = true;
        resolve(ok);
      };
      try {
        host!.adBreak!({
          type: 'reward',
          name: placementName,
          beforeAd: () => onPauseAudio(),
          afterAd: () => onResumeAudio(),
          beforeReward: (showAdFn) => {
            showAdFn();
          },
          adViewed: () => {
            rewarded = true;
          },
          adDismissed: () => {
            rewarded = false;
          },
          adBreakDone: () => finish(rewarded),
        });
      } catch {
        finish(false);
      }
    });
  }

  async commercialBreak(
    onPauseAudio: () => void,
    onResumeAudio: () => void,
    options?: { lastRunSeconds?: number; placementName?: string }
  ): Promise<boolean> {
    if (!this.canShowCommercialBreak(options?.lastRunSeconds)) {
      return false;
    }

    this.gameplayStop();
    this.lastMidgameAt = this.now();
    const host = this.getHost();
    let audioPaused = false;
    const pauseOnce = () => {
      if (audioPaused) return;
      audioPaused = true;
      onPauseAudio();
    };
    const resumeIfPaused = () => {
      if (!audioPaused) return;
      audioPaused = false;
      onResumeAudio();
    };

    try {
      if (this.isPokiActive()) {
        await host!.PokiSDK!.commercialBreak(() => pauseOnce());
      } else if (this.isCrazyGamesActive()) {
        pauseOnce();
        await this.requestCrazyGamesAd('midgame', pauseOnce);
      } else if (this.isAdSenseActive()) {
        await this.requestAdSenseMidgame(
          options?.placementName ?? 'retry_run',
          pauseOnce,
          resumeIfPaused
        );
      } else {
        pauseOnce();
        await this.simulateLocalAdDelay();
      }
      return true;
    } catch (e) {
      console.warn('[SDK] commercialBreak skipped:', e);
      return false;
    } finally {
      resumeIfPaused();
    }
  }

  async rewardedBreak(
    onPauseAudio: () => void,
    onResumeAudio: () => void,
    placementName = 'rewarded_bonus'
  ): Promise<boolean> {
    this.gameplayStop();
    const host = this.getHost();
    let audioPaused = false;
    const pauseOnce = () => {
      if (audioPaused) return;
      audioPaused = true;
      onPauseAudio();
    };
    const resumeIfPaused = () => {
      if (!audioPaused) return;
      audioPaused = false;
      onResumeAudio();
    };

    try {
      if (this.isPokiActive()) {
        return await host!.PokiSDK!.rewardedBreak(() => pauseOnce());
      } else if (this.isCrazyGamesActive()) {
        pauseOnce();
        return await this.requestCrazyGamesAd('rewarded', pauseOnce);
      } else if (this.isAdSenseActive()) {
        return await this.requestAdSenseRewarded(
          placementName,
          pauseOnce,
          resumeIfPaused
        );
      } else {
        pauseOnce();
        await this.simulateLocalAdDelay();
        return true;
      }
    } catch (e) {
      console.warn('[SDK] rewardedBreak failed/skipped:', e);
      return false;
    } finally {
      resumeIfPaused();
    }
  }
}

export const PlatformSDK = new PlatformManager();
