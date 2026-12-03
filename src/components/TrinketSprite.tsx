import React, { useEffect, useRef } from 'react';
import { TrinketDefinition } from '../types/game';

interface TrinketSpriteProps {
  trinket: TrinketDefinition;
  size?: number;
  silhouette?: boolean;
  className?: string;
}

export const TrinketSprite: React.FC<TrinketSpriteProps> = ({
  trinket,
  size = 48,
  silhouette = false,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, 12, 12);

    const rows = trinket.sprite;
    for (let y = 0; y < rows.length; y++) {
      const row = rows[y];
      for (let x = 0; x < row.length; x++) {
        const ch = row[x];
        if (ch === '.') continue;
        if (silhouette) {
          ctx.fillStyle = 'rgba(169, 155, 136, 0.22)';
        } else {
          ctx.fillStyle = trinket.palette[ch] || '#EFE5D5';
        }
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }, [trinket, silhouette]);

  return (
    <canvas
      ref={canvasRef}
      width={12}
      height={12}
      style={{ width: size, height: size }}
      className={`pixelated shrink-0 ${className}`}
      aria-label={silhouette ? 'Невідома знахідка' : trinket.name}
    />
  );
};
