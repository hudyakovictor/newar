import { describe, expect, it } from 'vitest';
import { payoutFor, prizePool, rankRound, seasonPointsFor, type TournamentResult } from '../src/data/tournament';

describe('tournament (док 15 §4 / док 17 §4)', () => {
  it('пул = 85% взносов', () => {
    expect(prizePool(300, 8)).toBe(2040);
  });

  it('доли: топ-7 получают, 8-е место — 0; сумма выплат ≤ пул', () => {
    const payouts = [1, 2, 3, 4, 5, 6, 7, 8].map((p) => payoutFor(p, 300, 8));
    expect(payouts[0]).toBeGreaterThan(payouts[1]);
    expect(payouts[7]).toBe(0);
    const sum = payouts.reduce((a, b) => a + b, 0);
    expect(sum).toBeLessThanOrEqual(prizePool(300, 8));
    // доли в сумме 0.85 → 15% пула остаётся накоплением сезона (док 15 §4)
    expect(sum).toBe(1734);
  });

  it('сезонные очки: 8/5/3/1', () => {
    expect([1, 2, 3, 4, 5].map(seasonPointsFor)).toEqual([8, 5, 3, 1, 0]);
  });

  it('ранжирование: скор → время; игрок выделен', () => {
    const results: TournamentResult[] = [
      { nick: 'a', avatar: 'x', level: 10, score: 80, timeSec: 90 },
      { nick: 'player', avatar: 'y', level: 12, score: 90, timeSec: 120, isPlayer: true },
      { nick: 'b', avatar: 'z', level: 11, score: 90, timeSec: 60 },
      { nick: 'c', avatar: 'w', level: 9, score: 70, timeSec: 40 },
    ];
    const ranked = rankRound(results);
    expect(ranked.map((r) => r.nick)).toEqual(['b', 'player', 'a', 'c']);
    expect(ranked[1].isPlayer).toBe(true);
  });
});
