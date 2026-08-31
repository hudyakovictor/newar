/**
 * Логика турнира «как в покере» (док 15 §4, док 17 §4, док 18 §5):
 * один стол, одно задание на всех, окно 5 мин, личный секундомер.
 * Чистые функции — покрыты тестами.
 */

import seedrandom from 'seedrandom';

export interface TournamentResult {
  nick: string;
  avatar: string;
  level: number;
  score: number;
  /** личное время, сек (меньше — лучше) */
  timeSec: number;
  isPlayer?: boolean;
}

/** Доли призового пула для мест 1–7 (8-е место — 0). В сумме 0.85: остаток 15% пула — накопление сезона. */
export const PRIZE_SHARES = [0.35, 0.2, 0.12, 0.08, 0.05, 0.03, 0.02] as const;
/** Рейк стола (пул = 85% взносов — док 00 §8). */
export const RAKE = 0.15;
/** Сезонные очки за топ-4 (док 15). */
export const SEASON_POINTS = [8, 5, 3, 1] as const;

export function prizePool(entryFee: number, players: number): number {
  return Math.round(entryFee * players * (1 - RAKE));
}

/** Выплата за место (монеты). */
export function payoutFor(place: number, entryFee: number, players: number): number {
  const pool = prizePool(entryFee, players);
  if (place < 1 || place > PRIZE_SHARES.length) return 0;
  return Math.round(pool * PRIZE_SHARES[place - 1]);
}

export function seasonPointsFor(place: number): number {
  return SEASON_POINTS[place - 1] ?? 0;
}

/**
 * Ранжирование раунда (док 01 §11):
 * 1) скор (больше — лучше) → 2) личное время (меньше — лучше) → 3) тай-брейк старта (раньше — лучше).
 * sorted+stable: тай-брейк старта = порядок в исходном массиве.
 */
export function rankRound(results: TournamentResult[]): TournamentResult[] {
  return results
    .map((r, i) => ({ r, i }))
    .sort((a, b) => b.r.score - a.r.score || a.r.timeSec - b.r.timeSec || a.i - b.i)
    .map((x) => x.r);
}

/** Формат времени мм:сс.д для личного секундомера. */
export function formatStopwatch(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const d = Math.floor((sec * 10) % 10);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${d}`;
}

/** Симуляция остальных участников: детерминированные результаты (seed — турнир). */
export function mockOpponents(seed: string, count: number, _player: TournamentResult): TournamentResult[] {
  const rng = seedrandom(seed);
  const names = ['crypto_master', 'redline_77', 'market_wizard', 'echo_chamber', 'hares_pocket', 'dark_whale', 'signal_hermit'];
  const avatars = ['Звезда', 'Импульс', 'Страж', 'Волк', 'Флагман', 'Снайпер', 'Звезда'];
  return Array.from({ length: Math.min(count, names.length) }, (_, i) => ({
    nick: names[i],
    avatar: avatars[i],
    level: 8 + Math.floor(rng() * 40),
    score: Math.floor(rng() * 60) + 20 + (i % 3 === 0 ? 20 : 0),
    timeSec: Math.round((55 + rng() * 170) * 10) / 10,
    isPlayer: false,
  }));
}
