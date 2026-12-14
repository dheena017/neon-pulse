import React, { useEffect, useRef } from 'react';
import { PickupSpriteId, drawProceduralPickupIcon } from '../game/elements';

interface PickupSpriteIconProps {
  id: PickupSpriteId;
  size?: number;
  className?: string;
}

/**
 * Renders one of the 7 procedural collectible & power-up icons directly
 * onto a crisp retina-scaled micro-canvas with zero external image fetches.
 */
export const PickupSpriteIcon: React.FC<PickupSpriteIconProps> = ({
  id,
  size = 24,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const dpr = Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
    const pixelSize = Math.max(1, Math.round(size * dpr));
    if (canvas.width !== pixelSize || canvas.height !== pixelSize) {
      canvas.width = pixelSize;
      canvas.height = pixelSize;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);
    drawProceduralPickupIcon(ctx, id, size);
  }, [id, size]);

  return (
    <canvas
      ref={canvasRef}
      width={size}
      height={size}
      aria-hidden="true"
      className={`shrink-0 block select-none ${className}`}
      style={{ width: `${size}px`, height: `${size}px` }}
    />
  );
};
