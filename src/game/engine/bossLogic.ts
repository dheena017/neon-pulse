import { BuildModifiers } from '../customization';
import {
  OverlordGravityMode,
  OverlordShockwaveMode,
  getOverlordForWave,
} from '../pantheon';
import {
  BOSS_BEAM_CYCLE,
  BOSS_BEAM_FIRE_END,
  BOSS_BEAM_LENGTH,
  BOSS_BEAM_TELEGRAPH_END,
  BOSS_DURATION,
  isHazard,
  pointToRayDistance,
} from './constants';
import { emitParticles, emitPopup, emitRing, triggerPlayerDamageOrShield } from './pools';
import { advanceWave } from './spawners';
import { PendingParticleSpec, SimEvents, SimulationState } from './types';

/**
 * Steps the active Overlord 60s Duel logic (beams, shockwaves, gravity wells,
 * quadrant blinks, orbital satellites, perimeter sweeps, starfall, spirals & clear).
 * Returns `true` if a fatal player collision ended the step early.
 */
export function stepBossSimulation(
  sim: SimulationState,
  events: SimEvents,
  dt: number,
  hazardDt: number,
  scoreMult: number,
  mods: BuildModifiers,
  rng: () => number
): boolean {
  const boss = sim.boss;
  if (!boss.active) return false;

  const p = sim.player;
  const { def, cycle } = getOverlordForWave(sim.wave);
  boss.timeLeft = Math.max(0, boss.timeLeft - dt);
  boss.elapsed += hazardDt;
  sim.waveTimeLeft = boss.timeLeft;

  if (def.multiPhaseW100) {
    boss.phaseSubIndex = Math.min(3, Math.floor((BOSS_DURATION - boss.timeLeft) / 15));
  }

  if (boss.introTimer > 0) {
    boss.introTimer = Math.max(0, boss.introTimer - dt);
    boss.spokeAngle += boss.spokeSpin * 0.35 * hazardDt;
    boss.beamTelegraph = true;
    boss.beamActive = false;
  } else {
    // Phase-aware checks for Overlord 20 as well as 1..19
    const activeReversal =
      def.spinReversal || (def.multiPhaseW100 && boss.phaseSubIndex === 0);
    const activeShockwaveMode: OverlordShockwaveMode = def.multiPhaseW100
      ? boss.phaseSubIndex === 0
        ? 'frost'
        : boss.phaseSubIndex === 3
          ? 'supernova'
          : 'none'
      : def.shockwaveMode;
    const activeGravityMode: OverlordGravityMode = def.multiPhaseW100
      ? boss.phaseSubIndex === 1
        ? 'alternate'
        : 'none'
      : def.gravityMode;
    const activeScissor =
      def.scissorBeams || (def.multiPhaseW100 && boss.phaseSubIndex === 3);
    const activeStarfall =
      def.starfallCurtain || (def.multiPhaseW100 && boss.phaseSubIndex === 2);
    const activeSatellites =
      def.multiPhaseW100 ? (boss.phaseSubIndex === 2 ? 3 : 0) : def.satelliteCount;

    if (activeReversal) {
      boss.reverseTimer -= hazardDt;
      if (boss.reverseTimer <= 0) {
        boss.spokeSpin *= -1;
        boss.reverseTimer = 7.2;
        emitRing(sim, boss.x, boss.y, 175, boss.secondaryHex, 0.42, 2.5);
        events.telegraph = true;
      }
    }

    const temporalScale = def.temporalShift
      ? Math.sin(boss.elapsed * 1.45) > 0.25
        ? 1.75
        : 0.48
      : 1;

    boss.spokeAngle += boss.spokeSpin * temporalScale * hazardDt;
    if (activeScissor) {
      boss.scissorOffset = Math.sin(boss.elapsed * 1.5) * 0.34;
    } else {
      boss.scissorOffset = 0;
    }

    boss.beamCycleTimer = (boss.beamCycleTimer + hazardDt) % BOSS_BEAM_CYCLE;
    const prevBeamActive = boss.beamActive;
    boss.beamTelegraph = boss.beamCycleTimer < BOSS_BEAM_TELEGRAPH_END;
    boss.beamActive =
      boss.beamCycleTimer >= BOSS_BEAM_TELEGRAPH_END &&
      boss.beamCycleTimer < BOSS_BEAM_FIRE_END;
    if (!prevBeamActive && boss.beamActive) {
      events.telegraph = true;
      events.bossAttack = 'beam';
      sim.trauma = Math.max(sim.trauma, 0.16);
    }

    // Gravity Sovereign / Vortex Monarch / Abyssal Maw radial field
    if (activeGravityMode !== 'none' && p.dashTimer <= 0) {
      if (activeGravityMode === 'alternate') {
        boss.gravityTimer -= hazardDt;
        if (boss.gravityTimer <= 0) {
          boss.gravityPullActive = !boss.gravityPullActive;
          boss.gravityTimer = 5.5;
          emitRing(
            sim,
            boss.x,
            boss.y,
            210,
            boss.gravityPullActive ? '#a855f7' : '#e879f9',
            0.4,
            2.2
          );
        }
      }
      const gdx = boss.x - p.x;
      const gdy = boss.y - p.y;
      const gdist = Math.hypot(gdx, gdy);
      if (gdist > boss.coreRadius + 30) {
        const sign =
          activeGravityMode === 'repel' || !boss.gravityPullActive ? -1 : 1;
        const strength = 92;
        p.x += (gdx / gdist) * strength * sign * dt;
        p.y += (gdy / gdist) * strength * sign * dt;
      }
    }

    // Shockwave ring hazards (Cryo Prism, Hypernova Prime, Magma Titan, Omega Finale)
    if (activeShockwaveMode !== 'none') {
      if (!boss.shockwave.active) {
        boss.shockwaveTimer -= hazardDt;
        if (boss.shockwaveTimer <= 0) {
          boss.shockwave.active = true;
          boss.shockwave.x = boss.x;
          boss.shockwave.y = boss.y;
          boss.shockwave.radius = boss.coreRadius + 14;
          boss.shockwave.maxRadius = 460;
          boss.shockwave.speed = activeShockwaveMode === 'frost' ? 205 : 250;
          boss.shockwave.color = boss.secondaryHex;
          boss.shockwave.hitPlayer = false;
          boss.shockwaveTimer = activeShockwaveMode === 'supernova' ? 4.8 : 5.4;
          events.telegraph = true;
          events.bossAttack = 'shockwave';
        }
      } else {
        boss.shockwave.radius += boss.shockwave.speed * hazardDt;
        if (!boss.shockwave.hitPlayer) {
          const pDist = Math.hypot(p.x - boss.shockwave.x, p.y - boss.shockwave.y);
          if (Math.abs(pDist - boss.shockwave.radius) < p.r * 0.65 + 7 && p.invulnTimer <= 0) {
            boss.shockwave.hitPlayer = true;
            if (triggerPlayerDamageOrShield(sim, events, p.x, p.y, mods)) {
              return true;
            }
          }
        }
        if (boss.shockwave.radius >= boss.shockwave.maxRadius) {
          boss.shockwave.active = false;
        }
      }
    }

    // Phantom Mirage quadrant blinks
    if (boss.blinkInterval > 0) {
      if (boss.blinkTelegraphTimer > 0) {
        boss.blinkTelegraphTimer -= hazardDt;
        if (boss.blinkTelegraphTimer <= 0) {
          emitParticles(sim, boss.x, boss.y, 16, boss.accentHex, 80, 260, 2, 4.5, 0.35, rng);
          boss.x = boss.blinkTargetX;
          boss.y = boss.blinkTargetY;
          boss.beamCycleTimer = 0;
          boss.beamActive = false;
          boss.beamTelegraph = true;
          emitRing(sim, boss.x, boss.y, 160, boss.secondaryHex, 0.45, 2.5);
        }
      } else {
        boss.blinkTimer -= hazardDt;
        if (boss.blinkTimer <= 0) {
          const quadrants = [
            { x: sim.arenaW * 0.28, y: sim.arenaH * 0.30 },
            { x: sim.arenaW * 0.72, y: sim.arenaH * 0.30 },
            { x: sim.arenaW * 0.72, y: sim.arenaH * 0.70 },
            { x: sim.arenaW * 0.28, y: sim.arenaH * 0.70 },
          ];
          boss.quadrantIndex = (boss.quadrantIndex + 1) % quadrants.length;
          boss.blinkTargetX = quadrants[boss.quadrantIndex].x;
          boss.blinkTargetY = quadrants[boss.quadrantIndex].y;
          boss.blinkTelegraphTimer = 1.45;
          boss.blinkTimer = boss.blinkInterval;
          events.telegraph = true;
          events.bossAttack = 'blink';
        }
      }
    }

    // Orbital Satellite Turrets (Aegis Sentinel 2, Quantum Hydra 3, Omega Phase 2)
    if (activeSatellites > 0) {
      if (boss.satelliteAngles.length !== activeSatellites) {
        boss.satelliteAngles = Array.from(
          { length: activeSatellites },
          (_, idx) => (idx / activeSatellites) * Math.PI * 2
        );
      }
      for (let s = 0; s < boss.satelliteAngles.length; s++) {
        boss.satelliteAngles[s] += 0.75 * def.spinDirection * hazardDt;
      }
      boss.satelliteShootTimer -= hazardDt;
      if (boss.satelliteShootTimer <= 0) {
        for (let s = 0; s < boss.satelliteAngles.length; s++) {
          const a = boss.satelliteAngles[s];
          const sx = boss.x + Math.cos(a) * boss.satelliteOrbitRadius;
          const sy = boss.y + Math.sin(a) * boss.satelliteOrbitRadius;
          const aim = Math.atan2(p.y - sy, p.x - sx);
          sim.entities.push({
            id: sim.nextEntityId++,
            kind: 'drifter',
            bossOwned: true,
            x: sx,
            y: sy,
            vx: Math.cos(aim) * 235,
            vy: Math.sin(aim) * 235,
            r: 12,
            angle: aim,
            spin: 3.4,
            age: 0,
            grazed: false,
            phaseTimer: 0,
          });
        }
        boss.satelliteShootTimer = Math.max(1.9, 2.7 - (cycle - 1) * 0.15);
      }
    } else {
      boss.satelliteAngles = [];
    }

    // Laser Architect perimeter sweep beam
    if (def.perimeterSweep) {
      if (!boss.sweep.active) {
        boss.sweepTimer -= hazardDt;
        if (boss.sweepTimer <= 0) {
          boss.sweep.active = true;
          boss.sweep.telegraph = true;
          boss.sweep.y = p.y < sim.arenaH / 2 ? sim.arenaH * 0.25 : sim.arenaH * 0.75;
          boss.sweep.timer = 2.4;
          boss.sweep.maxTimer = 2.4;
          boss.sweepTimer = 7.2;
          events.telegraph = true;
          events.bossAttack = 'sweep';
        }
      } else {
        boss.sweep.timer -= hazardDt;
        boss.sweep.telegraph = boss.sweep.timer > 1.05;
        if (!boss.sweep.telegraph && Math.abs(p.y - boss.sweep.y) < p.r * 0.72 + 8 && p.invulnTimer <= 0) {
          if (triggerPlayerDamageOrShield(sim, events, p.x, boss.sweep.y, mods)) {
            return true;
          }
        }
        if (boss.sweep.timer <= 0) {
          boss.sweep.active = false;
        }
      }
    }

    // Celestial Loom / Omega Starfall curtain streams
    if (activeStarfall) {
      boss.starfallTimer -= hazardDt;
      if (boss.starfallTimer <= 0) {
        const laneX = 120 + rng() * Math.max(80, sim.arenaW - 240);
        sim.entities.push({
          id: sim.nextEntityId++,
          kind: 'splitter_shard',
          bossOwned: true,
          x: laneX,
          y: -18,
          vx: 55,
          vy: 265,
          r: 11,
          angle: Math.PI / 2,
          spin: 3.6,
          age: 0,
          grazed: false,
          phaseTimer: 0,
        });
        boss.starfallTimer = 0.62;
      }
    }

    // Spiral & Signature Volley emission from Overlord Core
    boss.spiralTimer -= hazardDt;
    if (boss.spiralTimer <= 0) {
      const boltCount = 5 + Math.min(5, boss.spokeCount + (cycle - 1));
      const speed = (205 + Math.min(95, (boss.tier - 1) * 5)) * (1 + (cycle - 1) * 0.08);
      const activeSpiralMode =
        def.multiPhaseW100 && boss.phaseSubIndex === 1 ? 'double_helix' : def.spiralMode;

      if (def.splitterVolley) {
        for (let b = 0; b < 3; b++) {
          const angle = boss.spiralAngle + (b / 3) * Math.PI * 2;
          const spawnR = boss.coreRadius + 18;
          sim.entities.push({
            id: sim.nextEntityId++,
            kind: 'splitter',
            bossOwned: true,
            x: boss.x + Math.cos(angle) * spawnR,
            y: boss.y + Math.sin(angle) * spawnR,
            vx: Math.cos(angle) * 175,
            vy: Math.sin(angle) * 175,
            r: 17,
            angle,
            spin: 2.4,
            age: 0,
            grazed: false,
            phaseTimer: 1.35,
            splitterState: 'drift',
          });
        }
      } else if (def.sniperVolley) {
        const aim = Math.atan2(p.y - boss.y, p.x - boss.x);
        for (let offset = -1; offset <= 1; offset++) {
          const a = aim + offset * 0.24;
          sim.entities.push({
            id: sim.nextEntityId++,
            kind: 'splitter_shard',
            bossOwned: true,
            x: boss.x + Math.cos(a) * (boss.coreRadius + 16),
            y: boss.y + Math.sin(a) * (boss.coreRadius + 16),
            vx: Math.cos(a) * (speed * 1.35),
            vy: Math.sin(a) * (speed * 1.35),
            r: 12,
            angle: a,
            spin: 0,
            age: 0,
            grazed: false,
            phaseTimer: 0,
          });
        }
      } else {
        for (let b = 0; b < boltCount; b++) {
          const angle = boss.spiralAngle + (b / boltCount) * Math.PI * 2;
          const spawnR = boss.coreRadius + 16;
          sim.entities.push({
            id: sim.nextEntityId++,
            kind: 'drifter',
            bossOwned: true,
            x: boss.x + Math.cos(angle) * spawnR,
            y: boss.y + Math.sin(angle) * spawnR,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            r: 13,
            angle,
            spin: 3.2,
            age: 0,
            grazed: false,
            phaseTimer: 0,
          });
          if (activeSpiralMode === 'double_helix' && b % 2 === 0) {
            const revAngle = -boss.spiralAngle + (b / boltCount) * Math.PI * 2;
            sim.entities.push({
              id: sim.nextEntityId++,
              kind: 'drifter',
              bossOwned: true,
              x: boss.x + Math.cos(revAngle) * spawnR,
              y: boss.y + Math.sin(revAngle) * spawnR,
              vx: Math.cos(revAngle) * (speed * 0.92),
              vy: Math.sin(revAngle) * (speed * 0.92),
              r: 12,
              angle: revAngle,
              spin: -3.2,
              age: 0,
              grazed: false,
              phaseTimer: 0,
            });
          }
        }
      }

      if (def.voidWells && sim.entities.filter((e) => e.kind === 'vortex').length < 2) {
        const edgeAngle = boss.spiralAngle + Math.PI * 0.5;
        sim.entities.push({
          id: sim.nextEntityId++,
          kind: 'vortex',
          bossOwned: true,
          x: Math.max(80, Math.min(sim.arenaW - 80, boss.x + Math.cos(edgeAngle) * 240)),
          y: Math.max(80, Math.min(sim.arenaH - 80, boss.y + Math.sin(edgeAngle) * 180)),
          vx: Math.cos(edgeAngle + Math.PI / 2) * 120,
          vy: Math.sin(edgeAngle + Math.PI / 2) * 120,
          r: 20,
          angle: edgeAngle,
          spin: 2.0,
          age: 0,
          grazed: false,
          phaseTimer: 0,
        });
      }

      boss.spiralAngle += activeSpiralMode === 'counter_helix' ? -0.44 : 0.38;
      boss.spiralTimer = Math.max(1.35, 2.25 - (cycle - 1) * 0.14);
      emitRing(sim, boss.x, boss.y, 130, boss.accentHex, 0.36, 2.2);
    }

    // Drop Golden Orbs during the 60s duel
    boss.goldOrbTimer -= dt;
    if (boss.goldOrbTimer <= 0) {
      const dropAngle = rng() * Math.PI * 2;
      const dropDist = 205 + rng() * 135;
      const gx = Math.max(64, Math.min(sim.arenaW - 64, boss.x + Math.cos(dropAngle) * dropDist));
      const gy = Math.max(64, Math.min(sim.arenaH - 64, boss.y + Math.sin(dropAngle) * dropDist));
      sim.entities.push({
        id: sim.nextEntityId++,
        kind: 'gold_orb',
        x: gx,
        y: gy,
        vx: Math.cos(dropAngle + Math.PI / 2) * 42,
        vy: Math.sin(dropAngle + Math.PI / 2) * 42,
        r: 16,
        angle: dropAngle,
        spin: 3.6,
        age: 0,
        grazed: false,
        phaseTimer: 0,
      });
      emitRing(sim, gx, gy, 72, '#fbbf24', 0.35, 2);
      boss.goldOrbTimer = 2.4;
    }

    // Boss Core, Satellites & Active Rotating Laser Spoke collision checks
    let hitBossHazard = false;
    const distToCore = Math.hypot(p.x - boss.x, p.y - boss.y);
    if (distToCore < p.r * 0.8 + boss.coreRadius * 0.92) {
      hitBossHazard = true;
    } else if (boss.satelliteAngles.length > 0) {
      for (let s = 0; s < boss.satelliteAngles.length; s++) {
        const sa = boss.satelliteAngles[s];
        const sx = boss.x + Math.cos(sa) * boss.satelliteOrbitRadius;
        const sy = boss.y + Math.sin(sa) * boss.satelliteOrbitRadius;
        if (Math.hypot(p.x - sx, p.y - sy) < p.r * 0.78 + 15) {
          hitBossHazard = true;
          break;
        }
      }
    }

    if (!hitBossHazard && boss.beamActive) {
      for (let s = 0; s < boss.spokeCount; s++) {
        const scissorShift = activeScissor ? (s % 2 === 0 ? boss.scissorOffset : -boss.scissorOffset) : 0;
        const angle = boss.spokeAngle + (s / boss.spokeCount) * Math.PI * 2 + scissorShift;
        const beamDist = pointToRayDistance(
          p.x,
          p.y,
          boss.x,
          boss.y,
          Math.cos(angle),
          Math.sin(angle),
          boss.coreRadius + 6,
          BOSS_BEAM_LENGTH
        );
        if (beamDist < p.r * 0.72 + 7) {
          hitBossHazard = true;
          break;
        }
      }
    }

    if (hitBossHazard && p.invulnTimer <= 0) {
      if (triggerPlayerDamageOrShield(sim, events, p.x, p.y, mods)) {
        return true;
      }
    }
  }

  // Surviving full 60s clears the Overlord Core!
  if (boss.timeLeft <= 0 && sim.phase === 'playing') {
    const clearedTier = boss.tier;
    const clearedOverlordId = boss.overlordId;
    const clearedName = boss.name;
    boss.active = false;
    boss.beamActive = false;
    boss.beamTelegraph = false;
    boss.shockwave.active = false;
    boss.sweep.active = false;
    boss.satelliteAngles = [];
    sim.bossesCleared += 1;

    // Shield Charge upgrade recharges +1 hit shield on Overlord clear
    if (sim.shieldCharges < sim.maxShieldCharges) {
      sim.shieldCharges += 1;
      emitPopup(sim, p.x, p.y - 42, '+1 SHIELD RECHARGED', '#6ee7b7');
    }

    const clearedBursts: PendingParticleSpec[] = [];
    for (let j = sim.entities.length - 1; j >= 0; j--) {
      const hz = sim.entities[j];
      if (isHazard(hz.kind)) {
        clearedBursts.push({
          x: hz.x,
          y: hz.y,
          count: 8,
          color: '#fde047',
          minSpeed: 80,
          maxSpeed: 240,
          minSize: 2,
          maxSize: 4,
          life: 0.36,
        });
        sim.entities.splice(j, 1);
      }
    }

    const bossBonusPts = 250 * clearedTier * scoreMult;
    const bossBonusShards = Math.round(
      35 * clearedTier * scoreMult * mods.bossShardBonusMult * mods.shardEarnMult
    );
    sim.score += bossBonusPts;
    sim.shardsEarned += bossBonusShards;
    events.bossCleared = true;
    events.overlordDefeatedId = clearedOverlordId;
    events.happyTime = true;
    events.hudDirty = true;

    if (sim.score > sim.bestScore) {
      sim.bestScore = sim.score;
      sim.newBestThisRun = true;
      events.newBest = true;
    }

    sim.hitstopTimer = 0.045;
    sim.flashAlpha = 0.24;
    sim.flashColor = '#ffffff';
    sim.pendingImpacts.push({
      trauma: 0.72,
      flashAlpha: 0.32,
      flashColor: '#fbbf24',
      rings: [
        { x: boss.x, y: boss.y, maxRadius: 680, color: '#fde047', life: 0.65, lineWidth: 4 },
        { x: boss.x, y: boss.y, maxRadius: 420, color: '#38bdf8', life: 0.5, lineWidth: 3 },
      ],
      particles: [
        { x: boss.x, y: boss.y, count: 36, color: '#fbbf24', minSpeed: 140, maxSpeed: 460, minSize: 2.5, maxSize: 6, life: 0.6 },
        { x: boss.x, y: boss.y, count: 22, color: boss.accentHex, minSpeed: 120, maxSpeed: 380, minSize: 2, maxSize: 5, life: 0.52 },
        ...clearedBursts,
      ],
    });
    emitPopup(sim, boss.x, boss.y - 26, `${clearedName.toUpperCase()} CLEARED! +${bossBonusPts}`, '#fde047');

    advanceWave(sim, events, sim.wave + 1);
  }

  return false;
}
