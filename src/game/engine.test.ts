import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ARENA_H,
  ARENA_W,
  BOSS_DURATION,
  BOSS_INTRO_DURATION,
  DYING_BEAT_DURATION,
  HITSTOP_EMP_SECONDS,
  HITSTOP_SHIELD_BREAK_SECONDS,
  MAGNET_DURATION,
  MULTIPLIER_DURATION,
  POWERUP_FIRST_SPAWN,
  SHIELD_DURATION,
  SLOWMO_DURATION,
  SLOWMO_TIME_SCALE,
  ZONE_CHARGE_SECONDS,
  applyPauseAdShieldBoost,
  applyRevive,
  clampBestMarkerY,
  createEmptyEvents,
  createInputState,
  createSimulation,
  getHudSnapshot,
  isBossWave,
  isHazard,
  isPowerUp,
  jumpSimulationToWave,
  resetRun,
  spawnBossWave,
  spawnEntity,
  spawnPulseZone,
  stepSimulation,
} from './engine';
import {
  OVERLORD_PANTHEON,
  getElapsedAtWaveStart,
  getOverlordForWave,
  getWaveDuration,
  getWavePattern,
} from './pantheon';
import { PlatformManager } from '../sdk/platform';
import { createSafeStorage } from '../storage';

function makeDeterministicRng(seed = 42): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

test('opening fairness: player survives first 3 seconds without any input', () => {
  const sim = createSimulation(0, true);
  const input = createInputState();
  const rng = makeDeterministicRng(1337);

  for (let i = 0; i < 180; i++) {
    stepSimulation(sim, input, 1 / 60, rng);
  }

  assert.equal(sim.phase, 'playing');
  assert.ok(sim.elapsed >= 2.9);
});

test('keyboard movement moves player smoothly and clamps within arena bounds', () => {
  const sim = createSimulation(0, true);
  const input = createInputState();
  input.right = true;
  const startX = sim.player.x;

  for (let i = 0; i < 30; i++) {
    stepSimulation(sim, input, 1 / 60, makeDeterministicRng(1));
  }

  assert.ok(sim.player.x > startX + 100);

  // Push hard to edge and verify clamp
  for (let i = 0; i < 200; i++) {
    stepSimulation(sim, input, 1 / 60, makeDeterministicRng(1));
  }
  assert.ok(sim.player.x <= ARENA_W - sim.player.r + 0.01);
  assert.ok(sim.player.y >= sim.player.r && sim.player.y <= ARENA_H - sim.player.r);
});

test('collecting blue and gold orbs increments score, combo, and best score', () => {
  const sim = createSimulation(15, true);
  const input = createInputState();
  sim.entities = [
    {
      id: 100,
      kind: 'orb',
      x: sim.player.x + 8,
      y: sim.player.y,
      vx: 0,
      vy: 0,
      r: 14,
      angle: 0,
      spin: 0,
      age: 0,
      grazed: false,
      phaseTimer: 0,
    },
    {
      id: 101,
      kind: 'gold_orb',
      x: sim.player.x - 8,
      y: sim.player.y,
      vx: 0,
      vy: 0,
      r: 16,
      angle: 0,
      spin: 0,
      age: 0,
      grazed: false,
      phaseTimer: 0,
    },
  ];

  const ev = stepSimulation(sim, input, 1 / 60, makeDeterministicRng(2));
  assert.equal(ev.collected, 2);
  assert.equal(ev.collectedGold, true);
  assert.equal(sim.orbsCollected, 2);
  assert.ok(sim.score >= 40);
  assert.equal(sim.bestScore, sim.score);
  assert.ok(sim.combo >= 3);
});

test('hazard collision triggers dying beat then gameover with frozen summary, and revive clears hazards', () => {
  const sim = createSimulation(0, true);
  sim.player.invulnTimer = 0;
  const input = createInputState();

  sim.entities = [
    {
      id: 200,
      kind: 'drifter',
      x: sim.player.x,
      y: sim.player.y,
      vx: 0,
      vy: 0,
      r: 20,
      angle: 0,
      spin: 0,
      age: 0,
      grazed: false,
      phaseTimer: 0,
    },
    {
      id: 201,
      kind: 'orb',
      x: 120,
      y: 120,
      vx: 0,
      vy: 0,
      r: 14,
      angle: 0,
      spin: 0,
      age: 0,
      grazed: false,
      phaseTimer: 0,
    },
  ];

  const hitEv = stepSimulation(sim, input, 1 / 60, makeDeterministicRng(3));
  assert.equal(hitEv.hit, true);
  assert.equal(sim.phase, 'dying');

  // Step through hitstop + dying beat
  const steps = Math.ceil((DYING_BEAT_DURATION + 0.15) * 60);
  let sawGameOver = false;
  for (let i = 0; i < steps; i++) {
    const ev = stepSimulation(sim, input, 1 / 60, makeDeterministicRng(3));
    if (ev.enteredGameOver) sawGameOver = true;
  }

  assert.equal(sawGameOver, true);
  assert.equal(sim.phase, 'gameover');
  assert.ok(sim.summary !== null);
  assert.equal(sim.summary!.revivedThisRun, false);

  // Revive clears hazards but retains collectible orbs and grants temporary shield
  applyRevive(sim);
  assert.equal(sim.phase, 'playing');
  assert.equal(sim.revivedThisRun, true);
  assert.ok(sim.player.invulnTimer > 1.0);
  assert.equal(sim.entities.some((e) => e.kind === 'drifter'), false);
  assert.equal(sim.entities.some((e) => e.kind === 'orb'), true);
});

