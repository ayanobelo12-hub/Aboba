import React, { useEffect, useState } from 'react';
import { Compass, Eye, Feather, Lock, Moon, Sparkles } from 'lucide-react';
import { EXPEDITION_ZONES, STAGE_MAP } from '../data/gameCatalog';
import { RARITY_LABELS, RARITY_PLURAL_LABELS, TRINKETS } from '../data/trinkets';
import { GameState, LifeStage, TrinketDefinition, TrinketRarity } from '../types/game';
import { getMoonPhaseInfo } from '../utils/moonPhase';
import { TrinketSprite } from './TrinketSprite';

interface ExpeditionsTabProps {
  state: GameState;
  onStartExpedition: (zoneId: string) => void;
  onClaimExpedition: () => void;
  onInstantExpedition: () => void;
  onSelectTrinket: (trinket: TrinketDefinition) => void;
}

const STAGE_RANK: Record<LifeStage, number> = {
  egg: 0,
  hatchling: 1,
  fledgling: 2,
  young: 3,
  adult: 4,
};

function formatRemaining(ms: number): string {
  if (ms <= 0) return 'Повернувся!';
  const totalSec = Math.ceil(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h} год ${String(m).padStart(2, '0')} хв`;
  return `${m} хв ${String(s).padStart(2, '0')} с`;
}

export const ExpeditionsTab: React.FC<ExpeditionsTabProps> = ({
  state,
  onStartExpedition,
  onClaimExpedition,
  onInstantExpedition,
  onSelectTrinket,
}) => {
  const [filter, setFilter] = useState<'all' | TrinketRarity>('all');
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!state.expedition) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [state.expedition]);

  const raven = state.currentRaven;
  const canFly = STAGE_RANK[raven.stage] >= STAGE_RANK.fledgling;
  const exp = state.expedition;
  const activeZone = exp ? EXPEDITION_ZONES.find((z) => z.id === exp.zoneId) : null;
  const remainingMs = exp ? exp.endsAt - now : 0;
  const isReadyToClaim = Boolean(exp && remainingMs <= 0);

  const collectedCount = Object.keys(state.collectedTrinkets).length;
  const filteredTrinkets =
    filter === 'all' ? TRINKETS : TRINKETS.filter((t) => t.rarity === filter);

  // Sort collected items first within the shelf view for cozy browsing
  const sortedTrinkets = [...filteredTrinkets].sort((a, b) => {
    const aHas = Boolean(state.collectedTrinkets[a.id]);
    const bHas = Boolean(state.collectedTrinkets[b.id]);
    if (aHas === bHas) return 0;
    return aHas ? -1 : 1;
  });

  // Group into rows of 4 for wooden attic shelf planks
  const shelfRows: TrinketDefinition[][] = [];
  for (let i = 0; i < sortedTrinkets.length; i += 4) {
    shelfRows.push(sortedTrinkets.slice(i, i + 4));
  }

  return (
    <div className="space-y-6">
      {/* === SECTION 1: EXPEDITIONS === */}
      <section className="rounded-2xl border border-[#ECDEC8]/10 bg-[#221C18] p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-serif-editorial text-2xl font-semibold text-[#EFE5D5]">
              Вилазки за дрібничками
            </h2>
            <p className="mt-0.5 text-xs text-[#A99B88]">
              {canFly
                ? `Спокійний ритм: 1–2 вилазки на день · Сьогодні здійснено: ${state.expeditionsTodayCount}`
                : 'Відкривається зі стадії «Злеток», коли крильця зміцніють для польотів.'}
            </p>
          </div>
          <Compass className="mt-1 h-5 w-5 shrink-0 text-[#D99B43]" />
        </div>

        {/* Active One-Time Mini-Game Buffs & Real Full Moon Passive Bonus */}
        {(raven.activeBuffs?.sharpEyeBuff ||
          raven.activeBuffs?.expeditionSpeedBuff ||
          getMoonPhaseInfo().isFullMoon) && (
          <div className="mt-3 flex flex-wrap gap-2">
            {getMoonPhaseInfo().isFullMoon && (
              <div className="flex items-center gap-1.5 rounded-lg border border-[#E8C57B]/40 bg-[#2A231B] px-2.5 py-1.5 text-xs text-[#EFE5D5]">
                <Moon className="h-3.5 w-3.5 shrink-0 text-[#F2D99B]" />
                <span>
                  Повня:{' '}
                  <span className="text-[#F2D99B]">+10% до Містичних дрібничок</span>
                </span>
              </div>
            )}
            {raven.activeBuffs?.sharpEyeBuff && (
              <div className="flex items-center gap-1.5 rounded-lg border border-[#D99B43]/35 bg-[#2B241F] px-2.5 py-1.5 text-xs text-[#EFE5D5]">
                <Eye className="h-3.5 w-3.5 shrink-0 text-[#D99B43]" />
                <span>
                  Гостре око:{' '}
                  <span className="text-[#D99B43]">
                    {raven.quirk === 'true_magpie'
                      ? 'вищий шанс на Рідкісне/Містичне (посилено)'
                      : 'вищий шанс на Рідкісне/Містичне'}
                  </span>
                </span>
              </div>
            )}
            {raven.activeBuffs?.expeditionSpeedBuff && (
              <div className="flex items-center gap-1.5 rounded-lg border border-[#6E8F6A]/40 bg-[#1B221A] px-2.5 py-1.5 text-xs text-[#EFE5D5]">
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#9BD9B7]" />
                <span>
                  Блискучий азарт:{' '}
                  <span className="text-[#9BD9B7]">−15% часу наступної вилазки</span>
                </span>
              </div>
            )}
          </div>
        )}

        {!canFly ? (
          <div className="mt-4 rounded-xl border border-[#ECDEC8]/8 bg-[#1B1613] p-4 text-sm leading-relaxed text-[#A99B88]">
            Зараз {raven.name} ще на стадії «{STAGE_MAP[raven.stage].label}». Коли він
            підросте до стадії «Злеток», зможе літати над парком, дахами та берегом річки
            й приносити вам цікаві знахідки з історіями.
          </div>
        ) : exp ? (
          <div className="mt-4 rounded-xl border border-[#D99B43]/30 bg-[#1B1613] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-[#EFE5D5]">
                  {activeZone?.name ?? 'Далекий політ'}
                </p>
                <p className="mt-0.5 text-xs text-[#A99B88]">
                  {isReadyToClaim
                    ? `${raven.name} повернувся на підвіконня і тримає щось у дзьобі!`
                    : `${raven.name} неквапно оглядає околиці.`}
                </p>
              </div>
              <span className="text-sm font-semibold text-[#D99B43] tabular-nums">
                {formatRemaining(remainingMs)}
              </span>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              {isReadyToClaim ? (
                <button
                  type="button"
                  onClick={onClaimExpedition}
                  className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#D99B43] px-4 py-2.5 text-sm font-semibold text-[#17120E] transition-transform active:scale-[0.98]"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>Прийняти знахідку</span>
                </button>
              ) : (
                state.settings.testModeEnabled && (
                  <button
                    type="button"
                    onClick={onInstantExpedition}
                    className="min-h-[44px] rounded-xl border border-[#D99B43]/40 bg-[#2B241F] px-4 py-2 text-xs font-medium text-[#D99B43] hover:bg-[#352C26]"
                  >
                    Тест: повернути миттєво
                  </button>
                )
              )}
            </div>
          </div>
        ) : (
          <div className="mt-4 space-y-2.5">
            {state.foragingTrip.active && (
              <p className="rounded-xl bg-[#2B241F] px-3.5 py-2.5 text-xs text-[#DFD2BC]">
                Спочатку пригостіть крука у «Гнізді», щоб він відпочив після самостійної прогулянки.
              </p>
            )}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {EXPEDITION_ZONES.map((zone) => {
                const locked = STAGE_RANK[raven.stage] < STAGE_RANK[zone.minStage];
                const disabled = locked || state.foragingTrip.active;
                return (
                  <button
                    key={zone.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => onStartExpedition(zone.id)}
                    className="flex min-h-[84px] flex-col items-start justify-between rounded-xl border border-[#ECDEC8]/10 bg-[#1B1613] p-3.5 text-left transition-colors hover:border-[#D99B43]/40 hover:bg-[#26201C] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <div className="flex w-full items-start justify-between gap-2">
                      <span className="text-sm font-semibold text-[#EFE5D5]">
                        {zone.name}
                      </span>
                      {locked ? (
                        <Lock className="h-4 w-4 shrink-0 text-[#7C6F60]" />
                      ) : (
                        <Feather className="h-4 w-4 shrink-0 text-[#D99B43]" />
                      )}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#A99B88]">
                      {zone.subtitle}
                    </p>
                    <p className="mt-2 text-xs text-[#D99B43] tabular-nums">
                      {locked
                        ? `Потрібна стадія: ${STAGE_MAP[zone.minStage].label}`
                        : raven.activeBuffs?.expeditionSpeedBuff
                          ? `Тривалість: ~${Math.max(0.5, Number((zone.durationHours * 0.85).toFixed(1)))} год (−15%)`
                          : `Тривалість: ~${zone.durationHours} год`}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* === SECTION 2: WOODEN TROPHY SHELF === */}
      <section className="rounded-2xl border border-[#ECDEC8]/10 bg-[#221C18] p-4 sm:p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="font-serif-editorial text-2xl font-semibold text-[#EFE5D5]">
              Полиця знахідок
            </h2>
            <p className="mt-0.5 text-xs text-[#A99B88] tabular-nums">
              Зібрано {collectedCount} із {TRINKETS.length} · Торкніться знахідки, щоб прочитати історію
            </p>
          </div>
        </div>

        {/* Rarity Filter Tabs (functional buttons) */}
        <div className="mt-4 grid grid-cols-4 gap-1 rounded-xl bg-[#161210] p-1">
          {(
            [
              ['all', 'Усі'],
              ['common', RARITY_PLURAL_LABELS.common],
              ['rare', RARITY_PLURAL_LABELS.rare],
              ['mystical', RARITY_PLURAL_LABELS.mystical],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`min-h-[40px] rounded-lg px-2 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                filter === key
                  ? 'bg-[#2B241F] text-[#EFE5D5]'
                  : 'text-[#A99B88] hover:text-[#EFE5D5]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Wooden Shelf Planks */}
        <div className="mt-5 space-y-5">
          {shelfRows.map((row, rowIdx) => (
            <div key={rowIdx}>
              <div className="grid grid-cols-4 gap-2 px-1 pb-2.5">
                {row.map((trinket) => {
                  const found = Boolean(state.collectedTrinkets[trinket.id]);
                  const isRelic = state.activeRelicId === trinket.id;
                  return (
                    <button
                      key={trinket.id}
                      type="button"
                      disabled={!found}
                      onClick={() => found && onSelectTrinket(trinket)}
                      title={found ? trinket.name : 'Ще не знайдено'}
                      className={`group flex min-h-[82px] flex-col items-center justify-end rounded-xl p-2 text-center transition-colors ${
                        found
                          ? 'cursor-pointer hover:bg-[#2B241F]'
                          : 'cursor-default opacity-65'
                      }`}
                    >
                      <div
                        className={`relative flex h-12 w-12 items-center justify-center rounded-lg transition-transform duration-150 ${
                          found ? 'group-hover:-translate-y-0.5' : ''
                        } ${isRelic ? 'ring-1 ring-[#D99B43]/60' : ''}`}
                      >
                        <TrinketSprite trinket={trinket} size={42} silhouette={!found} />
                      </div>
                      <span className="mt-1.5 line-clamp-2 w-full text-[11px] leading-tight text-[#DFD2BC]">
                        {found ? trinket.name : RARITY_LABELS[trinket.rarity]}
                      </span>
                    </button>
                  );
                })}
              </div>
              {/* Aged wooden shelf plank visual */}
              <div className="h-2.5 w-full rounded-sm bg-gradient-to-b from-[#4A3628] via-[#3A291E] to-[#261B14] shadow-sm" />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
