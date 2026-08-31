import { describe, expect, it } from 'vitest';
import { MAX_RENDER_BARS, renderIndices } from '../src/data/chartPerf';

describe('A56: кэп отрисовки свечей (120 без деградации)', () => {
  it('120 свечей рисуются все', () => {
    expect(renderIndices(120)).toHaveLength(120);
  });

  it('500 свечей → ровно 120 индексов (авто-даунсэмплинг)', () => {
    const idx = renderIndices(500);
    expect(idx).toHaveLength(MAX_RENDER_BARS);
  });

  it('индексы монотонны, уникальны, в границах, последняя свеча видна', () => {
    for (const count of [1, 7, 121, 240, 999]) {
      const idx = renderIndices(count);
      expect(idx.length).toBeLessThanOrEqual(MAX_RENDER_BARS);
      expect(new Set(idx).size).toBe(idx.length);
      for (let i = 1; i < idx.length; i++) expect(idx[i]).toBeGreaterThan(idx[i - 1]);
      expect(idx[0]).toBeGreaterThanOrEqual(0);
      expect(idx[idx.length - 1]).toBe(count - 1);
    }
  });

  it('пустой ряд — пустой список', () => {
    expect(renderIndices(0)).toEqual([]);
  });
});
