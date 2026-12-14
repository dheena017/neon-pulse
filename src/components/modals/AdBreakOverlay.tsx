import React from 'react';

interface AdBreakOverlayProps {
  kind: 'commercial' | 'rewarded';
}

export const AdBreakOverlay: React.FC<AdBreakOverlayProps> = ({ kind }) => {
  return (
    <div
      className="absolute inset-0 z-40 flex items-center justify-center p-4 bg-[#06040e]/92"
      role="status"
      aria-live="polite"
    >
      <div className="rounded-xl border border-fuchsia-950/70 bg-gradient-to-b from-[#170f2b] to-[#0b0717] px-7 py-5 text-center shadow-xl">
        <p className="text-base font-semibold text-zinc-100">
          {kind === 'rewarded' ? 'Loading Rewarded Bonus…' : 'Commercial Break…'}
        </p>
        <p className="mt-1 text-xs text-zinc-400">
          Audio paused during ad break
        </p>
      </div>
    </div>
  );
};
