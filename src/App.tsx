import { useCallback, useEffect, useRef, useState } from 'react';
import { SynthMusicEngine } from './audio/music';
import { SoundFX, clampVolume } from './audio/sfx';
import {
  completeBootLoader,
  isBootLoadingActive,
  setBootProgress,
  waitForFontsReady,
} from './boot';
import { CodexModal } from './components/CodexModal';
import { CustomizerModal } from './components/CustomizerModal';
import { HangarModal } from './components/HangarModal';
import { HudOverlay } from './components/HudOverlay';
import { MobileControls, MobileHandedness } from './components/MobileControls';
import {
  AdBreakOverlay,
  AudioSettingsModal,
  GameOverModal,
  PauseModal,
} from './components/StatusModals';
import { TitleOverlay } from './components/TitleOverlay';
import {
  CREDITS_STORAGE_KEY,
  PlayerCustomization,
  PlayerProgression,
  REWARDED_AD_CREDITS_BONUS,
  RunBoostId,
  ShipSkinId,
  TrailColorId,
  UpgradeId,
  armRunBoostViaAd,
  consumeArmedRunBoosts,
  countArmedBoosts,
  isValidShipSkinId,
  isValidTrailColorId,
  loadCustomization,
  loadDefeatedOverlords,
  loadProgression,
  normalizeRunBoosts,
  normalizeUpgrades,
  purchaseRunBoostWithCredits,
  purchaseSkinWithCredits,
  purchaseTrailWithCredits,
  purchaseUpgrade,
  recordDefeatedOverlord,
  refundAllUpgrades,
  saveCustomization,
  saveDefeatedOverlords,
  saveProgression,
  unlockSkinViaAd,
  unlockTrailViaAd,
} from './game/customization';
import {
  DeviceStageMetrics,
  computeDeviceStageMetrics,
} from './game/deviceLayout';
import {
  ARENA_H,
  ARENA_W,
  DEFAULT_BEST_MARKER_Y,
  GamePhase,
  HudSnapshot,
  InputState,
  SimulationState,
  applyDoubleScoreBonus,
  applyPauseAdShieldBoost,
  applyRevive,
  clampBestMarkerY,
  createInputState,
  createSimulation,
  getHudSnapshot,
  jumpSimulationToWave,
  resetRun,
  setSimulationCustomization,
  setSimulationDimensions,
  stepAmbient,
  stepSimulation,
} from './game/engine';
import { warmElementCaches } from './game/elements';
import { renderArena } from './game/renderer';
import { PlatformSDK } from './sdk/platform';
import { SafeStorage } from './storage';

const MOBILE_HANDEDNESS_KEY = 'mobile_controls_handedness';
const PORTAL_SAVE_KEY = 'neon_pulse_portal_save_v1';
const TOUCH_THUMB_OFFSET_Y = 48;

function mapBodyState(phase: GamePhase): string {
  if (phase === 'dying') return 'playing';
  return phase;
}

function getAutostartFlag(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  return params.get('autostart') === '1';
}

function getStartWaveParam(): number {
  if (typeof window === 'undefined') return 1;
  const params = new URLSearchParams(window.location.search);
  const raw = Number(params.get('wave'));
  if (!Number.isFinite(raw) || raw < 1) return 1;
  return Math.min(120, Math.floor(raw));
}

