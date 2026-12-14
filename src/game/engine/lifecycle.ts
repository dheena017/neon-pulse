import {
  DEFAULT_CUSTOMIZATION,
  DEFAULT_RUN_BOOSTS,
  DEFAULT_UPGRADES,
  PlayerCustomization,
  PlayerUpgrades,
  RunBoostsState,
  calculateRunCredits,
  computeBuildModifiers,
  countArmedBoosts,
  normalizeRunBoosts,
  normalizeUpgrades,
} from '../customization';
import { getElapsedAtWaveStart, getWaveDuration } from '../pantheon';
import { stepBossSimulation } from './bossLogic';
import {
  ARENA_H,
  ARENA_W,
  COMBO_DURATION,
  DASH_DURATION,
  DASH_SPEED,
  DEFAULT_BEST_MARKER_Y,
  MAX_ACTIVE_POWERUP_PICKUPS,
  PLAYER_MOVE_SPEED,
  POWERUP_FIRST_SPAWN,
  POWERUP_SPAWN_MAX,
  POWERUP_SPAWN_MIN,
  REVIVE_INVULN_DURATION,
  SHIELD_DURATION,
  SLOWMO_TIME_SCALE,
  TRAIL_LENGTH,
  ZONE_FIRST_SPAWN,
  clampBestMarkerY,
  getScoreMultiplier,
  isBossWave,
  isHazard,
  isPowerUp,
} from './constants';
import {
  stepEntitiesAndCollisions,
  stepPersonalBestMarker,
  stepPulseZone,
} from './entitiesLogic';
import {
  createEmptyBoss,
  createEmptyEvents,
  createEmptyZone,
  createParticlePool,
  createPlayer,
  createPopupPool,
  createRingPool,
  emitParticles,
  emitPopup,
  emitRing,
  flushPendingImpacts,
  getBuildMods,
  updateParticlesAndPopups,
} from './pools';
import {
  advanceWave,
  buildWaveBannerCopy,
  seedAmbientEntities,
  seedOpeningOrbs,
  spawnBossWave,
  spawnEntity,
  spawnPowerUp,
} from './spawners';
import {
  BestMarkerConfig,
  HudSnapshot,
  InputState,
  RunSummary,
  SimEvents,
  SimulationState,
} from './types';

export function createSimulation(
  initialBestScore = 0,
  startImmediately = false,
  upgrades: Partial<PlayerUpgrades> = DEFAULT_UPGRADES,
  bestMarker?: BestMarkerConfig,
  customization: PlayerCustomization = DEFAULT_CUSTOMIZATION,
  activeBoosts: Partial<RunBoostsState> = DEFAULT_RUN_BOOSTS
): SimulationState {
  const safeUpgrades = normalizeUpgrades(upgrades);
  const safeBoosts = normalizeRunBoosts(activeBoosts);
  const mods = computeBuildModifiers(safeUpgrades, customization, safeBoosts);
  const safeBestScore = Math.max(0, Math.floor(initialBestScore));
  const w1Dur = getWaveDuration(1);

  const sim: SimulationState = {
    arenaW: ARENA_W,
    arenaH: ARENA_H,
    phase: startImmediately ? 'playing' : 'title',
    elapsed: 0,
    score: 0,
    bestScore: safeBestScore,
    shardsEarned: 0,
    shieldCharges: mods.startShieldCharges,
    maxShieldCharges: mods.startShieldCharges,
    upgrades: safeUpgrades,
    customization: { ...customization },
    activeBoosts: safeBoosts,
    orbsCollected: 0,
    powerUpsCollected: 0,
    grazes: 0,
    combo: 1,
    comboTimer: 0,
    maxCombo: 1,
    wave: 1,
    waveDuration: w1Dur,
    waveTimeLeft: w1Dur,
    waveBannerTitle: 'WAVE 1',
    waveBannerSubtitle: `${w1Dur}s WAVE · LANE SWEEP`,
    waveSpawnStep: 0,
    difficulty: 1,
    revivedThisRun: false,
    pauseAdUsedThisRun: false,
    newBestThisRun: false,
    lastHappyMilestone: 0,
    spawnTimer: 0.35,
    powerUpSpawnTimer: POWERUP_FIRST_SPAWN,
    zoneSpawnTimer: ZONE_FIRST_SPAWN,
    activePowerUps: {
      shieldTimer: startImmediately && safeBoosts.aegis_start ? SHIELD_DURATION * mods.powerUpDurationMult : 0,
      slowMoTimer: 0,
      multiplierTimer: startImmediately && safeBoosts.hyper_core ? 15 : 0,
      magnetTimer: 0,
    },
    pulseZone: createEmptyZone(),
    boss: createEmptyBoss(),
    bossesCleared: 0,
    bestMarkerScore: safeBestScore,
    bestMarkerWave: Math.max(1, Math.floor(bestMarker?.bestWave ?? 1)),
    bestMarkerY: clampBestMarkerY(bestMarker?.bestRunY ?? DEFAULT_BEST_MARKER_Y),
    bestMarkerBeaten: false,
    pendingImpacts: [],
    waveBannerTimer: 0,
    dyingTimer: 0,
    hitstopTimer: 0,
    flashAlpha: 0,
    flashColor: '#ffffff',
    trauma: 0,
    nextEntityId: 1,
    player: createPlayer(mods.dashCooldownSeconds),
    entities: [],
    particles: createParticlePool(),
    particleCursor: 0,
    rings: createRingPool(),
    ringCursor: 0,
    popups: createPopupPool(),
    popupCursor: 0,
    summary: null,
    ambientTime: 0,
  };

  if (startImmediately) {
    seedOpeningOrbs(sim);
  } else {
    seedAmbientEntities(sim);
  }

  return sim;
}

