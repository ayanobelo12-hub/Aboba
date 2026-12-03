import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Clock, Eye, Sparkles, X } from 'lucide-react';
import { getMiniGameRewardCooldownRemainingMs } from '../engine/gameEngine';
import {
  FoilOutcome,
  GameState,
  MiniGameFinishPayload,
  MiniGameId,
} from '../types/game';
import {
  playChirp,
  playDullTap,
  playFoilCrinkle,
  playGameMiss,
  playGameSuccess,
  playShinyPickup,
  playSoftTap,
  playWoodTap,
} from '../utils/sound';
import { FoodSprite } from './FoodSprite';

interface MiniGamesModalProps {
  state: GameState;
  initialGame: MiniGameId;
  onClose: () => void;
  onFinishGame: (payload: MiniGameFinishPayload) => void;
}

type ShellPhase = 'ready' | 'showing' | 'shuffling' | 'picking' | 'result';
type RhythmPhase = 'ready' | 'listening' | 'repeating' | 'round_clear' | 'won' | 'missed';
type MagpiePhase = 'ready' | 'playing' | 'result';

type MagpieItemKind = 'button' | 'key' | 'glass' | 'coin' | 'leaf' | 'twig' | 'pebble';

interface MagpieSpawn {
  id: number;
  kind: MagpieItemKind;
  shiny: boolean;
  x: number; // % 12..86
  y: number; // % 18..76
  expiresAt: number;
}

const RHYTHM_ROUND_1_PATTERNS: number[][] = [
  [0, 480, 960],
  [0, 420, 760],
  [0, 520, 940],
];

const RHYTHM_ROUND_2_PATTERNS: number[][] = [
  [0, 420, 840, 1260],
  [0, 380, 700, 1180],
  [0, 480, 820, 1200],
];

const MISS_QUIPS = [
  'Кр-р? Це якийсь новий горищний джаз, але мені подобається!',
  'Кар… здається, одна нота втекла за вікно. Спробуємо ще раз?',
  'Хм-м! Цікавий ритм — ще трішки, і ми зіграємо дуетом!',
];

const MAGPIE_DURATION_SEC = 18;
const MAGPIE_TARGET = 5;

function formatShortCooldown(ms: number): string {
  if (ms <= 0) return '';
  const totalMin = Math.ceil(ms / 60000);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h > 0 && m > 0) return `${h} год ${m} хв`;
  if (h > 0) return `${h} год`;
  return `${Math.max(1, m)} хв`;
}

function renderMagpieSprite(kind: MagpieItemKind) {
  switch (kind) {
    case 'button':
      return (
        <svg viewBox="0 0 12 12" shapeRendering="crispEdges" className="h-9 w-9">
          <rect x="3" y="2" width="6" height="8" fill="#B57B2C" />
          <rect x="2" y="3" width="8" height="6" fill="#D99B43" />
          <rect x="3" y="3" width="6" height="6" fill="#F0C66E" />
          <rect x="4" y="4" width="1" height="1" fill="#4D3012" />
          <rect x="7" y="4" width="1" height="1" fill="#4D3012" />
          <rect x="4" y="7" width="1" height="1" fill="#4D3012" />
          <rect x="7" y="7" width="1" height="1" fill="#4D3012" />
          <rect x="3" y="3" width="2" height="1" fill="#FFF3C8" />
        </svg>
      );
    case 'key':
      return (
        <svg viewBox="0 0 12 12" shapeRendering="crispEdges" className="h-9 w-9">
          <rect x="2" y="3" width="4" height="4" fill="#D99B43" />
          <rect x="3" y="4" width="2" height="2" fill="#181310" />
          <rect x="6" y="4" width="5" height="2" fill="#F0C66E" />
          <rect x="8" y="6" width="1" height="2" fill="#D99B43" />
          <rect x="10" y="6" width="1" height="2" fill="#D99B43" />
          <rect x="2" y="3" width="2" height="1" fill="#FFF3C8" />
        </svg>
      );
    case 'glass':
      return (
        <svg viewBox="0 0 12 12" shapeRendering="crispEdges" className="h-9 w-9">
          <rect x="4" y="2" width="4" height="2" fill="#77B5B8" />
          <rect x="3" y="4" width="6" height="4" fill="#9ED6D9" />
          <rect x="4" y="8" width="4" height="2" fill="#5D9499" />
          <rect x="4" y="4" width="2" height="2" fill="#E8FAFC" />
          <rect x="7" y="6" width="1" height="1" fill="#E8FAFC" />
        </svg>
      );
    case 'coin':
      return (
        <svg viewBox="0 0 12 12" shapeRendering="crispEdges" className="h-9 w-9">
          <rect x="4" y="2" width="4" height="8" fill="#B57B2C" />
          <rect x="3" y="3" width="6" height="6" fill="#E8B854" />
          <rect x="4" y="3" width="3" height="2" fill="#FFF3C8" />
          <rect x="5" y="5" width="2" height="2" fill="#B57B2C" />
        </svg>
      );
    case 'leaf':
      return (
        <svg viewBox="0 0 12 12" shapeRendering="crispEdges" className="h-8 w-8 opacity-80">
          <rect x="3" y="3" width="5" height="4" fill="#4E3B2B" />
          <rect x="4" y="2" width="4" height="6" fill="#5F4834" />
          <rect x="2" y="7" width="3" height="2" fill="#3A2B1F" />
          <rect x="5" y="4" width="2" height="1" fill="#3A2B1F" />
        </svg>
      );
    case 'twig':
      return (
        <svg viewBox="0 0 12 12" shapeRendering="crispEdges" className="h-8 w-8 opacity-80">
          <rect x="2" y="7" width="8" height="2" fill="#4A382B" />
          <rect x="5" y="5" width="3" height="2" fill="#5C4636" />
          <rect x="7" y="4" width="2" height="1" fill="#4A382B" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 12 12" shapeRendering="crispEdges" className="h-8 w-8 opacity-80">
          <rect x="3" y="4" width="6" height="4" fill="#4B4643" />
          <rect x="4" y="3" width="4" height="6" fill="#5A5450" />
          <rect x="4" y="4" width="2" height="1" fill="#6E6762" />
        </svg>
      );
  }
}

