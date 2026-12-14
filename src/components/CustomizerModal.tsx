import React, { useEffect, useState } from 'react';
import {
  DEFAULT_CUSTOMIZATION,
  PlayerCustomization,
  PlayerProgression,
  REWARDED_AD_CREDITS_BONUS,
  RUN_BOOST_CATALOG,
  RunBoostId,
  UPGRADE_CATALOG,
  UpgradeId,
  computeBuildModifiers,
  countArmedBoosts,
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
  normalizeRunBoosts,
} from '../game/customization';
import { PickupSpriteIcon } from './PickupSpriteIcon';

interface CustomizerModalProps {
  progression: PlayerProgression;
  customization?: PlayerCustomization;
  adBusy: boolean;
  onPurchaseUpgrade: (upgradeId: UpgradeId) => void;
  onRefundAllUpgrades?: () => void;
  onPurchaseBoost?: (boostId: RunBoostId) => void;
  onWatchAdForBoost?: (boostId: RunBoostId) => void;
  onWatchAdForCredits: () => void;
  onSwitchToHangar?: () => void;
  onClose: () => void;
}

const UPGRADE_BLURBS: Record<UpgradeId, string> = {
  speed: '+10% ship speed per level',
  shield: '+1 starting energy shield',
  magnet: 'Wider passive shard pull',
  dash: 'Faster dash & wider blast',
  overclock: 'Longer buffs & boss shards',
  greed: '+10% shards & +5% combo time',
};