export function setSimulationCustomization(
  sim: SimulationState,
  customization: PlayerCustomization,
  upgrades?: Partial<PlayerUpgrades>,
  activeBoosts?: Partial<RunBoostsState>
): void {
  sim.customization = { ...customization };
  if (upgrades) {
    sim.upgrades = normalizeUpgrades(upgrades);
  }
  if (activeBoosts) {
    sim.activeBoosts = normalizeRunBoosts(activeBoosts);
  }
  const mods = getBuildMods(sim);
  sim.player.dashCooldownMax = mods.dashCooldownSeconds;
  if (sim.phase === 'title') {
    sim.maxShieldCharges = mods.startShieldCharges;
    sim.shieldCharges = mods.startShieldCharges;
  }
}

export function setSimulationDimensions(
  sim: SimulationState,
  width: number,
  height: number
): void {
  const nextW = Math.max(640, Math.round(width));
  const nextH = Math.max(540, Math.round(height));
  if (sim.arenaW === nextW && sim.arenaH === nextH) return;

  const scaleX = nextW / Math.max(1, sim.arenaW);
  const scaleY = nextH / Math.max(1, sim.arenaH);
  sim.arenaW = nextW;
  sim.arenaH = nextH;

  sim.player.x = Math.max(sim.player.r, Math.min(nextW - sim.player.r, sim.player.x * scaleX));
  sim.player.y = Math.max(sim.player.r, Math.min(nextH - sim.player.r, sim.player.y * scaleY));
  sim.player.targetX = Math.max(sim.player.r, Math.min(nextW - sim.player.r, sim.player.targetX * scaleX));
  sim.player.targetY = Math.max(sim.player.r, Math.min(nextH - sim.player.r, sim.player.targetY * scaleY));
  sim.bestMarkerY = clampBestMarkerY(sim.bestMarkerY * scaleY, nextH);

  if (sim.boss.active) {
    sim.boss.x = nextW / 2;
    sim.boss.y = nextH / 2;
    sim.boss.blinkTargetX = nextW / 2;
    sim.boss.blinkTargetY = nextH / 2;
    sim.boss.sweep.y = Math.max(80, Math.min(nextH - 80, sim.boss.sweep.y * scaleY));
  }

  if (sim.phase === 'title') {
    seedAmbientEntities(sim);
  }
}

