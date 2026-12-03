import {
  AccessoryId,
  DrinkId,
  EyeColor,
  FeatherSheen,
  FoodId,
  FoodPrepType,
  GameState,
  LifeStage,
  MateVariationId,
  NestMaterialId,
  RoomDecorId,
  Temperament,
  WindowViewId,
} from '../types/game';

export interface StageDefinition {
  id: LifeStage;
  label: string;
  durationHours: number; // real hours until next stage (adult is open-ended)
  shortDesc: string;
  order: number;
}

export const LIFE_STAGES: StageDefinition[] = [
  {
    id: 'egg',
    label: 'Яйце',
    durationHours: 24,
    shortDesc: 'Тихе тепло у гнізді — погладьте шкаралупу, протріть її й наспівайте колискову.',
    order: 0,
  },
  {
    id: 'hatchling',
    label: 'Пташеня',
    durationHours: 48,
    shortDesc: 'Крихітне скуйовджене маля. Любить м’які крихти, ягоди, черв’ячків і довгий сон.',
    order: 1,
  },
  {
    id: 'fledgling',
    label: 'Злеток',
    durationHours: 84,
    shortDesc: 'Незграбний підліток із розтріпаним пір’ям. Вчиться літати й вирушає у перші вилазки.',
    order: 2,
  },
  {
    id: 'young',
    label: 'Молодий крук',
    durationHours: 132,
    shortDesc: 'Стрункий, кмітливий і допитливий. Має власні смаки й приносить справжні скарби.',
    order: 3,
  },
  {
    id: 'adult',
    label: 'Дорослий крук',
    durationHours: 120,
    shortDesc: 'Величний птах із полиском на крилах. На підвіконня починає прилітати дика пара.',
    order: 4,
  },
];

export const STAGE_MAP: Record<LifeStage, StageDefinition> = Object.fromEntries(
  LIFE_STAGES.map((s) => [s.id, s])
) as Record<LifeStage, StageDefinition>;

export interface FoodItem {
  id: FoodId;
  name: string;
  description: string;
  hungerGain: number;
  moodGain: number;
  energyGain: number;
  softForHatchling: boolean;
  unlimited?: boolean;
  sourceLabel: string;
  prepType?: FoodPrepType;
  mateAffectionGain: number;
  category: 'forest' | 'scholar' | 'neutral';
}

