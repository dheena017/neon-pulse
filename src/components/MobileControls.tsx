import React, { useRef, useState } from 'react';

export type MobileHandedness = 'right' | 'left';

interface MobileControlsProps {
  mode: 'portrait-deck' | 'landscape-floating';
  compactPortrait?: boolean;
  tabletPortrait?: boolean;
  tabletLandscape?: boolean;
  deckHeight?: number;
  handedness?: MobileHandedness;
  onToggleHandedness?: () => void;
  dashCooldown: number;
  dashCooldownMax: number;
  onSteerStart: (clientX: number, clientY: number) => void;
  onSteerMove: (clientX: number, clientY: number) => void;
  onSteerEnd: () => void;
  onDash: () => void;
}

interface PadTouchState {
  active: boolean;
  ox: number;
  oy: number;
  x: number;
  y: number;
}

const INITIAL_TOUCH: PadTouchState = {
  active: false,
  ox: 0,
  oy: 0,
  x: 0,
  y: 0,
};

function triggerLightHaptic(): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(10);
    }
  } catch {
    // Ignore unsupported or blocked haptics
  }
}

export const MobileControls: React.FC<MobileControlsProps> = ({
  mode,
  compactPortrait = false,
  tabletPortrait = false,
  tabletLandscape = false,
  deckHeight,
  handedness = 'right',
  onToggleHandedness,
  dashCooldown,
  dashCooldownMax,
  onSteerStart,
  onSteerMove,
  onSteerEnd,
  onDash,
}) => {
  const padRef = useRef<HTMLDivElement | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const [touchState, setTouchState] = useState<PadTouchState>(INITIAL_TOUCH);

  const isDashReady = dashCooldown <= 0.02;
  const maxCd = Math.max(0.2, dashCooldownMax);
  const readyRatio = isDashReady ? 1 : Math.max(0, Math.min(1, 1 - dashCooldown / maxCd));

  const ringRadius =
    mode === 'landscape-floating'
      ? tabletLandscape
        ? 33
        : 28
      : compactPortrait
        ? 29
        : 35;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const dashOffset = ringCircumference * (1 - readyRatio);

  const toLocalCoords = (clientX: number, clientY: number) => {
    const pad = padRef.current;
    if (!pad) return { x: 0, y: 0 };
    const rect = pad.getBoundingClientRect();
    return {
      x: Math.max(14, Math.min(rect.width - 14, clientX - rect.left)),
      y: Math.max(14, Math.min(rect.height - 14, clientY - rect.top)),
    };
  };

  const renderDashButton = (sizeClass: string, svgSize: number, ringR: number) => {
    const circ = 2 * Math.PI * ringR;
    const offset = circ * (1 - readyRatio);

    return (
      <button
        type="button"
        data-testid="mobile-dash-btn"
        aria-label={isDashReady ? 'Activate Dash' : `Dash recharging ${dashCooldown.toFixed(1)}s`}
        onPointerDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (isDashReady) triggerLightHaptic();
          onDash();
        }}
        onClick={(e) => {
          e.currentTarget.blur();
        }}
        className={`pointer-events-auto relative flex flex-col items-center justify-center rounded-xl border transition-all duration-150 active:scale-95 select-none touch-none cursor-pointer shrink-0 overflow-hidden ${sizeClass} ${
          isDashReady
            ? 'border-fuchsia-300/85 bg-[radial-gradient(circle_at_35%_25%,#e879f9_0%,#c026d3_52%,#581c87_100%)] text-white shadow-[0_8px_28px_rgba(217,70,239,0.5),inset_0_1px_0_rgba(255,255,255,0.35)]'
            : 'border-violet-900/55 bg-gradient-to-b from-[#170f2b] to-[#0e081c] text-zinc-400 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]'
        }`}
      >
        <svg
          width={svgSize}
          height={svgSize}
          viewBox={`0 0 ${svgSize} ${svgSize}`}
          className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none"
          aria-hidden="true"
        >
          <circle
            cx={svgSize / 2}
            cy={svgSize / 2}
            r={ringR}
            fill="none"
            stroke={isDashReady ? 'rgba(255,255,255,0.16)' : 'rgba(148,163,184,0.12)'}
            strokeWidth="3.2"
          />
          <circle
            cx={svgSize / 2}
            cy={svgSize / 2}
            r={ringR}
            fill="none"
            stroke={isDashReady ? '#f5d0fe' : '#e879f9'}
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeDasharray={circ}
            strokeDashoffset={offset}
          />
        </svg>

        <svg
          viewBox="0 0 24 24"
          className={`relative z-10 ${compactPortrait || mode === 'landscape-floating' ? 'h-3.5 w-3.5 mb-0.5' : 'h-4 w-4 mb-1'} ${
            isDashReady ? 'text-fuchsia-100' : 'text-zinc-500'
          }`}
          fill="currentColor"
          aria-hidden="true"
        >
          <path d="M13 2L4.5 13.5H11L10 22L19.5 10.5H13L13 2Z" />
        </svg>

        <span className="relative z-10 text-[11px] sm:text-xs font-extrabold tracking-widest uppercase leading-none">
          Dash
        </span>
        <span
          className={`relative z-10 mt-1 font-mono text-[10px] font-bold tabular-nums leading-none ${
            isDashReady ? 'text-fuchsia-100' : 'text-fuchsia-300/90'
          }`}
        >
          {isDashReady ? 'READY' : `${dashCooldown.toFixed(1)}s`}
        </span>
      </button>
    );
  };

  const renderTrackpad = (compactCorner = false) => (
    <div
      ref={padRef}
      data-testid="mobile-steer-pad"
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
        activePointerIdRef.current = e.pointerId;
        e.currentTarget.setPointerCapture?.(e.pointerId);
        const pt = toLocalCoords(e.clientX, e.clientY);
        setTouchState({
          active: true,
          ox: pt.x,
          oy: pt.y,
          x: pt.x,
          y: pt.y,
        });
        onSteerStart(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (activePointerIdRef.current !== e.pointerId) return;
        e.preventDefault();
        const pt = toLocalCoords(e.clientX, e.clientY);
        setTouchState((prev) => ({
          ...prev,
          active: true,
          x: pt.x,
          y: pt.y,
        }));
        onSteerMove(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (activePointerIdRef.current !== e.pointerId) return;
        activePointerIdRef.current = null;
        setTouchState(INITIAL_TOUCH);
        onSteerEnd();
      }}
      onPointerCancel={(e) => {
        if (activePointerIdRef.current !== e.pointerId) return;
        activePointerIdRef.current = null;
        setTouchState(INITIAL_TOUCH);
        onSteerEnd();
      }}
      className={`pointer-events-auto relative rounded-2xl border overflow-hidden touch-none flex flex-col items-center justify-center transition-all duration-150 ${
        compactCorner
          ? `${tabletLandscape ? 'h-28 w-28' : 'h-24 w-24'} ${
              touchState.active
                ? 'border-fuchsia-400/85 bg-[#1b0f32]/90 shadow-[inset_0_0_24px_rgba(232,121,249,0.2)]'
                : 'border-violet-900/60 bg-[#120b24]/78 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]'
            }`
          : `flex-1 ${
              touchState.active
                ? 'border-fuchsia-400/80 bg-[radial-gradient(circle_at_center,rgba(192,38,211,0.24)_0%,rgba(14,8,28,0.98)_75%)] shadow-[inset_0_0_32px_rgba(232,121,249,0.18),inset_0_1px_0_rgba(245,208,254,0.15)]'
                : 'border-violet-900/55 bg-[radial-gradient(circle_at_center,rgba(147,51,234,0.16)_0%,rgba(11,7,23,0.98)_74%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.05),inset_0_0_24px_rgba(8,5,18,0.75)]'
            }`
      }`}
    >
      {/* Subtle Corner Ticks */}
      <span className="pointer-events-none absolute top-2.5 left-2.5 h-2.5 w-2.5 border-t border-l border-fuchsia-400/40 rounded-tl-[2px]" aria-hidden="true" />
      <span className="pointer-events-none absolute top-2.5 right-2.5 h-2.5 w-2.5 border-t border-r border-fuchsia-400/40 rounded-tr-[2px]" aria-hidden="true" />
      <span className="pointer-events-none absolute bottom-2.5 left-2.5 h-2.5 w-2.5 border-b border-l border-fuchsia-400/40 rounded-bl-[2px]" aria-hidden="true" />
      <span className="pointer-events-none absolute bottom-2.5 right-2.5 h-2.5 w-2.5 border-b border-r border-fuchsia-400/40 rounded-br-[2px]" aria-hidden="true" />

      {/* Reference Crosshair & Concentric Radar Rings */}
      <div
        className="pointer-events-none absolute inset-x-6 top-1/2 h-px bg-gradient-to-r from-transparent via-zinc-700/65 to-transparent"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-y-4 left-1/2 w-px bg-gradient-to-b from-transparent via-zinc-700/65 to-transparent"
        aria-hidden="true"
      />
      <div
        className={`pointer-events-none absolute rounded-full border border-fuchsia-500/20 ${
          compactCorner ? 'h-14 w-14' : 'h-24 w-24'
        }`}
        aria-hidden="true"
      />
      <div
        className={`pointer-events-none absolute rounded-full border border-dashed border-zinc-700/60 ${
          compactCorner ? 'h-8 w-8' : 'h-12 w-12'
        }`}
        aria-hidden="true"
      />

      {!touchState.active && (
        <div className="pointer-events-none flex flex-col items-center text-center px-3">
          <div className="flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-teal-400/85 shadow-[0_0_8px_rgba(45,212,191,0.85)]" aria-hidden="true" />
            <span className="text-[11px] font-bold uppercase tracking-widest text-zinc-200">
              {compactCorner ? 'Steer' : 'Flight Trackpad'}
            </span>
          </div>
          {!compactCorner && (
            <div className="text-[11px] text-zinc-400 mt-1">
              Slide to steer · Double-tap arena to dash
            </div>
          )}
        </div>
      )}

      {touchState.active && (
        <>
          <svg
            className="pointer-events-none absolute inset-0 w-full h-full"
            aria-hidden="true"
          >
            <line
              x1={touchState.ox}
              y1={touchState.oy}
              x2={touchState.x}
              y2={touchState.y}
              stroke="rgba(232, 121, 249, 0.78)"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <circle
              cx={touchState.ox}
              cy={touchState.oy}
              r={13}
              fill="rgba(232, 121, 249, 0.12)"
              stroke="rgba(192, 132, 252, 0.55)"
              strokeWidth="1.5"
            />
            <circle cx={touchState.ox} cy={touchState.oy} r={3} fill="rgba(245, 208, 254, 0.8)" />
          </svg>
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-fuchsia-300 bg-fuchsia-400/25 shadow-[0_0_26px_rgba(232,121,249,0.58)] flex items-center justify-center ${
              compactCorner ? 'h-9 w-9' : 'h-12 w-12'
            }`}
            style={{ left: `${touchState.x}px`, top: `${touchState.y}px` }}
          >
            <span className="h-2.5 w-2.5 rounded-full bg-fuchsia-100 shadow-[0_0_10px_#fae8ff]" />
          </div>
        </>
      )}
    </div>
  );

  // Landscape Handheld / Tablet Touch Layout: safe-area anchored corner Steer Pad + Dash Trigger
  if (mode === 'landscape-floating') {
    const steerCornerStyle: React.CSSProperties =
      handedness === 'left'
        ? {
            bottom: 'max(12px, env(safe-area-inset-bottom))',
            right: 'max(12px, env(safe-area-inset-right))',
          }
        : {
            bottom: 'max(12px, env(safe-area-inset-bottom))',
            left: 'max(12px, env(safe-area-inset-left))',
          };
    const dashCornerStyle: React.CSSProperties =
      handedness === 'left'
        ? {
            bottom: 'max(12px, env(safe-area-inset-bottom))',
            left: 'max(12px, env(safe-area-inset-left))',
          }
        : {
            bottom: 'max(12px, env(safe-area-inset-bottom))',
            right: 'max(12px, env(safe-area-inset-right))',
          };

    return (
      <div
        data-testid="mobile-controls-landscape"
        className="pointer-events-none fixed inset-0 z-20"
      >
        <div className="absolute" style={steerCornerStyle}>
          {renderTrackpad(true)}
        </div>
        <div className="absolute" style={dashCornerStyle}>
          {tabletLandscape
            ? renderDashButton('h-[84px] w-[84px]', 84, 33)
            : renderDashButton('h-[74px] w-[74px]', 74, 29)}
        </div>
      </div>
    );
  }

  // Portrait Mobile / Tablet Ergonomic Control Deck below the playfield
  const resolvedDeckHeight = deckHeight ?? (compactPortrait ? 172 : tabletPortrait ? 212 : 204);
  const dashSizeClass = compactPortrait ? 'h-20 w-20' : 'h-24 w-24';
  const dashSvgSize = compactPortrait ? 80 : 96;

  return (
    <div
      data-testid="mobile-controls-deck"
      style={{ height: `${resolvedDeckHeight}px` }}
      className="w-full shrink-0 px-3 sm:px-5 pt-2 pb-[max(12px,env(safe-area-inset-bottom))] select-none bg-gradient-to-b from-[#120b24] to-[#080512] border-t border-fuchsia-950/60 shadow-[inset_0_1px_0_rgba(232,121,249,0.1)]"
    >
      <div className="mx-auto flex h-full w-full max-w-[560px] flex-col gap-2">
        {/* Deck Utility Bar with Handedness Swap */}
        <div className="flex items-center justify-between gap-2 px-0.5">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-400">
              {handedness === 'left' ? 'Left-Hand Deck' : 'Right-Hand Deck'}
            </span>
            <span className="text-zinc-700" aria-hidden="true">·</span>
            <span
              className={`font-mono text-[10px] font-semibold uppercase tracking-wider tabular-nums ${
                isDashReady ? 'text-teal-300' : 'text-zinc-500'
              }`}
            >
              {isDashReady ? 'Dash Ready' : `Dash ${dashCooldown.toFixed(1)}s`}
            </span>
          </div>

          {onToggleHandedness && (
            <button
              type="button"
              data-testid="mobile-swap-hands-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleHandedness();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-violet-900/55 bg-[#150d28] px-2.5 py-1 text-[10px] font-semibold tracking-wide text-zinc-300 transition-colors hover:border-fuchsia-400/55 hover:bg-[#1e1237] hover:text-white cursor-pointer shrink-0"
            >
              <svg viewBox="0 0 24 24" className="h-3 w-3 text-fuchsia-300" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M16 3l4 4-4 4" />
                <path d="M20 7H4" />
                <path d="M8 21l-4-4 4-4" />
                <path d="M4 17h16" />
              </svg>
              Swap Sides
            </button>
          )}
        </div>

        <div className="flex-1 min-h-0 flex items-stretch gap-3">
          {handedness === 'left' ? (
            <>
              <div className="flex flex-col items-center justify-center shrink-0 rounded-2xl border border-violet-900/55 bg-[#0c0718] p-1.5 shadow-[inset_0_2px_8px_rgba(0,0,0,0.65)]">
                {renderDashButton(dashSizeClass, dashSvgSize, ringRadius)}
                <span className="sr-only">
                  {Math.round((dashOffset / Math.max(1, ringCircumference)) * 100)}% remaining
                </span>
              </div>
              {renderTrackpad(false)}
            </>
          ) : (
            <>
              {renderTrackpad(false)}
              <div className="flex flex-col items-center justify-center shrink-0 rounded-2xl border border-violet-900/55 bg-[#0c0718] p-1.5 shadow-[inset_0_2px_8px_rgba(0,0,0,0.65)]">
                {renderDashButton(dashSizeClass, dashSvgSize, ringRadius)}
                <span className="sr-only">
                  {Math.round((dashOffset / Math.max(1, ringCircumference)) * 100)}% remaining
                </span>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
