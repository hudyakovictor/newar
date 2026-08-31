import { describe, expect, it } from 'vitest';
import { CHAPTERS, getChapter, isChapterUnlocked, nextChapterAfter } from '../src/data/theory';
import { EXAM_SIZE, pickExamQuestions } from '../src/data/examBank';

describe('полнота теории (C210 — док 08)', () => {
  it('17 глав, нумерация 1–17, названия уникальны', () => {
    expect(CHAPTERS).toHaveLength(17);
    expect(CHAPTERS.map((c) => c.num)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17]);
    expect(new Set(CHAPTERS.map((c) => c.title)).size).toBe(17);
  });

  it('каждая глава: ≥4 параграфа, каждый ≥3 страницы и открывает карту', () => {
    for (const ch of CHAPTERS) {
      expect(ch.paras.length, `глава ${ch.num}: параграфы`).toBeGreaterThanOrEqual(4);
      for (const p of ch.paras) {
        expect(p.pages.length, `${p.id}: страницы`).toBeGreaterThanOrEqual(3);
        for (const page of p.pages) expect(page.length, `${p.id}: пустая страница`).toBeGreaterThan(60);
        expect(p.unlocks.length, `${p.id}: карта`).toBeGreaterThan(0);
      }
    }
  });

  it('каждая глава: мини-квиз 4 вопроса с 4 вариантами', () => {
    for (const ch of CHAPTERS) {
      expect(ch.quiz.length, `глава ${ch.num}: квиз`).toBe(4);
      for (const q of ch.quiz) {
        expect(q.options.length).toBe(4);
        expect(q.correct).toBeGreaterThanOrEqual(0);
        expect(q.correct).toBeLessThan(4);
      }
    }
  });

  it('экзамен каждой главы: 12 уникальных вопросов', () => {
    for (const ch of CHAPTERS) {
      const pick = pickExamQuestions(ch.id, 0);
      expect(pick, `глава ${ch.num}: выборка`).toHaveLength(EXAM_SIZE);
      expect(new Set(pick.map((q) => q.q)).size).toBe(EXAM_SIZE);
      const again = pickExamQuestions(ch.id, 0);
      expect(again.map((q) => q.q)).toEqual(pick.map((q) => q.q));
    }
  });

  it('пересдача даёт другой порядок/набор (для глав с пулом > 12)', () => {
    const a = pickExamQuestions('ch2', 0);
    const b = pickExamQuestions('ch2', 1);
    expect(a.map((q) => q.q)).not.toEqual(b.map((q) => q.q));
  });

  it('getChapter работает для всех id', () => {
    for (const ch of CHAPTERS) expect(getChapter(ch.id).id).toBe(ch.id);
  });

  it('прогрессия: гл.1 открыта, гл.N после экзамена N−1', () => {
    const none: Record<string, { passed?: boolean }> = {};
    expect(isChapterUnlocked(CHAPTERS[0], none)).toBe(true);
    expect(isChapterUnlocked(CHAPTERS[1], none)).toBe(false);
    expect(isChapterUnlocked(CHAPTERS[2], { ch2: { passed: true } })).toBe(true);
    expect(isChapterUnlocked(CHAPTERS[3], { ch2: { passed: true } })).toBe(false);
  });

  it('следующая глава после сданной', () => {
    expect(nextChapterAfter(CHAPTERS[0])?.num).toBe(2);
    expect(nextChapterAfter(CHAPTERS[16])).toBeNull();
  });
});
