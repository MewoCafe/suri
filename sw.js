import { dueNow, dayOf, progress, speak } from './js/core.js';
import { load } from './js/store.js';
// 发布新版本时改这个版本号
const PRE = 'suri-', CACHE = PRE + 'v1';
const FILES = ['./', 'index.html', 'css/app.css', 'js/app.js', 'js/core.js', 'js/art.js', 'js/store.js', 'manifest.webmanifest', 'icons/icon.svg', 'icons/yubai.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))); });
// 同一个 github.io 域名下还有别的网页，只清理自己的旧缓存
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith(PRE) && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || !u.href.startsWith(self.registration.scope)) return;
  e.respondWith(caches.open(CACHE).then(async c => await c.match(e.request, { ignoreSearch: true }) || fetch(e.request)));
});
// 推送本身是空的，提醒内容在手机上现场读取本机数据拼出来
self.addEventListener('push', e => e.waitUntil((async () => {
  let title = '日课', body = '来看看今天的安排';
  try { const s = await load(), now = Date.now(); if (s?.ready) { const l = dueNow(s, now), p = progress(s, dayOf(s, now)); if (l.length) { title = l.map(t => t.title).join('、'); body = speak(s.cards) || '到时间了'; } else if (p.total && p.done === p.total) { title = '今天的都做完了'; body = speak(s.cards) || '可以休息了'; } else body = `今天做了 ${p.done}/${p.total} 件`; } } catch (err) { console.error(err); }
  await self.registration.showNotification(title, { body, icon: 'icons/icon-192.png', tag: 'rike', renotify: true });
})()));
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async l => { const w = l.find(c => c.url.startsWith(self.registration.scope)); if (w) { await w.focus(); w.postMessage('day'); } else await self.clients.openWindow('./#day'); })); });
