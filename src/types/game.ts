export type LifeStage = 'egg' | 'hatchling' | 'fledgling' | 'young' | 'adult';

export type EyeColor = 'amber' | 'ice-blue' | 'violet' | 'dark-brown';

export type FeatherSheen =
  | 'classic-black'
  | 'midnight-blue'
  | 'emerald'
  | 'purple'
  | 'white-tips'
  | 'ash-gray'
  | 'milky-white'
  | 'mother-of-pearl';

export type Temperament = 'спокійний' | 'допитливий' | 'ніжний' | 'мрійливий' | 'незалежний';

export type PersonalityId =
  | 'trickster'
  | 'explorer'
  | 'homebody'
  | 'philosopher'
  | 'collector'
  | 'musician';

export type QuirkId =
  | 'rain_child'
  | 'night_watch'
  | 'true_magpie'
  | 'sweet_tooth'
  | 'sleepyhead'
  | 'keen_listener'
  | 'tea_soul'
  | 'window_gazer';

export type MimicryCategory =
  | 'city'
  | 'forest'
  | 'river'
  | 'tower'
  | 'home'
  | 'weather'
  | 'mystical';

export type TouchPreferenceZone = PetZone;

export interface LearnedWord {
  word: string;
  source: MimicryCategory;
  learnedAt: number;
  inherited?: boolean;
}

export type FoodId =
  | 'seeds'
  | 'soft_crumbs'
  | 'berries'
  | 'earthworms'
  | 'walnut'
  | 'crunchy_beetle'
  | 'sweet_acorn'
  | 'cheese'
  | 'apple_slice'
  | 'quail_egg'
  | 'dried_fig'
  | 'honey_rusk'
  | 'river_fish'
  | 'river_snail';

export type DrinkId =
  | 'spring_water'
  | 'rainwater'
  | 'morning_dew'
  | 'chamomile_tea'
  | 'rosehip_tea'
  | 'birch_sap'
  | 'mint_brew'
  | 'linden_honey_tea'
  | 'rowan_elixir';

export type FoodPrepType =
  | 'crack_walnut'
  | 'slice'
  | 'peel_egg'
  | 'brew_tea'
  | 'pop_acorn'
  | 'drizzle_honey';

export type PetZone =
  | 'head_neck'
  | 'back_wing'
  | 'beak'
  | 'feet_tail'
  | 'belly'
  | 'crest_crown';

export interface PantryState {
  foods: Partial<Record<FoodId, number>>;
  drinks: Partial<Record<DrinkId, number>>;
}

export interface WeatherCollectState {
  rain: number;
  dawn: number;
}

export type AccessoryId =
  | 'knitted_scarf'
  | 'copper_ring'
  | 'key_pendant'
  | 'tiny_satchel'
  | 'berry_wreath'
  | 'tiny_monocle'
  | 'moon_brooch'
  | 'knitted_beret'
  | 'lavender_sprig'
  | 'fluffy_crest'
  | 'antique_bowtie'
  | 'firefly_lantern_charm';

export type NestMaterialId = 'twigs' | 'moss' | 'dried_herbs' | 'velvet';

export type RoomDecorId =
  | 'candles'
  | 'old_books'
  | 'warm_garland'
  | 'dried_herbs_bundle'
  | 'hot_tea_cup'
  | 'dreamcatcher'
  | 'brass_spyglass'
  | 'cozy_rug'
  | 'stained_glass_sun'
  | 'wall_clock';

export type WindowViewId =
  | 'old_town'
  | 'pine_forest'
  | 'night_lighthouse'
  | 'misty_mountains'
  | 'starry_observatory'
  | 'botanical_greenhouse';

export type MateVariationId =
  | 'forest_wanderer'
  | 'night_wind'
  | 'twilight_shadow'
  | 'winter_guest'
  | 'golden_scout';

export type TrinketRarity = 'common' | 'rare' | 'mystical';

export type RelicBonusType =
  | 'rare_chance'
  | 'mystical_chance'
  | 'mood_calm'
  | 'expedition_speed'
  | 'slow_hunger'
  | 'mate_charm';

export interface RelicBonus {
  type: RelicBonusType;
  value: number; // e.g., 0.15 for +15%
  label: string;
}

export interface TrinketDefinition {
  id: string;
  name: string;
  rarity: TrinketRarity;
  locationTag: string;
  story: string;
  reflection: string;
  relicBonus: RelicBonus;
  palette: Record<string, string>;
  /** 12x12 crisp pixel matrix using '.' for transparent and keys from palette */
  sprite: string[];
}

export interface RavenStats {
  hunger: number; // 0..100 (Ситість)
  thirst: number; // 0..100 (Спрага)
  cleanliness: number; // 0..100 (Чистота)
  mood: number; // 0..100 (Настрій)
  energy: number; // 0..100 (Енергія)
}

export interface RavenGenetics {
  eyeColor: EyeColor;
  featherSheen: FeatherSheen;
  temperament: Temperament;
}

export interface RavenPreferences {
  favoriteFood: FoodId;
  dislikedFood: FoodId;
  favoriteDrink: DrinkId;
  dislikedDrink: DrinkId;
  discoveredFoods: FoodId[];
  discoveredDrinks: DrinkId[];
}

export interface CareProfile {
  forestMeals: number;
  scholarCare: number;
  expeditionsCompleted: number;
  hygieneActs: number;
  petActs: number;
  lullabiesPlayed: number;
}

export interface EggCareState {
  warmth: number; // 0..100
  clean: number; // 0..100
  lullabies: number;
}

