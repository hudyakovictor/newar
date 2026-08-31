// Перф-замер: 60 FPS / 120 свечей / ретина (E401–E410) — запуск вне CI-пайпа:
//   node scripts/pw-perf.mjs  (нужен запущенный `npm run dev`, Chromium из @sparticuz)
import { chromium } from '@playwright/test';
import { default as sparticuz } from '@sparticuz/chromium';

const BASE = process.env.BASE ?? 'http://localhost:5173';
const scenes = [
  { name: 'TownScene', url: '/?scene=TownScene' },
  { name: 'QuizScene', url: '/?scene=QuizScene&chapter=ch1&mode=quiz' },
  { name: 'TaskScene L1', url: '/?scene=TaskScene&task=task-l1-fake-breakout' },
];

const exec = await sparticuz.executablePath();
const browser = await chromium.launch({ executablePath: exec, args: sparticuz.args, headless: true });

for (const s of scenes) {
  const page = await browser.newPage({ viewport: { width: 540, height: 1170 }, deviceScaleFactor: 2 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(BASE + s.url);
  await page.locator('canvas').waitFor({ state: 'visible', timeout: 15000 });
  await page.waitForTimeout(2600);

  const probe = await page.evaluate(async () => {
    const canvas = document.querySelector('canvas');
    if (!canvas) return { ok: false, frames: 0, ms: 0, gl: false };
    const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl');
    let frames = 0;
    let start = 0;
    await new Promise((resolve) => {
      const t0 = performance.now();
      const tick = () => { frames++; if (frames === 1) start = performance.now(); if (performance.now() - t0 < 2000) requestAnimationFrame(tick); else resolve(); };
      requestAnimationFrame(tick);
    });
    return { ok: true, frames, ms: performance.now() - start, gl: !!gl };
  });

  // реальная частота кадров от Phaser (game.loop.actualFps)
  const fps = await page.evaluate(() => (window).__game?.loop?.actualFps ?? -1).catch(() => -1);
  console.log(JSON.stringify({ scene: s.name, ...probe, actualFps: fps, errors: errors.slice(0, 3) }));
  await page.close();
}
await browser.close();
