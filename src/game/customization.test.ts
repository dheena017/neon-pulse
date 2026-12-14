import test from 'node:test';
import assert from 'node:assert/strict';
import { createSafeStorage } from '../storage';
import {
  DEFAULT_CUSTOMIZATION,
  DEFAULT_RUN_BOOSTS,
  REWARDED_AD_CREDITS_BONUS,
  SHIP_SKINS,
  TRAIL_COLORS,
  armRunBoostViaAd,
  calculateRunCredits,
  computeBuildModifiers,
  consumeArmedRunBoosts,
  countArmedBoosts,
  getDashCooldownSeconds,
  getDashShockwaveRadius,
  getGreedComboMult,
  getGreedShardMult,
  getOverclockBossShardMult,
  getOverclockDurationMult,
  getPassiveMagnetRadius,
  getShipSkin,
  getSpeedMultiplier,
  getTotalInvestedUpgradeCredits,
  getTrailColor,
  getUpgradeCost,
  isSkinUnlocked,
  isTrailUnlocked,
  loadCustomization,
  loadDefeatedOverlords,
  loadProgression,
  purchaseRunBoostWithCredits,
  purchaseSkinWithCredits,
  purchaseTrailWithCredits,
  purchaseUpgrade,
  recordDefeatedOverlord,
  refundAllUpgrades,
  saveCustomization,
  saveDefeatedOverlords,
  saveProgression,
  unlockSkinViaAd,
  unlockTrailViaAd,
} from './customization';
import { applyDoubleScoreBonus, buildRunSummary, createSimulation } from './engine';

function makeMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
    dump() {
      return map;
    },
  };
}

test('loadCustomization returns defaults when storage is empty', () => {
  const mem = makeMemoryStorage();
  const safe = createSafeStorage(() => mem);
  assert.deepEqual(loadCustomization(safe), DEFAULT_CUSTOMIZATION);
});

test('saveCustomization persists ship skin and neon trail color locally', () => {
  const mem = makeMemoryStorage();
  const safe = createSafeStorage(() => mem);

  saveCustomization(safe, { skinId: 'viper', trailId: 'gold' });
  assert.equal(mem.getItem('neon_pulse_ship_skin'), 'viper');
  assert.equal(mem.getItem('neon_pulse_trail_color'), 'gold');

  const reloaded = loadCustomization(safe);
  assert.deepEqual(reloaded, { skinId: 'viper', trailId: 'gold' });
});

test('loadCustomization falls back to defaults on invalid stored values', () => {
  const mem = makeMemoryStorage();
  mem.setItem('neon_pulse_ship_skin', 'unknown_ship');
  mem.setItem('neon_pulse_trail_color', 'ultraviolet_fake');
  const safe = createSafeStorage(() => mem);

  assert.deepEqual(loadCustomization(safe), DEFAULT_CUSTOMIZATION);
});

test('customization storage safely handles throwing backing storage', () => {
  const broken = createSafeStorage(() => ({
    getItem() {
      throw new Error('Blocked');
    },
    setItem() {
      throw new Error('QuotaExceeded');
    },
  }));

  assert.doesNotThrow(() => saveCustomization(broken, { skinId: 'phantom', trailId: 'magenta' }));
  assert.deepEqual(loadCustomization(broken), DEFAULT_CUSTOMIZATION);
});

test('all ship skin and trail presets resolve cleanly by id without external image paths', () => {
  const seenSkinIds = new Set<string>();
  for (const skin of SHIP_SKINS) {
    assert.equal(getShipSkin(skin.id).name, skin.name);
    assert.ok(skin.bodyFill.startsWith('#'));
    assert.ok(skin.dashFill.startsWith('#'));
    assert.ok(skin.stroke.startsWith('#'));
    assert.ok(skin.accent.startsWith('#'));
    assert.ok(skin.coreFill.startsWith('#'));
    assert.equal(seenSkinIds.has(skin.id), false);
    seenSkinIds.add(skin.id);
  }
  assert.equal(seenSkinIds.size, 5);
  const seenTrailIds = new Set<string>();
  for (const trail of TRAIL_COLORS) {
    assert.equal(getTrailColor(trail.id).name, trail.name);
    assert.equal(trail.rgb.length, 3);
    assert.equal(trail.dashRgb.length, 3);
    assert.equal(seenTrailIds.has(trail.id), false);
    seenTrailIds.add(trail.id);
  }
  assert.equal(seenTrailIds.size, 6);
});

