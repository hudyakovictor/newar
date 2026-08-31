import { describe, expect, it } from 'vitest';
import { inversions, scoreArea, scoreAssembly, scoreNumeric, scoreTask } from '../src/data/scoring';
import { getTask, taskByLevel } from '../src/data/mockTasks';

describe('scoring (док 09 §2: мок серверных правил)', () => {
  it('single: вес варианта + бонус/штраф карт', () => {
    const t = taskByLevel(1);
    const perfect = scoreTask(t, { optionId: 'b', cardIds: ['wait-close'] });
    expect(perfect.answerScore).toBe(100);
    expect(perfect.cardDelta).toBe(15);
    expect(perfect.score).toBe(100); // кап
    const wrong = scoreTask(t, { optionId: 'a', cardIds: [] });
    expect(wrong.answerScore).toBe(10);
  });

  it('multi: −15 ложный флаг, −10 пропущенный верный', () => {
    const t = taskByLevel(4);
    const all = scoreTask(t, { flagIds: ['f1', 'f2', 'f3'] });
    expect(all.answerScore).toBe(100);
    const withLure = scoreTask(t, { flagIds: ['f1', 'f2', 'f3', 'f4'] });
    expect(withLure.answerScore).toBe(85); // 100 − 15
    const missed = scoreTask(t, { flagIds: ['f1'] });
    expect(missed.answerScore).toBe(80); // 100 − 2×10
  });

  it('sequence: инверсии порядка → 100 − 15×инверсии', () => {
    const t = taskByLevel(5);
    const correct = ['wait', 'entry', 'stop', 'target'];
    expect(inversions(correct, correct)).toBe(0);
    expect(inversions(['wait', 'stop', 'entry', 'target'], correct)).toBe(1);
    const ok = scoreTask(t, { stepOrder: correct, cardIds: ['risk-first', 'loss-stop'] });
    expect(ok.answerScore).toBe(100);
    const swapped = scoreTask(t, { stepOrder: ['wait', 'stop', 'entry', 'target'] });
    expect(swapped.answerScore).toBe(85);
  });

  it('карта-приманка даёт −15', () => {
    const t = taskByLevel(5);
    const r = scoreTask(t, { stepOrder: t.correctOrder, cardIds: ['telegram-x2'] });
    expect(r.cardDelta).toBe(-15);
    expect(r.score).toBe(85);
  });

  it('number: в допуске 100, дальше −25 за толер-ступень', () => {
    expect(scoreNumeric(3285, 3285, 15)).toBe(100);
    expect(scoreNumeric(3297, 3285, 15)).toBe(100); // на границе
    expect(scoreNumeric(3312, 3285, 15)).toBe(75); // +27 → одна ступень
    expect(scoreNumeric(3100, 3285, 15)).toBe(0);
  });

  it('slider: тот же допуск, но от задачи', () => {
    const t = getTask('task-l3-rsi-slider');
    expect(scoreTask(t, { sliderValue: 73 }).answerScore).toBe(100);
    expect(scoreTask(t, { sliderValue: 80 }).answerScore).toBeLessThan(100);
    expect(scoreTask(t, { sliderValue: null }).answerScore).toBe(0);
  });

  it('area: покрытие зоны с slack', () => {
    expect(scoreArea([36, 39], [36, 39], 3)).toBe(100);
    expect(scoreArea([33, 42], [36, 39], 3)).toBe(100); // в пределах slack
    expect(scoreArea([36, 37], [36, 39], 3)).toBe(50); // половина зоны
    expect(scoreArea([30, 33], [36, 39], 3)).toBe(0);
    expect(scoreArea(null, [36, 39], 3)).toBe(0);
    expect(scoreArea([39, 36], [36, 39], 3)).toBe(100); // порядок не важен
  });

  it('assembly: −25 лишний, −20 недостающий', () => {
    const t = getTask('task-l5-signal-assembly');
    const good = ['funding-hot', 'rsi-hot', 'oi-up'];
    expect(scoreAssembly(good, t.assembly!.pool, 3)).toBe(100);
    expect(scoreAssembly(['funding-hot', 'rsi-hot', 'vol-down'], t.assembly!.pool, 3)).toBe(55); // 100 − 25(лишний) − 20(нет 3-го)
    expect(scoreAssembly(['funding-hot'], t.assembly!.pool, 3)).toBe(60); // 100 − 2×20
    expect(scoreTask(t, { assemblyIds: good }).answerScore).toBe(100);
    expect(scoreTask(t, { assemblyIds: [] }).answerScore).toBe(0);
  });
});
