import React from 'react';
import {
  PlayerCustomization,
  PlayerProgression,
  REWARDED_AD_CREDITS_BONUS,
  SHIP_SKINS,
  TRAIL_COLORS,
  UPGRADE_CATALOG,
  countArmedBoosts,
  getShipSkin,
  getTrailColor,
  getUpgradeCost,
  isSkinUnlocked,
  isTrailUnlocked,
} from '../game/customization';
import { getNextOverlordWave, getOverlordForWave } from '../game/pantheon';
import { BossPreviewCanvas } from './EnemyAndBossPreview';
import { PickupSpriteIcon } from './PickupSpriteIcon';
import { ShipSpriteIcon } from './ShipSpriteIcon';
import { TrailSpriteIcon } from './TrailSpriteIcon';

interface TitleOverlayProps {
  bestScore: number;
  bestWave: number;
  credits: number;
  muted: boolean;
  customization: PlayerCustomization;
  progression: PlayerProgression;
  defeatedOverlords: number[];
  adBusy?: boolean;
  onStart: () => void;
  onWatchAdForCredits?: () => void;
  onOpenCustomizer: () => void;
  onOpenHangar: () => void;
  onOpenCodex: () => void;
  onOpenAudioSettings: () => void;
  onToggleMute: () => void;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  bestScore,
  bestWave,
  credits,
  muted,
  customization,
  progression,
  defeatedOverlords,
  adBusy = false,
  onStart,
  onWatchAdForCredits,
  onOpenCustomizer,
  onOpenHangar,
  onOpenCodex,
  onOpenAudioSettings,
  onToggleMute,
}) => {
  const activeSkin = getShipSkin(customization.skinId);
  const activeTrail = getTrailColor(customization.trailId);

  const totalUpgradeLevels = UPGRADE_CATALOG.reduce(
    (sum, u) => sum + (progression.upgrades[u.id] ?? 0),
    0
  );
  const maxUpgradeLevels = UPGRADE_CATALOG.reduce((sum, u) => sum + u.maxLevel, 0);
  const armedBoostCount = countArmedBoosts(progression.activeBoosts);
  const canAffordAnyUpgrade = UPGRADE_CATALOG.some((u) => {
    const lv = progression.upgrades[u.id] ?? 0;
    return lv < u.maxLevel && progression.credits >= getUpgradeCost(u.id, lv);
  });

  const unlockedSkinsCount = SHIP_SKINS.filter((s) => isSkinUnlocked(progression, s.id)).length;
  const unlockedTrailsCount = TRAIL_COLORS.filter((t) => isTrailUnlocked(progression, t.id)).length;
  const totalUnlockedCosmetics = unlockedSkinsCount + unlockedTrailsCount;
  const totalCosmetics = SHIP_SKINS.length + TRAIL_COLORS.length;

  const defeatedCount = defeatedOverlords.length;
  const nextBossWave = getNextOverlordWave(Math.max(1, bestWave));
  const nextOverlord = getOverlordForWave(nextBossWave);

  return (
    <div
      className="animate-overlay-fade absolute inset-0 z-20 h-full overflow-hidden pointer-events-auto"
      style={{
        background:
          'radial-gradient(circle at 50% 44%, rgba(11, 7, 23, 0.45) 0%, rgba(8, 5, 18, 0.92) 74%)',
      }}
    >
      <div className="h-full w-full flex flex-col justify-between gap-2 sm:gap-4 [@media(max-height:520px)]:gap-1.5 pl-[max(14px,env(safe-area-inset-left))] pr-[max(14px,env(safe-area-inset-right))] sm:px-7 pt-[max(10px,env(safe-area-inset-top))] pb-[max(10px,env(safe-area-inset-bottom))]">
        {/* Top Utility Row: Best Score, Shards, Ad Bonus, Overlords & Audio */}
        <div className="flex items-center justify-between gap-3 shrink-0 max-w-[1280px] w-full mx-auto">
          <div className="flex flex-wrap items-center gap-x-2.5 sm:gap-x-3 gap-y-0.5 text-xs sm:text-sm font-medium text-zinc-400 tabular-nums hud-text-shadow">
            {bestScore > 0 && (
              <span data-testid="title-world-best">
                Best <span className="font-mono font-bold text-amber-300 ml-1">{bestScore.toLocaleString()}</span>
              </span>
            )}
            {bestScore > 0 && <span aria-hidden="true">·</span>}
              <span>
                Shards <span className="font-mono font-bold text-teal-300 ml-1">{credits}</span>
              </span>
            {onWatchAdForCredits && (
              <button
                type="button"
                tabIndex={-1}
                disabled={adBusy}
                data-testid="title-ad-shards-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onWatchAdForCredits();
                }}
                className="inline-flex items-center gap-1 rounded-md border border-violet-500/50 bg-violet-950/45 px-2 py-0.5 text-[11px] font-semibold text-violet-200 transition-colors hover:bg-violet-900/60 disabled:opacity-45 whitespace-nowrap cursor-pointer tabular-nums"
              >
                <svg viewBox="0 0 24 24" className="h-2.5 w-2.5 fill-current text-violet-300" aria-hidden="true">
                  <polygon points="6,4 20,12 6,20" />
                </svg>
                +{REWARDED_AD_CREDITS_BONUS} Shards
              </button>
            )}
            {defeatedCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  Overlords <span className="font-mono font-bold text-rose-300 ml-1">{defeatedCount}/20</span>
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              tabIndex={-1}
              data-testid="open-audio-settings-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenAudioSettings();
              }}
              aria-label="Audio settings"
              title="Audio Settings"
              className="flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-xl border border-violet-900/60 bg-[#140d26]/90 text-zinc-200 transition-colors hover:border-fuchsia-400/60 hover:bg-[#1d1236] hover:text-white focus-visible:outline-2 focus-visible:outline-fuchsia-500 cursor-pointer shrink-0"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <line x1="4" y1="21" x2="4" y2="14" />
                <line x1="4" y1="10" x2="4" y2="3" />
                <line x1="12" y1="21" x2="12" y2="12" />
                <line x1="12" y1="8" x2="12" y2="3" />
                <line x1="20" y1="21" x2="20" y2="16" />
                <line x1="20" y1="12" x2="20" y2="3" />
                <line x1="2" y1="14" x2="6" y2="14" />
                <line x1="10" y1="8" x2="14" y2="8" />
                <line x1="18" y1="16" x2="22" y2="16" />
              </svg>
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
              title={muted ? 'Unmute (M)' : 'Mute (M)'}
              className="flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-xl border border-violet-900/60 bg-[#140d26]/90 text-zinc-200 transition-colors hover:border-fuchsia-400/60 hover:bg-[#1d1236] focus-visible:outline-2 focus-visible:outline-fuchsia-500 cursor-pointer shrink-0"
            >
              {muted ? (
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M11 5 6 9H2v6h4l5 4V5z" />
                  <line x1="22" y1="9" x2="16" y2="15" />
                  <line x1="16" y1="9" x2="22" y2="15" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M11 5 6 9H2v6h4l5 4V5z" />
                  <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                  <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                </svg>
              )}
            </button>
          </div>
        </div>

        {/* Centered Hero Lockup + Sole Play Now CTA + Compact 3-Tile Action Dock */}
        <div className="flex-1 min-h-0 flex flex-col items-center justify-center text-center w-full max-w-[700px] mx-auto">
          <svg
            viewBox="0 0 460 116"
            className="animate-hero-float w-full max-w-[205px] sm:max-w-[310px] lg:max-w-[360px] [@media(max-height:700px)]:max-w-[195px] [@media(max-height:500px)]:max-w-[160px] h-auto mb-1.5 sm:mb-2.5 [@media(max-height:500px)]:mb-1 drop-shadow-[0_6px_24px_rgba(192,38,211,0.36)] shrink-0"
            role="img"
            aria-label="Neon Pulse"
          >
            <g transform="translate(46, 58)">
              <polygon
                points="0,-32 32,0 0,32 -32,0"
                fill="#170b2e"
                stroke="#e879f9"
                strokeWidth="2.5"
              />
              <polygon
                points="0,-21 21,0 0,21 -21,0"
                fill="#c026d3"
                stroke="#f5d0fe"
                strokeWidth="2"
              />
              <polygon points="8,0 -5,-7 -2,0 -5,7" fill="#fdf4ff" />
              <circle cx="-38" cy="0" r="2.5" fill="#f43f5e" />
              <circle cx="38" cy="0" r="2.5" fill="#2dd4bf" />
            </g>

            <text
              x="100"
              y="63"
              fill="#ffffff"
              fontFamily="Outfit, system-ui, sans-serif"
              fontWeight="800"
              fontSize="52"
              letterSpacing="3"
            >
              NEON
            </text>
            <text
              x="258"
              y="63"
              fill="#e879f9"
              fontFamily="Outfit, system-ui, sans-serif"
              fontWeight="800"
              fontSize="52"
              letterSpacing="3"
            >
              PULSE
            </text>

            <line x1="100" y1="80" x2="294" y2="80" stroke="#9333ea" strokeWidth="2.5" />
            <line x1="304" y1="80" x2="364" y2="80" stroke="#e879f9" strokeWidth="2.5" />
            <line x1="374" y1="80" x2="418" y2="80" stroke="#2dd4bf" strokeWidth="2.5" />
          </svg>

          <p className="text-[11px] sm:text-[13px] text-zinc-300 max-w-[300px] sm:max-w-md mb-3 sm:mb-4 [@media(max-height:700px)]:mb-2 [@media(max-height:520px)]:hidden leading-snug hud-text-shadow shrink-0">
            Outmaneuver 6 hostile classes, survive 60s Overlord duels every 5th wave, and upgrade your starfighter.
          </p>

          {/* Sole Center Hero CTA */}
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStart();
            }}
            className="cta-sheen relative overflow-hidden w-full max-w-[240px] sm:w-auto sm:max-w-none inline-flex items-center justify-center gap-2.5 min-h-[44px] sm:min-h-[48px] [@media(max-height:500px)]:min-h-[38px] px-8 sm:px-12 py-2 sm:py-2.5 rounded-xl bg-gradient-to-r from-[#9333ea] to-[#db2777] text-white font-bold text-sm sm:text-base tracking-wide shadow-[0_12px_34px_rgba(217,70,239,0.48),inset_0_1px_0_rgba(255,255,255,0.24)] transition-transform duration-150 hover:from-[#7e22ce] hover:to-[#be185d] hover:scale-[1.02] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fuchsia-400 whitespace-nowrap cursor-pointer shrink-0"
          >
            <svg viewBox="0 0 24 24" className="h-4.5 w-4.5 fill-current" aria-hidden="true">
              <polygon points="6,4 20,12 6,20" />
            </svg>
            Play Now
          </button>

          {/* Compact 3-Button Action Dock */}
          <div
            data-testid="title-dock"
            className="mt-3 sm:mt-4 [@media(max-height:700px)]:mt-2.5 [@media(max-height:500px)]:mt-1.5 w-full max-w-[620px] grid grid-cols-3 gap-2 sm:gap-2.5 text-left shrink-0"
          >
            {/* Tile 1: Shop (Permanent Upgrades) */}
            <button
              type="button"
              data-testid="open-customizer-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenCustomizer();
              }}
              className="group flex flex-col sm:flex-row items-center justify-center sm:justify-start gap-1 sm:gap-2.5 rounded-xl border border-violet-900/55 border-t-fuchsia-700/45 bg-[#150d28]/94 px-2 sm:px-3 py-2 [@media(max-height:500px)]:py-1.5 min-h-[58px] sm:min-h-[54px] [@media(max-height:500px)]:min-h-[46px] text-center sm:text-left transition-all duration-150 hover:border-teal-400/60 hover:bg-[#1d1236] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fuchsia-400 cursor-pointer"
            >
              <div className="flex h-7 w-7 sm:h-8 sm:w-8 [@media(max-height:500px)]:h-6 [@media(max-height:500px)]:w-6 shrink-0 items-center justify-center rounded-lg border border-teal-500/35 bg-teal-950/25">
                <PickupSpriteIcon id="powerup_nova" size={20} />
              </div>
              <div className="min-w-0 w-full sm:flex-1">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 sm:gap-1">
                  <span className="text-xs font-bold text-white whitespace-nowrap">Shop</span>
                  <span className="font-mono text-[10px] font-semibold text-teal-300 tabular-nums whitespace-nowrap">
                    {totalUpgradeLevels}/{maxUpgradeLevels} Lv
                  </span>
                </div>
                <div className="hidden sm:block text-[11px] text-zinc-400 truncate mt-0.5 [@media(max-height:500px)]:hidden">
                  {armedBoostCount > 0 ? (
                    <span className="text-emerald-300 font-medium">{armedBoostCount} Boost Armed</span>
                  ) : canAffordAnyUpgrade ? (
                    <span className="text-teal-300 font-medium">Upgrade Ready</span>
                  ) : (
                    'Upgrades & Boosts'
                  )}
                </div>
              </div>
            </button>

            {/* Tile 2: Skins & Trails */}
            <button
              type="button"
              data-testid="open-hangar-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenHangar();
              }}
              className="group flex flex-col sm:flex-row items-center justify-center sm:justify-start gap-1 sm:gap-2.5 rounded-xl border border-violet-900/55 border-t-fuchsia-700/45 bg-[#150d28]/94 px-2 sm:px-3 py-2 [@media(max-height:500px)]:py-1.5 min-h-[58px] sm:min-h-[54px] [@media(max-height:500px)]:min-h-[46px] text-center sm:text-left transition-all duration-150 hover:border-fuchsia-400/60 hover:bg-[#1d1236] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fuchsia-400 cursor-pointer"
            >
              <div className="flex h-7 w-7 sm:h-8 sm:w-8 [@media(max-height:500px)]:h-6 [@media(max-height:500px)]:w-6 shrink-0 flex-col items-center justify-center rounded-lg border border-fuchsia-500/35 bg-[#0c0718] overflow-hidden">
                <ShipSpriteIcon skinId={activeSkin.id} size={18} />
                <TrailSpriteIcon trailId={activeTrail.id} width={22} height={5} />
              </div>
              <div className="min-w-0 w-full sm:flex-1">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 sm:gap-1">
                  <span className="text-xs font-bold text-white whitespace-nowrap">Skins</span>
                  <span className="font-mono text-[10px] font-semibold text-fuchsia-300 tabular-nums whitespace-nowrap">
                    {totalUnlockedCosmetics}/{totalCosmetics}
                  </span>
                </div>
                <div
                  data-testid="home-active-build"
                  className="hidden sm:block text-[11px] text-zinc-400 truncate mt-0.5 [@media(max-height:500px)]:hidden"
                >
                  {activeSkin.name} · {activeTrail.name}
                </div>
              </div>
            </button>

            {/* Tile 3: Codex (6 Enemies + 20 Overlords) */}
            <button
              type="button"
              data-testid="open-codex-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenCodex();
              }}
              className="group flex flex-col sm:flex-row items-center justify-center sm:justify-start gap-1 sm:gap-2.5 rounded-xl border border-violet-900/55 border-t-fuchsia-700/45 bg-[#150d28]/94 px-2 sm:px-3 py-2 [@media(max-height:500px)]:py-1.5 min-h-[58px] sm:min-h-[54px] [@media(max-height:500px)]:min-h-[46px] text-center sm:text-left transition-all duration-150 hover:border-rose-400/60 hover:bg-[#1d1236] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fuchsia-400 cursor-pointer"
            >
              <div className="flex h-7 w-7 sm:h-8 sm:w-8 [@media(max-height:500px)]:h-6 [@media(max-height:500px)]:w-6 shrink-0 items-center justify-center rounded-lg border border-rose-500/35 bg-[#0c0718]">
                <BossPreviewCanvas overlordId={nextOverlord.def.id} size={22} />
              </div>
              <div className="min-w-0 w-full sm:flex-1">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 sm:gap-1">
                  <span className="text-xs font-bold text-white whitespace-nowrap">Codex</span>
                  <span className="font-mono text-[10px] font-semibold text-rose-300 tabular-nums whitespace-nowrap">
                    {defeatedCount}/20
                  </span>
                </div>
                <div className="hidden sm:block text-[11px] text-zinc-400 truncate mt-0.5 [@media(max-height:500px)]:hidden">
                  W{nextBossWave} · {nextOverlord.def.name}
                </div>
              </div>
            </button>
          </div>
        </div>

        {/* Single Flat Borderless Control Hint Line */}
        <div className="text-center text-[11px] sm:text-xs text-zinc-400 tracking-wide hud-text-shadow shrink-0 [@media(max-height:440px)]:hidden">
          <span className="sm:hidden">Touch Pad or Drag to Steer · Tap Dash to Boost</span>
          <span className="hidden sm:inline">Drag or WASD / Arrows Move · Space Dash · P Pause · M Mute</span>
        </div>
      </div>
    </div>
  );
};