test('progression credits purchase, rewarded ad unlocks, and persistence work cleanly', () => {
  const mem = makeMemoryStorage();
  const safe = createSafeStorage(() => mem);

  let prog = loadProgression(safe);
  assert.equal(prog.credits, 0);
  assert.equal(isSkinUnlocked(prog, 'pulse'), true);
  assert.equal(isSkinUnlocked(prog, 'viper'), true);
  assert.equal(isSkinUnlocked(prog, 'phantom'), false);
  assert.equal(isTrailUnlocked(prog, 'gold'), false);

  // Cannot buy without sufficient credits
  const failedBuy = purchaseSkinWithCredits(prog, 'aegis');
  assert.equal(failedBuy.ok, false);

  // Unlock via rewarded ad persists cleanly
  prog = unlockSkinViaAd(prog, 'phantom');
  prog = unlockTrailViaAd(prog, 'gold');
  prog = { ...prog, credits: prog.credits + calculateRunCredits(160, 12, 2) + 300 };

  const bought = purchaseSkinWithCredits(prog, 'aegis');
  assert.equal(bought.ok, true);
  prog = bought.progression;

  const boughtTrail = purchaseTrailWithCredits(prog, 'violet');
  assert.equal(boughtTrail.ok, true);
  prog = boughtTrail.progression;

  saveProgression(safe, prog);
  const reloaded = loadProgression(safe);
  assert.equal(isSkinUnlocked(reloaded, 'phantom'), true);
  assert.equal(isSkinUnlocked(reloaded, 'aegis'), true);
  assert.equal(isTrailUnlocked(reloaded, 'gold'), true);
  assert.equal(isTrailUnlocked(reloaded, 'violet'), true);
  assert.equal(reloaded.credits, prog.credits);
});

test('applyDoubleScoreBonus doubles run score, credits, and updates bestScore once', () => {
  const sim = createSimulation(100, true);
  sim.score = 80;
  sim.orbsCollected = 6;
  sim.wave = 2;
  sim.phase = 'gameover';
  sim.summary = buildRunSummary(sim);

  const initialCredits = sim.summary.creditsEarned;
  assert.ok(initialCredits > 0);

  const first = applyDoubleScoreBonus(sim);
  assert.equal(first.newBest, true);
  assert.equal(first.bonusCredits, initialCredits);
  assert.equal(sim.score, 160);
  assert.equal(sim.bestScore, 160);
  assert.equal(sim.summary.score, 160);
  assert.equal(sim.summary.scoreDoubled, true);
  assert.equal(sim.summary.creditsEarned, initialCredits * 2);

  // Calling twice is a safe no-op
  const second = applyDoubleScoreBonus(sim);
  assert.equal(second.bonusCredits, 0);
  assert.equal(sim.score, 160);
});

