import type { TaskDef } from './types';

/**
 * Скоринг прототипа — мок серверных правил дока 09 §2:
 * - single: скор = вес выбранного варианта;
 * - multi:  100 − 15·(ложные флаги) − 10·(пропущенные верные);
 * - sequence: 100 − 15·(инверсии порядка) (док 09 M6: «за перестановку −15»);
 * - number/slider: в допуске — 100, иначе −25 за каждую толер-ступень;
 * - area: 100·(покрытие целевой зоны) / длина, штраф за выход за slack;
 * - assembly: 100 − 25·(лишние блоки) − 20·(недостающие);
 * - карты: +15 за верную, −15 за «приманку»-карту.
 */

export interface PlayerAnswer {
  optionId?: string | null;
  flagIds?: string[];
  stepOrder?: string[];
  numberValue?: number | null;
  sliderValue?: number | null;
  areaRange?: [number, number] | null;
  assemblyIds?: string[];
  cardIds?: string[];
}

export interface ScoreResult {
  score: number;
  answerScore: number;
  cardDelta: number;
  /** краткое пояснение для экрана результата */
  verdict: string;
  correct: boolean;
}

/** Карты-ловушки (в бою это знает сервер; в прототипе — статичный мок). */
const LURE_CARDS = new Set(['news-hype', 'telegram-x2', 'moon-buy']);

export function isValidCard(id: string): boolean {
  return !LURE_CARDS.has(id);
}

function cardScore(task: TaskDef, picked: Set<string>): number {
  let delta = 0;
  picked.forEach((id) => {
    delta += isValidCard(id) ? 15 : -15;
  });
  return delta;
}

/** Число инверсий — пар шагов, стоящих в неправильном порядке. */
export function inversions(order: string[], correct: string[]): number {
  const pos = new Map(correct.map((id, i) => [id, i]));
  let inv = 0;
  for (let i = 0; i < order.length; i++) {
    for (let j = i + 1; j < order.length; j++) {
      const pi = pos.get(order[i]) ?? 0;
      const pj = pos.get(order[j]) ?? 0;
      if (pi > pj) inv++;
    }
  }
  return inv;
}

export function scoreNumeric(value: number, target: number, tolerance: number): number {
  const d = Math.abs(value - target);
  if (tolerance <= 0) return d === 0 ? 100 : 0;
  if (d <= tolerance) return 100;
  return Math.max(0, 100 - 25 * Math.ceil((d - tolerance) / tolerance));
}

/** Покрытие целевой зоны выбранной областью: 0..100. */
export function scoreArea(sel: [number, number] | null, target: [number, number], slack: number): number {
  if (!sel) return 0;
  const [a, b] = sel[0] <= sel[1] ? sel : [sel[1], sel[0]];
  const [t0, t1] = target[0] <= target[1] ? target : [target[1], target[0]];
  const targetLen = Math.max(1, t1 - t0 + 1); // инклюзивный диапазон свечей
  const overlap = Math.max(0, Math.min(b, t1) - Math.max(a, t0) + 1);
  let cover = overlap / targetLen;
  // выход за границы зоны + slack не штрафуется; дальше — −25% за свечу
  const overLeft = Math.max(0, t0 - slack - a);
  const overRight = Math.max(0, b - (t1 + slack));
  cover -= 0.25 * (overLeft + overRight);
  return Math.max(0, Math.min(100, Math.round(cover * 100)));
}

export function scoreAssembly(ids: string[], pool: { id: string; correct: boolean }[], slots: number): number {
  const picked = new Set(ids);
  const need = Math.max(1, slots);
  const correctPicked = pool.filter((b) => b.correct && picked.has(b.id)).length;
  const falsePicked = pool.filter((b) => !b.correct && picked.has(b.id)).length;
  const trueMissed = Math.max(0, need - correctPicked);
  return Math.max(0, 100 - 25 * falsePicked - 20 * trueMissed);
}

