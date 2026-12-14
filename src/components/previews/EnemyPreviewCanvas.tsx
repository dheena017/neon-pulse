import React, { useEffect, useRef } from 'react';
import { NamedEnemyKind } from '../../game/pantheon';
import { drawEnemySilhouette } from '../../game/elements';

interface EnemyPreviewCanvasProps {
  kind: NamedEnemyKind;
  size?: number;
  animate?: boolean;
}

export const EnemyPreviewCanvas: React.FC<EnemyPreviewCanvasProps> = ({
  kind,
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
      const t = animate ? now * 0.001 : 0.4;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);

      const angle =
        kind === 'drifter' || kind === 'splitter' || kind === 'vortex'
          ? t * 1.4
          : -Math.PI * 0.25;

      drawEnemySilhouette(ctx, kind, size / 2, size / 2, size * 0.24, angle, t, {
        isTracking: kind === 'seeker',
        isCharging: kind === 'splitter' && Math.sin(t * 2.4) > 0.25,
        chargeRatio: 0.65,
        isTelegraph: kind === 'lancer',
      });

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
  }, [kind, size, animate]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: `${size}px`, height: `${size}px` }}
      className="block shrink-0"
      aria-hidden="true"
    />
  );
};
