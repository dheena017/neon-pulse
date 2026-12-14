import { ARENA_H, ARENA_W, GamePhase } from './engine';

export type DeviceMode =
  | 'phone-portrait'
  | 'phone-landscape'
  | 'tablet-portrait'
  | 'tablet-landscape'
  | 'desktop';

export interface DeviceStageMetrics {
  deviceMode: DeviceMode;
  w: number;
  h: number;
  arenaW: number;
  arenaH: number;
  isPortraitMobile: boolean;
  isMobileViewport: boolean;
  isTouchLayout: boolean;
  compactPortrait: boolean;
  deckHeight: number;
}

export interface ComputeDeviceStageInput {
  viewportW: number;
  viewportH: number;
  isCoarsePointer: boolean;
  phase: GamePhase;
  bossActive: boolean;
  measuredStageW?: number;
  measuredStageH?: number;
}

export function classifyDeviceMode(
  viewportW: number,
  viewportH: number,
  isCoarsePointer: boolean
): DeviceMode {
  const w = Math.max(280, viewportW);
  const h = Math.max(240, viewportH);
  const isPortrait = h >= w;

  if (isPortrait) {
    if (w < 640 || (isCoarsePointer && w < 720)) {
      return 'phone-portrait';
    }
    if (isCoarsePointer || w < 1024) {
      return 'tablet-portrait';
    }
    return 'desktop';
  }

  // Landscape orientation
  if (h <= 540 || (isCoarsePointer && h <= 560 && w <= 1024)) {
    return 'phone-landscape';
  }
  if (isCoarsePointer && w <= 1380) {
    return 'tablet-landscape';
  }
  return 'desktop';
}

export function computeArenaForAspect(
  aspect: number,
  deviceMode: DeviceMode,
  phase: GamePhase
): { arenaW: number; arenaH: number } {
  const safeAspect = Math.max(0.35, Math.min(2.6, aspect));

  if (deviceMode === 'phone-portrait') {
    if (phase === 'title') {
      const arenaW = 760;
      const arenaH = Math.max(760, Math.round(arenaW / safeAspect));
      return { arenaW, arenaH };
    }
    const targetArea = ARENA_W * ARENA_H;
    const arenaW = Math.max(760, Math.round(Math.sqrt(targetArea * safeAspect)));
    const arenaH = Math.max(720, Math.round(arenaW / safeAspect));
    return { arenaW, arenaH };
  }

  if (deviceMode === 'tablet-portrait') {
    if (phase === 'title') {
      const arenaW = 900;
      const arenaH = Math.max(820, Math.round(arenaW / safeAspect));
      return { arenaW, arenaH };
    }
    const arenaW = 920;
    const arenaH = Math.max(720, Math.round(arenaW / safeAspect));
    return { arenaW, arenaH };
  }

  if (deviceMode === 'phone-landscape') {
    const arenaH = ARENA_H;
    const arenaW = Math.max(1120, Math.min(1680, Math.round(arenaH * safeAspect)));
    return { arenaW, arenaH };
  }

  return { arenaW: ARENA_W, arenaH: ARENA_H };
}

export function computeDeviceStageMetrics({
  viewportW,
  viewportH,
  isCoarsePointer,
  phase,
  bossActive,
  measuredStageW,
  measuredStageH,
}: ComputeDeviceStageInput): DeviceStageMetrics {
  const rawW = Math.max(300, Math.floor(viewportW));
  const rawH = Math.max(240, Math.floor(viewportH));
  const deviceMode = classifyDeviceMode(rawW, rawH, isCoarsePointer);

  const isPortraitLayout = deviceMode === 'phone-portrait' || deviceMode === 'tablet-portrait';
  const compactPortrait = deviceMode === 'phone-portrait' && rawH <= 700;
  const isTouchLayout =
    isCoarsePointer ||
    deviceMode === 'phone-portrait' ||
    deviceMode === 'phone-landscape' ||
    deviceMode === 'tablet-portrait' ||
    deviceMode === 'tablet-landscape';

  const isMobileViewport =
    deviceMode === 'phone-portrait' ||
    deviceMode === 'phone-landscape' ||
    deviceMode === 'tablet-portrait';

  const deckHeight =
    deviceMode === 'phone-portrait'
      ? compactPortrait
        ? 172
        : 204
      : deviceMode === 'tablet-portrait'
        ? 212
        : 0;

  if (isPortraitLayout) {
    const w = rawW;
    if (phase === 'title') {
      const h = rawH;
      const { arenaW, arenaH } = computeArenaForAspect(w / Math.max(240, h), deviceMode, phase);
      return {
        deviceMode,
        w,
        h,
        arenaW,
        arenaH,
        isPortraitMobile: true,
        isMobileViewport,
        isTouchLayout,
        compactPortrait,
        deckHeight,
      };
    }

    const hdrReserve =
      deviceMode === 'tablet-portrait' ? (bossActive ? 118 : 74) : bossActive ? 132 : 96;
    const fallbackH = Math.max(240, rawH - hdrReserve - deckHeight);
    const liveW = measuredStageW && measuredStageW > 120 ? measuredStageW : w;
    const liveH = measuredStageH && measuredStageH > 120 ? measuredStageH : fallbackH;
    const { arenaW, arenaH } = computeArenaForAspect(
      liveW / Math.max(200, liveH),
      deviceMode,
      phase
    );

    return {
      deviceMode,
      w: Math.round(liveW),
      h: Math.round(liveH),
      arenaW,
      arenaH,
      isPortraitMobile: true,
      isMobileViewport,
      isTouchLayout,
      compactPortrait,
      deckHeight,
    };
  }

  if (deviceMode === 'phone-landscape') {
    const w = rawW;
    const h = rawH;
    const { arenaW, arenaH } = computeArenaForAspect(w / Math.max(200, h), deviceMode, phase);
    return {
      deviceMode,
      w,
      h,
      arenaW,
      arenaH,
      isPortraitMobile: false,
      isMobileViewport: true,
      isTouchLayout,
      compactPortrait: false,
      deckHeight: 0,
    };
  }

  // Tablet Landscape or Desktop: fit crisp 16:9 stage cleanly under docked top cockpit header
  const baseAspect = ARENA_W / ARENA_H;
  const showDockedHeader = phase === 'playing' || phase === 'dying' || phase === 'paused';
  const headerReserve = showDockedHeader ? (deviceMode === 'tablet-landscape' ? 54 : 58) : 0;
  const availH = Math.max(200, rawH - headerReserve);

  let stageW = rawW;
  let stageH = availH;
  if (rawW / availH > baseAspect) {
    stageH = availH;
    stageW = availH * baseAspect;
  } else {
    stageW = rawW;
    stageH = rawW / baseAspect;
  }

  return {
    deviceMode,
    w: Math.max(320, Math.floor(stageW)),
    h: Math.max(180, Math.floor(stageH)),
    arenaW: ARENA_W,
    arenaH: ARENA_H,
    isPortraitMobile: false,
    isMobileViewport: false,
    isTouchLayout,
    compactPortrait: false,
    deckHeight: 0,
  };
}
