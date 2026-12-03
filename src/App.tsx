import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Camera,
  Clock,
  CloudRain,
  Compass,
  Eye,
  Feather,
  Home,
  Mail,
  PenLine,
  Pencil,
  Sparkles,
  X,
} from 'lucide-react';
import { AtticCanvas, SkyPhase, resolveRain, resolveSkyPhase } from './components/AtticCanvas';
import { CozyTab } from './components/CozyTab';
import { DynastyTab } from './components/DynastyTab';
import { ExpeditionsTab } from './components/ExpeditionsTab';
import { FocusModeOverlay } from './components/FocusModeOverlay';
import { FoodPrepModal, PrepTarget } from './components/FoodPrepModal';
import { MateCeremonyModal } from './components/MateCeremonyModal';
import { RavenNoteModal, SnapshotModal, WhisperModal } from './components/MemoryModals';
import { MiniGamesModal } from './components/MiniGamesModal';
import { NestTab } from './components/NestTab';
import { OfflineIndicator } from './components/PWAInstallButton';
import { TrinketStoryModal } from './components/TrinketStoryModal';
import {
  DRINK_MAP,
  FEATHER_SHEEN_META,
  FOOD_MAP,
  STAGE_MAP,
  SUGGESTED_RAVEN_NAMES,
  toRoman,
} from './data/gameCatalog';
import { formatMimicSpeech, TOUCH_ZONE_LABELS } from './data/mimicryWords';
import {
  ProvisionDrop,
  canRavenDrink,
  canRavenEat,
  claimExpeditionReward,
  cleanEgg,
  collectWeatherDrink,
  completeFocusSession,
  completeGenerationTransition,
  createInitialGameState,
  cycleFeatherSheenTest,
  cycleMateVariation,
  deleteMemoryPhoto,
  deleteWhisperEntry,
  feedRaven,
  finishExpeditionNow,
  forageNearWindow,
  forceAdvanceStage,
  getDrinkQty,
  getFoodQty,
  getMateFeedCooldownRemainingMs,
  giveDrink,
  interactWithMate,
  learnRandomWordTest,
  loadGameState,
  performHygiene,
  petRavenZone,
  readPendingNote,
  refillPantryTest,
  resetMateTimerTest,
  rewardMiniGame,
  saveGameState,
  saveMemoryPhoto,
  setNestMaterial,
  setWindowView,
  simulateElapsedHours,
  singEggLullaby,
  spawnRavenNoteTest,
  startExpedition,
  submitWhisper,
  syncRealTime,
  toggleAccessory,
  toggleRoomDecor,
  toggleSleep,
  warmEgg,
} from './engine/gameEngine';
import {
  AccessoryId,
  ActiveTab,
  CanvasAnimationMode,
  DrinkId,
  FoodId,
  GameSettings,
  GameState,
  LearnedWord,
  MiniGameFinishPayload,
  MiniGameId,
  NestMaterialId,
  PersonalityId,
  PetZone,
  RavenNote,
  RoomDecorId,
  TrinketDefinition,
  WhisperMoodId,
  WindowViewId,
} from './types/game';
import {
  playBeakClack,
  playBrushFeather,
  playCameraShutter,
  playChirp,
  playDiscoveryChime,
  playHeartPurr,
  playIndignantCaw,
  playLullabyChime,
  playMimicChirp,
  playPaperRustle,
  playPoliteRefuse,
  playRavenKru,
  playSoftStroke,
  playSoftTap,
  playWarmEgg,
  playWaterSplash,
  setRavenVoicePitch,
  setSoundEnabled,
  stopAmbientSoundscape,
  updateAmbientSoundscape,
} from './utils/sound';

