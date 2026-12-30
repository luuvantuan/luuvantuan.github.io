// Cloudflare Worker cho banhxecuocdoi.luuvantuan.com (trang chính của Bánh xe cuộc đời, anh dặn 30/12/2026) và bxcd.luuvantuan.com (về trang chính).
// Nội dung vẫn dựng ở repo này và sửa ở Quản trị → Trang chủ: Worker lấy luuvantuan.com/banh-xe-cuoc-doi/ rồi trả ra ở miền riêng, nên không phải sửa hai nơi.
// Gói miễn phí của Cloudflare là đủ. Không có khoá hay mật khẩu nào ở đây.
const GOC = "https://luuvantuan.com", TRANG = "/banh-xe-cuoc-doi/", CHINH = "banhxecuocdoi.luuvantuan.com";
const chu = (body, type) => new Response(body, { headers: { "content-type": `${type}; charset=utf-8`, "cache-control": "max-age=600" } });

export default {
  async fetch(req) {
    const u = new URL(req.url);
    if (u.hostname !== CHINH || u.protocol !== "https:") return Response.redirect(`https://${CHINH}/${u.search}`, 301);
    if (req.method !== "GET" && req.method !== "HEAD") return new Response("", { status: 405 });
    if (u.pathname === "/robots.txt") return chu(`User-agent: *\nAllow: /\nSitemap: https://${CHINH}/sitemap.xml\n`, "text/plain");
    if (u.pathname === "/sitemap.xml") return chu(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://${CHINH}/</loc></url></urlset>\n`, "application/xml");
    if (u.pathname === "/sw.js") return new Response("", { status: 404 }); // không cài ứng dụng của luuvantuan.com ở miền này
    const trang = u.pathname === "/", file = /\.(css|js|mjs|woff2?|png|jpe?g|webp|svg|ico|json|webmanifest)$/i.test(u.pathname);
    if (!trang && !file) return Response.redirect(GOC + u.pathname + u.search, 301); // link sang trang khác thì về luuvantuan.com
    const r = await fetch(GOC + (trang ? TRANG : u.pathname + u.search), { method: req.method });
    return new Response(r.body, { status: r.status, headers: { "content-type": r.headers.get("content-type") || "application/octet-stream", "cache-control": r.headers.get("cache-control") || "max-age=600" } });
  },
};
