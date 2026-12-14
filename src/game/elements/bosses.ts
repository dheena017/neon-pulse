import {
  BOSS_BEAM_LENGTH,
  BOSS_BEAM_TELEGRAPH_END,
  BOSS_INTRO_DURATION,
} from '../engine/constants';
import { BossState, SimulationState } from '../engine/types';
import { OVERLORD_PANTHEON, getOverlordById } from '../pantheon';
import { createElementCanvas, drawStarPolygon } from './utils';

export const BOSS_ELEMENT_IDS: readonly number[] = OVERLORD_PANTHEON.map((o) => o.id);

export const BOSS_ELEMENT_SIZE = 192;

export interface OverlordVisualOpts {
  spokeCount?: number;
  spokeAngle?: number;
  beamActive?: boolean;
  accentHex?: string;
  secondaryHex?: string;
  phaseSubIndex?: number;
}

const bossCanvasCache = new Map<number, HTMLCanvasElement>();

function drawChassisSilhouette(
  ctx: CanvasRenderingContext2D,
  overlordId: number,
  r: number,
  accent: string,
  secondary: string,
  beamActive: boolean
): void {
  if (overlordId === 2) {
    drawStarPolygon(ctx, 4, r * 1.24, r * 0.88);
    ctx.fillStyle = '#082032';
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.6;
    ctx.stroke();
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r * 1.18, Math.sin(a) * r * 1.18, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = secondary;
      ctx.fill();
    }
  } else if (overlordId === 3) {
    drawStarPolygon(ctx, 6, r * 1.28, r * 0.64);
    ctx.fillStyle = '#0c2742';
    ctx.fill();
    ctx.strokeStyle = secondary;
    ctx.lineWidth = 2.4;
    ctx.stroke();
  } else if (overlordId === 4) {
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.42, r * 0.56, 0.3, 0, Math.PI * 2);
    ctx.strokeStyle = secondary;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.56, r * 1.42, 0.3, 0, Math.PI * 2);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2);
    ctx.fillStyle = '#170826';
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.5;
    ctx.stroke();
  } else if (overlordId === 5 || overlordId === 17) {
    drawStarPolygon(ctx, overlordId === 17 ? 6 : 8, r * 1.26, r * 0.88);
    ctx.fillStyle = '#290d07';
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.8;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2);
    ctx.strokeStyle = secondary;
    ctx.lineWidth = 1.8;
    ctx.setLineDash([6, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (overlordId === 6 || overlordId === 18) {
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.18, 0, Math.PI * 2);
    ctx.fillStyle = '#07221d';
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.6;
    ctx.stroke();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.94, Math.sin(a) * r * 0.94);
      ctx.lineTo(Math.cos(a) * r * 1.18, Math.sin(a) * r * 1.18);
      ctx.strokeStyle = secondary;
      ctx.lineWidth = i % 3 === 0 ? 2.4 : 1.2;
      ctx.stroke();
    }
  } else if (overlordId === 7 || overlordId === 13) {
    drawStarPolygon(ctx, 4, r * 1.32, r * 0.52);
    ctx.fillStyle = overlordId === 7 ? 'rgba(46, 16, 101, 0.88)' : '#2a0b1e';
    ctx.fill();
    ctx.strokeStyle = secondary;
    ctx.lineWidth = 2.5;
    ctx.stroke();
  } else if (overlordId === 8 || overlordId === 12) {
    ctx.fillStyle = '#0b1836';
    ctx.fillRect(-r * 0.96, -r * 0.96, r * 1.92, r * 1.92);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.8;
    ctx.strokeRect(-r * 0.96, -r * 0.96, r * 1.92, r * 1.92);
    ctx.save();
    ctx.rotate(Math.PI / 4);
    ctx.strokeStyle = secondary;
    ctx.lineWidth = 1.8;
    ctx.strokeRect(-r * 0.86, -r * 0.86, r * 1.72, r * 1.72);
    ctx.restore();
  } else if (overlordId === 9 || overlordId === 11) {
    const blades = overlordId === 9 ? 3 : 4;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.08, 0, Math.PI * 2);
    ctx.fillStyle = overlordId === 9 ? '#072411' : '#2b0933';
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    for (let i = 0; i < blades; i++) {
      const a = (i / blades) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.24, a, a + 0.85);
      ctx.strokeStyle = secondary;
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  } else if (overlordId === 10 || overlordId === 20) {
    drawStarPolygon(ctx, 5, r * 1.32, r * 0.66);
    ctx.fillStyle = overlordId === 20 ? '#18091b' : '#2b1d04';
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.8;
    ctx.stroke();
    if (overlordId === 20) {
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.38, 0, Math.PI * 2);
      ctx.strokeStyle = secondary;
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  } else if (overlordId === 14 || overlordId === 19) {
    drawStarPolygon(ctx, 10, r * 1.25, r * 0.82);
    ctx.fillStyle = '#090912';
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.5;
    ctx.stroke();
  } else if (overlordId === 15) {
    for (const sign of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(
        sign * r * 0.2,
        0,
        r * 1.15,
        sign > 0 ? -1.1 : Math.PI - 1.1,
        sign > 0 ? 1.1 : Math.PI + 1.1
      );
      ctx.strokeStyle = secondary;
      ctx.lineWidth = 4;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.86, 0, Math.PI * 2);
    ctx.fillStyle = '#0f172a';
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.4;
    ctx.stroke();
  } else if (overlordId === 16) {
    drawStarPolygon(ctx, 3, r * 1.32, r * 0.72);
    ctx.fillStyle = '#1d1035';
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.6;
    ctx.stroke();
  } else {
    drawStarPolygon(ctx, 4, r * 1.18, r * 0.96);
    ctx.fillStyle = '#1f0b14';
    ctx.fill();
    ctx.strokeStyle = beamActive ? secondary : accent;
    ctx.lineWidth = 2.8;
    ctx.stroke();
  }
}

