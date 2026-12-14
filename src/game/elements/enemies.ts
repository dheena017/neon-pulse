import { Entity } from '../engine/types';
import { ENEMY_CATALOG, NamedEnemyKind } from '../pantheon';
import { createElementCanvas, drawStarPolygon } from './utils';

export type EnemyElementId = NamedEnemyKind | 'splitter_shard';

export const CATALOG_ENEMY_ELEMENT_IDS: readonly NamedEnemyKind[] = ENEMY_CATALOG.map((e) => e.kind);

export const ENEMY_ELEMENT_IDS: readonly EnemyElementId[] = [
  ...CATALOG_ENEMY_ELEMENT_IDS,
  'splitter_shard',
] as const;

export const ENEMY_ELEMENT_SIZE = 128;

export interface EnemySilhouetteOpts {
  isTracking?: boolean;
  isCharging?: boolean;
  chargeRatio?: number;
  isTelegraph?: boolean;
  telegraphRatio?: number;
  showAuraField?: boolean;
}

const enemyCanvasCache = new Map<EnemyElementId, HTMLCanvasElement>();

function drawDrifter(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  angle: number,
  time: number
): void {
  ctx.save();
  ctx.translate(x, y);

  ctx.beginPath();
  ctx.arc(0, 0, r * 1.38, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(244, 63, 94, 0.14)';
  ctx.fill();

  ctx.rotate(angle);
  drawStarPolygon(ctx, 4, r * 1.24, r * 0.62);
  ctx.fillStyle = '#f43f5e';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#fda4af';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2);
  ctx.fillStyle = '#18181b';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(0, 0, r * 0.15 * (0.85 + Math.sin(time * 10) * 0.15), 0, Math.PI * 2);
  ctx.fillStyle = '#ffe4e6';
  ctx.fill();
  ctx.restore();
}

function drawSeeker(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  angle: number,
  time: number,
  isTracking: boolean
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  if (isTracking) {
    const ringScale = 1.26 + Math.sin(time * 14) * 0.12;
    ctx.beginPath();
    ctx.arc(0, 0, r * ringScale, -0.75, 0.75);
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.62)';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    const flameLen = r * (0.9 + Math.sin(time * 36) * 0.28);
    ctx.beginPath();
    ctx.moveTo(-r * 0.55, -r * 0.28);
    ctx.lineTo(-r * 0.55 - flameLen, 0);
    ctx.lineTo(-r * 0.55, r * 0.28);
    ctx.closePath();
    ctx.fillStyle = 'rgba(251, 191, 36, 0.78)';
    ctx.fill();
  }

  ctx.beginPath();
  ctx.moveTo(r * 1.35, 0);
  ctx.lineTo(-r * 0.95, -r * 0.85);
  ctx.lineTo(-r * 0.45, 0);
  ctx.lineTo(-r * 0.95, r * 0.85);
  ctx.closePath();
  ctx.fillStyle = isTracking ? '#f59e0b' : '#fb7185';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = isTracking ? '#fed7aa' : '#ffe4e6';
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(r * 0.65, 0);
  ctx.lineTo(-r * 0.25, 0);
  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.restore();
}

function drawLancerBody(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  angle: number,
  time: number,
  isTelegraph: boolean
): void {
  const stretch = isTelegraph ? 1.0 + Math.sin(time * 28) * 0.08 : 1.55;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  if (!isTelegraph) {
    ctx.beginPath();
    ctx.moveTo(-r * 0.6, -r * 0.5);
    ctx.lineTo(-r * 2.8, 0);
    ctx.lineTo(-r * 0.6, r * 0.5);
    ctx.closePath();
    ctx.fillStyle = 'rgba(192, 132, 252, 0.35)';
    ctx.fill();
  }

  ctx.beginPath();
  ctx.moveTo(r * 1.5 * stretch, 0);
  ctx.lineTo(0, -r * 0.72);
  ctx.lineTo(-r * 1.15 * stretch, 0);
  ctx.lineTo(0, r * 0.72);
  ctx.closePath();
  ctx.fillStyle = '#c084fc';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#fbcfe8';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
  ctx.fillStyle = '#fff1f2';
  ctx.fill();
  ctx.restore();
}

