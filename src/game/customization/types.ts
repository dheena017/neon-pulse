export type ShipSkinId = 'pulse' | 'viper' | 'aegis' | 'solar' | 'phantom';

export type TrailColorId = 'cobalt' | 'cyan' | 'emerald' | 'violet' | 'gold' | 'magenta';

export type UpgradeId = 'speed' | 'shield' | 'magnet' | 'dash' | 'overclock' | 'greed';

export type RunBoostId = 'aegis_start' | 'hyper_core' | 'overdrive_stim';

export interface RunBoostDefinition {
  id: RunBoostId;
  name: string;
  shortLabel: string;
  effectLabel: string;
  description: string;
  cost: number;
  accentHex: string;
}

export type RunBoostsState = Record<RunBoostId, boolean>;

export interface UpgradeDefinition {
  id: UpgradeId;
  name: string;
  effectLabel: string;
  description: string;
  maxLevel: number;
  baseCost: number;
  costStep: number;
}

export interface PlayerUpgrades {
  speed: number;
  shield: number;
  magnet: number;
  dash: number;
  overclock: number;
  greed: number;
}

export interface ShipSkinPerk {
  shockwaveRadiusMult?: number;
  speedBonus?: number;
  bonusShield?: number;
  bonusInvuln?: number;
  shardMult?: number;
  dashCooldownMult?: number;
  grazeScoreMult?: number;
}

export interface ShipSkinPreset {
  id: ShipSkinId;
  name: string;
  tagline: string;
  perkTitle: string;
  perkDescription: string;
  perk: ShipSkinPerk;
  price: number;
  bodyFill: string;
  dashFill: string;
  stroke: string;
  accent: string;
  coreFill: string;
}

export interface TrailSynergy {
  comboDurationMult?: number;
  grazeRadiusBonus?: number;
  zoneChargeMult?: number;
  empAndPushScoreMult?: number;
  goldOrbChanceBonus?: number;
  powerUpDurationMult?: number;
}

export interface TrailColorPreset {
  id: TrailColorId;
  name: string;
  displayName: string;
  synergyTitle: string;
  synergyDescription: string;
  synergy: TrailSynergy;
  price: number;
  swatch: string;
  rgb: readonly [number, number, number];
  dashRgb: readonly [number, number, number];
  ringHex: string;
}

export interface PlayerCustomization {
  skinId: ShipSkinId;
  trailId: TrailColorId;
}

export interface PlayerProgression {
  /** Collected Neon Shards wallet balance */
  credits: number;
  unlockedSkins: ShipSkinId[];
  unlockedTrails: TrailColorId[];
  upgrades: PlayerUpgrades;
  activeBoosts?: RunBoostsState;
}

export interface BuildModifiers {
  speedMultiplier: number;
  startShieldCharges: number;
  passiveMagnetRadius: number;
  dashCooldownSeconds: number;
  dashShockwaveRadius: number;
  powerUpDurationMult: number;
  bossShardBonusMult: number;
  shardEarnMult: number;
  bonusInvulnSeconds: number;
  grazeScoreMult: number;
  grazeRadiusBonus: number;
  comboDurationMult: number;
  zoneChargeMult: number;
  empAndPushScoreMult: number;
  goldOrbChanceBonus: number;
}

export interface CustomizationStorage {
  getString(key: string, fallback?: string): string;
  setString(key: string, value: string): void;
  getNumber?(key: string, fallback?: number): number;
  setNumber?(key: string, value: number): void;
}

export const REWARDED_AD_CREDITS_BONUS = 50;

export const SKIN_STORAGE_KEY = 'ship_skin';
export const TRAIL_STORAGE_KEY = 'trail_color';
export const CREDITS_STORAGE_KEY = 'pulse_credits';
export const UNLOCKED_SKINS_STORAGE_KEY = 'unlocked_skins';
export const UNLOCKED_TRAILS_STORAGE_KEY = 'unlocked_trails';
export const UPGRADE_SPEED_KEY = 'upg_speed';
export const UPGRADE_SHIELD_KEY = 'upg_shield';
export const UPGRADE_MAGNET_KEY = 'upg_magnet';
export const UPGRADE_DASH_KEY = 'upg_dash';
export const UPGRADE_OVERCLOCK_KEY = 'upg_overclock';
export const UPGRADE_GREED_KEY = 'upg_greed';
export const RUN_BOOSTS_STORAGE_KEY = 'run_boosts';
export const DEFEATED_OVERLORDS_STORAGE_KEY = 'defeated_overlords';
