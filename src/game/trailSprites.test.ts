import assert from 'node:assert/strict';
import test from 'node:test';
import { SHIP_SKINS, TRAIL_COLORS } from './customization';
import {
  GAME_ELEMENTS_REGISTRY,
  SHIP_ELEMENT_IDS,
  TRAIL_ELEMENT_IDS,
  drawProceduralShipHull,
  drawProceduralTrailSwoosh,
} from './elements';
import { TRAIL_MIP_HEIGHT, TRAIL_MIP_WIDTH, onTrailSpritesReady } from './trailSprites';

function makeMockCtx() {
  const noop = () => {};
  const grad = { addColorStop: noop };
  return {
    save: noop,
    restore: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    bezierCurveTo: noop,
    quadraticCurveTo: noop,
    arc: noop,
    fill: noop,
    stroke: noop,
    createRadialGradient: () => grad,
    createLinearGradient: () => grad,
    lineCap: 'round',
    lineJoin: 'round',
    lineWidth: 1,
    fillStyle: '',
    strokeStyle: '',
  } as unknown as CanvasRenderingContext2D;
}

test('all 5 ship hulls, 6 trails, 7 pickups, 6 enemies, and 20 overlords are registered procedurally', () => {
  assert.equal(SHIP_SKINS.length, 5);
  assert.equal(TRAIL_COLORS.length, 6);
  assert.deepEqual([...SHIP_ELEMENT_IDS], SHIP_SKINS.map((s) => s.id));
  assert.deepEqual([...TRAIL_ELEMENT_IDS], TRAIL_COLORS.map((t) => t.id));

  assert.equal(GAME_ELEMENTS_REGISTRY.ships.length, 5);
  assert.equal(GAME_ELEMENTS_REGISTRY.trails.length, 6);
  assert.equal(GAME_ELEMENTS_REGISTRY.pickups.length, 7);
  assert.equal(GAME_ELEMENTS_REGISTRY.enemies.length, 6);
  assert.equal(GAME_ELEMENTS_REGISTRY.overlords.length, 20);

  // Preserve 3:1 aspect ratio for smooth 60Hz rotated energy trails
  assert.equal(TRAIL_MIP_WIDTH / TRAIL_MIP_HEIGHT, 3);
});

test('procedural ship hulls and trail swooshes render cleanly without external image assets', () => {
  const ctx = makeMockCtx();

  for (const skin of SHIP_SKINS) {
    assert.doesNotThrow(() => drawProceduralShipHull(ctx, skin, 18));
    assert.doesNotThrow(() => drawProceduralShipHull(ctx, skin.id, 18, { isDashing: true }));
    assert.doesNotThrow(() => drawProceduralShipHull(ctx, skin.id, 18, { isDying: true }));
  }

  for (const trail of TRAIL_COLORS) {
    assert.doesNotThrow(() => drawProceduralTrailSwoosh(ctx, trail.id, 264, 88));
  }

  let notified = false;
  const unsub = onTrailSpritesReady(() => {
    notified = true;
  });
  assert.equal(notified, true);
  unsub();
});
