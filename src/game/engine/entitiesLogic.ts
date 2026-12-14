import { BuildModifiers } from '../customization';
import {
  COMBO_DURATION,
  GRAZE_MARGIN,
  HITSTOP_EMP_SECONDS,
  HITSTOP_SHIELD_BREAK_SECONDS,
  MAGNET_DURATION,
  MAGNET_PULL_RADIUS,
  MAX_COMBO,
  MULTIPLIER_DURATION,
  SHIELD_DURATION,
  SLOWMO_DURATION,
  ZONE_CHARGE_SECONDS,
  ZONE_SPAWN_INTERVAL,
  getPowerUpType,
  isHazard,
  isPowerUp,
} from './constants';
import { emitParticles, emitPopup, emitRing, triggerPlayerDamageOrShield } from './pools';
import { spawnPulseZone } from './spawners';
import { PendingParticleSpec, SimEvents, SimulationState } from './types';

export function stepPulseZone(
  sim: SimulationState,
  events: SimEvents,
  dt: number,
  scoreMult: number,
  mods: BuildModifiers,
  rng: () => number
): void {
  const p = sim.player;
  const zone = sim.pulseZone;
  if (zone.active) {
    zone.timeLeft -= dt;
    const distToZone = Math.hypot(p.x - zone.x, p.y - zone.y);
    if (distToZone <= zone.r) {
      zone.charge = Math.min(1, zone.charge + (dt / ZONE_CHARGE_SECONDS) * mods.zoneChargeMult);
      if (zone.charge < 1) {
        events.zoneCharging = true;
      }
      if (zone.charge >= 1) {
        zone.active = false;
        zone.charge = 0;
        sim.zoneSpawnTimer = ZONE_SPAWN_INTERVAL;
        const zoneBonus = 100 * scoreMult;
        sim.score += zoneBonus;
        sim.shardsEarned += Math.round(25 * scoreMult * mods.shardEarnMult);
        sim.combo = Math.min(MAX_COMBO, sim.combo + 1);
        sim.comboTimer = COMBO_DURATION * mods.comboDurationMult;
        if (sim.combo > sim.maxCombo) sim.maxCombo = sim.combo;
        p.dashCooldown = 0;
        events.zoneCompleted = true;
        events.hudDirty = true;
        sim.trauma = Math.max(sim.trauma, 0.42);
        sim.flashAlpha = 0.22;
        sim.flashColor = '#38bdf8';

        for (let j = sim.entities.length - 1; j >= 0; j--) {
          const hz = sim.entities[j];
          if (isHazard(hz.kind) && Math.hypot(hz.x - zone.x, hz.y - zone.y) < 260) {
            emitParticles(sim, hz.x, hz.y, 10, '#fda4af', 90, 260, 2, 4, 0.35, rng);
            sim.entities.splice(j, 1);
          }
        }

        if (sim.score > sim.bestScore) {
          sim.bestScore = sim.score;
          sim.newBestThisRun = true;
          events.newBest = true;
        }
        emitRing(sim, zone.x, zone.y, 280, '#38bdf8', 0.52, 3.5);
        emitParticles(sim, zone.x, zone.y, 24, '#7dd3fc', 110, 340, 2.5, 5, 0.5, rng);
        emitPopup(sim, zone.x, zone.y - 16, `ZONE +${zoneBonus}`, '#7dd3fc');
      }
    } else {
      zone.charge = Math.max(0, zone.charge - dt * 0.28);
    }

    if (zone.active && zone.timeLeft <= 0) {
      zone.active = false;
      zone.charge = 0;
      sim.zoneSpawnTimer = ZONE_SPAWN_INTERVAL;
    }
  } else {
    sim.zoneSpawnTimer -= dt;
    if (sim.zoneSpawnTimer <= 0) {
      spawnPulseZone(sim, rng);
    }
  }
}

