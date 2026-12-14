import React from 'react';
import { MobileHandedness } from '../MobileControls';

interface PauseModalProps {
  score: number;
  bestScore: number;
  wave: number;
  pauseAdUsedThisRun?: boolean;
  showHandednessToggle?: boolean;
  handedness?: MobileHandedness;
  onToggleHandedness?: () => void;
  onWatchAdShieldBoost?: () => void;
  onResume: () => void;
  onOpenAudioSettings: () => void;
  onRestart: () => void;
  onTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  score,
  bestScore,
  wave,
  pauseAdUsedThisRun = true,
  showHandednessToggle = false,
  handedness = 'right',
  onToggleHandedness,
  onWatchAdShieldBoost,
  onResume,
  onOpenAudioSettings,
  onRestart,
  onTitle,
}) => {
  return (
    <div
      className="animate-overlay-fade fixed inset-0 z-30 flex items-center justify-center p-2.5 sm:p-4 bg-[#06040e]/84 backdrop-blur-sm overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-modal-title"
    >
      <div className="animate-modal-enter w-full max-w-[336px] max-h-[94dvh] overflow-y-auto custom-scrollbar rounded-2xl border border-fuchsia-950/70 bg-gradient-to-b from-[#170f2b] to-[#0b0717] p-4 [@media(max-height:460px)]:p-3 shadow-[0_24px_80px_rgba(0,0,0,0.78),inset_0_1px_0_rgba(255,255,255,0.06)] text-center">
        <h2 id="pause-modal-title" className="text-xl font-bold text-white tracking-tight">
          Paused
        </h2>

        <div className="mt-2.5 grid grid-cols-3 gap-2 border-y border-violet-900/45 py-2">
          <div className="flex flex-col">
            <span className="text-[10px] font-medium uppercase tracking-wider text-zinc-400">
              Score
            </span>
            <span className="font-mono text-lg font-bold text-zinc-100 tabular-nums mt-0.5">
              {score}
            </span>
          </div>
          <div className="flex flex-col">
            <span className="text-[10px] font-medium uppercase tracking-wider text-zinc-400">
              Wave
            </span>
            <span className="font-mono text-lg font-bold text-fuchsia-300 tabular-nums mt-0.5">
              {wave}
            </span>
          </div>
          <div className="flex flex-col">
            <span className="text-[10px] font-medium uppercase tracking-wider text-zinc-400">
              Best
            </span>
            <span className="font-mono text-lg font-bold text-zinc-300 tabular-nums mt-0.5">
              {bestScore}
            </span>
          </div>
        </div>

        <div className="mt-3 flex flex-col gap-2">
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onResume();
            }}
            className="w-full min-h-[42px] [@media(max-height:460px)]:min-h-[38px] rounded-xl bg-gradient-to-r from-[#9333ea] to-[#db2777] px-4 py-2 text-sm font-bold text-white shadow-[0_4px_16px_rgba(217,70,239,0.4)] transition-colors hover:from-[#7e22ce] hover:to-[#be185d] focus-visible:outline-2 focus-visible:outline-fuchsia-400 whitespace-nowrap cursor-pointer"
          >
            Resume
          </button>

          {!pauseAdUsedThisRun && onWatchAdShieldBoost && (
            <button
              type="button"
              data-testid="pause-ad-shield-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onWatchAdShieldBoost();
              }}
              className="w-full min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#7c3aed] px-3 py-1.5 text-xs font-bold text-white shadow-[0_6px_18px_rgba(124,58,237,0.35)] transition-colors hover:bg-[#6d28d9] focus-visible:outline-2 focus-visible:outline-violet-400 whitespace-nowrap cursor-pointer"
            >
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 fill-current shrink-0" aria-hidden="true">
                <polygon points="6,4 20,12 6,20" />
              </svg>
              Watch Ad · +1 Shield &amp; Slow-Mo
            </button>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              data-testid="pause-audio-settings-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenAudioSettings();
              }}
              className="min-h-[38px] rounded-xl border border-violet-900/50 bg-[#140d26] px-2.5 py-1.5 text-xs font-semibold text-zinc-100 transition-colors hover:border-teal-400/55 hover:bg-[#1c1234] focus-visible:outline-2 focus-visible:outline-fuchsia-400 whitespace-nowrap cursor-pointer"
            >
              Audio Settings
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onRestart();
              }}
              className="min-h-[38px] rounded-xl border border-violet-900/50 bg-[#140d26] px-2.5 py-1.5 text-xs font-semibold text-zinc-100 transition-colors hover:border-fuchsia-400/50 hover:bg-[#1c1234] focus-visible:outline-2 focus-visible:outline-fuchsia-400 whitespace-nowrap cursor-pointer"
            >
              Restart Run
            </button>
          </div>

          {showHandednessToggle && onToggleHandedness && (
            <button
              type="button"
              data-testid="pause-handedness-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleHandedness();
              }}
              className="w-full min-h-[36px] rounded-xl border border-violet-900/50 bg-[#140d26] px-3 py-1 text-xs font-semibold text-teal-300 transition-colors hover:border-teal-400/50 hover:text-white focus-visible:outline-2 focus-visible:outline-fuchsia-400 whitespace-nowrap cursor-pointer"
            >
              Controls: {handedness === 'left' ? 'Left-Handed' : 'Right-Handed'} (Swap)
            </button>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onTitle();
            }}
            className="w-full min-h-[34px] rounded-xl border border-violet-900/40 px-4 py-1 text-xs font-medium text-zinc-400 transition-colors hover:border-fuchsia-800/60 hover:text-zinc-100 focus-visible:outline-2 focus-visible:outline-fuchsia-400 whitespace-nowrap cursor-pointer"
          >
            Home
          </button>
        </div>
      </div>
    </div>
  );
};