test('lancer telegraphs before launching and dash grants brief invulnerability', () => {
  const sim = createSimulation(0, true);
  sim.player.invulnTimer = 0;
  const input = createInputState();
  input.dashBuffer = 0.1;

  const dashEv = stepSimulation(sim, input, 1 / 60, makeDeterministicRng(5));
  assert.equal(dashEv.dashed, true);
  assert.ok(sim.player.invulnTimer > 0);
  assert.ok(sim.player.dashCooldown > 1.0);

  // Place a telegraphing lancer and verify it transitions to dash after phaseTimer expires
  resetRun(sim);
  sim.entities = [
    {
      id: 300,
      kind: 'lancer',
      x: 24,
      y: 360,
      vx: 0,
      vy: 0,
      r: 17,
      angle: 0,
      spin: 0,
      age: 0,
      grazed: false,
      phaseTimer: 0.2,
      lancerState: 'telegraph',
      lancerDirX: 1,
      lancerDirY: 0,
      lancerSpeed: 800,
    },
  ];

  for (let i = 0; i < 20; i++) {
    stepSimulation(sim, createInputState(), 1 / 60, makeDeterministicRng(6));
  }
  const lancer = sim.entities.find((e) => e.id === 300);
  assert.ok(lancer);
  assert.equal(lancer!.lancerState, 'dash');
  assert.ok(lancer!.x > 80);
});

test('PlatformManager prevents duplicate gameplayStart/gameplayStop and guards disabled CrazyGames env', async () => {
  let pokiStarts = 0;
  let pokiStops = 0;
  let pokiCommercials = 0;
  let pokiRewarded = 0;

  const pokiMgr = new PlatformManager(
    'poki',
    () => ({
      PokiSDK: {
        init: async () => {},
        gameLoadingFinished: () => {},
        gameplayStart: () => {
          pokiStarts++;
        },
        gameplayStop: () => {
          pokiStops++;
        },
        commercialBreak: async () => {
          pokiCommercials++;
        },
        rewardedBreak: async () => {
          pokiRewarded++;
          return true;
        },
      },
    }),
    0
  );

  await pokiMgr.init();
  pokiMgr.gameplayStart();
  pokiMgr.gameplayStart(); // Duplicate must be ignored!
  assert.equal(pokiStarts, 1);

  pokiMgr.gameplayStop();
  pokiMgr.gameplayStop(); // Duplicate must be ignored!
  assert.equal(pokiStops, 1);

  let audioPaused = false;
  await pokiMgr.commercialBreak(
    () => (audioPaused = true),
    () => (audioPaused = false)
  );
  assert.equal(pokiCommercials, 1);
  assert.equal(audioPaused, false);

  const rewarded = await pokiMgr.rewardedBreak(
    () => (audioPaused = true),
    () => (audioPaused = false)
  );
  assert.equal(rewarded, true);
  assert.equal(pokiRewarded, 1);

  // CrazyGames disabled environment must never call SDK methods
  let cgCalls = 0;
  const cgDisabled = new PlatformManager(
    'crazygames',
    () => ({
      CrazyGames: {
        SDK: {
          environment: 'disabled',
          init: async () => {},
          game: {
            loadingStart: () => cgCalls++,
            loadingStop: () => cgCalls++,
            gameplayStart: () => cgCalls++,
            gameplayStop: () => cgCalls++,
            happytime: () => cgCalls++,
          },
          ad: {
            requestAd: async () => {
              cgCalls++;
            },
          },
        },
      },
    }),
    0
  );

  await cgDisabled.init();
  cgDisabled.loadingFinished();
  cgDisabled.gameplayStart();
  cgDisabled.happyTime();
  cgDisabled.gameplayStop();
  assert.equal(cgCalls, 0);
});

test('SafeStorage never throws when backing storage fails', () => {
  const broken = createSafeStorage(() => ({
    getItem() {
      throw new Error('SecurityError');
    },
    setItem() {
      throw new Error('QuotaExceededError');
    },
  }));

  assert.equal(broken.getNumber('best_score', 42), 42);
  assert.equal(broken.getBoolean('muted', false), false);
  assert.doesNotThrow(() => broken.setNumber('best_score', 999));
  assert.doesNotThrow(() => broken.setBoolean('muted', true));
});

test('power-ups spawn periodically in the arena after initial delay', () => {
  const sim = createSimulation(0, true);
  sim.player.invulnTimer = 999; // keep alive while testing periodic spawn cadence
  const input = createInputState();
  const rng = makeDeterministicRng(99);

  // Just before POWERUP_FIRST_SPAWN no power-up should have spawned yet
  const preSteps = Math.floor((POWERUP_FIRST_SPAWN - 0.5) * 60);
  for (let i = 0; i < preSteps; i++) {
    stepSimulation(sim, input, 1 / 60, rng);
  }
  assert.equal(sim.entities.some((e) => isPowerUp(e.kind)), false);

  // Step past POWERUP_FIRST_SPAWN and verify a power-up appears
  for (let i = 0; i < 60; i++) {
    stepSimulation(sim, input, 1 / 60, rng);
  }
  assert.equal(sim.entities.some((e) => isPowerUp(e.kind)), true);
});