export const FOOD_ITEMS: FoodItem[] = [
  // === HOME UNLIMITED STAPLES (∞) ===
  {
    id: 'seeds',
    name: 'Насіння',
    description: 'Жменька соняшникового та гарбузового насіння — завжди є на горищі.',
    hungerGain: 15,
    moodGain: 4,
    energyGain: 3,
    softForHatchling: false,
    unlimited: true,
    sourceLabel: 'Домашній запас',
    mateAffectionGain: 10,
    category: 'neutral',
  },
  {
    id: 'soft_crumbs',
    name: 'М’які крихти',
    description: 'Теплі запашні хлібно-зернові крихти — ніжні навіть для найменшого пташеняти.',
    hungerGain: 16,
    moodGain: 5,
    energyGain: 4,
    softForHatchling: true,
    unlimited: true,
    sourceLabel: 'Домашній запас',
    mateAffectionGain: 10,
    category: 'neutral',
  },

  // === MISTY PARK / FOREST ===
  {
    id: 'berries',
    name: 'Лісові ягоди',
    description: 'М’які стиглі чорниці та ожина — ідеальні для пташенят і дорослих.',
    hungerGain: 18,
    moodGain: 8,
    energyGain: 5,
    softForHatchling: true,
    sourceLabel: 'Парк / біля вікна',
    mateAffectionGain: 18,
    category: 'forest',
  },
  {
    id: 'earthworms',
    name: 'Дощові черв’яки',
    description: 'Свіжі після дощу — поживна класика, що пробуджує мисливський хист.',
    hungerGain: 24,
    moodGain: 6,
    energyGain: 6,
    softForHatchling: true,
    sourceLabel: 'Парк / біля вікна',
    mateAffectionGain: 18,
    category: 'forest',
  },
  {
    id: 'walnut',
    name: 'Волоський горіх',
    description: 'Постукайте по шкаралупі, щоб розколоти й дістати золотисте ядро.',
    hungerGain: 26,
    moodGain: 12,
    energyGain: 8,
    softForHatchling: false,
    sourceLabel: 'Туманний парк',
    prepType: 'crack_walnut',
    mateAffectionGain: 24,
    category: 'scholar',
  },
  {
    id: 'crunchy_beetle',
    name: 'Хрусткий жук',
    description: 'Смарагдовий лісовий жук — улюблений делікатес із парку та гри в наперстки.',
    hungerGain: 22,
    moodGain: 13,
    energyGain: 9,
    softForHatchling: false,
    sourceLabel: 'Парк / Наперстки',
    mateAffectionGain: 26,
    category: 'forest',
  },
  {
    id: 'sweet_acorn',
    name: 'Солодкий жолудь',
    description: 'Зніміть різьблену шапочку, щоб відкрити блискучий осінній плід.',
    hungerGain: 21,
    moodGain: 11,
    energyGain: 7,
    softForHatchling: false,
    sourceLabel: 'Туманний парк',
    prepType: 'pop_acorn',
    mateAffectionGain: 24,
    category: 'forest',
  },

  // === OLD DEPOT / TOWN ===
  {
    id: 'cheese',
    name: 'Шматочок сиру',
    description: 'Запашний витриманий сир — наріжте на дрібні скибочки для зручного дзьобання.',
    hungerGain: 23,
    moodGain: 11,
    energyGain: 6,
    softForHatchling: false,
    sourceLabel: 'Старе депо',
    prepType: 'slice',
    mateAffectionGain: 24,
    category: 'scholar',
  },
  {
    id: 'apple_slice',
    name: 'Скибка яблука',
    description: 'Соковите садове яблуко з медовим ароматом — наріжте його тонкими часточками.',
    hungerGain: 19,
    moodGain: 9,
    energyGain: 7,
    softForHatchling: true,
    sourceLabel: 'Старе депо',
    prepType: 'slice',
    mateAffectionGain: 20,
    category: 'neutral',
  },
  {
    id: 'quail_egg',
    name: 'Перепелине яйце',
    description: 'Ніжний делікатес у плямистій шкаралупі — легенько очистіть перед подачею.',
    hungerGain: 28,
    moodGain: 12,
    energyGain: 10,
    softForHatchling: true,
    sourceLabel: 'Старе депо',
    prepType: 'peel_egg',
    mateAffectionGain: 26,
    category: 'forest',
  },
  {
    id: 'dried_fig',
    name: 'Сушений інжир',
    description: 'Солодкий південний плід зі старої крамниці — заряджає теплом і настроєм.',
    hungerGain: 22,
    moodGain: 14,
    energyGain: 9,
    softForHatchling: true,
    sourceLabel: 'Старе депо',
    mateAffectionGain: 28,
    category: 'scholar',
  },
  {
    id: 'honey_rusk',
    name: 'Медовий сухарик',
    description: 'Хрумкий грінок із краплею теплого бурштинового меду — справжнє свято.',
    hungerGain: 24,
    moodGain: 13,
    energyGain: 8,
    softForHatchling: false,
    sourceLabel: 'Старе депо',
    prepType: 'drizzle_honey',
    mateAffectionGain: 26,
    category: 'scholar',
  },

  // === RIVER BANK / BELL TOWER (RARE DELICACIES) ===
  {
    id: 'river_fish',
    name: 'Дрібна річкова рибка',
    description: 'Срібляста свіжа рибка з мілководдя — найбажаніший трофей для дорослого крука.',
    hungerGain: 32,
    moodGain: 15,
    energyGain: 12,
    softForHatchling: false,
    sourceLabel: 'Берег річки',
    mateAffectionGain: 30,
    category: 'forest',
  },
  {
    id: 'river_snail',
    name: 'Річковий равлик',
    description: 'Рідкісний смаколик із кам’янистого берега та старих веж — дарує особливу прихильність пари.',
    hungerGain: 28,
    moodGain: 14,
    energyGain: 10,
    softForHatchling: false,
    sourceLabel: 'Річка / Дзвіниця',
    mateAffectionGain: 30,
    category: 'forest',
  },
];

