/**
 * A56: гарантия отсутствия деградации на 120+ свечах.
 * При любом количестве свечей рисуем не более MAX_RENDER_BARS примитивов:
 * авто-даунсэмплинг с сохранением крайних точек (последняя свеча всегда видна).
 */
export const MAX_RENDER_BARS = 120;

/** Индексы свечей, которые реально отрисовываются (монотонно, ≤ max). */
export function renderIndices(count: number, max = MAX_RENDER_BARS): number[] {
  if (count <= 0) return [];
  if (count <= max) return Array.from({ length: count }, (_, i) => i);
  const step = count / max;
  const out: number[] = [];
  for (let k = 0; k < max; k++) {
    out.push(Math.min(count - 1, Math.round(k * step + step / 2)));
  }
  const uniq = [...new Set(out)];
  if (uniq[uniq.length - 1] !== count - 1) uniq[uniq.length - 1] = count - 1;
  return uniq;
}
