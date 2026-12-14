import React from 'react';
import { TrailColorPreset } from '../../game/customization';
import { TrailSpriteIcon } from '../TrailSpriteIcon';
import { CheckIcon, LockIcon } from './HangarIcons';

interface TrailCardProps {
  trail: TrailColorPreset;
  unlocked: boolean;
  equipped: boolean;
  previewing: boolean;
  onSelect: () => void;
}

export const TrailCard: React.FC<TrailCardProps> = ({
  trail,
  unlocked,
  equipped,
  previewing,
  onSelect,
}) => {
  return (
    <button
      type="button"
      data-testid={`trail-option-${trail.id}`}
      aria-pressed={equipped}
      onClick={(e) => {
        e.currentTarget.blur();
        onSelect();
      }}
      style={
        equipped || previewing
          ? {
              boxShadow: `inset 0 1px 0 rgba(255,255,255,0.1), 0 0 22px -6px ${trail.swatch}55`,
            }
          : {
              boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.04)',
            }
      }
      className={`group relative flex flex-col items-center justify-center gap-1 overflow-hidden rounded-xl border px-2 py-1.5 min-h-[76px] text-center transition-all duration-150 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-fuchsia-400 cursor-pointer ${
        equipped
          ? 'border-fuchsia-400/90 bg-gradient-to-b from-[#2b1448] to-[#160b29] text-white'
          : previewing
            ? 'border-teal-400/90 bg-gradient-to-b from-[#172838] to-[#111226] text-white'
            : 'border-violet-900/45 bg-gradient-to-b from-[#1b1233] to-[#110b22] text-zinc-300 hover:border-fuchsia-700/60 hover:from-[#22163f] hover:text-white'
      }`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-2 h-7 w-14 rounded-full blur-lg transition-opacity duration-150 opacity-22 group-hover:opacity-45"
        style={{ backgroundColor: trail.swatch }}
      />

      {equipped && (
        <span aria-hidden="true" className="absolute top-1.5 right-1.5 text-fuchsia-300">
          <CheckIcon className="h-3.5 w-3.5" />
        </span>
      )}
      {!unlocked && (
        <span
          aria-label={`Locked, ${trail.price} shards`}
          className="absolute top-1.5 right-1.5 text-amber-300/90"
        >
          <LockIcon className="h-3 w-3" />
        </span>
      )}

      <div className="relative z-10 transition-transform duration-150 group-hover:scale-105">
        <TrailSpriteIcon trailId={trail.id} width={72} height={22} />
      </div>

      <span className="relative z-10 text-xs font-bold leading-tight">
        {trail.name}
      </span>

      <span className="relative z-10 text-[10px] text-fuchsia-300/95 leading-[1.15]">
        {trail.synergyTitle}
      </span>

      {!unlocked && (
        <span className="relative z-10 text-[10px] font-mono text-amber-300/95 tabular-nums leading-tight">
          {trail.price} Shards
        </span>
      )}
    </button>
  );
};