export const FOOD_MAP: Record<FoodId, FoodItem> = Object.fromEntries(
  FOOD_ITEMS.map((f) => [f.id, f])
) as Record<FoodId, FoodItem>;

export interface DrinkItem {
  id: DrinkId;
  name: string;
  description: string;
  thirstGain: number;
  moodGain: number;
  energyGain: number;
  unlimited?: boolean;
  sourceLabel: string;
  prepType?: FoodPrepType;
  steepColor?: string;
}

export const DRINK_ITEMS: DrinkItem[] = [
  // === HOME UNLIMITED (∞) ===
  {
    id: 'spring_water',
    name: 'Джерельна вода',
    description: 'Прохолодна і прозора, завжди стоїть у глечику на горищі.',
    thirstGain: 30,
    moodGain: 3,
    energyGain: 2,
    unlimited: true,
    sourceLabel: 'Домашній запас',
  },

  // === WEATHER-GATHERED ===
  {
    id: 'rainwater',
    name: 'Дощова вода',
    description: 'Зібрана у керамічній мисочці під час дощу — пахне небом і мохом.',
    thirstGain: 28,
    moodGain: 8,
    energyGain: 5,
    sourceLabel: 'Під час дощу',
  },
  {
    id: 'morning_dew',
    name: 'Ранкова роса',
    description: 'Кришталеві краплі зі світанкового листя — м’яко відновлюють бадьорість та енергію.',
    thirstGain: 26,
    moodGain: 7,
    energyGain: 18,
    sourceLabel: 'На світанку',
  },

  // === EXPEDITION DRINKS & HERBAL BREWS ===
  {
    id: 'chamomile_tea',
    name: 'Настій ромашки',
    description: 'Ледь теплий трав’яний настій, що заспокоює перед вечірнім сном.',
    thirstGain: 24,
    moodGain: 12,
    energyGain: 8,
    sourceLabel: 'Вилазки',
    prepType: 'brew_tea',
    steepColor: '#E0B24C',
  },
  {
    id: 'rosehip_tea',
    name: 'Настій шипшини',
    description: 'Рубіновий осінній відвар, що помітно піднімає настрій і зігріває.',
    thirstGain: 24,
    moodGain: 18,
    energyGain: 7,
    sourceLabel: 'Вилазки',
    prepType: 'brew_tea',
    steepColor: '#B84747',
  },
  {
    id: 'birch_sap',
    name: 'Березовий сік',
    description: 'Ледь солодкуватий прозорий сік весняного лісу — освіжає крила.',
    thirstGain: 32,
    moodGain: 9,
    energyGain: 11,
    sourceLabel: 'Туманний парк',
  },
  {
    id: 'mint_brew',
    name: 'М’ятний відвар',
    description: 'Прохолодний духмяний настій дикої м’яти — дарує ясність і легкість.',
    thirstGain: 26,
    moodGain: 13,
    energyGain: 10,
    sourceLabel: 'Вилазки',
    prepType: 'brew_tea',
    steepColor: '#6EA383',
  },
  // === 2 SURPRISE DRINKS ===
  {
    id: 'linden_honey_tea',
    name: 'Липовий цвіт із медом',
    description: 'Золотистий духмяний настій липи з краплею меду — огортає затишком і теплом.',
    thirstGain: 26,
    moodGain: 16,
    energyGain: 12,
    sourceLabel: 'Вилазки',
    prepType: 'brew_tea',
    steepColor: '#E8A83E',
  },
  {
    id: 'rowan_elixir',
    name: 'Горобиновий напій',
    description: 'Терпкий янтарно-червоний напій із примороженої горобини — бадьорить і додає сил.',
    thirstGain: 28,
    moodGain: 14,
    energyGain: 15,
    sourceLabel: 'Дзвіниця / річка',
  },
];

