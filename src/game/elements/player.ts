import {
  PlayerCustomization,
  ShipSkinPreset,
  TrailColorId,
  TrailColorPreset,
  getShipSkin,
  getTrailColor,
} from '../customization';
import { TRAIL_LENGTH, isHazard } from '../engine/constants';
import { SimulationState } from '../engine/types';
import {
  SHIP_ELEMENT_SIZE,
  drawProceduralShipHull,
  getShipElementSprite,
} from './ships';
import {
  TRAIL_MIP_HEIGHT,
  TRAIL_MIP_WIDTH,
  getTrailElementSprite,
} from './trails';
import { createElementCanvas, drawRegularPolygon } from './utils';

export interface PointerReticleState {
  active: boolean;
  x: number;
  y: number;
}

const haloCacheMap = new Map<TrailColorId, HTMLCanvasElement>();

function getSpriteSize(sprite: HTMLCanvasElement): { width: number; height: number } {
  if (typeof HTMLCanvasElement !== 'undefined' && sprite instanceof HTMLCanvasElement) {
    return { width: sprite.width, height: sprite.height };
  }
  return { width: SHIP_ELEMENT_SIZE, height: SHIP_ELEMENT_SIZE };
}

export function getHaloCache(trail: TrailColorPreset): HTMLCanvasElement | null {
  const existing = haloCacheMap.get(trail.id);
  if (existing) return existing;
  const size = 320;
  const surface = createElementCanvas(size, size);
  if (!surface) return null;

  const { canvas: off, ctx: c } = surface;
  const [r, g, b] = trail.rgb;
  const half = size / 2;
  const grad = c.createRadialGradient(half, half, 12, half, half, half);
  grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.16)`);
  grad.addColorStop(0.55, `rgba(${r}, ${g}, ${b}, 0.045)`);
  grad.addColorStop(1, 'rgba(9, 9, 11, 0)');
  c.fillStyle = grad;
  c.fillRect(0, 0, size, size);

  haloCacheMap.set(trail.id, off);
  return off;
}

function drawPlayerThruster(
  ctx: CanvasRenderingContext2D,
  r: number,
  tr: number,
  tg: number,
  tb: number,
  isDashing: boolean,
  speedRatio: number,
  time: number
): void {
  const flicker = 0.86 + Math.sin(time * (isDashing ? 48 : 30)) * 0.14;
  const jetLen = r * ((isDashing ? 1.85 : 0.72 + speedRatio * 0.65) * flicker);
  const jetHalfW = r * (isDashing ? 0.44 : 0.28);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.beginPath();
  ctx.moveTo(-r * 0.68, -jetHalfW);
  ctx.lineTo(-r * 0.68 - jetLen, 0);
  ctx.lineTo(-r * 0.68, jetHalfW);
  ctx.closePath();
  ctx.fillStyle = `rgba(${tr}, ${tg}, ${tb}, ${isDashing ? 0.85 : 0.58})`;
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(-r * 0.66, -jetHalfW * 0.5);
  ctx.lineTo(-r * 0.66 - jetLen * 0.64, 0);
  ctx.lineTo(-r * 0.66, jetHalfW * 0.5);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.fill();
  ctx.restore();
}

function drawPlayerDashBow(
  ctx: CanvasRenderingContext2D,
  r: number,
  trail: TrailColorPreset
): void {
  const [dr, dg, db] = trail.dashRgb;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.95, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(${dr}, ${dg}, ${db}, 0.22)`;
  ctx.fill();

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.beginPath();
  ctx.arc(r * 0.22, 0, r * 1.38, -Math.PI * 0.44, Math.PI * 0.44);
  ctx.strokeStyle = `rgba(${dr}, ${dg}, ${db}, 0.78)`;
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(r * 0.28, 0, r * 1.24, -Math.PI * 0.34, Math.PI * 0.34);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();
}

