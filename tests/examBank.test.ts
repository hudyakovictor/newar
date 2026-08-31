import { describe, expect, it } from 'vitest';
import { EXAM_BANK, EXAM_PASS, EXAM_SIZE, pickExamQuestions } from '../src/data/examBank';

describe('экзаменационный банк (док 01 §4.1)', () => {
  it('банк 40+ вопросов', () => {
    expect(EXAM_BANK.length).toBeGreaterThanOrEqual(40);
  });

  it('каждый вопрос: 4 варианта и корректный индекс', () => {
    for (const q of EXAM_BANK) {
      expect(q.options.length).toBe(4);
      expect(q.correct).toBeGreaterThanOrEqual(0);
      expect(q.correct).toBeLessThan(q.options.length);
      expect(q.q.length).toBeGreaterThan(5);
    }
  });

  it('выборка: 12 вопросов, без повторов', () => {
    const pick = pickExamQuestions('ch1', 0);
    expect(pick).toHaveLength(EXAM_SIZE);
    expect(new Set(pick).size).toBe(EXAM_SIZE);
  });

  it('детерминизм: одна попытка → тот же набор', () => {
    const a = pickExamQuestions('ch1', 2);
    const b = pickExamQuestions('ch1', 2);
    expect(a.map((q) => q.q)).toEqual(b.map((q) => q.q));
  });

  it('разные попытки → другой набор вопросов', () => {
    const a = pickExamQuestions('ch1', 0);
    const b = pickExamQuestions('ch1', 1);
    const overlap = a.filter((q) => b.some((x) => x.q === q.q)).length;
    // 12 из 44: повтор хотя бы одного вопроса почти неизбежен, но наборы не совпадают
    expect(a.map((q) => q.q)).not.toEqual(b.map((q) => q.q));
    expect(overlap).toBeLessThanOrEqual(11);
  });

  it('порог двери 10/12', () => {
    expect(EXAM_PASS).toBe(10);
    expect(EXAM_SIZE).toBe(12);
  });
});
