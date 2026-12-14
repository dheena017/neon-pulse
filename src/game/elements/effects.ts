import { BuildModifiers, TrailColorPreset } from '../customization';
import { MAGNET_PULL_RADIUS, isBossWave, isHazard, isPowerUp } from '../engine/constants';
import { Entity, SimulationState } from '../engine/types';
import { ChapterVisualTheme } from '../pantheon';
import { GAME_THEME } from '../theme';
import { PointerReticleState } from './player';
import { createElementCanvas } from './utils';

export type ArenaEffectElementId =
  | 'backdrop_grid'
  | 'starfield'
  | 'high_score_line'
  | 'pulse_zone'
  | 'shockwave_ring'
  | 'magnet_tether'
  | 'pointer_reticle'
  | 'particle_burst'
  | 'score_popup'
  | 'wave_banner'
  | 'edge_indicator'
  | 'first_run_cue';

export const ARENA_EFFECT_ELEMENT_IDS: readonly ArenaEffectElementId[] = [
  'backdrop_grid',
  'starfield',
  'high_score_line',
  'pulse_zone',
  'shockwave_ring',
  'magnet_tether',
  'pointer_reticle',
  'particle_burst',
  'score_popup',
  'wave_banner',
  'edge_indicator',
  'first_run_cue',
] as const;

let bgCache: HTMLCanvasElement | null = null;
let bgCacheKey = '';

interface StarNode {
  u: number;
  v: number;
  size: number;
  layer: number;
  phase: number;
  tint: string;
}

const STARFIELD: readonly StarNode[] = Array.from({ length: 68 }, (_, i) => {
  const hash1 = ((i * 2654435761) >>> 0) / 4294967296;
  const hash2 = (((i + 17) * 2246822519) >>> 0) / 4294967296;
  const hash3 = (((i + 53) * 3266489917) >>> 0) / 4294967296;
  const layer = i % 3;
  const tints = GAME_THEME.starfieldTints;
  return {
    u: hash1,
    v: hash2,
    size: layer === 2 ? 2.1 : layer === 1 ? 1.45 : 1.0,
    layer,
    phase: hash3 * Math.PI * 2,
    tint: tints[i % tints.length],
  };
});

export function getArenaBackdropCache(arenaW: number, arenaH: number): HTMLCanvasElement | null {
  const key = `${arenaW}x${arenaH}`;
  if (bgCache && bgCacheKey === key) return bgCache;
  const surface = createElementCanvas(arenaW, arenaH);
  if (!surface) return null;

  const { canvas: off, ctx: c } = surface;
  c.fillStyle = GAME_THEME.bgBase;
  c.fillRect(0, 0, arenaW, arenaH);

  const coreGlow = c.createRadialGradient(
    arenaW * 0.5,
    arenaH * 0.48,
    24,
    arenaW * 0.5,
    arenaH * 0.5,
    Math.max(arenaW, arenaH) * 0.62
  );
  coreGlow.addColorStop(0, GAME_THEME.arenaCorePrimaryRgba);
  coreGlow.addColorStop(0.55, GAME_THEME.arenaCoreSecondaryRgba);
  coreGlow.addColorStop(1, 'rgba(8, 5, 18, 0)');
  c.fillStyle = coreGlow;
  c.fillRect(0, 0, arenaW, arenaH);

  c.strokeStyle = GAME_THEME.arenaGridLineRgba;
  c.lineWidth = 1;
  c.beginPath();
  for (let x = 64; x < arenaW; x += 64) {
    c.moveTo(x, 0);
    c.lineTo(x, arenaH);
  }
  for (let y = 64; y < arenaH; y += 64) {
    c.moveTo(0, y);
    c.lineTo(arenaW, y);
  }
  c.stroke();

  c.fillStyle = GAME_THEME.arenaGridNodeRgba;
  for (let x = 64; x < arenaW; x += 128) {
    for (let y = 64; y < arenaH; y += 128) {
      c.fillRect(x - 1, y - 1, 2, 2);
    }
  }

  const vig = c.createRadialGradient(
    arenaW / 2,
    arenaH / 2,
    Math.min(arenaW, arenaH) * 0.42,
    arenaW / 2,
    arenaH / 2,
    Math.max(arenaW, arenaH) * 0.68
  );
  vig.addColorStop(0, 'rgba(8, 5, 18, 0)');
  vig.addColorStop(1, GAME_THEME.arenaVignetteRgba);
  c.fillStyle = vig;
  c.fillRect(0, 0, arenaW, arenaH);

  bgCache = off;
  bgCacheKey = key;
  return bgCache;
}