/**
 * Shared Overlord Core geometric chassis visualizer for all 20 Overlord bosses.
 * Reused at full scale in combat and miniature scale inside Codex & Title Dock.
 */
export function drawOverlordCoreVisual(
  ctx: CanvasRenderingContext2D,
  overlordId: number,
  r: number,
  time: number,
  opts?: OverlordVisualOpts
): void {
  const def = getOverlordById(overlordId);
  const accent = opts?.accentHex ?? def.accentHex;
  const secondary = opts?.secondaryHex ?? def.secondaryHex;
  const spokeCount = opts?.spokeCount ?? def.spokeCount;
  const spokeAngle = opts?.spokeAngle ?? time * 0.7 * def.spinDirection;
  const beamActive = opts?.beamActive ?? false;
  const pulse = 1 + Math.sin(time * 9) * 0.055;

  ctx.save();
  ctx.rotate(spokeAngle);
  drawChassisSilhouette(ctx, overlordId, r, accent, secondary, beamActive);

  for (let s = 0; s < spokeCount; s++) {
    const a = (s / spokeCount) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * (r + 3), Math.sin(a) * (r + 3), Math.max(3, r * 0.14), 0, Math.PI * 2);
    ctx.fillStyle = beamActive ? '#ffffff' : secondary;
    ctx.fill();
  }
  ctx.restore();

  ctx.save();
  ctx.rotate(-spokeAngle * 1.6);
  const innerPoints = overlordId === 10 || overlordId === 20 ? 5 : 6;
  drawStarPolygon(ctx, innerPoints, r * 0.66 * pulse, r * 0.34);
  ctx.fillStyle = beamActive ? secondary : accent;
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, r * 0.24, 0, Math.PI * 2);
  ctx.fillStyle = overlordId === 19 || overlordId === 4 ? '#09090b' : '#ffffff';
  ctx.fill();
  ctx.restore();
}

