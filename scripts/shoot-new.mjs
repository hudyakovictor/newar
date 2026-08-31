import { chromium as pw } from 'playwright-core';
import chromium from '@sparticuz/chromium';
import { mkdirSync } from 'node:fs';

const shots = [
  { name: 'town-new', url: '/?scene=TownScene', wait: 1400 },
  { name: 'lair-chapter', url: '/?scene=LairScene', wait: 1200 },
  { name: 'leaderboard', url: '/?scene=LeaderboardScene', wait: 1200 },
];

const browser = await pw.launch({
  executablePath: await chromium.executablePath(),
  args: [...chromium.args, '--no-sandbox'],
  headless: true,
});
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(`[console] ${m.text()}`); });
page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`));
mkdirSync('shots2', { recursive: true });
for (const s of shots) {
  await page.goto(`http://localhost:5173${s.url}`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(s.wait);
  await page.screenshot({ path: `shots2/${s.name}.png` });
  console.log('shot:', s.name);
}
console.log(errors.length ? `ERRORS:\n${errors.slice(0, 12).join('\n')}` : 'NO CONSOLE ERRORS');
