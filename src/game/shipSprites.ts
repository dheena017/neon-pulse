import { SHIP_SKINS, ShipSkinId } from './customization';
import { SHIP_ELEMENT_SIZE, getShipElementSprite } from './elements/ships';

/**
 * Synchronously warms procedural offscreen starfighter surfaces for all 5 hulls.
 */
export function preloadShipSprites(): void {
  for (const skin of SHIP_SKINS) {
    getShipElementSprite(skin.id);
  }
}

/**
 * Returns the cached procedural starfighter canvas surface synchronously.
 */
export function getShipSprite(skinId: ShipSkinId): HTMLCanvasElement | null {
  return getShipElementSprite(skinId);
}

export function getSpriteDimensions(sprite: CanvasImageSource): { width: number; height: number } {
  if (typeof HTMLCanvasElement !== 'undefined' && sprite instanceof HTMLCanvasElement) {
    return { width: sprite.width, height: sprite.height };
  }
  return { width: SHIP_ELEMENT_SIZE, height: SHIP_ELEMENT_SIZE };
}
