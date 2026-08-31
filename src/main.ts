// шрифты «Бункера» — локально, офлайн-совместимо (PWA)
import '@fontsource/oswald/500.css';
import '@fontsource/oswald/600.css';
import '@fontsource/oswald/700.css';
import '@fontsource/saira/500.css';
import '@fontsource/saira/700.css';
import '@fontsource/jetbrains-mono/500.css';
import '@fontsource/jetbrains-mono/700.css';

import Phaser from 'phaser';
import UIPlugin from 'phaser3-rex-plugins/templates/ui/ui-plugin.js';
import { GAME_H, GAME_W } from './core/constants';

import BootScene from './scenes/BootScene';
import TownScene from './scenes/TownScene';
import LairScene from './scenes/LairScene';
import ArenaScene from './scenes/ArenaScene';
import BazaarScene from './scenes/BazaarScene';
import ProfileScene from './scenes/ProfileScene';
import TaskScene from './scenes/TaskScene';
import TheoryScene from './scenes/TheoryScene';
import QuizScene from './scenes/QuizScene';
import OnboardingScene from './scenes/OnboardingScene';
import BestiaryScene from './scenes/BestiaryScene';
import PlazaScene from './scenes/PlazaScene';
import TournamentScene from './scenes/TournamentScene';
import TournamentRoomScene from './scenes/TournamentRoomScene';
import LeaderboardScene from './scenes/LeaderboardScene';

// E437: глобальный перехват ошибок — вместо «белого экрана» показываем сообщение
let errorShown = false;
function showFatal(message: string): void {
  if (errorShown) return;
  errorShown = true;
  const el = document.getElementById('game');
  if (!el) return;
  el.innerHTML = `<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;background:#0b0c0e;color:#f08a7c;font-family:system-ui;padding:24px;text-align:center">
    <div><div style="font-size:22px;font-weight:800">Сигнал потерян</div>
    <div style="margin-top:10px;font-size:14px;color:#94a7c8">Что-то пошло не так в терминале.<br/>Перезапустите игру — прогресс сохранён.</div>
    <div style="margin-top:8px;font-size:11px;color:#5d6f94">${message.slice(0, 120)}</div></div></div>`;
}
window.addEventListener('error', (e) => showFatal(String(e.message ?? 'неизвестная ошибка')));
window.addEventListener('unhandledrejection', (e) => showFatal(String((e.reason as Error)?.message ?? 'неизвестная ошибка')));

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: GAME_W,
  height: GAME_H,
  backgroundColor: '#0b0c0e',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  render: {
    // E411/E413: антиалиас + честные 1px линии (no pixelArt, no roundPixels)
    antialias: true,
    roundPixels: false,
    powerPreference: 'high-performance',
    failIfMajorPerformanceCaveat: false,
  },
  plugins: {
    scene: [
      {
        key: 'rexUI',
        plugin: UIPlugin,
        mapping: 'rexUI',
      },
    ],
  },
  scene: [BootScene, TownScene, LairScene, ArenaScene, BazaarScene, ProfileScene, TaskScene, TheoryScene, QuizScene, OnboardingScene, BestiaryScene, PlazaScene, TournamentScene, TournamentRoomScene, LeaderboardScene],
});
void game;

// E424: мультитач — отключаем браузерные жесты (зум/скролл) внутри игры
const canvas = game.canvas as HTMLCanvasElement;
canvas.style.touchAction = 'none';
canvas.style.userSelect = 'none';
const blockGestures = (e: TouchEvent): void => {
  const el = e.target as HTMLElement | null;
  if (el && el.closest('#game')) e.preventDefault();
};
document.addEventListener('touchstart', blockGestures, { passive: false });
document.addEventListener('touchmove', blockGestures, { passive: false });

// E436: офлайн-статус — баннер, что игра работает из PWA-кэша
const netBanner = document.createElement('div');
netBanner.style.cssText =
  'position:fixed;left:50%;bottom:86px;transform:translateX(-50%);z-index:9998;padding:6px 14px;' +
  'border-radius:999px;background:rgba(250,204,21,.12);border:1px solid rgba(250,204,21,.45);' +
  'color:#fde68a;font:600 12px/1 system-ui;pointer-events:none;display:none';
netBanner.textContent = 'Офлайн · игра работает из кэша';
document.body.appendChild(netBanner);
const syncNetBanner = (): void => {
  netBanner.style.display = navigator.onLine ? 'none' : 'block';
};
window.addEventListener('offline', syncNetBanner);
window.addEventListener('online', syncNetBanner);
syncNetBanner();

// E401/E402: HUD производительности для замеров (включается `?debug=perf`)
if (new URLSearchParams(location.search).has('perf')) {
  const hud = document.createElement('div');
  hud.style.cssText =
    'position:fixed;top:8px;left:8px;z-index:9999;padding:6px 10px;border-radius:8px;' +
    'background:rgba(7,11,24,.85);border:1px solid #2a3a5f;color:#9fe8b2;' +
    'font:11px/1.5 ui-monospace,monospace;pointer-events:none;white-space:pre';
  document.body.appendChild(hud);
  const renderer = (game as unknown as { renderer?: { gl?: unknown } }).renderer;
  const rendererName = renderer?.gl ? 'WebGL' : 'Canvas';
  let worst = 0;
  window.setInterval(() => {
    const fps = Math.round(game.loop.actualFps);
    const ms = game.loop.delta;
    worst = Math.max(worst, Math.round(ms));
    // 60-кадровое окно реального ФПС (в `?scene=…`/свойствах — идёт рендер всегда)
    hud.textContent = [
      `${rendererName} · ${fps} fps`,
      `frame ${ms.toFixed(1)} ms · worst ${worst} ms`,
      `scene ${game.scene.getScenes(true).map((s) => s.scene.key).join(',') || '—'}`,
    ].join('\n');
  }, 500);
}
