import { createStore } from 'zustand/vanilla';
import { createJSONStorage, persist } from 'zustand/middleware';

/**
 * Стор игрока (Zustand, без React — сцены подписываются точечно).
 * Стартовые значения — демо-прогресс из концептов (профиль lvl 12).
 */

export interface JournalEntry {
  id: number;
  topic: string;
  entity: string;
  score: number;
  level: number;
  ts: string;
}

export interface TopicStat {
  attempts: number;
  best: number;
  last: number;
}

export interface ExamRecord {
  attempts: number;
  best: number;
  last: number;
  passed: boolean;
  ts: string;
}

export interface PlayerState {
  nick: string;
  avatar: string;
  level: number;
  xp: number;
  coins: number;
  sig: number;
  energy: number;
  energyMax: number;
  streak: number;
  topics: Record<string, TopicStat>;
  journal: JournalEntry[];
  nextId: number;
  /** экзамены по главам: последний результат + попытка (для разнообразия вопросов) */
  exams: Record<string, ExamRecord>;
  /** пересдача экзамена доступна после этой метки времени (провал — 30 мин) */
  examReadyAt: Record<string, number>;
  /** энергия регенерирует: начало отсчёта следующего +1 (док 21 §1) */
  energyRegenAt: number;
  /** сезонные очки (лидерборд, док 17 §6) — растут за турниры/главы */
  seasonPts: number;
  /** A50: дека карт, собранная до задания (id карт) */
  deck: string[];
  /** бусты энергии, потраченные сегодня (лимит 3/день, док 10 §3) */
  boostUsedToday: number;
  boostDay: string;
  /** история кошелька (экран 1.5): {type: 'in'|'out', label, amount, ts} */
  walletHistory: { type: 'in' | 'out'; label: string; amount: number; ts: string }[];
  /** записи на календарные турниры (экран 8.1) */
  tourneyRegs: string[];
  /** купленные предметы витрины (персист, док 18 §6) */
  ownedItems: string[];
  /** дата последнего открытия ежедневного кейса */
  dailyCaseAt: string;
  /** прогресс по сущностям: попытки/лучший/серия/укрощение (персист) */
  entityStats: Record<string, { attempts: number; best: number; series: number; tamed: boolean }>;
  /** Подворотня (док 18 §2.2): дата входа и число заходов */
  alleyLastAt: string;
  alleyPulls: number;

  addXp: (amount: number) => { leveled: boolean; newLevel: number };
  addCoins: (amount: number, label?: string) => void;
  addSig: (amount: number) => void;
  spendEnergy: (amount: number) => void;
  returnEnergy: (amount: number) => void;
  /** реген по времени: +1 каждые REGEN_MS; возвращает, сколько восстановлено */
  regenEnergy: (now?: number) => number;
  recordTask: (topicId: string, topic: string, entity: string, score: number, level: number) => void;
  recordExam: (chapterId: string, correct: number, total: number, passed: boolean) => void;
  setProfile: (nick: string, avatar: string) => void;
  reset: () => void;
  addSeasonPts: (amount: number) => void;
  setDeck: (ids: string[]) => void;
  addEnergy: (amount: number) => void;
  useBoost: () => void;
  toggleTourneyReg: (name: string) => void;
  ownItem: (id: string) => void;
  claimDailyCase: () => boolean;
  recordEntityResult: (id: string, score: number) => void;
  /** Подворотня: лотерейный вход; возвращает исход (или null, если уже был сегодня) */
  pullAlley: () => string | null;
}

export function xpForLevel(level: number): number {
  return Math.round(120 * Math.pow(level, 1.45));
}

export function levelFromXp(xp: number): number {
  let lvl = 1;
  while (lvl < 99 && xp >= xpForLevel(lvl)) {
    xp -= xpForLevel(lvl);
    lvl += 1;
  }
  return lvl;
}

/** +1 энергии за интервал (док 21 §1 — «энергия восстанавливается со временем»). */
const REGEN_MS = 5 * 60 * 1000;

