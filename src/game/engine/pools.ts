import { BuildModifiers, computeBuildModifiers } from '../customization';
import {
  ARENA_H,
  ARENA_W,
  BOSS_CORE_RADIUS,
  BOSS_DURATION,
  DASH_COOLDOWN,
  DYING_BEAT_DURATION,
  HITSTOP_SHIELD_BREAK_SECONDS,
  MAX_PARTICLES,
  MAX_POPUPS,
  MAX_RINGS,
  TRAIL_LENGTH,
  ZONE_DURATION,
  ZONE_RADIUS,
} from './constants';
import {
  BossState,
  InputState,
  Particle,
  Player,
  PulseZone,
  ScorePopup,
  ShockwaveRing,
  SimEvents,
  SimulationState,
  TrailPoint,
} from './types';

export function createEmptyEvents(): SimEvents {
  return {
    collected: 0,
    collectedGold: false,
    collectedPowerUp: null,
    shieldShatter: false,
    zoneCharging: false,
    zoneCompleted: false,
    waveAdvanced: null,
    bossSpawned: false,
    bossCleared: false,
    bossAttack: null,
    overlordDefeatedId: null,
    grazed: false,
    dashed: false,
    pulsePush: false,
    enemyBurst: false,
    telegraph: false,
    hit: false,
    happyTime: false,
    newBest: false,
    personalBest: false,
    hudDirty: false,
    enteredGameOver: false,
  };
}

export function createInputState(): InputState {
  return {
    left: false,
    right: false,
    up: false,
    down: false,
    pointerX: ARENA_W / 2,
    pointerY: ARENA_H / 2,
    pointerActive: false,
    dashBuffer: 0,
  };
}

export function createPlayer(dashCooldownMax = DASH_COOLDOWN): Player {
  const trail: TrailPoint[] = [];
  for (let i = 0; i < TRAIL_LENGTH; i++) {
    trail.push({ x: ARENA_W / 2, y: ARENA_H / 2, alpha: 0 });
  }
  return {
    x: ARENA_W / 2,
    y: ARENA_H / 2,
    vx: 0,
    vy: 0,
    targetX: ARENA_W / 2,
    targetY: ARENA_H / 2,
    r: 21,
    facingAngle: -Math.PI / 2,
    scaleX: 1,
    scaleY: 1,
    dashTimer: 0,
    dashCooldown: 0,
    dashCooldownMax,
    dashDirX: 0,
    dashDirY: -1,
    invulnTimer: 0,
    trail,
    trailHead: 0,
    trailAccum: 0,
  };
}

export function createParticlePool(): Particle[] {
  const pool: Particle[] = [];
  for (let i = 0; i < MAX_PARTICLES; i++) {
    pool.push({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      maxLife: 0.4,
      size: 3,
      color: '#2dd4bf',
    });
  }
  return pool;
}

export function createPopupPool(): ScorePopup[] {
  const pool: ScorePopup[] = [];
  for (let i = 0; i < MAX_POPUPS; i++) {
    pool.push({
      active: false,
      x: 0,
      y: 0,
      vy: -48,
      life: 0,
      maxLife: 0.75,
      text: '',
      color: '#2dd4bf',
    });
  }
  return pool;
}

export function createRingPool(): ShockwaveRing[] {
  const pool: ShockwaveRing[] = [];
  for (let i = 0; i < MAX_RINGS; i++) {
    pool.push({
      active: false,
      x: 0,
      y: 0,
      radius: 0,
      maxRadius: 120,
      life: 0,
      maxLife: 0.4,
      color: '#2dd4bf',
      lineWidth: 2,
    });
  }
  return pool;
}

export function createEmptyZone(): PulseZone {
  return {
    active: false,
    x: ARENA_W / 2,
    y: ARENA_H / 2,
    r: ZONE_RADIUS,
    charge: 0,
    timeLeft: 0,
    maxTime: ZONE_DURATION,
  };
}

