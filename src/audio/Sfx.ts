/**
 * Синт-звук на WebAudio (без ассетов): клики, верно/неверно, монеты, level-up.
 * В прототипе заменяет Phaser Sound-ассеты; моно, огибающая — «терминальный» характер.
 * Mute — в localStorage, переключается в настройках (шестерёнка).
 */
let ctx: AudioContext | null = null;
let muted = typeof localStorage !== 'undefined' && localStorage.getItem('sa_muted') === '1';

function ensureCtx(): AudioContext | null {
  try {
    if (!ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq: number, dur: number, type: OscillatorType = 'sine', gain = 0.05, delay = 0, slideTo?: number): void {
  if (muted) return;
  const c = ensureCtx();
  if (!c) return;
  const t0 = c.currentTime + delay;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g);
  g.connect(c.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.03);
}

let lastClickAt = 0;

export const sfx = {
  click(): void {
    // E488: дебаунс 90 мс — двойной тап не «пищит» дважды
    const now = Date.now();
    if (now - lastClickAt < 90) return;
    lastClickAt = now;
    tone(480, 0.045, 'square', 0.022);
  },
  open(): void {
    tone(300, 0.08, 'triangle', 0.035, 0, 420);
  },
  close(): void {
    tone(420, 0.07, 'triangle', 0.03, 0, 260);
  },
  correct(): void {
    tone(620, 0.09, 'triangle', 0.05);
    tone(930, 0.14, 'triangle', 0.05, 0.08);
  },
  wrong(): void {
    tone(210, 0.2, 'sawtooth', 0.04, 0, 140);
  },
  coin(): void {
    tone(880, 0.06, 'triangle', 0.045);
    tone(1318, 0.1, 'triangle', 0.045, 0.055);
  },
  levelup(): void {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.12, 'triangle', 0.045, i * 0.09));
  },
  win(): void {
    [392, 523, 659, 784].forEach((f, i) => tone(f, 0.16, 'triangle', 0.05, i * 0.11));
  },
};

export function isMuted(): boolean {
  return muted;
}

export function setMuted(v: boolean): void {
  muted = v;
  try {
    localStorage.setItem('sa_muted', v ? '1' : '0');
  } catch {
    /* частный режим — просто в памяти */
  }
}