export const DRINK_MAP: Record<DrinkId, DrinkItem> = Object.fromEntries(
  DRINK_ITEMS.map((d) => [d.id, d])
) as Record<DrinkId, DrinkItem>;

export const EYE_COLOR_META: Record<
  EyeColor,
  { name: string; hex: string; highlight: string }
> = {
  amber: { name: 'Бурштинові', hex: '#E09B3D', highlight: '#FCE39D' },
  'ice-blue': { name: 'Крижано-блакитні', hex: '#88BFD4', highlight: '#DCF4FC' },
  violet: { name: 'Фіалкові', hex: '#9D7EC2', highlight: '#DECFF2' },
  'dark-brown': { name: 'Темно-каштанові', hex: '#7A543E', highlight: '#C29A7A' },
};

export const FEATHER_SHEEN_META: Record<
  FeatherSheen,
  {
    name: string;
    base: string;
    dark: string;
    sheen: string;
    wingTip?: string;
    swatchGradient?: string;
    rare?: boolean;
  }
> = {
  'classic-black': {
    name: 'Класичний чорний',
    base: '#1A1C22',
    dark: '#0E0F14',
    sheen: '#373C48',
  },
  'midnight-blue': {
    name: 'Північний синій',
    base: '#171C28',
    dark: '#0D1018',
    sheen: '#2E4063',
  },
  emerald: {
    name: 'Смарагдовий відлив',
    base: '#151D1B',
    dark: '#0B100F',
    sheen: '#2A4A40',
  },
  purple: {
    name: 'Ожиновий відлив',
    base: '#1D1824',
    dark: '#100D15',
    sheen: '#453357',
  },
  'white-tips': {
    name: 'Білі кінчики',
    base: '#1A1D24',
    dark: '#0E1016',
    sheen: '#3B4252',
    wingTip: '#E3E7EF',
  },
  'ash-gray': {
    name: 'Попелясто-сірий',
    base: '#5E6068',
    dark: '#35373D',
    sheen: '#868992',
  },
  'milky-white': {
    name: 'Молочно-білий',
    base: '#D9D0BE',
    dark: '#9C9383',
    sheen: '#F0E9DA',
    rare: true,
  },
  'mother-of-pearl': {
    name: 'Воронячий перламутр',
    base: '#161A20',
    dark: '#0B0D11',
    sheen: '#2F4652',
    swatchGradient: 'linear-gradient(135deg, #12151B 22%, #294359 52%, #29473D 76%, #45353B 100%)',
    rare: true,
  },
};

export const TEMPERAMENTS: Temperament[] = [
  'спокійний',
  'допитливий',
  'ніжний',
  'мрійливий',
  'незалежний',
];

export interface UnlockableItem<T extends string> {
  id: T;
  name: string;
  description: string;
  unlockHint: string;
  isUnlocked: (state: GameState) => boolean;
}

const STAGE_ORDER: Record<LifeStage, number> = {
  egg: 0,
  hatchling: 1,
  fledgling: 2,
  young: 3,
  adult: 4,
};

function trinketCount(state: GameState): number {
  return Object.keys(state.collectedTrinkets).length;
}

function hasReachedStage(state: GameState, target: LifeStage): boolean {
  if (state.dynastyHistory.length > 0) return true;
  return STAGE_ORDER[state.currentRaven.stage] >= STAGE_ORDER[target];
}

