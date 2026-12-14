import {
  BOSS_WAVE_INTERVAL,
  WavePatternId,
  getOverlordForWave,
  getWaveDuration,
  getWavePattern,
  toRoman,
} from '../pantheon';
import {
  BOSS_CORE_RADIUS,
  BOSS_DURATION,
  BOSS_INTRO_DURATION,
  OPENING_GRACE_SECONDS,
  ZONE_DURATION,
  ZONE_RADIUS,
  isBossWave,
  isHazard,
} from './constants';
import { emitParticles, emitPopup, emitRing, getBuildMods } from './pools';
import { Entity, EntityKind, PowerUpType, SimEvents, SimulationState } from './types';

export function buildWaveBannerCopy(wave: number): { title: string; subtitle: string } {
  if (isBossWave(wave)) {
    const { def, cycle, isOverdrive } = getOverlordForWave(wave);
    const cycleSuffix = isOverdrive ? ` · CYCLE ${toRoman(cycle)}` : '';
    return {
      title: `OVERLORD · ${def.name.toUpperCase()}`,
      subtitle: `${def.powerName} · W${wave}${cycleSuffix} · 60s DUEL`,
    };
  }
  const dur = Math.round(getWaveDuration(wave));
  const pattern = getWavePattern(wave);
  if (wave === 1) {
    return { title: 'WAVE 1', subtitle: `${dur}s WAVE · ${pattern.shortTag}` };
  }
  if (wave === 2) {
    return { title: 'WAVE 2', subtitle: `VOID SEEKER & GOLDEN ORBS · ${dur}s · ${pattern.shortTag}` };
  }
  if (wave === 3) {
    return { title: 'WAVE 3', subtitle: `RAIL LANCER UNLOCKED · ${dur}s · ${pattern.shortTag}` };
  }
  if (wave === 6) {
    return { title: 'WAVE 6 · 1×6', subtitle: `PULSE SPLITTER UNLOCKED · ${dur}s · ${pattern.shortTag}` };
  }
  if (wave === 9) {
    return { title: 'WAVE 9', subtitle: `VORTEX ORBITER UNLOCKED · ${dur}s · ${pattern.shortTag}` };
  }
  if (wave === 12) {
    return { title: 'WAVE 12 · 2×6 SURGE', subtitle: `PHASE STALKER UNLOCKED · ${dur}s (+6s)` };
  }
  if (wave % 12 === 0) {
    return {
      title: `WAVE ${wave}`,
      subtitle: `${Math.floor(wave / 12) * 2}×6 TIME SURGE · ${dur}s · ${pattern.shortTag}`,
    };
  }
  return { title: `WAVE ${wave}`, subtitle: `${dur}s WAVE · ${pattern.shortTag}` };
}

export function seedOpeningOrbs(sim: SimulationState): void {
  const offsets = [
    { x: sim.arenaW * 0.34, y: sim.arenaH * 0.42, vx: 65, vy: 18 },
    { x: sim.arenaW * 0.68, y: sim.arenaH * 0.58, vx: -62, vy: -22 },
  ];
  for (const o of offsets) {
    sim.entities.push({
      id: sim.nextEntityId++,
      kind: 'orb',
      x: o.x,
      y: o.y,
      vx: o.vx,
      vy: o.vy,
      r: 14,
      angle: 0,
      spin: 2.2,
      age: 0,
      grazed: false,
      phaseTimer: 0,
    });
  }
}