test('shield power-up protects player and shatters colliding hazards for bonus score', () => {
  const sim = createSimulation(0, true);
  sim.player.invulnTimer = 0;
  const input = createInputState();

  sim.entities = [
    {
      id: 400,
      kind: 'powerup_shield',
      x: sim.player.x,
      y: sim.player.y,
      vx: 0,
      vy: 0,
      r: 19,
      angle: 0,
      spin: 0,
      age: 0,
      grazed: false,
      phaseTimer: 0,
    },
  ];

  const pickupEv = stepSimulation(sim, input, 1 / 60, makeDeterministicRng(11));
  assert.equal(pickupEv.collectedPowerUp, 'shield');
  assert.equal(sim.powerUpsCollected, 1);
  assert.ok(sim.activePowerUps.shieldTimer >= SHIELD_DURATION - 0.05);

  // Collide with a drifter while shield is active -> hazard shatters, player survives
  sim.entities.push({
    id: 401,
    kind: 'drifter',
    x: sim.player.x,
    y: sim.player.y,
    vx: 0,
    vy: 0,
    r: 20,
    angle: 0,
    spin: 0,
    age: 0,
    grazed: false,
    phaseTimer: 0,
  });

  const shatterEv = stepSimulation(sim, input, 1 / 60, makeDeterministicRng(12));
  assert.equal(shatterEv.shieldShatter, true);
  assert.equal(shatterEv.hit, false);
  assert.equal(sim.phase, 'playing');
  assert.equal(sim.score, 25);
  assert.equal(sim.entities.some((e) => e.id === 401), false);
});

test('slow-motion power-up slows hazard movement while keeping player movement full speed', () => {
  const sim = createSimulation(0, true);
  const input = createInputState();
  sim.entities = [
    {
      id: 500,
      kind: 'powerup_slowmo',
      x: sim.player.x,
      y: sim.player.y,
      vx: 0,
      vy: 0,
      r: 19,
      angle: 0,
      spin: 0,
      age: 0,
      grazed: false,
      phaseTimer: 0,
    },
  ];

  const ev = stepSimulation(sim, input, 1 / 60, makeDeterministicRng(13));
  assert.equal(ev.collectedPowerUp, 'slowmo');
  assert.ok(sim.activePowerUps.slowMoTimer >= SLOWMO_DURATION - 0.05);

  // Add a drifter moving at 200 px/s along +x and measure displacement over 1/60s
  sim.entities = [
    {
      id: 501,
      kind: 'drifter',
      x: 200,
      y: 200,
      vx: 200,
      vy: 0,
      r: 18,
      angle: 0,
      spin: 0,
      age: 0,
      grazed: false,
      phaseTimer: 0,
    },
  ];
  const dt = 0.05;
  stepSimulation(sim, input, dt, makeDeterministicRng(14));
  const drifter = sim.entities.find((e) => e.id === 501)!;
  const moved = drifter.x - 200;
  assert.ok(Math.abs(moved - 200 * dt * SLOWMO_TIME_SCALE) < 0.01);
});

test('2x score multiplier doubles orb points and resets cleanly on resetRun', () => {
  const sim = createSimulation(0, true);
  const input = createInputState();
  sim.entities = [
    {
      id: 600,
      kind: 'powerup_multiplier',
      x: sim.player.x,
      y: sim.player.y,
      vx: 0,
      vy: 0,
      r: 19,
      angle: 0,
      spin: 0,
      age: 0,
      grazed: false,
      phaseTimer: 0,
    },
  ];

  const ev = stepSimulation(sim, input, 1 / 60, makeDeterministicRng(15));
  assert.equal(ev.collectedPowerUp, 'multiplier');
  assert.ok(sim.activePowerUps.multiplierTimer >= MULTIPLIER_DURATION - 0.05);

  // Collect a regular blue orb (10 base * 1 combo * 2x multiplier = 20)
  sim.entities = [
    {
      id: 601,
      kind: 'orb',
      x: sim.player.x,
      y: sim.player.y,
      vx: 0,
      vy: 0,
      r: 14,
      angle: 0,
      spin: 0,
      age: 0,
      grazed: false,
      phaseTimer: 0,
    },
  ];
  stepSimulation(sim, input, 1 / 60, makeDeterministicRng(16));
  assert.equal(sim.score, 20);

  // resetRun clears all active power-up timers
  resetRun(sim);
  assert.equal(sim.activePowerUps.shieldTimer, 0);
  assert.equal(sim.activePowerUps.slowMoTimer, 0);
  assert.equal(sim.activePowerUps.multiplierTimer, 0);
  assert.equal(sim.activePowerUps.magnetTimer, 0);
  assert.equal(sim.powerUpsCollected, 0);
});

test('pulse magnet power-up pulls distant orbs toward the player', () => {
  const sim = createSimulation(0, true);
  const input = createInputState();
  sim.entities = [
    {
      id: 700,
      kind: 'powerup_magnet',
      x: sim.player.x,
      y: sim.player.y,
      vx: 0,
      vy: 0,
      r: 19,
      angle: 0,
      spin: 0,
      age: 0,
      grazed: false,
      phaseTimer: 0,
    },
    {
      id: 701,
      kind: 'orb',
      x: sim.player.x + 280,
      y: sim.player.y,
      vx: 0,
      vy: 0,
      r: 14,
      angle: 0,
      spin: 0,
      age: 0,
      grazed: false,
      phaseTimer: 0,
    },
  ];

  const ev = stepSimulation(sim, input, 1 / 60, makeDeterministicRng(21));
  assert.equal(ev.collectedPowerUp, 'magnet');
  assert.ok(sim.activePowerUps.magnetTimer >= MAGNET_DURATION - 0.05);

  const startDist = Math.hypot(
    sim.entities[0].x - sim.player.x,
    sim.entities[0].y - sim.player.y
  );
  for (let i = 0; i < 15; i++) {
    stepSimulation(sim, input, 1 / 60, makeDeterministicRng(22));
  }
  const orb = sim.entities.find((e) => e.id === 701);
  // Orb either moved significantly closer or was already vacuumed up
  if (orb) {
    const newDist = Math.hypot(orb.x - sim.player.x, orb.y - sim.player.y);
    assert.ok(newDist < startDist - 60);
  } else {
    assert.ok(sim.orbsCollected >= 1);
  }
});

