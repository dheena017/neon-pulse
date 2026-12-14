import React, { useEffect, useState } from 'react';
import {
  DEFAULT_CUSTOMIZATION,
  PlayerCustomization,
  PlayerProgression,
  REWARDED_AD_CREDITS_BONUS,
  SHIP_SKINS,
  ShipSkinId,
  TRAIL_COLORS,
  TrailColorId,
  computeBuildModifiers,
  getShipSkin,
  getTrailColor,
  isSkinUnlocked,
  isTrailUnlocked,
} from '../game/customization';
import { PickupSpriteIcon } from './PickupSpriteIcon';
import { HangarFlightCanvas } from './hangar/HangarFlightCanvas';
import { HullCard } from './hangar/HullCard';
import { TrailCard } from './hangar/TrailCard';

interface HangarModalProps {
  customization: PlayerCustomization;
  progression: PlayerProgression;
  adBusy: boolean;
  onChange: (next: PlayerCustomization) => void;
  onUnlockSkinWithCredits: (skinId: ShipSkinId) => void;
  onUnlockSkinWithAd: (skinId: ShipSkinId) => void;
  onUnlockTrailWithCredits: (trailId: TrailColorId) => void;
  onUnlockTrailWithAd: (trailId: TrailColorId) => void;
  onWatchAdForCredits: () => void;
  onSwitchToShop?: () => void;
  onClose: () => void;
}