export const ACCESSORY_ITEMS: UnlockableItem<AccessoryId>[] = [
  {
    id: 'knitted_scarf',
    name: 'В’язаний шарфик',
    description: 'Теплий вовняний шарф кольору стиглої брусниці — м’яко огортає шию крука.',
    unlockHint: 'Відкривається зі стадії «Пташеня»',
    isUnlocked: (state) => hasReachedStage(state, 'hatchling'),
  },
  {
    id: 'berry_wreath',
    name: 'Віночок із сухих ягід',
    description: 'Осінній віночок із тонких гілочок і темно-червоних ягід шипшини на голову.',
    unlockHint: 'Відкривається зі стадії «Пташеня»',
    isUnlocked: (state) => hasReachedStage(state, 'hatchling'),
  },
  {
    id: 'fluffy_crest',
    name: 'Спушений чубчик',
    description: 'Кілька грайливих пір’їнок на маківці в тон окрасу — додає круку особливої вдачі.',
    unlockHint: 'Відкривається зі стадії «Пташеня»',
    isUnlocked: (state) => hasReachedStage(state, 'hatchling'),
  },
  {
    id: 'lavender_sprig',
    name: 'Гілочка лаванди',
    description: 'Духмяна суха гілочка лаванди, охайно закріплена біля шиї та плеча крила.',
    unlockHint: 'Відкривається зі стадії «Пташеня»',
    isUnlocked: (state) => hasReachedStage(state, 'hatchling'),
  },
  {
    id: 'knitted_beret',
    name: 'В’язаний берет',
    description: 'Затишний темно-зелений в’язаний берет, злегка нахилений набік у стилі старого міста.',
    unlockHint: 'Відкривається зі стадії «Пташеня» або після 1 дрібнички',
    isUnlocked: (state) => hasReachedStage(state, 'hatchling') || trinketCount(state) >= 1,
  },
  {
    id: 'copper_ring',
    name: 'Мідне кільце на лапку',
    description: 'Тонка мідна обручка з гравіюванням місяця — оберіг мандрівного птаха.',
    unlockHint: 'Відкривається після 2 знайдених дрібничок або зі стадії «Злеток»',
    isUnlocked: (state) => trinketCount(state) >= 2 || hasReachedStage(state, 'fledgling'),
  },
  {
    id: 'moon_brooch',
    name: 'Срібна брошка-місяць',
    description: 'Крихітний срібний півмісяць із тихим полиском, приколотий на грудях крука.',
    unlockHint: 'Відкривається зі стадії «Злеток» або після 2 знайдених дрібничок',
    isUnlocked: (state) => hasReachedStage(state, 'fledgling') || trinketCount(state) >= 2,
  },
  {
    id: 'antique_bowtie',
    name: 'Оксамитовий бантик',
    description: 'Крихітний сливово-бордовий бантик із латунною застібкою для вечірніх бесід.',
    unlockHint: 'Відкривається зі стадії «Злеток» або після 3 знайдених дрібничок',
    isUnlocked: (state) => hasReachedStage(state, 'fledgling') || trinketCount(state) >= 3,
  },
  {
    id: 'tiny_monocle',
    name: 'Крихітний монокль',
    description: 'Тонкий латунний монокль на одне око з делікатним золотим ланцюжком.',
    unlockHint: 'Відкривається після 3 знайдених дрібничок або зі стадії «Молодий крук»',
    isUnlocked: (state) => trinketCount(state) >= 3 || hasReachedStage(state, 'young'),
  },
  {
    id: 'key_pendant',
    name: 'Підвіска-ключик',
    description: 'Крихітний латунний ключик на лляній нитці, що тихо подзенькує при стрибках.',
    unlockHint: 'Відкривається після 5 знайдених дрібничок або зі стадії «Молодий крук»',
    isUnlocked: (state) => trinketCount(state) >= 5 || hasReachedStage(state, 'young'),
  },
  {
    id: 'tiny_satchel',
    name: 'Сумка-листоноша',
    description: 'Шкіряна торбинка через крило для найцінніших знахідок із далеких дахів.',
    unlockHint: 'Відкривається зі стадії «Молодий крук» або після 6 дрібничок',
    isUnlocked: (state) => trinketCount(state) >= 6 || hasReachedStage(state, 'young'),
  },
  {
    id: 'firefly_lantern_charm',
    name: 'Підвіска-світлячок',
    description: 'Мініатюрна скляна колбочка з теплою іскрою світлячка, що лагідно жевріє в сутінках.',
    unlockHint: 'Відкривається зі стадії «Молодий крук» або після 4 знайдених дрібничок',
    isUnlocked: (state) => trinketCount(state) >= 4 || hasReachedStage(state, 'young'),
  },
];