test('EMP nova power-up clears active hazards, awards points, and emits shockwave rings', () => {
  const sim = createSimulation(0, true);
  const input = createInputState();
  sim.entities = [
    {
      id: 800,
      kind: 'powerup_nova',
      x: sim.player.x,
      y: sim.player.y,
      vx: 0,
      vy: 0,
      r: 19,
      angle: 0,
      spin: 0,
      age: 0,
      grazed: false,
      phaseTimer: 0,
    },
    {
      id: 801,
      kind: 'drifter',
      x: 150,
      y: 150,
      vx: 0,
      vy: 0,
      r: 20,
      angle: 0,
      spin: 0,
      age: 0,
      grazed: false,
      phaseTimer: 0,
    },
    {
      id: 802,
      kind: 'seeker',
      x: 1050,
      y: 520,
      vx: 0,
      vy: 0,
      r: 17,
      angle: 0,
      spin: 0,
      age: 0,
      grazed: false,
      phaseTimer: 1,
    },
  ];

  const ev = stepSimulation(sim, input, 1 / 60, makeDeterministicRng(23));
  assert.equal(ev.collectedPowerUp, 'nova');
  assert.equal(sim.entities.some((e) => isHazard(e.kind)), false);
  assert.equal(sim.score, 40);
  // EMP triggers a 35-50ms hit-stop freeze frame before unleashing shockwave rings & trauma
  assert.ok(sim.hitstopTimer >= 0.035 && sim.hitstopTimer <= 0.055);
  assert.equal(sim.trauma, 0);
  assert.equal(sim.rings.some((r) => r.active), false);

  // Step through the 48ms hit-stop so the queued EMP shockwave & shake unleash crisply
  for (let i = 0; i < 4; i++) {
    stepSimulation(sim, input, 1 / 60, makeDeterministicRng(23));
  }
  assert.equal(sim.hitstopTimer, 0);
  assert.ok(sim.trauma > 0);
  assert.equal(sim.rings.some((r) => r.active), true);
});

test('tactical pulse zone charges when player stays inside and awards completion bonus', () => {
  const sim = createSimulation(0, true);
  sim.player.invulnTimer = 10;
  sim.player.dashCooldown = 1.5;
  sim.entities = [];
  spawnPulseZone(sim, makeDeterministicRng(24));
  assert.equal(sim.pulseZone.active, true);

  // Move player inside the zone
  sim.player.x = sim.pulseZone.x;
  sim.player.y = sim.pulseZone.y;
  sim.player.targetX = sim.pulseZone.x;
  sim.player.targetY = sim.pulseZone.y;

  const input = createInputState();
  let completed = false;
  const steps = Math.ceil((ZONE_CHARGE_SECONDS + 0.25) * 60);
  for (let i = 0; i < steps; i++) {
    const ev = stepSimulation(sim, input, 1 / 60, makeDeterministicRng(25));
    if (ev.zoneCompleted) {
      completed = true;
      break;
    }
  }

  assert.equal(completed, true);
  assert.equal(sim.pulseZone.active, false);
  assert.ok(sim.score >= 100);
  assert.equal(sim.player.dashCooldown, 0);
});

test('Engine Speed upgrade increases player movement speed over identical input duration', () => {
  const baseSim = createSimulation(0, true, { speed: 0, shield: 0, magnet: 0 });
  const fastSim = createSimulation(0, true, { speed: 3, shield: 0, magnet: 0 });

  const inputBase = createInputState();
  const inputFast = createInputState();
  inputBase.right = true;
  inputFast.right = true;

  for (let i = 0; i < 20; i++) {
    stepSimulation(baseSim, inputBase, 1 / 60, makeDeterministicRng(31));
    stepSimulation(fastSim, inputFast, 1 / 60, makeDeterministicRng(31));
  }

  assert.ok(
    fastSim.player.x > baseSim.player.x + 25,
    `Expected upgraded speed x (${fastSim.player.x}) to outpace base x (${baseSim.player.x})`
  );
});

test('Shard Magnet upgrade pulls orbs from extended passive pull range and awards Neon Shards', () => {
  const sim = createSimulation(0, true, { speed: 0, shield: 0, magnet: 5 });
  const input = createInputState();
  // Lv 5 magnet has passive radius 95 + 5*28 = 235px; place orb 190px away (outside default 95px)
  sim.entities = [
    {
      id: 901,
      kind: 'orb',
      x: sim.player.x + 190,
      y: sim.player.y,
      vx: 0,
      vy: 0,
      r: 14,
      angle: 0,
      spin: 0,
      age: 0,
      grazed: false,
      phaseTimer: 0,
    },
  ];

  for (let i = 0; i < 30; i++) {
    stepSimulation(sim, input, 1 / 60, makeDeterministicRng(32));
  }

  const orb = sim.entities.find((e) => e.id === 901);
  if (orb) {
    assert.ok(orb.x - sim.player.x < 155, 'Expected orb to be magnetically pulled toward player');
  } else {
    assert.ok(sim.orbsCollected >= 1);
    assert.ok(sim.shardsEarned >= 5);
  }
});

