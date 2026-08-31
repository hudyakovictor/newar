# Проверка сборки из чистого клона (E466)

Прогон 2026-08-31, итерации 65 и 75 (HEAD после iter 74):

```bash
git clone <repo> /tmp/fresh && cd /tmp/fresh
npm ci            # 475 пакетов, ~8 с
npm run build     # ✓ built ~10 с, precache 9 entries (2502.65 KiB)
npm test          # 7 files, 38/38 passed
npm run lint      # 0 errors, 0 warnings (--max-warnings=0)
```

Итог: сборка, тесты и линт воспроизводятся из чистого клона без ручных шагов.
Автоматизация — `.github/workflows/ci.yml` (lint → test → build → Playwright smoke).
