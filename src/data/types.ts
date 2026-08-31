/** Типы данных прототипа (мок-контракт, повторяет envelope из дока 09 §1). */

export type TabId = 'terminal' | 'table' | 'news' | 'dossier' | 'indicator';

export interface Candle {
  o: number;
  h: number;
  l: number;
  c: number;
  v: number;
}

export type ChartMode = 'up' | 'down' | 'flat' | 'range' | 'fakeBreakout';

export interface ChartSpec {
  seed: string;
  count: number;
  start: number;
  /** дрейф за свечу (доля цены), например 0.0035 */
  drift: number;
  /** волатильность (доля цены), например 0.010 */
  volatility: number;
  mode: ChartMode;
  /** цена-якорь для range/fakeBreakout */
  anchor?: number;
}

export interface ZoneSpec {
  kind: 'support' | 'resistance';
  /** позиция зоны в долях диапазона цены 0..1 (0 — низ, 1 — верх) */
  frac: number;
  label: string;
}

export interface TabDef {
  id: TabId;
  title: string;
}

/** Формат «выбери один вариант» (L1–L3). */
export interface OptionDef {
  id: string;
  letter: string;
  label: string;
  /** вес ответа 0..100 (сервер. В прототипе — мок). */
  weight: number;
  why: string;
}

/** Формат «чек-лист признаков» (L4). weight: 100 — верный, 0 — ловушка. */
export interface FlagDef {
  id: string;
  label: string;
  weight: number;
  why: string;
}

/** Формат «порядок шагов» (L5). */
export interface StepDef {
  id: string;
  label: string;
}

export type AnswerFormat = 'single' | 'multi' | 'sequence' | 'number' | 'slider' | 'area' | 'assembly';

/** Формат «число»: ввод значения (степпер ±step, ±10·step). */
export interface NumberDef {
  min: number;
  max: number;
  step: number;
  unit: string;
  target: number;
  /** допуск: в нём — 100 баллов; дальше −25 за каждую толер-ступень */
  tolerance: number;
  hint: string;
}

/** Формат «слайдер»: ползунок на шкале. */
export interface SliderDef {
  min: number;
  max: number;
  step: number;
  unit: string;
  target: number;
  tolerance: number;
  leftLabel: string;
  rightLabel: string;
}

/** Формат «область на графике»: выбрать диапазон свечей [from..to] (индексы). */
export interface AreaDef {
  from: number;
  to: number;
  /** допустимое «перекрытие» зоны слева/справа, свечей */
  slack: number;
  hint: string;
}

/** Формат «сборка блоков»: собрать набор из слотов (порядок не важен). */
export interface AssemblyDef {
  pool: { id: string; label: string; correct: boolean }[];
  slots: number;
}

export interface CardDef {
  id: string;
  name: string;
  desc: string;
}

export type CardRule =
  | { type: 'exact'; count: 1 | 2 | 3 }
  | { type: 'range'; min: 1; max: 3 };

export interface TaskDef {
  id: string;
  level: 1 | 2 | 3 | 4 | 5;
  topic: string;
  topicId: string;
  entity: string;
  symbol: string;
  timeframe: string;
  energyCost: number;
  /** вкладки в порядке появления: первая — терминал (всегда открыта) */
  tabs: TabDef[];
  /** задержка «прихода» каждой последующей вкладки, мс */
  arrivalDelay: number;
  chart: ChartSpec;
  zones?: ZoneSpec[];
  table?: { cols: string[]; rows: (string | number)[][] };
  news?: { kind: 'tweet' | 'news' | 'regulator'; title: string; body: string; author?: string };
  dossier?: { name: string; facts: { label: string; value: string; flag?: 'ok' | 'warn' | 'bad' }[] };
  indicator?: { name: string; value: string; state: 'normal' | 'warn' };
  question: string;
  answerFormat: AnswerFormat;
  /** для 'single' */
  options?: OptionDef[];
  /** для 'multi' */
  flags?: FlagDef[];
  /** для 'sequence': шаги + правильный порядок id */
  steps?: StepDef[];
  correctOrder?: string[];
  /** для 'number' */
  number?: NumberDef;
  /** для 'slider' */
  slider?: SliderDef;
  /** для 'area' */
  area?: AreaDef;
  /** для 'assembly' */
  assembly?: AssemblyDef;
  cards: { rule: CardRule; available: CardDef[] };
  explanation: string;
}