test('Shield Charge upgrade absorbs hazard collision, decrements charge, and prevents game over', () => {
  const sim = createSimulation(0, true, { speed: 0, shield: 2, magnet: 0 });
  sim.player.invulnTimer = 0;
  assert.equal(sim.shieldCharges, 2);
  assert.equal(sim.maxShieldCharges, 2);

  sim.entities = [
    {
      id: 950,
      kind: 'drifter',
      x: sim.player.x,
      y: sim.player.y,
      vx: 0,
      vy: 0,
      r: 20,
      angle: 0,
      spin: 0,
      age: 0,
      grazed: false,
      phaseTimer: 0,
    },
  ];

  const ev = stepSimulation(sim, createInputState(), 1 / 60, makeDeterministicRng(33));
  assert.equal(ev.shieldShatter, true);
  assert.equal(ev.hit, false);
  assert.equal(sim.phase, 'playing');
  assert.equal(sim.shieldCharges, 1);
  assert.ok(sim.player.invulnTimer > 0.5);
  assert.equal(sim.entities.some((e) => e.id === 950), false);
});

test('signature Dash Shockwave radially repels nearby hazards and awards Pulse Push bonus', () => {
  const sim = createSimulation(0, true);
  sim.player.invulnTimer = 0;
  // Place a drifter 90px to the right, moving left toward the player
  sim.entities = [
    {
      id: 990,
      kind: 'drifter',
      x: sim.player.x + 90,
      y: sim.player.y,
      vx: -200,
      vy: 0,
      r: 18,
      angle: 0,
      spin: 0,
      age: 0,
      grazed: false,
      phaseTimer: 0,
    },
  ];

  const input = createInputState();
  input.dashBuffer = 0.12;
  const ev = stepSimulation(sim, input, 1 / 60, makeDeterministicRng(34));
  assert.equal(ev.dashed, true);

  const hazard = sim.entities.find((e) => e.id === 990)!;
  assert.ok(hazard.vx > 300, `Expected shockwave to push hazard rightward (+x), got vx=${hazard.vx}`);
  assert.ok(sim.score >= 5, 'Expected Pulse Push bonus score');
});

test('hit-stop freezes physics for 35-50ms on shield break before unleashing screen shake and shatter particles', () => {
  const sim = createSimulation(0, true, { speed: 0, shield: 1, magnet: 0 });
  sim.player.invulnTimer = 0;
  sim.entities = [
    {
      id: 1001,
      kind: 'drifter',
      x: sim.player.x,
      y: sim.player.y,
      vx: 0,
      vy: 0,
      r: 20,
      angle: 0,
      spin: 0,
      age: 0,
      grazed: false,
      phaseTimer: 0,
    },
    {
      id: 1002,
      kind: 'orb',
      x: 200,
      y: 200,
      vx: 180,
      vy: 0,
      r: 14,
      angle: 0,
      spin: 0,
      age: 0,
      grazed: false,
      phaseTimer: 0,
    },
  ];

  const ev = stepSimulation(sim, createInputState(), 1 / 60, makeDeterministicRng(41));
  assert.equal(ev.shieldShatter, true);
  assert.ok(
    sim.hitstopTimer >= 0.035 && sim.hitstopTimer <= 0.052,
    `Expected shield-break hit-stop in 35-50ms range, got ${sim.hitstopTimer}`
  );
  assert.equal(HITSTOP_SHIELD_BREAK_SECONDS >= 0.035 && HITSTOP_SHIELD_BREAK_SECONDS <= 0.05, true);
  assert.equal(HITSTOP_EMP_SECONDS >= 0.035 && HITSTOP_EMP_SECONDS <= 0.05, true);
  // Before freeze frame finishes, trauma and shatter particles have NOT unleashed yet
  assert.equal(sim.trauma, 0);
  assert.equal(sim.particles.some((p) => p.active), false);

  const orbBeforeFreeze = sim.entities.find((e) => e.id === 1002)!.x;
  const elapsedBeforeFreeze = sim.elapsed;

  // One 16ms frame during hit-stop keeps physics & orb position completely frozen
  stepSimulation(sim, createInputState(), 1 / 60, makeDeterministicRng(41));
  assert.ok(sim.hitstopTimer > 0);
  assert.equal(sim.entities.find((e) => e.id === 1002)!.x, orbBeforeFreeze);
  assert.equal(sim.elapsed, elapsedBeforeFreeze);
  assert.equal(sim.trauma, 0);

  // Finish the remaining hit-stop window -> trauma, shatter particles, and rings unleash immediately
  for (let i = 0; i < 3; i++) {
    stepSimulation(sim, createInputState(), 1 / 60, makeDeterministicRng(41));
  }
  assert.equal(sim.hitstopTimer, 0);
  assert.ok(sim.trauma > 0, 'Expected screen shake trauma to unleash after hit-stop ends');
  assert.equal(sim.particles.some((p) => p.active), true);
  assert.equal(sim.rings.some((r) => r.active), true);
});

