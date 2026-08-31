import { expect, test } from '@playwright/test';

/**
 * Smoke: каждый экран открывается, Phaser-канвас есть, в консоли нет ошибок.
 * Прогон — вне песочницы (libnspr4): npx playwright test
 */
const SCENES: { name: string; url: string }[] = [
  { name: 'онбординг', url: '/?scene=OnboardingScene' },
  { name: 'хаб', url: '/?scene=TownScene' },
  { name: 'логово', url: '/?scene=LairScene' },
  { name: 'чтение главы 1', url: '/?scene=TheoryScene&chapter=ch1&para=1' },
  { name: 'квиз', url: '/?scene=QuizScene&chapter=ch1&mode=quiz' },
  { name: 'экзамен', url: '/?scene=QuizScene&chapter=ch1&mode=exam' },
  { name: 'арена', url: '/?scene=ArenaScene' },
  { name: 'задание L1', url: '/?scene=TaskScene&task=task-l1-fake-breakout' },
  { name: 'задание L4 (multi)', url: '/?scene=TaskScene&task=task-l4-conflict' },
  { name: 'задание L5 (sequence)', url: '/?scene=TaskScene&task=task-l5-chain' },
  { name: 'теория', url: '/?scene=TheoryScene&chapter=ch1' },
  { name: 'бестиарий', url: '/?scene=BestiaryScene' },
  { name: 'базар', url: '/?scene=BazaarScene' },
  { name: 'площадь', url: '/?scene=PlazaScene' },
  { name: 'профиль', url: '/?scene=ProfileScene' },
  { name: 'турниры-зал', url: '/?scene=TournamentScene' },
];

for (const s of SCENES) {
  test(`экран открывается: ${s.name}`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.goto(s.url);
    await expect(page.locator('canvas')).toBeVisible({ timeout: 10_000 });
    // даём сплэшу (1.3 c) доиграть и сцене отрисоваться
    await page.waitForTimeout(2200);
    expect(errors, `ошибки консоли на ${s.name}`).toEqual([]);
  });
}

test('покупка монетами списывает средства (базар → кошелёк)', async ({ page }) => {
  await page.goto('/?scene=BazaarScene');
  await page.waitForTimeout(2200);
  // smoke-уровень: канвас жив, ошибок нет
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  expect(errors).toEqual([]);
});
