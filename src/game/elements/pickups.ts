import { isPowerUp } from '../engine/constants';
import { Entity } from '../engine/types';
import { createElementCanvas, drawRegularPolygon } from './utils';

export type PickupSpriteId =
  | 'orb'
  | 'gold_orb'
  | 'powerup_shield'
  | 'powerup_slowmo'
  | 'powerup_multiplier'
  | 'powerup_magnet'
  | 'powerup_nova';

export type PowerUpElementId = Exclude<PickupSpriteId, 'orb' | 'gold_orb'>;

export const PICKUP_ELEMENT_IDS: readonly PickupSpriteId[] = [
  'orb',
  'gold_orb',
  'powerup_shield',
  'powerup_slowmo',
  'powerup_multiplier',
  'powerup_magnet',
  'powerup_nova',
] as const;

export const PICKUP_ELEMENT_SIZE = 128;

interface PowerUpVisualPalette {
  primary: string;
  bright: string;
  bgTop: string;
  bgBot: string;
  auraRgba: string;
  ringStroke: string;
}

const POWERUP_PALETTES: Record<PowerUpElementId, PowerUpVisualPalette> = {
  powerup_shield: {
    primary: '#38bdf8',
    bright: '#bae6fd',
    bgTop: '#0c2742',
    bgBot: '#071322',
    auraRgba: 'rgba(56, 189, 248, 0.24)',
    ringStroke: '#7dd3fc',
  },
  powerup_slowmo: {
    primary: '#a855f7',
    bright: '#e9d5ff',
    bgTop: '#2a1248',
    bgBot: '#120822',
    auraRgba: 'rgba(192, 132, 252, 0.24)',
    ringStroke: '#d8b4fe',
  },
  powerup_multiplier: {
    primary: '#f59e0b',
    bright: '#fef08a',
    bgTop: '#3d2207',
    bgBot: '#1a0e03',
    auraRgba: 'rgba(251, 191, 36, 0.24)',
    ringStroke: '#fde047',
  },
  powerup_magnet: {
    primary: '#06b6d4',
    bright: '#a5f3fc',
    bgTop: '#082c38',
    bgBot: '#04141c',
    auraRgba: 'rgba(34, 211, 238, 0.24)',
    ringStroke: '#67e8f9',
  },
  powerup_nova: {
    primary: '#ec4899',
    bright: '#fbcfe8',
    bgTop: '#3e0e2d',
    bgBot: '#1b0614',
    auraRgba: 'rgba(244, 114, 182, 0.26)',
    ringStroke: '#f9a8d4',
  },
};

const pickupCanvasCache = new Map<PickupSpriteId, HTMLCanvasElement>();

/**
 * Draws crisp, luminous procedural Canvas vector art for all 7 collectible orbs
 * and power-up modules inside a square `pixelSize x pixelSize` viewport.
 */
