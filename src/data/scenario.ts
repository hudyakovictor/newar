import seedrandom from 'seedrandom';
import type { Candle, ChartSpec } from './types';

/**
 * Детерминированный генератор свечей (мок серверного генератора).
 * (seed, spec) → одинаковый ряд — для турниров/воспроизведения (док 09 §8).
 */
/** Агрегация свечей для ТФ-свитчера (4.1): 1м/5м/1ч из одного сида. */
export function aggregateCandles(base: Candle[], factor: number): Candle[] {
  if (factor <= 1) return base;
  const out: Candle[] = [];
  for (let i = 0; i < base.length; i += factor) {
    const chunk = base.slice(i, i + factor);
    if (!chunk.length) break;
    out.push({
      o: chunk[0].o,
      h: Math.max(...chunk.map((c) => c.h)),
      l: Math.min(...chunk.map((c) => c.l)),
      c: chunk[chunk.length - 1].c,
      v: chunk.reduce((a, c) => a + c.v, 0),
    });
  }
  return out;
}

export function generateCandles(spec: ChartSpec): Candle[] {
  const rng = seedrandom(spec.seed);
  const n = spec.count;
  const out: Candle[] = [];
  let price = spec.start ?? 100;

  const anchor = spec.anchor ?? price;

  for (let i = 0; i < n; i++) {
    let drift = spec.drift;
    let vol = spec.volatility;

    if (spec.mode === 'range' || spec.mode === 'fakeBreakout') {
      drift = 0;
      vol = spec.volatility * 0.9;
      // возврат к якорю (mean reversion)
      price += (anchor - price) * 0.06;
    }

    if (spec.mode === 'fakeBreakout') {
      // выход вверх на последних 8 свечах и обвал на последних 4
      if (i >= n - 8) {
        drift = i >= n - 4 ? -0.052 : 0.016;
        vol = 0.02;
      }
    }

    const noise = (rng() * 2 - 1) * vol * price;
    const open = price;
    const close = Math.max(0.0001, open * (1 + drift) + noise);
    const wickUp = Math.abs(noise) * 0.35 + rng() * vol * price * 0.35;
    const wickDn = Math.abs(noise) * 0.30 + rng() * vol * price * 0.30;

    const high = Math.max(open, close) + wickUp;
    const low = Math.max(0.0001, Math.min(open, close) - wickDn);

    // объём: база + случайность; на развороте/обвале — заметный всплеск
    let v = 40 + rng() * 80;
    if (spec.mode === 'fakeBreakout' && i >= n - 8) v *= 1.9;

    out.push({ o: open, h: high, l: low, c: close, v });
    price = close;
  }

  return out;
}

/** Диапазон цен ряда. */
export function priceRange(candles: Candle[]): { min: number; max: number } {
  let min = Infinity;
  let max = -Infinity;
  for (const c of candles) {
    if (c.l < min) min = c.l;
    if (c.h > max) max = c.h;
  }
  return { min, max };
}

/** Форматирование цены для осей/тултипа. */
export function formatPrice(p: number): string {
  if (p >= 1000) return p.toLocaleString('ru-RU', { maximumFractionDigits: 1 });
  if (p >= 10) return p.toFixed(2);
  if (p >= 0.1) return p.toFixed(4);
  return p.toPrecision(4);
}
