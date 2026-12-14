import React, { useEffect } from 'react';
import { REWARDED_AD_CREDITS_BONUS } from '../../game/customization';
import { RunSummary } from '../../game/engine';
import { PlatformSDK } from '../../sdk/platform';

interface GameOverModalProps {
  summary: RunSummary;
  bonusShardsClaimed?: boolean;
  armedBoostCount?: number;
  onRevive: () => void;
  onDoubleScore: () => void;
  onWatchAdForCredits?: () => void;
  onOpenShop: () => void;
  onOpenHangar: () => void;
  onPlayAgain: () => void;
  onTitle: () => void;
}

const BANNER_CONTAINER_ID = 'cg-gameover-banner';

export const GameOverModal: React.FC<GameOverModalProps> = ({
  summary,
  bonusShardsClaimed = false,
  armedBoostCount = 0,
  onRevive,
  onDoubleScore,
  onWatchAdForCredits,
  onOpenShop,
  onOpenHangar,
  onPlayAgain,
  onTitle,
}) => {
  const showBanner = PlatformSDK.supportsBanner;

  useEffect(() => {
    if (!showBanner) return;
    void PlatformSDK.requestResponsiveBanner(BANNER_CONTAINER_ID);
    return () => {
      PlatformSDK.clearBanners();
    };
  }, [showBanner]);

  return (
    <div
      className="animate-overlay-fade fixed inset-0 z-30 flex flex-col items-center justify-center gap-2 p-2.5 sm:p-4 bg-[#06040e]/86 backdrop-blur-md overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gameover-modal-title"
    >
      <div
        className={`animate-modal-enter w-full max-w-[396px] [@media(max-height:480px)]:max-w-[460px] ${
          showBanner
            ? 'max-h-[calc(94dvh-108px)] [@media(max-height:480px)]:max-h-[calc(94dvh-64px)]'
            : 'max-h-[94dvh]'
        } overflow-y-auto custom-scrollbar rounded-2xl border border-fuchsia-950/70 bg-gradient-to-b from-[#170f2b] to-[#0b0717] p-3.5 sm:p-4 [@media(max-height:480px)]:p-3 shadow-[0_24px_80px_rgba(0,0,0,0.75),inset_0_1px_0_rgba(255,255,255,0.06)] text-center`}
      >
        <div className="flex items-center justify-center gap-2">
          <h2 id="gameover-modal-title" className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
            Game Over
          </h2>
          {summary.isNewBest && (
            <span className="rounded-md border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
              New Best
            </span>
          )}
        </div>

        {/* Frozen Run Snapshot Metrics */}
        <div className="mt-2.5 grid grid-cols-3 gap-2 border-y border-violet-900/45 py-2">
          <div className="flex flex-col">
            <span className="text-[10px] font-medium uppercase tracking-wider text-zinc-400">
              Score
            </span>
            <span
              data-testid="gameover-score"
              className="font-mono text-lg sm:text-xl font-bold text-teal-300 tabular-nums mt-0.5"
            >
              {summary.score}
            </span>
          </div>

          <div className="flex flex-col">
            <span className="text-[10px] font-medium uppercase tracking-wider text-zinc-400">
              Best
            </span>
            <span
              data-testid="gameover-best"
              className="font-mono text-lg sm:text-xl font-bold text-zinc-100 tabular-nums mt-0.5"
            >
              {summary.bestScore}
            </span>
          </div>

          <div className="flex flex-col">
            <span className="text-[10px] font-medium uppercase tracking-wider text-zinc-400">
              Wave
            </span>
            <span className="font-mono text-lg sm:text-xl font-bold text-zinc-200 tabular-nums mt-0.5">
              {summary.waveReached}
            </span>
          </div>
        </div>

        <p className="mt-2 flex flex-wrap items-center justify-center gap-x-1.5 gap-y-0.5 text-[11px] text-zinc-400 tabular-nums">
          <span>{summary.orbsCollected} Orbs · {summary.powerUpsCollected} Power-Ups · {summary.grazes} Grazes</span>
          {summary.bossesCleared > 0 && (
            <span className="text-amber-300 font-semibold">
              · {summary.bossesCleared} Boss{summary.bossesCleared > 1 ? 'es' : ''}
            </span>
          )}
          {summary.creditsEarned > 0 && (
            <span className="text-teal-300 font-semibold">· +{summary.creditsEarned} Shards</span>
          )}
        </p>

        {/* Action Buttons */}
        <div className="mt-3 [@media(max-height:480px)]:mt-2 flex flex-col gap-1.5">
          {!summary.revivedThisRun && (
            <button
              type="button"
              data-testid="revive-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onRevive();
              }}
              className="w-full min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#7c3aed] px-3 py-1.5 text-xs sm:text-sm font-bold text-white shadow-[0_6px_18px_rgba(124,58,237,0.35)] transition-colors hover:bg-[#6d28d9] focus-visible:outline-2 focus-visible:outline-violet-400 whitespace-nowrap cursor-pointer"
            >
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 fill-current shrink-0" aria-hidden="true">
                <polygon points="6,4 20,12 6,20" />
              </svg>
              Watch Ad to Revive
            </button>
          )}

          {((summary.score > 0 && !summary.scoreDoubled) || (onWatchAdForCredits && !bonusShardsClaimed)) && (
            <div
              className={`grid gap-1.5 ${
                summary.score > 0 && !summary.scoreDoubled && onWatchAdForCredits && !bonusShardsClaimed
                  ? 'grid-cols-1 sm:grid-cols-2'
                  : 'grid-cols-1'
              }`}
            >
              {summary.score > 0 && !summary.scoreDoubled && (
                <button
                  type="button"
                  data-testid="double-score-btn"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onDoubleScore();
                  }}
                  className="w-full min-h-[36px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-violet-500/70 bg-violet-950/35 px-2.5 py-1.5 text-xs font-semibold text-violet-100 transition-colors hover:bg-violet-900/50 focus-visible:outline-2 focus-visible:outline-violet-400 whitespace-nowrap cursor-pointer"
                >
                  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 fill-current text-violet-300 shrink-0" aria-hidden="true">
                    <polygon points="6,4 20,12 6,20" />
                  </svg>
                  2x Score &amp; Shards
                </button>
              )}

              {onWatchAdForCredits && !bonusShardsClaimed && (
                <button
                  type="button"
                  data-testid="gameover-ad-shards-btn"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onWatchAdForCredits();
                  }}
                  className="w-full min-h-[36px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-violet-500/70 bg-violet-950/35 px-2.5 py-1.5 text-xs font-semibold text-violet-100 transition-colors hover:bg-violet-900/50 focus-visible:outline-2 focus-visible:outline-violet-400 whitespace-nowrap cursor-pointer tabular-nums"
                >
                  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 fill-current text-violet-300 shrink-0" aria-hidden="true">
                    <polygon points="6,4 20,12 6,20" />
                  </svg>
                  +{REWARDED_AD_CREDITS_BONUS} Shards Ad
                </button>
              )}
            </div>
          )}

          {summary.scoreDoubled && (
            <p
              data-testid="double-score-claimed"
              className="text-[11px] font-semibold text-violet-300 py-0.5"
            >
              2x Score &amp; Shards Bonus Applied
            </p>
          )}

          <button
            type="button"
            data-start="true"
            data-testid="play-again-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onPlayAgain();
            }}
            className="w-full min-h-[40px] rounded-xl bg-gradient-to-r from-[#9333ea] to-[#db2777] px-4 py-2 text-sm font-bold text-white shadow-[0_6px_20px_rgba(217,70,239,0.4)] transition-colors hover:from-[#7e22ce] hover:to-[#be185d] focus-visible:outline-2 focus-visible:outline-fuchsia-400 whitespace-nowrap cursor-pointer"
          >
            {armedBoostCount > 0 ? `Play Again (${armedBoostCount} Boost${armedBoostCount > 1 ? 's' : ''})` : 'Play Again'}
          </button>

          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              data-testid="gameover-shop-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenShop();
              }}
              className="min-h-[36px] rounded-xl border border-violet-900/50 bg-[#140d26] px-2.5 py-1.5 text-xs font-semibold text-zinc-100 transition-colors hover:border-teal-400/55 hover:bg-[#1c1234] focus-visible:outline-2 focus-visible:outline-fuchsia-400 whitespace-nowrap cursor-pointer"
            >
              Shop
            </button>

            <button
              type="button"
              data-testid="gameover-hangar-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenHangar();
              }}
              className="min-h-[36px] rounded-xl border border-violet-900/50 bg-[#140d26] px-2.5 py-1.5 text-xs font-semibold text-fuchsia-200 transition-colors hover:border-fuchsia-400/60 hover:bg-[#1c1234] focus-visible:outline-2 focus-visible:outline-fuchsia-400 whitespace-nowrap cursor-pointer"
            >
              Skins
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onTitle();
              }}
              className="min-h-[36px] rounded-xl border border-violet-900/40 px-2.5 py-1.5 text-xs font-medium text-zinc-400 transition-colors hover:border-fuchsia-800/60 hover:text-zinc-100 focus-visible:outline-2 focus-visible:outline-fuchsia-400 whitespace-nowrap cursor-pointer"
            >
              Home
            </button>
          </div>
        </div>
      </div>

      {/* Portal-managed CrazyGames Responsive Banner (mounted only when CrazyGames banner SDK is active) */}
      {showBanner && (
        <div
          id={BANNER_CONTAINER_ID}
          className="shrink-0 w-full max-w-[728px] h-[90px] [@media(max-height:480px)]:h-[50px] overflow-hidden flex items-center justify-center"
        />
      )}
    </div>
  );
};