const initial: Omit<PlayerState, 'addXp' | 'addCoins' | 'addSig' | 'spendEnergy' | 'returnEnergy' | 'regenEnergy' | 'recordTask' | 'recordExam' | 'setProfile' | 'reset' | 'addSeasonPts' | 'setDeck' | 'addEnergy' | 'useBoost' | 'toggleTourneyReg' | 'ownItem' | 'claimDailyCase' | 'recordEntityResult' | 'pullAlley'> = {
  nick: 'trader_rio',
  avatar: 'A',
  level: 12,
  xp: 0,
  coins: 1700,
  sig: 1240,
  energy: 100,
  energyMax: 100,
  streak: 4,
  topics: {
    '2.3': { attempts: 6, best: 96, last: 88 },
    '9.2': { attempts: 3, best: 84, last: 71 },
    '3.1': { attempts: 4, best: 90, last: 62 },
  } as Record<string, TopicStat>,
  journal: [
    { id: 3, topic: 'Индикаторы: RSI и фандинг', entity: 'Indicator Cult', score: 62, level: 2, ts: 'сегодня' },
    { id: 2, topic: 'Ончейн-потоки', entity: 'Whale Syndicate', score: 71, level: 2, ts: 'вчера' },
    { id: 1, topic: 'Пробой и ложный пробой', entity: 'Fake Breakout Phantom', score: 96, level: 1, ts: '2 дня назад' },
  ] as JournalEntry[],
  nextId: 4,
  exams: {} as Record<string, ExamRecord>,
  examReadyAt: {} as Record<string, number>,
  energyRegenAt: Date.now() + REGEN_MS,
  seasonPts: 96,
  deck: [],
  boostUsedToday: 0,
  boostDay: new Date().toISOString().slice(0, 10),
  walletHistory: [
    { type: 'in', label: 'стартовый баланс (демо-концепт)', amount: 1700, ts: 'демо' },
    { type: 'in', label: 'экзамен гл. 1', amount: 300, ts: 'демо' },
    { type: 'out', label: 'оформление', amount: 200, ts: 'демо' },
  ],
  tourneyRegs: [],
  ownedItems: ['theme-neon'],
  dailyCaseAt: '',
  entityStats: {},
  alleyLastAt: '',
  alleyPulls: 0,
};


