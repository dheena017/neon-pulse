import { ShipSkinId, ShipSkinPreset } from './types';

export const SHIP_SKINS: readonly ShipSkinPreset[] = [
  {
    id: 'pulse',
    name: 'Pulse Core',
    tagline: 'Balanced orbiter',
    perkTitle: '+12% Shockwave',
    perkDescription: 'Expands Dash shockwave blast radius by 12%.',
    perk: { shockwaveRadiusMult: 1.12 },
    price: 0,
    bodyFill: '#c026d3',
    dashFill: '#5eead4',
    stroke: '#f5d0fe',
    accent: '#e879f9',
    coreFill: '#ccfbf1',
  },
  {
    id: 'viper',
    name: 'Viper Dart',
    tagline: 'Swept interceptor',
    perkTitle: '+8% Speed',
    perkDescription: 'Grants +8% base flight speed for tight bullet weaving.',
    perk: { speedBonus: 0.08 },
    price: 0,
    bodyFill: '#0891b2',
    dashFill: '#22d3ee',
    stroke: '#67e8f9',
    accent: '#06b6d4',
    coreFill: '#ecfeff',
  },
  {
    id: 'aegis',
    name: 'Aegis Hex',
    tagline: 'Armored vanguard',
    perkTitle: '+1 Shield · +0.4s Invuln',
    perkDescription: 'Adds +1 bonus Shield Charge and +0.4s post-hit invulnerability.',
    perk: { bonusShield: 1, bonusInvuln: 0.4 },
    price: 150,
    bodyFill: '#4f46e5',
    dashFill: '#818cf8',
    stroke: '#a5b4fc',
    accent: '#6366f1',
    coreFill: '#eef2ff',
  },
  {
    id: 'solar',
    name: 'Neon Gold',
    tagline: 'Twin-blade striker',
    perkTitle: '+25% Shards',
    perkDescription: 'Earns 25% more Neon Shards from orbs, zones, and Overlords.',
    perk: { shardMult: 1.25 },
    price: 300,
    bodyFill: '#d97706',
    dashFill: '#fbbf24',
    stroke: '#fde68a',
    accent: '#f59e0b',
    coreFill: '#fffbeb',
  },
  {
    id: 'phantom',
    name: 'Plasma Violet',
    tagline: 'Stealth diamond',
    perkTitle: '-15% Dash CD · +25% Graze',
    perkDescription: 'Reduces Dash cooldown by 15% and boosts Graze score by 25%.',
    perk: { dashCooldownMult: 0.85, grazeScoreMult: 1.25 },
    price: 500,
    bodyFill: '#7c3aed',
    dashFill: '#c084fc',
    stroke: '#e9d5ff',
    accent: '#a855f7',
    coreFill: '#faf5ff',
  },
] as const;

export const FREE_SKIN_IDS: readonly ShipSkinId[] = SHIP_SKINS.filter((s) => s.price === 0).map(
  (s) => s.id
);

export function isValidShipSkinId(value: string): value is ShipSkinId {
  return SHIP_SKINS.some((skin) => skin.id === value);
}

export function getShipSkin(id: ShipSkinId): ShipSkinPreset {
  return SHIP_SKINS.find((skin) => skin.id === id) ?? SHIP_SKINS[0];
}
