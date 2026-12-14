import {
  DEFAULT_RUN_BOOSTS,
  getRunBoostDefinition,
  loadRunBoosts,
  normalizeRunBoosts,
  saveRunBoosts,
} from './boosts';
import { FREE_SKIN_IDS, getShipSkin, isValidShipSkinId } from './ships';
import { FREE_TRAIL_IDS, getTrailColor, isValidTrailColorId } from './trails';
import {
  BuildModifiers,
  CREDITS_STORAGE_KEY,
  CustomizationStorage,
  DEFEATED_OVERLORDS_STORAGE_KEY,
  PlayerCustomization,
  PlayerProgression,
  PlayerUpgrades,
  RunBoostId,
  RunBoostsState,
  SKIN_STORAGE_KEY,
  ShipSkinId,
  TRAIL_STORAGE_KEY,
  TrailColorId,
  UNLOCKED_SKINS_STORAGE_KEY,
  UNLOCKED_TRAILS_STORAGE_KEY,
  UPGRADE_DASH_KEY,
  UPGRADE_GREED_KEY,
  UPGRADE_MAGNET_KEY,
  UPGRADE_OVERCLOCK_KEY,
  UPGRADE_SHIELD_KEY,
  UPGRADE_SPEED_KEY,
  UpgradeId,
} from './types';
import {
  DEFAULT_UPGRADES,
  clampUpgradeLevel,
  getDashCooldownSeconds,
  getDashShockwaveRadius,
  getGreedComboMult,
  getGreedShardMult,
  getOverclockBossShardMult,
  getOverclockDurationMult,
  getPassiveMagnetRadius,
  getSpeedMultiplier,
  getTotalInvestedUpgradeCredits,
  getUpgradeCost,
  getUpgradeDefinition,
  normalizeUpgrades,
} from './upgrades';

export const DEFAULT_CUSTOMIZATION: PlayerCustomization = {
  skinId: 'pulse',
  trailId: 'cobalt',
};

export function computeBuildModifiers(
  upgrades: Partial<PlayerUpgrades> = DEFAULT_UPGRADES,
  customization: PlayerCustomization = DEFAULT_CUSTOMIZATION,
  activeBoosts?: Partial<RunBoostsState>
): BuildModifiers {
  const norm = normalizeUpgrades(upgrades);
  const boosts = normalizeRunBoosts(activeBoosts);
  const skin = getShipSkin(customization.skinId);
  const trail = getTrailColor(customization.trailId);

  const speedMultiplier =
    getSpeedMultiplier(norm) +
    (skin.perk.speedBonus ?? 0) +
    (boosts.overdrive_stim ? 0.18 : 0);
  const startShieldCharges =
    norm.shield + (skin.perk.bonusShield ?? 0) + (boosts.aegis_start ? 1 : 0);
  const passiveMagnetRadius =
    getPassiveMagnetRadius(norm) + (boosts.overdrive_stim ? 45 : 0);
  const baseDashCd =
    getDashCooldownSeconds(norm) * (skin.perk.dashCooldownMult ?? 1) -
    (boosts.overdrive_stim ? 0.25 : 0);
  const dashCooldownSeconds = Math.max(0.6, Number(baseDashCd.toFixed(3)));
  const dashShockwaveRadius = Math.round(
    getDashShockwaveRadius(norm) * (skin.perk.shockwaveRadiusMult ?? 1)
  );
  const powerUpDurationMult =
    getOverclockDurationMult(norm) * (trail.synergy.powerUpDurationMult ?? 1);
  const bossShardBonusMult = getOverclockBossShardMult(norm);

  return {
    speedMultiplier,
    startShieldCharges,
    passiveMagnetRadius,
    dashCooldownSeconds,
    dashShockwaveRadius,
    powerUpDurationMult,
    bossShardBonusMult,
    shardEarnMult: (skin.perk.shardMult ?? 1) * getGreedShardMult(norm),
    bonusInvulnSeconds: skin.perk.bonusInvuln ?? 0,
    grazeScoreMult: skin.perk.grazeScoreMult ?? 1,
    grazeRadiusBonus: trail.synergy.grazeRadiusBonus ?? 0,
    comboDurationMult:
      (trail.synergy.comboDurationMult ?? 1) *
      getGreedComboMult(norm) *
      (boosts.hyper_core ? 1.2 : 1),
    zoneChargeMult: trail.synergy.zoneChargeMult ?? 1,
    empAndPushScoreMult: trail.synergy.empAndPushScoreMult ?? 1,
    goldOrbChanceBonus: trail.synergy.goldOrbChanceBonus ?? 0,
  };
}

