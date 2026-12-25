/* Sản phẩm → Sửa trang cửa hàng: kéo thứ tự món, ảnh bìa, chữ, hàng "Theo dõi" ở chân trang shop.luuvantuan.com. Ghi qua hàm td_shop_sua, khách thấy ngay. */
window.CuaHangUI = (h) => {
  "use strict";
  const { $, $$, esc, sb, W, shell, must, toast, money, taiAnh, MODE } = h, BT = window.BIEU_TUONG;
  const CHU = [["dong_tieu_de", "Tiêu đề khi cửa hàng còn đóng", "Cửa hàng đang chuẩn bị"], ["dong_chu", "Lời dưới tiêu đề đó", "Shop chưa nhận đơn trên trang này. Bạn quay lại sau nhé."], ["nut_them", "Chữ trên nút mua", "Thêm vào giỏ"], ["nut_het", "Chữ khi hết hàng", "Hết hàng"], ["trong", "Lời khi chưa bày món nào", "Hàng đang được cập nhật, bạn quay lại sau nhé."]];
  const link = (icon, v) => { // gõ số Zalo, số điện thoại, email cũng thành link
    const t = String(v || "").trim(), so = t.replace(/[\s.-]/g, "");
    if (/^\+?\d{9,12}$/.test(so)) return icon === "zalo" ? `https://zalo.me/${so.replace(/^\+?84/, "0")}` : `tel:${so}`;
    if (/^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/.test(t)) return `mailto:${t}`;
    if (/^(mailto:|tel:)\S+$/i.test(t)) return t;
    const u = /^https?:\/\//i.test(t) ? t : `https://${t}`; try { return /\./.test(new URL(u).hostname) && !/[\s"<>]/.test(t) ? u : ""; } catch { return ""; }
  };
  // Các trang của anh, giống hàng "Theo dõi" gốc ở trang học
  const MAU = [["home", "Trang chủ", "https://luuvantuan.com"], ["facebook", "Facebook", "https://www.facebook.com/luuvantuandotcom"], ["youtube", "YouTube", "https://www.youtube.com/@luuvantuandotcom"], ["tiktok", "TikTok", "https://www.tiktok.com/@luuvantuandotcom"], ["instagram", "Instagram", "https://www.instagram.com/luuvantuandotcom"], ["threads", "Threads", "https://www.threads.com/@luuvantuandotcom"], ["x", "X", "https://x.com/luuvantuan_com"], ["linkedin", "LinkedIn", "https://www.linkedin.com/in/luuvantuan"], ["zalo", "Zalo", "https://zalo.me/0982310892"]].map(([icon, ten, url]) => ({ icon, ten, url }));
  return { trang: async () => {
    const main = shell("san-pham", `<p>Đang tải…</p>`);
    const [w, ds0] = await Promise.all([must(sb.from("td_workspaces").select("shop").eq("id", W()).maybeSingle()), must(sb.from("td_products").select("id, name, price, image, stock, sell").eq("workspace_id", W()).is("deleted_at", null).order("id", { ascending: false }))]);
    const s = w?.shop || {}, tt = s.thu_tu || [], vt = (p) => { const i = tt.map(String).indexOf(String(p.id)); return i < 0 ? -1 : i; };
    let mon = ds0.filter((p) => p.sell).sort((a, b) => vt(a) - vt(b)), theo = (s.theo_doi || []).map((x) => ({ ...x })), rac = [...(s.theo_doi_rac || [])], bia = s.bia || "";
    const luu = async (p, loi = "Đã lưu, khách thấy ngay") => { const { error } = await sb.rpc("td_shop_sua", { p_ws: W(), p }); if (error) { toast(error.message.replace(/^.*THIEU:/, ""), true); return false; } toast(loi); return true; };
    main.innerHTML = `<div class="row between"><h1>Sửa trang cửa hàng</h1><a class="btn" href="#/san-pham">Về Sản phẩm</a></div>
      <div class="panel"><h2>Thứ tự món</h2><p class="muted">Nắm ⠿ kéo để đổi chỗ. Món hết hàng tự xuống cuối.</p><div id="ch-mon"></div></div>
      <div class="panel"><h2>Ảnh bìa</h2><p class="muted">Để trống là dùng logo.</p><div id="ch-bia"></div>${MODE === "app" ? "" : `<label class="btn sm">Chọn ảnh từ máy<input type="file" id="ch-tep" accept="image/jpeg,image/png,image/webp" hidden></label>`}</div>
      <form class="panel" id="ch-chu"><h2>Chữ trên trang</h2>${CHU.map(([k, t, g]) => `<label class="f">${t}<input name="${k}" maxlength="400" value="${esc(s.chu?.[k] || "")}" placeholder="${esc(g)}"></label>`).join("")}<p class="muted">Tên cửa hàng, lời giới thiệu, phí giao, Zalo sửa ở Sản phẩm → Cài đặt cửa hàng.</p><button class="btn primary">Lưu chữ</button></form>
      <div class="panel"><h2>Hàng Theo dõi ở chân trang</h2><div id="ch-theo"></div><button type="button" class="btn sm" id="ch-them">+ Thêm nút</button> <button type="button" class="btn sm" id="ch-chep">Lấy mẫu từ trang học</button><div id="ch-rac"></div><button type="button" class="btn primary" id="ch-luu">Lưu hàng Theo dõi</button></div>`;
    const veMon = () => { $("#ch-mon", main).innerHTML = mon.length ? mon.map((p) => `<div class="ch-d" data-id="${p.id}"><button type="button" class="keo-tay" aria-label="Kéo để đổi thứ tự">⠿</button><b>${esc(p.name)}</b><span class="muted">${money(p.price)}${p.stock !== null && p.stock <= 0 ? " · hết hàng" : ""}</span></div>`).join("") : `<p class="muted">Chưa có món nào đang bày. Vào Sản phẩm, sửa món rồi tick "Bày ở cửa hàng".</p>`; };
    const veBia = () => { $("#ch-bia", main).innerHTML = bia ? `<img src="${esc(bia.startsWith("/") ? "https://luuvantuan.com" + bia : bia)}" alt="Ảnh bìa" class="ch-bia"><button type="button" class="btn sm danger" id="ch-gobia">Gỡ ảnh</button>` : ""; };
    const veTheo = () => {
      $("#ch-theo", main).innerHTML = theo.map((x, i) => `<div class="ch-d ${x.an ? "mo" : ""}" data-i="${i}"><button type="button" class="keo-tay" aria-label="Kéo để đổi thứ tự">⠿</button>${BT.hinh(x, 28)}
        <label class="f">Biểu tượng<select data-k="icon">${Object.entries(BT.ds).map(([k, [t]]) => `<option value="${k}" ${x.icon === k ? "selected" : ""}>${t}</option>`).join("")}</select></label><label class="f grow">Link, số Zalo, số điện thoại hoặc email<input data-k="url" maxlength="300" value="${esc(x.url || "")}"></label>
        <label class="f">Tên<input data-k="ten" maxlength="60" value="${esc(x.ten || "")}"></label><label class="chk"><input type="checkbox" data-hien ${x.an ? "" : "checked"}> Hiện</label><button type="button" class="btn sm danger" data-xoa>Xoá</button></div>`).join("") || `<p class="muted">Chưa có nút nào, chân trang chỉ hiện Zalo của shop.</p>`;
      $("#ch-rac", main).innerHTML = rac.length ? `<details><summary>Nút đã xoá (${rac.length})</summary>${rac.map((x, i) => `<div class="ch-d">${BT.hinh(x, 22)}<span>${esc(x.ten || x.url)}</span><button type="button" class="btn sm" data-kp="${i}">Khôi phục</button></div>`).join("")}</details>` : "";
    };
    veMon(); veBia(); veTheo();
    window.keoXep($("#ch-mon", main), { item: ".ch-d", tay: ".keo-tay", xong: async (a, b) => { window.doiCho(mon, a, b); veMon(); await luu({ thu_tu: mon.map((p) => Number(p.id)) }, "Đã đổi thứ tự"); } });
    window.keoXep($("#ch-theo", main), { item: ".ch-d", tay: ".keo-tay", xong: (a, b) => { window.doiCho(theo, a, b); veTheo(); } });
    main.addEventListener("click", async (e) => {
      const c = (q) => e.target.closest(q), i = c(".ch-d")?.dataset.i;
      if (c("#ch-gobia") && await luu({ bia: "" }, "Đã gỡ ảnh bìa")) { bia = ""; veBia(); }
      if (c("[data-xoa]")) { const [x] = theo.splice(+i, 1); if (x.url) rac.unshift(x); veTheo(); }
      if (c("[data-kp]")) { theo.push(...rac.splice(+c("[data-kp]").dataset.kp, 1)); veTheo(); }
      if (c("#ch-them")) { theo.push({ icon: "facebook", ten: "", url: "" }); veTheo(); $$("[data-k=url]", main).at(-1).focus(); }
      if (c("#ch-chep")) { const co = theo.map((x) => x.url); theo.push(...MAU.filter((x) => !co.includes(x.url)).map((x) => ({ ...x }))); veTheo(); }
      if (c("#ch-luu")) {
        const ra = []; for (const x of theo) { if (!x.url?.trim() && !x.ten?.trim()) continue; const u = link(x.icon, x.url); if (!u) return toast(`Nút "${x.ten || BT.ds[x.icon][0]}" chưa có link đúng`, true); ra.push({ ...x, url: u, ten: x.ten?.trim() || BT.ds[x.icon][0] }); }
        if (await luu({ theo_doi: ra, theo_doi_rac: rac.slice(0, 60) })) { theo = ra; veTheo(); }
      }
    });
    main.addEventListener("input", (e) => { const k = e.target.dataset.k, d = e.target.closest(".ch-d"); if (!d?.dataset.i || !k) return; theo[+d.dataset.i][k] = e.target.value; if (k === "icon") { delete theo[+d.dataset.i].anh; veTheo(); } });
    main.addEventListener("change", async (e) => {
      if (e.target.matches("[data-hien]")) { const x = theo[+e.target.closest(".ch-d").dataset.i]; if (e.target.checked) delete x.an; else x.an = true; veTheo(); }
      if (e.target.id === "ch-tep" && e.target.files[0]) { try { const u = await taiAnh(e.target.files[0], "bia-cua-hang"); if (await luu({ bia: u }, "Đã đổi ảnh bìa, ảnh hiện sau 1 đến 2 phút")) { bia = u; veBia(); } } catch (er) { toast(er.message, true); } e.target.value = ""; }
    });
    $("#ch-chu", main).addEventListener("submit", (e) => { e.preventDefault(); luu({ chu: Object.fromEntries(CHU.map(([k]) => [k, $(`[name=${k}]`, main).value])) }); });
  } };
};