export const NEST_MATERIALS: UnlockableItem<NestMaterialId>[] = [
  {
    id: 'twigs',
    name: 'Плетені гілочки',
    description: 'Просте, але міцне гніздечко з березових гілочок і сухого листя.',
    unlockHint: 'Доступно від початку',
    isUnlocked: () => true,
  },
  {
    id: 'moss',
    name: 'Лісовий мох',
    description: 'М’яка подушка з оксамитового лісового моху, що тримає приємну прохолоду й аромат.',
    unlockHint: 'Доступно від початку',
    isUnlocked: () => true,
  },
  {
    id: 'dried_herbs',
    name: 'Сухі трави',
    description: 'Пучки лаванди, полину й чебрецю — сповнюють горище спокійним запахом літа.',
    unlockHint: 'Відкривається зі стадії «Злеток» або після 3 дрібничок',
    isUnlocked: (state) => hasReachedStage(state, 'fledgling') || trinketCount(state) >= 3,
  },
  {
    id: 'velvet',
    name: 'Оксамит',
    description: 'Клаптик старого бордового оксамиту зі скрині — королівська м’якість для сну.',
    unlockHint: 'Відкривається після 7 знайдених дрібничок або зі стадії «Дорослий крук»',
    isUnlocked: (state) => trinketCount(state) >= 7 || hasReachedStage(state, 'adult'),
  },
];

export const WINDOW_VIEW_ITEMS: UnlockableItem<WindowViewId>[] = [
  {
    id: 'old_town',
    name: 'Дахи старого міста',
    description: 'Черепичні силуети, дзвіниця на горизонті й теплі вогники вечірніх вікон.',
    unlockHint: 'Доступно від початку',
    isUnlocked: () => true,
  },
  {
    id: 'pine_forest',
    name: 'Хвойний ліс',
    description: 'Густі темно-зелені ялини, повільні стрічки туману й далеке місячне сяйво.',
    unlockHint: 'Доступно від початку',
    isUnlocked: () => true,
  },
  {
    id: 'night_lighthouse',
    name: 'Нічний маяк',
    description: 'Морське узбережжя, тихі хвилі та теплий промінь старого маяка над водою.',
    unlockHint: 'Доступно від початку',
    isUnlocked: () => true,
  },
  {
    id: 'misty_mountains',
    name: 'Туманні гори',
    description: 'Багатошарові гірські хребти й м’які хмари, що пливуть крізь ущелини.',
    unlockHint: 'Доступно від початку',
    isUnlocked: () => true,
  },
  {
    id: 'starry_observatory',
    name: 'Купол обсерваторії',
    description: 'Старовинна обсерваторія серед кипарисів із рідкісними падаючими зорями у небі.',
    unlockHint: 'Доступно від початку',
    isUnlocked: () => true,
  },
  {
    id: 'botanical_greenhouse',
    name: 'Скляна оранжерея',
    description: 'Затишна вікторіанська оранжерея в саду, що м’яко світиться бурштиновими ліхтарями.',
    unlockHint: 'Доступно від початку',
    isUnlocked: () => true,
  },
];