export function stepEntitiesAndCollisions(
  sim: SimulationState,
  events: SimEvents,
  dt: number,
  hazardDt: number,
  scoreMult: number,
  mods: BuildModifiers,
  rng: () => number
): void {
  const p = sim.player;

  for (let i = sim.entities.length - 1; i >= 0; i--) {
    const e = sim.entities[i];
    const entityDt = isHazard(e.kind) ? hazardDt : dt;
    e.age += entityDt;

    if (e.kind === 'lancer') {
      if (e.lancerState === 'telegraph') {
        e.phaseTimer -= entityDt;
        if (e.phaseTimer > 0.36) {
          const desiredAngle = Math.atan2(p.y - e.y, p.x - e.x);
          e.angle = desiredAngle;
          e.lancerDirX = Math.cos(desiredAngle);
          e.lancerDirY = Math.sin(desiredAngle);
        }
        if (e.phaseTimer <= 0) {
          e.lancerState = 'dash';
          const spd = e.lancerSpeed ?? 800;
          e.vx = (e.lancerDirX ?? 1) * spd;
          e.vy = (e.lancerDirY ?? 0) * spd;
          emitParticles(sim, e.x, e.y, 10, '#fb7185', 80, 240, 2, 4, 0.28, rng);
        }
      } else {
        e.x += e.vx * entityDt;
        e.y += e.vy * entityDt;
      }
    } else if (e.kind === 'seeker') {
      if (e.phaseTimer > 0) {
        e.phaseTimer -= entityDt;
        const speed = Math.hypot(e.vx, e.vy);
        const targetAngle = Math.atan2(p.y - e.y, p.x - e.x);
        let diff = targetAngle - e.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const maxTurn = 1.85 * entityDt;
        e.angle += Math.max(-maxTurn, Math.min(maxTurn, diff));
        const nextSpeed = speed + 35 * entityDt;
        e.vx = Math.cos(e.angle) * nextSpeed;
        e.vy = Math.sin(e.angle) * nextSpeed;
      } else {
        const curSpd = Math.hypot(e.vx, e.vy);
        if (curSpd < 680) {
          const boost = Math.min(680 / Math.max(1, curSpd), 1 + 0.16 * entityDt);
          e.vx *= boost;
          e.vy *= boost;
        }
      }
      e.x += e.vx * entityDt;
      e.y += e.vy * entityDt;
    } else if (e.kind === 'splitter') {
      if (e.splitterState === 'drift') {
        e.x += e.vx * entityDt;
        e.y += e.vy * entityDt;
        e.angle += e.spin * entityDt;
        e.phaseTimer -= entityDt;
        if (e.phaseTimer <= 0) {
          e.splitterState = 'charge';
          e.phaseTimer = 0.9;
          e.vx *= 0.2;
          e.vy *= 0.2;
        }
      } else {
        e.x += e.vx * entityDt;
        e.y += e.vy * entityDt;
        e.angle += e.spin * 2.4 * entityDt;
        e.phaseTimer -= entityDt;
        if (e.phaseTimer <= 0) {
          // Burst into 4 diagonal energy shards!
          const shardAngles = [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75];
          const shardSpeed = 335;
          for (const sa of shardAngles) {
            sim.entities.push({
              id: sim.nextEntityId++,
              kind: 'splitter_shard',
              bossOwned: e.bossOwned,
              x: e.x + Math.cos(sa) * 14,
              y: e.y + Math.sin(sa) * 14,
              vx: Math.cos(sa) * shardSpeed,
              vy: Math.sin(sa) * shardSpeed,
              r: 11,
              angle: sa,
              spin: 4.0,
              age: 0,
              grazed: false,
              phaseTimer: 0,
            });
          }
          emitRing(sim, e.x, e.y, 92, '#34d399', 0.34, 2.2);
          emitParticles(sim, e.x, e.y, 14, '#fb7185', 90, 260, 2, 4, 0.34, rng);
          events.enemyBurst = true;
          sim.entities.splice(i, 1);
          continue;
        }
      }
    } else if (e.kind === 'vortex') {
      // Gently rotate velocity vector for smooth mirrored orbital sweeps (CW or CCW)
      const turn = (e.vortexTurnSign ?? 1) * 0.72 * entityDt;
      const cosT = Math.cos(turn);
      const sinT = Math.sin(turn);
      const nvx = e.vx * cosT - e.vy * sinT;
      const nvy = e.vx * sinT + e.vy * cosT;
      e.vx = nvx;
      e.vy = nvy;
      e.x += e.vx * entityDt;
      e.y += e.vy * entityDt;
      e.angle += e.spin * (e.vortexTurnSign ?? 1) * entityDt;
    } else if (e.kind === 'stalker') {
      if (e.stalkerState === 'aim') {
        e.phaseTimer -= entityDt;
        if (e.phaseTimer <= 0) {
          emitParticles(sim, e.x, e.y, 10, '#22d3ee', 80, 220, 2, 4, 0.28, rng);
          e.x = e.blinkTargetX ?? e.x;
          e.y = e.blinkTargetY ?? e.y;
          e.stalkerState = 'telegraph';
          e.phaseTimer = 0.34;
          e.angle = Math.atan2(p.y - e.y, p.x - e.x);
          emitRing(sim, e.x, e.y, 75, '#a855f7', 0.3, 2);
          events.enemyBurst = true;
        }
      } else if (e.stalkerState === 'telegraph') {
        e.phaseTimer -= entityDt;
        e.angle = Math.atan2(p.y - e.y, p.x - e.x);
        if (e.phaseTimer <= 0) {
          e.stalkerState = 'lunge';
          const lungeSpeed = 460 + Math.min(180, sim.difficulty * 18);
          e.vx = Math.cos(e.angle) * lungeSpeed;
          e.vy = Math.sin(e.angle) * lungeSpeed;
          emitParticles(sim, e.x, e.y, 10, '#22d3ee', 90, 250, 2, 4, 0.26, rng);
        }
      } else {
        e.x += e.vx * entityDt;
        e.y += e.vy * entityDt;
      }
    } else {
      if (!isHazard(e.kind)) {
        const dx = p.x - e.x;
        const dy = p.y - e.y;
        const dist = Math.hypot(dx, dy);
        const magnetActive = sim.activePowerUps.magnetTimer > 0;
        const passiveRadius = mods.passiveMagnetRadius;
        const baseRadius = isPowerUp(e.kind) ? Math.max(130, passiveRadius) : passiveRadius;
        const pullRadius = magnetActive ? Math.max(MAGNET_PULL_RADIUS, baseRadius + 220) : baseRadius;
        if (dist > 1 && dist < pullRadius) {
          const pullStrength = magnetActive ? 760 : 420 + sim.upgrades.magnet * 55;
          const pull = (1 - dist / pullRadius) * pullStrength + (magnetActive ? 160 : 24);
          e.x += (dx / dist) * pull * dt;
          e.y += (dy / dist) * pull * dt;
        }
      }
      e.x += e.vx * entityDt;
      e.y += e.vy * entityDt;
      e.angle += e.spin * entityDt;
    }

    // Cull off-screen entities
    if (e.x < -120 || e.x > sim.arenaW + 120 || e.y < -120 || e.y > sim.arenaH + 120) {
      sim.entities.splice(i, 1);
      continue;
    }

    // Skip collision on telegraphing lancers / pre-blink stalkers
    if (
      (e.kind === 'lancer' && e.lancerState === 'telegraph') ||
      (e.kind === 'stalker' && (e.stalkerState === 'aim' || e.stalkerState === 'telegraph'))
    ) {
      continue;
    }

    const dist = Math.hypot(p.x - e.x, p.y - e.y);
    const hitRadius = isHazard(e.kind) ? p.r * 0.82 + e.r * 0.86 : p.r + e.r + 5;

    if (dist < hitRadius) {
      const pType = getPowerUpType(e.kind);
      if (pType !== null) {
        sim.powerUpsCollected += 1;
        events.collectedPowerUp = pType;
        events.hudDirty = true;
        p.scaleX = 1.24;
        p.scaleY = 0.82;

        const pickupX = e.x;
        const pickupY = e.y;
        sim.entities.splice(i, 1);

        const durMult = mods.powerUpDurationMult;
        if (pType === 'shield') {
          const addDur = SHIELD_DURATION * durMult;
          sim.activePowerUps.shieldTimer = Math.min(
            addDur * 1.5,
            sim.activePowerUps.shieldTimer + addDur
          );
          sim.flashAlpha = 0.24;
          sim.flashColor = '#10b981';
          emitRing(sim, pickupX, pickupY, 150, '#34d399', 0.42, 3);
          emitParticles(sim, pickupX, pickupY, 18, '#34d399', 90, 290, 2.5, 5, 0.45, rng);
          emitPopup(sim, pickupX, pickupY - 16, 'SHIELD ACTIVE', '#6ee7b7');
        } else if (pType === 'slowmo') {
          const addDur = SLOWMO_DURATION * durMult;
          sim.activePowerUps.slowMoTimer = Math.min(
            addDur * 1.5,
            sim.activePowerUps.slowMoTimer + addDur
          );
          sim.flashAlpha = 0.24;
          sim.flashColor = '#06b6d4';
          emitRing(sim, pickupX, pickupY, 240, '#22d3ee', 0.5, 2.5);
          emitParticles(sim, pickupX, pickupY, 18, '#22d3ee', 90, 290, 2.5, 5, 0.45, rng);
          emitPopup(sim, pickupX, pickupY - 16, 'SLOW MOTION', '#67e8f9');
        } else if (pType === 'multiplier') {
          const addDur = MULTIPLIER_DURATION * durMult;
          sim.activePowerUps.multiplierTimer = Math.min(
            addDur * 1.5,
            sim.activePowerUps.multiplierTimer + addDur
          );
          sim.flashAlpha = 0.24;
          sim.flashColor = '#c084fc';
          emitRing(sim, pickupX, pickupY, 150, '#e879f9', 0.42, 3);
          emitParticles(sim, pickupX, pickupY, 18, '#e879f9', 90, 290, 2.5, 5, 0.45, rng);
          emitPopup(sim, pickupX, pickupY - 16, '2x SCORE', '#f0abfc');
        } else if (pType === 'magnet') {
          const addDur = MAGNET_DURATION * durMult;
          sim.activePowerUps.magnetTimer = Math.min(
            addDur * 1.5,
            sim.activePowerUps.magnetTimer + addDur
          );
          sim.flashAlpha = 0.22;
          sim.flashColor = '#f59e0b';
          emitRing(sim, pickupX, pickupY, 180, '#fbbf24', 0.42, 2.8);
          emitParticles(sim, pickupX, pickupY, 18, '#fbbf24', 90, 290, 2.5, 5, 0.45, rng);
          emitPopup(sim, pickupX, pickupY - 16, 'PULSE MAGNET', '#fde68a');
        } else if (pType === 'nova') {
          let cleared = 0;
          const hazardBursts: PendingParticleSpec[] = [];
          for (let j = sim.entities.length - 1; j >= 0; j--) {
            const hz = sim.entities[j];
            if (isHazard(hz.kind)) {
              cleared += 1;
              hazardBursts.push({
                x: hz.x,
                y: hz.y,
                count: 12,
                color: '#7dd3fc',
                minSpeed: 90,
                maxSpeed: 280,
                minSize: 2,
                maxSize: 4.5,
                life: 0.4,
              });
              sim.entities.splice(j, 1);
            }
          }
          if (sim.boss.active) {
            sim.boss.beamCycleTimer = 0;
            sim.boss.beamActive = false;
            sim.boss.beamTelegraph = true;
          }
          const novaPts = Math.round(
            (cleared > 0 ? cleared * 20 : 40) * sim.combo * scoreMult * mods.empAndPushScoreMult
          );
          sim.score += novaPts;
          sim.shardsEarned += Math.round((cleared > 0 ? cleared * 4 : 8) * scoreMult * mods.shardEarnMult);
          if (sim.score > sim.bestScore) {
            sim.bestScore = sim.score;
            sim.newBestThisRun = true;
            events.newBest = true;
          }
          sim.hitstopTimer = HITSTOP_EMP_SECONDS;
          sim.flashAlpha = 0.24;
          sim.flashColor = '#ffffff';
          sim.pendingImpacts.push({
            trauma: 0.7,
            flashAlpha: 0.34,
            flashColor: '#38bdf8',
            rings: [
              { x: pickupX, y: pickupY, maxRadius: 680, color: '#e0f2fe', life: 0.6, lineWidth: 4 },
              { x: pickupX, y: pickupY, maxRadius: 440, color: '#38bdf8', life: 0.48, lineWidth: 2.5 },
            ],
            particles: [
              { x: pickupX, y: pickupY, count: 28, color: '#e0f2fe', minSpeed: 150, maxSpeed: 440, minSize: 2.5, maxSize: 5.5, life: 0.55 },
              ...hazardBursts,
            ],
          });
          emitPopup(sim, pickupX, pickupY - 18, `EMP NOVA +${novaPts}`, '#e0f2fe');
          i = Math.min(i, sim.entities.length);
        }
      } else if (!isHazard(e.kind)) {
        const isGold = e.kind === 'gold_orb';
        const basePoints = isGold ? 30 : 10;
        const gained = basePoints * sim.combo * scoreMult;
        const shardGain = Math.round((isGold ? 15 : 5) * scoreMult * mods.shardEarnMult);
        sim.score += gained;
        sim.shardsEarned += shardGain;
        sim.orbsCollected += 1;
        sim.combo = Math.min(MAX_COMBO, sim.combo + (isGold ? 2 : 1));
        sim.comboTimer = COMBO_DURATION * mods.comboDurationMult;
        if (sim.combo > sim.maxCombo) sim.maxCombo = sim.combo;

        events.collected += 1;
        if (isGold) events.collectedGold = true;
        events.hudDirty = true;

        p.scaleX = 1.18;
        p.scaleY = 0.86;
        if (sim.combo >= 2) {
          sim.trauma = Math.max(sim.trauma, 0.14 + sim.combo * 0.025);
        }
        if (isGold) {
          emitRing(sim, e.x, e.y, 88, '#fbbf24', 0.32, 2.2);
        }
        emitParticles(
          sim,
          e.x,
          e.y,
          isGold ? 16 : 9,
          isGold ? '#fbbf24' : '#38bdf8',
          80,
          isGold ? 300 : 210,
          2,
          isGold ? 5 : 4,
          0.38,
          rng
        );
        const comboLabel = sim.combo >= 2 ? `COMBO x${sim.combo}! +${gained}` : `+${gained}`;
        emitPopup(
          sim,
          e.x,
          e.y - 12,
          comboLabel,
          scoreMult > 1 ? '#f0abfc' : isGold ? '#fde047' : '#7dd3fc'
        );

        if (sim.score > sim.bestScore) {
          sim.bestScore = sim.score;
          sim.newBestThisRun = true;
          events.newBest = true;
        }
        const milestone = Math.floor(sim.score / 150);
        if (milestone > sim.lastHappyMilestone) {
          sim.lastHappyMilestone = milestone;
          events.happyTime = true;
        }

        sim.entities.splice(i, 1);
      } else if (sim.activePowerUps.shieldTimer > 0) {
        const shatterPts = 25 * sim.combo * scoreMult;
        sim.score += shatterPts;
        sim.shardsEarned += Math.round(5 * scoreMult * mods.shardEarnMult);
        events.shieldShatter = true;
        events.hudDirty = true;
        sim.hitstopTimer = HITSTOP_SHIELD_BREAK_SECONDS;
        sim.flashAlpha = 0.18;
        sim.flashColor = '#ffffff';
        p.scaleX = 1.2;
        p.scaleY = 0.84;

        if (sim.score > sim.bestScore) {
          sim.bestScore = sim.score;
          sim.newBestThisRun = true;
          events.newBest = true;
        }
        sim.pendingImpacts.push({
          trauma: 0.4,
          flashAlpha: 0.2,
          flashColor: '#10b981',
          rings: [{ x: e.x, y: e.y, maxRadius: 115, color: '#34d399', life: 0.34, lineWidth: 2.6 }],
          particles: [
            { x: e.x, y: e.y, count: 18, color: '#34d399', minSpeed: 100, maxSpeed: 320, minSize: 2, maxSize: 5, life: 0.42 },
            { x: e.x, y: e.y, count: 10, color: '#fda4af', minSpeed: 90, maxSpeed: 260, minSize: 2, maxSize: 4, life: 0.36 },
          ],
        });
        emitPopup(sim, e.x, e.y - 14, `SHATTER +${shatterPts}`, '#6ee7b7');
        sim.entities.splice(i, 1);
      } else if (sim.shieldCharges > 0 && p.invulnTimer <= 0) {
        sim.shieldCharges -= 1;
        p.invulnTimer = 0.85 + mods.bonusInvulnSeconds;
        events.shieldShatter = true;
        events.hudDirty = true;
        sim.hitstopTimer = HITSTOP_SHIELD_BREAK_SECONDS;
        sim.flashAlpha = 0.22;
        sim.flashColor = '#ffffff';
        p.scaleX = 1.26;
        p.scaleY = 0.78;

        sim.pendingImpacts.push({
          trauma: 0.52,
          flashAlpha: 0.28,
          flashColor: '#34d399',
          rings: [{ x: p.x, y: p.y, maxRadius: 150, color: '#34d399', life: 0.42, lineWidth: 3 }],
          particles: [
            { x: e.x, y: e.y, count: 22, color: '#34d399', minSpeed: 110, maxSpeed: 340, minSize: 2.2, maxSize: 5.2, life: 0.46 },
            { x: e.x, y: e.y, count: 12, color: '#fda4af', minSpeed: 90, maxSpeed: 260, minSize: 2, maxSize: 4, life: 0.36 },
          ],
        });
        emitPopup(sim, p.x, p.y - 24, 'SHIELD BLOCK!', '#6ee7b7');
        sim.entities.splice(i, 1);
      } else if (p.invulnTimer <= 0) {
        triggerPlayerDamageOrShield(sim, events, p.x, p.y, mods);
        break;
      }
    } else if (
      isHazard(e.kind) &&
      !e.grazed &&
      p.invulnTimer <= 0 &&
      sim.activePowerUps.shieldTimer <= 0 &&
      dist < hitRadius + GRAZE_MARGIN + mods.grazeRadiusBonus
    ) {
      e.grazed = true;
      const grazePts = Math.round(5 * sim.combo * scoreMult * mods.grazeScoreMult);
      sim.score += grazePts;
      sim.grazes += 1;
      events.grazed = true;
      events.hudDirty = true;
      if (sim.score > sim.bestScore) {
        sim.bestScore = sim.score;
        sim.newBestThisRun = true;
        events.newBest = true;
      }
      const midX = (p.x + e.x) * 0.5;
      const midY = (p.y + e.y) * 0.5;
      emitParticles(sim, midX, midY, 5, '#e2e8f0', 60, 150, 1.5, 3, 0.24, rng);
      emitPopup(sim, midX, midY - 10, `GRAZE +${grazePts}`, '#e2e8f0');
    }
  }
}

export function stepPersonalBestMarker(sim: SimulationState, events: SimEvents): void {
  if (sim.bestMarkerScore > 0 && !sim.bestMarkerBeaten && sim.score > sim.bestMarkerScore) {
    sim.bestMarkerBeaten = true;
    events.happyTime = true;
    events.personalBest = true;
    emitRing(sim, sim.player.x, sim.player.y, 175, '#fbbf24', 0.48, 2.8);
    emitPopup(sim, sim.player.x, sim.player.y - 34, 'NEW PERSONAL BEST!', '#fde047');
  }
}