export function jumpSimulationToWave(sim: SimulationState, targetWave: number): void {
  const safeWave = Math.max(1, Math.floor(targetWave));
  sim.wave = safeWave;
  sim.elapsed = getElapsedAtWaveStart(safeWave);
  sim.difficulty = 1 + sim.elapsed * 0.065;
  const dur = getWaveDuration(safeWave);
  sim.waveDuration = dur;
  sim.waveTimeLeft = dur;
  const copy = buildWaveBannerCopy(safeWave);
  sim.waveBannerTitle = copy.title;
  sim.waveBannerSubtitle = copy.subtitle;
  sim.waveBannerTimer = 2.2;
  sim.waveSpawnStep = 0;
  sim.player.x = sim.arenaW * 0.22;
  sim.player.y = sim.arenaH * 0.64;
  sim.player.targetX = sim.player.x;
  sim.player.targetY = sim.player.y;
  if (isBossWave(safeWave)) {
    spawnBossWave(sim, safeWave);
  }
}

export function resetRun(
  sim: SimulationState,
  upgrades?: Partial<PlayerUpgrades>,
  bestMarker?: BestMarkerConfig,
  customization?: PlayerCustomization,
  activeBoosts?: Partial<RunBoostsState>
): void {
  if (upgrades) {
    sim.upgrades = normalizeUpgrades(upgrades);
  }
  if (customization) {
    sim.customization = { ...customization };
  }
  if (activeBoosts) {
    sim.activeBoosts = normalizeRunBoosts(activeBoosts);
  }
  const mods = getBuildMods(sim);
  const w1Dur = getWaveDuration(1);

  sim.phase = 'playing';
  sim.elapsed = 0;
  sim.score = 0;
  sim.shardsEarned = 0;
  sim.shieldCharges = mods.startShieldCharges;
  sim.maxShieldCharges = mods.startShieldCharges;
  sim.orbsCollected = 0;
  sim.powerUpsCollected = 0;
  sim.grazes = 0;
  sim.combo = 1;
  sim.comboTimer = 0;
  sim.maxCombo = 1;
  sim.wave = 1;
  sim.waveDuration = w1Dur;
  sim.waveTimeLeft = w1Dur;
  sim.waveBannerTitle = 'WAVE 1';
  sim.waveBannerSubtitle = `${w1Dur}s WAVE · LANE SWEEP`;
  sim.waveSpawnStep = 0;
  sim.difficulty = 1;
  sim.revivedThisRun = false;
  sim.pauseAdUsedThisRun = false;
  sim.newBestThisRun = false;
  sim.lastHappyMilestone = 0;
  sim.spawnTimer = 0.45;
  sim.powerUpSpawnTimer = POWERUP_FIRST_SPAWN;
  sim.zoneSpawnTimer = ZONE_FIRST_SPAWN;
  sim.activePowerUps.shieldTimer = sim.activeBoosts.aegis_start
    ? SHIELD_DURATION * mods.powerUpDurationMult
    : 0;
  sim.activePowerUps.slowMoTimer = 0;
  sim.activePowerUps.multiplierTimer = sim.activeBoosts.hyper_core ? 15.0 : 0;
  sim.activePowerUps.magnetTimer = 0;
  sim.pulseZone.active = false;
  sim.pulseZone.charge = 0;
  sim.pulseZone.timeLeft = 0;
  sim.boss = createEmptyBoss();
  sim.bossesCleared = 0;
  sim.bestMarkerScore = sim.bestScore;
  if (bestMarker?.bestWave !== undefined) {
    sim.bestMarkerWave = Math.max(1, Math.floor(bestMarker.bestWave));
  }
  if (bestMarker?.bestRunY !== undefined) {
    sim.bestMarkerY = clampBestMarkerY(bestMarker.bestRunY, sim.arenaH);
  }
  sim.bestMarkerBeaten = false;
  sim.pendingImpacts.length = 0;
  sim.waveBannerTimer = 0;
  sim.dyingTimer = 0;
  sim.hitstopTimer = 0;
  sim.flashAlpha = 0;
  sim.trauma = 0;
  sim.summary = null;
  sim.entities = [];

  const p = sim.player;
  p.x = sim.arenaW / 2;
  p.y = sim.arenaH / 2;
  p.vx = 0;
  p.vy = 0;
  p.targetX = sim.arenaW / 2;
  p.targetY = sim.arenaH / 2;
  p.scaleX = 1;
  p.scaleY = 1;
  p.dashTimer = 0;
  p.dashCooldown = 0;
  p.dashCooldownMax = mods.dashCooldownSeconds;
  p.invulnTimer = 0.6 + mods.bonusInvulnSeconds;
  for (let i = 0; i < p.trail.length; i++) {
    p.trail[i].x = p.x;
    p.trail[i].y = p.y;
    p.trail[i].alpha = 0;
  }
  for (let i = 0; i < sim.particles.length; i++) {
    sim.particles[i].active = false;
  }
  for (let i = 0; i < sim.rings.length; i++) {
    sim.rings[i].active = false;
  }
  for (let i = 0; i < sim.popups.length; i++) {
    sim.popups[i].active = false;
  }

  seedOpeningOrbs(sim);
  const boostCount = countArmedBoosts(sim.activeBoosts);
  if (boostCount > 0) {
    emitRing(sim, sim.player.x, sim.player.y, 175, '#a78bfa', 0.5, 2.8);
    emitPopup(
      sim,
      sim.player.x,
      sim.player.y - 36,
      boostCount > 1 ? `${boostCount} BOOSTS ACTIVE!` : 'BOOST ACTIVE!',
      '#c4b5fd'
    );
  }
}