test('permanent upgrades scale in cost, cap at maxLevel, and persist via SafeStorage', () => {
  const mem = makeMemoryStorage();
  const safe = createSafeStorage(() => mem);

  let prog = loadProgression(safe);
  assert.deepEqual(prog.upgrades, {
    speed: 0,
    shield: 0,
    magnet: 0,
    dash: 0,
    overclock: 0,
    greed: 0,
  });
  assert.equal(getSpeedMultiplier(prog.upgrades), 1);
  assert.equal(getPassiveMagnetRadius(prog.upgrades), 95);

  // Fails without enough shards
  const failSpeed = purchaseUpgrade(prog, 'speed');
  assert.equal(failSpeed.ok, false);

  // Grant enough shards to buy Engine Speed Lv1..2, Shield Charge Lv1..3, Dash Reactor Lv1, Pulse Overclock Lv1
  prog = { ...prog, credits: 3000 };
  const s1 = purchaseUpgrade(prog, 'speed');
  assert.equal(s1.ok, true);
  assert.equal(s1.progression.upgrades.speed, 1);
  assert.equal(s1.progression.credits, 3000 - getUpgradeCost('speed', 0));
  prog = s1.progression;

  const s2 = purchaseUpgrade(prog, 'speed');
  assert.equal(s2.ok, true);
  assert.equal(s2.progression.upgrades.speed, 2);
  assert.ok(Math.abs(getSpeedMultiplier(s2.progression.upgrades) - 1.2) < 0.001);
  prog = s2.progression;

  // Max out Shield Charge (3 levels) and ensure 4th purchase is rejected
  for (let i = 0; i < 3; i++) {
    const res = purchaseUpgrade(prog, 'shield');
    assert.equal(res.ok, true);
    prog = res.progression;
  }
  assert.equal(prog.upgrades.shield, 3);
  const overMax = purchaseUpgrade(prog, 'shield');
  assert.equal(overMax.ok, false);

  // Purchase Dash Reactor & Pulse Overclock
  const d1 = purchaseUpgrade(prog, 'dash');
  assert.equal(d1.ok, true);
  prog = d1.progression;
  assert.ok(getDashCooldownSeconds(prog.upgrades) < 1.65);
  assert.equal(getDashShockwaveRadius(prog.upgrades), 171);

  const o1 = purchaseUpgrade(prog, 'overclock');
  assert.equal(o1.ok, true);
  prog = o1.progression;
  assert.ok(Math.abs(getOverclockDurationMult(prog.upgrades) - 1.15) < 0.001);
  assert.ok(Math.abs(getOverclockBossShardMult(prog.upgrades) - 1.2) < 0.001);

  // Persist and reload
  saveProgression(safe, prog);
  const reloaded = loadProgression(safe);
  assert.equal(reloaded.upgrades.speed, 2);
  assert.equal(reloaded.upgrades.shield, 3);
  assert.equal(reloaded.upgrades.magnet, 0);
  assert.equal(reloaded.upgrades.dash, 1);
  assert.equal(reloaded.upgrades.overclock, 1);
  assert.equal(reloaded.credits, prog.credits);
});

test('computeBuildModifiers combines permanent upgrades, ship perks, and trail synergies', () => {
  const aegisGold = computeBuildModifiers(
    { speed: 2, shield: 1, magnet: 1, dash: 2, overclock: 2 },
    { skinId: 'aegis', trailId: 'gold' }
  );
  assert.equal(aegisGold.startShieldCharges, 2); // 1 upgrade + 1 Aegis perk
  assert.equal(aegisGold.bonusInvulnSeconds, 0.4);
  assert.equal(aegisGold.goldOrbChanceBonus, 0.2);
  assert.ok(Math.abs(aegisGold.powerUpDurationMult - 1.3) < 0.001);

  const phantomMagenta = computeBuildModifiers(
    { dash: 5, overclock: 5 },
    { skinId: 'phantom', trailId: 'magenta' }
  );
  assert.ok(phantomMagenta.dashCooldownSeconds < 0.95); // 0.95 * 0.85
  assert.equal(phantomMagenta.grazeScoreMult, 1.25);
  assert.ok(Math.abs(phantomMagenta.powerUpDurationMult - 1.75 * 1.12) < 0.001);
});

