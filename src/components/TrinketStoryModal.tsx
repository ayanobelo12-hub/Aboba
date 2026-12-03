import React from 'react';
import { X } from 'lucide-react';
import { toRoman } from '../data/gameCatalog';
import { RARITY_LABELS } from '../data/trinkets';
import { ProvisionDrop } from '../engine/gameEngine';
import {
  CollectedTrinketRecord,
  DrinkId,
  FoodId,
  TrinketDefinition,
} from '../types/game';
import { FoodSprite } from './FoodSprite';
import { TrinketSprite } from './TrinketSprite';

interface TrinketStoryModalProps {
  trinket: TrinketDefinition;
  record?: CollectedTrinketRecord;
  isNewDiscovery?: boolean;
  isActiveRelic?: boolean;
  foundProvisions?: ProvisionDrop[];
  onClose: () => void;
}

export const TrinketStoryModal: React.FC<TrinketStoryModalProps> = ({
  trinket,
  record,
  isNewDiscovery = false,
  isActiveRelic = false,
  foundProvisions,
  onClose,
}) => {
  const rarityColor =
    trinket.rarity === 'mystical'
      ? 'text-[#B59CD4]'
      : trinket.rarity === 'rare'
        ? 'text-[#D99B43]'
        : 'text-[#A99B88]';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={trinket.name}
    >
      <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-[#ECDEC8]/15 bg-[#221C18] p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="text-xs">
            {isNewDiscovery && (
              <p className="mb-1 font-semibold text-[#D99B43]">
                Нова знахідка на полиці
              </p>
            )}
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[#A99B88]">
              <span className={rarityColor}>{RARITY_LABELS[trinket.rarity]}</span>
              <span aria-hidden="true">·</span>
              <span>{trinket.locationTag}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#A99B88] transition-colors hover:bg-[#2B241F] hover:text-[#EFE5D5]"
            aria-label="Закрити картку знахідки"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Enlarged Pixel-Art Illustration Frame */}
        <div className="my-5 flex flex-col items-center">
          <div className="flex h-32 w-32 items-center justify-center rounded-2xl border border-[#ECDEC8]/12 bg-[#161210]">
            <TrinketSprite trinket={trinket} size={84} />
          </div>
          <h3 className="font-serif-editorial mt-4 text-center text-2xl font-semibold text-[#EFE5D5]">
            {trinket.name}
          </h3>
          {record && (
            <p className="mt-1 text-xs text-[#A99B88] tabular-nums">
              Приніс {record.foundByRavenName} · Покоління {toRoman(record.foundInGeneration)}
              {record.foundCount > 1 ? ` · Знайдено ${record.foundCount} р.` : ''}
            </p>
          )}
        </div>

        {/* Expedition Pantry Loot */}
        {foundProvisions && foundProvisions.length > 0 && (
          <div className="mb-4 rounded-xl border border-[#D99B43]/25 bg-[#1B1613] p-3.5">
            <p className="text-xs font-medium text-[#D99B43]">
              Додано до комори з вилазки
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {foundProvisions.map((item) => (
                <div
                  key={`${item.kind}:${item.id}`}
                  className="flex items-center gap-2 rounded-lg border border-[#ECDEC8]/10 bg-[#14110F] px-2.5 py-1.5"
                >
                  <FoodSprite
                    foodId={item.kind === 'food' ? (item.id as FoodId) : undefined}
                    drinkId={item.kind === 'drink' ? (item.id as DrinkId) : undefined}
                    size={22}
                  />
                  <span className="text-xs text-[#EFE5D5]">{item.name}</span>
                  <span className="text-xs font-semibold text-[#D99B43] tabular-nums">
                    +{item.qty}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Atmospheric Story */}
        <div className="space-y-4">
          <p className="text-sm leading-relaxed text-[#E3D7C5]">{trinket.story}</p>

          {/* Daily Motivation / Philosophical Thought */}
          <div className="rounded-xl border border-[#ECDEC8]/10 bg-[#1A1512] px-4 py-3.5">
            <p className="text-xs font-medium text-[#D99B43]">Думка на сьогодні</p>
            <p className="font-serif-editorial mt-1.5 text-lg italic leading-snug text-[#EFE5D5]">
              «{trinket.reflection}»
            </p>
          </div>

          {/* Relic Bonus Info */}
          <div className="flex items-center justify-between gap-2 border-t border-[#ECDEC8]/10 pt-3 text-xs">
            <span className="text-[#A99B88]">
              {isActiveRelic ? 'Активна сімейна реліквія' : 'Дар реліквії при передачі поколінню'}
            </span>
            <span className="text-right font-medium text-[#D99B43]">
              {trinket.relicBonus.label}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 min-h-[44px] w-full rounded-xl bg-[#2B241F] px-4 py-2.5 text-sm font-medium text-[#EFE5D5] transition-colors hover:bg-[#352D27]"
        >
          Повернути на полицю
        </button>
      </div>
    </div>
  );
};
