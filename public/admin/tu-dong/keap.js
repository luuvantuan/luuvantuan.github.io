/*
 * Những phần kiểu Keap thêm ngày 1/1/2027: trường riêng, danh sách lưu, bộ thao tác, form điền hộ, mẫu thư, khách trong chiến dịch, báo cáo khách mua lại, xếp trang Hôm nay.
 * Dùng ham (hàm chung của app.js) truyền vào. Không thêm bảng: cài đặt nằm ở td_templates (kind "huong-dan", active = false, content._loai), chỉ quản trị đủ 2 lớp đọc được.
 * Giá trị trường riêng của từng khách nằm ở td_contacts.meta.rieng, khoá chữ thường không dấu; chiến dịch trên máy chủ đọc cùng chỗ đó (migration 54).
 */
window.KeapUI = (h) => {
  "use strict";
  const { $, $$, esc, sb, W, shell, route, must, toast, modal, tagList, money, fmtDate, cname, pill, state, slugify, MODE } = h;
  const bayGio = () => new Date().toISOString(), NGAY = 864e5;
  const co = () => MODE !== "app" && state.ws?.plan === "chu-nen-tang";
  const ma = () => Math.random().toString(36).slice(2, 8);
  const sdt9 = (p) => { const s = String(p || "").replace(/\D/g, ""); return s.length >= 9 ? s.slice(-9) : ""; };
  const opt = (ds, v) => ds.map(([k, t]) => `<option value="${esc(k)}" ${String(k) === String(v ?? "") ? "selected" : ""}>${esc(t)}</option>`).join("");
  const baoLoi = (e) => { console.error(e); toast(e?.message || String(e), true); };
  const tai = (ten, dong) => {
    const o = (v) => { const s = String(v ?? ""); return `"${(/^[=+\-@\t]/.test(s) && !/^[+-]?\d+$/.test(s) ? "'" + s : s).replace(/"/g, '""')}"`; };
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + dong.map((r) => r.map(o).join(",")).join("\n")], { type: "text/csv" }));
    a.download = `${slugify(ten) || "khach"}-${bayGio().slice(0, 10)}.csv`; a.click();
  };

  // ===== Kho cài đặt =====
  let _kho = null;
  const kho = {
    async tat() {
      if (!co()) return [];
      if (!_kho || _kho.ws !== W()) _kho = { ws: W(), p: must(sb.from("td_templates").select("id, name, content, position, deleted_at").eq("kind", "huong-dan").eq("active", false).order("position").order("id")) };
      try { return (await _kho.p).filter((r) => r.content?._loai && Number(r.content.ws) === Number(W())); } catch (e) { _kho = null; throw e; }
    },
    ds: async (loai) => (await kho.tat()).filter((r) => !r.deleted_at && r.content._loai === loai).map((r) => ({ ...r.content, id: r.id, name: r.name, position: r.position })).sort((a, b) => a.position - b.position),
    async mot(loai, id) { return (await kho.ds(loai)).find((x) => String(x.id) === String(id)); },
    async luu(loai, { id, name, position, ...c }) {
      const row = { name: String(name || "Chưa đặt tên").slice(0, 120), content: { ...c, _loai: loai, ws: W() } }; if (position != null) row.position = position;
      const r = id ? (await must(sb.from("td_templates").update(row).eq("id", id)), { id }) : await must(sb.from("td_templates").insert({ ...row, kind: "huong-dan", description: "", active: false, position: position ?? 1000 }).select("id").single());
      _kho = null; return r.id;
    },
    async xoa(id) { await must(sb.from("td_templates").update({ deleted_at: bayGio() }).eq("id", id)); _kho = null; },
    async lai(id) { await must(sb.from("td_templates").update({ deleted_at: null }).eq("id", id)); _kho = null; },
  };
  // Máy chủ đã có hai bảng đơn định kỳ, xem trang (migration 55) chưa. Chưa có thì các phần đó tự ẩn.
  let _b55 = null;
  const b55 = () => (!co() ? Promise.resolve(false) : (_b55 ||= Promise.resolve(sb.rpc("td_keap_ban")).then((r) => Number(r.data) >= 55).catch(() => false)));
  const TEN_LOAI = { truong: "Trường riêng", loc: "Danh sách lưu", bo: "Bộ thao tác", form: "Form điền hộ", thu: "Mẫu thư" };

  // ===== Trường riêng của khách =====
  const KIEU = [["chu", "Chữ"], ["so", "Số"], ["ngay", "Ngày"], ["chon", "Chọn một trong các ý"], ["co", "Có hoặc không"]];
  const CAM = ["ten", "sdt", "email", "hom-nay"];
  const truong = () => kho.ds("truong");
  const hien = (f, v) => (v == null || v === "" ? "" : f.kieu === "ngay" && /^\d{4}-\d\d-\d\d$/.test(v) ? v.split("-").reverse().join("/") : String(v));
  const oNhap = (f, v, ten = "r_" + f.key) => {
    const n = `name="${esc(ten)}"`;
    if (f.kieu === "chon" || f.kieu === "co") { const ds = f.kieu === "co" ? ["Có", "Không"] : f.chon || []; return `<select ${n}><option value=""></option>${opt([...new Set([...ds, ...(v ? [v] : [])])].map((x) => [x, x]), v)}</select>`; }
    return `<input ${n} ${f.kieu === "so" ? 'type="number" step="any"' : f.kieu === "ngay" ? 'type="date"' : 'maxlength="500"'} value="${esc(v ?? "")}">`;
  };
  const docO = (box, fs) => Object.fromEntries(fs.map((f) => [f.key, $(`[name="r_${f.key}"]`, box)?.value.trim() ?? ""]));
  // Đọc lại hồ sơ ngay trước khi ghi, để không đè thông tin Messenger, trang học vừa cập nhật
  async function luuRieng(cid, moi, them = {}) {
    const c = await must(sb.from("td_contacts").select("id, meta").eq("id", cid).single()), rieng = { ...(c.meta?.rieng || {}), ...moi };
    for (const k in rieng) if (rieng[k] === "" || rieng[k] == null) delete rieng[k];
    await must(sb.from("td_contacts").update({ ...them, meta: { ...(c.meta || {}), rieng } }).eq("id", cid));
  }
  // Điền {ten}, {sdt}, {email}, {khoá trường}; máy chủ có hàm td_dien làm y hệt
  const dien = (s, c) => {
    let r = String(s || "").replaceAll("{ten}", (c.name || "").trim() || "bạn").replaceAll("{sdt}", c.phone || "").replaceAll("{email}", c.email || "");
    for (const [k, v] of Object.entries(c.meta?.rieng || {})) r = r.replaceAll(`{${k}}`, hien({ kieu: /^\d{4}-\d\d-\d\d$/.test(v) ? "ngay" : "chu" }, v));
    return r.replace(/\{[a-z0-9_-]{1,40}\}/g, ""); // khách chưa điền ô đó thì để trống
  };
  async function suaTruong(f) {
    const cu = await truong();
    const m = modal(f ? "Sửa trường riêng" : "Thêm trường riêng", `<label class="f">Tên trường<input name="name" required maxlength="60" placeholder="vd. Sinh nhật, Size áo, Loại khách" value="${esc(f?.name || "")}"></label>
      <label class="f">Kiểu<select name="kieu">${opt(KIEU, f?.kieu || "chu")}</select></label>
      <label class="f" id="k-chon">Các ý để chọn, cách nhau dấu phẩy<input name="chon" value="${esc((f?.chon || []).join(", "))}" placeholder="vd. Khách lẻ, Đại lý"></label>
      ${f ? `<p class="muted small">Chèn vào thư, lời nhắn bằng chữ <b>{${esc(f.key)}}</b>. Đổi tên không làm mất dữ liệu đã điền.</p>` : ""}`, async () => {
      const v = (n) => $(`[name=${n}]`, m).value.trim(), name = v("name"); let key = f?.key;
      if (!key) { key = slugify(name).slice(0, 36); if (!key) { toast("Tên trường cần có chữ hoặc số", true); return false; } const dung = new Set([...CAM, ...(await kho.tat()).filter((r) => r.content._loai === "truong").map((r) => r.content.key)]); for (let i = 2, g = key; dung.has(key); i++) key = `${g}-${i}`; }
      await kho.luu("truong", { id: f?.id, name, key, kieu: v("kieu"), chon: tagList(v("chon")), position: f?.position ?? cu.length + 1 });
      toast("Đã lưu"); route();
    });
    const an = () => { $("#k-chon", m).hidden = $("[name=kieu]", m).value !== "chon"; }; an(); $("[name=kieu]", m).addEventListener("change", an);
  }

  // ===== Nạp khách kèm lịch sử mua =====
  const DON_THU = /\[ĐƠN THỬ\]/;
  const daMua = (o) => o.status !== "huy" && o.ship_status !== "hoan" && (o.status === "da-thanh-toan" || o.ship_status === "da-giao");
  const monCua = (o) => (Array.isArray(o.items) && o.items.length ? o.items.map((i) => i.n) : [o.product]).filter(Boolean);
  async function lay(bang, cot, them = (q) => q) {
    const ra = [];
    for (let i = 0; i < 30; i++) { const d = await must(them(sb.from(bang).select(cot).eq("workspace_id", W())).order("id").range(i * 1000, i * 1000 + 999)); ra.push(...d); if (d.length < 1000) break; }
    return ra;
  }
  async function nap() {
    const [ks, ds, xs] = await Promise.all([lay("td_contacts", "id, name, email, phone, status, tags, source, created_at, score, meta", (q) => q.is("deleted_at", null)), lay("td_orders", "id, contact_id, product, items, amount, status, ship_status, note, created_at, paid_at, delivered_at", (q) => q.is("deleted_at", null)), napXem()]);
    const m = new Map(ks.map((c) => [c.id, Object.assign(c, { don: 0, tien: 0, cuoi: null, dau: null, mon: new Set(), xem: [], xemCuoi: null })])), don = ds.filter((o) => !DON_THU.test(o.note || "") && daMua(o));
    for (const o of don) { const c = m.get(o.contact_id); if (!c) continue; const t = o.delivered_at || o.paid_at || o.created_at; c.don++; c.tien += Number(o.amount) || 0; if (!c.cuoi || t > c.cuoi) c.cuoi = t; if (!c.dau || t < c.dau) c.dau = t; monCua(o).forEach((x) => c.mon.add(x.toLowerCase())); }
    for (const x of xs) { const c = m.get(x.contact_id); if (!c) continue; c.xem.push(x); if (!c.xemCuoi || x.cuoi > c.xemCuoi) c.xemCuoi = x.cuoi; }
    return { ks, don, xs };
  }
  const napXem = async (them = (q) => q) => ((await b55()) ? lay("td_xem", "id, contact_id, trang, ten, luot, dau, cuoi", (q) => them(q.is("deleted_at", null))) : []);
  const tenTrang = (x) => x.ten || x.trang, linkTrang = (x) => (x.trang.startsWith("shop") ? "https://shop.luuvantuan.com" + x.trang.slice(4) : h.SITE + x.trang);

  // ===== Danh sách lưu: lọc theo nhiều điều kiện =====
  const LIEN = [["sdt", "Số điện thoại"], ["email", "Email"], ["messenger", "Messenger"], ["zalo", "Zalo OA"]];
  const coLien = (c, v) => !!{ sdt: c.phone, email: c.email, messenger: c.meta?.psid, zalo: c.meta?.zalo_id }[v];
  const ngayQua = (t) => (Date.now() - new Date(t)) / NGAY;
  const CK = [["co", "có"], ["khong", "không có"]], SO = [["tu", "từ"], ["duoi", "dưới"]], TG = [["trong", "trong vòng (ngày)"], ["qua", "đã quá (ngày)"]];
  // Mỗi điều kiện: tên, các phép, kiểu ô giá trị, hàm so
  const dieuKien = (fs, ngu) => ({
    nhan: ["Nhãn", CK, "nhan", (c, p, v) => (c.tags || []).includes(v) === (p === "co")],
    don: ["Số đơn đã mua", SO, "so", (c, p, v) => (p === "tu" ? c.don >= v : c.don < v)],
    tien: ["Tổng tiền đã mua", SO, "so", (c, p, v) => (p === "tu" ? c.tien >= v : c.tien < v)],
    mua: ["Lần mua cuối", TG, "so", (c, p, v) => !!c.cuoi && (p === "trong" ? ngayQua(c.cuoi) <= v : ngayQua(c.cuoi) > v)],
    mon: ["Đã mua món", CK, "mon", (c, p, v) => c.mon.has(String(v).toLowerCase()) === (p === "co")],
    vao: ["Ngày vào danh bạ", TG, "so", (c, p, v) => (p === "trong" ? ngayQua(c.created_at) <= v : ngayQua(c.created_at) > v)],
    xem: ["Đã xem trang có chữ", CK, "chu", (c, p, v) => c.xem.some((x) => h.plain(`${x.ten || ""} ${x.trang}`).includes(h.plain(v))) === (p === "co")],
    xemgan: ["Lần xem web cuối", TG, "so", (c, p, v) => !!c.xemCuoi && (p === "trong" ? ngayQua(c.xemCuoi) <= v : ngayQua(c.xemCuoi) > v)],
    ll: ["Cách liên lạc", CK, "ll", (c, p, v) => coLien(c, v) === (p === "co")],
    status: ["Nhận email", [["la", "là"]], "st", (c, p, v) => c.status === v],
    nguon: ["Nguồn", [["la", "là"]], "nguon", (c, p, v) => (c.source || "") === v],
    diem: ["Điểm", SO, "so", (c, p, v) => (p === "tu" ? (c.score || 0) >= v : (c.score || 0) < v)],
    ...Object.fromEntries(fs.map((f) => [`r:${f.key}`, [f.name,
      f.kieu === "so" ? [["tu", "từ"], ["duoi", "dưới"], ["trong", "để trống"]] : f.kieu === "ngay" ? [["thang", "trong tháng này, mọi năm"], ["sap", "sắp tới trong (ngày), mọi năm"], ["co", "đã điền"], ["trong", "để trống"]] : [["la", "là"], ["chua", "có chứa"], ["co", "đã điền"], ["trong", "để trống"]],
      f.kieu === "chon" || f.kieu === "co" ? "f" : "chu", (c, p, v) => {
        const x = String(c.meta?.rieng?.[f.key] ?? "").trim(), a = x.toLowerCase(), b = String(v ?? "").trim().toLowerCase();
        if (p === "co") return !!x; if (p === "trong") return !x; if (!x) return false;
        if (p === "tu") return Number(x) >= Number(v); if (p === "duoi") return Number(x) < Number(v);
        if (p === "thang") return Number(x.slice(5, 7)) === new Date().getMonth() + 1;
        if (p === "sap") { const n = new Date(), nay = new Date(n.getFullYear(), n.getMonth(), n.getDate()); let g = new Date(n.getFullYear(), Number(x.slice(5, 7)) - 1, Number(x.slice(8, 10))); if (g < nay) g = new Date(n.getFullYear() + 1, g.getMonth(), g.getDate()); return (g - nay) / NGAY <= Number(v); }
        return p === "chua" ? !!b && a.includes(b) : a === b;
      }, f]])),
  });
  const khongGt = (p) => ["co!", "trong!", "thang!"].includes(p + "!");
  const loc = (ks, l, DK) => { const dk = (l.dk || []).filter((d) => DK[d.k]); if (!dk.length) return l.dk?.length ? [] : ks; const so = (c, d) => { const x = DK[d.k]; return x[3](c, d.p, x[2] === "so" ? Number(d.v) || 0 : d.v); }; return ks.filter((c) => (l.hoac ? dk.some((d) => so(c, d)) : dk.every((d) => so(c, d)))); };
  const SAN = [
    ["Mua rồi, hơn 60 ngày chưa quay lại", [{ k: "mua", p: "qua", v: "60" }]], ["Khách mua từ 2 lần", [{ k: "don", p: "tu", v: "2" }]],
    ["Có số điện thoại mà chưa mua", [{ k: "ll", p: "co", v: "sdt" }, { k: "don", p: "duoi", v: "1" }]], ["Khách mới trong 7 ngày", [{ k: "vao", p: "trong", v: "7" }]],
    ["Xem web trong 7 ngày mà chưa mua", [{ k: "xemgan", p: "trong", v: "7" }, { k: "don", p: "duoi", v: "1" }]],
    ["Khách mua nhiều tiền, từ 1.000.000đ", [{ k: "tien", p: "tu", v: "1000000" }]],
  ];
  async function danhSach(id) {
    if (!co()) return h.contacts();
    if (!id) return dsDanhSach();
    const main = shell("danh-sach", "Đang tải…"), [fs, l0, { ks }, bos] = await Promise.all([truong(), id === "moi" ? null : kho.mot("loc", id), nap(), kho.ds("bo")]);
    if (!main.isConnected) return;
    if (id !== "moi" && !l0) { main.innerHTML = `<div class="empty">Không thấy danh sách này. Có thể đã vào Thùng rác.</div>`; return; }
    const l = structuredClone(l0 || { name: "", dk: [{ k: "nhan", p: "co", v: "" }], hoac: false }), DK = dieuKien(fs);
    const nhan = [...new Set(ks.flatMap((c) => c.tags || []))].sort((a, b) => a.localeCompare(b, "vi")), mon = [...new Set(ks.flatMap((c) => [...c.mon]))].sort(), nguon = [...new Set(ks.map((c) => c.source || ""))].filter(Boolean).sort();
    main.innerHTML = `<a href="#/danh-sach" class="muted">← Danh sách lưu</a><div class="head"><input id="l-ten" class="cname" placeholder="Tên danh sách" maxlength="80" value="${esc(l.name)}"><div class="row"><label><input type="checkbox" id="l-ghim" ${l.ghim ? "checked" : ""}> Hiện ở trang Hôm nay</label><button class="btn primary" id="l-luu">Lưu danh sách</button>${l.id ? '<button class="btn danger sm" id="l-xoa">Bỏ vào thùng rác</button>' : ""}</div></div>
      <div class="panel"><div id="l-dk"></div><div class="row"><button type="button" class="btn sm" id="l-them">+ Thêm điều kiện</button><select id="l-hoac" aria-label="Cách ghép điều kiện"><option value="">Khách đạt tất cả điều kiện</option><option value="1" ${l.hoac ? "selected" : ""}>Khách đạt một trong các điều kiện</option></select></div></div><div id="l-kq"></div>`;
    const oGt = (d) => {
      const x = DK[d.k]; if (!x || khongGt(d.p) && d.k.startsWith("r:")) return ""; const a = 'data-dk="v" aria-label="Giá trị"';
      const ds = { nhan: nhan.map((t) => [t, t]), mon: mon.map((t) => [t, t]), nguon: nguon.map((t) => [t, t]), ll: LIEN, st: Object.entries(h.STATUS).map(([k, v]) => [k, v[0]]), f: (x[4]?.kieu === "co" ? ["Có", "Không"] : x[4]?.chon || []).map((t) => [t, t]) }[x[2]];
      if (ds) return `<select ${a}><option value="">Chọn…</option>${opt(d.v && !ds.some(([k]) => k === d.v) ? [...ds, [d.v, d.v]] : ds, d.v)}</select>`;
      return `<input ${a} ${x[2] === "so" || ["tu", "duoi", "sap"].includes(d.p) ? 'type="number" min="0"' : ""} value="${esc(d.v ?? "")}">`;
    };
    const veDk = () => { $("#l-dk").innerHTML = l.dk.map((d, i) => `<div class="row dk" data-i="${i}"><select data-dk="k" aria-label="Điều kiện">${opt(Object.entries(DK).map(([k, v]) => [k, v[0]]), d.k)}</select><select data-dk="p" aria-label="Phép so">${opt(DK[d.k]?.[1] || [], d.p)}</select>${oGt(d)}<button type="button" class="btn sm" data-bo aria-label="Bỏ điều kiện">✕</button></div>`).join("") || '<p class="muted">Chưa có điều kiện: lấy tất cả khách.</p>'; };
    let kq = [], gom = "";
    const du = (d) => d.v !== "" && d.v != null || d.k.startsWith("r:") && khongGt(d.p);
    const ve = () => {
      kq = loc(ks, { ...l, dk: l.dk.filter(du) }, DK); const tong = kq.reduce((a, c) => a + c.tien, 0), cot = fs.slice(0, 2), GOM = [["", "Không gom"], ["source", "Nguồn"], ...fs.filter((f) => f.kieu !== "ngay").map((f) => ["r:" + f.key, f.name])];
      const nhom = gom && [...kq.reduce((m, c) => { const k = (gom === "source" ? c.source : c.meta?.rieng?.[gom.slice(2)]) || "(chưa điền)", x = m.get(k) || { n: 0, don: 0, tien: 0 }; x.n++; x.don += c.don; x.tien += c.tien; return m.set(k, x); }, new Map())].sort((a, b) => b[1].tien - a[1].tien || b[1].n - a[1].n);
      $("#l-kq").innerHTML = `<div class="row"><b id="l-dem">${kq.length} khách</b><span class="muted">đã mua ${money(tong)}</span><span class="grow"></span><label>Gom theo <select id="l-gom">${opt(GOM, gom)}</select></label></div>
        ${nhom ? `<table class="tbl"><thead><tr><th>${esc(GOM.find((g) => g[0] === gom)[1])}</th><th>Khách</th><th>Đơn</th><th>Tiền</th></tr></thead><tbody>${nhom.map(([k, x]) => `<tr><td>${esc(k)}</td><td>${x.n}</td><td>${x.don}</td><td>${money(x.tien)}</td></tr>`).join("")}</tbody></table>` : ""}
        ${kq.length ? `<div class="bulk" style="display:flex"><b id="l-chon">Làm với cả ${kq.length} khách</b><button class="btn sm primary" data-v="mail">Gửi email</button><button class="btn sm" data-v="cd">Cho vào chiến dịch</button><button class="btn sm" data-v="nhan">Gắn nhãn</button>${bos.length ? '<button class="btn sm" data-v="bo">Chạy bộ thao tác</button>' : ""}<button class="btn sm" data-v="csv">Tải CSV</button></div>
        <table class="tbl book"><thead><tr><th class="ck"></th><th>Tên</th><th>Liên lạc</th><th>Đơn</th><th>Tiền đã mua</th><th>Mua lần cuối</th>${cot.map((f) => `<th>${esc(f.name)}</th>`).join("")}<th>Nhãn</th></tr></thead><tbody>${kq.slice(0, 300).map((c) => `<tr><td class="ck"><input type="checkbox" data-ck="${c.id}" aria-label="Chọn ${esc(cname(c))}"></td><td><a href="#/khach/${c.id}"><b>${esc(cname(c))}</b></a></td><td>${esc([c.phone, c.email].filter(Boolean).join(" · "))}</td><td>${c.don}</td><td>${c.tien ? money(c.tien) : ""}</td><td>${c.cuoi ? new Date(c.cuoi).toLocaleDateString("vi-VN") : ""}</td>${cot.map((f) => `<td>${esc(hien(f, c.meta?.rieng?.[f.key]))}</td>`).join("")}<td>${(c.tags || []).map((t) => `<span class="tag">${esc(t)}</span>`).join(" ")}</td></tr>`).join("")}</tbody></table>${kq.length > 300 ? `<p class="muted">Đang hiện 300 người đầu. Các nút ở trên vẫn làm với cả ${kq.length} người.</p>` : ""}` : '<div class="empty">Không có khách nào khớp.</div>'}`;
    };
    veDk(); ve();
    const chon = () => { const s = new Set($$("[data-ck]:checked", main).map((x) => Number(x.dataset.ck))); return s.size ? kq.filter((c) => s.has(c.id)) : kq; };
    const doi = (e) => {
      const o = e.target, k = o.dataset.dk;
      if (k) { const d = l.dk[o.closest("[data-i]").dataset.i]; if (d[k] === o.value) return; d[k] = o.value; if (k === "k") { d.p = DK[d.k][1][0][0]; d.v = ""; } if (k !== "v") veDk(); ve(); }
      else if (o.id === "l-hoac") { l.hoac = !!o.value; ve(); } else if (o.id === "l-gom") { gom = o.value; ve(); }
      else if (o.dataset.ck) { const n = $$("[data-ck]:checked", main).length; $("#l-chon").textContent = n ? `Làm với ${n} khách đã chọn` : `Làm với cả ${kq.length} khách`; }
    };
    main.addEventListener("change", doi);
    main.addEventListener("click", async (e) => {
      const b = e.target.closest("button"); if (!b) return;
      try {
        if ("bo" in b.dataset) { l.dk.splice(b.closest("[data-i]").dataset.i, 1); veDk(); ve(); }
        else if (b.id === "l-them") { l.dk.push({ k: "nhan", p: "co", v: "" }); veDk(); }
        else if (b.id === "l-luu") {
          l.name = $("#l-ten").value.trim(); l.ghim = $("#l-ghim").checked; l.dk = l.dk.filter(du); if (!l.name) { $("#l-ten").focus(); return toast("Đặt tên cho danh sách đã", true); }
          const moi = await kho.luu("loc", l); toast("Đã lưu danh sách"); if (l.id) { veDk(); ve(); } else location.hash = `#/danh-sach/${moi}`;
        } else if (b.id === "l-xoa") { if (confirm("Bỏ danh sách này vào thùng rác? Khách vẫn còn nguyên.")) { await kho.xoa(l.id); location.hash = "#/danh-sach"; } }
        else if (b.dataset.v) lam(b.dataset.v, chon(), l.name, fs);
      } catch (err) { baoLoi(err); }
    });
  }
  // Việc làm với một nhóm khách, dùng chung cho Danh sách lưu và Danh bạ
  function lam(v, ds, ten, fs) {
    if (!ds.length) return;
    if (v === "mail") return h.guiNhom(ds).catch(baoLoi);
    if (v === "cd") return h.toCampaign(ds).catch(baoLoi);
    if (v === "bo") return chonBo(ds).catch(baoLoi);
    if (v === "csv") return tai(ten || "khach", [["Tên", "SĐT", "Email", "Nhãn", "Nguồn", "Số đơn", "Tiền đã mua", "Mua lần cuối", ...fs.map((f) => f.name)], ...ds.map((c) => [c.name, c.phone, c.email, (c.tags || []).join(" "), c.source, c.don, c.tien, c.cuoi?.slice(0, 10), ...fs.map((f) => hien(f, c.meta?.rieng?.[f.key]))])]);
    const m = modal(`Gắn nhãn cho ${ds.length} khách`, `<label class="f">Nhãn (bấm chọn bên dưới hoặc gõ nhãn mới)<input name="t" required></label><p class="muted">Chiến dịch đang bật mà bắt đầu bằng nhãn này sẽ chạy cho các khách đó.</p>`, async () => {
      const t = tagList($("[name=t]", m).value); if (!t.length) return false; let n = 0;
      for (const c of ds) { const moi = [...new Set([...(c.tags || []), ...t])]; if (moi.length === (c.tags || []).length) continue; await must(sb.from("td_contacts").update({ tags: moi }).eq("id", c.id)); n++; }
      toast(`Đã gắn nhãn cho ${n} khách`); route();
    }, "Gắn nhãn");
    h.chonNhan($("[name=t]", m));
  }
  async function dsDanhSach() {
    const main = shell("danh-sach", "Đang tải…"), [ds, fs, { ks }] = await Promise.all([kho.ds("loc"), truong(), nap()]), DK = dieuKien(fs); if (!main.isConnected) return;
    const sn = fs.find((f) => f.kieu === "ngay" && /sinh/i.test(f.name)), san = [...SAN, ...(sn ? [["Sinh nhật trong tháng này", [{ k: "r:" + sn.key, p: "thang", v: "" }]]] : [])].filter(([t]) => !ds.some((x) => x.name === t));
    main.innerHTML = `<div class="head"><h1>Danh sách lưu</h1><a class="btn primary" href="#/danh-sach/moi">+ Danh sách mới</a></div><p class="muted">Một bộ lọc đặt tên sẵn. Mở ra là thấy đúng những khách đang khớp lúc đó, rồi gửi thư, gắn nhãn, tải về.</p>
      ${ds.length ? `<table class="tbl"><tbody>${ds.map((l) => `<tr><td><a href="#/danh-sach/${l.id}"><b>${esc(l.name)}</b></a></td><td>${loc(ks, l, DK).length} khách</td><td class="muted">${l.ghim ? "Hiện ở Hôm nay" : ""}</td></tr>`).join("")}</tbody></table>` : '<div class="empty">Chưa có danh sách nào. Lấy một mẫu bên dưới cho nhanh.</div>'}
      ${san.length ? `<h3>Mẫu có sẵn, bấm là lưu</h3><div class="todo">${san.map(([t, dk], i) => `<button type="button" data-san="${i}"><b>${esc(t)}</b><small>Đang có ${loc(ks, { dk }, DK).length} khách</small></button>`).join("")}</div>` : ""}`;
    main.addEventListener("click", async (e) => { const b = e.target.closest("[data-san]"); if (!b || b.disabled) return; b.disabled = true; try { const [name, dk] = san[b.dataset.san]; location.hash = `#/danh-sach/${await kho.luu("loc", { name, dk, hoac: false })}`; } catch (err) { b.disabled = false; baoLoi(err); } });
  }

  // ===== Bộ thao tác: nhiều việc trong một lần bấm =====
  const BUOC = {
    nhan: ["Gắn nhãn", (d) => `<input data-b="v" data-nhans value="${esc(d.v || "")}" placeholder="nhãn, cách nhau dấu phẩy">`], bonhan: ["Bỏ nhãn", (d) => `<input data-b="v" data-nhans value="${esc(d.v || "")}" placeholder="nhãn, cách nhau dấu phẩy">`],
    viec: ["Giao nhiệm vụ", (d) => `<input data-b="v" value="${esc(d.v || "")}" maxlength="200" placeholder="việc cần làm"><label>sau <input data-b="han" type="number" min="0" max="365" value="${esc(d.han ?? 1)}"> ngày</label><textarea data-b="text" rows="2" placeholder="Lời nhắn soạn sẵn, gõ {ten} để chèn tên">${esc(d.text || "")}</textarea>`],
    ghi: ["Ghi chú", (d) => `<textarea data-b="v" rows="2" placeholder="Nội dung ghi chú">${esc(d.v || "")}</textarea>`],
    truong: ["Điền trường riêng", (d, x) => `<select data-b="k"><option value="">Chọn trường…</option>${opt(x.fs.map((f) => [f.key, f.name]), d.k)}</select><input data-b="v" value="${esc(d.v || "")}" placeholder="giá trị, {hom-nay} là ngày hôm nay">`],
    cohoi: ["Thêm thẻ Chốt đơn", (d, x) => `<input data-b="v" value="${esc(d.v || "")}" placeholder="tên thẻ, vd. {ten} hỏi chè"><select data-b="cot"><option value="">Cột đầu tiên</option>${opt(x.cots.map((c) => [c.id, c.name]), d.cot)}</select>`],
    diem: ["Cộng điểm", (d) => `<input data-b="v" type="number" min="-1000" max="1000" value="${esc(d.v ?? 5)}">`],
  };
  const layCot = () => must(sb.from("td_stages").select("id, name, kind, position").eq("workspace_id", W()).is("deleted_at", null).order("position"));
  async function suaBo(b) {
    const [fs, cots] = await Promise.all([truong(), layCot()]), x = { fs, cots }, ds = structuredClone(b?.buoc || []);
    const m = modal(b ? "Sửa bộ thao tác" : "Bộ thao tác mới", `<label class="f">Tên<input name="name" required maxlength="80" placeholder="vd. Khách gọi tới hỏi giá" value="${esc(b?.name || "")}"></label><div id="bo-ds"></div><div class="chips">${Object.entries(BUOC).map(([k, v]) => `<button type="button" class="chip" data-them="${k}">+ ${v[0]}</button>`).join("")}</div>`, async () => {
      const buoc = ds.filter((d) => (d.loai === "truong" ? d.k : String(d.v ?? "").trim())); if (!buoc.length) { toast("Thêm ít nhất một việc và điền đủ", true); return false; }
      await kho.luu("bo", { ...(b || {}), name: $("[name=name]", m).value.trim(), buoc }); toast("Đã lưu"); route();
    });
    $(".modal-box", m).classList.add("wide"); const box = $("#bo-ds", m);
    const ve = () => { box.innerHTML = ds.map((d, i) => `<div class="row buoc" data-i="${i}"><button type="button" class="keo-tay" aria-label="Kéo đổi chỗ">⠿</button><b>${BUOC[d.loai][0]}</b><span class="grow row">${BUOC[d.loai][1](d, x)}</span><button type="button" class="btn sm" data-bo aria-label="Bỏ việc này">✕</button></div>`).join("") || '<p class="muted">Bấm một việc bên dưới để thêm.</p>'; };
    ve(); window.keoXep(box, { item: ".buoc", tay: ".keo-tay", xong: (a, z) => { window.doiCho(ds, a, z); ve(); } });
    const ghi = (e) => { const k = e.target.dataset?.b, r = e.target.closest?.(".buoc"); if (k && r) ds[r.dataset.i][k] = e.target.value; }; box.addEventListener("input", ghi); box.addEventListener("change", ghi);
    m.addEventListener("click", (e) => { const t = e.target.dataset; if (t.them) { ds.push({ loai: t.them, ...(t.them === "diem" ? { v: "5" } : t.them === "viec" ? { han: "1" } : {}) }); ve(); } else if ("bo" in t) { ds.splice(e.target.closest(".buoc").dataset.i, 1); ve(); } });
  }
  async function chayBo(bo, ds) {
    const cots = bo.buoc.some((d) => d.loai === "cohoi") ? await layCot() : [], nay = new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10); let n = 0;
    for (const c0 of ds) {
      const c = await must(sb.from("td_contacts").select("*").eq("id", c0.id).single()), rieng = { ...(c.meta?.rieng || {}) }; let tags = c.tags || [], diem = c.score || 0;
      for (const d of bo.buoc) { // đổi hồ sơ trước, để lời nhắn và ghi chú đã có giá trị mới
        if (d.loai === "nhan") tags = [...new Set([...tags, ...tagList(d.v)])]; else if (d.loai === "bonhan") { const bot = tagList(d.v); tags = tags.filter((t) => !bot.includes(t)); }
        else if (d.loai === "truong" && d.k) { const v = d.v === "{hom-nay}" ? nay : dien(d.v, c); if (v) rieng[d.k] = v; else delete rieng[d.k]; } else if (d.loai === "diem") diem = Math.max(0, diem + (Number(d.v) || 0));
      }
      const c2 = { ...c, tags, score: diem, meta: { ...(c.meta || {}), rieng } };
      await must(sb.from("td_contacts").update({ tags, score: diem, meta: c2.meta }).eq("id", c.id));
      for (const d of bo.buoc) {
        if (d.loai === "viec") await must(sb.from("td_tasks").insert({ workspace_id: W(), contact_id: c.id, title: dien(d.v, c2).slice(0, 200), note: dien(d.text, c2).trim() || null, assignee: state.uid, due_at: new Date(Date.now() + (Number(d.han) || 0) * NGAY).toISOString() }));
        if (d.loai === "ghi") await must(sb.from("td_notes").insert({ workspace_id: W(), contact_id: c.id, body: dien(d.v, c2), pinned: false }));
        if (d.loai === "cohoi") { const cot = cots.find((x) => String(x.id) === String(d.cot)) || cots[0]; if (cot) await must(sb.from("td_deals").insert({ workspace_id: W(), contact_id: c.id, title: dien(d.v, c2).slice(0, 200), value: 0, stage_id: cot.id, owner: state.uid, position: Date.now() / 1e6 })); }
      }
      n++;
    }
    return n;
  }
  async function chonBo(ds) {
    const bos = await kho.ds("bo"); if (!bos.length) { toast("Chưa có bộ thao tác nào. Tạo ở Tuỳ chỉnh."); location.hash = "#/tuy-chinh/bo"; return; }
    const m = modal(ds.length === 1 ? `Chạy bộ thao tác cho ${cname(ds[0])}` : `Chạy bộ thao tác cho ${ds.length} khách`, bos.map((b) => `<button type="button" class="pick" data-id="${b.id}"><b>${esc(b.name)}</b><br><span class="muted">${esc(b.buoc.map((d) => BUOC[d.loai]?.[0]).filter(Boolean).join(", "))}</span></button>`).join(""), async () => {}, "Đóng"); $("button.primary", m).hidden = true;
    m.addEventListener("click", async (e) => { const b = e.target.closest("[data-id]"); if (!b || b.disabled) return; const bo = bos.find((x) => String(x.id) === b.dataset.id); if (ds.length > 1 && !confirm(`Chạy "${bo.name}" cho ${ds.length} khách?`)) return; $$("[data-id]", m).forEach((x) => { x.disabled = true; }); try { const n = await chayBo(bo, ds); m.remove(); toast(`Đã chạy "${bo.name}" cho ${n} khách`); route(); } catch (err) { m.remove(); baoLoi(err); } });
  }

  // ===== Form điền hộ: nghe điện thoại thì mở, hỏi tới đâu điền tới đó =====
  const GOC = { name: ["Họ tên", "chu"], phone: ["Số điện thoại", "chu"], email: ["Email", "chu"], note: ["Ghi chú", "dai"] };
  const oForm = (k, fs, v = "") => (k.startsWith("r:") ? (() => { const f = fs.find((x) => x.key === k.slice(2)); return f ? oNhap(f, v, k) : ""; })() : GOC[k][1] === "dai" ? `<textarea name="${k}" rows="3">${esc(v)}</textarea>` : `<input name="${k}" ${k === "email" ? 'type="email"' : k === "phone" ? 'inputmode="tel"' : ""} maxlength="200" value="${esc(v)}">`);
  const tenO = (k, fs) => (k.startsWith("r:") ? fs.find((x) => x.key === k.slice(2))?.name : GOC[k]?.[0]);
  async function suaForm(f) {
    const [fs, bos] = await Promise.all([truong(), kho.ds("bo")]), tat = [...Object.keys(GOC), ...fs.map((x) => "r:" + x.key)], hoi = structuredClone(f?.hoi || [{ k: "name" }, { k: "phone" }, { k: "email" }, { k: "note" }]).filter((o) => tat.includes(o.k));
    const m = modal(f ? "Sửa form điền hộ" : "Form điền hộ mới", `<label class="f">Tên form<input name="name" required maxlength="80" placeholder="vd. Khách gọi tới hỏi hàng" value="${esc(f?.name || "")}"></label>
      <label class="f">Lời chào đọc cho khách (không bắt buộc)<textarea name="gt" rows="2" maxlength="1000">${esc(f?.gt || "")}</textarea></label><b>Các ô cần hỏi</b><div id="fh"></div><div class="chips" id="fh-them"></div>
      <label class="f">Gắn nhãn<input name="nhan" data-nhans value="${esc(f?.nhan || "")}"></label><label class="f">Lưu xong thì chạy bộ thao tác<select name="bo"><option value="">Không</option>${opt(bos.map((b) => [b.id, b.name]), f?.bo)}</select></label>`, async () => {
      if (!hoi.some((o) => o.k === "phone" || o.k === "email")) { toast("Form cần ô Số điện thoại hoặc Email để nhận ra khách", true); return false; }
      const v = (n) => $(`[name=${n}]`, m).value.trim(); await kho.luu("form", { ...(f || {}), name: v("name"), gt: v("gt"), nhan: v("nhan"), bo: v("bo"), hoi }); toast("Đã lưu"); route();
    });
    $(".modal-box", m).classList.add("wide"); const box = $("#fh", m);
    const ve = () => { box.innerHTML = hoi.map((o, i) => `<div class="row buoc" data-i="${i}"><button type="button" class="keo-tay" aria-label="Kéo đổi chỗ">⠿</button><b>${esc(tenO(o.k, fs))}</b><input class="grow" data-loi maxlength="200" placeholder="câu hỏi đọc cho khách (không bắt buộc)" value="${esc(o.loi || "")}"><button type="button" class="btn sm" data-bo aria-label="Bỏ ô này">✕</button></div>`).join(""); $("#fh-them", m).innerHTML = tat.filter((k) => !hoi.some((o) => o.k === k)).map((k) => `<button type="button" class="chip" data-o="${esc(k)}">+ ${esc(tenO(k, fs))}</button>`).join("") + '<a class="chip" href="#/tuy-chinh" data-x2>+ Tạo trường mới</a>'; };
    ve(); window.keoXep(box, { item: ".buoc", tay: ".keo-tay", xong: (a, z) => { window.doiCho(hoi, a, z); ve(); } });
    box.addEventListener("input", (e) => { if ("loi" in e.target.dataset) hoi[e.target.closest(".buoc").dataset.i].loi = e.target.value; });
    m.addEventListener("click", (e) => { const t = e.target.dataset; if (t.o) { hoi.push({ k: t.o }); ve(); } else if ("bo" in t) { hoi.splice(e.target.closest(".buoc").dataset.i, 1); ve(); } else if ("x2" in t) m.remove(); });
  }
  async function formUI(id) {
    const main = shell("form", "Đang tải…"); if (!co()) { main.innerHTML = '<div class="empty">Chưa dùng được ở shop này.</div>'; return; }
    const [forms, fs] = await Promise.all([kho.ds("form"), truong()]); if (!main.isConnected) return; const f = id && forms.find((x) => String(x.id) === String(id));
    if (!f) {
      main.innerHTML = `<div class="head"><h1>Form điền hộ</h1><button class="btn primary" id="f-moi">+ Form mới</button></div><p class="muted">Khách gọi điện hay ghé tận nơi: mở form, hỏi theo từng ô, bấm Lưu là thành khách trong danh bạ.</p>
        ${forms.length ? `<table class="tbl"><tbody>${forms.map((x) => `<tr><td><a href="#/form/${x.id}"><b>${esc(x.name)}</b></a></td><td class="muted">${x.hoi.length} ô</td><td class="right"><a class="btn sm primary" href="#/form/${x.id}">Mở để điền</a> <button class="btn sm" data-sua="${x.id}">Sửa</button> <button class="btn sm danger" data-xoa="${x.id}">Xoá</button></td></tr>`).join("")}</tbody></table>` : '<div class="empty">Chưa có form nào.</div>'}`;
      main.addEventListener("click", async (e) => { const t = e.target.dataset; try { if (e.target.id === "f-moi") await suaForm(); else if (t.sua) await suaForm(forms.find((x) => String(x.id) === t.sua)); else if (t.xoa && confirm("Bỏ form này vào thùng rác?")) { await kho.xoa(t.xoa); route(); } } catch (err) { baoLoi(err); } });
      return;
    }
    const hoi = f.hoi.filter((o) => tenO(o.k, fs)); let khach = null;
    main.innerHTML = `<a href="#/form" class="muted">← Form điền hộ</a><h1>${esc(f.name)}</h1><form class="panel" id="ff">${f.gt ? `<p class="pre"><i>${esc(f.gt)}</i></p>` : ""}${hoi.map((o) => `<label class="f">${esc(tenO(o.k, fs))}${o.loi ? `<small>${esc(o.loi)}</small>` : ""}${oForm(o.k, fs)}</label>`).join("")}<p id="ff-co" class="muted" aria-live="polite"></p><div class="row"><button class="btn primary">Lưu khách</button><label><input type="checkbox" id="ff-tiep"> Lưu xong điền tiếp người khác</label></div></form>`;
    const ff = $("#ff"), o = (k) => ff.elements[k], gt = (k) => o(k)?.value.trim() || "";
    // Gõ số hay email xong là tìm luôn, khách cũ thì điền sẵn những gì đã biết
    const tim = async () => {
      const s = sdt9(gt("phone")), em = gt("email").toLowerCase(); let r = [];
      if (s) r = await must(sb.from("td_contacts").select("*").eq("workspace_id", W()).is("deleted_at", null).ilike("phone", "%" + s).limit(1));
      if (!r.length && /^\S+@\S+\.\S+$/.test(em)) r = await must(sb.from("td_contacts").select("*").eq("workspace_id", W()).is("deleted_at", null).eq("email", em).limit(1));
      return r[0] || null;
    };
    ff.addEventListener("change", async (e) => {
      if (!["phone", "email"].includes(e.target.name)) return; try { khach = await tim(); } catch { return; } if (!ff.isConnected) return;
      $("#ff-co").innerHTML = khach ? `Đã có trong danh bạ: <a href="#/khach/${khach.id}" target="_blank">${esc(cname(khach))}</a>. Lưu là bổ sung vào hồ sơ này.` : "";
      if (khach) hoi.forEach(({ k }) => { const x = o(k); if (x && !x.value && k !== "note") x.value = (k.startsWith("r:") ? khach.meta?.rieng?.[k.slice(2)] : khach[k]) || ""; });
    });
    ff.addEventListener("submit", async (e) => {
      e.preventDefault(); const nut = $("button.primary", ff); if (nut.disabled) return; if (!gt("phone") && !gt("email")) return toast("Cần số điện thoại hoặc email", true); nut.disabled = true;
      try {
        khach = await tim(); const rieng = Object.fromEntries(hoi.filter((x) => x.k.startsWith("r:") && gt(x.k)).map((x) => [x.k.slice(2), gt(x.k)])), nhan = tagList(f.nhan); let cid = khach?.id;
        if (khach) await luuRieng(cid, rieng, { name: gt("name") || khach.name, phone: gt("phone") || khach.phone, email: khach.email || gt("email").toLowerCase() || null, tags: [...new Set([...(khach.tags || []), ...nhan])] });
        else cid = (await must(sb.from("td_contacts").insert({ workspace_id: W(), name: gt("name") || null, phone: gt("phone") || null, email: gt("email").toLowerCase() || null, tags: nhan, source: "form-dien-ho", status: "chi-luu", meta: { rieng } }).select("id").single())).id;
        if (gt("note")) await must(sb.from("td_notes").insert({ workspace_id: W(), contact_id: cid, body: gt("note"), pinned: false }));
        await must(sb.from("td_events").insert({ workspace_id: W(), contact_id: cid, kind: "form-noi-bo", data: { form: f.name } }));
        const bo = f.bo && (await kho.mot("bo", f.bo)); if (bo) await chayBo(bo, [{ id: cid }]);
        toast(khach ? "Đã bổ sung vào hồ sơ khách" : "Đã thêm khách"); if ($("#ff-tiep").checked) { ff.reset(); $("#ff-tiep").checked = true; $("#ff-co").textContent = ""; khach = null; nut.disabled = false; $("input,textarea,select", ff).focus(); } else location.hash = `#/khach/${cid}`;
      } catch (err) { nut.disabled = false; baoLoi(err); }
    });
    $("input,textarea,select", ff)?.focus();
  }

  // ===== Đơn định kỳ: đặt một lần, tới kỳ 8 giờ sáng máy tự lên đơn (td_don_deu_chay, migration 55) =====
  const ngayVN = (d = new Date()) => new Date(d.getTime() + 7 * 36e5).toISOString().slice(0, 10), vn = (s) => String(s || "").split("-").reverse().join("/");
  // Giống td_ky_sau trên máy chủ
  const kySau = (moc, moi, dv, sau) => { const [y, t, n] = moc.split("-").map(Number); let d = moc; for (let i = 1; d <= sau && i < 6000; i++) { if (dv === "tuan") d = new Date(Date.UTC(y, t - 1, n + i * moi * 7)).toISOString().slice(0, 10); else { const c = new Date(Date.UTC(y, t + i * moi, 0)).getUTCDate(); d = new Date(Date.UTC(y, t - 1 + i * moi, Math.min(n, c))).toISOString().slice(0, 10); } } return d; };
  const tienKy = (d) => d.items.reduce((a, i) => a + Number(i.price) * Number(i.qty), 0) - Number(d.discount || 0) + Number(d.ship_fee || 0);
  const lapKy = (d) => `${d.moi > 1 ? `${d.moi} ` : "hằng "}${d.don_vi === "tuan" ? "tuần" : "tháng"}${d.moi > 1 ? " một lần" : ""}`;
  const hetKy = (d) => d.so_ky && d.da_len >= d.so_ky;
  const dongKy = (d) => `<div class="li" data-ky="${d.id}"><span class="grow">${esc(d.items.map((i) => `${i.n}${i.qty > 1 ? ` × ${i.qty}` : ""}`).join(", "))}<small>${money(tienKy(d))}, ${lapKy(d)}${d.dang_chay ? `, kỳ tới ${vn(d.ngay_toi)}` : hetKy(d) ? ", đã đủ số kỳ" : ", đang dừng"}${d.loi ? ` · <b>Chưa lên được: ${esc(d.loi)}</b>` : ""}</small></span><button type="button" class="btn sm" data-k="sua">Sửa</button>${hetKy(d) ? "" : `<button type="button" class="btn sm" data-k="dung">${d.dang_chay ? "Tạm dừng" : "Chạy tiếp"}</button>`}<button type="button" class="btn sm danger" data-k="xoa">Xoá</button></div>`;
  async function bamKy(e, ds, khach) {
    const k = e.target.dataset.k, d = ds.find((x) => String(x.id) === e.target.closest("[data-ky]")?.dataset.ky); if (!k || !d) return; const sua = (v) => must(sb.from("td_don_deu").update(v).eq("id", d.id));
    try {
      if (k === "sua") return await h.orderForm({ contact: khach(d), deu: d });
      if (k === "dung") { const nay = ngayVN(), lo = d.ngay_toi <= nay; await sua(d.dang_chay ? { dang_chay: false } : { dang_chay: true, loi: null, ...(lo ? { ngay_toi: kySau(d.bat_dau, d.moi, d.don_vi, nay) } : {}) }); toast(d.dang_chay ? "Đã tạm dừng, máy không lên đơn nữa" : "Đã chạy tiếp"); return route(); }
      if (k === "xoa" && confirm("Bỏ đơn định kỳ này vào thùng rác? Các đơn đã lên vẫn còn nguyên.")) { await sua({ dang_chay: false, deleted_at: bayGio() }); toast("Đã bỏ vào thùng rác"); route(); }
    } catch (err) { baoLoi(err); }
  }
  async function dinhKy() {
    const main = shell("dinh-ky", "Đang tải…"); if (!(await b55())) { main.innerHTML = `<h1>Đơn định kỳ</h1><div class="empty">Máy chủ chưa bật phần này.</div>`; return; }
    const ds = await must(sb.from("td_don_deu").select("*, td_contacts(id, name, phone, email)").eq("workspace_id", W()).is("deleted_at", null).order("ngay_toi")); if (!main.isConnected) return;
    const chay = ds.filter((d) => d.dang_chay), thang = chay.reduce((a, d) => a + tienKy(d) * (d.don_vi === "tuan" ? 52 / 12 : 1) / d.moi, 0), o = (v, t) => `<div class="card"><b>${v}</b><span>${t}</span></div>`;
    main.innerHTML = `<div class="head"><h1>Đơn định kỳ</h1><button class="btn primary" id="ky-moi">+ Đơn định kỳ mới</button></div><p class="muted">Khách mua đều thì đặt một lần. Tới kỳ, 8 giờ sáng máy tự lên đơn, khách nhận email kèm link đơn và mã QR, anh có nhiệm vụ nhắn khách. Máy không tự trừ tiền của khách.</p>
      ${ds.length ? `<div class="cards">${o(chay.length, "đang chạy")}${o(money(Math.round(thang)), "ước tính mỗi tháng")}${o(ds.filter((d) => d.loi).length, "cần sửa")}</div><div class="panel" id="ky-ds">${ds.map((d) => `<div class="ky-k"><a href="#/khach/${d.contact_id}"><b>${esc(cname(d.td_contacts || {}))}</b></a>${dongKy(d)}</div>`).join("")}</div>` : '<div class="empty">Chưa có đơn định kỳ nào. Bấm + Đơn định kỳ mới, hoặc ở Đơn hàng bấm <b>Đặt định kỳ</b> trên đơn khách đã mua.</div>'}`;
    main.addEventListener("click", (e) => { if (e.target.id === "ky-moi") h.orderForm({ deu: {} }).catch(baoLoi); else bamKy(e, ds, (d) => d.td_contacts); });
  }
  // Phần thêm trong hộp Lên đơn (app.js gọi)
  const oKy = (d) => `<div class="od2"><label class="f">Lặp lại mỗi<span class="row"><input name="moi" type="number" min="1" max="52" value="${d.moi || 1}" aria-label="Số"><select name="don_vi" aria-label="Tuần hay tháng">${opt([["thang", "tháng"], ["tuan", "tuần"]], d.don_vi || "thang")}</select></span></label><label class="f">${d.id ? "Kỳ tới" : "Kỳ đầu tiên"}<input name="ngay" type="date" required min="${ngayVN(new Date(Date.now() + NGAY))}" value="${esc(d.ngay_toi || ngayVN(new Date(Date.now() + NGAY)))}"></label></div><label class="f">Tổng số kỳ (để trống là lặp tới khi anh dừng)<input name="so_ky" type="number" min="1" max="500" value="${esc(d.so_ky ?? "")}"></label>`;
  // Trả về câu báo lỗi, hoặc không trả gì khi đã lưu
  async function luuKy(d, { m, cid, v, items }) {
    const moi = Number(v("moi")) || 0, don_vi = v("don_vi"), ngay = v("ngay"), so_ky = v("so_ky") ? Number(v("so_ky")) : null, cod = $("[name=tra]:checked", m).value === "cod", email = v("email").toLowerCase(), phone = v("phone");
    if (moi < 1 || moi > 52) return "Số tuần hoặc tháng phải từ 1 tới 52."; if (!/^\d{4}-\d\d-\d\d$/.test(ngay)) return "Anh chọn ngày cho kỳ tới.";
    const doi = !d.id || ngay !== d.ngay_toi || moi !== d.moi || don_vi !== d.don_vi; if (doi && ngay <= ngayVN()) return "Kỳ tới phải từ ngày mai trở đi. Muốn có đơn ngay hôm nay thì dùng Lên đơn.";
    if ((cod || v("address")) && (!phone || !v("address"))) return "Đơn cần giao phải có số điện thoại và địa chỉ."; if (so_ky && d.da_len >= so_ky) return `Đã lên ${d.da_len} kỳ rồi, tổng số kỳ phải lớn hơn.`;
    if (!cid) {
      const ks = await lay("td_contacts", "id, name, phone, email", (q) => q.is("deleted_at", null)), k = ks.find((c) => sdt9(phone) && sdt9(c.phone) === sdt9(phone)) || ks.find((c) => (c.email || "").toLowerCase() === email && (!c.phone || !phone));
      cid = k?.id || (await must(sb.from("td_contacts").insert({ workspace_id: W(), name: v("name") || null, phone: phone || null, email: email || null, source: "len-don", status: "chi-luu" }).select("id").single())).id;
    }
    const c = await must(sb.from("td_contacts").select("id, email, phone").eq("id", cid).single()), bu = { ...(!c.email && email ? { email } : {}), ...(!c.phone && phone ? { phone } : {}) }; if (Object.keys(bu).length) await must(sb.from("td_contacts").update(bu).eq("id", cid));
    const row = { contact_id: cid, items: items.map((i) => ({ n: i.n, qty: i.qty, price: i.price, pid: i.pid })), ship_fee: Number(v("ship_fee")) || 0, discount: Number(v("discount")) || 0, cod, address: v("address") || null, note: v("note") || null, moi, don_vi, so_ky, loi: null, ...(doi ? { bat_dau: ngay, ngay_toi: ngay } : {}) };
    if (tienKy(row) < 0) return "Tiền giảm lớn hơn tiền hàng.";
    await must(d.id ? sb.from("td_don_deu").update({ ...row, ...(hetKy(d) ? { dang_chay: true } : {}) }).eq("id", d.id) : sb.from("td_don_deu").insert({ workspace_id: W(), ...row, dang_chay: true, da_len: 0 }));
    toast(`Đã lưu. Kỳ tới ${vn(ngay)}, 8 giờ sáng máy tự lên đơn`); if (/^#\/(dinh-ky|khach\/)/.test(location.hash)) route(); else location.hash = "#/dinh-ky";
  }

  // ===== Tuỳ chỉnh: trường riêng, bộ thao tác, mẫu thư =====
  const TAB = { "": ["Trường riêng", "truong", "Thông tin riêng của khách mà app chưa có ô: sinh nhật, size áo, đại lý nào… Điền trong hồ sơ khách, lọc được ở Danh sách lưu, chiến dịch đọc được."], bo: ["Bộ thao tác", "bo", "Gom nhiều việc hay làm cùng nhau thành một nút: gắn nhãn, giao nhiệm vụ, ghi chú. Chạy ở hồ sơ khách, Danh bạ, Danh sách lưu."], thu: ["Mẫu thư", "thu", "Thư viết sẵn để dùng lại. Ở khung soạn thư nào cũng có ô Mẫu thư."], xem: ["Xem trang", "xem", ""] };
  async function suaThu(t) {
    const m = modal(t ? "Sửa mẫu thư" : "Mẫu thư mới", `<label class="f">Tên mẫu<input name="name" required maxlength="80" value="${esc(t?.name || "")}"></label><label class="f">Tiêu đề thư<input name="subject" maxlength="200" value="${esc(t?.subject || "")}"></label><label class="f">Nội dung<textarea name="body" rows="10" required maxlength="20000">${esc(t?.body || "Chào {ten},\n\n")}</textarea></label>`, async () => { const v = (n) => $(`[name=${n}]`, m).value; await kho.luu("thu", { ...(t || {}), name: v("name").trim(), subject: v("subject").trim(), body: v("body") }); toast("Đã lưu mẫu"); route(); });
    $(".modal-box", m).classList.add("wide");
  }
  async function tuyChinh(tab = "") {
    const main = shell("tuy-chinh", "Đang tải…"); if (!co()) { main.innerHTML = '<div class="empty">Chưa dùng được ở shop này.</div>'; return; }
    if (!Object.hasOwn(TAB, tab)) tab = ""; const [ten, loai, noi] = TAB[tab], ds = await kho.ds(loai); if (!main.isConnected) return;
    if (loai === "xem") {
      const d = ds[0], ok = await b55(); if (!main.isConnected) return;
      main.innerHTML = `<h1>Tuỳ chỉnh</h1><div class="tabs">${Object.entries(TAB).map(([k, v]) => `<a class="${k === tab ? "on" : ""}" href="#/tuy-chinh${k ? "/" + k : ""}">${v[0]}</a>`).join("")}</div><div class="panel"><h3>Ghi trang khách đã xem</h3>${ok ? `<p><label><input type="checkbox" id="xem-bat" ${d?.tat === "1" ? "" : "checked"}> Đang ghi</label></p>` : '<p class="muted">Máy chủ chưa bật phần này.</p>'}
        <p class="muted">Khách đặt hàng hoặc đăng ký trên web thì trang hỏi một câu. Bấm Đồng ý mới ghi, bấm Không thì thôi và không hỏi lại. Ghi blog, cửa hàng và funnel; không ghi trang học, trang SOS, thư gửi chính mình, trang hoá đơn.</p><p class="muted">Xem ở hồ sơ khách, mục Hoạt động. Lọc ở Danh sách lưu bằng điều kiện "Đã xem trang có chữ".</p></div>`;
      $("#xem-bat", main)?.addEventListener("change", async (e) => { const o = e.target; o.disabled = true; try { await kho.luu("xem", { ...(d || {}), name: "Ghi trang khách đã xem", tat: o.checked ? "" : "1" }); toast(o.checked ? "Đã bật" : "Đã tắt, trang web thôi ghi"); route(); } catch (err) { o.checked = !o.checked; o.disabled = false; baoLoi(err); } });
      return;
    }
    const mo = (x) => (loai === "truong" ? `${KIEU.find((k) => k[0] === x.kieu)?.[1] || ""}${x.chon?.length ? ": " + x.chon.join(", ") : ""} · chèn vào thư bằng {${x.key}}` : loai === "bo" ? (x.buoc || []).map((d) => BUOC[d.loai]?.[0]).filter(Boolean).join(", ") : x.subject || "(chưa có tiêu đề)");
    main.innerHTML = `<h1>Tuỳ chỉnh</h1><div class="tabs">${Object.entries(TAB).map(([k, v]) => `<a class="${k === tab ? "on" : ""}" href="#/tuy-chinh${k ? "/" + k : ""}">${v[0]}</a>`).join("")}</div><div class="row"><p class="muted grow">${noi}</p><button class="btn primary" id="tc-moi">+ Thêm</button></div><div class="panel" id="tc">${ds.map((x) => `<div class="li tc-d" data-id="${x.id}"><button type="button" class="keo-tay" aria-label="Kéo đổi chỗ">⠿</button><span class="grow"><b>${esc(x.name)}</b><small>${esc(mo(x))}</small></span><button class="btn sm" data-sua>Sửa</button><button class="btn sm danger" data-xoa>Xoá</button></div>`).join("") || '<p class="muted">Chưa có gì. Bấm + Thêm.</p>'}</div>`;
    const sua = { truong: suaTruong, bo: suaBo, thu: suaThu }[loai];
    window.keoXep($("#tc"), { item: ".tc-d", tay: ".keo-tay", xong: async (a, z) => { window.doiCho(ds, a, z); try { for (let i = 0; i < ds.length; i++) if (ds[i].position !== i + 1) { await must(sb.from("td_templates").update({ position: i + 1 }).eq("id", ds[i].id)); } _kho = null; route(); } catch (err) { baoLoi(err); } } });
    main.addEventListener("click", (e) => {
      const x = ds.find((y) => String(y.id) === e.target.closest?.("[data-id]")?.dataset.id);
      if (e.target.id === "tc-moi") sua().catch(baoLoi); else if (x && "sua" in e.target.dataset) sua(x).catch(baoLoi);
      else if (x && "xoa" in e.target.dataset && confirm(`Bỏ "${x.name}" vào thùng rác?${loai === "truong" ? " Dữ liệu đã điền của khách vẫn còn, khôi phục trường là thấy lại." : ""}`)) kho.xoa(x.id).then(route, baoLoi);
    });
  }

  // ===== Thanh công cụ dưới khung soạn thư =====
  let mayThu = null; // máy chủ gửi thư đã biết vẽ ảnh, nút bấm, chữ riêng chưa
  const thuMoi = () => (mayThu ||= h.fn("status").then((s) => Number(s?.thu) >= 2).catch(() => { mayThu = null; return false; }));
  // Y hệt bodyHtml trong supabase/functions/*/mail.ts (repo tu-dong). Sửa một bên thì sửa cả bên kia.
  const thuHtml = (text) => String(text || "").split(/\n{2,}/).map((p) => {
    const a = p.trim().match(/^!\[([^\]\n]*)\]\((https:\/\/[^\s()<>"]+)\)$/), n = p.trim().match(/^\[([^\]\n]+)\]\((https?:\/\/[^\s()<>"]+)\)$/);
    if (a) return `<p style="margin:0 0 14px"><img src="${esc(a[2])}" alt="${esc(a[1])}" style="max-width:100%;height:auto;border-radius:8px"></p>`;
    if (n) return `<p style="margin:0 0 18px"><a href="${esc(n[2])}" style="display:inline-block;background:#1f7a3a;color:#fff;padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:bold">${esc(n[1])}</a></p>`;
    return `<p style="margin:0 0 14px;line-height:1.6">${esc(p).replace(/\n/g, "<br>").replace(/\*\*([^*\n]+)\*\*/g, "<b>$1</b>").replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s()<>"]+)\)|(https?:\/\/[^\s<]+)/g, (m0, t, u, l) => `<a href="${u || l}">${t || l}</a>`)}</p>`;
  }).join("");
  const chen = (ta, s, khoi) => { const a = ta.selectionStart, truoc = ta.value.slice(0, a), sau = ta.value.slice(ta.selectionEnd); if (khoi) s = (truoc && !truoc.endsWith("\n\n") ? (truoc.endsWith("\n") ? "\n" : "\n\n") : "") + s + (sau.startsWith("\n\n") ? "" : "\n\n"); ta.setRangeText(s, a, ta.selectionEnd, "end"); ta.dispatchEvent(new Event("input", { bubbles: true })); ta.focus(); };
  async function thanhThu(ta, sj, rieng) {
    ta.dataset.thanh = "1"; const box = document.createElement("div"); box.className = "thanh-thu"; (ta.closest("label") || ta).after(box);
    const [maus, fs, moi] = await Promise.all([kho.ds("thu"), truong(), thuMoi()]).catch(() => [[], [], false]); if (!ta.isConnected || ta.disabled) return box.remove();
    // Thư riêng một người thì trình duyệt điền chữ riêng trước khi gửi; thư máy tự gửi thì cần máy chủ bản mới
    const chu = [["{ten}", "Tên khách"], ...(moi || rieng ? [["{sdt}", "Số điện thoại"], ...fs.map((f) => [`{${f.key}}`, f.name])] : [])];
    box.innerHTML = `<select data-t="mau" aria-label="Mẫu thư"><option value="">Mẫu thư…</option>${opt(maus.map((m) => [m.id, m.name]))}<option value="+">+ Lưu thư này thành mẫu</option></select><select data-t="chu" aria-label="Chèn chữ riêng"><option value="">Chèn chữ riêng…</option>${opt(chu)}</select>${moi ? '<button type="button" class="btn sm" data-t="anh">Ảnh</button><button type="button" class="btn sm" data-t="nut">Nút bấm</button>' : ""}<button type="button" class="btn sm" data-t="xem">Xem trước</button>`;
    box.addEventListener("input", (e) => e.stopPropagation());
    box.addEventListener("change", async (e) => {
      e.stopPropagation(); const o = e.target, v = o.value; o.value = ""; if (!v) return;
      if (o.dataset.t === "chu") return chen(ta, v);
      if (v === "+") return modal("Lưu thành mẫu", `<label class="f">Tên mẫu<input name="n" required maxlength="80" value="${esc(sj.value)}"></label>`, async (m) => { const id = await kho.luu("thu", { name: $("[name=n]", m).value.trim(), subject: sj.value, body: ta.value }); maus.push({ id, name: $("[name=n]", m).value.trim(), subject: sj.value, body: ta.value }); $("[value='+']", box).insertAdjacentHTML("beforebegin", opt([[id, maus.at(-1).name]])); toast("Đã lưu mẫu thư"); });
      const t = maus.find((x) => String(x.id) === v), trong = !ta.value.replace(/^Chào [^\n]*\n*/, "").trim(); if (!trong && !confirm("Thay nội dung đang viết bằng mẫu này?")) return;
      ta.value = t.body; if (t.subject) sj.value = t.subject; [ta, sj].forEach((x) => x.dispatchEvent(new Event("input", { bubbles: true })));
    });
    box.addEventListener("click", (e) => {
      const t = e.target.dataset.t;
      if (t === "xem") { const m = modal("Xem trước thư", `<p class="muted">Tiêu đề: <b></b></p><iframe sandbox="" title="Xem trước thư"></iframe>${moi ? "" : '<p class="muted small">Ảnh và nút bấm chưa hiện được trong thư cho tới khi máy chủ gửi thư được cập nhật.</p>'}`, async () => {}, "Đóng"); $(".modal-box", m).classList.add("wide"); $("p b", m).textContent = sj.value.replaceAll("{ten}", "Lan"); $("iframe", m).srcdoc = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;color:#222;max-width:600px">${thuHtml(ta.value.replaceAll("{ten}", "Lan"))}</div>`; $("[data-x]", m).hidden = true; }
      if (t === "nut") modal("Thêm nút bấm", `<label class="f">Chữ trên nút<input name="c" required maxlength="60" placeholder="vd. Đặt hàng ngay"></label><label class="f">Bấm vào thì mở<input name="u" type="url" required pattern="https?://[^\\s()]+" placeholder="https://shop.luuvantuan.com"></label>`, async (m) => chen(ta, `[${$("[name=c]", m).value.trim().replace(/[[\]]/g, "")}](${$("[name=u]", m).value.trim()})`, true), "Thêm");
      if (t === "anh") { const m = modal("Thêm ảnh", `<label class="f">Chọn ảnh từ máy<input type="file" name="f" accept="image/*"></label><label class="f">hoặc dán link ảnh<input name="u" type="url" pattern="https://[^\\s()]+" placeholder="https://…"></label><label class="f">Ảnh chụp gì<input name="c" maxlength="120"></label>`, async () => { let u = $("[name=u]", m).value.trim(); const f = $("[name=f]", m).files[0]; if (f) { try { u = await h.taiAnh(f, $("[name=c]", m).value || "thu", "thu"); } catch (err) { baoLoi(err); return false; } if (u && u.startsWith("/")) u = h.SITE + u; } if (!/^https:\/\//.test(u || "")) { toast("Chọn ảnh hoặc dán link bắt đầu bằng https://", true); return false; } chen(ta, `![${$("[name=c]", m).value.trim().replace(/[[\]]/g, "")}](${u})`, true); }, "Thêm"); }
    });
  }
  let cho = 0;
  const quet = () => { cho = 0; if (!co()) return; $$('textarea[name="body"]:not([data-thanh]),textarea[data-k="body"]:not([data-thanh]),textarea[data-m="b"]:not([data-thanh])').forEach((ta) => { const k = ta.closest(".mail-c,.step-mail,.props,form"), sj = k && $('[name="subject"],[data-k="subject"],[data-m="s"]', k); if (sj) thanhThu(ta, sj, !!ta.closest(".thu-rieng")).catch(console.error); else ta.dataset.thanh = "0"; }); };
  new MutationObserver(() => { if (!cho) cho = setTimeout(quet, 60); }).observe(document.body, { childList: true, subtree: true });

  // ===== Gắn thêm vào các màn có sẵn =====
  async function hoSo(c, main) {
    if (!co()) return; const [fs, runs, bos] = await Promise.all([truong(), must(sb.from("td_campaign_runs").select("id, campaign_id, node_type, next_at, status, created_at, updated_at").eq("contact_id", c.id).order("id", { ascending: false }).limit(50)), kho.ds("bo")]);
    const cds = runs.length ? await must(sb.from("td_campaigns").select("id, name").in("id", [...new Set(runs.map((r) => r.campaign_id))])) : []; if (!main.isConnected || !$("#cf", main)) return;
    $("#cf", main).insertAdjacentHTML("afterend", `<form class="panel" id="rf"><div class="ph"><h3>Thông tin thêm</h3><a href="#/tuy-chinh">${fs.length ? "Sửa trường" : "+ Tạo trường"}</a></div>${fs.map((f) => `<label class="f">${esc(f.name)}${oNhap(f, c.meta?.rieng?.[f.key])}</label>`).join("") || '<p class="muted">Cần ghi sinh nhật, size áo, đại lý nào… thì tạo trường riêng.</p>'}${fs.length ? '<button class="btn primary">Lưu</button>' : ""}</form>`);
    $("#rf", main).addEventListener("submit", async (e) => { e.preventDefault(); const b = $("button", e.target); b.disabled = true; try { await luuRieng(c.id, docO(e.target, fs)); toast("Đã lưu"); } catch (err) { baoLoi(err); } b.disabled = false; });
    if (bos.length) { $("#qnote", main).insertAdjacentHTML("beforebegin", '<button class="btn" id="bo1">Bộ thao tác</button> '); $("#bo1", main).addEventListener("click", () => chonBo([c]).catch(baoLoi)); }
    const TT = { cho: "đang chạy", xong: "đã đi hết", dung: "đã dừng" }, o = $('[data-p="em"]', main);
    o.insertAdjacentHTML("afterbegin", `<div class="panel" id="cd-k"><h3>Chiến dịch đã vào</h3>${runs.map((r) => `<div class="li"><span class="grow"><a href="#/tu-dong/${r.campaign_id}">${esc(cds.find((x) => x.id === r.campaign_id)?.name || "Chiến dịch đã xoá")}</a><small>vào lúc ${fmtDate(r.created_at)}${r.status === "cho" ? ` · đang ở bước ${esc(h.NODES[r.node_type]?.label || "")}${r.next_at ? `, đi tiếp lúc ${fmtDate(r.next_at)}` : ""}` : ""}</small></span><span class="pill ${r.status === "cho" ? "ok" : ""}">${TT[r.status] || ""}</span>${r.status === "cho" ? `<button type="button" class="btn sm" data-ra="${r.id}">Cho ra</button>` : ""}</div>`).join("") || '<p class="muted">Chưa vào chiến dịch nào.</p>'}</div>`);
    $("#cd-k", main).addEventListener("click", (e) => { if (e.target.dataset.ra && confirm("Cho khách này ra khỏi chiến dịch? Các bước còn lại không chạy nữa.")) choRa([e.target.dataset.ra]).then(route, baoLoi); });
    if (await b55()) {
      const [xs, ds] = await Promise.all([napXem((q) => q.eq("contact_id", c.id)), must(sb.from("td_don_deu").select("*").eq("contact_id", c.id).is("deleted_at", null).order("id"))]); if (!main.isConnected) return;
      $('[data-p="hd"]', main).insertAdjacentHTML("beforeend", `<div class="panel" id="k-xem"><h3>Trang đã xem</h3>${[...xs].sort((a, b) => b.cuoi.localeCompare(a.cuoi)).slice(0, 15).map((x) => `<div class="li"><span class="grow"><a href="${esc(linkTrang(x))}" target="_blank" rel="noopener">${esc(tenTrang(x))}</a><small>${x.luot > 1 ? x.luot + " lần, lần cuối " : ""}${fmtDate(x.cuoi)}</small></span></div>`).join("") || `<p class="muted">${c.meta?.xem_thoi ? "Khách đã chọn không cho ghi." : c.meta?.xem_ok ? "Chưa có trang nào." : "Chưa có. Chỉ ghi khi khách đặt hàng hoặc đăng ký trên web rồi bấm Đồng ý."}</p>`}</div>`);
      $('[data-p="mh"]', main).insertAdjacentHTML("afterbegin", `<div class="panel" id="k-ky"><div class="ph"><h3>Đơn định kỳ</h3><button type="button" class="btn sm" id="k-ky-them">+ Đặt định kỳ</button></div>${ds.map(dongKy).join("") || '<p class="muted">Khách mua đều thì đặt một lần, tới kỳ máy tự lên đơn.</p>'}</div>`);
      $("#k-ky", main).addEventListener("click", (e) => { if (e.target.id === "k-ky-them") return h.orderForm({ contact: c, deu: {} }).catch(baoLoi); bamKy(e, ds, () => c); });
    }
    const t = $('#ctabs [data-t="em"]', main); if (t) t.textContent = "Email, chiến dịch";
  }
  const choRa = (ids) => must(sb.from("td_campaign_runs").update({ status: "dung", updated_at: bayGio() }).in("id", ids.map(Number)).eq("status", "cho"));
  async function danhBa(main, rows) {
    if (!co()) return; const [ds, bos] = await Promise.all([kho.ds("loc"), kho.ds("bo")]); if (!main.isConnected || !$(".filters", main)) return;
    $(".filters", main).insertAdjacentHTML("beforebegin", `<div class="chips"><span class="muted">Danh sách lưu:</span>${ds.map((l) => `<a class="chip" href="#/danh-sach/${l.id}">${esc(l.name)}</a>`).join("")}<a class="chip" href="${ds.length ? "#/danh-sach/moi" : "#/danh-sach"}">+ Lọc nhiều điều kiện</a></div>`);
    const bar = $("#bulk", main); if (bar && bos.length) { $('[data-b="gan"]', bar).insertAdjacentHTML("beforebegin", '<button type="button" class="btn sm" data-bo1>Bộ thao tác</button>'); $("[data-bo1]", bar).addEventListener("click", () => { const l = $$("[data-ck]:checked", main).map((x) => rows.find((r) => r.id === Number(x.dataset.ck))).filter(Boolean); if (l.length) chonBo(l).catch(baoLoi); }); }
  }
  // Ô trường riêng trong hộp Thêm khách
  async function oThem(m) { const fs = await truong(); const a = $("[name=notes]", m)?.closest("label"); if (a && fs.length) a.insertAdjacentHTML("beforebegin", fs.map((f) => `<label class="f">${esc(f.name)}${oNhap(f)}</label>`).join("")); return () => Object.fromEntries(Object.entries(docO(m, fs)).filter(([, v]) => v)); }
  // Nhập file: cột là trường riêng thì ghi sau khi máy chủ đã gộp khách
  async function nhapRieng(ds) {
    const can = ds.filter((o) => Object.keys(o).some((k) => k.startsWith("r:") && o[k])); if (!can.length) return 0; const fs = await truong(), ks = await lay("td_contacts", "id, email, phone", (q) => q.is("deleted_at", null)), em = new Map(ks.filter((c) => c.email).map((c) => [c.email.toLowerCase(), c.id])), so = new Map(ks.filter((c) => sdt9(c.phone)).map((c) => [sdt9(c.phone), c.id])); let n = 0;
    const doi = (f, v) => { v = String(v).trim(); if (f.kieu !== "ngay") return v; const x = v.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/); return x ? `${x[3]}-${x[2].padStart(2, "0")}-${x[1].padStart(2, "0")}` : /^\d{5}$/.test(v) ? new Date(Date.UTC(1899, 11, 30) + Number(v) * NGAY).toISOString().slice(0, 10) : /^\d{4}-\d\d-\d\d/.test(v) ? v.slice(0, 10) : ""; };
    for (const o of can) { const id = em.get(String(o.email || "").trim().toLowerCase()) || so.get(sdt9(o.phone)); if (!id) continue; const g = {}; for (const f of fs) { const v = o["r:" + f.key]; if (v && doi(f, v)) g[f.key] = doi(f, v); } if (Object.keys(g).length) { await luuRieng(id, g); n++; } }
    return n;
  }

  // ===== Chiến dịch: nhóm, tìm, nhân bản; ai đang ở khối nào =====
  async function dsChienDich(main, rows) {
    if (!co() || !rows.length) return; const k = (await kho.ds("nhom-cd"))[0] || { name: "Nhóm chiến dịch", nhom: {} }, nhom = k.nhom || {}, ten = [...new Set(Object.values(nhom))].filter(Boolean).sort(); if (!main.isConnected || !$("#list .tbl", main)) return;
    $("#list", main).insertAdjacentHTML("beforebegin", `<div class="row filters"><input id="cd-s" type="search" placeholder="Tìm chiến dịch" aria-label="Tìm chiến dịch"><select id="cd-n" aria-label="Nhóm"><option value="">Mọi nhóm</option>${opt(ten.map((t) => [t, t]))}</select></div>`);
    $$("#list .tbl tbody tr", main).forEach((tr, i) => { const r = rows[i]; tr.dataset.ten = h.plain(r.name); tr.dataset.nhom = nhom[r.id] || ""; tr.cells[0].insertAdjacentHTML("beforeend", nhom[r.id] ? ` <span class="tag">${esc(nhom[r.id])}</span>` : ""); tr.insertAdjacentHTML("beforeend", `<td class="right nw"><button class="btn sm" data-chep="${r.id}">Nhân bản</button> <button class="btn sm" data-nhom="${r.id}">Nhóm</button></td>`); }); $("#list .tbl thead tr", main).insertAdjacentHTML("beforeend", "<th></th>");
    const l = () => { const s = h.plain($("#cd-s").value), n = $("#cd-n").value; $$("#list .tbl tbody tr", main).forEach((tr) => { tr.hidden = !(tr.dataset.ten.includes(s) && (!n || tr.dataset.nhom === n)); }); }; $("#cd-s").addEventListener("input", l); $("#cd-n").addEventListener("change", l);
    $("#list", main).addEventListener("click", (e) => {
      const t = e.target.dataset;
      if (t.chep) { e.target.disabled = true; const r = rows.find((x) => String(x.id) === t.chep); must(sb.from("td_campaigns").insert({ workspace_id: W(), name: `${r.name} (bản sao)`.slice(0, 120), graph: r.graph }).select("id").single()).then((x) => { toast("Đã nhân bản, bản sao đang tắt"); location.hash = `#/tu-dong/${x.id}`; }, baoLoi); }
      if (t.nhom) { const m = modal("Xếp vào nhóm", `<label class="f">Tên nhóm (để trống là bỏ khỏi nhóm)<input name="n" list="nhoms" maxlength="40" value="${esc(nhom[t.nhom] || "")}"></label><datalist id="nhoms">${ten.map((x) => `<option value="${esc(x)}">`).join("")}</datalist>`, async () => { await kho.luu("nhom-cd", { ...k, nhom: { ...nhom, [t.nhom]: $("[name=n]", m).value.trim() } }); route(); }); }
    });
  }
  async function trongChienDich(id, el) {
    if (!co()) return { ve() {} }; let runs = [];
    try { runs = await must(sb.from("td_campaign_runs").select("id, node_id, contact_id, next_at, td_contacts(id, name, email, phone)").eq("campaign_id", id).eq("status", "cho").order("id").limit(1000)); } catch { /* không có số thì thôi */ }
    const o = (nid) => runs.filter((r) => String(r.node_id) === String(nid));
    for (const nid of new Set(runs.map((r) => r.node_id))) el.querySelector(`#node-${CSS.escape(nid)} .nd`)?.insertAdjacentHTML("beforeend", `<span class="nd-k" title="Khách đang ở khối này">${o(nid).length}</span>`);
    return { ve(nid, box) {
      const l = o(nid); if (!l.length) return; box.insertAdjacentHTML("beforeend", `<div class="next"><h4>${l.length} khách đang ở đây</h4>${l.slice(0, 20).map((r) => `<div class="li" data-r="${r.id}"><span class="grow"><a href="#/khach/${r.contact_id}">${esc(cname(r.td_contacts) || "Khách")}</a><small>${r.next_at ? "đi tiếp " + fmtDate(r.next_at) : ""}</small></span><button type="button" class="btn sm" data-ra="${r.id}">Cho ra</button></div>`).join("")}${l.length > 20 ? `<p class="muted">và ${l.length - 20} khách nữa</p>` : ""}</div>`);
      box.lastElementChild.addEventListener("click", (e) => { const x = e.target.dataset.ra; if (x && confirm("Cho khách này ra khỏi chiến dịch?")) choRa([x]).then(() => { runs = runs.filter((r) => String(r.id) !== x); e.target.closest(".li").remove(); toast("Đã cho ra"); }, baoLoi); });
    } };
  }
  const ctxCd = async () => { const [fs, forms, cots, sp] = await Promise.all([truong(), kho.ds("form"), layCot(), must(sb.from("td_products").select("id, name").eq("workspace_id", W()).is("deleted_at", null).order("name"))]); return { truong: fs, forms, cots, sp }; };

  // ===== Gửi hàng loạt: gửi lại cho người chưa mở, chép thành đợt mới =====
  function dotGui(b, main) {
    if (!co() || b.status === "nhap") return; $(".head .row", main).insertAdjacentHTML("afterbegin", `${["xong", "huy"].includes(b.status) ? '<button class="btn" id="bc-lai">Gửi lại cho người chưa mở</button>' : ""}<button class="btn" id="bc-chep">Chép thành đợt mới</button>`);
    const tao = async (them) => { const r = await must(sb.from("td_broadcasts").insert({ workspace_id: W(), subject: b.subject, body: b.body, tags: b.tags || [], min_score: b.min_score || 0, contact_ids: b.contact_ids, ...them }).select("id").single()); location.hash = `#/hang-loat/${r.id}`; };
    $("#bc-chep", main).addEventListener("click", () => tao({ name: `${b.name} (bản sao)` }).catch(baoLoi));
    $("#bc-lai", main)?.addEventListener("click", async () => { try { const s = await lay("td_sends", "id, contact_id, error, opened_at, clicked_at", (q) => q.eq("broadcast_id", b.id)), ids = [...new Set(s.filter((x) => !x.error && !x.opened_at && !x.clicked_at).map((x) => x.contact_id))]; if (!ids.length) return toast("Ai cũng mở thư rồi, không còn ai để gửi lại"); await tao({ name: `${b.name}, gửi lại cho người chưa mở`, contact_ids: ids, min_score: 0 }); toast(`Đã soạn sẵn cho ${ids.length} người. Nên đổi tiêu đề trước khi gửi.`); } catch (err) { baoLoi(err); } });
  }

  // ===== Báo cáo: khách mua lại, nguồn, món, sức khoẻ email, chốt đơn =====
  async function baoCao(box) {
    if (!co()) return; const tu = new Date(Date.now() - 30 * NGAY).toISOString(), dem = (bang, them) => them(sb.from(bang).select("id", { count: "exact", head: true }).eq("workspace_id", W())).then((r) => r.count || 0);
    const [{ ks, don, xs }, gui, loi, doi, rac, huy, deals, cots] = await Promise.all([nap(), dem("td_sends", (q) => q.gte("sent_at", tu).is("error", null)), dem("td_sends", (q) => q.gte("sent_at", tu).not("error", "is", null)), ...["thu-doi", "bao-thu-rac", "huy-nhan"].map((k) => dem("td_events", (q) => q.eq("kind", k).gte("created_at", tu))), must(sb.from("td_deals").select("id, stage_id, value, closed_at, created_at").eq("workspace_id", W()).is("deleted_at", null).limit(1000)), layCot()]); if (!box.isConnected) return;
    const mua = ks.filter((c) => c.don), lai = mua.filter((c) => c.don > 1), tien = mua.reduce((a, c) => a + c.tien, 0), pt = (a, b) => (b ? `${Math.round((1000 * a) / b) / 10}%` : "–"), o = (v, t) => `<div class="card"><b>${v}</b><span>${t}</span></div>`, bang = (dau, ds) => `<table class="tbl"><thead><tr>${dau.map((x) => `<th>${x}</th>`).join("")}</tr></thead><tbody>${ds.map((r) => `<tr>${r.map((x) => `<td>${x}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
    const gom = (ds, kh, cong) => [...ds.reduce((m, x) => { for (const k of [].concat(kh(x))) { const y = m.get(k) || [0, 0, 0]; cong(y, x, k); m.set(k, y); } return m; }, new Map())];
    const nguon = gom(ks, (c) => c.source || "(chưa rõ)", (y, c) => { y[0]++; if (c.don) y[1]++; y[2] += c.tien; }).sort((a, b) => b[1][2] - a[1][2] || b[1][0] - a[1][0]).slice(0, 10), mon = gom(don.flatMap((d) => (Array.isArray(d.items) && d.items.length ? d.items : [{ n: d.product, qty: 1, price: d.amount }])), (i) => i.n || "(không tên)", (y, i) => { y[0] += Number(i.qty) || 1; y[1] += (Number(i.price) || 0) * (Number(i.qty) || 1); }).sort((a, b) => b[1][1] - a[1][1]).slice(0, 10);
    const nhip = lai.map((c) => (new Date(c.cuoi) - new Date(c.dau)) / NGAY / (c.don - 1)).filter((x) => x >= 1), tb = nhip.length && Math.round(nhip.reduce((a, b) => a + b, 0) / nhip.length), thang = deals.filter((d) => cots.find((c) => c.id === d.stage_id)?.kind === "thang").length, thua = deals.filter((d) => cots.find((c) => c.id === d.stage_id)?.kind === "thua").length;
    const tong = gui + loi, tot = !gui ? "Chưa gửi thư nào trong 30 ngày." : doi / gui >= 0.05 || rac / gui >= 0.001 ? "Cần để ý: thư dội hoặc bị báo rác đang cao, Amazon có thể tạm khoá gửi thư. Ngừng gửi cho địa chỉ cũ, chỉ gửi người mới đồng ý." : "Ổn. Amazon bắt đầu xem xét khi thư dội tới 5% hoặc bị báo rác tới 0,1%.";
    box.insertAdjacentHTML("beforeend", `<div class="panel" id="bc-khach"><h3>Khách mua lại</h3><div class="cards">${o(mua.length, "khách đã mua")}${o(`${lai.length} (${pt(lai.length, mua.length)})`, "mua từ 2 lần")}${o(mua.length ? money(tien / mua.length) : "–", "mỗi khách đã mua, tới nay")}${o(tb ? tb + " ngày" : "–", "khoảng cách giữa hai lần mua")}</div>${mua.length ? `<h4>Khách mua nhiều nhất</h4>${bang(["Khách", "Đơn", "Tiền", "Lần cuối"], [...mua].sort((a, b) => b.tien - a.tien).slice(0, 10).map((c) => [`<a href="#/khach/${c.id}">${esc(cname(c))}</a>`, c.don, money(c.tien), new Date(c.cuoi).toLocaleDateString("vi-VN")]))}` : '<p class="muted">Chưa có đơn nào đã trả tiền hoặc đã giao. Đơn thử không tính.</p>'}</div>
      <div class="panel"><h3>Khách từ đâu tới, mua bao nhiêu</h3>${bang(["Nguồn", "Khách", "Đã mua", "Tiền", "Mỗi khách"], nguon.map(([k, [n, m, t]]) => [esc(k), n, `${m} (${pt(m, n)})`, money(t), money(t / n)]))}</div>
      ${mon.length ? `<div class="panel"><h3>Món bán chạy</h3>${bang(["Món", "Số lượng", "Tiền hàng"], mon.map(([k, [n, t]]) => [esc(k), n, money(t)]))}</div>` : ""}
      ${xs.length ? `<div class="panel" id="bc-xem"><h3>Trang khách quen xem nhiều</h3>${bang(["Trang", "Khách", "Lượt"], gom(xs, (x) => x.trang, (y, x) => { y[0]++; y[1] += x.luot; }).sort((a, b) => b[1][0] - a[1][0] || b[1][1] - a[1][1]).slice(0, 10).map(([k, [n, l]]) => { const x = xs.find((z) => z.trang === k); return [`<a href="${esc(linkTrang(x))}" target="_blank" rel="noopener">${esc(tenTrang(x))}</a>`, n, l]; }))}</div>` : ""}
      <div class="panel" id="bc-thu"><h3>Sức khoẻ email, 30 ngày qua</h3><div class="cards">${o(gui, "thư gửi được")}${o(`${loi} (${pt(loi, tong)})`, "gửi lỗi")}${o(`${doi} (${pt(doi, gui)})`, "bị dội lại")}${o(`${rac} (${pt(rac, gui)})`, "bị báo thư rác")}${o(huy, "người huỷ nhận")}</div><p class="muted">${tot}</p></div>
      ${deals.length ? `<div class="panel"><h3>Chốt đơn</h3>${bang(["Cột", "Thẻ", "Giá trị"], cots.map((c) => { const d = deals.filter((x) => x.stage_id === c.id); return [esc(c.name), d.length, money(d.reduce((a, x) => a + Number(x.value || 0), 0))]; }))}<p class="muted">Chốt được ${thang} trên ${thang + thua} thẻ đã ngã ngũ (${pt(thang, thang + thua)}).</p></div>` : ""}`);
  }

  // ===== Hôm nay: danh sách ghim, tự xếp trang =====
  const KHOI = [["d-gap", "Cần làm ngay"], ["todo", "Các nút bắt đầu nhanh"], ["cards", "Bốn con số"], ["d-ghim", "Danh sách lưu đã ghim"], ["d-xem", "Khách vừa xem web"], ["dash", "Nhiệm vụ, lịch, khách mới"]], CON = [["d-viec", "Nhiệm vụ của tôi"], ["d-lich", "Lịch hẹn"], ["d-khach", "Khách mới nhất"], ["d-so", "Số liệu khác"]];
  async function homNay(main) {
    if (!co()) return; $(".dash", main).id = "dash"; $("#dash", main).insertAdjacentHTML("beforebegin", '<div class="panel" id="d-ghim" hidden></div><div class="panel" id="d-xem" hidden></div>'); $(".head", main).insertAdjacentHTML("beforeend", '<button class="btn sm" id="xep">Xếp lại trang này</button>');
    const xep = () => { const n = state.nha || {}, tt = [...(n.thu_tu || []).filter((k) => KHOI.some((x) => x[0] === k)), ...KHOI.map((x) => x[0]).filter((k) => !(n.thu_tu || []).includes(k))]; tt.forEach((k) => { const e = $("#" + k, main); if (e) main.append(e); }); [...KHOI, ...CON].forEach(([k]) => $("#" + k, main)?.classList.toggle("an-di", (n.an || []).includes(k))); return tt; };
    let tt = xep();
    $("#xep", main).addEventListener("click", () => {
      const an = new Set(state.nha?.an || []), d = ([k, t], keo) => `<div class="li ${keo ? "xep-d" : ""}" data-k="${k}">${keo ? '<button type="button" class="keo-tay" aria-label="Kéo đổi chỗ">⠿</button>' : ""}<label class="grow"><input type="checkbox" ${an.has(k) ? "" : "checked"} data-hien="${k}"> ${t}</label></div>`;
      let ds = [...tt]; const m = modal("Xếp lại trang Hôm nay", `<p class="muted">Kéo để đổi chỗ, bỏ tick để ẩn.</p><div id="xep-ds"></div><h4>Trong khối cuối</h4>${CON.map((x) => d(x)).join("")}`, async () => { const bo = $$("[data-hien]", m).filter((x) => !x.checked).map((x) => x.dataset.hien); state.nha = { thu_tu: ds, an: bo }; tt = xep(); const { error } = await sb.auth.updateUser({ data: { nha: state.nha } }); toast(error ? "Chưa lưu được, thử lại sau" : "Đã lưu", !!error); });
      const ve = () => { const c = new Map($$("#xep-ds [data-hien]", m).map((x) => [x.dataset.hien, x.checked])); $("#xep-ds", m).innerHTML = ds.map((k) => d(KHOI.find((x) => x[0] === k), true)).join(""); c.forEach((v, k) => { $(`[data-hien="${k}"]`, m).checked = v; }); }; ve(); window.keoXep($("#xep-ds", m), { item: ".xep-d", tay: ".keo-tay", xong: (a, z) => { window.doiCho(ds, a, z); ve(); } });
    });
    (async () => {
      const xs = (await napXem((q) => q.gte("cuoi", new Date(Date.now() - 2 * NGAY).toISOString()))).sort((a, b) => b.cuoi.localeCompare(a.cuoi)), ai = [...new Set(xs.map((x) => x.contact_id))].slice(0, 6); if (!ai.length) return;
      const ks = await must(sb.from("td_contacts").select("id, name, email, phone").in("id", ai).is("deleted_at", null)), g = $("#d-xem", main); if (!g || !ks.length) return;
      g.hidden = false; g.innerHTML = `<div class="ph"><h3>Khách vừa xem web</h3></div>${ai.map((id) => { const c = ks.find((k) => k.id === id), x = xs.find((z) => z.contact_id === id), n = xs.filter((z) => z.contact_id === id).length; return c ? `<a class="li" href="#/khach/${id}"><span class="grow">${esc(cname(c))}<small>${esc(tenTrang(x))}${n > 1 ? ` và ${n - 1} trang nữa` : ""}</small></span><span class="muted">${fmtDate(x.cuoi)}</span></a>` : ""; }).join("")}`;
    })().catch(console.error);
    const gh = (await kho.ds("loc")).filter((l) => l.ghim); if (!gh.length) return; const [{ ks }, fs] = await Promise.all([nap(), truong()]), DK = dieuKien(fs), g = $("#d-ghim", main); if (!g) return;
    g.hidden = false; g.innerHTML = `<div class="ph"><h3>Danh sách của tôi</h3><a href="#/danh-sach">Xem tất cả</a></div>${gh.map((l) => `<a class="li" href="#/danh-sach/${l.id}"><span class="grow">${esc(l.name)}</span><b>${loc(ks, l, DK).length}</b></a>`).join("")}`;
  }
  async function thungRac() { return co() ? (await kho.tat()).filter((r) => r.deleted_at && TEN_LOAI[r.content._loai]).sort((a, b) => b.deleted_at.localeCompare(a.deleted_at)).map((r) => ({ ...r, loai: TEN_LOAI[r.content._loai] })) : []; }

  return { b55, dinhKy, oKy, luuKy, _kySau: kySau, co, kho, truong, dien, danhSach, formUI, tuyChinh, hoSo, danhBa, oThem, luuRieng, nhapRieng, dsChienDich, trongChienDich, ctxCd, dotGui, baoCao, homNay, thungRac, thuHtml, hien, _loc: loc, _dk: dieuKien };
};
