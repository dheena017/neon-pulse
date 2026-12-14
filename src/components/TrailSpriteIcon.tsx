import React, { useEffect, useRef } from 'react';
import { TrailColorId } from '../game/customization';
import { drawProceduralTrailSwoosh } from '../game/elements';

interface TrailSpriteIconProps {
  trailId: TrailColorId;
  width?: number;
  height?: number;
  className?: string;
}

/**
 * Renders any of the 6 procedural neon energy swooshes directly onto a crisp
 * retina-scaled micro-canvas for the Shop & Hangar trail selector.
 */
export const TrailSpriteIcon: React.FC<TrailSpriteIconProps> = ({
  trailId,
  width = 84,
  height = 28,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
    const pw = Math.max(1, Math.round(width * dpr));
    const ph = Math.max(1, Math.round(height * dpr));
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    drawProceduralTrailSwoosh(ctx, trailId, width, height);
  }, [trailId, width, height]);

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      aria-hidden="true"
      className={`block shrink-0 select-none ${className}`}
      style={{ width, height }}
    />
  );
};
