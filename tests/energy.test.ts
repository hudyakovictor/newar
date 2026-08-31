import { describe, expect, it } from 'vitest';
import { playerStore } from '../src/state/playerStore';

/** Реген энергии: +1 за 5 минут, с потолка — не растёт (B139). */
describe('энергия: реген по времени', () => {
  it('полный бак — регена нет', () => {
    playerStore.getState().reset();
    const now = Date.now();
    const st = playerStore.getState();
    // старт: 100/100
    expect(st.energy).toBe(st.energyMax);
    expect(playerStore.getState().regenEnergy(now)).toBe(0);
  });

  it('+1 после интервала регена', () => {
    playerStore.getState().reset();
    const st = playerStore.getState();
    const regenAt = st.energyRegenAt;
    playerStore.getState().spendEnergy(10);
    expect(playerStore.getState().energy).toBe(90);
    // через 5 минут — +1
    expect(playerStore.getState().regenEnergy(regenAt + 5 * 60 * 1000)).toBe(1);
    expect(playerStore.getState().energy).toBe(91);
  });

  it('не превышает максимум', () => {
    playerStore.getState().reset();
    const st = playerStore.getState();
    const regenAt = st.energyRegenAt;
    playerStore.getState().spendEnergy(3);
    // длинная пауза: не больше максимума
    playerStore.getState().regenEnergy(regenAt + 500 * 60 * 1000);
    expect(playerStore.getState().energy).toBe(playerStore.getState().energyMax);
  });

  it('пока интервал не прошёл — регена нет', () => {
    playerStore.getState().reset();
    const st = playerStore.getState();
    playerStore.getState().spendEnergy(5);
    const before = playerStore.getState().energy;
    expect(playerStore.getState().regenEnergy(st.energyRegenAt + 60_000)).toBe(0);
    expect(playerStore.getState().energy).toBe(before);
  });
});