export function createEmptyBoss(): BossState {
  return {
    active: false,
    overlordId: 1,
    name: 'Solaris Weaver',
    powerName: 'Radiant Beam Wheel',
    accentHex: '#f43f5e',
    secondaryHex: '#fbbf24',
    cycle: 1,
    tier: 1,
    x: ARENA_W / 2,
    y: ARENA_H / 2,
    coreRadius: BOSS_CORE_RADIUS,
    timeLeft: 0,
    maxTime: BOSS_DURATION,
    elapsed: 0,
    introTimer: 0,
    spokeCount: 3,
    spokeAngle: 0,
    spokeSpin: 0.46,
    beamCycleTimer: 0,
    beamActive: false,
    beamTelegraph: false,
    spiralTimer: 1.8,
    spiralAngle: 0,
    goldOrbTimer: 1.5,
    reverseTimer: 7.5,
    shockwaveTimer: 5.0,
    shockwave: {
      active: false,
      x: ARENA_W / 2,
      y: ARENA_H / 2,
      radius: BOSS_CORE_RADIUS,
      maxRadius: 430,
      speed: 240,
      color: '#2dd4bf',
      hitPlayer: false,
    },
    gravityMode: 'none',
    gravityPullActive: false,
    gravityTimer: 6.0,
    blinkInterval: 0,
    blinkTimer: 0,
    blinkTelegraphTimer: 0,
    blinkTargetX: ARENA_W / 2,
    blinkTargetY: ARENA_H / 2,
    quadrantIndex: 0,
    satelliteAngles: [],
    satelliteOrbitRadius: 165,
    satelliteShootTimer: 2.2,
    sweepTimer: 6.5,
    sweep: {
      active: false,
      telegraph: false,
      y: ARENA_H * 0.25,
      timer: 0,
      maxTimer: 2.5,
    },
    starfallTimer: 1.4,
    phaseSubIndex: 0,
    scissorOffset: 0,
  };
}

export function getBuildMods(sim: SimulationState): BuildModifiers {
  return computeBuildModifiers(sim.upgrades, sim.customization, sim.activeBoosts);
}

export function emitRing(
  sim: SimulationState,
  x: number,
  y: number,
  maxRadius: number,
  color: string,
  life = 0.42,
  lineWidth = 2.5
): void {
  const ring = sim.rings[sim.ringCursor];
  sim.ringCursor = (sim.ringCursor + 1) % MAX_RINGS;
  ring.active = true;
  ring.x = x;
  ring.y = y;
  ring.radius = 12;
  ring.maxRadius = maxRadius;
  ring.life = life;
  ring.maxLife = life;
  ring.color = color;
  ring.lineWidth = lineWidth;
}

export function emitParticles(
  sim: SimulationState,
  x: number,
  y: number,
  count: number,
  color: string,
  minSpeed: number,
  maxSpeed: number,
  minSize: number,
  maxSize: number,
  life = 0.42,
  rng: () => number = Math.random
): void {
  for (let i = 0; i < count; i++) {
    const p = sim.particles[sim.particleCursor];
    sim.particleCursor = (sim.particleCursor + 1) % MAX_PARTICLES;
    const angle = rng() * Math.PI * 2;
    const speed = minSpeed + rng() * (maxSpeed - minSpeed);
    p.active = true;
    p.x = x;
    p.y = y;
    p.vx = Math.cos(angle) * speed;
    p.vy = Math.sin(angle) * speed;
    p.life = life * (0.75 + rng() * 0.45);
    p.maxLife = p.life;
    p.size = minSize + rng() * (maxSize - minSize);
    p.color = color;
  }
}

export function emitPopup(
  sim: SimulationState,
  x: number,
  y: number,
  text: string,
  color: string
): void {
  const popup = sim.popups[sim.popupCursor];
  sim.popupCursor = (sim.popupCursor + 1) % MAX_POPUPS;
  popup.active = true;
  popup.x = x;
  popup.y = y;
  popup.vy = -58;
  popup.life = 0.72;
  popup.maxLife = 0.72;
  popup.text = text;
  popup.color = color;
}

export function flushPendingImpacts(
  sim: SimulationState,
  rng: () => number = Math.random
): void {
  if (sim.pendingImpacts.length === 0) return;
  for (let i = 0; i < sim.pendingImpacts.length; i++) {
    const burst = sim.pendingImpacts[i];
    sim.trauma = Math.max(sim.trauma, burst.trauma);
    if (burst.flashAlpha > 0) {
      sim.flashAlpha = Math.max(sim.flashAlpha, burst.flashAlpha);
      sim.flashColor = burst.flashColor;
    }
    for (let r = 0; r < burst.rings.length; r++) {
      const spec = burst.rings[r];
      emitRing(sim, spec.x, spec.y, spec.maxRadius, spec.color, spec.life, spec.lineWidth);
    }
    for (let p = 0; p < burst.particles.length; p++) {
      const spec = burst.particles[p];
      emitParticles(
        sim,
        spec.x,
        spec.y,
        spec.count,
        spec.color,
        spec.minSpeed,
        spec.maxSpeed,
        spec.minSize,
        spec.maxSize,
        spec.life,
        rng
      );
    }
  }
  sim.pendingImpacts.length = 0;
}

