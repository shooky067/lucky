/* 오늘의 행운 점수 — 서비스 워커
   ✏️ index.html이나 luck-data.js를 고친 뒤에는 아래 숫자를 하나 올려 주세요. (예: v1 → v2) */
const CACHE_VERSION = "v1";
const CACHE_NAME = "luck-score-" + CACHE_VERSION;
const FONT_CACHE = "luck-score-font-v1";
const FONT_CSS = "https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css";
const CORE = [
  "./", "./index.html", "./luck-data.js", "./manifest.webmanifest",
  "./icons/favicon.svg", "./icons/icon-192.png", "./icons/icon-512.png",
  "./icons/icon-maskable-512.png", "./icons/apple-touch-icon.png"
];

self.addEventListener("install", (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE_NAME);
    await c.addAll(CORE);
    try { // 폰트 CSS도 미리 받아 두기 (실패해도 설치는 계속)
      const fc = await caches.open(FONT_CACHE);
      const res = await fetch(FONT_CSS, { mode: "cors" });
      if (res.ok) await fc.put(FONT_CSS, res);
    } catch (err) {}
    self.skipWaiting();
  })());
});

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith("luck-score-") && k !== CACHE_NAME && k !== FONT_CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // 폰트(jsDelivr): 캐시 먼저, 없으면 받아서 저장
  if (url.hostname === "cdn.jsdelivr.net") {
    e.respondWith((async () => {
      const fc = await caches.open(FONT_CACHE);
      const hit = await fc.match(req);
      if (hit) return hit;
      try {
        const res = await fetch(req);
        if (res && (res.ok || res.type === "opaque")) fc.put(req, res.clone());
        return res;
      } catch (err) { return new Response("", { status: 504 }); }
    })());
    return;
  }
  if (url.origin !== self.location.origin) return;

  // 앱 파일: 캐시 먼저 (오프라인 실행), 없으면 네트워크
  e.respondWith((async () => {
    const c = await caches.open(CACHE_NAME);
    const hit = await c.match(req, { ignoreSearch: true });
    if (hit) return hit;
    try {
      const res = await fetch(req);
      if (res && res.ok) c.put(req, res.clone());
      return res;
    } catch (err) {
      if (req.mode === "navigate") return (await c.match("./index.html")) || Response.error();
      return Response.error();
    }
  })());
});