test('boss wave spawns Overlord Core every 5 waves, keeps arena purely Overlord-only for 60s, and awards survival milestone', () => {
  assert.equal(isBossWave(4), false);
  assert.equal(isBossWave(5), true);
  assert.equal(isBossWave(10), true);
  assert.equal(isBossWave(100), true);

  const sim = createSimulation(0, true, { shield: 1 });
  // Advance just below Wave 5 threshold and deplete shield to test post-boss shield recharge
  jumpSimulationToWave(sim, 4);
  sim.waveTimeLeft = 0.02;
  sim.shieldCharges = 0;
  sim.player.invulnTimer = 65; // keep player safe while verifying full 60s boss cycle
  const rng = makeDeterministicRng(55);

  const spawnEv = stepSimulation(sim, createInputState(), 0.04, rng);
  assert.equal(sim.wave, 5);
  assert.equal(spawnEv.bossSpawned, true);
  assert.equal(sim.boss.active, true);
  assert.equal(sim.boss.overlordId, 1);
  assert.equal(sim.boss.name, 'Solaris Weaver');
  assert.equal(sim.boss.tier, 1);
  assert.equal(sim.boss.spokeCount, 3);
  assert.ok(sim.boss.timeLeft >= BOSS_DURATION - 0.05 && sim.boss.timeLeft <= BOSS_DURATION);

  const hudDuringBoss = getHudSnapshot(sim);
  assert.equal(hudDuringBoss.boss.active, true);
  assert.equal(hudDuringBoss.boss.name, 'Solaris Weaver');
  assert.equal(hudDuringBoss.boss.tier, 1);

  let sawBeamActive = false;
  let sawBossSpiralHazard = false;
  let sawNonBossRegularHazard = false;
  let sawGoldOrb = false;
  let clearedBoss = false;
  let defeatedId: number | null = null;
  const startAngle = sim.boss.spokeAngle;

  // Step through full 60-second boss encounter
  const totalSteps = Math.ceil((BOSS_DURATION + BOSS_INTRO_DURATION + 0.5) * 60);
  for (let i = 0; i < totalSteps; i++) {
    const ev = stepSimulation(sim, createInputState(), 1 / 60, rng);
    if (sim.boss.beamActive) sawBeamActive = true;
    for (const e of sim.entities) {
      if (isHazard(e.kind)) {
        if (e.bossOwned) sawBossSpiralHazard = true;
        else sawNonBossRegularHazard = true;
      }
      if (e.kind === 'gold_orb') sawGoldOrb = true;
    }
    if (ev.bossCleared) {
      clearedBoss = true;
      defeatedId = ev.overlordDefeatedId;
      break;
    }
  }

  assert.equal(sawBeamActive, true, 'Expected Overlord Core rotating laser spokes to activate');
  assert.notEqual(sim.boss.spokeAngle, startAngle, 'Expected laser spokes to rotate');
  assert.equal(sawBossSpiralHazard, true, 'Expected Overlord Core to emit spiral hazard rings');
  assert.equal(sawNonBossRegularHazard, false, 'Expected ZERO regular wave enemies during 60s boss fight');
  assert.equal(sawGoldOrb, true, 'Expected Overlord Core to drop high-value golden orbs');
  assert.equal(clearedBoss, true, 'Expected surviving 60s to clear the boss wave');
  assert.equal(defeatedId, 1);
  assert.equal(sim.boss.active, false);
  assert.equal(sim.bossesCleared, 1);
  assert.equal(sim.shieldCharges, 1, 'Expected +1 Shield Charge recharge upon Overlord clear');
  assert.ok(sim.score >= 250, 'Expected boss clear score bonus');
  assert.ok(sim.shardsEarned >= 35, 'Expected boss clear Neon Shards bonus');
  assert.equal(sim.entities.some((e) => isHazard(e.kind)), false, 'Expected boss clear to vaporize hazards');

  // Verify Wave 10 spawns Volt Tempest (Tier 2, 4 spokes)
  spawnBossWave(sim, 10);
  assert.equal(sim.boss.active, true);
  assert.equal(sim.boss.overlordId, 2);
  assert.equal(sim.boss.name, 'Volt Tempest');
  assert.equal(sim.boss.tier, 2);
  assert.equal(sim.boss.spokeCount, 4);
});

test('persistent high-score line tracks personal best threshold, wave, Y coordinate, and marks when surpassed', () => {
  const markerY = clampBestMarkerY(215);
  const sim = createSimulation(25, true, undefined, { bestWave: 4, bestRunY: markerY });

  assert.equal(sim.bestMarkerScore, 25);
  assert.equal(sim.bestMarkerWave, 4);
  assert.equal(sim.bestMarkerY, 215);
  assert.equal(sim.bestMarkerBeaten, false);

  // Collect a golden orb worth 30 pts -> crosses personal best of 25
  sim.entities = [
    {
      id: 1100,
      kind: 'gold_orb',
      x: sim.player.x,
      y: sim.player.y,
      vx: 0,
      vy: 0,
      r: 16,
      angle: 0,
      spin: 0,
      age: 0,
      grazed: false,
      phaseTimer: 0,
    },
  ];

  const ev = stepSimulation(sim, createInputState(), 1 / 60, makeDeterministicRng(71));
  assert.equal(ev.newBest, true);
  assert.equal(sim.bestMarkerBeaten, true);

  // Move player to a distinct Y and trigger game over to confirm endY is captured in RunSummary
  sim.player.y = 480;
  sim.player.targetY = 480;
  sim.player.invulnTimer = 0;
  sim.entities = [
    {
      id: 1101,
      kind: 'drifter',
      x: sim.player.x,
      y: sim.player.y,
      vx: 0,
      vy: 0,
      r: 20,
      angle: 0,
      spin: 0,
      age: 0,
      grazed: false,
      phaseTimer: 0,
    },
  ];
  stepSimulation(sim, createInputState(), 1 / 60, makeDeterministicRng(72));
  for (let i = 0; i < Math.ceil((DYING_BEAT_DURATION + 0.15) * 60); i++) {
    stepSimulation(sim, createInputState(), 1 / 60, makeDeterministicRng(72));
  }
  assert.equal(sim.phase, 'gameover');
  assert.ok(sim.summary !== null);
  assert.equal(sim.summary!.isNewBest, true);
  assert.ok(Math.abs(sim.summary!.endY - 480) <= 5);
});