export function scoreTask(task: TaskDef, answer: PlayerAnswer): ScoreResult {
  let answerScore = 0;
  let verdict = '';

  switch (task.answerFormat) {
    case 'single': {
      const opt = task.options?.find((o) => o.id === answer.optionId);
      answerScore = opt?.weight ?? 0;
      verdict = opt?.why ?? 'Ответ не выбран.';
      break;
    }
    case 'multi': {
      const flags = task.flags ?? [];
      const picked = new Set(answer.flagIds ?? []);
      const trueFlags = flags.filter((f) => f.weight >= 100);
      const falseFlags = flags.filter((f) => f.weight < 100);
      const falsePicked = falseFlags.filter((f) => picked.has(f.id)).length;
      const trueMissed = trueFlags.filter((f) => !picked.has(f.id)).length;
      const liars = flags.filter((f) => f.weight < 100 && picked.has(f.id));
      answerScore = Math.max(0, 100 - 15 * falsePicked - 10 * trueMissed);
      verdict = liars.length
        ? `Ловушка отмечена: ${liars.map((l) => `«${l.label}»`).join(', ')}. ${
            trueMissed ? `Пропущено верных: ${trueMissed}.` : 'Иначе — верно.'
          }`
        : `Верных признаков: ${trueFlags.length - trueMissed} из ${trueFlags.length}. Ошибок нет.`;
      break;
    }
    case 'sequence': {
      const order = answer.stepOrder ?? [];
      const correct = task.correctOrder ?? [];
      const inv = inversions(order, correct);
      answerScore = Math.max(0, 100 - 15 * inv);
      verdict =
        inv === 0
          ? `Порядок верный (${order.length} шага). Цепочка собрана.`
          : `Перестановок: ${inv}. Правильный порядок: ${correct.join(' → ')}.`;
      break;
    }
    case 'number':
    case 'slider': {
      const def = task.answerFormat === 'number' ? task.number : task.slider;
      const value = task.answerFormat === 'number' ? answer.numberValue : answer.sliderValue;
      if (def == null || value == null) {
        answerScore = 0;
        verdict = 'Значение не задано.';
        break;
      }
      answerScore = scoreNumeric(value, def.target, def.tolerance);
      const d = Math.abs(value - def.target);
      verdict =
        answerScore === 100
          ? `В допуске: ${value}${def.unit} (цель ${def.target}${def.unit}, ±${def.tolerance}).`
          : `Отклонение ${Math.round(d * 100) / 100}${def.unit} от цели ${def.target}${def.unit} (±${def.tolerance}).`;
      break;
    }
    case 'area': {
      const def = task.area;
      if (!def) {
        answerScore = 0;
        verdict = 'Зона не отмечена.';
        break;
      }
      answerScore = scoreArea(answer.areaRange ?? null, [def.from, def.to], def.slack);
      verdict =
        answerScore === 100
          ? `Зона покрывает пробой (свечи ${def.from}–${def.to}) полностью.`
          : `Нужный участок: свечи ${def.from}–${def.to} (±${def.slack}). Выбран: ${
              answer.areaRange ? `${Math.min(...answer.areaRange)}–${Math.max(...answer.areaRange)}` : '—'
            }.`;
      break;
    }
    case 'assembly': {
      const def = task.assembly;
      const ids = answer.assemblyIds ?? [];
      if (!def || ids.length === 0) {
        answerScore = 0;
        verdict = 'Блоки не собраны.';
        break;
      }
      answerScore = scoreAssembly(ids, def.pool, def.slots);
      const misses = ids.filter((id) => !def.pool.find((b) => b.id === id)?.correct);
      verdict =
        answerScore === 100
          ? `Собрано верно: ${def.slots} из ${def.slots} блоков. Вывод полный.`
          : misses.length
            ? `Лишние блоки: ${misses.length}. Нужны именно сигнальные, остальное — шум.`
            : `Не хватает блоков: ${ids.length} из ${def.slots}.`;
      break;
    }
  }

  const cardDelta = cardScore(task, new Set(answer.cardIds ?? []));
  const score = Math.max(0, Math.min(100, answerScore + cardDelta));

  return { score, answerScore, cardDelta, verdict, correct: answerScore >= 95 };
}
