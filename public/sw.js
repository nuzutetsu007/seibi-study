/**
 * 旧版「整備スタディ PWA」の Service Worker を撤去するための kill-switch。
 *
 * 旧 PWA は /seibi-study/sw.js を scope=/seibi-study/ で登録していた。
 * 新サイト（整備スタディ 3D）は SW を使わないため、ブラウザが旧 SW の
 * 更新を確認しに来たときにこのファイルを取得 → activate でキャッシュ削除・
 * 自身の登録解除・全タブ再読込を行う。新しい訪問者には影響しない
 * （新 index.html は SW を登録しない）。
 */
self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      try {
        const keys = await caches.keys();
        await Promise.all(keys.map((key) => caches.delete(key)));
      } catch {
        /* ignore */
      }
      try {
        await self.registration.unregister();
      } catch {
        /* ignore */
      }
      const clients = await self.clients.matchAll({ type: 'window' });
      clients.forEach((client) => {
        try {
          client.navigate(client.url);
        } catch {
          /* ignore */
        }
      });
    })(),
  );
});

self.addEventListener('fetch', () => {
  /* 何もせずネットワークに任せる */
});