export const ROOM_DECOR_ITEMS: UnlockableItem<RoomDecorId>[] = [
  {
    id: 'candles',
    name: 'Свічки',
    description: 'Кілька бджолиних свічок різної висоти, що відкидають м’яке медове сяйво.',
    unlockHint: 'Доступно від початку',
    isUnlocked: () => true,
  },
  {
    id: 'warm_garland',
    name: 'Тепла гірлянда',
    description: 'Ніжні бурштинові вогники вздовж верхньої рами вікна, що лагідно мерехтять.',
    unlockHint: 'Доступно від початку',
    isUnlocked: () => true,
  },
  {
    id: 'hot_tea_cup',
    name: 'Чашка гарячого чаю',
    description: 'Глиняне горнятко трав’яного чаю на краю підвіконня, з якого в’ється легка пара.',
    unlockHint: 'Доступно від початку',
    isUnlocked: () => true,
  },
  {
    id: 'cozy_rug',
    name: 'Затишний плед',
    description: 'Тканий картатий килимок із китицями під гніздом, що зберігає тепло дощок.',
    unlockHint: 'Доступно від початку',
    isUnlocked: () => true,
  },
  {
    id: 'dried_herbs_bundle',
    name: 'Пучки сухих трав',
    description: 'Підвішені біля вікна букетики лаванди, полину й деревію, що пахнуть серпнем.',
    unlockHint: 'Доступно від початку',
    isUnlocked: () => true,
  },
  {
    id: 'dreamcatcher',
    name: 'Ловець снів',
    description: 'Плетене кільце з м’якими пір’їнками у кутку вікна, що тихо колишеться від протягу.',
    unlockHint: 'Доступно від початку',
    isUnlocked: () => true,
  },
  {
    id: 'old_books',
    name: 'Стос старих книг',
    description: 'Потерті томики ботаніки й астрономії на краю підвіконня — улюблене сідало мислителя.',
    unlockHint: 'Відкривається після 2 знайдених дрібничок або зі стадії «Пташеня»',
    isUnlocked: (state) => trinketCount(state) >= 2 || hasReachedStage(state, 'hatchling'),
  },
  {
    id: 'brass_spyglass',
    name: 'Мідна підзорна труба',
    description: 'Старовинна латунна труба на маленькій тринозі, спрямована у вечірнє небо.',
    unlockHint: 'Відкривається зі стадії «Злеток» або після 3 знайдених дрібничок',
    isUnlocked: (state) => trinketCount(state) >= 3 || hasReachedStage(state, 'fledgling'),
  },
  {
    id: 'stained_glass_sun',
    name: 'Вітражна підвіска',
    description: 'Бурштиново-бірюзовий вітражний місяць у кутку шибки, що ловить світло дня й ночі.',
    unlockHint: 'Доступно від початку',
    isUnlocked: () => true,
  },
  {
    id: 'wall_clock',
    name: 'Годинник із маятником',
    description: 'Старовинний дерев’яний настінний годинник із мідним маятником над поличками.',
    unlockHint: 'Відкривається після 4 знайдених дрібничок або зі стадії «Молодий крук»',
    isUnlocked: (state) => trinketCount(state) >= 4 || hasReachedStage(state, 'young'),
  },
];

export interface ExpeditionZone {
  id: string;
  name: string;
  subtitle: string;
  durationHours: number;
  minStage: LifeStage;
  rarityWeights: { common: number; rare: number; mystical: number };
  foodDrops: FoodId[];
  drinkDrops: DrinkId[];
}

export const EXPEDITION_ZONES: ExpeditionZone[] = [
  {
    id: 'misty_park',
    name: 'Туманний парк і старі алеї',
    subtitle: 'Тихий політ над лавками, каштанами й забутими кишеньковими дрібницями.',
    durationHours: 2,
    minStage: 'fledgling',
    rarityWeights: { common: 0.65, rare: 0.28, mystical: 0.07 },
    foodDrops: ['berries', 'earthworms', 'walnut', 'crunchy_beetle', 'sweet_acorn'],
    drinkDrops: ['birch_sap', 'chamomile_tea', 'mint_brew'],
  },
  {
    id: 'old_tram_depot',
    name: 'Старе трамвайне депо й дахи',
    subtitle: 'Блискучі квитки, латунні ґудзики та теплі димарі вечірнього міста.',
    durationHours: 3,
    minStage: 'fledgling',
    rarityWeights: { common: 0.5, rare: 0.37, mystical: 0.13 },
    foodDrops: ['cheese', 'apple_slice', 'quail_egg', 'dried_fig', 'honey_rusk'],
    drinkDrops: ['chamomile_tea', 'rosehip_tea', 'linden_honey_tea'],
  },
  {
    id: 'river_fog',
    name: 'Кам’янистий берег річки',
    subtitle: 'Обточені водою скельця, черепашки й таємничі уламки після відливу.',
    durationHours: 3.5,
    minStage: 'young',
    rarityWeights: { common: 0.38, rare: 0.42, mystical: 0.2 },
    foodDrops: ['river_fish', 'river_snail', 'earthworms', 'berries'],
    drinkDrops: ['mint_brew', 'birch_sap', 'rowan_elixir'],
  },
  {
    id: 'old_bell_tower',
    name: 'Дзвіниця й забута обсерваторія',
    subtitle: 'Найвищі шпилі, де вітер шепоче легенди, а серед каменю лежать містичні реліквії.',
    durationHours: 4,
    minStage: 'young',
    rarityWeights: { common: 0.24, rare: 0.44, mystical: 0.32 },
    foodDrops: ['river_snail', 'river_fish', 'dried_fig', 'honey_rusk', 'walnut'],
    drinkDrops: ['rosehip_tea', 'linden_honey_tea', 'rowan_elixir'],
  },
];

