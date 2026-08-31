import { defineConfig } from '@playwright/test';

/**
 * Smoke-тесты всех экранов прототипа.
 * Запуск вне песочницы (в песочнице нет libnspr4 для Chromium):
 *   npx playwright install chromium
 *   npx playwright test
 */
export default defineConfig({
  testDir: './tests/e2e',
  timeout: 30_000,
  use: {
    baseURL: 'http://localhost:5199',
    viewport: { width: 540, height: 1170 },
    deviceScaleFactor: 2,
  },
  webServer: {
    command: 'npm run dev -- --port 5199 --strictPort',
    port: 5199,
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