export function loadCustomization(storage: CustomizationStorage): PlayerCustomization {
  const rawSkin = storage.getString(SKIN_STORAGE_KEY, DEFAULT_CUSTOMIZATION.skinId);
  const rawTrail = storage.getString(TRAIL_STORAGE_KEY, DEFAULT_CUSTOMIZATION.trailId);
  return {
    skinId: isValidShipSkinId(rawSkin) ? rawSkin : DEFAULT_CUSTOMIZATION.skinId,
    trailId: isValidTrailColorId(rawTrail) ? rawTrail : DEFAULT_CUSTOMIZATION.trailId,
  };
}

export function saveCustomization(
  storage: CustomizationStorage,
  customization: PlayerCustomization
): void {
  storage.setString(SKIN_STORAGE_KEY, customization.skinId);
  storage.setString(TRAIL_STORAGE_KEY, customization.trailId);
}

export function loadDefeatedOverlords(storage: CustomizationStorage): number[] {
  const raw = storage.getString(DEFEATED_OVERLORDS_STORAGE_KEY, '');
  if (!raw) return [];
  const set = new Set<number>();
  for (const part of raw.split(',')) {
    const id = Math.floor(Number(part.trim()));
    if (Number.isFinite(id) && id >= 1 && id <= 20) {
      set.add(id);
    }
  }
  return Array.from(set).sort((a, b) => a - b);
}

export function saveDefeatedOverlords(storage: CustomizationStorage, ids: number[]): number[] {
  const clean = Array.from(
    new Set(ids.filter((id) => Number.isFinite(id) && id >= 1 && id <= 20).map((id) => Math.floor(id)))
  ).sort((a, b) => a - b);
  storage.setString(DEFEATED_OVERLORDS_STORAGE_KEY, clean.join(','));
  return clean;
}

export function recordDefeatedOverlord(storage: CustomizationStorage, overlordId: number): number[] {
  const current = loadDefeatedOverlords(storage);
  if (current.includes(overlordId)) return current;
  return saveDefeatedOverlords(storage, [...current, overlordId]);
}

export function calculateRunCredits(
  score: number,
  orbsCollected: number,
  waveReached: number
): number {
  if (score <= 0 && orbsCollected <= 0) return 0;
  return Math.max(5, Math.floor(score / 8) + orbsCollected + Math.max(0, waveReached - 1) * 5);
}

export function loadProgression(
  storage: CustomizationStorage,
  activeCustomization?: PlayerCustomization
): PlayerProgression {
  const getNum = (key: string) => (storage.getNumber ? storage.getNumber(key, 0) : 0);
  const credits = Math.max(0, Math.floor(getNum(CREDITS_STORAGE_KEY)));
  const rawSkins = storage.getString(UNLOCKED_SKINS_STORAGE_KEY, '');
  const rawTrails = storage.getString(UNLOCKED_TRAILS_STORAGE_KEY, '');

  const skinSet = new Set<ShipSkinId>(FREE_SKIN_IDS);
  for (const token of rawSkins.split(',')) {
    const trimmed = token.trim();
    if (isValidShipSkinId(trimmed)) skinSet.add(trimmed);
  }
  if (activeCustomization) {
    skinSet.add(activeCustomization.skinId);
  }

  const trailSet = new Set<TrailColorId>(FREE_TRAIL_IDS);
  for (const token of rawTrails.split(',')) {
    const trimmed = token.trim();
    if (isValidTrailColorId(trimmed)) trailSet.add(trimmed);
  }
  if (activeCustomization) {
    trailSet.add(activeCustomization.trailId);
  }

  return {
    credits,
    unlockedSkins: Array.from(skinSet),
    unlockedTrails: Array.from(trailSet),
    upgrades: {
      speed: clampUpgradeLevel('speed', getNum(UPGRADE_SPEED_KEY)),
      shield: clampUpgradeLevel('shield', getNum(UPGRADE_SHIELD_KEY)),
      magnet: clampUpgradeLevel('magnet', getNum(UPGRADE_MAGNET_KEY)),
      dash: clampUpgradeLevel('dash', getNum(UPGRADE_DASH_KEY)),
      overclock: clampUpgradeLevel('overclock', getNum(UPGRADE_OVERCLOCK_KEY)),
      greed: clampUpgradeLevel('greed', getNum(UPGRADE_GREED_KEY)),
    },
    activeBoosts: loadRunBoosts(storage),
  };
}

export function saveProgression(
  storage: CustomizationStorage,
  progression: PlayerProgression
): void {
  if (storage.setNumber) {
    storage.setNumber(CREDITS_STORAGE_KEY, Math.max(0, Math.floor(progression.credits)));
    storage.setNumber(UPGRADE_SPEED_KEY, progression.upgrades.speed);
    storage.setNumber(UPGRADE_SHIELD_KEY, progression.upgrades.shield);
    storage.setNumber(UPGRADE_MAGNET_KEY, progression.upgrades.magnet);
    storage.setNumber(UPGRADE_DASH_KEY, progression.upgrades.dash);
    storage.setNumber(UPGRADE_OVERCLOCK_KEY, progression.upgrades.overclock);
    storage.setNumber(UPGRADE_GREED_KEY, progression.upgrades.greed ?? 0);
  }
  storage.setString(UNLOCKED_SKINS_STORAGE_KEY, progression.unlockedSkins.join(','));
  storage.setString(UNLOCKED_TRAILS_STORAGE_KEY, progression.unlockedTrails.join(','));
  saveRunBoosts(storage, normalizeRunBoosts(progression.activeBoosts));
}

