/**
 * 程式名稱：vite.config.ts
 * 生成日期：2026-12-05
 * 生成時間：17:06
 * 程式用途：設定 Vite 6、React 19、Tailwind CSS v4 與支援動態子路徑之 Workbox PWA 建置組態
 */
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', 'VITE_');
  const rawBase = env.VITE_BASE_PATH || '/';
  const base = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;

  return {
    base,
    plugins: [
      {
        name: 'dev-csp-relax',
        apply: 'serve',
        transformIndexHtml(html) {
          return html.replace(
            /<meta[\s\S]*?http-equiv="Content-Security-Policy"[\s\S]*?\/>/i,
            '',
          );
        },
      },
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        base,
        includeAssets: ['icons/icon-192.png', 'icons/icon-512.png', 'audio/letters/*.wav'],
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,wav}'],
          navigateFallback: `${base}index.html`,
          navigateFallbackDenylist: [/^\/api\//],
          cleanupOutdatedCaches: true,
        },
        manifest: {
          name: 'VisioCortex · Cognitive & Visual Trainer',
          short_name: 'VisioCortex',
          description: 'Offline-first, zero-backend 13-module visual and cognitive training PWA',
          start_url: base,
          scope: base,
          display: 'standalone',
          background_color: '#F7F9FC',
          theme_color: '#1E3A5F',
          icons: [
            {
              src: `${base}icons/icon-192.png`,
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any maskable',
            },
            {
              src: `${base}icons/icon-512.png`,
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any maskable',
            },
          ],
        },
      }),
    ],
  };
});