export const HangarModal: React.FC<HangarModalProps> = ({
  customization,
  progression,
  adBusy,
  onChange,
  onUnlockSkinWithCredits,
  onUnlockSkinWithAd,
  onUnlockTrailWithCredits,
  onUnlockTrailWithAd,
  onWatchAdForCredits,
  onSwitchToShop,
  onClose,
}) => {
  const [previewSkinId, setPreviewSkinId] = useState<ShipSkinId>(customization.skinId);
  const [previewTrailId, setPreviewTrailId] = useState<TrailColorId>(customization.trailId);
  const [showRanges, setShowRanges] = useState<boolean>(true);
  const [dashSignal, setDashSignal] = useState<number>(0);

  useEffect(() => {
    setPreviewSkinId(customization.skinId);
  }, [customization.skinId]);

  useEffect(() => {
    setPreviewTrailId(customization.trailId);
  }, [customization.trailId]);

  const activeSkin = getShipSkin(previewSkinId);
  const activeTrail = getTrailColor(previewTrailId);
  const skinLocked = !isSkinUnlocked(progression, previewSkinId);
  const trailLocked = !isTrailUnlocked(progression, previewTrailId);
  const mods = computeBuildModifiers(
    progression.upgrades,
    {
      skinId: previewSkinId,
      trailId: previewTrailId,
    },
    progression.activeBoosts
  );

  const unlockedSkins = SHIP_SKINS.filter((s) => isSkinUnlocked(progression, s.id));
  const unlockedTrails = TRAIL_COLORS.filter((t) => isTrailUnlocked(progression, t.id));
  const unlockedSkinsCount = unlockedSkins.length;
  const unlockedTrailsCount = unlockedTrails.length;
  const canRandomize = unlockedSkinsCount > 1 || unlockedTrailsCount > 1;

  const isDefault =
    customization.skinId === DEFAULT_CUSTOMIZATION.skinId &&
    customization.trailId === DEFAULT_CUSTOMIZATION.trailId &&
    previewSkinId === DEFAULT_CUSTOMIZATION.skinId &&
    previewTrailId === DEFAULT_CUSTOMIZATION.trailId;

  const triggerTestDash = () => {
    setDashSignal((n) => n + 1);
  };

  const handleSelectSkin = (skinId: ShipSkinId) => {
    setPreviewSkinId(skinId);
    if (isSkinUnlocked(progression, skinId) && skinId !== customization.skinId) {
      onChange({ ...customization, skinId });
    }
  };

  const handleSelectTrail = (trailId: TrailColorId) => {
    setPreviewTrailId(trailId);
    if (isTrailUnlocked(progression, trailId) && trailId !== customization.trailId) {
      onChange({ ...customization, trailId });
    }
  };

  const handleReset = () => {
    setPreviewSkinId(DEFAULT_CUSTOMIZATION.skinId);
    setPreviewTrailId(DEFAULT_CUSTOMIZATION.trailId);
    onChange(DEFAULT_CUSTOMIZATION);
  };

  const handleRandomize = () => {
    if (!canRandomize) return;
    let nextSkin = customization.skinId;
    let nextTrail = customization.trailId;
    if (unlockedSkins.length > 1) {
      const otherSkins = unlockedSkins.filter((s) => s.id !== previewSkinId);
      nextSkin = otherSkins[Math.floor(Math.random() * otherSkins.length)]?.id ?? nextSkin;
    }
    if (unlockedTrails.length > 1) {
      const otherTrails = unlockedTrails.filter((t) => t.id !== previewTrailId);
      nextTrail = otherTrails[Math.floor(Math.random() * otherTrails.length)]?.id ?? nextTrail;
    }
    setPreviewSkinId(nextSkin);
    setPreviewTrailId(nextTrail);
    onChange({ skinId: nextSkin, trailId: nextTrail });
    triggerTestDash();
  };

  const lockedTarget = skinLocked
    ? {
        kind: 'skin' as const,
        id: activeSkin.id,
        name: activeSkin.name,
        price: activeSkin.price,
      }
    : trailLocked
      ? {
          kind: 'trail' as const,
          id: activeTrail.id,
          name: `${activeTrail.displayName} Trail`,
          price: activeTrail.price,
        }
      : null;

  const canAffordLocked = lockedTarget ? progression.credits >= lockedTarget.price : false;

  const activeBonuses: Array<{ label: string; colorClass: string }> = [];
  if (mods.shardEarnMult > 1) {
    activeBonuses.push({
      label: `+${Math.round((mods.shardEarnMult - 1) * 100)}% Shards`,
      colorClass: 'text-amber-300',
    });
  }
  if (mods.bonusInvulnSeconds > 0) {
    activeBonuses.push({
      label: `+${mods.bonusInvulnSeconds.toFixed(1)}s Invuln`,
      colorClass: 'text-teal-300',
    });
  }
  if (mods.grazeScoreMult > 1) {
    activeBonuses.push({
      label: `+${Math.round((mods.grazeScoreMult - 1) * 100)}% Graze Pts`,
      colorClass: 'text-fuchsia-300',
    });
  }
  if (mods.comboDurationMult > 1) {
    activeBonuses.push({
      label: `+${Math.round((mods.comboDurationMult - 1) * 100)}% Combo Window`,
      colorClass: 'text-teal-300',
    });
  }
  if (mods.grazeRadiusBonus > 0) {
    activeBonuses.push({
      label: `+${mods.grazeRadiusBonus}px Graze`,
      colorClass: 'text-cyan-300',
    });
  }
  if (mods.zoneChargeMult > 1) {
    activeBonuses.push({
      label: `+${Math.round((mods.zoneChargeMult - 1) * 100)}% Zone Charge`,
      colorClass: 'text-emerald-300',
    });
  }
  if (mods.empAndPushScoreMult > 1) {
    activeBonuses.push({
      label: `+${Math.round((mods.empAndPushScoreMult - 1) * 100)}% EMP & Push`,
      colorClass: 'text-violet-300',
    });
  }
  if (mods.goldOrbChanceBonus > 0) {
    activeBonuses.push({
      label: `+${Math.round(mods.goldOrbChanceBonus * 100)}% Gold Orbs`,
      colorClass: 'text-amber-300',
    });
  }
  if (mods.powerUpDurationMult > 1) {
    activeBonuses.push({
      label: `+${Math.round((mods.powerUpDurationMult - 1) * 100)}% Power-Ups`,
      colorClass: 'text-pink-300',
    });
  }

  return (
    <div
      data-testid="hangar-modal"
      className="animate-overlay-fade fixed inset-0 z-30 flex flex-col items-center justify-center p-2.5 sm:p-5 bg-[#06040e]/84 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="hangar-modal-title"
    >
      <div className="animate-modal-enter flex flex-col w-full max-w-[940px] max-h-[95dvh] rounded-2xl border border-fuchsia-950/70 bg-gradient-to-b from-[#170f2b] to-[#0b0717] shadow-[0_24px_80px_rgba(0,0,0,0.75),inset_0_1px_0_rgba(255,255,255,0.06)] overflow-hidden">
        {/* Unified Top Header Bar */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2.5 px-4 py-2.5 border-b border-fuchsia-950/60 bg-[#130c24]/95">
          <div className="flex items-center gap-2 min-w-0">
            <h2
              id="hangar-modal-title"
              className="text-base sm:text-lg font-bold text-white tracking-tight truncate"
            >
              Ship Hangar
            </h2>
            <span className="font-mono text-[11px] font-semibold text-fuchsia-300/95 bg-fuchsia-950/45 border border-fuchsia-500/35 rounded-md px-1.5 py-0.5 tabular-nums shrink-0">
              {unlockedSkinsCount + unlockedTrailsCount}/{SHIP_SKINS.length + TRAIL_COLORS.length}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onSwitchToShop && (
              <button
                type="button"
                disabled={adBusy}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onSwitchToShop();
                }}
                className="min-h-[32px] rounded-lg border border-violet-900/55 bg-[#18102d] px-2.5 py-1 text-xs font-semibold text-zinc-200 transition-colors hover:border-teal-400/60 hover:text-white disabled:opacity-45 whitespace-nowrap cursor-pointer"
              >
                Shop
              </button>
            )}

            <button
              type="button"
              disabled={isDefault || adBusy}
              onClick={(e) => {
                e.currentTarget.blur();
                handleReset();
              }}
              aria-label="Reset Defaults"
              className="min-h-[32px] rounded-lg border border-violet-900/50 bg-[#18102d] px-2.5 py-1 text-xs font-medium text-zinc-300 transition-colors hover:border-fuchsia-500/50 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-fuchsia-400 whitespace-nowrap cursor-pointer"
            >
              Reset
            </button>

            <button
              type="button"
              disabled={adBusy}
              data-testid="hangar-watch-ad-credits-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onWatchAdForCredits();
              }}
              className="min-h-[32px] inline-flex items-center gap-1.5 rounded-lg border border-violet-500/55 bg-violet-950/35 px-2.5 py-1 text-xs font-semibold text-violet-200 transition-colors hover:bg-violet-900/50 disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-violet-400 whitespace-nowrap cursor-pointer tabular-nums"
            >
              <svg viewBox="0 0 24 24" className="h-3 w-3 fill-current text-violet-300" aria-hidden="true">
                <polygon points="6,4 20,12 6,20" />
              </svg>
              +{REWARDED_AD_CREDITS_BONUS} Shards
            </button>

            <div className="flex items-center gap-1.5 rounded-lg border border-violet-900/50 bg-[#0b0716] px-2.5 py-1 min-h-[32px]">
              <PickupSpriteIcon id="orb" size={16} />
              <span
                data-testid="hangar-credits"
                className="font-mono text-xs sm:text-sm font-bold text-teal-300 tabular-nums"
              >
                {progression.credits}
              </span>
            </div>

            <button
              type="button"
              disabled={adBusy}
              onClick={(e) => {
                e.currentTarget.blur();
                onClose();
              }}
              aria-label="Done, close hangar"
              className="min-h-[32px] rounded-lg bg-gradient-to-r from-[#9333ea] to-[#db2777] px-3.5 py-1 text-xs font-bold text-white shadow-[0_4px_14px_rgba(217,70,239,0.4)] transition-colors hover:from-[#7e22ce] hover:to-[#be185d] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-fuchsia-400 whitespace-nowrap cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>

        {/* Hangar Body */}
        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar px-3.5 sm:px-4 py-2.5 flex flex-col gap-3">
          {/* Top Stage: Live Flight Lab + Active Loadout Telemetry */}
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-3 items-stretch rounded-xl border border-violet-900/45 bg-[#0c0718] p-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
            <HangarFlightCanvas
              skinId={previewSkinId}
              trailId={previewTrailId}
              skinName={activeSkin.name}
              trailDisplayName={activeTrail.displayName}
              lockedTargetName={lockedTarget ? lockedTarget.name : null}
              showRanges={showRanges}
              shockwaveRadius={mods.dashShockwaveRadius}
              magnetRadius={mods.passiveMagnetRadius}
              dashSignal={dashSignal}
              onToggleRanges={() => setShowRanges((prev) => !prev)}
              onTriggerDash={triggerTestDash}
            />

            {/* Right: Loadout Summary, Combat Telemetry & Unlock Actions */}
            <div
              data-testid="customizer-build-readout"
              className="flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div
                      data-testid="customizer-active-summary"
                      className="text-base sm:text-lg font-bold text-white leading-tight truncate"
                    >
                      {activeSkin.name} · {activeTrail.name}
                    </div>
                    <div className="text-xs text-zinc-400 mt-0.5 truncate">
                      {lockedTarget
                        ? `Locked ${lockedTarget.kind === 'skin' ? 'Hull' : 'Trail'} Preview`
                        : `${activeSkin.tagline} · ${activeTrail.displayName}`}
                    </div>
                  </div>

                  {canRandomize && (
                    <button
                      type="button"
                      disabled={adBusy}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        handleRandomize();
                      }}
                      className="min-h-[32px] shrink-0 rounded-lg border border-violet-900/55 bg-[#18102d] px-2.5 py-1 text-[11px] font-semibold text-zinc-200 transition-colors hover:border-fuchsia-400/60 hover:bg-[#21153b] hover:text-white disabled:opacity-40 cursor-pointer whitespace-nowrap"
                    >
                      Randomize
                    </button>
                  )}
                </div>

                {/* 4 Core Telemetry Figures in Clean Recessed Cells */}
                <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono tabular-nums">
                  <div className="rounded-lg border border-violet-900/45 bg-[#150d28] px-2.5 py-2">
                    <div className="text-[10px] uppercase tracking-wider text-zinc-500">Speed</div>
                    <div
                      className={`text-xs sm:text-sm font-bold mt-0.5 ${
                        mods.speedMultiplier > 1 ? 'text-teal-300' : 'text-zinc-100'
                      }`}
                    >
                      {Math.round(mods.speedMultiplier * 100)}%
                    </div>
                  </div>
                  <div className="rounded-lg border border-violet-900/45 bg-[#150d28] px-2.5 py-2">
                    <div className="text-[10px] uppercase tracking-wider text-zinc-500">Shields</div>
                    <div
                      className={`text-xs sm:text-sm font-bold mt-0.5 ${
                        mods.startShieldCharges > 0 ? 'text-emerald-300' : 'text-zinc-100'
                      }`}
                    >
                      {mods.startShieldCharges}
                    </div>
                  </div>
                  <div className="rounded-lg border border-violet-900/45 bg-[#150d28] px-2.5 py-2">
                    <div className="text-[10px] uppercase tracking-wider text-zinc-500">Dash</div>
                    <div
                      className={`text-xs sm:text-sm font-bold mt-0.5 ${
                        mods.dashCooldownSeconds < 1.65 ? 'text-fuchsia-300' : 'text-zinc-100'
                      }`}
                    >
                      {mods.dashCooldownSeconds.toFixed(2)}s
                    </div>
                  </div>
                  <div className="rounded-lg border border-violet-900/45 bg-[#150d28] px-2.5 py-2">
                    <div className="text-[10px] uppercase tracking-wider text-zinc-500">Blast</div>
                    <div
                      className={`text-xs sm:text-sm font-bold mt-0.5 ${
                        mods.dashShockwaveRadius > 155 ? 'text-teal-300' : 'text-zinc-100'
                      }`}
                    >
                      {mods.dashShockwaveRadius}px
                    </div>
                  </div>
                </div>

                {/* Active Synergy Summary */}
                {activeBonuses.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-medium tabular-nums">
                    {activeBonuses.map((bonus, idx) => (
                      <React.Fragment key={bonus.label}>
                        {idx > 0 && (
                          <span aria-hidden="true" className="text-zinc-600">
                            ·
                          </span>
                        )}
                        <span className={bonus.colorClass}>{bonus.label}</span>
                      </React.Fragment>
                    ))}
                  </div>
                )}
              </div>

              {lockedTarget ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2 pt-1">
                  <button
                    type="button"
                    disabled={adBusy}
                    data-testid="unlock-with-ad-btn"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      if (lockedTarget.kind === 'skin') {
                        onUnlockSkinWithAd(lockedTarget.id as ShipSkinId);
                      } else {
                        onUnlockTrailWithAd(lockedTarget.id as TrailColorId);
                      }
                    }}
                    className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#7c3aed] px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-[0_6px_20px_rgba(124,58,237,0.35)] transition-colors hover:bg-[#6d28d9] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-violet-400 whitespace-nowrap cursor-pointer"
                  >
                    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 fill-current" aria-hidden="true">
                      <polygon points="6,4 20,12 6,20" />
                    </svg>
                    Watch Ad to Unlock
                  </button>

                  <button
                    type="button"
                    disabled={!canAffordLocked || adBusy}
                    data-testid="unlock-with-credits-btn"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      if (lockedTarget.kind === 'skin') {
                        onUnlockSkinWithCredits(lockedTarget.id as ShipSkinId);
                      } else {
                        onUnlockTrailWithCredits(lockedTarget.id as TrailColorId);
                      }
                    }}
                    className="w-full min-h-[44px] rounded-xl border border-violet-800/60 bg-[#170f2b] px-4 py-2 text-xs font-semibold text-teal-300 transition-colors hover:border-teal-400/70 disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-teal-400 whitespace-nowrap cursor-pointer tabular-nums"
                  >
                    Unlock for {lockedTarget.price} Shards
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2.5 text-[11px] leading-snug">
                  <div className="min-w-0 rounded-lg border border-teal-500/25 bg-[#150d28] px-2.5 py-2">
                    <div className="text-[10px] uppercase tracking-wider text-zinc-500">Hull Perk</div>
                    <div className="font-semibold text-teal-300 truncate mt-0.5">{activeSkin.perkTitle}</div>
                  </div>
                  <div className="min-w-0 rounded-lg border border-fuchsia-500/25 bg-[#150d28] px-2.5 py-2">
                    <div className="text-[10px] uppercase tracking-wider text-zinc-500">Trail Synergy</div>
                    <div className="font-semibold text-fuchsia-300 truncate mt-0.5">{activeTrail.synergyTitle}</div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Ship Hulls — 5-Column Strip on Desktop */}
          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-1.5">
              <div className="flex items-baseline gap-2">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-zinc-200">
                  Ship Hulls
                </h3>
                <span className="font-mono text-[10px] text-zinc-400 tabular-nums">
                  {unlockedSkinsCount}/{SHIP_SKINS.length}
                </span>
              </div>
              <p className="text-[11px] text-teal-300/95">
                {activeSkin.perkTitle} · {activeSkin.perkDescription}
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
              {SHIP_SKINS.map((skin) => (
                <HullCard
                  key={skin.id}
                  skin={skin}
                  unlocked={isSkinUnlocked(progression, skin.id)}
                  equipped={skin.id === customization.skinId}
                  previewing={skin.id === previewSkinId}
                  onSelect={() => handleSelectSkin(skin.id)}
                />
              ))}
            </div>
          </div>

          {/* Neon Trails — 6-Column Strip on Desktop */}
          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-1.5">
              <div className="flex items-baseline gap-2">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-zinc-200">
                  Neon Trails
                </h3>
                <span className="font-mono text-[10px] text-zinc-400 tabular-nums">
                  {unlockedTrailsCount}/{TRAIL_COLORS.length}
                </span>
              </div>
              <p className="text-[11px] text-fuchsia-300/95">
                {activeTrail.synergyTitle} · {activeTrail.synergyDescription}
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
              {TRAIL_COLORS.map((trail) => (
                <TrailCard
                  key={trail.id}
                  trail={trail}
                  unlocked={isTrailUnlocked(progression, trail.id)}
                  equipped={trail.id === customization.trailId}
                  previewing={trail.id === previewTrailId}
                  onSelect={() => handleSelectTrail(trail.id)}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
