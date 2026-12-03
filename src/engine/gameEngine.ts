import {
  DRINK_ITEMS,
  DRINK_MAP,
  EXPEDITION_ZONES,
  FEATHER_SHEEN_META,
  FOOD_ITEMS,
  FOOD_MAP,
  LIFE_STAGES,
  MATE_VARIATION_MAP,
  MATE_VARIATIONS,
  STAGE_MAP,
  SUGGESTED_RAVEN_NAMES,
  TEMPERAMENTS,
} from '../data/gameCatalog';
import { RAVEN_NOTES_BY_PERSONALITY, WHISPER_MOOD_MAP } from '../data/atticLetters';
import {
  MIMICRY_WORDS,
  PERSONALITY_LIST,
  PERSONALITY_MAP,
  QUIRK_LIST,
  TOUCH_ZONE_LABELS,
} from '../data/mimicryWords';
import { TRINKET_MAP, TRINKETS } from '../data/trinkets';
import { getMoonPhaseInfo } from '../utils/moonPhase';
import {
  AccessoryId,
  DrinkId,
  DynastyRecord,
  EyeColor,
  FeatherSheen,
  FoodId,
  GameState,
  LearnedWord,
  LifeStage,
  MateVariationId,
  MemoryPhoto,
  MimicryCategory,
  MiniGameFinishPayload,
  MiniGameId,
  NestMaterialId,
  PantryState,
  PersonalityId,
  PetZone,
  QuirkId,
  RavenActiveBuffs,
  RavenGenetics,
  RavenNote,
  RavenPreferences,
  RavenState,
  RoomDecorId,
  Temperament,
  TouchPreferenceZone,
  TrinketDefinition,
  WhisperEntry,
  WhisperMoodId,
  WindowViewId,
} from '../types/game';

const STORAGE_KEY = 'horyshche_kruka_state_v1';
const STATE_VERSION = 6;
export const MAX_MEMORY_ALBUM = 24;

export const MATE_FEED_COOLDOWN_MS = 4 * 60 * 60 * 1000; // 4 hours real time
export const WINDOW_FORAGE_COOLDOWN_MS = 3 * 60 * 60 * 1000; // 3 hours real time
export const WEATHER_COLLECT_COOLDOWN_MS = 3 * 60 * 60 * 1000; // 3 hours real time
export const PET_MOOD_COOLDOWN_MS = 30 * 1000; // 30s gentle cooldown on mood stat gain
export const MINI_GAME_REWARD_COOLDOWN_MS = 90 * 60 * 1000; // 1.5h soft cooldown for tangible mini-game bonuses

const VALID_WINDOW_VIEWS: WindowViewId[] = [
  'old_town',
  'pine_forest',
  'night_lighthouse',
  'misty_mountains',
  'starry_observatory',
  'botanical_greenhouse',
];

const VALID_ROOM_DECORS: RoomDecorId[] = [
  'candles',
  'old_books',
  'warm_garland',
  'dried_herbs_bundle',
  'hot_tea_cup',
  'dreamcatcher',
  'brass_spyglass',
  'cozy_rug',
  'stained_glass_sun',
  'wall_clock',
];

const EYE_COLORS: EyeColor[] = ['amber', 'ice-blue', 'violet', 'dark-brown'];
export const FEATHER_SHEENS: FeatherSheen[] = [
  'classic-black',
  'midnight-blue',
  'emerald',
  'purple',
  'white-tips',
  'ash-gray',
  'milky-white',
  'mother-of-pearl',
];

const FEATHER_SHEEN_WEIGHTS: { id: FeatherSheen; weight: number }[] = [
  { id: 'classic-black', weight: 22 },
  { id: 'midnight-blue', weight: 20 },
  { id: 'emerald', weight: 15 },
  { id: 'purple', weight: 14 },
  { id: 'white-tips', weight: 12 }, // Fixed so white-tips realistically drops!
  { id: 'ash-gray', weight: 9 },
  { id: 'mother-of-pearl', weight: 4.5 }, // Rare natural oil-slick pearl sheen
  { id: 'milky-white', weight: 3.5 }, // Rare warm ivory-white plumage
];

const VALID_ACCESSORIES: AccessoryId[] = [
  'knitted_scarf',
  'copper_ring',
  'key_pendant',
  'tiny_satchel',
  'berry_wreath',
  'tiny_monocle',
  'moon_brooch',
  'knitted_beret',
  'lavender_sprig',
  'fluffy_crest',
  'antique_bowtie',
  'firefly_lantern_charm',
];

const VALID_PERSONALITIES: PersonalityId[] = PERSONALITY_LIST.map((p) => p.id);
const VALID_QUIRKS: QuirkId[] = QUIRK_LIST.map((q) => q.id);
const FAVORITE_TOUCH_POOL: ('head_neck' | 'back_wing' | 'beak')[] = [
  'head_neck',
  'back_wing',
  'beak',
];
const SENSITIVE_TOUCH_POOL: TouchPreferenceZone[] = [
  'back_wing',
  'beak',
  'belly',
  'crest_crown',
  'feet_tail',
];

const SWEET_FOODS: FoodId[] = ['berries', 'dried_fig', 'honey_rusk'];
const HERBAL_TEAS: DrinkId[] = [
  'chamomile_tea',
  'rosehip_tea',
  'mint_brew',
  'linden_honey_tea',
  'rowan_elixir',
];

function generateVoicePitch(): number {
  return Number((0.85 + Math.random() * 0.35).toFixed(2));
}

function generateTouchPreferences(): {
  favoriteTouchZone: 'head_neck' | 'back_wing' | 'beak';
  sensitiveTouchZone: TouchPreferenceZone;
} {
  const favoriteTouchZone = pickRandom(FAVORITE_TOUCH_POOL);
  const sensitiveCandidates = SENSITIVE_TOUCH_POOL.filter((z) => z !== favoriteTouchZone);
  return {
    favoriteTouchZone,
    sensitiveTouchZone: pickRandom(sensitiveCandidates),
  };
}

function generateVocabCap(): number {
  return 6 + Math.floor(Math.random() * 3); // 6..8 words per generation
}

function resolveRainEngine(override: GameState['settings']['rainOverride'], now: number): boolean {
  if (override === 'rain') return true;
  if (override === 'clear') return false;
  const bucket = Math.floor(now / (1000 * 60 * 60 * 2));
  return (bucket * 17 + 3) % 10 < 2;
}

function resolveHourPhase(
  override: GameState['settings']['skyOverride'],
  now: number
): 'dawn' | 'day' | 'sunset' | 'night' {
  if (override !== 'auto') return override;
  const h = new Date(now).getHours();
  if (h >= 5 && h < 8) return 'dawn';
  if (h >= 8 && h < 17) return 'day';
  if (h >= 17 && h < 20) return 'sunset';
  return 'night';
}

function tryLearnWord(
  raven: RavenState,
  candidates: { word: string; source: MimicryCategory }[],
  baseChance: number,
  now = Date.now(),
  force = false
): { vocabulary: LearnedWord[]; learnedWord: LearnedWord | null } {
  const current = raven.vocabulary ?? [];
  const cap = Math.max(6, Math.min(8, raven.vocabCap ?? 8));
  if (!force && (raven.stage === 'egg' || current.length >= cap)) {
    return { vocabulary: current, learnedWord: null };
  }

  let chance = baseChance;
  if (raven.quirk === 'keen_listener') chance *= 1.65;
  if (raven.personality === 'musician') chance *= 1.35;
  chance = Math.min(0.92, chance);

  if (!force && Math.random() > chance) {
    return { vocabulary: current, learnedWord: null };
  }

  const knownSet = new Set(current.map((entry) => entry.word));
  const unseen = candidates.filter((c) => !knownSet.has(c.word));
  if (unseen.length === 0) {
    return { vocabulary: current, learnedWord: null };
  }

  const chosen = pickRandom(unseen);
  const learnedWord: LearnedWord = {
    word: chosen.word,
    source: chosen.source,
    learnedAt: now,
  };

  return {
    vocabulary: [...current, learnedWord],
    learnedWord,
  };
}

function pickWeightedFeatherSheen(): FeatherSheen {
  const total = FEATHER_SHEEN_WEIGHTS.reduce((sum, item) => sum + item.weight, 0);
  let r = Math.random() * total;
  for (const item of FEATHER_SHEEN_WEIGHTS) {
    r -= item.weight;
    if (r <= 0) return item.id;
  }
  return 'classic-black';
}

export interface ProvisionDrop {
  kind: 'food' | 'drink';
  id: FoodId | DrinkId;
  name: string;
  qty: number;
}

export function createStarterPantry(): PantryState {
  return {
    foods: {
      berries: 2,
      earthworms: 2,
      walnut: 2,
      cheese: 2,
      apple_slice: 2,
      quail_egg: 2,
    },
    drinks: {
      rainwater: 2,
      chamomile_tea: 2,
    },
  };
}

export function getFoodQty(state: GameState, foodId: FoodId): number {
  if (FOOD_MAP[foodId]?.unlimited) return Infinity;
  return Math.max(0, Math.floor(state.pantry?.foods?.[foodId] ?? 0));
}

export function getDrinkQty(state: GameState, drinkId: DrinkId): number {
  if (DRINK_MAP[drinkId]?.unlimited) return Infinity;
  return Math.max(0, Math.floor(state.pantry?.drinks?.[drinkId] ?? 0));
}

