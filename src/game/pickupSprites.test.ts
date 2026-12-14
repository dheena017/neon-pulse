import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PICKUP_ELEMENT_IDS,
  PICKUP_ELEMENT_SIZE,
  drawProceduralPickupIcon,
} from './elements/pickups';
import {
  PickupSpriteId,
  arePickupSpritesReady,
  onPickupSpritesReady,
} from './pickupSprites';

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
    arc: noop,
    fill: noop,
    stroke: noop,
    fillRect: noop,
    fillText: noop,
    createRadialGradient: () => grad,
    createLinearGradient: () => grad,
    lineCap: 'round',
    lineJoin: 'round',
    lineWidth: 1,
    fillStyle: '',
    strokeStyle: '',
    font: '',
    textAlign: 'center',
    textBaseline: 'middle',
  } as unknown as CanvasRenderingContext2D;
}

test('procedural pickup elements define and render all 7 collectible icons synchronously', () => {
  const expected: PickupSpriteId[] = [
    'orb',
    'gold_orb',
    'powerup_shield',
    'powerup_slowmo',
    'powerup_multiplier',
    'powerup_magnet',
    'powerup_nova',
  ];

  assert.equal(PICKUP_ELEMENT_SIZE, 128);
  assert.deepEqual([...PICKUP_ELEMENT_IDS], expected);
  assert.equal(arePickupSpritesReady(), true);

  let readyCalled = false;
  const unsub = onPickupSpritesReady(() => {
    readyCalled = true;
  });
  assert.equal(readyCalled, true);
  unsub();

  const ctx = makeMockCtx();
  for (const id of expected) {
    assert.doesNotThrow(() => drawProceduralPickupIcon(ctx, id, 64));
  }
});