export function updateParticlesAndPopups(sim: SimulationState, dt: number): void {
  for (let i = 0; i < sim.particles.length; i++) {
    const p = sim.particles[i];
    if (!p.active) continue;
    p.life -= dt;
    if (p.life <= 0) {
      p.active = false;
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= Math.pow(0.08, dt);
    p.vy *= Math.pow(0.08, dt);
  }

  for (let i = 0; i < sim.rings.length; i++) {
    const r = sim.rings[i];
    if (!r.active) continue;
    r.life -= dt;
    if (r.life <= 0) {
      r.active = false;
      continue;
    }
    const progress = 1 - r.life / r.maxLife;
    const eased = 1 - Math.pow(1 - progress, 2.4);
    r.radius = 12 + (r.maxRadius - 12) * eased;
  }

  for (let i = 0; i < sim.popups.length; i++) {
    const popup = sim.popups[i];
    if (!popup.active) continue;
    popup.life -= dt;
    if (popup.life <= 0) {
      popup.active = false;
      continue;
    }
    popup.y += popup.vy * dt;
    popup.vy *= Math.pow(0.25, dt);
  }
}

export function triggerPlayerDamageOrShield(
  sim: SimulationState,
  events: SimEvents,
  hitX: number,
  hitY: number,
  mods: BuildModifiers
): boolean {
  const p = sim.player;
  if (p.invulnTimer > 0) return false;

  if (sim.activePowerUps.shieldTimer > 0) {
    sim.activePowerUps.shieldTimer = 0;
    p.invulnTimer = 0.85 + mods.bonusInvulnSeconds;
    events.shieldShatter = true;
    events.hudDirty = true;
    sim.hitstopTimer = HITSTOP_SHIELD_BREAK_SECONDS;
    sim.flashAlpha = 0.2;
    sim.flashColor = '#ffffff';
    sim.pendingImpacts.push({
      trauma: 0.46,
      flashAlpha: 0.24,
      flashColor: '#10b981',
      rings: [{ x: p.x, y: p.y, maxRadius: 150, color: '#34d399', life: 0.38, lineWidth: 3 }],
      particles: [
        { x: hitX, y: hitY, count: 20, color: '#34d399', minSpeed: 110, maxSpeed: 340, minSize: 2.2, maxSize: 5, life: 0.44 },
        { x: hitX, y: hitY, count: 10, color: '#fda4af', minSpeed: 90, maxSpeed: 260, minSize: 2, maxSize: 4, life: 0.36 },
      ],
    });
    emitPopup(sim, p.x, p.y - 24, 'SHIELD DEFLECT!', '#6ee7b7');
    return false;
  }

  if (sim.shieldCharges > 0) {
    sim.shieldCharges -= 1;
    p.invulnTimer = 0.9 + mods.bonusInvulnSeconds;
    events.shieldShatter = true;
    events.hudDirty = true;
    sim.hitstopTimer = HITSTOP_SHIELD_BREAK_SECONDS;
    sim.flashAlpha = 0.22;
    sim.flashColor = '#ffffff';
    sim.pendingImpacts.push({
      trauma: 0.52,
      flashAlpha: 0.28,
      flashColor: '#34d399',
      rings: [{ x: p.x, y: p.y, maxRadius: 160, color: '#34d399', life: 0.42, lineWidth: 3 }],
      particles: [
        { x: hitX, y: hitY, count: 22, color: '#34d399', minSpeed: 110, maxSpeed: 350, minSize: 2.2, maxSize: 5.2, life: 0.46 },
        { x: hitX, y: hitY, count: 12, color: '#fda4af', minSpeed: 90, maxSpeed: 260, minSize: 2, maxSize: 4, life: 0.36 },
      ],
    });
    emitPopup(sim, p.x, p.y - 24, 'SHIELD BLOCK!', '#6ee7b7');
    return false;
  }

  events.hit = true;
  events.hudDirty = true;
  sim.phase = 'dying';
  sim.hitstopTimer = 0.05;
  sim.dyingTimer = DYING_BEAT_DURATION;
  sim.flashAlpha = 0.28;
  sim.flashColor = '#ffffff';
  sim.pendingImpacts.push({
    trauma: 0.92,
    flashAlpha: 0.45,
    flashColor: '#f43f5e',
    rings: [{ x: p.x, y: p.y, maxRadius: 220, color: '#f43f5e', life: 0.48, lineWidth: 3.5 }],
    particles: [
      { x: p.x, y: p.y, count: 28, color: '#f43f5e', minSpeed: 120, maxSpeed: 420, minSize: 2.5, maxSize: 6, life: 0.58 },
      { x: p.x, y: p.y, count: 16, color: '#f0abfc', minSpeed: 90, maxSpeed: 320, minSize: 2, maxSize: 4.5, life: 0.48 },
    ],
  });
  return true;
}