export default function App() {
  const autostart = useRef(getAutostartFlag());
  const startWaveParam = useRef(getStartWaveParam());
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const initialBest = useRef(SafeStorage.getNumber('best_score', 0));
  const initialBestWave = useRef(Math.max(1, SafeStorage.getNumber('best_wave', 1)));
  const initialBestCombo = useRef(Math.max(1, SafeStorage.getNumber('best_combo', 1)));
  const initialBestRunY = useRef(
    clampBestMarkerY(SafeStorage.getNumber('best_run_y', DEFAULT_BEST_MARKER_Y))
  );
  const initialMuted = useRef(SafeStorage.getBoolean('muted', false));
  const initialMusicVolume = useRef(clampVolume(SafeStorage.getNumber('music_volume', 0.6)));
  const initialSfxVolume = useRef(clampVolume(SafeStorage.getNumber('sfx_volume', 0.85)));
  const initialCustomization = useRef<PlayerCustomization>(loadCustomization(SafeStorage));
  const initialProgression = useRef<PlayerProgression>(
    loadProgression(SafeStorage, initialCustomization.current)
  );
  const initialDefeatedOverlords = useRef<number[]>(loadDefeatedOverlords(SafeStorage));

  const simRef = useRef<SimulationState>(
    (() => {
      const sim = createSimulation(
        initialBest.current,
        autostart.current,
        initialProgression.current.upgrades,
        {
          bestWave: initialBestWave.current,
          bestRunY: initialBestRunY.current,
        },
        initialCustomization.current,
        initialProgression.current.activeBoosts
      );
      if (autostart.current && startWaveParam.current > 1) {
        jumpSimulationToWave(sim, startWaveParam.current);
      }
      return sim;
    })()
  );
  const inputRef = useRef<InputState>(createInputState());
  const sfxRef = useRef<SoundFX>(new SoundFX(initialMuted.current, initialSfxVolume.current));
  const musicRef = useRef<SynthMusicEngine>(
    new SynthMusicEngine(sfxRef.current, initialMuted.current, initialMusicVolume.current)
  );
  const customizationRef = useRef<PlayerCustomization>(initialCustomization.current);
  const progressionRef = useRef<PlayerProgression>(initialProgression.current);
  const defeatedOverlordsRef = useRef<number[]>(initialDefeatedOverlords.current);
  const bestWaveRef = useRef<number>(initialBestWave.current);
  const bestComboRef = useRef<number>(initialBestCombo.current);
  const bestRunYRef = useRef<number>(initialBestRunY.current);
  const creditsAwardedThisRunRef = useRef(0);
  const customizerOpenRef = useRef(false);
  const hangarOpenRef = useRef(false);
  const codexOpenRef = useRef(false);
  const audioSettingsOpenRef = useRef(false);
  const cursorRef = useRef<{ x: number; y: number }>({ x: ARENA_W / 2, y: ARENA_H / 2 });
  const steerAnchorRef = useRef<{ sx: number; sy: number; px: number; py: number } | null>(null);
  const lastTapTimeRef = useRef(0);
  const adBusyRef = useRef(false);
  const adMutedRef = useRef(false);
  const hiddenMutedRef = useRef(false);
  const portalMutedRef = useRef(false);

  const [hud, setHud] = useState<HudSnapshot>(() => getHudSnapshot(simRef.current));
  const [muted, setMuted] = useState<boolean>(initialMuted.current);
  const [portalMuted, setPortalMuted] = useState<boolean>(false);
  const [musicVolume, setMusicVolume] = useState<number>(initialMusicVolume.current);
  const [sfxVolume, setSfxVolume] = useState<number>(initialSfxVolume.current);
  const [customization, setCustomization] = useState<PlayerCustomization>(
    initialCustomization.current
  );
  const [progression, setProgression] = useState<PlayerProgression>(
    initialProgression.current
  );
  const [defeatedOverlords, setDefeatedOverlords] = useState<number[]>(
    initialDefeatedOverlords.current
  );
  const [customizerOpen, setCustomizerOpen] = useState(false);
  const [hangarOpen, setHangarOpen] = useState(false);
  const [codexOpen, setCodexOpen] = useState(false);
  const [audioSettingsOpen, setAudioSettingsOpen] = useState(false);
  const [adBusy, setAdBusy] = useState(false);
  const [adKind, setAdKind] = useState<'commercial' | 'rewarded'>('commercial');
  const [gameOverBonusClaimed, setGameOverBonusClaimed] = useState(false);
  const [mobileHandedness, setMobileHandedness] = useState<MobileHandedness>(() =>
    SafeStorage.getString(MOBILE_HANDEDNESS_KEY, 'right') === 'left' ? 'left' : 'right'
  );
  const [stageLayout, setStageLayout] = useState<DeviceStageMetrics>({
    deviceMode: 'desktop',
    w: ARENA_W,
    h: ARENA_H,
    arenaW: ARENA_W,
    arenaH: ARENA_H,
    isPortraitMobile: false,
    isMobileViewport: false,
    isTouchLayout: false,
    compactPortrait: false,
    deckHeight: 0,
  });
  const stageLayoutRef = useRef<DeviceStageMetrics>(stageLayout);
  stageLayoutRef.current = stageLayout;

  const syncHudAndBody = useCallback(() => {
    const snap = getHudSnapshot(simRef.current);
    document.body.dataset.state = mapBodyState(snap.phase);
    setHud(snap);
  }, []);

  const mirrorToPortalData = useCallback(() => {
    if (!PlatformSDK.supportsPortalCloudData) return;
    PlatformSDK.setDataItem(
      PORTAL_SAVE_KEY,
      JSON.stringify({
        bestScore: simRef.current.bestScore,
        bestWave: bestWaveRef.current,
        bestCombo: bestComboRef.current,
        bestRunY: bestRunYRef.current,
        progression: progressionRef.current,
        customization: customizationRef.current,
        defeatedOverlords: defeatedOverlordsRef.current,
      })
    );
  }, []);

  const recordRunProgress = useCallback(
    (wave: number, combo: number) => {
      if (wave > bestWaveRef.current) {
        bestWaveRef.current = wave;
        SafeStorage.setNumber('best_wave', wave);
      }
      if (combo > bestComboRef.current) {
        bestComboRef.current = combo;
        SafeStorage.setNumber('best_combo', combo);
      }
      mirrorToPortalData();
    },
    [mirrorToPortalData]
  );

  const commitProgression = useCallback(
    (next: PlayerProgression) => {
      progressionRef.current = next;
      saveProgression(SafeStorage, next);
      setProgression(next);
      mirrorToPortalData();
    },
    [mirrorToPortalData]
  );

  const handleToggleMobileHandedness = useCallback(() => {
    setMobileHandedness((prev) => {
      const next: MobileHandedness = prev === 'right' ? 'left' : 'right';
      SafeStorage.setString(MOBILE_HANDEDNESS_KEY, next);
      return next;
    });
  }, []);

  const clearInputs = useCallback(() => {
    const inp = inputRef.current;
    inp.left = false;
    inp.right = false;
    inp.up = false;
    inp.down = false;
    inp.pointerActive = false;
    inp.dashBuffer = 0;
    steerAnchorRef.current = null;
  }, []);

  const syncSystemMute = useCallback(() => {
    const systemMuted = adMutedRef.current || hiddenMutedRef.current;
    sfxRef.current.setAdMuted(systemMuted);
    musicRef.current.setAdMuted(systemMuted);
  }, []);

  const setAdAudioMuted = useCallback(
    (isMuted: boolean) => {
      adMutedRef.current = isMuted;
      syncSystemMute();
    },
    [syncSystemMute]
  );

  const startNewRun = useCallback(
    async (showMidroll: boolean) => {
      if (adBusyRef.current) return;
      clearInputs();
      customizerOpenRef.current = false;
      hangarOpenRef.current = false;
      codexOpenRef.current = false;
      audioSettingsOpenRef.current = false;
      setCustomizerOpen(false);
      setHangarOpen(false);
      setCodexOpen(false);
      setAudioSettingsOpen(false);
      musicRef.current.unlockAndStart();

      const lastRunSeconds = simRef.current.summary?.survivalSeconds;
      if (showMidroll && PlatformSDK.canShowCommercialBreak(lastRunSeconds)) {
        adBusyRef.current = true;
        setAdBusy(true);
        setAdKind('commercial');
        simRef.current.phase = 'ad';
        syncHudAndBody();
        await PlatformSDK.commercialBreak(
          () => setAdAudioMuted(true),
          () => setAdAudioMuted(false),
          { lastRunSeconds, placementName: 'retry_run' }
        );
        adBusyRef.current = false;
        setAdBusy(false);
      }

      creditsAwardedThisRunRef.current = 0;
      setGameOverBonusClaimed(false);
      const runBoosts = normalizeRunBoosts(progressionRef.current.activeBoosts);
      resetRun(
        simRef.current,
        progressionRef.current.upgrades,
        {
          bestWave: bestWaveRef.current,
          bestRunY: bestRunYRef.current,
        },
        customizationRef.current,
        runBoosts
      );
      if (countArmedBoosts(runBoosts) > 0) {
        commitProgression(consumeArmedRunBoosts(progressionRef.current));
      }
      syncHudAndBody();
      PlatformSDK.gameplayStart();
      sfxRef.current.runStart();
    },
    [clearInputs, commitProgression, setAdAudioMuted, syncHudAndBody]
  );

  const handleRevive = useCallback(async () => {
    if (adBusyRef.current || simRef.current.revivedThisRun) return;
    adBusyRef.current = true;
    setAdBusy(true);
    clearInputs();
    setAdKind('rewarded');
    simRef.current.phase = 'ad';
    syncHudAndBody();

    const rewarded = await PlatformSDK.rewardedBreak(
      () => setAdAudioMuted(true),
      () => setAdAudioMuted(false),
      'revive_run'
    );
    adBusyRef.current = false;
    setAdBusy(false);

    if (rewarded) {
      applyRevive(simRef.current);
      syncHudAndBody();
      PlatformSDK.gameplayStart();
      sfxRef.current.revive();
    } else {
      simRef.current.phase = 'gameover';
      syncHudAndBody();
    }
  }, [clearInputs, setAdAudioMuted, syncHudAndBody]);

  const handleDoubleScore = useCallback(async () => {
    const summary = simRef.current.summary;
    if (adBusyRef.current || !summary || summary.scoreDoubled || summary.score <= 0) return;

    adBusyRef.current = true;
    setAdBusy(true);
    setAdKind('rewarded');
    simRef.current.phase = 'ad';
    syncHudAndBody();

    const rewarded = await PlatformSDK.rewardedBreak(
      () => setAdAudioMuted(true),
      () => setAdAudioMuted(false),
      'double_score'
    );
    adBusyRef.current = false;
    setAdBusy(false);
    simRef.current.phase = 'gameover';

    if (rewarded) {
      const { bonusCredits, newBest } = applyDoubleScoreBonus(simRef.current);
      if (newBest) {
        SafeStorage.setNumber('best_score', simRef.current.bestScore);
        PlatformSDK.happyTime();
      }
      if (bonusCredits > 0) {
        commitProgression({
          ...progressionRef.current,
          credits: progressionRef.current.credits + bonusCredits,
        });
      }
      if (simRef.current.summary) {
        recordRunProgress(
          simRef.current.summary.waveReached,
          simRef.current.summary.maxCombo
        );
      }
      sfxRef.current.revive();
    }
    syncHudAndBody();
  }, [commitProgression, recordRunProgress, setAdAudioMuted, syncHudAndBody]);

  const handlePause = useCallback(() => {
    if (simRef.current.phase !== 'playing') return;
    clearInputs();
    simRef.current.phase = 'paused';
    PlatformSDK.gameplayStop();
    syncHudAndBody();
    sfxRef.current.uiOpen();
  }, [clearInputs, syncHudAndBody]);

  const handleResume = useCallback(() => {
    if (simRef.current.phase !== 'paused') return;
    clearInputs();
    audioSettingsOpenRef.current = false;
    setAudioSettingsOpen(false);
    simRef.current.phase = 'playing';
    PlatformSDK.gameplayStart();
    syncHudAndBody();
    sfxRef.current.uiClose();
  }, [clearInputs, syncHudAndBody]);

  const handleReturnToTitle = useCallback(() => {
    if (adBusyRef.current) return;
    clearInputs();
    customizerOpenRef.current = false;
    hangarOpenRef.current = false;
    codexOpenRef.current = false;
    audioSettingsOpenRef.current = false;
    setCustomizerOpen(false);
    setHangarOpen(false);
    setCodexOpen(false);
    setAudioSettingsOpen(false);
    PlatformSDK.gameplayStop();
    PlatformSDK.clearBanners();
    simRef.current = createSimulation(
      simRef.current.bestScore,
      false,
      progressionRef.current.upgrades,
      {
        bestWave: bestWaveRef.current,
        bestRunY: bestRunYRef.current,
      },
      customizationRef.current,
      progressionRef.current.activeBoosts
    );
    syncHudAndBody();
    sfxRef.current.uiClick();
  }, [clearInputs, syncHudAndBody]);

  const handleToggleMute = useCallback(() => {
    if (portalMutedRef.current) return;
    const next = !sfxRef.current.muted;
    sfxRef.current.setUserMuted(next);
    musicRef.current.setUserMuted(next);
    SafeStorage.setBoolean('muted', next);
    PlatformSDK.setAudioState(next);
    setMuted(next);
    if (!next) {
      musicRef.current.unlockAndStart();
      sfxRef.current.uiClick();
    }
  }, []);

  const handleChangeMusicVolume = useCallback((volume: number) => {
    const next = clampVolume(volume);
    SafeStorage.setNumber('music_volume', next);
    setMusicVolume(next);
    musicRef.current.setVolume(next);
    musicRef.current.unlockAndStart();
  }, []);

  const handleChangeSfxVolume = useCallback((volume: number) => {
    const next = clampVolume(volume);
    SafeStorage.setNumber('sfx_volume', next);
    setSfxVolume(next);
    sfxRef.current.setVolume(next);
  }, []);

  const handleTestSfx = useCallback(() => {
    musicRef.current.unlockAndStart();
    sfxRef.current.collect(3, true);
  }, []);

  const handleResetAudioDefaults = useCallback(() => {
    const defaultMusic = 0.6;
    const defaultSfx = 0.85;
    sfxRef.current.setUserMuted(false);
    musicRef.current.setUserMuted(false);
    sfxRef.current.setVolume(defaultSfx);
    musicRef.current.setVolume(defaultMusic);
    SafeStorage.setBoolean('muted', false);
    SafeStorage.setNumber('music_volume', defaultMusic);
    SafeStorage.setNumber('sfx_volume', defaultSfx);
    PlatformSDK.setAudioState(false);
    setMuted(false);
    setMusicVolume(defaultMusic);
    setSfxVolume(defaultSfx);
    if (!portalMutedRef.current) {
      musicRef.current.unlockAndStart();
      sfxRef.current.uiClick();
    }
  }, []);

  const handleOpenAudioSettings = useCallback(() => {
    if (simRef.current.phase === 'playing') {
      clearInputs();
      simRef.current.phase = 'paused';
      PlatformSDK.gameplayStop();
      syncHudAndBody();
    }
    customizerOpenRef.current = false;
    hangarOpenRef.current = false;
    codexOpenRef.current = false;
    setCustomizerOpen(false);
    setHangarOpen(false);
    setCodexOpen(false);
    audioSettingsOpenRef.current = true;
    setAudioSettingsOpen(true);
    musicRef.current.unlockAndStart();
    sfxRef.current.uiOpen();
  }, [clearInputs, syncHudAndBody]);

  const handleCloseAudioSettings = useCallback(() => {
    audioSettingsOpenRef.current = false;
    setAudioSettingsOpen(false);
    sfxRef.current.uiClose();
  }, []);

  const handleOpenCustomizer = useCallback(() => {
    hangarOpenRef.current = false;
    codexOpenRef.current = false;
    audioSettingsOpenRef.current = false;
    setHangarOpen(false);
    setCodexOpen(false);
    setAudioSettingsOpen(false);
    customizerOpenRef.current = true;
    setCustomizerOpen(true);
    sfxRef.current.uiOpen();
  }, []);

  const handleCloseCustomizer = useCallback(() => {
    if (adBusyRef.current) return;
    customizerOpenRef.current = false;
    setCustomizerOpen(false);
    sfxRef.current.uiClose();
  }, []);

  const handleOpenHangar = useCallback(() => {
    customizerOpenRef.current = false;
    codexOpenRef.current = false;
    audioSettingsOpenRef.current = false;
    setCustomizerOpen(false);
    setCodexOpen(false);
    setAudioSettingsOpen(false);
    hangarOpenRef.current = true;
    setHangarOpen(true);
    sfxRef.current.uiOpen();
  }, []);

  const handleCloseHangar = useCallback(() => {
    if (adBusyRef.current) return;
    hangarOpenRef.current = false;
    setHangarOpen(false);
    sfxRef.current.uiClose();
  }, []);

  const handleOpenCodex = useCallback(() => {
    customizerOpenRef.current = false;
    hangarOpenRef.current = false;
    audioSettingsOpenRef.current = false;
    setCustomizerOpen(false);
    setHangarOpen(false);
    setAudioSettingsOpen(false);
    codexOpenRef.current = true;
    setCodexOpen(true);
    sfxRef.current.uiOpen();
  }, []);

  const handleCloseCodex = useCallback(() => {
    codexOpenRef.current = false;
    setCodexOpen(false);
    sfxRef.current.uiClose();
  }, []);

  const applyCustomization = useCallback(
    (next: PlayerCustomization) => {
      customizationRef.current = next;
      saveCustomization(SafeStorage, next);
      setCustomization(next);
      setSimulationCustomization(
        simRef.current,
        next,
        progressionRef.current.upgrades,
        progressionRef.current.activeBoosts
      );
      mirrorToPortalData();
    },
    [mirrorToPortalData]
  );

  const handleUpdateCustomization = useCallback(
    (next: PlayerCustomization) => {
      applyCustomization(next);
      sfxRef.current.equip();
    },
    [applyCustomization]
  );

  const handlePurchaseUpgrade = useCallback(
    (upgradeId: UpgradeId) => {
      const res = purchaseUpgrade(progressionRef.current, upgradeId);
      if (!res.ok) {
        sfxRef.current.uiDeny();
        return;
      }
      commitProgression(res.progression);
      setSimulationCustomization(
        simRef.current,
        customizationRef.current,
        res.progression.upgrades,
        res.progression.activeBoosts
      );
      sfxRef.current.purchase();
    },
    [commitProgression]
  );

  const handleRefundAllUpgrades = useCallback(() => {
    const res = refundAllUpgrades(progressionRef.current);
    if (res.refunded <= 0) {
      sfxRef.current.uiDeny();
      return;
    }
    commitProgression(res.progression);
    setSimulationCustomization(
      simRef.current,
      customizationRef.current,
      res.progression.upgrades,
      res.progression.activeBoosts
    );
    sfxRef.current.refund();
  }, [commitProgression]);

  const handlePurchaseBoost = useCallback(
    (boostId: RunBoostId) => {
      const res = purchaseRunBoostWithCredits(progressionRef.current, boostId);
      if (!res.ok) {
        sfxRef.current.uiDeny();
        return;
      }
      commitProgression(res.progression);
      setSimulationCustomization(
        simRef.current,
        customizationRef.current,
        res.progression.upgrades,
        res.progression.activeBoosts
      );
      sfxRef.current.purchase();
    },
    [commitProgression]
  );

  const handleWatchAdForBoost = useCallback(
    async (boostId: RunBoostId) => {
      if (adBusyRef.current) return;
      adBusyRef.current = true;
      setAdBusy(true);
      setAdKind('rewarded');
      const rewarded = await PlatformSDK.rewardedBreak(
        () => setAdAudioMuted(true),
        () => setAdAudioMuted(false),
        `boost_${boostId}`
      );
      adBusyRef.current = false;
      setAdBusy(false);
      if (rewarded) {
        const nextProg = armRunBoostViaAd(progressionRef.current, boostId);
        commitProgression(nextProg);
        setSimulationCustomization(
          simRef.current,
          customizationRef.current,
          nextProg.upgrades,
          nextProg.activeBoosts
        );
        sfxRef.current.revive();
      }
    },
    [commitProgression, setAdAudioMuted]
  );

  const handleWatchAdShieldBoost = useCallback(async () => {
    if (
      adBusyRef.current ||
      simRef.current.phase !== 'paused' ||
      simRef.current.pauseAdUsedThisRun
    ) {
      return;
    }
    adBusyRef.current = true;
    setAdBusy(true);
    setAdKind('rewarded');
    simRef.current.phase = 'ad';
    syncHudAndBody();

    const rewarded = await PlatformSDK.rewardedBreak(
      () => setAdAudioMuted(true),
      () => setAdAudioMuted(false),
      'pause_shield_boost'
    );
    adBusyRef.current = false;
    setAdBusy(false);
    simRef.current.phase = 'paused';

    if (rewarded) {
      applyPauseAdShieldBoost(simRef.current);
      sfxRef.current.revive();
    }
    syncHudAndBody();
  }, [setAdAudioMuted, syncHudAndBody]);

  const handleUnlockSkinWithCredits = useCallback(
    (skinId: ShipSkinId) => {
      const res = purchaseSkinWithCredits(progressionRef.current, skinId);
      if (!res.ok) {
        sfxRef.current.uiDeny();
        return;
      }
      commitProgression(res.progression);
      applyCustomization({ ...customizationRef.current, skinId });
      sfxRef.current.purchase();
    },
    [applyCustomization, commitProgression]
  );

  const handleUnlockTrailWithCredits = useCallback(
    (trailId: TrailColorId) => {
      const res = purchaseTrailWithCredits(progressionRef.current, trailId);
      if (!res.ok) {
        sfxRef.current.uiDeny();
        return;
      }
      commitProgression(res.progression);
      applyCustomization({ ...customizationRef.current, trailId });
      sfxRef.current.purchase();
    },
    [applyCustomization, commitProgression]
  );

  const handleUnlockSkinWithAd = useCallback(
    async (skinId: ShipSkinId) => {
      if (adBusyRef.current) return;
      adBusyRef.current = true;
      setAdBusy(true);
      setAdKind('rewarded');
      const rewarded = await PlatformSDK.rewardedBreak(
        () => setAdAudioMuted(true),
        () => setAdAudioMuted(false),
        `unlock_skin_${skinId}`
      );
      adBusyRef.current = false;
      setAdBusy(false);
      if (rewarded) {
        const nextProg = unlockSkinViaAd(progressionRef.current, skinId);
        commitProgression(nextProg);
        applyCustomization({ ...customizationRef.current, skinId });
        sfxRef.current.revive();
      }
    },
    [applyCustomization, commitProgression, setAdAudioMuted]
  );

  const handleUnlockTrailWithAd = useCallback(
    async (trailId: TrailColorId) => {
      if (adBusyRef.current) return;
      adBusyRef.current = true;
      setAdBusy(true);
      setAdKind('rewarded');
      const rewarded = await PlatformSDK.rewardedBreak(
        () => setAdAudioMuted(true),
        () => setAdAudioMuted(false),
        `unlock_trail_${trailId}`
      );
      adBusyRef.current = false;
      setAdBusy(false);
      if (rewarded) {
        const nextProg = unlockTrailViaAd(progressionRef.current, trailId);
        commitProgression(nextProg);
        applyCustomization({ ...customizationRef.current, trailId });
        sfxRef.current.revive();
      }
    },
    [applyCustomization, commitProgression, setAdAudioMuted]
  );

  const handleWatchAdForCredits = useCallback(async (): Promise<boolean> => {
    if (adBusyRef.current) return false;
    adBusyRef.current = true;
    setAdBusy(true);
    setAdKind('rewarded');
    const rewarded = await PlatformSDK.rewardedBreak(
      () => setAdAudioMuted(true),
      () => setAdAudioMuted(false),
      'bonus_credits'
    );
    adBusyRef.current = false;
    setAdBusy(false);
    if (rewarded) {
      commitProgression({
        ...progressionRef.current,
        credits: progressionRef.current.credits + REWARDED_AD_CREDITS_BONUS,
      });
      sfxRef.current.revive();
      return true;
    }
    return false;
  }, [commitProgression, setAdAudioMuted]);

  const handleWatchAdCreditsOnGameOver = useCallback(async () => {
    if (gameOverBonusClaimed) return;
    const rewarded = await handleWatchAdForCredits();
    if (rewarded) {
      setGameOverBonusClaimed(true);
    }
  }, [gameOverBonusClaimed, handleWatchAdForCredits]);

  // Responsive device-adaptive arena sizing + live ResizeObserver aspect lock
  useEffect(() => {
    const computeStage = () => {
      const vpW = window.visualViewport?.width ?? window.innerWidth;
      const vpH = window.visualViewport?.height ?? window.innerHeight;
      const isCoarsePointer =
        typeof window.matchMedia === 'function' &&
        (window.matchMedia('(pointer: coarse)').matches ||
          window.matchMedia('(any-pointer: coarse)').matches);

      const stageEl = stageRef.current;
      const measuredW = stageEl && stageEl.clientWidth > 120 ? stageEl.clientWidth : undefined;
      const measuredH = stageEl && stageEl.clientHeight > 120 ? stageEl.clientHeight : undefined;

      const metrics = computeDeviceStageMetrics({
        viewportW: vpW,
        viewportH: vpH,
        isCoarsePointer,
        phase: hud.phase,
        bossActive: hud.boss.active,
        measuredStageW: measuredW,
        measuredStageH: measuredH,
      });

      setSimulationDimensions(simRef.current, metrics.arenaW, metrics.arenaH);
      setStageLayout((prev) =>
        prev.deviceMode === metrics.deviceMode &&
        prev.w === metrics.w &&
        prev.h === metrics.h &&
        prev.arenaW === metrics.arenaW &&
        prev.arenaH === metrics.arenaH &&
        prev.isPortraitMobile === metrics.isPortraitMobile &&
        prev.isMobileViewport === metrics.isMobileViewport &&
        prev.isTouchLayout === metrics.isTouchLayout &&
        prev.compactPortrait === metrics.compactPortrait &&
        prev.deckHeight === metrics.deckHeight
          ? prev
          : metrics
      );
    };

    computeStage();
    const rafSync = requestAnimationFrame(computeStage);

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && stageRef.current) {
      observer = new ResizeObserver(() => computeStage());
      observer.observe(stageRef.current);
    }

    const vv = window.visualViewport;
    window.addEventListener('resize', computeStage);
    window.addEventListener('orientationchange', computeStage);
    vv?.addEventListener('resize', computeStage);

    return () => {
      cancelAnimationFrame(rafSync);
      observer?.disconnect();
      window.removeEventListener('resize', computeStage);
      window.removeEventListener('orientationchange', computeStage);
      vv?.removeEventListener('resize', computeStage);
    };
  }, [hud.phase, hud.boss.active]);

  // SDK boot + initial body state + warm procedural elements + HTML boot completion
  useEffect(() => {
    warmElementCaches();
    document.body.dataset.state = mapBodyState(simRef.current.phase);

    if (!autostart.current) {
      setBootProgress(62);
    }

    let active = true;
    const unsubscribePortalMute = PlatformSDK.subscribePortalMute((nextPortalMuted) => {
      if (!active) return;
      portalMutedRef.current = nextPortalMuted;
      setPortalMuted(nextPortalMuted);
      sfxRef.current.setPortalMuted(nextPortalMuted);
      musicRef.current.setPortalMuted(nextPortalMuted);
    });

    const sdkInitWithTimeout = Promise.race([
      PlatformSDK.init().catch(() => {}),
      new Promise<void>((resolve) => window.setTimeout(resolve, 2200)),
    ]);

    (async () => {
      await sdkInitWithTimeout;
      if (!active) return;

      if (!autostart.current) {
        setBootProgress(86);
      }

      // Hydrate from CrazyGames SDK data module when running inside CrazyGames
      if (PlatformSDK.supportsPortalCloudData) {
        const cloudSaveRaw = PlatformSDK.getDataItem(PORTAL_SAVE_KEY);
        if (cloudSaveRaw) {
          try {
            const parsed = JSON.parse(cloudSaveRaw) as {
              bestScore?: number;
              bestWave?: number;
              bestCombo?: number;
              bestRunY?: number;
              defeatedOverlords?: number[];
              progression?: Partial<PlayerProgression>;
              customization?: Partial<PlayerCustomization>;
            };
            if (typeof parsed.bestScore === 'number' && parsed.bestScore > simRef.current.bestScore) {
              simRef.current.bestScore = Math.floor(parsed.bestScore);
              simRef.current.bestMarkerScore = simRef.current.bestScore;
              SafeStorage.setNumber('best_score', simRef.current.bestScore);
            }
            if (typeof parsed.bestWave === 'number' && parsed.bestWave > bestWaveRef.current) {
              bestWaveRef.current = Math.floor(parsed.bestWave);
              simRef.current.bestMarkerWave = bestWaveRef.current;
              SafeStorage.setNumber('best_wave', bestWaveRef.current);
            }
            if (typeof parsed.bestCombo === 'number' && parsed.bestCombo > bestComboRef.current) {
              bestComboRef.current = Math.floor(parsed.bestCombo);
              SafeStorage.setNumber('best_combo', bestComboRef.current);
            }
            if (typeof parsed.bestRunY === 'number') {
              bestRunYRef.current = clampBestMarkerY(parsed.bestRunY);
              simRef.current.bestMarkerY = bestRunYRef.current;
              SafeStorage.setNumber('best_run_y', bestRunYRef.current);
            }
            if (Array.isArray(parsed.defeatedOverlords) && parsed.defeatedOverlords.length > 0) {
              const merged = saveDefeatedOverlords(SafeStorage, [
                ...defeatedOverlordsRef.current,
                ...parsed.defeatedOverlords,
              ]);
              defeatedOverlordsRef.current = merged;
              setDefeatedOverlords(merged);
            }
            if (SafeStorage.getString(CREDITS_STORAGE_KEY, '') === '' && parsed.progression) {
              const nextSkin =
                parsed.customization?.skinId && isValidShipSkinId(parsed.customization.skinId)
                  ? parsed.customization.skinId
                  : customizationRef.current.skinId;
              const nextTrail =
                parsed.customization?.trailId && isValidTrailColorId(parsed.customization.trailId)
                  ? parsed.customization.trailId
                  : customizationRef.current.trailId;
              const nextCustomization: PlayerCustomization = {
                skinId: nextSkin,
                trailId: nextTrail,
              };
              const cloudSkins = Array.isArray(parsed.progression.unlockedSkins)
                ? parsed.progression.unlockedSkins.filter((id): id is ShipSkinId =>
                    isValidShipSkinId(String(id))
                  )
                : [];
              const cloudTrails = Array.isArray(parsed.progression.unlockedTrails)
                ? parsed.progression.unlockedTrails.filter((id): id is TrailColorId =>
                    isValidTrailColorId(String(id))
                  )
                : [];
              const nextProgression: PlayerProgression = {
                credits:
                  typeof parsed.progression.credits === 'number' &&
                  Number.isFinite(parsed.progression.credits)
                    ? Math.max(0, Math.floor(parsed.progression.credits))
                    : progressionRef.current.credits,
                unlockedSkins: Array.from(
                  new Set([
                    ...progressionRef.current.unlockedSkins,
                    ...cloudSkins,
                    nextCustomization.skinId,
                  ])
                ),
                unlockedTrails: Array.from(
                  new Set([
                    ...progressionRef.current.unlockedTrails,
                    ...cloudTrails,
                    nextCustomization.trailId,
                  ])
                ),
                upgrades: normalizeUpgrades(parsed.progression.upgrades),
                activeBoosts: normalizeRunBoosts(parsed.progression.activeBoosts),
              };
              customizationRef.current = nextCustomization;
              saveCustomization(SafeStorage, nextCustomization);
              setCustomization(nextCustomization);
              progressionRef.current = nextProgression;
              saveProgression(SafeStorage, nextProgression);
              setProgression(nextProgression);
              setSimulationCustomization(
                simRef.current,
                nextCustomization,
                nextProgression.upgrades,
                nextProgression.activeBoosts
              );
            }
            syncHudAndBody();
          } catch {
            // Ignore malformed portal save payloads
          }
        }
      }

      PlatformSDK.loadingFinished();
      if (autostart.current && simRef.current.phase === 'playing') {
        PlatformSDK.gameplayStart();
      }

      if (!autostart.current) {
        setBootProgress(94);
        await waitForFontsReady(350);
        if (!active) return;
        completeBootLoader();
      }
    })();

    const preventWheel = (e: WheelEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[role="dialog"], .custom-scrollbar')) {
        return;
      }
      e.preventDefault();
    };
    const handleBlur = () => clearInputs();
    const handleVisibility = () => {
      if (document.hidden) {
        clearInputs();
        hiddenMutedRef.current = true;
        syncSystemMute();
        if (simRef.current.phase === 'playing') {
          simRef.current.phase = 'paused';
          PlatformSDK.gameplayStop();
          syncHudAndBody();
        }
      } else {
        hiddenMutedRef.current = false;
        syncSystemMute();
      }
    };
    const handleFirstGesture = () => {
      musicRef.current.unlockAndStart();
    };

    window.addEventListener('wheel', preventWheel, { passive: false });
    window.addEventListener('blur', handleBlur);
    window.addEventListener('pointerdown', handleFirstGesture, { passive: true });
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      active = false;
      unsubscribePortalMute();
      PlatformSDK.dispose();
      window.removeEventListener('wheel', preventWheel);
      window.removeEventListener('blur', handleBlur);
      window.removeEventListener('pointerdown', handleFirstGesture);
      document.removeEventListener('visibilitychange', handleVisibility);
      musicRef.current.stop();
      PlatformSDK.gameplayStop();
    };
  }, [clearInputs, syncHudAndBody, syncSystemMute]);

  // Sync synthesized music intensity to gameplay phase & boss encounters
  useEffect(() => {
    if (hud.phase === 'paused' || hud.phase === 'ad') {
      musicRef.current.setIntensity('paused');
    } else if ((hud.phase === 'playing' || hud.phase === 'dying') && hud.boss.active) {
      musicRef.current.setIntensity('boss');
    } else if (hud.phase === 'playing' || hud.phase === 'dying') {
      musicRef.current.setIntensity('active');
    } else {
      musicRef.current.setIntensity('ambient');
    }
  }, [hud.phase, hud.boss.active]);

  // Keyboard controls (WASD/Arrows, Space/Shift dash, P/Escape pause, M mute, Enter/Space start)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const activeTag = (document.activeElement as HTMLElement | null)?.tagName;
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') {
        if (audioSettingsOpenRef.current && e.key === 'Escape' && !e.repeat) {
          handleCloseAudioSettings();
        }
        return;
      }

      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
      }

      const key = e.key.toLowerCase();
      const phase = simRef.current.phase;

      if (key === 'm' && !e.repeat) {
        handleToggleMute();
        return;
      }

      if (isBootLoadingActive()) {
        return;
      }

      musicRef.current.unlockAndStart();

      if (audioSettingsOpenRef.current) {
        if (e.key === 'Escape' && !e.repeat) {
          handleCloseAudioSettings();
        }
        return;
      }

      if (phase === 'title' || phase === 'gameover') {
        if (customizerOpenRef.current) {
          if (e.key === 'Escape' && !e.repeat) {
            handleCloseCustomizer();
          }
          return;
        }
        if (hangarOpenRef.current) {
          if (e.key === 'Escape' && !e.repeat) {
            handleCloseHangar();
          }
          return;
        }
        if (codexOpenRef.current) {
          if (e.key === 'Escape' && !e.repeat) {
            handleCloseCodex();
          }
          return;
        }
        if (phase === 'title' && (e.key === ' ' || e.key === 'Enter') && !e.repeat) {
          void startNewRun(false);
        }
        return;
      }

      if (phase === 'playing') {
        if ((key === 'p' || e.key === 'Escape') && !e.repeat) {
          handlePause();
          return;
        }
        if ((e.key === ' ' || e.key === 'Shift') && !e.repeat) {
          inputRef.current.dashBuffer = 0.14;
          return;
        }
        if (key === 'arrowleft' || key === 'a') inputRef.current.left = true;
        if (key === 'arrowright' || key === 'd') inputRef.current.right = true;
        if (key === 'arrowup' || key === 'w') inputRef.current.up = true;
        if (key === 'arrowdown' || key === 's') inputRef.current.down = true;
      } else if (phase === 'paused') {
        if ((key === 'p' || e.key === 'Escape') && !e.repeat) {
          handleResume();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (key === 'arrowleft' || key === 'a') inputRef.current.left = false;
      if (key === 'arrowright' || key === 'd') inputRef.current.right = false;
      if (key === 'arrowup' || key === 'w') inputRef.current.up = false;
      if (key === 'arrowdown' || key === 's') inputRef.current.down = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    handleCloseAudioSettings,
    handleCloseCodex,
    handleCloseCustomizer,
    handleCloseHangar,
    handlePause,
    handleResume,
    handleToggleMute,
    startNewRun,
  ]);

  // Isolated 60Hz Canvas Simulation & Render Loop (decoupled from React)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = ARENA_W;
    canvas.height = ARENA_H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();
    let comboHudTick = 0;

    const frame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;

      const sim = simRef.current;
      if (
        (sim.phase === 'title' || sim.phase === 'gameover') &&
        (customizerOpenRef.current || hangarOpenRef.current || codexOpenRef.current)
      ) {
        rafId = requestAnimationFrame(frame);
        return;
      }
      if (sim.phase === 'title') {
        stepAmbient(sim, dt, cursorRef.current.x, cursorRef.current.y);
      } else if (sim.phase === 'playing' || sim.phase === 'dying') {
        const ev = stepSimulation(sim, inputRef.current, dt);

        if (ev.collected > 0) {
          sfxRef.current.collect(sim.combo, ev.collectedGold);
        }
        if (ev.collectedPowerUp) {
          sfxRef.current.powerUp(ev.collectedPowerUp);
        }
        if (ev.shieldShatter) {
          sfxRef.current.shieldShatter();
        }
        if (ev.zoneCharging) {
          sfxRef.current.zoneTick(sim.pulseZone.charge);
        }
        if (ev.zoneCompleted) {
          sfxRef.current.zoneComplete();
        }
        if (ev.grazed) {
          sfxRef.current.graze();
        }
        if (ev.dashed) {
          sfxRef.current.dash();
        }
        if (ev.pulsePush) {
          sfxRef.current.pulsePush();
        }
        if (ev.enemyBurst) {
          sfxRef.current.enemyBurst();
        }
        if (ev.bossAttack) {
          sfxRef.current.bossCue(ev.bossAttack);
        } else if (ev.telegraph) {
          sfxRef.current.telegraph();
        }
        if (ev.waveAdvanced != null) {
          sfxRef.current.waveUp(ev.waveAdvanced);
        }
        if (ev.bossSpawned) {
          sfxRef.current.bossSpawn();
        }
        if (ev.bossCleared) {
          sfxRef.current.bossCleared();
        }
        if (ev.personalBest) {
          sfxRef.current.newBest();
        }
        if (ev.overlordDefeatedId !== null) {
          const updatedDefeated = recordDefeatedOverlord(SafeStorage, ev.overlordDefeatedId);
          defeatedOverlordsRef.current = updatedDefeated;
          setDefeatedOverlords(updatedDefeated);
          mirrorToPortalData();
        }
        if (sim.wave > bestWaveRef.current) {
          bestWaveRef.current = sim.wave;
          SafeStorage.setNumber('best_wave', sim.wave);
        }
        if (sim.maxCombo > bestComboRef.current) {
          bestComboRef.current = sim.maxCombo;
          SafeStorage.setNumber('best_combo', sim.maxCombo);
        }
        if (ev.newBest) {
          SafeStorage.setNumber('best_score', sim.bestScore);
        }
        if (ev.happyTime) {
          PlatformSDK.happyTime();
        }
        if (ev.hit) {
          sfxRef.current.hit();
          PlatformSDK.gameplayStop();
        }

        if (ev.enteredGameOver && sim.summary) {
          sfxRef.current.gameOver();
          if (sim.summary.isNewBest) {
            bestRunYRef.current = clampBestMarkerY(sim.summary.endY);
            SafeStorage.setNumber('best_run_y', bestRunYRef.current);
          }

          if (sim.summary.creditsEarned > 0) {
            const delta = Math.max(
              0,
              sim.summary.creditsEarned - creditsAwardedThisRunRef.current
            );
            if (delta > 0) {
              creditsAwardedThisRunRef.current += delta;
              commitProgression({
                ...progressionRef.current,
                credits: progressionRef.current.credits + delta,
              });
            }
          }

          if (sim.summary.score > 0) {
            recordRunProgress(sim.summary.waveReached, sim.summary.maxCombo);
          } else {
            mirrorToPortalData();
          }
        }

        // Throttled HUD progress bar update at ~10Hz while combo, boss, or any power-up timer is active
        comboHudTick += dt;
        const hasActiveTimedBar =
          sim.combo > 1 ||
          sim.boss.active ||
          sim.player.dashCooldown > 0 ||
          sim.activePowerUps.shieldTimer > 0 ||
          sim.activePowerUps.slowMoTimer > 0 ||
          sim.activePowerUps.multiplierTimer > 0 ||
          sim.activePowerUps.magnetTimer > 0;
        const shouldSyncTimers = hasActiveTimedBar && comboHudTick >= 0.1;
        if (ev.hudDirty || ev.enteredGameOver || shouldSyncTimers) {
          comboHudTick = 0;
          syncHudAndBody();
        }
      }

      const dpr = Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
      const cssW = stageLayoutRef.current.w || sim.arenaW;
      const backingScale = Math.min(2, Math.max(1, (cssW * dpr) / Math.max(1, sim.arenaW)));
      const targetPixelW = Math.round(sim.arenaW * backingScale);
      const targetPixelH = Math.round(sim.arenaH * backingScale);

      if (canvas.width !== targetPixelW || canvas.height !== targetPixelH) {
        canvas.width = targetPixelW;
        canvas.height = targetPixelH;
      }

      ctx.setTransform(backingScale, 0, 0, backingScale, 0, 0);
      renderArena(
        ctx,
        sim,
        now,
        {
          active: inputRef.current.pointerActive,
          x: inputRef.current.pointerX,
          y: inputRef.current.pointerY,
        },
        customizationRef.current
      );
      rafId = requestAnimationFrame(frame);
    };

    frame(lastTime);
    return () => cancelAnimationFrame(rafId);
  }, [commitProgression, mirrorToPortalData, recordRunProgress, syncHudAndBody]);

  // Pointer mapping backed by live getBoundingClientRect() with mobile thumb-visibility offset
  const screenToArena = useCallback(
    (clientX: number, clientY: number, pointerType: string) => {
      const canvas = canvasRef.current;
      const arenaW = simRef.current.arenaW;
      const arenaH = simRef.current.arenaH;
      if (!canvas) return { x: arenaW / 2, y: arenaH / 2 };
      const rect = canvas.getBoundingClientRect();
      const rawX = ((clientX - rect.left) / Math.max(1, rect.width)) * arenaW;
      const rawY = ((clientY - rect.top) / Math.max(1, rect.height)) * arenaH;
      const yOffset = pointerType === 'touch' ? TOUCH_THUMB_OFFSET_Y : 0;
      return {
        x: Math.max(16, Math.min(arenaW - 16, rawX)),
        y: Math.max(16, Math.min(arenaH - 16, rawY - yOffset)),
      };
    },
    []
  );

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      const pos = screenToArena(e.clientX, e.clientY, e.pointerType);
      cursorRef.current = pos;

      if (simRef.current.phase !== 'playing') return;

      // Right-click or rapid double-tap triggers Kinetic Dash Shockwave
      if (e.button === 2) {
        inputRef.current.dashBuffer = 0.14;
        return;
      }

      const now = performance.now();
      if (now - lastTapTimeRef.current < 260) {
        inputRef.current.dashBuffer = 0.14;
        lastTapTimeRef.current = 0;
      } else {
        lastTapTimeRef.current = now;
      }

      inputRef.current.pointerActive = true;
      inputRef.current.pointerX = pos.x;
      inputRef.current.pointerY = pos.y;
    },
    [screenToArena]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      const pos = screenToArena(e.clientX, e.clientY, e.pointerType);
      cursorRef.current = pos;

      if (simRef.current.phase === 'playing' && (e.buttons > 0 || e.pointerType === 'touch')) {
        inputRef.current.pointerActive = true;
        inputRef.current.pointerX = pos.x;
        inputRef.current.pointerY = pos.y;
      }
    },
    [screenToArena]
  );

  const handlePointerUp = useCallback(() => {
    inputRef.current.pointerActive = false;
  }, []);

  const handleMobileSteerStart = useCallback((clientX: number, clientY: number) => {
    const sim = simRef.current;
    if (sim.phase !== 'playing') return;
    steerAnchorRef.current = {
      sx: clientX,
      sy: clientY,
      px: sim.player.targetX,
      py: sim.player.targetY,
    };
    inputRef.current.pointerActive = true;
    inputRef.current.pointerX = sim.player.targetX;
    inputRef.current.pointerY = sim.player.targetY;
  }, []);

  const handleMobileSteerMove = useCallback(
    (clientX: number, clientY: number) => {
      const sim = simRef.current;
      if (sim.phase !== 'playing') return;
      if (!steerAnchorRef.current) {
        steerAnchorRef.current = {
          sx: clientX,
          sy: clientY,
          px: sim.player.targetX,
          py: sim.player.targetY,
        };
      }
      const anchor = steerAnchorRef.current;
      const layout = stageLayoutRef.current;
      const isCornerPad =
        layout.deviceMode === 'phone-landscape' || layout.deviceMode === 'tablet-landscape';
      const dx = clientX - anchor.sx;
      const dy = clientY - anchor.sy;
      const scale = isCornerPad
        ? Math.max(3.6, sim.arenaW / 180)
        : (sim.arenaW / Math.max(240, layout.w)) * 1.3;
      const nx = Math.max(16, Math.min(sim.arenaW - 16, anchor.px + dx * scale));
      const ny = Math.max(16, Math.min(sim.arenaH - 16, anchor.py + dy * scale));
      inputRef.current.pointerActive = true;
      inputRef.current.pointerX = nx;
      inputRef.current.pointerY = ny;
    },
    []
  );

  const handleMobileSteerEnd = useCallback(() => {
    steerAnchorRef.current = null;
    inputRef.current.pointerActive = false;
  }, []);

  const handleMobileDash = useCallback(() => {
    if (simRef.current.phase !== 'playing') return;
    inputRef.current.dashBuffer = 0.14;
  }, []);

  const effectiveMuted = muted || portalMuted;
  const showPortraitDeck =
    stageLayout.isPortraitMobile && (hud.phase === 'playing' || hud.phase === 'dying');
  const showDockedHeader =
    !stageLayout.isPortraitMobile &&
    stageLayout.deviceMode !== 'phone-landscape' &&
    (hud.phase === 'playing' || hud.phase === 'dying' || hud.phase === 'paused');
  const showLandscapeFloatingHud =
    stageLayout.deviceMode === 'phone-landscape' && hud.phase === 'playing';
  const showLandscapeFloatingControls =
    (stageLayout.deviceMode === 'phone-landscape' ||
      stageLayout.deviceMode === 'tablet-landscape') &&
    stageLayout.isTouchLayout &&
    hud.phase === 'playing';

  return (
    <main
      data-device-mode={stageLayout.deviceMode}
      className={`relative w-full h-full flex bg-[#080512] overflow-hidden ${
        showPortraitDeck
          ? 'flex-col items-center'
          : showDockedHeader
            ? 'flex-col items-center justify-center'
            : 'items-center justify-center'
      }`}
    >
      {showPortraitDeck && (
        <HudOverlay
          hud={hud}
          muted={effectiveMuted}
          layout="portrait-header"
          tabletPortrait={stageLayout.deviceMode === 'tablet-portrait'}
          onToggleMute={handleToggleMute}
          onOpenAudioSettings={handleOpenAudioSettings}
          onPause={handlePause}
        />
      )}

      {showDockedHeader && (
        <HudOverlay
          hud={hud}
          muted={effectiveMuted}
          layout="desktop-header"
          stageWidth={stageLayout.w}
          onToggleMute={handleToggleMute}
          onOpenAudioSettings={handleOpenAudioSettings}
          onPause={handlePause}
        />
      )}

      <div
        ref={stageRef}
        className={`relative overflow-hidden bg-[#0c0718] shadow-[0_0_54px_rgba(192,38,211,0.22)] ${
          showPortraitDeck ? 'flex-1 min-h-0 w-full' : 'shrink-0'
        }`}
        style={
          showPortraitDeck
            ? { width: `${stageLayout.w}px` }
            : { width: `${stageLayout.w}px`, height: `${stageLayout.h}px` }
        }
      >
        <canvas
          ref={canvasRef}
          data-testid="game-canvas"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onContextMenu={(e) => e.preventDefault()}
          className="block w-full h-full touch-none cursor-crosshair"
        />
      </div>

      {showPortraitDeck && (
        <MobileControls
          mode="portrait-deck"
          compactPortrait={stageLayout.compactPortrait}
          tabletPortrait={stageLayout.deviceMode === 'tablet-portrait'}
          deckHeight={stageLayout.deckHeight}
          handedness={mobileHandedness}
          onToggleHandedness={handleToggleMobileHandedness}
          dashCooldown={hud.dashCooldown}
          dashCooldownMax={hud.dashCooldownMax}
          onSteerStart={handleMobileSteerStart}
          onSteerMove={handleMobileSteerMove}
          onSteerEnd={handleMobileSteerEnd}
          onDash={handleMobileDash}
        />
      )}

      {hud.phase === 'title' && (
        <TitleOverlay
          bestScore={hud.bestScore}
          bestWave={bestWaveRef.current}
          credits={progression.credits}
          muted={effectiveMuted}
          customization={customization}
          progression={progression}
          defeatedOverlords={defeatedOverlords}
          adBusy={adBusy}
          onStart={() => void startNewRun(false)}
          onWatchAdForCredits={() => void handleWatchAdForCredits()}
          onOpenCustomizer={handleOpenCustomizer}
          onOpenHangar={handleOpenHangar}
          onOpenCodex={handleOpenCodex}
          onOpenAudioSettings={handleOpenAudioSettings}
          onToggleMute={handleToggleMute}
        />
      )}

      {(hud.phase === 'title' || hud.phase === 'gameover') && customizerOpen && (
        <CustomizerModal
          progression={progression}
          customization={customization}
          adBusy={adBusy}
          onPurchaseUpgrade={handlePurchaseUpgrade}
          onRefundAllUpgrades={handleRefundAllUpgrades}
          onPurchaseBoost={handlePurchaseBoost}
          onWatchAdForBoost={(id) => void handleWatchAdForBoost(id)}
          onWatchAdForCredits={() => void handleWatchAdForCredits()}
          onSwitchToHangar={handleOpenHangar}
          onClose={handleCloseCustomizer}
        />
      )}

      {(hud.phase === 'title' || hud.phase === 'gameover') && hangarOpen && (
        <HangarModal
          customization={customization}
          progression={progression}
          adBusy={adBusy}
          onChange={handleUpdateCustomization}
          onUnlockSkinWithCredits={handleUnlockSkinWithCredits}
          onUnlockSkinWithAd={(id) => void handleUnlockSkinWithAd(id)}
          onUnlockTrailWithCredits={handleUnlockTrailWithCredits}
          onUnlockTrailWithAd={(id) => void handleUnlockTrailWithAd(id)}
          onWatchAdForCredits={() => void handleWatchAdForCredits()}
          onSwitchToShop={handleOpenCustomizer}
          onClose={handleCloseHangar}
        />
      )}

      {(hud.phase === 'title' || hud.phase === 'gameover') && codexOpen && (
        <CodexModal
          defeatedOverlords={defeatedOverlords}
          bestWave={bestWaveRef.current}
          onClose={handleCloseCodex}
        />
      )}

      {showLandscapeFloatingHud && (
        <HudOverlay
          hud={hud}
          muted={effectiveMuted}
          layout="landscape-floating"
          onToggleMute={handleToggleMute}
          onOpenAudioSettings={handleOpenAudioSettings}
          onPause={handlePause}
        />
      )}

      {showLandscapeFloatingControls && (
        <MobileControls
          mode="landscape-floating"
          tabletLandscape={stageLayout.deviceMode === 'tablet-landscape'}
          handedness={mobileHandedness}
          dashCooldown={hud.dashCooldown}
          dashCooldownMax={hud.dashCooldownMax}
          onSteerStart={handleMobileSteerStart}
          onSteerMove={handleMobileSteerMove}
          onSteerEnd={handleMobileSteerEnd}
          onDash={handleMobileDash}
        />
      )}

      {hud.phase === 'paused' && !audioSettingsOpen && (
        <PauseModal
          score={hud.score}
          bestScore={hud.bestScore}
          wave={hud.wave}
          pauseAdUsedThisRun={hud.pauseAdUsedThisRun}
          showHandednessToggle={stageLayout.isTouchLayout}
          handedness={mobileHandedness}
          onToggleHandedness={handleToggleMobileHandedness}
          onWatchAdShieldBoost={() => void handleWatchAdShieldBoost()}
          onResume={handleResume}
          onOpenAudioSettings={handleOpenAudioSettings}
          onRestart={() => void startNewRun(false)}
          onTitle={handleReturnToTitle}
        />
      )}

      {hud.phase === 'gameover' &&
        hud.summary &&
        !customizerOpen &&
        !hangarOpen &&
        !codexOpen &&
        !audioSettingsOpen && (
        <GameOverModal
          summary={hud.summary}
          bonusShardsClaimed={gameOverBonusClaimed}
          armedBoostCount={countArmedBoosts(progression.activeBoosts)}
          onRevive={() => void handleRevive()}
          onDoubleScore={() => void handleDoubleScore()}
          onWatchAdForCredits={() => void handleWatchAdCreditsOnGameOver()}
          onOpenShop={handleOpenCustomizer}
          onOpenHangar={handleOpenHangar}
          onPlayAgain={() => void startNewRun(true)}
          onTitle={handleReturnToTitle}
        />
      )}

      {audioSettingsOpen && (
        <AudioSettingsModal
          muted={effectiveMuted}
          musicVolume={musicVolume}
          sfxVolume={sfxVolume}
          onToggleMute={handleToggleMute}
          onChangeMusicVolume={handleChangeMusicVolume}
          onChangeSfxVolume={handleChangeSfxVolume}
          onTestSfx={handleTestSfx}
          onResetDefaults={handleResetAudioDefaults}
          onClose={handleCloseAudioSettings}
        />
      )}

      {(hud.phase === 'ad' || adBusy) && <AdBreakOverlay kind={adKind} />}
    </main>
  );
}