function drawSplitter(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  angle: number,
  time: number,
  isCharging: boolean,
  chargeRatio: number
): void {
  ctx.save();
  ctx.translate(x, y);

  if (isCharging) {
    ctx.beginPath();
    ctx.arc(0, 0, r * (1.35 + (1 - chargeRatio) * 0.8), 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(52, 211, 153, ${0.35 + chargeRatio * 0.6})`;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    for (const da of [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75]) {
      ctx.beginPath();
      ctx.moveTo(Math.cos(da) * (r * 1.15), Math.sin(da) * (r * 1.15));
      ctx.lineTo(
        Math.cos(da) * (r * (1.7 + chargeRatio * 0.85)),
        Math.sin(da) * (r * (1.7 + chargeRatio * 0.85))
      );
      ctx.strokeStyle = `rgba(251, 113, 133, ${0.3 + chargeRatio * 0.6})`;
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }
  }

  ctx.rotate(angle);
  const pulse = isCharging ? 1 + Math.sin(time * 26) * 0.1 : 1;
  ctx.scale(pulse, pulse);

  drawStarPolygon(ctx, 4, r * 1.28, r * 0.78);
  ctx.fillStyle = isCharging ? '#fb7185' : '#10b981';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#a7f3d0';
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(0, -r * 0.45);
  ctx.lineTo(r * 0.45, 0);
  ctx.lineTo(0, r * 0.45);
  ctx.lineTo(-r * 0.45, 0);
  ctx.closePath();
  ctx.fillStyle = isCharging ? '#fff1f2' : '#fb7185';
  ctx.fill();
  ctx.restore();
}

function drawSplitterShard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  angle: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(r * 1.45, 0);
  ctx.lineTo(0, -r * 0.72);
  ctx.lineTo(-r * 1.1, 0);
  ctx.lineTo(0, r * 0.72);
  ctx.closePath();
  ctx.fillStyle = '#fb7185';
  ctx.fill();
  ctx.strokeStyle = '#6ee7b7';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();
}

function drawVortex(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  angle: number,
  time: number,
  showAuraField: boolean
): void {
  ctx.save();
  ctx.translate(x, y);

  if (showAuraField) {
    const wave = (time * 0.85) % 1;
    ctx.beginPath();
    ctx.arc(0, 0, r * (2.6 + (1 - wave) * 5.2), 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(232, 121, 249, ${wave * 0.28})`;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, 175, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(232, 121, 249, 0.16)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([6, 8]);
    ctx.lineDashOffset = time * 24;
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.rotate(angle);
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.15, 0, Math.PI * 1.35);
  ctx.strokeStyle = '#e879f9';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, r * 1.15, Math.PI, Math.PI * 2.35);
  ctx.strokeStyle = '#f5d0fe';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  ctx.fillStyle = '#fae8ff';
  for (let m = 0; m < 3; m++) {
    const ma = time * 4 + (m * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.arc(Math.cos(ma) * r * 1.4, Math.sin(ma) * r * 1.4, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.beginPath();
  ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
  ctx.fillStyle = '#3b0764';
  ctx.fill();
  ctx.strokeStyle = '#f0abfc';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, r * 0.24, 0, Math.PI * 2);
  ctx.fillStyle = '#fae8ff';
  ctx.fill();
  ctx.restore();
}

function drawStalkerBody(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  angle: number,
  time: number,
  isTelegraph: boolean
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  const shimmer = isTelegraph ? 0.6 + Math.sin(time * 24) * 0.35 : 1;
  ctx.globalAlpha = shimmer;

  ctx.save();
  ctx.translate(-r * 0.55, 0);
  ctx.globalAlpha = shimmer * 0.32;
  ctx.beginPath();
  ctx.moveTo(r * 1.2, 0);
  ctx.lineTo(-r * 0.25, -r * 0.9);
  ctx.lineTo(-r * 0.4, 0);
  ctx.lineTo(-r * 0.25, r * 0.9);
  ctx.closePath();
  ctx.strokeStyle = '#a855f7';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();

  ctx.beginPath();
  ctx.moveTo(r * 1.4, 0);
  ctx.lineTo(-r * 0.25, -r * 1.05);
  ctx.lineTo(-r * 0.95, -r * 0.35);
  ctx.lineTo(-r * 0.45, 0);
  ctx.lineTo(-r * 0.95, r * 0.35);
  ctx.lineTo(-r * 0.25, r * 1.05);
  ctx.closePath();
  ctx.fillStyle = '#22d3ee';
  ctx.fill();
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = '#a855f7';
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(r * 0.72, 0);
  ctx.lineTo(-r * 0.12, -r * 0.34);
  ctx.lineTo(-r * 0.12, r * 0.34);
  ctx.closePath();
  ctx.fillStyle = '#f5f3ff';
  ctx.fill();

  ctx.restore();
}

/**
 * Draws any of the 6 named arena enemy classes (or splitter_shard) centered at (x, y).
 */
export function drawEnemySilhouette(
  ctx: CanvasRenderingContext2D,
  kind: EnemyElementId,
  x: number,
  y: number,
  r: number,
  angle: number,
  time: number,
  opts?: EnemySilhouetteOpts
): void {
  if (kind === 'drifter') {
    drawDrifter(ctx, x, y, r, angle, time);
    return;
  }
  if (kind === 'seeker') {
    drawSeeker(ctx, x, y, r, angle, time, opts?.isTracking ?? true);
    return;
  }
  if (kind === 'lancer') {
    drawLancerBody(ctx, x, y, r, angle, time, opts?.isTelegraph ?? false);
    return;
  }
  if (kind === 'splitter') {
    const isCharging = opts?.isCharging ?? false;
    const chargeRatio = Math.max(0, Math.min(1, opts?.chargeRatio ?? 0.5));
    drawSplitter(ctx, x, y, r, angle, time, isCharging, chargeRatio);
    return;
  }
  if (kind === 'splitter_shard') {
    drawSplitterShard(ctx, x, y, r, angle);
    return;
  }
  if (kind === 'vortex') {
    drawVortex(ctx, x, y, r, angle, time, Boolean(opts?.showAuraField));
    return;
  }
  drawStalkerBody(ctx, x, y, r, angle, time, Boolean(opts?.isTelegraph));
}

export function drawLancer(ctx: CanvasRenderingContext2D, e: Entity, time: number): void {
  const isTelegraph = e.lancerState === 'telegraph';

  if (isTelegraph) {
    const progress = 1 - Math.max(0, Math.min(1, e.phaseTimer / 0.68));
    const isLocked = e.phaseTimer <= 0.36;
    const dirX = e.lancerDirX ?? Math.cos(e.angle);
    const dirY = e.lancerDirY ?? Math.sin(e.angle);

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(e.x, e.y);
    ctx.lineTo(e.x + dirX * 1500, e.y + dirY * 1500);
    ctx.strokeStyle = isLocked
      ? `rgba(251, 113, 133, ${0.62 + progress * 0.32})`
      : `rgba(192, 132, 252, ${0.26 + progress * 0.45})`;
    ctx.lineWidth = isLocked ? 2.6 + progress * 1.6 : 1.6 + progress * 1.4;
    ctx.setLineDash(isLocked ? [] : [12, 10]);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.beginPath();
    ctx.arc(e.x, e.y, e.r * (1.2 + (1 - progress) * 1.1), 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(251, 207, 232, ${0.38 + progress * 0.55})`;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  drawEnemySilhouette(ctx, 'lancer', e.x, e.y, e.r, e.angle, time, { isTelegraph });
}

export function drawStalker(ctx: CanvasRenderingContext2D, e: Entity, time: number): void {
  if (e.stalkerState === 'aim' && e.blinkTargetX !== undefined && e.blinkTargetY !== undefined) {
    const progress = 1 - Math.max(0, Math.min(1, e.phaseTimer / 0.78));
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(e.x, e.y);
    ctx.lineTo(e.blinkTargetX, e.blinkTargetY);
    ctx.strokeStyle = `rgba(34, 211, 238, ${0.25 + progress * 0.45})`;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([7, 7]);
    ctx.stroke();
    ctx.setLineDash([]);

    const retR = e.r * (1.55 - progress * 0.45);
    ctx.beginPath();
    ctx.arc(e.blinkTargetX, e.blinkTargetY, retR, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(168, 85, 247, ${0.45 + progress * 0.5})`;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(e.blinkTargetX, e.blinkTargetY, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#22d3ee';
    ctx.fill();
    ctx.restore();
  } else if (e.stalkerState === 'telegraph') {
    const progress = 1 - Math.max(0, Math.min(1, e.phaseTimer / 0.34));
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(e.x, e.y);
    ctx.lineTo(e.x + Math.cos(e.angle) * 210, e.y + Math.sin(e.angle) * 210);
    ctx.strokeStyle = `rgba(34, 211, 238, ${0.4 + progress * 0.5})`;
    ctx.lineWidth = 2.2;
    ctx.setLineDash([8, 6]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  drawEnemySilhouette(ctx, 'stalker', e.x, e.y, e.r, e.angle, time, {
    isTelegraph: e.stalkerState === 'aim' || e.stalkerState === 'telegraph',
  });
}

/**
 * Renders any live enemy hazard entity (including its telegraph/charge state) into the arena.
 */
export function drawEnemyEntity(ctx: CanvasRenderingContext2D, e: Entity, time: number): void {
  if (e.kind === 'lancer') {
    drawLancer(ctx, e, time);
    return;
  }
  if (e.kind === 'stalker') {
    drawStalker(ctx, e, time);
    return;
  }
  if (e.kind === 'drifter') {
    drawEnemySilhouette(ctx, 'drifter', e.x, e.y, e.r, e.angle, time);
    return;
  }
  if (e.kind === 'seeker') {
    drawEnemySilhouette(ctx, 'seeker', e.x, e.y, e.r, e.angle, time, {
      isTracking: e.phaseTimer > 0,
    });
    return;
  }
  if (e.kind === 'splitter') {
    drawEnemySilhouette(ctx, 'splitter', e.x, e.y, e.r, e.angle, time, {
      isCharging: e.splitterState === 'charge',
      chargeRatio: e.splitterState === 'charge' ? 1 - Math.max(0, e.phaseTimer / 0.9) : 0,
    });
    return;
  }
  if (e.kind === 'splitter_shard') {
    drawEnemySilhouette(ctx, 'splitter_shard', e.x, e.y, e.r, e.angle, time);
    return;
  }
  if (e.kind === 'vortex') {
    drawEnemySilhouette(ctx, 'vortex', e.x, e.y, e.r, e.angle, time, {
      showAuraField: true,
    });
  }
}

export const drawEnemyElement = drawEnemyEntity;

/**
 * Generates or retrieves a cached crisp 128x128 offscreen thumbnail canvas for an enemy class.
 */
export function getEnemyElementSprite(kind: EnemyElementId): HTMLCanvasElement | null {
  const existing = enemyCanvasCache.get(kind);
  if (existing) return existing;
  const surface = createElementCanvas(ENEMY_ELEMENT_SIZE, ENEMY_ELEMENT_SIZE);
  if (!surface) return null;

  const { canvas: off, ctx } = surface;
  const angle =
    kind === 'drifter' || kind === 'splitter' || kind === 'vortex' ? 0.45 : -Math.PI * 0.25;
  drawEnemySilhouette(
    ctx,
    kind,
    ENEMY_ELEMENT_SIZE / 2,
    ENEMY_ELEMENT_SIZE / 2,
    ENEMY_ELEMENT_SIZE * 0.24,
    angle,
    0.4,
    {
      isTracking: kind === 'seeker',
      isCharging: false,
      isTelegraph: kind === 'lancer',
    }
  );
  enemyCanvasCache.set(kind, off);
  return off;
}