export function drawParallaxStarfield(
  ctx: CanvasRenderingContext2D,
  sim: SimulationState,
  time: number
): void {
  const w = sim.arenaW - 24;
  const h = sim.arenaH - 24;
  if (w <= 0 || h <= 0) return;

  const camOffsetX = (sim.player.x - sim.arenaW * 0.5) * 0.035;
  const camOffsetY = (sim.player.y - sim.arenaH * 0.5) * 0.035;

  ctx.save();
  ctx.beginPath();
  ctx.rect(12, 12, w, h);
  ctx.clip();

  for (let i = 0; i < STARFIELD.length; i++) {
    const s = STARFIELD[i];
    const depth = (s.layer + 1) * 0.42;
    const driftY = (time * (4 + s.layer * 5)) % h;
    const rawX = (((s.u * w - camOffsetX * depth) % w) + w) % w;
    const rawY = (((s.v * h + driftY - camOffsetY * depth) % h) + h) % h;
    const sx = 12 + rawX;
    const sy = 12 + rawY;
    const twinkle = 0.24 + 0.34 * (0.5 + 0.5 * Math.sin(time * (1.8 + s.layer * 0.9) + s.phase));

    ctx.globalAlpha = twinkle;
    ctx.fillStyle = s.tint;
    if (s.layer === 2 && sim.player.dashTimer > 0) {
      ctx.fillRect(sx - 1, sy - 4, 2, 8);
    } else {
      ctx.beginPath();
      ctx.arc(sx, sy, s.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

export function drawPersistentHighScoreLine(
  ctx: CanvasRenderingContext2D,
  sim: SimulationState,
  time: number
): void {
  if (sim.phase !== 'playing' || sim.bestMarkerScore <= 0) return;

  const y = sim.bestMarkerY;
  const progress = Math.max(0, Math.min(1, sim.score / sim.bestMarkerScore));
  const beaten = sim.bestMarkerBeaten;
  const pulse = 0.5 + 0.5 * Math.sin(time * (beaten ? 6.5 : 3.2));
  const startX = 24;
  const endX = sim.arenaW - 24;
  const progressX = startX + (endX - startX) * progress;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(startX, y);
  ctx.lineTo(endX, y);
  ctx.strokeStyle = beaten
    ? `rgba(251, 191, 36, ${0.28 + pulse * 0.16})`
    : `rgba(251, 191, 36, ${0.12 + progress * 0.08})`;
  ctx.lineWidth = beaten ? 1.5 : 1;
  ctx.setLineDash([6, 10]);
  ctx.lineDashOffset = beaten ? -time * 28 : 0;
  ctx.stroke();
  ctx.setLineDash([]);

  if (progress > 0.005) {
    ctx.beginPath();
    ctx.moveTo(startX, y);
    ctx.lineTo(progressX, y);
    ctx.strokeStyle = beaten
      ? `rgba(253, 224, 71, ${0.55 + pulse * 0.28})`
      : `rgba(251, 191, 36, ${0.3 + progress * 0.32})`;
    ctx.lineWidth = beaten ? 2.2 : 1.6;
    ctx.stroke();

    ctx.save();
    ctx.translate(progressX, y);
    ctx.rotate(Math.PI / 4 + (beaten ? time * 2.2 : 0));
    ctx.fillStyle = beaten ? '#fef08a' : '#fbbf24';
    ctx.fillRect(-3.5, -3.5, 7, 7);
    ctx.restore();
  }
  ctx.restore();

  ctx.save();
  const label = beaten
    ? `NEW PB · ${Math.round(sim.score).toLocaleString()}`
    : `PB · ${sim.bestMarkerScore.toLocaleString()} · W${sim.bestMarkerWave}`;
  ctx.font = '700 10px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.fillStyle = 'rgba(9, 9, 11, 0.8)';
  ctx.fillText(label, endX - 10 + 1, y - 5 + 1);
  ctx.fillStyle = beaten
    ? `rgba(254, 240, 138, ${0.88 + pulse * 0.12})`
    : `rgba(251, 191, 36, ${0.58 + progress * 0.28})`;
  ctx.fillText(label, endX - 10, y - 5);
  ctx.restore();
}

export function drawPulseZone(ctx: CanvasRenderingContext2D, sim: SimulationState, time: number): void {
  const z = sim.pulseZone;
  if (!z.active || sim.phase !== 'playing') return;

  const inside = Math.hypot(sim.player.x - z.x, sim.player.y - z.y) <= z.r;
  const fade = Math.min(1, z.timeLeft / 1.2);
  const lifeRatio = Math.max(0, Math.min(1, z.timeLeft / z.maxTime));

  ctx.save();
  ctx.translate(z.x, z.y);

  ctx.beginPath();
  ctx.arc(0, 0, z.r, 0, Math.PI * 2);
  ctx.fillStyle = inside
    ? `rgba(45, 212, 191, ${(0.14 + z.charge * 0.18) * fade})`
    : `rgba(45, 212, 191, ${0.06 * fade})`;
  ctx.fill();

  if (inside) {
    const sonar = (time * 1.35) % 1;
    ctx.beginPath();
    ctx.arc(0, 0, z.r * (0.25 + sonar * 0.72), 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(153, 246, 228, ${(1 - sonar) * 0.45 * fade})`;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.arc(0, 0, z.r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * lifeRatio);
  ctx.strokeStyle = `rgba(94, 234, 212, ${0.56 * fade})`;
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.save();
  ctx.rotate(time * (inside ? 1.8 : 0.5));
  ctx.beginPath();
  ctx.arc(0, 0, z.r * 0.78, 0, Math.PI * 2);
  ctx.strokeStyle = `rgba(192, 132, 252, ${0.24 * fade})`;
  ctx.lineWidth = 1.25;
  ctx.stroke();

  ctx.strokeStyle = `rgba(94, 234, 212, ${(inside ? 0.65 : 0.3) * fade})`;
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * (z.r - 8), Math.sin(a) * (z.r - 8));
    ctx.lineTo(Math.cos(a) * (z.r + 3), Math.sin(a) * (z.r + 3));
    ctx.stroke();
  }
  ctx.restore();

  if (z.charge > 0.005) {
    ctx.beginPath();
    ctx.arc(0, 0, z.r - 4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * z.charge);
    ctx.strokeStyle = inside ? GAME_THEME.safeBright : GAME_THEME.safePrimary;
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 12px "JetBrains Mono", monospace';
  const label = z.charge > 0.02 ? `${Math.round(z.charge * 100)}%` : 'PULSE ZONE';
  ctx.fillStyle = `rgba(8, 5, 18, ${0.72 * fade})`;
  ctx.fillText(label, 1, 1);
  ctx.fillStyle = inside
    ? `rgba(204, 251, 241, ${0.98 * fade})`
    : `rgba(94, 234, 212, ${0.82 * fade})`;
  ctx.fillText(label, 0, 0);

  ctx.restore();
}

export function drawShockwaveRings(ctx: CanvasRenderingContext2D, sim: SimulationState): void {
  for (let i = 0; i < sim.rings.length; i++) {
    const ring = sim.rings[i];
    if (!ring.active) continue;
    const ratio = Math.max(0, ring.life / ring.maxLife);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, ring.radius, 0, Math.PI * 2);
    ctx.strokeStyle = ring.color;
    ctx.globalAlpha = ratio * 0.78;
    ctx.lineWidth = ring.lineWidth * (0.45 + ratio * 0.75);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(ring.x, ring.y, Math.max(2, ring.radius - 2), 0, Math.PI * 2);
    ctx.strokeStyle = '#ffffff';
    ctx.globalAlpha = ratio * 0.42;
    ctx.lineWidth = Math.max(1, ring.lineWidth * 0.28);
    ctx.stroke();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

export function drawMagnetTethers(
  ctx: CanvasRenderingContext2D,
  sim: SimulationState,
  mods: BuildModifiers,
  time: number
): void {
  if (
    sim.phase !== 'playing' ||
    (sim.activePowerUps.magnetTimer <= 0 && sim.upgrades.magnet <= 0)
  ) {
    return;
  }

  const isPowerMagnet = sim.activePowerUps.magnetTimer > 0;
  const range = isPowerMagnet ? MAGNET_PULL_RADIUS : mods.passiveMagnetRadius;
  ctx.save();
  ctx.strokeStyle = isPowerMagnet ? 'rgba(251, 191, 36, 0.36)' : 'rgba(45, 212, 191, 0.28)';
  ctx.lineWidth = isPowerMagnet ? 1.8 : 1.25;
  ctx.setLineDash([7, 7]);
  ctx.lineDashOffset = time * 85;
  ctx.beginPath();
  for (let i = 0; i < sim.entities.length; i++) {
    const e = sim.entities[i];
    if (isHazard(e.kind)) continue;
    if (!isPowerMagnet && e.kind !== 'orb' && e.kind !== 'gold_orb') continue;
    if (Math.hypot(sim.player.x - e.x, sim.player.y - e.y) < range) {
      ctx.moveTo(sim.player.x, sim.player.y);
      ctx.lineTo(e.x, e.y);
    }
  }
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

export function drawPointerReticle(
  ctx: CanvasRenderingContext2D,
  sim: SimulationState,
  pointerReticle: PointerReticleState | undefined,
  trailPreset: TrailColorPreset,
  time: number
): void {
  if (!pointerReticle?.active || sim.phase !== 'playing') return;
  const dist = Math.hypot(pointerReticle.x - sim.player.x, pointerReticle.y - sim.player.y);
  if (dist <= 28) return;

  const [dr, dg, db] = trailPreset.dashRgb;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(sim.player.x, sim.player.y);
  ctx.lineTo(pointerReticle.x, pointerReticle.y);
  ctx.strokeStyle = `rgba(${dr}, ${dg}, ${db}, 0.26)`;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([5, 6]);
  ctx.lineDashOffset = -time * 48;
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.translate(pointerReticle.x, pointerReticle.y);
  ctx.rotate(time * 2.4);
  ctx.beginPath();
  ctx.arc(0, 0, 10 + Math.sin(time * 8) * 1.4, 0, Math.PI * 2);
  ctx.strokeStyle = `rgba(${dr}, ${dg}, ${db}, 0.52)`;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(${dr}, ${dg}, ${db}, 0.85)`;
  ctx.fill();
  ctx.restore();
}

export function drawFirstRunCue(ctx: CanvasRenderingContext2D, sim: SimulationState, time: number): void {
  if (sim.phase !== 'playing' || sim.elapsed >= 3.8 || sim.orbsCollected >= 2) return;

  const p = sim.player;
  const fade = Math.min(1, (3.8 - sim.elapsed) / 0.85) * Math.min(1, sim.elapsed / 0.25);
  if (fade <= 0.02) return;

  let nearestOrb: Entity | null = null;
  let nearestOrbDist = Infinity;
  let nearestHazard: Entity | null = null;
  let nearestHazardDist = 280;

  for (let i = 0; i < sim.entities.length; i++) {
    const e = sim.entities[i];
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (e.kind === 'orb' || e.kind === 'gold_orb') {
      if (d < nearestOrbDist) {
        nearestOrbDist = d;
        nearestOrb = e;
      }
    } else if (isHazard(e.kind) && d < nearestHazardDist) {
      nearestHazardDist = d;
      nearestHazard = e;
    }
  }

  ctx.save();
  ctx.globalAlpha = fade;

  const pulsePhase = (time * 1.4) % 1;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.r + 18 + pulsePhase * 22, 0, Math.PI * 2);
  ctx.strokeStyle = `rgba(45, 212, 191, ${(1 - pulsePhase) * 0.65})`;
  ctx.lineWidth = 2;
  ctx.stroke();

  if (nearestOrb && nearestOrbDist > p.r + 24) {
    const angle = Math.atan2(nearestOrb.y - p.y, nearestOrb.x - p.x);
    const arrowDist = p.r + 36 + Math.sin(time * 9) * 4;
    const ax = p.x + Math.cos(angle) * arrowDist;
    const ay = p.y + Math.sin(angle) * arrowDist;

    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.lineTo(-5, -7);
    ctx.lineTo(-2, 0);
    ctx.lineTo(-5, 7);
    ctx.closePath();
    ctx.fillStyle = GAME_THEME.safePrimary;
    ctx.fill();
    ctx.restore();

    ctx.beginPath();
    ctx.arc(nearestOrb.x, nearestOrb.y, nearestOrb.r + 9 + Math.sin(time * 8) * 3, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(94, 234, 212, 0.72)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  if (nearestHazard) {
    const awayAngle = Math.atan2(p.y - nearestHazard.y, p.x - nearestHazard.x);
    const arrowDist = p.r + 34;
    const ax = p.x + Math.cos(awayAngle) * arrowDist;
    const ay = p.y + Math.sin(awayAngle) * arrowDist;

    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(awayAngle);
    ctx.beginPath();
    ctx.moveTo(9, 0);
    ctx.lineTo(-4, -6);
    ctx.lineTo(-1.5, 0);
    ctx.lineTo(-4, 6);
    ctx.closePath();
    ctx.fillStyle = '#f43f5e';
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

export function drawEdgeIndicators(ctx: CanvasRenderingContext2D, sim: SimulationState, time: number): void {
  if (sim.phase !== 'playing') return;
  const inset = 26;

  for (let i = 0; i < sim.entities.length; i++) {
    const e = sim.entities[i];
    const offscreen = e.x < 10 || e.x > sim.arenaW - 10 || e.y < 10 || e.y > sim.arenaH - 10;
    if (!offscreen) continue;

    const toCenterX = sim.arenaW / 2 - e.x;
    const toCenterY = sim.arenaH / 2 - e.y;
    if (e.vx * toCenterX + e.vy * toCenterY <= 0 && e.kind !== 'lancer') continue;

    const ix = Math.max(inset, Math.min(sim.arenaW - inset, e.x));
    const iy = Math.max(inset, Math.min(sim.arenaH - inset, e.y));
    const dir = Math.atan2(e.y - iy, e.x - ix);
    const pulse = 0.68 + Math.sin(time * 18 + e.id) * 0.28;

    if (isHazard(e.kind)) {
      ctx.save();
      ctx.translate(ix, iy);
      ctx.rotate(dir);
      ctx.beginPath();
      ctx.moveTo(7, 0);
      ctx.lineTo(-5, -5);
      ctx.lineTo(-2.5, 0);
      ctx.lineTo(-5, 5);
      ctx.closePath();
      ctx.fillStyle = `rgba(244, 63, 94, ${pulse})`;
      ctx.fill();
      ctx.strokeStyle = 'rgba(9, 9, 11, 0.82)';
      ctx.lineWidth = 1.25;
      ctx.stroke();
      ctx.restore();
    } else if (isPowerUp(e.kind)) {
      const color =
        e.kind === 'powerup_shield'
          ? '#34d399'
          : e.kind === 'powerup_slowmo'
            ? '#22d3ee'
            : e.kind === 'powerup_multiplier'
              ? '#e879f9'
              : e.kind === 'powerup_magnet'
                ? '#fbbf24'
                : GAME_THEME.safeMid;
      ctx.save();
      ctx.translate(ix, iy);
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.lineTo(6, 0);
      ctx.lineTo(0, 6);
      ctx.lineTo(-6, 0);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.globalAlpha = pulse;
      ctx.fill();
      ctx.strokeStyle = 'rgba(9, 9, 11, 0.85)';
      ctx.lineWidth = 1.25;
      ctx.stroke();
      ctx.restore();
    }
  }
}

export function drawArenaFrame(
  ctx: CanvasRenderingContext2D,
  sim: SimulationState,
  trailPreset: TrailColorPreset,
  chapterTheme: ChapterVisualTheme
): void {
  const { arenaW, arenaH } = sim;
  ctx.fillStyle = GAME_THEME.arenaBezelRgba;
  ctx.fillRect(0, 0, arenaW, 12);
  ctx.fillRect(0, arenaH - 12, arenaW, 12);
  ctx.fillRect(0, 12, 12, arenaH - 24);
  ctx.fillRect(arenaW - 12, 12, 12, arenaH - 24);

  const slowMoActive = sim.activePowerUps.slowMoTimer > 0 && sim.phase === 'playing';
  const dashActive = sim.player.dashTimer > 0 && sim.phase === 'playing';
  ctx.strokeStyle = slowMoActive
    ? `rgba(${GAME_THEME.slowMoBorderRgb}, ${0.55 * Math.min(1, sim.activePowerUps.slowMoTimer / 0.8)})`
    : dashActive
      ? `rgba(${trailPreset.dashRgb[0]}, ${trailPreset.dashRgb[1]}, ${trailPreset.dashRgb[2]}, 0.55)`
      : chapterTheme.frameRgba;
  ctx.lineWidth = slowMoActive || dashActive ? 2.4 : 1.5;
  ctx.strokeRect(12, 12, arenaW - 24, arenaH - 24);
}

export function drawParticles(ctx: CanvasRenderingContext2D, sim: SimulationState): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < sim.particles.length; i++) {
    const p = sim.particles[i];
    if (!p.active) continue;
    const ratio = Math.max(0, p.life / p.maxLife);
    const speed = Math.hypot(p.vx, p.vy);
    const radius = p.size * (0.4 + ratio * 0.65);

    ctx.globalAlpha = ratio * 0.92;
    ctx.fillStyle = p.color;

    if (speed > 60) {
      const dirX = p.vx / speed;
      const dirY = p.vy / speed;
      const tailLen = Math.min(18, speed * 0.032) * ratio;
      ctx.beginPath();
      ctx.moveTo(p.x - dirX * tailLen, p.y - dirY * tailLen);
      ctx.lineTo(p.x, p.y);
      ctx.strokeStyle = p.color;
      ctx.lineWidth = Math.max(1.2, radius * 1.35);
      ctx.lineCap = 'round';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(p.x, p.y, radius * 0.65, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = ratio * 0.65;
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

export function drawScorePopups(ctx: CanvasRenderingContext2D, sim: SimulationState): void {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 18px "JetBrains Mono", monospace';
  for (let i = 0; i < sim.popups.length; i++) {
    const pop = sim.popups[i];
    if (!pop.active) continue;
    const ratio = Math.max(0, pop.life / pop.maxLife);
    const ageRatio = 1 - ratio;
    const popScale = ageRatio < 0.18 ? 0.72 + (ageRatio / 0.18) * 0.42 : 1.14 - ageRatio * 0.16;

    ctx.save();
    ctx.translate(pop.x, pop.y);
    ctx.scale(popScale, popScale);
    ctx.globalAlpha = Math.min(1, ratio * 1.45);
    ctx.fillStyle = 'rgba(9, 9, 11, 0.85)';
    ctx.fillText(pop.text, 1, 1.5);
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, 0, 0);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

export function drawWaveBanner(ctx: CanvasRenderingContext2D, sim: SimulationState): void {
  if (sim.waveBannerTimer <= 0 || sim.phase !== 'playing') return;

  const { arenaW, arenaH } = sim;
  const maxDur = isBossWave(sim.wave) ? 2.35 : 2.0;
  const t = sim.waveBannerTimer / maxDur;
  const enterProgress = t > 0.8 ? (1 - t) / 0.2 : 1;
  const alpha = t > 0.8 ? enterProgress : Math.min(1, t / 0.35);
  const slideY = (1 - enterProgress) * -14;
  const titleSize = arenaW < 1000 ? 26 : 32;
  const bannerY = Math.round(arenaH * 0.16 + slideY);
  const titleColor = isBossWave(sim.wave) ? sim.boss.accentHex : GAME_THEME.bannerTitleHex;
  const subColor = isBossWave(sim.wave) ? sim.boss.secondaryHex : GAME_THEME.bannerSubHex;

  ctx.save();
  ctx.globalAlpha = alpha * 0.96;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const ruleHalf = (arenaW < 1000 ? 110 : 145) * enterProgress;
  ctx.strokeStyle = titleColor;
  ctx.globalAlpha = alpha * 0.45;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(arenaW / 2 - ruleHalf, bannerY + 16);
  ctx.lineTo(arenaW / 2 + ruleHalf, bannerY + 16);
  ctx.stroke();

  ctx.globalAlpha = alpha * 0.96;
  ctx.font = `800 ${titleSize}px "Outfit", system-ui, sans-serif`;
  ctx.fillStyle = 'rgba(9, 9, 11, 0.85)';
  ctx.fillText(sim.waveBannerTitle || `WAVE ${sim.wave}`, arenaW / 2 + 1, bannerY + 2);
  ctx.fillStyle = titleColor;
  ctx.fillText(sim.waveBannerTitle || `WAVE ${sim.wave}`, arenaW / 2, bannerY);

  ctx.font = '600 13px "JetBrains Mono", monospace';
  ctx.fillStyle = 'rgba(9, 9, 11, 0.85)';
  ctx.fillText(sim.waveBannerSubtitle, arenaW / 2 + 1, bannerY + 31);
  ctx.fillStyle = subColor;
  ctx.fillText(sim.waveBannerSubtitle, arenaW / 2, bannerY + 30);
  ctx.restore();
}
