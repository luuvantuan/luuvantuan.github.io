// Cửa hàng công khai (shop.luuvantuan.com). Chỉ gọi hai hàm công khai td_shop_xem, td_shop_dat; giá do máy chủ tính.
(() => {
  "use strict";
  const API = "https://gncrtwkdjihtwyfnudxw.supabase.co/rest/v1/rpc/", KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImduY3J0d2tkamlodHd5Zm51ZHh3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYxMDc1MjcsImV4cCI6MjExMTY4MzUyN30.db7Cbd3BjPvZ2wIsCGtsZ8mW-HIe3nKZZbI1KD1nWcw"; // khoá công khai (anon), không phải bí mật
  const WEB = "https://luuvantuan.com";
  const $ = (s) => document.querySelector(s), m = $("#m");
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const tien = (n) => Math.round(Number(n) || 0).toLocaleString("vi-VN") + "đ";
  const doc = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const ghi = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* trình duyệt chặn lưu thì giỏ chỉ giữ trong trang */ } };
  let S = null, gio = doc("shop-gio", {}), xong = null, nhap = {};
  if (!gio || typeof gio !== "object" || Array.isArray(gio)) gio = {};

  async function goi(ham, body = {}) {
    let r;
    try { r = await fetch(API + ham, { method: "POST", headers: { apikey: KEY, "Content-Type": "application/json" }, body: JSON.stringify(body) }); } catch { return { loi: "mang" }; }
    const j = await r.json().catch(() => null);
    if (r.ok && j) return j;
    const t = String(j?.message || ""), het = t.match(/HET_HANG:(.+)/), thieu = t.match(/THIEU:(.+)/);
    return { loi: het ? `“${het[1].trim()}” không đủ hàng, bạn giảm số lượng hoặc bỏ món này nhé.` : thieu ? thieu[1].trim() + "." : "may-chu" };
  }
  const mon = (id) => S.sp.find((x) => String(x.id) === String(id));
  const dsGio = () => Object.entries(gio).map(([id, q]) => ({ p: mon(id), q })).filter((x) => x.p);
  function luuGio() {
    for (const [id, q] of Object.entries(gio)) { const p = mon(id), n = Math.min(Math.floor(Number(q)) || 0, p?.toi_da || 0); if (n > 0) gio[id] = n; else delete gio[id]; }
    ghi("shop-gio", gio);
    const n = Object.values(gio).reduce((a, b) => a + b, 0); $("#dem").textContent = n; $("#dem").hidden = !n;
  }
  const anh = (p) => {
    const u = /^https:\/\//.test(p.image || "") ? p.image : /^\/images\//.test(p.image || "") ? WEB + p.image : "";
    return u ? `<img class="anh" loading="lazy" src="${esc(u)}" alt="${esc(p.name)}">` : `<span class="anh kc">Chưa có ảnh</span>`;
  };
  function tong() {
    const hang = dsGio().reduce((a, x) => a + x.p.price * x.q, 0), phi = S.free_from && hang >= S.free_from ? 0 : S.ship_fee || 0;
    return { hang, phi, het: hang + phi };
  }
  const phiGiao = () => (S.ship_fee ? `Phí giao ${tien(S.ship_fee)}${S.free_from ? `, miễn phí cho đơn từ ${tien(S.free_from)}` : ""}.` : "Miễn phí giao hàng.");
  let hen; function bao(html) { $(".bao")?.remove(); const d = document.createElement("div"); d.className = "bao"; d.setAttribute("role", "status"); d.innerHTML = html; document.body.append(d); clearTimeout(hen); hen = setTimeout(() => d.remove(), 3500); }
  function them(id, n) {
    const p = mon(id), co = gio[id] || 0, moi = Math.min(p.toi_da, co + n);
    if (moi === co) return bao(`Shop chỉ còn ${p.toi_da} món này, giỏ của bạn đã đủ.`);
    gio[id] = moi; luuGio(); bao(`Đã thêm vào giỏ. <a href="#/gio">Xem giỏ hàng</a>`);
  }

  function dongCua() {
    const lh = [S.zalo && `<a class="nut" href="https://zalo.me/${esc(S.zalo)}">Nhắn Zalo cho shop</a>`, S.shopee && `<a class="nut vien" href="${esc(S.shopee)}">Xem gian hàng Shopee</a>`].filter(Boolean).join("");
    m.innerHTML = `<h1>Cửa hàng đang chuẩn bị</h1><p class="gt">Shop chưa nhận đơn trên trang này. Bạn quay lại sau nhé.</p>${lh ? `<div class="hang">${lh}</div>` : ""}`;
  }
  function trangChu() {
    m.innerHTML = `<h1>${esc(S.ten)}</h1>${S.gioi_thieu ? `<p class="gt">${esc(S.gioi_thieu)}</p>` : ""}<p class="nhat">${phiGiao()}</p>` + (S.sp.length
      ? `<div class="luoi">${S.sp.map((p) => `<div class="mon"><a href="#/mon/${esc(p.slug)}">${anh(p)}</a><div class="in"><a class="t" href="#/mon/${esc(p.slug)}">${esc(p.name)}</a><span class="gia">${tien(p.price)}</span><button class="nut vien" data-them="${p.id}" ${p.toi_da ? "" : "disabled"}>${p.toi_da ? "Thêm vào giỏ" : "Hết hàng"}</button></div></div>`).join("")}</div>`
      : `<p>Hàng đang được cập nhật, bạn quay lại sau nhé.</p>`);
  }
  function trangMon(slug) {
    const p = S.sp.find((x) => x.slug === slug);
    if (!p) { m.innerHTML = `<h1>Không thấy món này</h1><p><a href="#/">Xem các món đang bán</a></p>`; return; }
    document.title = `${p.name} · ${S.ten}`; let n = 1;
    m.innerHTML = `<a href="#/">Tất cả món</a><div class="ct"><div>${anh(p)}</div><div><h1>${esc(p.name)}</h1><p class="gia">${tien(p.price)}</p>
      ${p.toi_da ? `<div class="hang"><span class="sl"><button data-n="-1" aria-label="Bớt một" disabled>−</button><b id="n" aria-live="polite">1</b><button data-n="1" aria-label="Thêm một" ${p.toi_da > 1 ? "" : "disabled"}>+</button></span><button class="nut" id="mua">Thêm vào giỏ</button></div>${p.toi_da <= 5 ? `<p class="nhat">Còn ${p.toi_da} món.</p>` : ""}` : `<p><b>Hết hàng.</b></p>`}
      <p class="nhat">${phiGiao()}</p>${p.descr ? `<div class="mt">${esc(p.descr)}</div>` : ""}</div></div>`;
    m.querySelectorAll("[data-n]").forEach((b) => (b.onclick = () => { n = Math.max(1, Math.min(p.toi_da, n + Number(b.dataset.n))); $("#n").textContent = n; $('[data-n="-1"]').disabled = n < 2; $('[data-n="1"]').disabled = n >= p.toi_da; }));
    if ($("#mua")) $("#mua").onclick = () => them(p.id, n);
  }
  const giuNhap = () => { const f = $("#f"); if (f) nhap = Object.fromEntries(new FormData(f)); };
  function trangGio(loi = "") {
    const ds = dsGio(), t = tong();
    if (!ds.length) { m.innerHTML = `<h1>Giỏ hàng đang trống</h1>${loi ? `<p class="loi">${esc(loi)}</p>` : ""}<p><a class="nut" href="#/">Xem các món đang bán</a></p>`; return; }
    const v = (k) => esc(nhap[k] || ""), pay = nhap.pay || (S.cod ? "cod" : "ck");
    m.innerHTML = `<h1>Giỏ hàng</h1><div class="tt"><section>${ds.map(({ p, q }) => `<div class="dong">${anh(p)}<div><a href="#/mon/${esc(p.slug)}">${esc(p.name)}</a><div class="p"><span class="sl"><button data-g="${p.id}" data-d="-1" aria-label="Bớt một ${esc(p.name)}" ${q < 2 ? "disabled" : ""}>−</button><b>${q}</b><button data-g="${p.id}" data-d="1" aria-label="Thêm một ${esc(p.name)}" ${q >= p.toi_da ? "disabled" : ""}>+</button></span><button class="bo" data-bo="${p.id}">Bỏ món</button></div></div><span class="gia">${tien(p.price * q)}</span></div>`).join("")}
      <table class="cong"><tr><td>Tiền hàng</td><td>${tien(t.hang)}</td></tr><tr><td>Phí giao</td><td>${t.phi ? tien(t.phi) : "Miễn phí"}</td></tr><tr><td>Tổng cộng</td><td id="tong">${tien(t.het)}</td></tr></table></section>
      <form id="f"><h2 style="margin-top:0">Giao tới đâu?</h2>
      <label class="o">Tên người nhận<input name="name" required maxlength="80" autocomplete="name" value="${v("name")}"></label>
      <label class="o">Số điện thoại<input name="phone" required type="tel" inputmode="tel" maxlength="20" autocomplete="tel" value="${v("phone")}"></label>
      <label class="o">Địa chỉ nhận hàng (số nhà, đường, xã/phường, tỉnh)<textarea name="address" required rows="2" maxlength="300" autocomplete="street-address">${v("address")}</textarea></label>
      <label class="o">Ghi chú cho shop (không bắt buộc)<input name="note" maxlength="300" value="${v("note")}"></label>
      <fieldset><legend>Cách trả tiền</legend>${S.cod ? `<label class="chon"><input type="radio" name="pay" value="cod" ${pay === "cod" ? "checked" : ""}>Trả tiền khi nhận hàng</label>` : ""}${S.ck ? `<label class="chon"><input type="radio" name="pay" value="ck" ${pay === "ck" ? "checked" : ""}>Chuyển khoản bằng mã QR</label>` : ""}</fieldset>
      <input class="bay" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
      <p class="loi" id="loi" role="alert" ${loi ? "" : "hidden"}>${esc(loi)}</p>
      <button class="nut to" id="dat">Đặt hàng · ${tien(t.het)}</button><p class="nhat" style="font-size:14px">Shop dùng thông tin này để giao hàng và liên hệ về đơn.</p></form></div>`;
    m.querySelectorAll("[data-g]").forEach((b) => (b.onclick = () => { giuNhap(); gio[b.dataset.g] += Number(b.dataset.d); luuGio(); trangGio(); }));
    m.querySelectorAll("[data-bo]").forEach((b) => (b.onclick = () => { giuNhap(); delete gio[b.dataset.bo]; luuGio(); trangGio(); }));
    $("#f").onsubmit = async (e) => {
      e.preventDefault(); giuNhap();
      const bt = $("#dat"), l = $("#loi"); bt.disabled = true; bt.textContent = "Đang gửi đơn…"; l.hidden = true;
      const r = await goi("td_shop_dat", { p: { ...nhap, items: dsGio().map((x) => ({ id: String(x.p.id), qty: x.q })), tong: tong().het } });
      if (!r.loi && r.token) { xong = { ...r, cod: nhap.pay === "cod", sdt: nhap.phone }; gio = {}; nhap = {}; luuGio(); location.hash = "#/xong"; return; }
      // Giá, tồn kho có thể vừa đổi: lấy lại rồi vẽ lại giỏ, giữ nguyên thông tin khách đã gõ
      const lienHe = S.zalo ? ` Bạn nhắn Zalo ${S.zalo} giúp shop kiểm tra trước khi đặt lại nhé.` : " Bạn đợi một phút rồi thử lại nhé.";
      const chu = r.loi === "mang" ? "Mạng chập chờn, chưa rõ đơn đã tới shop chưa." + lienHe : !r.loi || r.loi === "may-chu" ? "Chưa gửi được đơn." + lienHe : r.loi;
      const m2 = await goi("td_shop_xem"); if (!m2.loi) { S = m2; luuGio(); }
      if (location.hash !== "#/gio") return;
      if (!S.mo) return dongCua();
      trangGio(chu); $("#loi")?.scrollIntoView({ block: "center" });
    };
  }
  function trangXong() {
    if (!xong) { location.hash = "#/"; return; }
    const link = `${WEB}/go/hoa-don/?t=${encodeURIComponent(xong.token)}`;
    m.innerHTML = `<h1>Shop đã nhận đơn ${esc(xong.code)}</h1><p>${xong.cod ? `Bạn trả <b>${tien(xong.amount)}</b> khi nhận hàng.` : `Bạn chuyển khoản <b>${tien(xong.amount)}</b> để shop gửi hàng.`} Shop sẽ liên hệ qua số ${esc(xong.sdt)} nếu cần hỏi thêm.</p>
      <div class="hang"><a class="nut" href="${esc(link)}">${xong.cod ? "Xem đơn hàng" : "Mở mã QR để chuyển khoản"}</a><a class="nut vien" href="#/">Về cửa hàng</a></div><p class="nhat">Lưu lại link đơn hàng để xem hàng đi tới đâu.</p>`;
  }
  function ve() {
    if (!S) return; document.title = S.ten; giuNhap();
    const [, a, b] = location.hash.split("/");
    if (!S.mo && a !== "xong") return dongCua();
    let slug = b || ""; try { slug = decodeURIComponent(slug); } catch { /* link hỏng */ }
    a === "mon" ? trangMon(slug) : a === "gio" ? trangGio() : a === "xong" ? trangXong() : trangChu();
    scrollTo(0, 0);
  }
  m.addEventListener("click", (e) => { const id = e.target.dataset?.them; if (id) them(id, 1); });
  addEventListener("hashchange", ve);
  (async () => {
    S = await goi("td_shop_xem");
    if (S.loi) { S = null; m.innerHTML = `<h1>Chưa mở được cửa hàng</h1><p>Mạng đang chậm hoặc máy chủ bận. <a href="">Tải lại trang</a></p>`; return; }
    S.ten = S.ten || "Cửa hàng"; $("#ten").textContent = S.ten; luuGio();
    $("#lh").innerHTML = [S.zalo && `Zalo <a href="https://zalo.me/${esc(S.zalo)}">${esc(S.zalo)}</a>`, S.shopee && `<a href="${esc(S.shopee)}">Gian hàng Shopee</a>`].filter(Boolean).join(" · "); ve();
  })();
})();