export const SUGGESTED_RAVEN_NAMES = [
  'Воронко',
  'Тінь',
  'Бурштин',
  'Сутінок',
  'Крилань',
  'Верес',
  'Шепіт',
  'Морок',
  'Полин',
  'Янтар',
];

export const ROMAN_NUMERALS = [
  '',
  'I',
  'II',
  'III',
  'IV',
  'V',
  'VI',
  'VII',
  'VIII',
  'IX',
  'X',
  'XI',
  'XII',
];

export function toRoman(n: number): string {
  return ROMAN_NUMERALS[n] || String(n);
}

export function getStatWord(value: number): string {
  if (value >= 80) return 'Чудово';
  if (value >= 55) return 'Спокійно';
  if (value >= 30) return 'Потрібна увага';
  return 'Виснажено';
}

export interface MateVariation {
  id: MateVariationId;
  name: string;
  description: string;
  eyeColor: EyeColor;
  featherSheen: FeatherSheen;
  accentTrait: 'blossom' | 'crest' | 'violet_gleam' | 'frost_collar' | 'copper_spark';
}

export const MATE_VARIATIONS: MateVariation[] = [
  {
    id: 'forest_wanderer',
    name: 'Лісова мандрівниця',
    description: 'Крук із лісової гущавини, у чиєму пір’ї ховається смарагдовий полиск і запах хвої.',
    eyeColor: 'amber',
    featherSheen: 'emerald',
    accentTrait: 'blossom',
  },
  {
    id: 'night_wind',
    name: 'Нічний вітер',
    description: 'Стрімкий гість опівнічного неба з глибокою синню крил і крижаним поглядом.',
    eyeColor: 'ice-blue',
    featherSheen: 'midnight-blue',
    accentTrait: 'crest',
  },
  {
    id: 'twilight_shadow',
    name: 'Сутінкова тінь',
    description: 'Тихий птах із оксамитовим сливовим переливом і мрійливими фіалковими очима.',
    eyeColor: 'violet',
    featherSheen: 'purple',
    accentTrait: 'violet_gleam',
  },
  {
    id: 'winter_guest',
    name: 'Зимовий гість',
    description: 'Рідкісний мандрівник із сріблястим інеєм на кінчиках крил і крижаним поглядом.',
    eyeColor: 'ice-blue',
    featherSheen: 'white-tips',
    accentTrait: 'frost_collar',
  },
  {
    id: 'golden_scout',
    name: 'Золотоокий мандрівник',
    description: 'Гордий антрацитовий крук із теплими бурштиновими очима й мідною іскрою на крилі.',
    eyeColor: 'amber',
    featherSheen: 'classic-black',
    accentTrait: 'copper_spark',
  },
];

export const MATE_VARIATION_MAP: Record<MateVariationId, MateVariation> = Object.fromEntries(
  MATE_VARIATIONS.map((m) => [m.id, m])
) as Record<MateVariationId, MateVariation>;

