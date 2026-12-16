import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig(({ mode }) => {
  const single = mode === 'single';

  return {
    base: './',
    plugins: [
      react(),
      ...(single
        ? [viteSingleFile()]
        : [
            VitePWA({
              registerType: 'autoUpdate',
              injectRegister: 'auto',
              includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
              manifest: {
                name: '整備スタディ — 特定技能 自動車整備',
                short_name: '整備スタディ',
                description: '特定技能1号 自動車整備 学科試験の学習アプリ（完全ローカル）',
                lang: 'zh-CN',
                theme_color: '#0a0d12',
                background_color: '#0a0d12',
                display: 'standalone',
                orientation: 'portrait',
                start_url: './',
                scope: './',
                icons: [
                  { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
                  { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
                  {
                    src: 'pwa-512-maskable.png',
                    sizes: '512x512',
                    type: 'image/png',
                    purpose: 'maskable',
                  },
                ],
              },
              workbox: {
                globPatterns: ['**/*.{js,css,html,svg,png,jpg,jpeg,webp,json,woff2}'],
                cleanupOutdatedCaches: true,
                clientsClaim: true,
                skipWaiting: true,
                navigateFallback: 'index.html',
              },
            }),
          ]),
    ],
    build: single
      ? {
          outDir: 'dist-single',
          assetsInlineLimit: 100_000_000,
          cssCodeSplit: false,
          chunkSizeWarningLimit: 10_000,
        }
      : {
          outDir: 'dist',
          chunkSizeWarningLimit: 1_500,
        },
  };
});
