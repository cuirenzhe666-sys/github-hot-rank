/* GitHub 热门项目热度榜 — Service Worker
 *
 * 缓存策略（以“不伪造实时数据”为前提）：
 *  - 页面导航：网络优先；离线时回退到最近缓存的页面壳，再回退到 /offline.html
 *  - /_next/static/：缓存优先（带内容哈希的不可变静态资源）
 *  - 图标 / manifest / offline.html：stale-while-revalidate
 *  - /api/ 以及 RSC 载荷等其余请求：完全不拦截，永远直连网络
 */
const VERSION = "v1";
const STATIC_CACHE = `gh-hot-rank-static-${VERSION}`;
const PAGE_CACHE = `gh-hot-rank-pages-${VERSION}`;

const PRECACHE_URLS = [
  "/offline.html",
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) =>
        Promise.allSettled(PRECACHE_URLS.map((url) => cache.add(url)))
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== STATIC_CACHE && key !== PAGE_CACHE)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

function isStaticAsset(url) {
  return (
    url.pathname.startsWith("/icons/") ||
    url.pathname === "/manifest.webmanifest" ||
    url.pathname === "/offline.html" ||
    url.pathname === "/icon.svg" ||
    url.pathname === "/apple-icon"
  );
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // 实时榜单接口永远直连网络，不缓存、不降级为假数据
  if (url.pathname.startsWith("/api/")) return;

  // 1) 页面导航：网络优先 → 最近缓存的页面壳 → 离线页
  //    /offline.html 自身按静态资源处理，直接命中预缓存
  if (request.mode === "navigate" && url.pathname !== "/offline.html") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches
              .open(PAGE_CACHE)
              .then((cache) => cache.put("/", copy))
              .catch(() => {});
          }
          return response;
        })
        .catch(async () => {
          const cachedShell = await caches.match("/", {
            cacheName: PAGE_CACHE,
          });
          if (cachedShell) return cachedShell;
          const offline = await caches.match("/offline.html");
          return offline || Response.error();
        })
    );
    return;
  }

  // 2) Next.js 带哈希的静态资源：缓存优先
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches
              .open(STATIC_CACHE)
              .then((cache) => cache.put(request, copy))
              .catch(() => {});
          }
          return response;
        });
      })
    );
    return;
  }

  // 3) 图标 / manifest / 离线页：stale-while-revalidate
  if (isStaticAsset(url)) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const network = fetch(request)
          .then((response) => {
            if (response && response.ok) {
              const copy = response.clone();
              caches
                .open(STATIC_CACHE)
                .then((cache) => cache.put(request, copy))
                .catch(() => {});
            }
            return response;
          })
          .catch(() => cached);
        return cached || network;
      })
    );
  }
  // 其余请求（RSC 载荷、图片等）不拦截，交给浏览器默认处理
});
