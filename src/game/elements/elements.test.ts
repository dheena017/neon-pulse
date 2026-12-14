import assert from 'node:assert/strict';
import test from 'node:test';
import { SHIP_SKINS, TRAIL_COLORS } from '../customization';
import {
  Entity,
  EntityKind,
  createSimulation,
  jumpSimulationToWave,
  spawnBossWave,
  spawnPulseZone,
} from '../engine';
import { renderArena } from '../renderer';
import {
  ARENA_EFFECT_ELEMENT_IDS,
  BOSS_ELEMENT_IDS,
  CATALOG_ENEMY_ELEMENT_IDS,
  ENEMY_ELEMENT_IDS,
  GAME_ELEMENTS_REGISTRY,
  PICKUP_ELEMENT_IDS,
  SHIP_ELEMENT_IDS,
  TRAIL_ELEMENT_IDS,
  drawEnemyEntity,
  drawEnemySilhouette,
  drawOverlordCore,
  drawOverlordCoreVisual,
  drawPickupEntity,
  drawPlayer,
  drawShipHull,
  warmElementCaches,
} from './index';

function makeTestEntity(id: number, kind: EntityKind, overrides: Partial<Entity> = {}): Entity {
  return {
    id,
    kind,
    x: 320,
    y: 260,
    vx: 100,
    vy: 40,
    r: 18,
    angle: 0.4,
    spin: 1.5,
    age: 0.4,
    grazed: false,
    phaseTimer: 0.5,
    ...overrides,
  };
}

function makeCanvasMockCtx() {
  const noop = () => {};
  const grad = { addColorStop: noop };
  return {
    save: noop,
    restore: noop,
    translate: noop,
    rotate: noop,
    scale: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    bezierCurveTo: noop,
    quadraticCurveTo: noop,
    arc: noop,
    ellipse: noop,
    rect: noop,
    clip: noop,
    fill: noop,
    stroke: noop,
    fillRect: noop,
    strokeRect: noop,
    fillText: noop,
    setLineDash: noop,
    drawImage: noop,
    createRadialGradient: () => grad,
    createLinearGradient: () => grad,
    lineCap: 'round',
    lineJoin: 'round',
    lineWidth: 1,
    lineDashOffset: 0,
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    imageSmoothingEnabled: true,
    imageSmoothingQuality: 'high',
    fillStyle: '',
    strokeStyle: '',
    font: '',
    textAlign: 'center',
    textBaseline: 'middle',
  } as unknown as CanvasRenderingContext2D;
}

test('GAME_ELEMENTS_REGISTRY registers all player, enemy, boss, pickup, and arena elements', () => {
  assert.deepEqual([...GAME_ELEMENTS_REGISTRY.player.ships], [...SHIP_ELEMENT_IDS]);
  assert.deepEqual([...GAME_ELEMENTS_REGISTRY.player.trails], [...TRAIL_ELEMENT_IDS]);
  assert.deepEqual([...GAME_ELEMENTS_REGISTRY.ships], SHIP_SKINS.map((s) => s.id));
  assert.deepEqual([...GAME_ELEMENTS_REGISTRY.trails], TRAIL_COLORS.map((t) => t.id));
  assert.deepEqual([...GAME_ELEMENTS_REGISTRY.pickups], [...PICKUP_ELEMENT_IDS]);
  assert.deepEqual([...GAME_ELEMENTS_REGISTRY.enemies], [...CATALOG_ENEMY_ELEMENT_IDS]);
  assert.deepEqual([...GAME_ELEMENTS_REGISTRY.enemyElements], [...ENEMY_ELEMENT_IDS]);
  assert.equal(GAME_ELEMENTS_REGISTRY.enemyElements.includes('splitter_shard'), true);
  assert.deepEqual([...GAME_ELEMENTS_REGISTRY.bosses], [...BOSS_ELEMENT_IDS]);
  assert.equal(GAME_ELEMENTS_REGISTRY.bosses.length, 20);
  assert.deepEqual([...GAME_ELEMENTS_REGISTRY.overlords], [...BOSS_ELEMENT_IDS]);
  assert.deepEqual([...GAME_ELEMENTS_REGISTRY.effects], [...ARENA_EFFECT_ELEMENT_IDS]);
  assert.doesNotThrow(() => warmElementCaches());
});