export function seedAmbientEntities(sim: SimulationState): void {
  sim.entities = [];
  const w = sim.arenaW;
  const h = sim.arenaH;
  const seeds: Array<{ kind: EntityKind; x: number; y: number; vx: number; vy: number; r: number }> = [
    { kind: 'orb', x: w * 0.19, y: h * 0.25, vx: 54, vy: 28, r: 14 },
    { kind: 'orb', x: w * 0.80, y: h * 0.75, vx: -48, vy: -24, r: 14 },
    { kind: 'gold_orb', x: w * 0.75, y: h * 0.24, vx: -40, vy: 36, r: 16 },
    { kind: 'powerup_shield', x: w * 0.17, y: h * 0.54, vx: 42, vy: 22, r: 19 },
    { kind: 'drifter', x: w * 0.15, y: h * 0.78, vx: 72, vy: -32, r: 20 },
    { kind: 'splitter', x: w * 0.85, y: h * 0.29, vx: -58, vy: 36, r: 20 },
    { kind: 'seeker', x: w * 0.27, y: h * 0.87, vx: 62, vy: -46, r: 19 },
    { kind: 'vortex', x: w * 0.77, y: h * 0.54, vx: -44, vy: -32, r: 21 },
  ];
  for (const s of seeds) {
    sim.entities.push({
      id: sim.nextEntityId++,
      kind: s.kind,
      x: s.x,
      y: s.y,
      vx: s.vx,
      vy: s.vy,
      r: s.r,
      angle: Math.atan2(s.vy, s.vx),
      spin: s.kind === 'drifter' || s.kind === 'splitter' || s.kind === 'vortex' ? 1.8 : 2.1,
      age: 0,
      grazed: false,
      phaseTimer: 0,
    });
  }
}

export function spawnPulseZone(
  sim: SimulationState,
  rng: () => number = Math.random
): void {
  const padX = Math.min(210, Math.round(sim.arenaW * 0.165));
  const padY = Math.min(150, Math.round(sim.arenaH * 0.2));
  let zx = padX + rng() * Math.max(80, sim.arenaW - padX * 2);
  let zy = padY + rng() * Math.max(80, sim.arenaH - padY * 2);
  if (Math.hypot(zx - sim.player.x, zy - sim.player.y) < 160) {
    zx = sim.player.x < sim.arenaW / 2 ? sim.arenaW * 0.72 : sim.arenaW * 0.28;
    zy = sim.player.y < sim.arenaH / 2 ? sim.arenaH * 0.68 : sim.arenaH * 0.32;
  }
  sim.pulseZone.active = true;
  sim.pulseZone.x = zx;
  sim.pulseZone.y = zy;
  sim.pulseZone.r = ZONE_RADIUS;
  sim.pulseZone.charge = 0;
  sim.pulseZone.timeLeft = ZONE_DURATION;
  sim.pulseZone.maxTime = ZONE_DURATION;
  emitRing(sim, zx, zy, ZONE_RADIUS * 1.5, '#38bdf8', 0.45, 2);
}

export function spawnPowerUp(
  sim: SimulationState,
  rng: () => number = Math.random,
  forcedType?: PowerUpType
): Entity {
  const types: PowerUpType[] = ['shield', 'slowmo', 'multiplier', 'magnet', 'nova'];
  const chosen = forcedType ?? types[Math.floor(rng() * types.length)];
  const kind: EntityKind =
    chosen === 'shield'
      ? 'powerup_shield'
      : chosen === 'slowmo'
        ? 'powerup_slowmo'
        : chosen === 'multiplier'
          ? 'powerup_multiplier'
          : chosen === 'magnet'
            ? 'powerup_magnet'
            : 'powerup_nova';

  const edge = Math.floor(rng() * 4);
  let x = 0;
  let y = 0;
  const margin = 30;
  if (edge === 0) {
    x = 180 + rng() * Math.max(80, sim.arenaW - 360);
    y = -margin;
  } else if (edge === 1) {
    x = sim.arenaW + margin;
    y = 140 + rng() * Math.max(80, sim.arenaH - 280);
  } else if (edge === 2) {
    x = 180 + rng() * Math.max(80, sim.arenaW - 360);
    y = sim.arenaH + margin;
  } else {
    x = -margin;
    y = 140 + rng() * Math.max(80, sim.arenaH - 280);
  }

  const aimX = sim.arenaW * (0.25 + rng() * 0.5);
  const aimY = sim.arenaH * (0.25 + rng() * 0.5);
  const angle = Math.atan2(aimY - y, aimX - x);
  const speed = 108 + rng() * 28;

  const entity: Entity = {
    id: sim.nextEntityId++,
    kind,
    x,
    y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    r: 19,
    angle: 0,
    spin: chosen === 'slowmo' ? -1.4 : 1.6,
    age: 0,
    grazed: false,
    phaseTimer: 0,
  };
  sim.entities.push(entity);
  return entity;
}

