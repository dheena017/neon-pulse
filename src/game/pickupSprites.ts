import {
  PICKUP_ELEMENT_IDS,
  PICKUP_ELEMENT_SIZE,
  type PickupSpriteId,
  getPickupElementSprite,
} from './elements/pickups';

export { PICKUP_ELEMENT_IDS, PICKUP_ELEMENT_SIZE, type PickupSpriteId };

/**
 * Synchronously warms all 7 procedural collectible and power-up icon surfaces.
 */
export function preloadPickupSprites(): void {
  for (const id of PICKUP_ELEMENT_IDS) {
    getPickupElementSprite(id);
  }
}

export function getPickupSprite(id: PickupSpriteId): HTMLCanvasElement | null {
  return getPickupElementSprite(id);
}

export function arePickupSpritesReady(): boolean {
  return true;
}

export function onPickupSpritesReady(cb: () => void): () => void {
  preloadPickupSprites();
  cb();
  return () => {};
}
