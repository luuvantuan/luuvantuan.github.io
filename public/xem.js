/*
 * Ghi trang khách quen đã xem (app Tự động, migration 55). Dùng ở blog, /go/ và shop.luuvantuan.com.
 * Chỉ ghi khi: (1) khách vừa đặt hàng, xác nhận nhận thư, mở đơn của mình, hoặc bấm link trong thư; và (2) khách bấm Đồng ý.
 * Khoá trong cookie "kx" chỉ dùng để ghi, không đọc được gì. "0" = khách đã từ chối, không hỏi lại.
 */
(() => {
  "use strict";
  const U = "https://gncrtwkdjihtwyfnudxw.supabase.co/rest/v1/rpc/", A = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImduY3J0d2tkamlodHd5Zm51ZHh3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYxMDc1MjcsImV4cCI6MjExMTY4MzUyN30.db7Cbd3BjPvZ2wIsCGtsZ8mW-HIe3nKZZbI1KD1nWcw";
  const MA = /^[0-9a-f]{8}-[0-9a-f-]{27}$/i, nha = /(^|\.)luuvantuan\.com$/.test(location.hostname) ? ";domain=.luuvantuan.com" : "", shop = /^shop\./.test(location.hostname) || !!window.XEM_SHOP;
  const doc = () => (document.cookie.match(/(?:^|; )kx=([^;]*)/) || [])[1] || "";
  const ghiCk = (v, ngay) => { document.cookie = `kx=${v};path=/;max-age=${ngay * 86400};samesite=lax${location.protocol === "https:" ? ";secure" : ""}${nha}`; };
  const goi = (ten, x) => fetch(U + ten, { method: "POST", keepalive: true, headers: { "Content-Type": "application/json", apikey: A, Authorization: "Bearer " + A }, body: JSON.stringify(x) }).then((r) => (r.ok ? r.text() : "")).then((t) => { try { return JSON.parse(t); } catch { return null; } }).catch(() => null);
  const kin = () => navigator.globalPrivacyControl || navigator.doNotTrack === "1"; // trình duyệt đã bật "không theo dõi" thì coi như từ chối
  const laAnh = () => { try { return !!(localStorage.getItem("lvt-admin-auth") || localStorage.getItem("lvt-app-auth")); } catch { return false; } };
  // Trang riêng tư hoặc có mã bí mật trong địa chỉ thì không ghi
  const BO = /^\/(admin|app|sos|thu-cua-toi|huy-thu|chinh-sach-quyen-rieng|dieu-khoan|xoa-du-lieu|que|go\/(huy|hoa-don|xac-nhan|bao-gia|ctv|dat-lich))(\/|$)/;
  const trang = () => {
    if (shop) { const h = location.hash; return new URLSearchParams(location.search).get("thu") ? "" : /^#\/mon\//.test(h) ? "shop/" + h : /^(#\/?)?$/.test(h) ? "shop/" : ""; }
    const p = location.pathname; if (BO.test(p)) return ""; const f = /^\/go\/?$/.test(p) && new URLSearchParams(location.search).get("p"); return f ? `/go/?p=${f.toLowerCase().replace(/[^a-z0-9-]/g, "")}` : p;
  };
  let cu = "";
  const ghi = () => {
    const k = doc(), t = trang(); if (!MA.test(k) || !t || t === cu || kin() || laAnh()) return; cu = t;
    setTimeout(() => goi("td_xem_ghi", { p_khoa: k, p_trang: t, p_ten: document.title }).then((r) => { if (r === false) ghiCk("", 0); }), 1500); // chờ trang đặt xong tên
  };
  const hoi = (k) => {
    if (!MA.test(k || "") || doc() || kin() || laAnh() || document.getElementById("kx-hoi")) return;
    const b = document.createElement("div"); b.id = "kx-hoi"; b.setAttribute("role", "dialog"); b.setAttribute("aria-label", "Ghi trang đã xem");
    b.style.cssText = "position:fixed;left:12px;right:12px;bottom:12px;max-width:460px;margin:0 auto;z-index:99999;background:#fff;color:#1d2530;border:1px solid #d5dae0;border-radius:12px;padding:14px;box-shadow:0 8px 30px rgba(0,0,0,.18);font:15px/1.5 system-ui,Arial,sans-serif;text-align:left";
    b.innerHTML = '<p style="margin:0 0 10px">Cho shop nhớ những trang bạn xem, để tư vấn đúng món bạn cần nhé? <a href="https://luuvantuan.com/chinh-sach-quyen-rieng/#xem-trang" style="color:#1f7a3a">Xem thêm</a></p><div style="display:flex;gap:8px"><button type="button" data-v="1" style="flex:1;min-height:44px;border:1px solid #1f7a3a;border-radius:8px;background:#1f7a3a;color:#fff;font:inherit;cursor:pointer">Đồng ý</button><button type="button" data-v="0" style="flex:1;min-height:44px;border:1px solid #1f7a3a;border-radius:8px;background:#fff;color:#1f7a3a;font:inherit;cursor:pointer">Không</button></div>';
    b.addEventListener("click", (e) => { const v = e.target.dataset?.v; if (!v) return; ghiCk(v === "1" ? k : "0", v === "1" ? 365 : 180); b.remove(); if (v === "1") { cu = ""; ghi(); } });
    document.body.append(b);
  };
  const khiCo = (f) => (document.body ? f() : addEventListener("DOMContentLoaded", f));
  // loai: "don" (mã bí mật của đơn) hoặc "khach" (mã xác nhận thư)
  window.xemNoi = (loai, ma) => { if (MA.test(ma || "") && !doc() && !kin() && !laAnh()) goi("td_xem_noi", { p_loai: loai, p_ma: ma }).then((k) => khiCo(() => hoi(k))); };
  window.xemTat = async () => { const k = doc(); if (MA.test(k)) await goi("td_xem_thoi", { p_khoa: k }); ghiCk("0", 365); document.getElementById("kx-hoi")?.remove(); };
  window.xemDang = () => MA.test(doc());
  // Link trong thư gắn #kx=… ở cuối: lấy ra rồi xoá khỏi thanh địa chỉ ngay
  // (đoạn script đầu trang lấy ra trước để mã đo lượt xem không thấy, cất ở window.KX)
  const m = location.hash.match(/^#kx=([0-9a-f-]{36})$/i), kx = window.KX || m?.[1];
  if (m) history.replaceState(history.state, "", location.pathname + location.search);
  if (kx) khiCo(() => hoi(kx));
  addEventListener("hashchange", () => { if (shop) ghi(); });
  khiCo(ghi);
})();
