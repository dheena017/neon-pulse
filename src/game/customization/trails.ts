import { TrailColorId, TrailColorPreset } from './types';

export const TRAIL_COLORS: readonly TrailColorPreset[] = [
  {
    id: 'cobalt',
    name: 'Prism',
    displayName: 'Prism Indigo',
    synergyTitle: '+15% Combo Window',
    synergyDescription: 'Extends combo chain decay window by 15%.',
    synergy: { comboDurationMult: 1.15 },
    price: 0,
    swatch: '#818cf8',
    rgb: [129, 140, 248],
    dashRgb: [94, 234, 212],
    ringHex: '#a5b4fc',
  },
  {
    id: 'cyan',
    name: 'Cyan',
    displayName: 'Electric Cyan',
    synergyTitle: '+16px Graze Margin',
    synergyDescription: 'Widens near-miss Graze detection envelope by 16px.',
    synergy: { grazeRadiusBonus: 16 },
    price: 0,
    swatch: '#22d3ee',
    rgb: [6, 182, 212],
    dashRgb: [165, 243, 252],
    ringHex: '#67e8f9',
  },
  {
    id: 'emerald',
    name: 'Cyber',
    displayName: 'Cyber Green',
    synergyTitle: '+15% Zone Charge',
    synergyDescription: 'Charges Tactical Pulse Zones 15% faster.',
    synergy: { zoneChargeMult: 1.15 },
    price: 0,
    swatch: '#34d399',
    rgb: [16, 185, 129],
    dashRgb: [167, 243, 208],
    ringHex: '#6ee7b7',
  },
  {
    id: 'violet',
    name: 'Violet',
    displayName: 'Plasma Violet',
    synergyTitle: '+20% EMP & Push Pts',
    synergyDescription: 'Boosts EMP Nova and Pulse Push clear points by 20%.',
    synergy: { empAndPushScoreMult: 1.2 },
    price: 150,
    swatch: '#c084fc',
    rgb: [168, 85, 247],
    dashRgb: [240, 171, 252],
    ringHex: '#d8b4fe',
  },
  {
    id: 'gold',
    name: 'Gold',
    displayName: 'Neon Gold',
    synergyTitle: '+20% Gold Orb Rate',
    synergyDescription: 'Increases Golden Orb spawn probability across waves.',
    synergy: { goldOrbChanceBonus: 0.2 },
    price: 250,
    swatch: '#fbbf24',
    rgb: [245, 158, 11],
    dashRgb: [254, 240, 138],
    ringHex: '#fde68a',
  },
  {
    id: 'magenta',
    name: 'Magenta',
    displayName: 'Hyper Magenta',
    synergyTitle: '+12% Power-Up Time',
    synergyDescription: 'Extends all active power-up durations by 12%.',
    synergy: { powerUpDurationMult: 1.12 },
    price: 350,
    swatch: '#f472b6',
    rgb: [236, 72, 153],
    dashRgb: [251, 207, 232],
    ringHex: '#f9a8d4',
  },
] as const;

export const FREE_TRAIL_IDS: readonly TrailColorId[] = TRAIL_COLORS.filter((t) => t.price === 0).map(
  (t) => t.id
);

export function isValidTrailColorId(value: string): value is TrailColorId {
  return TRAIL_COLORS.some((trail) => trail.id === value);
}

export function getTrailColor(id: TrailColorId): TrailColorPreset {
  return TRAIL_COLORS.find((trail) => trail.id === id) ?? TRAIL_COLORS[0];
}