export type MiniGameId = 'shells' | 'foil_ball' | 'rhythm_tap' | 'magpie_eye';

export type FoilOutcome = 'snack' | 'shiny_speed' | 'empty_foil';

export interface MiniGameFinishPayload {
  game: MiniGameId;
  won: boolean;
  foilOutcome?: FoilOutcome;
  foilSnackId?: 'walnut' | 'crunchy_beetle';
  score?: number;
}

export interface RavenActiveBuffs {
  expeditionSpeedBuff?: boolean; // -15% next expedition duration (Foil Ball)
  sharpEyeBuff?: boolean; // +Rare/Mystical chance on next expedition (Magpie Eye)
}

export interface RavenState {
  id: string;
  name: string;
  hasChosenName: boolean;
  generation: number;
  createdAt: number;
  stage: LifeStage;
  ageHours: number;
  stageHours: number;
  stats: RavenStats;
  genetics: RavenGenetics;
  equippedAccessories: AccessoryId[];
  preferences: RavenPreferences;
  careProfile: CareProfile;
  eggCare: EggCareState;
  mateAffection: number; // 0..100 at adult stage
  mateVisiting: boolean;
  mateVariationId: MateVariationId;
  lastMateFeedAt: number;
  lastPetMoodAt: number;
  messCount: number; // 0..3 visible droppings/twigs in nest
  isSleeping: boolean;
  lastInteractionAt: number;
  lastThought: string;
  // Unique generation identity & mimicry
  personality: PersonalityId;
  quirk: QuirkId;
  favoriteTouchZone: 'head_neck' | 'back_wing' | 'beak';
  sensitiveTouchZone: TouchPreferenceZone;
  discoveredFavoriteZone: boolean;
  discoveredSensitiveZone: boolean;
  voicePitch: number; // 0.85..1.20 for individualized Web Audio synthesis
  vocabulary: LearnedWord[];
  vocabCap: number; // 6..8 words per generation
  activeBuffs?: RavenActiveBuffs;
}

export interface ActiveExpedition {
  zoneId: string;
  startedAt: number;
  endsAt: number;
  durationHours: number;
  hadSharpEye?: boolean;
  hadSpeedBuff?: boolean;
}

export interface CollectedTrinketRecord {
  id: string;
  firstFoundAt: number;
  foundCount: number;
  foundByRavenName: string;
  foundInGeneration: number;
}

export interface DynastyRecord {
  id: string;
  generation: number;
  name: string;
  title: string;
  daysLived: number;
  genetics: RavenGenetics;
  personality?: PersonalityId;
  quirk?: QuirkId;
  voicePitch?: number;
  vocabulary?: string[];
  signatureTrinketId: string | null;
  chosenRelicId: string | null;
  departedAt: number;
}

export type WhisperMoodId = 'calm' | 'tired' | 'joyful' | 'anxious' | 'thoughtful';

export interface MemoryPhoto {
  id: string;
  dataUrl: string;
  caption: string;
  ravenName: string;
  generation: number;
  stageLabel: string;
  skyLabel: string;
  createdAt: number;
}

export interface WhisperEntry {
  id: string;
  mood: WhisperMoodId;
  text: string;
  ravenReply: string;
  ravenName: string;
  createdAt: number;
}

export interface RavenNote {
  id: string;
  text: string;
  psWord?: string;
  ravenName: string;
  generation: number;
  featherSheen: FeatherSheen;
  signatureKind: 'footprint' | 'feather';
  createdAt: number;
  readAt?: number;
}

export interface GameSettings {
  soundEnabled: boolean;
  testModeEnabled: boolean;
  skyOverride: 'auto' | 'dawn' | 'day' | 'sunset' | 'night';
  rainOverride: 'auto' | 'rain' | 'clear';
  ambientAudioEnabled?: boolean;
  ambientVolume?: number;
}

export interface ForagingTripState {
  active: boolean;
  hoursAway: number;
  returnedNote: string;
}

export interface GameState {
  version: number;
  lastUpdatedAt: number;
  currentRaven: RavenState;
  expedition: ActiveExpedition | null;
  expeditionsTodayCount: number;
  expeditionDayKey: string;
  collectedTrinkets: Record<string, CollectedTrinketRecord>;
  shelfOrder: string[];
  pantry: PantryState;
  lastWindowForageAt: number;
  lastWeatherCollectAt: WeatherCollectState;
  lastMiniGameRewardAt?: Partial<Record<MiniGameId, number>>;
  equippedNest: NestMaterialId;
  equippedRoom: RoomDecorId[];
  equippedWindowView: WindowViewId;
  activeRelicId: string | null;
  dynastyHistory: DynastyRecord[];
  foragingTrip: ForagingTripState;
  memoryAlbum?: MemoryPhoto[];
  whisperJournal?: WhisperEntry[];
  lastWhisperBonusDayKey?: string;
  pendingNote?: RavenNote | null;
  ravenNotes?: RavenNote[];
  nextNoteDueAt?: number;
  settings: GameSettings;
}

export type ActiveTab = 'nest' | 'expeditions' | 'cozy' | 'dynasty';

export type CanvasAnimationMode =
  | 'idle'
  | 'petted'
  | 'pet_head'
  | 'pet_wing'
  | 'pet_beak'
  | 'pet_tickle'
  | 'pet_belly'
  | 'pet_crown'
  | 'head_shake'
  | 'eating'
  | 'drinking'
  | 'bathing'
  | 'brushing'
  | 'hopping'
  | 'warming'
  | 'lullaby'
  | 'mate_greet';