test('defeated overlord persistence deduplicates and clamps to 1..20', () => {
  const mem = makeMemoryStorage();
  const safe = createSafeStorage(() => mem);
  assert.deepEqual(loadDefeatedOverlords(safe), []);

  recordDefeatedOverlord(safe, 5);
  recordDefeatedOverlord(safe, 1);
  recordDefeatedOverlord(safe, 5);
  saveDefeatedOverlords(safe, [...loadDefeatedOverlords(safe), 25, 0, 20]);
  assert.deepEqual(loadDefeatedOverlords(safe), [1, 5, 20]);
});

test('rewarded ad shard bonus is 50, Shard Extractor (greed) scales shards/combo, and refundAllUpgrades returns 100%', () => {
  assert.equal(REWARDED_AD_CREDITS_BONUS, 50);

  const mem = makeMemoryStorage();
  const safe = createSafeStorage(() => mem);
  let prog = { ...loadProgression(safe), credits: 2000 };

  const g1 = purchaseUpgrade(prog, 'greed');
  assert.equal(g1.ok, true);
  prog = g1.progression;

  const s1 = purchaseUpgrade(prog, 'speed');
  assert.equal(s1.ok, true);
  prog = s1.progression;

  assert.ok(Math.abs(getGreedShardMult(prog.upgrades) - 1.1) < 0.001);
  assert.ok(Math.abs(getGreedComboMult(prog.upgrades) - 1.05) < 0.001);

  const invested = getTotalInvestedUpgradeCredits(prog.upgrades);
  assert.equal(invested, getUpgradeCost('greed', 0) + getUpgradeCost('speed', 0));
  assert.equal(prog.credits, 2000 - invested);

  const refunded = refundAllUpgrades(prog);
  assert.equal(refunded.refunded, invested);
  assert.equal(refunded.progression.credits, 2000);
  assert.equal(refunded.progression.upgrades.greed, 0);
  assert.equal(refunded.progression.upgrades.speed, 0);

  // Second refund when empty is a no-op
  assert.equal(refundAllUpgrades(refunded.progression).refunded, 0);
});

test('tactical run boosts can be armed via shards or rewarded ad, modify stats, and clear on consumption', () => {
  const mem = makeMemoryStorage();
  const safe = createSafeStorage(() => mem);
  let prog = { ...loadProgression(safe), credits: 100 };

  // Purchase Aegis Launch (40 shards) and arm 2x Hyper Core via ad
  const buyAegis = purchaseRunBoostWithCredits(prog, 'aegis_start');
  assert.equal(buyAegis.ok, true);
  prog = buyAegis.progression;
  assert.equal(prog.credits, 60);
  assert.equal(prog.activeBoosts?.aegis_start, true);

  // Duplicate purchase fails safely
  assert.equal(purchaseRunBoostWithCredits(prog, 'aegis_start').ok, false);

  prog = armRunBoostViaAd(prog, 'hyper_core');
  prog = armRunBoostViaAd(prog, 'overdrive_stim');
  assert.equal(countArmedBoosts(prog.activeBoosts), 3);

  saveProgression(safe, prog);
  const reloaded = loadProgression(safe);
  assert.deepEqual(reloaded.activeBoosts, {
    aegis_start: true,
    hyper_core: true,
    overdrive_stim: true,
  });

  const mods = computeBuildModifiers(
    { greed: 5 },
    DEFAULT_CUSTOMIZATION,
    reloaded.activeBoosts
  );
  assert.equal(mods.startShieldCharges, 1);
  assert.ok(mods.speedMultiplier > 1.15);
  assert.ok(mods.passiveMagnetRadius >= 140);
  assert.ok(mods.dashCooldownSeconds < 1.65);
  assert.ok(mods.shardEarnMult > 1.49);
  assert.ok(mods.comboDurationMult > 1.49);

  const consumed = consumeArmedRunBoosts(reloaded);
  assert.deepEqual(consumed.activeBoosts, DEFAULT_RUN_BOOSTS);
  assert.equal(countArmedBoosts(consumed.activeBoosts), 0);
});
