import {
  DEFAULT_CUSTOMIZATION,
  PlayerCustomization,
  computeBuildModifiers,
  getTrailColor,
} from '../customization';
import {
  PointerReticleState,
  drawArenaFrame,
  drawBossElement,
  drawEdgeIndicators,
  drawEnemyElement,
  drawFirstRunCue,
  drawMagnetTethers,
  drawParallaxStarfield,
  drawParticles,
  drawPersistentHighScoreLine,
  drawPickupElement,
  drawPlayerElement,
  drawPointerReticle,
  drawPulseZone,
  drawScorePopups,
  drawShockwaveRings,
  drawWaveBanner,
  getArenaBackdropCache,
  getHaloCache,
} from '../elements';
import { SimulationState } from '../engine/types';
import { getChapterVisualTheme } from '../pantheon';
import { GAME_THEME } from '../theme';

/**
 * Composes and draws a full frame of all Neon Pulse elements in deterministic layer order.
 */
export function renderArena(
  ctx: CanvasRenderingContext2D,
  sim: SimulationState,
  nowMs: number,
  pointerReticle?: PointerReticleState,
  customization: PlayerCustomization = DEFAULT_CUSTOMIZATION
): void {
  const time = nowMs * 0.001;
  const trailPreset = getTrailColor(customization.trailId);
  const chapterTheme = getChapterVisualTheme(sim.wave);
  const mods = computeBuildModifiers(sim.upgrades, customization);
  const { arenaW, arenaH } = sim;

  ctx.save();

  if (sim.trauma > 0.001) {
    const shake = sim.trauma * sim.trauma * 18;
    const ox = Math.sin(nowMs * 0.09) * shake;
    const oy = Math.cos(nowMs * 0.11) * shake;
    ctx.fillStyle = GAME_THEME.bgBase;
    ctx.fillRect(0, 0, arenaW, arenaH);
    ctx.translate(ox, oy);
  }

  const bg = getArenaBackdropCache(arenaW, arenaH);
  if (bg) {
    ctx.drawImage(bg, 0, 0);
  } else {
    ctx.fillStyle = GAME_THEME.bgBase;
    ctx.fillRect(0, 0, arenaW, arenaH);
  }

  drawParallaxStarfield(ctx, sim, time);

  ctx.fillStyle = chapterTheme.bgTintRgba;
  ctx.fillRect(12, 12, arenaW - 24, arenaH - 24);

  const halo = getHaloCache(trailPreset);
  if (halo) {
    ctx.drawImage(halo, sim.player.x - 160, sim.player.y - 160);
  }

  if (sim.activePowerUps.slowMoTimer > 0 && sim.phase === 'playing') {
    const fade = Math.min(1, sim.activePowerUps.slowMoTimer / 0.8);
    ctx.fillStyle = GAME_THEME.slowMoTintRgba;
    ctx.globalAlpha = fade;
    ctx.fillRect(12, 12, arenaW - 24, arenaH - 24);
    ctx.globalAlpha = 1;
  }

  drawPersistentHighScoreLine(ctx, sim, time);
  drawPulseZone(ctx, sim, time);
  drawBossElement(ctx, sim, time);
  drawShockwaveRings(ctx, sim);
  drawMagnetTethers(ctx, sim, mods, time);
  drawPointerReticle(ctx, sim, pointerReticle, trailPreset, time);

  // Enemy hazards first, then collectibles & power-ups on top
  for (let i = 0; i < sim.entities.length; i++) {
    drawEnemyElement(ctx, sim.entities[i], time);
  }
  for (let i = 0; i < sim.entities.length; i++) {
    drawPickupElement(ctx, sim.entities[i], time);
  }

  drawPlayerElement(ctx, sim, time, customization);
  drawFirstRunCue(ctx, sim, time);
  drawArenaFrame(ctx, sim, trailPreset, chapterTheme);
  drawEdgeIndicators(ctx, sim, time);
  drawParticles(ctx, sim);
  drawScorePopups(ctx, sim);
  drawWaveBanner(ctx, sim);

  if (sim.flashAlpha > 0.005) {
    ctx.fillStyle = sim.flashColor;
    ctx.globalAlpha = sim.flashAlpha;
    ctx.fillRect(0, 0, arenaW, arenaH);
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}