type PatternEntityKind = 'drifter' | 'seeker' | 'lancer' | 'splitter' | 'vortex' | 'stalker';

interface ActiveEnemyCounts {
  lancer: number;
  splitter: number;
  vortex: number;
  stalker: number;
}

function selectPatternEnemyKind(
  wave: number,
  patternId: WavePatternId,
  step: number,
  counts: ActiveEnemyCounts,
  rng: () => number
): PatternEntityKind {
  const canLancer = wave >= 3 && counts.lancer < 2;
  const canSplitter = wave >= 6 && counts.splitter < 2;
  const canVortex = wave >= 9 && counts.vortex < 2;
  const canStalker = wave >= 12 && counts.stalker < 2;

  if (wave <= 1 || patternId === 'lane_sweep') {
    return 'drifter';
  }

  if (patternId === 'pincer_pursuit') {
    const slot = step % 4;
    if (slot === 0 || slot === 2 || slot === 3) return 'seeker';
    return 'drifter';
  }

  if (patternId === 'rail_crossfire') {
    const slot = step % 4;
    if ((slot === 0 || slot === 3) && canLancer) return 'lancer';
    if (slot === 1) return 'seeker';
    if (canSplitter && wave >= 6 && rng() < 0.35) return 'splitter';
    return slot === 2 ? 'drifter' : 'seeker';
  }

  if (patternId === 'prism_diamond') {
    const slot = step % 4;
    if ((slot === 0 || slot === 2) && canSplitter) return 'splitter';
    if (slot === 1 && canLancer) return 'lancer';
    return slot === 3 ? 'seeker' : 'drifter';
  }

  if (patternId === 'gravity_cyclone') {
    const slot = step % 4;
    if ((slot === 0 || slot === 2) && canVortex) return 'vortex';
    if (slot === 1 && canLancer) return 'lancer';
    if (slot === 3 && canSplitter) return 'splitter';
    return rng() < 0.5 ? 'seeker' : 'drifter';
  }

  // 'quantum_ambush' and Time Surge waves (Wave 12+)
  const slot = step % 6;
  if ((slot === 0 || slot === 4) && canStalker) return 'stalker';
  if (slot === 1 && canSplitter) return 'splitter';
  if (slot === 2 && canLancer) return 'lancer';
  if (slot === 3 && canVortex) return 'vortex';
  if (slot === 5) return 'seeker';
  if (canLancer && rng() < 0.3) return 'lancer';
  return rng() < 0.55 ? 'seeker' : 'drifter';
}

function getEdgeSpawnCoords(
  edge: number,
  arenaW: number,
  arenaH: number,
  tRatio: number,
  margin = 32
): { x: number; y: number } {
  const clamped = Math.max(0.08, Math.min(0.92, tRatio));
  if (edge === 0) {
    return { x: arenaW * clamped, y: -margin };
  }
  if (edge === 1) {
    return { x: arenaW + margin, y: arenaH * clamped };
  }
  if (edge === 2) {
    return { x: arenaW * clamped, y: arenaH + margin };
  }
  return { x: -margin, y: arenaH * clamped };
}

