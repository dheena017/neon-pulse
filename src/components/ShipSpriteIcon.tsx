import React, { useEffect, useRef } from 'react';
import { ShipSkinId } from '../game/customization';
import { drawProceduralShipHull } from '../game/elements';

interface ShipSpriteIconProps {
  skinId: ShipSkinId;
  size?: number;
  dashing?: boolean;
  className?: string;
}

/**
 * Renders any of the 5 procedural Starfighter Hulls directly onto a
 * retina-scaled micro-canvas with zero external image requests.
 */
export const ShipSpriteIcon: React.FC<ShipSpriteIconProps> = ({
  skinId,
  size = 36,
  dashing = false,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const dpr = Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
    const pw = Math.max(1, Math.round(size * dpr));
    const ph = Math.max(1, Math.round(size * dpr));
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);

    ctx.save();
    ctx.translate(size / 2, size / 2);
    drawProceduralShipHull(ctx, skinId, size * 0.36, { isDashing: dashing });
    ctx.restore();
  }, [skinId, size, dashing]);

  return (
    <canvas
      ref={canvasRef}
      width={size}
      height={size}
      aria-hidden="true"
      className={`block shrink-0 select-none ${className}`}
      style={{ width: size, height: size }}
    />
  );
};
