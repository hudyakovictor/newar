import { describe, expect, it } from 'vitest';
import { generateCandles, priceRange } from '../src/data/scenario';
import type { ChartSpec } from '../src/data/types';

const spec: ChartSpec = {
  seed: 'test-seed',
  count: 40,
  start: 100,
  drift: 0.003,
  volatility: 0.01,
  mode: 'up',
};

describe('generateCandles (детерминизм — док 09 §8)', () => {
  it('один seed → одинаковый ряд', () => {
    const a = generateCandles(spec);
    const b = generateCandles(spec);
    expect(a).toEqual(b);
  });

  it('разные seed → разные ряды', () => {
    const a = generateCandles(spec);
    const b = generateCandles({ ...spec, seed: 'other' });
    expect(a).not.toEqual(b);
  });

  it('возвращает ровно count свечей и валидные OHLC', () => {
    const rows = generateCandles(spec);
    expect(rows).toHaveLength(spec.count);
    for (const c of rows) {
      expect(c.h).toBeGreaterThanOrEqual(Math.max(c.o, c.c));
      expect(c.l).toBeLessThanOrEqual(Math.min(c.o, c.c));
      expect(c.v).toBeGreaterThan(0);
    }
  });

  it('fakeBreakout: хвост пробивает уровень и обваливается', () => {
    const rows = generateCandles({ ...spec, count: 30, mode: 'fakeBreakout', anchor: 100, drift: 0 });
    const { min, max } = priceRange(rows);
    const last = rows[rows.length - 1];
    // хай последней трети выше середины диапазона, но закрытие — внизу
    const tail = rows.slice(-12);
    const tailHigh = Math.max(...tail.map((c) => c.h));
    const tailLow = Math.min(...tail.map((c) => c.l));
    expect(tailHigh).toBeGreaterThan(min + (max - min) * 0.6);
    expect(last.c).toBeLessThan(tailLow + (tailHigh - tailLow) * 0.4);
  });
});
