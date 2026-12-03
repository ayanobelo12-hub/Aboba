import React, { useEffect, useState } from 'react';
import {
  Bath,
  Brush,
  Clock,
  CloudRain,
  Feather,
  Flame,
  Gamepad2,
  Heart,
  MessageCircle,
  Moon,
  Music,
  RefreshCw,
  Search,
  Sparkles,
  Sun,
  Sunrise,
  Utensils,
  Volume2,
} from 'lucide-react';
import {
  DRINK_ITEMS,
  EYE_COLOR_META,
  FEATHER_SHEEN_META,
  FOOD_ITEMS,
  MATE_VARIATION_MAP,
  STAGE_MAP,
  getStatWord,
} from '../data/gameCatalog';
import {
  MIMICRY_CATEGORY_LABELS,
  PERSONALITY_MAP,
  QUIRK_MAP,
  TOUCH_ZONE_LABELS,
} from '../data/mimicryWords';
import {
  WEATHER_COLLECT_COOLDOWN_MS,
  WINDOW_FORAGE_COOLDOWN_MS,
  canRavenDrink,
  canRavenEat,
  getDrinkQty,
  getFoodQty,
  getMateFeedCooldownRemainingMs,
  getMiniGameRewardCooldownRemainingMs,
} from '../engine/gameEngine';
import { DrinkId, FoodId, FoodPrepType, GameState, MiniGameId } from '../types/game';
import { resolveRain, resolveSkyPhase } from './AtticCanvas';
import { FoodSprite } from './FoodSprite';

interface NestTabProps {
  state: GameState;
  onWarmEgg: () => void;
  onCleanEgg: () => void;
  onLullabyEgg: () => void;
  onFeed: (foodId: FoodId) => void;
  onDrink: (drinkId: DrinkId) => void;
  onForageWindow: () => void;
  onCollectWeather: (kind: 'rain' | 'dawn') => void;
  onHygiene: (action: 'bath' | 'brush' | 'clean_nest') => void;
  onPet: () => void;
  onToggleSleep: () => void;
  onOpenMiniGame: (game: MiniGameId) => void;
  onGreetMate: (foodId: FoodId) => void;
  onCycleMate: () => void;
  onOpenMateCeremony: () => void;
  onGoToExpeditions: () => void;
  onSpeakWord: (word: string) => void;
}

type CareDrawer = 'food' | 'hygiene' | 'play';

const PREP_SHORT_LABELS: Record<FoodPrepType, string> = {
  crack_walnut: 'Розколоти',
  slice: 'Нарізати',
  peel_egg: 'Очистити',
  brew_tea: 'Заварити 2 с',
  pop_acorn: 'Зняти шапочку',
  drizzle_honey: 'Полити медом',
};

function formatCooldown(ms: number): string {
  if (ms <= 0) return '';
  const totalMin = Math.ceil(ms / 60000);
  const hours = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  if (hours > 0 && mins > 0) return `${hours} год ${mins} хв`;
  if (hours > 0) return `${hours} год`;
  return `${Math.max(1, mins)} хв`;
}

function getVoiceTimbreLabel(pitch: number): string {
  if (pitch < 0.95) return 'Низький оксамитовий';
  if (pitch > 1.07) return 'Дзвінкий високий';
  return 'Теплий помірний';
}