export function applyPauseAdShieldBoost(sim: SimulationState): boolean {
  if (sim.pauseAdUsedThisRun) return false;
  const mods = getBuildMods(sim);
  sim.pauseAdUsedThisRun = true;
  sim.shieldCharges += 1;
  sim.maxShieldCharges = Math.max(sim.maxShieldCharges, sim.shieldCharges);
  sim.activePowerUps.slowMoTimer = Math.max(sim.activePowerUps.slowMoTimer, 3.5);
  sim.player.invulnTimer = Math.max(sim.player.invulnTimer, 1.5 + mods.bonusInvulnSeconds);
  sim.player.dashCooldown = 0;
  sim.flashAlpha = 0.24;
  sim.flashColor = '#34d399';
  emitRing(sim, sim.player.x, sim.player.y, 190, '#34d399', 0.48, 3);
  emitParticles(sim, sim.player.x, sim.player.y, 22, '#6ee7b7', 120, 320, 2.2, 5, 0.5);
  emitPopup(sim, sim.player.x, sim.player.y - 34, '+1 SHIELD · SLOW-MO', '#6ee7b7');
  return true;
}

export function applyRevive(sim: SimulationState): void {
  const mods = getBuildMods(sim);
  sim.revivedThisRun = true;
  sim.dyingTimer = 0;
  sim.hitstopTimer = 0;
  sim.pendingImpacts.length = 0;
  sim.summary = null;
  sim.phase = 'playing';
  sim.player.invulnTimer = REVIVE_INVULN_DURATION + mods.bonusInvulnSeconds;
  sim.player.dashCooldown = 0;
  sim.player.dashTimer = 0;
  sim.player.scaleX = 1.2;
  sim.player.scaleY = 0.85;
  sim.flashAlpha = 0.32;
  sim.flashColor = '#8b5cf6';

  if (sim.boss.active) {
    sim.boss.beamCycleTimer = 0;
    sim.boss.beamActive = false;
    sim.boss.beamTelegraph = true;
    sim.boss.shockwave.active = false;
    sim.boss.sweep.active = false;
  }

  sim.entities = sim.entities.filter((e) => !isHazard(e.kind));
  emitParticles(sim, sim.player.x, sim.player.y, 26, '#a78bfa', 140, 360, 2.5, 5.5, 0.55);
  emitPopup(sim, sim.player.x, sim.player.y - 34, 'SHIELD ACTIVE', '#c4b5fd');
}

export function buildRunSummary(sim: SimulationState): RunSummary {
  const shardsFromScore = calculateRunCredits(sim.score, sim.orbsCollected, sim.wave);
  return {
    score: sim.score,
    bestScore: sim.bestScore,
    isNewBest: sim.newBestThisRun,
    orbsCollected: sim.orbsCollected,
    powerUpsCollected: sim.powerUpsCollected,
    grazes: sim.grazes,
    maxCombo: sim.maxCombo,
    waveReached: sim.wave,
    bossesCleared: sim.bossesCleared,
    endY: clampBestMarkerY(sim.player.y, sim.arenaH),
    survivalSeconds: Math.round(sim.elapsed),
    revivedThisRun: sim.revivedThisRun,
    creditsEarned: Math.max(sim.shardsEarned, shardsFromScore),
    scoreDoubled: false,
  };
}