export function drawShipHull(
  ctx: CanvasRenderingContext2D,
  r: number,
  skin: ShipSkinPreset,
  trail: TrailColorPreset,
  options?: { isDashing?: boolean; isDying?: boolean; speedRatio?: number; time?: number }
): void {
  const isDashing = options?.isDashing ?? false;
  const isDying = options?.isDying ?? false;
  const speedRatio = options?.speedRatio ?? 0.6;
  const time = options?.time ?? 0;
  const [tr, tg, tb] = isDashing ? trail.dashRgb : trail.rgb;

  ctx.beginPath();
  ctx.arc(0, 0, r * 1.62, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(${tr}, ${tg}, ${tb}, ${isDashing ? 0.28 : 0.18})`;
  ctx.fill();

  if (!isDying) {
    drawPlayerThruster(ctx, r, tr, tg, tb, isDashing, speedRatio, time);
  }

  if (isDashing) {
    drawPlayerDashBow(ctx, r, trail);
  }

  const sprite = !isDashing && !isDying ? getShipElementSprite(skin.id) : null;
  if (sprite) {
    const { width: sw, height: sh } = getSpriteSize(sprite);
    const aspect = sw / Math.max(1, sh);
    const maxDim = r * 3.15;
    const drawW = aspect >= 1 ? maxDim : maxDim * aspect;
    const drawH = aspect >= 1 ? maxDim / aspect : maxDim;

    ctx.save();
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(sprite, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();
    return;
  }

  ctx.save();
  ctx.rotate(Math.PI / 2);
  drawProceduralShipHull(ctx, skin, r * 1.07, { isDashing, isDying });
  ctx.restore();
}

export function drawShipTrailSwoosh(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  shipRadius: number,
  trailId: TrailColorId,
  options?: {
    isDashing?: boolean;
    speedRatio?: number;
    time?: number;
  }
): boolean {
  const sprite = getTrailElementSprite(trailId);
  if (!sprite) return false;

  const isDashing = Boolean(options?.isDashing);
  const speedRatio = Math.max(0, Math.min(1.4, options?.speedRatio ?? 0.65));
  const time = options?.time ?? 0;

  const aspect = TRAIL_MIP_WIDTH / TRAIL_MIP_HEIGHT;
  const flutter = 1 + Math.sin(time * (isDashing ? 28 : 13)) * (isDashing ? 0.08 : 0.05);
  const lengthScale = isDashing ? 6.6 : 3.2 + speedRatio * 2.5;
  const drawW = shipRadius * lengthScale * flutter;
  const drawH = (drawW / aspect) * (isDashing ? 1.24 : 1.04);
  const anchorX = -shipRadius * 0.42;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalCompositeOperation = 'lighter';
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  ctx.globalAlpha = isDashing ? 0.96 : 0.64 + Math.min(0.3, speedRatio * 0.28);
  ctx.drawImage(sprite, anchorX - drawW, -drawH * 0.5, drawW, drawH);

  if (isDashing) {
    const echoW = drawW * 1.24;
    const echoH = drawH * 1.18;
    ctx.globalAlpha = 0.46;
    ctx.drawImage(sprite, anchorX - echoW - shipRadius * 0.35, -echoH * 0.5, echoW, echoH);
  }

  ctx.restore();
  return true;
}

function drawPlayerRibbonTrail(
  ctx: CanvasRenderingContext2D,
  sim: SimulationState,
  trail: TrailColorPreset,
  hasSwooshSprite: boolean
): void {
  const p = sim.player;
  const [tr, tg, tb] = p.dashTimer > 0 ? trail.dashRgb : trail.rgb;
  const ribbonBoost = hasSwooshSprite ? 0.56 : 1;
  let prevX = 0;
  let prevY = 0;
  let hasPrev = false;

  for (let i = 0; i < TRAIL_LENGTH; i++) {
    const idx = (p.trailHead + i) % TRAIL_LENGTH;
    const pt = p.trail[idx];
    if (pt.alpha <= 0.02) {
      hasPrev = false;
      continue;
    }
    const t = i / TRAIL_LENGTH;
    if (hasPrev) {
      ctx.beginPath();
      ctx.moveTo(prevX, prevY);
      ctx.lineTo(pt.x, pt.y);
      ctx.strokeStyle = `rgba(${tr}, ${tg}, ${tb}, ${pt.alpha * (p.dashTimer > 0 ? 0.62 : 0.44) * ribbonBoost})`;
      ctx.lineWidth = p.r * (0.2 + t * (hasSwooshSprite ? 0.48 : 0.68));
      ctx.lineCap = 'round';
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(prevX, prevY);
      ctx.lineTo(pt.x, pt.y);
      ctx.strokeStyle = `rgba(${trail.dashRgb[0]}, ${trail.dashRgb[1]}, ${trail.dashRgb[2]}, ${pt.alpha * (p.dashTimer > 0 ? 0.5 : 0.34) * ribbonBoost})`;
      ctx.lineWidth = p.r * (0.08 + t * (hasSwooshSprite ? 0.2 : 0.28));
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    prevX = pt.x;
    prevY = pt.y;
    hasPrev = true;
  }

  if (hasPrev) {
    ctx.beginPath();
    ctx.moveTo(prevX, prevY);
    ctx.lineTo(p.x, p.y);
    ctx.strokeStyle = `rgba(${tr}, ${tg}, ${tb}, ${(p.dashTimer > 0 ? 0.6 : 0.42) * ribbonBoost})`;
    ctx.lineWidth = p.r * (hasSwooshSprite ? 0.62 : 0.84);
    ctx.lineCap = 'round';
    ctx.stroke();
  }
}

function drawPlayerDashAfterimages(
  ctx: CanvasRenderingContext2D,
  sim: SimulationState,
  skin: ShipSkinPreset
): void {
  const p = sim.player;
  if (p.dashTimer <= 0 || sim.phase !== 'playing') return;

  const sprite = getShipElementSprite(skin.id);
  if (!sprite) return;

  const offsets = [Math.max(0, TRAIL_LENGTH - 3), Math.max(0, TRAIL_LENGTH - 6)];
  const { width: sw, height: sh } = getSpriteSize(sprite);
  const aspect = sw / Math.max(1, sh);
  const maxDim = p.r * 3.0;
  const drawW = aspect >= 1 ? maxDim : maxDim * aspect;
  const drawH = aspect >= 1 ? maxDim / aspect : maxDim;

  for (let g = 0; g < offsets.length; g++) {
    const idx = (p.trailHead + offsets[g]) % TRAIL_LENGTH;
    const pt = p.trail[idx];
    if (pt.alpha <= 0.08) continue;
    ctx.save();
    ctx.translate(pt.x, pt.y);
    ctx.rotate(p.facingAngle + Math.PI / 2);
    ctx.globalAlpha = g === 0 ? 0.34 : 0.18;
    ctx.drawImage(sprite, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();
  }
}

function drawPlayerStatusAuras(
  ctx: CanvasRenderingContext2D,
  sim: SimulationState,
  trail: TrailColorPreset,
  time: number
): void {
  if (sim.phase !== 'playing') return;
  const p = sim.player;

  // Dash cooldown ring
  const cooldownMax = Math.max(0.5, p.dashCooldownMax);
  const readyRatio = 1 - Math.max(0, Math.min(1, p.dashCooldown / cooldownMax));
  const ringR = p.r + 9;
  ctx.beginPath();
  ctx.arc(p.x, p.y, ringR, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(p.x, p.y, ringR, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * readyRatio);
  ctx.strokeStyle =
    readyRatio >= 0.999
      ? `rgba(${trail.dashRgb[0]}, ${trail.dashRgb[1]}, ${trail.dashRgb[2]}, ${0.72 + Math.sin(time * 8) * 0.16})`
      : `rgba(${trail.rgb[0]}, ${trail.rgb[1]}, ${trail.rgb[2]}, 0.58)`;
  ctx.lineWidth = readyRatio >= 0.999 ? 2.5 : 2;
  ctx.stroke();

  if (readyRatio >= 0.999) {
    const nodeAngle = time * 2.1;
    for (let n = 0; n < 2; n++) {
      const a = nodeAngle + n * Math.PI;
      ctx.beginPath();
      ctx.arc(p.x + Math.cos(a) * ringR, p.y + Math.sin(a) * ringR, 2.2, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    }
  }

  // Invulnerability ring
  if (p.invulnTimer > 0) {
    const shimmer = 0.55 + Math.sin(time * 22) * 0.25;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r + 15, 0, Math.PI * 2);
    ctx.strokeStyle =
      p.dashTimer > 0
        ? `rgba(${trail.dashRgb[0]}, ${trail.dashRgb[1]}, ${trail.dashRgb[2]}, ${shimmer})`
        : `rgba(167, 139, 250, ${shimmer})`;
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }

  // 2x score multiplier ring
  if (sim.activePowerUps.multiplierTimer > 0) {
    const blink =
      sim.activePowerUps.multiplierTimer < 1.5 ? 0.35 + Math.sin(time * 26) * 0.3 : 0.72;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(-time * 2.4);
    ctx.beginPath();
    ctx.arc(0, 0, p.r + 14, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(232, 121, 249, ${blink})`;
    ctx.lineWidth = 2.2;
    ctx.setLineDash([7, 7]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // Magnet ring
  if (sim.activePowerUps.magnetTimer > 0) {
    const pulse = 0.32 + Math.sin(time * 10) * 0.16;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(time * 1.8);
    ctx.beginPath();
    ctx.arc(0, 0, p.r + 24, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(251, 191, 36, ${pulse})`;
    ctx.lineWidth = 1.8;
    ctx.setLineDash([5, 9]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // Active Hex Shield or permanent Shield Charges
  if (sim.activePowerUps.shieldTimer > 0) {
    const expiring = sim.activePowerUps.shieldTimer < 1.5;
    const alpha = expiring ? 0.35 + Math.sin(time * 28) * 0.32 : 0.82;
    const hexR = p.r + 19;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(time * 1.4);
    drawRegularPolygon(ctx, 6, hexR);
    ctx.fillStyle = `rgba(16, 185, 129, ${alpha * 0.16})`;
    ctx.fill();
    ctx.strokeStyle = `rgba(110, 231, 183, ${alpha})`;
    ctx.lineWidth = 2.6;
    ctx.stroke();

    ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
    for (let i = 0; i < 6; i += 2) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * hexR, Math.sin(a) * hexR, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else if (sim.shieldCharges > 0) {
    const charges = sim.shieldCharges;
    const orbitR = p.r + 17;
    const arcSpan = charges === 1 ? Math.PI * 1.65 : (Math.PI * 2) / charges - 0.34;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(time * 1.1);
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.8)';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    for (let i = 0; i < charges; i++) {
      const start = (i / charges) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(0, 0, orbitR, start, start + arcSpan);
      ctx.stroke();

      const tipAngle = start + arcSpan;
      ctx.beginPath();
      ctx.arc(Math.cos(tipAngle) * orbitR, Math.sin(tipAngle) * orbitR, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = '#a7f3d0';
      ctx.fill();
    }
    ctx.restore();
  }

  // Danger proximity arc when unshielded
  if (sim.activePowerUps.shieldTimer <= 0 && sim.shieldCharges <= 0 && p.invulnTimer <= 0) {
    let closestDist = 150;
    let closestAngle = 0;
    let found = false;
    for (let i = 0; i < sim.entities.length; i++) {
      const e = sim.entities[i];
      if (!isHazard(e.kind)) continue;
      if (e.kind === 'lancer' && e.lancerState === 'telegraph') continue;
      if (e.kind === 'stalker' && (e.stalkerState === 'aim' || e.stalkerState === 'telegraph')) continue;
      const d = Math.hypot(e.x - p.x, e.y - p.y) - e.r;
      if (d < closestDist) {
        closestDist = d;
        closestAngle = Math.atan2(e.y - p.y, e.x - p.x);
        found = true;
      }
    }
    if (found) {
      const urgency = Math.max(0, Math.min(1, 1 - closestDist / 150));
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r + 14, closestAngle - 0.55, closestAngle + 0.55);
      ctx.strokeStyle = `rgba(244, 63, 94, ${0.35 + urgency * 0.6})`;
      ctx.lineWidth = 2.2 + urgency * 1.5;
      ctx.stroke();
    }
  }
}

/**
 * Renders the complete Player Starfighter element: ribbon trail, dash ghosts,
 * plasma trail swoosh, tactical status rings, and custom hull.
 */
export function drawPlayer(
  ctx: CanvasRenderingContext2D,
  sim: SimulationState,
  time: number,
  customization: PlayerCustomization
): void {
  const p = sim.player;
  if (sim.phase === 'dying' && sim.hitstopTimer <= 0) {
    return;
  }

  const skin = getShipSkin(customization.skinId);
  const trail = getTrailColor(customization.trailId);
  const speed = Math.hypot(p.vx, p.vy);
  const speedRatio = Math.min(1.25, speed / 520);
  const hasSwooshSprite = Boolean(getTrailElementSprite(trail.id));

  drawPlayerRibbonTrail(ctx, sim, trail, hasSwooshSprite);
  drawPlayerDashAfterimages(ctx, sim, skin);

  const trailAngle = speed > 45 ? Math.atan2(p.vy, p.vx) : p.facingAngle;
  drawShipTrailSwoosh(ctx, p.x, p.y, trailAngle, p.r, trail.id, {
    isDashing: p.dashTimer > 0,
    speedRatio,
    time,
  });

  drawPlayerStatusAuras(ctx, sim, trail, time);

  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.facingAngle);
  ctx.scale(p.scaleX, p.scaleY);

  drawShipHull(ctx, p.r, skin, trail, {
    isDashing: p.dashTimer > 0,
    isDying: sim.phase === 'dying',
    speedRatio,
    time,
  });

  ctx.restore();
}

export const drawPlayerElement = drawPlayer;
