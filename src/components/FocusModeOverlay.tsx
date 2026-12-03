import React, { useEffect, useState } from 'react';
import { CloudRain, Pause, Play, Sparkles, Volume2, VolumeX, X } from 'lucide-react';
import { GameState, PetZone } from '../types/game';
import { getMoonPhaseInfo } from '../utils/moonPhase';
import { playHeartPurr, updateAmbientSoundscape } from '../utils/sound';
import { AtticCanvas, resolveRain, resolveSkyPhase } from './AtticCanvas';

type FocusPresetMinutes = 15 | 25 | 45 | 0; // 0 = infinity

interface FocusModeOverlayProps {
  state: GameState;
  onExit: (elapsedSeconds: number) => void;
  onPetZone: (zone: PetZone, isEgg: boolean) => void;
}

function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const FocusModeOverlay: React.FC<FocusModeOverlayProps> = ({
  state,
  onExit,
  onPetZone,
}) => {
  const [presetMinutes, setPresetMinutes] = useState<FocusPresetMinutes>(25);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [paused, setPaused] = useState(false);
  const [finished, setFinished] = useState(false);

  // Ambient sound inside Focus Mode defaults to OFF unless user explicitly turns it on
  const [ambientOn, setAmbientOn] = useState(Boolean(state.settings.ambientAudioEnabled));
  const [ambientVol, setAmbientVol] = useState(state.settings.ambientVolume ?? 0.45);

  const sky = resolveSkyPhase(state.settings.skyOverride);
  const raining = resolveRain(state.settings.rainOverride);
  const moon = getMoonPhaseInfo();

  const targetSeconds = presetMinutes > 0 ? presetMinutes * 60 : null;
  const remainingSeconds =
    targetSeconds !== null ? Math.max(0, targetSeconds - elapsedSeconds) : null;
  const rewardReady = elapsedSeconds >= 600;

  useEffect(() => {
    if (paused || finished) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((prev) => {
        const next = prev + 1;
        if (targetSeconds !== null && next >= targetSeconds) {
          setFinished(true);
          if (state.settings.soundEnabled) {
            playHeartPurr();
          }
          return targetSeconds;
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [paused, finished, targetSeconds, state.settings.soundEnabled]);

  useEffect(() => {
    updateAmbientSoundscape({
      enabled: ambientOn && state.settings.soundEnabled,
      raining,
      sky,
      volume: ambientVol,
    });
  }, [ambientOn, ambientVol, raining, sky, state.settings.soundEnabled]);

  const selectPreset = (mins: FocusPresetMinutes) => {
    setPresetMinutes(mins);
    setFinished(false);
    setPaused(false);
    // Keep accumulated time if switching to infinity, or reset cleanly when picking a new countdown
    if (mins > 0 && elapsedSeconds >= mins * 60) {
      setElapsedSeconds(0);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-between bg-[#0C0908] px-4 py-5 text-[#EFE5D5] sm:px-6 sm:py-6">
      {/* Discreet top strip */}
      <div className="flex w-full max-w-2xl items-center justify-between">
        <div>
          <div className="font-serif text-base font-medium text-[#EFE5D5]">
            Побути разом · {state.currentRaven.name}
          </div>
          <div className="text-xs text-[#8F8171]">
            {raining ? 'Тихий дощ за вікном' : 'Спокійне горище'}
            {sky === 'night' || sky === 'sunset' || moon.isFullMoon ? ` · ${moon.label}` : ''}
          </div>
        </div>
        <button
          type="button"
          onClick={() => onExit(elapsedSeconds)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#ECDEC8]/15 bg-[#1B1613]/90 px-3.5 py-2 text-xs font-medium text-[#DFD2BC] transition hover:border-[#ECDEC8]/30 hover:text-[#EFE5D5]"
        >
          <X className="h-3.5 w-3.5" />
          Вийти
        </button>
      </div>

      {/* Centered live sanctuary canvas */}
      <div className="my-auto flex w-full max-w-2xl flex-col items-center py-4">
        <div className="w-full shadow-[0_24px_70px_rgba(0,0,0,0.75)]">
          <AtticCanvas
            state={state}
            animMode="idle"
            focusMode={true}
            onPetZone={onPetZone}
            onTapMess={() => {}}
            onTapMate={() => {}}
          />
        </div>

        {finished ? (
          <div className="mt-4 flex flex-col items-center gap-2 text-center">
            <p className="font-serif text-sm italic text-[#E8C57B]">
              «Як спокійно просто помовчати поруч…»
            </p>
            <button
              type="button"
              onClick={() => onExit(elapsedSeconds)}
              className="rounded-xl bg-[#D99B43] px-5 py-2 text-xs font-medium text-[#18130E] transition hover:bg-[#E5AC58]"
            >
              Повернутися на горище
            </button>
          </div>
        ) : (
          <p className="mt-3 text-center text-xs text-[#8D7F6F]">
            {rewardReady
              ? 'Тиша поруч зігріла крука — при виході він отримає +20 Настрою та +10 Енергії.'
              : 'Побудьте разом хоча б 10 хв, щоб подарувати круку спокійний відпочинок.'}
          </p>
        )}
      </div>

      {/* Discreet bottom focus controls */}
      <div className="w-full max-w-2xl rounded-2xl border border-[#ECDEC8]/12 bg-[#17120F]/92 px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Timer display & pause */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#ECDEC8]/15 bg-[#241D18] text-[#EFE5D5] transition hover:border-[#D99B43]/50"
              aria-label={paused ? 'Продовжити' : 'Пауза'}
            >
              {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
            </button>
            <div className="font-mono text-lg font-medium tracking-wider text-[#F2E6D3]">
              {remainingSeconds !== null ? formatClock(remainingSeconds) : formatClock(elapsedSeconds)}
            </div>
            {rewardReady && (
              <Sparkles className="h-3.5 w-3.5 text-[#D99B43]" aria-label="Нагорода готова" />
            )}
          </div>

          {/* Preset selector */}
          <div className="flex items-center gap-1 rounded-xl border border-[#ECDEC8]/10 bg-[#110D0B] p-1">
            {([15, 25, 45, 0] as FocusPresetMinutes[]).map((mins) => {
              const active = presetMinutes === mins;
              return (
                <button
                  key={mins}
                  type="button"
                  onClick={() => selectPreset(mins)}
                  className={`rounded-lg px-2.5 py-1 text-xs transition ${
                    active
                      ? 'bg-[#D99B43]/22 font-medium text-[#F0C87D]'
                      : 'text-[#9A8C7B] hover:text-[#DFD2BC]'
                  }`}
                >
                  {mins === 0 ? '∞' : `${mins} хв`}
                </button>
              );
            })}
          </div>

          {/* Ambient rain & attic wind toggle + volume */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAmbientOn((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs transition ${
                ambientOn
                  ? 'border-[#7AA6BD]/45 bg-[#7AA6BD]/16 text-[#CBE3F0]'
                  : 'border-[#ECDEC8]/12 bg-[#211A16] text-[#9A8C7B] hover:text-[#DFD2BC]'
              }`}
              title="Фоновий дощ і вітер горища"
            >
              <CloudRain className="h-3.5 w-3.5" />
              {ambientOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">Атмосфера</span>
            </button>

            {ambientOn && (
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.05}
                value={ambientVol}
                onChange={(e) => setAmbientVol(parseFloat(e.target.value))}
                className="h-1.5 w-16 accent-[#D99B43] sm:w-20"
                aria-label="Гучність фонового дощу"
              />
            )}

            {state.settings.testModeEnabled && (
              <button
                type="button"
                onClick={() => setElapsedSeconds((s) => s + 600)}
                className="rounded-lg border border-[#D99B43]/35 bg-[#D99B43]/14 px-2 py-1 text-[11px] text-[#F0C87D] transition hover:bg-[#D99B43]/25"
                title="Тестовий режим: додати 10 хвилин"
              >
                +10 хв
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
