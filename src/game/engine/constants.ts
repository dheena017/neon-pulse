import { BOSS_FIGHT_DURATION, BOSS_WAVE_INTERVAL, isPantheonBossWave } from '../pantheon';
import { EntityKind, PowerUpType, SimulationState } from './types';

export const ARENA_W = 1280;
export const ARENA_H = 720;

export const MAX_PARTICLES = 240;
export const MAX_RINGS = 24;
export const MAX_POPUPS = 24;
export const TRAIL_LENGTH = 14;
export const COMBO_DURATION = 3.4;
export const MAX_COMBO = 5;
export const DASH_DURATION = 0.16;
export const DASH_COOLDOWN = 1.65;
export const DASH_SPEED = 1120;
export const DASH_SHOCKWAVE_RADIUS = 155;
export const PLAYER_MOVE_SPEED = 560;
export const GRAZE_MARGIN = 36;
export const DYING_BEAT_DURATION = 0.48;
export const REVIVE_INVULN_DURATION = 1.8;
export const OPENING_GRACE_SECONDS = 3.2;

export const SHIELD_DURATION = 6.5;
export const SLOWMO_DURATION = 6.0;
export const MULTIPLIER_DURATION = 10.0;
export const MAGNET_DURATION = 7.0;
export const MAGNET_PULL_RADIUS = 430;
export const SLOWMO_TIME_SCALE = 0.42;
export const POWERUP_FIRST_SPAWN = 6.0;
export const POWERUP_SPAWN_MIN = 8.5;
export const POWERUP_SPAWN_MAX = 12.5;
export const MAX_ACTIVE_POWERUP_PICKUPS = 2;
export const ZONE_FIRST_SPAWN = 9.0;
export const ZONE_SPAWN_INTERVAL = 14.0;
export const ZONE_DURATION = 9.0;
export const ZONE_CHARGE_SECONDS = 2.2;
export const ZONE_RADIUS = 88;

export { BOSS_WAVE_INTERVAL };
export const BOSS_DURATION = BOSS_FIGHT_DURATION;
export const BOSS_INTRO_DURATION = 1.5;
export const BOSS_CORE_RADIUS = 34;
export const BOSS_BEAM_CYCLE = 4.5;
export const BOSS_BEAM_TELEGRAPH_END = 1.35;
export const BOSS_BEAM_FIRE_END = 3.75;
export const BOSS_BEAM_LENGTH = 860;
export const HITSTOP_EMP_SECONDS = 0.048;
export const HITSTOP_SHIELD_BREAK_SECONDS = 0.042;
export const DEFAULT_BEST_MARKER_Y = Math.round(ARENA_H * 0.28);

export function isBossWave(wave: number): boolean {
  return isPantheonBossWave(wave);
}

export function clampBestMarkerY(y: number, arenaH = ARENA_H): number {
  const safeH = Math.max(240, arenaH);
  const defY = Math.round(safeH * 0.28);
  if (!Number.isFinite(y) || y <= 0) return defY;
  return Math.max(108, Math.min(safeH - 108, Math.round(y)));
}

export function pointToRayDistance(
  px: number,
  py: number,
  ox: number,
  oy: number,
  dirX: number,
  dirY: number,
  minDist: number,
  maxDist: number
): number {
  const vx = px - ox;
  const vy = py - oy;
  const proj = vx * dirX + vy * dirY;
  const clamped = Math.max(minDist, Math.min(maxDist, proj));
  const closestX = ox + dirX * clamped;
  const closestY = oy + dirY * clamped;
  return Math.hypot(px - closestX, py - closestY);
}

export function isHazard(kind: EntityKind): boolean {
  return (
    kind === 'drifter' ||
    kind === 'seeker' ||
    kind === 'lancer' ||
    kind === 'splitter' ||
    kind === 'splitter_shard' ||
    kind === 'vortex' ||
    kind === 'stalker'
  );
}

export function isPowerUp(kind: EntityKind): boolean {
  return (
    kind === 'powerup_shield' ||
    kind === 'powerup_slowmo' ||
    kind === 'powerup_multiplier' ||
    kind === 'powerup_magnet' ||
    kind === 'powerup_nova'
  );
}

export function getPowerUpType(kind: EntityKind): PowerUpType | null {
  if (kind === 'powerup_shield') return 'shield';
  if (kind === 'powerup_slowmo') return 'slowmo';
  if (kind === 'powerup_multiplier') return 'multiplier';
  if (kind === 'powerup_magnet') return 'magnet';
  if (kind === 'powerup_nova') return 'nova';
  return null;
}

export function getScoreMultiplier(sim: SimulationState): number {
  return sim.activePowerUps.multiplierTimer > 0 ? 2 : 1;
}