export const MiniGamesModal: React.FC<MiniGamesModalProps> = ({
  state,
  initialGame,
  onClose,
  onFinishGame,
}) => {
  const ravenName = state.currentRaven.name;
  const hasWildMate =
    state.currentRaven.stage === 'adult' &&
    state.currentRaven.mateVisiting &&
    state.currentRaven.mateAffection < 100;

  const [activeGame, setActiveGame] = useState<MiniGameId>(initialGame);
  const onFinishGameRef = useRef(onFinishGame);
  onFinishGameRef.current = onFinishGame;

  // === GAME 1: SHELL GAME STATE (PRESERVED UNCHANGED) ===
  const [shellPhase, setShellPhase] = useState<ShellPhase>('ready');
  const [slotOfShell, setSlotOfShell] = useState<[number, number, number]>([0, 1, 2]);
  const [beetleShell, setBeetleShell] = useState<number>(1);
  const [pickedShell, setPickedShell] = useState<number | null>(null);
  const [shellResultMsg, setShellResultMsg] = useState<string>('');
  const timersRef = useRef<number[]>([]);

  // === GAME 2: 3-LAYER FOIL BALL UNWRAP STATE ===
  // layersRemaining: 3 (outer crumpled) -> 2 (middle) -> 1 (inner shiny) -> 0 (revealed!)
  const [foilLayersLeft, setFoilLayersLeft] = useState<number>(3);
  const [foilLayerTaps, setFoilLayerTaps] = useState<number>(0);
  const [foilShake, setFoilShake] = useState<boolean>(false);
  const [foilGlintKey, setFoilGlintKey] = useState<number>(0);
  const [foilOutcome, setFoilOutcome] = useState<FoilOutcome | null>(null);
  const [foilSnackId, setFoilSnackId] = useState<'walnut' | 'crunchy_beetle'>('walnut');
  const foilPointerRef = useRef<{ active: boolean; x: number; y: number; swiped: boolean }>({
    active: false,
    x: 0,
    y: 0,
    swiped: false,
  });

  // === GAME 3: RHYTHM TAP ("ПЕРЕСТУК") STATE ===
  const [rhythmPhase, setRhythmPhase] = useState<RhythmPhase>('ready');
  const [rhythmRound, setRhythmRound] = useState<1 | 2>(1);
  const [rhythmPattern, setRhythmPattern] = useState<number[]>(RHYTHM_ROUND_1_PATTERNS[0]);
  const [activeBeatIdx, setActiveBeatIdx] = useState<number>(-1);
  const [playerTapCount, setPlayerTapCount] = useState<number>(0);
  const [ravenPecking, setRavenPecking] = useState<boolean>(false);
  const [rhythmRippleKey, setRhythmRippleKey] = useState<number>(0);
  const [rhythmMissQuip, setRhythmMissQuip] = useState<string>(MISS_QUIPS[0]);
  const playerTapTimesRef = useRef<number[]>([]);
  const rhythmTimersRef = useRef<number[]>([]);

  // === GAME 4: MAGPIE EYE ("СОРОЧИНЕ ОКО") STATE ===
  const [magpiePhase, setMagpiePhase] = useState<MagpiePhase>('ready');
  const [magpieTimeLeft, setMagpieTimeLeft] = useState<number>(MAGPIE_DURATION_SEC);
  const [magpieCollected, setMagpieCollected] = useState<number>(0);
  const [magpieItems, setMagpieItems] = useState<MagpieSpawn[]>([]);
  const [magpieHint, setMagpieHint] = useState<string>('');
  const [magpiePop, setMagpiePop] = useState<{ x: number; y: number; key: number } | null>(null);
  const magpieCollectedRef = useRef<number>(0);
  const magpieIdRef = useRef<number>(1);
  const magpieEndCalledRef = useRef<boolean>(false);

  const clearShellTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  const clearRhythmTimers = () => {
    rhythmTimersRef.current.forEach((id) => window.clearTimeout(id));
    rhythmTimersRef.current = [];
  };

  useEffect(() => {
    return () => {
      clearShellTimers();
      clearRhythmTimers();
    };
  }, []);

  // ==================== GAME 1: SHELLS (UNCHANGED) ====================

  const startShellRound = () => {
    clearShellTimers();
    playSoftTap();
    const target = Math.floor(Math.random() * 3);
    setBeetleShell(target);
    setPickedShell(null);
    setShellResultMsg('');
    setSlotOfShell([0, 1, 2]);
    setShellPhase('showing');

    const t1 = window.setTimeout(() => {
      setShellPhase('shuffling');
      let current: [number, number, number] = [0, 1, 2];
      const swaps = 5;
      for (let step = 0; step < swaps; step++) {
        const ts = window.setTimeout(() => {
          playSoftTap();
          const a = Math.floor(Math.random() * 3);
          let b = Math.floor(Math.random() * 3);
          while (b === a) b = Math.floor(Math.random() * 3);
          const next: [number, number, number] = [...current] as [number, number, number];
          const tmp = next[a];
          next[a] = next[b];
          next[b] = tmp;
          current = next;
          setSlotOfShell(next);
        }, 420 * step + 180);
        timersRef.current.push(ts);
      }

      const tDone = window.setTimeout(() => {
        setShellPhase('picking');
      }, 420 * swaps + 340);
      timersRef.current.push(tDone);
    }, 1150);
    timersRef.current.push(t1);
  };

  const handlePickShell = (shellIdx: number) => {
    if (shellPhase !== 'picking') return;
    setPickedShell(shellIdx);
    setShellPhase('result');
    const won = shellIdx === beetleShell;
    if (won) {
      playGameSuccess();
      setShellResultMsg(
        `Знайдено! Смарагдовий жучок справді був тут — ${ravenName} у захваті від вашої уважності.`
      );
    } else {
      playGameMiss();
      setShellResultMsg(
        `Жучок сховався під сусідньою шкаралупкою, але ${ravenName} усе одно тішиться грі!`
      );
    }
    onFinishGame({ game: 'shells', won });
  };

  // ==================== GAME 2: FOIL BALL (3-LAYER UNWRAP) ====================

  const resetFoil = () => {
    setFoilLayersLeft(3);
    setFoilLayerTaps(0);
    setFoilOutcome(null);
    setFoilShake(false);
    setFoilGlintKey(0);
  };

  const tapsNeededForLayer = foilLayersLeft === 3 ? 3 : 2;

  const triggerFoilMotion = () => {
    setFoilShake(true);
    setFoilGlintKey((k) => k + 1);
    window.setTimeout(() => setFoilShake(false), 160);
  };

  const completeOneFoilLayer = (currentLayersLeft: number) => {
    const nextLayers = currentLayersLeft - 1;
    setFoilLayersLeft(nextLayers);
    setFoilLayerTaps(0);

    if (nextLayers <= 0) {
      // Unwrapped all 3 layers! Roll surprise: 40% snack, 35% shiny_speed, 25% empty_foil
      const roll = Math.random();
      let outcome: FoilOutcome = 'empty_foil';
      let snack: 'walnut' | 'crunchy_beetle' = Math.random() < 0.5 ? 'walnut' : 'crunchy_beetle';
      if (roll < 0.4) {
        outcome = 'snack';
      } else if (roll < 0.75) {
        outcome = 'shiny_speed';
      } else {
        outcome = 'empty_foil';
      }

      setFoilOutcome(outcome);
      setFoilSnackId(snack);
      playFoilCrinkle(3);
      if (outcome === 'empty_foil') {
        playChirp(1.15);
      } else {
        playGameSuccess();
      }
      onFinishGame({
        game: 'foil_ball',
        won: true,
        foilOutcome: outcome,
        foilSnackId: snack,
      });
    } else {
      const soundLayer: 1 | 2 = nextLayers === 2 ? 1 : 2;
      playFoilCrinkle(soundLayer);
    }
  };

  const handleFoilInteract = (isSwipe: boolean) => {
    if (foilLayersLeft <= 0) return;
    triggerFoilMotion();
    if (isSwipe) {
      completeOneFoilLayer(foilLayersLeft);
      return;
    }
    const nextTaps = foilLayerTaps + 1;
    if (nextTaps >= tapsNeededForLayer) {
      completeOneFoilLayer(foilLayersLeft);
    } else {
      const soundLayer: 1 | 2 | 3 = foilLayersLeft === 3 ? 1 : foilLayersLeft === 2 ? 2 : 3;
      playFoilCrinkle(soundLayer);
      setFoilLayerTaps(nextTaps);
    }
  };

  const handleFoilPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (foilLayersLeft <= 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    foilPointerRef.current = { active: true, x: e.clientX, y: e.clientY, swiped: false };
  };

  const handleFoilPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const p = foilPointerRef.current;
    if (!p.active || p.swiped || foilLayersLeft <= 0) return;
    const dist = Math.hypot(e.clientX - p.x, e.clientY - p.y);
    if (dist >= 32) {
      p.swiped = true;
      p.active = false;
      handleFoilInteract(true);
    }
  };

  const handleFoilPointerUp = () => {
    const p = foilPointerRef.current;
    if (!p.active) return;
    p.active = false;
    if (!p.swiped) {
      handleFoilInteract(false);
    }
  };

  // ==================== GAME 3: RHYTHM TAP ("ПЕРЕСТУК") ====================

  const resetRhythm = () => {
    clearRhythmTimers();
    setRhythmPhase('ready');
    setRhythmRound(1);
    setActiveBeatIdx(-1);
    setPlayerTapCount(0);
    setRavenPecking(false);
    playerTapTimesRef.current = [];
  };

  const playRhythmPattern = useCallback((roundNum: 1 | 2) => {
    clearRhythmTimers();
    const pool = roundNum === 1 ? RHYTHM_ROUND_1_PATTERNS : RHYTHM_ROUND_2_PATTERNS;
    const pattern = pool[Math.floor(Math.random() * pool.length)];

    setRhythmRound(roundNum);
    setRhythmPattern(pattern);
    setRhythmPhase('listening');
    setActiveBeatIdx(-1);
    setPlayerTapCount(0);
    playerTapTimesRef.current = [];

    const leadIn = 420;
    pattern.forEach((offsetMs, idx) => {
      const tBeat = window.setTimeout(() => {
        playWoodTap(1.0);
        setActiveBeatIdx(idx);
        setRavenPecking(true);
        setRhythmRippleKey((k) => k + 1);
        const tLift = window.setTimeout(() => setRavenPecking(false), 150);
        rhythmTimersRef.current.push(tLift);
      }, leadIn + offsetMs);
      rhythmTimersRef.current.push(tBeat);
    });

    const lastBeat = pattern[pattern.length - 1];
    const tReady = window.setTimeout(() => {
      setActiveBeatIdx(-1);
      setRhythmPhase('repeating');
    }, leadIn + lastBeat + 480);
    rhythmTimersRef.current.push(tReady);
  }, []);

  const handlePlayerWoodTap = () => {
    if (rhythmPhase !== 'repeating') return;
    const now = performance.now();
    playWoodTap(1.15);
    setRhythmRippleKey((k) => k + 1);

    const nextTimes = [...playerTapTimesRef.current, now];
    playerTapTimesRef.current = nextTimes;
    setPlayerTapCount(nextTimes.length);

    if (nextTimes.length < rhythmPattern.length) return;

    // Evaluate intervals gently (forgiving ~270ms window so players feel clever, never punished)
    let matched = true;
    for (let i = 1; i < rhythmPattern.length; i++) {
      const expectedGap = rhythmPattern[i] - rhythmPattern[i - 1];
      const actualGap = nextTimes[i] - nextTimes[i - 1];
      const tolerance = Math.max(260, expectedGap * 0.48);
      if (Math.abs(actualGap - expectedGap) > tolerance) {
        matched = false;
        break;
      }
    }

    if (!matched) {
      playGameMiss();
      setRhythmMissQuip(MISS_QUIPS[Math.floor(Math.random() * MISS_QUIPS.length)]);
      setRhythmPhase('missed');
      onFinishGame({ game: 'rhythm_tap', won: false });
      return;
    }

    if (rhythmRound === 1) {
      playChirp(1.12);
      setRhythmPhase('round_clear');
      const tNext = window.setTimeout(() => {
        playRhythmPattern(2);
      }, 950);
      rhythmTimersRef.current.push(tNext);
    } else {
      playGameSuccess();
      setRhythmPhase('won');
      onFinishGame({ game: 'rhythm_tap', won: true });
    }
  };

  // ==================== GAME 4: MAGPIE EYE ("СОРОЧИНЕ ОКО") ====================

  const resetMagpie = () => {
    setMagpiePhase('ready');
    setMagpieTimeLeft(MAGPIE_DURATION_SEC);
    setMagpieCollected(0);
    magpieCollectedRef.current = 0;
    setMagpieItems([]);
    setMagpieHint('');
    setMagpiePop(null);
    magpieEndCalledRef.current = false;
  };

  const startMagpieGame = () => {
    playSoftTap();
    setMagpieCollected(0);
    magpieCollectedRef.current = 0;
    setMagpieTimeLeft(MAGPIE_DURATION_SEC);
    setMagpieItems([]);
    setMagpieHint('Торкайтеся блискучих дрібничок, коли вони визирають з-під листя.');
    magpieEndCalledRef.current = false;
    setMagpiePhase('playing');
  };

  useEffect(() => {
    if (activeGame !== 'magpie_eye' || magpiePhase !== 'playing') return;

    const shinyKinds: MagpieItemKind[] = ['button', 'key', 'glass', 'coin'];
    const dullKinds: MagpieItemKind[] = ['leaf', 'twig', 'pebble'];

    const spawnOne = () => {
      const now = Date.now();
      setMagpieItems((prev) => {
        const active = prev.filter((item) => item.expiresAt > now);
        if (active.length >= 4) return active;

        // ~68% chance shiny so getting 5+ in 18s is genuinely pleasant and calm
        const shiny = Math.random() < 0.68;
        const kind = shiny
          ? shinyKinds[Math.floor(Math.random() * shinyKinds.length)]
          : dullKinds[Math.floor(Math.random() * dullKinds.length)];

        // Pick a well-spaced spot away from existing items & stash corner
        let x = 16 + Math.random() * 68;
        let y = 18 + Math.random() * 54;
        for (let tries = 0; tries < 8; tries++) {
          const cx = 14 + Math.random() * 70;
          const cy = 18 + Math.random() * 54;
          const tooClose = active.some((it) => Math.hypot(it.x - cx, it.y - cy) < 22);
          if (!tooClose) {
            x = cx;
            y = cy;
            break;
          }
        }

        const lifeMs = shiny ? 2350 + Math.random() * 650 : 2600 + Math.random() * 600;
        return [
          ...active,
          {
            id: magpieIdRef.current++,
            kind,
            shiny,
            x,
            y,
            expiresAt: now + lifeMs,
          },
        ];
      });
    };

    // Spawn two gentle starter items immediately
    spawnOne();
    const spawnInterval = window.setInterval(spawnOne, 760);
    const pruneInterval = window.setInterval(() => {
      const now = Date.now();
      setMagpieItems((prev) => prev.filter((it) => it.expiresAt > now));
    }, 250);

    let secondsLeft = MAGPIE_DURATION_SEC;
    const countdownInterval = window.setInterval(() => {
      secondsLeft -= 1;
      setMagpieTimeLeft(Math.max(0, secondsLeft));
      if (secondsLeft <= 0) {
        window.clearInterval(countdownInterval);
        window.clearInterval(spawnInterval);
        window.clearInterval(pruneInterval);
        setMagpieItems([]);
        setMagpiePhase('result');
        if (!magpieEndCalledRef.current) {
          magpieEndCalledRef.current = true;
          const total = magpieCollectedRef.current;
          const won = total >= MAGPIE_TARGET;
          if (won) playGameSuccess();
          else playGameMiss();
          onFinishGameRef.current({ game: 'magpie_eye', won, score: total });
        }
      }
    }, 1000);

    return () => {
      window.clearInterval(spawnInterval);
      window.clearInterval(pruneInterval);
      window.clearInterval(countdownInterval);
    };
  }, [activeGame, magpiePhase]);

  const handleTapMagpieItem = (item: MagpieSpawn) => {
    if (magpiePhase !== 'playing') return;
    setMagpieItems((prev) => prev.filter((it) => it.id !== item.id));

    if (item.shiny) {
      const nextScore = magpieCollectedRef.current + 1;
      magpieCollectedRef.current = nextScore;
      setMagpieCollected(nextScore);
      playShinyPickup(nextScore);
      setMagpiePop({ x: item.x, y: item.y, key: Date.now() + Math.random() });
      setMagpieHint(
        nextScore >= MAGPIE_TARGET
          ? `Чудово! Уже ${nextScore} блискіток — баф «Гостре око» забезпечено!`
          : `Блискітка в купці! (${nextScore}/${MAGPIE_TARGET})`
      );
    } else {
      playDullTap();
      setMagpieHint('Тьмяний листочок — крук лише усміхнувся. Шукаємо блиск!');
    }
  };

  // Switch active tab cleanly
  const switchGame = (next: MiniGameId) => {
    clearShellTimers();
    clearRhythmTimers();
    setShellPhase('ready');
    resetFoil();
    resetRhythm();
    resetMagpie();
    setActiveGame(next);
  };

  const activeCooldownMs = getMiniGameRewardCooldownRemainingMs(state, activeGame);
  const rewardReady = activeCooldownMs === 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Спокійні ігри на горищі"
    >
      <div className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-[#ECDEC8]/15 bg-[#221C18] p-5 sm:p-6">
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="font-serif-editorial text-2xl font-semibold text-[#EFE5D5]">
              Спокійні ігри
            </h3>
            <p className="mt-0.5 text-xs text-[#A99B88]">
              Неспішна забава піднімає настрій і дарує корисні бонуси для горища.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#A99B88] transition-colors hover:bg-[#2B241F] hover:text-[#EFE5D5]"
            aria-label="Закрити ігри"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 2x2 Game Switcher */}
        <div className="mt-4 grid grid-cols-2 gap-1 rounded-xl bg-[#161210] p-1">
          {(
            [
              ['shells', 'Наперстки'],
              ['foil_ball', 'Кулька з фольги'],
              ['rhythm_tap', 'Перестук'],
              ['magpie_eye', 'Сорочине око'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => switchGame(id)}
              className={`min-h-[40px] rounded-lg px-2.5 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
                activeGame === id
                  ? 'bg-[#2B241F] text-[#EFE5D5]'
                  : 'text-[#A99B88] hover:text-[#EFE5D5]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Calm Soft-Cooldown Status Line */}
        <div className="mt-2.5 flex items-center justify-between gap-2 rounded-lg bg-[#1A1512] px-3 py-1.5 text-[11px]">
          {rewardReady ? (
            <span className="flex items-center gap-1.5 text-[#D99B43]">
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span>Особлива нагорода за гру готова</span>
            </span>
          ) : (
            <span className="flex items-center gap-1.5 text-[#A99B88] tabular-nums">
              <Clock className="h-3.5 w-3.5 shrink-0 text-[#D99B43]" />
              <span>Нагорода через {formatShortCooldown(activeCooldownMs)} · Гра для настрою відкрита</span>
            </span>
          )}
        </div>

        {/* === GAME 1: SHELL GAME (PRESERVED UNCHANGED) === */}
        {activeGame === 'shells' && (
          <div className="mt-4">
            <p className="text-sm text-[#DFD2BC]">
              {shellPhase === 'ready' &&
                'Стежте, під якою з трьох горіхових шкаралупок сховається блискучий жучок.'}
              {shellPhase === 'showing' && 'Запам’ятайте шкаралупку з жучком…'}
              {shellPhase === 'shuffling' && 'Шкаралупки тихо міняються місцями…'}
              {shellPhase === 'picking' && 'Де сховався жучок? Торкніться шкаралупки.'}
              {shellPhase === 'result' && shellResultMsg}
            </p>

            {/* Wooden attic play surface */}
            <div className="relative mt-4 h-36 rounded-xl border border-[#ECDEC8]/10 bg-[#181310] px-4">
              {[0, 1, 2].map((shellIdx) => {
                const col = slotOfShell[shellIdx];
                const leftPercent = col === 0 ? 18 : col === 1 ? 50 : 82;
                const isLifted =
                  (shellPhase === 'showing' && shellIdx === beetleShell) ||
                  (shellPhase === 'result' &&
                    (shellIdx === beetleShell || shellIdx === pickedShell));
                const hasBeetle = shellIdx === beetleShell;

                return (
                  <button
                    key={shellIdx}
                    type="button"
                    disabled={shellPhase !== 'picking'}
                    onClick={() => handlePickShell(shellIdx)}
                    style={{
                      left: `${leftPercent}%`,
                      transform: 'translateX(-50%)',
                    }}
                    className={`absolute bottom-5 flex h-24 w-20 flex-col items-center justify-end transition-all duration-300 ease-out focus-visible:outline-2 focus-visible:outline-[#D99B43] ${
                      shellPhase === 'picking'
                        ? 'cursor-pointer hover:-translate-y-1'
                        : 'cursor-default'
                    }`}
                    aria-label={`Горіхова шкаралупка ${col + 1}`}
                  >
                    {/* Hidden pixel emerald beetle */}
                    {hasBeetle && isLifted && (
                      <svg
                        viewBox="0 0 12 12"
                        shapeRendering="crispEdges"
                        className="absolute bottom-2 h-8 w-8"
                      >
                        <rect x="4" y="3" width="4" height="6" fill="#3C7A5D" />
                        <rect x="3" y="4" width="6" height="4" fill="#529E79" />
                        <rect x="5" y="4" width="2" height="3" fill="#9BD9B7" />
                        <rect x="5" y="2" width="2" height="1" fill="#234736" />
                        <rect x="2" y="5" width="1" height="1" fill="#234736" />
                        <rect x="9" y="5" width="1" height="1" fill="#234736" />
                      </svg>
                    )}

                    {/* Walnut shell dome */}
                    <svg
                      viewBox="0 0 16 12"
                      shapeRendering="crispEdges"
                      className={`relative z-10 h-14 w-16 transition-transform duration-300 ${
                        isLifted ? '-translate-y-8' : 'translate-y-0'
                      }`}
                    >
                      <rect x="5" y="1" width="6" height="2" fill="#9E6C45" />
                      <rect x="3" y="3" width="10" height="3" fill="#825634" />
                      <rect x="2" y="6" width="12" height="4" fill="#6B4428" />
                      <rect x="1" y="10" width="14" height="2" fill="#4E301B" />
                      <rect x="5" y="3" width="3" height="2" fill="#BA8559" />
                    </svg>
                  </button>
                );
              })}
            </div>

            <div className="mt-4 flex justify-end gap-2">
              {shellPhase === 'ready' || shellPhase === 'result' ? (
                <button
                  type="button"
                  onClick={startShellRound}
                  className="min-h-[44px] w-full rounded-xl bg-[#D99B43] px-4 py-2.5 text-sm font-semibold text-[#17120E] transition-transform active:scale-[0.98]"
                >
                  {shellPhase === 'ready' ? 'Почати гру' : 'Зіграти ще раз'}
                </button>
              ) : (
                <div className="w-full py-2 text-center text-xs text-[#A99B88]">
                  {shellPhase === 'picking'
                    ? 'Оберіть одну зі шкаралупок'
                    : 'Спостерігайте уважно…'}
                </div>
              )}
            </div>
          </div>
        )}

        {/* === GAME 2: 3-LAYER FOIL BALL UNWRAP === */}
        {activeGame === 'foil_ball' && (
          <div className="mt-4">
            <p className="text-sm text-[#DFD2BC]">
              {foilLayersLeft === 3 &&
                'Кулька загорнута у 3 шари фольги. Проведіть пальцем (свайп) або торкніться її кілька разів, щоб зняти зовнішній шар!'}
              {foilLayersLeft === 2 &&
                'Перший шар захрустів! Зніміть середній шар фольги — щось поблискує всередині…'}
              {foilLayersLeft === 1 &&
                'Залишився останній блискучий шар! Ще один свайп або пару тапів — і дізнаємося сюрприз.'}
              {foilLayersLeft === 0 && foilOutcome === 'snack' &&
                `Смаколик усередині! ${ravenName} знайшов ${
                  foilSnackId === 'walnut' ? 'Волоський горіх' : 'Хрусткого жука'
                } для комори.`}
              {foilLayersLeft === 0 && foilOutcome === 'shiny_speed' &&
                `Блискуча знахідка! ${ravenName} у захваті від талісмана — наступна вилазка триватиме на 15% менше.`}
              {foilLayersLeft === 0 && foilOutcome === 'empty_foil' &&
                `Усередині лише фольга, зате як вона шарудить! ${ravenName} кумедно смикає її дзьобом і смішно хрумтить.`}
            </p>

            {/* Layer Stepper */}
            <div className="mt-3 flex items-center justify-between gap-2 text-[11px] text-[#A99B88]">
              {[
                { idx: 3, label: '1. Пом’ятий' },
                { idx: 2, label: '2. Середній' },
                { idx: 1, label: '3. Блискучий' },
              ].map((step) => {
                const peeled = foilLayersLeft < step.idx;
                const current = foilLayersLeft === step.idx;
                return (
                  <div
                    key={step.idx}
                    className={`flex-1 rounded-lg border px-2 py-1 text-center transition-colors ${
                      peeled
                        ? 'border-[#6E8F6A]/40 bg-[#1B221A] text-[#9BD9B7]'
                        : current
                          ? 'border-[#D99B43]/50 bg-[#2B241F] text-[#EFE5D5]'
                          : 'border-[#ECDEC8]/8 bg-[#181310] text-[#7C6F60]'
                    }`}
                  >
                    {step.label}
                  </div>
                );
              })}
            </div>

            {/* Interactive Foil Unwrap Stage */}
            <div
              onPointerDown={handleFoilPointerDown}
              onPointerMove={handleFoilPointerMove}
              onPointerUp={handleFoilPointerUp}
              onPointerCancel={handleFoilPointerUp}
              className={`relative mt-3 flex h-44 select-none touch-none flex-col items-center justify-center overflow-hidden rounded-xl border border-[#ECDEC8]/12 bg-[#181310] ${
                foilLayersLeft > 0 ? 'cursor-pointer' : 'cursor-default'
              }`}
            >
              {/* Subtle wooden surface strip */}
              <div className="absolute inset-x-0 bottom-0 h-8 bg-[#261C15]" />

              {/* Metallic pixel glint burst on crinkle */}
              {foilGlintKey > 0 && foilLayersLeft > 0 && (
                <div
                  key={foilGlintKey}
                  className="pointer-events-none absolute inset-0 flex items-center justify-center"
                >
                  <svg viewBox="0 0 40 40" shapeRendering="crispEdges" className="h-32 w-32 animate-ping opacity-50">
                    <rect x="6" y="8" width="2" height="2" fill="#FFF2C6" />
                    <rect x="32" y="10" width="2" height="2" fill="#E3EDF5" />
                    <rect x="10" y="30" width="2" height="2" fill="#F0C66E" />
                    <rect x="30" y="28" width="2" height="2" fill="#FFF2C6" />
                  </svg>
                </div>
              )}

              {/* Layer 3: Outer crumpled matte foil */}
              {foilLayersLeft === 3 && (
                <div className={`relative z-10 transition-transform duration-150 ${foilShake ? 'scale-95 -rotate-6' : 'scale-100'}`}>
                  <svg viewBox="0 0 24 24" shapeRendering="crispEdges" className="h-24 w-24">
                    <rect x="7" y="4" width="10" height="16" fill="#6F7982" />
                    <rect x="5" y="6" width="14" height="12" fill="#8B96A1" />
                    <rect x="4" y="8" width="16" height="8" fill="#9AA6B2" />
                    {/* Crumpled dark creases */}
                    <rect x="7" y="7" width="4" height="2" fill="#59626B" />
                    <rect x="12" y="10" width="5" height="2" fill="#59626B" />
                    <rect x="8" y="14" width="6" height="2" fill="#636C75" />
                    {/* Bright foil highlights */}
                    <rect x="8" y="5" width="3" height="2" fill="#D4DEE8" />
                    <rect x="6" y="10" width="2" height="3" fill="#C4D0DB" />
                    <rect x="14" y="7" width="2" height="2" fill="#E6EFF7" />
                    <rect x="14" y="13" width="3" height="2" fill="#C4D0DB" />
                  </svg>
                </div>
              )}

              {/* Layer 2: Middle half-unfolded silver foil */}
              {foilLayersLeft === 2 && (
                <div className={`relative z-10 transition-transform duration-150 ${foilShake ? 'scale-95 rotate-6' : 'scale-100'}`}>
                  <svg viewBox="0 0 24 24" shapeRendering="crispEdges" className="h-24 w-24">
                    {/* Unfolded outer foil petals */}
                    <rect x="2" y="11" width="5" height="6" fill="#7D8894" />
                    <rect x="17" y="11" width="5" height="6" fill="#7D8894" />
                    <rect x="3" y="12" width="3" height="2" fill="#B5C1CC" />
                    <rect x="18" y="12" width="3" height="2" fill="#B5C1CC" />
                    {/* Middle brighter core */}
                    <rect x="7" y="5" width="10" height="14" fill="#AAB6C2" />
                    <rect x="6" y="7" width="12" height="10" fill="#C2CDD8" />
                    <rect x="8" y="6" width="4" height="2" fill="#F2F7FA" />
                    <rect x="13" y="10" width="3" height="2" fill="#818D99" />
                    <rect x="8" y="13" width="3" height="2" fill="#E6EFF7" />
                    <rect x="15" y="7" width="2" height="2" fill="#FFF3C8" />
                  </svg>
                </div>
              )}

              {/* Layer 1: Inner gleaming silver-gold core */}
              {foilLayersLeft === 1 && (
                <div className={`relative z-10 transition-transform duration-150 ${foilShake ? 'scale-105 -rotate-3' : 'scale-100'}`}>
                  <svg viewBox="0 0 24 24" shapeRendering="crispEdges" className="h-24 w-24">
                    {/* Wide opened foil petals resting on table */}
                    <rect x="1" y="14" width="7" height="5" fill="#8B96A1" />
                    <rect x="16" y="14" width="7" height="5" fill="#8B96A1" />
                    <rect x="3" y="15" width="4" height="2" fill="#D4DEE8" />
                    <rect x="17" y="15" width="4" height="2" fill="#D4DEE8" />
                    {/* Gleaming inner silver-gold wrap */}
                    <rect x="8" y="6" width="8" height="12" fill="#D7E2EC" />
                    <rect x="7" y="8" width="10" height="8" fill="#EFF6FC" />
                    <rect x="9" y="8" width="4" height="3" fill="#FFF8DC" />
                    <rect x="11" y="11" width="3" height="2" fill="#F0C66E" />
                    {/* Corner pixel glints */}
                    <rect x="5" y="5" width="2" height="2" fill="#F0C66E" />
                    <rect x="17" y="5" width="2" height="2" fill="#FFF3C8" />
                  </svg>
                </div>
              )}

              {/* Layer 0: Unwrapped Surprise Reveal! */}
              {foilLayersLeft === 0 && (
                <div className="relative z-10 flex flex-col items-center gap-2">
                  {foilOutcome === 'snack' && (
                    <div className="flex h-20 w-20 items-center justify-center rounded-2xl border border-[#D99B43]/40 bg-[#261E17]">
                      <FoodSprite foodId={foilSnackId} size={52} />
                    </div>
                  )}
                  {foilOutcome === 'shiny_speed' && (
                    <div className="flex h-20 w-20 items-center justify-center rounded-2xl border border-[#D99B43]/45 bg-[#261E17]">
                      <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className="h-14 w-14">
                        <rect x="4" y="3" width="8" height="10" fill="#B57B2C" />
                        <rect x="3" y="5" width="10" height="6" fill="#D99B43" />
                        <rect x="5" y="4" width="6" height="8" fill="#F0C66E" />
                        <rect x="6" y="5" width="2" height="2" fill="#FFF8DC" />
                        <rect x="2" y="2" width="2" height="2" fill="#FFF3C8" />
                        <rect x="13" y="3" width="1" height="2" fill="#FFF3C8" />
                        <rect x="12" y="12" width="2" height="1" fill="#F0C66E" />
                      </svg>
                    </div>
                  )}
                  {foilOutcome === 'empty_foil' && (
                    <div className="flex h-20 w-24 items-center justify-center rounded-2xl border border-[#ECDEC8]/15 bg-[#221C18]">
                      {/* Playful pixel raven tugging a silver foil ribbon */}
                      <svg viewBox="0 0 22 16" shapeRendering="crispEdges" className="h-16 w-20">
                        <rect x="9" y="3" width="6" height="5" fill="#1D2230" />
                        <rect x="6" y="5" width="3" height="2" fill="#46454F" />
                        <rect x="10" y="4" width="2" height="2" fill="#E09B3D" />
                        <rect x="10" y="8" width="8" height="6" fill="#1D2230" />
                        <rect x="12" y="9" width="5" height="4" fill="#354566" />
                        <rect x="17" y="12" width="3" height="2" fill="#12151F" />
                        {/* Crinkled foil ribbon in beak */}
                        <rect x="2" y="6" width="4" height="2" fill="#C9D3DC" />
                        <rect x="1" y="8" width="3" height="2" fill="#EFF6FC" />
                        <rect x="4" y="7" width="2" height="2" fill="#9AA6B2" />
                      </svg>
                    </div>
                  )}
                  <span className="text-xs font-medium text-[#D99B43]">
                    {foilOutcome === 'snack' &&
                      (rewardReady
                        ? `+1 ${foilSnackId === 'walnut' ? 'Волоський горіх' : 'Хрусткий жук'} у коморі`
                        : 'Смачний сюрприз! (+Настрій)')}
                    {foilOutcome === 'shiny_speed' &&
                      (rewardReady
                        ? 'Баф: наступна вилазка швидша на 15%'
                        : 'Блискучий талісман! (+Настрій)')}
                    {foilOutcome === 'empty_foil' && 'Хруст-хруст! (+Настрій і шанс на слово)'}
                  </span>
                </div>
              )}

              {/* Tap progress dots when peeling */}
              {foilLayersLeft > 0 && (
                <div className="absolute bottom-2 z-10 flex items-center gap-1.5 text-[11px] text-[#A99B88]">
                  <span>Свайп або тап ({foilLayerTaps}/{tapsNeededForLayer})</span>
                </div>
              )}
            </div>

            <div className="mt-4">
              {foilLayersLeft > 0 ? (
                <button
                  type="button"
                  onClick={() => handleFoilInteract(false)}
                  className="min-h-[44px] w-full rounded-xl bg-[#D99B43] px-4 py-2.5 text-sm font-semibold text-[#17120E] transition-transform active:scale-[0.98]"
                >
                  Розгорнути шар фольги
                </button>
              ) : (
                <button
                  type="button"
                  onClick={resetFoil}
                  className="min-h-[44px] w-full rounded-xl bg-[#D99B43] px-4 py-2.5 text-sm font-semibold text-[#17120E] transition-transform active:scale-[0.98]"
                >
                  Згорнути нову кульку
                </button>
              )}
            </div>
          </div>
        )}

        {/* === GAME 3: RHYTHM TAP ("ПЕРЕСТУК") === */}
        {activeGame === 'rhythm_tap' && (
          <div className="mt-4">
            <p className="text-sm text-[#DFD2BC]">
              {rhythmPhase === 'ready' &&
                `${ravenName} вистукає дзьобом короткий ритм по дерев’яному підвіконню (2 раунди). Послухайте й повторіть його тапами!`}
              {rhythmPhase === 'listening' &&
                `Раунд ${rhythmRound} із 2 · Прислухайтеся, як ${ravenName} стукає дзьобом…`}
              {rhythmPhase === 'repeating' &&
                `Раунд ${rhythmRound} із 2 · Ваша черга! Повторіть ${rhythmPattern.length} удари по дереву.`}
              {rhythmPhase === 'round_clear' &&
                `Точно в такт! ${ravenName} киває й готує другий, трохи довший ритм…`}
              {rhythmPhase === 'won' &&
                (hasWildMate && rewardReady
                  ? `Бездоганний перестук! ${ravenName} у захваті, ловить нові слова, а дика пара вражена (+5% довіри)!`
                  : `Бездоганний перестук! ${ravenName} гордо підіймає крила й уважно запам’ятовує нові звуки.`)}
              {rhythmPhase === 'missed' && rhythmMissQuip}
            </p>

            {/* Wooden Attic Windowsill Stage */}
            <button
              type="button"
              disabled={rhythmPhase !== 'repeating'}
              onClick={handlePlayerWoodTap}
              className={`relative mt-4 flex h-40 w-full flex-col items-center justify-center overflow-hidden rounded-xl border text-left transition-colors ${
                rhythmPhase === 'repeating'
                  ? 'cursor-pointer border-[#D99B43]/50 bg-[#1B1511] active:bg-[#251D17]'
                  : 'cursor-default border-[#ECDEC8]/10 bg-[#181310]'
              }`}
            >
              {/* Wood plank sill at bottom */}
              <div className="absolute inset-x-0 bottom-0 h-11 border-t border-[#4E3625] bg-gradient-to-b from-[#3A271B] to-[#261911]" />

              {/* Warm ripple rings on wood sill */}
              {rhythmRippleKey > 0 && (
                <div
                  key={rhythmRippleKey}
                  className="pointer-events-none absolute bottom-6 left-1/2 -translate-x-1/2"
                >
                  <span className="block h-14 w-28 animate-ping rounded-full border-2 border-[#D99B43]/70 opacity-60" />
                </div>
              )}

              {/* Pixel Raven perched on windowsill */}
              <div
                className={`relative z-10 mb-2 transition-transform duration-150 ${
                  ravenPecking
                    ? 'translate-y-2 rotate-12'
                    : rhythmPhase === 'missed'
                      ? '-rotate-12'
                      : rhythmPhase === 'won'
                        ? '-translate-y-2'
                        : ''
                }`}
              >
                <svg viewBox="0 0 18 16" shapeRendering="crispEdges" className="h-16 w-18">
                  <rect x="6" y="3" width="6" height="5" fill="#1D2230" />
                  <rect x="12" y="5" width="4" height="2" fill="#46454F" />
                  <rect x="10" y="4" width="2" height="2" fill="#E09B3D" />
                  <rect x="4" y="8" width="8" height="6" fill="#1D2230" />
                  <rect x="5" y="9" width="5" height="4" fill="#354566" />
                  <rect x="1" y="12" width="3" height="2" fill="#12151F" />
                  <rect x="7" y="14" width="1" height="2" fill="#594F47" />
                  <rect x="10" y="14" width="1" height="2" fill="#594F47" />
                </svg>
              </div>

              {/* Beat indicator dots */}
              <div className="relative z-10 flex items-center gap-2.5">
                {rhythmPattern.map((_, idx) => {
                  const litListening = rhythmPhase === 'listening' && idx <= activeBeatIdx;
                  const litRepeating =
                    (rhythmPhase === 'repeating' && idx < playerTapCount) ||
                    rhythmPhase === 'round_clear' ||
                    rhythmPhase === 'won';
                  return (
                    <span
                      key={idx}
                      className={`h-3 w-3 rounded-full border transition-all duration-150 ${
                        litListening || litRepeating
                          ? 'scale-110 border-[#FFF3C8] bg-[#D99B43]'
                          : 'border-[#ECDEC8]/25 bg-[#14110F]'
                      }`}
                    />
                  );
                })}
              </div>

              {rhythmPhase === 'repeating' && (
                <span className="absolute bottom-2.5 z-10 text-xs font-medium text-[#D99B43]">
                  Тапайте сюди по підвіконню!
                </span>
              )}
            </button>

            <div className="mt-4">
              {rhythmPhase === 'ready' || rhythmPhase === 'won' || rhythmPhase === 'missed' ? (
                <button
                  type="button"
                  onClick={() => playRhythmPattern(1)}
                  className="min-h-[44px] w-full rounded-xl bg-[#D99B43] px-4 py-2.5 text-sm font-semibold text-[#17120E] transition-transform active:scale-[0.98]"
                >
                  {rhythmPhase === 'ready' ? 'Послухати ритм' : 'Зіграти ще раз'}
                </button>
              ) : (
                <div className="py-2 text-center text-xs text-[#A99B88]">
                  {rhythmPhase === 'listening'
                    ? 'Слухайте уважно…'
                    : rhythmPhase === 'round_clear'
                      ? 'Чудово! Готуємо раунд 2…'
                      : `Удари: ${playerTapCount} / ${rhythmPattern.length}`}
                </div>
              )}
            </div>
          </div>
        )}

        {/* === GAME 4: MAGPIE EYE ("СОРОЧИНЕ ОКО") === */}
        {activeGame === 'magpie_eye' && (
          <div className="mt-4">
            <p className="text-sm text-[#DFD2BC]">
              {magpiePhase === 'ready' &&
                `За ${MAGPIE_DURATION_SEC} секунд спокійно зберіть щонайменше ${MAGPIE_TARGET} блискучих предметів серед листя на столі, щоб активувати «Гостре око» на наступну вилазку.`}
              {magpiePhase === 'playing' && (magpieHint || 'Шукайте теплі блискітки на столі…')}
              {magpiePhase === 'result' &&
                (magpieCollected >= MAGPIE_TARGET
                  ? `Зібрано ${magpieCollected} блискіток! ${ravenName} склав їх у купку й отримав «Гостре око» для наступної вилазки.`
                  : `Зібрано ${magpieCollected} із ${MAGPIE_TARGET} блискіток. Без поспіху — ${ravenName} усе одно тішиться пошукам!`)}
            </p>

            {/* Status bar */}
            <div className="mt-3 flex items-center justify-between text-xs tabular-nums">
              <span className="flex items-center gap-1.5 font-medium text-[#EFE5D5]">
                <Eye className="h-3.5 w-3.5 text-[#D99B43]" />
                <span>
                  Блискітки: {magpieCollected} / {MAGPIE_TARGET}
                </span>
              </span>
              <span className="text-[#A99B88]">Час: {magpieTimeLeft} с</span>
            </div>

            {/* Dark Aged Wooden Attic Table Arena */}
            <div className="relative mt-2.5 h-52 select-none overflow-hidden rounded-xl border border-[#ECDEC8]/12 bg-gradient-to-b from-[#1E1712] via-[#19130F] to-[#14100D]">
              {/* Subtle horizontal dark wood plank seams */}
              <div className="pointer-events-none absolute inset-x-0 top-1/3 h-px bg-[#ECDEC8]/5" />
              <div className="pointer-events-none absolute inset-x-0 top-2/3 h-px bg-[#ECDEC8]/5" />

              {/* Decorative ambient dim leaves in corners */}
              <svg
                viewBox="0 0 12 12"
                shapeRendering="crispEdges"
                className="pointer-events-none absolute top-2 left-3 h-7 w-7 opacity-35"
              >
                <rect x="3" y="3" width="5" height="4" fill="#3B2D21" />
                <rect x="4" y="2" width="4" height="6" fill="#4A3829" />
              </svg>
              <svg
                viewBox="0 0 12 12"
                shapeRendering="crispEdges"
                className="pointer-events-none absolute bottom-3 left-4 h-7 w-7 opacity-30"
              >
                <rect x="2" y="7" width="8" height="2" fill="#3B2D21" />
                <rect x="5" y="5" width="3" height="2" fill="#4A3829" />
              </svg>

              {/* Spawned tabletop items */}
              {magpieItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleTapMagpieItem(item)}
                  style={{
                    left: `${item.x}%`,
                    top: `${item.y}%`,
                    transform: 'translate(-50%, -50%)',
                  }}
                  className="absolute flex h-12 w-12 items-center justify-center rounded-xl transition-transform duration-150 hover:scale-110 active:scale-90"
                  aria-label={item.shiny ? 'Блискуча дрібничка' : 'Тьмяний предмет'}
                >
                  {renderMagpieSprite(item.kind)}
                  {item.shiny && (
                    <span className="pointer-events-none absolute top-1 right-1 h-2 w-2 animate-pulse rounded-full bg-[#FFF3C8] shadow-[0_0_6px_#F0C66E]" />
                  )}
                </button>
              ))}

              {/* Sparkle pop feedback */}
              {magpiePop && (
                <div
                  key={magpiePop.key}
                  style={{
                    left: `${magpiePop.x}%`,
                    top: `${magpiePop.y}%`,
                    transform: 'translate(-50%, -50%)',
                  }}
                  className="pointer-events-none absolute text-xs font-bold text-[#F0C66E] animate-ping"
                >
                  ✦
                </div>
              )}

              {/* Raven's collected shiny pile in bottom-right corner */}
              <div className="pointer-events-none absolute right-2.5 bottom-2 flex items-center gap-1 rounded-lg border border-[#ECDEC8]/10 bg-[#14110F]/85 px-2 py-1 text-[10px] text-[#D99B43] tabular-nums">
                <span>Купка:</span>
                <span>{magpieCollected}</span>
              </div>

              {magpiePhase === 'ready' && (
                <div className="absolute inset-0 flex items-center justify-center bg-[#14110F]/40">
                  <span className="rounded-lg border border-[#ECDEC8]/12 bg-[#221C18]/90 px-3 py-1.5 text-xs text-[#DFD2BC]">
                    Натисніть «Почати пошук» нижче
                  </span>
                </div>
              )}
            </div>

            <div className="mt-4">
              {magpiePhase === 'ready' || magpiePhase === 'result' ? (
                <button
                  type="button"
                  onClick={startMagpieGame}
                  className="min-h-[44px] w-full rounded-xl bg-[#D99B43] px-4 py-2.5 text-sm font-semibold text-[#17120E] transition-transform active:scale-[0.98]"
                >
                  {magpiePhase === 'ready' ? 'Почати пошук' : 'Зіграти ще раз'}
                </button>
              ) : (
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#14110F]">
                  <div
                    className="h-full rounded-full bg-[#D99B43] transition-all duration-1000 linear"
                    style={{ width: `${(magpieTimeLeft / MAGPIE_DURATION_SEC) * 100}%` }}
                  />
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