export function spawnEntity(
  sim: SimulationState,
  events: SimEvents,
  rng: () => number = Math.random
): void {
  const mods = getBuildMods(sim);
  const margin = 32;
  const rawEdge = Math.floor(rng() * 4);
  const edgePos = getEdgeSpawnCoords(rawEdge, sim.arenaW, sim.arenaH, 0.14 + rng() * 0.72, margin);

  // During an active Boss Wave, ONLY collectibles drop — zero regular wave enemies!
  const orbChance = sim.boss.active
    ? 1
    : sim.elapsed < OPENING_GRACE_SECONDS
      ? 0.58
      : Math.max(0.32, 0.46 - sim.wave * 0.008);
  const roll = rng();

  if (roll < orbChance) {
    const isTimeSurge = !sim.boss.active && sim.wave >= 12 && sim.wave % 12 === 0;
    const baseGoldChance = sim.boss.active
      ? 0.35
      : sim.wave >= 2
        ? isTimeSurge
          ? 0.22
          : 0.14
        : 0;
    const isGold =
      baseGoldChance > 0 && rng() < Math.min(0.65, baseGoldChance + mods.goldOrbChanceBonus);
    const aimX = sim.arenaW * (0.2 + rng() * 0.6);
    const aimY = sim.arenaH * (0.2 + rng() * 0.6);
    const angle = Math.atan2(aimY - edgePos.y, aimX - edgePos.x);
    const speed = (isGold ? 205 : 165) * (0.85 + rng() * 0.32);
    sim.entities.push({
      id: sim.nextEntityId++,
      kind: isGold ? 'gold_orb' : 'orb',
      x: edgePos.x,
      y: edgePos.y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      r: isGold ? 16 : 14,
      angle,
      spin: isGold ? 3.4 : 2.1,
      age: 0,
      grazed: false,
      phaseTimer: 0,
    });
    return;
  }

  // Choreographed Wave Pattern Selection & Active-Cap Enforcement
  const counts: ActiveEnemyCounts = {
    lancer: sim.entities.filter((e) => e.kind === 'lancer').length,
    splitter: sim.entities.filter((e) => e.kind === 'splitter').length,
    vortex: sim.entities.filter((e) => e.kind === 'vortex').length,
    stalker: sim.entities.filter((e) => e.kind === 'stalker').length,
  };

  const step = sim.waveSpawnStep++;
  const pattern = getWavePattern(sim.wave);
  const kind = selectPatternEnemyKind(sim.wave, pattern.id, step, counts, rng);

  if (kind === 'lancer') {
    // Alternate between horizontal & vertical perimeter pins so Rail Lancers form crisp crossfires
    const axisEdge =
      step % 2 === 0
        ? rng() < 0.5
          ? 1
          : 3 // Left or Right wall
        : rng() < 0.5
          ? 0
          : 2; // Top or Bottom wall
    const inset = 22;
    const laneCoord = 0.16 + rng() * 0.68;
    const lx =
      axisEdge === 1
        ? sim.arenaW - inset
        : axisEdge === 3
          ? inset
          : Math.max(90, Math.min(sim.arenaW - 90, sim.arenaW * laneCoord));
    const ly =
      axisEdge === 0
        ? inset
        : axisEdge === 2
          ? sim.arenaH - inset
          : Math.max(90, Math.min(sim.arenaH - 90, sim.arenaH * laneCoord));
    const aimAngle = Math.atan2(sim.player.y - ly, sim.player.x - lx);
    sim.entities.push({
      id: sim.nextEntityId++,
      kind: 'lancer',
      x: lx,
      y: ly,
      vx: 0,
      vy: 0,
      r: 17,
      angle: aimAngle,
      spin: 0,
      age: 0,
      grazed: false,
      phaseTimer: 0.68,
      lancerState: 'telegraph',
      lancerDirX: Math.cos(aimAngle),
      lancerDirY: Math.sin(aimAngle),
      lancerSpeed: 760 + Math.min(280, sim.difficulty * 30),
    });
    events.telegraph = true;
    return;
  }

  if (kind === 'stalker') {
    // Enter along alternating flank, project blink reticle ahead of player's velocity vector
    const pVecLen = Math.hypot(sim.player.vx, sim.player.vy);
    const pDirX = pVecLen > 30 ? sim.player.vx / pVecLen : Math.cos(sim.player.facingAngle);
    const pDirY = pVecLen > 30 ? sim.player.vy / pVecLen : Math.sin(sim.player.facingAngle);
    const leadDist = 148 + rng() * 36;
    const perpOffset = (step % 2 === 0 ? 1 : -1) * (18 + rng() * 22);
    let bx = Math.max(
      85,
      Math.min(sim.arenaW - 85, sim.player.x + pDirX * leadDist - pDirY * perpOffset)
    );
    let by = Math.max(
      85,
      Math.min(sim.arenaH - 85, sim.player.y + pDirY * leadDist + pDirX * perpOffset)
    );
    if (Math.hypot(bx - sim.player.x, by - sim.player.y) < 105) {
      const fallbackA = (step % 4) * (Math.PI / 2) + (rng() - 0.5) * 0.5;
      bx = Math.max(85, Math.min(sim.arenaW - 85, sim.player.x + Math.cos(fallbackA) * 150));
      by = Math.max(85, Math.min(sim.arenaH - 85, sim.player.y + Math.sin(fallbackA) * 150));
    }
    const sx = Math.max(48, Math.min(sim.arenaW - 48, edgePos.x));
    const sy = Math.max(48, Math.min(sim.arenaH - 48, edgePos.y));
    sim.entities.push({
      id: sim.nextEntityId++,
      kind: 'stalker',
      x: sx,
      y: sy,
      vx: 0,
      vy: 0,
      r: 18,
      angle: Math.atan2(by - sy, bx - sx),
      spin: 0,
      age: 0,
      grazed: false,
      phaseTimer: 0.78,
      stalkerState: 'aim',
      blinkTargetX: bx,
      blinkTargetY: by,
    });
    events.telegraph = true;
    return;
  }

  // Compute pattern-driven spawn position, trajectory angle, and speed
  let x = edgePos.x;
  let y = edgePos.y;
  let aimX = sim.player.x + (rng() - 0.5) * 240;
  let aimY = sim.player.y + (rng() - 0.5) * 220;
  let vortexTurnSign = 1;

  if (kind === 'drifter') {
    // Straight-lane sweep pattern: alternate horizontal & vertical crisp corridors
    const isHorizontal = step % 2 === 0;
    const laneIndex = step % 4;
    const openingOffsets = [0.22, 0.36, 0.64, 0.78];
    const openLaneRatio = openingOffsets[laneIndex] + (rng() - 0.5) * 0.05;
    if (isHorizontal) {
      const fromLeft = step % 4 < 2;
      x = fromLeft ? -margin : sim.arenaW + margin;
      y = sim.arenaH * openLaneRatio;
      aimX = fromLeft ? sim.arenaW + margin : -margin;
      aimY = y + (sim.elapsed < OPENING_GRACE_SECONDS ? 0 : (rng() - 0.5) * 56);
    } else {
      const fromTop = step % 4 < 2;
      x = sim.arenaW * openLaneRatio;
      y = fromTop ? -margin : sim.arenaH + margin;
      aimX = x + (sim.elapsed < OPENING_GRACE_SECONDS ? 0 : (rng() - 0.5) * 72);
      aimY = fromTop ? sim.arenaH + margin : -margin;
    }
  } else if (kind === 'seeker') {
    // Twin Seeker Pincer: flank opposite edges so seekers steer smoothly across opposing arcs
    const flankEdge = step % 2 === 0 ? (step % 4 === 0 ? 3 : 1) : step % 4 === 1 ? 0 : 2;
    const pos = getEdgeSpawnCoords(flankEdge, sim.arenaW, sim.arenaH, 0.22 + rng() * 0.56, margin);
    x = pos.x;
    y = pos.y;
    aimX = sim.player.x + (rng() - 0.5) * 180;
    aimY = sim.player.y + (rng() - 0.5) * 160;
  } else if (kind === 'splitter') {
    // Prism Diamond Burst: enter from opposing corners aiming toward diamond quadrants
    const cornerIndex = step % 4;
    const corners = [
      { sx: -margin, sy: sim.arenaH * 0.16, tx: sim.arenaW * 0.34, ty: sim.arenaH * 0.36 },
      { sx: sim.arenaW + margin, sy: sim.arenaH * 0.84, tx: sim.arenaW * 0.66, ty: sim.arenaH * 0.64 },
      { sx: sim.arenaW + margin, sy: sim.arenaH * 0.16, tx: sim.arenaW * 0.66, ty: sim.arenaH * 0.36 },
      { sx: -margin, sy: sim.arenaH * 0.84, tx: sim.arenaW * 0.34, ty: sim.arenaH * 0.64 },
    ];
    const c = corners[cornerIndex];
    x = c.sx;
    y = c.sy;
    aimX = c.tx + (rng() - 0.5) * 60;
    aimY = c.ty + (rng() - 0.5) * 50;
  } else if (kind === 'vortex') {
    // Gravity Cyclone: mirrored CW / CCW orbital curves sweeping across center
    const mirrorPair = step % 2 === 0;
    vortexTurnSign = mirrorPair ? 1 : -1;
    const edgeChoice = mirrorPair ? 3 : 1;
    const pos = getEdgeSpawnCoords(edgeChoice, sim.arenaW, sim.arenaH, mirrorPair ? 0.28 : 0.72, margin);
    x = pos.x;
    y = pos.y;
    aimX = sim.arenaW * 0.5 + (rng() - 0.5) * 120;
    aimY = sim.arenaH * (mirrorPair ? 0.44 : 0.56);
  }

  if (sim.elapsed < OPENING_GRACE_SECONDS && kind === 'drifter') {
    // Keep opening 3.2s lanes well clear of center spawn
    if (Math.abs(y - sim.arenaH / 2) < 95 && Math.abs(x - sim.arenaW / 2) < 95) {
      y = y < sim.arenaH / 2 ? sim.arenaH * 0.22 : sim.arenaH * 0.78;
      aimY = y;
    }
  }

  const angle = Math.atan2(aimY - y, aimX - x);
  const baseSpeed =
    kind === 'seeker'
      ? 195 + Math.min(180, sim.difficulty * 22)
      : kind === 'splitter'
        ? 170 + Math.min(110, sim.difficulty * 14)
        : kind === 'vortex'
          ? 145 + Math.min(100, sim.difficulty * 12)
          : 205 + Math.min(240, sim.difficulty * 26);
  const speed = baseSpeed * (0.88 + rng() * 0.24);

  sim.entities.push({
    id: sim.nextEntityId++,
    kind,
    x,
    y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    r: kind === 'seeker' ? 17 : kind === 'vortex' ? 21 : kind === 'splitter' ? 19 : 18 + rng() * 7,
    angle,
    spin:
      kind === 'drifter' || kind === 'splitter'
        ? step % 2 === 0
          ? 2.2
          : -2.2
        : kind === 'vortex'
          ? 1.8
          : 0,
    age: 0,
    grazed: false,
    phaseTimer: kind === 'seeker' ? 2.1 : kind === 'splitter' ? 1.45 : 0,
    splitterState: kind === 'splitter' ? 'drift' : undefined,
    vortexTurnSign: kind === 'vortex' ? vortexTurnSign : undefined,
  });
}