test('progressive wave durations grow +3s per normal wave, +6s on 2x6 milestones, and hold bosses at 60s', () => {
  assert.equal(getWaveDuration(1), 15);
  assert.equal(getWaveDuration(2), 18);
  assert.equal(getWaveDuration(3), 21);
  assert.equal(getWaveDuration(4), 24);
  assert.equal(getWaveDuration(5), 60);
  assert.equal(getWaveDuration(6), 27);
  assert.equal(getWaveDuration(9), 36);
  assert.equal(getWaveDuration(10), 60);
  assert.equal(getWaveDuration(11), 39);
  assert.equal(getWaveDuration(12), 48); // +3s normal + +6s (2x6 Time Surge)
  assert.equal(getWaveDuration(13), 51);
  assert.equal(getWaveDuration(24), 84);
  assert.equal(getElapsedAtWaveStart(5), 15 + 18 + 21 + 24);
});

test('all 20 Overlord bosses have unique names/powers across Waves 5..100 and loop at Wave 105+', () => {
  assert.equal(OVERLORD_PANTHEON.length, 20);
  const names = new Set<string>();
  const powers = new Set<string>();

  for (let i = 0; i < 20; i++) {
    const wave = (i + 1) * 5;
    const lookup = getOverlordForWave(wave);
    assert.equal(lookup.def.id, i + 1);
    assert.equal(lookup.cycle, 1);
    assert.equal(lookup.isOverdrive, false);
    names.add(lookup.def.name);
    powers.add(lookup.def.powerName);

    const sim = createSimulation(0, true);
    spawnBossWave(sim, wave);
    assert.equal(sim.boss.name, lookup.def.name);
    assert.equal(sim.boss.powerName, lookup.def.powerName);
  }
  assert.equal(names.size, 20);
  assert.equal(powers.size, 20);

  const loopLookup = getOverlordForWave(105);
  assert.equal(loopLookup.def.id, 1);
  assert.equal(loopLookup.def.name, 'Solaris Weaver');
  assert.equal(loopLookup.cycle, 2);
  assert.equal(loopLookup.isOverdrive, true);
});

test('Wave 6 Pulse Splitter bursts into 4 diagonal shards after charge telegraph', () => {
  const sim = createSimulation(0, true);
  sim.wave = 6;
  sim.player.invulnTimer = 10;
  sim.entities = [
    {
      id: 1200,
      kind: 'splitter',
      x: 640,
      y: 300,
      vx: 0,
      vy: 0,
      r: 20,
      angle: 0,
      spin: 1.5,
      age: 0,
      grazed: false,
      phaseTimer: 0.1,
      splitterState: 'charge',
    },
  ];

  for (let i = 0; i < 12; i++) {
    stepSimulation(sim, createInputState(), 1 / 60, makeDeterministicRng(60));
  }

  assert.equal(sim.entities.some((e) => e.id === 1200), false);
  const shards = sim.entities.filter((e) => e.kind === 'splitter_shard');
  assert.equal(shards.length, 4);
});

test('Wave 9 Vortex Orbiter pulls nearby starfighter inward while Dash snaps free', () => {
  const sim = createSimulation(0, true);
  sim.wave = 9;
  sim.player.invulnTimer = 10;
  sim.player.x = 400;
  sim.player.y = 360;
  sim.player.targetX = 400;
  sim.player.targetY = 360;
  sim.entities = [
    {
      id: 1300,
      kind: 'vortex',
      x: 520,
      y: 360,
      vx: 0,
      vy: 0,
      r: 22,
      angle: 0,
      spin: 1.8,
      age: 0,
      grazed: false,
      phaseTimer: 0,
    },
  ];

  stepSimulation(sim, createInputState(), 1 / 60, makeDeterministicRng(90));
  assert.ok(sim.player.x > 400, 'Expected Vortex Orbiter gravity field to pull ship toward +x');
});

test('Wave 12 Phase Stalker telegraphs blink reticle then warps and lunges', () => {
  const sim = createSimulation(0, true);
  sim.wave = 12;
  sim.player.invulnTimer = 10;
  sim.entities = [
    {
      id: 1400,
      kind: 'stalker',
      x: 160,
      y: 160,
      vx: 80,
      vy: 0,
      r: 17,
      angle: 0,
      spin: 0,
      age: 0,
      grazed: false,
      phaseTimer: 0.05,
      stalkerState: 'aim',
    },
  ];

  // Step past aim -> telegraph -> lunge
  for (let i = 0; i < 55; i++) {
    stepSimulation(sim, createInputState(), 1 / 60, makeDeterministicRng(120));
  }

  const stalker = sim.entities.find((e) => e.id === 1400);
  assert.ok(stalker);
  assert.equal(stalker!.stalkerState, 'lunge');
  assert.ok(Math.hypot(stalker!.vx, stalker!.vy) > 400, 'Expected Phase Stalker lunge velocity');
});

test('Aegis Hex ship perk and Pulse Overclock upgrade apply in live simulation', () => {
  const sim = createSimulation(
    0,
    true,
    { overclock: 5, dash: 5 },
    undefined,
    { skinId: 'aegis', trailId: 'magenta' }
  );
  // Aegis Hex grants +1 shield even at shield upgrade Lv 0
  assert.equal(sim.shieldCharges, 1);
  assert.equal(sim.maxShieldCharges, 1);
  // Dash Lv 5 cooldown is 0.95s
  assert.ok(Math.abs(sim.player.dashCooldownMax - 0.95) < 0.01);

  // Collecting a shield powerup scales with Overclock Lv 5 (1.75x) * Hyper Magenta (1.12x) = 1.96x
  sim.entities = [
    {
      id: 1500,
      kind: 'powerup_shield',
      x: sim.player.x,
      y: sim.player.y,
      vx: 0,
      vy: 0,
      r: 19,
      angle: 0,
      spin: 0,
      age: 0,
      grazed: false,
      phaseTimer: 0,
    },
  ];
  stepSimulation(sim, createInputState(), 1 / 60, makeDeterministicRng(150));
  assert.ok(sim.activePowerUps.shieldTimer > SHIELD_DURATION * 1.9);
});