export const playerStore = createStore<PlayerState>()(
  persist(
    (set, get) => ({
  ...initial,

  addXp: (amount) => {
    const s = get();
    const totalXp = xpForLevel(s.level) + s.xp + amount;
    const newLevel = levelFromXp(totalXp);
    // пересчёт остатка XP от нового уровня
    let rest = totalXp;
    for (let l = 1; l < newLevel; l++) rest -= xpForLevel(l);
    const leveled = newLevel > s.level;
    set({ level: newLevel, xp: Math.max(0, rest) });
    return { leveled, newLevel };
  },

  addCoins: (amount, label = 'задание') =>
    set((s) => ({
      coins: Math.max(0, s.coins + amount),
      walletHistory: [{ type: (amount >= 0 ? 'in' : 'out') as 'in' | 'out', label, amount: Math.abs(amount), ts: new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }) }, ...s.walletHistory].slice(0, 20),
    })),
  addSig: (amount) => set((s) => ({ sig: Math.max(0, s.sig + amount) })),
  spendEnergy: (amount) => set((s) => ({ energy: Math.max(0, s.energy - amount) })),
  returnEnergy: (amount) => set((s) => ({ energy: Math.min(s.energyMax, s.energy + amount) })),
  addSeasonPts: (amount) => set((s) => ({ seasonPts: Math.max(0, s.seasonPts + amount) })),
  setDeck: (ids) => set({ deck: ids.slice(0, 3) }),
  addEnergy: (amount) => set((s) => ({ energy: Math.min(s.energyMax, s.energy + amount) })),
  useBoost: () => {
    const today = new Date().toISOString().slice(0, 10);
    set((s) => ({ boostUsedToday: s.boostDay === today ? s.boostUsedToday + 1 : 1, boostDay: today }));
  },
  toggleTourneyReg: (name) =>
    set((s) => ({
      tourneyRegs: s.tourneyRegs.includes(name) ? s.tourneyRegs.filter((x) => x !== name) : [...s.tourneyRegs, name],
    })),
  ownItem: (id) => set((s) => ({ ownedItems: s.ownedItems.includes(id) ? s.ownedItems : [...s.ownedItems, id] })),
  claimDailyCase: () => {
    const today = new Date().toISOString().slice(0, 10);
    if (get().dailyCaseAt === today) return false;
    set({ dailyCaseAt: today });
    get().addCoins(150, 'ежедневный кейс');
    return true;
  },
  recordEntityResult: (id, score) =>
    set((s) => {
      const prev = s.entityStats[id] ?? { attempts: 0, best: 0, series: 0, tamed: false };
      const series = score >= 95 ? prev.series + 1 : 0;
      return {
        entityStats: { ...s.entityStats, [id]: { attempts: prev.attempts + 1, best: Math.max(prev.best, score), series, tamed: series >= 5 } },
      };
    }),
  pullAlley: () => {
    const today = new Date().toISOString().slice(0, 10);
    const st = get();
    if (st.alleyLastAt === today) return null;
    const pulls = st.alleyPulls + 1;
    const seed = `${today}-${pulls}`;
    let n = 0;
    for (const ch of seed) n = (n * 31 + ch.charCodeAt(0)) >>> 0;
    const roll = n % 100;
    let outcome: string;
    if (roll < 30) { outcome = '150 монет'; get().addCoins(150, 'подворотня'); }
    else if (roll < 50) { outcome = '300 монет'; get().addCoins(300, 'подворотня'); }
    else if (roll < 60) { outcome = 'буст +50 энергии'; get().addEnergy(50); }
    else if (roll < 85) { outcome = 'пусто'; }
    else { outcome = 'карта навыка „Терпение"'; }
    set({ alleyLastAt: today, alleyPulls: pulls });
    return outcome;
  },

  regenEnergy: (now = Date.now()) => {
    const s = get();
    if (s.energy >= s.energyMax) {
      if (s.energyRegenAt < now) set({ energyRegenAt: now + REGEN_MS });
      return 0;
    }
    const elapsed = now - s.energyRegenAt;
    if (elapsed < REGEN_MS) return 0;
    const gained = Math.min(s.energyMax - s.energy, Math.floor(elapsed / REGEN_MS));
    set({ energy: s.energy + gained, energyRegenAt: s.energyRegenAt + gained * REGEN_MS });
    return gained;
  },

  recordTask: (topicId, topic, entity, score, level) =>
    set((s) => {
      const prev = s.topics[topicId] ?? { attempts: 0, best: 0, last: 0 };
      const entry: JournalEntry = {
        id: s.nextId,
        topic,
        entity,
        score,
        level,
        ts: 'только что',
      };
      return {
        nextId: s.nextId + 1,
        topics: {
          ...s.topics,
          [topicId]: {
            attempts: prev.attempts + 1,
            best: Math.max(prev.best, score),
            last: score,
          },
        },
        journal: [entry, ...s.journal].slice(0, 12),
      };
    }),

  recordExam: (chapterId, correct, total, passed) =>
    set((s) => {
      const prev = s.exams[chapterId] ?? { attempts: 0, best: 0, last: 0, passed: false, ts: '' };
      const cooldownMs = 30 * 60 * 1000;
      return {
        exams: {
          ...s.exams,
          [chapterId]: {
            attempts: prev.attempts + 1,
            best: Math.max(prev.best, correct),
            last: correct,
            passed: passed || prev.passed,
            ts: 'только что',
          },
        },
        // провал — пересдача через 30 мин (док 01 §4.1); успех блокирует повторный впуск
        examReadyAt: {
          ...s.examReadyAt,
          [chapterId]: passed ? 0 : Date.now() + cooldownMs,
        },
      };
    }),

  setProfile: (nick, avatar) => set({ nick, avatar }),

  reset: () => set({ ...initial }),
    }),
    {
      name: 'sa-player',
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (st) => ({
        nick: st.nick,
        avatar: st.avatar,
        level: st.level,
        xp: st.xp,
        coins: st.coins,
        sig: st.sig,
        seasonPts: st.seasonPts,
        deck: st.deck,
        boostUsedToday: st.boostUsedToday,
        boostDay: st.boostDay,
        walletHistory: st.walletHistory,
        tourneyRegs: st.tourneyRegs,
        ownedItems: st.ownedItems,
        dailyCaseAt: st.dailyCaseAt,
        entityStats: st.entityStats,
        alleyLastAt: st.alleyLastAt,
        alleyPulls: st.alleyPulls,
        energy: st.energy,
        energyMax: st.energyMax,
        energyRegenAt: st.energyRegenAt,
        streak: st.streak,
        topics: st.topics,
        journal: st.journal,
        nextId: st.nextId,
        exams: st.exams,
        examReadyAt: st.examReadyAt,
      }),
    },
  ),
);
