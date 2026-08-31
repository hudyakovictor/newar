// Dev-скриншоты прототипа (chromium из @sparticuz/chromium, т.к. CDN Playwright заблокирован).
// node scripts/shoot.mjs [name ...] — без аргументов снимает всё.
import { chromium as pw } from 'playwright-core';
import chromium from '@sparticuz/chromium';
import { mkdirSync } from 'node:fs';

const all = [
  { name: 'boot', url: '/', wait: 2600 },
  { name: 'town', url: '/?scene=TownScene', wait: 1500 },
  { name: 'lair', url: '/?scene=LairScene', wait: 1200 },
  { name: 'theory', url: '/?scene=TheoryScene&chapter=ch1', wait: 1200 },
  { name: 'quiz', url: '/?scene=QuizScene&chapter=ch1&mode=quiz', wait: 1200 },
  { name: 'arena', url: '/?scene=ArenaScene', wait: 1200 },
  { name: 'task-l1', url: '/?scene=TaskScene&task=task-l1-fake-breakout', wait: 4200 },
  { name: 'task-l4', url: '/?scene=TaskScene&task=task-l4-conflict', wait: 5600 },
  { name: 'task-l5', url: '/?scene=TaskScene&task=task-l5-chain', wait: 6200 },
  { name: 'profile', url: '/?scene=ProfileScene', wait: 1200 },
  { name: 'tournament', url: '/?scene=TournamentScene', wait: 1400 },
  { name: 'bazaar', url: '/?scene=BazaarScene', wait: 2200 },
  { name: 'bestiary', url: '/?scene=BestiaryScene', wait: 1200 },
  { name: 'plaza', url: '/?scene=PlazaScene', wait: 1200 },
];
const only = process.argv.slice(2);
const shots = only.length ? all.filter((s) => only.some((o) => s.name.includes(o))) : all;

const browser = await pw.launch({
  executablePath: await chromium.executablePath(),
  args: [...chromium.args, '--no-sandbox'],
  headless: true,
});

const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const errors = [];
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(`[console] ${m.text()}`);
});
page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`));

mkdirSync('shots', { recursive: true });
for (const s of shots) {
  await page.goto(`http://localhost:5173${s.url}`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(s.wait);
  await page.screenshot({ path: `shots/${s.name}.png` });
  console.log('shot:', s.name);
}

console.log(errors.length ? `ERRORS:\n${errors.slice(0, 12).join('\n')}` : 'NO CONSOLE ERRORS');
await browser.close();
