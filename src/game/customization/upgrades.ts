import { PlayerUpgrades, UpgradeDefinition, UpgradeId } from './types';

export const DEFAULT_UPGRADES: PlayerUpgrades = {
  speed: 0,
  shield: 0,
  magnet: 0,
  dash: 0,
  overclock: 0,
  greed: 0,
};

export const UPGRADE_CATALOG: readonly UpgradeDefinition[] = [
  {
    id: 'speed',
    name: 'Engine Speed',
    effectLabel: '+10% speed / lvl',
    description: 'Boosts ship thruster speed and agility across the arena.',
    maxLevel: 5,
    baseCost: 100,
    costStep: 75,
  },
  {
    id: 'shield',
    name: 'Shield Charge',
    effectLabel: '+1 hit shield / lvl',
    description: 'Start with energy shields and recharge +1 shield after each Overlord clear.',
    maxLevel: 3,
    baseCost: 250,
    costStep: 150,
  },
  {
    id: 'magnet',
    name: 'Shard Magnet',
    effectLabel: '+28px pull / lvl',
    description: 'Automatically pulls nearby Neon Shards toward your hull.',
    maxLevel: 5,
    baseCost: 150,
    costStep: 90,
  },
  {
    id: 'dash',
    name: 'Dash Reactor',
    effectLabel: '-0.14s CD · +16px blast / lvl',
    description: 'Shortens Dash cooldown and expands Pulse Push shockwave radius.',
    maxLevel: 5,
    baseCost: 175,
    costStep: 100,
  },
  {
    id: 'overclock',
    name: 'Pulse Overclock',
    effectLabel: '+15% power-up · +20% boss shards / lvl',
    description: 'Extends Shield, Slow-Mo, Magnet & 2x timers and boosts Overlord shard payouts.',
    maxLevel: 5,
    baseCost: 200,
    costStep: 120,
  },
  {
    id: 'greed',
    name: 'Shard Extractor',
    effectLabel: '+10% shards · +5% combo / lvl',
    description: 'Increases all Neon Shard drops and extends combo chain window.',
    maxLevel: 5,
    baseCost: 160,
    costStep: 95,
  },
] as const;

export function getUpgradeDefinition(id: UpgradeId): UpgradeDefinition {
  return UPGRADE_CATALOG.find((u) => u.id === id) ?? UPGRADE_CATALOG[0];
}

export function clampUpgradeLevel(id: UpgradeId, raw: number): number {
  const def = getUpgradeDefinition(id);
  if (!Number.isFinite(raw)) return 0;
  return Math.max(0, Math.min(def.maxLevel, Math.floor(raw)));
}

export function normalizeUpgrades(upgrades?: Partial<PlayerUpgrades>): PlayerUpgrades {
  return {
    speed: clampUpgradeLevel('speed', upgrades?.speed ?? 0),
    shield: clampUpgradeLevel('shield', upgrades?.shield ?? 0),
    magnet: clampUpgradeLevel('magnet', upgrades?.magnet ?? 0),
    dash: clampUpgradeLevel('dash', upgrades?.dash ?? 0),
    overclock: clampUpgradeLevel('overclock', upgrades?.overclock ?? 0),
    greed: clampUpgradeLevel('greed', upgrades?.greed ?? 0),
  };
}

export function getUpgradeCost(id: UpgradeId, currentLevel: number): number {
  const def = getUpgradeDefinition(id);
  return def.baseCost + Math.max(0, currentLevel) * def.costStep;
}

export function getTotalInvestedUpgradeCredits(upgrades: Partial<PlayerUpgrades>): number {
  const norm = normalizeUpgrades(upgrades);
  let total = 0;
  for (const upg of UPGRADE_CATALOG) {
    const level = norm[upg.id];
    for (let lvl = 0; lvl < level; lvl++) {
      total += getUpgradeCost(upg.id, lvl);
    }
  }
  return total;
}

export function getSpeedMultiplier(upgrades: Partial<PlayerUpgrades>): number {
  return 1 + Math.max(0, upgrades.speed ?? 0) * 0.1;
}

export function getPassiveMagnetRadius(upgrades: Partial<PlayerUpgrades>): number {
  return 95 + Math.max(0, upgrades.magnet ?? 0) * 28;
}

export function getDashCooldownSeconds(upgrades: Partial<PlayerUpgrades>): number {
  return Math.max(0.75, 1.65 - Math.max(0, upgrades.dash ?? 0) * 0.14);
}

export function getDashShockwaveRadius(upgrades: Partial<PlayerUpgrades>): number {
  return 155 + Math.max(0, upgrades.dash ?? 0) * 16;
}

export function getOverclockDurationMult(upgrades: Partial<PlayerUpgrades>): number {
  return 1 + Math.max(0, upgrades.overclock ?? 0) * 0.15;
}

export function getOverclockBossShardMult(upgrades: Partial<PlayerUpgrades>): number {
  return 1 + Math.max(0, upgrades.overclock ?? 0) * 0.2;
}

export function getGreedShardMult(upgrades: Partial<PlayerUpgrades>): number {
  return 1 + Math.max(0, upgrades.greed ?? 0) * 0.1;
}

export function getGreedComboMult(upgrades: Partial<PlayerUpgrades>): number {
  return 1 + Math.max(0, upgrades.greed ?? 0) * 0.05;
}