export function purchaseUpgrade(
  progression: PlayerProgression,
  id: UpgradeId
): { ok: boolean; progression: PlayerProgression } {
  const def = getUpgradeDefinition(id);
  const currentLevel = progression.upgrades[id];
  if (currentLevel >= def.maxLevel) {
    return { ok: false, progression };
  }
  const cost = getUpgradeCost(id, currentLevel);
  if (progression.credits < cost) {
    return { ok: false, progression };
  }
  return {
    ok: true,
    progression: {
      ...progression,
      credits: progression.credits - cost,
      upgrades: {
        ...progression.upgrades,
        [id]: currentLevel + 1,
      },
    },
  };
}

export function refundAllUpgrades(
  progression: PlayerProgression
): { refunded: number; progression: PlayerProgression } {
  const refunded = getTotalInvestedUpgradeCredits(progression.upgrades);
  if (refunded <= 0) {
    return { refunded: 0, progression };
  }
  return {
    refunded,
    progression: {
      ...progression,
      credits: progression.credits + refunded,
      upgrades: { ...DEFAULT_UPGRADES },
    },
  };
}

export function purchaseRunBoostWithCredits(
  progression: PlayerProgression,
  boostId: RunBoostId
): { ok: boolean; progression: PlayerProgression } {
  const currentBoosts = normalizeRunBoosts(progression.activeBoosts);
  if (currentBoosts[boostId]) {
    return { ok: false, progression };
  }
  const cost = getRunBoostDefinition(boostId).cost;
  if (progression.credits < cost) {
    return { ok: false, progression };
  }
  return {
    ok: true,
    progression: {
      ...progression,
      credits: progression.credits - cost,
      activeBoosts: {
        ...currentBoosts,
        [boostId]: true,
      },
    },
  };
}

export function armRunBoostViaAd(
  progression: PlayerProgression,
  boostId: RunBoostId
): PlayerProgression {
  const currentBoosts = normalizeRunBoosts(progression.activeBoosts);
  if (currentBoosts[boostId]) return progression;
  return {
    ...progression,
    activeBoosts: {
      ...currentBoosts,
      [boostId]: true,
    },
  };
}

export function consumeArmedRunBoosts(progression: PlayerProgression): PlayerProgression {
  return {
    ...progression,
    activeBoosts: { ...DEFAULT_RUN_BOOSTS },
  };
}

export function isSkinUnlocked(progression: PlayerProgression, skinId: ShipSkinId): boolean {
  return getShipSkin(skinId).price === 0 || progression.unlockedSkins.includes(skinId);
}

export function isTrailUnlocked(progression: PlayerProgression, trailId: TrailColorId): boolean {
  return getTrailColor(trailId).price === 0 || progression.unlockedTrails.includes(trailId);
}

export function purchaseSkinWithCredits(
  progression: PlayerProgression,
  skinId: ShipSkinId
): { ok: boolean; progression: PlayerProgression } {
  if (isSkinUnlocked(progression, skinId)) {
    return { ok: true, progression };
  }
  const price = getShipSkin(skinId).price;
  if (progression.credits < price) {
    return { ok: false, progression };
  }
  return {
    ok: true,
    progression: {
      ...progression,
      credits: progression.credits - price,
      unlockedSkins: [...progression.unlockedSkins, skinId],
    },
  };
}

export function unlockSkinViaAd(
  progression: PlayerProgression,
  skinId: ShipSkinId
): PlayerProgression {
  if (isSkinUnlocked(progression, skinId)) return progression;
  return {
    ...progression,
    unlockedSkins: [...progression.unlockedSkins, skinId],
  };
}

export function purchaseTrailWithCredits(
  progression: PlayerProgression,
  trailId: TrailColorId
): { ok: boolean; progression: PlayerProgression } {
  if (isTrailUnlocked(progression, trailId)) {
    return { ok: true, progression };
  }
  const price = getTrailColor(trailId).price;
  if (progression.credits < price) {
    return { ok: false, progression };
  }
  return {
    ok: true,
    progression: {
      ...progression,
      credits: progression.credits - price,
      unlockedTrails: [...progression.unlockedTrails, trailId],
    },
  };
}

export function unlockTrailViaAd(
  progression: PlayerProgression,
  trailId: TrailColorId
): PlayerProgression {
  if (isTrailUnlocked(progression, trailId)) return progression;
  return {
    ...progression,
    unlockedTrails: [...progression.unlockedTrails, trailId],
  };
}
