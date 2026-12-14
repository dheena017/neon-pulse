import React from 'react';

interface AudioSettingsModalProps {
  muted: boolean;
  musicVolume: number;
  sfxVolume: number;
  onToggleMute: () => void;
  onChangeMusicVolume: (volume: number) => void;
  onChangeSfxVolume: (volume: number) => void;
  onTestSfx: () => void;
  onResetDefaults: () => void;
  onClose: () => void;
}

export const AudioSettingsModal: React.FC<AudioSettingsModalProps> = ({
  muted,
  musicVolume,
  sfxVolume,
  onToggleMute,
  onChangeMusicVolume,
  onChangeSfxVolume,
  onTestSfx,
  onResetDefaults,
  onClose,
}) => {
  const musicPct = Math.round(musicVolume * 100);
  const sfxPct = Math.round(sfxVolume * 100);
  const isDefault = !muted && musicPct === 60 && sfxPct === 85;

  return (
    <div
      data-testid="audio-settings-modal"
      className="animate-overlay-fade fixed inset-0 z-40 flex items-center justify-center p-2.5 sm:p-4 bg-[#06080f]/86 backdrop-blur-md overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="audio-settings-title"
    >
      <div className="animate-modal-enter flex flex-col w-full max-w-[388px] max-h-[94dvh] overflow-y-auto custom-scrollbar rounded-2xl border border-zinc-800/90 bg-gradient-to-b from-[#121624] to-[#0b0e17] shadow-[0_24px_80px_rgba(0,0,0,0.75),inset_0_1px_0_rgba(255,255,255,0.06)]">
        {/* Unified Top Header Bar */}
        <div className="shrink-0 flex items-center justify-between gap-2.5 px-4 py-2.5 border-b border-zinc-800/90 bg-[#101421]/95">
          <h2
            id="audio-settings-title"
            className="text-base font-bold text-white tracking-tight truncate"
          >
            Audio Settings
          </h2>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={isDefault}
              onClick={(e) => {
                e.currentTarget.blur();
                onResetDefaults();
              }}
              aria-label="Reset audio defaults"
              className="min-h-[30px] rounded-lg border border-zinc-800 bg-[#151a2a] px-2.5 py-1 text-[11px] font-medium text-zinc-300 transition-colors hover:border-zinc-600 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-blue-400 whitespace-nowrap cursor-pointer"
            >
              Reset
            </button>

            <button
              type="button"
              data-testid="close-audio-settings-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onClose();
              }}
              aria-label="Close audio settings"
              className="min-h-[30px] rounded-lg bg-[#2563EB] px-3.5 py-1 text-xs font-bold text-white shadow-[0_4px_14px_rgba(37,99,235,0.35)] transition-colors hover:bg-[#1d4ed8] focus-visible:outline-2 focus-visible:outline-blue-400 whitespace-nowrap cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>

        {/* Compact Controls Body (No Scrolling, No Footer) */}
        <div className="px-4 py-3 flex flex-col gap-2.5">
          {/* Master Sound Toggle */}
          <div className="flex items-center justify-between gap-2.5 rounded-xl border border-zinc-800/90 bg-[#131826] px-3 py-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${
                  muted
                    ? 'border-zinc-700 bg-zinc-900 text-zinc-400'
                    : 'border-sky-500/40 bg-sky-950/35 text-sky-300'
                }`}
              >
                {muted ? (
                  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M11 5 6 9H2v6h4l5 4V5z" />
                    <line x1="22" y1="9" x2="16" y2="15" />
                    <line x1="16" y1="9" x2="22" y2="15" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M11 5 6 9H2v6h4l5 4V5z" />
                    <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                    <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                  </svg>
                )}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-white leading-tight">Master Audio</div>
                <div className="text-[10px] text-zinc-400 leading-tight">
                  {muted ? 'Muted (M)' : 'All audio on (M)'}
                </div>
              </div>
            </div>

            <button
              type="button"
              data-testid="audio-master-mute-btn"
              aria-pressed={!muted}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className={`min-h-[30px] min-w-[68px] rounded-lg border px-2.5 py-1 text-[11px] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-blue-400 cursor-pointer shrink-0 ${
                muted
                  ? 'border-zinc-700 bg-zinc-900 text-zinc-300 hover:border-zinc-500 hover:text-white'
                  : 'border-sky-400/60 bg-sky-500/20 text-sky-200 hover:bg-sky-500/30'
              }`}
            >
              {muted ? 'Muted' : 'Enabled'}
            </button>
          </div>

          {/* Music Volume Slider */}
          <div className="rounded-xl border border-zinc-800/90 bg-gradient-to-b from-[#161b2a] to-[#121622] px-3 py-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-2">
                <div className="flex h-6 w-6 items-center justify-center rounded-md border border-sky-500/35 bg-sky-950/30 text-sky-300">
                  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M9 18V5l12-2v13" />
                    <circle cx="6" cy="18" r="3" />
                    <circle cx="18" cy="16" r="3" />
                  </svg>
                </div>
                <label htmlFor="music-volume-range" className="text-xs font-bold text-white leading-tight">
                  Music Volume
                </label>
              </div>

              <span
                data-testid="music-volume-value"
                className="font-mono text-xs font-bold text-sky-300 tabular-nums"
              >
                {muted ? '0%' : `${musicPct}%`}
              </span>
            </div>

            <input
              id="music-volume-range"
              data-testid="music-volume-slider"
              type="range"
              min={0}
              max={100}
              step={1}
              value={musicPct}
              aria-label="Music volume"
              onChange={(e) => onChangeMusicVolume(Number(e.target.value) / 100)}
              className="w-full h-1.5 rounded-full appearance-none cursor-pointer accent-sky-400 bg-zinc-800 focus-visible:outline-2 focus-visible:outline-sky-400"
              style={{
                background: `linear-gradient(to right, #38bdf8 0%, #38bdf8 ${musicPct}%, #27272a ${musicPct}%, #27272a 100%)`,
              }}
            />
          </div>

          {/* Sound Effects Volume Slider */}
          <div className="rounded-xl border border-zinc-800/90 bg-gradient-to-b from-[#161b2a] to-[#121622] px-3 py-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-2">
                <div className="flex h-6 w-6 items-center justify-center rounded-md border border-violet-500/35 bg-violet-950/30 text-violet-300">
                  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
                  </svg>
                </div>
                <label htmlFor="sfx-volume-range" className="text-xs font-bold text-white leading-tight">
                  Sound Effects
                </label>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  data-testid="test-sfx-btn"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onTestSfx();
                  }}
                  className="rounded-md border border-zinc-700 bg-[#141928] px-2 py-0.5 text-[10px] font-semibold text-zinc-200 transition-colors hover:border-violet-400/60 hover:text-white cursor-pointer"
                >
                  Test
                </button>
                <span
                  data-testid="sfx-volume-value"
                  className="font-mono text-xs font-bold text-violet-300 tabular-nums min-w-[34px] text-right"
                >
                  {muted ? '0%' : `${sfxPct}%`}
                </span>
              </div>
            </div>

            <input
              id="sfx-volume-range"
              data-testid="sfx-volume-slider"
              type="range"
              min={0}
              max={100}
              step={1}
              value={sfxPct}
              aria-label="Sound effects volume"
              onChange={(e) => onChangeSfxVolume(Number(e.target.value) / 100)}
              className="w-full h-1.5 rounded-full appearance-none cursor-pointer accent-violet-400 bg-zinc-800 focus-visible:outline-2 focus-visible:outline-violet-400"
              style={{
                background: `linear-gradient(to right, #a78bfa 0%, #a78bfa ${sfxPct}%, #27272a ${sfxPct}%, #27272a 100%)`,
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