export default function App() {
  const [state, setState] = useState<GameState>(() => loadGameState());
  const [activeTab, setActiveTab] = useState<ActiveTab>('nest');
  const [animMode, setAnimMode] = useState<CanvasAnimationMode>('idle');
  const [prepTarget, setPrepTarget] = useState<PrepTarget | null>(null);
  const [miniGameModal, setMiniGameModal] = useState<MiniGameId | null>(null);
  const [showMateCeremony, setShowMateCeremony] = useState(false);
  const [storyModal, setStoryModal] = useState<{
    trinket: TrinketDefinition;
    isNew: boolean;
    provisions?: ProvisionDrop[];
  } | null>(null);
  const [showRenameModal, setShowRenameModal] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [speechBubble, setSpeechBubble] = useState<{ text: string; key: number } | null>(null);
  const [snapshotDraft, setSnapshotDraft] = useState<{
    dataUrl: string;
    defaultCaption: string;
    skyLabel: string;
  } | null>(null);
  const [showWhisperModal, setShowWhisperModal] = useState(false);
  const [activeNoteModal, setActiveNoteModal] = useState<{
    note: RavenNote;
    isFresh: boolean;
  } | null>(null);
  const [showFocusMode, setShowFocusMode] = useState(false);

  const canvasElementRef = useRef<HTMLCanvasElement | null>(null);
  const animTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const speechTimerRef = useRef<number | null>(null);
  const greetedOnLoadRef = useRef(false);

  // Persist state & sync voice pitch on every change
  useEffect(() => {
    saveGameState(state);
    setSoundEnabled(state.settings.soundEnabled);
    setRavenVoicePitch(state.currentRaven.voicePitch ?? 1);
  }, [state]);

  // Sync live ambient rain & attic nature soundscape when not inside Focus Mode
  useEffect(() => {
    if (showFocusMode) return;
    const sky = resolveSkyPhase(state.settings.skyOverride);
    const raining = resolveRain(state.settings.rainOverride);
    updateAmbientSoundscape({
      enabled: Boolean(state.settings.ambientAudioEnabled) && state.settings.soundEnabled,
      raining,
      sky,
      volume: state.settings.ambientVolume ?? 0.45,
    });
  }, [
    showFocusMode,
    state.settings.ambientAudioEnabled,
    state.settings.ambientVolume,
    state.settings.soundEnabled,
    state.settings.skyOverride,
    state.settings.rainOverride,
  ]);

  useEffect(() => {
    return () => stopAmbientSoundscape();
  }, []);

  // Real-time background sync every 60s and when app returns to foreground
  useEffect(() => {
    const sync = () => {
      setState((prev) => {
        const res = syncRealTime(prev);
        if (res.evolvedTo === 'hatchling' && !res.state.currentRaven.hasChosenName) {
          setNameDraft(res.state.currentRaven.name);
          setShowRenameModal(true);
        }
        return res.state;
      });
    };

    const interval = window.setInterval(sync, 60000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') sync();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  const triggerAnim = (mode: CanvasAnimationMode, durationMs = 1350) => {
    setAnimMode(mode);
    if (animTimerRef.current) window.clearTimeout(animTimerRef.current);
    animTimerRef.current = window.setTimeout(() => {
      setAnimMode('idle');
    }, durationMs);
  };

  const showToast = (msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3400);
  };

  const triggerSpeechBubble = (
    word: string,
    personality: PersonalityId = state.currentRaven.personality,
    withSound = true
  ) => {
    if (withSound) playMimicChirp();
    const formatted = formatMimicSpeech(word, personality);
    setSpeechBubble({ text: formatted, key: Date.now() + Math.random() });
    if (speechTimerRef.current) window.clearTimeout(speechTimerRef.current);
    speechTimerRef.current = window.setTimeout(() => setSpeechBubble(null), 2900);
  };

  const maybeSpeakKnownWord = (
    vocabulary: LearnedWord[] | undefined,
    personality: PersonalityId,
    isSleeping: boolean,
    chance = 0.28
  ) => {
    if (isSleeping || !vocabulary || vocabulary.length === 0) return;
    if (Math.random() > chance) return;
    const chosen = vocabulary[Math.floor(Math.random() * vocabulary.length)];
    triggerSpeechBubble(chosen.word, personality, false);
  };

  // Gentle greeting bubble when returning to the attic if the raven knows at least one word
  useEffect(() => {
    if (greetedOnLoadRef.current) return;
    greetedOnLoadRef.current = true;
    const r = state.currentRaven;
    if (r.stage === 'egg' || r.isSleeping || state.expedition) return;
    const vocab = r.vocabulary ?? [];
    if (vocab.length === 0) return;
    const timer = window.setTimeout(() => {
      const chosen = vocab[Math.floor(Math.random() * vocab.length)];
      triggerSpeechBubble(chosen.word, r.personality, false);
    }, 1050);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // === HANDLERS ===

  const handleWarmEgg = () => {
    playWarmEgg();
    triggerAnim('warming', 1100);
    setState((prev) => warmEgg(prev, false));
  };

  const handleCleanEgg = () => {
    playBrushFeather();
    triggerAnim('brushing', 1000);
    setState((prev) => cleanEgg(prev));
  };

  const handleLullabyEgg = () => {
    playLullabyChime();
    triggerAnim('lullaby', 1800);
    setState((prev) => singEggLullaby(prev));
  };

  const handlePetZone = (zone: PetZone, isEgg: boolean) => {
    if (isEgg || state.currentRaven.stage === 'egg') {
      playWarmEgg();
      triggerAnim('warming', 950);
      setState((prev) => warmEgg(prev, true));
      return;
    }

    const animByZone: Record<PetZone, CanvasAnimationMode> = {
      head_neck: 'pet_head',
      back_wing: 'pet_wing',
      beak: 'pet_beak',
      feet_tail: 'pet_tickle',
      belly: 'pet_belly',
      crest_crown: 'pet_crown',
    };

    const res = petRavenZone(state, zone);

    if (res.zoneAffinity === 'favorite') playHeartPurr();
    else if (zone === 'head_neck') playHeartPurr();
    else if (zone === 'back_wing') playSoftStroke();
    else if (zone === 'beak') playBeakClack();
    else if (zone === 'feet_tail') playIndignantCaw();
    else if (zone === 'belly') playHeartPurr();
    else playChirp(1.18);

    triggerAnim(animByZone[zone], 1150);
    setState(res.state);

    if (res.learnedWord) {
      showToast(`Крук вивчив нове слово: «${res.learnedWord.word}»!`);
      triggerSpeechBubble(res.learnedWord.word, res.state.currentRaven.personality, true);
    } else if (res.newlyDiscoveredZone === 'favorite') {
      showToast(
        `Відкрито улюблений дотик: ${TOUCH_ZONE_LABELS[res.state.currentRaven.favoriteTouchZone]}!`
      );
      maybeSpeakKnownWord(
        res.state.currentRaven.vocabulary,
        res.state.currentRaven.personality,
        res.state.currentRaven.isSleeping,
        0.55
      );
    } else if (res.newlyDiscoveredZone === 'sensitive') {
      showToast(
        `Відкрито чутливе місце: ${TOUCH_ZONE_LABELS[res.state.currentRaven.sensitiveTouchZone]}`
      );
    } else {
      maybeSpeakKnownWord(
        res.state.currentRaven.vocabulary,
        res.state.currentRaven.personality,
        res.state.currentRaven.isSleeping,
        0.26
      );
    }
  };

  const handleFeed = (foodId: FoodId) => {
    // Check fullness first so we never open prep modal or consume pantry stock when full
    if (!canRavenEat(state)) {
      playPoliteRefuse();
      triggerAnim('head_shake', 1050);
      setState((prev) => feedRaven(prev, foodId).state);
      return;
    }

    const food = FOOD_MAP[foodId];
    if (!food) return;
    if (!food.unlimited && getFoodQty(state, foodId) <= 0) return;

    if (food.prepType) {
      playSoftTap();
      setPrepTarget({ kind: 'food', id: foodId, prepType: food.prepType });
      return;
    }

    playChirp(state.currentRaven.stage === 'hatchling' ? 1.35 : 0.95);
    triggerAnim('eating', 1100);
    const res = feedRaven(state, foodId);
    setState(res.state);
    if (res.learnedWord) {
      showToast(`Крук вивчив нове слово: «${res.learnedWord.word}»!`);
      triggerSpeechBubble(res.learnedWord.word, res.state.currentRaven.personality, true);
    } else {
      maybeSpeakKnownWord(
        res.state.currentRaven.vocabulary,
        res.state.currentRaven.personality,
        res.state.currentRaven.isSleeping,
        0.3
      );
    }
  };

  const handleDrink = (drinkId: DrinkId) => {
    if (!canRavenDrink(state)) {
      playPoliteRefuse();
      triggerAnim('head_shake', 1050);
      setState((prev) => giveDrink(prev, drinkId).state);
      return;
    }

    const drink = DRINK_MAP[drinkId];
    if (!drink) return;
    if (!drink.unlimited && getDrinkQty(state, drinkId) <= 0) return;

    if (drink.prepType) {
      playSoftTap();
      setPrepTarget({ kind: 'drink', id: drinkId, prepType: drink.prepType });
      return;
    }

    playWaterSplash();
    triggerAnim('drinking', 1100);
    const res = giveDrink(state, drinkId);
    setState(res.state);
    if (res.learnedWord) {
      showToast(`Крук вивчив нове слово: «${res.learnedWord.word}»!`);
      triggerSpeechBubble(res.learnedWord.word, res.state.currentRaven.personality, true);
    } else {
      maybeSpeakKnownWord(
        res.state.currentRaven.vocabulary,
        res.state.currentRaven.personality,
        res.state.currentRaven.isSleeping,
        0.28
      );
    }
  };

  const handlePrepComplete = (target: PrepTarget) => {
    setPrepTarget(null);
    if (target.kind === 'food') {
      playChirp(state.currentRaven.stage === 'hatchling' ? 1.3 : 1.0);
      triggerAnim('eating', 1200);
      const res = feedRaven(state, target.id as FoodId);
      setState(res.state);
      if (res.learnedWord) {
        showToast(`Крук вивчив нове слово: «${res.learnedWord.word}»!`);
        triggerSpeechBubble(res.learnedWord.word, res.state.currentRaven.personality, true);
      } else {
        maybeSpeakKnownWord(
          res.state.currentRaven.vocabulary,
          res.state.currentRaven.personality,
          res.state.currentRaven.isSleeping,
          0.32
        );
      }
    } else {
      playWaterSplash();
      triggerAnim('drinking', 1200);
      const res = giveDrink(state, target.id as DrinkId);
      setState(res.state);
      if (res.learnedWord) {
        showToast(`Крук вивчив нове слово: «${res.learnedWord.word}»!`);
        triggerSpeechBubble(res.learnedWord.word, res.state.currentRaven.personality, true);
      } else {
        maybeSpeakKnownWord(
          res.state.currentRaven.vocabulary,
          res.state.currentRaven.personality,
          res.state.currentRaven.isSleeping,
          0.32
        );
      }
    }
  };

  const handleForageWindow = () => {
    const res = forageNearWindow(state);
    if (!res.found) {
      playSoftTap();
      showToast('Біля вікна зараз порожньо — зазирніть трохи згодом.');
      return;
    }
    playDiscoveryChime('common');
    triggerAnim('hopping', 900);
    setState(res.state);
    showToast(`Знайдено біля вікна: ${res.found.name} +${res.found.qty}`);
  };

  const handleCollectWeather = (kind: 'rain' | 'dawn') => {
    const res = collectWeatherDrink(state, kind);
    if (!res.found) {
      playSoftTap();
      return;
    }
    playWaterSplash();
    setState(res.state);
    if (res.learnedWord) {
      showToast(
        `У коморі: ${res.found.name} +${res.found.qty} · Крук вивчив слово «${res.learnedWord.word}»!`
      );
      triggerSpeechBubble(res.learnedWord.word, res.state.currentRaven.personality, true);
    } else {
      showToast(`У коморі: ${res.found.name} +${res.found.qty}`);
    }
  };

  const handleHygiene = (action: 'bath' | 'brush' | 'clean_nest') => {
    if (action === 'bath') {
      playWaterSplash();
      triggerAnim('bathing', 1800);
    } else if (action === 'brush') {
      playBrushFeather();
      triggerAnim('brushing', 1300);
    } else {
      playSoftTap();
      triggerAnim('hopping', 900);
    }
    setState((prev) => performHygiene(prev, action));
  };

  const handleToggleSleep = () => {
    playSoftTap();
    const prevVocabLen = (state.currentRaven.vocabulary ?? []).length;
    const next = toggleSleep(state);
    setState(next);
    const nextVocab = next.currentRaven.vocabulary ?? [];
    if (nextVocab.length > prevVocabLen) {
      const learned = nextVocab[nextVocab.length - 1];
      showToast(`Крук вивчив нове слово: «${learned.word}»!`);
      triggerSpeechBubble(learned.word, next.currentRaven.personality, true);
    }
  };

  const handleFinishMiniGame = (payload: MiniGameFinishPayload) => {
    triggerAnim('hopping', 1200);
    const res = rewardMiniGame(state, payload);
    setState(res.state);
    if (res.learnedWord) {
      triggerSpeechBubble(res.learnedWord.word, res.state.currentRaven.personality, true);
    }
    if (res.summaryToast) {
      showToast(res.summaryToast);
    }
  };

  const handleSpeakWord = (word: string) => {
    if (state.expedition || state.currentRaven.stage === 'egg') return;
    triggerAnim('hopping', 650);
    triggerSpeechBubble(word, state.currentRaven.personality, true);
  };

  const handleGreetMate = (foodId: FoodId = 'seeds') => {
    const cooldownMs = getMateFeedCooldownRemainingMs(state);
    if (cooldownMs > 0) {
      playPoliteRefuse();
      const mins = Math.ceil(cooldownMs / 60000);
      const h = Math.floor(mins / 60);
      const m = mins % 60;
      showToast(
        `Дикий гість ще ситий. Наступне частування через ${h > 0 ? `${h} год ` : ''}${m} хв.`
      );
      return;
    }

    const res = interactWithMate(state, foodId);
    if (!res.fed) {
      playSoftTap();
      if (res.message) showToast(res.message);
      return;
    }

    playHeartPurr();
    triggerAnim('mate_greet', 1400);
    setState(res.state);
    if (res.affectionGain >= 24) {
      showToast(`Рідкісний делікатес підкорив гостя (+${res.affectionGain}% довіри)!`);
    }
  };

  const handleCycleMate = () => {
    playChirp(0.9);
    setState((prev) => cycleMateVariation(prev));
  };

  const handleConfirmFlight = (chosenRelicId: string | null) => {
    playLullabyChime();
    setShowMateCeremony(false);
    setState((prev) => completeGenerationTransition(prev, chosenRelicId));
    setActiveTab('nest');
    showToast('Почалося нове покоління! У гнізді чекає тепле яйце.');
  };

  const handleStartExpedition = (zoneId: string) => {
    playChirp(0.85);
    setState((prev) => startExpedition(prev, zoneId));
    showToast('Крук вирушив у вилазку за дрібничками й запасами.');
  };

  const handleClaimExpedition = () => {
    const result = claimExpeditionReward(state);
    playDiscoveryChime(result.foundTrinket.rarity);
    setState(result.state);
    if (result.learnedWord) {
      showToast(`Із вилазки крук приніс нове слово: «${result.learnedWord.word}»!`);
      triggerSpeechBubble(result.learnedWord.word, result.state.currentRaven.personality, false);
    }
    setStoryModal({
      trinket: result.foundTrinket,
      isNew: result.isNewDiscovery,
      provisions: result.foundProvisions,
    });
  };

  const handleToggleAccessory = (id: AccessoryId) => {
    playSoftTap();
    setState((prev) => toggleAccessory(prev, id));
  };

  const handleSelectNest = (id: NestMaterialId) => {
    playSoftTap();
    setState((prev) => setNestMaterial(prev, id));
  };

  const handleSelectWindowView = (id: WindowViewId) => {
    playSoftTap();
    setState((prev) => setWindowView(prev, id));
  };

  const handleToggleRoom = (id: RoomDecorId) => {
    playSoftTap();
    setState((prev) => toggleRoomDecor(prev, id));
  };

  const handleUpdateSettings = (partial: Partial<GameSettings>) => {
    playSoftTap();
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...partial },
    }));
  };

  const handleTimeSkip6h = () => {
    playSoftTap();
    setState((prev) => {
      const next = simulateElapsedHours(prev, 6);
      if (next.state.expedition) {
        next.state = {
          ...next.state,
          expedition: {
            ...next.state.expedition,
            endsAt: next.state.expedition.endsAt - 6 * 60 * 60 * 1000,
          },
        };
      }
      if (next.evolvedTo === 'hatchling' && !next.state.currentRaven.hasChosenName) {
        setNameDraft(next.state.currentRaven.name);
        setShowRenameModal(true);
      }
      return next.state;
    });
    showToast('Перемотано +6 годин часу.');
  };

  const handleForceNextStage = () => {
    playChirp(1.05);
    setState((prev) => {
      const prevStage = prev.currentRaven.stage;
      const updated = forceAdvanceStage(prev);
      if (
        prevStage === 'egg' &&
        updated.currentRaven.stage === 'hatchling' &&
        !updated.currentRaven.hasChosenName
      ) {
        setNameDraft(updated.currentRaven.name);
        setShowRenameModal(true);
      }
      return updated;
    });
    showToast('Стадію оновлено у тестовому режимі.');
  };

  const handleInstantExpedition = () => {
    playSoftTap();
    setState((prev) => finishExpeditionNow(prev));
    showToast('Крук уже повернувся з вилазки!');
  };

  const handleSimulateAbsence50h = () => {
    playSoftTap();
    setState((prev) => simulateElapsedHours(prev, 50).state);
    setActiveTab('nest');
    showToast('Зімітовано 50 год відсутності (режим без провини).');
  };

  const handleRefillPantry = () => {
    playDiscoveryChime('common');
    setState((prev) => refillPantryTest(prev));
    showToast('Комору поповнено: +3 порції до всіх страв і напоїв.');
  };

  const handleResetMateTimer = () => {
    playSoftTap();
    setState((prev) => resetMateTimerTest(prev));
    showToast('Таймери дикої пари, пошуку та збору скинуто.');
  };

  const handleCycleFeatherSheen = () => {
    playSoftTap();
    const updated = cycleFeatherSheenTest(state);
    const meta = FEATHER_SHEEN_META[updated.currentRaven.genetics.featherSheen];
    setState(updated);
    showToast(`Окрас пір’я: ${meta.name}`);
  };

  const handleLearnRandomWord = () => {
    if (state.currentRaven.stage === 'egg') {
      playSoftTap();
      showToast('Яйце ще не вміє говорити — зачекайте вилуплення.');
      return;
    }
    const res = learnRandomWordTest(state);
    setState(res.state);
    if (res.word) {
      triggerAnim('hopping', 800);
      triggerSpeechBubble(res.word.word, res.state.currentRaven.personality, true);
      showToast(
        res.alreadyFull
          ? `Словничок повний — крук повторив «${res.word.word}»!`
          : `Крук вивчив нове слово: «${res.word.word}»!`
      );
    }
  };

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = nameDraft.trim();
    if (!cleaned) return;
    playSoftTap();
    setState((prev) => ({
      ...prev,
      currentRaven: {
        ...prev.currentRaven,
        name: cleaned.slice(0, 22),
        hasChosenName: true,
      },
    }));
    setShowRenameModal(false);
  };

  // === ALBUM, WHISPER, RAVEN NOTES & FOCUS MODE HANDLERS ===

  const handleTakeSnapshot = () => {
    const canvas = canvasElementRef.current;
    if (!canvas) return;
    playCameraShutter();
    const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
    const skyPhase = resolveSkyPhase(state.settings.skyOverride);
    const skyLabelMap: Record<SkyPhase, string> = {
      dawn: 'Світанок',
      day: 'День',
      sunset: 'Захід сонця',
      night: 'Зоряна ніч',
    };
    const skyLabel = skyLabelMap[skyPhase];
    const stageLabel = STAGE_MAP[state.currentRaven.stage].label;
    const defaultCaption = `${state.currentRaven.name} · ${stageLabel} · ${skyLabel}`;
    setSnapshotDraft({ dataUrl, defaultCaption, skyLabel });
  };

  const handleSaveSnapshot = (caption: string) => {
    if (!snapshotDraft) return;
    playSoftTap();
    const res = saveMemoryPhoto(state, snapshotDraft.dataUrl, caption, snapshotDraft.skyLabel);
    setState(res.state);
    setSnapshotDraft(null);
    showToast('Знімок збережено в Альбом спогадів (Династія).');
  };

  const handleDeletePhoto = (photoId: string) => {
    playSoftTap();
    setState((prev) => deleteMemoryPhoto(prev, photoId));
    showToast('Знімок видалено з альбому.');
  };

  const handleSubmitWhisper = (mood: WhisperMoodId, text: string) => {
    const res = submitWhisper(state, mood, text);
    setState(res.state);
    triggerAnim('pet_head', 1400);
    if (state.currentRaven.stage === 'egg') {
      playWarmEgg();
    } else {
      playRavenKru(0.92);
    }
    if (res.learnedWord) {
      triggerSpeechBubble(res.learnedWord.word, res.state.currentRaven.personality, false);
    }
    return {
      reply: res.entry.ravenReply,
      bonusGranted: res.bonusGranted,
      learnedWord: res.learnedWord,
    };
  };

  const handleDeleteWhisper = (entryId: string) => {
    playSoftTap();
    setState((prev) => deleteWhisperEntry(prev, entryId));
  };

  const handleOpenPendingNote = () => {
    if (!state.pendingNote) return;
    playPaperRustle();
    const res = readPendingNote(state);
    if (!res.note) return;
    setState(res.state);
    setActiveNoteModal({ note: res.note, isFresh: true });
  };

  const handleSpawnNoteTest = () => {
    playPaperRustle();
    const res = spawnRavenNoteTest(state);
    setState(res.state);
    showToast('Крук залишив записку на лівому краї підвіконня!');
  };

  const handleExitFocusMode = (elapsedSeconds: number) => {
    setShowFocusMode(false);
    const res = completeFocusSession(state, elapsedSeconds);
    if (res.rewarded) {
      playHeartPurr();
      triggerAnim('petted', 1500);
      setState(res.state);
      showToast('Як спокійно просто помовчати поруч… (+20 Настрою, +10 Енергії)');
    } else {
      playSoftTap();
    }
  };

  const raven = state.currentRaven;
  const daysLived = Math.max(1, Math.ceil(raven.ageHours / 24));
  const expeditionReady = Boolean(
    state.expedition && state.expedition.endsAt <= Date.now()
  );
  const hasSharpEye = Boolean(raven.activeBuffs?.sharpEyeBuff);
  const hasSpeedBuff = Boolean(raven.activeBuffs?.expeditionSpeedBuff);

  const navItems: { id: ActiveTab; label: string; shortLabel: string; icon: React.ReactNode }[] = [
    { id: 'nest', label: 'Гніздо', shortLabel: 'Гніздо', icon: <Home className="h-5 w-5" /> },
    {
      id: 'expeditions',
      label: 'Вилазки та Полиця',
      shortLabel: 'Вилазки',
      icon: <Compass className="h-5 w-5" />,
    },
    { id: 'cozy', label: 'Затишок', shortLabel: 'Затишок', icon: <Sparkles className="h-5 w-5" /> },
    {
      id: 'dynasty',
      label: 'Династія',
      shortLabel: 'Династія',
      icon: <BookOpen className="h-5 w-5" />,
    },
  ];

  const openRename = () => {
    setNameDraft(raven.name);
    setShowRenameModal(true);
  };

  return (
    <div className="min-h-dvh bg-[#14110F] text-[#EFE5D5] pb-24 lg:pb-10">
      {/* === TOP HEADER === */}
      <header className="border-b border-[#ECDEC8]/10 bg-[#14110F]/95">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-6 px-4 py-3.5 sm:px-6">
          <span className="font-serif-editorial text-2xl font-bold tracking-tight text-[#EFE5D5] whitespace-nowrap shrink-0">
            Горище Крука
          </span>

          <nav
            className="hidden lg:flex items-center gap-7 text-sm font-medium"
            aria-label="Основна навігація"
          >
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    playSoftTap();
                    setActiveTab(item.id);
                  }}
                  className={`relative flex items-center gap-1.5 py-1 whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'text-[#EFE5D5] underline decoration-[#D99B43] decoration-2 underline-offset-8'
                      : 'text-[#A99B88] hover:text-[#EFE5D5]'
                  }`}
                >
                  <span>{item.label}</span>
                  {item.id === 'expeditions' && expeditionReady && (
                    <span className="text-xs text-[#D99B43]">(готово)</span>
                  )}
                  {item.id === 'expeditions' && !expeditionReady && hasSharpEye && (
                    <span
                      className="inline-flex items-center gap-1 rounded bg-[#2B241F] px-1.5 py-0.5 text-[11px] font-medium text-[#D99B43]"
                      title="Активний баф «Гостре око» на наступну вилазку"
                    >
                      <Eye className="h-3 w-3" />
                      <span>Гостре око</span>
                    </span>
                  )}
                  {item.id === 'expeditions' && !expeditionReady && !hasSharpEye && hasSpeedBuff && (
                    <span
                      className="inline-flex items-center rounded bg-[#1B221A] px-1.5 py-0.5 text-[11px] font-medium text-[#9BD9B7]"
                      title="Наступна вилазка триватиме на 15% менше"
                    >
                      −15%
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={openRename}
            className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#ECDEC8]/12 bg-[#221C18] px-3.5 py-2 text-xs font-medium text-[#EFE5D5] whitespace-nowrap shrink-0 transition-colors hover:bg-[#2B241F]"
            aria-label="Змінити ім’я крука"
          >
            <Feather className="h-3.5 w-3.5 text-[#D99B43]" />
            <span className="max-w-[110px] truncate">{raven.name}</span>
            <Pencil className="h-3 w-3 text-[#A99B88]" />
          </button>
        </div>
      </header>

      {/* === MAIN SANCTUARY CONTENT === */}
      <main className="mx-auto max-w-6xl px-4 pt-4 sm:px-6 lg:pt-6">
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.04fr)_minmax(0,1fr)] lg:gap-8">
          {/* LEFT COLUMN: Attic Pixel-Art Viewport */}
          <div
            className={`space-y-3 lg:sticky lg:top-6 ${
              activeTab === 'nest' || activeTab === 'cozy' ? 'block' : 'hidden lg:block'
            }`}
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2 px-0.5">
              <h1 className="font-serif-editorial text-3xl font-semibold text-[#EFE5D5]">
                {raven.name}
              </h1>
              <p className="text-xs text-[#A99B88] tabular-nums">
                Покоління {toRoman(raven.generation)} · {STAGE_MAP[raven.stage].label} · День {daysLived}
              </p>
            </div>

            <AtticCanvas
              state={state}
              animMode={animMode}
              speechBubble={speechBubble}
              canvasElementRef={canvasElementRef}
              onPetZone={handlePetZone}
              onTapMess={() => handleHygiene('clean_nest')}
              onTapMate={() => handleGreetMate('seeds')}
              onTapNote={handleOpenPendingNote}
            />

            {/* Compact personal attic toolbar right below the scene */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleTakeSnapshot}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#ECDEC8]/12 bg-[#211B17] px-2.5 py-1.5 text-xs text-[#DFD2BC] transition hover:border-[#D99B43]/40 hover:text-[#EFE5D5]"
                  title="Зробити знімок у Альбом спогадів"
                >
                  <Camera className="h-3.5 w-3.5 text-[#D99B43]" />
                  <span>Знімок</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playSoftTap();
                    setShowWhisperModal(true);
                  }}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#ECDEC8]/12 bg-[#211B17] px-2.5 py-1.5 text-xs text-[#DFD2BC] transition hover:border-[#D99B43]/40 hover:text-[#EFE5D5]"
                  title="Пошептатися з круком (мікро-щоденник)"
                >
                  <PenLine className="h-3.5 w-3.5 text-[#D99B43]" />
                  <span>Пошептатися</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playSoftTap();
                    setShowFocusMode(true);
                  }}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#ECDEC8]/12 bg-[#211B17] px-2.5 py-1.5 text-xs text-[#DFD2BC] transition hover:border-[#D99B43]/40 hover:text-[#EFE5D5]"
                  title="Тихий режим «Побути разом»"
                >
                  <Clock className="h-3.5 w-3.5 text-[#D99B43]" />
                  <span>Побути разом</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() =>
                  handleUpdateSettings({
                    ambientAudioEnabled: !state.settings.ambientAudioEnabled,
                  })
                }
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs transition ${
                  state.settings.ambientAudioEnabled && state.settings.soundEnabled
                    ? 'border-[#7AA6BD]/45 bg-[#7AA6BD]/16 text-[#CBE3F0]'
                    : 'border-[#ECDEC8]/12 bg-[#211B17] text-[#9E907F] hover:text-[#EFE5D5]'
                }`}
                title="Фоновий дощ та звуки природи"
                aria-label="Перемкнути фоновий шум дощу та природи"
              >
                <CloudRain className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">
                  {state.settings.ambientAudioEnabled ? 'Дощ і вітер' : 'Тиша'}
                </span>
              </button>
            </div>

            {/* Warm clickable prompt when raven has left a folded note on the windowsill */}
            {state.pendingNote && (
              <button
                type="button"
                onClick={handleOpenPendingNote}
                className="flex w-full items-center justify-between gap-2 rounded-xl border border-[#D99B43]/40 bg-[#261F18] px-3.5 py-2.5 text-left text-xs text-[#F2E3C9] transition hover:border-[#D99B43]/65 hover:bg-[#2F261D]"
              >
                <span className="flex items-center gap-2">
                  <Mail className="h-4 w-4 shrink-0 text-[#D99B43]" />
                  <span>{raven.name} залишив складену записку на підвіконні</span>
                </span>
                <span className="shrink-0 font-medium text-[#D99B43]">Прочитати</span>
              </button>
            )}

            {/* Quick Discreet Test Mode Strip right below canvas when Test Mode is active */}
            {state.settings.testModeEnabled && (
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#D99B43]/25 bg-[#1D1714] px-3 py-2 text-xs">
                <span className="text-[#D99B43] font-medium">Тест:</span>
                <button
                  type="button"
                  onClick={handleTimeSkip6h}
                  className="rounded-lg bg-[#2B241F] px-2.5 py-1.5 text-[#EFE5D5] hover:bg-[#362E28]"
                >
                  +6 год
                </button>
                <button
                  type="button"
                  onClick={handleForceNextStage}
                  className="rounded-lg bg-[#2B241F] px-2.5 py-1.5 text-[#EFE5D5] hover:bg-[#362E28]"
                >
                  Наступна стадія
                </button>
                <button
                  type="button"
                  onClick={handleCycleFeatherSheen}
                  className="rounded-lg bg-[#2B241F] px-2.5 py-1.5 text-[#EFE5D5] hover:bg-[#362E28]"
                >
                  Змінити окрас
                </button>
                <button
                  type="button"
                  disabled={raven.stage === 'egg'}
                  onClick={handleLearnRandomWord}
                  className="rounded-lg bg-[#2B241F] px-2.5 py-1.5 text-[#EFE5D5] hover:bg-[#362E28] disabled:opacity-40"
                >
                  Вивчити слово
                </button>
                <button
                  type="button"
                  onClick={handleSpawnNoteTest}
                  className="rounded-lg bg-[#2B241F] px-2.5 py-1.5 text-[#EFE5D5] hover:bg-[#362E28]"
                >
                  Залишити записку
                </button>
                <button
                  type="button"
                  onClick={handleRefillPantry}
                  className="rounded-lg bg-[#2B241F] px-2.5 py-1.5 text-[#EFE5D5] hover:bg-[#362E28]"
                >
                  +3 комора
                </button>
                <button
                  type="button"
                  onClick={handleResetMateTimer}
                  className="rounded-lg bg-[#2B241F] px-2.5 py-1.5 text-[#EFE5D5] hover:bg-[#362E28]"
                >
                  Скинути таймери
                </button>
                {state.expedition && (
                  <button
                    type="button"
                    onClick={handleInstantExpedition}
                    className="rounded-lg bg-[#2B241F] px-2.5 py-1.5 text-[#D99B43] hover:bg-[#362E28]"
                  >
                    Завершити вилазку
                  </button>
                )}
              </div>
            )}
          </div>

          {/* RIGHT COLUMN: Active Tab Panel */}
          <div className="min-w-0">
            {activeTab === 'nest' && (
              <NestTab
                state={state}
                onWarmEgg={handleWarmEgg}
                onCleanEgg={handleCleanEgg}
                onLullabyEgg={handleLullabyEgg}
                onFeed={handleFeed}
                onDrink={handleDrink}
                onForageWindow={handleForageWindow}
                onCollectWeather={handleCollectWeather}
                onHygiene={handleHygiene}
                onPet={() => handlePetZone('head_neck', raven.stage === 'egg')}
                onToggleSleep={handleToggleSleep}
                onOpenMiniGame={(game) => {
                  playSoftTap();
                  setMiniGameModal(game);
                }}
                onGreetMate={handleGreetMate}
                onCycleMate={handleCycleMate}
                onOpenMateCeremony={() => {
                  playSoftTap();
                  setShowMateCeremony(true);
                }}
                onGoToExpeditions={() => setActiveTab('expeditions')}
                onSpeakWord={handleSpeakWord}
              />
            )}

            {activeTab === 'expeditions' && (
              <ExpeditionsTab
                state={state}
                onStartExpedition={handleStartExpedition}
                onClaimExpedition={handleClaimExpedition}
                onInstantExpedition={handleInstantExpedition}
                onSelectTrinket={(trinket) => {
                  playSoftTap();
                  setStoryModal({ trinket, isNew: false });
                }}
              />
            )}

            {activeTab === 'cozy' && (
              <CozyTab
                state={state}
                onToggleAccessory={handleToggleAccessory}
                onSelectNest={handleSelectNest}
                onSelectWindowView={handleSelectWindowView}
                onToggleRoom={handleToggleRoom}
                onSpeakWord={handleSpeakWord}
              />
            )}

            {activeTab === 'dynasty' && (
              <DynastyTab
                state={state}
                onUpdateSettings={handleUpdateSettings}
                onRestoreBackup={(restored) => {
                  playGameRestoreFeedback();
                  setState(restored);
                  showToast('Резервну копію успішно завантажено!');
                }}
                onDeletePhoto={handleDeletePhoto}
                onDeleteWhisper={handleDeleteWhisper}
                onOpenNote={(note) => {
                  playPaperRustle();
                  setActiveNoteModal({ note, isFresh: false });
                }}
                onSpawnNoteTest={handleSpawnNoteTest}
                onTimeSkip6h={handleTimeSkip6h}
                onForceNextStage={handleForceNextStage}
                onCycleFeatherSheen={handleCycleFeatherSheen}
                onLearnRandomWord={handleLearnRandomWord}
                onInstantExpedition={handleInstantExpedition}
                onSimulateAbsence50h={handleSimulateAbsence50h}
                onRefillPantry={handleRefillPantry}
                onResetMateTimer={handleResetMateTimer}
                onResetGame={() => {
                  const fresh = createInitialGameState();
                  setState(fresh);
                  setActiveTab('nest');
                  showToast('Почато нову історію на горищі.');
                }}
              />
            )}
          </div>
        </div>
      </main>

      {/* === FIXED MOBILE BOTTOM NAVIGATION === */}
      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[#ECDEC8]/12 bg-[#161210]/95 backdrop-blur-md pb-safe lg:hidden"
        aria-label="Нижня навігація"
      >
        <div className="mx-auto grid h-16 max-w-lg grid-cols-4 items-center">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  playSoftTap();
                  setActiveTab(item.id);
                }}
                className={`relative flex min-h-[48px] flex-col items-center justify-center gap-1 px-1 transition-colors ${
                  active ? 'text-[#D99B43]' : 'text-[#A99B88] hover:text-[#EFE5D5]'
                }`}
              >
                <span className="relative">
                  {item.icon}
                  {item.id === 'expeditions' && expeditionReady && (
                    <span
                      className="absolute -top-0.5 -right-1.5 h-2 w-2 rounded-full bg-[#D99B43]"
                      aria-label="Знахідка готова"
                    />
                  )}
                  {item.id === 'expeditions' && !expeditionReady && hasSharpEye && (
                    <Eye
                      className="absolute -top-1 -right-2.5 h-3 w-3 text-[#D99B43]"
                      aria-label="Активний баф Гостре око"
                    />
                  )}
                  {item.id === 'expeditions' && !expeditionReady && !hasSharpEye && hasSpeedBuff && (
                    <span
                      className="absolute -top-0.5 -right-1.5 h-2 w-2 rounded-full bg-[#9BD9B7]"
                      aria-label="Активний баф швидкості вилазки"
                    />
                  )}
                </span>
                <span className="text-[11px] font-medium leading-none whitespace-nowrap">
                  {item.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* === QUIET TOAST === */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-xl border border-[#D99B43]/35 bg-[#221C18]/95 px-4 py-2.5 text-xs font-medium text-[#EFE5D5] shadow-lg backdrop-blur-sm lg:bottom-6"
        >
          {toast}
        </div>
      )}

      <OfflineIndicator />

      {/* === MODALS === */}
      {prepTarget && (
        <FoodPrepModal
          target={prepTarget}
          onClose={() => setPrepTarget(null)}
          onComplete={handlePrepComplete}
        />
      )}

      {miniGameModal && (
        <MiniGamesModal
          state={state}
          initialGame={miniGameModal}
          onClose={() => setMiniGameModal(null)}
          onFinishGame={handleFinishMiniGame}
        />
      )}

      {showMateCeremony && (
        <MateCeremonyModal
          state={state}
          onClose={() => setShowMateCeremony(false)}
          onConfirmFlight={handleConfirmFlight}
        />
      )}

      {storyModal && (
        <TrinketStoryModal
          trinket={storyModal.trinket}
          record={state.collectedTrinkets[storyModal.trinket.id]}
          isNewDiscovery={storyModal.isNew}
          isActiveRelic={state.activeRelicId === storyModal.trinket.id}
          foundProvisions={storyModal.provisions}
          onClose={() => setStoryModal(null)}
        />
      )}

      {snapshotDraft && (
        <SnapshotModal
          dataUrl={snapshotDraft.dataUrl}
          defaultCaption={snapshotDraft.defaultCaption}
          albumCount={(state.memoryAlbum ?? []).length}
          onSave={handleSaveSnapshot}
          onClose={() => setSnapshotDraft(null)}
        />
      )}

      {showWhisperModal && (
        <WhisperModal
          ravenName={raven.name}
          bonusAvailableToday={
            state.lastWhisperBonusDayKey !==
            `${new Date().getFullYear()}-${new Date().getMonth() + 1}-${new Date().getDate()}`
          }
          onSubmit={handleSubmitWhisper}
          onClose={() => setShowWhisperModal(false)}
        />
      )}

      {activeNoteModal && (
        <RavenNoteModal
          note={activeNoteModal.note}
          isFresh={activeNoteModal.isFresh}
          onClose={() => setActiveNoteModal(null)}
        />
      )}

      {showFocusMode && (
        <FocusModeOverlay
          state={state}
          onExit={handleExitFocusMode}
          onPetZone={handlePetZone}
        />
      )}

      {/* Rename / Hatch Naming Modal */}
      {showRenameModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Ім’я крука"
        >
          <div className="w-full max-w-sm rounded-2xl border border-[#ECDEC8]/15 bg-[#221C18] p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-serif-editorial text-2xl font-semibold text-[#EFE5D5]">
                  {!raven.hasChosenName && raven.stage === 'hatchling'
                    ? 'Пташеня вилупилося!'
                    : 'Ім’я вашого крука'}
                </h3>
                <p className="mt-1 text-xs text-[#A99B88]">
                  Оберіть тепле ім’я для Покоління {toRoman(raven.generation)}.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowRenameModal(false)}
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#A99B88] hover:bg-[#2B241F]"
                aria-label="Закрити"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveName} className="mt-4 space-y-4">
              <input
                type="text"
                maxLength={22}
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
                placeholder="Введіть ім’я..."
                className="min-h-[44px] w-full rounded-xl border border-[#ECDEC8]/15 bg-[#14110F] px-3.5 py-2 text-sm text-[#EFE5D5] placeholder:text-[#7C6F60] focus:border-[#D99B43] focus:outline-none"
              />

              <div className="flex flex-wrap gap-1.5">
                {SUGGESTED_RAVEN_NAMES.slice(0, 6).map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => setNameDraft(suggestion)}
                    className="min-h-[36px] rounded-lg border border-[#ECDEC8]/10 bg-[#1B1613] px-2.5 py-1 text-xs text-[#DFD2BC] hover:border-[#D99B43]/40"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>

              <button
                type="submit"
                className="min-h-[44px] w-full rounded-xl bg-[#D99B43] px-4 py-2.5 text-sm font-semibold text-[#17120E]"
              >
                Зберегти ім’я
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function playGameRestoreFeedback() {
  playDiscoveryChime('common');
}
