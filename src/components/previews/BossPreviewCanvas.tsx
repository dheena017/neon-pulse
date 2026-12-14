import React, { useEffect, useRef } from 'react';
import { drawOverlordCoreVisual } from '../../game/elements';

interface BossPreviewCanvasProps {
  overlordId: number;
  size?: number;
  animate?: boolean;
}

export const BossPreviewCanvas: React.FC<BossPreviewCanvasProps> = ({
  overlordId,
  size = 64,
  animate = true,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const render = (now: number) => {
      const t = animate ? now * 0.001 : 0.5;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);

      ctx.save();
      ctx.translate(size / 2, size / 2);
      drawOverlordCoreVisual(ctx, overlordId, size * 0.27, t, {
        beamActive: false,
      });
      ctx.restore();

      if (animate) {
        rafId = requestAnimationFrame(render);
      }
    };

    if (animate) {
      rafId = requestAnimationFrame(render);
      return () => cancelAnimationFrame(rafId);
    }
    render(0);
    return undefined;
  }, [overlordId, size, animate]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: `${size}px`, height: `${size}px` }}
      className="block shrink-0"
      aria-hidden="true"
    />
  );
};
