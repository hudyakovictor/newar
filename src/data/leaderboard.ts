import seedrandom from 'seedrandom';
import { playerStore } from '../state/playerStore';
import { levelFromXp } from '../state/playerStore';

/**
 * Лидерборд прототипа (док 17 §6): один глобальный рейтинг, чата нет.
 * Сезонные очки игрока — из последних турниров (рекорд в playerStore),
 * остальные участники — детерминированные моки (seed — сезон).
 */

export interface LeaderRow {
  nick: string;
  avatar: string;
  level: number;
  seasonPts: number;
  isPlayer: boolean;
}

const MOCK: { nick: string; avatar: string }[] = [
  { nick: 'crypto_master', avatar: 'Звезда' },
  { nick: 'redline_77', avatar: 'Импульс' },
  { nick: 'market_wizard', avatar: 'Страж' },
  { nick: 'echo_chamber', avatar: 'Волк' },
  { nick: 'hares_pocket', avatar: 'Флагман' },
  { nick: 'dark_whale', avatar: 'Снайпер' },
  { nick: 'signal_hermit', avatar: 'Звезда' },
  { nick: 'liquidity_ghost', avatar: 'Импульс' },
  { nick: 'chart_priest', avatar: 'Страж' },
  { nick: 'risk_ranger', avatar: 'Волк' },
];

/** Топ-10 сезона (сезон 1 — «Бычий»): игрок вставляется по своим очкам. */
export function seasonTable(seed = 'season-1-bull'): LeaderRow[] {
  const rng = seedrandom(seed);
  const st = playerStore.getState();
  const myPts = st.seasonPts ?? 96; // миграция: старые сохранения без поля
  const myLevel = levelFromXp(st.xp);

  const rows: LeaderRow[] = MOCK.map((m, i) => ({
    nick: m.nick,
    avatar: m.avatar,
    level: 62 - i * 3 - Math.floor(rng() * 3),
    seasonPts: 1240 - i * 118 + Math.floor(rng() * 40),
    isPlayer: false,
  }));

  rows.push({ nick: st.nick || 'trader_rio', avatar: st.avatar, level: myLevel, seasonPts: myPts, isPlayer: true });
  rows.sort((a, b) => b.seasonPts - a.seasonPts);

  // игрок всегда в топ-10 (прототип: не показываем «пустой» список)
  const me = rows.find((r) => r.isPlayer);
  if (me && rows.indexOf(me) >= 10) {
    rows.splice(rows.indexOf(me), 1);
    rows.splice(9, 0, me);
  }
  return rows.slice(0, 10);
}

/** Место игрока и разрыв до следующего места (для полосы прогресса). */
export function myRow(rows: LeaderRow[]): { place: number; row: LeaderRow; gap: number; next: number } | null {
  const idx = rows.findIndex((r) => r.isPlayer);
  if (idx < 0) return null;
  const row = rows[idx];
  const next = idx > 0 ? rows[idx - 1].seasonPts : row.seasonPts;
  return { place: idx + 1, row, gap: Math.max(0, next - row.seasonPts), next };
}