test('all enemy elements render across idle, telegraph, charge, and aura states', () => {
  const ctx = makeCanvasMockCtx();
  for (const kind of ENEMY_ELEMENT_IDS) {
    assert.doesNotThrow(() =>
      drawEnemySilhouette(ctx, kind, 200, 180, 18, 0.5, 1.25, {
        isTracking: true,
        isCharging: true,
        chargeRatio: 0.7,
        isTelegraph: true,
        showAuraField: true,
      })
    );
  }

  const entities: Entity[] = [
    makeTestEntity(1, 'lancer', { lancerState: 'telegraph', phaseTimer: 0.25 }),
    makeTestEntity(2, 'lancer', { lancerState: 'dash', phaseTimer: 0 }),
    makeTestEntity(3, 'stalker', {
      stalkerState: 'aim',
      blinkTargetX: 400,
      blinkTargetY: 300,
      phaseTimer: 0.4,
    }),
    makeTestEntity(4, 'stalker', { stalkerState: 'telegraph', phaseTimer: 0.2 }),
    makeTestEntity(5, 'splitter', { splitterState: 'charge', phaseTimer: 0.45 }),
    makeTestEntity(6, 'drifter'),
    makeTestEntity(7, 'seeker', { phaseTimer: 1.0 }),
    makeTestEntity(8, 'splitter_shard', { r: 10 }),
    makeTestEntity(9, 'vortex'),
  ];

  for (const entity of entities) {
    assert.doesNotThrow(() => drawEnemyEntity(ctx, entity, 2.5));
  }
});

test('all 20 boss overlord elements and combat arsenals render cleanly', () => {
  const ctx = makeCanvasMockCtx();
  for (const overlordId of BOSS_ELEMENT_IDS) {
    assert.doesNotThrow(() => drawOverlordCoreVisual(ctx, overlordId, 34, 1.8));
    assert.doesNotThrow(() =>
      drawOverlordCoreVisual(ctx, overlordId, 34, 1.8, { beamActive: true })
    );
  }

  const sim = createSimulation();
  sim.phase = 'playing';
  jumpSimulationToWave(sim, 100);
  spawnBossWave(sim, 100);
  sim.boss.beamActive = true;
  sim.boss.shockwave = {
    active: true,
    x: sim.boss.x,
    y: sim.boss.y,
    radius: 140,
    maxRadius: 420,
    speed: 220,
    color: '#38bdf8',
    hitPlayer: false,
  };
  sim.boss.sweep = {
    active: true,
    telegraph: false,
    y: 260,
    timer: 1,
    maxTimer: 2,
  };
  sim.boss.blinkTelegraphTimer = 0.4;
  sim.boss.blinkTargetX = 320;
  sim.boss.blinkTargetY = 240;

  assert.doesNotThrow(() => drawOverlordCore(ctx, sim, 3.2));
});

test('player, pickups, effects, and full renderArena compose cleanly across active gameplay states', () => {
  const ctx = makeCanvasMockCtx();
  const sim = createSimulation();
  sim.phase = 'playing';
  sim.elapsed = 1.2;
  sim.orbsCollected = 1;
  sim.trauma = 0.4;
  sim.flashAlpha = 0.2;
  sim.bestMarkerScore = 1000;
  sim.score = 650;
  sim.waveBannerTimer = 1.4;
  sim.waveBannerTitle = 'WAVE 1';
  sim.waveBannerSubtitle = 'TEST';
  sim.player.dashTimer = 0.1;
  sim.player.invulnTimer = 0.8;
  sim.activePowerUps.shieldTimer = 4;
  sim.activePowerUps.slowMoTimer = 3;
  sim.activePowerUps.multiplierTimer = 5;
  sim.activePowerUps.magnetTimer = 4;
  sim.rings[0].active = true;
  sim.rings[0].life = 0.25;
  sim.particles[0].active = true;
  sim.particles[0].vx = 120;
  sim.particles[0].life = 0.2;
  sim.popups[0].active = true;
  sim.popups[0].text = '+100';
  sim.popups[0].life = 0.5;

  spawnPulseZone(sim);
  let nextId = 100;
  for (const pickup of PICKUP_ELEMENT_IDS) {
    const entity = makeTestEntity(nextId++, pickup, { x: 420, y: 320, r: 14 });
    sim.entities.push(entity);
    assert.doesNotThrow(() => drawPickupEntity(ctx, entity, 1.5));
  }
  sim.entities.push(makeTestEntity(nextId++, 'drifter', { x: -20, y: 200, vx: 120, vy: 0 }));

  for (const skin of SHIP_SKINS) {
    for (const trail of TRAIL_COLORS) {
      assert.doesNotThrow(() =>
        drawShipHull(ctx, 21, skin, trail, { isDashing: true, time: 1.5 })
      );
      assert.doesNotThrow(() =>
        drawPlayer(ctx, sim, 1.5, { skinId: skin.id, trailId: trail.id })
      );
    }
  }

  assert.doesNotThrow(() =>
    renderArena(ctx, sim, 1500, { active: true, x: 800, y: 400 }, { skinId: 'pulse', trailId: 'cyan' })
  );
});