export function applyDoubleScoreBonus(sim: SimulationState): {
  bonusCredits: number;
  newBest: boolean;
} {
  if (!sim.summary || sim.summary.scoreDoubled || sim.summary.score <= 0) {
    return { bonusCredits: 0, newBest: false };
  }

  const doubledScore = sim.summary.score * 2;
  const bonusCredits = sim.summary.creditsEarned;
  sim.score = doubledScore;

  let newBest = false;
  if (doubledScore > sim.bestScore) {
    sim.bestScore = doubledScore;
    sim.newBestThisRun = true;
    newBest = true;
  }

  sim.summary = {
    ...sim.summary,
    score: doubledScore,
    bestScore: sim.bestScore,
    isNewBest: sim.summary.isNewBest || newBest,
    creditsEarned: sim.summary.creditsEarned + bonusCredits,
    scoreDoubled: true,
  };

  return { bonusCredits, newBest };
}

export function getHudSnapshot(sim: SimulationState): HudSnapshot {
  const mods = getBuildMods(sim);
  return {
    phase: sim.phase,
    score: sim.score,
    bestScore: sim.bestScore,
    shardsEarned: sim.shardsEarned,
    shieldCharges: sim.shieldCharges,
    maxShieldCharges: sim.maxShieldCharges,
    combo: sim.combo,
    comboRatio:
      sim.combo > 1
        ? Math.max(0, Math.min(1, sim.comboTimer / (COMBO_DURATION * mods.comboDurationMult)))
        : 0,
    wave: sim.wave,
    waveDuration: sim.waveDuration,
    waveTimeLeft: sim.waveTimeLeft,
    dashCooldown: sim.player.dashCooldown,
    dashCooldownMax: sim.player.dashCooldownMax,
    revivedThisRun: sim.revivedThisRun,
    pauseAdUsedThisRun: sim.pauseAdUsedThisRun,
    activePowerUps: {
      shieldTimer: sim.activePowerUps.shieldTimer,
      slowMoTimer: sim.activePowerUps.slowMoTimer,
      multiplierTimer: sim.activePowerUps.multiplierTimer,
      magnetTimer: sim.activePowerUps.magnetTimer,
    },
    scoreMultiplier: getScoreMultiplier(sim),
    boss: {
      active: sim.boss.active,
      overlordId: sim.boss.overlordId,
      name: sim.boss.name,
      powerName: sim.boss.powerName,
      accentHex: sim.boss.accentHex,
      cycle: sim.boss.cycle,
      tier: sim.boss.tier,
      timeLeft: sim.boss.timeLeft,
      maxTime: sim.boss.maxTime,
      beamActive: sim.boss.beamActive,
      beamTelegraph: sim.boss.beamTelegraph,
    },
    summary: sim.summary,
  };
}

