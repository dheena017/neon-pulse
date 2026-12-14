import React from 'react';
import {
  HudSnapshot,
  MAGNET_DURATION,
  MULTIPLIER_DURATION,
  SHIELD_DURATION,
  SLOWMO_DURATION,
} from '../game/engine';
import { toRoman } from '../game/pantheon';
import { PickupSpriteIcon } from './PickupSpriteIcon';

interface HudOverlayProps {
  hud: HudSnapshot;
  muted: boolean;
  layout?: 'desktop-header' | 'portrait-header' | 'landscape-floating';
  portraitHeader?: boolean;
  tabletPortrait?: boolean;
  stageWidth?: number;
  onToggleMute: () => void;
  onOpenAudioSettings?: () => void;
  onPause: () => void;
}

export const HudOverlay: React.FC<HudOverlayProps> = ({
  hud,
  muted,
  layout,
  portraitHeader = false,
  tabletPortrait = false,
  stageWidth,
  onToggleMute,
  onOpenAudioSettings,
  onPause,
}) => {
  const mode = layout ?? (portraitHeader ? 'portrait-header' : 'landscape-floating');
  const isPortrait = mode === 'portrait-header';
  const isDesktopHeader = mode === 'desktop-header';
  const isLandscapeFloating = mode === 'landscape-floating';
  const isRichPortrait = isPortrait && tabletPortrait;

  const { shieldTimer, slowMoTimer, multiplierTimer, magnetTimer } = hud.activePowerUps;
  const hasPowerUps =
    shieldTimer > 0 || slowMoTimer > 0 || multiplierTimer > 0 || magnetTimer > 0;

  const waveProgressRatio =
    hud.waveDuration > 0
      ? Math.max(0.02, Math.min(1, 1 - hud.waveTimeLeft / hud.waveDuration))
      : 0;

  const isDashReady = hud.dashCooldown <= 0.02;
  const dashMaxCd = Math.max(0.2, hud.dashCooldownMax);
  const dashReadyRatio = isDashReady
    ? 1
    : Math.max(0.02, Math.min(1, 1 - hud.dashCooldown / dashMaxCd));

  const utilityButtons = (
    <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
      {onOpenAudioSettings && (isDesktopHeader || isRichPortrait || isLandscapeFloating) && (
        <button
          type="button"
          tabIndex={-1}
          data-testid="hud-audio-settings-btn"
          onClick={(e) => {
            e.currentTarget.blur();
            onOpenAudioSettings();
          }}
          aria-label="Audio settings"
          title="Audio Settings"
          className={`pointer-events-auto relative items-center justify-center rounded-lg border border-violet-900/55 bg-[#140d26] text-zinc-200 transition-colors hover:border-fuchsia-400/60 hover:bg-[#1d1236] hover:text-white focus-visible:outline-2 focus-visible:outline-fuchsia-500 cursor-pointer ${
            isLandscapeFloating ? 'hidden min-[560px]:flex h-9 w-9' : 'flex h-10 w-10'
          }`}
        >
          <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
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
      )}
      <button
        type="button"
        tabIndex={-1}
        onClick={(e) => {
          e.currentTarget.blur();
          onToggleMute();
        }}
        aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
        title={muted ? 'Unmute (M)' : 'Mute (M)'}
        className={`pointer-events-auto relative flex items-center justify-center rounded-lg border border-violet-900/55 bg-[#140d26] text-zinc-200 transition-colors hover:border-fuchsia-400/50 hover:bg-[#1d1236] hover:text-white focus-visible:outline-2 focus-visible:outline-fuchsia-500 cursor-pointer ${
          isLandscapeFloating ? 'h-9 w-9' : 'h-10 w-10'
        }`}
      >
        {muted ? (
          <svg
            viewBox="0 0 24 24"
            className="h-4.5 w-4.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M11 5 6 9H2v6h4l5 4V5z" />
            <line x1="22" y1="9" x2="16" y2="15" />
            <line x1="16" y1="9" x2="22" y2="15" />
          </svg>
        ) : (
          <svg
            viewBox="0 0 24 24"
            className="h-4.5 w-4.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M11 5 6 9H2v6h4l5 4V5z" />
            <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
            <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
          </svg>
        )}
        {isDesktopHeader && (
          <span
            aria-hidden="true"
            className="absolute bottom-0.5 right-1 font-mono text-[8px] font-semibold leading-none text-zinc-500"
          >
            M
          </span>
        )}
      </button>

      <button
        type="button"
        tabIndex={-1}
        onClick={(e) => {
          e.currentTarget.blur();
          onPause();
        }}
        aria-label="Pause game"
        title="Pause (P)"
        className={`pointer-events-auto relative flex items-center justify-center rounded-lg border border-violet-900/55 bg-[#140d26] text-zinc-200 transition-colors hover:border-fuchsia-400/50 hover:bg-[#1d1236] hover:text-white focus-visible:outline-2 focus-visible:outline-fuchsia-500 cursor-pointer ${
          isLandscapeFloating ? 'h-9 w-9' : 'h-10 w-10'
        }`}
      >
        <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="currentColor" aria-hidden="true">
          <rect x="6.5" y="4.5" width="3.75" height="15" rx="1" />
          <rect x="13.75" y="4.5" width="3.75" height="15" rx="1" />
        </svg>
        {isDesktopHeader && (
          <span
            aria-hidden="true"
            className="absolute bottom-0.5 right-1 font-mono text-[8px] font-semibold leading-none text-zinc-500"
          >
            P
          </span>
        )}
      </button>
    </div>
  );

  const shieldSockets = hud.maxShieldCharges > 0 && (
    <div
      data-testid="hud-shield-charges"
      aria-label={`Shield charges: ${hud.shieldCharges} of ${hud.maxShieldCharges}`}
      className={
        isPortrait
          ? 'flex items-center gap-1.5 shrink-0'
          : 'flex flex-col justify-center gap-0.5 shrink-0'
      }
    >
      <span className="text-[10px] font-semibold tracking-wider text-zinc-500 uppercase leading-none">
        Shield
      </span>
      <div className={`flex items-center gap-1 ${isPortrait ? '' : 'pt-0.5'}`}>
        {Array.from({ length: hud.maxShieldCharges }).map((_, idx) => {
          const filled = idx < hud.shieldCharges;
          return (
            <svg
              key={idx}
              viewBox="0 0 24 24"
              className={`h-4 w-4 transition-opacity ${
                filled ? 'text-emerald-400 opacity-100' : 'text-zinc-600 opacity-45'
              }`}
              fill={filled ? 'rgba(16,185,129,0.36)' : 'none'}
              stroke="currentColor"
              strokeWidth="2.1"
              aria-hidden="true"
            >
              <path d="M12 3l7 3.5v5c0 4.5-3 7.8-7 9.5-4-1.7-7-5-7-9.5v-5L12 3z" />
            </svg>
          );
        })}
      </div>
    </div>
  );

  const dashReadout = isDesktopHeader && (
    <div className="flex flex-col justify-center gap-1 min-w-[66px] shrink-0">
      <div className="flex items-center justify-between gap-2 leading-none">
        <span className="text-[10px] font-semibold tracking-wider text-zinc-500 uppercase">
          Dash
        </span>
        <span
          className={`font-mono text-[10px] font-bold tabular-nums ${
            isDashReady ? 'text-teal-300' : 'text-zinc-400'
          }`}
        >
          {isDashReady ? 'READY' : `${hud.dashCooldown.toFixed(1)}s`}
        </span>
      </div>
      <div className="w-full h-1 rounded-full bg-zinc-800 overflow-hidden" aria-hidden="true">
        <div
          className={`h-full origin-left transition-transform duration-100 ${
            isDashReady ? 'bg-teal-400' : 'bg-teal-500/65'
          }`}
          style={{ transform: `scaleX(${dashReadyRatio})` }}
        />
      </div>
    </div>
  );

  // Unified flat cockpit Combo gauge (zero pill border)
  const comboMeter = hud.combo > 1 && (
    <div
      data-testid="hud-combo"
      className={
        isPortrait
          ? 'flex items-center gap-2 shrink-0'
          : 'flex flex-col justify-center gap-1 min-w-[74px] shrink-0'
      }
    >
      <div className="flex items-baseline justify-between gap-1.5 leading-none">
        <span className="text-[10px] font-semibold tracking-wider text-zinc-500 uppercase">
          Combo
        </span>
        <span className="font-mono text-xs font-bold text-fuchsia-300 tabular-nums">
          x{hud.combo}
        </span>
      </div>
      <div
        className={`h-1 rounded-full bg-zinc-800 overflow-hidden ${isPortrait ? 'w-12' : 'w-full'}`}
      >
        <div
          className="h-full bg-fuchsia-400 origin-left transition-transform duration-100"
          style={{ transform: `scaleX(${Math.max(0.02, hud.comboRatio)})` }}
        />
      </div>
    </div>
  );

  // Unified flat cockpit Power-Up gauges (zero individual pill boxes)
  const activePowerUps = hasPowerUps && (
    <div
      data-testid="hud-powerups"
      className="flex flex-wrap items-center gap-3 shrink-0"
    >
      {shieldTimer > 0 && (
        <div
          data-testid="hud-powerup-shield"
          className="flex items-center gap-1.5 shrink-0"
        >
          <PickupSpriteIcon id="powerup_shield" size={16} />
          <div className="flex flex-col justify-center gap-1 min-w-[58px]">
            <div className="flex items-baseline justify-between gap-1.5 leading-none">
              <span className="text-[10px] font-semibold text-teal-200 uppercase tracking-wider">
                Shield
              </span>
              <span className="font-mono text-[10px] font-bold text-teal-300 tabular-nums">
                {shieldTimer.toFixed(1)}s
              </span>
            </div>
            <div className="w-full h-1 rounded-full bg-zinc-800 overflow-hidden">
              <div
                className="h-full bg-teal-400 origin-left transition-transform duration-100"
                style={{
                  transform: `scaleX(${Math.max(0.02, Math.min(1, shieldTimer / Math.max(SHIELD_DURATION, shieldTimer)))})`,
                }}
              />
            </div>
          </div>
        </div>
      )}

      {slowMoTimer > 0 && (
        <div
          data-testid="hud-powerup-slowmo"
          className="flex items-center gap-1.5 shrink-0"
        >
          <PickupSpriteIcon id="powerup_slowmo" size={16} />
          <div className="flex flex-col justify-center gap-1 min-w-[60px]">
            <div className="flex items-baseline justify-between gap-1.5 leading-none">
              <span className="text-[10px] font-semibold text-fuchsia-200 uppercase tracking-wider">
                Slow
              </span>
              <span className="font-mono text-[10px] font-bold text-fuchsia-300 tabular-nums">
                {slowMoTimer.toFixed(1)}s
              </span>
            </div>
            <div className="w-full h-1 rounded-full bg-zinc-800 overflow-hidden">
              <div
                className="h-full bg-fuchsia-400 origin-left transition-transform duration-100"
                style={{
                  transform: `scaleX(${Math.max(0.02, Math.min(1, slowMoTimer / Math.max(SLOWMO_DURATION, slowMoTimer)))})`,
                }}
              />
            </div>
          </div>
        </div>
      )}

      {multiplierTimer > 0 && (
        <div
          data-testid="hud-powerup-multiplier"
          className="flex items-center gap-1.5 shrink-0"
        >
          <PickupSpriteIcon id="powerup_multiplier" size={16} />
          <div className="flex flex-col justify-center gap-1 min-w-[54px]">
            <div className="flex items-baseline justify-between gap-1.5 leading-none">
              <span className="text-[10px] font-semibold text-amber-200 uppercase tracking-wider">
                2x
              </span>
              <span className="font-mono text-[10px] font-bold text-amber-300 tabular-nums">
                {multiplierTimer.toFixed(1)}s
              </span>
            </div>
            <div className="w-full h-1 rounded-full bg-zinc-800 overflow-hidden">
              <div
                className="h-full bg-amber-400 origin-left transition-transform duration-100"
                style={{
                  transform: `scaleX(${Math.max(0.02, Math.min(1, multiplierTimer / Math.max(MULTIPLIER_DURATION, multiplierTimer)))})`,
                }}
              />
            </div>
          </div>
        </div>
      )}

      {magnetTimer > 0 && (
        <div
          data-testid="hud-powerup-magnet"
          className="flex items-center gap-1.5 shrink-0"
        >
          <PickupSpriteIcon id="powerup_magnet" size={16} />
          <div className="flex flex-col justify-center gap-1 min-w-[58px]">
            <div className="flex items-baseline justify-between gap-1.5 leading-none">
              <span className="text-[10px] font-semibold text-cyan-200 uppercase tracking-wider">
                Magnet
              </span>
              <span className="font-mono text-[10px] font-bold text-cyan-300 tabular-nums">
                {magnetTimer.toFixed(1)}s
              </span>
            </div>
            <div className="w-full h-1 rounded-full bg-zinc-800 overflow-hidden">
              <div
                className="h-full bg-cyan-400 origin-left transition-transform duration-100"
                style={{
                  transform: `scaleX(${Math.max(0.02, Math.min(1, magnetTimer / Math.max(MAGNET_DURATION, magnetTimer)))})`,
                }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );

  const telemetryStrip = (
    <div
      className={`flex items-center min-w-0 ${
        isDesktopHeader
          ? 'gap-3.5 lg:gap-4.5'
          : isPortrait
            ? 'gap-3 px-3 py-1.5 rounded-lg bg-[#140d26] border border-violet-900/55'
            : 'gap-3 px-3 py-1.5 rounded-lg bg-[#080512]/88 border border-violet-900/55 backdrop-blur-sm'
      }`}
    >
      {/* Score */}
      <div className="flex flex-col justify-center gap-0.5 shrink-0">
        <div className="flex items-center gap-1.5 leading-none">
          <span className="text-[10px] font-semibold tracking-wider text-zinc-400 uppercase">
            Score
          </span>
          {hud.scoreMultiplier > 1 && (
            <span
              data-testid="hud-multiplier-indicator"
              className="font-mono text-[10px] font-bold text-fuchsia-300"
            >
              2X
            </span>
          )}
        </div>
        <span
          data-testid="hud-score"
          className={`font-mono font-bold leading-none text-zinc-50 tabular-nums ${
            isDesktopHeader ? 'text-2xl' : isPortrait ? 'text-xl' : 'text-lg'
          }`}
        >
          {Math.round(hud.score).toLocaleString()}
        </span>
      </div>

      {/* Best */}
      {(!isPortrait || isRichPortrait) && (
        <>
          <div className="h-7 w-px bg-zinc-800/90 shrink-0" aria-hidden="true" />
          <div className="hidden sm:flex flex-col justify-center gap-0.5 shrink-0">
            <span className="text-[10px] font-semibold tracking-wider text-zinc-500 uppercase leading-none">
              Best
            </span>
            <span
              data-testid="hud-best"
              className="font-mono text-base font-bold leading-none text-zinc-300 tabular-nums"
            >
              {Math.round(hud.bestScore).toLocaleString()}
            </span>
          </div>
        </>
      )}

      <div className="h-7 w-px bg-zinc-800/90 shrink-0" aria-hidden="true" />

      {/* Wave + Integrated Progress */}
      <div className="flex flex-col justify-center gap-1 min-w-[58px] sm:min-w-[62px] shrink-0">
        <div className="flex items-baseline justify-between gap-2 leading-none">
          <span className="text-[10px] font-semibold tracking-wider text-zinc-500 uppercase">
            Wave
          </span>
          {!hud.boss.active && (
            <span
              data-testid="hud-wave-timer"
              className="font-mono text-[10px] font-semibold text-zinc-400 tabular-nums"
            >
              {Math.max(1, Math.ceil(hud.waveTimeLeft))}s
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <span
            data-testid="hud-wave"
            className="font-mono text-base font-bold leading-none text-fuchsia-300 tabular-nums"
          >
            {hud.wave}
          </span>
          {(!isPortrait || isRichPortrait) && !hud.boss.active && (
            <div className="hidden sm:block w-11 h-1 rounded-full bg-zinc-800 overflow-hidden" aria-hidden="true">
              <div
                className="h-full bg-gradient-to-r from-fuchsia-400 to-teal-300 origin-left transition-transform duration-150"
                style={{ transform: `scaleX(${waveProgressRatio})` }}
              />
            </div>
          )}
        </div>
      </div>

      <div className="h-7 w-px bg-zinc-800/90 shrink-0" aria-hidden="true" />

      {/* Shards */}
      <div className="flex items-center gap-1.5 shrink-0">
        <PickupSpriteIcon id="orb" size={isPortrait && !isRichPortrait ? 18 : 20} />
        <div className="flex flex-col justify-center gap-0.5">
          <span className="text-[10px] font-semibold tracking-wider text-zinc-500 uppercase leading-none">
            Shards
          </span>
          <span
            data-testid="hud-shards"
            className="font-mono text-base font-bold leading-none text-amber-300 tabular-nums"
          >
            {hud.shardsEarned}
          </span>
        </div>
      </div>

      {(!isPortrait || isRichPortrait) && shieldSockets && (
        <>
          <div className="h-7 w-px bg-zinc-800/90 shrink-0" aria-hidden="true" />
          {shieldSockets}
        </>
      )}

      {isDesktopHeader && (
        <>
          <div className="hidden lg:block h-7 w-px bg-zinc-800/90 shrink-0" aria-hidden="true" />
          <div className="hidden lg:flex">{dashReadout}</div>
        </>
      )}
    </div>
  );

  const bossBar = hud.boss.active ? (
    <div
      data-testid="hud-boss-bar"
      className={`flex flex-col justify-center rounded-lg border bg-[#140d26]/95 ${
        isPortrait
          ? 'w-full gap-0.5 px-2.5 py-1.5'
          : isDesktopHeader
            ? 'gap-0.5 px-2.5 lg:px-3 py-1.5 min-w-[160px] lg:min-w-[210px] max-w-[280px] flex-1'
            : 'gap-0.5 px-2.5 py-1 min-w-[140px] sm:min-w-[175px] max-w-[250px]'
      }`}
      style={{ borderColor: `${hud.boss.accentHex}70` }}
    >
      <div className="w-full flex items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-wider leading-none">
        <span className="truncate" style={{ color: hud.boss.accentHex }}>
          {hud.boss.name}
          {hud.boss.cycle > 1 ? ` · ${toRoman(hud.boss.cycle)}` : ''}
          <span className="text-zinc-400 ml-1.5 font-mono">W{hud.wave}</span>
        </span>
        <span className="font-mono text-amber-300 tabular-nums shrink-0">
          {hud.boss.timeLeft.toFixed(1)}s
        </span>
      </div>
      <div className="flex w-full items-center justify-between text-[10px] text-zinc-400 tracking-wide leading-tight">
        <span className="truncate">{hud.boss.powerName}</span>
        <span className="text-zinc-500 shrink-0 ml-2">Overlord</span>
      </div>
      <div className="w-full h-1 rounded-full bg-zinc-800 overflow-hidden mt-0.5">
        <div
          className="h-full origin-left transition-transform duration-100"
          style={{
            backgroundColor: hud.boss.beamActive ? hud.boss.accentHex : '#fbbf24',
            transform: `scaleX(${Math.max(0.01, Math.min(1, hud.boss.timeLeft / Math.max(1, hud.boss.maxTime)))})`,
          }}
        />
      </div>
    </div>
  ) : null;

  // Portrait Mobile / Tablet Header Layout: cleanly docked ABOVE the arena
  if (isPortrait) {
    return (
      <div
        data-testid="hud-portrait-header"
        className="w-full shrink-0 z-20 pointer-events-none flex flex-col gap-1.5 px-3 sm:px-5 pt-[max(8px,env(safe-area-inset-top))] pb-1.5 bg-[#080512] border-b border-fuchsia-950/60"
      >
        <div className="flex items-center justify-between gap-2 max-w-[920px] w-full mx-auto">
          {telemetryStrip}
          {utilityButtons}
        </div>
        {!hud.boss.active && !isRichPortrait && (
          <div className="w-full h-1 rounded-full bg-zinc-800/90 overflow-hidden" aria-hidden="true">
            <div
              className="h-full bg-gradient-to-r from-fuchsia-400 to-teal-300 origin-left transition-transform duration-150"
              style={{ transform: `scaleX(${waveProgressRatio})` }}
            />
          </div>
        )}
        {bossBar}
        {((!isRichPortrait && shieldSockets) || comboMeter || activePowerUps) && (
          <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 pt-1 border-t border-zinc-800/60 max-w-[920px] w-full mx-auto">
            {!isRichPortrait && shieldSockets}
            {comboMeter}
            {activePowerUps}
          </div>
        )}
      </div>
    );
  }

  // Desktop & Tablet Landscape Docked Cockpit Header
  if (isDesktopHeader) {
    return (
      <header
        data-testid="hud-desktop-header"
        className="relative shrink-0 z-20 pointer-events-none flex flex-col"
        style={stageWidth ? { width: `${stageWidth}px` } : undefined}
      >
        <div className="h-[54px] lg:h-[58px] w-full flex items-center justify-between gap-2.5 lg:gap-3 px-2.5 lg:px-3.5 bg-[#080512] border-b border-fuchsia-950/60">
          <div className="flex items-center gap-2.5 lg:gap-4 min-w-0">
            {telemetryStrip}
            {(comboMeter || activePowerUps) && (
              <>
                <div className="h-7 w-px bg-zinc-800/90 shrink-0" aria-hidden="true" />
                <div className="flex items-center gap-2.5 lg:gap-3.5 min-w-0">
                  {comboMeter}
                  {activePowerUps}
                </div>
              </>
            )}
          </div>

          <div className="flex items-center gap-2 lg:gap-3 shrink-0">
            {bossBar}
            {utilityButtons}
          </div>
        </div>
      </header>
    );
  }

  // Mobile Landscape Compact Floating Overlay with full safe-area protection
  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-start gap-1.5 p-2.5 pt-[max(8px,env(safe-area-inset-top))] pl-[max(10px,env(safe-area-inset-left))] pr-[max(10px,env(safe-area-inset-right))]">
      <div className="flex items-start justify-between gap-2">
        {telemetryStrip}
        {bossBar}
        {utilityButtons}
      </div>
      {(comboMeter || activePowerUps) && (
        <div className="flex flex-wrap items-center gap-3 px-3 py-1.5 rounded-lg bg-[#080512]/85 border border-violet-900/55 backdrop-blur-sm w-fit">
          {comboMeter}
          {activePowerUps}
        </div>
      )}
    </div>
  );
};
