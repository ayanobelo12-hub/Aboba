import React from 'react';
import { Check, Lock, MessageCircle } from 'lucide-react';
import {
  ACCESSORY_ITEMS,
  EYE_COLOR_META,
  FEATHER_SHEEN_META,
  NEST_MATERIALS,
  ROOM_DECOR_ITEMS,
  WINDOW_VIEW_ITEMS,
} from '../data/gameCatalog';
import {
  MIMICRY_CATEGORY_LABELS,
  PERSONALITY_MAP,
  QUIRK_MAP,
  TOUCH_ZONE_LABELS,
} from '../data/mimicryWords';
import {
  AccessoryId,
  GameState,
  NestMaterialId,
  RoomDecorId,
  WindowViewId,
} from '../types/game';

interface CozyTabProps {
  state: GameState;
  onToggleAccessory: (id: AccessoryId) => void;
  onSelectNest: (id: NestMaterialId) => void;
  onSelectWindowView: (id: WindowViewId) => void;
  onToggleRoom: (id: RoomDecorId) => void;
  onSpeakWord: (word: string) => void;
}

export const CozyTab: React.FC<CozyTabProps> = ({
  state,
  onToggleAccessory,
  onSelectNest,
  onSelectWindowView,
  onToggleRoom,
  onSpeakWord,
}) => {
  const raven = state.currentRaven;
  const eye = EYE_COLOR_META[raven.genetics.eyeColor];
  const sheen = FEATHER_SHEEN_META[raven.genetics.featherSheen];
  const personality = PERSONALITY_MAP[raven.personality];
  const quirk = QUIRK_MAP[raven.quirk];
  const voiceTimbre =
    (raven.voicePitch ?? 1) < 0.95
      ? 'Низький оксамитовий'
      : (raven.voicePitch ?? 1) > 1.07
        ? 'Дзвінкий високий'
        : 'Теплий помірний';

  return (
    <div className="space-y-6">
      {/* Inherited Appearance Overview */}
      <section className="rounded-2xl border border-[#ECDEC8]/10 bg-[#221C18] p-4 sm:p-5">
        <h2 className="font-serif-editorial text-2xl font-semibold text-[#EFE5D5]">
          Зовнішність і спадковість
        </h2>
        <p className="mt-0.5 text-xs text-[#A99B88]">
          Ці риси проявляються з народження й передаються наступним поколінням із легкими змінами.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <div className="flex items-center gap-3 rounded-xl bg-[#1B1613] px-3.5 py-3">
            <span
              className="h-5 w-5 shrink-0 rounded-md border border-[#ECDEC8]/20"
              style={{ backgroundColor: eye.hex }}
              aria-hidden="true"
            />
            <div className="min-w-0">
              <div className="text-[11px] text-[#A99B88]">Колір очей</div>
              <div className="truncate text-sm font-medium text-[#EFE5D5]">{eye.name}</div>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-xl bg-[#1B1613] px-3.5 py-3">
            <span
              className="h-5 w-5 shrink-0 rounded-md border border-[#ECDEC8]/20"
              style={{
                background: sheen.swatchGradient
                  ? sheen.swatchGradient
                  : sheen.wingTip
                    ? `linear-gradient(135deg, ${sheen.base} 58%, ${sheen.wingTip} 100%)`
                    : `linear-gradient(135deg, ${sheen.base} 42%, ${sheen.sheen} 100%)`,
              }}
              aria-hidden="true"
            />
            <div className="min-w-0">
              <div className="text-[11px] text-[#A99B88]">
                {sheen.rare ? 'Окрас · Рідкісний' : 'Полиск пір’я'}
              </div>
              <div className="truncate text-sm font-medium text-[#EFE5D5]">{sheen.name}</div>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-xl bg-[#1B1613] px-3.5 py-3">
            <div className="min-w-0">
              <div className="text-[11px] text-[#A99B88]">Характер</div>
              <div className="truncate text-sm font-medium text-[#EFE5D5]">
                {raven.stage === 'egg' ? 'Розкриється після вилуплення' : personality?.name}
              </div>
            </div>
          </div>
        </div>

        {raven.stage !== 'egg' && (
          <div className="mt-3 space-y-2.5 border-t border-[#ECDEC8]/8 pt-3">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div className="rounded-xl bg-[#1B1613] px-3.5 py-2.5">
                <div className="text-[11px] text-[#A99B88]">Особлива риса · {quirk?.name}</div>
                <p className="mt-0.5 text-xs leading-relaxed text-[#DFD2BC]">
                  {quirk?.description}
                </p>
              </div>
              <div className="rounded-xl bg-[#1B1613] px-3.5 py-2.5 text-xs space-y-1">
                <div className="flex justify-between gap-2">
                  <span className="text-[#A99B88]">Голос:</span>
                  <span className="font-medium text-[#EFE5D5]">{voiceTimbre}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#A99B88]">Улюблений дотик:</span>
                  <span className="font-medium text-[#EFE5D5]">
                    {raven.discoveredFavoriteZone
                      ? TOUCH_ZONE_LABELS[raven.favoriteTouchZone]
                      : '???'}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#A99B88]">Чутливе місце:</span>
                  <span className="font-medium text-[#EFE5D5]">
                    {raven.discoveredSensitiveZone
                      ? TOUCH_ZONE_LABELS[raven.sensitiveTouchZone]
                      : '???'}
                  </span>
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-[#1B1613] px-3.5 py-3">
              <div className="flex items-baseline justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs font-medium text-[#EFE5D5]">
                  <MessageCircle className="h-3.5 w-3.5 text-[#D99B43]" />
                  <span>Словничок</span>
                </span>
                <span className="text-[11px] text-[#A99B88] tabular-nums">
                  {(raven.vocabulary ?? []).length} / {raven.vocabCap ?? 8}
                </span>
              </div>
              {(raven.vocabulary ?? []).length === 0 ? (
                <p className="mt-1.5 text-xs text-[#A99B88]">
                  Ще немає вивчених слів — птах сам підхопить їх під час вилазок, дощу та турботи.
                </p>
              ) : (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {(raven.vocabulary ?? []).map((entry) => (
                    <button
                      key={entry.word}
                      type="button"
                      disabled={Boolean(state.expedition)}
                      onClick={() => onSpeakWord(entry.word)}
                      title={`Джерело: ${MIMICRY_CATEGORY_LABELS[entry.source]}`}
                      className="rounded-lg border border-[#ECDEC8]/12 bg-[#221C18] px-2.5 py-1 text-xs text-[#EFE5D5] transition-colors hover:border-[#D99B43]/50 disabled:opacity-45"
                    >
                      «{entry.word}»{entry.inherited ? ' · спадкове' : ''}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Window View Selector */}
      <section className="rounded-2xl border border-[#ECDEC8]/10 bg-[#221C18] p-4 sm:p-5">
        <h2 className="font-serif-editorial text-2xl font-semibold text-[#EFE5D5]">
          Вид за вікном
        </h2>
        <p className="mt-0.5 text-xs text-[#A99B88]">
          Оберіть пейзаж за склом — у кожному з них так само змінюється час доби й іде тихий дощ.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {WINDOW_VIEW_ITEMS.map((view) => {
            const unlocked = view.isUnlocked(state);
            const active = state.equippedWindowView === view.id;
            return (
              <button
                key={view.id}
                type="button"
                disabled={!unlocked}
                onClick={() => onSelectWindowView(view.id)}
                className={`flex min-h-[76px] flex-col items-start justify-between rounded-xl border p-3.5 text-left transition-colors ${
                  active
                    ? 'border-[#D99B43]/55 bg-[#2B241F]'
                    : 'border-[#ECDEC8]/10 bg-[#1B1613] hover:bg-[#26201C]'
                } disabled:cursor-not-allowed disabled:opacity-55`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[#EFE5D5]">{view.name}</span>
                  {!unlocked ? (
                    <Lock className="h-4 w-4 shrink-0 text-[#7C6F60]" />
                  ) : active ? (
                    <Check className="h-4 w-4 shrink-0 text-[#D99B43]" />
                  ) : null}
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#A99B88]">
                  {unlocked ? view.description : view.unlockHint}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Expanded Attic Room Decor (multi-toggle) */}
      <section className="rounded-2xl border border-[#ECDEC8]/10 bg-[#221C18] p-4 sm:p-5">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-serif-editorial text-2xl font-semibold text-[#EFE5D5]">
            Декор горища
          </h2>
          <span className="text-xs text-[#A99B88] tabular-nums">
            Увімкнено: {state.equippedRoom.length}
          </span>
        </div>
        <p className="mt-0.5 text-xs text-[#A99B88]">
          Можна поєднувати кілька предметів одночасно — кожна річ має своє затишне місце й не заважає круку.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {ROOM_DECOR_ITEMS.map((decor) => {
            const unlocked = decor.isUnlocked(state);
            const equipped = state.equippedRoom.includes(decor.id);
            return (
              <button
                key={decor.id}
                type="button"
                disabled={!unlocked}
                onClick={() => onToggleRoom(decor.id)}
                className={`flex min-h-[76px] flex-col items-start justify-between rounded-xl border p-3.5 text-left transition-colors ${
                  equipped
                    ? 'border-[#D99B43]/55 bg-[#2B241F]'
                    : 'border-[#ECDEC8]/10 bg-[#1B1613] hover:bg-[#26201C]'
                } disabled:cursor-not-allowed disabled:opacity-55`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[#EFE5D5]">{decor.name}</span>
                  {!unlocked ? (
                    <Lock className="h-4 w-4 shrink-0 text-[#7C6F60]" />
                  ) : equipped ? (
                    <Check className="h-4 w-4 shrink-0 text-[#D99B43]" />
                  ) : null}
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#A99B88]">
                  {unlocked ? decor.description : decor.unlockHint}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Bird Accessories */}
      <section className="rounded-2xl border border-[#ECDEC8]/10 bg-[#221C18] p-4 sm:p-5">
        <h2 className="font-serif-editorial text-2xl font-semibold text-[#EFE5D5]">
          Аксесуари для крука
        </h2>
        <p className="mt-0.5 text-xs text-[#A99B88]">
          {raven.stage === 'egg'
            ? 'Ви зможете прикрасити птаха щойно він вилупиться з яйця.'
            : 'Усі одягнені прикраси одразу видно на вашому крукові.'}
        </p>

        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {ACCESSORY_ITEMS.map((item) => {
            const unlocked = item.isUnlocked(state);
            const equipped = raven.equippedAccessories.includes(item.id);
            const disabled = !unlocked || raven.stage === 'egg';
            return (
              <button
                key={item.id}
                type="button"
                disabled={disabled}
                onClick={() => onToggleAccessory(item.id)}
                className={`flex min-h-[76px] flex-col items-start justify-between rounded-xl border p-3.5 text-left transition-colors ${
                  equipped
                    ? 'border-[#D99B43]/55 bg-[#2B241F]'
                    : 'border-[#ECDEC8]/10 bg-[#1B1613] hover:bg-[#26201C]'
                } disabled:cursor-not-allowed disabled:opacity-55`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[#EFE5D5]">{item.name}</span>
                  {!unlocked ? (
                    <Lock className="h-4 w-4 shrink-0 text-[#7C6F60]" />
                  ) : equipped ? (
                    <Check className="h-4 w-4 shrink-0 text-[#D99B43]" />
                  ) : null}
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#A99B88]">
                  {unlocked ? item.description : item.unlockHint}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Nest Materials */}
      <section className="rounded-2xl border border-[#ECDEC8]/10 bg-[#221C18] p-4 sm:p-5">
        <h2 className="font-serif-editorial text-2xl font-semibold text-[#EFE5D5]">
          Затишок гнізда
        </h2>
        <p className="mt-0.5 text-xs text-[#A99B88]">
          Оберіть підстилку, на якій найприємніше спати під шум вітру.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {NEST_MATERIALS.map((mat) => {
            const unlocked = mat.isUnlocked(state);
            const active = state.equippedNest === mat.id;
            return (
              <button
                key={mat.id}
                type="button"
                disabled={!unlocked}
                onClick={() => onSelectNest(mat.id)}
                className={`flex min-h-[74px] flex-col items-start justify-between rounded-xl border p-3.5 text-left transition-colors ${
                  active
                    ? 'border-[#D99B43]/55 bg-[#2B241F]'
                    : 'border-[#ECDEC8]/10 bg-[#1B1613] hover:bg-[#26201C]'
                } disabled:cursor-not-allowed disabled:opacity-55`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[#EFE5D5]">{mat.name}</span>
                  {!unlocked ? (
                    <Lock className="h-4 w-4 shrink-0 text-[#7C6F60]" />
                  ) : active ? (
                    <Check className="h-4 w-4 shrink-0 text-[#D99B43]" />
                  ) : null}
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#A99B88]">
                  {unlocked ? mat.description : mat.unlockHint}
                </p>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
