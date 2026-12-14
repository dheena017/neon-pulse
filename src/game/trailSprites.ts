import { TRAIL_COLORS, TrailColorId } from './customization';
import {
  TRAIL_MIP_HEIGHT,
  TRAIL_MIP_WIDTH,
  getTrailElementSprite,
} from './elements/trails';

export { TRAIL_MIP_HEIGHT, TRAIL_MIP_WIDTH };

/**
 * Synchronously warms procedural offscreen energy swoosh canvases for all 6 trail styles.
 */
export function preloadTrailSprites(): void {
  for (const preset of TRAIL_COLORS) {
    getTrailElementSprite(preset.id);
  }
}

/**
 * Returns the procedural offscreen swoosh surface synchronously.
 */
export function getTrailSprite(trailId: TrailColorId): HTMLCanvasElement | null {
  return getTrailElementSprite(trailId);
}

/**
 * Invokes the callback immediately since procedural trail elements require zero async loading.
 */
export function onTrailSpritesReady(listener: () => void): () => void {
  preloadTrailSprites();
  listener();
  return () => {};
}
