import React, { useState } from 'react';
import { Camera, Download, Feather, Heart, Sparkles, X } from 'lucide-react';
import { WHISPER_MOODS } from '../data/atticLetters';
import { FEATHER_SHEEN_META } from '../data/gameCatalog';
import { MAX_MEMORY_ALBUM } from '../engine/gameEngine';
import { LearnedWord, RavenNote, WhisperMoodId } from '../types/game';

function toRoman(num: number): string {
  const map: [number, string][] = [
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ];
  let n = Math.max(1, num);
  let out = '';
  for (const [val, sym] of map) {
    while (n >= val) {
      out += sym;
      n -= val;
    }
  }
  return out;
}

export function downloadDataUrl(dataUrl: string, filename: string) {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

// ==================== 1. SNAPSHOT MODAL ====================

interface SnapshotModalProps {
  dataUrl: string;
  defaultCaption: string;
  albumCount: number;
  onSave: (caption: string) => void;
  onClose: () => void;
}

export const SnapshotModal: React.FC<SnapshotModalProps> = ({
  dataUrl,
  defaultCaption,
  albumCount,
  onSave,
  onClose,
}) => {
  const [caption, setCaption] = useState(defaultCaption);

  const handleDownload = () => {
    const safeName = (caption.trim() || 'horyshche-kruka')
      .toLowerCase()
      .replace(/[^a-z0-9а-яіїєґ_-]+/gi, '-')
      .slice(0, 40);
    downloadDataUrl(dataUrl, `${safeName || 'raven-memory'}.jpg`);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[#ECDEC8]/18 bg-[#1E1915] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#ECDEC8]/10 px-4 py-3">
          <div className="flex items-center gap-2 text-[#EFE5D5]">
            <Camera className="h-4 w-4 text-[#D99B43]" />
            <h3 className="font-serif text-base font-semibold">Знімок у Альбом спогадів</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#A99B88] transition hover:bg-[#2A231E] hover:text-[#EFE5D5]"
            aria-label="Закрити"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-4">
          <div className="overflow-hidden rounded-xl border border-[#ECDEC8]/15 bg-[#120F0D] p-1.5">
            <img
              src={dataUrl}
              alt="Знімок горища"
              className="pixelated aspect-[4/3] w-full rounded-lg object-cover"
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs text-[#A99B88]">
              <label htmlFor="memory-caption">Підпис до картки</label>
              <span>
                Альбом: {albumCount} / {MAX_MEMORY_ALBUM}
              </span>
            </div>
            <input
              id="memory-caption"
              type="text"
              maxLength={80}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder={defaultCaption}
              className="w-full rounded-xl border border-[#ECDEC8]/15 bg-[#14100E] px-3 py-2 text-sm text-[#EFE5D5] placeholder:text-[#786B5D] focus:border-[#D99B43]/60 focus:outline-none"
            />
            {albumCount >= MAX_MEMORY_ALBUM && (
              <p className="mt-1.5 text-[11px] text-[#C9A063]">
                В альбомі вже {MAX_MEMORY_ALBUM} знімків — збереження замінить найстарішу картку.
              </p>
            )}
          </div>

          <div className="flex items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => onSave(caption)}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#D99B43] px-4 py-2.5 text-sm font-medium text-[#18130E] transition hover:bg-[#E5AC58]"
            >
              <Camera className="h-4 w-4" />
              Зберегти в альбом
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-[#ECDEC8]/18 bg-[#28211C] px-3.5 py-2.5 text-sm text-[#EFE5D5] transition hover:bg-[#332A24]"
              title="Завантажити фото"
            >
              <Download className="h-4 w-4" />
              Фото
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// ==================== 2. WHISPER MICRO-JOURNAL MODAL ====================

interface WhisperModalProps {
  ravenName: string;
  bonusAvailableToday: boolean;
  onSubmit: (
    mood: WhisperMoodId,
    text: string
  ) => { reply: string; bonusGranted: boolean; learnedWord: LearnedWord | null };
  onClose: () => void;
}

export const WhisperModal: React.FC<WhisperModalProps> = ({
  ravenName,
  bonusAvailableToday,
  onSubmit,
  onClose,
}) => {
  const [selectedMood, setSelectedMood] = useState<WhisperMoodId>('calm');
  const [note, setNote] = useState('');
  const [result, setResult] = useState<{
    reply: string;
    bonusGranted: boolean;
    learnedWord: LearnedWord | null;
  } | null>(null);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    const res = onSubmit(selectedMood, note);
    setResult(res);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[#ECDEC8]/18 bg-[#1E1915] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#ECDEC8]/10 px-4 py-3">
          <div className="flex items-center gap-2 text-[#EFE5D5]">
            <Feather className="h-4 w-4 text-[#D99B43]" />
            <h3 className="font-serif text-base font-semibold">Пошептатися з круком</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#A99B88] transition hover:bg-[#2A231E] hover:text-[#EFE5D5]"
            aria-label="Закрити"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {!result ? (
          <form onSubmit={handleSend} className="space-y-4 p-4">
            <p className="text-xs leading-relaxed text-[#B8AA97]">
              {ravenName} уважно схиляє голову й слухає. Оберіть свій настрій та, якщо хочеться,
              залиште один тихий рядок для «Секретів горища».
            </p>

            <div>
              <div className="mb-2 text-xs font-medium text-[#DFD2BC]">Як ви почуваєтеся зараз?</div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {WHISPER_MOODS.map((m) => {
                  const active = selectedMood === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setSelectedMood(m.id)}
                      className={`rounded-xl border px-3 py-2 text-left transition ${
                        active
                          ? 'border-[#D99B43]/70 bg-[#D99B43]/16 text-[#F5EAD8]'
                          : 'border-[#ECDEC8]/12 bg-[#15110E] text-[#B8AA97] hover:border-[#ECDEC8]/25 hover:text-[#EFE5D5]'
                      }`}
                    >
                      <div className="text-xs font-medium">{m.label}</div>
                      <div className="mt-0.5 text-[10px] text-[#8F8171]">{m.hint}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs text-[#A99B88]">
                <label htmlFor="whisper-line">Один рядок про сьогодні (необов’язково)</label>
                <span>{note.length}/140</span>
              </div>
              <input
                id="whisper-line"
                type="text"
                maxLength={140}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Наприклад: сьогодні нарешті було тихо за вікном…"
                className="w-full rounded-xl border border-[#ECDEC8]/15 bg-[#14100E] px-3 py-2.5 text-sm text-[#EFE5D5] placeholder:text-[#736658] focus:border-[#D99B43]/60 focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              <span className="text-[11px] text-[#9E907F]">
                {bonusAvailableToday
                  ? 'Сьогодні: +10 Настрою й шанс почути нове слово'
                  : 'Збережеться тихо у «Секрети горища»'}
              </span>
              <button
                type="submit"
                className="shrink-0 rounded-xl bg-[#D99B43] px-4 py-2 text-sm font-medium text-[#18130E] transition hover:bg-[#E5AC58]"
              >
                Прошепотіти
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-4 p-5">
            <div className="rounded-xl border border-[#D99B43]/25 bg-[#171310] p-4">
              <div className="mb-1.5 flex items-center gap-1.5 text-xs text-[#D99B43]">
                <Heart className="h-3.5 w-3.5" />
                <span>{ravenName} тихо відповідає</span>
              </div>
              <p className="font-serif text-[15px] italic leading-relaxed text-[#EFE5D5]">
                «{result.reply}»
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              {result.bonusGranted && (
                <span className="rounded-lg border border-[#7FA87C]/30 bg-[#7FA87C]/12 px-2.5 py-1 text-[#B7D6B4]">
                  +10 Настрою
                </span>
              )}
              {result.learnedWord && (
                <span className="inline-flex items-center gap-1 rounded-lg border border-[#D99B43]/35 bg-[#D99B43]/15 px-2.5 py-1 text-[#F0C87D]">
                  <Sparkles className="h-3 w-3" />
                  Крук підхопив слово: «{result.learnedWord.word}»
                </span>
              )}
              <span className="text-[#9E907F]">Записано у «Секрети горища».</span>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-xl border border-[#ECDEC8]/15 bg-[#28211C] py-2.5 text-sm font-medium text-[#EFE5D5] transition hover:bg-[#332A24]"
            >
              Дякую, друже
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

// ==================== 3. AGED PARCHMENT RAVEN NOTE MODAL ====================

const RavenSignatureSvg: React.FC<{
  kind: 'footprint' | 'feather';
  baseColor: string;
  sheenColor: string;
  darkColor: string;
}> = ({ kind, baseColor, sheenColor, darkColor }) => {
  if (kind === 'footprint') {
    return (
      <svg
        width="34"
        height="34"
        viewBox="0 0 32 32"
        fill="none"
        aria-hidden="true"
        className="shrink-0 opacity-90"
      >
        {/* Three forward raven toes + rear hallux pressed like ink stamp */}
        <path
          d="M16 17 L9 7 M16 17 L16 5 M16 17 L23 8 M16 17 L16 26"
          stroke={darkColor}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M16 17 L9 7 M16 17 L16 5 M16 17 L23 8 M16 17 L16 26"
          stroke={baseColor}
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        <circle cx="9" cy="6.5" r="1.2" fill={sheenColor} />
        <circle cx="16" cy="4.5" r="1.2" fill={sheenColor} />
        <circle cx="23.2" cy="7.5" r="1.2" fill={sheenColor} />
        <circle cx="16" cy="17" r="2.2" fill={darkColor} />
      </svg>
    );
  }

  return (
    <svg
      width="42"
      height="26"
      viewBox="0 0 44 26"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      {/* Delicate hand-drawn raven feather tinted with the raven's sheen */}
      <path
        d="M5 20 C12 18 22 10 38 5 C34 12 24 19 12 20 Z"
        fill={baseColor}
        stroke={darkColor}
        strokeWidth="1.2"
      />
      <path
        d="M14 16 C21 12 29 8 36 6"
        stroke={sheenColor}
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M3 22 C13 18 25 12 37 6"
        stroke="#6E5A46"
        strokeWidth="1.1"
        strokeLinecap="round"
      />
    </svg>
  );
};

interface RavenNoteModalProps {
  note: RavenNote;
  isFresh?: boolean;
  onClose: () => void;
}

export const RavenNoteModal: React.FC<RavenNoteModalProps> = ({
  note,
  isFresh = false,
  onClose,
}) => {
  const featherMeta = FEATHER_SHEEN_META[note.featherSheen] ?? FEATHER_SHEEN_META['classic-black'];
  const formattedDate = new Date(note.createdAt).toLocaleDateString('uk-UA', {
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 p-4 backdrop-blur-xs">
      <div className="relative w-full max-w-md overflow-hidden rounded-2xl border border-[#C7B08A]/55 bg-[#EFE2C6] text-[#281E16] shadow-2xl">
        {/* Subtle aged paper edge shading */}
        <div
          className="pointer-events-none absolute inset-0 rounded-2xl"
          style={{
            boxShadow: 'inset 0 0 36px rgba(96, 68, 36, 0.28)',
          }}
        />
        {/* Folded corner illusion */}
        <div className="pointer-events-none absolute right-0 top-0 h-8 w-8 border-b border-l border-[#B89F78]/70 bg-[#DFCEA9]" />

        <div className="relative space-y-5 p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-[11px] font-medium uppercase tracking-wider text-[#7A6147]">
                Записка з підвіконня · Покоління {toRoman(note.generation)}
              </div>
              <div className="mt-0.5 text-xs text-[#8A7055]">{formattedDate}</div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1 text-[#6B543D] transition hover:bg-[#DFCEA9] hover:text-[#281E16]"
              aria-label="Закрити записку"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="border-y border-[#C7B08A]/60 py-5">
            <p className="font-serif text-[16px] leading-relaxed text-[#241A12]">
              {note.text}
            </p>
            {note.psWord && (
              <p className="mt-4 font-serif text-sm italic text-[#5C4530]">
                P.S. {note.psWord}
              </p>
            )}
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <RavenSignatureSvg
                kind={note.signatureKind}
                baseColor={featherMeta.base}
                sheenColor={featherMeta.sheen}
                darkColor={featherMeta.dark}
              />
              <div>
                <div className="font-serif text-base font-semibold text-[#2A1F16]">
                  — {note.ravenName}
                </div>
                <div className="text-[11px] text-[#7D644A]">
                  {note.signatureKind === 'footprint' ? 'Відбиток лапки' : `Пір’їнка (${featherMeta.name.toLowerCase()})`}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="rounded-xl bg-[#3A2B1F] px-4 py-2 text-xs font-medium text-[#F5EAD8] transition hover:bg-[#4D392A]"
            >
              Скласти у шухляду
            </button>
          </div>

          {isFresh && (
            <div className="text-center text-[11px] text-[#6E563D]">
              +8 Настрою · Збережено назавжди в «Записках від крука»
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
