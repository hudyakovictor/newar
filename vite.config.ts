import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: './',
  server: { host: '0.0.0.0', port: 5173, allowedHosts: true },
  preview: { host: '0.0.0.0', port: 5173, allowedHosts: true },
  build: {
    target: 'es2022',
    // E465: Phaser+rex в основном чанке, сцены — ленивые фрагменты; бандл < 2MB
    rollupOptions: {
      output: {
        manualChunks(id: string): string | undefined {
          if (id.includes('phaser')) return 'phaser';
          if (id.includes('rex') || id.includes('ui-plugin')) return 'rex';
          // E465: сцены/UI/данные — отдельный кэш-чанк (не смешиваются с ядром)
          if (id.includes('/scenes/') || id.includes('/ui/') || id.includes('/widgets/') || id.includes('/data/') || id.includes('/state/') || id.includes('/core/')) return 'app';
          return undefined;
        },
      },
    },
    // phaser 3.90 — монолит ~2.1MB raw (0.56MB gzip); лимит 500KB физически недостижим
    chunkSizeWarningLimit: 2500,
  },
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/icon-192.png', 'icons/icon-512.png'],
      manifest: {
        name: 'Signal Arena',
        short_name: 'Signal Arena',
        description: 'Прототип обучающей игры трейдингу на крипторынке',
        lang: 'ru',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#070b18',
        theme_color: '#0a1128',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        navigateFallback: 'index.html',
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        // E436: офлайн-запуск — очистка старых кэшей и мгновенная активация нового
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
      },
      devOptions: { enabled: false },
    }),
  ],
});