export function drawProceduralPickupIcon(
  ctx: CanvasRenderingContext2D,
  id: PickupSpriteId,
  pixelSize: number
): void {
  const c = pixelSize * 0.5;
  const r = pixelSize * 0.37;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (id === 'orb' || id === 'gold_orb') {
    const isGold = id === 'gold_orb';
    const outerColor = isGold ? '#f59e0b' : '#0284c7';
    const midColor = isGold ? '#facc15' : '#38bdf8';
    const rimColor = isGold ? '#fef08a' : '#bae6fd';

    const halo = ctx.createRadialGradient(c, c, r * 0.1, c, c, r * 1.32);
    halo.addColorStop(0, isGold ? 'rgba(250, 204, 21, 0.45)' : 'rgba(56, 189, 248, 0.42)');
    halo.addColorStop(1, 'rgba(9, 11, 20, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(c, c, r * 1.32, 0, Math.PI * 2);
    ctx.fill();

    const points: Array<[number, number]> = isGold
      ? [
          [c, c - r * 1.05],
          [c + r * 0.78, c - r * 0.38],
          [c + r * 0.78, c + r * 0.38],
          [c, c + r * 1.05],
          [c - r * 0.78, c + r * 0.38],
          [c - r * 0.78, c - r * 0.38],
        ]
      : [
          [c, c - r * 1.08],
          [c + r * 0.78, c],
          [c, c + r * 1.08],
          [c - r * 0.78, c],
        ];

    const shardGrad = ctx.createLinearGradient(c - r, c - r, c + r, c + r);
    shardGrad.addColorStop(0, rimColor);
    shardGrad.addColorStop(0.5, midColor);
    shardGrad.addColorStop(1, outerColor);

    ctx.beginPath();
    points.forEach(([px, py], idx) => {
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fillStyle = shardGrad;
    ctx.fill();
    ctx.strokeStyle = rimColor;
    ctx.lineWidth = Math.max(1.5, pixelSize * 0.045);
    ctx.stroke();

    ctx.beginPath();
    points.forEach(([px, py], idx) => {
      const ix = c + (px - c) * 0.48;
      const iy = c + (py - c) * 0.48;
      if (idx === 0) ctx.moveTo(ix, iy);
      else ctx.lineTo(ix, iy);
    });
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    ctx.restore();
    return;
  }

  const p = POWERUP_PALETTES[id];

  const glow = ctx.createRadialGradient(c, c, r * 0.3, c, c, r * 1.28);
  glow.addColorStop(0, `${p.primary}55`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(c, c, r * 1.28, 0, Math.PI * 2);
  ctx.fill();

  drawRegularPolygon(ctx, 8, r, Math.PI / 8, c, c);
  const badgeGrad = ctx.createLinearGradient(0, c - r, 0, c + r);
  badgeGrad.addColorStop(0, p.bgTop);
  badgeGrad.addColorStop(1, p.bgBot);
  ctx.fillStyle = badgeGrad;
  ctx.fill();
  ctx.strokeStyle = p.primary;
  ctx.lineWidth = Math.max(1.8, pixelSize * 0.06);
  ctx.stroke();

  drawRegularPolygon(ctx, 8, r * 0.8, Math.PI / 8, c, c);
  ctx.strokeStyle = `${p.bright}55`;
  ctx.lineWidth = Math.max(1, pixelSize * 0.024);
  ctx.stroke();

  ctx.strokeStyle = '#ffffff';
  ctx.fillStyle = '#ffffff';
  ctx.lineWidth = Math.max(1.8, pixelSize * 0.058);

  if (id === 'powerup_shield') {
    ctx.beginPath();
    ctx.moveTo(c, c - r * 0.48);
    ctx.lineTo(c + r * 0.4, c - r * 0.25);
    ctx.lineTo(c + r * 0.34, c + r * 0.2);
    ctx.lineTo(c, c + r * 0.5);
    ctx.lineTo(c - r * 0.34, c + r * 0.2);
    ctx.lineTo(c - r * 0.4, c - r * 0.25);
    ctx.closePath();
    ctx.fillStyle = `${p.primary}44`;
    ctx.fill();
    ctx.stroke();
  } else if (id === 'powerup_slowmo') {
    ctx.beginPath();
    ctx.arc(c, c + r * 0.04, r * 0.42, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(c - r * 0.14, c - r * 0.48);
    ctx.lineTo(c + r * 0.14, c - r * 0.48);
    ctx.moveTo(c, c + r * 0.04);
    ctx.lineTo(c, c - r * 0.22);
    ctx.moveTo(c, c + r * 0.04);
    ctx.lineTo(c + r * 0.22, c + r * 0.16);
    ctx.stroke();
  } else if (id === 'powerup_multiplier') {
    ctx.font = `800 ${Math.round(pixelSize * 0.34)}px Outfit, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = p.bright;
    ctx.fillText('2X', c, c + pixelSize * 0.02);
  } else if (id === 'powerup_magnet') {
    ctx.beginPath();
    ctx.arc(c, c - r * 0.02, r * 0.34, Math.PI, 0, false);
    ctx.moveTo(c - r * 0.34, c - r * 0.02);
    ctx.lineTo(c - r * 0.34, c + r * 0.36);
    ctx.moveTo(c + r * 0.34, c - r * 0.02);
    ctx.lineTo(c + r * 0.34, c + r * 0.36);
    ctx.stroke();
    ctx.fillStyle = p.bright;
    ctx.fillRect(c - r * 0.42, c + r * 0.22, r * 0.16, r * 0.14);
    ctx.fillRect(c + r * 0.26, c + r * 0.22, r * 0.16, r * 0.14);
  } else {
    ctx.beginPath();
    ctx.moveTo(c + r * 0.09, c - r * 0.48);
    ctx.lineTo(c - r * 0.3, c + r * 0.04);
    ctx.lineTo(c + r * 0.03, c + r * 0.04);
    ctx.lineTo(c - r * 0.09, c + r * 0.48);
    ctx.lineTo(c + r * 0.3, c - r * 0.04);
    ctx.lineTo(c - r * 0.03, c - r * 0.04);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Generates or retrieves a cached crisp 128x128 offscreen canvas for one of
 * the 7 procedural collectible / power-up icons.
 */
export function getPickupElementSprite(id: PickupSpriteId): HTMLCanvasElement | null {
  const existing = pickupCanvasCache.get(id);
  if (existing) return existing;
  const surface = createElementCanvas(PICKUP_ELEMENT_SIZE, PICKUP_ELEMENT_SIZE);
  if (!surface) return null;

  const { canvas: off, ctx } = surface;
  drawProceduralPickupIcon(ctx, id, PICKUP_ELEMENT_SIZE);
  pickupCanvasCache.set(id, off);
  return off;
}

export function drawOrb(ctx: CanvasRenderingContext2D, e: Entity, time: number): void {
  const isGold = e.kind === 'gold_orb';
  const spawnRatio = Math.min(1, Math.max(0.15, e.age / 0.24));
  const popScale = spawnRatio < 1 ? 0.4 + Math.sin(spawnRatio * Math.PI * 0.65) * 0.72 : 1;
  const pulse = (1 + Math.sin(time * 6 + e.id) * 0.08) * popScale;
  const r = e.r * pulse;

  ctx.save();
  ctx.translate(e.x, e.y);

  ctx.beginPath();
  ctx.arc(0, 0, r * 1.68, 0, Math.PI * 2);
  ctx.fillStyle = isGold ? 'rgba(251, 191, 36, 0.2)' : 'rgba(56, 189, 248, 0.16)';
  ctx.fill();

  ctx.save();
  ctx.rotate(time * (isGold ? 2.6 : 1.7) + e.id);
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.24, 0, Math.PI * 1.45);
  ctx.strokeStyle = isGold ? 'rgba(254, 240, 138, 0.62)' : 'rgba(125, 211, 252, 0.48)';
  ctx.lineWidth = 1.4;
  ctx.lineCap = 'round';
  ctx.stroke();

  if (isGold) {
    ctx.beginPath();
    ctx.arc(r * 1.24, 0, 2.2, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  }
  ctx.restore();

  const sprite = getPickupElementSprite(isGold ? 'gold_orb' : 'orb');
  if (sprite) {
    const aspect = sprite.width / Math.max(1, sprite.height);
    const maxDim = r * (isGold ? 2.85 : 3.05);
    const drawW = aspect >= 1 ? maxDim : maxDim * aspect;
    const drawH = aspect >= 1 ? maxDim / aspect : maxDim;
    const tilt = Math.sin(time * 3.8 + e.id) * (isGold ? 0.14 : 0.16);

    ctx.save();
    ctx.rotate(tilt);
    ctx.drawImage(sprite, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();
    ctx.restore();
    return;
  }

  ctx.save();
  ctx.rotate(e.angle);
  const sides = isGold ? 6 : 4;
  const outer = r * 1.24;
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2;
    const rad = i % 2 === 0 ? outer : outer * (isGold ? 0.92 : 0.78);
    const px = Math.cos(a) * rad;
    const py = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = isGold ? 'rgba(251, 191, 36, 0.92)' : 'rgba(56, 189, 248, 0.92)';
  ctx.fill();
  ctx.strokeStyle = isGold ? '#fef08a' : '#bae6fd';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  drawRegularPolygon(ctx, sides, outer * 0.45);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

export function drawPowerUp(ctx: CanvasRenderingContext2D, e: Entity, time: number): void {
  const palette = POWERUP_PALETTES[e.kind as PowerUpElementId] ?? POWERUP_PALETTES.powerup_nova;
  const spawnRatio = Math.min(1, Math.max(0.2, e.age / 0.26));
  const popScale = spawnRatio < 1 ? 0.4 + Math.sin(spawnRatio * Math.PI * 0.65) * 0.72 : 1;
  const pulse = (1 + Math.sin(time * 6.5 + e.id) * 0.07) * popScale;
  const r = e.r * pulse;

  ctx.save();
  ctx.translate(e.x, e.y);

  const beaconPhase = (time * 0.9 + e.id * 0.2) % 1;
  ctx.beginPath();
  ctx.arc(0, 0, r * (1.2 + beaconPhase * 1.1), 0, Math.PI * 2);
  ctx.strokeStyle = palette.ringStroke;
  ctx.globalAlpha = (1 - beaconPhase) * 0.42;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.globalAlpha = 1;

  ctx.save();
  ctx.rotate(time * 1.8 + e.id);
  const bracketR = r * 1.48;
  ctx.strokeStyle = palette.ringStroke;
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const start = (i / 4) * Math.PI * 2 - 0.22;
    ctx.beginPath();
    ctx.arc(0, 0, bracketR, start, start + 0.44);
    ctx.stroke();
  }
  ctx.restore();

  const sprite = getPickupElementSprite(e.kind as PickupSpriteId);
  if (sprite) {
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.72, 0, Math.PI * 2);
    ctx.fillStyle = palette.auraRgba;
    ctx.fill();

    const aspect = sprite.width / Math.max(1, sprite.height);
    const maxDim = r * 2.78;
    const drawW = aspect >= 1 ? maxDim : maxDim * aspect;
    const drawH = aspect >= 1 ? maxDim / aspect : maxDim;
    const bob = Math.sin(time * 4.5 + e.id) * 1.8;

    ctx.drawImage(sprite, -drawW / 2, -drawH / 2 + bob, drawW, drawH);
    ctx.restore();
    return;
  }

  ctx.beginPath();
  ctx.arc(0, 0, r * 1.25, 0, Math.PI * 2);
  ctx.fillStyle = palette.ringStroke;
  ctx.fill();
  ctx.restore();
}

/**
 * Renders any live collectible orb or power-up entity inside the arena.
 */
export function drawPickupEntity(ctx: CanvasRenderingContext2D, e: Entity, time: number): void {
  if (e.kind === 'orb' || e.kind === 'gold_orb') {
    drawOrb(ctx, e, time);
    return;
  }
  if (isPowerUp(e.kind)) {
    drawPowerUp(ctx, e, time);
  }
}

export const drawPickupElement = drawPickupEntity;