function drawBossShockwave(ctx: CanvasRenderingContext2D, boss: BossState): void {
  if (!boss.shockwave.active) return;

  ctx.beginPath();
  ctx.arc(boss.shockwave.x, boss.shockwave.y, boss.shockwave.radius, 0, Math.PI * 2);
  ctx.strokeStyle = boss.shockwave.color;
  ctx.lineWidth = 7;
  ctx.globalAlpha = 0.72;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(boss.shockwave.x, boss.shockwave.y, boss.shockwave.radius, 0, Math.PI * 2);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.2;
  ctx.globalAlpha = 0.92;
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function drawBossPerimeterSweep(
  ctx: CanvasRenderingContext2D,
  boss: BossState,
  arenaW: number
): void {
  if (!boss.sweep.active) return;

  const sy = boss.sweep.y;
  ctx.beginPath();
  ctx.moveTo(16, sy);
  ctx.lineTo(arenaW - 16, sy);
  if (boss.sweep.telegraph) {
    ctx.strokeStyle = 'rgba(147, 197, 253, 0.65)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([14, 10]);
    ctx.stroke();
    ctx.setLineDash([]);
    return;
  }

  ctx.strokeStyle = 'rgba(37, 99, 235, 0.35)';
  ctx.lineWidth = 22;
  ctx.stroke();
  ctx.strokeStyle = '#60a5fa';
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.strokeStyle = '#eff6ff';
  ctx.lineWidth = 2.5;
  ctx.stroke();
}

function drawBossBlinkAndGravity(
  ctx: CanvasRenderingContext2D,
  boss: BossState,
  r: number,
  time: number
): void {
  if (boss.blinkTelegraphTimer > 0) {
    ctx.beginPath();
    ctx.arc(boss.blinkTargetX, boss.blinkTargetY, r * 1.45, 0, Math.PI * 2);
    ctx.strokeStyle = boss.secondaryHex;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([8, 6]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  if (boss.gravityMode !== 'none') {
    const gWave = (time * 0.9) % 1;
    const rad = boss.gravityPullActive ? 240 * (1 - gWave) + r : 240 * gWave + r;
    ctx.beginPath();
    ctx.arc(boss.x, boss.y, rad, 0, Math.PI * 2);
    ctx.strokeStyle = boss.gravityPullActive ? boss.accentHex : boss.secondaryHex;
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

function drawBossLaserSpokes(
  ctx: CanvasRenderingContext2D,
  boss: BossState,
  r: number,
  introProgress: number,
  time: number,
  arenaW: number,
  arenaH: number
): void {
  if (!boss.beamTelegraph && !boss.beamActive) return;

  const teleProgress =
    boss.introTimer > 0
      ? introProgress * 0.65
      : Math.max(0, Math.min(1, boss.beamCycleTimer / BOSS_BEAM_TELEGRAPH_END));
  const beamLen = Math.max(BOSS_BEAM_LENGTH, Math.hypot(arenaW, arenaH) * 0.62);

  for (let s = 0; s < boss.spokeCount; s++) {
    const scissorShift =
      boss.scissorOffset !== 0 ? (s % 2 === 0 ? boss.scissorOffset : -boss.scissorOffset) : 0;
    const angle = boss.spokeAngle + (s / boss.spokeCount) * Math.PI * 2 + scissorShift;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const sx = boss.x + dx * (r + 4);
    const sy = boss.y + dy * (r + 4);
    const ex = boss.x + dx * beamLen;
    const ey = boss.y + dy * beamLen;

    if (boss.beamActive) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(ex, ey);
      ctx.strokeStyle = boss.accentHex;
      ctx.globalAlpha = 0.28;
      ctx.lineWidth = 22 + Math.sin(time * 28 + s) * 3;
      ctx.lineCap = 'round';
      ctx.stroke();

      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(ex, ey);
      ctx.strokeStyle = boss.accentHex;
      ctx.lineWidth = 10;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(ex, ey);
      ctx.strokeStyle = '#fff1f2';
      ctx.lineWidth = 3.2;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(ex, ey);
      ctx.strokeStyle = boss.secondaryHex;
      ctx.globalAlpha = 0.72;
      ctx.lineWidth = 5;
      ctx.setLineDash([14, 28]);
      ctx.lineDashOffset = -time * 240;
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.beginPath();
      ctx.arc(sx, sy, 8 + Math.sin(time * 24 + s) * 2.2, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = 0.85;
      ctx.fill();
      ctx.restore();
    } else {
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(ex, ey);
      ctx.strokeStyle = boss.secondaryHex;
      ctx.globalAlpha = 0.22 + teleProgress * 0.52;
      ctx.lineWidth = 1.5 + teleProgress * 2.2;
      ctx.setLineDash(teleProgress > 0.72 ? [] : [12, 10]);
      ctx.lineDashOffset = -time * 42;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }
  }
}

function drawBossSatellites(ctx: CanvasRenderingContext2D, boss: BossState, time: number): void {
  if (boss.satelliteAngles.length === 0) return;

  ctx.beginPath();
  ctx.arc(boss.x, boss.y, boss.satelliteOrbitRadius, 0, Math.PI * 2);
  ctx.strokeStyle = boss.secondaryHex;
  ctx.globalAlpha = 0.16;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([5, 7]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;

  for (let s = 0; s < boss.satelliteAngles.length; s++) {
    const a = boss.satelliteAngles[s];
    const sx = boss.x + Math.cos(a) * boss.satelliteOrbitRadius;
    const sy = boss.y + Math.sin(a) * boss.satelliteOrbitRadius;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(a + time * 2);
    drawStarPolygon(ctx, 4, 16, 10);
    ctx.fillStyle = '#0f172a';
    ctx.fill();
    ctx.strokeStyle = boss.secondaryHex;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fillStyle = boss.accentHex;
    ctx.fill();
    ctx.restore();
  }
}

/**
 * Renders the active Overlord Boss element in the combat arena, including beams,
 * satellite turrets, perimeter sweeps, gravity wells, shockwaves, and core chassis.
 */
export function drawOverlordCore(
  ctx: CanvasRenderingContext2D,
  sim: SimulationState,
  time: number
): void {
  const boss = sim.boss;
  if (!boss.active) return;

  const introProgress =
    boss.introTimer > 0 ? 1 - Math.max(0, Math.min(1, boss.introTimer / BOSS_INTRO_DURATION)) : 1;
  const r = boss.coreRadius * (0.45 + 0.55 * introProgress);
  const pulse = 1 + Math.sin(time * 9) * 0.06;

  ctx.save();
  drawBossShockwave(ctx, boss);
  drawBossPerimeterSweep(ctx, boss, sim.arenaW);
  drawBossBlinkAndGravity(ctx, boss, r, time);
  drawBossLaserSpokes(ctx, boss, r, introProgress, time, sim.arenaW, sim.arenaH);
  drawBossSatellites(ctx, boss, time);

  ctx.translate(boss.x, boss.y);

  ctx.beginPath();
  ctx.arc(0, 0, r * 2.15 * pulse, 0, Math.PI * 2);
  ctx.fillStyle = boss.accentHex;
  ctx.globalAlpha = boss.beamActive ? 0.16 : 0.09;
  ctx.fill();
  ctx.globalAlpha = 1;

  const remainRatio = Math.max(0, Math.min(1, boss.timeLeft / boss.maxTime));
  ctx.beginPath();
  ctx.arc(0, 0, r + 18, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * remainRatio);
  ctx.strokeStyle = boss.beamActive ? boss.accentHex : boss.secondaryHex;
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  ctx.stroke();

  drawOverlordCoreVisual(ctx, boss.overlordId, r, time, {
    spokeCount: boss.spokeCount,
    spokeAngle: boss.spokeAngle,
    beamActive: boss.beamActive,
    accentHex: boss.accentHex,
    secondaryHex: boss.secondaryHex,
    phaseSubIndex: boss.phaseSubIndex,
  });

  ctx.restore();
}

export const drawBossElement = drawOverlordCore;

/**
 * Generates or retrieves a cached crisp 192x192 offscreen sprite for any Overlord boss (1..20).
 */
export function getBossElementSprite(overlordId: number): HTMLCanvasElement | null {
  const def = getOverlordById(overlordId);
  const existing = bossCanvasCache.get(def.id);
  if (existing) return existing;
  const surface = createElementCanvas(BOSS_ELEMENT_SIZE, BOSS_ELEMENT_SIZE);
  if (!surface) return null;

  const { canvas: off, ctx } = surface;
  ctx.save();
  ctx.translate(BOSS_ELEMENT_SIZE / 2, BOSS_ELEMENT_SIZE / 2);
  drawOverlordCoreVisual(ctx, def.id, BOSS_ELEMENT_SIZE * 0.27, 0.5, {
    beamActive: false,
  });
  ctx.restore();
  bossCanvasCache.set(def.id, off);
  return off;
}
