import React, { useRef, useState } from 'react';
import {
  Camera,
  Check,
  CloudRain,
  Copy,
  Download,
  Eye,
  EyeOff,
  Feather,
  FlaskConical,
  Mail,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { WHISPER_MOOD_MAP } from '../data/atticLetters';
import {
  EYE_COLOR_META,
  FEATHER_SHEEN_META,
  STAGE_MAP,
  toRoman,
} from '../data/gameCatalog';
import { PERSONALITY_MAP, QUIRK_MAP } from '../data/mimicryWords';
import { TRINKET_MAP } from '../data/trinkets';
import {
  MAX_MEMORY_ALBUM,
  computeRavenTitle,
  decodeBackupInput,
  encodeBackupCode,
} from '../engine/gameEngine';
import { GameSettings, GameState, RavenNote } from '../types/game';
import { downloadDataUrl } from './MemoryModals';
import { PWAInstallButton } from './PWAInstallButton';
import { TrinketSprite } from './TrinketSprite';

interface DynastyTabProps {
  state: GameState;
  onUpdateSettings: (partial: Partial<GameSettings>) => void;
  onRestoreBackup: (restored: GameState) => void;
  onDeletePhoto: (photoId: string) => void;
  onDeleteWhisper: (entryId: string) => void;
  onOpenNote: (note: RavenNote) => void;
  onSpawnNoteTest: () => void;
  onTimeSkip6h: () => void;
  onForceNextStage: () => void;
  onCycleFeatherSheen: () => void;
  onLearnRandomWord: () => void;
  onInstantExpedition: () => void;
  onSimulateAbsence50h: () => void;
  onRefillPantry: () => void;
  onResetMateTimer: () => void;
  onResetGame: () => void;
}

export const DynastyTab: React.FC<DynastyTabProps> = ({
  state,
  onUpdateSettings,
  onRestoreBackup,
  onDeletePhoto,
  onDeleteWhisper,
  onOpenNote,
  onSpawnNoteTest,
  onTimeSkip6h,
  onForceNextStage,
  onCycleFeatherSheen,
  onLearnRandomWord,
  onInstantExpedition,
  onSimulateAbsence50h,
  onRefillPantry,
  onResetMateTimer,
  onResetGame,
}) => {
  const [backupInput, setBackupInput] = useState('');
  const [backupStatus, setBackupStatus] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [showSecrets, setShowSecrets] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const raven = state.currentRaven;
  const currentTitle = computeRavenTitle(raven);
  const currentDays = Math.max(1, Math.ceil(raven.ageHours / 24));
  const activeRelic = state.activeRelicId ? TRINKET_MAP[state.activeRelicId] : null;

  const handleCopyCode = async () => {
    const code = encodeBackupCode(state);
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      setBackupStatus('Код збереження скопійовано у буфер обміну.');
      window.setTimeout(() => setCopiedCode(false), 2400);
    } catch {
      setBackupInput(code);
      setBackupStatus('Скопіюйте код вручну з поля нижче.');
    }
  };

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `horyshche-kruka-pokolinnya-${raven.generation}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setBackupStatus('Файл резервної копії (.json) завантажено.');
  };

  const handleImportCode = () => {
    if (!backupInput.trim()) {
      setBackupStatus('Вставте код збереження або JSON у поле вище.');
      return;
    }
    const decoded = decodeBackupInput(backupInput);
    if (!decoded) {
      setBackupStatus('Не вдалося прочитати резервну копію. Перевірте цілісність коду.');
      return;
    }
    onRestoreBackup(decoded);
    setBackupInput('');
    setBackupStatus('Прогрес успішно відновлено!');
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || '');
      const decoded = decodeBackupInput(content);
      if (!decoded) {
        setBackupStatus('Файл пошкоджений або не належить «Горищу Крука».');
        return;
      }
      onRestoreBackup(decoded);
      setBackupStatus('Резервну копію з файлу успішно відновлено!');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      {/* === FAMILY TREE CHRONICLE === */}
      <section className="rounded-2xl border border-[#ECDEC8]/10 bg-[#221C18] p-4 sm:p-5">
        <h2 className="font-serif-editorial text-2xl font-semibold text-[#EFE5D5]">
          Династія та Родовід
        </h2>
        <p className="mt-0.5 text-xs text-[#A99B88]">
          Літопис усіх круків, що зігрівали це підвіконня крізь покоління.
        </p>

        {/* Active Family Relic */}
        {activeRelic && (
          <div className="mt-4 flex items-center gap-3.5 rounded-xl border border-[#D99B43]/30 bg-[#1B1613] p-3.5">
            <TrinketSprite trinket={activeRelic} size={40} />
            <div className="min-w-0 flex-1">
              <div className="text-xs text-[#D99B43]">Активна сімейна реліквія</div>
              <div className="truncate text-sm font-semibold text-[#EFE5D5]">
                {activeRelic.name}
              </div>
              <div className="text-xs text-[#A99B88]">{activeRelic.relicBonus.label}</div>
            </div>
          </div>
        )}

        {/* Current Generation Card */}
        <div className="mt-4 rounded-xl border border-[#ECDEC8]/12 bg-[#1B1613] p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <p className="text-xs text-[#D99B43]">
                Покоління {toRoman(raven.generation)} · Нині на горищі
              </p>
              <h3 className="font-serif-editorial mt-0.5 text-2xl font-semibold text-[#EFE5D5]">
                {raven.name}
              </h3>
            </div>
            <span className="text-xs text-[#A99B88] tabular-nums">
              День {currentDays} · {STAGE_MAP[raven.stage].label}
            </span>
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#DFD2BC]">
            <span>Титул: {currentTitle}</span>
            <span aria-hidden="true" className="text-[#7C6F60]">
              ·
            </span>
            <span>Очі: {EYE_COLOR_META[raven.genetics.eyeColor].name}</span>
            <span aria-hidden="true" className="text-[#7C6F60]">
              ·
            </span>
            <span>{FEATHER_SHEEN_META[raven.genetics.featherSheen].name}</span>
          </div>

          {raven.stage !== 'egg' && (
            <div className="mt-1.5 space-y-1 text-xs text-[#A99B88]">
              <p>
                Характер:{' '}
                <span className="text-[#EFE5D5]">{PERSONALITY_MAP[raven.personality]?.name}</span>
                {' · '}Риса:{' '}
                <span className="text-[#EFE5D5]">{QUIRK_MAP[raven.quirk]?.name}</span>
              </p>
              {(raven.vocabulary ?? []).length > 0 && (
                <p>
                  Словничок:{' '}
                  <span className="text-[#DFD2BC]">
                    {(raven.vocabulary ?? []).map((v) => `«${v.word}»`).join(', ')}
                  </span>
                </p>
              )}
            </div>
          )}
        </div>

        {/* Past Generations Chronicle */}
        <div className="mt-4 space-y-2.5">
          {state.dynastyHistory.length === 0 ? (
            <p className="rounded-xl bg-[#1A1512] px-4 py-3.5 text-xs leading-relaxed text-[#A99B88]">
              Це перше покоління на вашому горищі. Коли дорослий крук знайде пару й
              полетить у велике небо, його ім’я, титул і пам’ятна знахідка назавжди
              лишаться в цьому родоводі.
            </p>
          ) : (
            state.dynastyHistory.map((entry) => {
              const sig = entry.signatureTrinketId
                ? TRINKET_MAP[entry.signatureTrinketId]
                : null;
              return (
                <div
                  key={entry.id}
                  className="flex items-center gap-3.5 rounded-xl border border-[#ECDEC8]/8 bg-[#1A1512] p-3.5"
                >
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#221C18]">
                    {sig ? (
                      <TrinketSprite trinket={sig} size={36} />
                    ) : (
                      <span className="font-serif-editorial text-lg font-semibold text-[#D99B43]">
                        {toRoman(entry.generation)}
                      </span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="font-serif-editorial text-xl font-semibold text-[#EFE5D5]">
                        {entry.name}
                      </span>
                      <span className="text-xs text-[#A99B88] tabular-nums">
                        Покоління {toRoman(entry.generation)} · {entry.daysLived} дн.
                      </span>
                    </div>
                    <p className="text-xs text-[#D99B43]">{entry.title}</p>
                    <p className="mt-0.5 text-[11px] text-[#A99B88]">
                      {EYE_COLOR_META[entry.genetics.eyeColor].name} ·{' '}
                      {FEATHER_SHEEN_META[entry.genetics.featherSheen].name}
                      {entry.personality && PERSONALITY_MAP[entry.personality]
                        ? ` · ${PERSONALITY_MAP[entry.personality].name}`
                        : ''}
                      {entry.quirk && QUIRK_MAP[entry.quirk]
                        ? ` (${QUIRK_MAP[entry.quirk].name})`
                        : ''}
                      {sig ? ` · Пам’ятна річ: ${sig.name}` : ''}
                    </p>
                    {entry.vocabulary && entry.vocabulary.length > 0 && (
                      <p className="mt-1 text-[11px] text-[#DFD2BC]">
                        Улюблені слова: {entry.vocabulary.map((w) => `«${w}»`).join(', ')}
                      </p>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* === MEMORY ALBUM («АЛЬБОМ СПОГАДІВ») === */}
      <section className="rounded-2xl border border-[#ECDEC8]/10 bg-[#221C18] p-4 sm:p-5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="font-serif-editorial flex items-center gap-2 text-2xl font-semibold text-[#EFE5D5]">
              <Camera className="h-5 w-5 text-[#D99B43]" />
              Альбом спогадів
            </h2>
            <p className="mt-0.5 text-xs text-[#A99B88]">
              Теплі знімки вашого горища крізь покоління · {(state.memoryAlbum ?? []).length} / {MAX_MEMORY_ALBUM}
            </p>
          </div>
        </div>

        {(state.memoryAlbum ?? []).length === 0 ? (
          <p className="mt-4 rounded-xl bg-[#1A1512] px-4 py-3.5 text-xs leading-relaxed text-[#A99B88]">
            Альбом поки порожній. Натисніть іконку фотоапарата біля сцени горища, щоб зберегти
            затишну мить із вашим круком на пам’ять.
          </p>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {(state.memoryAlbum ?? []).map((photo) => {
              const dateText = new Date(photo.createdAt).toLocaleDateString('uk-UA', {
                day: 'numeric',
                month: 'short',
              });
              return (
                <div
                  key={photo.id}
                  className="overflow-hidden rounded-xl border border-[#ECDEC8]/12 bg-[#1A1512] p-2.5"
                >
                  <img
                    src={photo.dataUrl}
                    alt={photo.caption}
                    className="pixelated aspect-[4/3] w-full rounded-lg border border-[#ECDEC8]/10 object-cover"
                  />
                  <div className="mt-2.5 px-0.5">
                    <p className="font-serif text-sm font-medium text-[#EFE5D5]">
                      {photo.caption}
                    </p>
                    <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-[#9E907F]">
                      <span>
                        {photo.ravenName} · Пок. {toRoman(photo.generation)} · {dateText}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            downloadDataUrl(
                              photo.dataUrl,
                              `horyshche-${photo.ravenName.toLowerCase()}-${photo.createdAt}.jpg`
                            )
                          }
                          className="rounded-lg p-1.5 text-[#DFD2BC] transition hover:bg-[#2B241F] hover:text-[#D99B43]"
                          title="Завантажити фото"
                          aria-label="Завантажити фото"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeletePhoto(photo.id)}
                          className="rounded-lg p-1.5 text-[#9E907F] transition hover:bg-[#2B241F] hover:text-[#D47272]"
                          title="Видалити знімок"
                          aria-label="Видалити знімок"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* === RAVEN NOTES ARCHIVE («ЗАПИСКИ ВІД КРУКА») === */}
      <section className="rounded-2xl border border-[#ECDEC8]/10 bg-[#221C18] p-4 sm:p-5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="font-serif-editorial flex items-center gap-2 text-2xl font-semibold text-[#EFE5D5]">
              <Mail className="h-5 w-5 text-[#D99B43]" />
              Записки від крука
            </h2>
            <p className="mt-0.5 text-xs text-[#A99B88]">
              Короткі листи з підвіконня, що зберігаються назавжди крізь покоління · {(state.ravenNotes ?? []).length}
            </p>
          </div>
        </div>

        {(state.ravenNotes ?? []).length === 0 ? (
          <p className="mt-4 rounded-xl bg-[#1A1512] px-4 py-3.5 text-xs leading-relaxed text-[#A99B88]">
            Коли ваш крук підросте до стадії «Злеток», час від часу на лівому краї підвіконня
            з’являтиметься складений аркуш паперу з маленькою пір’їнкою.
          </p>
        ) : (
          <div className="mt-4 space-y-2">
            {(state.ravenNotes ?? []).map((note) => {
              const dateText = new Date(note.createdAt).toLocaleDateString('uk-UA', {
                day: 'numeric',
                month: 'short',
              });
              return (
                <button
                  key={note.id}
                  type="button"
                  onClick={() => onOpenNote(note)}
                  className="w-full rounded-xl border border-[#ECDEC8]/10 bg-[#1A1512] p-3.5 text-left transition hover:border-[#D99B43]/35 hover:bg-[#26201C]"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#C9A063]">
                    <span>
                      {note.ravenName} · Покоління {toRoman(note.generation)}
                    </span>
                    <span className="text-[#8F8171]">{dateText}</span>
                  </div>
                  <p className="mt-1 line-clamp-2 font-serif text-sm text-[#EFE5D5]">
                    «{note.text}»
                  </p>
                  {note.psWord && (
                    <p className="mt-1 text-[11px] italic text-[#A99B88]">
                      P.S. {note.psWord}
                    </p>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* === PRIVATE WHISPER JOURNAL («СЕКРЕТИ ГОРИЩА») === */}
      <section className="rounded-2xl border border-[#ECDEC8]/10 bg-[#221C18] p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-serif-editorial flex items-center gap-2 text-2xl font-semibold text-[#EFE5D5]">
              <Feather className="h-5 w-5 text-[#D99B43]" />
              Секрети горища
            </h2>
            <p className="mt-0.5 text-xs text-[#A99B88]">
              Особистий мікро-щоденник ваших розмов із круком · {(state.whisperJournal ?? []).length} зап.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowSecrets((v) => !v)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#ECDEC8]/14 bg-[#1B1613] px-3 py-1.5 text-xs font-medium text-[#DFD2BC] transition hover:bg-[#2B241F]"
          >
            {showSecrets ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            {showSecrets ? 'Сховати' : 'Відкрити'}
          </button>
        </div>

        {showSecrets && (
          <div className="mt-4 space-y-2.5 border-t border-[#ECDEC8]/10 pt-4">
            {(state.whisperJournal ?? []).length === 0 ? (
              <p className="rounded-xl bg-[#1A1512] px-4 py-3 text-xs text-[#A99B88]">
                Тут тихо зберігатимуться ваші нотатки з кнопки «Пошептатися» біля горища.
              </p>
            ) : (
              (state.whisperJournal ?? []).map((entry) => {
                const moodMeta = WHISPER_MOOD_MAP[entry.mood];
                const dateText = new Date(entry.createdAt).toLocaleDateString('uk-UA', {
                  day: 'numeric',
                  month: 'short',
                  hour: '2-digit',
                  minute: '2-digit',
                });
                return (
                  <div
                    key={entry.id}
                    className="rounded-xl border border-[#ECDEC8]/8 bg-[#1A1512] p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-medium text-[#D99B43]">
                        {moodMeta?.label ?? entry.mood} · {dateText}
                      </span>
                      <button
                        type="button"
                        onClick={() => onDeleteWhisper(entry.id)}
                        className="rounded p-1 text-[#7C6F60] transition hover:text-[#D47272]"
                        aria-label="Видалити запис"
                        title="Видалити запис"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    {entry.text && (
                      <p className="mt-1.5 text-sm text-[#EFE5D5]">{entry.text}</p>
                    )}
                    <p className="mt-1.5 font-serif text-xs italic text-[#A99B88]">
                      {entry.ravenName}: «{entry.ravenReply}»
                    </p>
                  </div>
                );
              })
            )}
          </div>
        )}
      </section>

      {/* === SETTINGS, SOUND & PWA INSTALL === */}
      <section className="rounded-2xl border border-[#ECDEC8]/10 bg-[#221C18] p-4 sm:p-5 space-y-4">
        <h2 className="font-serif-editorial text-2xl font-semibold text-[#EFE5D5]">
          Налаштування
        </h2>

        {/* Sound Toggle */}
        <div className="flex items-center justify-between gap-3 rounded-xl bg-[#1B1613] px-4 py-3">
          <div className="flex items-center gap-3">
            {state.settings.soundEnabled ? (
              <Volume2 className="h-4 w-4 text-[#D99B43]" />
            ) : (
              <VolumeX className="h-4 w-4 text-[#7C6F60]" />
            )}
            <div>
              <div className="text-sm font-medium text-[#EFE5D5]">Голос крука та звуки</div>
              <div className="text-xs text-[#A99B88]">
                Крук «КРУ!», тріск горіха, шелест паперу, бризки й дзвіночки
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              onUpdateSettings({ soundEnabled: !state.settings.soundEnabled })
            }
            className={`min-h-[40px] rounded-xl px-3.5 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
              state.settings.soundEnabled
                ? 'bg-[#D99B43] text-[#17120E]'
                : 'bg-[#2B241F] text-[#A99B88]'
            }`}
          >
            {state.settings.soundEnabled ? 'Увімкнено' : 'Вимкнено'}
          </button>
        </div>

        {/* Ambient Rain & Attic Nature Soundscape Toggle */}
        <div className="space-y-2.5 rounded-xl bg-[#1B1613] px-4 py-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <CloudRain
                className={`h-4 w-4 ${
                  state.settings.ambientAudioEnabled ? 'text-[#8AB8CF]' : 'text-[#7C6F60]'
                }`}
              />
              <div>
                <div className="text-sm font-medium text-[#EFE5D5]">
                  Фоновий шум дощу та природи
                </div>
                <div className="text-xs text-[#A99B88]">
                  М’який дощ по даху, вітер горища та спокійні звуки пори доби
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({
                  ambientAudioEnabled: !state.settings.ambientAudioEnabled,
                })
              }
              className={`min-h-[40px] rounded-xl px-3.5 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
                state.settings.ambientAudioEnabled
                  ? 'bg-[#6F9AB0] text-[#121619]'
                  : 'bg-[#2B241F] text-[#A99B88]'
              }`}
            >
              {state.settings.ambientAudioEnabled ? 'Грає' : 'Вимкнено'}
            </button>
          </div>
          {state.settings.ambientAudioEnabled && (
            <div className="flex items-center gap-3 pt-1">
              <span className="text-xs text-[#A99B88]">Гучність фону</span>
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.05}
                value={state.settings.ambientVolume ?? 0.45}
                onChange={(e) =>
                  onUpdateSettings({ ambientVolume: parseFloat(e.target.value) })
                }
                className="h-1.5 flex-1 accent-[#D99B43]"
                aria-label="Гучність фонового шуму дощу та природи"
              />
            </div>
          )}
        </div>

        {/* PWA Install */}
        <div className="rounded-xl bg-[#1B1613] p-4 space-y-2.5">
          <div className="text-sm font-medium text-[#EFE5D5]">
            Встановлення на телефон
          </div>
          <PWAInstallButton />
        </div>
      </section>

      {/* === SAVE BACKUP / LOAD BACKUP === */}
      <section className="rounded-2xl border border-[#ECDEC8]/10 bg-[#221C18] p-4 sm:p-5 space-y-4">
        <div>
          <h2 className="font-serif-editorial text-2xl font-semibold text-[#EFE5D5]">
            Резервна копія
          </h2>
          <p className="mt-0.5 text-xs text-[#A99B88]">
            Збережіть код або JSON-файл, щоб ваш крук і колекція ніколи не загубилися при зміні телефону.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => {
              void handleCopyCode();
            }}
            className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#ECDEC8]/15 bg-[#1B1613] px-4 py-2.5 text-xs font-medium text-[#EFE5D5] transition-colors hover:bg-[#2B241F]"
          >
            {copiedCode ? (
              <Check className="h-4 w-4 text-[#6E8F6A]" />
            ) : (
              <Copy className="h-4 w-4 text-[#D99B43]" />
            )}
            <span>{copiedCode ? 'Код скопійовано' : 'Скопіювати код збереження'}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadJson}
            className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#ECDEC8]/15 bg-[#1B1613] px-4 py-2.5 text-xs font-medium text-[#EFE5D5] transition-colors hover:bg-[#2B241F]"
          >
            <Download className="h-4 w-4 text-[#D99B43]" />
            <span>Завантажити файл .json</span>
          </button>
        </div>

        <div className="space-y-2 border-t border-[#ECDEC8]/10 pt-3">
          <label
            htmlFor="backup-input"
            className="block text-xs font-medium text-[#A99B88]"
          >
            Відновити з коду або файлу
          </label>
          <textarea
            id="backup-input"
            rows={2}
            value={backupInput}
            onChange={(e) => setBackupInput(e.target.value)}
            placeholder="Вставте код KRUK1:... або вміст JSON"
            className="w-full rounded-xl border border-[#ECDEC8]/12 bg-[#14110F] px-3 py-2 text-xs text-[#EFE5D5] placeholder:text-[#7C6F60] focus:border-[#D99B43]/50 focus:outline-none"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleImportCode}
              className="min-h-[44px] flex-1 rounded-xl bg-[#2B241F] px-4 py-2 text-xs font-medium text-[#EFE5D5] transition-colors hover:bg-[#362E28]"
            >
              Завантажити з коду
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#ECDEC8]/15 bg-[#1B1613] px-4 py-2 text-xs font-medium text-[#EFE5D5] hover:bg-[#2B241F]"
            >
              <Upload className="h-3.5 w-3.5 text-[#D99B43]" />
              <span>Обрати .json</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json,.txt"
              onChange={handleFileUpload}
              className="hidden"
            />
          </div>
          {backupStatus && <p className="text-xs text-[#D99B43]">{backupStatus}</p>}
        </div>
      </section>

      {/* === DISCREET TEST MODE === */}
      <section className="rounded-2xl border border-[#ECDEC8]/10 bg-[#221C18] p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <FlaskConical className="h-4 w-4 text-[#A99B88]" />
            <div>
              <h3 className="text-sm font-semibold text-[#EFE5D5]">Тестовий режим</h3>
              <p className="text-xs text-[#A99B88]">
                Перемотка часу, зміна стадій, погода й миттєві вилазки
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              onUpdateSettings({
                testModeEnabled: !state.settings.testModeEnabled,
              })
            }
            className={`min-h-[40px] rounded-xl px-3.5 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
              state.settings.testModeEnabled
                ? 'bg-[#D99B43] text-[#17120E]'
                : 'bg-[#1B1613] text-[#A99B88]'
            }`}
          >
            {state.settings.testModeEnabled ? 'Активний' : 'Увімкнути'}
          </button>
        </div>

        {state.settings.testModeEnabled && (
          <div className="mt-4 space-y-4 border-t border-[#ECDEC8]/10 pt-4">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onTimeSkip6h}
                className="min-h-[44px] rounded-xl border border-[#D99B43]/35 bg-[#1B1613] px-3 py-2 text-xs font-medium text-[#EFE5D5] hover:bg-[#2B241F]"
              >
                Перемотати +6 год
              </button>
              <button
                type="button"
                onClick={onForceNextStage}
                className="min-h-[44px] rounded-xl border border-[#D99B43]/35 bg-[#1B1613] px-3 py-2 text-xs font-medium text-[#EFE5D5] hover:bg-[#2B241F]"
              >
                {raven.stage === 'adult' ? 'Пара: 100% довіри' : 'Наступна стадія'}
              </button>
              <button
                type="button"
                disabled={!state.expedition}
                onClick={onInstantExpedition}
                className="min-h-[44px] rounded-xl border border-[#ECDEC8]/15 bg-[#1B1613] px-3 py-2 text-xs font-medium text-[#EFE5D5] hover:bg-[#2B241F] disabled:opacity-40"
              >
                Миттєва вилазка
              </button>
              <button
                type="button"
                disabled={raven.stage === 'egg'}
                onClick={onSimulateAbsence50h}
                className="min-h-[44px] rounded-xl border border-[#ECDEC8]/15 bg-[#1B1613] px-3 py-2 text-xs font-medium text-[#EFE5D5] hover:bg-[#2B241F] disabled:opacity-40"
              >
                Відсутність 50 год
              </button>
              <button
                type="button"
                onClick={onRefillPantry}
                className="min-h-[44px] rounded-xl border border-[#D99B43]/35 bg-[#1B1613] px-3 py-2 text-xs font-medium text-[#EFE5D5] hover:bg-[#2B241F]"
              >
                Поповнити комору (+3 до всього)
              </button>
              <button
                type="button"
                onClick={onResetMateTimer}
                className="min-h-[44px] rounded-xl border border-[#ECDEC8]/15 bg-[#1B1613] px-3 py-2 text-xs font-medium text-[#EFE5D5] hover:bg-[#2B241F]"
              >
                Скинути таймер пари
              </button>
              <button
                type="button"
                onClick={onCycleFeatherSheen}
                className="min-h-[44px] rounded-xl border border-[#D99B43]/35 bg-[#1B1613] px-3 py-2 text-xs font-medium text-[#EFE5D5] hover:bg-[#2B241F]"
              >
                Окрас ({FEATHER_SHEEN_META[raven.genetics.featherSheen].name})
              </button>
              <button
                type="button"
                disabled={raven.stage === 'egg'}
                onClick={onLearnRandomWord}
                className="min-h-[44px] rounded-xl border border-[#D99B43]/35 bg-[#1B1613] px-3 py-2 text-xs font-medium text-[#EFE5D5] hover:bg-[#2B241F] disabled:opacity-40"
              >
                Вивчити випадкове слово
              </button>
              <button
                type="button"
                onClick={onSpawnNoteTest}
                className="col-span-2 min-h-[44px] rounded-xl border border-[#D99B43]/40 bg-[#1B1613] px-3 py-2 text-xs font-medium text-[#EFE5D5] hover:bg-[#2B241F]"
              >
                Залишити записку на підвіконні
              </button>
            </div>

            {/* Sky & Rain preview controls */}
            <div className="space-y-2">
              <div className="text-xs text-[#A99B88]">Пора доби за вікном</div>
              <div className="grid grid-cols-5 gap-1 rounded-xl bg-[#161210] p-1">
                {(
                  [
                    ['auto', 'Авто'],
                    ['dawn', 'Ранок'],
                    ['day', 'День'],
                    ['sunset', 'Захід'],
                    ['night', 'Ніч'],
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => onUpdateSettings({ skyOverride: val })}
                    className={`min-h-[36px] rounded-lg px-1 text-[11px] font-medium transition-colors ${
                      state.settings.skyOverride === val
                        ? 'bg-[#2B241F] text-[#EFE5D5]'
                        : 'text-[#A99B88]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs text-[#A99B88]">Дощ за вікном</div>
              <div className="grid grid-cols-3 gap-1 rounded-xl bg-[#161210] p-1">
                {(
                  [
                    ['auto', 'Авто'],
                    ['rain', 'Тихий дощ'],
                    ['clear', 'Без дощу'],
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => onUpdateSettings({ rainOverride: val })}
                    className={`min-h-[36px] rounded-lg px-2 text-xs font-medium transition-colors ${
                      state.settings.rainOverride === val
                        ? 'bg-[#2B241F] text-[#EFE5D5]'
                        : 'text-[#A99B88]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Safe 2-step reset */}
            <div className="border-t border-[#ECDEC8]/10 pt-3">
              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="text-xs text-[#A65E5E] underline-offset-4 hover:underline"
                >
                  Почати нове горище з нуля
                </button>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs text-[#DFD2BC]">
                    Точно стерти поточне збереження?
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmReset(false);
                      onResetGame();
                    }}
                    className="min-h-[36px] rounded-lg bg-[#A65E5E] px-3 py-1.5 text-xs font-semibold text-[#EFE5D5]"
                  >
                    Так, скинути
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="min-h-[36px] rounded-lg bg-[#1B1613] px-3 py-1.5 text-xs text-[#A99B88]"
                  >
                    Скасувати
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
