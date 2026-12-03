import React, { useEffect, useRef } from 'react';
import { DRINK_SPRITES, FOOD_SPRITES } from '../art/foodSprites';
import { DrinkId, FoodId } from '../types/game';

interface FoodSpriteProps {
  foodId?: FoodId;
  drinkId?: DrinkId;
  size?: number;
  className?: string;
}

export const FoodSprite: React.FC<FoodSpriteProps> = ({
  foodId,
  drinkId,
  size = 32,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sprite = foodId
    ? FOOD_SPRITES[foodId]
    : drinkId
      ? DRINK_SPRITES[drinkId]
      : null;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !sprite) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, 12, 12);

    for (let y = 0; y < sprite.grid.length; y++) {
      const row = sprite.grid[y];
      for (let x = 0; x < row.length; x++) {
        const ch = row[x];
        if (ch === '.') continue;
        ctx.fillStyle = sprite.palette[ch] || '#EFE5D5';
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }, [sprite]);

  if (!sprite) return null;

  return (
    <canvas
      ref={canvasRef}
      width={12}
      height={12}
      style={{ width: size, height: size }}
      className={`pixelated shrink-0 ${className}`}
      aria-hidden="true"
    />
  );
};