export function stepAmbient(
  sim: SimulationState,
  rawDt: number,
  cursorX = sim.arenaW / 2,
  cursorY = sim.arenaH / 2
): void {
  const dt = Math.min(0.05, Math.max(0, rawDt));
  sim.ambientTime += dt;

  const parallaxX = (cursorX - sim.arenaW / 2) * 0.05;
  const parallaxY = (cursorY - sim.arenaH / 2) * 0.05;
  const desiredX = sim.arenaW / 2 + Math.cos(sim.ambientTime * 0.55) * (sim.arenaW * 0.32) + parallaxX;
  const desiredY = sim.arenaH / 2 + Math.sin(sim.ambientTime * 0.55) * (sim.arenaH * 0.32) + parallaxY;
  sim.player.x += (desiredX - sim.player.x) * Math.min(1, dt * 4);
  sim.player.y += (desiredY - sim.player.y) * Math.min(1, dt * 4);
  sim.player.facingAngle = Math.atan2(desiredY - sim.player.y, desiredX - sim.player.x);

  sim.player.trailAccum += dt;
  if (sim.player.trailAccum >= 0.025) {
    sim.player.trailAccum = 0;
    const pt = sim.player.trail[sim.player.trailHead];
    pt.x = sim.player.x;
    pt.y = sim.player.y;
    pt.alpha = 0.7;
    sim.player.trailHead = (sim.player.trailHead + 1) % TRAIL_LENGTH;
  }
  for (let i = 0; i < TRAIL_LENGTH; i++) {
    sim.player.trail[i].alpha = Math.max(0, sim.player.trail[i].alpha - dt * 1.6);
  }

  for (const e of sim.entities) {
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    e.angle += e.spin * dt;
    e.age += dt;
    if (e.x < -50) e.x = sim.arenaW + 45;
    if (e.x > sim.arenaW + 50) e.x = -45;
    if (e.y < -50) e.y = sim.arenaH + 45;
    if (e.y > sim.arenaH + 50) e.y = -45;
  }

  updateParticlesAndPopups(sim, dt);
}

