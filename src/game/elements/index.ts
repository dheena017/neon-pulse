import { SHIP_SKINS, ShipSkinId, TRAIL_COLORS, TrailColorId } from '../customization';
import { NamedEnemyKind, OVERLORD_PANTHEON } from '../pantheon';
import {
  BOSS_ELEMENT_IDS,
  BOSS_ELEMENT_SIZE,
  OverlordVisualOpts,
  drawBossElement,
  drawOverlordCore,
  drawOverlordCoreVisual,
  getBossElementSprite,
} from './bosses';
import {
  ARENA_EFFECT_ELEMENT_IDS,
  ArenaEffectElementId,
  drawArenaFrame,
  drawEdgeIndicators,
  drawFirstRunCue,
  drawMagnetTethers,
  drawParallaxStarfield,
  drawParticles,
  drawPersistentHighScoreLine,
  drawPointerReticle,
  drawPulseZone,
  drawScorePopups,
  drawShockwaveRings,
  drawWaveBanner,
  getArenaBackdropCache,
} from './effects';
import {
  CATALOG_ENEMY_ELEMENT_IDS,
  ENEMY_ELEMENT_IDS,
  ENEMY_ELEMENT_SIZE,
  EnemyElementId,
  EnemySilhouetteOpts,
  drawEnemyElement,
  drawEnemyEntity,
  drawEnemySilhouette,
  drawLancer,
  drawStalker,
  getEnemyElementSprite,
} from './enemies';
import {
  PICKUP_ELEMENT_IDS,
  PICKUP_ELEMENT_SIZE,
  PickupSpriteId,
  PowerUpElementId,
  drawOrb,
  drawPickupElement,
  drawPickupEntity,
  drawPowerUp,
  drawProceduralPickupIcon,
  getPickupElementSprite,
} from './pickups';
import {
  PointerReticleState,
  drawPlayer,
  drawPlayerElement,
  drawShipHull,
  drawShipTrailSwoosh,
  getHaloCache,
} from './player';
import {
  SHIP_ELEMENT_IDS,
  SHIP_ELEMENT_SIZE,
  ProceduralShipDrawOptions,
  drawProceduralShipHull,
  getShipElementSprite,
} from './ships';
import {
  TRAIL_ELEMENT_IDS,
  TRAIL_MIP_HEIGHT,
  TRAIL_MIP_WIDTH,
  drawProceduralTrailSwoosh,
  getTrailElementSprite,
} from './trails';

export {
  ARENA_EFFECT_ELEMENT_IDS,
  BOSS_ELEMENT_IDS,
  BOSS_ELEMENT_SIZE,
  CATALOG_ENEMY_ELEMENT_IDS,
  ENEMY_ELEMENT_IDS,
  ENEMY_ELEMENT_SIZE,
  PICKUP_ELEMENT_IDS,
  PICKUP_ELEMENT_SIZE,
  SHIP_ELEMENT_IDS,
  SHIP_ELEMENT_SIZE,
  TRAIL_ELEMENT_IDS,
  TRAIL_MIP_HEIGHT,
  TRAIL_MIP_WIDTH,
  drawArenaFrame,
  drawBossElement,
  drawEdgeIndicators,
  drawEnemyElement,
  drawEnemyEntity,
  drawEnemySilhouette,
  drawFirstRunCue,
  drawLancer,
  drawMagnetTethers,
  drawOrb,
  drawOverlordCore,
  drawOverlordCoreVisual,
  drawParallaxStarfield,
  drawParticles,
  drawPersistentHighScoreLine,
  drawPickupElement,
  drawPickupEntity,
  drawPlayer,
  drawPlayerElement,
  drawPointerReticle,
  drawPowerUp,
  drawProceduralPickupIcon,
  drawProceduralShipHull,
  drawProceduralTrailSwoosh,
  drawPulseZone,
  drawScorePopups,
  drawShipHull,
  drawShipTrailSwoosh,
  drawShockwaveRings,
  drawStalker,
  drawWaveBanner,
  getArenaBackdropCache,
  getBossElementSprite,
  getEnemyElementSprite,
  getHaloCache,
  getPickupElementSprite,
  getShipElementSprite,
  getTrailElementSprite,
};

export type {
  ArenaEffectElementId,
  EnemyElementId,
  EnemySilhouetteOpts,
  OverlordVisualOpts,
  PickupSpriteId,
  PointerReticleState,
  PowerUpElementId,
  ProceduralShipDrawOptions,
};

export interface GameElementsRegistry {
  player: {
    ships: readonly ShipSkinId[];
    trails: readonly TrailColorId[];
  };
  ships: readonly ShipSkinId[];
  trails: readonly TrailColorId[];
  pickups: readonly PickupSpriteId[];
  enemies: readonly NamedEnemyKind[];
  enemyElements: readonly EnemyElementId[];
  bosses: readonly number[];
  overlords: readonly number[];
  effects: readonly ArenaEffectElementId[];
}

/**
 * Single authoritative registry of all procedural visual elements across the game:
 * - Player Starfighters (5 Hulls + 6 Neon Energy Trails + combat aura/shield states)
 * - 7 Collectibles & Power-Ups
 * - 6 Arena Enemy Classes (+ splitter_shard projectile)
 * - 20 Overlord Boss Chassis & combat arsenals
 * - 12 Arena FX, Tactical Zone, Starfield & HUD Elements
 */
export const GAME_ELEMENTS_REGISTRY: GameElementsRegistry = {
  player: {
    ships: SHIP_SKINS.map((s) => s.id),
    trails: TRAIL_COLORS.map((t) => t.id),
  },
  ships: SHIP_SKINS.map((s) => s.id),
  trails: TRAIL_COLORS.map((t) => t.id),
  pickups: PICKUP_ELEMENT_IDS,
  enemies: CATALOG_ENEMY_ELEMENT_IDS,
  enemyElements: ENEMY_ELEMENT_IDS,
  bosses: BOSS_ELEMENT_IDS,
  overlords: OVERLORD_PANTHEON.map((o) => o.id),
  effects: ARENA_EFFECT_ELEMENT_IDS,
};

/**
 * Synchronously warms all offscreen procedural element caches (zero network/image IO).
 */
export function warmElementCaches(): void {
  for (const id of SHIP_ELEMENT_IDS) {
    getShipElementSprite(id);
  }
  for (const id of TRAIL_ELEMENT_IDS) {
    getTrailElementSprite(id);
  }
  for (const id of PICKUP_ELEMENT_IDS) {
    getPickupElementSprite(id);
  }
  for (const kind of ENEMY_ELEMENT_IDS) {
    getEnemyElementSprite(kind);
  }
  for (const id of BOSS_ELEMENT_IDS) {
    getBossElementSprite(id);
  }
}
