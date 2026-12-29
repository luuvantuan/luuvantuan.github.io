// Cho phép cài luuvantuan.com như một ứng dụng và xem lại trang đã mở khi mất mạng.
// Luôn lấy bản mới trên mạng trước; chỉ dùng bản đã lưu khi không có mạng. Không đụng trang quản trị và trang ngoài.
const CACHE = "lvt-v1";
const OFFLINE = "/offline.html";

// /sos/ có mạng thì dẫn sang sos.luuvantuan.com; mất mạng thì mở bản trang đó đã lưu sẵn ở đây (bản 6, 29/12/2026: đổi số này là mọi máy lưu lại)
async function luuSos(c) {
  const res = await fetch("https://sos.luuvantuan.com/", { cache: "no-cache" });
  if (res.ok) await c.put("/sos/", new Response(await res.text(), { headers: { "content-type": "text/html; charset=utf-8" } }));
}

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.add(OFFLINE).then(() => luuSos(c).catch(() => {}))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/admin") || req.headers.has("range")) return;
  e.respondWith(
    fetch(req).then((res) => {
      if (url.pathname === "/sos/") e.waitUntil(caches.open(CACHE).then(luuSos).catch(() => {}));
      else if (res.ok && res.type === "basic") { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(req, copy))); }
      return res;
    }).catch(async () => (await caches.match(req, { ignoreSearch: req.mode === "navigate" })) || (req.mode === "navigate" ? caches.match(OFFLINE) : Response.error()))
  );
});
