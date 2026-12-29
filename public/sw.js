// Cho phép cài luuvantuan.com như một ứng dụng và xem lại trang đã mở khi mất mạng.
// Luôn lấy bản mới trên mạng trước; chỉ dùng bản đã lưu khi không có mạng. Không đụng trang quản trị và trang ngoài.
const CACHE = "lvt-v1";
const OFFLINE = "/offline.html";

// (bản 2, 29/12/2026: đổi số này khi muốn mọi máy lưu lại trang SOS mới)
// Trang SOS lưu sẵn cùng kiểu chữ của nó, để chưa từng mở mà mất mạng vẫn dùng được
async function luuSos(c) {
  const res = await fetch("/sos/", { cache: "reload" });
  if (!res.ok) return;
  const html = await res.clone().text();
  await c.put("/sos/", res);
  await Promise.all([...html.matchAll(/<link[^>]+href="(\/[^"]+\.css)"/g)].map((m) => c.add(m[1])));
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
      if (res.ok && res.type === "basic") { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(req, copy))); }
      return res;
    }).catch(async () => (await caches.match(req, { ignoreSearch: req.mode === "navigate" })) || (req.mode === "navigate" ? caches.match(OFFLINE) : Response.error()))
  );
});