function clamp(val: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, val));
}

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function getDayKey(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

export function generatePreferences(): RavenPreferences {
  const foods = FOOD_ITEMS.map((f) => f.id);
  const favFood = pickRandom(foods);
  const disFood = pickRandom(foods.filter((f) => f !== favFood));

  const drinks = DRINK_ITEMS.map((d) => d.id);
  const favDrink = pickRandom(drinks);
  const disDrink = pickRandom(drinks.filter((d) => d !== favDrink));

  return {
    favoriteFood: favFood,
    dislikedFood: disFood,
    favoriteDrink: favDrink,
    dislikedDrink: disDrink,
    discoveredFoods: [],
    discoveredDrinks: [],
  };
}

export function pickMateVariation(ownSheen: FeatherSheen): MateVariationId {
  const contrasting = MATE_VARIATIONS.filter((m) => m.featherSheen !== ownSheen);
  const pool = contrasting.length > 0 ? contrasting : MATE_VARIATIONS;
  return pickRandom(pool).id;
}

export function inheritGenetics(
  parent?: RavenGenetics,
  mateVariationId?: MateVariationId
): RavenGenetics {
  if (!parent) {
    return {
      eyeColor: pickRandom(EYE_COLORS),
      featherSheen: pickWeightedFeatherSheen(),
      temperament: pickRandom(TEMPERAMENTS),
    };
  }
  const mate = mateVariationId ? MATE_VARIATION_MAP[mateVariationId] : null;
  const eyeRoll = Math.random();
  const eyeColor =
    eyeRoll < 0.42
      ? parent.eyeColor
      : mate && eyeRoll < 0.82
        ? mate.eyeColor
        : pickRandom(EYE_COLORS);

  const sheenRoll = Math.random();
  const featherSheen =
    sheenRoll < 0.42
      ? parent.featherSheen
      : mate && sheenRoll < 0.78
        ? mate.featherSheen
        : pickWeightedFeatherSheen();

  const temperament = Math.random() < 0.5 ? parent.temperament : pickRandom(TEMPERAMENTS);
  return { eyeColor, featherSheen, temperament };
}

export function createNewRaven(
  generation: number,
  parentGenetics?: RavenGenetics,
  now = Date.now(),
  parentMateId?: MateVariationId,
  inheritedWord?: LearnedWord | null
): RavenState {
  const genetics = inheritGenetics(parentGenetics, parentMateId);
  const defaultName = SUGGESTED_RAVEN_NAMES[(generation - 1) % SUGGESTED_RAVEN_NAMES.length];
  const touchPrefs = generateTouchPreferences();
  const personality = pickRandom(VALID_PERSONALITIES);
  const quirk = pickRandom(VALID_QUIRKS);

  return {
    id: `raven-${generation}-${now}`,
    name: defaultName,
    hasChosenName: false,
    generation,
    createdAt: now,
    stage: 'egg',
    ageHours: 0,
    stageHours: 0,
    stats: {
      hunger: 76,
      thirst: 78,
      cleanliness: 92,
      mood: 84,
      energy: 90,
    },
    genetics,
    equippedAccessories: [],
    preferences: generatePreferences(),
    careProfile: {
      forestMeals: 0,
      scholarCare: 0,
      expeditionsCompleted: 0,
      hygieneActs: 0,
      petActs: 0,
      lullabiesPlayed: 0,
    },
    eggCare: {
      warmth: 45,
      clean: 70,
      lullabies: 0,
    },
    mateAffection: 0,
    mateVisiting: false,
    mateVariationId: pickMateVariation(genetics.featherSheen),
    lastMateFeedAt: 0,
    lastPetMoodAt: 0,
    messCount: 0,
    isSleeping: false,
    lastInteractionAt: now,
    lastThought:
      'У теплому гнізді тихо лежить плямисте яйце. Погладьте шкаралупу пальцем, щоб зігріти.',
    personality,
    quirk,
    favoriteTouchZone: touchPrefs.favoriteTouchZone,
    sensitiveTouchZone: touchPrefs.sensitiveTouchZone,
    discoveredFavoriteZone: false,
    discoveredSensitiveZone: false,
    voicePitch: generateVoicePitch(),
    vocabulary: inheritedWord
      ? [{ ...inheritedWord, learnedAt: now, inherited: true }]
      : [],
    vocabCap: generateVocabCap(),
    activeBuffs: {},
  };
}

export function createInitialGameState(now = Date.now()): GameState {
  return {
    version: STATE_VERSION,
    lastUpdatedAt: now,
    currentRaven: createNewRaven(1, undefined, now),
    expedition: null,
    expeditionsTodayCount: 0,
    expeditionDayKey: getDayKey(now),
    collectedTrinkets: {},
    shelfOrder: [],
    pantry: createStarterPantry(),
    lastWindowForageAt: 0,
    lastWeatherCollectAt: { rain: 0, dawn: 0 },
    lastMiniGameRewardAt: {},
    equippedNest: 'twigs',
    equippedRoom: ['candles'],
    equippedWindowView: 'old_town',
    activeRelicId: null,
    dynastyHistory: [],
    foragingTrip: {
      active: false,
      hoursAway: 0,
      returnedNote: '',
    },
    memoryAlbum: [],
    whisperJournal: [],
    lastWhisperBonusDayKey: '',
    pendingNote: null,
    ravenNotes: [],
    nextNoteDueAt: now + (12 + Math.random() * 6) * 60 * 60 * 1000,
    settings: {
      soundEnabled: true,
      testModeEnabled: false,
      skyOverride: 'auto',
      rainOverride: 'auto',
      ambientAudioEnabled: false,
      ambientVolume: 0.45,
    },
  };
}

export function getActiveRelicBonus(state: GameState) {
  if (!state.activeRelicId) return null;
  const trinket = TRINKET_MAP[state.activeRelicId];
  return trinket ? trinket.relicBonus : null;
}

export function computeRavenTitle(raven: RavenState): string {
  const c = raven.careProfile;
  if (c.expeditionsCompleted >= 6 && c.expeditionsCompleted >= c.forestMeals / 2) {
    return 'Збирач таємниць';
  }
  if (c.forestMeals >= c.scholarCare + 3 && c.forestMeals >= 4) {
    return 'Лісовий мисливець';
  }
  if (c.scholarCare >= c.forestMeals + 2 && c.scholarCare >= 3) {
    return 'Міський філософ';
  }
  if (c.petActs + c.lullabiesPlayed >= 8) {
    return 'Хранитель тиші';
  }
  if (c.hygieneActs >= 6) {
    return 'Охайний вартовий горища';
  }
  switch (raven.genetics.temperament) {
    case 'мрійливий':
      return 'Споглядач хмар';
    case 'допитливий':
      return 'Слідопит дахів';
    case 'ніжний':
      return 'Тепле крило';
    case 'незалежний':
      return 'Вільний вітер';
    default:
      return 'Дитя сутінків';
  }
}

export function getNextStage(stage: LifeStage): LifeStage | null {
  const idx = LIFE_STAGES.findIndex((s) => s.id === stage);
  if (idx < 0 || idx >= LIFE_STAGES.length - 1) return null;
  return LIFE_STAGES[idx + 1].id;
}

function evolveStageIfReady(raven: RavenState): { raven: RavenState; evolvedTo: LifeStage | null } {
  const def = STAGE_MAP[raven.stage];
  const next = getNextStage(raven.stage);
  if (!next) return { raven, evolvedTo: null };
  if (raven.stageHours < def.durationHours) return { raven, evolvedTo: null };

  const nextRaven: RavenState = {
    ...raven,
    stage: next,
    stageHours: Math.max(0, raven.stageHours - def.durationHours),
  };

  if (raven.stage === 'egg' && next === 'hatchling') {
    let temp: Temperament = raven.genetics.temperament;
    if (raven.eggCare.lullabies >= 2) temp = 'мрійливий';
    else if (raven.eggCare.warmth >= 80 && raven.eggCare.clean >= 80) temp = 'ніжний';
    else if (raven.eggCare.warmth >= 70) temp = 'спокійний';
    else temp = 'незалежний';

    const pMeta = PERSONALITY_MAP[nextRaven.personality];
    const inheritedWord = nextRaven.vocabulary.find((w) => w.inherited)?.word;
    nextRaven.genetics = { ...raven.genetics, temperament: temp };
    nextRaven.lastThought = inheritedWord
      ? `Тріск! Визирнув скуйовджений дзьобик (${pMeta.name}). Малюк уже тихо повторює родинне слово «${inheritedWord}»!`
      : `Тріск! Із шкаралупи визирнув скуйовджений дзьобик — схоже, росте справжній «${pMeta.name}»!`;
  } else if (next === 'fledgling') {
    nextRaven.lastThought =
      'Крильця зміцніли! Я вже підстрибую до підвіконня й мрію про першу вилазку.';
  } else if (next === 'young') {
    nextRaven.lastThought =
      'Пір’я набуло глибокого полиску. Час дослідити далекі дахи та береги!';
  } else if (next === 'adult') {
    nextRaven.mateVisiting = true;
    nextRaven.lastThought =
      'Мої крила розправляються легко й тихо. За вікном часом з’являється знайомий силует іншого крука.';
  }

  return { raven: nextRaven, evolvedTo: next };
}

export function simulateElapsedHours(
  state: GameState,
  elapsedHours: number,
  now = Date.now()
): { state: GameState; evolvedTo: LifeStage | null } {
  if (elapsedHours <= 0.001) {
    return {
      state: { ...state, lastUpdatedAt: now },
      evolvedTo: null,
    };
  }

  const nextState: GameState = { ...state, lastUpdatedAt: now };
  const todayKey = getDayKey(now);
  if (nextState.expeditionDayKey !== todayKey) {
    nextState.expeditionDayKey = todayKey;
    nextState.expeditionsTodayCount = 0;
  }

  const raven = { ...nextState.currentRaven };
  const stats = { ...raven.stats };
  const relic = getActiveRelicBonus(nextState);

  if (elapsedHours >= 48 && raven.stage !== 'egg') {
    raven.stats = {
      hunger: 32,
      thirst: 36,
      cleanliness: 40,
      mood: 38,
      energy: 65,
    };
    raven.messCount = Math.min(3, Math.max(raven.messCount, 2));
    raven.isSleeping = false;
    raven.lastThought =
      'Я скучив, трохи настовбурчив пір’я й літав самостійно по сусідніх горищах. Пригостиш мене чимось смачним?';

    const shouldDropNote =
      !nextState.pendingNote &&
      (raven.stage === 'fledgling' || raven.stage === 'young' || raven.stage === 'adult');

    return {
      state: {
        ...nextState,
        currentRaven: raven,
        pendingNote: shouldDropNote
          ? createRavenNote(raven, nextState.ravenNotes ?? [], now)
          : nextState.pendingNote ?? null,
        nextNoteDueAt: shouldDropNote
          ? now + (12 + Math.random() * 6) * 60 * 60 * 1000
          : nextState.nextNoteDueAt,
        foragingTrip: {
          active: true,
          hoursAway: Math.round(elapsedHours),
          returnedNote: `Минуло близько ${Math.round(elapsedHours)} год. Поки вас не було, ${raven.name} вирушив на самостійну прогулянку, щоб не нудьгувати. Дайте будь-яке частування, і все знову стане затишно.`,
        },
      },
      evolvedTo: null,
    };
  }

  if (nextState.foragingTrip.active) {
    return { state: nextState, evolvedTo: null };
  }

  const eggCareSpeed =
    raven.stage === 'egg' ? (raven.eggCare.warmth >= 70 ? 1.15 : 0.9) : 1;
  raven.ageHours += elapsedHours;
  raven.stageHours += elapsedHours * eggCareSpeed;

  if (raven.stage === 'egg') {
    raven.eggCare = {
      ...raven.eggCare,
      warmth: clamp(raven.eggCare.warmth - elapsedHours * 2.2, 18, 100),
      clean: clamp(raven.eggCare.clean - elapsedHours * 1.4, 25, 100),
    };
  } else {
    const skyPhase = resolveHourPhase(nextState.settings.skyOverride, now);
    const isRaining = resolveRainEngine(nextState.settings.rainOverride, now);
    const localHour = new Date(now).getHours();
    const isNightHour = localHour >= 22 || localHour < 6 || skyPhase === 'night';
    const isGoldenHour = skyPhase === 'dawn' || skyPhase === 'sunset';

    let hungerRate =
      5.2 * (relic?.type === 'slow_hunger' ? 1 - relic.value : 1);
    if (raven.quirk === 'window_gazer' && isGoldenHour) {
      hungerRate *= 0.75;
    }

    const thirstRate = 5.6;
    const cleanRate = 3.6;

    let moodRate =
      4.4 * (relic?.type === 'mood_calm' ? 1 - relic.value : 1);
    if (raven.personality === 'explorer' && !nextState.expedition) {
      moodRate *= 1.22; // Explorers get restless faster without flights
    }
    if (raven.personality === 'homebody') {
      const decorComfort = Math.min(0.24, nextState.equippedRoom.length * 0.04);
      moodRate *= 1 - decorComfort; // Homebodies thrive in cozy decorated attics
    }
    if (raven.personality === 'collector' && raven.messCount >= 2) {
      moodRate *= 1.18; // Collectors dislike messy nests
    }

    stats.hunger = clamp(stats.hunger - elapsedHours * hungerRate, 12, 100);
    stats.thirst = clamp(stats.thirst - elapsedHours * thirstRate, 12, 100);
    stats.cleanliness = clamp(stats.cleanliness - elapsedHours * cleanRate, 15, 100);

    // Rain Child quirk gently lifts mood during rain; Window Gazer enjoys golden hours
    if (raven.quirk === 'rain_child' && isRaining) {
      stats.mood = clamp(stats.mood + elapsedHours * 3.2, 15, 100);
    } else {
      const goldenLift = raven.quirk === 'window_gazer' && isGoldenHour ? 1.5 : 0;
      stats.mood = clamp(stats.mood - elapsedHours * Math.max(0.5, moodRate - goldenLift), 15, 100);
    }

    const sleepGainRate = raven.quirk === 'sleepyhead' ? 6.5 * 1.45 : 6.5;
    let awakeEnergyDrain = 4.2;
    if (raven.personality === 'musician') awakeEnergyDrain *= 0.82;
    if (raven.quirk === 'night_watch' && isNightHour) awakeEnergyDrain *= 0.55;

    if (
      raven.isSleeping ||
      raven.stage === 'hatchling' ||
      (isNightHour && raven.quirk !== 'night_watch')
    ) {
      stats.energy = clamp(stats.energy + elapsedHours * sleepGainRate, 25, 100);
    } else {
      stats.energy = clamp(stats.energy - elapsedHours * awakeEnergyDrain, 18, 100);
    }

    raven.isSleeping =
      raven.quirk === 'night_watch'
        ? stats.energy < 22
        : isNightHour || stats.energy < 26;

    const messStepHours = raven.personality === 'trickster' ? 4 : 6;
    if (elapsedHours >= messStepHours && raven.messCount < 3) {
      const added = Math.min(3 - raven.messCount, Math.floor(elapsedHours / messStepHours));
      raven.messCount += added;
    }

    if (raven.stage === 'adult') {
      raven.mateVisiting =
        raven.mateAffection >= 100 ||
        stats.mood >= 45 ||
        Math.sin(now / 1800000) > -0.2;
    }

    raven.stats = stats;
  }

  const evolved = evolveStageIfReady(raven);
  nextState.currentRaven = evolved.raven;

  // Autonomous windowsill note from fledgling stage onward (every 12–18h or after 6h+ break)
  const canLeaveNote =
    evolved.raven.stage === 'fledgling' ||
    evolved.raven.stage === 'young' ||
    evolved.raven.stage === 'adult';
  if (canLeaveNote && !nextState.pendingNote) {
    const dueAt = nextState.nextNoteDueAt ?? 0;
    if (elapsedHours >= 6 || (dueAt > 0 && now >= dueAt)) {
      nextState.pendingNote = createRavenNote(
        evolved.raven,
        nextState.ravenNotes ?? [],
        now
      );
      nextState.nextNoteDueAt = now + (12 + Math.random() * 6) * 60 * 60 * 1000;
    } else if (dueAt === 0) {
      nextState.nextNoteDueAt = now + (12 + Math.random() * 6) * 60 * 60 * 1000;
    }
  }

  return { state: nextState, evolvedTo: evolved.evolvedTo };
}

export function syncRealTime(state: GameState, now = Date.now()): {
  state: GameState;
  evolvedTo: LifeStage | null;
} {
  const elapsedMs = Math.max(0, now - state.lastUpdatedAt);
  const elapsedHours = elapsedMs / (1000 * 60 * 60);
  if (elapsedHours < 0.01) {
    return { state, evolvedTo: null };
  }
  return simulateElapsedHours(state, elapsedHours, now);
}

// ==================== EGG & CARE ACTIONS ====================

export function warmEgg(state: GameState, gentleRub = false): GameState {
  const raven = state.currentRaven;
  if (raven.stage !== 'egg') return state;
  const warmth = clamp(raven.eggCare.warmth + (gentleRub ? 9 : 18));
  const thoughts = [
    'Шкаралупа ледь помітно ворухнулася у відповідь на тепло ваших долонь.',
    'Усередині яйця чути тихий стукіт — маленьке серце заспокоюється.',
    'Тепло свічки й ваша ласка огортають гніздечко м’яким затишком.',
  ];
  return {
    ...state,
    lastUpdatedAt: Date.now(),
    currentRaven: {
      ...raven,
      stageHours: raven.stageHours + (gentleRub ? 0.25 : 0.6),
      eggCare: { ...raven.eggCare, warmth },
      lastInteractionAt: Date.now(),
      lastThought: pickRandom(thoughts),
    },
  };
}

export function cleanEgg(state: GameState): GameState {
  const raven = state.currentRaven;
  if (raven.stage !== 'egg') return state;
  return {
    ...state,
    lastUpdatedAt: Date.now(),
    currentRaven: {
      ...raven,
      eggCare: { ...raven.eggCare, clean: clamp(raven.eggCare.clean + 24) },
      careProfile: {
        ...raven.careProfile,
        hygieneActs: raven.careProfile.hygieneActs + 1,
      },
      lastInteractionAt: Date.now(),
      lastThought:
        'Ви обережно протерли плямисту шкаралупу м’якою тканиною — вона аж засяяла.',
    },
  };
}

export function singEggLullaby(state: GameState): GameState {
  const raven = state.currentRaven;
  if (raven.stage !== 'egg') return state;
  return {
    ...state,
    lastUpdatedAt: Date.now(),
    currentRaven: {
      ...raven,
      stageHours: raven.stageHours + 0.8,
      eggCare: {
        ...raven.eggCare,
        warmth: clamp(raven.eggCare.warmth + 8),
        lullabies: raven.eggCare.lullabies + 1,
      },
      careProfile: {
        ...raven.careProfile,
        lullabiesPlayed: raven.careProfile.lullabiesPlayed + 1,
      },
      lastInteractionAt: Date.now(),
      lastThought:
        'Тиха колискова розлилася по горищу. Яйце спить спокійно, вбираючи лагідний ритм.',
    },
  };
}

// ==================== FEEDING, DRINKING & PANTRY ====================

export function canRavenEat(state: GameState): boolean {
  if (state.foragingTrip.active) return true;
  return state.currentRaven.stats.hunger < 90;
}

export function canRavenDrink(state: GameState): boolean {
  if (state.foragingTrip.active) return true;
  return state.currentRaven.stats.thirst < 90;
}

export function feedRaven(state: GameState, foodId: FoodId): {
  state: GameState;
  reaction: 'favorite' | 'disliked' | 'neutral' | 'full' | 'empty';
  message: string;
  learnedWord: LearnedWord | null;
} {
  const food = FOOD_MAP[foodId];
  const raven = { ...state.currentRaven };

  // Anti-spam fullness check (>= 90% hunger -> polite head shake, no food consumed!)
  if (!canRavenEat(state)) {
    const refusals = [
      'Дякую, я вже наївся! Животик повний, можна просто посидіти біля вікна.',
      'Щиро дякую, але я вже ситий — залиш цей смаколик на пізніше.',
      'Крук ввічливо покрутив головою: «Я вже наївся, та дуже ціную твою турботу».',
    ];
    const message = pickRandom(refusals);
    return {
      state: {
        ...state,
        lastUpdatedAt: Date.now(),
        currentRaven: {
          ...raven,
          lastInteractionAt: Date.now(),
          lastThought: message,
        },
      },
      reaction: 'full',
      message,
      learnedWord: null,
    };
  }

  // Pantry check
  const qty = getFoodQty(state, foodId);
  if (!food.unlimited && qty <= 0) {
    return {
      state,
      reaction: 'empty',
      message: `У коморі скінчилися запаси «${food.name}».`,
      learnedWord: null,
    };
  }

  const nextPantryFoods = { ...state.pantry.foods };
  if (!food.unlimited) {
    nextPantryFoods[foodId] = Math.max(0, qty - 1);
  }

  const stats = { ...raven.stats };
  const prefs = { ...raven.preferences };
  const profile = { ...raven.careProfile };

  let reaction: 'favorite' | 'disliked' | 'neutral' = 'neutral';
  let moodBonus = food.moodGain;
  let hungerBonus = food.hungerGain;
  let message = `${raven.name} із задоволенням склював «${food.name.toLowerCase()}».`;

  if (raven.stage === 'hatchling' && !food.softForHatchling) {
    hungerBonus = Math.round(food.hungerGain * 0.65);
    moodBonus = 2;
    message = `Пташеняті ще трохи твердо, але воно старанно дзьобнуло «${food.name.toLowerCase()}». М’які крихти, ягоди чи черв’ячки смакують краще.`;
  } else if (foodId === prefs.favoriteFood) {
    reaction = 'favorite';
    moodBonus += 12;
    hungerBonus += 6;
    if (!prefs.discoveredFoods.includes(foodId)) {
      prefs.discoveredFoods = [...prefs.discoveredFoods, foodId];
    }
    message = `Очі спалахнули захватом! «${food.name}» — улюблений смаколик, який ${raven.name} готовий їсти щодня.`;
  } else if (foodId === prefs.dislikedFood) {
    reaction = 'disliked';
    moodBonus = -4;
    hungerBonus = Math.round(food.hungerGain * 0.6);
    if (!prefs.discoveredFoods.includes(foodId)) {
      prefs.discoveredFoods = [...prefs.discoveredFoods, foodId];
    }
    message = `${raven.name} кумедно скривився й відклав «${food.name.toLowerCase()}» на край гнізда — схоже, це зовсім не до смаку.`;
  } else if (!prefs.discoveredFoods.includes(foodId)) {
    prefs.discoveredFoods = [...prefs.discoveredFoods, foodId];
  }

  // Personality & Quirk effects on feeding
  if (raven.personality === 'philosopher' && reaction !== 'disliked') {
    if (food.unlimited) {
      moodBonus = Math.max(1, Math.round(moodBonus * 0.5));
      if (reaction === 'neutral') {
        message = `${raven.name} поважно дзьобнув «${food.name.toLowerCase()}» — просто, та думки філософа прагнуть витонченіших смаків.`;
      }
    } else {
      moodBonus = Math.round(moodBonus * 1.35);
    }
  }
  if (raven.quirk === 'sweet_tooth' && SWEET_FOODS.includes(foodId) && moodBonus > 0) {
    moodBonus *= 2;
    if (reaction === 'neutral') {
      message = `Ласун у захваті! Солодкі «${food.name.toLowerCase()}» підняли настрій удвічі сильніше.`;
    }
  }

  stats.hunger = clamp(stats.hunger + hungerBonus);
  stats.mood = clamp(stats.mood + moodBonus);
  stats.energy = clamp(stats.energy + food.energyGain);

  if (food.category === 'forest') profile.forestMeals += 1;
  if (food.category === 'scholar') profile.scholarCare += 1;

  // Contextual mimicry word learning from food & home life
  const foodWords: { word: string; source: MimicryCategory }[] = [
    { word: 'смачно!', source: 'home' },
    { word: 'моє!', source: 'home' },
    { word: 'ховай!', source: 'home' },
  ];
  if (foodId === 'walnut' || foodId === 'sweet_acorn' || foodId === 'crunchy_beetle') {
    foodWords.push({ word: 'хрум!', source: 'home' }, { word: 'горіх!', source: 'home' });
  } else if (foodId === 'cheese') {
    foodWords.push({ word: 'сир?', source: 'home' });
  } else if (foodId === 'berries') {
    foodWords.push({ word: 'ягідка', source: 'home' });
  } else if (foodId === 'river_fish' || foodId === 'river_snail') {
    foodWords.push({ word: 'рибка!', source: 'river' });
  }

  const now = Date.now();
  const mimic = tryLearnWord(raven, foodWords, 0.2, now);

  if (state.foragingTrip.active) {
    message = `${raven.name} пригладив скуйовджене пір’я, прийняв частування й затишно вмостився на своєму підвіконні.`;
  }

  return {
    state: {
      ...state,
      lastUpdatedAt: now,
      pantry: {
        ...state.pantry,
        foods: nextPantryFoods,
      },
      foragingTrip: { active: false, hoursAway: 0, returnedNote: '' },
      currentRaven: {
        ...raven,
        stats,
        preferences: prefs,
        careProfile: profile,
        vocabulary: mimic.vocabulary,
        isSleeping: false,
        lastInteractionAt: now,
        lastThought: message,
      },
    },
    reaction,
    message,
    learnedWord: mimic.learnedWord,
  };
}

export function giveDrink(state: GameState, drinkId: DrinkId): {
  state: GameState;
  reaction: 'favorite' | 'disliked' | 'neutral' | 'full' | 'empty';
  message: string;
  learnedWord: LearnedWord | null;
} {
  const drink = DRINK_MAP[drinkId];
  const raven = { ...state.currentRaven };

  if (!canRavenDrink(state)) {
    const refusals = [
      'Дякую, я вже напився! Спраги зовсім немає.',
      'Крук тихо хитнув головою: «Водичка чудова, але я вже втамував спрагу».',
    ];
    const message = pickRandom(refusals);
    return {
      state: {
        ...state,
        lastUpdatedAt: Date.now(),
        currentRaven: {
          ...raven,
          lastInteractionAt: Date.now(),
          lastThought: message,
        },
      },
      reaction: 'full',
      message,
      learnedWord: null,
    };
  }

  const qty = getDrinkQty(state, drinkId);
  if (!drink.unlimited && qty <= 0) {
    return {
      state,
      reaction: 'empty',
      message: `У коморі скінчився напій «${drink.name}».`,
      learnedWord: null,
    };
  }

  const nextPantryDrinks = { ...state.pantry.drinks };
  if (!drink.unlimited) {
    nextPantryDrinks[drinkId] = Math.max(0, qty - 1);
  }

  const stats = { ...raven.stats };
  const prefs = { ...raven.preferences };

  let reaction: 'favorite' | 'disliked' | 'neutral' = 'neutral';
  let moodBonus = drink.moodGain;
  let thirstBonus = drink.thirstGain;
  let energyBonus = drink.energyGain;
  let message = `${raven.name} зробив кілька дрібних ковтків: «${drink.name}» освіжає.`;

  if (drinkId === prefs.favoriteDrink) {
    reaction = 'favorite';
    moodBonus += 10;
    thirstBonus += 8;
    if (!prefs.discoveredDrinks.includes(drinkId)) {
      prefs.discoveredDrinks = [...prefs.discoveredDrinks, drinkId];
    }
    message = `${raven.name} задоволено струснув дзьобом — «${drink.name}» виявився улюбленим напоєм!`;
  } else if (drinkId === prefs.dislikedDrink) {
    reaction = 'disliked';
    moodBonus = -3;
    thirstBonus = Math.round(drink.thirstGain * 0.65);
    if (!prefs.discoveredDrinks.includes(drinkId)) {
      prefs.discoveredDrinks = [...prefs.discoveredDrinks, drinkId];
    }
    message = `${raven.name} обережно пригубив «${drink.name.toLowerCase()}» і відвернув голову — інший напій сподобався б більше.`;
  } else if (!prefs.discoveredDrinks.includes(drinkId)) {
    prefs.discoveredDrinks = [...prefs.discoveredDrinks, drinkId];
  }

  // Personality & quirk drink bonuses
  const isHerbalTea = HERBAL_TEAS.includes(drinkId);
  if (raven.quirk === 'tea_soul' && isHerbalTea && reaction !== 'disliked') {
    moodBonus += 8;
    energyBonus += 8;
    if (reaction === 'neutral') {
      message = `Теплий аромат «${drink.name.toLowerCase()}» розлив горищем справжній спокій — чайна душа розквітла.`;
    }
  }
  if (raven.quirk === 'sweet_tooth' && drinkId === 'linden_honey_tea' && moodBonus > 0) {
    moodBonus *= 2;
  }
  if (raven.personality === 'musician' && isHerbalTea && moodBonus > 0) {
    moodBonus = Math.round(moodBonus * 1.35);
  }

  stats.thirst = clamp(stats.thirst + thirstBonus);
  stats.mood = clamp(stats.mood + moodBonus);
  stats.energy = clamp(stats.energy + energyBonus);

  // Contextual mimicry word learning from drinks & weather
  const drinkWords: { word: string; source: MimicryCategory }[] = [];
  if (isHerbalTea) {
    drinkWords.push(
      { word: 'чай', source: 'home' },
      { word: 'тепло', source: 'home' },
      { word: 'свічка', source: 'home' }
    );
  } else if (drinkId === 'rainwater') {
    drinkWords.push({ word: 'кап-кап', source: 'weather' }, { word: 'дощик', source: 'weather' });
  } else if (drinkId === 'morning_dew') {
    drinkWords.push({ word: 'роса', source: 'weather' }, { word: 'світанок', source: 'weather' });
  } else {
    drinkWords.push({ word: 'смачно!', source: 'home' }, { word: 'тепло', source: 'home' });
  }
  const now = Date.now();
  const mimic = tryLearnWord(raven, drinkWords, 0.2, now);

  return {
    state: {
      ...state,
      lastUpdatedAt: now,
      pantry: {
        ...state.pantry,
        drinks: nextPantryDrinks,
      },
      foragingTrip: { active: false, hoursAway: 0, returnedNote: '' },
      currentRaven: {
        ...raven,
        stats,
        preferences: prefs,
        vocabulary: mimic.vocabulary,
        isSleeping: false,
        lastInteractionAt: now,
        lastThought: message,
      },
    },
    reaction,
    message,
    learnedWord: mimic.learnedWord,
  };
}

// ==================== WINDOW FORAGE & WEATHER GATHERING ====================

export function forageNearWindow(
  state: GameState,
  now = Date.now()
): { state: GameState; found: ProvisionDrop | null; cooldownMs: number } {
  const remaining = state.lastWindowForageAt + WINDOW_FORAGE_COOLDOWN_MS - now;
  if (remaining > 0) {
    return { state, found: null, cooldownMs: remaining };
  }

  const pick: FoodId = Math.random() < 0.52 ? 'berries' : 'earthworms';
  const doubleChance = state.currentRaven.quirk === 'window_gazer' ? 0.8 : 0.5;
  const qty = Math.random() < doubleChance ? 2 : 1;
  const current = state.pantry.foods[pick] ?? 0;

  return {
    state: {
      ...state,
      lastUpdatedAt: now,
      lastWindowForageAt: now,
      pantry: {
        ...state.pantry,
        foods: {
          ...state.pantry.foods,
          [pick]: current + qty,
        },
      },
      currentRaven: {
        ...state.currentRaven,
        lastThought: `На підвіконні та гілці біля вікна знайшлося +${qty} порц. «${FOOD_MAP[pick].name}»!`,
      },
    },
    found: { kind: 'food', id: pick, name: FOOD_MAP[pick].name, qty },
    cooldownMs: 0,
  };
}

export function collectWeatherDrink(
  state: GameState,
  kind: 'rain' | 'dawn',
  now = Date.now()
): { state: GameState; found: ProvisionDrop | null; cooldownMs: number; learnedWord: LearnedWord | null } {
  const lastAt = state.lastWeatherCollectAt[kind] ?? 0;
  const remaining = lastAt + WEATHER_COLLECT_COOLDOWN_MS - now;
  if (remaining > 0) {
    return { state, found: null, cooldownMs: remaining, learnedWord: null };
  }

  const drinkId: DrinkId = kind === 'rain' ? 'rainwater' : 'morning_dew';
  const qty = 2;
  const current = state.pantry.drinks[drinkId] ?? 0;

  const weatherWords: { word: string; source: MimicryCategory }[] =
    kind === 'rain'
      ? [
          { word: 'кап-кап', source: 'weather' },
          { word: 'дощик', source: 'weather' },
          { word: 'віхола', source: 'weather' },
        ]
      : [
          { word: 'роса', source: 'weather' },
          { word: 'світанок', source: 'weather' },
          { word: 'добрий ранок', source: 'weather' },
          { word: 'промінь', source: 'weather' },
        ];
  const mimic = tryLearnWord(state.currentRaven, weatherWords, 0.32, now);

  return {
    state: {
      ...state,
      lastUpdatedAt: now,
      lastWeatherCollectAt: {
        ...state.lastWeatherCollectAt,
        [kind]: now,
      },
      pantry: {
        ...state.pantry,
        drinks: {
          ...state.pantry.drinks,
          [drinkId]: current + qty,
        },
      },
      currentRaven: {
        ...state.currentRaven,
        vocabulary: mimic.vocabulary,
        lastThought:
          kind === 'rain'
            ? 'Керамічна мисочка наповнилася чистою дощовою водою (+2 порції у комору).'
            : 'Ви зібрали прозорі краплі світанкової роси (+2 порції у комору).',
      },
    },
    found: { kind: 'drink', id: drinkId, name: DRINK_MAP[drinkId].name, qty },
    cooldownMs: 0,
    learnedWord: mimic.learnedWord,
  };
}

// ==================== HYGIENE, SLEEP, MULTI-ZONE PETTING ====================

export function performHygiene(
  state: GameState,
  action: 'bath' | 'brush' | 'clean_nest'
): GameState {
  const raven = { ...state.currentRaven };
  const stats = { ...raven.stats };
  const profile = { ...raven.careProfile };
  let thought = raven.lastThought;

  if (action === 'bath') {
    stats.cleanliness = clamp(stats.cleanliness + 30);
    stats.mood = clamp(stats.mood + 10);
    stats.energy = clamp(stats.energy - 4);
    profile.hygieneActs += 1;
    thought =
      'Бризки прохолодної води розлетілися по підвіконню — пір’я тепер чисте й пахне дощем.';
  } else if (action === 'brush') {
    stats.cleanliness = clamp(stats.cleanliness + 18);
    const brushMood = raven.personality === 'musician' ? 16 : 12;
    stats.mood = clamp(stats.mood + brushMood);
    profile.hygieneActs += 1;
    thought =
      'М’який гребінець розгладив кожну пір’їнку. Крук примружив очі від задоволення.';
  } else {
    stats.cleanliness = clamp(stats.cleanliness + 20);
    stats.mood = clamp(stats.mood + 6);
    raven.messCount = 0;
    profile.hygieneActs += 1;
    thought = 'Гніздечко знову чисте й охайне — можна затишно вмоститися.';
  }

  return {
    ...state,
    lastUpdatedAt: Date.now(),
    currentRaven: {
      ...raven,
      stats,
      careProfile: profile,
      isSleeping: false,
      lastInteractionAt: Date.now(),
      lastThought: thought,
    },
  };
}

const ZONE_THOUGHTS: Record<PetZone, string[]> = {
  head_neck: [
    'Ммм, ще за вушком…',
    'Як тепло… Крук блаженно примружив очі й розпушив пір’я на горлі.',
    'Тихе муркотливе покрякування наповнило горище спокоєм.',
    'Крук нахилив голову під вашу руку, підставляючи шийку.',
  ],
  back_wing: [
    'Крук розслаблено присів і тихо поправив крило під вашим дотиком.',
    'Спинка тепла й гладенька — птах спокійно відпочиває.',
    'М’який дотик по крилу заспокоює краще за тихий дощ за вікном.',
  ],
  beak: [
    'Клац! Це точно не горішок?',
    'Крук грайливо «прикусив» ваш палець кінчиком дзьоба й хитро глянув.',
    'Клац-клац! Перевіряю, чи не сховалося там зернятко.',
  ],
  feet_tail: [
    'Ей, лоскотно! Кар!',
    'Лапи не чіпати! — крук кумедно підстрибнув і поправив хвіст.',
    'Кар! Хвіст — це святе, він мені ще для польотів потрібен!',
  ],
  belly: [
    'Я не пухкий, це просто зимове пір’я…',
    'Ой, животик теплий… Крук смішно надувся в пухнасту кульку.',
    'Тс-с, крук трохи засоромився, але муркотить від задоволення.',
  ],
  crest_crown: [
    'Агов, зачіску зіпсуєш!',
    'Моя корона з пір’їнок! — крук гордо настовбурчив чубчик.',
    'Маківка кумедно розпушилася — справжній господар горища!',
  ],
};

export function petRavenZone(
  state: GameState,
  zone: PetZone,
  now = Date.now()
): {
  state: GameState;
  gainedMood: boolean;
  zoneAffinity: 'favorite' | 'sensitive' | 'normal';
  newlyDiscoveredZone: 'favorite' | 'sensitive' | null;
  learnedWord: LearnedWord | null;
} {
  const raven = state.currentRaven;
  if (raven.stage === 'egg') {
    return {
      state: warmEgg(state, true),
      gainedMood: false,
      zoneAffinity: 'normal',
      newlyDiscoveredZone: null,
      learnedWord: null,
    };
  }

  const moodByZone: Record<PetZone, number> = {
    head_neck: 8,
    back_wing: 5,
    belly: 5,
    beak: 3,
    crest_crown: 3,
    feet_tail: 0, // Ticklish funny reaction — mood NEVER drops!
  };

  const isFavorite = zone === raven.favoriteTouchZone;
  const isSensitive = zone === raven.sensitiveTouchZone;
  const zoneAffinity: 'favorite' | 'sensitive' | 'normal' = isFavorite
    ? 'favorite'
    : isSensitive
      ? 'sensitive'
      : 'normal';

  let discoveredFavoriteZone = raven.discoveredFavoriteZone;
  let discoveredSensitiveZone = raven.discoveredSensitiveZone;
  let newlyDiscoveredZone: 'favorite' | 'sensitive' | null = null;

  if (isFavorite && !discoveredFavoriteZone) {
    discoveredFavoriteZone = true;
    newlyDiscoveredZone = 'favorite';
  }
  if (isSensitive && !discoveredSensitiveZone) {
    discoveredSensitiveZone = true;
    newlyDiscoveredZone = 'sensitive';
  }

  let rawGain = moodByZone[zone];
  if (isFavorite) rawGain += 5;
  if (isSensitive) rawGain = Math.min(rawGain, 1);
  if (raven.personality === 'homebody' && rawGain > 0) {
    rawGain = Math.round(rawGain * 1.5) + (state.equippedRoom.length >= 2 ? 1 : 0);
  }

  const offCooldown = now - (raven.lastPetMoodAt ?? 0) >= PET_MOOD_COOLDOWN_MS;
  const applyGain = rawGain > 0 && offCooldown ? rawGain : 0;

  const pMeta = PERSONALITY_MAP[raven.personality];
  let thought =
    Math.random() < 0.34 && pMeta.petFlavor.length > 0
      ? pickRandom(pMeta.petFlavor)
      : pickRandom(ZONE_THOUGHTS[zone]);

  if (newlyDiscoveredZone === 'favorite') {
    thought = `Відкриття! «${TOUCH_ZONE_LABELS[zone]}» — найулюбленіша зона ласки для ${raven.name}! Крук аж розтанув від ніжності.`;
  } else if (newlyDiscoveredZone === 'sensitive') {
    thought = `Ой-ой! Виявляється, «${TOUCH_ZONE_LABELS[zone]}» — особливо чутливе й лоскітне місце у ${raven.name}!`;
  } else if (isFavorite && Math.random() < 0.45) {
    thought = `Саме сюди! ${raven.name} блаженно примружив очі, коли ви погладили його улюблене місце.`;
  }

  // Contextual mimicry from petting, attic decor, weather & time of day
  const candidates: { word: string; source: MimicryCategory }[] = [
    { word: 'ще!', source: 'home' },
    { word: 'тепло', source: 'home' },
    { word: 'гніздо', source: 'home' },
  ];
  if (state.equippedRoom.includes('candles')) {
    candidates.push({ word: 'свічка', source: 'home' });
  }
  if (state.equippedRoom.includes('old_books')) {
    candidates.push({ word: 'книжка', source: 'home' });
  }
  if (state.equippedRoom.includes('hot_tea_cup')) {
    candidates.push({ word: 'чай', source: 'home' });
  }
  if (resolveRainEngine(state.settings.rainOverride, now)) {
    candidates.push({ word: 'кап-кап', source: 'weather' }, { word: 'дощик', source: 'weather' });
  }
  const skyPhase = resolveHourPhase(state.settings.skyOverride, now);
  if (skyPhase === 'dawn') {
    candidates.push({ word: 'добрий ранок', source: 'weather' }, { word: 'світанок', source: 'weather' });
  } else if (skyPhase === 'sunset') {
    candidates.push({ word: 'сутінки', source: 'weather' }, { word: 'промінь', source: 'weather' });
  } else if (skyPhase === 'night') {
    candidates.push({ word: 'добраніч', source: 'weather' }, { word: 'ніч', source: 'weather' });
    if (Math.random() < 0.14) {
      candidates.push({ word: pickRandom(MIMICRY_WORDS.mystical), source: 'mystical' });
    }
  }

  const mimic = tryLearnWord(raven, candidates, applyGain > 0 ? 0.16 : 0.04, now);

  return {
    state: {
      ...state,
      lastUpdatedAt: now,
      currentRaven: {
        ...raven,
        stats: {
          ...raven.stats,
          mood: clamp(raven.stats.mood + applyGain),
        },
        careProfile: {
          ...raven.careProfile,
          petActs: raven.careProfile.petActs + (applyGain > 0 ? 1 : 0),
        },
        discoveredFavoriteZone,
        discoveredSensitiveZone,
        vocabulary: mimic.vocabulary,
        lastPetMoodAt: applyGain > 0 ? now : raven.lastPetMoodAt,
        lastInteractionAt: now,
        lastThought: thought,
      },
    },
    gainedMood: applyGain > 0,
    zoneAffinity,
    newlyDiscoveredZone,
    learnedWord: mimic.learnedWord,
  };
}

export function petRaven(state: GameState): GameState {
  return petRavenZone(state, 'head_neck').state;
}

export function toggleSleep(state: GameState): GameState {
  const raven = state.currentRaven;
  if (raven.stage === 'egg') return state;
  const sleeping = !raven.isSleeping;
  const now = Date.now();
  const sleepWords: { word: string; source: MimicryCategory }[] = [
    { word: 'спати…', source: 'home' },
    { word: 'добраніч', source: 'weather' },
    { word: 'гніздо', source: 'home' },
    { word: 'ніч', source: 'weather' },
  ];
  const mimic = sleeping ? tryLearnWord(raven, sleepWords, 0.16, now) : { vocabulary: raven.vocabulary, learnedWord: null };
  return {
    ...state,
    lastUpdatedAt: now,
    currentRaven: {
      ...raven,
      isSleeping: sleeping,
      vocabulary: mimic.vocabulary,
      stats: {
        ...raven.stats,
        energy: sleeping
          ? clamp(raven.stats.energy + (raven.quirk === 'sleepyhead' ? 14 : 8))
          : raven.stats.energy,
      },
      lastThought: sleeping
        ? 'Крук сховав дзьоб під крило й поринув у тихий сон.'
        : 'Птах солодко потягнувся крилами й знову готовий до спілкування.',
    },
  };
}

export function getMiniGameRewardCooldownRemainingMs(
  state: GameState,
  game: MiniGameId,
  now = Date.now()
): number {
  const lastAt = state.lastMiniGameRewardAt?.[game] ?? 0;
  return Math.max(0, lastAt + MINI_GAME_REWARD_COOLDOWN_MS - now);
}

export interface MiniGameRewardResult {
  state: GameState;
  bonusGranted: boolean;
  cooldownRemainingMs: number;
  moodGain: number;
  learnedWord: LearnedWord | null;
  summaryToast: string | null;
}

export function rewardMiniGame(
  state: GameState,
  payload: MiniGameFinishPayload,
  now = Date.now()
): MiniGameRewardResult {
  const { game, won, foilOutcome, foilSnackId, score } = payload;
  const raven = state.currentRaven;
  const isTrickster = raven.personality === 'trickster';
  const cooldownMs = getMiniGameRewardCooldownRemainingMs(state, game, now);
  const canGrantBonus = cooldownMs === 0;

  let baseMoodGain = won ? 16 : 7;
  const energyCost = 4;
  const nextPantryFoods = { ...state.pantry.foods };
  const nextBuffs: RavenActiveBuffs = { ...(raven.activeBuffs ?? {}) };
  const nextCooldowns: Partial<Record<MiniGameId, number>> = {
    ...(state.lastMiniGameRewardAt ?? {}),
  };

  let nextMateAffection = raven.mateAffection;
  let bonusGranted = false;
  let summaryToast: string | null = null;
  let thought = raven.lastThought;

  // Contextual mimicry pools
  const foilWords: { word: string; source: MimicryCategory }[] = [
    { word: 'хрум!', source: 'home' },
    { word: 'блищить!', source: 'home' },
    { word: 'моє!', source: 'home' },
    { word: 'ховай!', source: 'home' },
    { word: 'ще!', source: 'home' },
  ];

  const rhythmWords: { word: string; source: MimicryCategory }[] = [
    { word: 'тук-тук', source: 'city' },
    { word: 'дзінь!', source: 'city' },
    { word: 'тік-так', source: 'tower' },
    { word: 'бом…', source: 'tower' },
    { word: 'скрип…', source: 'tower' },
    { word: 'кап-кап', source: 'weather' },
    { word: 'привіт!', source: 'mystical' },
    { word: 'шепіт', source: 'mystical' },
    { word: 'пам’ятаю', source: 'mystical' },
    ...MIMICRY_WORDS.home.slice(0, 6).map((word) => ({ word, source: 'home' as MimicryCategory })),
  ];

  let wordPool = foilWords;
  let wordChance = won ? 0.18 : 0.08;

  if (game === 'shells') {
    if (won && canGrantBonus) {
      nextPantryFoods.crunchy_beetle = (nextPantryFoods.crunchy_beetle ?? 0) + 1;
      nextCooldowns.shells = now;
      bonusGranted = true;
      summaryToast = 'Перемога! +1 Хрусткий жук додано до комори.';
      thought =
        'Ого, гостре око! Крук радісно підстрибнув, а ви поклали +1 «Хрусткого жука» до комори.';
    } else if (won) {
      summaryToast = 'Чудова гра! Настрій крука піднявся (бонус комори відновлюється).';
      thought =
        'Смарагдовий жучок знайдений безпомилково! Крук тішиться грі й гордо пушить пір’ячко.';
    } else {
      thought = 'Шкаралупки спритно переплуталися, та крук усе одно у захваті від гри!';
    }
  } else if (game === 'foil_ball') {
    baseMoodGain = 14;
    const outcome = foilOutcome ?? 'empty_foil';
    if (outcome === 'snack') {
      const snack: 'walnut' | 'crunchy_beetle' =
        foilSnackId ?? (Math.random() < 0.5 ? 'walnut' : 'crunchy_beetle');
      const snackName = FOOD_MAP[snack].name;
      if (canGrantBonus) {
        nextPantryFoods[snack] = (nextPantryFoods[snack] ?? 0) + 1;
        nextCooldowns.foil_ball = now;
        bonusGranted = true;
        summaryToast = `У фользі сховався смаколик: +1 ${snackName} у комору!`;
        thought = `Усередині шарів фольги знайшовся «${snackName}»! Крук задоволено поклав його в комору.`;
      } else {
        summaryToast = 'Фольга весело захрустіла — Настрій крука зріс!';
        thought =
          'Крук із захватом розгорнув усі шари блискучої фольги й бавиться срібною стрічкою.';
      }
    } else if (outcome === 'shiny_speed') {
      if (canGrantBonus) {
        nextBuffs.expeditionSpeedBuff = true;
        nextCooldowns.foil_ball = now;
        bonusGranted = true;
        summaryToast = 'Блискуча знахідка! Наступна вилазка триватиме на 15% менше.';
        thought =
          'Усередині блиснув маленький камінчик-талісман! Крук загорівся азартом — наступна вилазка буде швидшою на 15%.';
      } else {
        summaryToast = 'Блискуча фольга підняла Настрій круку!';
        thought =
          'Крук роздивляється срібні бліки на фользі й радісно підстрибує на підвіконні.';
      }
    } else {
      // 'empty_foil' — playful crinkle with extra mood + word learning chance!
      baseMoodGain = 18;
      wordChance = canGrantBonus ? 0.28 : 0.14;
      thought =
        'Усередині порожньо, але фольга так кумедно шарудить! Крук смикає її дзьобом і смішно хрумтить.';
      summaryToast = 'Веселе шарудіння фольги чудово підняло Настрій круку!';
    }
  } else if (game === 'rhythm_tap') {
    wordPool = rhythmWords;
    if (won) {
      baseMoodGain = 16;
      if (canGrantBonus) {
        wordChance = 0.3; // 30% boosted mimicry chance!
        nextCooldowns.rhythm_tap = now;
        bonusGranted = true;
        const canBoostMate =
          raven.stage === 'adult' && raven.mateVisiting && raven.mateAffection < 100;
        if (canBoostMate) {
          nextMateAffection = clamp(raven.mateAffection + 5, 0, 100);
          summaryToast = 'Ідеальний ритм! Настрій зріс, а дика пара вражена (+5% довіри).';
          thought =
            'Тук-тук-тук! Ви потрапили в ритм із першої ноти — навіть дикий гість схвально схилив голову (+5% довіри)!';
        } else {
          summaryToast = 'Ідеальний ритм! Крук у захваті й уважно ловить нові звуки.';
          thought =
            'Тук-тук-тук! Крук гордо витягнув шийку — йому так подобається, коли ви розмовляєте його ритмом.';
        }
      } else {
        wordChance = 0.1;
        summaryToast = 'Ритм повторено бездоганно! Настрій крука зріс.';
        thought =
          'Дерев’яне підвіконня м’яко відлунює ваш спільний ритм. Крук задоволено жмуриться.';
      }
    } else {
      baseMoodGain = 6;
      wordChance = 0.06;
      thought =
        'Крук кумедно нахилив голову набік: «Кр-р? Це якийсь новий ритм, але мені все одно весело!»';
    }
  } else if (game === 'magpie_eye') {
    const collected = score ?? 0;
    if (won) {
      baseMoodGain = 16;
      if (canGrantBonus) {
        nextBuffs.sharpEyeBuff = true;
        nextCooldowns.magpie_eye = now;
        bonusGranted = true;
        const isTrueMagpie = raven.quirk === 'true_magpie';
        summaryToast = isTrueMagpie
          ? `Зібрано ${collected} блискіток! Баф «Гостре око» (посилено рисою «Справжня сорока»).`
          : `Зібрано ${collected} блискіток! Активовано баф «Гостре око» на наступну вилазку.`;
        thought =
          'Усі блискітки акуратно складені в купку! Тепер у крука «Гостре око» — у наступній вилазці легше знайти Рідкісну або Містичну річ.';
      } else {
        summaryToast = `Зібрано ${collected} блискіток! Крук тішиться блискучій купці.`;
        thought =
          'Крук задоволено перебирає блискучі дрібнички на темному столі й блимає очима.';
      }
    } else {
      baseMoodGain = 7;
      thought =
        'Кілька блискіток вислизнули серед листя, та крук усе одно любить шукати скарби разом із вами.';
    }
  }

  // Trickster personality always gets x2 Mood from mini-games!
  const moodGain = isTrickster ? baseMoodGain * 2 : baseMoodGain;
  const mimic = tryLearnWord(raven, wordPool, wordChance, now);

  if (mimic.learnedWord) {
    summaryToast = summaryToast
      ? `${summaryToast} Нове слово: «${mimic.learnedWord.word}»!`
      : `Крук вивчив нове слово: «${mimic.learnedWord.word}»!`;
  }

  return {
    state: {
      ...state,
      lastUpdatedAt: now,
      lastMiniGameRewardAt: nextCooldowns,
      pantry: {
        ...state.pantry,
        foods: nextPantryFoods,
      },
      currentRaven: {
        ...raven,
        mateAffection: nextMateAffection,
        activeBuffs: nextBuffs,
        vocabulary: mimic.vocabulary,
        stats: {
          ...raven.stats,
          mood: clamp(raven.stats.mood + moodGain),
          energy: clamp(raven.stats.energy - energyCost, 10, 100),
        },
        careProfile: {
          ...raven.careProfile,
          scholarCare:
            raven.careProfile.scholarCare + (game === 'shells' || game === 'rhythm_tap' ? 2 : 1),
        },
        isSleeping: false,
        lastInteractionAt: now,
        lastThought: thought,
      },
    },
    bonusGranted,
    cooldownRemainingMs: canGrantBonus ? 0 : cooldownMs,
    moodGain,
    learnedWord: mimic.learnedWord,
    summaryToast,
  };
}

// ==================== WILD MATE (4H COOLDOWN + DELICACY MULTIPLIER) ====================

export function getMateFeedCooldownRemainingMs(state: GameState, now = Date.now()): number {
  const lastAt = state.currentRaven.lastMateFeedAt ?? 0;
  return Math.max(0, lastAt + MATE_FEED_COOLDOWN_MS - now);
}

export function interactWithMate(
  state: GameState,
  foodId: FoodId = 'seeds',
  now = Date.now()
): { state: GameState; fed: boolean; affectionGain: number; message: string } {
  const raven = state.currentRaven;
  if (raven.stage !== 'adult') {
    return { state, fed: false, affectionGain: 0, message: '' };
  }

  const cooldownMs = getMateFeedCooldownRemainingMs(state, now);
  if (cooldownMs > 0) {
    return {
      state,
      fed: false,
      affectionGain: 0,
      message: 'Дикий гість ще не встиг зголодніти після минулого частування.',
    };
  }

  const food = FOOD_MAP[foodId] ?? FOOD_MAP.seeds;
  const qty = getFoodQty(state, food.id);
  if (!food.unlimited && qty <= 0) {
    return {
      state,
      fed: false,
      affectionGain: 0,
      message: `У коморі немає «${food.name}».`,
    };
  }

  const nextPantryFoods = { ...state.pantry.foods };
  if (!food.unlimited) {
    nextPantryFoods[food.id] = Math.max(0, qty - 1);
  }

  const relic = getActiveRelicBonus(state);
  let multiplier = relic?.type === 'mate_charm' ? 1 + relic.value : 1;
  // Tricksters charm the wild mate faster!
  if (raven.personality === 'trickster') multiplier *= 1.25;
  const gain = Math.round(food.mateAffectionGain * multiplier);
  const nextAffection = clamp(raven.mateAffection + gain, 0, 100);

  const isDelicacy = food.mateAffectionGain >= 24;
  const thought =
    nextAffection >= 100
      ? 'Обидва круки тихо торкнулися дзьобами на підвіконні. Їхні серця готові до спільного неба — ви можете благословити їхній політ або лишити ще трохи поруч.'
      : isDelicacy
        ? `Дикий гість у захваті від рідкісного делікатесу «${food.name.toLowerCase()}»! Його довіра зросла помітно сильніше.`
        : `Дикий гість прийняв «${food.name.toLowerCase()}» і сів ближче. Між птахами народжується тиха довіра.`;

  return {
    state: {
      ...state,
      lastUpdatedAt: now,
      pantry: {
        ...state.pantry,
        foods: nextPantryFoods,
      },
      currentRaven: {
        ...raven,
        mateAffection: nextAffection,
        mateVisiting: true,
        lastMateFeedAt: now,
        stats: {
          ...raven.stats,
          mood: clamp(raven.stats.mood + 10),
        },
        lastInteractionAt: now,
        lastThought: thought,
      },
    },
    fed: true,
    affectionGain: gain,
    message: thought,
  };
}

// ==================== EXPEDITIONS (TRINKET + 2–3 PROVISIONS + MIMICRY) ====================

export function startExpedition(state: GameState, zoneId: string, now = Date.now()): GameState {
  const zone = EXPEDITION_ZONES.find((z) => z.id === zoneId);
  if (!zone || state.expedition) return state;

  const relic = getActiveRelicBonus(state);
  const raven = state.currentRaven;
  const hadSpeedBuff = Boolean(raven.activeBuffs?.expeditionSpeedBuff);
  const hadSharpEye = Boolean(raven.activeBuffs?.sharpEyeBuff);

  let speedMult = relic?.type === 'expedition_speed' ? 1 - relic.value : 1;
  if (raven.personality === 'explorer') speedMult *= 0.8; // -20% duration
  if (raven.personality === 'homebody') speedMult *= 1.15; // +15% duration
  if (hadSpeedBuff) speedMult *= 0.85; // -15% one-time Foil Ball buff!

  const durationHours = Math.max(0.5, Number((zone.durationHours * speedMult).toFixed(2)));
  const endsAt = now + durationHours * 60 * 60 * 1000;

  const buffNotes: string[] = [];
  if (hadSpeedBuff) buffNotes.push('швидший політ −15%');
  if (hadSharpEye) buffNotes.push('«Гостре око»');
  const buffText = buffNotes.length > 0 ? ` (активно: ${buffNotes.join(', ')})` : '';

  return {
    ...state,
    lastUpdatedAt: now,
    expedition: {
      zoneId,
      startedAt: now,
      endsAt,
      durationHours,
      hadSharpEye,
      hadSpeedBuff,
    },
    expeditionsTodayCount: state.expeditionsTodayCount + 1,
    expeditionDayKey: getDayKey(now),
    currentRaven: {
      ...raven,
      activeBuffs: {
        ...(raven.activeBuffs ?? {}),
        expeditionSpeedBuff: false,
        sharpEyeBuff: false,
      },
      stats: {
        ...raven.stats,
        energy: clamp(raven.stats.energy - 14, 15, 100),
      },
      isSleeping: false,
      lastThought: `Крук розправив крила й полетів у напрямку «${zone.name}»${buffText}. Повернеться зі знахідкою та запасами!`,
    },
  };
}

export function claimExpeditionReward(state: GameState, now = Date.now()): {
  state: GameState;
  foundTrinket: TrinketDefinition;
  isNewDiscovery: boolean;
  foundProvisions: ProvisionDrop[];
  learnedWord: LearnedWord | null;
} {
  const exp = state.expedition;
  const zone = EXPEDITION_ZONES.find((z) => z.id === exp?.zoneId) ?? EXPEDITION_ZONES[0];
  const relic = getActiveRelicBonus(state);
  const raven = state.currentRaven;

  let commonW = zone.rarityWeights.common;
  let rareW = zone.rarityWeights.rare;
  let mysticalW = zone.rarityWeights.mystical;

  if (relic?.type === 'rare_chance') {
    rareW += relic.value;
    commonW = Math.max(0.1, commonW - relic.value);
  }
  if (relic?.type === 'mystical_chance') {
    mysticalW += relic.value;
    commonW = Math.max(0.1, commonW - relic.value);
  }

  // Philosopher (+15% Rare/Mystical), True Magpie (+12% Rare), Night Watch (night flight bonus)
  if (raven.personality === 'philosopher') {
    rareW += 0.09;
    mysticalW += 0.06;
    commonW = Math.max(0.08, commonW - 0.15);
  }
  if (raven.quirk === 'true_magpie') {
    rareW += 0.12;
    commonW = Math.max(0.08, commonW - 0.12);
  }
  // One-time "Sharp Eye" buff from Magpie Eye mini-game (even stronger for True Magpie quirk!)
  if (exp?.hadSharpEye) {
    const isTrueMagpie = raven.quirk === 'true_magpie';
    const rareBoost = isTrueMagpie ? 0.2 : 0.14;
    const mystBoost = isTrueMagpie ? 0.12 : 0.08;
    rareW += rareBoost;
    mysticalW += mystBoost;
    commonW = Math.max(0.05, commonW - (rareBoost + mystBoost));
  }
  const skyPhase = resolveHourPhase(state.settings.skyOverride, now);
  const isNightFlight =
    skyPhase === 'night' || new Date(now).getHours() >= 21 || new Date(now).getHours() < 6;
  if (raven.quirk === 'night_watch' && isNightFlight) {
    rareW += 0.07;
    mysticalW += 0.05;
    commonW = Math.max(0.08, commonW - 0.12);
  }
  // Real-world Full Moon passive bonus: +10% chance for Mystical trinkets!
  if (getMoonPhaseInfo(new Date(now)).isFullMoon) {
    mysticalW += 0.1;
    commonW = Math.max(0.05, commonW - 0.1);
  }

  const total = commonW + rareW + mysticalW;
  const roll = Math.random() * total;
  let targetRarity: TrinketDefinition['rarity'] = 'common';
  if (roll > commonW + rareW) targetRarity = 'mystical';
  else if (roll > commonW) targetRarity = 'rare';

  const pool = TRINKETS.filter((t) => t.rarity === targetRarity);
  const uncollected = pool.filter((t) => !state.collectedTrinkets[t.id]);
  const uncollectedBoost = raven.personality === 'collector' ? 0.88 : 0.7;
  const chosen =
    uncollected.length > 0
      ? pickRandom(uncollected)
      : (() => {
          const anyUncollected = TRINKETS.filter((t) => !state.collectedTrinkets[t.id]);
          return anyUncollected.length > 0 && Math.random() < uncollectedBoost
            ? pickRandom(anyUncollected)
            : pickRandom(pool);
        })();

  const existing = state.collectedTrinkets[chosen.id];
  const isNewDiscovery = !existing;
  const collectedTrinkets = {
    ...state.collectedTrinkets,
    [chosen.id]: existing
      ? { ...existing, foundCount: existing.foundCount + 1 }
      : {
          id: chosen.id,
          firstFoundAt: now,
          foundCount: 1,
          foundByRavenName: raven.name,
          foundInGeneration: raven.generation,
        },
  };

  const shelfOrder = state.shelfOrder.includes(chosen.id)
    ? state.shelfOrder
    : [chosen.id, ...state.shelfOrder];

  // Award 2–3 zone-specific food/drink portions (+ bonus food for Explorer / Collector!)
  const nextFoods = { ...state.pantry.foods };
  const nextDrinks = { ...state.pantry.drinks };
  const dropMap = new Map<string, ProvisionDrop>();

  let totalPortions = Math.random() < 0.5 ? 2 : 3;
  if (raven.personality === 'explorer' && Math.random() < 0.55) {
    totalPortions += 1;
  }

  for (let i = 0; i < totalPortions; i++) {
    const pickDrink = i === 1 || (i === 2 && Math.random() < 0.35);
    if (pickDrink && zone.drinkDrops.length > 0) {
      const dId = pickRandom(zone.drinkDrops);
      nextDrinks[dId] = (nextDrinks[dId] ?? 0) + 1;
      const key = `drink:${dId}`;
      const prev = dropMap.get(key);
      dropMap.set(key, {
        kind: 'drink',
        id: dId,
        name: DRINK_MAP[dId].name,
        qty: (prev?.qty ?? 0) + 1,
      });
    } else if (zone.foodDrops.length > 0) {
      const fId = pickRandom(zone.foodDrops);
      nextFoods[fId] = (nextFoods[fId] ?? 0) + 1;
      const key = `food:${fId}`;
      const prev = dropMap.get(key);
      dropMap.set(key, {
        kind: 'food',
        id: fId,
        name: FOOD_MAP[fId].name,
        qty: (prev?.qty ?? 0) + 1,
      });
    }
  }

  // Collector surprise bonus: occasional extra rare delicacy
  if (raven.personality === 'collector' && Math.random() < 0.22) {
    const bonusDelicacy: FoodId = pickRandom(['dried_fig', 'honey_rusk', 'quail_egg']);
    nextFoods[bonusDelicacy] = (nextFoods[bonusDelicacy] ?? 0) + 1;
    const key = `food:${bonusDelicacy}`;
    const prev = dropMap.get(key);
    dropMap.set(key, {
      kind: 'food',
      id: bonusDelicacy,
      name: FOOD_MAP[bonusDelicacy].name,
      qty: (prev?.qty ?? 0) + 1,
    });
  }

  const foundProvisions = Array.from(dropMap.values());

  // Expedition mimicry: learn a word from the visited zone (or rare mystical word!)
  const zoneCategoryMap: Record<string, MimicryCategory> = {
    old_tram_depot: 'city',
    misty_park: 'forest',
    river_fog: 'river',
    old_bell_tower: 'tower',
  };
  const zoneCat: MimicryCategory = zoneCategoryMap[zone.id] ?? 'forest';
  const mysticalChance = isNightFlight || zone.id === 'old_bell_tower' ? 0.2 : 0.1;
  const pickCat: MimicryCategory = Math.random() < mysticalChance ? 'mystical' : zoneCat;
  const wordCandidates = MIMICRY_WORDS[pickCat].map((word) => ({ word, source: pickCat }));
  const mimic = tryLearnWord(raven, wordCandidates, 0.52, now);

  const provSummary = foundProvisions.map((p) => `${p.name} ×${p.qty}`).join(', ');
  const pFlavor = PERSONALITY_MAP[raven.personality]?.expeditionFlavor?.[0];
  const baseThought = `Я повернувся! Приніс знахідку «${chosen.name}» та до комори: ${provSummary}.`;

  return {
    state: {
      ...state,
      lastUpdatedAt: now,
      expedition: null,
      collectedTrinkets,
      shelfOrder,
      pantry: {
        foods: nextFoods,
        drinks: nextDrinks,
      },
      currentRaven: {
        ...raven,
        vocabulary: mimic.vocabulary,
        stats: {
          ...raven.stats,
          mood: clamp(raven.stats.mood + 14),
        },
        careProfile: {
          ...raven.careProfile,
          expeditionsCompleted: raven.careProfile.expeditionsCompleted + 1,
        },
        lastInteractionAt: now,
        lastThought: pFlavor ? `${pFlavor} (${chosen.name} · ${provSummary})` : baseThought,
      },
    },
    foundTrinket: chosen,
    isNewDiscovery,
    foundProvisions,
    learnedWord: mimic.learnedWord,
  };
}

// ==================== CUSTOMIZATION ====================

export function toggleAccessory(state: GameState, id: AccessoryId): GameState {
  const current = state.currentRaven.equippedAccessories;
  const exists = current.includes(id);
  const next = exists ? current.filter((x) => x !== id) : [...current, id];
  return {
    ...state,
    currentRaven: {
      ...state.currentRaven,
      equippedAccessories: next,
    },
  };
}

export function setNestMaterial(state: GameState, id: NestMaterialId): GameState {
  return {
    ...state,
    equippedNest: id,
  };
}

export function toggleRoomDecor(state: GameState, id: RoomDecorId): GameState {
  const exists = state.equippedRoom.includes(id);
  return {
    ...state,
    equippedRoom: exists
      ? state.equippedRoom.filter((x) => x !== id)
      : [...state.equippedRoom, id],
  };
}

export function setWindowView(state: GameState, id: WindowViewId): GameState {
  return {
    ...state,
    equippedWindowView: id,
  };
}

// ==================== DYNASTY TRANSITION ====================

export function completeGenerationTransition(
  state: GameState,
  chosenRelicId: string | null,
  now = Date.now()
): GameState {
  const raven = state.currentRaven;
  const title = computeRavenTitle(raven);
  const daysLived = Math.max(1, Math.round(raven.ageHours / 24));

  const foundByThis = Object.values(state.collectedTrinkets).filter(
    (c) => c.foundInGeneration === raven.generation
  );
  const signatureTrinketId =
    chosenRelicId || foundByThis[0]?.id || state.shelfOrder[0] || null;

  const record: DynastyRecord = {
    id: `dynasty-${raven.generation}-${now}`,
    generation: raven.generation,
    name: raven.name,
    title,
    daysLived,
    genetics: { ...raven.genetics },
    personality: raven.personality,
    quirk: raven.quirk,
    voicePitch: raven.voicePitch,
    vocabulary: (raven.vocabulary ?? []).map((v) => v.word),
    signatureTrinketId,
    chosenRelicId,
    departedAt: now,
  };

  // Pass 1 random word from the parent's vocabulary down to the next generation!
  const parentWords = raven.vocabulary ?? [];
  const inheritedWord = parentWords.length > 0 ? pickRandom(parentWords) : null;

  const nextRaven = createNewRaven(
    raven.generation + 1,
    raven.genetics,
    now,
    raven.mateVariationId,
    inheritedWord
  );
  nextRaven.lastThought = inheritedWord
    ? `У гнізді залишилося тепле яйце покоління ${raven.generation + 1}, що береже батьківське слово «${inheritedWord.word}».`
    : `У гнізді залишилося тепле яйце покоління ${raven.generation + 1}. Батьківські крила почулися востаннє за вікном, благословляючи новий початок.`;

  return {
    ...state,
    lastUpdatedAt: now,
    expedition: null,
    activeRelicId: chosenRelicId ?? state.activeRelicId,
    dynastyHistory: [record, ...state.dynastyHistory],
    currentRaven: nextRaven,
    foragingTrip: { active: false, hoursAway: 0, returnedNote: '' },
  };
}

export function cycleMateVariation(state: GameState): GameState {
  const raven = state.currentRaven;
  if (raven.stage !== 'adult') return state;
  const idx = MATE_VARIATIONS.findIndex((m) => m.id === raven.mateVariationId);
  const next = MATE_VARIATIONS[(idx + 1) % MATE_VARIATIONS.length];
  return {
    ...state,
    lastUpdatedAt: Date.now(),
    currentRaven: {
      ...raven,
      mateVisiting: true,
      mateVariationId: next.id,
      mateAffection: Math.min(raven.mateAffection, 25),
      lastThought: `На підвіконня завітав інший дикий гість — ${next.name}. ${next.description}`,
    },
  };
}

// ==================== TEST MODE HELPERS ====================

export function forceAdvanceStage(state: GameState): GameState {
  const raven = state.currentRaven;
  const next = getNextStage(raven.stage);
  const now = Date.now();

  if (!next) {
    return {
      ...state,
      lastUpdatedAt: now,
      foragingTrip: { active: false, hoursAway: 0, returnedNote: '' },
      currentRaven: {
        ...raven,
        mateVisiting: true,
        mateAffection: 100,
        isSleeping: false,
        lastThought:
          'Дика пара вже зовсім поруч! Можна благословити їхній спільний політ або ще побути разом.',
      },
    };
  }

  const stageDef = STAGE_MAP[raven.stage];
  const addedHours = Math.max(1, stageDef.durationHours - raven.stageHours);

  const evolvedRaven: RavenState = {
    ...raven,
    ageHours: raven.ageHours + addedHours,
    stageHours: stageDef.durationHours + 0.1,
    isSleeping: false,
  };

  const { raven: transitioned } = evolveStageIfReady(evolvedRaven);

  return {
    ...state,
    lastUpdatedAt: now,
    foragingTrip: { active: false, hoursAway: 0, returnedNote: '' },
    currentRaven: {
      ...transitioned,
      stageHours: 0,
    },
  };
}

export function finishExpeditionNow(state: GameState): GameState {
  if (!state.expedition) return state;
  return {
    ...state,
    expedition: {
      ...state.expedition,
      endsAt: Date.now() - 1000,
    },
  };
}

export function refillPantryTest(state: GameState): GameState {
  const nextFoods = { ...state.pantry.foods };
  const nextDrinks = { ...state.pantry.drinks };
  FOOD_ITEMS.forEach((f) => {
    if (!f.unlimited) {
      nextFoods[f.id] = (nextFoods[f.id] ?? 0) + 3;
    }
  });
  DRINK_ITEMS.forEach((d) => {
    if (!d.unlimited) {
      nextDrinks[d.id] = (nextDrinks[d.id] ?? 0) + 3;
    }
  });
  return {
    ...state,
    lastUpdatedAt: Date.now(),
    pantry: {
      foods: nextFoods,
      drinks: nextDrinks,
    },
  };
}

export function resetMateTimerTest(state: GameState): GameState {
  return {
    ...state,
    lastUpdatedAt: Date.now(),
    lastWindowForageAt: 0,
    lastWeatherCollectAt: { rain: 0, dawn: 0 },
    lastMiniGameRewardAt: {},
    currentRaven: {
      ...state.currentRaven,
      lastMateFeedAt: 0,
      lastPetMoodAt: 0,
    },
  };
}

export function cycleFeatherSheenTest(state: GameState): GameState {
  const current = state.currentRaven.genetics.featherSheen;
  const idx = FEATHER_SHEENS.indexOf(current);
  const next = FEATHER_SHEENS[(idx + 1) % FEATHER_SHEENS.length];
  const label = FEATHER_SHEEN_META[next]?.name ?? next;
  return {
    ...state,
    lastUpdatedAt: Date.now(),
    currentRaven: {
      ...state.currentRaven,
      genetics: {
        ...state.currentRaven.genetics,
        featherSheen: next,
      },
      lastThought: `Пір’я переливається по-новому: окрас «${label}».`,
    },
  };
}

export function learnRandomWordTest(
  state: GameState,
  now = Date.now()
): { state: GameState; word: LearnedWord | null; alreadyFull: boolean } {
  const raven = state.currentRaven;
  const allCategories = Object.keys(MIMICRY_WORDS) as MimicryCategory[];
  const allCandidates = allCategories.flatMap((cat) =>
    MIMICRY_WORDS[cat].map((word) => ({ word, source: cat }))
  );

  // If vocabulary is full (e.g. 8/8), allow speaking an existing random word while keeping cap respected
  const cap = Math.max(6, Math.min(8, raven.vocabCap ?? 8));
  if ((raven.vocabulary ?? []).length >= cap) {
    const existing = pickRandom(raven.vocabulary);
    return {
      state: {
        ...state,
        lastUpdatedAt: now,
        currentRaven: {
          ...raven,
          lastThought: `${raven.name} гордо повторює своє слово: «${existing.word}»! (Словничок уже повний: ${raven.vocabulary.length}/${cap}).`,
        },
      },
      word: existing,
      alreadyFull: true,
    };
  }

  const res = tryLearnWord(raven, allCandidates, 1, now, true);
  if (!res.learnedWord) {
    return { state, word: null, alreadyFull: true };
  }

  return {
    state: {
      ...state,
      lastUpdatedAt: now,
      currentRaven: {
        ...raven,
        vocabulary: res.vocabulary,
        lastThought: `${raven.name} нахилив голову, прислухався й повторив нове слово: «${res.learnedWord.word}»!`,
      },
    },
    word: res.learnedWord,
    alreadyFull: false,
  };
}

// ==================== ALBUM, WHISPER JOURNAL, RAVEN NOTES & FOCUS MODE ====================

function createRavenNote(
  raven: RavenState,
  existingNotes: RavenNote[],
  now = Date.now()
): RavenNote {
  const pool =
    RAVEN_NOTES_BY_PERSONALITY[raven.personality] ?? RAVEN_NOTES_BY_PERSONALITY.homebody;
  const recentTexts = new Set(existingNotes.slice(0, 12).map((n) => n.text));
  const fresh = pool.filter((txt) => !recentTexts.has(txt));
  const text = pickRandom(fresh.length > 0 ? fresh : pool);

  const vocab = raven.vocabulary ?? [];
  const psWord =
    vocab.length > 0 && Math.random() < 0.3 ? pickRandom(vocab).word : undefined;

  const signatureKind: 'footprint' | 'feather' =
    existingNotes.length % 2 === 0 ? 'footprint' : 'feather';

  return {
    id: `note-${now}-${Math.floor(Math.random() * 10000)}`,
    text,
    psWord,
    ravenName: raven.name,
    generation: raven.generation,
    featherSheen: raven.genetics.featherSheen,
    signatureKind,
    createdAt: now,
  };
}

export function saveMemoryPhoto(
  state: GameState,
  dataUrl: string,
  caption: string,
  skyLabel: string,
  now = Date.now()
): { state: GameState; photo: MemoryPhoto; trimmedOldest: boolean } {
  const raven = state.currentRaven;
  const stageLabel = STAGE_MAP[raven.stage]?.label ?? raven.stage;
  const cleanCaption =
    caption.trim().slice(0, 80) || `${raven.name} · ${stageLabel} · ${skyLabel}`;

  const photo: MemoryPhoto = {
    id: `photo-${now}-${Math.floor(Math.random() * 10000)}`,
    dataUrl,
    caption: cleanCaption,
    ravenName: raven.name,
    generation: raven.generation,
    stageLabel,
    skyLabel,
    createdAt: now,
  };

  const prev = state.memoryAlbum ?? [];
  const combined = [photo, ...prev];
  const trimmedOldest = combined.length > MAX_MEMORY_ALBUM;
  const memoryAlbum = combined.slice(0, MAX_MEMORY_ALBUM);

  return {
    state: {
      ...state,
      lastUpdatedAt: now,
      memoryAlbum,
    },
    photo,
    trimmedOldest,
  };
}

export function deleteMemoryPhoto(state: GameState, photoId: string): GameState {
  return {
    ...state,
    lastUpdatedAt: Date.now(),
    memoryAlbum: (state.memoryAlbum ?? []).filter((p) => p.id !== photoId),
  };
}

export function submitWhisper(
  state: GameState,
  mood: WhisperMoodId,
  rawText: string,
  now = Date.now()
): {
  state: GameState;
  entry: WhisperEntry;
  bonusGranted: boolean;
  learnedWord: LearnedWord | null;
} {
  const raven = state.currentRaven;
  const moodDef = WHISPER_MOOD_MAP[mood];
  const ravenReply = pickRandom(moodDef.responses);
  const text = rawText.trim().slice(0, 140);

  const entry: WhisperEntry = {
    id: `whisper-${now}-${Math.floor(Math.random() * 10000)}`,
    mood,
    text,
    ravenReply,
    ravenName: raven.name,
    createdAt: now,
  };

  const todayKey = getDayKey(now);
  const bonusGranted = state.lastWhisperBonusDayKey !== todayKey;

  let nextVocab = raven.vocabulary ?? [];
  let learnedWord: LearnedWord | null = null;
  if (bonusGranted) {
    const allCats: MimicryCategory[] = ['home', 'weather', 'forest', 'mystical'];
    const candidates = allCats.flatMap((cat) =>
      MIMICRY_WORDS[cat].map((word) => ({ word, source: cat }))
    );
    const mimic = tryLearnWord(raven, candidates, 0.15, now);
    nextVocab = mimic.vocabulary;
    learnedWord = mimic.learnedWord;
  }

  const nextMood = bonusGranted ? clamp(raven.stats.mood + 10) : raven.stats.mood;
  const whisperJournal = [entry, ...(state.whisperJournal ?? [])].slice(0, 80);

  return {
    state: {
      ...state,
      lastUpdatedAt: now,
      whisperJournal,
      lastWhisperBonusDayKey: bonusGranted ? todayKey : state.lastWhisperBonusDayKey,
      currentRaven: {
        ...raven,
        vocabulary: nextVocab,
        stats: {
          ...raven.stats,
          mood: nextMood,
        },
        isSleeping: false,
        lastInteractionAt: now,
        lastThought: ravenReply,
      },
    },
    entry,
    bonusGranted,
    learnedWord,
  };
}

export function deleteWhisperEntry(state: GameState, entryId: string): GameState {
  return {
    ...state,
    lastUpdatedAt: Date.now(),
    whisperJournal: (state.whisperJournal ?? []).filter((e) => e.id !== entryId),
  };
}

export function readPendingNote(
  state: GameState,
  now = Date.now()
): { state: GameState; note: RavenNote | null } {
  const pending = state.pendingNote;
  if (!pending) return { state, note: null };

  const archived: RavenNote = { ...pending, readAt: now };
  const ravenNotes = [archived, ...(state.ravenNotes ?? [])].slice(0, 60);
  const raven = state.currentRaven;

  return {
    state: {
      ...state,
      lastUpdatedAt: now,
      pendingNote: null,
      ravenNotes,
      nextNoteDueAt: now + (12 + Math.random() * 6) * 60 * 60 * 1000,
      currentRaven: {
        ...raven,
        stats: {
          ...raven.stats,
          mood: clamp(raven.stats.mood + 8),
        },
        lastInteractionAt: now,
        lastThought: `${raven.name} схвально нахилив голову — йому приємно, що ви прочитали його записку.`,
      },
    },
    note: archived,
  };
}

export function spawnRavenNoteTest(
  state: GameState,
  now = Date.now()
): { state: GameState; note: RavenNote } {
  const note = createRavenNote(state.currentRaven, state.ravenNotes ?? [], now);
  return {
    state: {
      ...state,
      lastUpdatedAt: now,
      pendingNote: note,
    },
    note,
  };
}

export function completeFocusSession(
  state: GameState,
  elapsedSeconds: number,
  now = Date.now()
): { state: GameState; rewarded: boolean } {
  if (elapsedSeconds < 600) {
    return { state, rewarded: false };
  }
  const raven = state.currentRaven;
  const calmThought = 'Як спокійно просто помовчати поруч…';
  return {
    state: {
      ...state,
      lastUpdatedAt: now,
      currentRaven: {
        ...raven,
        stats: {
          ...raven.stats,
          mood: clamp(raven.stats.mood + 20),
          energy: clamp(raven.stats.energy + 10),
        },
        careProfile: {
          ...raven.careProfile,
          petActs: raven.careProfile.petActs + 1,
        },
        isSleeping: false,
        lastInteractionAt: now,
        lastThought: calmThought,
      },
    },
    rewarded: true,
  };
}

// ==================== PERSISTENCE & BACKUP (BACKWARD COMPATIBLE) ====================

function migrateLoadedState(parsed: Partial<GameState>, preserveTimestamp: boolean): GameState {
  const base = createInitialGameState();
  const rawWindowView = parsed.equippedWindowView;
  const equippedWindowView: WindowViewId =
    rawWindowView && VALID_WINDOW_VIEWS.includes(rawWindowView)
      ? rawWindowView
      : 'old_town';

  const equippedRoom: RoomDecorId[] = Array.isArray(parsed.equippedRoom)
    ? parsed.equippedRoom.filter((id): id is RoomDecorId =>
        VALID_ROOM_DECORS.includes(id as RoomDecorId)
      )
    : base.equippedRoom;

  // Automatically grant warm starter pantry (+2 portions of basic treats) when migrating older saves!
  const hasExistingPantry =
    parsed.pantry &&
    typeof parsed.pantry === 'object' &&
    parsed.pantry.foods &&
    parsed.pantry.drinks;

  const starter = createStarterPantry();
  const pantry: PantryState = hasExistingPantry
    ? {
        foods: { ...(parsed.pantry?.foods ?? {}) },
        drinks: { ...(parsed.pantry?.drinks ?? {}) },
      }
    : starter;

  const lastWeatherCollectAt = {
    rain: parsed.lastWeatherCollectAt?.rain ?? 0,
    dawn: parsed.lastWeatherCollectAt?.dawn ?? 0,
  };

  const rawSheen = parsed.currentRaven?.genetics?.featherSheen;
  const validSheen: FeatherSheen =
    rawSheen && FEATHER_SHEENS.includes(rawSheen)
      ? rawSheen
      : base.currentRaven.genetics.featherSheen;

  const rawAccessories = parsed.currentRaven?.equippedAccessories;
  const equippedAccessories: AccessoryId[] = Array.isArray(rawAccessories)
    ? rawAccessories.filter((id): id is AccessoryId =>
        VALID_ACCESSORIES.includes(id as AccessoryId)
      )
    : base.currentRaven.equippedAccessories;

  // Seamlessly generate unique personality, quirk, touch zones, voicePitch & vocabulary for legacy saves
  const rawPersonality = parsed.currentRaven?.personality;
  const personality: PersonalityId =
    rawPersonality && VALID_PERSONALITIES.includes(rawPersonality)
      ? rawPersonality
      : base.currentRaven.personality;

  const rawQuirk = parsed.currentRaven?.quirk;
  const quirk: QuirkId =
    rawQuirk && VALID_QUIRKS.includes(rawQuirk) ? rawQuirk : base.currentRaven.quirk;

  const rawFavZone = parsed.currentRaven?.favoriteTouchZone;
  const favoriteTouchZone: 'head_neck' | 'back_wing' | 'beak' =
    rawFavZone && FAVORITE_TOUCH_POOL.includes(rawFavZone)
      ? rawFavZone
      : base.currentRaven.favoriteTouchZone;

  const rawSensZone = parsed.currentRaven?.sensitiveTouchZone;
  const sensitiveTouchZone: TouchPreferenceZone =
    rawSensZone &&
    SENSITIVE_TOUCH_POOL.includes(rawSensZone) &&
    rawSensZone !== favoriteTouchZone
      ? rawSensZone
      : SENSITIVE_TOUCH_POOL.find((z) => z !== favoriteTouchZone) ?? 'feet_tail';

  const rawVoicePitch = parsed.currentRaven?.voicePitch;
  const voicePitch =
    typeof rawVoicePitch === 'number' && rawVoicePitch >= 0.85 && rawVoicePitch <= 1.2
      ? rawVoicePitch
      : base.currentRaven.voicePitch;

  const rawVocab = parsed.currentRaven?.vocabulary;
  const vocabulary: LearnedWord[] = Array.isArray(rawVocab)
    ? rawVocab.filter(
        (v): v is LearnedWord =>
          Boolean(v) && typeof v.word === 'string' && typeof v.source === 'string'
      )
    : [];

  const rawCap = parsed.currentRaven?.vocabCap;
  const vocabCap =
    typeof rawCap === 'number' && rawCap >= 6 && rawCap <= 8
      ? Math.round(rawCap)
      : base.currentRaven.vocabCap;

  return {
    ...base,
    ...parsed,
    version: STATE_VERSION,
    lastUpdatedAt: preserveTimestamp
      ? typeof parsed.lastUpdatedAt === 'number'
        ? parsed.lastUpdatedAt
        : Date.now()
      : Date.now(),
    pantry,
    lastWindowForageAt: typeof parsed.lastWindowForageAt === 'number' ? parsed.lastWindowForageAt : 0,
    lastWeatherCollectAt,
    lastMiniGameRewardAt:
      parsed.lastMiniGameRewardAt && typeof parsed.lastMiniGameRewardAt === 'object'
        ? { ...parsed.lastMiniGameRewardAt }
        : {},
    equippedWindowView,
    equippedRoom,
    memoryAlbum: Array.isArray(parsed.memoryAlbum) ? parsed.memoryAlbum.slice(0, MAX_MEMORY_ALBUM) : [],
    whisperJournal: Array.isArray(parsed.whisperJournal) ? parsed.whisperJournal.slice(0, 80) : [],
    lastWhisperBonusDayKey:
      typeof parsed.lastWhisperBonusDayKey === 'string' ? parsed.lastWhisperBonusDayKey : '',
    pendingNote: parsed.pendingNote && typeof parsed.pendingNote === 'object' ? parsed.pendingNote : null,
    ravenNotes: Array.isArray(parsed.ravenNotes) ? parsed.ravenNotes.slice(0, 60) : [],
    nextNoteDueAt:
      typeof parsed.nextNoteDueAt === 'number' ? parsed.nextNoteDueAt : base.nextNoteDueAt,
    settings: {
      ...base.settings,
      ...(parsed.settings ?? {}),
      ambientAudioEnabled: Boolean(parsed.settings?.ambientAudioEnabled),
      ambientVolume:
        typeof parsed.settings?.ambientVolume === 'number'
          ? Math.max(0.05, Math.min(1, parsed.settings.ambientVolume))
          : 0.45,
    },
    foragingTrip: { ...base.foragingTrip, ...(parsed.foragingTrip ?? {}) },
    currentRaven: {
      ...base.currentRaven,
      ...parsed.currentRaven,
      genetics: {
        ...base.currentRaven.genetics,
        ...(parsed.currentRaven?.genetics ?? {}),
        featherSheen: validSheen,
      },
      equippedAccessories,
      personality,
      quirk,
      favoriteTouchZone,
      sensitiveTouchZone,
      discoveredFavoriteZone: Boolean(parsed.currentRaven?.discoveredFavoriteZone),
      discoveredSensitiveZone: Boolean(parsed.currentRaven?.discoveredSensitiveZone),
      voicePitch,
      vocabulary,
      vocabCap,
      activeBuffs: {
        expeditionSpeedBuff: Boolean(parsed.currentRaven?.activeBuffs?.expeditionSpeedBuff),
        sharpEyeBuff: Boolean(parsed.currentRaven?.activeBuffs?.sharpEyeBuff),
      },
      lastMateFeedAt:
        typeof parsed.currentRaven?.lastMateFeedAt === 'number'
          ? parsed.currentRaven.lastMateFeedAt
          : 0,
      lastPetMoodAt:
        typeof parsed.currentRaven?.lastPetMoodAt === 'number'
          ? parsed.currentRaven.lastPetMoodAt
          : 0,
      stats: { ...base.currentRaven.stats, ...(parsed.currentRaven?.stats ?? {}) },
      careProfile: {
        ...base.currentRaven.careProfile,
        ...(parsed.currentRaven?.careProfile ?? {}),
      },
      eggCare: {
        ...base.currentRaven.eggCare,
        ...(parsed.currentRaven?.eggCare ?? {}),
      },
      preferences: {
        ...base.currentRaven.preferences,
        ...(parsed.currentRaven?.preferences ?? {}),
      },
    },
  };
}

export function loadGameState(): GameState {
  if (typeof window === 'undefined') return createInitialGameState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialGameState();
    const parsed = JSON.parse(raw) as Partial<GameState>;
    if (!parsed || !parsed.currentRaven || !parsed.currentRaven.stats) {
      return createInitialGameState();
    }
    const merged = migrateLoadedState(parsed, true);
    return syncRealTime(merged).state;
  } catch {
    return createInitialGameState();
  }
}

export function saveGameState(state: GameState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Quota protection: gently trim oldest album snapshots on fallback copy so progress never breaks
    let album = [...(state.memoryAlbum ?? [])];
    while (album.length > 0) {
      album = album.slice(0, album.length - 1);
      try {
        window.localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({ ...state, memoryAlbum: album })
        );
        return;
      } catch {
        // continue trimming
      }
    }
  }
}

export function encodeBackupCode(state: GameState): string {
  const json = JSON.stringify(state);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return 'KRUK1:' + btoa(binary);
}

export function decodeBackupInput(input: string): GameState | null {
  try {
    const trimmed = input.trim();
    let jsonStr = trimmed;
    if (trimmed.startsWith('KRUK1:')) {
      const b64 = trimmed.slice(6);
      const binary = atob(b64);
      const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
      jsonStr = new TextDecoder().decode(bytes);
    }
    const parsed = JSON.parse(jsonStr) as Partial<GameState>;
    if (!parsed || !parsed.currentRaven || !parsed.currentRaven.stats) {
      return null;
    }
    return migrateLoadedState(parsed, false);
  } catch {
    return null;
  }
}
