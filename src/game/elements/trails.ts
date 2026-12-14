import { TRAIL_COLORS, TrailColorId, TrailColorPreset, getTrailColor } from '../customization';
import { createElementCanvas } from './utils';

/** Normalized 3:1 procedural energy swoosh surface dimensions */
export const TRAIL_MIP_WIDTH = 264;
export const TRAIL_MIP_HEIGHT = 88;

export const TRAIL_ELEMENT_IDS: readonly TrailColorId[] = TRAIL_COLORS.map((t) => t.id);

const trailCanvasCache = new Map<TrailColorId, HTMLCanvasElement>();

/**
 * Draws one of the 6 bespoke Neon Energy Comet Swooshes inside `(0, 0, width, height)`,
 * normalized so the bright thick exhaust head sits at the RIGHT edge (`+X`, behind ship)
 * and tapers organically into radiant plasma filaments toward the LEFT (`-X`).
 */
export function drawProceduralTrailSwoosh(
  ctx: CanvasRenderingContext2D,
  trailInput: TrailColorId | TrailColorPreset,
  width = TRAIL_MIP_WIDTH,
  height = TRAIL_MIP_HEIGHT
): void {
  const trail = typeof trailInput === 'string' ? getTrailColor(trailInput) : trailInput;
  const [r, g, b] = trail.rgb;
  const [dr, dg, db] = trail.dashRgb;
  const cy = height * 0.5;
  const headX = width * 0.94;
  const tailX = width * 0.04;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Wide atmospheric outer plume
  const outerGrad = ctx.createLinearGradient(tailX, cy, headX, cy);
  outerGrad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0)`);
  outerGrad.addColorStop(0.28, `rgba(${r}, ${g}, ${b}, 0.22)`);
  outerGrad.addColorStop(0.75, `rgba(${r}, ${g}, ${b}, 0.56)`);
  outerGrad.addColorStop(1, `rgba(${dr}, ${dg}, ${db}, 0.72)`);

  ctx.beginPath();
  ctx.moveTo(headX, cy - height * 0.28);
  ctx.bezierCurveTo(
    width * 0.62,
    cy - height * 0.36,
    width * 0.28,
    cy - height * 0.14,
    tailX,
    cy
  );
  ctx.bezierCurveTo(
    width * 0.28,
    cy + height * 0.14,
    width * 0.62,
    cy + height * 0.36,
    headX,
    cy + height * 0.28
  );
  ctx.closePath();
  ctx.fillStyle = outerGrad;
  ctx.fill();

  // Signature style ribbons per trail preset
  if (trail.id === 'cyan' || trail.id === 'violet') {
    // Twin ionized wave ribbons spiraling toward tail
    for (const sign of [-1, 1]) {
      const waveGrad = ctx.createLinearGradient(tailX, cy, headX, cy);
      waveGrad.addColorStop(0, `rgba(${dr}, ${dg}, ${db}, 0)`);
      waveGrad.addColorStop(0.45, `rgba(${dr}, ${dg}, ${db}, 0.45)`);
      waveGrad.addColorStop(1, `rgba(255, 255, 255, 0.8)`);

      ctx.beginPath();
      ctx.moveTo(headX - width * 0.03, cy + sign * height * 0.1);
      ctx.bezierCurveTo(
        width * 0.68,
        cy + sign * height * 0.34,
        width * 0.42,
        cy - sign * height * 0.18,
        width * 0.1,
        cy + sign * height * 0.04
      );
      ctx.strokeStyle = waveGrad;
      ctx.lineWidth = Math.max(1.2, height * 0.045);
      ctx.stroke();
    }
  } else if (trail.id === 'emerald' || trail.id === 'gold') {
    // Segmented energy chevrons / plasma pulses embedded in stream
    const chevrons = [0.76, 0.58, 0.4, 0.24];
    for (let i = 0; i < chevrons.length; i++) {
      const cx = width * chevrons[i];
      const span = height * (0.22 - i * 0.035);
      const alpha = 0.68 - i * 0.14;
      ctx.beginPath();
      ctx.moveTo(cx + span * 0.55, cy - span);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx + span * 0.55, cy + span);
      ctx.strokeStyle = `rgba(${dr}, ${dg}, ${db}, ${alpha.toFixed(2)})`;
      ctx.lineWidth = Math.max(1.2, height * 0.04);
      ctx.stroke();
    }
  } else {
    // Crisp high-velocity wake arcs for cobalt & magenta
    for (const sign of [-1, 1]) {
      const streakGrad = ctx.createLinearGradient(width * 0.18, cy, headX, cy);
      streakGrad.addColorStop(0, `rgba(${dr}, ${dg}, ${db}, 0)`);
      streakGrad.addColorStop(1, `rgba(${dr}, ${dg}, ${db}, 0.7)`);
      ctx.beginPath();
      ctx.moveTo(headX - width * 0.02, cy + sign * height * 0.17);
      ctx.quadraticCurveTo(width * 0.58, cy + sign * height * 0.2, width * 0.16, cy + sign * height * 0.03);
      ctx.strokeStyle = streakGrad;
      ctx.lineWidth = Math.max(1.1, height * 0.042);
      ctx.stroke();
    }
  }

  // Luminous mid plasma blade
  const midGrad = ctx.createLinearGradient(width * 0.1, cy, headX, cy);
  midGrad.addColorStop(0, `rgba(${dr}, ${dg}, ${db}, 0)`);
  midGrad.addColorStop(0.45, `rgba(${dr}, ${dg}, ${db}, 0.68)`);
  midGrad.addColorStop(1, 'rgba(255, 255, 255, 0.94)');

  ctx.beginPath();
  ctx.moveTo(headX, cy - height * 0.17);
  ctx.bezierCurveTo(width * 0.66, cy - height * 0.19, width * 0.34, cy - height * 0.06, width * 0.09, cy);
  ctx.bezierCurveTo(width * 0.34, cy + height * 0.06, width * 0.66, cy + height * 0.19, headX, cy + height * 0.17);
  ctx.closePath();
  ctx.fillStyle = midGrad;
  ctx.fill();

  // White-hot core jet
  const coreGrad = ctx.createLinearGradient(width * 0.32, cy, headX, cy);
  coreGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
  coreGrad.addColorStop(0.55, 'rgba(255, 255, 255, 0.78)');
  coreGrad.addColorStop(1, 'rgba(255, 255, 255, 1)');

  ctx.beginPath();
  ctx.moveTo(headX, cy - height * 0.085);
  ctx.quadraticCurveTo(width * 0.64, cy - height * 0.06, width * 0.3, cy);
  ctx.quadraticCurveTo(width * 0.64, cy + height * 0.06, headX, cy + height * 0.085);
  ctx.closePath();
  ctx.fillStyle = coreGrad;
  ctx.fill();

  // Thruster ignition flare orb at +X anchor
  const headFlare = ctx.createRadialGradient(headX, cy, 0, headX, cy, height * 0.32);
  headFlare.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
  headFlare.addColorStop(0.42, `rgba(${dr}, ${dg}, ${db}, 0.62)`);
  headFlare.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
  ctx.fillStyle = headFlare;
  ctx.beginPath();
  ctx.arc(headX, cy, height * 0.32, 0, Math.PI * 2);
  ctx.fill();

  // Trailing micro-sparks
  const sparks = [
    { x: 0.62, y: 0.24, r: 0.032 },
    { x: 0.44, y: -0.21, r: 0.028 },
    { x: 0.27, y: 0.12, r: 0.024 },
    { x: 0.15, y: -0.08, r: 0.02 },
  ];
  ctx.fillStyle = `rgba(${dr}, ${dg}, ${db}, 0.85)`;
  for (const s of sparks) {
    ctx.beginPath();
    ctx.arc(width * s.x, cy + height * s.y, Math.max(1, height * s.r), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Returns or bakes a crisp 264x88 offscreen canvas surface for the given trail color.
 */
export function getTrailElementSprite(trailId: TrailColorId): HTMLCanvasElement | null {
  const existing = trailCanvasCache.get(trailId);
  if (existing) return existing;
  const surface = createElementCanvas(TRAIL_MIP_WIDTH, TRAIL_MIP_HEIGHT);
  if (!surface) return null;

  const { canvas: off, ctx } = surface;
  drawProceduralTrailSwoosh(ctx, trailId, TRAIL_MIP_WIDTH, TRAIL_MIP_HEIGHT);
  trailCanvasCache.set(trailId, off);
  return off;
}
