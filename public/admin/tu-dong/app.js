/*
 * App Tự động — luuvantuan.com/admin/tu-dong/
 * Funnel + khách hàng + chuỗi email tự động + chatbot Messenger.
 * Đăng nhập dùng chung phiên với trang Quản trị (/admin/, khoá lưu "lvt-admin-auth"): email + mật khẩu + mã 2 lớp.
 * Đọc/ghi bảng td_* trực tiếp bằng supabase-js; Supabase chỉ cho qua khi là admin đủ 2 lớp (RLS public.td_admin()).
 * Việc cần máy chủ (gửi thư thử, trạng thái SMTP/chatbot) gọi hàm Supabase "tu-dong".
 */
(() => {
  "use strict";
  const SB_URL = "https://gncrtwkdjihtwyfnudxw.supabase.co";
  const SB_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImduY3J0d2tkamlodHd5Zm51ZHh3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYxMDc1MjcsImV4cCI6MjExMTY4MzUyN30.db7Cbd3BjPvZ2wIsCGtsZ8mW-HIe3nKZZbI1KD1nWcw";
  const FN = SB_URL + "/functions/v1/tu-dong";
  const SITE = location.origin;
  // Hai chế độ: /admin/tu-dong/ cho anh (chủ nền tảng, chung phiên với /admin), /app/ cho khách thuê.
  const MODE = location.pathname.startsWith("/app") ? "app" : "admin";
  const sb = supabase.createClient(SB_URL, SB_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, storageKey: MODE === "app" ? "lvt-app-auth" : "lvt-admin-auth" },
  });
  const state = { wsList: [], ws: null, isOwner: false };
  const W = () => state.ws?.id;

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  // Link đặt mật khẩu, xác nhận tài khoản nằm trong email: không bày khoá ra màn hình
  const cheKhoa = (s) => String(s ?? "").replace(/((?:kich-hoat\?t|[?&#](?:token|token_hash|code|access_token|refresh_token))=)[\w.~%-]{8,}/gi, "$1…");
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const app = $("#app");
  // Tên sản phẩm: tên chính + dòng "bởi luuvantuan.com" viết nhỏ, nghiêng, màu khác (css .bn/.by)
  const BRAND = `<span class="bn">Hệ Thống Marketing &amp; Chăm Sóc Khách Hàng Tự Động</span><em class="by">bởi luuvantuan.com</em>`;
  const fmtDate = (s) => (s ? new Date(s).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" }) : "");
  const slugify = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
  const money = (n) => (Math.round(Number(n) || 0)).toLocaleString("vi-VN") + "đ";
  const tagList = (s) => String(s || "").split(",").map((t) => t.trim()).filter(Boolean);
  // Mọi nhãn đang gắn cho khách, nhãn nhiều người đứng trước (mỗi lượt máy chủ trả tối đa 1000 dòng)
  async function nhanDangCo() {
    const dem = new Map();
    for (let i = 0; i < 20; i++) {
      const d = await must(sb.from("td_contacts").select("id, tags").eq("workspace_id", W()).is("deleted_at", null).order("id").range(i * 1000, i * 1000 + 999));
      d.forEach((c) => (c.tags || []).forEach((t) => dem.set(t, (dem.get(t) || 0) + 1)));
      if (d.length < 1000) break;
    }
    return [...dem].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "vi")).map(([t]) => t);
  }
  // Hàng nhãn bấm chọn dưới một ô nhãn. Ô chữ vẫn giữ giá trị nên gõ nhãn mới, nháp cũ đều chạy như trước
  // mot: ô chỉ nhận một nhãn, bấm nhãn khác là đổi sang nhãn đó
  async function chonNhan(inp, ds, mot) {
    inp.dataset.coNhan = 1; const doc = (v) => (mot ? [v.trim()].filter(Boolean) : tagList(v));
    const box = document.createElement("div"); box.className = "chips chon-nhan"; box.setAttribute("role", "group"); box.setAttribute("aria-label", "Nhãn đang có");
    (inp.closest(".row") || inp.closest("label")).after(box);
    try { ds = ds || await nhanDangCo(); } catch { return box.remove(); }
    const het = [...new Set([...ds, ...doc(inp.value)])]; // nhãn đã lưu mà giờ không còn khách nào mang vẫn hiện
    const ve = () => {
      const on = doc(inp.value);
      box.innerHTML = het.map((t) => `<button type="button" class="chip${on.includes(t) ? " on" : ""}" data-nhan="${esc(t)}" aria-pressed="${on.includes(t)}" ${inp.disabled ? "disabled" : ""}>${esc(t)}</button>`).join("") || `<small class="muted">Chưa khách nào có nhãn.</small>`;
    };
    ve(); inp.addEventListener("input", ve);
    box.addEventListener("click", (e) => {
      const t = e.target.closest("[data-nhan]")?.dataset.nhan; if (!t) return;
      const on = doc(inp.value); inp.value = (on.includes(t) ? on.filter((x) => x !== t) : mot ? [t] : [...on, t]).join(", ");
      ["input", "change"].forEach((k) => inp.dispatchEvent(new Event(k, { bubbles: true })));
      $$("[data-nhan]", box).find((x) => x.dataset.nhan === t)?.focus();
    });
  }
  // Ô nào có data-nhan1 (một nhãn) hay data-nhans (nhiều nhãn): bấm vào ô là hiện hàng nhãn, gồm cả nhãn của các Funnel
  document.addEventListener("focusin", async (e) => {
    const o = e.target; if (!o.matches?.("[data-nhan1],[data-nhans]") || o.dataset.coNhan || !state.ws) return;
    o.dataset.coNhan = 1;
    const [a, f] = await Promise.all([nhanDangCo(), must(sb.from("td_funnels").select("slug, tag").eq("workspace_id", W()).is("deleted_at", null))]).catch(() => [[], []]);
    if (o.isConnected) chonNhan(o, [...new Set([...a, ...f.flatMap((x) => [...tagList(x.tag), "pheu:" + x.slug])])], !("nhans" in o.dataset));
  });

  function toast(msg, bad = false) {
    const t = document.createElement("div");
    t.className = "toast" + (bad ? " bad" : "");
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 3200);
  }
  async function must(p) {
    const { data, error } = await p;
    if (error) { toast(error.message, true); throw error; }
    return data;
  }
  async function fn(kind, body = {}) {
    const { data: s } = await sb.auth.getSession();
    const r = await fetch(FN + "/quan-tri", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + (s.session?.access_token || "") },
      body: JSON.stringify({ kind, workspace_id: W(), ...body }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || "Lỗi " + r.status);
    return j;
  }

  // ===== Đăng nhập =====
  async function boot() {
    // Link "Đặt mật khẩu" trong thư (sau khi mua gói hoặc quên mật khẩu): đăng nhập bằng mã một lần rồi bắt đặt mật khẩu
    if (MODE === "app" && location.hash.startsWith("#/kich-hoat")) {
      const t = new URLSearchParams(location.hash.split("?")[1] || "").get("t") || "";
      history.replaceState(null, "", location.pathname);
      const { error } = await sb.auth.verifyOtp({ token_hash: t, type: "recovery" });
      if (error) { forgotForm("Link này đã hết hạn hoặc đã dùng (mỗi link chỉ dùng được một lần, trong 1 giờ). Nhập email để nhận link mới."); return; }
      return changePassword(true);
    }
    const { data: s } = await sb.auth.getSession();
    if (!s.session) return MODE === "app" ? loginForm() : needLogin("Anh chưa đăng nhập.");
    state.uid = s.session.user.id; state.tat = s.session.user.user_metadata?.menu || {}; state.nha = s.session.user.user_metadata?.nha || {};
    const { data: aal } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal?.nextLevel === "aal2" && aal?.currentLevel !== "aal2") {
      return MODE === "app" ? mfaForm() : needLogin("Cần nhập mã Google Authenticator ở trang Quản trị.");
    }
    if (MODE === "admin") {
      const { data: ok } = await sb.rpc("is_admin");
      if (!ok || aal?.currentLevel !== "aal2") return needLogin("Tài khoản này không có quyền quản trị.");
      state.isOwner = true;
      state.wsList = (await sb.rpc("td_nen_tang")).data || [];
    } else {
      state.wsList = (await sb.rpc("td_my_workspaces")).data || [];
      const live = state.wsList.filter((w) => w.status === "hoat-dong" && (!w.expires_at || new Date(w.expires_at) > new Date()));
      if (!state.wsList.length) return blocked("Tài khoản này chưa được cấp không gian làm việc.");
      if (!live.length) {
        const exp = state.wsList.filter((w) => w.status === "hoat-dong" && w.role === "chu");
        if (!exp.length) return blocked("Gói của bạn đã hết hạn hoặc đang tạm khoá. Liên hệ Lưu Văn Tuấn để gia hạn.");
        app.innerHTML = `<div class="login wide"><h1>⚡ ${BRAND}</h1><p>Gói của shop đã hết hạn. Dữ liệu vẫn giữ nguyên; gia hạn xong là dùng lại ngay.</p><div id="rn"></div><p><button class="btn" id="out">Đăng xuất</button></p></div>`;
        $("#out").addEventListener("click", async () => { await sb.auth.signOut(); location.reload(); });
        return renewForm($("#rn"), exp);
      }
      state.wsList = live;
      const { data: u } = await sb.auth.getUser();
      if (u.user?.user_metadata?.must_change) return changePassword(true);
    }
    const saved = Number(localStorage.getItem("td-ws-" + MODE));
    state.ws = state.wsList.find((w) => w.id === saved) || state.wsList[0];
    window.addEventListener("hashchange", route);
    if (!location.hash) history.replaceState(null, "", "#/khach"); // mở app là vào danh bạ
    route();
    helpWidget();
    // menu vừa sửa ở máy khác: phiên đăng nhập cũ chưa biết, hỏi lại rồi vẽ lại
    sb.auth.getUser().then(({ data }) => { const m = data?.user?.user_metadata?.menu; if (m && JSON.stringify(m) !== JSON.stringify(state.tat)) { state.tat = m; state.drawMenu?.(); } }).catch(() => {});
  }
  function needLogin(why) {
    app.innerHTML = `<div class="login"><h1>⚡ ${BRAND}</h1><p>${esc(why)}</p>
      <p>Đăng nhập ở trang Quản trị (email, mật khẩu, mã 2 lớp), xong quay lại trang này là vào được.</p>
      <p><a class="btn primary" href="/admin/">Mở trang Quản trị</a> <a class="btn" href="/admin/tu-dong/">Tải lại</a></p></div>`;
  }
  // Gia hạn gói: chọn gói, số tháng, tạo mã QR; SePay báo tiền vào là tự cộng ngày
  async function renewForm(box, wsList) {
    const prices = (await sb.from("td_plan_prices").select("plan, name, price_month").eq("active", true).gt("price_month", 0).order("price_month")).data || [];
    if (!prices.length) { box.innerHTML = `<p class="muted">Hiện chưa mở gia hạn trực tuyến. Liên hệ Lưu Văn Tuấn để gia hạn.</p>`; return; }
    box.innerHTML = `<form class="panel" id="rf">
      ${wsList.length > 1 ? `<label class="f">Shop<select name="ws">${wsList.map((w) => `<option value="${w.id}">${esc(w.name)}</option>`).join("")}</select></label>` : `<input type="hidden" name="ws" value="${wsList[0].id}"><p>Shop: <b>${esc(wsList[0].name)}</b>${wsList[0].expires_at ? ` · hạn hiện tại ${fmtDate(wsList[0].expires_at)}` : ""}</p>`}
      <div class="row"><label class="f grow">Gói<select name="plan">${prices.map((p) => `<option value="${p.plan}" data-p="${p.price_month}" ${p.plan === wsList[0].plan ? "selected" : ""}>${esc(p.name)} (${money(p.price_month)}/tháng)</option>`).join("")}</select></label>
        <label class="f">Số tháng<select name="months">${[1, 3, 6, 12].map((m) => `<option value="${m}">${m} tháng</option>`).join("")}</select></label></div>
      <p>Tổng: <b id="tot"></b></p><button class="btn primary">Tạo mã QR chuyển khoản</button></form><div id="qr"></div>`;
    const f = $("#rf", box);
    const tot = () => { const o = f.elements.plan.selectedOptions[0]; $("#tot", box).textContent = money(Number(o.dataset.p) * Number(f.elements.months.value)); };
    tot(); f.addEventListener("change", tot);
    f.addEventListener("submit", async (e) => {
      e.preventDefault();
      const { data: ss } = await sb.auth.getSession();
      const r = await fetch(FN + "/gia-han", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + (ss.session?.access_token || "") },
        body: JSON.stringify({ workspace_id: Number(f.elements.ws.value), plan: f.elements.plan.value, months: Number(f.elements.months.value) }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) return toast(j.error || "Chưa tạo được đơn", true);
      $("#qr", box).innerHTML = `<div class="panel"><p>Quét mã bằng app ngân hàng, giữ nguyên số tiền và nội dung <b>${esc(j.code)}</b>. Tiền vào là hệ thống tự gia hạn và gửi thư báo, thường trong vài phút.</p>
        <img alt="Mã QR" width="240" height="240" src="https://img.vietqr.io/image/${encodeURIComponent(j.pay.bank_id)}-${encodeURIComponent(j.pay.account)}-compact2.png?amount=${j.amount}&addInfo=${encodeURIComponent(j.code)}&accountName=${encodeURIComponent(j.pay.holder)}">
        <p>Số tiền: <b>${money(j.amount)}</b> · Nội dung: <b>${esc(j.code)}</b> · Số tài khoản: <b>${esc(j.pay.account)}</b></p>
        <button class="btn" onclick="location.reload()">Tôi đã chuyển, tải lại</button></div>`;
    });
  }
  async function renewPage() {
    const main = shell("", `<h1>Gia hạn gói</h1><div id="rn">Đang tải…</div>`);
    const mine = state.wsList.filter((w) => w.id === W());
    if (MODE === "admin" || state.ws?.role !== "chu") return ($("#rn", main).innerHTML = `<p class="muted">Chỉ chủ shop gia hạn ở đây.</p>`);
    renewForm($("#rn", main), mine);
  }
  function blocked(why) {
    app.innerHTML = `<div class="login"><h1>⚡ ${BRAND}</h1><p>${esc(why)}</p><p><button class="btn" id="out">Đăng xuất</button></p></div>`;
    $("#out").addEventListener("click", async () => { await sb.auth.signOut(); location.reload(); });
  }
  function loginForm(msg = "") {
    app.innerHTML = `<form class="login" id="lf"><h1>⚡ ${BRAND}</h1><p class="muted">Đăng nhập không gian làm việc của bạn</p>
      <label class="f">Email<input name="email" type="email" autocomplete="username" required></label>
      <label class="f">Mật khẩu<input name="pw" type="password" autocomplete="current-password" required></label>
      <p class="err">${esc(msg)}</p><button class="btn primary">Đăng nhập</button>
      <p><a href="#" id="forgot">Quên mật khẩu?</a></p>
      <p class="muted">Chưa có tài khoản? Liên hệ Lưu Văn Tuấn để được cấp.</p></form>`;
    $("#forgot").addEventListener("click", (e) => { e.preventDefault(); forgotForm(); });
    $("#lf").addEventListener("submit", async (e) => {
      e.preventDefault();
      const { error } = await sb.auth.signInWithPassword({ email: e.target.email.value.trim(), password: e.target.pw.value });
      if (error) return loginForm("Email hoặc mật khẩu chưa đúng.");
      boot();
    });
  }
  function forgotForm(note = "") {
    app.innerHTML = `<form class="login" id="ff"><h1>Quên mật khẩu</h1>${note ? `<p class="err">${esc(note)}</p>` : ""}<p class="muted">Nhập email đăng nhập, chúng tôi gửi link đặt mật khẩu mới vào email đó. Chỉ bấm một lần và dùng link trong thư <b>mới nhất</b>.</p>
      <label class="f">Email<input name="email" type="email" autocomplete="username" required></label>
      <p class="err" id="fe"></p><button class="btn primary">Gửi link</button> <a href="#" id="back">Quay lại</a></form>`;
    $("#back").addEventListener("click", (e) => { e.preventDefault(); loginForm(); });
    let sending = false;
    $("#ff").addEventListener("submit", async (e) => {
      e.preventDefault();
      if (sending) return;
      sending = true; const sb0 = $("#ff button.primary"); if (sb0) { sb0.disabled = true; sb0.textContent = "Đang gửi…"; }
      const email = $("[name=email]", e.target).value.trim();
      try { await fetch(SB_URL + "/functions/v1/dung-thu/quen-mat-khau", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) }); } catch (_) { /* vẫn báo như nhau */ }
      app.innerHTML = `<div class="login"><h1>Đã gửi</h1><p>Nếu email này có tài khoản, bạn sẽ nhận link đặt mật khẩu trong vài phút. Nhớ xem cả thư mục Spam.</p><p><a class="btn" href="/app/">Về trang đăng nhập</a></p></div>`;
    });
  }
  async function mfaForm(msg = "") {
    const { data: f } = await sb.auth.mfa.listFactors();
    const factor = (f?.totp || [])[0];
    app.innerHTML = `<form class="login" id="mf"><h1>⚡ ${BRAND}</h1><p>Nhập mã 6 số trong Google Authenticator</p>
      <label class="f"><input name="code" inputmode="numeric" maxlength="6" autocomplete="one-time-code" required></label>
      <p class="err">${esc(msg)}</p><button class="btn primary">Xác nhận</button></form>`;
    $("#mf").addEventListener("submit", async (e) => {
      e.preventDefault();
      const { error } = await sb.auth.mfa.challengeAndVerify({ factorId: factor?.id, code: e.target.code.value.replace(/\D/g, "") });
      if (error) return mfaForm("Mã chưa đúng.");
      boot();
    });
  }
  function changePassword(first) {
    app.innerHTML = `<form class="login" id="pf"><h1>Đặt mật khẩu mới</h1>
      ${first ? '<p class="muted">Bạn đang dùng mật khẩu tạm. Đặt mật khẩu của riêng bạn để tiếp tục.</p>' : ""}
      <label class="f">Mật khẩu mới (ít nhất 10 ký tự)<input name="pw" type="password" minlength="10" autocomplete="new-password" required></label>
      <label class="f">Nhập lại<input name="pw2" type="password" minlength="10" autocomplete="new-password" required></label>
      <p class="err" id="pe"></p><button class="btn primary">Lưu mật khẩu</button>
      ${first ? "" : ' <a class="btn" href="#/">Huỷ</a>'}</form>`;
    $("#pf").addEventListener("submit", async (e) => {
      e.preventDefault();
      if (e.target.pw.value !== e.target.pw2.value) return ($("#pe").textContent = "Hai lần nhập chưa khớp.");
      const { error } = await sb.auth.updateUser({ password: e.target.pw.value, data: { must_change: false } });
      if (error) return ($("#pe").textContent = error.message);
      toast("Đã đổi mật khẩu");
      if (first) boot(); else location.hash = "#/";
    });
  }

  // ===== Khung trang =====
  // Menu kiểu Infusionsoft: một nút Menu ở trên cùng xổ bảng nhiều cột; hàng dưới là các mục của phân hệ đang mở.
  const ICON = { find: '<circle cx="11" cy="11" r="6"/><path d="M16 16l4 4"/>', plus: '<path d="M12 5v14M5 12h14"/>', down: '<path d="M6 9l6 6 6-6"/>' };
  const ic = (n) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>`;
  const NAV = [
    ["Của tôi", [["", "Hôm nay"], ["viec", "Nhiệm vụ"], ["lich", "Lịch hẹn"], ["hop-thu", "Hộp thư"], ["huong-dan", "Hướng dẫn"]]],
    ["CRM", [["khach", "Danh bạ"], ["danh-sach", "Danh sách lưu"], ["form", "Form điền hộ"], ["chot-don", "Chốt đơn"], ["ctv", "Cộng tác viên"]]],
    ["Marketing", [["tu-dong", "Chiến dịch"], ["pheu", "Funnel"], ["hang-loat", "Gửi hàng loạt"], ["bot", "Chatbot"], ["mau", "Thư viện mẫu"]]],
    ["Bán hàng", [["don", "Đơn hàng"], ["dinh-ky", "Đơn định kỳ"], ["san-pham", "Sản phẩm"], ["bao-gia", "Báo giá"], ["ma-giam-gia", "Mã giảm giá"], ["bao-cao", "Báo cáo"]]],
    ["Quản trị", [["cai-dat", "Cài đặt shop"], ["tuy-chinh", "Tuỳ chỉnh"], ["ket-noi", "Kết nối"], ["tai-khoan", "Tài khoản"], ["thung-rac", "Thùng rác"]]],
  ];
  // Anh thôi cho thuê phần mềm (24/12/2026): ẩn mọi thứ dành cho khách thuê. Đổi thành true là hiện lại.
  const CHO_THUE = false;
  const OWNER_NAV = [["nen-tang", "Khách thuê"], ["ho-tro", "Hỗ trợ khách"]];
  const RIENG_ANH = ["danh-sach", "form", "tuy-chinh", "dinh-ky"]; // keap.js, chỉ có ở trang của anh
  const navGoc = () => {
    const goc = keap.co() ? NAV : NAV.map((g) => [g[0], g[1].filter((x) => !RIENG_ANH.includes(x[0]))]);
    return state.isOwner && CHO_THUE ? goc.map((g) => (g[0] === "Quản trị" ? [g[0], [...g[1], ...OWNER_NAV]] : g)) : goc;
  };
  // Lối tắt anh tự kéo trong menu: { "Của tôi": ["don"], ... }. Mục gốc luôn ở yên cột của nó, lối tắt chỉ là thêm chỗ bấm.
  // Lưu theo tài khoản (user_metadata.menu) nên máy nào đăng nhập cũng thấy như nhau.
  const tatOf = (g) => { const x = state.tat?.[g]; return Array.isArray(x) ? x : []; };
  const navItems = () => {
    const goc = navGoc(), all = new Map(goc.flatMap((g) => g[1]).map((x) => [x[0], x[1]]));
    return goc.map(([g, l]) => [g, [...l, ...[...new Set(tatOf(g))].filter((h) => all.has(h) && !l.some((x) => x[0] === h)).map((h) => [h, all.get(h), true])]]);
  };
  const wsPicker = () => state.wsList.length > 1
    ? `<select id="wsPick" class="ws-pick">${state.wsList.map((w) => `<option value="${w.id}" ${w.id === W() ? "selected" : ""}>${esc(w.name)}</option>`).join("")}</select>`
    : `<div class="ws-name">${esc(state.ws?.name || "")}</div>`;
  const initials = (t) => (String(t || "").trim().split(/\s+/).slice(-2).map((x) => [...x][0]).join("") || "?").toUpperCase();
  function shell(active, inner) {
    if (active === "email") active = "tu-dong"; // loạt thư là một phần của chiến dịch
    const link = ([h, t]) => `<a href="#/${h}" ${h === active ? 'class="on" aria-current="page"' : ""}>${t}</a>`;
    const cols = () => navItems().map(([g, l]) => `<div class="mcol" data-g="${g}"><h4>${g}</h4>${l.map((x) => `<span class="mi ${x[2] ? "sc" : ""}" data-h="${x[0]}">${link(x).replace("<a ", '<a draggable="true" ')}${x[2] ? `<button type="button" data-rm aria-label="Bỏ lối tắt ${x[1]}" title="Bỏ lối tắt">×</button>` : ""}</span>`).join("")}</div>`).join("");
    const sub = () => {
      const has = (g) => g && g[1].some(([h]) => h === active), all = navItems();
      // vào từ nhóm nào thì nhóm đó sáng; không thì theo nhóm gốc
      const goc = navGoc().find(has), cur = [all.find((g) => g[0] === state.grp)].find(has) || all.find((g) => g[0] === goc?.[0]) || all[0];
      return `${all.map((g) => `<span class="grp"><button type="button" aria-expanded="false" class="${g === cur ? "on" : ""}">${g[0]}${ic("down")}</button><span class="drop" data-g="${g[0]}" hidden>${g[1].map(link).join("")}</span></span>`).join("")}`;
    };
    app.innerHTML = `<div class="layout"><header class="topbar">
        <div class="mm"><button type="button" class="mbtn" id="mmBtn" aria-expanded="false" aria-controls="mmBox">Menu${ic("down")}</button>
          <nav class="mega" id="mmBox" aria-label="Menu chính" hidden><div class="mcols">${cols()}</div>
            <div class="mfoot"><span class="mtip">Kéo một mục sang cột khác để thêm lối tắt. Mục gốc vẫn ở chỗ cũ.</span>${MODE === "admin" ? '<a href="/admin/">← Quản trị chính</a>' : '<a href="#/mat-khau">Đổi mật khẩu</a><a href="#" id="logout">Đăng xuất</a>'}</div></nav></div>
        <a class="brand" href="#/khach">${BRAND}</a>
        <div class="gs">${ic("find")}<input id="gs" type="search" placeholder="Tìm khách hoặc mở một mục" aria-label="Tìm khách hoặc mở một mục" autocomplete="off"><div class="drop" id="gsr" hidden></div></div>
        <div class="qa"><button type="button" class="btn primary" id="qaBtn" aria-expanded="false" aria-controls="qaMenu">${ic("plus")}Thêm</button><div class="drop" id="qaMenu" hidden></div></div>
        ${wsPicker()}
      </header><nav class="subnav" aria-label="Các mục">${sub()}</nav>
      <section class="main" id="main">${inner}</section></div>`;
    $("#wsPick")?.addEventListener("change", (e) => {
      state.ws = state.wsList.find((w) => w.id === Number(e.target.value));
      localStorage.setItem("td-ws-" + MODE, String(W()));
      location.hash = "#/"; route();
    });
    $("#logout")?.addEventListener("click", async (e) => { e.preventDefault(); await sb.auth.signOut(); location.reload(); });
    bindTop();
    bindKeo(() => { $(".mcols").innerHTML = cols(); $(".subnav").innerHTML = sub(); });
    return $("#main");
  }

  function bindKeo(draw) {
    const mx = $("#mmBox"), clear = () => $$(".mcol.over", mx).forEach((x) => x.classList.remove("over"));
    state.drawMenu = draw;
    const put = (g, l) => { state.tat = { ...(state.tat || {}), [g]: l }; };
    const save = async () => {
      draw();
      try { const { error } = await sb.auth.updateUser({ data: { menu: state.tat } }); if (error) throw error; }
      catch (_) { toast("Chưa lưu được menu, thử lại sau", true); }
    };
    // Năm nhóm chính nằm sẵn trên thanh mục, bấm là xổ
    const sn = $(".subnav"), dong = (tru) => $$(".grp", sn).forEach((x) => { if (x === tru) return; $(".drop", x).hidden = true; $("button", x).setAttribute("aria-expanded", "false"); });
    sn.addEventListener("click", (e) => {
      const b = e.target.closest(".grp>button"), a = e.target.closest(".drop a");
      if (a) { state.grp = a.parentElement.dataset.g; dong(); return; }
      if (!b) return;
      const g = b.parentElement, d = $(".drop", g); dong(g);
      d.hidden = !d.hidden; b.setAttribute("aria-expanded", String(!d.hidden));
    });
    sn.addEventListener("keydown", (e) => { if (e.key === "Escape") { const g = e.target.closest(".grp"); dong(); $("button", g || sn)?.focus(); } });
    state.dongNhom = dong;
    let keo = null;
    mx.addEventListener("dragstart", (e) => {
      const m = e.target.closest?.(".mi"); if (!m) return;
      keo = { h: m.dataset.h, g: m.closest(".mcol").dataset.g, sc: m.classList.contains("sc") };
      e.dataTransfer.setData("text/plain", keo.h); e.dataTransfer.effectAllowed = "copyMove";
    });
    for (const ev of ["dragenter", "dragover"]) mx.addEventListener(ev, (e) => {
      if (!keo) return; const c = (e.target.closest ? e.target : e.target.parentElement).closest(".mcol"); clear();
      if (c && c.dataset.g !== keo.g) { e.preventDefault(); c.classList.add("over"); }
    });
    mx.addEventListener("dragend", () => { keo = null; clear(); });
    mx.addEventListener("drop", (e) => {
      const c = e.target.closest(".mcol"); if (!keo || !c) return;
      e.preventDefault(); clear();
      const { h, g, sc } = keo, to = c.dataset.g; keo = null;
      if (to === g) return;
      const co = navItems().find((x) => x[0] === to)[1].some((x) => x[0] === h);
      if (co && !sc) return toast(`Cột "${to}" đã có mục này rồi`);
      if (sc) put(g, tatOf(g).filter((x) => x !== h)); // kéo lối tắt đi thì nó rời cột cũ
      if (!co) put(to, [...tatOf(to), h]);
      setTimeout(save, 30); // đợi trình duyệt thả xong mới vẽ lại, không thì lần kéo sau bị hỏng
    });
    mx.addEventListener("click", (e) => {
      const m = e.target.closest(".mi"); if (!m) return;
      const g = m.closest(".mcol").dataset.g;
      if (e.target.matches("[data-rm]")) { e.stopPropagation(); put(g, tatOf(g).filter((x) => x !== m.dataset.h)); save(); }
      else state.grp = g;
    });
  }

  // Thanh trên: tìm khách ở mọi trang và nút "Thêm" nhanh
  const QUICK = [
    ["Đơn hàng", () => orderForm()],
    ["Khách hàng", () => addContact()],
    ["Ghi chú cho khách", async () => { const c = await pickContact("Ghi chú cho khách nào?"); if (c) noteForm(c); }],
    ["Nhiệm vụ", () => taskForm()],
    ["Form điền hộ", () => { location.hash = "#/form"; }],
    ["Báo giá", () => newQuote({})],
    ["Trang thu khách / bán hàng", () => newFunnel()],
    ["Chiến dịch", () => newCampaign()],
  ];
  const plain = (t) => slugify(t).replace(/-/g, " ");
  function bindTop() {
    const inp = $("#gs"), box = $("#gsr"), btn = $("#qaBtn"), menu = $("#qaMenu");
    const mb = $("#mmBtn"), mx = $("#mmBox"), openMega = (on) => { mx.hidden = !on; mb.setAttribute("aria-expanded", String(on)); };
    mb.addEventListener("click", () => openMega(mx.hidden));
    mx.addEventListener("click", (e) => { if (e.target.closest("a")) openMega(false); });
    const openMenu = (on) => { menu.hidden = !on; btn.setAttribute("aria-expanded", String(on)); };
    menu.innerHTML = QUICK.map(([t], i) => `<button type="button" data-q="${i}">${t}</button>`).join("");
    btn.addEventListener("click", () => { openMenu(menu.hidden); if (!menu.hidden) $("button", menu).focus(); });
    menu.addEventListener("click", (e) => { const q = e.target.dataset.q; if (q === undefined) return; openMenu(false); Promise.resolve(QUICK[q][1]()).catch((err) => console.error(err)); });
    let timer, seq = 0;
    const find = async () => {
      const raw = inp.value.trim(), my = ++seq;
      if (raw.length < 2) { box.hidden = true; return; }
      const q = raw.replace(/[%,()]/g, " ");
      const pages = navGoc().flatMap((g) => g[1]).filter(([, t]) => plain(t).includes(plain(raw))).slice(0, 4);
      const { data } = await sb.from("td_contacts").select("id, name, email, phone").eq("workspace_id", W()).is("deleted_at", null).or(`name.ilike.%${q}%,phone.ilike.%${q}%,email.ilike.%${q}%`).limit(6);
      if (my !== seq || !box.isConnected) return;
      box.innerHTML = (data || []).map((c) => `<a href="#/khach/${c.id}"><b>${esc(cname(c))}</b><small>${esc([c.phone, c.email].filter(Boolean).join(" · "))}</small></a>`).join("")
        + pages.map(([h, t]) => `<a href="#/${h}">Mở ${t}</a>`).join("") || '<p class="muted">Không thấy khách hay mục nào.</p>';
      box.hidden = false;
    };
    inp.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(find, 250); });
    inp.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && inp.value.trim()) location.hash = "#/khach?s=" + encodeURIComponent(inp.value.trim());
      if (e.key === "ArrowDown") { e.preventDefault(); $("a", box)?.focus(); }
    });
    $(".topbar").addEventListener("keydown", (e) => { if (e.key === "Escape") { box.hidden = true; if (!mx.hidden) { openMega(false); mb.focus(); } if (!menu.hidden) { openMenu(false); btn.focus(); } } });
  }
  document.addEventListener("click", (e) => {
    if (!e.target.closest?.(".subnav .grp")) state.dongNhom?.();
    if (!e.target.closest?.(".gs") && $("#gsr")) $("#gsr").hidden = true;
    if (!e.target.closest?.(".mm") && $("#mmBox")) { $("#mmBox").hidden = true; $("#mmBtn").setAttribute("aria-expanded", "false"); }
    if (!e.target.closest?.(".qa") && $("#qaMenu")) { $("#qaMenu").hidden = true; $("#qaBtn").setAttribute("aria-expanded", "false"); }
  });
  function noteForm(c) {
    modal("Ghi chú cho " + cname(c), `<label class="f">Nội dung<textarea name="body" rows="4" required maxlength="4000"></textarea></label>`, async (m) => {
      const body = $("[name=body]", m).value.trim();
      if (!body) return false;
      await must(sb.from("td_notes").insert({ workspace_id: W(), contact_id: c.id, body, pinned: false }));
      toast("Đã thêm ghi chú"); route();
    });
  }

  function route() {
    document.body.classList.remove("vb-full", "vb-camp");
    const [, a = "", b = "", c = ""] = location.hash.split("?")[0].split("/");
    const go = { "": overview, pheu: b ? () => funnelEdit(b, c) : funnels, "so-do": b ? () => funnelMap(b) : funnels, khach: b ? () => contactView(b) : contacts, email: b ? () => seqEdit(b) : sequences, bot: () => botUI.bot(b), "tu-dong": b ? () => campaignEdit(b) : campaigns, don: orders, "san-pham": b === "trang" && ["chu-nen-tang"].includes(state.ws?.plan) ? () => cuaHangUI.trang() : products, "cai-dat": settings, "bao-cao": report, "hang-loat": b ? () => bcEdit(b) : broadcasts, "ket-noi": connections, "gia-han": renewPage, "ma-giam-gia": coupons, "chot-don": deals, viec: tasks, "hop-thu": () => inbox(b), "bao-gia": b ? () => quoteEdit(b) : quotes, ctv: affiliates, lich: bookings, "tai-khoan": account, "thung-rac": trash, mau: b ? () => templateView(b) : templates, "huong-dan": guide, "nen-tang": state.isOwner ? platform : overview, "ho-tro": state.isOwner ? supportDesk : overview, "mat-khau": async () => changePassword(false), "danh-sach": () => keap.danhSach(b), form: () => keap.formUI(b), "dinh-ky": () => keap.dinhKy(), "tuy-chinh": () => keap.tuyChinh(b) }[a] || overview;
    go().catch((e) => { console.error(e); });
  }

  // ===== Trang chủ =====
  // Mỗi ô là một việc, bấm là vào làm luôn, không phải nhớ nó nằm ở mục nào
  const TODO = [
    ["Gửi email cho một khách", "Chọn khách rồi viết thư", async () => { const p = await pickContact("Gửi email cho ai?"); if (p) mailForm(await must(sb.from("td_contacts").select("*").eq("id", p.id).single())); }],
    ["Gửi email cho nhiều khách", "Một thư gửi cả nhóm đã đồng ý nhận", () => { location.hash = "#/hang-loat"; }],
    ["Thêm khách", "Lưu tên, số điện thoại, email", () => addContact()],
    ["Lên đơn cho khách", "Dán tin nhắn chốt đơn, máy tự điền", () => orderForm()],
    ["Bán một món hàng", "Tạo trang có nút đặt hàng", () => newFunnel(null, "ban")],
    ["Cho máy tự chăm khách", "Tự gửi thư, tự nhắc trả tiền", () => newCampaign()],
    ["Xem đơn hàng", "Đóng gói, giao, thu tiền", () => { location.hash = "#/don"; }],
  ];
  // "Cần làm ngay": gom khách và đơn đang đợi anh vào một chỗ, mỗi dòng một nút. Chỉ đọc dữ liệu có sẵn, làm xong thì dòng tự mất.
  // Khách hỏi thăm sau khi giao không nằm ở đây: chiến dịch đã đưa việc đó vào Nhiệm vụ.
  function canLam(inbox, orders, gioDo) {
    const gio = (t) => (Date.now() - new Date(t)) / 36e5, lau = (t) => { const h = gio(t); return h < 1 ? "vừa xong" : h < 24 ? `${Math.floor(h)} giờ` : `${Math.floor(h / 24)} ngày`; };
    const L = [], ten = (o) => `${o.name || o.phone || "Khách"}, ${money(o.amount)}`;
    for (const m of inbox || []) if (m.last_dir === "vao" && m.status === "mo") L.push({ h: 0, t: m.last_at, a: `Trả lời ${cname(m)}`, b: cheKhoa(m.last_text), nut: "Trả lời", href: `#/hop-thu/${m.contact_id}` });
    for (const o of orders || []) {
      const cho = o.status === "cho-thanh-toan", don = `#/don?s=${encodeURIComponent(o.code)}`;
      if (["cho", "chuan-bi"].includes(o.ship_status) && (!cho || o.pay_method === "cod")) L.push({ h: 1, t: o.paid_at || o.created_at, a: `Gửi hàng cho ${ten(o)}`, b: o.product, nut: "Mở đơn", href: don });
      else if (cho && o.pay_method !== "cod" && gio(o.created_at) >= 2 && gio(o.created_at) < 168) L.push({ h: 2, t: o.created_at, a: `Nhắc chuyển khoản: ${ten(o)}`, b: o.product, nut: "Nhắc", o });
      else if (o.ship_status === "dang-giao" && o.shipped_at && gio(o.shipped_at) >= 168) L.push({ h: 3, t: o.shipped_at, a: `Hỏi bên giao đơn của ${ten(o)}`, b: "Gửi hơn 7 ngày chưa báo đã giao", nut: "Mở đơn", href: don });
    }
    for (const g of gioDo || []) L.push({ h: 2, t: g.updated_at, a: `${g.thu ? "[Thử] " : ""}Chưa đặt xong: ${ten(g)}`, b: g.items.map((i) => `${i.n} x ${i.qty}`).join(", "), nut: "Nhắn", g });
    return L.sort((a, b) => a.h - b.h || new Date(a.t) - new Date(b.t)).map((x) => ({ ...x, lau: lau(x.t), tre: gio(x.t) >= 24 }));
  }
  function veCanLam(box, L, het = false) {
    box.hidden = !L.length; if (!L.length) return;
    box.innerHTML = `<div class="ph"><h3>Cần làm ngay (${L.length})</h3></div>` + (het ? L : L.slice(0, 6)).map((x, i) => `<div class="li"><span class="grow">${esc(x.a)}<small>${esc(String(x.b).slice(0, 80))}</small></span><small class="${x.tre ? "late" : ""}">${x.lau}</small>${x.href ? `<a class="btn sm" href="${x.href}">${x.nut}</a>` : `<button type="button" class="btn sm" data-i="${i}">${x.nut}</button>`}</div>`).join("") + (!het && L.length > 6 ? `<button type="button" class="btn sm" data-het>Xem thêm ${L.length - 6} việc</button>` : "");
    box.onclick = (e) => { const x = L[e.target.dataset.i]; if (x) x.g ? nhanGio(x.g) : nhanForm(x.o); else if ("het" in e.target.dataset) veCanLam(box, L, true); };
  }
  async function overview() {
    const ws = state.ws || {}, id = W();
    const main = shell("", `<div class="head"><div><h1>Bạn muốn làm gì?</h1>${MODE === "app" ? `<p class="muted">Gói ${esc(ws.plan)} · ${ws.max_contacts} khách · ${ws.max_funnels} funnel${ws.expires_at ? " · hết hạn " + fmtDate(ws.expires_at) : ""}${ws.role === "chu" && ws.plan !== "chu-nen-tang" ? ' · <a href="#/gia-han">Gia hạn</a>' : ""}</p>` : ""}</div></div>
      <div class="panel" id="d-gap" hidden></div><div class="todo" id="todo">${TODO.map(([t, d], i) => `<button type="button" data-do="${i}"><b>${t}</b><small>${d}</small></button>`).join("")}</div>
      <div class="kpis" id="cards">Đang tải…</div><div class="dash"><div><div class="panel" id="d-viec" hidden></div><div class="panel" id="d-lich" hidden></div><div class="panel" id="d-khach"></div></div><div><div id="d-bd"></div><details class="panel" id="d-so"></details></div></div>`);
    keap.homNay(main).catch(console.error);
    $("#todo").addEventListener("click", (e) => { const b = e.target.closest("[data-do]"); if (b) Promise.resolve(TODO[b.dataset.do][2]()).catch((err) => console.error(err)); });
    const soft = async (p) => { const { data, error } = await p; return error ? null : data; };
    const [d0, tk, bk, ct, cp, pg, chs, wi, st, ib, od, gd] = await Promise.all([
      soft(sb.rpc("td_tong_quan", { p_ws: id })),
      soft(sb.from("td_tasks").select("id, title, status, due_at, td_contacts(id, name, email, phone)").eq("workspace_id", id).eq("assignee", state.uid).is("deleted_at", null).neq("status", "xong").order("due_at", { ascending: true, nullsFirst: false }).limit(6)),
      soft(sb.from("td_bookings").select("id, start_at, name, contact_id").eq("workspace_id", id).eq("status", "dat").gte("start_at", new Date().toISOString()).order("start_at").limit(5)),
      soft(sb.from("td_contacts").select("id, name, email, phone, source, status, created_at").eq("workspace_id", id).is("deleted_at", null).order("created_at", { ascending: false }).limit(5)),
      soft(sb.from("td_campaigns").select("id, active").eq("workspace_id", id).is("deleted_at", null)),
      soft(sb.from("td_funnels").select("id, status").eq("workspace_id", id).is("deleted_at", null)),
      soft(sb.rpc("td_channels_list", { p_ws: id })),
      soft(sb.from("td_workspaces").select("bank_account").eq("id", id).maybeSingle()),
      fn("status").catch(() => null),
      soft(sb.rpc("td_inbox", { p_ws: id, p_loc: "mo" })),
      soft(sb.from("td_orders").select("*").eq("workspace_id", id).is("deleted_at", null).neq("status", "huy").gte("created_at", new Date(Date.now() - 60 * 864e5).toISOString()).order("created_at", { ascending: false }).limit(300)),
      soft(sb.rpc("td_gio_cho", { p_ws: id })),
    ]);
    if (!main.isConnected) return; // đã sang trang khác
    veCanLam($("#d-gap"), canLam(ib, od, gd));
    const d = d0 || {}, no = (x, t, f) => (x === null ? '<p class="muted">Chưa tải được, bấm tải lại trang.</p>' : x.length ? x.map(f).join("") : `<p class="muted">${t}</p>`);
    const kpi = (n, t, href) => `<a class="kpi" href="${href}"><span>${t}</span><b>${n ?? "–"}</b></a>`;
    $("#cards").innerHTML = kpi(d.moi_7_ngay, "Khách mới 7 ngày", "#/khach") + kpi(d0 ? money(d.doanh_thu_30_ngay) : null, "Đã thu 30 ngày", "#/don?st=da-thanh-toan") + kpi(d.don_cho, "Đơn chờ thanh toán", "#/don") + kpi(d.dang_nhan, "Đang nhận email", "#/khach?st=dang-nhan");
    const now = new Date();
    $("#d-viec").hidden = !!tk && !tk.length; $("#d-lich").hidden = !!bk && !bk.length; // không có gì thì khỏi hiện ô trống
    $("#d-viec").innerHTML = `<div class="ph"><h3>Nhiệm vụ của tôi</h3><a href="#/viec">Xem tất cả</a></div>` + no(tk, "Không có việc nào đang mở.", (t) => `<label class="li"><input type="checkbox" data-xong="${t.id}"><span class="grow">${esc(t.title)}${t.td_contacts ? `<small>${esc(cname(t.td_contacts))}</small>` : ""}</span><small class="${t.due_at && new Date(t.due_at) < now ? "late" : ""}">${fmtDate(t.due_at)}</small></label>`);
    $("#d-lich").innerHTML = `<div class="ph"><h3>Lịch hẹn sắp tới</h3><a href="#/lich">Mở lịch</a></div>` + no(bk, "Chưa có lịch hẹn.", (b) => `<a class="li" href="${b.contact_id ? "#/khach/" + b.contact_id : "#/lich"}"><span class="grow">${esc(b.name)}</span><small>${fmtDate(b.start_at)}</small></a>`);
    $("#d-khach").innerHTML = `<div class="ph"><h3>Khách mới nhất</h3><a href="#/khach">Xem tất cả</a></div>` + no(ct, "Chưa có khách nào.", (c) => `<a class="li" href="#/khach/${c.id}"><i class="av">${esc(initials(cname(c)))}</i><span class="grow">${esc(cname(c))}<small>${esc(c.source || "")}</small></span>${pill(c.status)}</a>`);
    $("#d-viec").addEventListener("change", async (e) => { const t = e.target.dataset.xong; if (!t) return; e.target.disabled = true; try { await must(sb.from("td_tasks").update({ status: "xong" }).eq("id", t)); toast("Đã xong việc"); e.target.closest(".li").classList.add("done"); } catch (_) { e.target.checked = false; e.target.disabled = false; } });
    // Các bước dựng shop: đọc từ dữ liệu thật, xong hết thì tự ẩn. Bước nào chưa đọc được thì không tính.
    const steps = isBoss() ? [
      [pg && pg.some((x) => x.status === "chay"), "Đăng một trang thu khách", "#/pheu"], [wi && !!wi.bank_account, "Nhập tài khoản nhận tiền", "#/cai-dat"],
      [chs === null ? null : [].concat(chs).some((x) => x && x.kind !== "google" && x.status === "hoat-dong"), "Nối Trang Facebook hoặc Zalo OA", "#/ket-noi"],
      [cp && cp.some((x) => x.active), "Bật một chiến dịch", "#/tu-dong"], [d0 && d.khach > 0, "Có khách đầu tiên", "#/khach"],
    ].filter((x) => x[0] !== null) : [];
    const done = steps.filter((x) => x[0]).length;
    $("#d-bd").innerHTML = steps.length && done < steps.length ? `<div class="panel"><div class="ph"><h3>Dựng shop</h3><small>${done}/${steps.length} bước</small></div><progress max="${steps.length}" value="${done}">${done}/${steps.length}</progress>${steps.map(([ok, t, h]) => `<a class="li ${ok ? "done" : ""}" href="${h}"><i class="tick">${ok ? "✓" : ""}</i><span class="grow">${t}</span></a>`).join("")}</div>` : "";
    const row = (t, v) => `<div class="li"><span class="grow">${t}</span><b>${v ?? "–"}</b></div>`;
    $("#d-so").innerHTML = `<summary>Số liệu khác</summary>` + row("Tổng số khách", d.khach) + row("Chờ xác nhận email", d.cho_xac_nhan) + row("Lượt xem funnel", d.luot_xem) + row("Tin Messenger 7 ngày", d.tin_bot_7_ngay) + row("Thư đến hạn chờ gửi", d.cho_gui)
      + (st ? row("Thư đã gửi hôm nay", `${st.today}/${st.cap}`) + `<p class="muted">${st.mail ? "Gửi email đã sẵn sàng." : "Gửi email chưa bật cho shop này."}</p>` : '<p class="muted">Chưa đọc được tình trạng gửi email.</p>');
  }

  // ===== Phễu =====
  // Thang giá trị: khách đi từ món miễn phí lên món đắt dần. Mỗi bậc hợp với một công thức phễu.
  const LADDER = [
    ["qua", "🎁", "Bậc 1: Quà miễn phí", "Đổi món quà lấy email, số điện thoại"],
    ["moi", "🪝", "Bậc 2: Món mồi", "Món nhỏ dễ mua, rồi mời mua thêm"],
    ["ban", "🛒", "Bậc 3: Món chính", "Món đem lại lợi nhuận chính"],
    ["cao", "💎", "Bậc 4: Món cao giá", "Khách để lại số, shop gọi tư vấn"],
  ];
  const isLadder = (k) => LADDER.some((x) => x[0] === k);
  const orderBlocks = (p) => (p.blocks || []).filter((b) => b.type === "order");
  // Phễu tạo từ công thức có ghi sẵn bậc; phễu cũ thì đoán: có khung đặt hàng là món chính, còn lại là quà / thu khách
  const rungOf = (pages) => pages.map((p) => p.theme?.ct).find(isLadder) || (pages.some((p) => orderBlocks(p).length) ? "ban" : "qua");
  async function funnels() {
    const main = shell("pheu", `<div class="head"><h1>Funnel</h1><button class="btn primary" id="new">+ Tạo funnel</button></div>
      <p class="muted">Khách đi từ trái sang phải: nhận quà, mua món nhỏ, rồi tới món chính. Bậc nào còn trống là chỗ khách chưa có gì để đi tiếp.</p><div id="ladder" class="ladder"></div><div id="list">Đang tải…</div>`);
    const [rows, cps] = await Promise.all([must(sb.from("td_funnels").select("id, slug, name, product, tag, status, created_at, td_pages(views, position, blocks, theme)").eq("workspace_id", W()).is("deleted_at", null).is("td_pages.deleted_at", null).order("created_at", { ascending: false })), must(sb.from("td_campaigns").select("id, name, active, graph").eq("workspace_id", W()).is("deleted_at", null))]);
    // Chiến dịch đi kèm: chiến dịch có khối "Khách đăng ký ở trang" chọn đúng funnel này, hoặc nhận mọi funnel
    const kem = (f) => cps.filter((c) => Object.values(c.graph?.drawflow?.Home?.data || {}).some((n) => n.name === "nguon-pheu" && (!n.data?.match || n.data.match === f.slug)));
    rows.forEach((f) => { f.rung = rungOf(f.td_pages || []); });
    $("#ladder", main).innerHTML = LADDER.map(([k, ic, t, d], i) => { const fs = rows.filter((f) => f.rung === k); return `<div class="rung r${i + 1}"><b>${ic} ${t}</b><span class="muted small">${d}</span>
      ${fs.map((f) => `<a href="#/so-do/${f.id}">${f.status === "chay" ? "🟢" : "⚪"} ${esc(f.name)}</a>`).join("")}<button class="btn sm" data-new="${k}">+ Tạo</button></div>`; }).join("");
    $("#list", main).innerHTML = rows.length ? `<table class="tbl"><thead><tr><th>Tên</th><th>Sản phẩm</th><th>Trạng thái</th><th>Chiến dịch đi kèm</th><th>Lượt xem</th><th></th></tr></thead><tbody>
      ${rows.map((f) => `<tr><td><a href="#/so-do/${f.id}"><b>${esc(f.name)}</b></a><div class="muted">/go/?p=${esc(f.slug)}</div></td>
        <td>${esc(f.product || "")}</td><td>${f.status === "chay" ? '<span class="pill ok">Đang chạy</span>' : '<span class="pill">Nháp</span>'}</td>
        <td>${kem(f).map((c) => `<a href="#/tu-dong/${c.id}">${c.active ? "🟢" : "⚪"} ${esc(c.name)}</a>`).join("<br>") || `<button class="btn sm" data-cd="${f.id}">+ Tạo chiến dịch</button>`}</td><td>${(f.td_pages || []).reduce((a, p) => a + (p.views || 0), 0)}</td>
        <td class="right"><a class="btn sm" href="#/so-do/${f.id}">Sơ đồ</a> <a class="btn sm" href="#/pheu/${f.id}">Sửa</a> ${f.status === "chay" ? `<a class="btn sm" target="_blank" href="${SITE}/go/?p=${esc(f.slug)}">Xem</a>` : ""}</td></tr>`).join("")}
      </tbody></table>` : `<div class="empty">Chưa có funnel nào. Bấm "+ Tạo funnel", chọn công thức, điền vài ô là có đủ các bước.</div>`;
    $("#new", main).addEventListener("click", () => newFunnel());
    $("#list", main).addEventListener("click", async (e) => {
      const f = rows.find((x) => String(x.id) === e.target.dataset.cd); if (!f) return; e.target.disabled = true;
      try { const c = await must(sb.from("td_campaigns").insert({ workspace_id: W(), name: `Chăm khách: ${f.name}`.slice(0, 80), graph: CAMP_TPL["thu-khach"].build(f.slug) }).select("id").single()); toast("Đã tạo, đang tắt. Viết thư xong thì bật."); location.hash = `#/tu-dong/${c.id}`; }
      catch (err) { e.target.disabled = false; toast(err.message, true); }
    });
    $("#ladder", main).addEventListener("click", (e) => { const k = e.target.dataset.new; if (k) newFunnel(null, k); });
  }

  // Hình thu nhỏ của một bước: vẽ trang thật rồi thu lại bằng CSS, không chụp ảnh, không lưu gì
  function veNho(box, f, p, i, n) {
    if (!(p.blocks || []).length) { box.innerHTML = `<span class="muted small">Trang trống</span>`; return; }
    const d = document.createElement("div"); box.append(d);
    const blocks = p.blocks.filter((b) => b.type !== "countdown").map((b) => { const v = b.type === "video" && String(b.url || "").match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/); return v ? { type: "image", url: `https://i.ytimg.com/vi/${v[1]}/hqdefault.jpg`, alt: "" } : b; });
    FunnelRender.render({ funnel: f.slug, name: f.name, shop: state.ws?.name, step: i + 1, total: n, title: p.title, blocks, theme: p.theme || {} }, d, { preview: true });
    document.documentElement.style.removeProperty("--fb-bg"); // render đặt màu nền cho cả trang, ở đây chỉ được tô trong khung nhỏ
    thayAnhMoi(d);
  }

  // ===== Sơ đồ phễu: từng bước, bao nhiêu khách đi tiếp, bước nào ra tiền =====
  async function funnelMap(id) {
    const main = shell("pheu", "Đang tải…");
    const f = await must(sb.from("td_funnels").select("*").eq("id", id).single());
    const LIM = 1000;
    const [pages, orders, leads] = await Promise.all([
      must(sb.from("td_pages").select("*").eq("funnel_id", id).is("deleted_at", null).order("position").order("id")),
      must(sb.from("td_orders").select("id, product, amount, status, bump, items").eq("funnel_id", id).is("deleted_at", null).neq("status", "huy").order("created_at", { ascending: false }).limit(LIM)),
      sb.from("td_contacts").select("id", { count: "exact", head: true }).eq("workspace_id", f.workspace_id).is("deleted_at", null).contains("tags", ["pheu:" + f.slug]).then((r) => r.count ?? 0),
    ]);
    // Đơn mới ghi rõ món nào đặt ở bước nào (một đơn có thể gồm món của nhiều bước); đơn cũ thì xếp theo tên sản phẩm
    const mon = (o, p) => (o.items || []).filter((i) => String(i.k || "").startsWith(p.id + ":"));
    const left = new Set(orders);
    const st = pages.map((p) => {
      const names = orderBlocks(p).map((b) => String(b.product || "").trim().slice(0, 120)).filter(Boolean);
      const co = orders.filter((o) => mon(o, p).length);
      const cu = orders.filter((o) => !(o.items || []).length && left.has(o) && names.some((n) => o.product === n || o.product.startsWith(n + " + ")));
      const os = [...co, ...cu];
      os.forEach((o) => left.delete(o));
      const tien = (o) => { const l = mon(o, p); return l.length ? l.reduce((a, i) => a + Number(i.price) * Number(i.qty), 0) : Number(o.amount); };
      const paid = os.filter((o) => o.status === "da-thanh-toan");
      return { p, sell: names.length > 0, form: (p.blocks || []).some((b) => b.type === "form"), bump: orderBlocks(p).some((b) => Number(b.bump_price) > 0), n: os.length, nb: os.filter((o) => (mon(o, p).length ? mon(o, p).some((i) => i.bump) : o.bump)).length, paid: paid.length, thu: paid.reduce((a, o) => a + tien(o), 0) };
    });
    const sum = (l) => l.reduce((a, o) => a + Number(o.amount), 0);
    const V = pages[0]?.views || 0, dat = sum(orders), thu = sum(orders.filter((o) => o.status === "da-thanh-toan"));
    const buyers = st.find((x) => x.sell)?.n || 0;
    const pct = (a, b) => (b > 0 ? Math.min(100, Math.round((100 * a) / b)) + "%" : "–");
    const card = (n, t) => `<div class="card"><b>${n}</b><span>${t}</span></div>`;
    main.innerHTML = `<a href="#/pheu" class="muted">← Funnel</a><div class="head"><div><h1>${esc(f.name)}</h1><div class="muted">luuvantuan.com/go/?p=${esc(f.slug)} · ${f.status === "chay" ? "đang chạy" : "nháp, khách chưa xem được"}</div></div>
        <div class="row"><a class="btn primary" href="#/pheu/${f.id}">Sửa các trang</a>${f.status === "chay" ? `<a class="btn" target="_blank" href="${SITE}/go/?p=${esc(f.slug)}">Mở trang</a>` : ""}</div></div>
      <div class="cards">${card(V, "lượt xem bước đầu")}${card(leads, "khách để lại thông tin")}${card(orders.length, "đơn đã đặt")}${card(money(thu), "đã thu")}
        ${card(buyers ? money(dat / buyers) : "–", "mỗi người mua đặt trung bình")}${card(V ? money(thu / V) : "–", "thu được trên mỗi lượt xem")}</div>
      <div class="fmap">${st.map((x, i) => `${i ? `<div class="fm-ar"><b>${pct(x.p.views, st[i - 1].p.views)}</b><span>→</span></div>` : ""}
        <a class="fm-st" href="#/pheu/${f.id}/${x.p.id}"><div class="fm-anh" data-p="${i}" aria-hidden="true" inert></div><small class="muted">Bước ${i + 1}</small><b>${esc(x.p.title || "Không tên")}</b><span>👁 ${x.p.views} lượt xem</span>
          ${x.sell ? `<span>🧾 ${x.n} đơn (${pct(x.n, x.p.views)})</span><span>💵 ${money(x.thu)} đã thu, ${x.paid} đơn</span>` : ""}${x.sell && x.bump ? `<span>➕ ${pct(x.nb, x.n)} lấy món kèm</span>` : ""}${x.form ? `<span>📝 có form để lại thông tin</span>` : ""}</a>`).join("") || `<div class="empty">Funnel chưa có bước nào.</div>`}</div>
      ${left.size ? `<p class="muted small">Có ${left.size} đơn không khớp tên sản phẩm nào đang đặt trên các bước (thường do đổi tên sản phẩm sau khi đã bán). Các đơn này vẫn tính ở hàng số phía trên.</p>` : ""}
      ${orders.length >= LIM ? `<p class="muted small">Chỉ tính ${LIM} đơn mới nhất.</p>` : ""}
      <div class="panel"><h3>Đọc các con số này</h3>
        <p><b>Thu được trên mỗi lượt xem</b> là số quan trọng nhất khi chạy quảng cáo: tiền trả cho một lượt vào trang phải thấp hơn số này, sau khi đã trừ giá vốn và phí giao hàng.</p>
        <p><b>Mỗi người mua đặt trung bình</b> tăng lên nhờ món kèm và ưu đãi thêm, không cần kéo thêm khách.</p>
        ${V < 100 ? `<p class="muted">Mới có ${V} lượt xem bước đầu, còn ít nên các tỉ lệ có thể nhảy nhiều. Chờ khoảng vài trăm lượt rồi hãy sửa trang theo số.</p>` : ""}
        <p class="muted small">Lượt xem tính cả khi khách tải lại trang và khi anh tự mở xem. Đơn tính cả đơn chờ thanh toán, "đã thu" chỉ tính đơn đã trả tiền. Tiền ở từng bước là giá món, chưa trừ mã giảm giá và chưa cộng phí giao.</p></div>`;
    $$(".fm-anh", main).forEach((el) => { const i = Number(el.dataset.p); veNho(el, f, pages[i], i, pages.length); });
  }

  function modal(title, body, onOk, okLabel = "Lưu") {
    const m = document.createElement("div");
    m.className = "modal";
    m.innerHTML = `<form class="modal-box"><h3>${esc(title)}</h3>${body}<div class="row end"><button type="button" class="btn" data-x>Huỷ</button><button class="btn primary">${esc(okLabel)}</button></div></form>`;
    document.body.appendChild(m);
    const close = () => m.remove();
    $("[data-x]", m).addEventListener("click", close);
    $("form", m).addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = $("button.primary", m);
      btn.disabled = true;
      try { if ((await onOk(m)) !== false) close(); } finally { btn.disabled = false; }
    });
    $("input,textarea,select", m)?.focus();
    return m;
  }

  // ===== Trình tạo nhanh: trả lời vài câu hỏi là ra trang landing hoàn chỉnh (không bịa chữ: ô nào để trống thì khối đó không có) =====
  const GOALS = { qua: "🎁 Tặng quà lấy khách: đổi quà lấy email, số điện thoại", moi: "🪝 Món mồi: món nhỏ → món kèm → ưu đãi thêm → ưu đãi nhẹ hơn", ban: "🛒 Bán món chính: đặt hàng, có thể mời mua thêm", cao: "💎 Món cao giá: khách để lại số, shop gọi tư vấn", thu: "Chỉ thu khách: để lại tên, email, số điện thoại", "dung-thu": "Dùng thử miễn phí 14 ngày (chỉ trang của chủ nền tảng)" };
  function quickPages(v) {
    const lines = (v.benefits || "").split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 8);
    const zalo = String(v.zalo || "").replace(/\D/g, "");
    const hero = [{ type: "heading", size: 1, text: v.headline || v.product || v.name, align: "center" }];
    if (v.desc) hero.push({ type: "text", text: v.desc, align: "center" });
    if (/^https?:\/\//i.test(v.image || "")) hero.push({ type: "image", url: v.image, alt: v.product || v.name });
    const body = [];
    if (v.story) body.push({ type: "text", text: v.story, align: "left" });
    if (lines.length) { body.push({ type: "heading", size: 2, text: "Bạn nhận được", align: "center" }, { type: "features", items: lines }); }
    const qa = (v.faq || "").split("\n").map((x) => x.trim()).filter((x) => x.includes("|")).slice(0, 10);
    const faq = qa.length ? [{ type: "faq", title: "Câu hỏi thường gặp", items: qa }] : [];
    const sell = v.goal === "ban" || v.goal === "moi";
    const num = (x) => Math.max(0, Math.round(Number(x) || 0));
    // Ưu đãi thêm (sau khi đặt) và ưu đãi nhẹ hơn (khi khách từ chối): chỉ có khi điền đủ tên và giá
    const oto = sell && v.oto && num(v.oto_price) ? { product: v.oto, price: num(v.oto_price), desc: v.oto_desc } : null;
    const down = oto && v.down && num(v.down_price) ? { product: v.down, price: num(v.down_price), desc: v.down_desc } : null;
    // Món có trong mục Sản phẩm thì nối vào để tự trừ tồn kho
    const pid = (n, k = "product_id") => { const x = (v.products || []).find((y) => y.name.trim().toLowerCase() === String(n || "").trim().toLowerCase()); return x ? { [k]: x.id } : {}; };
    const order = (o) => ({ type: "order", title: "Đặt hàng", old_price: 0, allow_qty: true, need_address: true, button: "Đặt hàng", ...(v.cod ? { cod: true } : {}), ...pid(o.product), ...o });
    const cta = v.goal === "dung-thu"
      ? { type: "trial", title: "Dùng thử miễn phí 14 ngày", button: "Bắt đầu dùng thử" }
      : sell
      ? order({ product: v.product || v.name, price: num(v.price), ...(num(v.ship_fee) ? { ship_fee: num(v.ship_fee) } : {}), ...(v.bump && num(v.bump_price) ? { bump_product: v.bump, bump_price: num(v.bump_price), bump_text: v.bump_text || "", ...pid(v.bump, "bump_product_id") } : {}), ...(oto ? { upsell_text: "Xem ưu đãi dành cho người vừa đặt hàng" } : {}) })
      : v.goal === "cao"
      ? { type: "form", title: "Để lại số, shop gọi tư vấn cho bạn", fields: ["name", "phone", "email"], button: "Đăng ký tư vấn", after: "next" }
      : { type: "form", title: "Để lại thông tin của bạn", fields: ["name", "email", "phone"], button: "Gửi", after: "next" };
    const tail = [...faq, ...(zalo ? [{ type: "sticky", zalo, label: "Nhắn Zalo", phone: "", call_label: "Gọi ngay" }] : [])];
    const gift = /^https?:\/\//i.test(v.gift || "") ? [{ type: "button", label: "Tải quà tặng của bạn", action: "link", link: v.gift, align: "center" }] : [];
    const hi = { type: "heading", size: 1, text: "Cảm ơn bạn!", align: "center" };
    const thanks = sell
      ? [hi, { type: "text", text: "Shop đã nhận đơn của bạn và sẽ liên hệ sớm.", align: "center" }]
      : v.goal === "cao"
      ? [hi, { type: "text", text: "Shop đã nhận thông tin và sẽ gọi lại cho bạn.", align: "center" }]
      : [hi, { type: "text", text: "Mình vừa gửi một email xác nhận. Bạn mở hộp thư và bấm nút xác nhận nhé (xem cả mục Quảng cáo hoặc Spam).", align: "center" }, ...gift];
    const theme = { look: v.look || "xanh", ...(isLadder(v.goal) ? { ct: v.goal } : {}) };
    // Trang ưu đãi sau khi đặt: nhận thì sang trang cảm ơn, từ chối thì sang bước kế (ưu đãi nhẹ hơn nếu có)
    const offer = (o, skip) => [
      { type: "heading", size: 1, text: `Mời bạn thêm: ${o.product}`, align: "center" },
      { type: "text", text: o.desc || "Đơn của bạn đã được ghi nhận. Đây là ưu đãi dành cho người vừa đặt hàng.", align: "center" },
      order({ title: "Thêm món này", product: o.product, price: o.price, allow_qty: false, button: "Lấy thêm món này", upsell_text: "Xong, sang trang cảm ơn", ...(skip ? { upsell_skip: skip } : {}) }),
      { type: "button", label: "Không, cảm ơn", action: "next", link: "", align: "center", color: "#6b7280" },
    ];
    const first = { ban: "Trang bán hàng", moi: "Trang bán món mồi", qua: "Trang nhận quà", cao: "Trang giới thiệu", "dung-thu": "Dùng thử" }[v.goal] || "Trang đăng ký";
    return [
      { title: first, blocks: [...hero, ...body, cta, ...tail] },
      ...(oto ? [{ title: "Ưu đãi thêm", blocks: offer(oto, down ? 1 : 0) }] : []),
      ...(down ? [{ title: "Ưu đãi nhẹ hơn", blocks: offer(down, 0) }] : []),
      { title: "Cảm ơn", blocks: thanks },
    ].map((p, i) => ({ ...p, position: i + 1, theme }));
  }

  const loadProducts = () => must(sb.from("td_products").select("*").eq("workspace_id", W()).is("deleted_at", null).order("name"));
  async function newFunnel(onCreated, goal) {
    const sp = await loadProducts();
    modal("Tạo funnel", `
      <label class="f">Kiểu trang<select name="goal">${Object.entries(GOALS).filter(([k]) => k !== "dung-thu" || (state.isOwner && CHO_THUE)).map(([k, t]) => `<option value="${k}" ${k === goal ? "selected" : ""}>${t}</option>`).join("")}</select></label>
      <div class="fpath" id="fpath"></div>
      <div class="row"><label class="f">Tên funnel (chỉ anh thấy)<input name="name" required maxlength="80" placeholder="vd. Chè xanh Thanh Chương tết 2027"></label>
      <label class="f">Đường dẫn<input name="slug" required pattern="[a-z0-9\\-]{2,60}" placeholder="che-xanh-tet"><small>luuvantuan.com/go/?p=<i>đường-dẫn</i></small></label></div>
      <label class="f">Sản phẩm / dịch vụ<input name="product" required maxlength="120" list="ds-sp" placeholder="vd. Chè xanh Thanh Chương"></label><datalist id="ds-sp">${sp.map((x) => `<option value="${esc(x.name)}">${money(x.price)}</option>`).join("")}</datalist>
      <h4>Lời chào hàng</h4>
      <label class="f">Câu móc: tiêu đề lớn khiến khách dừng lại (để trống là dùng tên sản phẩm)<input name="headline" maxlength="160"></label>
      <label class="f">Mô tả ngắn, một hai câu (tuỳ chọn)<textarea name="desc" rows="2" maxlength="400"></textarea></label>
      <label class="f">Câu chuyện: vì sao có món này, chuyện thật của anh hoặc của khách (tuỳ chọn)<textarea name="story" rows="4" maxlength="2000"></textarea></label>
      <label class="f">Lời đề nghị: khách nhận được gì, mỗi dòng một ý (tuỳ chọn)<textarea name="benefits" rows="3" maxlength="800"></textarea></label>
      <label class="f">Câu hỏi thường gặp, mỗi dòng: Câu hỏi | Trả lời (tuỳ chọn)<textarea name="faq" rows="3" maxlength="1500" placeholder="Giao hàng mất bao lâu? | 2 đến 4 ngày"></textarea></label>
      <label class="f" data-for="qua">Link quà tặng, hiện ở trang cảm ơn (tuỳ chọn)<input name="gift" maxlength="400" placeholder="https://…"></label>
      <div class="row"><label class="f">Link ảnh (tuỳ chọn)<input name="image" maxlength="400" placeholder="https://…"></label>
      <label class="f" data-for="ban moi">Giá bán, đồng<input name="price" type="number" min="0" step="1000"></label></div>
      <div class="row" data-for="ban moi"><label class="f">Phí giao hàng, đồng (để trống là miễn phí)<input name="ship_fee" type="number" min="0" step="1000"></label>
        <label class="chk"><input type="checkbox" name="cod" checked> Cho trả tiền khi nhận hàng (COD)</label></div>
      <div data-for="ban moi"><h4>Bán thêm (để trống là không có)</h4>
        <div class="row"><label class="f">Món kèm, tích thêm ngay trên khung đặt hàng<input name="bump" maxlength="80" list="ds-sp"></label><label class="f">Giá món kèm<input name="bump_price" type="number" min="0" step="1000"></label></div>
        <label class="f">Một câu mời món kèm<input name="bump_text" maxlength="200"></label>
        <div class="row"><label class="f">Ưu đãi thêm, hiện sau khi đặt<input name="oto" maxlength="110" list="ds-sp"></label><label class="f">Giá ưu đãi thêm<input name="oto_price" type="number" min="0" step="1000"></label></div>
        <label class="f">Mô tả ưu đãi thêm<input name="oto_desc" maxlength="400"></label>
        <div class="row"><label class="f">Ưu đãi nhẹ hơn, hiện khi khách từ chối<input name="down" maxlength="110" list="ds-sp"></label><label class="f">Giá ưu đãi nhẹ hơn<input name="down_price" type="number" min="0" step="1000"></label></div>
        <label class="f">Mô tả ưu đãi nhẹ hơn<input name="down_desc" maxlength="400"></label></div>
      <div class="row"><label class="f">Số Zalo của shop (tuỳ chọn)<input name="zalo" maxlength="20" placeholder="09…"></label>
      <label class="f">Kiểu giao diện<select name="look"><option value="xanh">Xanh chè, sáng sủa</option><option value="am">Ấm áp, màu đất</option><option value="toi">Nền tối, nổi bật</option></select></label></div>
      <label class="f">Nhãn gắn cho khách (tuỳ chọn)<input data-nhans name="tag" maxlength="120" placeholder="vd. che-xanh"></label>
      <p class="muted">Em ghép các ô trên thành trang hoàn chỉnh, anh sửa thêm được trong trình soạn. Ô nào để trống thì phần đó không xuất hiện.</p>`,
      async (m) => {
        const v = (n) => $(`[name=${n}]`, m).value.trim();
        const slug = slugify(v("slug"));
        if (!slug) { toast("Đường dẫn chưa đúng", true); return false; }
        const sell = ["ban", "moi"].includes(v("goal"));
        if (sell && !(Number(v("price")) > 0)) { toast("Bán hàng thì cần điền giá bán", true); return false; }
        for (const [n, t] of sell ? [["bump", "món kèm"], ["oto", "ưu đãi thêm"], ["down", "ưu đãi nhẹ hơn"]] : []) if (!!v(n) !== Number(v(n + "_price")) > 0) { toast(`Phần ${t} cần điền cả tên và giá`, true); return false; }
        if (sell && v("down") && !v("oto")) { toast("Có ưu đãi thêm rồi mới có ưu đãi nhẹ hơn", true); return false; }
        const names = sell ? [v("product"), v("oto"), v("down")].filter(Boolean) : [];
        if (new Set(names).size < names.length) { toast("Các món cần đặt tên khác nhau để tính đúng số đơn từng bước", true); return false; }
        const f = await must(sb.from("td_funnels").insert({ workspace_id: W(), name: v("name"), slug, product: v("product") || null, tag: v("tag") || null }).select("id").single());
        const pages = quickPages({ goal: v("goal"), name: v("name"), product: v("product"), headline: v("headline"), desc: v("desc"), benefits: $("[name=benefits]", m).value, image: v("image"), price: v("price"), zalo: v("zalo"), look: v("look"), faq: $("[name=faq]", m).value, gift: v("gift"), story: v("story"), ship_fee: v("ship_fee"), cod: $("[name=cod]", m).checked, products: sp, ...Object.fromEntries(["bump", "bump_price", "bump_text", "oto", "oto_price", "oto_desc", "down", "down_price", "down_desc"].map((k) => [k, v(k)])) });
        await must(sb.from("td_pages").insert(pages.map((p) => ({ ...p, funnel_id: f.id, workspace_id: W() }))));
        if (typeof onCreated === "function") { await onCreated({ id: f.id, slug, name: v("name") }); return; }
        location.hash = `#/so-do/${f.id}`;
      }, "Tạo funnel");
    const m = $(".modal");
    $(".modal-box", m).classList.add("wide");
    // Chỉ hiện ô hợp với công thức đang chọn, và vẽ trước các bước khách sẽ đi qua
    const sync = () => {
      const v = (n) => $(`[name=${n}]`, m).value.trim(), g = v("goal"), sell = g === "ban" || g === "moi";
      $$("[data-for]", m).forEach((el) => { el.hidden = !el.dataset.for.split(" ").includes(g); });
      const path = sell ? [`Trang bán${v("bump") ? " + món kèm" : ""}`, ...(v("oto") ? ["Ưu đãi thêm"] : []), ...(v("oto") && v("down") ? ["Ưu đãi nhẹ hơn (nếu từ chối)"] : []), "Cảm ơn"]
        : [{ qua: "Trang nhận quà", cao: "Trang giới thiệu", "dung-thu": "Dùng thử" }[g] || "Trang đăng ký", g === "qua" ? "Cảm ơn + quà" : "Cảm ơn"];
      $("#fpath", m).innerHTML = path.map((x) => `<span>${esc(x)}</span>`).join("<i>→</i>");
    };
    m.addEventListener("input", sync); sync();
    // Chọn món có sẵn thì điền luôn giá
    for (const [n, g] of [["product", "price"], ["bump", "bump_price"], ["oto", "oto_price"], ["down", "down_price"]]) $(`[name=${n}]`, m).addEventListener("change", (e) => { const x = sp.find((y) => y.name === e.target.value.trim()), o = $(`[name=${g}]`, m); if (x && !o.value) o.value = x.price; });
    $("[name=name]", m).addEventListener("input", (e) => { const s = $("[name=slug]", m); if (!s.dataset.touched) s.value = slugify(e.target.value); });
    $("[name=slug]", m).addEventListener("input", (e) => { e.target.dataset.touched = "1"; });
  }

  const BLOCKS = {
    heading: { label: "Tiêu đề", make: () => ({ type: "heading", size: 2, text: "Tiêu đề", align: "center" }) },
    text: { label: "Đoạn chữ", make: () => ({ type: "text", text: "Nội dung…", align: "left" }) },
    image: { label: "Ảnh", make: () => ({ type: "image", url: "", alt: "" }) },
    cot: { label: "2 cột: ảnh và chữ", make: () => ({ type: "cot", url: "", alt: "", side: "trai", title: "Tiêu đề", text: "Nội dung…", label: "", action: "link", link: "" }) },
    video: { label: "Video YouTube", make: () => ({ type: "video", url: "" }) },
    list: { label: "Danh sách ✓", make: () => ({ type: "list", items: ["Ý 1", "Ý 2"] }) },
    price: { label: "Giá", make: () => ({ type: "price", old: "", now: "", note: "", align: "center" }) },
    button: { label: "Nút bấm", make: () => ({ type: "button", label: "Mua ngay", action: "link", link: "", align: "center" }) },
    form: { label: "Form đăng ký", make: () => ({ type: "form", title: "", fields: ["name", "email"], button: "Gửi", after: "next" }) },
    order: { label: "Đặt hàng + mã QR chuyển khoản", make: () => ({ type: "order", title: "Đặt hàng", product: "[Tên sản phẩm]", price: 0, old_price: 0, allow_qty: false, need_address: false, button: "Đặt hàng" }) },
    features: { label: "Lợi ích dạng thẻ (có icon)", make: () => ({ type: "features", items: [] }) },
    faq: { label: "Câu hỏi thường gặp", make: () => ({ type: "faq", title: "Câu hỏi thường gặp", items: [] }) },
    pricing: { label: "Bảng giá", make: () => ({ type: "pricing", items: [], button: "Chọn gói này", action: "link", link: "", highlight: 0 }) },
    sticky: { label: "Thanh Zalo / gọi điện dính đáy màn hình", make: () => ({ type: "sticky", zalo: "", phone: "", label: "Nhắn Zalo", call_label: "Gọi ngay" }) },
    trial: { label: "Dùng thử miễn phí 14 ngày (tự tạo tài khoản app)", make: () => ({ type: "trial", title: "Dùng thử miễn phí 14 ngày", button: "Bắt đầu dùng thử" }) },
    countdown: { label: "Đếm ngược", make: () => ({ type: "countdown", label: "Ưu đãi kết thúc sau", until: "", align: "center" }) },
    spacer: { label: "Khoảng trống", make: () => ({ type: "spacer", h: 24 }) },
  };

  function blockEditor(b, i) {
    const inp = (k, label, extra = "") => `<label class="f">${label}<input data-k="${k}" value="${esc(b[k] ?? "")}" ${extra}></label>`;
    // Tải ảnh cất vào kho ảnh của blog nên chỉ có trong /admin, khách thuê thì dán link
    const anh = (k, label) => inp(k, label) + (MODE === "app" ? "" : `<button type="button" class="btn sm" data-tai="${k}" style="margin:-4px 0 10px">Tải ảnh lên</button>`);
    const ta = (k, label, rows = 3) => `<label class="f">${label}<textarea data-k="${k}" rows="${rows}">${esc(b[k] ?? "")}</textarea></label>`;
    const al = () => `<label class="f">Căn<select data-k="align">${["left", "center", "right"].map((a) => `<option value="${a}" ${b.align === a ? "selected" : ""}>${{ left: "Trái", center: "Giữa", right: "Phải" }[a]}</option>`).join("")}</select></label>`;
    const chon = (k, label) => `<label class="f">${label}<select data-k="${k}" data-num><option value="0">Không nối</option>${(state.products || []).map((x) => `<option value="${x.id}" ${Number(b[k]) === x.id ? "selected" : ""}>${esc(x.name)}${x.stock === null ? "" : ` (còn ${x.stock})`}</option>`).join("")}</select></label>`;
    let body = "";
    switch (b.type) {
      case "heading": body = ta("text", "Chữ", 2) + `<div class="row"><label class="f">Cỡ<select data-k="size" data-num>${[1, 2, 3].map((n) => `<option ${Number(b.size) === n ? "selected" : ""}>${n}</option>`).join("")}</select></label>${al()}</div>`; break;
      case "text": body = ta("text", "Chữ (dòng trống = đoạn mới, **đậm**)", 5) + al(); break;
      case "image": body = anh("url", "Ảnh (tải lên hoặc dán link https://)") + inp("alt", "Mô tả ảnh") + inp("link", "Bấm ảnh mở link (tuỳ chọn)"); break;
      case "cot": body = anh("url", "Ảnh (tải lên hoặc dán link https://)") + inp("alt", "Mô tả ảnh") + `<label class="f">Ảnh nằm bên<select data-k="side"><option value="trai">Trái</option><option value="phai" ${b.side === "phai" ? "selected" : ""}>Phải</option></select></label>` + inp("title", "Tiêu đề") + ta("text", "Chữ (dòng trống = đoạn mới, **đậm**)", 5) +
        inp("label", "Chữ trên nút (để trống là không có nút)") + `<label class="f">Bấm nút thì<select data-k="action"><option value="link">Mở link</option><option value="next" ${b.action === "next" ? "selected" : ""}>Sang bước kế tiếp của funnel</option></select></label>` + inp("link", "Link của nút") + `<p class="muted">Trên điện thoại, ảnh tự lên trên, chữ ở dưới.</p>`; break;
      case "video": body = inp("url", "Link YouTube"); break;
      case "list": body = `<label class="f">Mỗi dòng một ý<textarea data-k="items" data-lines rows="4">${esc((b.items || []).join("\n"))}</textarea></label>`; break;
      case "price": body = `<div class="row">${inp("old", "Giá cũ (gạch)")}${inp("now", "Giá bán")}</div>` + inp("note", "Ghi chú nhỏ") + al(); break;
      case "button": body = inp("label", "Chữ trên nút") + `<label class="f">Bấm thì<select data-k="action"><option value="link" ${b.action !== "next" ? "selected" : ""}>Mở link</option><option value="next" ${b.action === "next" ? "selected" : ""}>Sang bước kế tiếp của funnel</option></select></label>` + inp("link", "Link (Shopee, TikTok Shop, Zalo…)") + `<div class="row">${inp("color", "Màu nút", 'placeholder="#1f7a3a"')}${al()}</div>`; break;
      case "form": body = inp("title", "Lời mời trên form") +
        `<div class="f">Ô cần điền ${["name", "email", "phone"].map((f) => `<label class="chk"><input type="checkbox" data-field="${f}" ${(b.fields || []).includes(f) ? "checked" : ""}> ${{ name: "Họ tên", email: "Email", phone: "Số điện thoại" }[f]}</label>`).join("")}</div>` +
        inp("button", "Chữ trên nút") + inp("consent", "Câu đồng ý nhận email", `placeholder="Tôi đồng ý nhận email từ ${esc(state.ws?.name || "shop")} (có thể huỷ bất cứ lúc nào)."`) +
        `<label class="f">Gửi xong thì<select data-k="after"><option value="next" ${b.after === "next" ? "selected" : ""}>Sang bước kế tiếp (trang cảm ơn)</option><option value="message" ${b.after !== "next" ? "selected" : ""}>Hiện lời cảm ơn tại chỗ</option></select></label>` + inp("message", "Lời cảm ơn tại chỗ"); break;
      case "order": body = inp("title", "Lời mời trên khung đặt hàng") + chon("product_id", "Lấy từ mục Sản phẩm (để tự trừ tồn kho)") + inp("product", "Tên sản phẩm") +
        `<div class="row">${inp("price", "Giá bán (đồng)", 'type="number" min="0" step="1000" data-num')}${inp("old_price", "Giá cũ, gạch đi (tuỳ chọn)", 'type="number" min="0" step="1000" data-num')}</div>` +
        `<div class="f"><label class="chk"><input type="checkbox" data-bool="allow_qty" ${b.allow_qty ? "checked" : ""}> Cho chọn số lượng</label><label class="chk"><input type="checkbox" data-bool="need_address" ${b.need_address ? "checked" : ""}> Hỏi địa chỉ nhận hàng</label><label class="chk"><input type="checkbox" data-bool="cod" ${b.cod ? "checked" : ""}> Cho trả tiền khi nhận hàng (COD)</label></div>` +
        inp("ship_fee", "Phí giao hàng (đồng, 0 là miễn phí)", 'type="number" min="0" step="1000" data-num') +
        inp("button", "Chữ trên nút") + inp("consent", "Câu đồng ý nhận email", `placeholder="Tôi đồng ý nhận email từ ${esc(state.ws?.name || "shop")} (có thể huỷ bất cứ lúc nào)."`) + inp("message", "Lời nhắn thêm sau khi đặt (tuỳ chọn)") +
        `<h4>Bán thêm</h4>${chon("bump_product_id", "Món kèm lấy từ mục Sản phẩm")}<div class="row">${inp("bump_product", "Món kèm (tích thêm khi đặt, tuỳ chọn)")}${inp("bump_price", "Giá món kèm (đồng)", 'type="number" min="0" step="1000" data-num')}</div>` + inp("bump_text", "Một câu mời mua món kèm") +
        `<div class="f"><label class="chk"><input type="checkbox" data-bool="allow_coupon" ${b.allow_coupon ? "checked" : ""}> Cho nhập mã giảm giá (tạo mã ở mục Đơn hàng)</label></div>` +
        inp("upsell_text", "Nút mời ưu đãi tiếp theo sau khi đặt (dẫn sang bước kế của funnel, để trống là không có)") + inp("upsell_skip", "Nút đó bỏ qua mấy bước (0 là sang bước ngay sau)", 'type="number" min="0" max="5" data-num') +
        (CHO_THUE && state.isOwner && state.ws?.plan === "chu-nen-tang" ? `<div class="row"><label class="f">Bán gói tài khoản app<select data-k="provision"><option value="">Không (bán hàng thường)</option>${Object.entries(PLANS).map(([k, v]) => `<option value="${k}" ${b.provision === k ? "selected" : ""}>${v[0]}</option>`).join("")}</select></label>${inp("provision_days", "Số ngày dùng", 'type="number" min="1" max="3650" data-num placeholder="30"')}</div><p class="muted">Khách trả tiền xong (SePay báo hoặc anh bấm "Đã nhận tiền") thì app tự tạo tài khoản và gửi thư đặt mật khẩu tới email khách.</p>` : "") +
        `<p class="muted">Khách đặt xong sẽ thấy mã QR chuyển khoản đúng số tiền, nội dung là mã đơn. Tài khoản nhận tiền đặt ở mục Cài đặt. Đơn hiện ở mục Đơn hàng.</p>`; break;
      case "features": body = `<label class="f">Mỗi dòng một thẻ: Icon | Tiêu đề | Mô tả (icon là một emoji, có thể bỏ)<textarea data-k="items" data-lines rows="5">${esc((b.items || []).join("\n"))}</textarea></label><p class="muted">Ví dụ: 🍃 | Chè sạch | Hái và sao thủ công. Chỉ ghi điều đúng sự thật.</p>`; break;
      case "faq": body = inp("title", "Tiêu đề phần này") + `<label class="f">Mỗi dòng một câu: Câu hỏi | Trả lời<textarea data-k="items" data-lines rows="6">${esc((b.items || []).join("\n"))}</textarea></label><p class="muted">Ví dụ: Giao hàng mất bao lâu? | 2 đến 4 ngày tuỳ nơi nhận.</p>`; break;
      case "pricing": body = `<label class="f">Mỗi dòng một gói: Tên gói | Giá | Ý 1; Ý 2; Ý 3<textarea data-k="items" data-lines rows="5">${esc((b.items || []).join("\n"))}</textarea></label><p class="muted">Ví dụ: Cơ bản | 199.000đ | Giao tận nơi; Đổi trả 7 ngày</p>` + inp("button", "Chữ trên nút") + `<label class="f">Bấm thì<select data-k="action"><option value="link" ${b.action !== "next" ? "selected" : ""}>Mở link</option><option value="next" ${b.action === "next" ? "selected" : ""}>Sang bước kế tiếp của funnel</option></select></label>` + inp("link", "Link khi bấm (nếu mở link)") + inp("highlight", "Gói nổi bật (nhập số thứ tự dòng, 0 là không)", 'type="number" min="0" max="6" data-num'); break;
      case "sticky": body = `<div class="row">${inp("zalo", "Số Zalo")}${inp("label", "Chữ nút Zalo")}</div><div class="row">${inp("phone", "Số điện thoại gọi")}${inp("call_label", "Chữ nút gọi")}</div><p class="muted">Thanh này dính cuối màn hình suốt trang, chỉ cần một khối cho cả trang.</p>`; break;
      case "trial": body = inp("title", "Lời mời trên form") + inp("button", "Chữ trên nút") + inp("message", "Lời nhắn sau khi gửi (tuỳ chọn)") + `<p class="muted">Khách điền email là có tài khoản dùng thử 14 ngày (gói Dùng thử), nhận thư đặt mật khẩu rồi vào app. Chỉ dùng cho trang của chủ nền tảng.</p>`; break;
      case "countdown": body = inp("label", "Dòng chữ") + `<label class="f">Kết thúc lúc<input type="datetime-local" data-k="until" data-dt value="${b.until ? new Date(b.until).toISOString().slice(0, 16) : ""}"></label>` + al(); break;
      case "spacer": body = inp("h", "Cao (px)", 'type="number" min="4" max="200" data-num'); break;
    }
    const BGO = [["", "Mặc định"], ["nhat", "Nhạt"], ["mau", "Màu chủ đạo"], ["toi", "Tối"], ["anh", "Ảnh nền"]];
    body += `<div class="row"><label class="f">Nền của khối<select data-k="bg">${BGO.map(([k, v]) => `<option value="${k}" ${(b.bg || "") === k ? "selected" : ""}>${v}</option>`).join("")}</select></label>${b.bg === "anh" ? anh("bgimg", "Ảnh nền (ảnh của anh hoặc ảnh miễn phí bản quyền)") : ""}</div>`;
    return `<div class="blk" data-i="${i}"><div class="blk-head"><b>${BLOCKS[b.type]?.label || b.type}</b>
      <span><button type="button" class="icon" data-act="up" title="Lên">↑</button><button type="button" class="icon" data-act="down" title="Xuống">↓</button><button type="button" class="icon" data-act="del" title="Xoá">✕</button></span></div>${body}</div>`;
  }

  // Biểu tượng cho từng loại khối trong cột kéo thả
  const VBI = { heading: "T", text: "¶", image: "🖼", cot: "◫", video: "▶", list: "☰", price: "₫", button: "🔘", form: "📝", order: "🛒", countdown: "⏱", spacer: "↕", features: "✨", faq: "❓", pricing: "💰", sticky: "📌", trial: "🎁" };
  // Ảnh vừa tải cần khoảng 2 phút mới có trên web: trong lúc đó xem bằng ảnh đang nằm trong máy
  const anhMoi = new Map();
  function thayAnhMoi(root) {
    if (!anhMoi.size) return;
    $$("img", root).forEach((i) => { const u = anhMoi.get(i.getAttribute("src")); if (u) i.src = u; });
    $$(".fb-bg-anh", root).forEach((x) => { for (const [k, u] of anhMoi) if (x.style.backgroundImage.includes(k)) x.style.backgroundImage = `url("${u}")`; });
  }
  const chonAnh = () => new Promise((ok) => { const i = document.createElement("input"); i.type = "file"; i.accept = "image/jpeg,image/png,image/webp"; i.addEventListener("change", () => ok(i.files[0])); i.addEventListener("cancel", () => ok(null)); i.click(); });
  async function funnelEdit(id, pageId) {
    const main = shell("pheu", `Đang tải…`);
    const f = await must(sb.from("td_funnels").select("*").eq("id", id).single());
    const pages = await must(sb.from("td_pages").select("*").eq("funnel_id", id).is("deleted_at", null).order("position").order("id"));
    let page = pages.find((p) => String(p.id) === String(pageId)) || pages[0];
    let dirty = false;
    state.products = await loadProducts();

    main.innerHTML = `${page ? '<div class="vbx-top">' : ""}<div class="head"><div><a href="#/so-do/${f.id}" class="muted">← Sơ đồ funnel</a><h1>${esc(f.name)}</h1>
        <div class="muted">luuvantuan.com/go/?p=${esc(f.slug)} · ${f.status === "chay" ? "đang chạy" : "nháp, khách chưa xem được"}</div></div>
      <div class="row"><button class="btn" id="fad">Link quảng cáo</button><button class="btn" id="fset">Cài đặt funnel</button>
        <button class="btn ${f.status === "chay" ? "" : "primary"}" id="pub">${f.status === "chay" ? "Tạm dừng" : "Cho chạy"}</button>
        ${f.status === "chay" ? `<a class="btn" target="_blank" href="${SITE}/go/?p=${esc(f.slug)}">Mở trang</a>` : ""}</div></div>
      <div class="steps">${pages.map((p, i) => `<a href="#/pheu/${id}/${p.id}" class="step ${p.id === page?.id ? "on" : ""}">Bước ${i + 1}: ${esc(p.title || "Không tên")} <small>${p.views} xem</small></a>`).join("")}
        <button class="btn sm" id="addp">+ Thêm bước</button></div>
      ${page ? `<div class="row vb-top"><label class="f grow">Tên bước<input id="ptitle" value="${esc(page.title)}"></label>
          <button class="btn primary" id="save">Lưu bước này</button><span class="muted" id="dirty"></span><button class="btn danger sm" id="delp">Xoá bước</button>
          <span class="vb-dev"><button type="button" class="btn sm" id="dev-d" title="Xem trên máy tính">💻</button><button type="button" class="btn sm" id="dev-m" title="Xem trên điện thoại">📱</button></span></div></div>
        <div class="vb">
          <div class="vb-pal"><h4>Kéo khối vào trang</h4><div class="vb-pal-grid">${Object.entries(BLOCKS).filter(([k]) => k !== "trial" || (state.isOwner && CHO_THUE)).map(([k, v]) => `<div class="vb-it" draggable="true" data-type="${k}" title="Kéo thả vào trang, hoặc bấm để thêm"><span class="vb-ic">${VBI[k] || "▫"}</span><span>${esc(v.label)}</span></div>`).join("")}</div>
            <p class="muted">Kéo khối thả vào trang. Bấm vào khối đã có trên trang để sửa. <b>Bấm đúp vào chữ</b> (tiêu đề, đoạn chữ, nút) để gõ ngay trên trang.</p></div>
          <div class="vb-page"><div id="pv"></div><div class="vb-dropend">＋ Kéo khối từ cột bên trái thả vào đây để thêm xuống cuối trang</div><div id="dropline"></div></div>
          <div class="vb-side" id="side"></div>
        </div>` : `<div class="empty">Funnel chưa có bước nào.</div>`}`;

    if (page) document.body.classList.add("vb-full");
    const blocks = page ? JSON.parse(JSON.stringify(page.blocks || [])) : [];
    const theme = page ? { ...(page.theme || {}) } : {};
    let sel = null;
    const mark = () => { dirty = true; $("#dirty").textContent = "Chưa lưu"; };
    const pvEl = () => $("#pv");
    // Gắn khung chọn và thanh công cụ nhỏ lên khối đang chọn trên trang
    const decorate = () => {
      $$(".vb-tb", pvEl()).forEach((x) => x.remove());
      $$(".fb-blk", pvEl()).forEach((el) => el.classList.toggle("sel", Number(el.dataset.bi) === sel));
      const el = sel === null ? null : $(`.fb-blk[data-bi="${sel}"]`, pvEl());
      if (!el) return;
      const tb = document.createElement("div");
      tb.className = "vb-tb";
      tb.innerHTML = `<span class="vb-grip" draggable="true" title="Kéo để đổi chỗ khối">⠿</span><button type="button" data-a="up" title="Lên">↑</button><button type="button" data-a="down" title="Xuống">↓</button><button type="button" data-a="dup" title="Nhân đôi">⧉</button><button type="button" data-a="del" title="Xoá">✕</button>`;
      el.appendChild(tb);
    };
    const preview = () => {
      FunnelRender.render({ funnel: f.slug, name: f.name, shop: state.ws?.name, step: pages.indexOf(page) + 1, total: pages.length, title: page.title, blocks, theme }, pvEl(), { preview: true, builder: true });
      thayAnhMoi(pvEl()); decorate();
    };
    const themeHtml = () => `<div class="blk"><h3 style="margin:0 0 8px">Giao diện của trang</h3><div class="row">
        <label class="f">Kiểu<select data-t="look">${[["xanh", "Xanh chè, sáng sủa"], ["am", "Ấm áp, màu đất"], ["toi", "Nền tối, nổi bật"]].map(([k, v]) => `<option value="${k}" ${(theme.look || "xanh") === k ? "selected" : ""}>${v}</option>`).join("")}</select></label>
        <label class="f">Màu nhấn<input type="color" data-t="accent" value="${esc(theme.accent || "#1f7a3a")}"></label>
        <label class="f">Kiểu chữ<select data-t="font"><option value="sans">Hiện đại</option><option value="serif" ${theme.font === "serif" ? "selected" : ""}>Có chân</option></select></label>
        <label class="f">Bề ngang<select data-t="width"><option value="hep">Gọn</option><option value="rong" ${theme.width === "rong" ? "selected" : ""}>Rộng</option></select></label></div>
        <p class="muted">Kéo khối từ cột bên trái thả vào trang. Bấm vào một khối trên trang để sửa nội dung khối đó ở đây. Mỗi khối có mục "Nền của khối" để đổi nền.</p></div>`;
    const renderSide = () => {
      $(".vb")?.classList.toggle("has-sel", sel !== null);
      $("#side").innerHTML = sel === null ? themeHtml() : `<button type="button" class="btn sm" id="unsel" style="margin-bottom:8px">← Giao diện trang</button>${blockEditor(blocks[sel], sel)}`;
    };
    const redraw = () => { renderSide(); preview(); };
    const select = (i) => { sel = i; renderSide(); decorate(); };
    const act = (a, i) => {
      if (a === "del") { if (!confirm("Xoá khối này?")) return; blocks.splice(i, 1); sel = null; }
      else if (a === "up" && i > 0) { [blocks[i - 1], blocks[i]] = [blocks[i], blocks[i - 1]]; sel = i - 1; }
      else if (a === "down" && i < blocks.length - 1) { [blocks[i + 1], blocks[i]] = [blocks[i], blocks[i + 1]]; sel = i + 1; }
      else if (a === "dup") { blocks.splice(i + 1, 0, JSON.parse(JSON.stringify(blocks[i]))); sel = i + 1; }
      else return;
      mark(); redraw();
    };
    if (page) {
      redraw();
      // Khung bên phải: sửa khối đang chọn hoặc giao diện trang
      $("#side").addEventListener("input", (e) => {
        const el = e.target;
        if (el.dataset.t) { theme[el.dataset.t] = el.value; mark(); preview(); return; }
        const box = el.closest(".blk"); if (!box || sel === null) return;
        const b = blocks[sel];
        if (el.dataset.bool) b[el.dataset.bool] = el.checked;
        else if (el.dataset.field) b.fields = $$("[data-field]", box).filter((x) => x.checked).map((x) => x.dataset.field);
        else if (el.dataset.k) {
          let v = el.value;
          if (el.dataset.lines !== undefined) v = v.split("\n").map((s) => s.trim()).filter(Boolean);
          else if (el.dataset.num !== undefined) v = Number(v);
          else if (el.dataset.dt !== undefined) v = v ? new Date(v).toISOString() : "";
          b[el.dataset.k] = v;
          if (/product_id$/.test(el.dataset.k)) {
            const x = (state.products || []).find((y) => y.id === v), pre = el.dataset.k === "bump_product_id" ? "bump_" : "";
            if (x) { b[pre + "product"] = x.name; b[pre + "price"] = Number(x.price); }
            mark(); renderSide(); preview(); return;
          }
          if (el.dataset.k === "bg") { mark(); renderSide(); preview(); return; }
        }
        mark(); preview();
      });
      $("#side").addEventListener("click", (e) => {
        if (e.target.closest("#unsel")) { sel = null; renderSide(); decorate(); return; }
        const tai = e.target.closest("[data-tai]");
        if (tai) {
          const b = blocks[sel], k = tai.dataset.tai;
          chonAnh().then(async (tep) => {
            if (!tep) return;
            tai.disabled = true; tai.textContent = "Đang tải…";
            try { const u = await taiAnh(tep, f.name, "trang"); anhMoi.set(u, URL.createObjectURL(tep)); b[k] = u; if (pvEl()?.isConnected && blocks.includes(b)) { mark(); redraw(); } }
            catch (er) { tai.disabled = false; tai.textContent = "Tải ảnh lên"; toast(er.message, true); }
          });
          return;
        }
        const btn = e.target.closest("[data-act]"); if (!btn) return;
        act(btn.dataset.act, Number(btn.closest(".blk").dataset.i));
      });
      // Bấm vào khối trên trang để chọn; bấm thanh công cụ nhỏ để lên/xuống/nhân đôi/xoá
      pvEl().addEventListener("click", (e) => {
        e.preventDefault();
        const tb = e.target.closest(".vb-tb button"), blk = e.target.closest(".fb-blk");
        if (tb && blk) { act(tb.dataset.a, Number(blk.dataset.bi)); return; }
        if (blk) select(Number(blk.dataset.bi)); else { sel = null; renderSide(); decorate(); }
      });
      // Bấm đúp vào chữ trên trang để gõ trực tiếp (tiêu đề, đoạn chữ, chữ trên nút, lời mời trên form). Enter hoặc bấm ra ngoài: lưu; Esc: bỏ
      const INLINE = { cot: [[".fb-h", "title", false], [".fb-text", "text", true], [".fb-btn", "label", false]], heading: [[".fb-h", "text", false]], text: [[".fb-text", "text", true]], button: [[".fb-btn", "label", false]], form: [[".fb-form-title", "title", false]] };
      pvEl().addEventListener("dblclick", (e) => {
        const blk = e.target.closest(".fb-blk"); if (!blk) return;
        const i = Number(blk.dataset.bi), b = blocks[i];
        for (const [css, field, multi] of INLINE[b?.type] || []) {
          const el = e.target.closest(css);
          if (!el || !blk.contains(el) || el.isContentEditable) continue;
          e.preventDefault();
          sel = i; renderSide(); decorate();
          el.contentEditable = "plaintext-only";
          if (el.contentEditable !== "plaintext-only") el.contentEditable = "true";
          el.classList.add("vb-editing");
          el.textContent = String(b[field] ?? "");
          el.focus();
          const rg = document.createRange(); rg.selectNodeContents(el);
          const sl = getSelection(); sl.removeAllRanges(); sl.addRange(rg);
          let closed = false;
          const onBlur = () => finish(true);
          const onKey = (ev) => {
            if (ev.isComposing) return;
            if (ev.key === "Escape") { ev.preventDefault(); finish(false); }
            else if (ev.key === "Enter" && (!multi || ev.ctrlKey || ev.metaKey)) { ev.preventDefault(); finish(true); }
          };
          const finish = (save) => {
            if (closed) return; closed = true;
            const raw = el.innerText.replace(/\u00a0/g, " ");
            const v = multi ? raw.replace(/\s+$/, "") : raw.replace(/\s*\n\s*/g, " ").trim();
            el.removeEventListener("blur", onBlur); el.removeEventListener("keydown", onKey);
            if (save && v !== String(b[field] ?? "")) { b[field] = v; mark(); }
            redraw();
          };
          el.addEventListener("blur", onBlur); el.addEventListener("keydown", onKey);
          return;
        }
      });
      // Bấm khối ở cột trái: thêm sau khối đang chọn (hoặc cuối trang)
      $(".vb-pal").addEventListener("click", (e) => {
        const it = e.target.closest(".vb-it"); if (!it) return;
        const at = sel === null ? blocks.length : sel + 1;
        blocks.splice(at, 0, BLOCKS[it.dataset.type].make()); sel = at;
        mark(); redraw();
        $(`.fb-blk[data-bi="${at}"]`, pvEl())?.scrollIntoView({ block: "nearest", behavior: "smooth" });
      });
      // Kéo thả: từ cột trái vào trang (thêm khối mới) hoặc nắm ⠿ trên khối đang chọn để đổi chỗ
      let drag = null;
      const cv = $(".vb-page"), line = $("#dropline");
      const slot = (y) => {
        const els = $$(".fb-blk", pvEl());
        const cr = cv.getBoundingClientRect();
        if (!els.length) return { idx: 0, y: cr.top + 10 };
        let best = null;
        for (const el of els) {
          const r = el.getBoundingClientRect(), mid = r.top + r.height / 2, d = Math.abs(y - mid);
          if (!best || d < best.d) best = { d, i: Number(el.dataset.bi), r, after: y > mid };
        }
        return { idx: best.i + (best.after ? 1 : 0), y: best.after ? best.r.bottom : best.r.top };
      };
      const hideLine = () => { line.style.display = "none"; };
      $(".vb-pal").addEventListener("dragstart", (e) => {
        const it = e.target.closest(".vb-it"); if (!it) return;
        drag = { type: "new", key: it.dataset.type }; e.dataTransfer.effectAllowed = "copy"; e.dataTransfer.setData("text/plain", it.dataset.type);
      });
      pvEl().addEventListener("dragstart", (e) => {
        const g = e.target.closest(".vb-grip"); if (!g) return;
        drag = { type: "move", from: Number(g.closest(".fb-blk").dataset.bi) }; e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", "move");
      });
      cv.addEventListener("dragover", (e) => {
        if (!drag) return;
        e.preventDefault(); e.dataTransfer.dropEffect = drag.type === "new" ? "copy" : "move";
        const s = slot(e.clientY), cr = cv.getBoundingClientRect();
        line.style.display = "block"; line.style.top = (s.y - cr.top + cv.scrollTop - 2) + "px";
      });
      cv.addEventListener("dragleave", (e) => { if (!cv.contains(e.relatedTarget)) hideLine(); });
      cv.addEventListener("drop", (e) => {
        if (!drag) return;
        e.preventDefault(); hideLine();
        const s = slot(e.clientY), d = drag; drag = null;
        if (d.type === "new") { blocks.splice(s.idx, 0, BLOCKS[d.key].make()); sel = s.idx; }
        else { let to = s.idx; if (to > d.from) to--; if (to === d.from) return; const [m] = blocks.splice(d.from, 1); blocks.splice(to, 0, m); sel = to; }
        mark(); redraw();
      });
      $(".vb").addEventListener("dragend", () => { drag = null; hideLine(); });
      $("#dev-d").addEventListener("click", () => cv.classList.remove("mobile"));
      $("#dev-m").addEventListener("click", () => cv.classList.add("mobile"));
      $("#ptitle").addEventListener("input", (e) => { page.title = e.target.value; mark(); });
      $("#save").addEventListener("click", async () => {
        await must(sb.from("td_pages").update({ title: page.title, blocks, theme }).eq("id", page.id));
        dirty = false; $("#dirty").textContent = "Đã lưu"; toast("Đã lưu");
      });
      $("#delp").addEventListener("click", async () => {
        if (!confirm(`Bỏ bước "${page.title}" vào thùng rác? Lấy lại được ở mục Thùng rác.`)) return;
        await must(sb.from("td_pages").update({ deleted_at: new Date().toISOString() }).eq("id", page.id));
        location.hash = `#/pheu/${id}`;
      });
      window.onbeforeunload = () => (dirty ? "Chưa lưu" : undefined);
    }
    $("#addp").addEventListener("click", async () => {
      const p = await must(sb.from("td_pages").insert({ workspace_id: f.workspace_id, funnel_id: f.id, position: pages.length + 1, title: `Bước ${pages.length + 1}`, blocks: [] }).select("id").single());
      location.hash = `#/pheu/${id}/${p.id}`;
    });
    $("#pub").addEventListener("click", async () => {
      const to = f.status === "chay" ? "nhap" : "chay";
      if (to === "chay" && pages.some((p) => /\[[^\]]{3,}\]/.test(JSON.stringify(p.blocks)))) {
        if (!confirm("Trang còn chữ mẫu trong ngoặc vuông [ ]. Vẫn cho chạy?")) return;
      }
      await must(sb.from("td_funnels").update({ status: to }).eq("id", f.id));
      toast(to === "chay" ? "Funnel đã chạy" : "Đã tạm dừng");
      route();
    });
    $("#fad").addEventListener("click", () => {
      const m = modal("Link quảng cáo", `<p class="muted">Dán link này vào quảng cáo thay cho link thường. Khách bấm vào rồi để lại thông tin thì mục Báo cáo biết khách tới từ quảng cáo nào.</p>
      <label class="f">Chạy trên<select name="s"><option value="facebook">Facebook / Instagram</option><option value="tiktok">TikTok</option><option value="zalo">Zalo</option></select></label>
      <label class="f">Tên chiến dịch<input name="c" maxlength="120" placeholder="vd. Tết 2027"></label>
      <label class="f">Tên mẫu quảng cáo (không bắt buộc)<input name="a" maxlength="120" placeholder="vd. Video 1"></label>
      <label class="f">Link<input name="l" readonly></label>${f.status === "chay" ? "" : `<p class="muted small">Funnel đang là nháp. Bấm Cho chạy thì khách mới mở được link này.</p>`}`,
      async (m) => { const u = $("[name=l]", m).value; try { await navigator.clipboard.writeText(u); toast("Đã chép link quảng cáo"); } catch (_) { prompt("Chép link này:", u); } }, "Chép link");
      const up = () => { const v = (n) => $(`[name=${n}]`, m).value.trim(); $("[name=l]", m).value = `${SITE}/go/?p=${f.slug}&utm_source=${v("s")}${v("c") ? "&utm_campaign=" + encodeURIComponent(v("c")) : ""}${v("a") ? "&utm_content=" + encodeURIComponent(v("a")) : ""}`; };
      m.addEventListener("input", up); up();
    });
    $("#fset").addEventListener("click", () => {
      const m = modal("Cài đặt funnel", `
      <label class="f">Tên funnel<input name="name" required value="${esc(f.name)}"></label>
      <label class="f">Đường dẫn<input name="slug" required value="${esc(f.slug)}"><small>Đổi đường dẫn thì link cũ hết chạy.</small></label>
      <label class="f">Sản phẩm<input name="product" value="${esc(f.product || "")}"></label>
      <label class="f">Nhãn gắn cho khách<input data-nhans name="tag" value="${esc(f.tag || "")}"><small>Khách đăng ký qua funnel này tự có nhãn pheu:${esc(f.slug)} và các nhãn ở đây. Chuỗi email chạy theo nhãn.</small></label>
      <hr><button type="button" class="btn danger sm" id="delf">Xoá cả funnel</button>`,
      async (m) => {
        const v = (n) => $(`[name=${n}]`, m).value.trim();
        await must(sb.from("td_funnels").update({ name: v("name"), slug: slugify(v("slug")), product: v("product") || null, tag: v("tag") || null }).eq("id", f.id));
        route();
      });
      $("#delf", m).addEventListener("click", async () => {
      if (!confirm(`Bỏ funnel "${f.name}" vào thùng rác? Trang khách xem sẽ tắt; lấy lại được ở mục Thùng rác. Khách đã đăng ký vẫn giữ.`)) return;
      await must(sb.from("td_funnels").update({ deleted_at: new Date().toISOString() }).eq("id", f.id));
      m.remove();
      location.hash = "#/pheu";
      });
    });
  }

  // ===== Khách hàng =====
  const STATUS = { "dang-nhan": ["Đang nhận email", "ok"], "cho-xac-nhan": ["Chờ xác nhận", "warn"], "da-huy": ["Đã huỷ nhận", "bad"], "chi-luu": ["Chỉ lưu liên lạc", ""] };
  const pill = (s) => `<span class="pill ${STATUS[s]?.[1] || ""}">${STATUS[s]?.[0] || s}</span>`;

  // ===== Nhập danh bạ từ file CSV hoặc Excel (.xlsx), đọc ngay trên trình duyệt, không dùng thư viện ngoài =====
  function parseCSV(text) {
    text = text.replace(/^\uFEFF/, "");
    const first = text.split(/\r?\n/, 1)[0] || "";
    const sep = (first.match(/;/g) || []).length > (first.match(/,/g) || []).length ? ";" : (first.includes("\t") && !first.includes(",") ? "\t" : ",");
    const rows = []; let row = [], cell = "", q = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
      else if (ch === '"') q = true;
      else if (ch === sep) { row.push(cell); cell = ""; }
      else if (ch === "\n" || ch === "\r") { if (ch === "\r" && text[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; }
      else cell += ch;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows.filter((r) => r.some((c) => String(c).trim()));
  }
  async function unzipEntry(buf, want) {
    const dv = new DataView(buf), u8 = new Uint8Array(buf);
    let eocd = -1;
    for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 70000); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) throw new Error("File Excel hỏng hoặc không phải .xlsx");
    let p = dv.getUint32(eocd + 16, true);
    const n = dv.getUint16(eocd + 10, true);
    for (let k = 0; k < n; k++) {
      const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
      const name = new TextDecoder().decode(u8.subarray(p + 46, p + 46 + nl));
      if (want(name)) {
        const start = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true);
        const data = u8.subarray(start, start + csize);
        if (method === 0) return new TextDecoder().decode(data);
        const ds = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
        return await new Response(ds).text();
      }
      p += 46 + nl + el + cl;
    }
    return null;
  }
  async function parseXLSX(buf) {
    const xml = (s) => new DOMParser().parseFromString(s, "application/xml");
    const ssXml = await unzipEntry(buf, (n) => n === "xl/sharedStrings.xml");
    const shared = ssXml ? [...xml(ssXml).getElementsByTagName("si")].map((si) => [...si.getElementsByTagName("t")].map((t) => t.textContent).join("")) : [];
    const sheet = await unzipEntry(buf, (n) => /^xl\/worksheets\/sheet\d*\.xml$/.test(n));
    if (!sheet) throw new Error("Không thấy trang tính trong file");
    const col = (ref) => { let n = 0; for (const ch of ref.replace(/\d+/g, "")) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };
    return [...xml(sheet).getElementsByTagName("row")].map((r) => {
      const out = [];
      for (const c of r.getElementsByTagName("c")) {
        const t = c.getAttribute("t"), v = c.getElementsByTagName("v")[0]?.textContent ?? "";
        out[col(c.getAttribute("r") || "A")] = t === "s" ? shared[Number(v)] ?? "" : t === "inlineStr" ? [...c.getElementsByTagName("t")].map((x) => x.textContent).join("") : v;
      }
      return Array.from(out, (x) => x ?? "");
    }).filter((r) => r.some((c) => String(c).trim()));
  }
  const IMP_GOC = [["", "(bỏ qua)"], ["name", "Họ tên"], ["email", "Email"], ["phone", "Số điện thoại"], ["tags", "Nhãn"], ["note", "Ghi chú"]];
  const guessField = (h) => { const s = norm(h); return /mail/.test(s) ? "email" : /(dien thoai|sdt|phone|mobile|zalo|so dt)/.test(s) ? "phone" : /(ten|name|khach)/.test(s) ? "name" : /(nhan|tag|nhom)/.test(s) ? "tags" : /(ghi chu|note)/.test(s) ? "note" : ""; };
  function norm(s) { return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase().trim(); }
  async function importContacts() {
    const IMP_FIELDS = [...IMP_GOC, ...(await keap.truong()).map((f) => ["r:" + f.key, f.name])], doan = (h) => IMP_FIELDS.slice(IMP_GOC.length).find(([, t]) => norm(t) === norm(h))?.[0] || guessField(h) || "";
    const m = modal("Nhập danh bạ", `<p class="muted">Chọn file CSV hoặc Excel (.xlsx). Dòng đầu là tên cột. Khách nhập vào chỉ được lưu liên lạc, không nhận email quảng cáo cho tới khi chính họ đăng ký và bấm xác nhận. Trùng email hoặc số điện thoại thì gộp, không tạo trùng.</p>
      <input type="file" id="f" accept=".csv,.txt,.xlsx,text/csv"><div id="map"></div>
      <label class="f">Gắn thêm nhãn cho cả file<input data-nhan1 name="tag" value="nhap-${new Date().toISOString().slice(0, 10)}" maxlength="60"></label>`, async (mm) => {
      if (!rows) { toast("Chọn file trước", true); return false; }
      const map = $$("[data-col]", mm).map((s) => s.value);
      if (!map.includes("email") && !map.includes("phone")) { toast("Cần ít nhất cột Email hoặc Số điện thoại", true); return false; }
      const data = rows.slice(1).map((r) => { const o = {}; map.forEach((f, i) => { if (f) o[f] = o[f] ? o[f] + ", " + r[i] : String(r[i] ?? ""); }); if (/^[1-9]\d{8}$/.test(String(o.phone || "").replace(/\D/g, ""))) o.phone = "0" + String(o.phone).replace(/\D/g, ""); return o; }); // Excel làm mất số 0 đầu
      const tot = { moi: 0, gop: 0, bo: 0, het_cho: 0 };
      for (let i = 0; i < data.length; i += 500) {
        $("button.primary", mm).textContent = `Đang nhập ${Math.min(i + 500, data.length)}/${data.length}…`;
        const { data: r, error } = await sb.rpc("td_import_contacts", { p_ws: W(), p_rows: data.slice(i, i + 500), p_tag: $("[name=tag]", mm).value.trim() || null });
        if (error) { toast(error.message, true); return false; }
        for (const k in tot) tot[k] += r[k] || 0;
      }
      await keap.nhapRieng(data).catch((e) => toast("Khách đã nhập, nhưng trường riêng chưa ghi hết: " + e.message, true));
      alert(`Xong: ${tot.moi} khách mới, ${tot.gop} người đã có (đã gộp), ${tot.bo} dòng bỏ qua vì thiếu email và số điện thoại${tot.het_cho ? `, ${tot.het_cho} người chưa nhập vì gói đã đủ số khách` : ""}.`);
      route();
    }, "Nhập");
    let rows = null;
    $("#f", m).addEventListener("change", async (e) => {
      const file = e.target.files[0]; if (!file) return;
      if (file.size > 10 * 1024 * 1024) return toast("File lớn quá 10MB, tách nhỏ giúp nhé", true);
      try { rows = /\.xlsx$/i.test(file.name) ? await parseXLSX(await file.arrayBuffer()) : parseCSV(await file.text()); }
      catch (err) { rows = null; return toast(err.message || "Không đọc được file", true); }
      if (rows.length < 2) { rows = null; return toast("File không có dòng dữ liệu nào", true); }
      const head = rows[0];
      $("#map", m).innerHTML = `<p><b>${rows.length - 1}</b> dòng. Chọn cột nào là gì:</p><table class="tbl"><tr>${head.map((h, i) => `<th>${esc(h)}<br><select data-col="${i}">${IMP_FIELDS.map(([k, t]) => `<option value="${k}" ${doan(h) === k ? "selected" : ""}>${t}</option>`).join("")}</select></th>`).join("")}</tr>
        ${rows.slice(1, 4).map((r) => `<tr>${head.map((_, i) => `<td>${esc(r[i] ?? "")}</td>`).join("")}</tr>`).join("")}</table>`;
    });
  }

  function addContact() {
    const mk = modal("Thêm khách", `
      <label class="f">Họ tên<input name="name" maxlength="80"></label>
      <label class="f">Email<input name="email" type="email"></label>
      <label class="f">Số điện thoại<input name="phone"></label>
      <label class="f">Nhãn (bấm chọn bên dưới hoặc gõ nhãn mới)<input name="tags"></label>
      <label class="f">Ghi chú<textarea name="notes" rows="2"></textarea></label>
      <p class="muted">Khách thêm tay chỉ được lưu liên lạc. Muốn gửi email marketing, khách phải tự đăng ký và bấm xác nhận qua một funnel (luật chống thư rác).</p>`,
      async (m) => {
        const v = (n) => $(`[name=${n}]`, m).value.trim();
        if (!v("email") && !v("phone")) { toast("Cần email hoặc số điện thoại", true); return false; }
        const r = await must(sb.from("td_contacts").insert({ workspace_id: W(), name: v("name") || null, email: v("email").toLowerCase() || null, phone: v("phone") || null, tags: tagList(v("tags")), notes: v("notes") || null, source: "them-tay", status: "chi-luu" }).select("id").single());
        const rg = docRieng?.() || {}; if (Object.keys(rg).length) await keap.luuRieng(r.id, rg);
        toast("Đã thêm khách"); location.hash = "#/khach/" + r.id;
      });
    let docRieng = null; keap.oThem(mk).then((f) => { docRieng = f; }, console.error);
    chonNhan($("[name=tags]", mk));
  }
  // Chọn nhiều khách: gắn nhãn, bỏ nhãn, bỏ vào thùng rác
  // Đưa người đã chọn trong danh bạ vào một chiến dịch: chiến dịch bắt đầu bằng nhãn, nên gắn nhãn đó là khách vào
  async function toCampaign(list) {
    const cps = await must(sb.from("td_campaigns").select("id, name, active, graph").eq("workspace_id", W()).is("deleted_at", null).order("updated_at", { ascending: false }));
    const src = (c) => Object.values(c.graph?.drawflow?.Home?.data || {}).find((n) => n.name === "nguon-nhan" && String(n.data?.match || "").trim())?.data.match.trim();
    const ok = cps.map((c) => ({ ...c, tag: src(c) })).filter((c) => c.tag), nhan = list.filter((c) => c.status === "dang-nhan").length;
    const m = modal(`Cho ${list.length} người vào chiến dịch nào?`, ok.map((c) => `<button type="button" class="pick" data-c="${c.id}" ${c.active ? "" : "disabled"}><b>${esc(c.name)}</b><br><span class="muted">${c.active ? "đang bật" : "đang tắt, bật lên mới cho người vào được"}</span></button>`).join("")
      + `<button type="button" class="pick" data-c="moi"><b>+ Tạo chiến dịch mới cho nhóm này</b><br><span class="muted">Viết thư xong, bật lên rồi quay lại đây chọn</span></button>
      ${nhan < list.length ? `<p class="muted small">Chiến dịch chỉ gửi email cho người đã đồng ý nhận thư: ${nhan}/${list.length} người. Các bước khác vẫn chạy cho mọi người.</p>` : ""}`, async () => {}, "Đóng");
    $("button.primary", m).hidden = true;
    m.addEventListener("click", async (e) => {
      const k = e.target.closest("[data-c]")?.dataset.c; if (!k) return;
      if (k === "moi") {
        const tag = "nhom-" + Date.now().toString(36);
        const graph = dfGraph([[1, "nguon-nhan", { match: tag }, 30, 60], [2, "gui-email", { subject: "", body: "Chào {ten},\n\n" }, 270, 60]], [[1, 2]]);
        const c = await must(sb.from("td_campaigns").insert({ workspace_id: W(), name: "Chiến dịch cho danh bạ", graph }).select("id").single());
        m.remove(); location.hash = `#/tu-dong/${c.id}`; return;
      }
      const cp = ok.find((c) => String(c.id) === k), moi = list.filter((c) => !(c.tags || []).includes(cp.tag));
      if (!moi.length) return toast("Những người này đã vào chiến dịch đó rồi", true);
      if (!confirm(`Cho ${moi.length} người vào "${cp.name}"? Chiến dịch chạy ngay cho họ.${moi.length < list.length ? ` ${list.length - moi.length} người đã vào từ trước nên bỏ qua.` : ""}`)) return;
      m.remove();
      let n = 0;
      for (const c of moi) { const { error } = await sb.from("td_contacts").update({ tags: [...(c.tags || []), cp.tag] }).eq("id", c.id); if (error) { toast(`Đã cho ${n}/${moi.length} người vào, dừng vì: ${error.message}`, true); return; } n++; }
      toast(`Đã cho ${n} người vào "${cp.name}"`); route();
    });
  }
  // Gửi một thư cho những người đã tick: vào thẳng màn soạn. Học viên trang học thì gửi được cả khi chưa tick đồng ý (máy chủ kiểm lại, migration 51)
  async function guiNhom(list) {
    const co = list.filter((c) => c.email && (c.status === "dang-nhan" || (["chi-luu", "cho-xac-nhan"].includes(c.status) && (c.tags || []).includes("thanh-vien-hoc")))), bo = list.length - co.length;
    const soan = async () => {
      const b = await must(sb.from("td_broadcasts").insert({ workspace_id: W(), name: `${co.length} người chọn từ Danh bạ ${new Date().toLocaleDateString("vi-VN")}`, subject: "", body: "Chào {ten},\n\n", contact_ids: co.map((c) => c.id) }).select("id").single());
      location.hash = `#/hang-loat/${b.id}`;
    };
    if (!bo) return soan();
    const khong = list.filter((c) => !c.email).length, huy = list.filter((c) => c.email && c.status === "da-huy").length, chua = bo - khong - huy;
    const vi = [khong && `${khong} người không có email`, chua && `${chua} người chưa đồng ý nhận thư`, huy && `${huy} người đã huỷ nhận`].filter(Boolean).join(", ");
    const m = modal(co.length ? `Gửi email cho ${co.length}/${list.length} người` : "Chưa gửi được cho nhóm này", `<p>${co.length ? "Bỏ qua: " : ""}${vi}.</p>`, soan, "Soạn thư");
    if (!co.length) $("button.primary", m).hidden = true;
  }
  function bindBulk(rows) {
    const bar = $("#bulk"); if (!bar) return;
    const picked = () => $$("[data-ck]:checked").map((x) => rows.find((r) => r.id === Number(x.dataset.ck)));
    const sync = () => { const n = picked().length; bar.hidden = !n; $("b", bar).textContent = `Đã chọn ${n} khách`; $("#ckAll").checked = n === rows.length; };
    $("#list").addEventListener("change", (e) => { if (e.target.id === "ckAll") $$("[data-ck]").forEach((x) => { x.checked = e.target.checked; }); sync(); });
    const each = async (list, f) => { let ok = 0; for (const c of list) { const { error } = await f(c); if (error) { toast(`Đã làm ${ok}/${list.length} khách, dừng vì: ${error.message}`, true); return; } ok++; } toast(`Đã cập nhật ${ok} khách`); };
    const upd = (c, v) => sb.from("td_contacts").update(v).eq("id", c.id);
    bar.addEventListener("click", (e) => {
      const k = e.target.dataset.b, list = picked(); if (!k || !list.length) return;
      if (k === "xoa") {
        if (confirm(`Bỏ ${list.length} khách vào thùng rác? Chuỗi email đang chạy của họ sẽ dừng. Lấy lại được ở Thùng rác.`)) each(list, (c) => upd(c, { deleted_at: new Date().toISOString() })).then(route);
        return;
      }
      if (k === "mail") { guiNhom(list).catch((err) => { console.error(err); toast(err.message, true); }); return; }
      if (k === "cd") { toCampaign(list).catch((err) => console.error(err)); return; }
      const add = k === "gan";
      const mn = modal(`${add ? "Gắn" : "Bỏ"} nhãn cho ${list.length} khách`, `<label class="f">${add ? "Nhãn (bấm chọn bên dưới hoặc gõ nhãn mới)" : "Bấm nhãn muốn bỏ"}<input name="t" required></label>${add ? '<p class="muted">Chiến dịch đang bật mà bắt đầu bằng nhãn này sẽ chạy cho các khách đã chọn.</p>' : ""}`, async (m) => {
        const t = tagList($("[name=t]", m).value); if (!t.length) return false;
        await each(list, (c) => upd(c, { tags: add ? [...new Set([...(c.tags || []), ...t])] : (c.tags || []).filter((x) => !t.includes(x)) })); route();
      }, add ? "Gắn nhãn" : "Bỏ nhãn");
      chonNhan($("[name=t]", mn), add ? null : [...new Set(list.flatMap((c) => c.tags || []))]);
    });
  }

  const zalo = (c) => (c.phone ? `https://zalo.me/${esc(c.phone.replace(/^\+?84/, "0").replace(/\D/g, ""))}` : "");
  // Danh bạ chia theo cách liên lạc được; một người có nhiều cách thì nằm ở nhiều thẻ
  const LL = {
    sdt: ["📞 Số điện thoại", (x) => x.gt("phone", ""), "Chưa có ai để lại số điện thoại. Khách đặt hàng là có số ngay."],
    email: ["✉️ Email", (x) => x.gt("email", ""), "Chưa có ai có email."],
    messenger: ["💙 Messenger", (x) => x.not("meta->>psid", "is", null), "Chưa có ai nhắn Trang Facebook."],
    zalo: ["🔵 Zalo", (x) => x.not("meta->>zalo_id", "is", null), 'Chưa có ai nhắn Zalo OA. Nếu chưa nối thì vào <a href="#/ket-noi">Kết nối</a>. Người có số điện thoại vẫn bấm được nút Zalo ở thẻ Số điện thoại.'],
  };
  async function contacts() {
    const q = new URLSearchParams(location.hash.split("?")[1] || "");
    const ll = Object.hasOwn(LL, q.get("ll") || "") ? q.get("ll") : "";
    const toi = (k) => { const p = new URLSearchParams(q); p.delete("ll"); if (k) p.set("ll", k); return "#/khach" + (p.size ? "?" + p : ""); };
    const main = shell("khach", `<div class="head"><h1>Danh bạ</h1><div class="row"><button class="btn" id="imp">Nhập file</button><button class="btn" id="csv">Tải CSV</button><button class="btn primary" id="add">+ Thêm khách</button></div></div>
      <div class="tabs ib-kenh">${[["", "Tất cả"], ...Object.entries(LL).map(([k, v]) => [k, v[0]])].map(([k, t]) => `<a class="${ll === k ? "on" : ""}" href="${esc(toi(k))}">${t} <span data-dem="${k}"></span></a>`).join("")}</div>
      <div class="row filters"><input id="s" placeholder="Tìm tên, email, số điện thoại" value="${esc(q.get("s") || "")}">
        <select id="st"><option value="">Mọi trạng thái</option>${Object.entries(STATUS).map(([k, v]) => `<option value="${k}" ${q.get("st") === k ? "selected" : ""}>${v[0]}</option>`).join("")}</select>
        <input id="tg" data-nhan1 placeholder="Nhãn" value="${esc(q.get("tg") || "")}">
        <input id="dm" type="number" min="0" placeholder="Điểm từ" class="w90" value="${esc(q.get("dm") || "")}" title="Điểm: đăng ký +5, xác nhận email +10, đặt hàng +20, thanh toán +50, mở thư +1, bấm link trong thư +3">
        <select id="sx" aria-label="Xếp theo">${[["", "Mới nhất"], ["ten", "Theo tên"], ["diem", "Theo điểm"]].map(([k, t]) => `<option value="${k}" ${(q.get("sx") || "") === k ? "selected" : ""}>${t}</option>`).join("")}</select></div><div id="list">Đang tải…</div>`);
    const s = (q.get("s") || "").replace(/[%,()]/g, " ").trim();
    const loc = (x, k) => {
      x = x.eq("workspace_id", W()).is("deleted_at", null);
      if (s) x = x.or(`name.ilike.%${s}%,email.ilike.%${s}%,phone.ilike.%${s}%`);
      if (q.get("st")) x = x.eq("status", q.get("st"));
      if (q.get("tg")) x = x.contains("tags", [q.get("tg")]);
      if (Number(q.get("dm")) > 0) x = x.gte("score", Number(q.get("dm")));
      return k ? LL[k][1](x) : x;
    };
    // Số người ở mỗi thẻ, tính theo đúng bộ lọc đang chọn
    for (const k of ["", ...Object.keys(LL)]) loc(sb.from("td_contacts").select("id", { count: "exact", head: true }), k).then((r) => { const el = $(`[data-dem="${k}"]`, main); if (el && r.count != null) el.textContent = r.count; });
    const query = loc(sb.from("td_contacts").select("id, name, email, phone, status, tags, source, created_at, score, meta", { count: "exact" }), ll).order({ diem: "score", ten: "name" }[q.get("sx")] || "created_at", { ascending: q.get("sx") === "ten", nullsFirst: false }).limit(200);
    const { data: rows, count, error } = await query;
    if (error) return toast(error.message, true);
    // nhiệm vụ đang mở của từng người, việc gần hạn nhất đứng trước
    const nvs = rows.length ? (await sb.from("td_tasks").select("id, title, due_at, contact_id").in("contact_id", rows.map((c) => c.id)).is("deleted_at", null).neq("status", "xong").order("due_at", { ascending: true, nullsFirst: false })).data || [] : [];
    if (!main.isConnected) return;
    const nv = (c) => {
      const l = nvs.filter((t) => t.contact_id === c.id), t = l[0]; if (!t) return "";
      const tre = t.due_at && new Date(t.due_at) < new Date();
      return `<a href="#/khach/${c.id}" data-nv="${c.id}" class="${tre ? "late" : ""}">${esc(t.title)}${t.due_at ? " · " + new Date(t.due_at).toLocaleDateString("vi-VN", { day: "numeric", month: "numeric" }) : ""}</a>${l.length > 1 ? ` <span class="muted">+${l.length - 1}</span>` : ""}`;
    };
    $("#list", main).innerHTML = rows.length ? `<div class="muted">${count} khách${count > 200 ? " (hiện 200 người mới nhất)" : ""}</div><div class="bulk" id="bulk" hidden><b></b><button class="btn sm primary" data-b="mail">Gửi email</button><button class="btn sm" data-b="cd">Cho vào chiến dịch</button><button class="btn sm" data-b="gan">Gắn nhãn</button><button class="btn sm" data-b="bo">Bỏ nhãn</button><button class="btn sm danger" data-b="xoa">Bỏ vào thùng rác</button></div><table class="tbl book"><thead><tr><th class="ck"><input type="checkbox" id="ckAll" aria-label="Chọn tất cả khách đang hiện"></th><th>Tên</th><th>Liên lạc</th><th>Trạng thái</th>${q.get("sx") === "diem" ? "<th>Điểm</th>" : ""}<th>Nhãn</th><th>Nhiệm vụ</th><th></th></tr></thead><tbody>
      ${rows.map((c) => `<tr><td class="ck"><input type="checkbox" data-ck="${c.id}" aria-label="Chọn ${esc(cname(c))}"></td><td><a class="who" href="#/khach/${c.id}"><i class="av">${esc(initials(cname(c)))}</i><b>${esc(c.name || cname(c) || "(chưa có tên)")}</b></a></td>
        <td>${[c.phone, c.email, c.meta?.psid && "Messenger", c.meta?.zalo_id && "Zalo"].filter(Boolean).map(esc).join(" · ")}</td><td>${pill(c.status)}</td>${q.get("sx") === "diem" ? `<td><b>${c.score || 0}</b></td>` : ""}
        <td>${(c.tags || []).map((t) => `<span class="tag">${esc(t)}</span>`).join(" ")}</td><td class="nv">${nv(c)}</td>
        <td class="right nw"><button class="btn sm" data-task="${c.id}">Nhiệm vụ</button> ${c.email ? `<button class="btn sm" data-mail="${c.id}">Email</button> ` : ""}${c.meta?.psid ? `<a class="btn sm" href="#/hop-thu/${c.id}?kenh=messenger">Messenger</a> ` : ""}${c.meta?.zalo_id ? `<a class="btn sm" href="#/hop-thu/${c.id}?kenh=zalo">Zalo</a> ` : zalo(c) ? `<a class="btn sm" target="_blank" rel="noopener" href="${zalo(c)}">Zalo</a> ` : ""}${/^https:\/\/www\.facebook\.com\//.test(c.meta?.hoc?.facebook || "") ? `<a class="btn sm" target="_blank" rel="noopener" href="${esc(c.meta.hoc.facebook)}">Facebook</a> ` : ""}<button class="btn sm" data-note="${c.id}">Ghi chú</button></td></tr>`).join("")}</tbody></table>` : `<div class="empty">${ll && !(s || q.get("st") || q.get("tg") || q.get("dm")) ? LL[ll][2] : `Chưa có khách nào${s || q.get("st") || q.get("tg") || q.get("dm") ? " khớp bộ lọc" : ""}.`}</div>`;
    const apply = () => { const p = new URLSearchParams(); if (ll) p.set("ll", ll); if ($("#s").value) p.set("s", $("#s").value); if ($("#st").value) p.set("st", $("#st").value); if ($("#tg").value) p.set("tg", $("#tg").value); if (Number($("#dm").value) > 0) p.set("dm", $("#dm").value); if ($("#sx").value) p.set("sx", $("#sx").value); location.hash = "#/khach?" + p; };
    $("#s").addEventListener("change", apply); $("#st").addEventListener("change", apply); $("#tg").addEventListener("change", apply); $("#dm").addEventListener("change", apply); $("#sx").addEventListener("change", apply);
    $("#add").addEventListener("click", addContact);
    $("#list", main).addEventListener("click", (e) => {
      const d = e.target.dataset, c = rows.find((x) => String(x.id) === (d.mail || d.note || d.task || d.nv)); if (!c) return;
      if (d.nv) _ctab = { id: c.id, tab: "vc" }; // mở hồ sơ đúng tab nhiệm vụ
      else if (d.mail) mailForm(c); else if (d.task) taskForm({ contact: c }); else noteForm(c);
    });
    bindBulk(rows); keap.danhBa(main, rows).catch(console.error);
    $("#imp").addEventListener("click", importContacts);
    $("#csv").addEventListener("click", async () => {
      const all = await must((ll ? LL[ll][1] : (x) => x)(sb.from("td_contacts").select("name, email, phone, status, tags, source, created_at, confirmed_at, meta").eq("workspace_id", W()).is("deleted_at", null)).order("created_at").limit(10000));
      const fs = await keap.truong(), cell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
      const csv = "\ufeffTên,Email,SĐT,Trạng thái,Nhãn,Nguồn,Ngày đăng ký,Ngày xác nhận" + fs.map((f) => "," + cell(f.name)).join("") + "\n" + all.map((c) => [c.name, c.email, c.phone, STATUS[c.status]?.[0] || c.status, (c.tags || []).join(" "), c.source, c.created_at, c.confirmed_at, ...fs.map((f) => keap.hien(f, c.meta?.rieng?.[f.key]))].map(cell).join(",")).join("\n");
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
      a.download = `khach-hang-${ll ? ll + "-" : ""}${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
    });
  }

  // ===== Hồ sơ khách đầy đủ =====
  const isBoss = () => state.isOwner || state.ws?.role === "chu";
  let _people = null;
  async function people() {
    if (!_people || _people.ws !== W()) _people = { ws: W(), list: [].concat((await sb.rpc("td_people", { p_ws: W() })).data || []) };
    return _people.list;
  }
  const cname = (c) => c ? (c.name || c.email || c.phone || "(chưa có tên)") : "";
  // Chọn một khách: gõ tên, số điện thoại hoặc email
  function pickContact(title, notId) {
    return new Promise((resolve) => {
      let chosen = null;
      const m = modal(title, `<label class="f">Tìm khách<input name="q" placeholder="tên, số điện thoại hoặc email" autocomplete="off"></label><div id="pk" class="pick-list"><p class="muted">Gõ ít nhất 2 chữ.</p></div>`,
        async () => { resolve(chosen); return !!chosen || (toast("Chọn một khách trong danh sách", true), false); }, "Chọn");
      $("[data-x]", m).addEventListener("click", () => resolve(null));
      let timer;
      $("[name=q]", m).addEventListener("input", (e) => {
        clearTimeout(timer);
        const q = e.target.value.trim().replace(/[%,()]/g, " ");
        if (q.length < 2) return;
        timer = setTimeout(async () => {
          const rows = await must(sb.from("td_contacts").select("id, name, email, phone").eq("workspace_id", W()).is("deleted_at", null)
            .or(`name.ilike.%${q}%,phone.ilike.%${q}%,email.ilike.%${q}%`).limit(8));
          $("#pk", m).innerHTML = rows.filter((r) => r.id !== notId).map((r) => `<button type="button" class="pick" data-id="${r.id}"><b>${esc(cname(r))}</b> <span class="muted">${esc(r.phone || "")} ${esc(r.email || "")}</span></button>`).join("") || '<p class="muted">Không thấy ai.</p>';
          $$(".pick", m).forEach((b) => b.addEventListener("click", () => { $$(".pick", m).forEach((x) => x.classList.remove("on")); b.classList.add("on"); chosen = rows.find((r) => r.id === Number(b.dataset.id)); }));
        }, 250);
      });
    });
  }
  const TL = {
    "khach-noi": ["💬", "Khách nói"], "shop-noi": ["🤖", "Shop trả lời"], "ghi-chu": ["📝", "Ghi chú"], viec: ["✅", "Việc"],
    don: ["🧾", "Đơn hàng"], thu: ["✉️", "Email"], "su-kien": ["•", ""],
  };
  const EV = { "dang-ky": "Điền form", "bot-luu": "Cho chatbot biết thông tin", "nguon-qc": "Tới từ quảng cáo", "xac-nhan": "Xác nhận nhận email", "huy-nhan": "Huỷ nhận email", "thanh-toan": "Thanh toán", "dat-hang": "Đặt hàng", "da-giao": "Đã giao hàng", "co-hoi": "Chuyển cột chốt đơn", "xong-viec": "Xong việc", "thu-doi": "Thư bị dội", "bao-thu-rac": "Báo thư rác", "gia-han": "Gia hạn", "form-noi-bo": "Form điền hộ", "chien-dich-bo-qua": "Chiến dịch bỏ qua một bước" };
  const TASK_ST = { "can-lam": "Cần làm", "dang-lam": "Đang làm", xong: "Xong" };
  function tlLine(r) {
    const [ic, lb] = TL[r.kind] || ["•", r.kind];
    let text = esc(cheKhoa(r.body));
    if (r.kind === "su-kien") {
      let d = {}; try { d = JSON.parse(r.body || "{}"); } catch (_) { /* bỏ qua */ }
      text = `<b>${esc(EV[r.title] || r.title)}</b>${d.src ? " " + esc(AD_SRC[d.src] || d.src) + (d.camp ? " · " + esc(d.camp) : "") + (d.ad ? " · " + esc(d.ad) : "") : ""}${d.funnel ? " · funnel " + esc(d.funnel) : ""}${d.stage ? " · " + esc(d.title) + " → " + esc(d.stage) : ""}${d.title && !d.stage ? " · " + esc(d.title) : ""}${d.form ? " · " + esc(d.form) : ""}`;
    } else if (r.kind === "khach-noi" || r.kind === "shop-noi") text = `<span class="muted">${esc(r.title)}:</span> ${text}`;
    else if (r.kind === "viec") text = `${text} <span class="pill">${TASK_ST[r.title] || esc(r.title)}</span>`;
    else if (r.kind === "don") text = `${text} <span class="pill ${r.title === "da-thanh-toan" ? "ok" : ""}">${r.title === "da-thanh-toan" ? "đã trả" : r.title === "huy" ? "huỷ" : "chờ trả"}</span>`;
    else if (r.kind === "thu" && r.title === "thu-rieng") {
      let d = {}; try { d = JSON.parse(r.body || "{}"); } catch (_) { /* bỏ qua */ }
      text = `<details><summary>Thư riêng · <b>${esc(d.subject)}</b></summary><div class="pre">${esc(d.body)}</div></details>`;
    } else if (r.kind === "thu" && (r.title === "den" || r.title === "di")) text = `<details><summary><b>${r.title === "den" ? "Khách gửi" : "Mình gửi"}</b> · ${esc(cheKhoa(r.body).replace(/\s+/g, " ").slice(0, 80))}</summary><div class="pre">${text}</div></details>`;
    else if (r.kind === "thu") text = `${esc(r.title === "xac-nhan" ? "Thư xác nhận" : r.title === "hang-loat" ? "Thư gửi hàng loạt" : "Thư tự động")} · ${text}`;
    else if (r.kind === "ghi-chu") text = `${r.title === "ghim" ? "📌 " : ""}<span class="pre">${text}</span>${r.who ? ` <span class="muted">· ${esc(r.who)}</span>` : ""}`;
    return `<div class="tl ${r.kind}"><span class="tl-ic" title="${esc(lb)}">${ic}</span><div><span class="muted">${fmtDate(r.at)}</span> ${text}</div></div>`;
  }

  // Thư riêng gửi một khách: hàm máy chủ "gui-thu"
  const canMail = (c) => (!c.email ? "Khách này chưa có email. Điền email ở khung Thông tin rồi bấm Lưu." : c.status === "da-huy" ? "Khách này đã chọn không nhận thư nữa." : "");
  async function guiThu(contact_id, subject, body) {
    const { data: ss } = await sb.auth.getSession();
    const res = await fetch(SB_URL + "/functions/v1/gui-thu", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + (ss.session?.access_token || "") }, body: JSON.stringify({ contact_id, subject, body }) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(j.error || "Lỗi " + res.status);
    return j;
  }
  function mailForm(c) {
    const why = canMail(c); if (why) return toast(why, true);
    const nhap = "thu-nhap-" + c.id; let cu = {}; try { cu = JSON.parse(sessionStorage.getItem(nhap) || "{}"); } catch (_) { /* bỏ qua */ }
    const m = modal(`Gửi email cho ${cname(c)}`, `<p class="muted">Tới: <b>${esc(c.email)}</b></p>
      <label class="f">Tiêu đề<input name="subject" required maxlength="200" value="${esc(cu.subject || "")}"></label>
      <label class="f">Nội dung (gõ {ten} để chèn tên khách)<textarea name="body" rows="10" required maxlength="20000">${esc(cu.body || `Chào ${c.name || "bạn"},\n\n`)}</textarea></label>
      <p class="muted small">Thư riêng, gửi ngay cho một mình khách này. Thư quảng cáo thì dùng Gửi hàng loạt.</p>`,
      async (m) => {
        const v = (n) => $(`[name=${n}]`, m).value.trim();
        try {
          const j = await guiThu(c.id, keap.dien(v("subject"), c), keap.dien(v("body"), c));
          sessionStorage.removeItem(nhap); _ctab = { id: c.id, tab: "em" };
          toast(`Đã gửi tới ${j.to}`); route();
        } catch (err) { toast(err.message === "Failed to fetch" ? "Mất mạng, thư chưa chắc đã gửi. Xem mục Thư đã gửi trước khi gửi lại." : err.message, true); return false; }
      }, "Gửi thư");
    $(".modal-box", m).classList.add("wide", "thu-rieng");
    { const t = $("[name=body]", m); t.setSelectionRange(t.value.length, t.value.length); } // con trỏ nằm sau lời chào
    // Giữ nháp trong tab này, lỡ đóng thì mở lại còn chữ
    m.addEventListener("input", () => sessionStorage.setItem(nhap, JSON.stringify({ subject: $("[name=subject]", m).value, body: $("[name=body]", m).value })));
  }

  let _ctab = {};
  async function contactView(id) {
    const main = shell("khach", "Đang tải…");
    const c = await must(sb.from("td_contacts").select("*").eq("id", id).single());
    const [en, orders, tasks, links, kids, ref, ppl] = await Promise.all([
      must(sb.from("td_enrollments").select("status, next_position, next_at, td_sequences(name)").eq("contact_id", id)),
      must(sb.from("td_orders").select("id, code, product, amount, status, created_at, paid_at, token").eq("contact_id", id).is("deleted_at", null).order("created_at", { ascending: false })),
      must(sb.from("td_tasks").select("id, title, status, due_at, assignee").eq("contact_id", id).is("deleted_at", null).neq("status", "xong").order("due_at", { ascending: true, nullsFirst: false })),
      must(sb.from("td_contact_links").select("id, a, b, label").is("deleted_at", null).or(`a.eq.${id},b.eq.${id}`)),
      must(sb.from("td_contacts").select("id, name, email, phone").eq("referred_by", id).is("deleted_at", null).limit(50)),
      c.referred_by ? must(sb.from("td_contacts").select("id, name, email, phone").eq("id", c.referred_by).maybeSingle()) : null,
      people(),
    ]);
    const otherIds = links.map((l) => (l.a === c.id ? l.b : l.a));
    const others = otherIds.length ? await must(sb.from("td_contacts").select("id, name, email, phone").in("id", otherIds)) : [];
    const paid = orders.filter((o) => o.status === "da-thanh-toan");
    const total = paid.reduce((s, o) => s + Number(o.amount || 0), 0);
    const statusOpts = ["chi-luu", "da-huy"].concat(c.status === "dang-nhan" || c.status === "cho-xac-nhan" ? [c.status] : []);
    const pname = (u) => esc(ppl.find((p) => p.user_id === u)?.name || "");
    const tab = _ctab.id === c.id ? _ctab.tab : "hd";
    main.innerHTML = `<a href="#/khach" class="muted">← Danh sách khách</a>
      <div class="chead"><i class="av big">${esc(initials(cname(c)))}</i><div class="grow"><h1>${esc(cname(c))}</h1>
        <p class="muted">${pill(c.status)} ${c.score || 0} điểm · ${paid.length} đơn đã trả · tổng ${money(total)} · nguồn ${esc(c.source || "chưa rõ")} · từ ${fmtDate(c.created_at)}</p></div>
        <div class="row"><button class="btn primary" id="mail1">Gửi email</button><button class="btn" id="qnote">Ghi chú</button><button class="btn" id="addtask">+ Nhiệm vụ</button><button class="btn" id="addo">Lên đơn</button><button class="btn" id="addq">Báo giá</button>
          ${c.phone ? `<a class="btn" target="_blank" rel="noopener" href="https://zalo.me/${esc(c.phone.replace(/^\+?84/, "0").replace(/\D/g, ""))}">Nhắn Zalo</a>` : ""}</div></div>
      <div class="rec"><div>
      <form class="panel" id="cf"><h3>Thông tin</h3>
        <label class="f">Họ tên<input name="name" value="${esc(c.name || "")}"></label>
        <label class="f">Email<input name="email" value="${esc(c.email || "")}" ${c.status === "dang-nhan" ? "readonly" : ""}></label>
        <label class="f">Số điện thoại<input name="phone" value="${esc(c.phone || "")}"></label>
        <label class="f">Nhãn (bấm chọn bên dưới hoặc gõ nhãn mới)<input name="tags" value="${esc((c.tags || []).join(", "))}"></label>
        <label class="f">Trạng thái<select name="status">${statusOpts.map((s) => `<option value="${s}" ${c.status === s ? "selected" : ""}>${STATUS[s][0]}</option>`).join("")}</select>
          <small>"Đang nhận email" chỉ có khi khách tự bấm xác nhận.</small></label>
        ${c.notes ? `<p class="muted pre">Ghi chú cũ: ${esc(c.notes)}</p>` : ""}
        <div class="row"><button class="btn primary">Lưu</button>
          ${c.status === "cho-xac-nhan" ? `<button type="button" class="btn" id="resend">Gửi lại thư xác nhận</button>` : ""}
          <span class="grow"></span><button type="button" class="btn danger sm" id="del">Xoá khách</button></div>
      </form>
      ${isBoss() ? `<div class="panel" id="gop"><h3>Gộp hồ sơ</h3><div id="gop-l"></div>
        <button class="btn sm" id="gop-pick">Gộp với hồ sơ khác…</button>
        <p class="muted small">Dùng khi một người có hai hồ sơ, vd. một từ Messenger, một từ trang đăng ký. Tin nhắn, đơn, ghi chú dồn về một chỗ. Tách lại được.</p></div>` : ""}
      </div><div>
      <div class="tabs" role="tablist" id="ctabs">${[["hd", "Hoạt động"], ["gc", "Ghi chú"], ["vc", `Nhiệm vụ (${tasks.length})`], ["mh", `Mua hàng (${orders.length})`], ["em", "Email"], ["qh", "Quan hệ"]].map(([k, t]) => `<button type="button" role="tab" data-t="${k}">${t}</button>`).join("")}</div>
      <div data-p="hd">
      <div class="panel"><h3>Dòng thời gian</h3><div class="chips" id="tf">${[["", "Tất cả"], ["noi", "Lời khách nói"], ["ghi-chu", "Ghi chú"], ["don", "Mua hàng"], ["thu", "Email"], ["viec", "Nhiệm vụ"]].map(([k, t], i) => `<button type="button" class="chip ${i ? "" : "on"}" data-f="${k}">${t}</button>`).join("")}</div><div id="tl">Đang tải…</div></div></div>
      <div data-p="gc">
      <form class="panel" id="nf"><h3>Ghi chú</h3><textarea name="body" rows="3" placeholder="Khách nói gì, thích gì, hẹn gì…"></textarea>
        <div class="row"><label><input type="checkbox" name="pin"> Ghim</label><span class="grow"></span><button class="btn primary sm">Thêm ghi chú</button></div></form>
      <div class="panel" id="tl-gc"></div></div>
      <div data-p="vc">
      <div class="panel"><h3>Nhiệm vụ đang mở (${tasks.length})</h3>${tasks.map((t) => `<p>${esc(t.title)} <span class="muted">${t.assignee ? "· " + pname(t.assignee) : ""}${t.due_at ? " · hạn " + fmtDate(t.due_at) : ""}</span> <span class="pill ${t.due_at && new Date(t.due_at) < new Date() ? "bad" : ""}">${TASK_ST[t.status]}</span></p>`).join("") || '<p class="muted">Không có.</p>'}</div>
      </div>
      <div data-p="mh">
      <div class="panel"><h3>Mua hàng (${orders.length})</h3>${orders.length ? `<table class="tbl"><tr><th>Ngày</th><th>Sản phẩm</th><th>Tiền</th><th></th></tr>${orders.map((o) => `<tr><td>${fmtDate(o.created_at)}</td><td>${esc(o.product)}<div class="muted">${esc(o.code)}</div></td><td>${money(o.amount)}</td><td>${o.status === "da-thanh-toan" ? `<span class="pill ok">đã trả ${fmtDate(o.paid_at)}</span>` : o.status === "huy" ? '<span class="pill">huỷ</span>' : '<span class="pill warn">chờ trả</span>'} <a target="_blank" rel="noopener" href="/go/hoa-don/?t=${esc(o.token)}">hoá đơn</a></td></tr>`).join("")}</table>` : '<p class="muted">Chưa mua gì.</p>'}</div>
      </div>
      <div data-p="em">
      <div class="panel"><h3>Loạt thư đang nhận</h3>${en.length ? en.map((e) => `<p>${esc(e.td_sequences?.name)}: ${e.status === "dang-chay" ? `thư số ${e.next_position} lúc ${fmtDate(e.next_at)}` : e.status === "xong" ? "đã xong" : "đã dừng"}</p>`).join("") : '<p class="muted">Chưa vào chuỗi nào.</p>'}</div>
      <div class="panel"><div class="ph"><h3>Thư đã gửi</h3><button class="btn sm" id="mail2">+ Viết thư</button></div><div id="tl-em"></div></div></div>
      <div data-p="qh">
      <div class="panel"><h3>Quan hệ</h3>
        <p><b>Người giới thiệu:</b> ${ref ? `<a href="#/khach/${ref.id}">${esc(cname(ref))}</a> <button class="btn sm" id="unref">Bỏ</button>` : `<span class="muted">chưa có</span> <button class="btn sm" id="setref">Chọn</button>`}</p>
        <p><b>Đã giới thiệu (${kids.length}):</b> ${kids.length ? kids.map((k) => `<a href="#/khach/${k.id}">${esc(cname(k))}</a>`).join(", ") : '<span class="muted">chưa có</span>'}</p>
        <div><b>Người thân, công ty, quen biết:</b>${links.map((l) => { const o = others.find((x) => x.id === (l.a === c.id ? l.b : l.a)); return `<p>${esc(l.label)}: <a href="#/khach/${o?.id}">${esc(cname(o))}</a> <button class="btn sm" data-unlink="${l.id}">Bỏ</button></p>`; }).join("") || ' <span class="muted">chưa có</span>'}</div>
        <button class="btn sm" id="addlink">+ Thêm quan hệ</button></div>
      </div>
      </div></div>`;
    const showTab = (k) => { _ctab = { id: c.id, tab: k }; $$("#ctabs [data-t]").forEach((x) => { x.classList.toggle("on", x.dataset.t === k); x.setAttribute("aria-selected", String(x.dataset.t === k)); }); $$("[data-p]", main).forEach((x) => { x.hidden = x.dataset.p !== k; }); };
    showTab(tab);
    $("#ctabs").addEventListener("click", (e) => { if (e.target.dataset.t) showTab(e.target.dataset.t); });
    $("#mail1").addEventListener("click", () => mailForm(c)); $("#mail2").addEventListener("click", () => mailForm(c));
    $("#qnote").addEventListener("click", () => { showTab("gc"); $("#nf textarea").focus(); });
    const tl = [].concat((await sb.rpc("td_contact_timeline", { p_contact: c.id, p_limit: 300 })).data || []).filter((r) => r && r.kind && !(r.kind === "thu" && r.title === "thu-rieng")).map((r) => (r.kind === "su-kien" && r.title === "thu-rieng" ? { ...r, kind: "thu" } : r))
      .map((r, i, all) => { // email đến và đi (Gmail) xếp vào mục Email; thư riêng đã có dòng riêng thì không hiện hai lần
        if (r.title !== "email" || (r.kind !== "khach-noi" && r.kind !== "shop-noi")) return r;
        const trung = r.kind === "shop-noi" && all.some((x) => { if (x.title !== "thu-rieng") return false; try { return JSON.parse(x.body).body === r.body; } catch (_) { return false; } });
        return trung ? null : { ...r, kind: "thu", title: r.kind === "khach-noi" ? "den" : "di" };
      }).filter(Boolean);
    const draw = (f) => { const rows = tl.filter((r) => !f || (f === "noi" ? r.kind === "khach-noi" || r.kind === "shop-noi" : r.kind === f)); $("#tl").innerHTML = rows.map(tlLine).join("") || '<p class="muted">Chưa có.</p>'; };
    draw("");
    const only = (k) => tl.filter((r) => r.kind === k).map(tlLine).join("") || '<p class="muted">Chưa có.</p>';
    $("#tl-gc").innerHTML = only("ghi-chu"); $("#tl-em").innerHTML = only("thu");
    $("#tf").addEventListener("click", (e) => { const b = e.target.closest(".chip"); if (!b) return; $$("#tf .chip").forEach((x) => x.classList.toggle("on", x === b)); draw(b.dataset.f); });
    chonNhan($("#cf").elements.tags); keap.hoSo(c, main).catch(console.error);
    $("#cf").addEventListener("submit", async (e) => {
      e.preventDefault();
      const v = (n) => $(`[name=${n}]`, e.target).value.trim();
      await must(sb.from("td_contacts").update({ name: v("name") || null, email: v("email").toLowerCase() || null, phone: v("phone") || null, tags: tagList(v("tags")), status: v("status") }).eq("id", c.id));
      toast("Đã lưu"); route();
    });
    $("#nf").addEventListener("submit", async (e) => {
      e.preventDefault();
      const body = $("[name=body]", e.target).value.trim();
      if (!body) return;
      await must(sb.from("td_notes").insert({ workspace_id: c.workspace_id, contact_id: c.id, body, pinned: $("[name=pin]", e.target).checked }));
      toast("Đã thêm ghi chú"); route();
    });
    $("#setref")?.addEventListener("click", async () => { const p = await pickContact("Ai giới thiệu khách này?", c.id); if (p) { await must(sb.from("td_contacts").update({ referred_by: p.id }).eq("id", c.id)); route(); } });
    $("#unref")?.addEventListener("click", async () => { await must(sb.from("td_contacts").update({ referred_by: null }).eq("id", c.id)); route(); });
    $("#addlink").addEventListener("click", async () => {
      const p = await pickContact("Nối với khách nào?", c.id);
      if (!p) return;
      modal("Quan hệ với " + cname(p), `<label class="f">Là gì của nhau<input name="l" list="lbls" value="người thân" required maxlength="60"></label><datalist id="lbls">${["vợ chồng", "bố mẹ - con", "anh chị em", "người thân", "cùng công ty", "đồng nghiệp", "bạn bè", "đối tác"].map((x) => `<option value="${x}">`).join("")}</datalist>`,
        async (m) => { await must(sb.from("td_contact_links").insert({ workspace_id: c.workspace_id, a: c.id, b: p.id, label: $("[name=l]", m).value.trim() })); route(); });
    });
    main.addEventListener("click", async (e) => {
      const u = e.target.dataset?.unlink;
      if (u && confirm("Bỏ quan hệ này? Lấy lại được ở Thùng rác.")) { await must(sb.from("td_contact_links").update({ deleted_at: new Date().toISOString() }).eq("id", u)); route(); }
    });
    if (isBoss()) {
      const kenh = (x) => [x.name, x.phone, x.email].filter(Boolean).join(" · ") || "hồ sơ chưa có tên";
      const gop = async (o) => {
        if (!confirm(`Gộp "${cname(c)}" với "${kenh(o)}"? Chỉ gộp khi chắc chắn là cùng một người. Tách lại được ở hồ sơ này.`)) return;
        const id2 = await must(sb.rpc("td_merge_contacts", { p_a: c.id, p_b: o.id }));
        toast("Đã gộp");
        if (Number(id2) === c.id) route(); else location.hash = `#/khach/${id2}`;
      };
      const [sg, mg] = await Promise.all([
        must(sb.rpc("td_merge_suggest", { p_contact: c.id })),
        must(sb.from("td_merges").select("id, drop_before, created_at").eq("keep_id", c.id).is("undone_at", null).order("id", { ascending: false })),
      ]);
      if (!$("#gop-l")) return; // đã sang trang khác
      $("#gop-l").innerHTML = sg.map((o) => `<p>Có thể là cùng người: <a href="#/khach/${o.id}">${esc(kenh(o))}</a> <span class="muted">(${esc(o.why)})</span> <button class="btn sm" data-gop="${o.id}">Gộp</button></p>`).join("")
        + mg.map((g) => `<p class="muted">Đã gộp ${esc(kenh(g.drop_before))} lúc ${fmtDate(g.created_at)} <button class="btn sm" data-tach="${g.id}">Tách lại</button></p>`).join("");
      $("#gop-pick").addEventListener("click", async () => { const o = await pickContact("Gộp với hồ sơ nào?", c.id); if (o) await gop(o); });
      $("#gop-l").addEventListener("click", async (e) => {
        const d = e.target.dataset;
        if (d.gop) await gop(sg.find((o) => String(o.id) === d.gop));
        if (d.tach && confirm("Tách hồ sơ này ra lại? Những gì phát sinh sau khi gộp vẫn ở lại đây.")) { await must(sb.rpc("td_unmerge", { p_merge: Number(d.tach) })); toast("Đã tách"); route(); }
      });
    }
    $("#addtask").addEventListener("click", () => taskForm({ contact: c }));
    $("#addq").addEventListener("click", () => newQuote({ contact: c }));
    $("#addo").addEventListener("click", () => orderForm({ contact: c }));
    $("#resend")?.addEventListener("click", async () => { try { await fn("resend-confirm", { contact_id: c.id }); toast("Đã gửi lại"); } catch (err) { toast(err.message, true); } });
    $("#del").addEventListener("click", async () => {
      if (!confirm("Bỏ khách này vào thùng rác? Chuỗi email đang chạy sẽ dừng. Lấy lại được ở mục Thùng rác.")) return;
      await must(sb.from("td_contacts").update({ deleted_at: new Date().toISOString() }).eq("id", c.id));
      location.hash = "#/khach";
    });
  }

  // ===== Giao việc =====
  async function taskForm({ contact = null, deal = null, task = null } = {}) {
    const ppl = await people();
    const t = task || {};
    const due = t.due_at ? new Date(new Date(t.due_at).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : "";
    const canAssign = isBoss();
    modal(task ? "Sửa nhiệm vụ" : "Giao nhiệm vụ", `<label class="f">Việc cần làm<input name="title" required maxlength="200" value="${esc(t.title || (deal ? "Theo " + deal.title : ""))}"></label>
      <label class="f">Ghi chú<textarea name="note" rows="3" maxlength="4000">${esc(t.note || "")}</textarea></label>
      <label class="f">Người làm<select name="who" ${canAssign ? "" : "disabled"}>${ppl.map((p) => `<option value="${p.user_id}" ${(t.assignee || state.uid) === p.user_id ? "selected" : ""}>${esc(p.name)}${p.user_id === state.uid ? " (tôi)" : ""}</option>`).join("")}</select>${canAssign ? "" : "<small>Nhân viên chỉ giao việc cho chính mình.</small>"}</label>
      <label class="f">Hạn<input type="datetime-local" name="due" value="${due}"></label>
      ${contact ? `<p class="muted">Về khách: ${esc(cname(contact))}</p>` : ""}`,
      async (m) => {
        const assignee = canAssign ? $("[name=who]", m).value : state.uid;
        const d = $("[name=due]", m).value;
        const row = { title: $("[name=title]", m).value.trim(), note: $("[name=note]", m).value.trim() || null, assignee, due_at: d ? new Date(d).toISOString() : null };
        let id = t.id;
        if (task) await must(sb.from("td_tasks").update(row).eq("id", t.id));
        else id = (await must(sb.from("td_tasks").insert({ ...row, workspace_id: W(), contact_id: contact?.id || deal?.contact_id || null, deal_id: deal?.id || null }).select("id").single())).id;
        if (assignee !== state.uid && assignee !== t.assignee) {
          try { const r = await fn("bao-viec", { task_id: id }); toast(r.sent ? "Đã giao và gửi email báo người làm" : "Đã giao việc"); } catch (_) { toast("Đã giao việc"); }
        } else toast("Đã lưu");
        route();
      }, task ? "Lưu" : "Giao việc");
  }

  async function tasks() {
    const q = new URLSearchParams(location.hash.split("?")[1] || "");
    const all = isBoss() && q.get("ai") === "tat-ca";
    const showDone = q.get("xong") === "1";
    const main = shell("viec", "Đang tải…");
    const ppl = await people();
    let qr = sb.from("td_tasks").select("id, title, note, status, due_at, assignee, created_by, contact_id, deal_id, td_contacts(id, name, email, phone)").eq("workspace_id", W()).is("deleted_at", null);
    if (!all) qr = qr.eq("assignee", state.uid);
    qr = showDone ? qr.eq("status", "xong").order("done_at", { ascending: false }).limit(100) : qr.neq("status", "xong").order("due_at", { ascending: true, nullsFirst: false }).limit(300);
    const rows = await must(qr);
    const pname = (u) => esc(ppl.find((p) => p.user_id === u)?.name || "");
    const now = new Date();
    main.innerHTML = `<div class="row"><h1>Nhiệm vụ</h1><span class="grow"></span><button class="btn primary" id="add">+ Giao nhiệm vụ</button></div>
      <div class="chips">${isBoss() ? `<a class="chip ${all ? "" : "on"}" href="#/viec${showDone ? "?xong=1" : ""}">Nhiệm vụ của tôi</a><a class="chip ${all ? "on" : ""}" href="#/viec?ai=tat-ca${showDone ? "&xong=1" : ""}">Cả shop</a> · ` : ""}
        <a class="chip ${showDone ? "" : "on"}" href="#/viec${all ? "?ai=tat-ca" : ""}">Đang mở</a><a class="chip ${showDone ? "on" : ""}" href="#/viec?xong=1${all ? "&ai=tat-ca" : ""}">Đã xong</a></div>
      ${rows.length ? `<table class="tbl"><tr><th>Việc</th><th>Người làm</th><th>Hạn</th><th>Trạng thái</th><th></th></tr>${rows.map((t) => {
        const late = t.due_at && new Date(t.due_at) < now && t.status !== "xong";
        return `<tr><td><b>${esc(t.title)}</b>${t.note ? `<div class="muted pre">${esc(t.note)}</div>` : ""}${t.td_contacts ? `<div class="muted">Khách: <a href="#/khach/${t.td_contacts.id}">${esc(cname(t.td_contacts))}</a></div>` : ""}</td>
          <td>${pname(t.assignee)}</td><td class="${late ? "late" : ""}">${t.due_at ? fmtDate(t.due_at) : ""}${late ? " · trễ" : ""}</td>
          <td><select data-st="${t.id}">${Object.entries(TASK_ST).map(([k, v]) => `<option value="${k}" ${t.status === k ? "selected" : ""}>${v}</option>`).join("")}</select></td>
          <td>${t.td_contacts?.phone && t.note ? `<button class="btn sm primary" data-zalo="${t.id}">Chép và mở Zalo</button> ` : ""}${isBoss() || t.created_by === state.uid ? `<button class="btn sm" data-edit="${t.id}">Sửa</button> <button class="btn sm danger" data-del="${t.id}">Xoá</button>` : ""}</td></tr>`;
      }).join("")}</table>` : `<p class="muted">${showDone ? "Chưa có việc nào xong." : "Không có việc nào đang mở."}</p>`}`;
    $("#add").addEventListener("click", () => taskForm());
    main.addEventListener("change", async (e) => { const id = e.target.dataset.st; if (id) { await must(sb.from("td_tasks").update({ status: e.target.value }).eq("id", id)); toast("Đã cập nhật"); } });
    main.addEventListener("click", async (e) => {
      const t = e.target.dataset;
      if (t.zalo) {
        const r = rows.find((x) => x.id === Number(t.zalo)), w = window.open("about:blank", "_blank"); if (w) w.opener = null;
        let ok = true; try { await navigator.clipboard.writeText(r.note); } catch (_) { ok = false; }
        if (w) w.location.href = linkZalo(r.td_contacts.phone);
        return toast(ok ? "Đã chép lời nhắn, dán vào Zalo rồi gửi" : "Máy không cho chép, anh chép tay lời nhắn", !ok);
      }
      if (t.edit) taskForm({ task: rows.find((r) => r.id === Number(t.edit)), contact: rows.find((r) => r.id === Number(t.edit))?.td_contacts });
      if (t.del && confirm("Bỏ việc này vào thùng rác? Lấy lại được ở Thùng rác.")) { await must(sb.from("td_tasks").update({ deleted_at: new Date().toISOString() }).eq("id", t.del)); route(); }
    });
  }

  // ===== Bảng chốt đơn (kéo thẻ sang cột khác) =====
  async function deals() {
    const main = shell("chot-don", "Đang tải…");
    await sb.rpc("td_stages_init", { p_ws: W() });
    const [stages, list, ppl] = await Promise.all([
      must(sb.from("td_stages").select("id, name, position, kind").eq("workspace_id", W()).is("deleted_at", null).order("position")),
      must(sb.from("td_deals").select("id, title, value, stage_id, position, owner, contact_id, closed_at, note, td_contacts(id, name, email, phone)").eq("workspace_id", W()).is("deleted_at", null).order("position").limit(1000)),
      people(),
    ]);
    const old = Date.now() - 60 * 86400000;
    const show = list.filter((d) => !d.closed_at || new Date(d.closed_at).getTime() > old); // thẻ đã chốt/thua quá 60 ngày thì ẩn bớt
    const pname = (u) => esc(ppl.find((p) => p.user_id === u)?.name || "");
    const card = (d) => `<div class="deal" draggable="true" data-id="${d.id}"><b>${esc(d.title)}</b>
      <div>${d.value ? money(d.value) : ""}</div>${d.td_contacts ? `<div class="muted"><a href="#/khach/${d.td_contacts.id}">${esc(cname(d.td_contacts))}</a></div>` : ""}${d.owner ? `<div class="muted">👤 ${pname(d.owner)}</div>` : ""}
      <div class="row"><select data-mv="${d.id}" class="sm">${stages.map((s) => `<option value="${s.id}" ${s.id === d.stage_id ? "selected" : ""}>${esc(s.name)}</option>`).join("")}</select><span class="grow"></span><button class="btn sm" data-ed="${d.id}">✎</button></div></div>`;
    main.innerHTML = `<div class="row"><h1>Chốt đơn</h1><span class="grow"></span>${isBoss() ? '<button class="btn" id="cols">Sửa cột</button>' : ""}<button class="btn primary" id="add">+ Cơ hội</button></div>
      <p class="muted">Kéo thẻ sang cột khác (hoặc chọn cột trong ô dưới thẻ). Thẻ chốt hoặc thua quá 60 ngày tự ẩn.</p>
      <div class="kanban">${stages.map((s) => { const ds = show.filter((d) => d.stage_id === s.id); return `<div class="col ${s.kind}" data-stage="${s.id}"><div class="col-h"><b>${esc(s.name)}</b> <span class="muted">${ds.length} · ${money(ds.reduce((a, d) => a + Number(d.value || 0), 0))}</span></div>${ds.map(card).join("")}</div>`; }).join("")}</div>`;
    const move = async (id, stage, pos) => { await must(sb.from("td_deals").update({ stage_id: Number(stage), position: pos ?? Date.now() / 1e6 }).eq("id", id)); route(); };
    $$(".deal", main).forEach((el) => el.addEventListener("dragstart", (e) => { e.dataTransfer.setData("text/plain", el.dataset.id); el.classList.add("drag"); }));
    $$(".col", main).forEach((col) => {
      col.addEventListener("dragover", (e) => { e.preventDefault(); col.classList.add("over"); });
      col.addEventListener("dragleave", () => col.classList.remove("over"));
      col.addEventListener("drop", (e) => { e.preventDefault(); col.classList.remove("over"); const id = e.dataTransfer.getData("text/plain"); if (id) move(id, col.dataset.stage); });
    });
    main.addEventListener("change", (e) => { if (e.target.dataset.mv) move(e.target.dataset.mv, e.target.value); });
    const form = (d) => {
      let contact = d?.td_contacts || null;
      const m = modal(d ? "Sửa cơ hội" : "Cơ hội mới", `<label class="f">Tên (vd. Chị Lan mua gói 3 tháng)<input name="title" required maxlength="200" value="${esc(d?.title || "")}"></label>
        <label class="f">Giá trị dự kiến (đồng)<input name="value" type="number" min="0" step="1000" value="${d?.value || ""}"></label>
        <label class="f">Cột<select name="stage">${stages.map((s) => `<option value="${s.id}" ${s.id === d?.stage_id ? "selected" : ""}>${esc(s.name)}</option>`).join("")}</select></label>
        <label class="f">Người phụ trách<select name="owner"><option value="">(chưa giao)</option>${ppl.map((p) => `<option value="${p.user_id}" ${(d ? d.owner : state.uid) === p.user_id ? "selected" : ""}>${esc(p.name)}</option>`).join("")}</select></label>
        <p>Khách: <b id="cn">${esc(cname(contact)) || "(chưa chọn)"}</b> <button type="button" class="btn sm" id="pc">Chọn khách</button></p>
        <label class="f">Ghi chú<textarea name="note" rows="2" maxlength="4000">${esc(d?.note || "")}</textarea></label>
        ${d ? `<div class="row"><button type="button" class="btn sm" id="tk">+ Giao nhiệm vụ</button><button type="button" class="btn sm" id="bq">+ Báo giá</button><span class="grow"></span><button type="button" class="btn sm danger" id="dd">Xoá</button></div>` : ""}`,
        async (mm) => {
          const row = { title: $("[name=title]", mm).value.trim(), value: Math.max(0, Math.round(Number($("[name=value]", mm).value) || 0)), stage_id: Number($("[name=stage]", mm).value),
            owner: $("[name=owner]", mm).value || null, note: $("[name=note]", mm).value.trim() || null, contact_id: contact?.id || null };
          if (d) await must(sb.from("td_deals").update(row).eq("id", d.id));
          else await must(sb.from("td_deals").insert({ ...row, workspace_id: W(), position: Date.now() / 1e6 }));
          route();
        });
      $("#pc", m).addEventListener("click", async () => { const p = await pickContact("Cơ hội này của khách nào?"); if (p) { contact = p; $("#cn", m).textContent = cname(p); } });
      $("#tk", m)?.addEventListener("click", () => { m.remove(); taskForm({ deal: d, contact }); });
      $("#bq", m)?.addEventListener("click", () => { m.remove(); newQuote({ deal: { ...d, contact_id: contact?.id || d.contact_id } }); });
      $("#dd", m)?.addEventListener("click", async () => { if (!confirm("Bỏ cơ hội này vào thùng rác?")) return; await must(sb.from("td_deals").update({ deleted_at: new Date().toISOString() }).eq("id", d.id)); m.remove(); route(); });
    };
    $("#add").addEventListener("click", () => form(null));
    main.addEventListener("click", (e) => { if (e.target.dataset.ed) form(list.find((d) => d.id === Number(e.target.dataset.ed))); });
    $("#cols")?.addEventListener("click", () => {
      modal("Sửa cột", `<p class="muted">Đổi tên, thứ tự, loại cột. Bỏ trống tên để ẩn cột (thẻ trong cột vẫn giữ, lấy lại ở Thùng rác).</p>${stages.map((s) => `<div class="row" data-sid="${s.id}"><input name="n" value="${esc(s.name)}" maxlength="60"><input name="p" type="number" value="${s.position}" style="width:60px"><select name="k">${[["mo", "đang theo"], ["thang", "chốt được"], ["thua", "không mua"]].map(([k, t]) => `<option value="${k}" ${s.kind === k ? "selected" : ""}>${t}</option>`).join("")}</select></div>`).join("")}
        <div class="row"><input name="nn" placeholder="Tên cột mới (tuỳ chọn)" maxlength="60"></div>`, async (m) => {
        for (const r of $$("[data-sid]", m)) {
          const n = $("[name=n]", r).value.trim();
          await must(sb.from("td_stages").update(n ? { name: n, position: Number($("[name=p]", r).value) || 0, kind: $("[name=k]", r).value } : { deleted_at: new Date().toISOString() }).eq("id", r.dataset.sid));
        }
        const nn = $("[name=nn]", m).value.trim();
        if (nn) await must(sb.from("td_stages").insert({ workspace_id: W(), name: nn, position: stages.length + 1 }));
        route();
      });
    });
  }

  // ===== Báo giá =====
  const QST = { nhap: ["Nháp", ""], "da-gui": ["Đã gửi", "warn"], "dong-y": ["Khách đồng ý", "ok"], "tu-choi": ["Huỷ", "bad"] };
  async function quotes() {
    const main = shell("bao-gia", "Đang tải…");
    const rows = await must(sb.from("td_quotes").select("id, code, title, total, status, created_at, accepted_at, td_contacts(id, name, email, phone)").eq("workspace_id", W()).is("deleted_at", null).order("created_at", { ascending: false }).limit(200));
    main.innerHTML = `<div class="row"><h1>Báo giá</h1><span class="grow"></span><button class="btn primary" id="add">+ Báo giá mới</button></div>
      <p class="muted">Lập báo giá, gửi link cho khách. Khách mở link bấm "Đồng ý" là thành đơn hàng có mã QR. Mỗi đơn có link hoá đơn để khách xem hoặc in.</p>
      ${rows.length ? `<table class="tbl"><tr><th>Mã</th><th>Khách</th><th>Nội dung</th><th>Tổng</th><th>Trạng thái</th></tr>${rows.map((q) => `<tr><td><a href="#/bao-gia/${q.id}"><b>${esc(q.code)}</b></a><div class="muted">${fmtDate(q.created_at)}</div></td>
        <td>${q.td_contacts ? `<a href="#/khach/${q.td_contacts.id}">${esc(cname(q.td_contacts))}</a>` : ""}</td><td>${esc(q.title)}</td><td>${money(q.total)}</td><td><span class="pill ${QST[q.status][1]}">${QST[q.status][0]}</span></td></tr>`).join("")}</table>` : '<div class="empty">Chưa có báo giá nào.</div>'}`;
    $("#add").addEventListener("click", () => newQuote({}));
  }
  async function newQuote({ contact = null, deal = null }) {
    const code = (await sb.rpc("td_quote_code", { p_ws: W() })).data || "BG-" + Date.now().toString().slice(-6);
    const r = await must(sb.from("td_quotes").insert({ workspace_id: W(), code, contact_id: contact?.id || deal?.contact_id || null, deal_id: deal?.id || null, title: deal?.title || "",
      items: [{ name: "", qty: 1, price: deal?.value || 0 }] }).select("id").single());
    location.hash = "#/bao-gia/" + r.id;
  }
  async function quoteEdit(id) {
    const main = shell("bao-gia", "Đang tải…");
    const q = await must(sb.from("td_quotes").select("*, td_contacts(id, name, email, phone), td_orders(code, token, status)").eq("id", id).single());
    q.items = Array.isArray(q.items) ? q.items : []; if (!QST[q.status]) q.status = "nhap";
    const locked = q.status === "dong-y";
    let contact = q.td_contacts;
    const link = `${SITE}/go/bao-gia/?t=${q.token}`;
    const row = (it = {}) => `<tr class="qi"><td><input name="n" value="${esc(it.name || "")}" maxlength="200" ${locked ? "disabled" : ""}></td><td><input name="q" type="number" min="1" value="${Number(it.qty) || 1}" style="width:70px" ${locked ? "disabled" : ""}></td>
      <td><input name="p" type="number" min="0" step="1000" value="${Number(it.price) || 0}" style="width:130px" ${locked ? "disabled" : ""}></td><td class="sub right"></td><td>${locked ? "" : '<button type="button" class="btn sm" data-rm>✕</button>'}</td></tr>`;
    main.innerHTML = `<a href="#/bao-gia" class="muted">← Báo giá</a><div class="row"><h1>${esc(q.code)}</h1><span class="pill ${QST[q.status][1]}">${QST[q.status][0]}</span></div>
      ${locked ? `<p class="ok-note">✓ ${esc(q.accepted_name || "Khách")} đồng ý lúc ${fmtDate(q.accepted_at)}.${q.td_orders ? ` Đơn <a href="#/don?s=${esc(q.td_orders.code)}">${esc(q.td_orders.code)}</a> · <a target="_blank" rel="noopener" href="/go/hoa-don/?t=${esc(q.td_orders.token)}">Hoá đơn</a>` : ""}</p>` : ""}
      <form class="panel" id="qf">
        <label class="f">Tiêu đề<input name="title" value="${esc(q.title)}" maxlength="200" placeholder="vd. Gói chăm sóc Fanpage 3 tháng"></label>
        <p>Khách: <b id="cn">${esc(cname(contact)) || "(chưa chọn)"}</b> ${locked ? "" : '<button type="button" class="btn sm" id="pc">Chọn khách</button>'}</p>
        <table class="tbl"><tr><th>Nội dung</th><th>SL</th><th>Đơn giá</th><th class="right">Thành tiền</th><th></th></tr><tbody id="qi">${(q.items.length ? q.items : [{}]).map(row).join("")}</tbody></table>
        ${locked ? "" : '<button type="button" class="btn sm" id="addi">+ Dòng</button>'}
        <div class="row"><label class="f">Giảm (đồng)<input name="discount" type="number" min="0" step="1000" value="${q.discount}" ${locked ? "disabled" : ""}></label>
          <label class="f">Hiệu lực đến<input name="valid" type="date" value="${q.valid_until || ""}"></label><span class="grow"></span><h2 id="tot"></h2></div>
        <label class="f">Ghi chú cho khách (điều khoản, thời gian làm…)<textarea name="note" rows="3" maxlength="4000">${esc(q.note || "")}</textarea></label>
        <div class="row"><button class="btn primary">Lưu</button>
          ${q.status !== "nhap" || locked ? `<button type="button" class="btn" id="copy">Chép link gửi khách</button><a class="btn" target="_blank" rel="noopener" href="${esc(link)}">Xem như khách</a>` : ""}
          ${!locked ? '<button type="button" class="btn" id="send">Gửi cho khách</button>' : ""}
          <span class="grow"></span>${!locked && q.status !== "tu-choi" ? '<button type="button" class="btn sm" id="cancel">Huỷ báo giá</button>' : ""}<button type="button" class="btn danger sm" id="del">Xoá</button></div>
      </form>`;
    const calc = () => {
      let s = 0;
      $$(".qi", main).forEach((tr) => { const v = (Number($("[name=q]", tr).value) || 0) * (Number($("[name=p]", tr).value) || 0); s += v; $(".sub", tr).textContent = money(v); });
      $("#tot").textContent = "Tổng " + money(Math.max(0, s - (Number($("[name=discount]", main).value) || 0)));
    };
    calc();
    main.addEventListener("input", calc);
    $("#addi")?.addEventListener("click", () => { $("#qi").insertAdjacentHTML("beforeend", row()); calc(); });
    $("#qi").addEventListener("click", (e) => { if (e.target.dataset.rm !== undefined && $$(".qi", main).length > 1) { e.target.closest("tr").remove(); calc(); } });
    $("#pc")?.addEventListener("click", async () => { const p = await pickContact("Báo giá cho khách nào?"); if (p) { contact = p; $("#cn").textContent = cname(p); } });
    const save = async (extra = {}) => {
      const f = $("#qf");
      const items = $$(".qi", main).map((tr) => ({ name: $("[name=n]", tr).value.trim(), qty: Math.max(1, Math.round(Number($("[name=q]", tr).value) || 1)), price: Math.max(0, Math.round(Number($("[name=p]", tr).value) || 0)) })).filter((it) => it.name);
      await must(sb.from("td_quotes").update({ title: $("[name=title]", f).value.trim(), contact_id: contact?.id || null, items, discount: Math.max(0, Math.round(Number($("[name=discount]", f).value) || 0)),
        valid_until: $("[name=valid]", f).value || null, note: $("[name=note]", f).value.trim() || null, ...extra }).eq("id", q.id));
    };
    $("#qf").addEventListener("submit", async (e) => { e.preventDefault(); await save(); toast("Đã lưu"); route(); });
    $("#copy")?.addEventListener("click", async () => { try { await navigator.clipboard.writeText(link); toast("Đã chép link"); } catch (_) { prompt("Chép link này:", link); } });
    $("#send")?.addEventListener("click", async () => {
      if (!contact?.email) return toast(contact ? "Khách chưa có email. Anh thêm email trong hồ sơ khách rồi gửi." : "Anh chọn khách trước.", true);
      await save(q.status === "nhap" ? { status: "da-gui" } : {});
      try { const r = await fn("gui-bao-gia", { quote_id: q.id }); toast("Đã gửi tới " + r.to); } catch (err) { toast(err.message, true); }
      route();
    });
    $("#cancel")?.addEventListener("click", async () => { if (confirm("Huỷ báo giá? Khách mở link sẽ thấy đã hết hiệu lực.")) { await must(sb.from("td_quotes").update({ status: "tu-choi" }).eq("id", q.id)); route(); } });
    $("#del").addEventListener("click", async () => { if (confirm("Bỏ báo giá vào thùng rác? Lấy lại được ở Thùng rác.")) { await must(sb.from("td_quotes").update({ deleted_at: new Date().toISOString() }).eq("id", q.id)); location.hash = "#/bao-gia"; } });
  }

  // ===== Cộng tác viên =====
  async function affiliates() {
    const main = shell("ctv", "Đang tải…");
    const [list, comms] = await Promise.all([
      must(sb.from("td_affiliates").select("*").eq("workspace_id", W()).is("deleted_at", null).order("created_at", { ascending: false })),
      must(sb.from("td_commissions").select("id, affiliate_id, order_amount, rate_pct, amount, status, created_at, paid_at, td_orders(code)").eq("workspace_id", W()).neq("status", "huy").order("created_at", { ascending: false }).limit(300)),
    ]);
    const st = (await sb.rpc("td_aff_stats", { p_ws: W() })).data || {};
    const portal = (a) => `${SITE}/go/ctv/?t=${a.token}`;
    main.innerHTML = `<div class="row"><h1>Cộng tác viên</h1><span class="grow"></span><button class="btn primary" id="add">+ Cộng tác viên</button></div>
      <p class="muted">Mỗi cộng tác viên có mã riêng. Link giới thiệu là link funnel thêm <b>&ref=MÃ</b>. Khách bấm link đó, trong 30 ngày đăng ký hoặc đặt hàng là tính cho người giới thiệu. Đơn được trả tiền thì hoa hồng tự ghi vào "chờ trả"; bạn chuyển tiền cho cộng tác viên xong thì bấm "Đã trả".</p>
      ${list.length ? `<table class="tbl"><tr><th>Cộng tác viên</th><th>Mã · %</th><th>Khách</th><th>Đơn</th><th>Doanh thu</th><th>Chờ trả</th><th>Đã trả</th><th></th></tr>${list.map((a) => { const s = st[a.id] || {}; return `<tr>
        <td><b>${esc(a.name)}</b><div class="muted">${esc(a.phone || "")} ${esc(a.email || "")}</div>${a.bank_note ? `<div class="muted">${esc(a.bank_note)}</div>` : ""}${a.active ? "" : '<span class="pill">tạm ngưng</span>'}</td>
        <td><b>${esc(a.code)}</b> · ${Number(a.rate_pct)}%</td><td>${s.khach || 0}</td><td>${s.don || 0}</td><td>${money(s.doanh_thu)}</td><td><b>${money(s.cho_tra)}</b></td><td>${money(s.da_tra)}</td>
        <td class="right"><button class="btn sm" data-link="${a.id}">Chép link xem số liệu</button> <button class="btn sm" data-ed="${a.id}">Sửa</button></td></tr>`; }).join("")}</table>` : '<div class="empty">Chưa có cộng tác viên.</div>'}
      <h2>Hoa hồng</h2>${comms.length ? `<table class="tbl"><tr><th>Ngày</th><th>Cộng tác viên</th><th>Đơn</th><th>Tiền đơn</th><th>Hoa hồng</th><th></th></tr>${comms.map((m) => `<tr><td>${fmtDate(m.created_at)}</td><td>${esc(list.find((a) => a.id === m.affiliate_id)?.name || "")}</td><td>${esc(m.td_orders?.code || "")}</td>
        <td>${money(m.order_amount)}</td><td><b>${money(m.amount)}</b> <span class="muted">(${Number(m.rate_pct)}%)</span></td>
        <td class="right">${m.status === "da-tra" ? `<span class="pill ok">đã trả ${fmtDate(m.paid_at)}</span>` : `<button class="btn sm primary" data-pay="${m.id}">Đã trả</button> <button class="btn sm" data-void="${m.id}">Không tính</button>`}</td></tr>`).join("")}</table>` : '<p class="muted">Chưa có hoa hồng nào.</p>'}`;
    const form = (a) => {
      let contact = null;
      const m = modal(a ? "Sửa cộng tác viên" : "Cộng tác viên mới", `<label class="f">Tên<input name="name" required maxlength="120" value="${esc(a?.name || "")}"></label>
        <label class="f">Mã giới thiệu (chữ không dấu, số; vd. LAN, MINH2)<input name="code" required pattern="[A-Za-z0-9_-]{2,30}" value="${esc(a?.code || "")}"></label>
        <label class="f">Hoa hồng (% trên tiền đơn đã trả)<input name="rate" type="number" min="0" max="90" step="0.5" value="${a ? Number(a.rate_pct) : 10}"></label>
        <label class="f">Số điện thoại<input name="phone" value="${esc(a?.phone || "")}"></label><label class="f">Email<input name="email" type="email" value="${esc(a?.email || "")}"></label>
        <label class="f">Nhận hoa hồng qua (ngân hàng, số tài khoản cộng tác viên đưa)<input name="bank" maxlength="300" value="${esc(a?.bank_note || "")}"></label>
        <p>Cũng là khách: <b id="cn">${a?.contact_id ? "đã nối" : "(không)"}</b> <button type="button" class="btn sm" id="pc">Chọn khách</button></p>
        ${a ? `<label><input type="checkbox" name="active" ${a.active ? "checked" : ""}> Đang hoạt động</label> <button type="button" class="btn sm danger" id="dl">Xoá</button>` : ""}`,
        async (mm) => {
          const v = (n) => $(`[name=${n}]`, mm).value.trim();
          const row = { name: v("name"), code: v("code").toUpperCase(), rate_pct: Math.min(90, Math.max(0, Number(v("rate")) || 0)), phone: v("phone") || null, email: v("email") || null, bank_note: v("bank") || null };
          if (contact) row.contact_id = contact.id;
          if (a) row.active = $("[name=active]", mm).checked;
          const { error } = a ? await sb.from("td_affiliates").update(row).eq("id", a.id) : await sb.from("td_affiliates").insert({ ...row, workspace_id: W() });
          if (error) { toast(/td_aff_code|duplicate/.test(error.message) ? "Mã này đã có người dùng" : error.message, true); return false; }
          route();
        });
      $("#pc", m).addEventListener("click", async () => { const p = await pickContact("Cộng tác viên này là khách nào?"); if (p) { contact = p; $("#cn", m).textContent = cname(p); } });
      $("#dl", m)?.addEventListener("click", async () => { if (!confirm("Bỏ cộng tác viên vào thùng rác? Link giới thiệu thôi tính. Lấy lại được ở Thùng rác.")) return; await must(sb.from("td_affiliates").update({ deleted_at: new Date().toISOString(), active: false }).eq("id", a.id)); m.remove(); route(); });
    };
    $("#add").addEventListener("click", () => form(null));
    main.addEventListener("click", async (e) => {
      const d = e.target.dataset;
      if (d.ed) form(list.find((a) => a.id === Number(d.ed)));
      if (d.link) { const u = portal(list.find((a) => a.id === Number(d.link))); try { await navigator.clipboard.writeText(u); toast("Đã chép. Gửi link này cho cộng tác viên để họ xem số liệu và lấy link giới thiệu."); } catch (_) { prompt("Chép link này:", u); } }
      if (d.pay && confirm("Đánh dấu đã chuyển hoa hồng này cho cộng tác viên?")) { await must(sb.from("td_commissions").update({ status: "da-tra", paid_at: new Date().toISOString() }).eq("id", d.pay)); route(); }
      if (d.void && confirm("Không tính hoa hồng đơn này (vd. khách trả hàng)?")) { await must(sb.from("td_commissions").update({ status: "huy" }).eq("id", d.void)); route(); }
    });
  }

  // ===== Đặt lịch hẹn (Google Calendar) =====
  const DOW = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
  async function bookings() {
    const main = shell("lich", "Đang tải…");
    const raw = (await sb.rpc("td_channels_list", { p_ws: W() })).data; const ch = (Array.isArray(raw) ? raw : []).find((c) => c.kind === "google" && c.status === "hoat-dong");
    const [types, list] = await Promise.all([
      must(sb.from("td_booking_types").select("*").eq("workspace_id", W()).is("deleted_at", null).order("id")),
      must(sb.from("td_bookings").select("id, type_id, start_at, end_at, name, phone, email, note, status, contact_id, google_event_id").eq("workspace_id", W()).gte("start_at", new Date(Date.now() - 86400000).toISOString()).order("start_at").limit(200)),
    ]);
    const link = (t) => `${SITE}/go/dat-lich/?t=${t.token}`;
    main.innerHTML = `<div class="row"><h1>Đặt lịch hẹn</h1><span class="grow"></span><button class="btn primary" id="add">+ Loại lịch</button></div>
      <div class="panel"><h3>📅 Google Calendar</h3>${ch ? `<p><span class="pill ok">Đã nối</span> <b>${esc(ch.name)}</b>. Giờ bận trên lịch Google tự ẩn khỏi trang đặt lịch, lịch hẹn mới tự thêm vào lịch Google và gửi lời mời cho khách.</p>` : '<p class="muted">Chưa nối. Vẫn đặt lịch được theo giờ làm việc; nối Google Calendar để tránh trùng giờ bận và tự thêm sự kiện.</p>'}
        <button class="btn" id="gc">${ch ? "Nối lại" : "Nối Google Calendar"}</button>${ch ? ` <button class="btn sm danger" id="goff">Ngắt</button>` : ""}</div>
      ${types.length ? `<table class="tbl"><tr><th>Loại lịch</th><th>Thời lượng</th><th>Giờ nhận</th><th></th></tr>${types.map((t) => `<tr><td><b>${esc(t.name)}</b>${t.active ? "" : ' <span class="pill">tạm tắt</span>'}${t.location ? `<div class="muted">${esc(t.location)}</div>` : ""}</td>
        <td>${t.duration_min} phút</td><td>${t.days.slice().sort().map((d) => DOW[d]).join(", ")} · ${t.start_time.slice(0, 5)}–${t.end_time.slice(0, 5)}</td>
        <td class="right"><button class="btn sm" data-copy="${t.id}">Chép link</button> <a class="btn sm" target="_blank" rel="noopener" href="${esc(link(t))}">Xem</a> <button class="btn sm" data-ed="${t.id}">Sửa</button></td></tr>`).join("")}</table>
        <p class="muted">Gắn link vào nút trên funnel, bio Facebook, tin nhắn Zalo. Trên bảng vẽ Tự động hoá có khối nguồn "Đặt lịch hẹn".</p>` : '<div class="empty">Chưa có loại lịch. Bấm "+ Loại lịch" (vd. Tư vấn 30 phút).</div>'}
      <h2>Lịch hẹn sắp tới</h2>${list.length ? `<table class="tbl"><tr><th>Giờ</th><th>Khách</th><th>Loại</th><th></th></tr>${list.map((b) => `<tr><td><b>${fmtDate(b.start_at)}</b></td>
        <td>${b.contact_id ? `<a href="#/khach/${b.contact_id}">${esc(b.name)}</a>` : esc(b.name)}<div class="muted">${esc(b.phone || "")} ${esc(b.email || "")}</div>${b.note ? `<div class="muted">${esc(b.note)}</div>` : ""}</td>
        <td>${esc(types.find((t) => t.id === b.type_id)?.name || "")}${b.google_event_id ? " · 📅" : ""}</td>
        <td class="right">${b.status === "dat" ? `<button class="btn sm" data-done="${b.id}">Đã gặp</button> <button class="btn sm danger" data-cancel="${b.id}">Huỷ</button>` : `<span class="pill">${b.status === "huy" ? "đã huỷ" : "đã gặp"}</span>`}</td></tr>`).join("")}</table>` : '<p class="muted">Chưa có lịch hẹn.</p>'}`;
    const form = (t) => modal(t ? "Sửa loại lịch" : "Loại lịch mới", `<label class="f">Tên (vd. Tư vấn 30 phút)<input name="name" required maxlength="120" value="${esc(t?.name || "")}"></label>
      <label class="f">Mô tả cho khách<textarea name="desc" rows="2" maxlength="2000">${esc(t?.description || "")}</textarea></label>
      <div class="row"><label class="f">Thời lượng (phút)<input name="dur" type="number" min="10" max="480" value="${t?.duration_min || 30}"></label><label class="f">Nghỉ giữa 2 lịch (phút)<input name="buf" type="number" min="0" max="240" value="${t?.buffer_min ?? 0}"></label></div>
      <p>Ngày nhận: ${DOW.map((d, i) => `<label class="chk"><input type="checkbox" name="d" value="${i}" ${(t?.days || [1, 2, 3, 4, 5]).includes(i) ? "checked" : ""}> ${d}</label>`).join(" ")}</p>
      <div class="row"><label class="f">Từ giờ<input name="st" type="time" value="${(t?.start_time || "08:00").slice(0, 5)}"></label><label class="f">Đến giờ<input name="en" type="time" value="${(t?.end_time || "17:00").slice(0, 5)}"></label></div>
      <div class="row"><label class="f">Đặt trước ít nhất (giờ)<input name="mn" type="number" min="0" max="720" value="${t?.min_notice_hours ?? 2}"></label><label class="f">Cho đặt trước tối đa (ngày)<input name="mx" type="number" min="1" max="120" value="${t?.max_days_ahead || 21}"></label></div>
      <label class="f">Địa điểm hoặc link gọi video<input name="loc" maxlength="300" value="${esc(t?.location || "")}"></label>
      <label class="f">Gắn nhãn cho khách đặt<input data-nhan1 name="tag" maxlength="60" value="${esc(t?.tag || "")}"></label>
      ${t ? `<label class="chk"><input type="checkbox" name="act" ${t.active ? "checked" : ""}> Đang nhận lịch</label> <button type="button" class="btn sm danger" id="dl">Xoá</button>` : ""}`, async (m) => {
        const v = (n) => $(`[name=${n}]`, m).value.trim();
        const row = { name: v("name"), description: v("desc") || null, duration_min: Number(v("dur")) || 30, buffer_min: Number(v("buf")) || 0, days: $$("[name=d]:checked", m).map((x) => Number(x.value)),
          start_time: v("st"), end_time: v("en"), min_notice_hours: Number(v("mn")) || 0, max_days_ahead: Number(v("mx")) || 21, location: v("loc") || null, tag: v("tag") || null };
        if (!row.days.length) { toast("Chọn ít nhất một ngày", true); return false; }
        if (t) row.active = $("[name=act]", m).checked;
        const { error } = t ? await sb.from("td_booking_types").update(row).eq("id", t.id) : await sb.from("td_booking_types").insert({ ...row, workspace_id: W() });
        if (error) { toast(/check/.test(error.message) ? "Giờ kết thúc phải sau giờ bắt đầu" : error.message, true); return false; }
        route();
      });
    $("#add").addEventListener("click", () => form(null));
    $("#gc").addEventListener("click", async (e) => { e.target.disabled = true; try { location.href = (await fn("ket-noi", { kenh: "google", mode: MODE === "admin" ? "a" : "k" })).url; } catch (err) { e.target.disabled = false; toast(err.message, true); } });
    $("#goff")?.addEventListener("click", async () => { if (!confirm("Ngắt Google Calendar? Lịch hẹn vẫn giữ, chỉ thôi đồng bộ.")) return; const { error } = await sb.rpc("td_channel_off", { p_id: ch.id }); if (error) return toast(error.message, true); route(); });
    main.addEventListener("click", async (e) => {
      const d = e.target.dataset;
      if (d.ed) { const m = form(types.find((t) => t.id === Number(d.ed))); $("#dl", m)?.addEventListener("click", async () => { if (!confirm("Bỏ loại lịch vào thùng rác? Link đặt lịch thôi hoạt động.")) return; await must(sb.from("td_booking_types").update({ deleted_at: new Date().toISOString(), active: false }).eq("id", d.ed)); m.remove(); route(); }); }
      if (d.copy) { const u = link(types.find((t) => t.id === Number(d.copy))); try { await navigator.clipboard.writeText(u); toast("Đã chép link đặt lịch"); } catch (_) { prompt("Chép link này:", u); } }
      if (d.done) { await must(sb.from("td_bookings").update({ status: "xong" }).eq("id", d.done)); route(); }
      if (d.cancel && confirm("Huỷ lịch hẹn này? Nhớ báo khách. Sự kiện trên Google Calendar cần xoá tay nếu có.")) { await must(sb.from("td_bookings").update({ status: "huy" }).eq("id", d.cancel)); route(); }
    });
  }

  // ===== Nhân viên (trong Cài đặt) =====
  async function staffPanel(box) {
    const ppl = await people();
    const boss = state.ws?.role === "chu" || state.isOwner;
    const gone = boss ? [].concat((await sb.rpc("td_people_gone", { p_ws: W() })).data || []) : [];
    box.innerHTML = `<h3>Người trong shop</h3>${ppl.map((p) => `<p>${esc(p.name)} <span class="muted">${esc(p.email || "")} · ${p.role === "chu" ? "chủ shop" : "nhân viên"}</span>${boss && p.role !== "chu" ? ` <button class="btn" data-go="${p.user_id}">Gỡ</button>` : ""}</p>`).join("")}
      ${boss ? `<form id="sf" class="row"><input name="e" type="email" placeholder="email nhân viên" required><input name="n" placeholder="tên"><button class="btn">Thêm nhân viên</button></form>
      <p class="muted">Nhân viên nhận email để tự đặt mật khẩu, vào luuvantuan.com/app/. Họ chỉ thấy việc giao cho mình. Gỡ rồi vẫn khôi phục được.</p>${gone.length ? `<h3>Đã gỡ</h3>${gone.map((p) => `<p>${esc(p.name)} <span class="muted">${esc(p.email || "")}</span> <button class="btn" data-back="${p.user_id}">Khôi phục</button></p>`).join("")}` : ""}` : ""}`;
    const doit = async (uid, go) => {
      try {
        const { data, error } = await sb.rpc("td_go_nhan_vien", { p_ws: W(), p_user: uid, p_go: go });
        if (error) throw new Error(error.message);
        if (!data) throw new Error("Không đổi được.");
        toast(go ? "Đã gỡ, nhân viên không vào shop được nữa" : "Đã khôi phục nhân viên");
        _people = null; staffPanel(box);
      } catch (err) { toast(err.message, true); }
    };
    box.querySelectorAll("[data-go]").forEach((x) => x.addEventListener("click", () => { if (confirm("Gỡ nhân viên này khỏi shop? Khôi phục lại được.")) doit(x.dataset.go, true); }));
    box.querySelectorAll("[data-back]").forEach((x) => x.addEventListener("click", () => doit(x.dataset.back, false)));
    $("#sf", box)?.addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        const r = await fn("them-nhan-vien", { email: $("[name=e]", e.target).value.trim(), name: $("[name=n]", e.target).value.trim() });
        toast(r.mailed ? "Đã thêm và gửi email cho nhân viên" : "Đã thêm. Chưa gửi được email, báo nhân viên vào /app bấm Quên mật khẩu.");
        _people = null; staffPanel(box);
      } catch (err) { toast(err.message, true); }
    });
  }

  // ===== Chuỗi email =====
  async function sequences() {
    const main = shell("email", `<div class="head"><h1>Loạt thư</h1><button class="btn primary" id="new">+ Chuỗi mới</button></div>
      <p class="muted">Khách đã xác nhận email và có đúng nhãn sẽ tự nhận lần lượt các thư trong chuỗi. Mọi thư tự có link huỷ nhận.</p><div id="list">Đang tải…</div>`);
    const rows = await must(sb.from("td_sequences").select("id, name, trigger_tag, active, td_steps(id), td_enrollments(status)").eq("workspace_id", W()).is("deleted_at", null).is("td_steps.deleted_at", null).order("created_at", { ascending: false }));
    $("#list", main).innerHTML = rows.length ? `<table class="tbl"><thead><tr><th>Chuỗi</th><th>Nhãn kích hoạt</th><th>Số thư</th><th>Khách đang chạy</th><th>Trạng thái</th></tr></thead><tbody>
      ${rows.map((s) => `<tr><td><a href="#/email/${s.id}"><b>${esc(s.name)}</b></a></td><td><span class="tag">${esc(s.trigger_tag)}</span></td><td>${s.td_steps.length}</td>
        <td>${s.td_enrollments.filter((e) => e.status === "dang-chay").length}</td><td>${s.active ? '<span class="pill ok">Đang bật</span>' : '<span class="pill">Tắt</span>'}</td></tr>`).join("")}</tbody></table>` : `<div class="empty">Chưa có chuỗi nào.</div>`;
    $("#new", main).addEventListener("click", () => modal("Chuỗi email mới", `
      <label class="f">Tên chuỗi<input name="name" required placeholder="vd. Chào mừng khách chè xanh"></label>
      <label class="f">Nhãn kích hoạt<input data-nhan1 name="tag" required placeholder="vd. pheu:che-xanh-tet"><small>Khách đăng ký qua funnel có nhãn pheu:&lt;đường-dẫn-funnel&gt;.</small></label>`,
      async (m) => {
        const s = await must(sb.from("td_sequences").insert({ workspace_id: W(), name: $("[name=name]", m).value.trim(), trigger_tag: $("[name=tag]", m).value.trim() }).select("id").single());
        location.hash = `#/email/${s.id}`;
      }));
  }

  async function seqEdit(id) {
    const main = shell("email", "Đang tải…");
    const s = await must(sb.from("td_sequences").select("*").eq("id", id).single());
    const steps = await must(sb.from("td_steps").select("*").eq("sequence_id", id).is("deleted_at", null).order("position").order("id"));
    main.innerHTML = `<a href="#/tu-dong" class="muted">← Chiến dịch</a>
      <div class="head"><h1>${esc(s.name)}</h1><div class="row"><button class="btn ${s.active ? "" : "primary"}" id="tog">${s.active ? "Tắt chuỗi" : "Bật chuỗi"}</button><button class="btn danger" id="dels">Bỏ vào thùng rác</button></div></div>
      <form class="panel row" id="sf"><label class="f grow">Tên<input name="name" value="${esc(s.name)}"></label>
        <label class="f grow">Nhãn kích hoạt<input data-nhan1 name="tag" value="${esc(s.trigger_tag)}"></label><button class="btn">Lưu</button></form>
      <p class="muted">Gõ <b>{ten}</b> để chèn tên khách. Dòng trống để xuống đoạn. Link https:// tự bấm được.</p>
      <div id="steps">${steps.map((st, i) => `<form class="panel step-mail" data-id="${st.id}">
        <div class="row"><b>Thư ${i + 1}</b><label class="f">Gửi sau<input name="delay" type="number" min="0" max="8760" value="${st.delay_hours}" style="width:90px"> giờ ${i === 0 ? "kể từ lúc xác nhận" : "sau thư trước"}</label><span class="grow"></span>
          <button type="button" class="btn sm" data-test>Gửi thử cho tôi</button><button type="button" class="btn danger sm" data-del>Xoá</button></div>
        <label class="f">Tiêu đề<input name="subject" value="${esc(st.subject)}" required></label>
        <label class="f">Nội dung<textarea name="body" rows="7">${esc(st.body)}</textarea></label>
        <button class="btn primary sm">Lưu thư</button></form>`).join("")}</div>
      <button class="btn" id="add">+ Thêm thư</button>`;
    $("#sf").addEventListener("submit", async (e) => {
      e.preventDefault();
      await must(sb.from("td_sequences").update({ name: $("[name=name]", e.target).value.trim(), trigger_tag: $("[name=tag]", e.target).value.trim() }).eq("id", id));
      toast("Đã lưu");
    });
    $("#tog").addEventListener("click", async () => {
      if (!s.active && !steps.length) return toast("Thêm ít nhất một thư trước đã", true);
      if (!s.active && !confirm("Bật chuỗi này? Khách đã xác nhận email và có nhãn này sẽ bắt đầu nhận thư.")) return;
      await must(sb.from("td_sequences").update({ active: !s.active }).eq("id", id));
      if (!s.active) { const n = (await sb.rpc("td_enroll_sequence", { p_seq: Number(id) })).data || 0; toast(`Đã bật, ${n} khách vào chuỗi`); }
      route();
    });
    $("#dels").addEventListener("click", async () => {
      if (!confirm(`Bỏ chuỗi "${s.name}" vào thùng rác? Chuỗi tắt, khách đang chạy dừng nhận thư. Lấy lại được ở mục Thùng rác.`)) return;
      await must(sb.from("td_sequences").update({ active: false, deleted_at: new Date().toISOString() }).eq("id", id));
      location.hash = "#/tu-dong";
    });
    $("#add").addEventListener("click", async () => {
      await must(sb.from("td_steps").insert({ workspace_id: s.workspace_id, sequence_id: Number(id), position: steps.length + 1, delay_hours: steps.length ? 24 : 0, subject: "Tiêu đề thư", body: "Chào {ten},\n\n" }));
      route();
    });
    $("#steps").addEventListener("submit", async (e) => {
      e.preventDefault();
      const f = e.target;
      await must(sb.from("td_steps").update({ delay_hours: Number($("[name=delay]", f).value) || 0, subject: $("[name=subject]", f).value, body: $("[name=body]", f).value }).eq("id", f.dataset.id));
      toast("Đã lưu thư");
    });
    $("#steps").addEventListener("click", async (e) => {
      const f = e.target.closest(".step-mail"); if (!f) return;
      if (e.target.matches("[data-del]")) {
        if (!confirm("Bỏ thư này vào thùng rác?")) return;
        await must(sb.from("td_steps").update({ deleted_at: new Date().toISOString() }).eq("id", f.dataset.id)); route();
      }
      if (e.target.matches("[data-test]")) {
        try { const r = await fn("test-step", { step_id: Number(f.dataset.id) }); toast("Đã gửi thử tới " + r.to); } catch (err) { toast(err.message, true); }
      }
    });
  }

  // ===== Tự động hoá: bảng vẽ kéo thả (thư viện Drawflow, MIT, cất ở /admin/tu-dong/vendor/) =====
  const NODES = {
    "nguon-pheu": { g: "src", icon: "🧲", label: "Khách đăng ký ở trang", out: 1, fields: [["match", "Funnel (trống = mọi funnel)", "funnel"]] },
    "nguon-nhan": { g: "src", icon: "🏷️", label: "Được gắn nhãn", out: 1, fields: [["match", "Nhãn", "nhan"]] },
    "nguon-dat-hang": { g: "src", icon: "🛒", label: "Khách đặt hàng", out: 1, fields: [["match", "Tên sản phẩm (trống = mọi)", "text"]] },
    "nguon-thanh-toan": { g: "src", icon: "💰", label: "Khách thanh toán", out: 1, fields: [["match", "Tên sản phẩm (trống = mọi)", "text"]] },
    "nguon-da-giao": { g: "src", icon: "📦", label: "Đã giao hàng", out: 1, fields: [["match", "Tên sản phẩm (trống = mọi)", "text"]] },
    "nguon-diem": { g: "src", icon: "⭐", label: "Đạt điểm", out: 1, fields: [["match", "Khi điểm đạt từ", "num"]] },
    "nguon-xac-nhan": { g: "src", icon: "✅", label: "Xác nhận nhận email", out: 1, fields: [] },
    "nguon-dat-lich": { g: "src", icon: "📅", label: "Đặt lịch hẹn", out: 1, fields: [["match", "Tên loại lịch (trống = mọi)", "text"]] },
    "nguon-lau": { g: "src", icon: "🔁", label: "Lâu chưa mua lại", out: 1, fields: [["days", "Bao nhiêu ngày từ lần mua cuối", "num"]] },
    "nguon-ngay": { g: "src", icon: "🎂", label: "Tới ngày trong hồ sơ", out: 1, fields: [["truong", "Ngày nào", "tr-ngay"], ["days", "Báo trước mấy ngày", "num"], ["hang_nam", "Lặp lại", "nam"]] },
    "nguon-cot": { g: "src", icon: "🗂️", label: "Thẻ sang cột chốt đơn", out: 1, fields: [["match", "Cột (trống = mọi cột)", "cot"]] },
    "nguon-viec": { g: "src", icon: "☑️", label: "Xong một nhiệm vụ", out: 1, fields: [["match", "Tên nhiệm vụ (trống = mọi)", "text"]] },
    "nguon-xem": { g: "src", icon: "👀", label: "Khách xem trang", out: 1, fields: [["match", "Chữ có trong tên hoặc địa chỉ trang (trống = trang nào cũng tính)", "text"]] },
    "nguon-form": { g: "src", icon: "📞", label: "Lưu form điền hộ", out: 1, fields: [["match", "Form (trống = mọi form)", "form"]] },
    "gui-email": { g: "act", icon: "✉️", label: "Gửi email", in: 1, out: 1, fields: [["subject", "Tiêu đề", "text"], ["body", "Nội dung (gõ {ten} để chèn tên)", "area"], ["kieu", "Kiểu thư", "kieu-thu"]] },
    "thanh-toan": { g: "act", icon: "💳", label: "Thanh toán (gửi link QR, chờ trả tiền)", in: 1, out: 2, fields: [["product", "Sản phẩm / dịch vụ", "text"], ["amount", "Số tiền (đồng)", "num"], ["days", "Chờ khách trả tối đa (ngày)", "num"]] },
    cho: { g: "act", icon: "⏰", label: "Đồng hồ chờ", in: 1, out: 1, fields: [["kieu", "Chờ tới khi nào", "kieu"], ["days", "Số ngày", "num", (d) => !d.kieu], ["hours", "Số giờ", "num", (d) => !d.kieu], ["ngay", "Ngày", "date", (d) => d.kieu === "ngay"], ["truong", "Ngày nào trong hồ sơ", "tr-ngay", (d) => d.kieu === "truong"], ["truoc", "Trước đó mấy ngày", "num", (d) => d.kieu === "truong"], ["at", "Đi tiếp lúc (giờ Việt Nam, trống là không chọn giờ)", "time"]] },
    "gan-nhan": { g: "act", icon: "➕", label: "Gắn nhãn", in: 1, out: 1, fields: [["tag", "Nhãn", "nhan"]] },
    "bo-nhan": { g: "act", icon: "➖", label: "Bỏ nhãn", in: 1, out: 1, fields: [["tag", "Nhãn", "nhan"]] },
    "vao-chuoi": { g: "act", icon: "📨", label: "Gửi loạt thư", in: 1, out: 1, fields: [["sequence_id", "Chuỗi", "seq"]] },
    "re-nhanh": { g: "act", icon: "🔀", label: "Rẽ nhánh theo điều kiện", in: 1, out: 2, fields: [["by", "Hỏi điều gì", "by"], ["tag", "Nhãn", "nhan", (d) => !d.by || d.by === "nhan"], ["min", "Từ bao nhiêu điểm", "num", (d) => d.by === "diem"], ["mon", "Món (trống = món nào cũng được)", "sp", (d) => d.by === "mua"], ["truong", "Trường riêng", "tr", (d) => d.by === "truong"], ["phep", "So thế nào", "phep", (d) => d.by === "truong"], ["gt", "Giá trị", "text", (d) => d.by === "truong" && d.phep !== "co"], ["pct", "Phần trăm khách đi ra trên", "num", (d) => d.by === "chia"]] },
    "nhan-zalo": { g: "act", icon: "💬", label: "Nhắn Zalo", in: 1, out: 1, fields: [["text", "Tin nhắn", "area"]] },
    "nhan-messenger": { g: "act", icon: "💭", label: "Nhắn Messenger", in: 1, out: 1, fields: [["text", "Tin nhắn", "area"]] },
    "giao-viec": { g: "act", icon: "📝", label: "Nhắc tôi nhắn khách", in: 1, out: 1, fields: [["title", "Việc cần làm", "text"], ["text", "Lời nhắn soạn sẵn (gõ {ten} để chèn tên)", "area"], ["han", "Hạn làm sau mấy ngày (trống là 1)", "num"]] },
    "dat-truong": { g: "act", hiem: 1, icon: "🧾", label: "Điền trường riêng", in: 1, out: 1, fields: [["truong", "Trường riêng", "tr"], ["gt", "Giá trị ({hom-nay} là ngày hôm đó)", "text"]] },
    "cong-diem": { g: "act", hiem: 1, icon: "➕", label: "Cộng, trừ điểm", in: 1, out: 1, fields: [["diem", "Số điểm (số âm là trừ)", "diem"]] },
    "ghi-chu-khach": { g: "act", hiem: 1, icon: "🗒️", label: "Ghi chú vào hồ sơ", in: 1, out: 1, fields: [["text", "Ghi chú (gõ {ten} để chèn tên)", "area"]] },
    "tao-co-hoi": { g: "act", hiem: 1, icon: "🗂️", label: "Thêm thẻ Chốt đơn", in: 1, out: 1, fields: [["title", "Tên thẻ", "text"], ["cot", "Cột", "cot-mo"], ["value", "Giá trị dự kiến (đồng)", "num"]] },
    "dung-khi": { g: "phu", icon: "🎯", label: "Dừng khi đạt mục tiêu", out: 0, fields: [["by", "Mục tiêu là", "muc"], ["tag", "Nhãn", "nhan", (d) => d.by === "nhan"], ["mon", "Món (trống = món nào cũng được)", "sp", (d) => d.by !== "nhan"]] },
    "ghi-chu": { g: "phu", icon: "📌", label: "Giấy ghi chú", out: 0, fields: [["text", "Viết gì đó cho dễ nhớ", "area"]] },
    "ket-thuc": { g: "act", icon: "🏁", label: "Kết thúc", in: 1, out: 0, fields: [] },
  };
  // "3 thư · trong 5 ngày" (bỏ thư đã vào thùng rác)
  const seqSpan = (q) => {
    const st = (q.td_steps || []).filter((x) => !x.deleted_at), h = st.reduce((a, x) => a + (Number(x.delay_hours) || 0), 0);
    return st.length ? `${st.length} thư · ${h >= 24 ? `trong ${Math.round(h / 24)} ngày` : `trong ${h} giờ`}` : "chưa có thư";
  };
  const tenTr = (ctx, k) => ctx.truong?.find((f) => f.key === k)?.name || k;
  const nodeSum = (t, d, ctx) => {
    d = d || {};
    switch (t) {
      case "nguon-pheu": return d.match ? "Funnel " + d.match : "Mọi funnel";
      case "nguon-lau": return Number(d.days) ? `${d.days} ngày chưa mua lại` : "Chưa đặt số ngày";
      case "nguon-ngay": return d.truong ? `${tenTr(ctx, d.truong)}${Number(d.days) ? `, trước ${d.days} ngày` : ""}` : "Chưa chọn ngày";
      case "nguon-cot": return d.match || "Mọi cột"; case "nguon-viec": return d.match || "Mọi nhiệm vụ"; case "nguon-form": return d.match || "Mọi form"; case "nguon-xem": return d.match ? `Trang có chữ "${d.match}"` : "Trang nào cũng tính";
      case "dat-truong": return d.truong ? `${tenTr(ctx, d.truong)}: ${d.gt === "{hom-nay}" ? "ngày hôm đó" : d.gt || "(xoá trống)"}` : "Chưa chọn trường";
      case "cong-diem": return Number(d.diem) ? `${Number(d.diem) > 0 ? "+" : ""}${Number(d.diem)} điểm` : "Chưa điền số điểm";
      case "ghi-chu-khach": case "ghi-chu": return d.text || "Chưa viết gì"; case "tao-co-hoi": return d.title || "Theo {ten}";
      case "dung-khi": return d.by === "nhan" ? (d.tag ? `Có nhãn ${d.tag} thì rời chiến dịch` : "Chưa chọn nhãn") : `Đặt mua ${d.mon || "món nào đó"} thì rời chiến dịch`;
      case "nguon-diem": return d.match ? `Từ ${d.match} điểm` : "Chưa đặt mức điểm";
      case "nguon-nhan": return d.match ? "Nhãn " + d.match : "Chưa chọn nhãn";
      case "nguon-dat-hang": case "nguon-thanh-toan": case "nguon-da-giao": return d.match || "Mọi sản phẩm";
      case "nguon-dat-lich": return d.match || "Mọi loại lịch";
      case "gui-email": return d.subject || "Chưa có tiêu đề";
      case "cho": { const luc = d.at ? `, lúc ${d.at}` : ""; if (d.kieu === "ngay") return (d.ngay ? "Tới " + d.ngay.split("-").reverse().join("/") : "Chưa chọn ngày") + luc; if (d.kieu === "truong") return (d.truong ? `Tới ${tenTr(ctx, d.truong)}${Number(d.truoc) ? `, trước ${d.truoc} ngày` : ""}` : "Chưa chọn ngày") + luc; return `${Number(d.days) || 0} ngày ${Number(d.hours) || 0} giờ${luc}`; }
      case "thanh-toan": return d.product && Number(d.amount) > 0 ? `${d.product} · ${Number(d.amount).toLocaleString("vi-VN")}đ` : "Chưa điền sản phẩm và số tiền";
      case "re-nhanh": if (d.by === "mo-thu") return "Đã mở thư?"; if (d.by === "bam-link") return "Đã bấm link trong thư?";
        if (d.by === "diem") return d.min ? `Đủ ${d.min} điểm?` : "Chưa đặt mức điểm";
        if (d.by === "mua") return `Đã mua ${d.mon || "món nào chưa"}?`; if (d.by === "co-email") return "Nhận được email?"; if (d.by === "chia") return `Chia ${d.pct || 50}% và ${100 - (Number(d.pct) || 50)}%`;
        if (d.by === "truong") return d.truong ? `${tenTr(ctx, d.truong)} ${{ co: "đã điền", chua: "có chứa " + (d.gt || "…"), tu: "từ " + (d.gt || "…") }[d.phep] || "là " + (d.gt || "…")}?` : "Chưa chọn trường";
        return d.tag ? `Có nhãn ${d.tag}?` : "Chưa chọn nhãn";
      case "giao-viec": return d.title || "Chưa ghi việc cần làm";
      case "gan-nhan": case "bo-nhan": return d.tag || "Chưa chọn nhãn";
      case "vao-chuoi": {
        const q = ctx.seqs.find((x) => String(x.id) === String(d.sequence_id));
        return q ? `${q.name} · ${seqSpan(q)}` : "Chưa soạn thư nào";
      }
      case "nhan-zalo": case "nhan-messenger": return "Chỉ nhắn khách đã nhắn trước (Zalo 48 giờ, Messenger 24 giờ), không được thì đi tiếp";
      default: return "";
    }
  };
  // Từ khối nguồn tới khối này khách phải chờ ít nhất bao nhiêu giờ (đường ngắn nhất). Trả về null nếu chưa nối.
  const waitHours = (data, nid) => {
    const best = {}, todo = Object.values(data).filter((n) => NODES[n.name]?.g === "src").map((n) => [String(n.id), 0]);
    while (todo.length) {
      todo.sort((a, b) => a[1] - b[1]);
      const [id, h] = todo.shift(), n = data[id];
      if (!n || id in best) continue;
      best[id] = h;
      const own = n.name === "cho" ? (Number(n.data?.days) || 0) * 24 + (Number(n.data?.hours) || 0) : 0;
      Object.entries(n.outputs || {}).forEach(([o, v]) => (v.connections || []).forEach((c) =>
        todo.push([String(c.node), h + own + (n.name === "thanh-toan" && o === "output_2" ? (Number(n.data?.days) || 0) * 24 : 0)])));
    }
    return best[String(nid)] ?? null;
  };
  const lateChat = (data, n) => {
    const max = { "nhan-messenger": 24, "nhan-zalo": 48 }[n.name];
    return max && waitHours(data, n.id) >= max ? max : 0;
  };
  const nodeHtml = (t) => `<div class="nd"><div class="nd-t">${NODES[t].icon} ${esc(NODES[t].label)}</div><div class="nd-s"></div></div>`;
  let dfLoading = null;
  const loadDrawflow = () => window.Drawflow ? Promise.resolve() : (dfLoading ||= new Promise((ok, bad) => {
    const sc = document.createElement("script"); sc.src = "/admin/tu-dong/vendor/drawflow.min.js"; sc.onload = ok; sc.onerror = () => bad(new Error("Không tải được bảng vẽ"));
    const css = document.createElement("link"); css.rel = "stylesheet"; css.href = "/admin/tu-dong/vendor/drawflow.min.css";
    document.head.append(css, sc);
  }));

  // ===== Mẫu chiến dịch trọn gói: tạo luôn trang landing + sơ đồ nối sẵn (chữ [ ] để anh tự điền, không bịa lời quảng cáo) =====
  const dfGraph = (nodes, links) => {
    const data = {};
    nodes.forEach(([id, name, d, x, y]) => {
      const v = NODES[name], ins = v.in || 0, outs = v.out ?? 1, inputs = {}, outputs = {};
      for (let i = 1; i <= ins; i++) inputs["input_" + i] = { connections: [] };
      for (let i = 1; i <= outs; i++) outputs["output_" + i] = { connections: [] };
      data[id] = { id, name, data: d, class: "n-" + v.g, html: nodeHtml(name), typenode: false, inputs, outputs, pos_x: x, pos_y: y };
    });
    links.forEach(([a, b, o = 1]) => {
      data[a].outputs["output_" + o].connections.push({ node: String(b), output: "input_1" });
      data[b].inputs.input_1.connections.push({ node: String(a), input: "output_" + o });
    });
    return { drawflow: { Home: { data } } };
  };
  const CAMP_TPL = {
    "thu-khach": { label: "Thu khách rồi nuôi bằng email", build: (slug) => dfGraph([
      [1, "nguon-pheu", { match: slug }, 40, 100], [2, "gan-nhan", { tag: "khach-moi" }, 310, 100],
      [3, "gui-email", { subject: "[Tiêu đề thư chào mừng]", body: "Chào {ten},\n\n[Vài câu chào mừng và giới thiệu]\n\n[Tên của bạn]" }, 580, 100],
      [4, "cho", { days: "2", hours: "0" }, 850, 100],
      [5, "gui-email", { subject: "[Tiêu đề thư thứ hai]", body: "Chào {ten},\n\n[Nội dung giúp ích cho khách]\n\n[Tên của bạn]" }, 1120, 100],
      [6, "ket-thuc", {}, 1390, 100]], [[1, 2], [2, 3], [3, 4], [4, 5], [5, 6]]) },
    "ban-hang": { label: "Thu khách, gửi link thanh toán, nhắc nếu chưa trả", build: (slug, p) => dfGraph([
      [1, "nguon-pheu", { match: slug }, 40, 140], [2, "gan-nhan", { tag: "khach-moi" }, 310, 140],
      [3, "gui-email", { subject: "[Tiêu đề thư giới thiệu sản phẩm]", body: "Chào {ten},\n\n[Giới thiệu ngắn về " + (p.product || "sản phẩm") + "]\n\n[Tên của bạn]" }, 580, 140],
      [4, "thanh-toan", { product: p.product || "", amount: String(p.price || ""), days: "3" }, 850, 140],
      [5, "gui-email", { subject: "[Tiêu đề thư cảm ơn]", body: "Chào {ten},\n\nCảm ơn bạn đã thanh toán.\n\n[Bước tiếp theo bạn muốn khách làm]\n\n[Tên của bạn]" }, 1120, 40],
      [6, "ket-thuc", {}, 1390, 40],
      [7, "cho", { days: "1", hours: "0" }, 1120, 260],
      [8, "gui-email", { subject: "[Tiêu đề thư nhắc thanh toán]", body: "Chào {ten},\n\n[Lời nhắc nhẹ nhàng về đơn chưa thanh toán]\n\n[Tên của bạn]" }, 1390, 260],
      [9, "ket-thuc", {}, 1660, 260]], [[1, 2], [2, 3], [3, 4], [4, 5, 1], [5, 6], [4, 7, 2], [7, 8], [8, 9]]) },
  };
  // Hỏi muốn máy làm gì trước, rồi mới mở bảng vẽ; không ai phải bắt đầu từ bảng trắng
  function newCampaign() {
    const make = async (name, graph) => {
      const r = await must(sb.from("td_campaigns").insert({ workspace_id: W(), name, ...(graph ? { graph } : {}) }).select("id").single());
      location.hash = `#/tu-dong/${r.id}`;
    };
    const L = [
      ["Chào khách mới, rồi gửi thêm thư", "Khách để lại email trên trang thì nhận thư chào, hai ngày sau nhận thư thứ hai", () => newFromTemplate("thu-khach")],
      ["Gửi link trả tiền, chưa trả thì nhắc", "Khách để lại email thì nhận thư giới thiệu và link trả tiền", () => newFromTemplate("ban-hang")],
      ["Cảm ơn khách sau khi trả tiền", "Đơn báo đã trả thì khách nhận thư cảm ơn", () => make("Cảm ơn sau khi mua", dfGraph([
        [1, "nguon-thanh-toan", { match: "" }, 30, 60], [2, "gui-email", { subject: "[Tiêu đề thư cảm ơn]", body: "Chào {ten},\n\nCảm ơn bạn đã mua hàng.\n\n[Lời dặn cho khách]\n\n[Tên của bạn]" }, 270, 60]], [[1, 2]]))],
      ["Hỏi thăm khách sau khi giao hàng", "Giao xong 3 ngày thì nhắc anh nhắn hỏi thăm, 27 ngày sau nhắc mời mua lại. Dùng được cho khách chỉ có số điện thoại", () => make("Hỏi thăm sau khi giao", dfGraph([
        [1, "nguon-da-giao", { match: "" }, 30, 60], [2, "cho", { days: "3", hours: "0" }, 270, 60],
        [3, "giao-viec", { title: "Hỏi thăm khách sau khi nhận hàng", text: "Chào {ten}, bạn nhận hàng dùng có ổn không? Có gì chưa vừa ý thì cứ nhắn mình nhé." }, 510, 60],
        [4, "cho", { days: "27", hours: "0" }, 750, 60],
        [5, "giao-viec", { title: "Mời khách mua lại", text: "Chào {ten}, [lời mời mua lại, vd. hàng mới về hoặc sắp dùng hết]" }, 990, 60], [6, "ket-thuc", {}, 1230, 60]], [[1, 2], [2, 3], [3, 4], [4, 5], [5, 6]]))],
      ["Xin đánh giá, tặng mã cho lần sau", "Giao xong 5 ngày thì nhắc anh nhắn xin đánh giá, kèm mã giảm giá cho đơn kế. Khách đặt lại rồi thì thôi nhắc", () => make("Xin đánh giá sau khi giao", dfGraph([
        [1, "nguon-da-giao", { match: "" }, 30, 60], [2, "cho", { days: "5", hours: "0", at: "09:00" }, 270, 60],
        [3, "giao-viec", { title: "Xin đánh giá", text: "Chào {ten}, bạn dùng hàng thấy thế nào, cho mình xin vài lời nhận xét ở đây nhé: [link đánh giá]. Tặng bạn mã [mã giảm giá] cho đơn sau, dùng tới [ngày hết hạn]." }, 510, 60],
        [4, "cho", { days: "10", hours: "0", at: "09:00" }, 750, 60], [5, "giao-viec", { title: "Nhắc mã sắp hết hạn", text: "Chào {ten}, mã [mã giảm giá] của bạn sắp hết hạn, bạn có cần lấy thêm gì không?" }, 990, 60], [6, "ket-thuc", {}, 1230, 60], [7, "dung-khi", { by: "mua", mon: "" }, 30, 220]], [[1, 2], [2, 3], [3, 4], [4, 5], [5, 6]]))],
      ["Nhắc khách lâu chưa mua lại", "60 ngày từ lần mua cuối mà chưa quay lại thì nhắc anh nhắn một câu, một tuần sau nhắc lần nữa", () => make("Khách lâu chưa quay lại", dfGraph([
        [1, "nguon-lau", { days: "60" }, 30, 60], [2, "giao-viec", { title: "Hỏi thăm khách cũ", text: "Chào {ten}, lâu rồi chưa thấy bạn ghé. [Lời hỏi thăm hoặc hàng mới về]" }, 270, 60],
        [3, "cho", { days: "7", hours: "0", at: "09:00" }, 510, 60], [4, "giao-viec", { title: "Nhắn khách cũ lần hai", text: "Chào {ten}, [ưu đãi dành cho khách cũ]" }, 750, 60], [5, "ket-thuc", {}, 990, 60], [6, "dung-khi", { by: "mua", mon: "" }, 30, 220]], [[1, 2], [2, 3], [3, 4], [4, 5]]))],
      ["Khách xem món mà chưa mua", "Khách quen xem trang có tên món, hôm sau vẫn chưa mua thì nhắc anh nhắn một câu", () => make("Xem món mà chưa mua", dfGraph([
        [1, "nguon-xem", { match: "" }, 30, 60], [2, "cho", { days: "1", hours: "0", at: "09:00" }, 270, 60], [3, "giao-viec", { title: "Hỏi khách vừa xem hàng", text: "Chào {ten}, [hỏi khách đang cần món nào, có gì cần tư vấn không]" }, 510, 60], [4, "ket-thuc", {}, 750, 60], [5, "dung-khi", { by: "mua", mon: "" }, 30, 220]], [[1, 2], [2, 3], [3, 4]]))],
      ["Chúc mừng sinh nhật", "Trước sinh nhật khách một ngày thì nhắc anh nhắn lời chúc. Cần trường riêng kiểu Ngày", async () => {
        const t = (await keap.truong()).filter((f) => f.kieu === "ngay"), sn = t.find((f) => /sinh/i.test(f.name)) || t[0];
        if (!sn) { toast("Tạo trường riêng Sinh nhật, kiểu Ngày trước đã"); location.hash = "#/tuy-chinh"; return; }
        return make("Chúc mừng sinh nhật", dfGraph([[1, "nguon-ngay", { truong: sn.key, days: "1", hang_nam: "1" }, 30, 60], [2, "giao-viec", { title: "Chúc mừng sinh nhật", text: "Chào {ten}, chúc bạn sinh nhật vui vẻ! [Quà hoặc ưu đãi nếu có]" }, 270, 60], [3, "ket-thuc", {}, 510, 60]], [[1, 2], [2, 3]]));
      }],
      ["Tự vẽ từ đầu", "Bảng trống, tự chọn từng bước", () => make("Chiến dịch mới")],
    ];
    const m = modal("Bạn muốn máy tự làm gì?", L.map(([t, d], i) => `<button type="button" class="pick" data-i="${i}"><b>${t}</b><br><span class="muted">${d}</span></button>`).join(""), async () => {}, "Đóng");
    $("button.primary", m).hidden = true;
    m.addEventListener("click", (e) => { const b = e.target.closest("[data-i]"); if (b) { m.remove(); Promise.resolve(L[b.dataset.i][2]()).catch((err) => console.error(err)); } });
  }
  function newFromTemplate(key0) {
    modal(CAMP_TPL[key0].label, `<input type="hidden" name="tpl" value="${key0}">
      <label class="f">Tên chiến dịch<input name="name" required maxlength="80" placeholder="vd. Chè xanh tết 2027"></label>
      <label class="f">Sản phẩm / dịch vụ<input name="product" required maxlength="120"></label>
      ${key0 === "ban-hang" ? "" : "<div hidden>"}<label class="f">Giá, đồng<input name="price" type="number" min="0" step="1000"></label>${key0 === "ban-hang" ? "" : "</div>"}
      <label class="f">Tiêu đề lớn trên trang landing (để trống là dùng tên sản phẩm)<input name="headline" maxlength="160"></label>
      <p class="muted">Em tạo luôn trang landing và sơ đồ chiến dịch nối sẵn (đang tắt). Chỗ [ ] trong email anh tự điền rồi mới bật.</p>`,
      async (m) => {
        const v = (n) => $(`[name=${n}]`, m).value.trim();
        const key = v("tpl"), name = v("name"), product = v("product");
        if (key === "ban-hang" && !(Number(v("price")) > 0)) { toast("Mẫu bán hàng cần điền giá", true); return false; }
        const slug = slugify(name) || ("chien-dich-" + Date.now().toString(36));
        const f = await must(sb.from("td_funnels").insert({ workspace_id: W(), name, slug, product }).select("id").single());
        const pages = quickPages({ goal: "thu", name, product, headline: v("headline"), desc: "", benefits: "", image: "", price: "", zalo: "", look: "xanh", faq: "", gift: "" });
        await must(sb.from("td_pages").insert(pages.map((p) => ({ ...p, funnel_id: f.id, workspace_id: W() }))));
        const cp = await must(sb.from("td_campaigns").insert({ workspace_id: W(), name, graph: CAMP_TPL[key].build(slug, { product, price: v("price") }) }).select("id").single());
        toast("Đã tạo trang landing và chiến dịch (đang tắt)");
        location.hash = `#/tu-dong/${cp.id}`;
      }, "Tạo chiến dịch");
    const m = $(".modal");
    $("[name=name]", m).addEventListener("input", () => {});
  }

  async function campaigns() {
    const main = shell("tu-dong", `<div class="head"><h1>Chiến dịch</h1><button class="btn primary" id="new">+ Chiến dịch mới</button></div>
      <p class="muted">Mỗi chiến dịch là một việc máy tự làm: khi khách làm A thì máy làm B, rồi C.</p><div id="list">Đang tải…</div>`);
    const rows = await must(sb.from("td_campaigns").select("id, name, active, updated_at, graph").eq("workspace_id", W()).is("deleted_at", null).order("updated_at", { ascending: false }));
    const [trang, le] = await Promise.all([must(sb.from("td_funnels").select("id, slug, name").eq("workspace_id", W()).is("deleted_at", null)), must(sb.from("td_sequences").select("id, name, trigger_tag, active").eq("workspace_id", W()).is("deleted_at", null))]);
    const vao = (r) => { const sl = Object.values(r.graph?.drawflow?.Home?.data || {}).filter((n) => n.name === "nguon-pheu").map((n) => n.data?.match), t = trang.filter((f) => sl.includes(f.slug)); return t.map((f) => `<a href="#/pheu/${f.id}">${esc(f.name)}</a>`).join(", "); };
    const rieng = le.filter((q) => !String(q.trigger_tag || "").startsWith("chien-dich:"));
    const cnt = (await sb.rpc("td_camp_counts", { p_ws: W() })).data || [];
    const c = (id) => cnt.find((x) => x.campaign_id === id) || {};
    $("#list", main).innerHTML = rows.length ? `<table class="tbl"><thead><tr><th>Chiến dịch</th><th>Khách vào từ trang</th><th>Đang chạy</th><th>Đã đi hết</th><th>Trạng thái</th></tr></thead><tbody>
      ${rows.map((r) => `<tr><td><a href="#/tu-dong/${r.id}"><b>${esc(r.name)}</b></a></td><td>${vao(r) || '<span class="muted">–</span>'}</td><td>${c(r.id).dang_chay || 0}</td><td>${c(r.id).xong || 0}</td>
        <td><span class="pill ${r.active ? "ok" : ""}">${r.active ? "Đang bật" : "Đang tắt"}</span></td></tr>`).join("")}</tbody></table>`
      : `<div class="empty">Chưa có chiến dịch nào. Bấm "+ Chiến dịch mới".</div>`;
    if (rieng.length) $("#list", main).insertAdjacentHTML("beforeend", `<div class="panel"><h3>Loạt thư chạy riêng, tạo từ trước</h3>${rieng.map((q) => `<p><a href="#/email/${q.id}">${esc(q.name)}</a> <span class="pill ${q.active ? "ok" : ""}">${q.active ? "Đang bật" : "Đang tắt"}</span></p>`).join("")}</div>`);
    $("#new").addEventListener("click", newCampaign); keap.dsChienDich(main, rows).catch(console.error);
  }

  // Ô "Chèn link" dưới khung soạn thư: link đặt lịch hẹn hoặc trang phễu, chèn vào chỗ con trỏ
  const linkPick = (links) => links.length ? `<select data-ins class="ins"><option value="">＋ Chèn link đặt lịch / funnel…</option>${links.map((l) => `<option value="${esc(l.url)}">${esc(l.name)}</option>`).join("")}</select>` : "";
  const insertLink = (sel, ta) => {
    if (!sel.value || !ta) return;
    // chưa đặt con trỏ trong thư thì chèn xuống cuối, không chèn lên đầu
    const at = ta.selectionEnd ? [ta.selectionStart, ta.selectionEnd] : [ta.value.length, ta.value.length];
    ta.setRangeText(sel.value, ...at, "end");
    sel.value = ""; ta.dispatchEvent(new Event("input", { bubbles: true })); ta.focus();
  };
  // Soạn cả chuỗi thư trong một hộp, mở ngay từ khối "Chuỗi email" trên bảng vẽ. seq = null là chuỗi mới.
  async function mailsEditor(seq, cp, links, onSaved) {
    const old = seq ? await must(sb.from("td_steps").select("id, position, delay_hours, subject, body").eq("sequence_id", seq.id).is("deleted_at", null).order("position").order("id")) : [];
    const card = (st) => `<div class="panel mail-c" data-id="${st.id || ""}"><div class="row"><b class="mail-n"></b><span class="grow"></span><button type="button" class="btn danger sm" data-rm>Bỏ thư</button></div>
      <div class="row"><label class="f">Chờ (ngày)<input data-m="d" type="number" min="0" max="364" value="${Math.floor((st.delay_hours || 0) / 24)}"></label><label class="f">và (giờ)<input data-m="h" type="number" min="0" max="23" value="${(st.delay_hours || 0) % 24}"></label><small class="muted mail-w"></small></div>
      <label class="f">Tiêu đề<input data-m="s" required maxlength="200" value="${esc(st.subject || "")}"></label>
      <label class="f">Nội dung (gõ {ten} để chèn tên)<textarea data-m="b" required rows="7">${esc(st.body || "")}</textarea></label>${linkPick(links)}</div>`;
    const m = modal(seq ? "Sửa các thư trong chuỗi" : "Soạn chuỗi email", `<label class="f">Tên chuỗi<input name="name" required maxlength="80" value="${esc(seq ? seq.name : cp.name)}"></label>
      <div class="mails">${(old.length ? old : [{ delay_hours: 0, body: "Chào {ten},\n\n" }]).map(card).join("")}</div><button type="button" class="btn" data-addm>＋ Thêm thư</button>`,
      async () => {
        const name = $("[name=name]", m).value.trim();
        const rows = $$(".mail-c", m).map((c, i) => {
          const v = (k) => $(`[data-m=${k}]`, c).value;
          return { id: Number(c.dataset.id) || null, position: i + 1, delay_hours: (Number(v("d")) || 0) * 24 + (Number(v("h")) || 0), subject: v("s").trim(), body: v("b") };
        });
        if (!rows.length) { toast("Chuỗi cần ít nhất một thư", true); return false; }
        if (rows.some((x) => !x.subject || !x.body.trim())) { toast("Thư nào cũng cần tiêu đề và nội dung", true); return false; }
        // Chuỗi soạn từ chiến dịch dùng nhãn riêng không trùng ai: chỉ khách đi qua khối này mới vào chuỗi
        const sid = seq ? seq.id : (await must(sb.from("td_sequences").insert({ workspace_id: cp.workspace_id, name, trigger_tag: `chien-dich:${cp.id}:${Date.now().toString(36)}`, active: true }).select("id").single())).id;
        if (seq && name !== seq.name) await must(sb.from("td_sequences").update({ name }).eq("id", sid));
        const keep = new Set(rows.map((x) => x.id));
        for (const o of old) if (!keep.has(o.id)) await must(sb.from("td_steps").update({ deleted_at: new Date().toISOString() }).eq("id", o.id));
        for (const { id: stepId, ...x } of rows) {
          if (stepId) await must(sb.from("td_steps").update(x).eq("id", stepId));
          else await must(sb.from("td_steps").insert({ ...x, workspace_id: cp.workspace_id, sequence_id: sid }));
        }
        toast("Đã lưu chuỗi thư");
        await onSaved({ id: sid, name, active: seq ? seq.active : true, td_steps: rows });
      }, "Lưu chuỗi");
    $(".modal-box", m).classList.add("wide");
    const num = () => $$(".mail-c", m).forEach((c, i) => { $(".mail-n", c).textContent = `Thư ${i + 1}`; $(".mail-w", c).textContent = i ? "tính từ thư trước" : "tính từ lúc khách tới khối này"; });
    num();
    m.addEventListener("click", (e) => {
      if (e.target.matches("[data-addm]")) { $(".mails", m).insertAdjacentHTML("beforeend", card({ delay_hours: 48, body: "Chào {ten},\n\n" })); num(); $(".mail-c:last-child [data-m=s]", m).focus(); }
      if (e.target.matches("[data-rm]")) { e.target.closest(".mail-c").remove(); num(); }
    });
    m.addEventListener("change", (e) => { if (e.target.matches("[data-ins]")) insertLink(e.target, $("textarea", e.target.closest(".mail-c"))); });
  }

  async function campaignEdit(id) {
    const main = shell("tu-dong", "Đang tải…");
    const [cp, seqs, funnelsL, lichL, them] = await Promise.all([
      must(sb.from("td_campaigns").select("*").eq("id", id).single()),
      must(sb.from("td_sequences").select("id, name, active, td_steps(id, delay_hours, deleted_at)").eq("workspace_id", W()).is("deleted_at", null).order("name")),
      must(sb.from("td_funnels").select("slug, name").eq("workspace_id", W()).is("deleted_at", null).order("name")),
      must(sb.from("td_booking_types").select("name, token").eq("workspace_id", W()).eq("active", true).is("deleted_at", null).order("id")),
      keap.ctxCd(), loadDrawflow(),
    ]);
    const links = [...lichL.map((l) => ({ name: "📅 " + l.name, url: `${SITE}/go/dat-lich/?t=${l.token}` })), ...funnelsL.map((f) => ({ name: "🧲 " + f.name, url: `${SITE}/go/?p=${f.slug}` }))];
    document.body.classList.add("vb-full", "vb-camp");
    const ctx = { seqs, ...them };
    const pal = (g, hiem = 0) => Object.entries(NODES).filter(([, v]) => v.g === g && !!v.hiem === !!hiem).map(([k, v]) => `<div class="pal-item" draggable="true" data-node="${k}" title="${esc(v.label)}: kéo ra bảng vẽ, hoặc bấm để thêm"><span class="pi">${v.icon}</span> <span class="pl">${esc(v.label)}</span></div>`).join("");
    main.innerHTML = `<a href="#/tu-dong" class="muted">← Chiến dịch</a>
      <div class="head"><input id="cname" class="cname" value="${esc(cp.name)}">
        <div class="row"><span class="muted" id="dirty"></span><button class="btn" id="vers">Bản đã lưu</button><button class="btn primary" id="save">Lưu</button>
          <button class="btn ${cp.active ? "" : "primary"}" id="tog">${cp.active ? "Tắt" : "Bật chạy"}</button><button class="btn danger sm" id="delc">Bỏ vào thùng rác</button></div></div>
      <div class="builder">
        <aside class="pal"><b>Bắt đầu khi khách…</b>${pal("src")}<b>Thì máy làm…</b>${pal("act")}<details><summary>Việc khác</summary>${pal("act", 1)}</details><b>Đặt ở đâu cũng được</b>${pal("phu")}
          <p class="muted small">Bấm một khối là nó nối ngay sau khối đang chọn. Xoá khối hay dây: bấm chọn rồi nhấn phím Delete.</p></aside>
        <div class="canvas-wrap"><div id="df" class="df"></div>
          <div class="zoom"><button class="btn sm" data-z="in">+</button><button class="btn sm" data-z="out">−</button><button class="btn sm" data-z="reset">100%</button></div></div>
        <aside class="props" id="props"><p class="muted">${Object.keys(cp.graph?.drawflow?.Home?.data || {}).length ? "Bấm vào một khối để sửa." : "Bắt đầu bằng cách chọn một khối ở nhóm <b>Bắt đầu khi khách…</b> bên trái."}</p></aside>
      </div>`;
    const el = $("#df");
    const ed = new Drawflow(el);
    ed.reroute = false;
    ed.start();
    try { ed.import(cp.graph && cp.graph.drawflow ? cp.graph : { drawflow: { Home: { data: {} } } }); } catch (e) { toast("Sơ đồ cũ lỗi, mở bảng trống", true); }
    const ai = await keap.trongChienDich(cp.id, el);
    let dirty = false;
    const mark = () => { dirty = true; $("#dirty").textContent = "Chưa lưu"; };
    const refresh = (nid) => {
      const n = ed.getNodeFromId(nid); const box = el.querySelector(`#node-${nid} .nd-s`);
      if (n && box) box.textContent = nodeSum(n.name, n.data, ctx);
    };
    Object.keys(ed.export().drawflow.Home.data).forEach(refresh);
    const add = (type, x, y) => {
      const v = NODES[type];
      const nid = ed.addNode(type, v.in || 0, v.out ?? 1, x, y, "n-" + v.g, {}, nodeHtml(type));
      refresh(nid); mark(); pickNode(nid); return nid;
    };
    let cur0 = null; // khối đang chọn, để bấm thêm khối là nối tiếp vào đó
    const pickNode = (nid) => {
      const box = el.querySelector(`#node-${nid}`);
      ed.node_selected?.classList.remove("selected"); box.classList.add("selected"); ed.node_selected = box;
      showProps(nid);
    };
    const freeOut = (nid) => Object.entries(ed.export().drawflow.Home.data[nid]?.outputs || {}).filter(([, o]) => !o.connections.length).map(([k]) => k);
    // Thêm khối ngay sau khối nid, nối dây sẵn, rồi kéo khung nhìn tới đó
    const addAfter = (type, nid, out) => {
      const data = ed.export().drawflow.Home.data, n = data[nid], two = Object.keys(n.outputs).length > 1;
      const x = n.pos_x + 240; let y = n.pos_y + (two && out === "output_2" ? 150 : 0);
      while (Object.values(data).some((k) => Math.abs(k.pos_x - x) < 200 && Math.abs(k.pos_y - y) < 110)) y += 130;
      const id2 = add(type, x, y);
      ed.addConnection(nid, id2, out, "input_1"); showProps(id2);
      const z = ed.zoom, W2 = el.clientWidth, H2 = el.clientHeight, sx = x * z + ed.canvas_x, sy = y * z + ed.canvas_y;
      if (sx + 230 * z > W2) ed.canvas_x -= sx + 230 * z - W2;
      if (sy + 130 * z > H2) ed.canvas_y -= sy + 130 * z - H2;
      ed.precanvas.style.transform = `translate(${ed.canvas_x}px, ${ed.canvas_y}px) scale(${z})`;
    };
    // kéo từ bảng khối (chuột, touchpad) hoặc bấm để thêm giữa màn hình
    $$(".pal-item").forEach((p) => {
      p.addEventListener("dragstart", (e) => e.dataTransfer.setData("node", p.dataset.node));
      p.addEventListener("click", () => {
        const t = p.dataset.node, out = cur0 && NODES[t].in && ed.drawflow.drawflow.Home.data[cur0] ? freeOut(cur0)[0] : null;
        if (out) return addAfter(t, cur0, out);
        if (!Object.keys(ed.drawflow.drawflow.Home.data).length) return add(t, 30, 60);
        const r = el.getBoundingClientRect();
        const k = ed.precanvas.clientWidth / (ed.precanvas.clientWidth * ed.zoom);
        add(p.dataset.node, (r.width / 2 - 90 - ed.canvas_x) * k + Math.random() * 40, (r.height / 2 - 40 - ed.canvas_y) * k + Math.random() * 40);
      });
    });
    el.addEventListener("dragover", (e) => e.preventDefault());
    el.addEventListener("drop", (e) => {
      e.preventDefault(); const t = e.dataTransfer.getData("node"); if (!NODES[t]) return;
      const k = ed.precanvas.clientWidth / (ed.precanvas.clientWidth * ed.zoom);
      const pr = ed.precanvas.getBoundingClientRect();
      add(t, e.clientX * k - pr.x * k, e.clientY * k - pr.y * k);
    });
    ["connectionCreated", "connectionRemoved", "nodeMoved"].forEach((ev) => ed.on(ev, mark));
    ed.on("nodeUnselected", () => { cur0 = null; $(".builder")?.classList.remove("has-sel"); });
    ed.on("nodeRemoved", () => { cur0 = null; $(".builder")?.classList.remove("has-sel"); mark(); $("#props").innerHTML = `<p class="muted">Đã bỏ khối. Lỡ tay thì bấm "Bản đã lưu" để lấy lại bản trước.</p>`; });
    ed.on("nodeSelected", (nid) => showProps(nid));
    $$("[data-z]").forEach((b) => b.addEventListener("click", () => ({ in: () => ed.zoom_in(), out: () => ed.zoom_out(), reset: () => ed.zoom_reset() })[b.dataset.z]()));
    $("#cname").addEventListener("input", mark);
    el.addEventListener("dblclick", (e) => {
      const nd = e.target.closest(".drawflow-node"); if (!nd) return;
      const nid = nd.id.replace("node-", ""), n = ed.getNodeFromId(nid);
      if (n && n.name === "nguon-pheu") { showProps(nid); $("#pg-edit")?.click(); }
    });

    function showProps(nid) {
      const n = ed.getNodeFromId(nid); if (!n) return;
      $(".builder").classList.add("has-sel"); cur0 = nid;
      const v = NODES[n.name]; const d = n.data || {};
      const field = ([k, label, kind]) => {
        const val = esc(d[k] ?? "");
        const chon = (ds, trong) => `<label class="f">${label}<select data-k="${k}">${trong != null ? `<option value="">${trong}</option>` : ""}${d[k] && !ds.some(([x]) => String(x) === String(d[k])) ? `<option value="${val}" selected>${val}</option>` : ""}${ds.map(([x, t]) => `<option value="${esc(x)}" ${String(d[k] ?? "") === String(x) ? "selected" : ""}>${esc(t)}</option>`).join("")}</select></label>`;
        if (kind === "kieu") return chon([["ngay", "Một ngày cố định"], ["truong", "Một ngày trong hồ sơ khách"]], "Sau một khoảng thời gian");
        if (kind === "kieu-thu") return chon([["rieng", "Thư riêng (chúc mừng, hỏi thăm): không đếm lượt mở"]], "Thư thường: có đếm lượt mở, bấm link");
        if (kind === "nam") return chon([["0", "Chỉ đúng ngày đó, một lần"]], "Năm nào cũng có (sinh nhật)");
        if (kind === "muc") return chon([["nhan", "Khách được gắn nhãn"]], "Khách đặt mua hàng");
        if (kind === "phep") return chon([["chua", "có chứa"], ["tu", "là số, từ"], ["co", "đã điền"]], "là");
        if (kind === "cot") return chon(them.cots.map((c) => [c.name, c.name]), "Mọi cột"); if (kind === "cot-mo") return chon(them.cots.filter((c) => c.kind === "mo").map((c) => [c.name, c.name]), "Cột đầu tiên");
        if (kind === "form") return chon(them.forms.map((f) => [f.name, f.name]), "Mọi form"); if (kind === "sp") return chon(them.sp.map((p) => [p.name, p.name]), "Món nào cũng được");
        if (kind === "tr" || kind === "tr-ngay") { const ds = them.truong.filter((f) => kind === "tr" || f.kieu === "ngay"); return chon(ds.map((f) => [f.key, f.name]), "Chọn…") + (ds.length ? "" : `<p class="muted small">Chưa có trường nào${kind === "tr-ngay" ? " kiểu Ngày" : ""}. <a href="#/tuy-chinh">Tạo ở Tuỳ chỉnh</a>.</p>`); }
        if (kind === "date" || kind === "time") return `<label class="f">${label}<input data-k="${k}" type="${kind}" value="${val}"></label>`;
        if (kind === "diem") return `<label class="f">${label}<input data-k="${k}" type="number" min="-1000" max="1000" value="${val}"></label>`;
        if (kind === "by") return `<label class="f">${label}<select data-k="${k}">${[["nhan", "Có nhãn"], ["mo-thu", "Đã mở thư"], ["bam-link", "Đã bấm link trong thư"], ["diem", "Đủ điểm"], ["mua", "Đã mua hàng"], ["truong", "Trường riêng"], ["co-email", "Nhận được email"], ["chia", "Chia ngẫu nhiên để so hai cách"]].map(([x, t]) => `<option value="${x}" ${(d[k] || "nhan") === x ? "selected" : ""}>${t}</option>`).join("")}</select></label>`;
        if (kind === "area") return `<label class="f">${label}<textarea data-k="${k}" rows="8">${val}</textarea></label>`;
        if (kind === "num") return `<label class="f">${label}<input data-k="${k}" type="number" min="0" max="${["days", "truoc", "han"].includes(k) ? 365 : k === "pct" ? 100 : k === "hours" ? 23 : ["amount", "value"].includes(k) ? 10000000000 : 100000}" value="${val}"></label>`;
        if (kind === "seq") return `<label class="f">${label}<select data-k="${k}"><option value="">Chọn chuỗi…</option>${seqs.map((q) => `<option value="${q.id}" ${String(d[k]) === String(q.id) ? "selected" : ""}>${esc(q.name)}</option>`).join("")}</select></label>`;
        if (kind === "funnel") return `<label class="f">${label}<select data-k="${k}"><option value="">Mọi funnel</option>${funnelsL.map((f) => `<option value="${esc(f.slug)}" ${d[k] === f.slug ? "selected" : ""}>${esc(f.name)}</option>`).join("")}</select></label>`;
        return `<label class="f">${label}<input data-k="${k}" value="${val}"${kind === "nhan" ? " data-nhan1" : ""}></label>`;
      };
      $("#props").innerHTML = `<h3>${v.icon} ${esc(v.label)}</h3>${v.fields.filter((f) => !f[3] || f[3](d)).map(field).join("") || `<p class="muted">Khối này không cần điền gì.</p>`}
        ${n.name === "nguon-pheu" ? `<div class="row" style="margin-top:10px"><button type="button" class="btn sm" id="pg-edit">✏️ Sửa trang này</button><button type="button" class="btn sm primary" id="pg-new">＋ Tạo trang mới</button></div><p class="muted small">Trang landing là nơi khách vào chiến dịch. Chọn trang có sẵn ở ô trên, hoặc tạo trang mới ngay tại đây rồi dựng bằng trình dựng toàn màn hình.</p>` : ""}
        ${n.name === "thanh-toan" ? `<p class="muted small">Tạo đơn cho khách và gửi email link thanh toán có mã QR (chỉ gửi cho khách đã xác nhận nhận thư; khách chưa xác nhận thì vẫn có đơn, anh gửi link qua kênh khác ở mục Đơn hàng). <b>Ra trên</b> = khách đã trả tiền (SePay báo hoặc anh bấm "Đã nhận tiền"). <b>Ra dưới</b> = hết thời gian chờ mà chưa trả. Cần nhập tài khoản nhận tiền ở mục Cài đặt.</p>` : ""}
        ${n.name === "vao-chuoi" ? (() => {
          const q = seqs.find((x) => String(x.id) === String(d.sequence_id));
          return `<div class="row" style="margin-top:10px">${q ? `<button type="button" class="btn sm" id="sq-edit">✏️ Sửa các thư</button>` : ""}<button type="button" class="btn sm primary" id="sq-new">＋ Soạn chuỗi mới</button></div>
            ${q && !q.active ? `<p class="small" style="color:var(--bad)">Chuỗi này đang tắt nên khách sẽ không nhận thư. <a href="#/email/${q.id}">Mở chuỗi để bật</a>.</p>` : ""}
            <p class="muted small">Cả loạt thư nằm trong một khối. Khách vào chuỗi rồi đi tiếp ngay sang khối kế, thư vẫn gửi dần theo lịch. Muốn khối kế đợi gửi xong thì đặt thêm Đồng hồ chờ. Mỗi khách chỉ nhận một chuỗi một lần.</p>`;
        })() : ""}
        ${n.name === "re-nhanh" ? `<p class="muted small"><b>Ra trên</b> = đúng, <b>ra dưới</b> = không.${d.by === "mo-thu" || d.by === "bam-link" ? " Tính mọi thư khách nhận từ lúc vào chiến dịch này. Đặt Đồng hồ chờ trước khối này để khách kịp đọc thư." : ""}${d.by === "mo-thu" ? " Số mở thư chỉ gần đúng vì có ứng dụng tự tải ảnh hoặc chặn ảnh; bấm link chắc hơn." : ""}</p>` : ""}
        ${n.name === "dung-khi" ? `<p class="muted small">Không cần nối dây. Khách nào đạt mục tiêu này thì rời chiến dịch trước bước kế tiếp, không bị nhắc nữa. Với đơn hàng, chỉ tính đơn đặt sau lúc khách vào chiến dịch.</p>` : ""}
        ${n.name === "ghi-chu" ? `<p class="muted small">Chỉ mình thấy, không ảnh hưởng tới chiến dịch.</p>` : ""}
        ${n.name === "nguon-xem" ? '<p class="muted small">Chỉ tính khách đã có trong danh bạ và đã bấm Đồng ý trên trang. Mỗi khách vào chiến dịch này 30 ngày một lần. Nên đặt khối chờ vài giờ trước khi nhắn.</p>' : ""}
        ${n.name === "nguon-lau" || n.name === "nguon-ngay" ? `<p class="muted small">Máy xem một lần mỗi ngày, lúc 8 giờ sáng.${n.name === "nguon-lau" ? " Mỗi lần mua chỉ nhắc một lần. Khách mua cuối từ trước đó lâu hơn nữa thì không tự vào: dùng Danh sách lưu để đưa vào một lượt." : " Khách chưa điền ngày này thì bỏ qua."}</p>` : ""}
        ${n.name === "cho" && d.kieu === "truong" ? `<p class="muted small">Khách chưa điền ngày này thì đi tiếp luôn, không chờ.</p>` : ""}
        ${n.name === "giao-viec" ? `<p class="muted small">Tới lúc, mục Nhiệm vụ có một dòng kèm lời nhắn này và nút mở Zalo của khách. Dùng được cho khách chỉ có số điện thoại, không có email.</p>` : ""}
        ${n.name === "nguon-da-giao" ? `<p class="muted small">Chạy khi anh bấm "Đã giao" ở mục Đơn hàng. Mỗi đơn chỉ chạy một lần.</p>` : ""}
        ${n.name === "gui-email" ? `${linkPick(links)}<p class="muted small">Chỉ gửi cho khách đã xác nhận nhận email. Thư tự có link huỷ nhận.</p>` : ""}
        ${n.name.startsWith("nhan-") ? `<p class="muted small">Chỉ nhắn được khi khách đã nhắn cho Trang/OA trước (Messenger trong 24 giờ, Zalo trong 48 giờ) và shop đã nối kênh ở mục Kết nối. Không nhắn được thì khách đi tiếp sang khối kế, không bị kẹt.</p>${lateChat(ed.export().drawflow.Home.data, n) ? `<p class="small" style="color:var(--bad)">Khối này chạy sau ít nhất ${waitHours(ed.export().drawflow.Home.data, nid)} giờ, quá khung cho phép, nên chỉ tới được khách vừa nhắn lại. Nên đổi sang khối Gửi email.</p>` : ""}` : ""}`;
      ai.ve(nid, $("#props"));
      const fo = freeOut(nid), haiRa = (v.out ?? 1) > 1;
      if (fo.length) $("#props").insertAdjacentHTML("beforeend", `<div class="next">${fo.map((o) => `<h4>${haiRa ? (n.name === "thanh-toan" ? (o === "output_1" ? "Khách đã trả thì…" : "Chưa trả thì…") : o === "output_1" ? "Nếu đúng thì…" : "Nếu không thì…") : "Rồi làm gì tiếp?"}</h4><div class="chips">${[["gui-email", "Gửi email"], ["cho", "Chờ"], ["giao-viec", "Nhắc tôi nhắn khách"], ["gan-nhan", "Gắn nhãn"], ["thanh-toan", "Gửi link trả tiền"], ["re-nhanh", "Rẽ nhánh"], ["ket-thuc", "Kết thúc"]].map(([k, t]) => `<button type="button" class="chip" data-nx="${k}" data-o="${o}">${t}</button>`).join("")}</div>`).join("")}</div>`);
      $$("#props [data-nx]").forEach((b) => b.addEventListener("click", () => addAfter(b.dataset.nx, nid, b.dataset.o)));
      $("#pg-new")?.addEventListener("click", () => newFunnel(async (nf) => {
        const cur = ed.getNodeFromId(nid); if (!cur) return;
        funnelsL.push({ slug: nf.slug, name: nf.name });
        ed.updateNodeDataFromId(nid, { ...(cur.data || {}), match: nf.slug });
        refresh(nid); mark(); showProps(nid); toast("Đã tạo trang và gắn vào khối. Bấm \"Sửa trang này\" để dựng.");
      }));
      $("#pg-edit")?.addEventListener("click", async () => {
        const slug = ed.getNodeFromId(nid)?.data?.match;
        if (!slug) return toast("Chọn một trang ở ô trên trước", true);
        const row = await must(sb.from("td_funnels").select("id").eq("workspace_id", W()).eq("slug", slug).is("deleted_at", null).single());
        if (dirty) await save();
        location.hash = `#/pheu/${row.id}`;
      });
      const useSeq = (q) => {
        const i = seqs.findIndex((x) => x.id === q.id); if (i < 0) seqs.push(q); else seqs[i] = q;
        const cur = ed.getNodeFromId(nid); if (!cur) return;
        if (String(cur.data?.sequence_id) !== String(q.id)) { ed.updateNodeDataFromId(nid, { ...(cur.data || {}), sequence_id: String(q.id) }); mark(); }
        Object.keys(ed.export().drawflow.Home.data).forEach(refresh); showProps(nid);
      };
      $("#sq-new")?.addEventListener("click", () => mailsEditor(null, cp, links, useSeq));
      $("#sq-edit")?.addEventListener("click", () => mailsEditor(seqs.find((x) => String(x.id) === String(ed.getNodeFromId(nid).data.sequence_id)), cp, links, useSeq));
      $("#props").oninput = (e) => {
        if (e.target.matches("[data-ins]")) return;
        const k = e.target.dataset.k; if (!k) return;
        const cur = ed.getNodeFromId(nid); if (!cur) return;
        ed.updateNodeDataFromId(nid, { ...(cur.data || {}), [k]: e.target.value });
        refresh(nid); mark();
      };
      $("#props").onchange = (e) => {
        if (e.target.matches("[data-ins]")) return insertLink(e.target, $("#props textarea"));
        $("#props").oninput(e);
        if (["sequence_id", "by", "kieu", "phep"].includes(e.target.dataset.k)) showProps(nid);
      };
    }

    const save = async () => {
      const graph = ed.export();
      await must(sb.from("td_campaigns").update({ name: $("#cname").value.trim() || "Chiến dịch", graph, updated_at: new Date().toISOString() }).eq("id", cp.id));
      await must(sb.from("td_campaign_versions").insert({ workspace_id: cp.workspace_id, campaign_id: cp.id, graph }));
      cp.graph = graph; dirty = false; $("#dirty").textContent = "Đã lưu"; toast("Đã lưu");
    };
    $("#save").addEventListener("click", save);
    $("#tog").addEventListener("click", async () => {
      if (!cp.active) {
        const data = ed.export().drawflow.Home.data;
        const ok = Object.values(data).some((n) => NODES[n.name]?.g === "src" && (n.outputs?.output_1?.connections || []).length);
        if (!ok) return toast("Cần ít nhất một khối nguồn nối dây sang khối việc", true);
        for (const n of Object.values(data).filter((x) => x.name === "vao-chuoi")) {
          const q = seqs.find((x) => String(x.id) === String(n.data?.sequence_id));
          if (!q || !(q.td_steps || []).some((x) => !x.deleted_at)) return toast("Có khối Gửi loạt thư chưa soạn thư", true);
          if (!q.active) return toast(`Chuỗi "${q.name}" đang tắt. Bấm vào khối Gửi loạt thư rồi mở chuỗi để bật trước`, true);
        }
        if (Object.values(data).some((x) => x.name === "giao-viec" && (!x.data?.title || /\[[^\]]+\]/.test(x.data?.text || "")))) return toast("Có khối Nhắc tôi nhắn khách chưa viết xong, còn chỗ trong ngoặc [ ]", true);
        const thieu = Object.values(data).find((x) => { const q = x.data || {}; return (x.name === "dung-khi" && q.by === "nhan" && !q.tag) || (x.name === "nguon-lau" && !(Number(q.days) > 0)) || (["nguon-ngay", "dat-truong"].includes(x.name) && !q.truong) || (x.name === "cho" && ((q.kieu === "ngay" && !q.ngay) || (q.kieu === "truong" && !q.truong))) || (x.name === "re-nhanh" && q.by === "truong" && !q.truong); });
        if (thieu) return toast(`Khối "${NODES[thieu.name].label}" chưa điền xong`, true);
        const late = Object.values(data).filter((x) => lateChat(data, x));
        if (late.length && !confirm(`Có ${late.length} khối nhắn Zalo / Messenger đặt sau thời gian chờ quá dài. Zalo chỉ cho nhắn trong 48 giờ, Messenger trong 24 giờ kể từ lúc khách nhắn, nên phần lớn khách sẽ không nhận được. Vẫn bật?`)) return;
        if (!confirm("Bật chiến dịch? Từ giờ khách mới vào khối nguồn sẽ chạy theo sơ đồ. Email chỉ gửi cho người đã xác nhận nhận thư.")) return;
      }
      if (dirty) await save();
      await must(sb.from("td_campaigns").update({ active: !cp.active }).eq("id", cp.id));
      toast(cp.active ? "Đã tắt" : "Đã bật"); window.onbeforeunload = null; route();
    });
    $("#delc").addEventListener("click", async () => {
      if (!confirm(`Bỏ chiến dịch "${cp.name}" vào thùng rác? Chiến dịch tắt, lấy lại được ở mục Thùng rác.`)) return;
      await must(sb.from("td_campaigns").update({ active: false, deleted_at: new Date().toISOString() }).eq("id", cp.id));
      window.onbeforeunload = null; location.hash = "#/tu-dong";
    });
    $("#vers").addEventListener("click", async () => {
      const vs = await must(sb.from("td_campaign_versions").select("id, saved_at, graph").eq("campaign_id", cp.id).order("saved_at", { ascending: false }).limit(30));
      const m = modal("Bản đã lưu", vs.length ? vs.map((v) => `<div class="row"><span class="grow">${fmtDate(v.saved_at)} · ${Object.keys(v.graph?.drawflow?.Home?.data || {}).length} khối</span><button type="button" class="btn sm" data-v="${v.id}">Mở bản này</button></div>`).join("") : `<p class="muted">Chưa lưu bản nào.</p>`, async () => {}, "Đóng");
      m.addEventListener("click", (e) => {
        const b = e.target.closest("[data-v]"); if (!b) return;
        const v = vs.find((x) => String(x.id) === b.dataset.v);
        ed.clear(); ed.import(v.graph); Object.keys(v.graph.drawflow.Home.data).forEach(refresh);
        mark(); m.remove(); toast("Đã mở bản cũ. Bấm Lưu để giữ.");
      });
    });
    window.onbeforeunload = () => (dirty ? "Chưa lưu" : undefined);
  }

  // ===== Đơn hàng =====
  const OSTATUS = { "cho-thanh-toan": ["Chờ thanh toán", "warn"], "da-thanh-toan": ["Đã thanh toán", "ok"], huy: ["Đã huỷ", "bad"] };
  const SHIP = { cho: ["Chờ đóng gói", "warn"], "chuan-bi": ["Đang đóng gói", "warn"], "dang-giao": ["Đang giao", ""], "da-giao": ["Đã giao", "ok"], hoan: ["Hoàn về", "bad"] };
  // ===== Lên đơn bằng tay: khách chốt qua Zalo, Messenger, điện thoại. Dán tin nhắn là máy điền giúp, người bán xem lại rồi mới tạo =====
  const loiDon = (e) => {
    const t = String(e?.message || e || "");
    if (t.includes("HET_HANG:")) return `Kho không đủ hàng: ${t.split("HET_HANG:")[1]}. Sửa số lượng, hoặc cộng thêm tồn kho ở mục Sản phẩm.`;
    if (t.includes("THIEU:")) return t.split("THIEU:")[1];
    if (t.includes("KHONG_QUYEN")) return "Tài khoản này không có quyền lên đơn. Đăng xuất rồi đăng nhập lại.";
    return "Chưa tạo được đơn: " + t;
  };
  async function orderForm({ contact = null, text = "", deu = null } = {}) {
    const sp = await loadProducts();
    let cid = contact?.id || null;
    const m = modal(deu ? (deu.id ? "Sửa đơn định kỳ" : "Đơn định kỳ mới") : "Lên đơn", `<label class="f">Dán tin nhắn chốt đơn của khách (nếu có)<textarea name="tin" rows="3" placeholder="vd. Lan 0912345678, số 5 Lê Lợi, Vinh. Lấy 2 hũ mật ong, nhận hàng trả tiền"></textarea></label><p class="muted small" id="od-doc">Máy tự điền tên, số điện thoại, địa chỉ, món vào các ô dưới. Anh xem lại rồi mới tạo đơn.</p>
      <div class="od2"><label class="f">Tên khách<input name="name" maxlength="80" autocomplete="off"></label><label class="f">Số điện thoại<input name="phone" maxlength="16" inputmode="tel" autocomplete="off"></label></div>
      <label class="f">Email (khách nhận xác nhận đơn và mã vận đơn)<input name="email" type="email" maxlength="200" autocomplete="off"></label>
      <div id="od-sdt" aria-live="polite"></div>
      <label class="f">Địa chỉ nhận hàng (để trống nếu không cần giao)<textarea name="address" rows="2" maxlength="300"></textarea></label>
      <div class="od-h"><b>Món hàng</b></div><div id="od-mon"></div><button type="button" class="btn sm" id="od-them">+ Thêm món</button>
      <datalist id="od-sp">${sp.map((p) => `<option value="${esc(p.name)}">${money(p.price)}${p.stock === null ? "" : ` · còn ${p.stock}`}</option>`).join("")}</datalist>
      <div class="od2"><label class="f">Phí giao, đồng<input name="ship_fee" type="number" min="0" step="1000" inputmode="numeric"></label><label class="f">Giảm giá, đồng<input name="discount" type="number" min="0" step="1000" inputmode="numeric"></label></div>
      <div class="row od-tra"><label class="chk"><input type="radio" name="tra" value="ck" checked> Chuyển khoản</label><label class="chk"><input type="radio" name="tra" value="cod"> Trả khi nhận hàng</label></div>
      ${deu ? keap.oKy(deu) : ""}<label class="f">Ghi chú<input name="note" maxlength="500"></label>
      <p class="od-tong">Khách trả: <b id="od-tong">0đ</b></p><p class="od-loi" id="od-loi" role="alert" hidden></p>`,
      async () => {
        const items = dsMon(), loi = (t) => { $("#od-loi", m).textContent = t; $("#od-loi", m).hidden = false; return false; };
        if (!items.length) return loi("Đơn chưa có món nào.");
        if (items.some((i) => i.price === null)) return loi("Có món chưa điền giá. Hàng tặng thì điền 0.");
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(v("email"))) return loi(v("email") ? "Email chưa đúng, anh xem lại." : "Đơn chưa có email. Anh hỏi khách rồi điền vào.");
        if (deu) { try { const x = await keap.luuKy(deu, { m, cid, v, items }); return x ? loi(x) : undefined; } catch (err) { return loi(loiDon(err)); } }
        const { data, error } = await sb.rpc("td_tao_don", { p_ws: W(), p: { contact_id: cid, name: v("name"), phone: v("phone"), email: v("email"), address: v("address"), note: v("note"), cod: $("[name=tra]:checked", m).value === "cod", ship_fee: Number(v("ship_fee")) || 0, discount: Number(v("discount")) || 0, items } });
        if (error) return loi(loiDon(error));
        toast(`Đã tạo đơn ${data.code}`);
        if (location.hash.startsWith("#/don") || location.hash.startsWith("#/khach/")) route();
        nhanForm(data);
      }, deu ? "Lưu" : "Tạo đơn");
    $(".modal-box", m).classList.add("wide");
    const v = (n) => $(`[name=${n}]`, m).value.trim(), dat = (n, x) => { if (x) $(`[name=${n}]`, m).value = x; };
    const them = (i = {}) => {
      $("#od-mon", m).insertAdjacentHTML("beforeend", `<div class="od-m"><input data-o="n" list="od-sp" maxlength="120" placeholder="Tên món" aria-label="Tên món" value="${esc(i.n || "")}"><input data-o="q" type="number" min="1" max="999" inputmode="numeric" aria-label="Số lượng" value="${i.q || 1}"><input data-o="p" type="number" min="0" step="1000" inputmode="numeric" placeholder="Giá" aria-label="Giá một món, đồng" value="${i.p ?? ""}"><button type="button" class="btn sm" data-bo aria-label="Bỏ món này">×</button></div>`);
    };
    const theoTen = (t) => sp.find((p) => p.name.trim().toLowerCase() === t.trim().toLowerCase());
    const dsMon = () => $$(".od-m", m).map((r) => { const g = (k) => $(`[data-o=${k}]`, r).value.trim(); return { n: g("n"), qty: Math.max(1, Number(g("q")) || 1), price: g("p") === "" ? null : Number(g("p")), pid: theoTen(g("n"))?.id ?? null }; }).filter((i) => i.n);
    const tong = () => { $("#od-tong", m).textContent = money(dsMon().reduce((a, i) => a + (i.price || 0) * i.qty, 0) - (Number(v("discount")) || 0) + (Number(v("ship_fee")) || 0)); $("#od-loi", m).hidden = true; };
    let lan = 0;
    const tra = async () => {
      const el = $("#od-sdt", m), n = ++lan, sdt = v("phone");
      if (!ChotDon.duoi(sdt)) { el.innerHTML = ""; return; }
      const { data: r } = await sb.rpc("td_tra_sdt", { p_ws: W(), p_phone: sdt });
      if (n !== lan || !el.isConnected) return;
      if (!r || !r.don) { el.innerHTML = '<p class="muted small">Số này chưa mua lần nào.</p>'; return; }
      el.innerHTML = `<p class="od-kq ${r.hoan ? "xau" : ""}">${r.hoan ? `<b>Cẩn thận: số này từng hoàn ${r.hoan} đơn</b>, nhận ${r.giao} đơn. Nên gọi xác nhận hoặc nhờ khách chuyển khoản trước.` : `Khách quen: đã đặt ${r.don} đơn, nhận ${r.giao} đơn.`}</p>`;
      if (!v("name")) dat("name", r.ten);
      if (!v("email")) dat("email", r.email);
      if (!v("address") && r.dia_chi) { el.insertAdjacentHTML("beforeend", `<button type="button" class="btn sm" id="od-dc">Dùng địa chỉ lần trước: ${esc(r.dia_chi)}</button>`); $("#od-dc", m).addEventListener("click", (e) => { dat("address", r.dia_chi); e.target.remove(); }); }
    };
    const doc = (t) => {
      if (!t.trim()) return;
      const k = ChotDon.docTin(t, sp), thieu = [];
      dat("name", k.name); dat("phone", k.phone); dat("email", k.email); dat("address", k.address); dat("note", k.note);
      if (k.cod !== null) $(`[name=tra][value=${k.cod ? "cod" : "ck"}]`, m).checked = true;
      if (k.items.length) { $("#od-mon", m).innerHTML = ""; k.items.forEach((i) => them({ n: i.p.name, q: i.qty, p: i.p.price })); }
      if (!v("name")) thieu.push("tên"); if (!v("phone")) thieu.push("số điện thoại"); if (!v("email")) thieu.push("email"); if (!v("address")) thieu.push("địa chỉ"); if (!dsMon().length) thieu.push("món");
      $("#od-doc", m).innerHTML = `${thieu.length ? `Chưa thấy ${thieu.join(", ")} trong tin, anh điền thêm.` : k.mo.length ? "Đã điền, còn món dưới đây anh hỏi lại khách rồi thêm vào." : "Đã điền đủ, anh xem lại giúp."}${k.mo.map((x) => `<br><b>Khách chưa nói rõ loại nào:</b> ${x.map(esc).join(" hay ")}?`).join("")}`;
      tong(); tra();
    };
    them(); if (contact) { dat("name", contact.name); dat("phone", contact.phone); dat("email", contact.email); }
    m.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.tagName === "INPUT") e.preventDefault(); }); // Enter trong ô không được tạo đơn khi chưa xem xong
    let hen; $("[name=tin]", m).addEventListener("input", (e) => { clearTimeout(hen); hen = setTimeout(() => doc(e.target.value), 350); });
    let henS; $("[name=phone]", m).addEventListener("input", () => { clearTimeout(henS); henS = setTimeout(tra, 400); });
    $("#od-them", m).addEventListener("click", () => { them(); $(".od-m:last-child [data-o=n]", m).focus(); });
    m.addEventListener("click", (e) => { const b = e.target.closest("[data-bo]"); if (b) { b.closest(".od-m").remove(); if (!$(".od-m", m)) them(); tong(); } });
    m.addEventListener("input", (e) => { if (e.target.dataset.o === "n") { const p = theoTen(e.target.value), g = $("[data-o=p]", e.target.closest(".od-m")); if (p) g.value = p.price; } tong(); });
    if (deu?.items?.length) {
      dat("address", deu.address); dat("note", deu.note); dat("ship_fee", deu.ship_fee); dat("discount", deu.discount); if (deu.cod) $("[name=tra][value=cod]", m).checked = true;
      $("#od-mon", m).innerHTML = ""; deu.items.forEach((i) => them({ n: i.n, q: i.qty, p: i.price })); tong();
    }
    if (text) { $("[name=tin]", m).value = text; doc(text); } else if (contact) tra();
  }

  // ===== Tin nhắn soạn sẵn cho từng đơn: chép rồi mở Zalo, không cần nối gì. Người bán đọc lại rồi tự bấm gửi =====
  const linkZalo = (sdt) => { const d = ChotDon.duoi(sdt); return d ? `https://zalo.me/0${d}` : ""; };
  // Hai hãng anh dùng (24/12/2026). Link tra đơn: J&T hỏi thêm 4 số cuối điện thoại của khách
  const HANG = [["J&T Express", "https://jtexpress.vn/", (m) => `https://jtexpress.vn/vi/tracking?type=track&billcode=${m}`], ["SPX Express", "https://spx.vn/", (m) => `https://spx.vn/track?${m}`]];
  const linkTra = (o) => { const h = HANG.find((x) => x[0] === o.carrier); return h && /^[A-Za-z0-9-]{6,40}$/.test(o.tracking || "") ? h[2](o.tracking) : ""; };
  const nhanMau = (o) => {
    const link = `${SITE}/go/hoa-don/?t=${o.token}`, cod = o.pay_method === "cod", cho = o.status === "cho-thanh-toan", chao = `Chào ${o.name || "bạn"}, `, shop = state.ws?.name || "shop";
    const mon = ((o.items || []).length ? o.items : [{ n: o.product, qty: o.qty || 1 }]).map((i) => `- ${i.n} x ${i.qty}${i.price !== undefined && i.price !== null ? `: ${money(i.price * i.qty)}` : ""}`).join("\n");
    const L = [["xac-nhan", "Xác nhận đơn", `${chao}${shop} đã nhận đơn ${o.code}:\n${mon}\n${Number(o.discount) ? `Giảm: ${money(o.discount)}\n` : ""}${Number(o.ship_fee) ? `Phí giao: ${money(o.ship_fee)}\n` : ""}Tổng: ${money(o.amount)}\n${o.address ? `\nNgười nhận: ${o.name || ""}, ${o.phone || ""}\nĐịa chỉ: ${o.address}\n` : ""}\n${!cho ? "Đơn đã thanh toán." : cod ? "Bạn trả tiền khi nhận hàng." : `Mã QR chuyển khoản ở đây: ${link}`}\nBạn xem giúp thông tin trên đã đúng chưa nhé.`]];
    if (cho && !cod) L.push(["nhac-tien", "Nhắc chuyển khoản", `${chao}đơn ${o.code} của bạn còn chờ chuyển khoản ${money(o.amount)}. Mã QR và số tài khoản ở đây: ${link}\nBạn đã chuyển rồi thì nhắn lại giúp ${shop} nhé.`]);
    if (o.ship_status === "dang-giao") L.push(["da-gui", "Đã gửi hàng", `${chao}đơn ${o.code} đã được gửi đi${o.carrier ? ` qua ${o.carrier}` : ""}${o.tracking ? `, mã vận đơn ${o.tracking}` : ""}.\n${linkTra(o) ? `Xem hàng đi tới đâu: ${linkTra(o)}\n` : ""}${cho && cod ? `Khi nhận hàng bạn chuẩn bị giúp ${money(o.amount)}.\n` : ""}Bạn để ý điện thoại để nhận hàng nhé.`]);
    if (o.ship_status === "da-giao") L.push(["hoi-tham", "Hỏi thăm sau khi giao", `${chao}bạn đã nhận được đơn ${o.code} chưa? Hàng dùng có ổn không, bạn nhắn ${shop} biết nhé. Có gì chưa vừa ý thì cứ nói.`]);
    return L;
  };
  // Khách bỏ dở giỏ ở cửa hàng: nhắn một lần rồi thôi
  function nhanGio(g) {
    const mon = g.items.map((i) => `- ${i.n} x ${i.qty}`).join("\n"), shop = state.ws?.name || "shop";
    const xong = async () => { await must(sb.rpc("td_gio_xong", { p_ws: W(), p_id: g.id })); route(); };
    const m = nhanForm(g, [["gio", "Hỏi khách", `Chào ${g.name || "bạn"}, mình là ${shop}. Bạn vừa chọn:\n${mon}\nmà chưa đặt xong. Bạn còn cần hỏi gì không?\nMuốn đặt tiếp thì bạn mở https://shop.luuvantuan.com/#/gio nhé.`]], "chưa đặt xong", xong);
    $("#nh-chep", m).insertAdjacentHTML("afterend", ' <button type="button" class="btn sm" id="nh-thoi">Không nhắn khách này</button>');
    $("#nh-thoi", m).addEventListener("click", async () => { try { await xong(); m.remove(); } catch (_) { /* must đã báo lỗi */ } });
  }
  function nhanForm(o, L = nhanMau(o), ten = `đơn ${o.code}`, sau = null) {
    const z = linkZalo(o.phone), dau = L.length > 1 ? L.length - 1 : 0;
    const chep = async (t) => { try { await navigator.clipboard.writeText(t); return true; } catch (_) { const a = $("textarea", m); a.focus(); a.select(); return document.execCommand("copy"); } };
    const m = modal(`Nhắn khách · ${ten}`, `<div class="chips">${L.map(([k, t], i) => `<button type="button" class="chip ${i === dau ? "on" : ""}" data-k="${k}">${t}</button>`).join("")}</div>
      <label class="f">Lời nhắn (sửa được)<textarea name="t" rows="11">${esc(L[dau][2])}</textarea></label>
      <p class="muted small">${z ? `Bấm nút dưới: lời nhắn được chép sẵn và Zalo của ${esc(o.phone)} mở ra, anh dán vào rồi gửi.` : "Đơn này chưa có số điện thoại nên chỉ chép được lời nhắn."}</p>${z ? '<button type="button" class="btn sm" id="nh-chep">Chỉ chép lời nhắn</button>' : ""}`,
      async () => {
        const w = z ? window.open("about:blank", "_blank") : null; if (w) w.opener = null;
        const ok = await chep($("textarea", m).value);
        if (w) w.location.href = z;
        toast(ok ? "Đã chép lời nhắn" : "Máy không cho chép, anh bôi đen rồi chép tay", !ok); if (ok && sau) await sau(); return ok;
      }, z ? "Chép và mở Zalo" : "Chép lời nhắn");
    $("[data-x]", m).textContent = "Đóng";
    $(".chips", m).addEventListener("click", (e) => { const b = e.target.closest("[data-k]"); if (!b) return; $$(".chip", m).forEach((x) => x.classList.toggle("on", x === b)); $("textarea", m).value = L.find((x) => x[0] === b.dataset.k)[2]; });
    $("#nh-chep", m)?.addEventListener("click", async () => { const ok = await chep($("textarea", m).value); toast(ok ? "Đã chép lời nhắn" : "Máy không cho chép, anh bôi đen rồi chép tay", !ok); });
    return m;
  }
  // Bảng tính các đơn cần gửi, để tải lên trang của bên giao hàng
  async function xuatGiao() {
    const ds = await must(sb.from("td_orders").select("code, name, phone, address, product, qty, items, amount, status, pay_method, note, ship_status").eq("workspace_id", W()).is("deleted_at", null).neq("status", "huy").in("ship_status", ["cho", "chuan-bi"]).order("created_at").limit(1000));
    // Đơn chuyển khoản chưa trả tiền thì chưa gửi
    const gui = ds.filter((o) => o.pay_method === "cod" || o.status === "da-thanh-toan"), bo = ds.length - gui.length;
    if (!gui.length) return toast(bo ? `Chưa có đơn nào gửi được, ${bo} đơn còn chờ khách chuyển khoản` : "Không có đơn nào chờ gửi", true);
    const cell = (v) => { let s = String(v ?? ""); if (/^[=+\-@\t]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
    const csv = "\ufeffMã đơn,Người nhận,Số điện thoại,Địa chỉ,Hàng gửi,Thu hộ (đồng),Ghi chú\n" + gui.map((o) => [cell(o.code), cell(o.name), `"=""${String(o.phone || "").replace(/[^\d+]/g, "")}"""`, cell(o.address), cell((o.items || []).length ? o.items.map((i) => `${i.n} x ${i.qty}`).join("; ") : `${o.product} x ${o.qty || 1}`), o.status === "cho-thanh-toan" ? Number(o.amount) : 0, cell(o.note)].join(",")).join("\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = `don-can-gui-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
    toast(`Đã tải ${gui.length} đơn${bo ? `. Bỏ qua ${bo} đơn chưa chuyển khoản` : ""}`);
  }

  async function orders() {
    const q = new URLSearchParams(location.hash.split("?")[1] || "");
    const st = q.get("st") || "", gh = q.get("gh") || "";
    const opt = (o, cur) => Object.entries(o).map(([k, v]) => `<option value="${k}" ${cur === k ? "selected" : ""}>${v[0]}</option>`).join("");
    const main = shell("don", `<div class="head"><h1>Đơn hàng</h1><div class="row"><button class="btn" id="xuat" title="Tải bảng tính để đưa lên trang của bên giao hàng">Tải đơn cần gửi</button><button class="btn primary" id="tao">+ Lên đơn</button></div></div><div class="cards" id="tom"></div>
      <div class="row filters"><select id="st" aria-label="Lọc theo tiền"><option value="">Tiền: tất cả</option>${opt(OSTATUS, st)}</select>
        <select id="gh" aria-label="Lọc theo giao hàng"><option value="">Giao hàng: tất cả</option>${opt(SHIP, gh)}</select>
        <input id="s" placeholder="Tìm mã đơn, tên, số điện thoại" value="${esc(q.get("s") || "")}"></div><div id="list">Đang tải…</div>
      <p class="muted">Khách chuyển khoản: tiền về có nội dung là mã đơn thì bấm "Đã nhận tiền". Khách trả khi nhận hàng: bấm khi bên giao đã chuyển tiền cho anh. Lúc đó khách mới được gắn nhãn <span class="tag">da-mua</span> và thư sau mua (nếu có) tự chạy.</p>`);
    let query = sb.from("td_orders").select("*").eq("workspace_id", W()).is("deleted_at", null).order("created_at", { ascending: false }).limit(200);
    if (st) query = query.eq("status", st);
    if (gh) { query = query.eq("ship_status", gh); if (gh !== "hoan") query = query.neq("status", "huy"); }
    const s = (q.get("s") || "").replace(/[%,()]/g, " ").trim();
    if (s) query = query.or(`code.ilike.%${s}%,name.ilike.%${s}%,phone.ilike.%${s}%`);
    const [rows, mo] = await Promise.all([must(query), must(sb.from("td_orders").select("amount, status, pay_method, ship_status").eq("workspace_id", W()).is("deleted_at", null).neq("status", "huy").not("ship_status", "is", null).limit(1000))]);
    const dem = (...k) => mo.filter((o) => k.includes(o.ship_status)).length;
    const cod = mo.filter((o) => o.pay_method === "cod" && o.status === "cho-thanh-toan" && ["dang-giao", "da-giao"].includes(o.ship_status));
    const card = (n, t, h) => `<a class="card" href="#/don${h}"><b>${n}</b><span>${t}</span></a>`;
    $("#tom", main).innerHTML = card(dem("cho"), "đơn chờ đóng gói", "?gh=cho") + card(dem("chuan-bi"), "đang đóng gói", "?gh=chuan-bi") + card(dem("dang-giao"), "đang giao", "?gh=dang-giao") + card(money(cod.reduce((a, o) => a + Number(o.amount), 0)), `COD chưa về, ${cod.length} đơn`, "?st=cho-thanh-toan");
    $("#tao").addEventListener("click", () => orderForm()); $("#xuat").addEventListener("click", xuatGiao);
    const hoan = Object.fromEntries(((await sb.rpc("td_so_hoan", { p_ws: W() })).data || []).map((x) => [x.duoi, x])); // số từng hoàn hàng
    const apply = () => { const p = new URLSearchParams(); for (const [k, v] of [["st", $("#st").value], ["gh", $("#gh").value], ["s", $("#s").value]]) if (v) p.set(k, v); location.hash = "#/don?" + p; };
    $("#st").addEventListener("change", apply); $("#gh").addEventListener("change", apply);
    $("#s").addEventListener("keydown", (e) => { if (e.key === "Enter") apply(); });
    const ky = await keap.b55(); // máy chủ đã có đơn định kỳ chưa
    // Mỗi đơn chỉ một nút chính là việc cần làm tiếp theo
    const nut = (o) => {
      const cho = o.status === "cho-thanh-toan", b = (a, t, c = "") => `<button class="btn sm ${c}" data-a="${a}">${t}</button>`;
      if (o.status === "huy") return b("mo", "Mở lại");
      const r = [], codo = o.pay_method === "cod", g = o.ship_status;
      if (cho && (!codo || g === "da-giao")) r.push(b("tien", "Đã nhận tiền", codo || !g || g === "da-giao" ? "primary" : ""));
      if (g === "cho") r.push(b("goi", "Đóng gói", codo || !cho ? "primary" : ""));
      if (g === "chuan-bi") r.push(b("gui", "Đã gửi đi", "primary"));
      if (g === "dang-giao") r.push(b("giao", "Đã giao", "primary"));
      if (g === "dang-giao" || g === "da-giao") r.push(b("hoan", "Hoàn về"));
      r.push(b("nhan", "Nhắn khách"), b("sua", "Sửa")); if (ky && o.contact_id) r.push(b("lap", "Đặt định kỳ"));
      if (cho && g !== "dang-giao" && g !== "da-giao") r.push(b("huy", "Huỷ đơn"));
      return r.join(" ");
    };
    $("#list", main).innerHTML = rows.length ? `<table class="tbl"><thead><tr><th>Mã đơn</th><th>Khách</th><th>Món</th><th>Số tiền</th><th>Tiền</th><th>Giao hàng</th><th></th></tr></thead><tbody>
      ${rows.map((o) => `<tr data-id="${o.id}"><td><b>${esc(o.code)}</b><div class="muted">${fmtDate(o.created_at)}</div><a class="muted" target="_blank" rel="noopener" href="/go/hoa-don/?t=${esc(o.token)}">Hoá đơn</a></td>
        <td>${o.contact_id ? `<a href="#/khach/${o.contact_id}">${esc(o.name || "")}</a>` : esc(o.name || "")}<div class="muted">${esc(o.phone || "")}${o.address ? " · " + esc(o.address) : ""}</div>${o.status !== "huy" && hoan[ChotDon.duoi(o.phone)] ? `<span class="pill bad" title="Nên gọi xác nhận trước khi gửi">Từng hoàn ${hoan[ChotDon.duoi(o.phone)].hoan} đơn</span>` : ""}${o.note ? `<div class="muted">Ghi chú: ${esc(o.note)}</div>` : ""}</td>
        <td>${(o.items || []).length ? o.items.map((i) => `<div>${esc(i.n)}${i.qty > 1 ? ` × ${i.qty}` : ""}</div>`).join("") : `${esc(o.product)}${o.qty > 1 ? ` × ${o.qty}` : ""}`}</td>
        <td><b>${money(o.amount)}</b>${Number(o.ship_fee) ? `<div class="muted">gồm phí giao ${money(o.ship_fee)}</div>` : ""}</td>
        <td><span class="pill ${OSTATUS[o.status]?.[1] || ""}">${o.status === "cho-thanh-toan" && o.pay_method === "cod" ? "Thu khi giao (COD)" : OSTATUS[o.status]?.[0] || o.status}</span>${o.paid_at ? `<div class="muted">${fmtDate(o.paid_at)}</div>` : ""}</td>
        <td>${o.ship_status ? `<span class="pill ${SHIP[o.ship_status][1]}">${SHIP[o.ship_status][0]}</span>` : `<span class="muted">Không giao</span>`}${o.carrier || o.tracking ? `<div class="muted">${linkTra(o) ? `<a target="_blank" rel="noopener" href="${esc(linkTra(o))}">${esc(o.carrier)} · ${esc(o.tracking)}</a>` : esc([o.carrier, o.tracking].filter(Boolean).join(" · "))}</div>` : ""}</td>
        <td class="right">${nut(o)}</td></tr>`).join("")}</tbody></table>`
      : `<div class="empty">${st || gh || s ? "Không có đơn nào khớp." : `Chưa có đơn nào. Khách chốt qua Zalo hay điện thoại thì bấm "+ Lên đơn". Muốn khách tự đặt thì tạo <a href="#/pheu">Funnel</a>.`}</div>`;
    $("#list", main).addEventListener("click", async (e) => {
      const a = e.target.dataset?.a, tr = e.target.closest("tr[data-id]"); if (!a || !tr) return;
      const id = Number(tr.dataset.id), o = rows.find((r) => r.id === id);
      // Chỉ ghi khi đơn vẫn ở đúng trạng thái đang thấy, tránh hai người bấm chồng nhau
      const ghi = async (v) => {
        let u = sb.from("td_orders").update(v).eq("id", id).eq("status", o.status);
        u = o.ship_status ? u.eq("ship_status", o.ship_status) : u.is("ship_status", null);
        const r = await must(u.select("id"));
        if (!r.length) toast("Đơn vừa có thay đổi ở nơi khác, đã tải lại", true);
        route();
      };
      const now = new Date().toISOString();
      if (a === "tien") {
        if (!confirm(`Xác nhận đã nhận ${money(o.amount)} cho đơn ${o.code}? Nhớ kiểm tra tài khoản ngân hàng trước.`)) return;
        try { const r = await fn("da-nhan-tien", { order_id: id }); toast(r.account ? `Đã ghi nhận, đã gửi tài khoản tới ${r.account}` : "Đã ghi nhận thanh toán"); }
        catch (err) { toast(err.message, true); }
        return route();
      }
      if (a === "nhan") return nhanForm(o);
      if (a === "lap") return orderForm({ contact: { id: o.contact_id, name: o.name, phone: o.phone, email: o.email }, deu: { items: (o.items || []).length ? o.items : [{ n: o.product, qty: o.qty || 1, price: Math.round((o.amount - o.ship_fee + o.discount) / (o.qty || 1)) }], address: o.address, note: "", ship_fee: o.ship_fee, discount: o.discount, cod: o.pay_method === "cod" } });
      if (a === "goi") return ghi({ ship_status: "chuan-bi" });
      if (a === "giao") return ghi({ ship_status: "da-giao", delivered_at: now });
      if (a === "huy" && confirm(`Huỷ đơn ${o.code}? Hàng được cộng lại vào tồn kho. Mở lại được bất cứ lúc nào.`)) return ghi({ status: "huy" });
      if (a === "mo") return ghi({ status: o.paid_at ? "da-thanh-toan" : "cho-thanh-toan", ...(o.ship_status ? { ship_status: "cho" } : {}) });
      if (a === "hoan") {
        const tra = o.status === "da-thanh-toan";
        if (!confirm(`Đơn ${o.code} hoàn về? Hàng được cộng lại vào tồn kho.${tra ? " Đơn này đã thu tiền: anh tự chuyển trả khách, đơn sẽ không còn tính vào doanh thu." : ""}`)) return;
        return ghi({ ship_status: "hoan", status: "huy" });
      }
      if (a === "gui") {
        const m = modal(`Gửi đơn ${o.code}`, `<p>${esc(o.name || "")} · ${esc(o.phone || "")}<br>${esc(o.address || "")}</p>${o.status === "cho-thanh-toan" ? `<p><b>Nhờ bên giao thu ${money(o.amount)}.</b></p>` : `<p>Khách đã trả tiền, không thu thêm.</p>`}
        <div class="chips">${HANG.map((h) => `<button type="button" class="chip ${o.carrier === h[0] ? "on" : ""}" data-h="${esc(h[0])}">${esc(h[0])}</button>`).join("")}</div><div id="gh-mo"></div>
        <label class="f">Bên giao hàng<input name="c" maxlength="60" list="ds-gh" value="${esc(o.carrier || "")}"></label><datalist id="ds-gh"><option>Giao Hàng Nhanh</option><option>Giao Hàng Tiết Kiệm</option><option>Viettel Post</option><option>Bưu điện (VNPost)</option><option>J&amp;T Express</option><option>SPX Express</option></datalist>
        <label class="f">Mã vận đơn (tuỳ chọn, khách xem được)<input name="t" maxlength="60" value="${esc(o.tracking || "")}"></label>`,
        (m) => ghi({ ship_status: "dang-giao", shipped_at: now, carrier: $("[name=c]", m).value.trim() || null, tracking: $("[name=t]", m).value.trim() || null }), "Đã gửi đi");
        const nhan = `${o.name || ""}\n${o.phone || ""}\n${o.address || ""}\nHàng: ${(o.items || []).length ? o.items.map((x) => `${x.n} x ${x.qty}`).join(", ") : o.product}\nThu hộ: ${o.status === "cho-thanh-toan" ? money(o.amount) : "0đ"}`;
        $(".chips", m).addEventListener("click", (ev) => {
          const h = HANG.find((x) => x[0] === ev.target.dataset.h); if (!h) return;
          $$(".chips .chip", m).forEach((x) => x.classList.toggle("on", x === ev.target)); $("[name=c]", m).value = h[0];
          $("#gh-mo", m).innerHTML = `<p class="muted small">Tạo đơn bên ${esc(h[0])} rồi dán mã vận đơn họ cho vào ô dưới.</p><p><button type="button" class="btn sm" id="gh-chep">Chép người nhận, tiền thu hộ</button> <a class="btn sm" target="_blank" rel="noopener" href="${h[1]}">Mở trang ${esc(h[0])}</a></p>`;
          $("#gh-chep", m).addEventListener("click", async () => { try { await navigator.clipboard.writeText(nhan); toast("Đã chép"); } catch (_) { toast("Máy không cho chép", true); } });
        });
        return;
      }
      if (a === "sua") return modal(`Sửa đơn ${o.code}`, `<label class="f">Tên khách<input name="name" maxlength="80" value="${esc(o.name || "")}"></label><label class="f">Số điện thoại<input name="phone" maxlength="16" value="${esc(o.phone || "")}"></label>
        <label class="f">Địa chỉ nhận hàng<textarea name="address" rows="2" maxlength="300">${esc(o.address || "")}</textarea></label><label class="f">Ghi chú<textarea name="note" rows="2" maxlength="500">${esc(o.note || "")}</textarea></label>
        ${o.ship_status ? `<div class="row"><label class="f">Bên giao hàng<input name="carrier" maxlength="60" value="${esc(o.carrier || "")}"></label><label class="f">Mã vận đơn<input name="tracking" maxlength="60" value="${esc(o.tracking || "")}"></label></div>` : `<label class="chk"><input type="checkbox" name="giao"> Đơn này cần giao hàng</label>`}`,
        (m) => { const v = {}; $$("input:not([type=checkbox]),textarea", m).forEach((x) => { v[x.name] = x.value.trim() || null; }); if ($("[name=giao]", m)?.checked) v.ship_status = "cho"; return ghi(v); });
    });
  }

  // ===== Sản phẩm và tồn kho =====
  // Ảnh sản phẩm: thu nhỏ rồi cất ở GitHub Pages qua hàm blog-admin (như thư viện ảnh của blog), không để trên Supabase
  async function taiAnh(f, ten, loai = "sp") {
    let bmp; try { bmp = await createImageBitmap(f); } catch { throw new Error("Không đọc được ảnh này, anh chọn ảnh JPG hoặc PNG"); }
    const k = Math.min(1, 1200 / Math.max(bmp.width, bmp.height)), c = document.createElement("canvas"); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
    const b64 = c.toDataURL("image/jpeg", 0.82).split(",")[1], file = `${loai}-${slugify(ten).slice(0, 40) || "mon"}-${Date.now().toString(36)}.jpg`;
    const { data: s } = await sb.auth.getSession(); let res;
    try { res = await fetch(`${SB_URL}/functions/v1/blog-admin/repos/luuvantuan/luuvantuan.github.io/contents/public/images/${file}`, { method: "PUT", headers: { Authorization: `Bearer ${s.session?.access_token || ""}`, apikey: SB_KEY, "Content-Type": "application/json" }, body: JSON.stringify({ message: `Ảnh ${loai === "sp" ? "sản phẩm" : "trang bán"}: ${file}`, content: b64, branch: "main" }) }); } catch { throw new Error("Mạng chậm, chưa tải được ảnh"); }
    if (!res.ok) throw new Error((await res.json().catch(() => null))?.message || "Chưa tải được ảnh");
    toast("Đã tải ảnh lên, khoảng 2 phút nữa khách thấy"); return `/images/${file}`;
  }
  async function products() {
    const goc = MODE !== "app" && state.ws?.plan === "chu-nen-tang"; // cửa hàng công khai chỉ lấy hàng của không gian gốc
    const main = shell("san-pham", `<div class="head"><h1>Sản phẩm</h1><span class="row"><button class="btn" id="shop" ${goc ? "" : "hidden"}>Cài đặt cửa hàng</button><a class="btn" href="#/san-pham/trang" ${goc ? "" : "hidden"}>Sửa trang cửa hàng</a><button class="btn primary" id="new">+ Thêm sản phẩm</button></span></div>
      <p class="muted">Nối sản phẩm vào khung đặt hàng thì mỗi đơn tự trừ tồn kho. Đơn huỷ hoặc hoàn về thì tự cộng lại. Hết hàng thì khách không đặt được.</p><p id="shopst" class="muted"></p><div id="list">Đang tải…</div>`);
    const rows = await loadProducts();
    let sh = {};
    if (goc) {
      sh = (await must(sb.from("td_workspaces").select("shop").eq("id", W()).maybeSingle()))?.shop || {};
      $("#shopst", main).innerHTML = sh.bat ? `<span class="pill ok">Cửa hàng đang mở</span> ${rows.filter((x) => x.sell).length} món đang bày. <a href="https://shop.luuvantuan.com/" target="_blank" rel="noopener">Xem cửa hàng</a>` : `<span class="pill">Cửa hàng chưa mở</span> Thêm món, tích "Bày ở cửa hàng", rồi bấm Cài đặt cửa hàng.`;
    }
    const ton = (n) => (n === null ? `<span class="muted">Không theo dõi</span>` : n < 0 ? `<span class="pill bad">Thiếu ${-n}</span>` : n === 0 ? `<span class="pill bad">Hết hàng</span>` : n <= 5 ? `<span class="pill warn">Còn ${n}</span>` : `Còn ${n}`);
    $("#list", main).innerHTML = rows.length ? `<table class="tbl"><thead><tr><th>Tên</th><th>Giá bán</th><th>Giá vốn</th><th>Lãi mỗi món</th><th>Tồn kho</th><th></th></tr></thead><tbody>
      ${rows.map((r) => `<tr><td><b>${esc(r.name)}</b>${r.sell ? ` <span class="pill ok">Đang bày</span>` : ""}</td><td>${money(r.price)}</td><td>${Number(r.cost) ? money(r.cost) : "–"}</td><td>${Number(r.cost) ? `${money(r.price - r.cost)}` : "–"}</td><td>${ton(r.stock)}</td>
        <td class="right"><button class="btn sm" data-nhap="${r.id}">Nhập thêm</button> <button class="btn sm" data-sua="${r.id}">Sửa</button> <button class="btn sm danger" data-xoa="${r.id}">Xoá</button></td></tr>`).join("")}</tbody></table>
      <p class="muted small">Lãi mỗi món là giá bán trừ giá vốn, chưa trừ phí giao, quảng cáo và hàng hoàn.</p>` : `<div class="empty">Chưa có sản phẩm nào. Thêm món anh định bán, rồi chọn món đó khi tạo funnel.</div>`;
    const form = (r) => modal(r ? "Sửa sản phẩm" : "Thêm sản phẩm", `<label class="f">Tên sản phẩm<input name="name" required maxlength="110" value="${esc(r?.name || "")}"></label>
      <div class="row"><label class="f">Giá bán, đồng<input name="price" type="number" min="0" required value="${r ? Number(r.price) : ""}"></label><label class="f">Giá vốn, đồng (chỉ anh thấy)<input name="cost" type="number" min="0" value="${Number(r?.cost) || ""}"></label></div>
      <label class="f">Số hàng đang có (để trống là không theo dõi)<input name="stock" type="number" step="1" value="${r?.stock ?? ""}"></label>
      <label class="f">Mô tả cho khách đọc<textarea name="descr" rows="4" maxlength="3000">${esc(r?.descr || "")}</textarea></label>
      <label class="f">Ảnh (chọn từ máy, hoặc dán link https://)<input name="image" maxlength="400" value="${esc(r?.image || "")}" placeholder="https://…"></label>
      ${MODE === "app" ? "" : `<input type="file" name="tep" accept="image/jpeg,image/png,image/webp" aria-label="Chọn ảnh từ máy">`}<div data-xem></div>
      <label class="chk"><input type="checkbox" name="sell" ${r?.sell ? "checked" : ""}> Bày ở cửa hàng</label>${r ? `<p class="muted">Giá ở cửa hàng đổi theo ngay. Funnel tạo riêng thì không tự đổi giá. Mở trang đó, chọn lại sản phẩm rồi lưu.</p>` : ""}`,
      async (m) => {
        const v = (n) => $(`[name=${n}]`, m).value.trim(), d = { name: v("name"), price: Math.round(Number(v("price"))), cost: Math.round(Number(v("cost")) || 0) };
        const ss = v("stock") === "" ? null : Math.round(Number(v("stock")));
        d.descr = v("descr") || null; d.image = v("image") || null; d.sell = $("[name=sell]", m).checked;
        if (d.image && !/^(https:\/\/|\/images\/)\S+$/.test(d.image)) { toast("Link ảnh phải bắt đầu bằng https://", true); return false; }
        if (d.sell && !(d.price > 0)) { toast("Món bày ở cửa hàng phải có giá", true); return false; }
        if (!r?.slug) { const g = slugify(d.name) || "mon"; let k = g, i = 2; while (rows.some((x) => x.slug === k)) k = `${g}-${i++}`; d.slug = k; } // link giữ nguyên khi đổi tên
        const tep = $("[name=tep]", m)?.files[0]; if (tep) { try { d.image = await taiAnh(tep, d.name); $("[name=image]", m).value = d.image; $("[name=tep]", m).value = ""; } catch (e) { toast(e.message, true); return false; } }
        if (rows.some((x) => x.id !== r?.id && x.name.toLowerCase() === d.name.toLowerCase())) { toast("Đã có sản phẩm tên này", true); return false; }
        if (!r || ss !== r.stock) d.stock = ss; // không đụng tồn kho thì không ghi, khỏi đè lên đơn vừa trừ
        await must(r ? sb.from("td_products").update(d).eq("id", r.id) : sb.from("td_products").insert({ ...d, workspace_id: W() }));
        route();
      });
    const moForm = (r) => {
      const m = form(r), xem = (u) => { $("[data-xem]", m).innerHTML = u ? `<img src="${esc(u)}" alt="Ảnh sản phẩm" style="max-width:120px;max-height:120px;border-radius:6px;margin:4px 0">` : ""; };
      xem(r?.image); $("[name=image]", m).addEventListener("change", (e) => xem(/^(https:\/\/|\/images\/)/.test(e.target.value) ? e.target.value : ""));
      $("[name=tep]", m)?.addEventListener("change", (e) => { const f = e.target.files[0]; if (f) xem(URL.createObjectURL(f)); });
    };
    $("#new", main).addEventListener("click", () => moForm());
    $("#shop", main).addEventListener("click", () => modal("Cài đặt cửa hàng", `<label class="chk"><input type="checkbox" name="bat" ${sh.bat ? "checked" : ""}> Mở cửa hàng, cho khách đặt</label>
      <label class="f">Tên cửa hàng<input name="ten" maxlength="60" value="${esc(sh.ten || "")}"></label><label class="f">Lời giới thiệu ngắn<textarea name="gioi_thieu" rows="2" maxlength="300">${esc(sh.gioi_thieu || "")}</textarea></label>
      <div class="row"><label class="f">Phí giao, đồng (0 là miễn phí)<input name="ship_fee" type="number" min="0" value="${esc(sh.ship_fee ?? "")}"></label><label class="f">Miễn phí giao cho đơn từ, đồng<input name="free_from" type="number" min="0" value="${esc(sh.free_from ?? "")}"></label></div>
      <label class="chk"><input type="checkbox" name="cod" ${sh.cod ? "checked" : ""}> Cho khách trả tiền khi nhận hàng</label><p class="muted">Khách chuyển khoản được khi đã nhập tài khoản ngân hàng ở mục Cài đặt.</p>
      <label class="f">Số Zalo để khách hỏi<input name="zalo" inputmode="tel" value="${esc(sh.zalo || "")}"></label>`, async (m) => {
      const p = Object.fromEntries(["ten", "gioi_thieu", "ship_fee", "free_from", "zalo"].map((k) => [k, $(`[name=${k}]`, m).value.trim()]));
      for (const k of ["bat", "cod"]) p[k] = $(`[name=${k}]`, m).checked;
      const { error } = await sb.rpc("td_shop_luu", { p_ws: W(), p });
      if (error) { toast(error.message.replace(/^.*THIEU:/, ""), true); return false; }
      toast("Đã lưu cửa hàng"); route();
    }));
    $("#list", main).addEventListener("click", async (e) => {
      const d = e.target.dataset, r = rows.find((x) => String(x.id) === (d.nhap || d.sua || d.xoa)); if (!r) return;
      if (d.sua) moForm(r);
      if (d.nhap) modal(`Nhập thêm: ${r.name}`, `<label class="f">Số lượng nhập thêm (số âm là bớt đi)<input name="n" type="number" step="1" required></label>`, async (m) => {
        const n = Math.round(Number($("[name=n]", m).value)), cur = (await must(sb.from("td_products").select("stock").eq("id", r.id).single())).stock;
        let u = sb.from("td_products").update({ stock: (cur || 0) + n }).eq("id", r.id); u = cur === null ? u.is("stock", null) : u.eq("stock", cur);
        if (!(await must(u.select("id"))).length) { toast("Vừa có đơn mới, bấm lại giúp em", true); return false; }
        route();
      }, "Nhập kho");
      if (d.xoa && confirm(`Bỏ "${r.name}" vào thùng rác? Lấy lại được ở Thùng rác. Trang đang bán món này vẫn nhận đơn.`)) { await must(sb.from("td_products").update({ deleted_at: new Date().toISOString() }).eq("id", r.id)); route(); }
    });
  }

  // ===== Báo cáo doanh thu =====
  const bars = (rows, label) => {
    const max = Math.max(1, ...(rows || []).map((r) => Number(r.v) || 0));
    return `<div class="bars">${rows.map((r) => `<div class="bar" title="${esc(label(r))}: ${money(r.v)}"><i style="height:${Math.round(((Number(r.v) || 0) / max) * 100)}%"></i><span>${esc(label(r))}</span></div>`).join("")}</div>`;
  };
  const AD_SRC = { facebook: "Facebook", tiktok: "TikTok", zalo: "Zalo" };
  async function report() {
    const main = shell("bao-cao", `<h1>Báo cáo doanh thu</h1><div id="rp">Đang tải…</div>`);
    const [d, t, qc] = await Promise.all([sb.rpc("td_doanh_thu", { p_ws: W() }), sb.rpc("td_thu_30", { p_ws: W() }), sb.rpc("td_bao_cao_qc", { p_ws: W(), p_days: 30 })]).then((r) => r.map((x) => x.data));
    if (!d) return ($("#rp", main).innerHTML = `<div class="empty">Chưa đọc được số liệu.</div>`);
    const du = Math.round(Number(d.thang_nay) + Number(d.tb_30_ngay) * Number(d.ngay_con_lai));
    $("#rp", main).innerHTML = `<div class="cards">
        <div class="card"><b>${money(d.thang_nay)}</b><span>đã thu tháng này</span></div>
        <div class="card"><b>${money(du)}</b><span>dự báo cả tháng (theo trung bình 30 ngày qua)</span></div>
        <div class="card"><b>${money(Math.round(d.tb_30_ngay))}</b><span>trung bình mỗi ngày</span></div>
        <div class="card"><b>${money(d.don_cho)}</b><span>đơn chờ thanh toán</span></div></div>
      ${t ? `<div class="panel"><h3>Email 30 ngày qua</h3><div class="cards">
        <div class="card"><b>${t.gui}</b><span>thư đã gửi</span></div>
        <div class="card"><b>${t.gui ? Math.round(100 * t.mo / t.gui) : 0}%</b><span>đã mở (${t.mo} thư)</span></div>
        <div class="card"><b>${t.gui ? Math.round(100 * t.bam / t.gui) : 0}%</b><span>đã bấm link (${t.bam} thư)</span></div></div>
        <p class="muted small">Số mở thư chỉ là ước tính: có app thư chặn ảnh nên không đếm được, có app tự tải ảnh nên đếm dư. Bấm link thì chắc hơn.</p></div>` : ""}
      <div class="panel" id="qc"><h3>Theo quảng cáo, 30 ngày qua</h3>${(qc || []).length ? `<table class="tbl"><thead><tr><th>Nguồn</th><th>Chiến dịch</th><th>Mẫu quảng cáo</th><th>Khách</th><th>Đơn đã trả</th><th>Doanh thu</th></tr></thead><tbody>${qc.map((r) => `<tr><td>${esc(AD_SRC[r.src] || r.src)}</td><td>${esc(r.camp || "–")}</td><td>${esc(r.ad || "–")}</td><td>${r.khach}</td><td>${r.don}</td><td><b>${money(r.tien)}</b></td></tr>`).join("")}</tbody></table>` : `<p class="muted">Chưa có khách nào từ quảng cáo. Mở một funnel, bấm <b>Link quảng cáo</b>, rồi dán link đó vào quảng cáo.</p>`}</div>
      <div class="panel"><h3>30 ngày qua</h3>${bars(d.ngay || [], (r) => String(r.d).slice(8, 10) + "/" + String(r.d).slice(5, 7))}</div>
      <div class="panel"><h3>12 tháng</h3>${bars(d.thang || [], (r) => String(r.m).slice(5) + "/" + String(r.m).slice(2, 4))}</div>
      <div class="panel"><h3>Theo funnel</h3>${(d.pheu || []).length ? `<table class="tbl"><thead><tr><th>Funnel</th><th>Số đơn</th><th>Doanh thu</th></tr></thead><tbody>${d.pheu.map((p) => `<tr><td>${esc(p.name)}</td><td>${p.n}</td><td><b>${money(p.v)}</b></td></tr>`).join("")}</tbody></table>` : `<p class="muted">Chưa có đơn đã thanh toán.</p>`}</div>
      <p class="muted small">Chỉ tính đơn đã thanh toán. Dự báo là ước tính, không phải con số chắc chắn.</p>`;
    await keap.baoCao($("#rp", main)).catch(console.error);
  }

  // ===== Mã giảm giá =====
  async function coupons() {
    const main = shell("ma-giam-gia", `<div class="head"><h1>Mã giảm giá</h1><button class="btn primary" id="new">+ Mã mới</button></div>
      <p class="muted">Khách gõ mã ở khung đặt hàng (bật "Cho nhập mã giảm giá" trong khối Đặt hàng). Mỗi đơn dùng một lượt.</p><div id="list">Đang tải…</div>`);
    const rows = await must(sb.from("td_coupons").select("*").eq("workspace_id", W()).is("deleted_at", null).order("created_at", { ascending: false }));
    $("#list", main).innerHTML = rows.length ? `<table class="tbl"><thead><tr><th>Mã</th><th>Giảm</th><th>Đã dùng</th><th>Hết hạn</th><th>Trạng thái</th><th></th></tr></thead><tbody>
      ${rows.map((c) => `<tr><td><b>${esc(c.code)}</b></td><td>${c.kind === "phan-tram" ? c.value + "%" : money(c.value)}</td><td>${c.used}${c.max_uses ? " / " + c.max_uses : ""}</td><td>${c.expires_at ? fmtDate(c.expires_at) : "Không"}</td>
        <td>${c.active ? '<span class="pill ok">Đang dùng</span>' : '<span class="pill">Tắt</span>'}</td><td class="right"><button class="btn sm" data-tog="${c.id}" data-on="${c.active ? 1 : 0}">${c.active ? "Tắt" : "Bật"}</button> <button class="btn sm danger" data-del="${c.id}">Xoá</button></td></tr>`).join("")}</tbody></table>` : `<div class="empty">Chưa có mã nào.</div>`;
    main.addEventListener("click", async (e) => {
      const t = e.target.closest("button"); if (!t) return;
      if (t.dataset.tog) { await must(sb.from("td_coupons").update({ active: t.dataset.on !== "1" }).eq("id", t.dataset.tog)); route(); }
      if (t.dataset.del && confirm("Bỏ mã này vào thùng rác? Khách không dùng được nữa. Lấy lại được ở Thùng rác.")) { await must(sb.from("td_coupons").update({ deleted_at: new Date().toISOString(), active: false }).eq("id", t.dataset.del)); route(); }
    });
    $("#new", main).addEventListener("click", () => modal("Mã giảm giá mới", `
      <label class="f">Mã (chữ không dấu, số)<input name="code" required pattern="[A-Za-z0-9_-]{2,40}" placeholder="vd. TET2027"></label>
      <div class="row"><label class="f">Kiểu<select name="kind"><option value="phan-tram">Giảm theo %</option><option value="tien">Giảm số tiền</option></select></label>
        <label class="f">Mức giảm<input name="value" type="number" min="1" required></label></div>
      <div class="row"><label class="f">Số lượt tối đa (để trống là không giới hạn)<input name="max" type="number" min="1"></label>
        <label class="f">Hết hạn lúc (tuỳ chọn)<input name="exp" type="datetime-local"></label></div>`,
      async (m) => {
        const v = (n) => $(`[name=${n}]`, m).value.trim();
        const kind = v("kind"), value = Number(v("value"));
        if (kind === "phan-tram" && value > 100) { toast("Giảm theo % tối đa 100", true); return false; }
        const { error } = await sb.from("td_coupons").insert({ workspace_id: W(), code: v("code").toUpperCase(), kind, value, max_uses: Number(v("max")) || null, expires_at: v("exp") ? new Date(v("exp")).toISOString() : null });
        if (error) { toast(/duplicate|unique/.test(error.message) ? "Mã này đã có" : error.message, true); return false; }
        route();
      }, "Tạo mã"));
  }

  // ===== Gửi hàng loạt (Broadcast) =====
  const BC_ST = { nhap: ["Nháp", ""], "dang-gui": ["Đang gửi", "ok"], xong: ["Đã gửi xong", "ok"], huy: ["Đã dừng", ""] };
  const bcPill = (b) => b.status === "dang-gui" && b.send_at && new Date(b.send_at) > new Date()
    ? `<span class="pill">Hẹn ${fmtDate(b.send_at)}</span>` : `<span class="pill ${BC_ST[b.status]?.[1] || ""}">${BC_ST[b.status]?.[0] || esc(b.status)}</span>`;
  async function broadcasts() {
    const main = shell("hang-loat", `<div class="head"><h1>Gửi hàng loạt</h1><button class="btn primary" id="new">+ Đợt gửi mới</button></div>
      <p class="muted">Gửi một thư cho cả nhóm khách cùng lúc (tin khuyến mãi, sản phẩm mới, thông báo). Chỉ gửi cho khách đã xác nhận nhận thư; mọi thư tự có link huỷ nhận.</p><div id="list">Đang tải…</div>`);
    const [rows, st] = await Promise.all([
      must(sb.from("td_broadcasts").select("id, name, subject, status, send_at, created_at").eq("workspace_id", W()).is("deleted_at", null).order("created_at", { ascending: false })),
      sb.rpc("td_bc_stats", { p_ws: W() }).then((r) => r.data || {}),
    ]);
    const pct = (a, b) => (b ? Math.round((100 * a) / b) + "%" : "–");
    $("#list", main).innerHTML = rows.length ? `<table class="tbl"><thead><tr><th>Đợt gửi</th><th>Trạng thái</th><th>Đã gửi</th><th>Mở</th><th>Bấm link</th></tr></thead><tbody>
      ${rows.map((b) => { const x = st[b.id] || { gui: 0, mo: 0, bam: 0, loi: 0 }; return `<tr><td><a href="#/hang-loat/${b.id}"><b>${esc(b.name || b.subject || "(chưa đặt tên)")}</b></a></td><td>${bcPill(b)}</td>
        <td>${x.gui}${x.loi ? ` <span class="muted">(${x.loi} lỗi)</span>` : ""}</td><td>${pct(x.mo, x.gui)}</td><td>${pct(x.bam, x.gui)}</td></tr>`; }).join("")}</tbody></table>` : `<div class="empty">Chưa có đợt gửi nào.</div>`;
    $("#new", main).addEventListener("click", async () => {
      const b = await must(sb.from("td_broadcasts").insert({ workspace_id: W(), name: "Đợt gửi " + new Date().toLocaleDateString("vi-VN"), subject: "", body: "Chào {ten},\n\n" }).select("id").single());
      location.hash = `#/hang-loat/${b.id}`;
    });
  }

  async function bcEdit(id) {
    const main = shell("hang-loat", "Đang tải…");
    const b = await must(sb.from("td_broadcasts").select("*").eq("id", id).single());
    const st = ((await sb.rpc("td_bc_stats", { p_ws: W() })).data || {})[b.id] || { gui: 0, mo: 0, bam: 0, loi: 0 };
    const locked = b.status !== "nhap";
    const dis = locked ? "disabled" : "";
    // Nhóm Học viên: danh sách người cụ thể (contact_ids) kèm nhãn thanh-vien-hoc. Máy chủ chỉ gửi học viên chưa tick đồng ý khi có tên trong danh sách này, ai đã huỷ nhận thì bỏ qua.
    // Không đổi trạng thái của học viên thành "đang nhận email".
    const HOC = "thanh-vien-hoc", laHoc = !!b.contact_ids && (b.tags || []).join() === HOC, chonTay = !!b.contact_ids && !laHoc;
    main.innerHTML = `<a href="#/hang-loat" class="muted">← Gửi hàng loạt</a>
      <div class="head"><h1>${esc(b.name || "Đợt gửi")}</h1><div class="row">${bcPill(b)}<button class="btn danger" id="del">Bỏ vào thùng rác</button></div></div>
      ${locked ? `<div class="cards"><div class="card"><b>${st.gui}</b><span>đã gửi</span></div><div class="card"><b>${st.mo}</b><span>đã mở</span></div><div class="card"><b>${st.bam}</b><span>đã bấm link</span></div><div class="card"><b>${st.loi}</b><span>gửi lỗi</span></div></div>` : ""}
      <form class="panel" id="bf">
        <label class="f">Tên đợt (chỉ shop thấy)<input name="name" value="${esc(b.name)}" ${dis}></label>
        <label class="f">Tiêu đề thư<input name="subject" value="${esc(b.subject)}" ${dis} required></label>
        <label class="f">Nội dung<textarea name="body" rows="10" ${dis}>${esc(b.body)}</textarea><small>Gõ {ten} để chèn tên khách. Dòng trống để xuống đoạn. Link https:// tự bấm được.</small></label>
        ${chonTay ? `<p>Gửi cho những người anh đã chọn trong Danh bạ.</p>` : `<label class="f">Gửi cho<select name="nhom" ${dis}><option value="">Khách đồng ý nhận thư</option><option value="hoc" ${laHoc ? "selected" : ""}>Học viên</option></select></label><p class="muted" id="nhom-nhac" ${laHoc ? "" : "hidden"}>Dùng cho thư về lớp học. Ai đã huỷ nhận thư thì không gửi.</p>`}<div class="row" id="loc" ${b.contact_ids ? "hidden" : ""}><label class="f grow">Gửi cho khách có nhãn (bấm chọn bên dưới, để trống là tất cả)<input name="tags" value="${esc(laHoc ? "" : (b.tags || []).join(", "))}" ${dis}></label>
          <label class="f">Điểm từ<input name="min" type="number" min="0" value="${b.min_score || 0}" style="width:100px" ${dis}></label></div>
        <p class="muted" id="cnt">Đang đếm người nhận…</p>
        ${locked ? "" : `<div class="row"><button class="btn">Lưu nháp</button><button type="button" class="btn" id="test">Gửi thử cho tôi</button><span class="grow"></span>
          <input type="datetime-local" id="at"><button type="button" class="btn" id="later">Hẹn giờ</button><button type="button" class="btn primary" id="now">Gửi ngay</button></div>`}
      </form>
      ${b.status === "dang-gui" ? `<button class="btn" id="stop">Dừng gửi</button>` : ""}`;
    keap.dotGui(b, main);
    const f = $("#bf");
    const hoc = () => f.elements.nhom?.value === "hoc";
    const vals = () => ({ name: f.elements.name.value.trim(), subject: f.elements.subject.value.trim(), body: f.elements.body.value, tags: hoc() ? [HOC] : tagList(f.elements.tags.value), min_score: hoc() ? 0 : Math.max(0, Number(f.elements.min.value) || 0) });
    // Những người được gửi trong nhóm chọn sẵn: đang nhận email, hoặc là học viên chưa huỷ
    const NHAN_DUOC = `status.eq.dang-nhan,and(status.in.(chi-luu,cho-xac-nhan),tags.cs.{${HOC}})`;
    const dsHoc = async () => {
      const ra = [];
      for (let i = 0; i < 50; i++) { const d = await must(sb.from("td_contacts").select("id").eq("workspace_id", W()).is("deleted_at", null).not("email", "is", null).contains("tags", [HOC]).or(NHAN_DUOC).order("id").range(i * 1000, i * 1000 + 999)); ra.push(...d.map((c) => c.id)); if (d.length < 1000) break; }
      return ra;
    };
    const ghi = async () => ({ ...vals(), ...(chonTay ? {} : { contact_ids: hoc() ? await dsHoc() : null }) });
    let n = 0;
    const quota = locked ? null : fn("status").catch(() => null);
    const howLong = (st) => {
      if (!st || !n) return "";
      if (!st.mail) return " Shop chưa được bật gửi email nên chưa gửi được.";
      const cap = Number(st.cap) || 0, room = Math.max(0, cap - (st.today || 0));
      if (n <= room) return "";
      return cap ? ` Hạn mức là ${cap} thư mỗi 24 giờ (còn ${room}), nên đợt này mất khoảng ${Math.ceil((n - room) / cap) + (room ? 1 : 0)} ngày mới gửi hết. Muốn nhanh hơn thì chọn nhóm nhỏ theo nhãn hoặc điểm.` : "";
    };
    // Vì sao không ai nhận được: đếm theo đúng nhóm đang chọn
    const viSao0 = async (v) => {
      const dem = async (them) => {
        let q = sb.from("td_contacts").select("id", { count: "exact", head: true }).eq("workspace_id", W()).is("deleted_at", null).gte("score", v.min_score);
        if (v.tags.length) q = q.overlaps("tags", v.tags);
        return (await them(q)).count || 0;
      };
      const [tong, khong, huy, nHoc] = await Promise.all([dem((q) => q), dem((q) => q.is("email", null)), dem((q) => q.not("email", "is", null).eq("status", "da-huy")), dem((q) => q.not("email", "is", null).in("status", ["chi-luu", "cho-xac-nhan"]).contains("tags", ["thanh-vien-hoc"]))]);
      if (!tong) return " Chưa có khách nào trong nhóm này.";
      const chua = tong - khong - huy;
      return ` Nhóm này có ${tong} khách: ${[khong && `${khong} người không có email`, chua && `${chua} người chưa đồng ý nhận thư`, huy && `${huy} người đã huỷ nhận`].filter(Boolean).join(", ")}.${nHoc ? ` Thư về lớp học thì chọn <b>Học viên</b> ở ô Gửi cho, có ${nHoc} người.` : ""}`;
    };
    let luot = 0;
    const count = async () => {
      const v = vals(), nay = ++luot;
      let q = sb.from("td_contacts").select("id", { count: "exact", head: true }).eq("workspace_id", W()).is("deleted_at", null).not("email", "is", null).gte("score", v.min_score);
      q = chonTay || hoc() ? q.or(NHAN_DUOC) : q.eq("status", "dang-nhan");
      if (v.tags.length) q = q.overlaps("tags", v.tags);
      if (chonTay || (locked && laHoc && b.contact_ids.length <= 300)) q = q.in("id", b.contact_ids);
      const { count: c } = await q;
      if (nay !== luot) return; // đã bấm nhãn khác trong lúc đếm
      n = c || 0;
      const them = locked ? "" : n || chonTay || hoc() ? esc(howLong(await quota)) : await viSao0(v);
      if (nay === luot && $("#cnt")) $("#cnt").innerHTML = locked ? `Nhóm này hiện có ${n} người nhận được thư.` : `Sẽ gửi cho ${n} người.${them}`;
    };
    count(); if (!chonTay) { const loc = $("#loc"); chonNhan(f.elements.tags).then(() => hien()); const hien = () => { loc.hidden = hoc(); $("#nhom-nhac").hidden = !hoc(); if (loc.nextElementSibling?.matches(".chon-nhan")) loc.nextElementSibling.hidden = hoc(); }; hien(); f.elements.nhom.addEventListener("change", () => { hien(); count(); }); }
    f.elements.tags.addEventListener("change", count); f.elements.min.addEventListener("change", count);
    const save = async () => { await must(sb.from("td_broadcasts").update(await ghi()).eq("id", id)); };
    f.addEventListener("submit", async (e) => { e.preventDefault(); await save(); toast("Đã lưu nháp"); });
    const start = async (at) => {
      const v = vals();
      if (!v.subject || !v.body.trim()) return toast("Cần tiêu đề và nội dung", true);
      await count();
      if (!n) return toast("Chưa có khách nào trong nhóm này", true);
      const qt = await quota;
      if (qt && !qt.mail) return toast("Shop chưa được bật gửi email nên chưa gửi được. Cứ lưu nháp trước nhé.", true);
      if (!confirm(`${at ? "Hẹn gửi lúc " + fmtDate(at) : "Gửi ngay"} cho ${n} ${hoc() ? "học viên" : "khách"}?${howLong(qt)} Thư đã gửi thì không lấy lại được.`)) return;
      await must(sb.from("td_broadcasts").update({ ...(await ghi()), status: "dang-gui", send_at: (at || new Date()).toISOString() }).eq("id", id));
      toast(at ? "Đã hẹn giờ" : "Bắt đầu gửi, mỗi phút gửi một lượt"); route();
    };
    $("#now")?.addEventListener("click", () => start(null));
    $("#later")?.addEventListener("click", () => { const v = $("#at").value; if (!v) return toast("Chọn giờ gửi trước", true); const d = new Date(v); if (d < new Date()) return toast("Giờ hẹn đã qua", true); start(d); });
    $("#test")?.addEventListener("click", async () => {
      await save();
      try { const r = await fn("test-bc", { broadcast_id: Number(id) }); toast("Đã gửi thử tới " + r.to); } catch (e) { toast(e.message, true); }
    });
    $("#stop")?.addEventListener("click", async () => {
      if (!confirm("Dừng đợt gửi này? Ai chưa nhận thì sẽ không nhận nữa.")) return;
      await must(sb.from("td_broadcasts").update({ status: "huy" }).eq("id", id)); route();
    });
    $("#del").addEventListener("click", async () => {
      if (!confirm("Bỏ đợt gửi này vào thùng rác? Nếu đang gửi thì dừng lại. Lấy lại được ở mục Thùng rác.")) return;
      await must(sb.from("td_broadcasts").update({ deleted_at: new Date().toISOString(), status: b.status === "dang-gui" ? "huy" : b.status }).eq("id", id));
      location.hash = "#/hang-loat";
    });
  }

  // ===== Kết nối Facebook và Zalo =====
  const ERR_KN = { "het-han": "Phiên kết nối đã hết hạn, bấm nối lại nhé.", huy: "Bạn chưa cho phép nên chưa nối được.", "khong-co-trang": "Tài khoản Facebook này chưa quản lý Trang nào.", facebook: "Facebook báo lỗi, thử lại sau ít phút.", zalo: "Zalo báo lỗi, thử lại sau ít phút.", "oa-da-noi": "OA này đang nối với một shop khác.", google: "Google báo lỗi, thử lại sau ít phút.", "google-thieu-quyen": "Google chưa cấp đủ quyền. Bấm nối lại và tick cho phép xem, sửa lịch." };
  async function connections() {
    const q = new URLSearchParams(location.hash.split("?")[1] || "");
    const main = shell("ket-noi", `<h1>Kết nối</h1><p class="muted">Nối Trang Facebook và Zalo OA của shop để chatbot tự trả lời tin nhắn. Bấm nút, đăng nhập, cho phép là xong.</p><div id="kn">Đang tải…</div><div id="setup"></div>`);
    if (q.get("loi")) toast(ERR_KN[q.get("loi")] || "Chưa nối được, thử lại nhé.", true);
    if (q.get("ok") === "google") { location.hash = "#/lich"; return toast("Đã nối Google Calendar"); }
    if (q.get("ok")) toast(q.get("ok") === "zalo" ? "Đã nối Zalo OA" : "Đã nối Trang Facebook");
    const raw = (await sb.rpc("td_channels_list", { p_ws: W() })).data; const list = Array.isArray(raw) ? raw : [];
    const on = (k) => list.filter((c) => c.kind === k && c.status === "hoat-dong");
    const pick = list.filter((c) => c.kind === "messenger" && c.status === "cho-chon");
    const box = (k, icon, title) => `<div class="panel"><h3>${icon} ${title}</h3>
      ${on(k).map((c) => `<div class="row"><span class="pill ok">Đã nối</span><b>${esc(c.name)}</b><span class="grow"></span><button class="btn sm danger" data-off="${c.id}">Ngắt</button></div>`).join("") || `<p class="muted">Chưa nối.</p>`}
      <button class="btn primary" data-on="${k}">${on(k).length ? "Nối thêm / nối lại" : "Nối " + title}</button></div>`;
    $("#kn", main).innerHTML = (pick.length ? `<div class="panel"><h3>Chọn Trang Facebook để nối</h3>${pick.map((c) => `<div class="row"><b>${esc(c.name)}</b><span class="grow"></span><button class="btn sm primary" data-pick="${c.id}">Chọn Trang này</button></div>`).join("")}</div>` : "")
      + box("messenger", "💬", "Trang Facebook") + box("zalo", "🟦", "Zalo OA");
    main.addEventListener("click", async (e) => {
      const t = e.target.closest("button"); if (!t) return;
      try {
        if (t.dataset.on) { t.disabled = true; const r = await fn("ket-noi", { kenh: t.dataset.on, mode: MODE === "admin" ? "a" : "k" }); location.href = r.url; }
        if (t.dataset.pick) { t.disabled = true; await fn("chon-trang", { id: Number(t.dataset.pick) }); toast("Đã nối Trang"); location.hash = "#/ket-noi"; route(); }
        if (t.dataset.off) { if (!confirm("Ngắt kết nối? Chatbot sẽ thôi trả lời trên kênh này. Nối lại lúc nào cũng được.")) return; const { error } = await sb.rpc("td_channel_off", { p_id: Number(t.dataset.off) }); if (error) return toast(error.message, true); route(); }
      } catch (err) { t.disabled = false; toast(err.message, true); }
    });
    if (!state.isOwner) return;
    // Phần cài đặt nền tảng: chỉ anh thấy
    const s = (await fn("status").catch(() => ({}))).setup;
    if (!s) return;
    const row = (k, v) => `<tr><td>${k}</td><td><code>${esc(String(v ?? ""))}</code></td></tr>`;
    $("#setup", main).innerHTML = `<div class="panel"><h3>Cài đặt nền tảng (chỉ anh thấy)</h3><table class="tbl"><tbody>
      ${row("Amazon SES", s.ses_ready ? `đã bật, gửi từ ${s.ses_from}, vùng ${s.ses_region}, ${s.ses_rate} thư/giây, trần ${s.ses_max_day} thư/ngày` : "chưa có khoá (đang dùng Gmail cho trang của anh)")}
      ${row("Địa chỉ báo thư dội cho Amazon SNS", s.ses_hook)}
      ${row("Facebook app", s.fb_ready ? "đã cài" : "chưa cài FB_APP_ID, FB_APP_SECRET")}
      ${row("Facebook: Valid OAuth Redirect URI", s.fb_redirect)}
      ${row("Facebook: Webhook Callback URL", s.fb_webhook?.replace("/tu-dong/", "/bot-chat/"))}
      ${row("Facebook: Verify token", s.fb_verify_token)}
      ${row("Zalo app", s.zalo_ready ? "đã cài" : "chưa cài ZALO_APP_ID, ZALO_APP_SECRET")}
      ${row("Zalo: Callback URL (đăng nhập OA)", s.zalo_redirect)}
      ${row("Zalo: Webhook URL", s.zalo_webhook?.replace("/tu-dong/", "/bot-chat/"))}
      ${row("Zalo: OA Secret Key để kiểm webhook", s.zalo_webhook_ready ? "đã cài" : "chưa cài ZALO_OA_SECRET")}
      ${row("Google app (Calendar)", s.google_ready ? "đã cài" : "chưa cài GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET")}
      ${row("Google: Authorized redirect URI", s.google_redirect)}
      </tbody></table></div>`;
  }

  // ===== Cài đặt: tài khoản nhận tiền =====
  const BANKS = [["VCB", "Vietcombank"], ["MB", "MB Bank"], ["TCB", "Techcombank"], ["ACB", "ACB"], ["BIDV", "BIDV"], ["ICB", "VietinBank"], ["VBA", "Agribank"], ["VPB", "VPBank"], ["TPB", "TPBank"], ["STB", "Sacombank"], ["VIB", "VIB"], ["HDB", "HDBank"], ["SHB", "SHB"], ["MSB", "MSB"], ["OCB", "OCB"], ["SEAB", "SeABank"], ["EIB", "Eximbank"], ["LPB", "LPBank"], ["NAB", "Nam A Bank"], ["BAB", "Bac A Bank"], ["CAKE", "CAKE by VPBank"], ["TIMO", "Timo"]];
  async function settings() {
    const main = shell("cai-dat", `<h1>Cài đặt</h1><div class="panel" id="bank">Đang tải…</div>
      <form class="panel" id="omf"><h3>Báo đơn qua email</h3><p class="muted">Khách đặt hàng hoặc chuyển khoản xong thì có thư báo về địa chỉ này, trong khoảng một phút. Đơn tự lên trong app không báo. Để trống là tắt.</p><p class="muted">Khách tự nhận email xác nhận khi có đơn và khi anh bấm "Đã gửi đi". Ai nhắn Trang trong 24 giờ thì nhận thêm qua Messenger.</p>
        <label class="f">Email<input name="o" type="email" placeholder="vd. shop@gmail.com"></label><button class="btn">Lưu</button></form>
      <form class="panel" id="rf"><h3>Email nhận thư trả lời</h3><p class="muted">Khách bấm "Trả lời" trên thư của shop thì thư về địa chỉ này. Để trống thì khách không trả lời được.</p>
        <label class="f">Email<input name="r" type="email" placeholder="vd. shop@gmail.com"></label><button class="btn">Lưu</button></form>
      <form class="panel" id="pxf"><h3>Đo quảng cáo</h3><p class="muted">Dán mã pixel để Facebook, TikTok, Zalo biết quảng cáo nào ra khách. Chỉ dán <b>mã số</b>, không dán cả đoạn script. Bỏ trống ô nào thì không dùng nền tảng đó. Mã chạy trên mọi funnel của shop.</p>
        <label class="f">Facebook Pixel<input name="fb" inputmode="numeric" placeholder="vd. 1234567890123456"></label>
        <label class="f">TikTok Pixel<input name="tt" placeholder="vd. C4A1B2C3D4E5F6G7H8I9"></label>
        <label class="f">Zalo Pixel<input name="zl" inputmode="numeric" placeholder="dãy số trong Zalo Ads"></label>
        <button class="btn">Lưu</button></form>
      <div class="panel" id="staff">Đang tải…</div>`);
    staffPanel($("#staff", main));
    sb.from("td_workspaces").select("pixels").eq("id", W()).maybeSingle().then(({ data }) => { for (const k of ["fb", "tt", "zl"]) if (data?.pixels?.[k]) $(`#pxf [name=${k}]`).value = data.pixels[k]; });
    $("#pxf", main).addEventListener("submit", async (e) => {
      e.preventDefault();
      const v = (n) => $(`[name=${n}]`, e.target).value.trim();
      const { error } = await sb.rpc("td_set_pixels", { p_ws: W(), p_fb: v("fb"), p_tt: v("tt").toUpperCase(), p_zl: v("zl") });
      if (error) return toast(error.message, true);
      toast("Đã lưu mã đo quảng cáo");
    });
    sb.from("td_workspaces").select("order_mail").eq("id", W()).maybeSingle().then(({ data }) => { if (data?.order_mail) $("#omf [name=o]").value = data.order_mail; });
    $("#omf", main).addEventListener("submit", async (e) => {
      e.preventDefault();
      const v = $("[name=o]", e.target).value.trim();
      const { error } = await sb.rpc("td_set_order_mail", { p_ws: W(), p_email: v });
      if (error) return toast(error.message, true);
      toast(v ? "Đã lưu, có đơn sẽ báo về " + v : "Đã tắt báo đơn qua email");
    });
    sb.from("td_workspaces").select("reply_to").eq("id", W()).maybeSingle().then(({ data }) => { if (data?.reply_to) $("#rf [name=r]").value = data.reply_to; });
    $("#rf", main).addEventListener("submit", async (e) => {
      e.preventDefault();
      const v = $("[name=r]", e.target).value.trim();
      const { error } = await sb.rpc("td_set_reply_to", { p_ws: W(), p_email: v });
      if (error) return toast(error.message, true);
      toast("Đã lưu");
    });
    const b = (await sb.rpc("td_get_bank", { p_ws: W() })).data || {};
    const known = BANKS.some(([k]) => k === b.bank_id);
    $("#bank", main).innerHTML = `<h3>Tài khoản nhận tiền</h3>
      <p class="muted">Khách đặt hàng trên funnel sẽ thấy mã QR chuyển vào tài khoản này, đúng số tiền, nội dung là mã đơn. Chỉ chủ không gian đổi được.</p>
      <form id="bf">
        <div class="row"><label class="f">Ngân hàng<select name="bank">${BANKS.map(([k, n]) => `<option value="${k}" ${b.bank_id === k ? "selected" : ""}>${n}</option>`).join("")}<option value="" ${b.bank_id && !known ? "selected" : ""}>Khác (gõ mã)</option></select></label>
          <label class="f">Mã ngân hàng khác<input name="other" value="${esc(b.bank_id && !known ? b.bank_id : "")}" placeholder="vd. PVCB"></label></div>
        <label class="f">Số tài khoản<input name="acc" required inputmode="numeric" value="${esc(b.bank_account || "")}"></label>
        <label class="f">Tên chủ tài khoản (viết hoa, không dấu)<input name="holder" value="${esc(b.bank_holder || "")}" placeholder="NGUYEN VAN A"></label>
        <div class="row"><button class="btn primary">Lưu</button><span class="grow"></span></div>
      </form><div id="qrprev"></div>`;
    const prev = () => {
      const f = $("#bf"); const bank = f.elements.bank.value || f.elements.other.value.trim(); const acc = f.elements.acc.value.trim();
      $("#qrprev").innerHTML = /^[A-Za-z0-9]{2,20}$/.test(bank) && /^[0-9A-Za-z]{4,30}$/.test(acc)
        ? `<p class="muted">Mã QR mẫu (10.000đ, nội dung DHTHU). Quét thử bằng app ngân hàng, thấy đúng tên là được, không cần chuyển.</p><img alt="Mã QR mẫu" width="220" height="220" src="https://img.vietqr.io/image/${encodeURIComponent(bank)}-${encodeURIComponent(acc)}-compact2.png?amount=10000&addInfo=DHTHU&accountName=${encodeURIComponent(f.elements.holder.value.trim())}">` : "";
    };
    prev();
    $("#bf").addEventListener("change", prev);
    $("#bf").addEventListener("submit", async (e) => {
      e.preventDefault(); const f = e.target;
      const bank = f.elements.bank.value || f.elements.other.value.trim();
      const holder = f.elements.holder.value.trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "D").toUpperCase();
      const { error } = await sb.rpc("td_set_bank", { p_ws: W(), p_bank: bank, p_account: f.elements.acc.value.trim(), p_holder: holder });
      if (error) return toast(error.message, true);
      toast("Đã lưu tài khoản nhận tiền"); route();
    });
  }

  // ===== Tài khoản: tự đổi tên, email, mật khẩu =====
  async function account() {
    const { data: u } = await sb.auth.getUser();
    const me = u.user || {};
    const main = shell("tai-khoan", `<h1>Tài khoản</h1>
      <form class="panel" id="nf"><h3>Tên</h3><label class="f">Họ tên<input name="n" value="${esc(me.user_metadata?.full_name || "")}"></label><button class="btn primary">Lưu tên</button></form>
      <form class="panel" id="ef"><h3>Email đăng nhập</h3><p class="muted">Hiện tại: <b>${esc(me.email || "")}</b>. Đổi email thì hệ thống gửi thư xác nhận tới email mới; bấm link trong thư là xong.</p>
        <label class="f">Email mới<input name="e" type="email" required></label><button class="btn">Đổi email</button></form>
      <div class="panel"><h3>Mật khẩu</h3><a class="btn" href="#/mat-khau">Đổi mật khẩu</a></div>`);
    $("#nf", main).addEventListener("submit", async (e) => {
      e.preventDefault();
      const { error } = await sb.auth.updateUser({ data: { full_name: $("[name=n]", e.target).value.trim() } });
      error ? toast(error.message, true) : toast("Đã lưu tên");
    });
    $("#ef", main).addEventListener("submit", async (e) => {
      e.preventDefault();
      const { error } = await sb.auth.updateUser({ email: $("[name=e]", e.target).value.trim() });
      error ? toast(error.message, true) : toast("Đã gửi thư xác nhận tới email mới");
    });
  }

  // ===== Thùng rác: mọi thứ đã xoá đều lấy lại được =====
  const TRASH = [
    ["td_funnels", "Funnel", "id, name, slug, deleted_at", (r) => `${esc(r.name)} <span class="muted">/go/?p=${esc(r.slug)}</span>`],
    ["td_pages", "Bước funnel", "id, title, deleted_at, td_funnels(name)", (r) => `${esc(r.title || "Không tên")} <span class="muted">của funnel ${esc(r.td_funnels?.name || "")}</span>`],
    ["td_contacts", "Khách hàng", "id, name, email, phone, deleted_at", (r) => `${esc(r.name || "(chưa có tên)")} <span class="muted">${esc(r.email || r.phone || "")}</span>`],
    ["td_sequences", "Chuỗi email", "id, name, deleted_at", (r) => esc(r.name)],
    ["td_steps", "Thư trong chuỗi", "id, subject, deleted_at, td_sequences(name)", (r) => `${esc(r.subject || "(chưa có tiêu đề)")} <span class="muted">của chuỗi ${esc(r.td_sequences?.name || "")}</span>`],
    ["td_bot_rules", "Câu trả lời chatbot", "id, keywords, reply, deleted_at", (r) => `${esc(botUI.tenRule(r))} <span class="muted">${esc((r.keywords || []).join(", "))}</span>`],
    ["td_campaigns", "Tự động hoá", "id, name, deleted_at", (r) => esc(r.name)],
    ["td_broadcasts", "Gửi hàng loạt", "id, name, subject, deleted_at", (r) => esc(r.name || r.subject || "(chưa đặt tên)")],
    ["td_orders", "Đơn hàng", "id, code, name, amount, deleted_at", (r) => `${esc(r.code)} <span class="muted">${esc(r.name || "")} · ${money(r.amount)}</span>`],
    ["td_products", "Sản phẩm", "id, name, price, deleted_at", (r) => `${esc(r.name)} <span class="muted">${money(r.price)}</span>`],
    ["td_coupons", "Mã giảm giá", "id, code, deleted_at", (r) => esc(r.code)],
    ["td_comment_rules", "Luật trả lời bình luận", "id, keywords, dm_text, deleted_at", (r) => `${esc((r.keywords || []).join(", ") || "(mọi bình luận)")} <span class="muted">${esc(String(r.dm_text || "").slice(0, 60))}</span>`],
    ["td_deals", "Cơ hội chốt đơn", "id, title, value, deleted_at", (r) => `${esc(r.title)} <span class="muted">${money(r.value)}</span>`],
    ["td_stages", "Cột chốt đơn", "id, name, deleted_at", (r) => esc(r.name)],
    ["td_tasks", "Việc", "id, title, deleted_at", (r) => esc(r.title)],
    ["td_notes", "Ghi chú khách", "id, body, author_name, deleted_at", (r) => `${esc(String(r.body).slice(0, 80))} <span class="muted">${esc(r.author_name || "")}</span>`],
    ["td_quotes", "Báo giá", "id, code, title, deleted_at", (r) => `${esc(r.code)} <span class="muted">${esc(r.title)}</span>`],
    ["td_affiliates", "Cộng tác viên", "id, name, code, deleted_at", (r) => `${esc(r.name)} <span class="muted">${esc(r.code)}</span>`],
    ["td_booking_types", "Loại lịch hẹn", "id, name, deleted_at", (r) => esc(r.name)],
    ["td_contact_links", "Quan hệ giữa khách", "id, label, deleted_at", (r) => esc(r.label)],
  ];
  async function trash() {
    const main = shell("thung-rac", `<h1>Thùng rác</h1><p class="muted">Thứ gì xoá cũng nằm ở đây, bấm "Khôi phục" là quay lại như cũ.</p><div id="list">Đang tải…</div>`);
    const parts = await Promise.all([...TRASH, ...((await keap.b55()) ? [["td_don_deu", "Đơn định kỳ", "id, items, deleted_at, td_contacts(name)", (r) => `${esc(r.td_contacts?.name || "Khách")} <span class="muted">${esc((r.items || []).map((i) => i.n).join(", "))}</span>`]] : [])].map(async ([t, label, cols, show]) => {
      const rows = await must(sb.from(t).select(cols).eq("workspace_id", W()).not("deleted_at", "is", null).order("deleted_at", { ascending: false }).limit(100));
      return rows.length ? `<h3>${label}</h3><table class="tbl"><tbody>${rows.map((r) => `<tr><td>${show(r)}</td><td class="muted">xoá lúc ${fmtDate(r.deleted_at)}</td><td class="right"><button class="btn sm" data-t="${t}" data-id="${r.id}">Khôi phục</button></td></tr>`).join("")}</tbody></table>` : "";
    }));
    const kr = await keap.thungRac(); if (kr.length) parts.push(`<h3>Tuỳ chỉnh, danh sách, form, mẫu thư</h3><table class="tbl"><tbody>${kr.map((r) => `<tr><td>${esc(r.name)} <span class="muted">${r.loai}</span></td><td class="muted">xoá lúc ${fmtDate(r.deleted_at)}</td><td class="right"><button class="btn sm" data-kho="${r.id}">Khôi phục</button></td></tr>`).join("")}</tbody></table>`);
    $("#list", main).innerHTML = parts.join("") || `<div class="empty">Thùng rác trống.</div>`;
    $("#list", main).addEventListener("click", async (e) => {
      if (e.target.dataset.kho) { await keap.kho.lai(Number(e.target.dataset.kho)); toast("Đã khôi phục"); return route(); }
      const b = e.target.closest("[data-t]"); if (!b) return;
      const { error } = await sb.from(b.dataset.t).update({ deleted_at: null }).eq("id", Number(b.dataset.id));
      if (error) return toast(/duplicate|unique/i.test(error.message) ? "Đang có một mục trùng (cùng email hoặc đường dẫn), sửa mục đó trước rồi khôi phục." : error.message, true);
      toast("Đã khôi phục"); route();
    });
  }

  // ===== Chatbot (bot.js, máy chạy bot ở kich-ban.js) =====
  const cuaHangUI = window.CuaHangUI({ $, $$, esc, sb, W, shell, must, toast, money, taiAnh, MODE });
  const keap = window.KeapUI({ $, $$, esc, sb, W, shell, route, must, toast, modal, tagList, money, fmtDate, cname, pill, state, slugify, MODE, SITE, NODES, STATUS, chonNhan, guiNhom, toCampaign, contacts, taiAnh, fn, plain, orderForm });
  const botUI = window.BotUI({ url: SB_URL, $, $$, esc, sb, W, shell, route, must, toast, modal, tagList, taiAnh, fn, MODE });

  // ===== Hộp thư chung: Messenger, Zalo, email theo từng khách =====
  const KENH = { messenger: "💙 Messenger", zalo: "🔵 Zalo", email: "✉️ Email" };
  let _inboxTimer = null;
  async function inbox(cid) {
    clearInterval(_inboxTimer);
    const ppl = await people(), nhom = ppl.length > 1; // một mình thì ẩn "Của tôi" và "Phụ trách"
    const q = new URLSearchParams(location.hash.split("?")[1] || "");
    const cu = q.get("loc") === "nhan-tin"; // link cũ
    const kenh = cu ? "messenger" : KENH[q.get("kenh")] ? q.get("kenh") : "";
    // Vào một kênh thì hiện hết cuộc của kênh đó; mọi kênh thì hiện cuộc đang mở
    const mac = (k) => (k ? "tat-ca" : "mo"), loc = (!cu && (nhom || q.get("loc") !== "cua-toi") && q.get("loc")) || mac(kenh);
    const duoi = (k, l) => { const s = [k && "kenh=" + k, l !== mac(k) && "loc=" + l].filter(Boolean).join("&"); return s ? "?" + s : ""; };
    cid = Number(String(cid || "").split("?")[0]) || 0;
    const qs = duoi(kenh, loc);
    const main = shell("hop-thu", `<div class="row"><h1>Hộp thư</h1></div>
      <div class="tabs ib-kenh">${[["", "Tất cả kênh"], ["email", KENH.email], ["messenger", KENH.messenger], ["zalo", KENH.zalo]].map(([k, t]) => `<a class="${kenh === k ? "on" : ""}" href="#/hop-thu${duoi(k, mac(k))}">${t}</a>`).join("")}</div>
      <div class="chips">${[["mo", "Đang mở"], ["chua-doc", "Chưa đọc"], ...(nhom ? [["cua-toi", "Của tôi"]] : []), ["xong", "Đã xong"], ["tat-ca", "Tất cả"]].map(([k, t]) => `<a class="chip ${loc === k ? "on" : ""}" href="#/hop-thu${cid ? "/" + cid : ""}${duoi(kenh, k)}">${t}</a>`).join("")}</div>
      <div class="inbox"><div class="ib-list" id="ibList">Đang tải…</div><div class="ib-chat" id="ibChat">${cid ? "Đang tải…" : `<p class="muted">Chọn một cuộc trò chuyện bên trái.</p>`}</div></div>`);
    const pname = (u) => ppl.find((p) => p.user_id === u)?.name || "";
    const conMoi = (luc, tin) => !!luc && new Date(luc) >= new Date(tin || 0); // có tin mới hơn thì câu soạn sẵn đã cũ
    async function drawList() {
      const rows = [].concat((await sb.rpc("td_inbox", { p_ws: W(), p_loc: kenh ? kenh + ":" + loc : loc, p_limit: 150 })).data || []);
      const san = Object.fromEntries([].concat((await sb.from("td_inbox_state").select("contact_id, nhap_luc").eq("workspace_id", W()).not("nhap", "is", null)).data || []).map((x) => [x.contact_id, x.nhap_luc]));
      const el = $("#ibList"); if (!el) return [];
      el.innerHTML = rows.length ? rows.map((r) => `<a class="ib-item ${r.contact_id === cid ? "on" : ""} ${r.unread ? "new" : ""}" href="#/hop-thu/${r.contact_id}${qs}">
        <b>${esc(cname(r))}</b>${r.unread ? `<span class="badge">${r.unread}</span>` : ""}
        <div class="muted">${KENH[r.channel] || esc(r.channel)} · ${fmtDate(r.last_at)}${r.assignee ? " · " + esc(pname(r.assignee)) : ""}</div>
        <div class="ib-last">${r.last_dir === "ra" ? "Bạn: " : ""}${esc(cheKhoa(r.last_text).slice(0, 90))}</div>${r.last_dir === "vao" && conMoi(san[r.contact_id], r.last_at) ? `<span class="pill ok">Đã soạn sẵn</span>` : ""}</a>`).join("")
        : `<p class="muted">${kenh && loc === "tat-ca" ? { email: "Chưa có email nào của người trong danh bạ.", messenger: "Chưa có ai nhắn Trang Facebook.", zalo: `Chưa có tin Zalo. Nếu chưa nối Zalo OA thì vào <a href="#/ket-noi">Kết nối</a>.` }[kenh] : loc === "mo" && !kenh ? "Chưa có tin nhắn nào. Email của người trong danh bạ, tin nhắn Trang Facebook và Zalo OA đã nối sẽ hiện ở đây." : "Không có cuộc trò chuyện nào."}</p>`;
      return rows;
    }
    const rows = await drawList();
    // Lấy thư Gmail mới ngay khi mở, khỏi chờ lượt 5 phút
    let msgsLai = null;
    if (state.ws?.plan === "chu-nen-tang") fetch(SB_URL + "/functions/v1/doc-gmail", { method: "POST", body: "{}" }).then((r) => r.json()).then(async (j) => {
      if (!location.hash.startsWith("#/hop-thu")) return;
      if (j.error === "dang-nhap") toast("Gmail không cho đăng nhập, thư mới chưa về được. Báo em kiểm tra.", true);
      if (j.them) { await msgsLai?.(); drawList(); }
    }).catch(() => { /* lượt tự động sẽ lấy */ });
    if (state.ws?.plan === "chu-nen-tang") fetch(SB_URL + "/functions/v1/doc-messenger", { method: "POST", body: "{}" }).then((r) => r.json()).then(async (j) => { if (j.them && location.hash.startsWith("#/hop-thu")) { await msgsLai?.(); drawList(); } }).catch(() => { /* lần mở sau lấy tiếp */ });
    if (!cid) { _inboxTimer = setInterval(() => { if (location.hash.startsWith("#/hop-thu")) drawList(); else clearInterval(_inboxTimer); }, 20000); return; }
    const c = await must(sb.from("td_contacts").select("id, name, email, phone, tags, meta").eq("id", cid).single());
    const st = (await sb.from("td_inbox_state").select("assignee, status").eq("workspace_id", W()).eq("contact_id", cid).maybeSingle()).data || { status: "mo" };
    const row = rows.find((r) => r.contact_id === cid);
    const kenhs = [c.meta?.psid && "messenger", c.meta?.zalo_id && "zalo", c.email && "email"].filter(Boolean);
    const nghi = () => new Date(c.meta?.bot?.nghi || 0) > new Date();
    const pick = row && kenhs.includes(row.channel) ? row.channel : (kenhs.includes("messenger") ? "messenger" : kenhs[0] || "");
    $("#ibChat").innerHTML = `<div class="row ib-head"><b><a href="#/khach/${c.id}">${esc(cname(c))}</a></b><span class="muted">${esc([c.phone, c.email].filter(Boolean).join(" · "))}</span><span class="grow"></span>
        ${nhom ? `<label class="f sm">Phụ trách <select id="ibAs"><option value="">(chưa ai)</option>${ppl.map((p) => `<option value="${p.user_id}" ${st.assignee === p.user_id ? "selected" : ""} ${!isBoss() && p.user_id !== state.uid && st.assignee !== p.user_id ? "disabled" : ""}>${esc(p.name)}</option>`).join("")}</select></label>` : ""}
        <button class="btn sm" id="ibDon" title="Lấy tên, số điện thoại, địa chỉ, món từ tin khách nhắn">Lên đơn</button>${c.meta?.psid || c.meta?.zalo_id ? `<button class="btn sm" id="ibBot" title="Chatbot không trả lời khách này nữa cho tới khi bật lại">${nghi() ? "Bật lại bot" : "Tạm dừng bot"}</button>` : ""}<button class="btn sm" id="ibDone">${st.status === "xong" ? "Mở lại" : "Xong"}</button></div>
      <div class="ib-msgs" id="ibMsgs"></div>
      ${kenhs.length ? `<form id="ibForm" class="ib-form"><div class="row"><select name="kenh">${kenhs.map((k) => `<option value="${k}" ${k === pick ? "selected" : ""}>${KENH[k]}</option>`).join("")}</select>
        <input name="subject" placeholder="Tiêu đề email" style="display:${pick === "email" ? "" : "none"}" class="grow"></div>
        <p class="muted sm" id="ibSan" hidden>Câu này soạn sẵn, chưa gửi. Xem lại, sửa rồi bấm Gửi.</p>
        <textarea name="text" rows="3" placeholder="Nhập câu trả lời… (Ctrl+Enter để gửi)" required></textarea>
        <div class="row"><span class="muted sm" id="ibNote"></span><span class="grow"></span><button class="btn primary">Gửi</button></div></form>`
        : `<p class="muted">Khách này chưa có kênh nào để trả lời (chưa nhắn Messenger, Zalo và chưa có email).</p>`}`;
    // Câu trả lời soạn sẵn: điền vào ô khi ô đang trống, mỗi câu một lần. Không tự gửi.
    let daDien = null;
    async function dienSan(cuoi) {
      const d = (await sb.from("td_inbox_state").select("nhap, nhap_kenh, nhap_luc").eq("workspace_id", W()).eq("contact_id", cid).maybeSingle()).data, f = $("#ibForm");
      if (!f || !d?.nhap || d.nhap_luc === daDien || f.text.value || cuoi?.direction === "ra" || !conMoi(d.nhap_luc, cuoi?.created_at)) return;
      daDien = d.nhap_luc; f.text.value = d.nhap; f.text.rows = Math.min(10, Math.max(3, Math.ceil(d.nhap.length / 70) + d.nhap.split("\n").length));
      if (kenhs.includes(d.nhap_kenh)) { f.kenh.value = d.nhap_kenh; f.kenh.dispatchEvent(new Event("change")); }
      $("#ibSan").hidden = false;
    }
    async function drawMsgs() {
      const ms = await must(sb.from("td_bot_messages").select("channel, direction, subject, text, created_at, sent_by, ext_id").eq("workspace_id", W()).eq("contact_id", cid).order("created_at", { ascending: false }).limit(200));
      const el = $("#ibMsgs"); if (!el) return;
      const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
      el.innerHTML = ms.reverse().map((m) => `<div class="bub ${m.direction === "ra" ? "out" : ""}">${m.subject ? `<b>${esc(m.subject)}</b>` : ""}<div>${esc(cheKhoa(m.text)).replace(/\n/g, "<br>")}</div>
        <span class="muted">${KENH[m.channel] || esc(m.channel)} · ${fmtDate(m.created_at)}${m.direction === "ra" ? " · " + (m.sent_by ? esc(pname(m.sent_by)) : m.ext_id ? "Gmail" : "🤖 bot") : ""}</span></div>`).join("") || `<p class="muted">Chưa có tin nhắn.</p>`;
      const cu = [...ms].reverse().find((m) => m.subject), td = $("#ibForm [name=subject]"); // ms đã đảo: cũ trước, mới sau
      if (cu && td && !td.value) td.value = /^re:/i.test(cu.subject) ? cu.subject : "Re: " + cu.subject;
      await dienSan(ms.at(-1));
      if (atBottom || !el.dataset.done) { el.scrollTop = el.scrollHeight; el.dataset.done = "1"; }
      await sb.from("td_inbox_state").upsert({ workspace_id: W(), contact_id: cid, read_at: new Date().toISOString(), updated_at: new Date().toISOString() });
    }
    $("#ibDon").addEventListener("click", async () => {
      // Tin khách nhắn trong một ngày gần nhất, tối đa 8 tin, cũ trước mới sau
      const t = await must(sb.from("td_bot_messages").select("text, created_at").eq("workspace_id", W()).eq("contact_id", cid).eq("direction", "vao").order("created_at", { ascending: false }).limit(8));
      const moc = t[0] ? new Date(t[0].created_at).getTime() - 864e5 : 0;
      orderForm({ contact: c, text: t.filter((x) => new Date(x.created_at).getTime() >= moc).reverse().map((x) => x.text || "").join("\n").slice(0, 3000) });
    });
    $("#ibBot")?.addEventListener("click", async (e) => {
      const m = (await must(sb.from("td_contacts").select("meta").eq("id", cid).single())).meta || {}, bat = nghi(); // đọc lại, khỏi đè phần bot vừa ghi
      c.meta = { ...m, bot: { ...m.bot, nghi: bat ? null : new Date(Date.now() + 365 * 864e5).toISOString(), st: null } };
      await must(sb.from("td_contacts").update({ meta: c.meta }).eq("id", cid)); e.target.textContent = bat ? "Tạm dừng bot" : "Bật lại bot"; toast(bat ? "Bot trả lời khách này trở lại" : "Bot thôi trả lời khách này");
    });
    msgsLai = drawMsgs; await drawMsgs(); drawList();
    _inboxTimer = setInterval(async () => { if (!location.hash.startsWith("#/hop-thu/" + cid)) return clearInterval(_inboxTimer); await drawMsgs(); drawList(); }, 20000);
    $("#ibAs")?.addEventListener("change", async (e) => { await must(sb.from("td_inbox_state").upsert({ workspace_id: W(), contact_id: cid, assignee: e.target.value || null, updated_at: new Date().toISOString() })); toast("Đã giao"); drawList(); });
    $("#ibDone").addEventListener("click", async () => { await must(sb.from("td_inbox_state").upsert({ workspace_id: W(), contact_id: cid, status: st.status === "xong" ? "mo" : "xong", updated_at: new Date().toISOString() })); route(); });
    const f = $("#ibForm"); if (!f) return;
    const doiKenh = () => { const em = f.kenh.value === "email"; f.subject.style.display = em ? "" : "none"; $("#ibNote").textContent = em ? "Khách thấy thư đến từ địa chỉ của shop." : f.kenh.value === "zalo" ? "Zalo chỉ cho trả lời trong 48 giờ kể từ lúc khách nhắn." : "Messenger chỉ cho trả lời trong 24 giờ kể từ lúc khách nhắn."; };
    f.kenh.addEventListener("change", doiKenh); doiKenh();
    f.text.addEventListener("keydown", (e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) f.requestSubmit(); });
    f.addEventListener("submit", async (e) => {
      e.preventDefault(); const btn = $("button.primary", f); btn.disabled = true;
      try {
        if (f.kenh.value === "email") await guiThu(cid, f.subject.value.trim() || `${state.ws?.name || "Shop"} trả lời bạn`, f.text.value);
        else await fn("tra-loi", { contact_id: cid, kenh: f.kenh.value, text: f.text.value, subject: f.subject.value }); f.text.value = ""; $("#ibSan").hidden = true; toast("Đã gửi"); await drawMsgs(); drawList(); }
      catch (err) { toast(err.message, true); }
      btn.disabled = false;
    });
  }

  // ===== Thư viện mẫu =====
  const KINDS = { pheu: "🧲 Mẫu funnel", "chuoi-email": "✉️ Loạt thư", chatbot: "🤖 Kịch bản chatbot", webinar: "🎤 Kịch bản webinar", "huong-dan": "📘 Hướng dẫn viết" };
  async function templates() {
    const main = shell("mau", `<h1>Thư viện mẫu</h1><p class="muted">Bấm "Dùng mẫu" để chép vào không gian của bạn, rồi sửa chữ trong ngoặc vuông [ ].</p><div id="list">Đang tải…</div>`);
    const rows = await must(sb.from("td_templates").select("id, kind, name, description").eq("active", true).is("deleted_at", null).order("position"));
    $("#list", main).innerHTML = Object.entries(KINDS).map(([k, label]) => {
      const items = rows.filter((r) => r.kind === k);
      return items.length ? `<h2>${label}</h2><div class="cards tpl">${items.map((t) => `<div class="card"><b class="t">${esc(t.name)}</b><span>${esc(t.description || "")}</span>
        <div class="row">${["webinar", "huong-dan"].includes(k) ? `<a class="btn sm" href="#/mau/${t.id}">Đọc</a>` : `<a class="btn sm" href="#/mau/${t.id}">Xem</a><button class="btn primary sm" data-use="${t.id}">Dùng mẫu</button>`}</div></div>`).join("")}</div>` : "";
    }).join("");
    main.addEventListener("click", (e) => { const b = e.target.closest("[data-use]"); if (b) useTemplate(Number(b.dataset.use)); });
  }
  async function templateView(id) {
    const main = shell("mau", "Đang tải…");
    const t = await must(sb.from("td_templates").select("*").eq("id", id).single());
    const c = t.content || {};
    let body = "";
    if (c.body) body = `<div class="panel doc">${esc(c.body).split(/\n{2,}/).map((p) => `<p>${p.replace(/\n/g, "<br>")}</p>`).join("")}</div>`;
    if (c.pages) body = c.pages.map((p, i) => `<h3>Bước ${i + 1}: ${esc(p.title)}</h3><div class="phone small"><div class="pv" data-i="${i}"></div></div>`).join("");
    if (c.steps) body = c.steps.map((st, i) => `<div class="panel"><b>Thư ${i + 1}</b> <span class="muted">sau ${st.delay_hours} giờ</span><p><b>${esc(st.subject)}</b></p><p class="pre">${esc(st.body)}</p></div>`).join("") + `<p class="muted">Nhãn kích hoạt gợi ý: ${esc(c.trigger_tag)}</p>`;
    if (c.rules) body = c.rules.map((r) => `<div class="panel"><b>${r.keywords.length ? esc(r.keywords.join(", ")) : "(mặc định)"}</b><p>${esc(r.reply)}</p></div>`).join("");
    main.innerHTML = `<a href="#/mau" class="muted">← Thư viện mẫu</a><div class="head"><h1>${esc(t.name)}</h1>${c.body ? `<button class="btn" id="copy">Chép nội dung</button>` : `<button class="btn primary" id="use">Dùng mẫu</button>`}</div><p class="muted">${esc(t.description || "")}</p>${body}`;
    (c.pages || []).forEach((p, i) => FunnelRender.render({ funnel: "mau", name: t.name, shop: state.ws?.name, step: i + 1, total: c.pages.length, title: p.title, blocks: p.blocks, theme: p.theme || {} }, $(`.pv[data-i="${i}"]`, main), { preview: true }));
    $("#use", main)?.addEventListener("click", () => useTemplate(t.id));
    $("#copy", main)?.addEventListener("click", async () => { await navigator.clipboard.writeText(c.body); toast("Đã chép"); });
  }
  async function useTemplate(id) {
    const t = await must(sb.from("td_templates").select("*").eq("id", id).single());
    const c = t.content || {};
    if (t.kind === "pheu") {
      const m = modal("Dùng mẫu funnel", `
        <label class="f">Tên funnel<input name="name" required value="${esc(t.name)}"></label>
        <label class="f">Đường dẫn<input name="slug" required placeholder="vd. qua-tang-tet"><small>${SITE}/go/?p=<i>đường-dẫn</i>, không trùng với ai</small></label>`,
        async (box) => {
          const slug = slugify($("[name=slug]", box).value);
          if (!slug) { toast("Đường dẫn chưa đúng", true); return false; }
          const f = await must(sb.from("td_funnels").insert({ workspace_id: W(), name: $("[name=name]", box).value.trim(), slug }).select("id").single());
          await must(sb.from("td_pages").insert(c.pages.map((p, i) => ({ workspace_id: W(), funnel_id: f.id, position: i + 1, title: p.title, blocks: p.blocks, theme: p.theme || {} }))));
          toast("Đã tạo funnel từ mẫu"); location.hash = `#/pheu/${f.id}`;
        }, "Tạo funnel");
      $("[name=name]", m).addEventListener("input", (e) => { const s = $("[name=slug]", m); if (!s.dataset.t) s.value = slugify(e.target.value); });
      $("[name=slug]", m).addEventListener("input", (e) => { e.target.dataset.t = "1"; });
    } else if (t.kind === "chuoi-email") {
      const s = await must(sb.from("td_sequences").insert({ workspace_id: W(), name: t.name, trigger_tag: c.trigger_tag || "", active: false }).select("id").single());
      await must(sb.from("td_steps").insert(c.steps.map((st, i) => ({ workspace_id: W(), sequence_id: s.id, position: i + 1, delay_hours: st.delay_hours, subject: st.subject, body: st.body }))));
      toast("Đã tạo chuỗi (đang tắt), sửa xong thì bật"); location.hash = `#/email/${s.id}`;
    } else if (t.kind === "chatbot") {
      const { count } = await sb.from("td_bot_rules").select("id", { count: "exact", head: true }).eq("workspace_id", W());
      await must(sb.from("td_bot_rules").insert(c.rules.map((r, i) => ({ workspace_id: W(), keywords: r.keywords, reply: r.reply, add_tag: r.add_tag, position: (count || 0) + i + 1, active: false }))));
      toast("Đã thêm câu trả lời (đang tắt), sửa xong thì bật"); location.hash = "#/bot";
    }
  }

  // ===== Khách thuê (chỉ anh) =====
  const PLANS = {
    "thu": ["Dùng thử", 200, 1, 50],
    "co-ban": ["Cơ bản", 2000, 3, 300],
    "chuyen-nghiep": ["Chuyên nghiệp", 10000, 10, 1000],
  };
  async function platform() {
    state.wsList = (await sb.rpc("td_nen_tang")).data || [];
    const main = shell("nen-tang", `<div class="head"><h1>Khách thuê</h1><button class="btn primary" id="new">+ Cấp tài khoản</button></div>
      <p class="muted">Mỗi khách thuê có một không gian riêng, không ai thấy dữ liệu của ai. Khách đăng nhập ở <b>${SITE}/app/</b>.</p><div id="list"></div><div id="gia"></div>`);
    const pr = (await sb.from("td_plan_prices").select("*").order("plan")).data || [];
    $("#gia", main).innerHTML = `<form class="panel" id="pf"><h3>Giá gia hạn mỗi tháng</h3><p class="muted">Khách tự gia hạn ở trang app bằng mã QR; SePay báo tiền vào là tự cộng ngày. Mỗi sáng app gửi thư nhắc khi còn 7, 3, 1 ngày và khi đã hết hạn. Gói nào chưa bật thì khách chưa thấy.</p>
      ${pr.map((p) => `<div class="row" data-plan="${esc(p.plan)}"><b style="width:140px">${esc(p.name)}</b><label class="f">Giá/tháng (đồng)<input type="number" min="0" step="10000" name="price" value="${p.price_month}"></label><label><input type="checkbox" name="on" ${p.active ? "checked" : ""}> Mở bán</label></div>`).join("")}
      <button class="btn primary">Lưu giá</button></form>`;
    $("#pf", main).addEventListener("submit", async (e) => {
      e.preventDefault();
      for (const r of e.target.querySelectorAll("[data-plan]")) {
        await must(sb.from("td_plan_prices").update({ price_month: Math.max(0, Number($("[name=price]", r).value) || 0), active: $("[name=on]", r).checked, updated_at: new Date().toISOString() }).eq("plan", r.dataset.plan));
      }
      toast("Đã lưu giá");
    });
    const live = (w) => w.status === "hoat-dong" && (!w.expires_at || new Date(w.expires_at) > new Date());
    $("#list", main).innerHTML = `<table class="tbl"><thead><tr><th>Không gian</th><th>Gói</th><th>Hạn</th><th>Dùng</th><th>Thành viên</th><th></th></tr></thead><tbody>
      ${state.wsList.map((w) => `<tr><td><b>${esc(w.name)}</b>${w.notes ? `<div class="muted">${esc(w.notes)}</div>` : ""}</td>
        <td>${esc(PLANS[w.plan]?.[0] || w.plan)}</td>
        <td>${live(w) ? (w.expires_at ? fmtDate(w.expires_at) : "Không hạn") : `<span class="pill bad">${w.status === "khoa" ? "Đang khoá" : "Hết hạn"}</span>`}</td>
        <td class="muted">${w.khach}/${w.max_contacts} khách · ${w.pheu}/${w.max_funnels} funnel</td>
        <td>${(w.members || []).map((m) => `<div>${esc(m.email)} <span class="muted">${m.role === "chu" ? "chủ" : "nhân viên"}</span></div>`).join("")}</td>
        <td class="right"><button class="btn sm" data-edit="${w.id}">Sửa</button> <button class="btn sm" data-add="${w.id}">+ Thành viên</button></td></tr>`).join("")}
      </tbody></table>`;
    const planOpts = (cur) => Object.entries(PLANS).map(([k, v]) => `<option value="${k}" ${cur === k ? "selected" : ""}>${v[0]} (${v[1]} khách, ${v[2]} funnel, ${v[3]} thư/ngày)</option>`).join("");
    $("#new", main).addEventListener("click", () => {
      const m = modal("Cấp tài khoản", `
        <label class="f">Tên không gian (tên shop)<input name="ws" required maxlength="80"></label>
        <label class="f">Email người dùng<input name="email" type="email" required></label>
        <label class="f">Họ tên<input name="name" maxlength="80"></label>
        <label class="f">Gói<select name="plan">${planOpts("thu")}</select></label>
        <label class="f">Số ngày dùng<input name="days" type="number" min="1" max="3650" value="14"></label>
        <label class="f">Ghi chú (đã chuyển khoản…)<input name="notes" maxlength="200"></label>
        <p class="muted">Nếu email chưa có tài khoản, app tạo tài khoản với mật khẩu tạm. Anh gửi mật khẩu tạm cho khách qua Zalo; lần đầu đăng nhập khách phải đổi.</p>`,
        async (box) => {
          const v = (n) => $(`[name=${n}]`, box).value.trim();
          try {
            const r = await fn("tao-khach", { ws_name: v("ws"), email: v("email"), name: v("name"), plan: v("plan"), days: Number(v("days")), notes: v("notes"), limits: PLANS[v("plan")] });
            showCreated(r);
          } catch (err) { toast(err.message, true); return false; }
        }, "Cấp tài khoản");
    });
    main.addEventListener("click", (e) => {
      const ed = e.target.closest("[data-edit]"), ad = e.target.closest("[data-add]");
      if (ed) editWs(state.wsList.find((w) => w.id === Number(ed.dataset.edit)), planOpts);
      if (ad) modal("Thêm thành viên", `
        <label class="f">Email<input name="email" type="email" required></label>
        <label class="f">Họ tên<input name="name" maxlength="80"></label>
        <label class="f">Vai trò<select name="role"><option value="nhan-vien">Nhân viên của shop</option><option value="chu">Chủ shop</option></select></label>`,
        async (box) => {
          const v = (n) => $(`[name=${n}]`, box).value.trim();
          try { showCreated(await fn("them-thanh-vien", { workspace_id: Number(ad.dataset.add), email: v("email"), name: v("name"), role: v("role") })); }
          catch (err) { toast(err.message, true); return false; }
        }, "Thêm");
    });
  }
  function showCreated(r) {
    const login = `${SITE}/app/`;
    modal("Đã cấp tài khoản", r.temp_password
      ? `<p>Gửi khách qua Zalo:</p><pre class="copy">Đăng nhập: ${esc(login)}\nEmail: ${esc(r.email)}\nMật khẩu tạm: ${esc(r.temp_password)}\nLần đầu vào, bạn đặt mật khẩu mới.</pre><p class="muted">Mật khẩu tạm chỉ hiện một lần này.</p>`
      : `<p>${esc(r.email)} đã có tài khoản sẵn, giờ đã được thêm vào không gian. Khách đăng nhập ở ${esc(login)} bằng mật khẩu đang dùng.</p>`,
      async () => { route(); }, "Xong");
  }
  function editWs(w, planOpts) {
    const exp = w.expires_at ? new Date(w.expires_at).toISOString().slice(0, 10) : "";
    modal("Sửa không gian", `
      <label class="f">Tên<input name="name" value="${esc(w.name)}" required></label>
      <label class="f">Gói<select name="plan">${planOpts(w.plan)}<option value="${esc(w.plan)}" ${PLANS[w.plan] ? "" : "selected"}>${esc(w.plan)}</option></select></label>
      <div class="row"><label class="f">Khách tối đa<input name="mc" type="number" value="${w.max_contacts}"></label>
        <label class="f">Funnel tối đa<input name="mf" type="number" value="${w.max_funnels}"></label>
        <label class="f">Thư/ngày<input name="me" type="number" value="${w.max_emails_day}"></label></div>
      <label class="f">Hết hạn ngày (để trống = không hạn)<input name="exp" type="date" value="${exp}"></label>
      <label class="f">Trạng thái<select name="status"><option value="hoat-dong" ${w.status === "hoat-dong" ? "selected" : ""}>Hoạt động</option><option value="khoa" ${w.status === "khoa" ? "selected" : ""}>Khoá</option></select></label>
      <label class="chk"><input type="checkbox" name="mail" ${w.can_send_mail ? "checked" : ""}> Cho gửi email (khi đã có nguồn gửi thư)</label>
      <label class="f">Ghi chú<input name="notes" value="${esc(w.notes || "")}"></label>`,
      async (box) => {
        const v = (n) => $(`[name=${n}]`, box);
        await must(sb.from("td_workspaces").update({
          name: v("name").value.trim(), plan: v("plan").value, max_contacts: Number(v("mc").value), max_funnels: Number(v("mf").value),
          max_emails_day: Number(v("me").value), expires_at: v("exp").value ? new Date(v("exp").value + "T23:59:59+07:00").toISOString() : null,
          status: v("status").value, can_send_mail: v("mail").checked, notes: v("notes").value.trim() || null,
        }).eq("id", w.id));
        toast("Đã lưu"); route();
      });
  }

  // ===== Trợ lý hỗ trợ: nút Trợ giúp nổi, có ở mọi màn hình =====
  async function helpFn(kind, body = {}) {
    const { data: s } = await sb.auth.getSession();
    const r = await fetch(SB_URL + "/functions/v1/tro-ly", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + (s.session?.access_token || "") },
      body: JSON.stringify({ kind, workspace_id: W(), ...body }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || "Lỗi " + r.status);
    return j;
  }
  const nl = (t) => esc(t).replace(/\n/g, "<br>");
  async function helpWidget() {
    if ($("#hw")) return;
    const el = document.createElement("div");
    el.id = "hw";
    el.innerHTML = `<button type="button" class="hw-btn" id="hwBtn" aria-expanded="false" aria-controls="hwBox"><b>?</b><span>Trợ giúp</span><i id="hwDot" hidden></i></button>
      <div class="hw-box" id="hwBox" role="dialog" aria-label="Trợ giúp" hidden>
        <div class="hw-head"><b>Trợ giúp</b><button type="button" class="icon" id="hwX" aria-label="Đóng">✕</button></div>
        <div class="hw-msgs" id="hwMsgs" aria-live="polite"><div class="bub"><div>Bạn đang vướng chỗ nào? Cứ hỏi bằng lời của bạn, ví dụ: "khách chuyển tiền rồi thì làm gì tiếp?"</div></div></div>
        <form class="hw-form" id="hwForm"><input name="q" maxlength="500" autocomplete="off" placeholder="Nhập câu hỏi…" aria-label="Câu hỏi" required><button class="btn primary">Hỏi</button></form>
      </div>`;
    document.body.appendChild(el);
    const box = $("#hwBox"), msgs = $("#hwMsgs"), f = $("#hwForm");
    let truoc = "", loaded = false;
    const add = (html, out = false) => {
      const d = document.createElement("div"); d.className = "bub" + (out ? " out" : ""); d.innerHTML = html;
      msgs.appendChild(d); msgs.scrollTop = msgs.scrollHeight; return d;
    };
    const askBtn = (id, label = "Chuyển cho người hỗ trợ") => `<button type="button" class="btn sm" data-chuyen="${id}">${label}</button>`;
    const answer = (id, a) => add(`<div><b>${esc(a.question)}</b><p>${nl(a.answer)}</p><div class="row">${/^#\//.test(a.link || "") ? `<a class="btn sm" href="${esc(a.link)}">Mở mục này</a>` : ""}${askBtn(id, "Chưa đúng ý, hỏi người hỗ trợ")}</div></div>`);
    // Câu người hỗ trợ đã trả lời (hiện một lần khi mở khung)
    const news = async () => (await sb.from("td_help_chats").select("id, question, reply").eq("user_id", state.uid).not("reply", "is", null).is("seen_at", null).order("id").limit(10)).data || [];
    if ((await news()).length) $("#hwDot").hidden = false;
    const toggle = async (open) => {
      box.hidden = !open; $("#hwBtn").setAttribute("aria-expanded", String(open));
      if (!open) return;
      f.q.focus();
      if (loaded) return; loaded = true;
      const n = await news();
      n.forEach((x) => add(`<div><span class="muted">Trả lời câu "${esc(x.question)}"</span><p>${nl(x.reply)}</p></div>`));
      if (n.length) { await sb.rpc("td_help_seen"); $("#hwDot").hidden = true; }
    };
    $("#hwBtn").addEventListener("click", () => toggle(box.hidden));
    $("#hwX").addEventListener("click", () => { toggle(false); $("#hwBtn").focus(); });
    box.addEventListener("keydown", (e) => { if (e.key === "Escape") { toggle(false); $("#hwBtn").focus(); } });
    f.addEventListener("submit", async (e) => {
      e.preventDefault();
      const q = f.q.value.trim(), btn = $("button", f); if (!q || btn.disabled) return;
      add(`<div>${esc(q)}</div>`, true); f.q.value = ""; btn.disabled = true;
      const wait = add(`<div class="muted">Đang tìm…</div>`);
      try {
        const r = await helpFn("hoi", { text: q, truoc });
        wait.remove(); truoc = q;
        if (r.kieu === "tra-loi") answer(r.id, r.tra_loi);
        else if (r.kieu === "goi-y") add(`<div><p>Có phải bạn muốn hỏi:</p><div class="hw-opts">${r.goi_y.map((g) => `<button type="button" class="btn sm" data-chon="${r.id}" data-h="${g.id}">${esc(g.question)}</button>`).join("")}${askBtn(r.id, "Không phải, hỏi người hỗ trợ")}</div></div>`);
        else add(`<div><p>Câu này tôi chưa có sẵn câu trả lời. Bạn thử hỏi cách khác, hoặc chuyển cho người hỗ trợ.</p>${askBtn(r.id)}</div>`);
      } catch (err) { wait.remove(); f.q.value = q; add(`<div class="err">${esc(err.message)}</div>`); }
      btn.disabled = false; f.q.focus();
    });
    msgs.addEventListener("click", async (e) => {
      const c = e.target.closest("[data-chon]"), h = e.target.closest("[data-chuyen]");
      if (c) {
        c.disabled = true;
        try { answer(c.dataset.chon, (await helpFn("chon", { id: Number(c.dataset.chon), help_id: Number(c.dataset.h) })).tra_loi); }
        catch (err) { toast(err.message, true); }
        c.disabled = false;
      } else if (h) {
        const id = h.dataset.chuyen;
        if ($(`form[data-note="${id}"]`, msgs)) return $(`form[data-note="${id}"] textarea`, msgs).focus();
        const d = add(`<form data-note="${id}"><label class="f">Nói thêm để người hỗ trợ hiểu đúng (không bắt buộc)<textarea rows="3" maxlength="1500" placeholder="Bạn đang làm gì, thấy báo lỗi gì…"></textarea></label><button class="btn primary sm">Gửi cho người hỗ trợ</button></form>`);
        $("textarea", d).focus();
        $("form", d).addEventListener("submit", async (ev) => {
          ev.preventDefault(); const b = $("button", d); b.disabled = true;
          try { await helpFn("chuyen", { id: Number(id), note: $("textarea", d).value }); d.innerHTML = `<div>Đã gửi. Câu trả lời sẽ hiện ở đây và được gửi vào email đăng nhập của bạn.</div>`; $$(`[data-chuyen="${id}"]`, msgs).forEach((x) => x.remove()); }
          catch (err) { toast(err.message, true); b.disabled = false; }
        });
      }
    });
  }

  // ===== Hỗ trợ khách (chỉ anh): trả lời câu đang chờ, dạy trợ lý, sửa bộ câu trả lời =====
  async function supportDesk() {
    const tab = new URLSearchParams(location.hash.split("?")[1] || "").get("tab") || "cho";
    const TABS = [["cho", "Đang chờ anh"], ["day", "Trợ lý chưa chắc"], ["bo", "Bộ câu trả lời"], ["xong", "Đã trả lời"]];
    const main = shell("ho-tro", `<div class="head"><h1>Hỗ trợ khách</h1>${tab === "bo" ? `<button class="btn primary" id="new">+ Câu trả lời</button>` : ""}</div>
      <div class="chips">${TABS.map(([k, t]) => `<a class="chip ${tab === k ? "on" : ""}" href="#/ho-tro${k === "cho" ? "" : "?tab=" + k}">${t}</a>`).join("")}</div><div id="list">Đang tải…</div>`);
    const list = $("#list", main);
    const helps = await must(sb.from("td_help").select("*").is("deleted_at", null).order("position").order("id"));
    const wname = (id) => state.wsList.find((w) => w.id === id)?.name || "Shop " + id;
    const edit = (h) => {
      const m = modal(h ? "Sửa câu trả lời" : "Câu trả lời mới", `<label class="f">Câu hỏi<input name="question" required maxlength="200" value="${esc(h?.question || "")}"></label>
        <label class="f">Cách hỏi khác, mỗi dòng một câu (càng nhiều cách nói, trợ lý càng dễ nhận ra)<textarea name="phrases" rows="5">${esc((h?.phrases || []).join("\n"))}</textarea></label>
        <label class="f">Trả lời<textarea name="answer" rows="6" required maxlength="3000">${esc(h?.answer || "")}</textarea></label>
        <label class="f">Nút "Mở mục này" dẫn tới (vd. #/don, để trống là không có nút)<input name="link" maxlength="60" pattern="#\\/[a-z0-9\\-\\/]*" value="${esc(h?.link || "")}"></label>
        ${h ? `<p><button type="button" class="btn sm danger" data-del>Xoá câu này</button></p>` : ""}`, async (md) => {
        const v = (n) => $(`[name=${n}]`, md).value.trim();
        const row = { question: v("question"), phrases: v("phrases").split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 60), answer: v("answer"), link: v("link") || null, updated_at: new Date().toISOString() };
        await must(h ? sb.from("td_help").update(row).eq("id", h.id) : sb.from("td_help").insert({ ...row, position: helps.length + 1 }));
        toast("Đã lưu"); route();
      });
      $("[data-del]", m)?.addEventListener("click", async () => {
        if (!confirm("Bỏ câu trả lời này vào Thùng rác?")) return;
        await must(sb.from("td_help").update({ deleted_at: new Date().toISOString() }).eq("id", h.id)); m.remove(); toast("Đã bỏ vào thùng rác"); route();
      });
    };
    if (tab === "bo") {
      const gone = (await sb.from("td_help").select("id, question").not("deleted_at", "is", null).order("deleted_at", { ascending: false }).limit(50)).data || [];
      list.innerHTML = `<p class="muted">Trợ lý chỉ trả lời bằng những câu ở đây, không tự nghĩ ra. Dùng chung cho mọi shop.</p>
        <table class="tbl"><tbody>${helps.map((h) => `<tr><td><b>${esc(h.question)}</b><div class="muted">${esc(h.answer.slice(0, 140))}${h.answer.length > 140 ? "…" : ""}</div></td><td class="muted">${h.phrases.length} cách hỏi</td><td class="right"><button class="btn sm" data-e="${h.id}">Sửa</button></td></tr>`).join("")}</tbody></table>
        ${gone.length ? `<h3>Đã xoá</h3><table class="tbl"><tbody>${gone.map((h) => `<tr><td>${esc(h.question)}</td><td class="right"><button class="btn sm" data-r="${h.id}">Khôi phục</button></td></tr>`).join("")}</tbody></table>` : ""}`;
      $("#new", main).addEventListener("click", () => edit(null));
      list.addEventListener("click", async (e) => {
        const b = e.target.closest("button"); if (!b) return;
        if (b.dataset.e) edit(helps.find((h) => h.id === Number(b.dataset.e)));
        if (b.dataset.r) { await must(sb.from("td_help").update({ deleted_at: null }).eq("id", Number(b.dataset.r))); toast("Đã khôi phục"); route(); }
      });
      return;
    }
    let q = sb.from("td_help_chats").select("*");
    q = tab === "cho" ? q.eq("status", "cho").order("id") : tab === "xong" ? q.eq("status", "xong").order("replied_at", { ascending: false }) : q.neq("kind", "tra-loi").is("reviewed_at", null).order("id", { ascending: false });
    const rows = await must(q.limit(100));
    const opts = (id) => `<option value="">Chọn câu trả lời đúng…</option>` + helps.map((h) => `<option value="${h.id}" ${h.id === id ? "selected" : ""}>${esc(h.question)}</option>`).join("");
    const empty = { cho: "Không có câu nào đang chờ anh.", xong: "Chưa trả lời câu nào.", day: "Không có câu nào cần dạy thêm." }[tab];
    list.innerHTML = (tab === "day" ? `<p class="muted">Những câu trợ lý phải hỏi lại hoặc không trả lời được. Chọn câu trả lời đúng rồi bấm "Dạy": lần sau khách hỏi như vậy là trợ lý hiểu.</p>` : "")
      + (rows.map((c) => `<div class="panel" data-c="${c.id}"><p class="muted">${esc(wname(c.workspace_id))} · ${fmtDate(c.created_at)}</p><p><b>${esc(c.question)}</b></p>${c.note ? `<p>${nl(c.note)}</p>` : ""}
        ${tab === "cho" ? `<label class="f">Trả lời khách<textarea rows="4" maxlength="4000"></textarea></label><button class="btn primary" data-dap>Gửi trả lời</button>`
        : tab === "xong" ? `<p class="out">${nl(c.reply || "")}</p><p class="muted">${c.seen_at ? "Khách đã đọc trong app" : "Khách chưa đọc trong app"}</p>`
        : `<div class="row"><label class="f grow">Câu trả lời đúng<select>${opts(c.help_id)}</select></label><button class="btn primary" data-day>Dạy</button><button class="btn" data-bo>Bỏ qua</button></div>`}</div>`).join("") || `<div class="empty">${empty}</div>`);
    list.addEventListener("click", async (e) => {
      const b = e.target.closest("button"), p = b?.closest("[data-c]"); if (!p) return;
      const c = rows.find((x) => x.id === Number(p.dataset.c));
      b.disabled = true;
      try {
        if ("dap" in b.dataset) {
          const reply = $("textarea", p).value.trim(); if (!reply) { b.disabled = false; return toast("Cần nội dung trả lời", true); }
          const r = await helpFn("dap", { id: c.id, reply }); toast(r.sent ? "Đã trả lời và gửi email cho khách" : "Đã lưu; email chưa gửi được, khách vẫn thấy trong app");
        } else {
          if ("day" in b.dataset) {
            const h = helps.find((x) => x.id === Number($("select", p).value)); if (!h) { b.disabled = false; return toast("Chọn câu trả lời đúng trước", true); }
            h.phrases = [...new Set([...h.phrases, c.question])];
            await must(sb.from("td_help").update({ phrases: h.phrases, updated_at: new Date().toISOString() }).eq("id", h.id)); toast("Trợ lý đã nhớ cách hỏi này");
          }
          await must(sb.from("td_help_chats").update({ reviewed_at: new Date().toISOString() }).eq("id", c.id));
        }
        p.remove(); if (!$("[data-c]", list)) route();
      } catch (err) { b.disabled = false; toast(err.message, true); }
    });
  }

  // ===== Hướng dẫn =====
  // Nội dung ở huong-dan.js
  async function guide() { shell("huong-dan", window.HUONG_DAN_APP(MODE !== "app" && state.ws?.plan === "chu-nen-tang")); }

  boot();
})();