export const NestTab: React.FC<NestTabProps> = ({
  state,
  onWarmEgg,
  onCleanEgg,
  onLullabyEgg,
  onFeed,
  onDrink,
  onForageWindow,
  onCollectWeather,
  onHygiene,
  onPet,
  onToggleSleep,
  onOpenMiniGame,
  onGreetMate,
  onCycleMate,
  onOpenMateCeremony,
  onGoToExpeditions,
  onSpeakWord,
}) => {
  const [drawer, setDrawer] = useState<CareDrawer>('food');
  const [selectedMateFood, setSelectedMateFood] = useState<FoodId>('seeds');
  const [now, setNow] = useState(() => Date.now());

  const raven = state.currentRaven;
  const stageDef = STAGE_MAP[raven.stage];
  const isAway = Boolean(state.expedition);

  // Periodic lightweight refresh for calm countdown timers
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 15000);
    return () => window.clearInterval(id);
  }, []);

  // Ensure selected mate food falls back to unlimited seeds if pantry item runs out
  useEffect(() => {
    if (getFoodQty(state, selectedMateFood) <= 0) {
      setSelectedMateFood('seeds');
    }
  }, [state, selectedMateFood]);

  const mateVariation =
    MATE_VARIATION_MAP[raven.mateVariationId] ?? MATE_VARIATION_MAP.night_wind;

  const stageProgressPct =
    raven.stage === 'adult'
      ? 100
      : Math.min(100, Math.round((raven.stageHours / stageDef.durationHours) * 100));

  const hoursLeftInStage =
    raven.stage === 'adult'
      ? 0
      : Math.max(0, Math.ceil(stageDef.durationHours - raven.stageHours));

  const mateCooldownMs = getMateFeedCooldownRemainingMs(state, now);
  const windowForageCooldownMs = Math.max(
    0,
    (state.lastWindowForageAt ?? 0) + WINDOW_FORAGE_COOLDOWN_MS - now
  );
  const rainCollectCooldownMs = Math.max(
    0,
    (state.lastWeatherCollectAt?.rain ?? 0) + WEATHER_COLLECT_COOLDOWN_MS - now
  );
  const dawnCollectCooldownMs = Math.max(
    0,
    (state.lastWeatherCollectAt?.dawn ?? 0) + WEATHER_COLLECT_COOLDOWN_MS - now
  );

  const currentSky = resolveSkyPhase(state.settings.skyOverride);
  const isRaining = resolveRain(state.settings.rainOverride);
  const canForageNearWindow = raven.stage === 'hatchling' || raven.stage === 'fledgling';
  const showGatherStrip = !isAway && (canForageNearWindow || isRaining || currentSky === 'dawn');

  const isRavenFull = !canRavenEat(state);
  const isRavenHydrated = !canRavenDrink(state);

  const homeFoods = FOOD_ITEMS.filter((f) => f.unlimited);
  const pantryFoods = FOOD_ITEMS.filter((f) => !f.unlimited);
  const homeDrinks = DRINK_ITEMS.filter((d) => d.unlimited);
  const pantryDrinks = DRINK_ITEMS.filter((d) => !d.unlimited);

  // Available treats for the Wild Mate (unlimited base + in-stock pantry delicacies sorted by affection value)
  const mateFoodOptions = FOOD_ITEMS.filter((f) => getFoodQty(state, f.id) > 0).sort(
    (a, b) => b.mateAffectionGain - a.mateAffectionGain
  );

  const statList = [
    { key: 'hunger', label: 'Ситість', value: Math.round(raven.stats.hunger), color: '#D99B43' },
    { key: 'thirst', label: 'Спрага', value: Math.round(raven.stats.thirst), color: '#6A859C' },
    { key: 'cleanliness', label: 'Чистота', value: Math.round(raven.stats.cleanliness), color: '#6E8F6A' },
    { key: 'mood', label: 'Настрій', value: Math.round(raven.stats.mood), color: '#A65E5E' },
    { key: 'energy', label: 'Енергія', value: Math.round(raven.stats.energy), color: '#8C76A3' },
  ];

  const getFoodPreferenceNote = (id: FoodId): string | null => {
    if (!raven.preferences.discoveredFoods.includes(id)) return null;
    if (raven.preferences.favoriteFood === id) return 'Улюблене';
    if (raven.preferences.dislikedFood === id) return 'Не до смаку';
    return 'Смакує';
  };

  const getDrinkPreferenceNote = (id: DrinkId): string | null => {
    if (!raven.preferences.discoveredDrinks.includes(id)) return null;
    if (raven.preferences.favoriteDrink === id) return 'Улюблене';
    if (raven.preferences.dislikedDrink === id) return 'Не до смаку';
    return 'Смакує';
  };

  const renderFoodCard = (food: (typeof FOOD_ITEMS)[number]) => {
    const qty = getFoodQty(state, food.id);
    const outOfStock = !food.unlimited && qty <= 0;
    const pref = getFoodPreferenceNote(food.id);
    const prepLabel = food.prepType ? PREP_SHORT_LABELS[food.prepType] : null;

    let subLabel: string | null = null;
    if (outOfStock) {
      subLabel = food.sourceLabel;
    } else if (pref && prepLabel) {
      subLabel = `${pref} · ${prepLabel}`;
    } else if (pref) {
      subLabel = pref;
    } else if (prepLabel) {
      subLabel = prepLabel;
    }

    return (
      <button
        key={food.id}
        type="button"
        disabled={isAway || outOfStock}
        onClick={() => onFeed(food.id)}
        className={`flex min-h-[58px] items-center gap-2.5 rounded-xl border px-2.5 py-2 text-left transition-colors ${
          outOfStock
            ? 'border-[#ECDEC8]/6 bg-[#171310] opacity-50'
            : 'border-[#ECDEC8]/10 bg-[#1B1613] hover:border-[#D99B43]/35 hover:bg-[#26201C] disabled:opacity-45'
        }`}
      >
        <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#14110F]">
          <FoodSprite foodId={food.id} size={28} />
          <span
            className={`absolute -right-1 -bottom-1 rounded px-1 text-[10px] font-semibold leading-4 tabular-nums ${
              food.unlimited
                ? 'bg-[#2B241F] text-[#DFD2BC]'
                : outOfStock
                  ? 'bg-[#1D1714] text-[#7C6F60]'
                  : 'bg-[#D99B43] text-[#17120E]'
            }`}
          >
            {food.unlimited ? '∞' : `×${qty}`}
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <span className="block truncate text-xs font-medium text-[#EFE5D5] sm:text-sm">
            {food.name}
          </span>
          {subLabel && (
            <span
              className={`mt-0.5 block truncate text-[11px] ${
                outOfStock
                  ? 'text-[#7C6F60]'
                  : pref === 'Улюблене'
                    ? 'text-[#D99B43]'
                    : pref === 'Не до смаку'
                      ? 'text-[#A65E5E]'
                      : 'text-[#A99B88]'
              }`}
            >
              {subLabel}
            </span>
          )}
        </div>
      </button>
    );
  };

  const renderDrinkCard = (drink: (typeof DRINK_ITEMS)[number]) => {
    const qty = getDrinkQty(state, drink.id);
    const outOfStock = !drink.unlimited && qty <= 0;
    const pref = getDrinkPreferenceNote(drink.id);
    const prepLabel = drink.prepType ? PREP_SHORT_LABELS[drink.prepType] : null;

    let subLabel: string | null = null;
    if (outOfStock) {
      subLabel = drink.sourceLabel;
    } else if (pref && prepLabel) {
      subLabel = `${pref} · ${prepLabel}`;
    } else if (pref) {
      subLabel = pref;
    } else if (prepLabel) {
      subLabel = prepLabel;
    }

    return (
      <button
        key={drink.id}
        type="button"
        disabled={isAway || outOfStock}
        onClick={() => onDrink(drink.id)}
        className={`flex min-h-[56px] items-center gap-2.5 rounded-xl border px-2.5 py-2 text-left transition-colors ${
          outOfStock
            ? 'border-[#ECDEC8]/6 bg-[#171310] opacity-50'
            : 'border-[#ECDEC8]/10 bg-[#1B1613] hover:border-[#6A859C]/50 hover:bg-[#26201C] disabled:opacity-45'
        }`}
      >
        <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#14110F]">
          <FoodSprite drinkId={drink.id} size={26} />
          <span
            className={`absolute -right-1 -bottom-1 rounded px-1 text-[10px] font-semibold leading-4 tabular-nums ${
              drink.unlimited
                ? 'bg-[#2B241F] text-[#DFD2BC]'
                : outOfStock
                  ? 'bg-[#1D1714] text-[#7C6F60]'
                  : 'bg-[#6A859C] text-[#14110F]'
            }`}
          >
            {drink.unlimited ? '∞' : `×${qty}`}
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <span className="block truncate text-xs font-medium text-[#EFE5D5] sm:text-sm">
            {drink.name}
          </span>
          {subLabel && (
            <span
              className={`mt-0.5 block truncate text-[11px] ${
                outOfStock
                  ? 'text-[#7C6F60]'
                  : pref === 'Улюблене'
                    ? 'text-[#D99B43]'
                    : pref === 'Не до смаку'
                      ? 'text-[#A65E5E]'
                      : 'text-[#A99B88]'
              }`}
            >
              {subLabel}
            </span>
          )}
        </div>
      </button>
    );
  };

  return (
    <div className="space-y-4">
      {/* Warm Literary Thought Box */}
      <div className="rounded-2xl border border-[#ECDEC8]/10 bg-[#221C18] px-4 py-3.5">
        <p className="text-sm leading-relaxed text-[#EFE5D5]">{raven.lastThought}</p>
        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#A99B88] tabular-nums">
          <span>{stageDef.label}</span>
          {raven.stage !== 'egg' && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[#DFD2BC]">
                {PERSONALITY_MAP[raven.personality]?.name ?? raven.genetics.temperament}
              </span>
              <span aria-hidden="true">·</span>
              <span>{QUIRK_MAP[raven.quirk]?.name}</span>
            </>
          )}
          {raven.stage !== 'adult' && (
            <>
              <span aria-hidden="true">·</span>
              <span>До наступної стадії: ~{hoursLeftInStage} год ({stageProgressPct}%)</span>
            </>
          )}
        </div>
      </div>

      {/* No-Guilt Foraging Trip Gentle Notice */}
      {state.foragingTrip.active && (
        <div className="rounded-2xl border border-[#D99B43]/35 bg-[#2B241F] p-4">
          <p className="text-sm font-semibold text-[#EFE5D5]">
            Самостійна прогулянка по горищах
          </p>
          <p className="mt-1 text-sm leading-relaxed text-[#DFD2BC]">
            {state.foragingTrip.returnedNote}
          </p>
        </div>
      )}

      {/* Expedition Away Notice */}
      {isAway && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#ECDEC8]/12 bg-[#221C18] p-4">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#EFE5D5]">
              {raven.name} зараз у вилазці
            </p>
            <p className="mt-0.5 text-xs text-[#A99B88]">
              Коли птах повернеться, на вас чекатиме нова дрібничка та запаси у комору.
            </p>
          </div>
          <button
            type="button"
            onClick={onGoToExpeditions}
            className="min-h-[44px] shrink-0 rounded-xl bg-[#D99B43] px-4 py-2 text-xs font-semibold text-[#17120E] whitespace-nowrap"
          >
            Перевірити
          </button>
        </div>
      )}

      {/* Adult Wild Mate Visiting Section (with 4h cooldown & delicacy treat picker) */}
      {raven.stage === 'adult' && !isAway && (
        <div className="rounded-2xl border border-[#ECDEC8]/12 bg-[#221C18] p-4">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="font-serif-editorial text-xl font-semibold text-[#EFE5D5]">
                Гість на підвіконні: {mateVariation.name}
              </h3>
              <p className="mt-0.5 text-xs text-[#A99B88]">
                {FEATHER_SHEEN_META[mateVariation.featherSheen].name} · Очі:{' '}
                {EYE_COLOR_META[mateVariation.eyeColor].name}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#DFD2BC]">
                {raven.mateAffection >= 100
                  ? 'Серця птахів поєдналися — їхні риси успадкує наступне покоління.'
                  : mateVariation.description}
              </p>
            </div>
            <span className="shrink-0 text-sm font-semibold text-[#D99B43] tabular-nums">
              {raven.mateAffection}%
            </span>
          </div>

          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#14110F]">
            <div
              className="h-full rounded-full bg-[#D99B43] transition-all duration-300"
              style={{ width: `${raven.mateAffection}%` }}
            />
          </div>

          {raven.mateAffection < 100 && mateCooldownMs === 0 && (
            <div className="mt-3 space-y-1.5">
              <p className="text-[11px] text-[#A99B88]">
                Оберіть частування для гостя (делікатеси з вилазок дають у 2–3× більше довіри):
              </p>
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {mateFoodOptions.map((food) => {
                  const qty = getFoodQty(state, food.id);
                  const active = selectedMateFood === food.id;
                  const isDelicacy = food.mateAffectionGain >= 24;
                  return (
                    <button
                      key={food.id}
                      type="button"
                      onClick={() => setSelectedMateFood(food.id)}
                      className={`flex shrink-0 items-center gap-1.5 rounded-lg border px-2 py-1.5 text-xs transition-colors ${
                        active
                          ? 'border-[#D99B43] bg-[#2B241F] text-[#EFE5D5]'
                          : 'border-[#ECDEC8]/10 bg-[#1B1613] text-[#A99B88] hover:text-[#EFE5D5]'
                      }`}
                    >
                      <FoodSprite foodId={food.id} size={18} />
                      <span className="whitespace-nowrap">{food.name}</span>
                      <span className="text-[10px] text-[#A99B88] tabular-nums">
                        {food.unlimited ? '∞' : `×${qty}`}
                      </span>
                      {isDelicacy && (
                        <span className="text-[10px] font-semibold text-[#D99B43]">
                          ★
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="mt-3 flex flex-wrap gap-2">
            {raven.mateAffection < 100 ? (
              <>
                {mateCooldownMs > 0 ? (
                  <div className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-[#ECDEC8]/10 bg-[#1A1512] px-3.5 py-2 text-xs text-[#A99B88] tabular-nums">
                    <Clock className="h-3.5 w-3.5 shrink-0 text-[#D99B43]" />
                    <span>Наступне частування через {formatCooldown(mateCooldownMs)}</span>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => onGreetMate(selectedMateFood)}
                    className="min-h-[44px] flex-1 rounded-xl border border-[#D99B43]/40 bg-[#2B241F] px-3.5 py-2 text-sm font-medium text-[#EFE5D5] transition-colors hover:bg-[#352C26]"
                  >
                    Пригостити пару
                  </button>
                )}
                <button
                  type="button"
                  onClick={onCycleMate}
                  className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#ECDEC8]/12 bg-[#1B1613] px-3.5 py-2 text-xs font-medium text-[#A99B88] transition-colors hover:bg-[#26201C] hover:text-[#EFE5D5]"
                  title="Запросити іншу дику пару на підвіконня"
                >
                  <RefreshCw className="h-3.5 w-3.5 shrink-0" />
                  <span className="whitespace-nowrap">Інший гість</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onOpenMateCeremony}
                  className="min-h-[44px] flex-1 rounded-xl bg-[#D99B43] px-4 py-2 text-sm font-semibold text-[#17120E] transition-transform active:scale-[0.98]"
                >
                  Благословити політ і Покоління {raven.generation + 1}
                </button>
                {state.settings.testModeEnabled && (
                  <button
                    type="button"
                    onClick={onCycleMate}
                    className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#ECDEC8]/12 bg-[#1B1613] px-3 py-2 text-xs font-medium text-[#A99B88] hover:text-[#EFE5D5]"
                  >
                    <RefreshCw className="h-3.5 w-3.5 shrink-0" />
                    <span>Інший гість</span>
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* === EGG STAGE CARE === */}
      {raven.stage === 'egg' ? (
        <div className="rounded-2xl border border-[#ECDEC8]/10 bg-[#221C18] p-4 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="flex items-baseline justify-between text-xs">
                <span className="text-[#A99B88]">Тепло гнізда</span>
                <span className="font-semibold text-[#EFE5D5] tabular-nums">
                  {Math.round(raven.eggCare.warmth)}%
                </span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#14110F]">
                <div
                  className="h-full rounded-full bg-[#D99B43] transition-all duration-300"
                  style={{ width: `${raven.eggCare.warmth}%` }}
                />
              </div>
            </div>
            <div>
              <div className="flex items-baseline justify-between text-xs">
                <span className="text-[#A99B88]">Чистота шкаралупи</span>
                <span className="font-semibold text-[#EFE5D5] tabular-nums">
                  {Math.round(raven.eggCare.clean)}%
                </span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#14110F]">
                <div
                  className="h-full rounded-full bg-[#6E8F6A] transition-all duration-300"
                  style={{ width: `${raven.eggCare.clean}%` }}
                />
              </div>
            </div>
          </div>

          <p className="text-xs text-[#A99B88]">
            Можна лагідно погладити яйце пальцем прямо на екрані або скористатися кнопками нижче.
            Проспівано колискових: <span className="text-[#EFE5D5] tabular-nums">{raven.eggCare.lullabies}</span>.
          </p>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <button
              type="button"
              onClick={onWarmEgg}
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#D99B43] px-4 py-2.5 text-sm font-semibold text-[#17120E] transition-transform active:scale-[0.98]"
            >
              <Flame className="h-4 w-4 shrink-0" />
              <span className="whitespace-nowrap">Зігріти</span>
            </button>
            <button
              type="button"
              onClick={onCleanEgg}
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[#ECDEC8]/12 bg-[#2B241F] px-4 py-2.5 text-sm font-medium text-[#EFE5D5] transition-colors hover:bg-[#342C26]"
            >
              <Sparkles className="h-4 w-4 shrink-0 text-[#6E8F6A]" />
              <span className="whitespace-nowrap">Протерти</span>
            </button>
            <button
              type="button"
              onClick={onLullabyEgg}
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[#ECDEC8]/12 bg-[#2B241F] px-4 py-2.5 text-sm font-medium text-[#EFE5D5] transition-colors hover:bg-[#342C26]"
            >
              <Music className="h-4 w-4 shrink-0 text-[#D99B43]" />
              <span className="whitespace-nowrap">Колискова</span>
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* === 5 CALM STAT BARS === */}
          <div className="rounded-2xl border border-[#ECDEC8]/10 bg-[#221C18] p-4">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {statList.map((st) => (
                <div key={st.key} className="space-y-1">
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="font-medium text-[#EFE5D5]">{st.label}</span>
                    <span className="text-[#A99B88] tabular-nums">
                      {st.value}% · {getStatWord(st.value)}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#14110F]">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${st.value}%`, backgroundColor: st.color }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* === CONTEXTUAL CARE DRAWERS (LOWER THUMB ZONE) === */}
          <div className="rounded-2xl border border-[#ECDEC8]/10 bg-[#221C18] p-4">
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-[#161210] p-1">
              <button
                type="button"
                onClick={() => setDrawer('food')}
                className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
                  drawer === 'food'
                    ? 'bg-[#2B241F] text-[#EFE5D5]'
                    : 'text-[#A99B88] hover:text-[#EFE5D5]'
                }`}
              >
                <Utensils className="h-3.5 w-3.5 shrink-0" />
                <span>Комора</span>
              </button>
              <button
                type="button"
                onClick={() => setDrawer('hygiene')}
                className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
                  drawer === 'hygiene'
                    ? 'bg-[#2B241F] text-[#EFE5D5]'
                    : 'text-[#A99B88] hover:text-[#EFE5D5]'
                }`}
              >
                <Bath className="h-3.5 w-3.5 shrink-0" />
                <span>Догляд</span>
              </button>
              <button
                type="button"
                onClick={() => setDrawer('play')}
                className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
                  drawer === 'play'
                    ? 'bg-[#2B241F] text-[#EFE5D5]'
                    : 'text-[#A99B88] hover:text-[#EFE5D5]'
                }`}
              >
                <Gamepad2 className="h-3.5 w-3.5 shrink-0" />
                <span>Ігри</span>
              </button>
            </div>

            {/* FOOD & DRINKS PANTRY */}
            {drawer === 'food' && (
              <div className="mt-4 space-y-5">
                {/* Calm Window Forage & Weather Gathering Actions */}
                {showGatherStrip && (
                  <div className="flex flex-wrap gap-2">
                    {canForageNearWindow && (
                      <button
                        type="button"
                        disabled={windowForageCooldownMs > 0}
                        onClick={onForageWindow}
                        className="flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl border border-[#6E8F6A]/35 bg-[#1B1613] px-3 py-2 text-xs font-medium text-[#EFE5D5] transition-colors hover:bg-[#26201C] disabled:border-[#ECDEC8]/10 disabled:text-[#A99B88]"
                      >
                        <Search className="h-3.5 w-3.5 shrink-0 text-[#6E8F6A]" />
                        <span>
                          {windowForageCooldownMs > 0
                            ? `Біля вікна (${formatCooldown(windowForageCooldownMs)})`
                            : 'Пошукати біля вікна'}
                        </span>
                      </button>
                    )}

                    {isRaining && (
                      <button
                        type="button"
                        disabled={rainCollectCooldownMs > 0}
                        onClick={() => onCollectWeather('rain')}
                        className="flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl border border-[#6A859C]/40 bg-[#1B1613] px-3 py-2 text-xs font-medium text-[#EFE5D5] transition-colors hover:bg-[#26201C] disabled:border-[#ECDEC8]/10 disabled:text-[#A99B88]"
                      >
                        <CloudRain className="h-3.5 w-3.5 shrink-0 text-[#8CB8CF]" />
                        <span>
                          {rainCollectCooldownMs > 0
                            ? `Дощова вода (${formatCooldown(rainCollectCooldownMs)})`
                            : 'Зібрати дощову воду'}
                        </span>
                      </button>
                    )}

                    {currentSky === 'dawn' && (
                      <button
                        type="button"
                        disabled={dawnCollectCooldownMs > 0}
                        onClick={() => onCollectWeather('dawn')}
                        className="flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl border border-[#D99B43]/35 bg-[#1B1613] px-3 py-2 text-xs font-medium text-[#EFE5D5] transition-colors hover:bg-[#26201C] disabled:border-[#ECDEC8]/10 disabled:text-[#A99B88]"
                      >
                        <Sunrise className="h-3.5 w-3.5 shrink-0 text-[#E8B854]" />
                        <span>
                          {dawnCollectCooldownMs > 0
                            ? `Ранкова роса (${formatCooldown(dawnCollectCooldownMs)})`
                            : 'Зібрати ранкову росу'}
                        </span>
                      </button>
                    )}
                  </div>
                )}

                {/* Home Staples (Unlimited ∞) */}
                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <h4 className="text-xs font-medium text-[#A99B88]">
                      Домашні запаси (завжди під рукою)
                    </h4>
                    {isRavenFull && (
                      <span className="text-[11px] text-[#D99B43]">Крук уже ситий</span>
                    )}
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    {homeFoods.map(renderFoodCard)}
                  </div>
                </div>

                {/* Pantry Delicacies (Limited portions from expeditions, foraging & mini-games) */}
                <div className="border-t border-[#ECDEC8]/8 pt-3.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <h4 className="text-xs font-medium text-[#A99B88]">
                      Комора зі смаколиками
                    </h4>
                    <span className="text-[11px] text-[#7C6F60]">З вилазок та ігор</span>
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    {pantryFoods.map(renderFoodCard)}
                  </div>
                </div>

                {/* Drinks (Home ∞ + Weather & Herbal Pantry) */}
                <div className="border-t border-[#ECDEC8]/8 pt-3.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <h4 className="text-xs font-medium text-[#A99B88]">
                      Напої та теплі настої
                    </h4>
                    {isRavenHydrated && (
                      <span className="text-[11px] text-[#8CB8CF]">Спрага втамована</span>
                    )}
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    {homeDrinks.map(renderDrinkCard)}
                    {pantryDrinks.map(renderDrinkCard)}
                  </div>
                </div>
              </div>
            )}

            {/* HYGIENE & TOUCH */}
            {drawer === 'hygiene' && (
              <div className="mt-4 space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={isAway}
                    onClick={() => onHygiene('bath')}
                    className="flex min-h-[58px] items-center gap-3 rounded-xl border border-[#ECDEC8]/10 bg-[#1B1613] px-3.5 py-2.5 text-left transition-colors hover:border-[#6A859C]/45 hover:bg-[#26201C] disabled:opacity-45"
                  >
                    <Bath className="h-5 w-5 shrink-0 text-[#6A859C]" />
                    <div>
                      <div className="text-sm font-medium text-[#EFE5D5]">Купіль у воді</div>
                      <div className="text-xs text-[#A99B88]">Веселі бризки</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    disabled={isAway}
                    onClick={() => onHygiene('brush')}
                    className="flex min-h-[58px] items-center gap-3 rounded-xl border border-[#ECDEC8]/10 bg-[#1B1613] px-3.5 py-2.5 text-left transition-colors hover:border-[#6E8F6A]/45 hover:bg-[#26201C] disabled:opacity-45"
                  >
                    <Brush className="h-5 w-5 shrink-0 text-[#6E8F6A]" />
                    <div>
                      <div className="text-sm font-medium text-[#EFE5D5]">Розчесати пір’я</div>
                      <div className="text-xs text-[#A99B88]">М’який блиск</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    disabled={isAway}
                    onClick={() => onHygiene('clean_nest')}
                    className="flex min-h-[58px] items-center gap-3 rounded-xl border border-[#ECDEC8]/10 bg-[#1B1613] px-3.5 py-2.5 text-left transition-colors hover:border-[#D99B43]/40 hover:bg-[#26201C] disabled:opacity-45"
                  >
                    <Feather className="h-5 w-5 shrink-0 text-[#D99B43]" />
                    <div>
                      <div className="text-sm font-medium text-[#EFE5D5]">Прибрати гніздо</div>
                      <div className="text-xs text-[#A99B88]">
                        {raven.messCount > 0
                          ? `Є смітинки (${raven.messCount})`
                          : 'Чисто й охайно'}
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    disabled={isAway}
                    onClick={onPet}
                    className="flex min-h-[58px] items-center gap-3 rounded-xl border border-[#ECDEC8]/10 bg-[#1B1613] px-3.5 py-2.5 text-left transition-colors hover:border-[#A65E5E]/50 hover:bg-[#26201C] disabled:opacity-45"
                  >
                    <Heart className="h-5 w-5 shrink-0 text-[#C47070]" />
                    <div>
                      <div className="text-sm font-medium text-[#EFE5D5]">Почухати шийку</div>
                      <div className="text-xs text-[#A99B88]">Улюблене місце</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    disabled={isAway}
                    onClick={onToggleSleep}
                    className="col-span-2 flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[#ECDEC8]/10 bg-[#1B1613] px-4 py-2.5 text-sm font-medium text-[#EFE5D5] transition-colors hover:bg-[#26201C] disabled:opacity-45"
                  >
                    {raven.isSleeping ? (
                      <>
                        <Sun className="h-4 w-4 text-[#D99B43]" />
                        <span>Лагідно розбудити</span>
                      </>
                    ) : (
                      <>
                        <Moon className="h-4 w-4 text-[#8C76A3]" />
                        <span>Укласти подрімати</span>
                      </>
                    )}
                  </button>
                </div>

                <p className="text-xs leading-relaxed text-[#A99B88]">
                  Порада: проведіть пальцем прямо по круку — він по-різному реагує на дотики до
                  шийки, маківки, крила, животика, дзьобика й лапок.
                </p>
              </div>
            )}

            {/* CALM MINI-GAMES (4 COZY GAMES WITH REAL IMPACT) */}
            {drawer === 'play' && (
              <div className="mt-4 space-y-2.5">
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {(
                    [
                      {
                        id: 'shells' as MiniGameId,
                        title: 'Гра в наперстки',
                        desc: 'Знайдіть смарагдового жучка під шкаралупками для +1 хрусткого жука в комору.',
                      },
                      {
                        id: 'foil_ball' as MiniGameId,
                        title: 'Кулька з фольги',
                        desc: 'Розгорніть 3 шари фольги свайпом чи тапами — усередині смаколик, −15% часу вилазки або хрустке слово.',
                      },
                      {
                        id: 'rhythm_tap' as MiniGameId,
                        title: 'Перестук',
                        desc: 'Повторіть ритм дзьоба по підвіконню (2 раунди) для Настрою, шансу на слово та +5% довіри пари.',
                      },
                      {
                        id: 'magpie_eye' as MiniGameId,
                        title: 'Сорочине око',
                        desc: 'Зберіть 5+ блискіток на темному столі за 18 с, щоб отримати баф «Гостре око» на вилазку.',
                      },
                    ] as const
                  ).map((g) => {
                    const cdMs = getMiniGameRewardCooldownRemainingMs(state, g.id, now);
                    return (
                      <button
                        key={g.id}
                        type="button"
                        disabled={isAway}
                        onClick={() => onOpenMiniGame(g.id)}
                        className="flex min-h-[82px] flex-col items-start justify-between rounded-xl border border-[#ECDEC8]/12 bg-[#1B1613] px-3.5 py-3 text-left transition-colors hover:border-[#D99B43]/45 hover:bg-[#26201C] disabled:opacity-45"
                      >
                        <div>
                          <span className="text-sm font-semibold text-[#EFE5D5]">{g.title}</span>
                          <span className="mt-1 block text-xs leading-relaxed text-[#A99B88]">
                            {g.desc}
                          </span>
                        </div>
                        <span
                          className={`mt-2 text-[11px] tabular-nums ${
                            cdMs === 0 ? 'text-[#D99B43]' : 'text-[#7C6F60]'
                          }`}
                        >
                          {cdMs === 0
                            ? 'Бонус готовий'
                            : `Бонус через ${formatCooldown(cdMs)} · Для настрою`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* === PERSONALITY, TOUCH DISCOVERY & MIMICRY GLOSSARY === */}
          <div className="rounded-2xl border border-[#ECDEC8]/10 bg-[#221C18] p-4 space-y-3.5">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="font-serif-editorial text-xl font-semibold text-[#EFE5D5]">
                Особистість і Словничок
              </h3>
              <span className="flex items-center gap-1 text-xs text-[#A99B88]">
                <Volume2 className="h-3.5 w-3.5 text-[#D99B43]" />
                <span>{getVoiceTimbreLabel(raven.voicePitch ?? 1)}</span>
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="rounded-xl bg-[#1B1613] px-3.5 py-2.5">
                <div className="text-[11px] text-[#A99B88]">Характер</div>
                <div className="text-sm font-semibold text-[#EFE5D5]">
                  {PERSONALITY_MAP[raven.personality]?.name}
                </div>
                <p className="mt-0.5 text-xs leading-relaxed text-[#A99B88]">
                  {PERSONALITY_MAP[raven.personality]?.shortEffect}
                </p>
              </div>

              <div className="rounded-xl bg-[#1B1613] px-3.5 py-2.5">
                <div className="text-[11px] text-[#A99B88]">Особлива риса</div>
                <div className="text-sm font-semibold text-[#EFE5D5]">
                  {QUIRK_MAP[raven.quirk]?.name}
                </div>
                <p className="mt-0.5 text-xs leading-relaxed text-[#A99B88]">
                  {QUIRK_MAP[raven.quirk]?.description}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-xl bg-[#1B1613] px-3 py-2">
                <span className="block text-[11px] text-[#A99B88]">Улюблений дотик</span>
                <span className="mt-0.5 block font-medium text-[#EFE5D5]">
                  {raven.discoveredFavoriteZone
                    ? TOUCH_ZONE_LABELS[raven.favoriteTouchZone]
                    : '??? (погладьте крука)'}
                </span>
              </div>
              <div className="rounded-xl bg-[#1B1613] px-3 py-2">
                <span className="block text-[11px] text-[#A99B88]">Чутливе місце</span>
                <span className="mt-0.5 block font-medium text-[#EFE5D5]">
                  {raven.discoveredSensitiveZone
                    ? TOUCH_ZONE_LABELS[raven.sensitiveTouchZone]
                    : '??? (дослідіть дотиком)'}
                </span>
              </div>
            </div>

            {/* Autonomous Mimicry Vocabulary */}
            <div className="border-t border-[#ECDEC8]/8 pt-3">
              <div className="flex items-baseline justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-medium text-[#EFE5D5]">
                  <MessageCircle className="h-3.5 w-3.5 text-[#D99B43]" />
                  <span>Словничок крука</span>
                </div>
                <span className="text-xs text-[#A99B88] tabular-nums">
                  {(raven.vocabulary ?? []).length} / {raven.vocabCap ?? 8}
                </span>
              </div>

              {(raven.vocabulary ?? []).length === 0 ? (
                <p className="mt-2 text-xs leading-relaxed text-[#A99B88]">
                  Крук ще прислухається до світу. Годуйте його, гладьте, спостерігайте за дощем і
                  відправляйте у вилазки — незабаром він сам повторить перші підслухані слова.
                </p>
              ) : (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {(raven.vocabulary ?? []).map((entry) => (
                    <button
                      key={entry.word}
                      type="button"
                      disabled={isAway}
                      onClick={() => onSpeakWord(entry.word)}
                      title={`Джерело: ${MIMICRY_CATEGORY_LABELS[entry.source]}. Натисніть, щоб почути слово.`}
                      className="flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#ECDEC8]/12 bg-[#1B1613] px-2.5 py-1 text-xs text-[#EFE5D5] transition-colors hover:border-[#D99B43]/50 hover:bg-[#26201C] disabled:opacity-45"
                    >
                      <span>«{entry.word}»</span>
                      {entry.inherited && (
                        <span className="text-[10px] text-[#D99B43]">спадкове</span>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
