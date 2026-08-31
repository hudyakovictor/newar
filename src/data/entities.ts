/** Сущности-враги (док 07: 18 из репо + 6 новых = 24). Мок-прогресс для Бестиария. */
import { playerStore } from '../state/playerStore';

export type Domain =
  | 'Графики'
  | 'Индикаторы'
  | 'Риск'
  | 'Психология'
  | 'Новости'
  | 'Токеномика'
  | 'Безопасность'
  | 'Ончейн'
  | 'Деривативы'
  | 'Нарративы'
  | 'Дисциплина'
  | 'Макро'
  | 'Исполнение'
  | 'Математика'
  | 'DeFi'
  | 'Портфель'
  | 'Система';

export interface EntityDef {
  id: string;
  name: string;
  domain: Domain;
  /** тир 1..5: обычный → чёрный лебедь (док 00 §6) */
  tier: 1 | 2 | 3 | 4 | 5;
  /** укрощена (победа: серия 5×≥95 — док 00 §6) */
  tamed: boolean;
  /** текущая серия 0..5 */
  series: number;
  attempts: number;
  best: number;
}

export const ENTITIES: EntityDef[] = [
  { id: 'fake-breakout-phantom', name: 'Fake Breakout Phantom', domain: 'Графики', tier: 1, tamed: true, series: 5, attempts: 12, best: 99 },
  { id: 'meme-mirage', name: 'Meme Mirage', domain: 'Графики', tier: 1, tamed: true, series: 5, attempts: 10, best: 97 },
  { id: 'indicator-cult', name: 'Indicator Cult', domain: 'Индикаторы', tier: 2, tamed: false, series: 3, attempts: 8, best: 90 },
  { id: 'leverage-goblin', name: 'Leverage Goblin', domain: 'Риск', tier: 2, tamed: true, series: 5, attempts: 14, best: 98 },
  { id: 'fomo-wraith', name: 'FOMO Wraith', domain: 'Психология', tier: 2, tamed: false, series: 2, attempts: 6, best: 84 },
  { id: 'headline-titan', name: 'Headline Titan', domain: 'Новости', tier: 2, tamed: false, series: 1, attempts: 5, best: 80 },
  { id: 'unlock-titan', name: 'Unlock Titan', domain: 'Токеномика', tier: 3, tamed: false, series: 2, attempts: 7, best: 88 },
  { id: 'rug-pull', name: 'Rug Pull', domain: 'Безопасность', tier: 2, tamed: false, series: 4, attempts: 9, best: 95 },
  { id: 'honeypot-mimic', name: 'Honeypot Mimic', domain: 'Безопасность', tier: 3, tamed: false, series: 0, attempts: 4, best: 72 },
  { id: 'whale-syndicate', name: 'Whale Syndicate', domain: 'Ончейн', tier: 2, tamed: false, series: 3, attempts: 6, best: 92 },
  { id: 'liquidity-hydra', name: 'Liquidity Hydra', domain: 'Деривативы', tier: 3, tamed: false, series: 2, attempts: 5, best: 86 },
  { id: 'narrative-siren', name: 'Narrative Siren', domain: 'Нарративы', tier: 3, tamed: true, series: 5, attempts: 11, best: 96 },
  { id: 'hubris-dragon', name: 'Hubris Dragon', domain: 'Дисциплина', tier: 4, tamed: false, series: 1, attempts: 4, best: 78 },
  { id: 'slippage-snake', name: 'Slippage Snake', domain: 'Исполнение', tier: 3, tamed: false, series: 0, attempts: 2, best: 70 },
  { id: 'ev-phantom', name: 'EV Phantom', domain: 'Математика', tier: 3, tamed: false, series: 2, attempts: 5, best: 89 },
  { id: 'lp-siren', name: 'LP Siren', domain: 'DeFi', tier: 4, tamed: false, series: 0, attempts: 2, best: 66 },
  { id: 'cycle-serpent', name: 'Cycle Serpent', domain: 'Портфель', tier: 4, tamed: false, series: 1, attempts: 4, best: 81 },
  { id: 'grandmaster-trial', name: 'Grandmaster Trial', domain: 'Система', tier: 5, tamed: false, series: 0, attempts: 1, best: 55 },
  { id: 'stop-hunt-kraken', name: 'Stop-Hunt Kraken', domain: 'Деривативы', tier: 3, tamed: false, series: 2, attempts: 6, best: 87 },
  { id: 'drawdown-leviathan', name: 'Drawdown Leviathan', domain: 'Риск', tier: 3, tamed: true, series: 5, attempts: 12, best: 98 },
  { id: 'dopamine-imp', name: 'Dopamine Imp', domain: 'Психология', tier: 2, tamed: false, series: 3, attempts: 7, best: 91 },
  { id: 'governance-golem', name: 'Governance Golem', domain: 'Токеномика', tier: 3, tamed: false, series: 1, attempts: 4, best: 79 },
  { id: 'correlation-spider', name: 'Correlation Spider', domain: 'Макро', tier: 3, tamed: false, series: 0, attempts: 3, best: 74 },
  { id: 'paper-hands-poltergeist', name: 'Paper-Hands Poltergeist', domain: 'Психология', tier: 2, tamed: true, series: 5, attempts: 13, best: 100 },
];

export const TIER_LABEL: Record<1 | 2 | 3 | 4 | 5, string> = {
  1: 'Обычный',
  2: 'Элитный',
  3: 'Кошмарный',
  4: 'Легендарный',
  5: 'Чёрный лебедь',
};

export const TIER_COLOR: Record<1 | 2 | 3 | 4 | 5, number> = {
  1: 0x94a7c8,
  2: 0x22d3ee,
  3: 0x8b5cf6,
  4: 0xf59e0b,
  5: 0xef4444,
};

/**
 * Живой список: мок-прогресс + персист из стора (B127).
 * Серия (5×≥95) удерживается между сессиями.
 */
export function liveEntities(): EntityDef[] {
  const st = playerStore.getState();
  return ENTITIES.map((e) => {
    const s = st.entityStats[e.id];
    return s ? { ...e, attempts: s.attempts, best: s.best, series: s.series, tamed: s.tamed } : e;
  });
}

export function tamedCount(): number {
  return ENTITIES.filter((e) => e.tamed).length;
}

export function getEntity(id: string): EntityDef | undefined {
  return ENTITIES.find((e) => e.id === id);
}
