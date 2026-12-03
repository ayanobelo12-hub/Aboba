export type MoonPhaseId =
  | 'new'
  | 'waxing_crescent'
  | 'first_quarter'
  | 'waxing_gibbous'
  | 'full'
  | 'waning_gibbous'
  | 'last_quarter'
  | 'waning_crescent';

export interface MoonPhaseInfo {
  id: MoonPhaseId;
  /** 0 = new moon, 0.25 = first quarter, 0.5 = full moon, 0.75 = last quarter */
  phase: number;
  /** Illuminated fraction 0..1 */
  illumination: number;
  label: string;
  isFullMoon: boolean;
}

// Known astronomical New Moon epoch: Jan 6, 2000 18:14 UTC
const KNOWN_NEW_MOON_MS = Date.UTC(2000, 0, 6, 18, 14, 0);
const SYNODIC_MONTH_MS = 29.53058867 * 24 * 60 * 60 * 1000;

export function getMoonPhaseInfo(date: Date = new Date()): MoonPhaseInfo {
  const diff = date.getTime() - KNOWN_NEW_MOON_MS;
  const raw = (diff % SYNODIC_MONTH_MS) / SYNODIC_MONTH_MS;
  const phase = raw < 0 ? raw + 1 : raw; // 0..1
  const illumination = (1 - Math.cos(phase * Math.PI * 2)) * 0.5;
  const isFullMoon = Math.abs(phase - 0.5) <= 0.048; // ~2.8-day full-moon window

  let id: MoonPhaseId = 'new';
  let label = 'Молодик';

  if (phase < 0.045 || phase >= 0.955) {
    id = 'new';
    label = 'Молодик';
  } else if (phase < 0.21) {
    id = 'waxing_crescent';
    label = 'Молодий серп';
  } else if (phase < 0.29) {
    id = 'first_quarter';
    label = 'Перша чверть';
  } else if (phase < 0.452) {
    id = 'waxing_gibbous';
    label = 'Прибуваючий місяць';
  } else if (phase <= 0.548) {
    id = 'full';
    label = 'Повня';
  } else if (phase < 0.71) {
    id = 'waning_gibbous';
    label = 'Спадаючий місяць';
  } else if (phase < 0.79) {
    id = 'last_quarter';
    label = 'Остання чверть';
  } else {
    id = 'waning_crescent';
    label = 'Старий серп';
  }

  return {
    id,
    phase,
    illumination,
    label,
    isFullMoon,
  };
}
