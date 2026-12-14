import { SHIP_SKINS, ShipSkinId, ShipSkinPreset, getShipSkin } from '../customization';
import {
  createElementCanvas,
  drawRegularPolygon,
  drawStarPolygon,
  hexToRgba,
} from './utils';

export const SHIP_ELEMENT_SIZE = 160;

export const SHIP_ELEMENT_IDS: readonly ShipSkinId[] = SHIP_SKINS.map((s) => s.id);

const shipCanvasCache = new Map<ShipSkinId, HTMLCanvasElement>();

export interface ProceduralShipDrawOptions {
  isDashing?: boolean;
  isDying?: boolean;
}

/**
 * Draws one of the 5 bespoke Starfighter Hulls centered at (0, 0) pointing UP (-Y),
 * scaled cleanly to `radius` with zero external raster assets.
 */
export function drawProceduralShipHull(
  ctx: CanvasRenderingContext2D,
  skinInput: ShipSkinId | ShipSkinPreset,
  radius: number,
  options?: ProceduralShipDrawOptions
): void {
  const skin = typeof skinInput === 'string' ? getShipSkin(skinInput) : skinInput;
  const isDashing = options?.isDashing ?? false;
  const isDying = options?.isDying ?? false;

  const bodyFill = isDying ? '#ffffff' : isDashing ? skin.dashFill : skin.bodyFill;
  const stroke = isDying ? '#ffffff' : skin.stroke;
  const accent = isDying ? '#ffffff' : skin.accent;
  const coreFill = skin.coreFill;
  const r = radius;

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Soft neon aura beneath chassis
  const glow = ctx.createRadialGradient(0, 0, r * 0.15, 0, 0, r * 1.38);
  glow.addColorStop(0, hexToRgba(accent, isDashing ? 0.55 : 0.34));
  glow.addColorStop(0.55, hexToRgba(skin.bodyFill, isDashing ? 0.24 : 0.12));
  glow.addColorStop(1, hexToRgba(skin.bodyFill, 0));
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.38, 0, Math.PI * 2);
  ctx.fill();

  const fillMetallic = (
    topY: number,
    bottomY: number,
    darkStop = '#0b1224',
    brightStop = skin.dashFill
  ) => {
    const grad = ctx.createLinearGradient(0, topY, 0, bottomY);
    grad.addColorStop(0, brightStop);
    grad.addColorStop(0.52, bodyFill);
    grad.addColorStop(1, darkStop);
    return grad;
  };

  if (skin.id === 'pulse') {
    // Pulse Core: Balanced orbiter with twin stabilizer wings & central reactor ring
    // Rear thruster cones
    ctx.fillStyle = skin.dashFill;
    ctx.beginPath();
    ctx.moveTo(-r * 0.36, r * 0.62);
    ctx.lineTo(-r * 0.22, r * 1.02);
    ctx.lineTo(-r * 0.08, r * 0.66);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(r * 0.36, r * 0.62);
    ctx.lineTo(r * 0.22, r * 1.02);
    ctx.lineTo(r * 0.08, r * 0.66);
    ctx.closePath();
    ctx.fill();

    // Swept delta wings
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.12);
    ctx.lineTo(r * 0.36, -r * 0.36);
    ctx.lineTo(r * 1.04, r * 0.38);
    ctx.lineTo(r * 0.84, r * 0.72);
    ctx.lineTo(r * 0.34, r * 0.52);
    ctx.lineTo(r * 0.18, r * 0.78);
    ctx.lineTo(0, r * 0.62);
    ctx.lineTo(-r * 0.18, r * 0.78);
    ctx.lineTo(-r * 0.34, r * 0.52);
    ctx.lineTo(-r * 0.84, r * 0.72);
    ctx.lineTo(-r * 1.04, r * 0.38);
    ctx.lineTo(-r * 0.36, -r * 0.36);
    ctx.closePath();
    ctx.fillStyle = fillMetallic(-r * 1.12, r * 0.78, '#240b36', skin.dashFill);
    ctx.fill();
    ctx.lineWidth = Math.max(1.5, r * 0.09);
    ctx.strokeStyle = stroke;
    ctx.stroke();

    // Inner wing ribbing
    ctx.beginPath();
    ctx.moveTo(-r * 0.82, r * 0.36);
    ctx.lineTo(-r * 0.32, -r * 0.1);
    ctx.moveTo(r * 0.82, r * 0.36);
    ctx.lineTo(r * 0.32, -r * 0.1);
    ctx.strokeStyle = hexToRgba(coreFill, 0.45);
    ctx.lineWidth = Math.max(1, r * 0.055);
    ctx.stroke();

    // Forward canopy
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.82);
    ctx.lineTo(r * 0.24, -r * 0.18);
    ctx.lineTo(0, r * 0.18);
    ctx.lineTo(-r * 0.24, -r * 0.18);
    ctx.closePath();
    ctx.fillStyle = '#120826';
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = Math.max(1, r * 0.06);
    ctx.stroke();

    // Glowing Pulse Core Emblem
    ctx.beginPath();
    ctx.arc(0, r * 0.14, r * 0.24, 0, Math.PI * 2);
    ctx.fillStyle = coreFill;
    ctx.fill();
    ctx.strokeStyle = skin.dashFill;
    ctx.lineWidth = Math.max(1.2, r * 0.07);
    ctx.stroke();
  } else if (skin.id === 'viper') {
    // Viper Dart: Razor-sharp forward-swept needle interceptor
    // Twin side strakes
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.2);
    ctx.lineTo(r * 0.24, -r * 0.28);
    ctx.lineTo(r * 1.08, r * 0.18);
    ctx.lineTo(r * 0.72, r * 0.84);
    ctx.lineTo(r * 0.34, r * 0.48);
    ctx.lineTo(r * 0.16, r * 0.92);
    ctx.lineTo(0, r * 0.62);
    ctx.lineTo(-r * 0.16, r * 0.92);
    ctx.lineTo(-r * 0.34, r * 0.48);
    ctx.lineTo(-r * 0.72, r * 0.84);
    ctx.lineTo(-r * 1.08, r * 0.18);
    ctx.lineTo(-r * 0.24, -r * 0.28);
    ctx.closePath();
    ctx.fillStyle = fillMetallic(-r * 1.2, r * 0.92, '#042f2e', '#67e8f9');
    ctx.fill();
    ctx.lineWidth = Math.max(1.5, r * 0.085);
    ctx.strokeStyle = stroke;
    ctx.stroke();

    // Forward-pointing wingtip fangs
    ctx.beginPath();
    ctx.moveTo(-r * 0.74, r * 0.36);
    ctx.lineTo(-r * 0.96, -r * 0.14);
    ctx.lineTo(-r * 0.52, r * 0.2);
    ctx.closePath();
    ctx.fillStyle = skin.dashFill;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(r * 0.74, r * 0.36);
    ctx.lineTo(r * 0.96, -r * 0.14);
    ctx.lineTo(r * 0.52, r * 0.2);
    ctx.closePath();
    ctx.fill();

    // Sleek dagger canopy
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.92);
    ctx.lineTo(r * 0.18, -r * 0.08);
    ctx.lineTo(0, r * 0.34);
    ctx.lineTo(-r * 0.18, -r * 0.08);
    ctx.closePath();
    ctx.fillStyle = '#06202a';
    ctx.fill();
    ctx.strokeStyle = coreFill;
    ctx.lineWidth = Math.max(1, r * 0.055);
    ctx.stroke();

    // Ion core line
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.62);
    ctx.lineTo(0, r * 0.5);
    ctx.strokeStyle = coreFill;
    ctx.lineWidth = Math.max(1.4, r * 0.075);
    ctx.stroke();
  } else if (skin.id === 'aegis') {
    // Aegis Hex: Heavy armored hexagonal vanguard hull
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.08);
    ctx.lineTo(r * 0.54, -r * 0.58);
    ctx.lineTo(r * 1.04, -r * 0.04);
    ctx.lineTo(r * 0.9, r * 0.62);
    ctx.lineTo(r * 0.42, r * 0.88);
    ctx.lineTo(0, r * 0.72);
    ctx.lineTo(-r * 0.42, r * 0.88);
    ctx.lineTo(-r * 0.9, r * 0.62);
    ctx.lineTo(-r * 1.04, -r * 0.04);
    ctx.lineTo(-r * 0.54, -r * 0.58);
    ctx.closePath();
    ctx.fillStyle = fillMetallic(-r * 1.08, r * 0.88, '#1e1b4b', '#818cf8');
    ctx.fill();
    ctx.lineWidth = Math.max(1.8, r * 0.1);
    ctx.strokeStyle = stroke;
    ctx.stroke();

    // Inner hexagonal armor plate
    drawRegularPolygon(ctx, 6, r * 0.56, -Math.PI / 2);
    ctx.fillStyle = '#141738';
    ctx.fill();
    ctx.lineWidth = Math.max(1.3, r * 0.07);
    ctx.strokeStyle = skin.dashFill;
    ctx.stroke();

    // Shoulder shield emitters
    ctx.fillStyle = coreFill;
    ctx.beginPath();
    ctx.arc(-r * 0.68, r * 0.08, r * 0.12, 0, Math.PI * 2);
    ctx.arc(r * 0.68, r * 0.08, r * 0.12, 0, Math.PI * 2);
    ctx.fill();

    // Core reactor diamond
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.34);
    ctx.lineTo(r * 0.24, 0);
    ctx.lineTo(0, r * 0.34);
    ctx.lineTo(-r * 0.24, 0);
    ctx.closePath();
    ctx.fillStyle = coreFill;
    ctx.fill();
  } else if (skin.id === 'solar') {
    // Neon Gold: Twin-blade solar striker with split forward prongs
    // Left blade
    ctx.beginPath();
    ctx.moveTo(-r * 0.26, -r * 1.14);
    ctx.lineTo(-r * 0.1, -r * 0.36);
    ctx.lineTo(-r * 0.44, -r * 0.28);
    ctx.lineTo(-r * 1.08, r * 0.26);
    ctx.lineTo(-r * 0.88, r * 0.78);
    ctx.lineTo(-r * 0.32, r * 0.58);
    ctx.lineTo(-r * 0.14, r * 0.86);
    ctx.lineTo(0, r * 0.54);
    ctx.lineTo(r * 0.14, r * 0.86);
    ctx.lineTo(r * 0.32, r * 0.58);
    ctx.lineTo(r * 0.88, r * 0.78);
    ctx.lineTo(r * 1.08, r * 0.26);
    ctx.lineTo(r * 0.44, -r * 0.28);
    ctx.lineTo(r * 0.1, -r * 0.36);
    ctx.lineTo(r * 0.26, -r * 1.14);
    ctx.lineTo(r * 0.46, -r * 0.5);
    ctx.lineTo(0, -r * 0.64);
    ctx.lineTo(-r * 0.46, -r * 0.5);
    ctx.closePath();
    ctx.fillStyle = fillMetallic(-r * 1.14, r * 0.86, '#451a03', '#fde047');
    ctx.fill();
    ctx.lineWidth = Math.max(1.5, r * 0.085);
    ctx.strokeStyle = stroke;
    ctx.stroke();

    // Solar ring core bridge
    ctx.beginPath();
    ctx.arc(0, r * 0.02, r * 0.34, 0, Math.PI * 2);
    ctx.fillStyle = '#2b1203';
    ctx.fill();
    ctx.strokeStyle = skin.dashFill;
    ctx.lineWidth = Math.max(1.4, r * 0.08);
    ctx.stroke();

    // Radiant star core
    drawStarPolygon(ctx, 4, r * 0.26, r * 0.11, 0, 0, r * 0.02);
    ctx.fillStyle = coreFill;
    ctx.fill();
  } else {
    // Plasma Violet ('phantom'): Stealth symmetric diamond prism fighter
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.18);
    ctx.lineTo(r * 0.48, -r * 0.34);
    ctx.lineTo(r * 1.06, 0);
    ctx.lineTo(r * 0.66, r * 0.66);
    ctx.lineTo(r * 0.22, r * 0.48);
    ctx.lineTo(0, r * 0.96);
    ctx.lineTo(-r * 0.22, r * 0.48);
    ctx.lineTo(-r * 0.66, r * 0.66);
    ctx.lineTo(-r * 1.06, 0);
    ctx.lineTo(-r * 0.48, -r * 0.34);
    ctx.closePath();
    ctx.fillStyle = fillMetallic(-r * 1.18, r * 0.96, '#2e1065', '#c084fc');
    ctx.fill();
    ctx.lineWidth = Math.max(1.5, r * 0.085);
    ctx.strokeStyle = stroke;
    ctx.stroke();

    // Wing prism facets
    ctx.beginPath();
    ctx.moveTo(-r * 0.92, 0);
    ctx.lineTo(-r * 0.26, -r * 0.24);
    ctx.lineTo(-r * 0.26, r * 0.24);
    ctx.closePath();
    ctx.fillStyle = hexToRgba(skin.dashFill, 0.35);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(r * 0.92, 0);
    ctx.lineTo(r * 0.26, -r * 0.24);
    ctx.lineTo(r * 0.26, r * 0.24);
    ctx.closePath();
    ctx.fill();

    // Central prism crystal
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.66);
    ctx.lineTo(r * 0.3, 0);
    ctx.lineTo(0, r * 0.48);
    ctx.lineTo(-r * 0.3, 0);
    ctx.closePath();
    ctx.fillStyle = '#1e0b3e';
    ctx.fill();
    ctx.strokeStyle = coreFill;
    ctx.lineWidth = Math.max(1.2, r * 0.065);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, -r * 0.36);
    ctx.lineTo(r * 0.14, 0);
    ctx.lineTo(0, r * 0.24);
    ctx.lineTo(-r * 0.14, 0);
    ctx.closePath();
    ctx.fillStyle = coreFill;
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Generates or retrieves a cached crisp 160x160 procedural starfighter canvas surface
 * for fast 60Hz game-loop blitting and UI preview thumbnails.
 */
export function getShipElementSprite(skinId: ShipSkinId): HTMLCanvasElement | null {
  const existing = shipCanvasCache.get(skinId);
  if (existing) return existing;
  const surface = createElementCanvas(SHIP_ELEMENT_SIZE, SHIP_ELEMENT_SIZE);
  if (!surface) return null;

  const { canvas: off, ctx } = surface;
  ctx.save();
  ctx.translate(SHIP_ELEMENT_SIZE / 2, SHIP_ELEMENT_SIZE / 2);
  drawProceduralShipHull(ctx, skinId, SHIP_ELEMENT_SIZE * 0.34);
  ctx.restore();

  shipCanvasCache.set(skinId, off);
  return off;
}
