import React, { useState } from 'react';
import { X } from 'lucide-react';
import { MATE_VARIATION_MAP } from '../data/gameCatalog';
import { TRINKET_MAP } from '../data/trinkets';
import { computeRavenTitle } from '../engine/gameEngine';
import { GameState } from '../types/game';
import { TrinketSprite } from './TrinketSprite';

interface MateCeremonyModalProps {
  state: GameState;
  onClose: () => void;
  onConfirmFlight: (chosenRelicId: string | null) => void;
}

export const MateCeremonyModal: React.FC<MateCeremonyModalProps> = ({
  state,
  onClose,
  onConfirmFlight,
}) => {
  const collectedIds = state.shelfOrder.filter((id) => Boolean(TRINKET_MAP[id]));
  const [selectedRelicId, setSelectedRelicId] = useState<string | null>(
    collectedIds[0] ?? state.activeRelicId ?? null
  );

  const raven = state.currentRaven;
  const title = computeRavenTitle(raven);
  const daysLived = Math.max(1, Math.round(raven.ageHours / 24));
  const mate =
    MATE_VARIATION_MAP[raven.mateVariationId] ?? MATE_VARIATION_MAP.night_wind;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Благословити спільний політ"
    >
      <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-[#ECDEC8]/15 bg-[#221C18] p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs text-[#D99B43]">
              Покоління {raven.generation} · {daysLived} дн. на горищі
            </p>
            <h3 className="font-serif-editorial mt-1 text-2xl font-semibold text-[#EFE5D5]">
              Час розправити крила
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#A99B88] transition-colors hover:bg-[#2B241F] hover:text-[#EFE5D5]"
            aria-label="Закрити"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-[#DFD2BC]">
          {raven.name} здобув титул <strong className="text-[#EFE5D5]">«{title}»</strong> і
          знайшов вірну пару — <strong className="text-[#EFE5D5]">{mate.name}</strong>. Ви
          можете відпустити їх у велике небо: у гнізді залишиться тепле яйце{' '}
          <strong className="text-[#EFE5D5]">Покоління {raven.generation + 1}</strong> зі
          спадковими рисами обох батьків та запис у літописі династії. Або ж лишіть птаха поруч
          ще на стільки днів, скільки забажаєте.
        </p>

        {/* Choose Family Relic */}
        <div className="mt-5 border-t border-[#ECDEC8]/10 pt-4">
          <h4 className="text-sm font-semibold text-[#EFE5D5]">
            Оберіть сімейну реліквію для наступного покоління
          </h4>
          <p className="mt-1 text-xs text-[#A99B88]">
            Обрана дрібничка передасть новому поколінню тихий пасивний дар.
          </p>

          {collectedIds.length === 0 ? (
            <p className="mt-3 rounded-xl bg-[#1B1613] p-3 text-xs text-[#A99B88]">
              На полиці поки немає знахідок, та нове покоління все одно успадкує риси батьків.
            </p>
          ) : (
            <div className="mt-3 grid max-h-48 grid-cols-1 gap-2 overflow-y-auto pr-1">
              {collectedIds.map((id) => {
                const t = TRINKET_MAP[id];
                if (!t) return null;
                const active = selectedRelicId === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setSelectedRelicId(id)}
                    className={`flex min-h-[52px] items-center gap-3 rounded-xl border px-3 py-2 text-left transition-colors ${
                      active
                        ? 'border-[#D99B43]/60 bg-[#2B241F]'
                        : 'border-[#ECDEC8]/10 bg-[#1B1613] hover:bg-[#26201C]'
                    }`}
                  >
                    <TrinketSprite trinket={t} size={32} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium text-[#EFE5D5]">
                        {t.name}
                      </div>
                      <div className="text-xs text-[#D99B43]">{t.relicBonus.label}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] flex-1 rounded-xl border border-[#ECDEC8]/15 bg-[#1B1613] px-4 py-2.5 text-sm font-medium text-[#EFE5D5] transition-colors hover:bg-[#2B241F]"
          >
            Побути ще разом
          </button>
          <button
            type="button"
            onClick={() => onConfirmFlight(selectedRelicId)}
            className="min-h-[44px] flex-1 rounded-xl bg-[#D99B43] px-4 py-2.5 text-sm font-semibold text-[#17120E] transition-transform active:scale-[0.98]"
          >
            Відпустити у небо
          </button>
        </div>
      </div>
    </div>
  );
};