export function stepSimulation(
  sim: SimulationState,
  input: InputState,
  rawDt: number,
  rng: () => number = Math.random
): SimEvents {
  const dt = Math.min(0.05, Math.max(0, rawDt));
  const events = createEmptyEvents();

  if (sim.phase === 'dying') {
    if (sim.hitstopTimer > 0) {
      sim.hitstopTimer = Math.max(0, sim.hitstopTimer - dt);
      if (sim.hitstopTimer === 0) {
        flushPendingImpacts(sim, rng);
      }
      return events;
    }
    sim.trauma = Math.max(0, sim.trauma - dt * 1.8);
    sim.flashAlpha = Math.max(0, sim.flashAlpha - dt * 2.4);
    updateParticlesAndPopups(sim, dt);
    sim.dyingTimer -= dt;
    if (sim.dyingTimer <= 0) {
      sim.phase = 'gameover';
      sim.summary = buildRunSummary(sim);
      events.enteredGameOver = true;
      events.hudDirty = true;
    }
    return events;
  }

  if (sim.phase !== 'playing') {
    return events;
  }

  if (sim.hitstopTimer > 0) {
    sim.hitstopTimer = Math.max(0, sim.hitstopTimer - dt);
    if (sim.hitstopTimer === 0) {
      flushPendingImpacts(sim, rng);
    }
    return events;
  }

  sim.trauma = Math.max(0, sim.trauma - dt * 1.8);
  sim.flashAlpha = Math.max(0, sim.flashAlpha - dt * 2.4);
  updateParticlesAndPopups(sim, dt);

  const mods = getBuildMods(sim);
  const p = sim.player;
  p.dashCooldownMax = mods.dashCooldownSeconds;

  sim.elapsed += dt;
  sim.difficulty = 1 + sim.elapsed * 0.065;

  // Explicit wave timer scaling (+3s per normal wave + 6s at 2x6 milestones; boss pauses normal timer)
  if (!sim.boss.active) {
    sim.waveTimeLeft -= dt;
    if (sim.waveTimeLeft <= 0) {
      advanceWave(sim, events, sim.wave + 1);
    }
  }
  sim.waveBannerTimer = Math.max(0, sim.waveBannerTimer - dt);

  // Combo timer decay
  if (sim.combo > 1) {
    sim.comboTimer -= dt;
    if (sim.comboTimer <= 0) {
      sim.combo = 1;
      sim.comboTimer = 0;
      events.hudDirty = true;
    }
  }

  // Active power-up timers decay in real dt
  const ap = sim.activePowerUps;
  if (ap.shieldTimer > 0) {
    ap.shieldTimer = Math.max(0, ap.shieldTimer - dt);
    if (ap.shieldTimer === 0) events.hudDirty = true;
  }
  if (ap.slowMoTimer > 0) {
    ap.slowMoTimer = Math.max(0, ap.slowMoTimer - dt);
    if (ap.slowMoTimer === 0) events.hudDirty = true;
  }
  if (ap.multiplierTimer > 0) {
    ap.multiplierTimer = Math.max(0, ap.multiplierTimer - dt);
    if (ap.multiplierTimer === 0) events.hudDirty = true;
  }
  if (ap.magnetTimer > 0) {
    ap.magnetTimer = Math.max(0, ap.magnetTimer - dt);
    if (ap.magnetTimer === 0) events.hudDirty = true;
  }

  const hazardDt = ap.slowMoTimer > 0 ? dt * SLOWMO_TIME_SCALE : dt;

  p.dashCooldown = Math.max(0, p.dashCooldown - dt);
  p.invulnTimer = Math.max(0, p.invulnTimer - dt);
  input.dashBuffer = Math.max(0, input.dashBuffer - dt);

  p.scaleX += (1 - p.scaleX) * Math.min(1, dt * 12);
  p.scaleY += (1 - p.scaleY) * Math.min(1, dt * 12);

  const moveSpeed = PLAYER_MOVE_SPEED * mods.speedMultiplier;
  let kbX = 0;
  let kbY = 0;
  if (input.left) kbX -= 1;
  if (input.right) kbX += 1;
  if (input.up) kbY -= 1;
  if (input.down) kbY += 1;

  if (kbX !== 0 || kbY !== 0) {
    const len = Math.hypot(kbX, kbY);
    kbX /= len;
    kbY /= len;
    p.targetX += kbX * moveSpeed * dt;
    p.targetY += kbY * moveSpeed * dt;
  } else if (input.pointerActive) {
    p.targetX = input.pointerX;
    p.targetY = input.pointerY;
  }

  p.targetX = Math.max(p.r, Math.min(sim.arenaW - p.r, p.targetX));
  p.targetY = Math.max(p.r, Math.min(sim.arenaH - p.r, p.targetY));

  const dashRadius = mods.dashShockwaveRadius;

  // Buffered Dash execution
  if (input.dashBuffer > 0 && p.dashCooldown <= 0 && p.dashTimer <= 0) {
    let dirX = kbX;
    let dirY = kbY;
    if (dirX === 0 && dirY === 0) {
      const dx = p.targetX - p.x;
      const dy = p.targetY - p.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 4) {
        dirX = dx / dist;
        dirY = dy / dist;
      } else {
        dirX = Math.cos(p.facingAngle);
        dirY = Math.sin(p.facingAngle);
      }
    }
    p.dashDirX = dirX;
    p.dashDirY = dirY;
    p.dashTimer = DASH_DURATION;
    p.dashCooldown = mods.dashCooldownSeconds;
    p.invulnTimer = Math.max(p.invulnTimer, DASH_DURATION + 0.05);
    p.scaleX = 1.38;
    p.scaleY = 0.72;
    input.dashBuffer = 0;
    events.dashed = true;
    emitRing(sim, p.x, p.y, dashRadius, '#38bdf8', 0.34, 2.8);
    emitParticles(sim, p.x, p.y, 14, '#60a5fa', 110, 290, 2, 4.5, 0.34, rng);

    let repelled = 0;
    for (let i = 0; i < sim.entities.length; i++) {
      const e = sim.entities[i];
      if (!isHazard(e.kind)) continue;
      if (e.kind === 'lancer' && e.lancerState === 'telegraph') continue;
      if (e.kind === 'stalker' && e.stalkerState === 'aim') continue;
      const dx = e.x - p.x;
      const dy = e.y - p.y;
      const dist = Math.hypot(dx, dy);
      if (dist < dashRadius + e.r) {
        const nx = dist > 0.01 ? dx / dist : -dirX;
        const ny = dist > 0.01 ? dy / dist : -dirY;
        const knockSpeed = 460;
        e.vx = nx * knockSpeed;
        e.vy = ny * knockSpeed;
        e.phaseTimer = 0;
        repelled++;
        emitParticles(sim, e.x, e.y, 8, '#38bdf8', 70, 200, 1.8, 3.6, 0.28, rng);
      }
    }
    if (repelled > 0) {
      const pushBonus = Math.round(repelled * 5 * getScoreMultiplier(sim) * mods.empAndPushScoreMult);
      sim.score += pushBonus;
      sim.trauma = Math.max(sim.trauma, 0.24);
      events.pulsePush = true;
      events.hudDirty = true;
      emitPopup(sim, p.x, p.y - 28, `PULSE PUSH +${pushBonus}`, '#7dd3fc');
    }
  }

  const prevX = p.x;
  const prevY = p.y;

  if (p.dashTimer > 0) {
    p.dashTimer = Math.max(0, p.dashTimer - dt);
    p.x += p.dashDirX * DASH_SPEED * dt;
    p.y += p.dashDirY * DASH_SPEED * dt;
    p.x = Math.max(p.r, Math.min(sim.arenaW - p.r, p.x));
    p.y = Math.max(p.r, Math.min(sim.arenaH - p.r, p.y));
    p.targetX = p.x;
    p.targetY = p.y;
  } else {
    const follow = Math.min(1, dt * (15 * mods.speedMultiplier));
    p.x += (p.targetX - p.x) * follow;
    p.y += (p.targetY - p.y) * follow;

    // Vortex Orbiter soft gravity well pull (broken instantly by Dash)
    for (let i = 0; i < sim.entities.length; i++) {
      const e = sim.entities[i];
      if (e.kind !== 'vortex') continue;
      const gdx = e.x - p.x;
      const gdy = e.y - p.y;
      const gdist = Math.hypot(gdx, gdy);
      if (gdist > 18 && gdist < 175) {
        const pull = (1 - gdist / 175) * 105;
        p.x += (gdx / gdist) * pull * dt;
        p.y += (gdy / gdist) * pull * dt;
        p.targetX += (gdx / gdist) * pull * 0.45 * dt;
        p.targetY += (gdy / gdist) * pull * 0.45 * dt;
      }
    }
  }

  p.x = Math.max(p.r, Math.min(sim.arenaW - p.r, p.x));
  p.y = Math.max(p.r, Math.min(sim.arenaH - p.r, p.y));
  p.vx = dt > 0 ? (p.x - prevX) / dt : 0;
  p.vy = dt > 0 ? (p.y - prevY) / dt : 0;
  const speedSq = p.vx * p.vx + p.vy * p.vy;
  if (speedSq > 900) {
    p.facingAngle = Math.atan2(p.vy, p.vx);
  }

  // Trail update
  p.trailAccum += dt;
  if (p.trailAccum >= 0.018) {
    p.trailAccum = 0;
    const pt = p.trail[p.trailHead];
    pt.x = p.x;
    pt.y = p.y;
    pt.alpha = p.dashTimer > 0 ? 1 : 0.72;
    p.trailHead = (p.trailHead + 1) % TRAIL_LENGTH;
  }
  for (let i = 0; i < TRAIL_LENGTH; i++) {
    p.trail[i].alpha = Math.max(0, p.trail[i].alpha - dt * 2.8);
  }

  // Spawn pacing
  sim.spawnTimer -= hazardDt;
  if (sim.spawnTimer <= 0) {
    spawnEntity(sim, events, rng);
    const baseDelay = Math.max(0.24, 0.78 - sim.difficulty * 0.032);
    sim.spawnTimer = sim.boss.active ? baseDelay * 2.2 : baseDelay;
  }

  // Periodic Power-Up spawning (stays active during both normal waves and 60s Overlord duels)
  sim.powerUpSpawnTimer -= dt;
  if (sim.powerUpSpawnTimer <= 0) {
    const activePickups = sim.entities.filter((e) => isPowerUp(e.kind)).length;
    if (activePickups < MAX_ACTIVE_POWERUP_PICKUPS) {
      spawnPowerUp(sim, rng);
    }
    sim.powerUpSpawnTimer =
      POWERUP_SPAWN_MIN + rng() * (POWERUP_SPAWN_MAX - POWERUP_SPAWN_MIN);
  }

  const scoreMult = getScoreMultiplier(sim);

  if (stepBossSimulation(sim, events, dt, hazardDt, scoreMult, mods, rng)) {
    return events;
  }

  stepPulseZone(sim, events, dt, scoreMult, mods, rng);
  stepEntitiesAndCollisions(sim, events, dt, hazardDt, scoreMult, mods, rng);
  stepPersonalBestMarker(sim, events);

  return events;
}
