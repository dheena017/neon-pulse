import React, { useEffect, useRef } from 'react';
import {
  ShipSkinId,
  TrailColorId,
  getShipSkin,
  getTrailColor,
} from '../../game/customization';
import { drawShipHull, drawShipTrailSwoosh } from '../../game/elements';

interface HangarFlightCanvasProps {
  skinId: ShipSkinId;
  trailId: TrailColorId;
  skinName: string;
  trailDisplayName: string;
  lockedTargetName: string | null;
  showRanges: boolean;
  shockwaveRadius: number;
  magnetRadius: number;
  dashSignal: number;
  onToggleRanges: () => void;
  onTriggerDash: () => void;
}

const PREVIEW_TRAIL_LEN = 30;

export const HangarFlightCanvas: React.FC<HangarFlightCanvasProps> = ({
  skinId,
  trailId,
  skinName,
  trailDisplayName,
  lockedTargetName,
  showRanges,
  shockwaveRadius,
  magnetRadius,
  dashSignal,
  onToggleRanges,
  onTriggerDash,
}) => {
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const manualDashUntilRef = useRef<number>(0);
  const shockwaveStartRef = useRef<number>(0);

  const previewRef = useRef({
    skinId,
    trailId,
    showRanges,
    shockwaveRadius,
    magnetRadius,
  });
  previewRef.current = {
    skinId,
    trailId,
    showRanges,
    shockwaveRadius,
    magnetRadius,
  };

  useEffect(() => {
    if (dashSignal <= 0) return;
    const now = performance.now();
    manualDashUntilRef.current = now + 520;
    shockwaveStartRef.current = now;
  }, [dashSignal]);

  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const width = 520;
    const height = 188;
    const dpr = Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const trailPts: Array<{ x: number; y: number }> = [];
    const cx = width / 2;
    const cy = height / 2;
    const rx = 166;
    const ry = 46;

    for (let i = PREVIEW_TRAIL_LEN; i >= 1; i--) {
      const seedT = -i * 0.04;
      trailPts.push({
        x: cx + Math.sin(seedT) * rx,
        y: cy + Math.sin(seedT * 2) * ry,
      });
    }

    const stars = Array.from({ length: 24 }, (_, idx) => ({
      x: ((idx * 97 + 31) % (width - 24)) + 12,
      y: ((idx * 53 + 17) % (height - 20)) + 10,
      r: idx % 4 === 0 ? 1.5 : 1,
      phase: idx * 0.7,
    }));

    let rafId = 0;
    let simTime = 0;
    let lastNow = performance.now();
    let prevAutoDash = false;

    const drawFrame = (now: number) => {
      const dt = prefersReducedMotion ? 0 : Math.min(0.05, Math.max(0, (now - lastNow) / 1000));
      lastNow = now;
      simTime += dt;

      const current = previewRef.current;
      const skin = getShipSkin(current.skinId);
      const trail = getTrailColor(current.trailId);

      const dashCycle = simTime % 3.2;
      const autoDash = !prefersReducedMotion && dashCycle > 2.82;
      if (autoDash && !prevAutoDash) {
        shockwaveStartRef.current = now;
      }
      prevAutoDash = autoDash;

      const isDashing = autoDash || now < manualDashUntilRef.current;
      const speedMult = isDashing ? 1.52 : 1;

      const t = prefersReducedMotion ? 0.35 : simTime * 1.35 * speedMult;
      const px = prefersReducedMotion ? cx : cx + Math.sin(t) * rx;
      const py = prefersReducedMotion ? cy : cy + Math.sin(t * 2) * ry;
      const vx = prefersReducedMotion ? 1 : Math.cos(t) * rx;
      const vy = prefersReducedMotion ? 0 : Math.cos(t * 2) * 2 * ry;
      const angle = Math.atan2(vy, vx);

      if (!prefersReducedMotion) {
        trailPts.push({ x: px, y: py });
        if (trailPts.length > PREVIEW_TRAIL_LEN) {
          trailPts.shift();
        }
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      ctx.fillStyle = '#080512';
      ctx.fillRect(0, 0, width, height);

      ctx.strokeStyle = 'rgba(232, 121, 249, 0.05)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 36; x < width; x += 36) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
      }
      for (let y = 36; y < height; y += 36) {
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
      }
      ctx.stroke();

      for (const s of stars) {
        const alpha = 0.16 + 0.16 * Math.sin(simTime * 1.6 + s.phase);
        ctx.fillStyle = `rgba(245, 208, 254, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      const [tr, tg, tb] = isDashing ? trail.dashRgb : trail.rgb;

      const glow = ctx.createRadialGradient(px, py, 6, px, py, 96);
      glow.addColorStop(0, `rgba(${tr}, ${tg}, ${tb}, ${isDashing ? 0.28 : 0.2})`);
      glow.addColorStop(0.55, `rgba(${tr}, ${tg}, ${tb}, 0.07)`);
      glow.addColorStop(1, 'rgba(8, 5, 18, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(px - 96, py - 96, 192, 192);

      if (current.showRanges) {
        const magnetPx = Math.min(72, Math.max(28, current.magnetRadius * 0.31));
        const blastPx = Math.min(92, Math.max(40, current.shockwaveRadius * 0.38));

        ctx.save();
        ctx.setLineDash([4, 5]);
        ctx.beginPath();
        ctx.arc(px, py, magnetPx, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(45, 212, 191, 0.28)';
        ctx.lineWidth = 1.25;
        ctx.stroke();

        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.arc(px, py, blastPx, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${trail.dashRgb[0]}, ${trail.dashRgb[1]}, ${trail.dashRgb[2]}, 0.28)`;
        ctx.lineWidth = 1.25;
        ctx.stroke();
        ctx.restore();
      }

      const waveAge = (now - shockwaveStartRef.current) / 1000;
      if (shockwaveStartRef.current > 0 && waveAge >= 0 && waveAge < 0.65) {
        const progress = waveAge / 0.65;
        const maxBlastPx = Math.min(94, Math.max(42, current.shockwaveRadius * 0.4));
        const radius = 16 + progress * maxBlastPx;
        const ringAlpha = (1 - progress) * 0.62;
        ctx.beginPath();
        ctx.arc(px, py, radius, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${trail.dashRgb[0]}, ${trail.dashRgb[1]}, ${trail.dashRgb[2]}, ${ringAlpha.toFixed(3)})`;
        ctx.lineWidth = 2.4 - progress * 1.4;
        ctx.stroke();
      }

      if (!prefersReducedMotion) {
        for (let i = 1; i < trailPts.length; i++) {
          const ratio = i / trailPts.length;
          const prev = trailPts[i - 1];
          const curr = trailPts[i];
          ctx.beginPath();
          ctx.moveTo(prev.x, prev.y);
          ctx.lineTo(curr.x, curr.y);
          ctx.strokeStyle = `rgba(${tr}, ${tg}, ${tb}, ${(ratio * (isDashing ? 0.5 : 0.34)).toFixed(3)})`;
          ctx.lineWidth = 2 + ratio * 8.5;
          ctx.lineCap = 'round';
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(prev.x, prev.y);
          ctx.lineTo(curr.x, curr.y);
          ctx.strokeStyle = `rgba(${trail.dashRgb[0]}, ${trail.dashRgb[1]}, ${trail.dashRgb[2]}, ${(ratio * 0.32).toFixed(3)})`;
          ctx.lineWidth = 1 + ratio * 3;
          ctx.lineCap = 'round';
          ctx.stroke();
        }
      }

      drawShipTrailSwoosh(ctx, px, py, angle, 18.5, trail.id, {
        isDashing,
        speedRatio: isDashing ? 1.24 : 0.9,
        time: simTime,
      });

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(angle);
      if (isDashing) {
        ctx.scale(1.16, 0.86);
      }
      drawShipHull(ctx, 18.5, skin, trail, {
        isDashing,
        speedRatio: isDashing ? 1.24 : 0.85,
        time: simTime,
      });
      ctx.restore();

      ctx.restore();
      rafId = requestAnimationFrame(drawFrame);
    };

    rafId = requestAnimationFrame(drawFrame);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <div className="relative flex flex-col justify-between overflow-hidden rounded-lg border border-violet-900/50 bg-[#080512]">
      <canvas
        ref={previewCanvasRef}
        data-testid="customizer-preview-canvas"
        onClick={onTriggerDash}
        className="block w-full aspect-[520/188] max-h-[146px] [@media(max-height:660px)]:max-h-[118px] object-contain cursor-pointer"
        aria-label={`Live preview of ${skinName} with ${trailDisplayName} trail`}
      />

      {/* Top-left clean status legend */}
      <div className="pointer-events-none absolute top-2.5 left-3 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-medium text-zinc-400">
        <span>{lockedTargetName ? `Previewing ${lockedTargetName}` : 'Active Loadout'}</span>
        {showRanges && (
          <>
            <span aria-hidden="true">·</span>
            <span className="text-teal-300/90 font-mono tabular-nums">
              Magnet {magnetRadius}px
            </span>
            <span aria-hidden="true">·</span>
            <span className="text-fuchsia-300/90 font-mono tabular-nums">
              Blast {shockwaveRadius}px
            </span>
          </>
        )}
      </div>

      {/* Bottom-right interactive showcase controls */}
      <div className="absolute bottom-2.5 right-2.5 flex items-center gap-2">
        <button
          type="button"
          aria-pressed={showRanges}
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleRanges();
          }}
          className={`min-h-[34px] rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
            showRanges
              ? 'border-teal-500/60 bg-teal-950/55 text-teal-200 hover:bg-teal-900/65'
              : 'border-violet-900/55 bg-[#150d28]/90 text-zinc-300 hover:border-fuchsia-500/50 hover:text-white'
          }`}
        >
          {showRanges ? 'Ranges On' : 'Ranges Off'}
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onTriggerDash();
          }}
          className="min-h-[34px] rounded-lg border border-violet-900/55 bg-[#150d28]/95 px-3 py-1 text-[11px] font-semibold text-white transition-colors hover:border-fuchsia-400/70 hover:bg-[#1f123a] cursor-pointer whitespace-nowrap"
        >
          Test Dash
        </button>
      </div>
    </div>
  );
};