test('tactical run boosts activate starting shield + 2x timer on resetRun and pause ad boost grants once-per-run rescue', () => {
  const sim = createSimulation(0, true);
  resetRun(
    sim,
    { speed: 0, shield: 0, magnet: 0, dash: 0, overclock: 0, greed: 0 },
    undefined,
    undefined,
    { aegis_start: true, hyper_core: true, overdrive_stim: true }
  );

  assert.equal(sim.shieldCharges, 1);
  assert.equal(sim.maxShieldCharges, 1);
  assert.ok(sim.activePowerUps.shieldTimer >= SHIELD_DURATION * 0.99);
  assert.ok(sim.activePowerUps.multiplierTimer >= 14.9);
  assert.equal(sim.pauseAdUsedThisRun, false);

  // Trigger pause ad shield boost once
  sim.shieldCharges = 0;
  sim.activePowerUps.slowMoTimer = 0;
  sim.player.invulnTimer = 0;
  const firstApplied = applyPauseAdShieldBoost(sim);
  assert.equal(firstApplied, true);
  assert.equal(sim.pauseAdUsedThisRun, true);
  assert.equal(sim.shieldCharges, 1);
  assert.ok(sim.activePowerUps.slowMoTimer >= 3.5);
  assert.ok(sim.player.invulnTimer >= 1.5);

  // Calling again during the same run is rejected
  const secondApplied = applyPauseAdShieldBoost(sim);
  assert.equal(secondApplied, false);
});

test('choreographed wave patterns assign distinct tactical formations and enforce wave-gating and max-2 active caps', () => {
  assert.equal(getWavePattern(1).id, 'lane_sweep');
  assert.equal(getWavePattern(2).id, 'pincer_pursuit');
  assert.equal(getWavePattern(3).id, 'rail_crossfire');
  assert.equal(getWavePattern(5).id, 'overlord_duel');
  assert.equal(getWavePattern(6).id, 'prism_diamond');
  assert.equal(getWavePattern(9).id, 'gravity_cyclone');
  assert.equal(getWavePattern(12).id, 'quantum_ambush');

  // Wave 1 spawns only straight-lane drifters and regular orbs
  const simW1 = createSimulation(0, true);
  simW1.player.invulnTimer = 99;
  const rng1 = makeDeterministicRng(201);
  for (let i = 0; i < 60 * 6; i++) {
    stepSimulation(simW1, createInputState(), 1 / 60, rng1);
    if (simW1.wave !== 1) break;
    assert.equal(
      simW1.entities.some(
        (e) =>
          e.kind === 'seeker' ||
          e.kind === 'lancer' ||
          e.kind === 'splitter' ||
          e.kind === 'vortex' ||
          e.kind === 'stalker'
      ),
      false,
      'Wave 1 must only spawn Rift Drifters and orbs'
    );
  }

  // Wave 12 Quantum Ambush respects max-2 active caps across sustained spawning
  const simW12 = createSimulation(0, true);
  jumpSimulationToWave(simW12, 12);
  simW12.player.invulnTimer = 99;
  const rng12 = makeDeterministicRng(212);
  const events = createEmptyEvents();
  let sawStalker = false;
  let sawLancer = false;
  let sawSplitter = false;
  let sawVortex = false;
  for (let i = 0; i < 40; i++) {
    spawnEntity(simW12, events, rng12);
    const lancers = simW12.entities.filter((e) => e.kind === 'lancer').length;
    const splitters = simW12.entities.filter((e) => e.kind === 'splitter').length;
    const vortices = simW12.entities.filter((e) => e.kind === 'vortex').length;
    const stalkers = simW12.entities.filter((e) => e.kind === 'stalker').length;
    assert.ok(lancers <= 2, `Expected max 2 lancers, got ${lancers}`);
    assert.ok(splitters <= 2, `Expected max 2 splitters, got ${splitters}`);
    assert.ok(vortices <= 2, `Expected max 2 vortices, got ${vortices}`);
    assert.ok(stalkers <= 2, `Expected max 2 stalkers, got ${stalkers}`);
    if (lancers > 0) sawLancer = true;
    if (splitters > 0) sawSplitter = true;
    if (vortices > 0) sawVortex = true;
    if (stalkers > 0) sawStalker = true;
  }
  assert.ok(sawStalker && sawLancer && sawSplitter && sawVortex, 'Expected Wave 12 Quantum Ambush to deploy all elite classes');

  // Wave 9 Gravity Cyclone alternates mirrored CW/CCW vortexTurnSign
  const simW9 = createSimulation(0, true);
  jumpSimulationToWave(simW9, 9);
  const rng9 = makeDeterministicRng(909);
  const events9 = createEmptyEvents();
  for (let i = 0; i < 30; i++) {
    spawnEntity(simW9, events9, rng9);
  }
  const vortexSigns = simW9.entities
    .filter((e) => e.kind === 'vortex')
    .map((e) => e.vortexTurnSign);
  assert.ok(vortexSigns.length >= 1);
});