export function spawnBossWave(sim: SimulationState, wave: number): void {
  const { def, cycle, isOverdrive } = getOverlordForWave(wave);
  const tier = Math.max(1, Math.floor(wave / BOSS_WAVE_INTERVAL));
  const cycleSpeedScale = 1 + (cycle - 1) * 0.12;

  // Dissolve all regular wave hazards immediately — pure Overlord duel!
  for (let i = sim.entities.length - 1; i >= 0; i--) {
    const e = sim.entities[i];
    if (isHazard(e.kind)) {
      emitParticles(sim, e.x, e.y, 6, def.secondaryHex, 60, 180, 1.8, 3.6, 0.3);
      sim.entities.splice(i, 1);
    }
  }

  const boss = sim.boss;
  boss.active = true;
  boss.overlordId = def.id;
  boss.name = def.name;
  boss.powerName = def.powerName;
  boss.accentHex = def.accentHex;
  boss.secondaryHex = def.secondaryHex;
  boss.cycle = cycle;
  boss.tier = tier;
  boss.x = sim.arenaW / 2;
  boss.y = sim.arenaH / 2;
  boss.coreRadius = BOSS_CORE_RADIUS;
  boss.timeLeft = BOSS_DURATION;
  boss.maxTime = BOSS_DURATION;
  boss.elapsed = 0;
  boss.introTimer = BOSS_INTRO_DURATION;
  boss.spokeCount = def.spokeCount;
  boss.spokeAngle = Math.PI / 6;
  boss.spokeSpin = def.spinDirection * def.baseSpin * cycleSpeedScale;
  boss.beamCycleTimer = 0;
  boss.beamActive = false;
  boss.beamTelegraph = true;
  boss.spiralTimer = 2.0;
  boss.spiralAngle = 0;
  boss.goldOrbTimer = 1.6;
  boss.reverseTimer = 7.5;
  boss.shockwaveTimer = 4.8;
  boss.shockwave.active = false;
  boss.shockwave.x = boss.x;
  boss.shockwave.y = boss.y;
  boss.shockwave.hitPlayer = false;
  boss.gravityMode = def.gravityMode;
  boss.gravityPullActive = def.gravityMode === 'pull' || def.gravityMode === 'alternate';
  boss.gravityTimer = 6.0;
  boss.blinkInterval = def.blinkInterval;
  boss.blinkTimer = def.blinkInterval > 0 ? def.blinkInterval : 0;
  boss.blinkTelegraphTimer = 0;
  boss.blinkTargetX = sim.arenaW / 2;
  boss.blinkTargetY = sim.arenaH / 2;
  boss.quadrantIndex = 0;
  boss.satelliteAngles = Array.from(
    { length: def.satelliteCount },
    (_, idx) => (idx / Math.max(1, def.satelliteCount)) * Math.PI * 2
  );
  boss.satelliteOrbitRadius = 162;
  boss.satelliteShootTimer = 2.3;
  boss.sweepTimer = 6.5;
  boss.sweep.active = false;
  boss.sweep.telegraph = false;
  boss.sweep.y = sim.arenaH * 0.25;
  boss.sweep.timer = 0;
  boss.starfallTimer = 1.4;
  boss.phaseSubIndex = 0;
  boss.scissorOffset = 0;

  sim.waveDuration = BOSS_DURATION;
  sim.waveTimeLeft = BOSS_DURATION;
  const copy = buildWaveBannerCopy(wave);
  sim.waveBannerTitle = copy.title;
  sim.waveBannerSubtitle = copy.subtitle;
  sim.waveBannerTimer = 2.35;

  // Gently push player out of exact center spawn radius if needed
  const dx = sim.player.x - boss.x;
  const dy = sim.player.y - boss.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 135) {
    const angle = dist > 1 ? Math.atan2(dy, dx) : 0;
    sim.player.targetX = Math.max(
      sim.player.r,
      Math.min(sim.arenaW - sim.player.r, boss.x + Math.cos(angle) * 195)
    );
    sim.player.targetY = Math.max(
      sim.player.r,
      Math.min(sim.arenaH - sim.player.r, boss.y + Math.sin(angle) * 195)
    );
  }

  emitRing(sim, boss.x, boss.y, 520, def.accentHex, 0.78, 3.5);
  emitRing(sim, boss.x, boss.y, 290, def.secondaryHex, 0.62, 2.5);
  const label = isOverdrive
    ? `${def.name.toUpperCase()} (${toRoman(cycle)}) · W${wave}`
    : `${def.name.toUpperCase()} · W${wave}`;
  emitPopup(sim, boss.x, boss.y - 54, label, def.secondaryHex);
}

export function advanceWave(sim: SimulationState, events: SimEvents, nextWave: number): void {
  sim.wave = nextWave;
  sim.waveSpawnStep = 0;
  const copy = buildWaveBannerCopy(nextWave);
  sim.waveBannerTitle = copy.title;
  sim.waveBannerSubtitle = copy.subtitle;
  sim.waveBannerTimer = isBossWave(nextWave) ? 2.35 : 2.0;
  events.hudDirty = true;
  if (isBossWave(nextWave)) {
    spawnBossWave(sim, nextWave);
    events.bossSpawned = true;
  } else {
    const dur = getWaveDuration(nextWave);
    sim.waveDuration = dur;
    sim.waveTimeLeft = dur;
    sim.spawnTimer = Math.min(sim.spawnTimer, 0.32);
    events.waveAdvanced = nextWave;
    emitRing(sim, sim.arenaW / 2, sim.arenaH / 2, 420, '#60a5fa', 0.65, 2.5);
  }
}