const UpgradeIcon: React.FC<{ id: UpgradeId }> = ({ id }) => {
  if (id === 'speed') {
    return (
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-fuchsia-500/40 bg-gradient-to-b from-fuchsia-950/55 to-[#130a24] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
        <PickupSpriteIcon id="powerup_nova" size={22} />
      </div>
    );
  }
  if (id === 'shield') {
    return (
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-teal-500/40 bg-gradient-to-b from-teal-950/55 to-[#130a24] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
        <PickupSpriteIcon id="powerup_shield" size={22} />
      </div>
    );
  }
  if (id === 'dash') {
    return (
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-violet-500/40 bg-gradient-to-b from-violet-950/55 to-[#130a24] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
        <PickupSpriteIcon id="powerup_slowmo" size={22} />
      </div>
    );
  }
  if (id === 'overclock') {
    return (
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-amber-500/40 bg-gradient-to-b from-amber-950/55 to-[#130a24] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
        <PickupSpriteIcon id="powerup_multiplier" size={22} />
      </div>
    );
  }
  if (id === 'greed') {
    return (
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-amber-400/45 bg-gradient-to-b from-amber-950/50 to-[#130a24] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
        <PickupSpriteIcon id="gold_orb" size={22} />
      </div>
    );
  }
  return (
    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-cyan-500/40 bg-gradient-to-b from-cyan-950/55 to-[#130a24] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
      <PickupSpriteIcon id="powerup_magnet" size={22} />
    </div>
  );
};

function getUpgradeStatSummary(id: UpgradeId, level: number, maxLevel: number): string {
  const isMaxed = level >= maxLevel;
  if (id === 'speed') {
    const curr = Math.round(getSpeedMultiplier({ speed: level }) * 100);
    if (isMaxed) return `${curr}% speed`;
    const next = Math.round(getSpeedMultiplier({ speed: level + 1 }) * 100);
    return `${curr}% → ${next}%`;
  }
  if (id === 'shield') {
    if (isMaxed) return `${level} start shield${level === 1 ? '' : 's'}`;
    return `${level} → ${level + 1} shields`;
  }
  if (id === 'dash') {
    const cd = getDashCooldownSeconds({ dash: level }).toFixed(2);
    const rad = getDashShockwaveRadius({ dash: level });
    if (isMaxed) return `${cd}s · ${rad}px`;
    const nextCd = getDashCooldownSeconds({ dash: level + 1 }).toFixed(2);
    const nextRad = getDashShockwaveRadius({ dash: level + 1 });
    return `${cd}→${nextCd}s · ${rad}→${nextRad}px`;
  }
  if (id === 'overclock') {
    const dur = Math.round((getOverclockDurationMult({ overclock: level }) - 1) * 100);
    const boss = Math.round((getOverclockBossShardMult({ overclock: level }) - 1) * 100);
    if (isMaxed) return `+${dur}% · +${boss}% boss`;
    const nextDur = Math.round((getOverclockDurationMult({ overclock: level + 1 }) - 1) * 100);
    const nextBoss = Math.round((getOverclockBossShardMult({ overclock: level + 1 }) - 1) * 100);
    return `+${dur}→${nextDur}% · +${boss}→${nextBoss}%`;
  }
  if (id === 'greed') {
    const shards = Math.round((getGreedShardMult({ greed: level }) - 1) * 100);
    const combo = Math.round((getGreedComboMult({ greed: level }) - 1) * 100);
    if (isMaxed) return `+${shards}% shards · +${combo}%`;
    const nextShards = Math.round((getGreedShardMult({ greed: level + 1 }) - 1) * 100);
    const nextCombo = Math.round((getGreedComboMult({ greed: level + 1 }) - 1) * 100);
    return `+${shards}→${nextShards}% · +${combo}→${nextCombo}%`;
  }
  const curr = getPassiveMagnetRadius({ magnet: level });
  if (isMaxed) return `${curr}px pull`;
  const next = getPassiveMagnetRadius({ magnet: level + 1 });
  return `${curr} → ${next}px`;
}

export const CustomizerModal: React.FC<CustomizerModalProps> = ({
  progression,
  customization = DEFAULT_CUSTOMIZATION,
  adBusy,
  onPurchaseUpgrade,
  onRefundAllUpgrades,
  onPurchaseBoost,
  onWatchAdForBoost,
  onWatchAdForCredits,
  onSwitchToHangar,
  onClose,
}) => {
  const [confirmRefund, setConfirmRefund] = useState(false);

  const totalLevels = UPGRADE_CATALOG.reduce((sum, u) => sum + (progression.upgrades[u.id] ?? 0), 0);
  const maxTotalLevels = UPGRADE_CATALOG.reduce((sum, u) => sum + u.maxLevel, 0);
  const investedShards = getTotalInvestedUpgradeCredits(progression.upgrades);
  const armedBoosts = normalizeRunBoosts(progression.activeBoosts);
  const armedCount = countArmedBoosts(armedBoosts);

  const liveMods = computeBuildModifiers(progression.upgrades, customization, armedBoosts);
  const speedPct = Math.round(liveMods.speedMultiplier * 100);
  const startShields = liveMods.startShieldCharges;
  const pullRange = liveMods.passiveMagnetRadius;
  const dashCd = liveMods.dashCooldownSeconds.toFixed(2);
  const buffBonus = Math.round((liveMods.powerUpDurationMult - 1) * 100);
  const shardBonus = Math.round((liveMods.shardEarnMult - 1) * 100);

  useEffect(() => {
    if (!confirmRefund) return;
    const t = setTimeout(() => setConfirmRefund(false), 3500);
    return () => clearTimeout(t);
  }, [confirmRefund]);

  return (
    <div
      className="animate-overlay-fade fixed inset-0 z-30 flex flex-col items-center justify-center p-2.5 sm:p-4 bg-[#06040e]/86 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="customizer-modal-title"
    >
      <div className="animate-modal-enter flex flex-col w-full max-w-[900px] max-h-[95dvh] rounded-2xl border border-fuchsia-950/70 bg-gradient-to-b from-[#170f2b] to-[#0b0717] shadow-[0_24px_80px_rgba(0,0,0,0.75),inset_0_1px_0_rgba(255,255,255,0.06)] overflow-hidden">
        {/* Unified Top Header Bar */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-fuchsia-950/60 bg-[#130c24]/95">
          <div className="flex items-center gap-2 min-w-0">
            <h2
              id="customizer-modal-title"
              className="text-base sm:text-lg font-bold text-white tracking-tight truncate"
            >
              Upgrades &amp; Supply Shop
            </h2>
            <span className="font-mono text-[11px] font-semibold text-fuchsia-300/95 tabular-nums shrink-0">
              {totalLevels}/{maxTotalLevels} Lv
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0">
            {onSwitchToHangar && (
              <button
                type="button"
                disabled={adBusy}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onSwitchToHangar();
                }}
                className="min-h-[32px] rounded-lg border border-violet-900/55 bg-[#18102d] px-2.5 py-1 text-xs font-semibold text-zinc-200 transition-colors hover:border-fuchsia-400/60 hover:text-white disabled:opacity-45 whitespace-nowrap cursor-pointer"
              >
                Skins
              </button>
            )}

            {onRefundAllUpgrades && investedShards > 0 && (
              <button
                type="button"
                disabled={adBusy}
                data-testid="refund-upgrades-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  if (!confirmRefund) {
                    setConfirmRefund(true);
                    return;
                  }
                  setConfirmRefund(false);
                  onRefundAllUpgrades();
                }}
                className={`min-h-[32px] rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors disabled:opacity-45 whitespace-nowrap cursor-pointer tabular-nums ${
                  confirmRefund
                    ? 'border-amber-400/75 bg-amber-950/45 text-amber-200 hover:bg-amber-900/55'
                    : 'border-violet-900/55 bg-[#18102d] text-zinc-300 hover:border-amber-400/50 hover:text-amber-200'
                }`}
              >
                {confirmRefund ? `Confirm +${investedShards}` : 'Refund'}
              </button>
            )}

            <button
              type="button"
              disabled={adBusy}
              data-testid="watch-ad-credits-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onWatchAdForCredits();
              }}
              className="min-h-[32px] inline-flex items-center gap-1.5 rounded-lg border border-violet-500/55 bg-violet-950/40 px-2.5 py-1 text-xs font-semibold text-violet-200 transition-colors hover:bg-violet-900/55 disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-violet-400 whitespace-nowrap cursor-pointer tabular-nums"
            >
              <svg viewBox="0 0 24 24" className="h-3 w-3 fill-current text-violet-300" aria-hidden="true">
                <polygon points="6,4 20,12 6,20" />
              </svg>
              +{REWARDED_AD_CREDITS_BONUS} Shards
            </button>

            <div className="flex items-center gap-1.5 rounded-lg border border-violet-900/50 bg-[#0b0716] px-2.5 py-1 min-h-[32px]">
              <PickupSpriteIcon id="orb" size={16} />
              <span
                data-testid="customizer-credits"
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
              aria-label="Done, close upgrades shop"
              className="min-h-[32px] rounded-lg bg-gradient-to-r from-[#9333ea] to-[#db2777] px-3.5 py-1 text-xs font-bold text-white shadow-[0_4px_14px_rgba(217,70,239,0.4)] transition-colors hover:from-[#7e22ce] hover:to-[#be185d] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-fuchsia-400 whitespace-nowrap cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>

        {/* Scrollable Shop Body */}
        <div
          className="flex-1 min-h-0 overflow-y-auto custom-scrollbar px-3 sm:px-4 py-2.5 flex flex-col gap-2.5"
          data-testid="shop-panel-upgrades"
        >
          {/* Compact Combined Launch Stats Bar */}
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 rounded-xl border border-violet-900/45 bg-[#0f091e] px-3 py-2 font-mono text-[11px] tabular-nums">
            <div className="flex items-center justify-between gap-1 text-zinc-400">
              <span>Speed</span>
              <span className="font-bold text-fuchsia-300">{speedPct}%</span>
            </div>
            <div className="flex items-center justify-between gap-1 text-zinc-400">
              <span>Shields</span>
              <span className="font-bold text-emerald-300">{startShields}</span>
            </div>
            <div className="flex items-center justify-between gap-1 text-zinc-400">
              <span>Pull</span>
              <span className="font-bold text-cyan-300">{pullRange}px</span>
            </div>
            <div className="flex items-center justify-between gap-1 text-zinc-400">
              <span>Dash</span>
              <span className="font-bold text-violet-300">{dashCd}s</span>
            </div>
            <div className="flex items-center justify-between gap-1 text-zinc-400">
              <span>Buffs</span>
              <span className="font-bold text-pink-300">+{buffBonus}%</span>
            </div>
            <div className="flex items-center justify-between gap-1 text-zinc-400">
              <span>Shards</span>
              <span className="font-bold text-amber-300">+{shardBonus}%</span>
            </div>
          </div>

          {/* 3x2 Permanent Upgrades Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
            {UPGRADE_CATALOG.map((upg) => {
              const level = progression.upgrades[upg.id] ?? 0;
              const isMaxed = level >= upg.maxLevel;
              const cost = getUpgradeCost(upg.id, level);
              const canAfford = !isMaxed && progression.credits >= cost;
              const statLine = getUpgradeStatSummary(upg.id, level, upg.maxLevel);

              return (
                <div
                  key={upg.id}
                  data-testid={`upgrade-card-${upg.id}`}
                  className={`flex flex-col justify-between gap-2 rounded-xl border p-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] transition-colors ${
                    canAfford
                      ? 'border-fuchsia-500/45 bg-gradient-to-b from-[#23143c] to-[#130b24] hover:border-fuchsia-400/75'
                      : 'border-violet-900/45 bg-gradient-to-b from-[#1b1233] to-[#110b22] hover:border-violet-700/60'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2.5">
                      <UpgradeIcon id={upg.id} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1.5">
                          <h3 className="text-xs sm:text-[13px] font-bold text-white truncate">
                            {upg.name}
                          </h3>
                          <span
                            data-testid={`upgrade-level-${upg.id}`}
                            className="font-mono text-[10px] font-semibold text-teal-300 tabular-nums shrink-0"
                          >
                            Lv.{level}/{upg.maxLevel}
                          </span>
                        </div>
                        <p className="text-[11px] text-zinc-400 leading-tight mt-0.5 truncate">
                          {UPGRADE_BLURBS[upg.id]}
                        </p>
                      </div>
                    </div>

                    <div className="mt-2 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1" aria-hidden="true">
                        {Array.from({ length: upg.maxLevel }).map((_, idx) => (
                          <span
                            key={idx}
                            className={`h-1.5 w-2.5 rounded-sm transition-colors ${
                              idx < level
                                ? upg.id === 'shield'
                                  ? 'bg-teal-400'
                                  : upg.id === 'magnet'
                                    ? 'bg-cyan-400'
                                    : upg.id === 'dash'
                                      ? 'bg-violet-400'
                                      : upg.id === 'overclock' || upg.id === 'greed'
                                        ? 'bg-amber-400'
                                        : 'bg-fuchsia-400'
                                : 'bg-[#0c0718] border border-violet-900/60'
                            }`}
                          />
                        ))}
                      </div>
                      <span className="font-mono text-[10px] font-medium text-zinc-300 tabular-nums whitespace-nowrap">
                        {statLine}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={!canAfford || adBusy}
                    data-testid={`upgrade-btn-${upg.id}`}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onPurchaseUpgrade(upg.id);
                    }}
                    className={`w-full min-h-[32px] rounded-lg px-3 py-1 text-xs font-bold transition-all focus-visible:outline-2 focus-visible:outline-fuchsia-400 whitespace-nowrap tabular-nums ${
                      isMaxed
                        ? 'border border-emerald-500/40 bg-emerald-950/35 text-emerald-300 cursor-default'
                        : canAfford
                          ? 'bg-gradient-to-r from-[#9333ea] to-[#db2777] text-white shadow-[0_4px_14px_rgba(217,70,239,0.38)] hover:from-[#7e22ce] hover:to-[#be185d] active:scale-[0.98] cursor-pointer'
                          : 'border border-violet-900/40 bg-[#0d0819] text-zinc-500 cursor-not-allowed'
                    }`}
                  >
                    {isMaxed ? 'Max Level' : `Upgrade · ${cost}`}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Next-Run Tactical Ad & Shard Boosts */}
          <div className="pt-1 border-t border-violet-900/45">
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-1.5">
              <div className="flex items-baseline gap-2">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-zinc-200">
                  Next-Run Tactical Boosts
                </h3>
                <span className="font-mono text-[10px] text-fuchsia-300 tabular-nums">
                  {armedCount}/{RUN_BOOST_CATALOG.length} Armed
                </span>
              </div>
              <p className="text-[11px] text-zinc-400">
                Arm free by watching an ad or spend Neon Shards for your next launch.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
              {RUN_BOOST_CATALOG.map((boost) => {
                const isArmed = armedBoosts[boost.id];
                const canAfford = progression.credits >= boost.cost;
                return (
                  <div
                    key={boost.id}
                    data-testid={`boost-card-${boost.id}`}
                    className={`flex flex-col justify-between gap-2 rounded-xl border p-2.5 transition-colors ${
                      isArmed
                        ? 'border-emerald-500/50 bg-emerald-950/20'
                        : 'border-violet-900/45 bg-[#150d28]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate">
                          {boost.name}
                        </div>
                        <div className="text-[11px] leading-tight mt-0.5" style={{ color: boost.accentHex }}>
                          {boost.effectLabel}
                        </div>
                      </div>
                      {isArmed && (
                        <span className="font-mono text-[10px] font-bold text-emerald-300 shrink-0">
                          ARMED
                        </span>
                      )}
                    </div>

                    {isArmed ? (
                      <div className="min-h-[32px] flex items-center justify-center rounded-lg border border-emerald-500/35 bg-emerald-950/30 px-2 text-xs font-semibold text-emerald-300">
                        Ready for Next Run
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-1.5">
                        {onWatchAdForBoost && (
                          <button
                            type="button"
                            disabled={adBusy}
                            data-testid={`boost-ad-btn-${boost.id}`}
                            onClick={(e) => {
                              e.currentTarget.blur();
                              onWatchAdForBoost(boost.id);
                            }}
                            className="min-h-[32px] inline-flex items-center justify-center gap-1 rounded-lg bg-[#7c3aed] px-2 py-1 text-[11px] font-bold text-white transition-colors hover:bg-[#6d28d9] disabled:opacity-45 cursor-pointer whitespace-nowrap"
                          >
                            <svg viewBox="0 0 24 24" className="h-3 w-3 fill-current shrink-0" aria-hidden="true">
                              <polygon points="6,4 20,12 6,20" />
                            </svg>
                            Free Ad
                          </button>
                        )}
                        {onPurchaseBoost && (
                          <button
                            type="button"
                            disabled={!canAfford || adBusy}
                            data-testid={`boost-buy-btn-${boost.id}`}
                            onClick={(e) => {
                              e.currentTarget.blur();
                              onPurchaseBoost(boost.id);
                            }}
                            className={`min-h-[32px] rounded-lg px-2 py-1 text-[11px] font-bold transition-colors whitespace-nowrap tabular-nums ${
                              canAfford
                                ? 'border border-teal-500/50 bg-teal-950/40 text-teal-200 hover:bg-teal-900/55 cursor-pointer'
                                : 'border border-violet-900/40 bg-[#0d0819] text-zinc-500 cursor-not-allowed'
                            }`}
                          >
                            {boost.cost} Shards
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
