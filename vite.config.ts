import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// 完全本地运行：不使用 CDN / 远程字体 / 外部模型贴图；不注册 PWA / Service Worker。
export default defineConfig({
  base: './',
  plugins: [react()],
  server: {
    host: '127.0.0.1',
    port: 5180,
    strictPort: true,
  },
  preview: {
    host: '127.0.0.1',
    port: 5180,
    strictPort: true,
  },
  build: {
    outDir: 'dist',
    // three.js 体积较大，放宽告警阈值
    chunkSizeWarningLimit: 2000,
  },
});
