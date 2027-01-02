/*
 * Vẽ một bước của phễu từ dữ liệu khối (blocks). Dùng chung cho trang khách (/go/) và khung xem trước trong /admin/tu-dong/.
 * Không nhận HTML tự do: mọi chữ đều được thoát (escape) để không ai chèn mã vào trang.
 */
(function (g) {
  "use strict";
  // Mã cộng tác viên (?ref=MÃ): nhớ 30 ngày cho từng phễu, gửi kèm khi khách đăng ký hoặc đặt hàng
  function refCode(slug) {
    try {
      const k = "td-ref-" + slug, now = Date.now();
      const q = (new URLSearchParams(location.search).get("ref") || "").toUpperCase();
      if (/^[A-Z0-9_-]{2,30}$/.test(q)) { localStorage.setItem(k, JSON.stringify({ c: q, t: now })); return q; }
      const v = JSON.parse(localStorage.getItem(k) || "null");
      return v && now - v.t < 30 * 86400000 ? v.c : "";
    } catch (_) { return ""; }
  }
  const SB_URL = "https://gncrtwkdjihtwyfnudxw.supabase.co";
  const SB_ANON = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImduY3J0d2tkamlodHd5Zm51ZHh3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYxMDc1MjcsImV4cCI6MjExMTY4MzUyN30.db7Cbd3BjPvZ2wIsCGtsZ8mW-HIe3nKZZbI1KD1nWcw"; // khoá công khai, quyền do RLS giữ
  const FN = SB_URL + "/functions/v1/tu-dong";
  const FN_DON = SB_URL + "/functions/v1/don-hang"; // nhận đơn hàng vật lý
  const FN_TRIAL = SB_URL + "/functions/v1/dung-thu";

  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const safeUrl = (u) => {
    const s = String(u ?? "").trim();
    return /^https?:\/\//i.test(s) || /^\/(?!\/)/.test(s) || /^(tel|mailto):/i.test(s) ? s : "";
  };
  const color = (c, d) => (/^#[0-9a-f]{3,8}$/i.test(String(c || "")) ? c : d);
  const para = (t) =>
    String(t ?? "").split(/\n{2,}/).map((p) => "<p>" + esc(p).replace(/\n/g, "<br>")
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/(https?:\/\/[^\s<]+)/g, (m) => `<a href="${m}" target="_blank" rel="noopener">${m}</a>`) + "</p>").join("");
  const ytId = (u) => {
    const m = String(u || "").match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/);
    return m ? m[1] : "";
  };
  const align = (a) => (["left", "center", "right"].includes(a) ? a : "center");

  const FIELD = {
    name: { label: "Họ tên", type: "text", auto: "name" },
    email: { label: "Email", type: "email", auto: "email" },
    phone: { label: "Số điện thoại", type: "tel", auto: "tel" },
  };

  const vnd = (n) => (Math.round(Number(n) || 0)).toLocaleString("vi-VN") + "đ";
  const BANK_OK = /^[A-Za-z0-9]{2,20}$/, ACC_OK = /^[0-9A-Za-z]{4,30}$/;
  // Ảnh mã QR chuyển khoản theo chuẩn VietQR (img.vietqr.io, miễn phí). Số tiền và nội dung điền sẵn.
  const qrUrl = (p, amount, code) => BANK_OK.test(p.bank_id) && ACC_OK.test(p.account)
    ? `https://img.vietqr.io/image/${encodeURIComponent(p.bank_id)}-${encodeURIComponent(p.account)}-compact2.png?amount=${Math.round(amount)}&addInfo=${encodeURIComponent(code)}&accountName=${encodeURIComponent(p.holder || "")}`
    : "";

  function block(b, ctx, idx) {
    const a = align(b.align);
    switch (b.type) {
      case "heading": {
        const lv = [1, 2, 3].includes(Number(b.size)) ? Number(b.size) : 1;
        return `<h${lv} class="fb-h" style="text-align:${a}">${esc(b.text)}</h${lv}>`;
      }
      case "text":
        return `<div class="fb-text" style="text-align:${a}">${para(b.text)}</div>`;
      case "image": {
        const src = safeUrl(b.url);
        if (!src) return ctx.preview ? `<div class="fb-empty">Ảnh: chưa có đường dẫn</div>` : "";
        const img = `<img class="fb-img" src="${esc(src)}" alt="${esc(b.alt)}" loading="lazy">`;
        const link = safeUrl(b.link);
        return `<div class="fb-imgwrap">${link ? `<a href="${esc(link)}">${img}</a>` : img}</div>`;
      }
      case "cot": { // ảnh một bên, chữ và nút một bên; khung hẹp thì ảnh lên trên
        const src = safeUrl(b.url), con = (x) => block(x, ctx, idx);
        const img = src ? `<img class="fb-img" src="${esc(src)}" alt="${esc(b.alt)}" loading="lazy">` : ctx.preview ? `<div class="fb-empty">Ảnh: chưa có</div>` : "";
        const chu = (b.title ? con({ type: "heading", size: 2, text: b.title, align: "left" }) : "") + (b.text ? con({ type: "text", text: b.text, align: "left" }) : "") + (b.label ? con({ type: "button", label: b.label, action: b.action, link: b.link, align: "left" }) : "");
        return `<div class="fb-cot"><div class="fb-cot-in${b.side === "phai" ? " phai" : ""}${img ? "" : " mot"}">${img ? `<div class="fb-cot-anh">${img}</div>` : ""}<div>${chu}</div></div></div>`;
      }
      case "video": {
        const id = ytId(b.url);
        if (!id) return ctx.preview ? `<div class="fb-empty">Video: dán link YouTube</div>` : "";
        return `<div class="fb-video"><iframe src="https://www.youtube-nocookie.com/embed/${id}" title="${esc(b.title || "Video")}" loading="lazy" allow="accelerometer; encrypted-media; picture-in-picture" allowfullscreen></iframe></div>`;
      }
      case "list":
        return `<ul class="fb-list">${(b.items || []).filter(Boolean).map((i) => `<li>${esc(i)}</li>`).join("")}</ul>`;
      case "price":
        return `<div class="fb-price" style="text-align:${a}">${b.old ? `<s>${esc(b.old)}</s>` : ""}<b>${esc(b.now)}</b>${b.note ? `<small>${esc(b.note)}</small>` : ""}</div>`;
      case "button": {
        const href = b.action === "next" ? ctx.stepUrl(1 + skipN(b.skip)) : safeUrl(b.link);
        const bg = color(b.color, ctx.accent);
        return `<div class="fb-btnwrap" style="text-align:${a}"><a class="fb-btn" href="${esc(href || "#")}" ${b.action !== "next" && /^https?:/i.test(href || "") ? 'target="_blank" rel="noopener"' : ""} style="background:${bg}">${esc(b.label || "Bấm vào đây")}</a></div>`;
      }
      case "countdown": {
        const until = Date.parse(b.until || "");
        if (!until) return ctx.preview ? `<div class="fb-empty">Đếm ngược: chưa chọn giờ</div>` : "";
        return `<div class="fb-count" data-until="${until}" style="text-align:${a}">${b.label ? `<div class="fb-count-label">${esc(b.label)}</div>` : ""}<div class="fb-count-time">--:--:--</div></div>`;
      }
      case "form": {
        const fields = (b.fields && b.fields.length ? b.fields : ["name", "email"]).filter((f) => FIELD[f]);
        const needConsent = fields.includes("email");
        return `<form class="fb-form" novalidate data-after="${b.after === "next" ? "next" : "message"}" data-msg="${esc(b.message || "Cảm ơn bạn! Kiểm tra hộp thư để xác nhận nhé.")}">
          ${b.title ? `<div class="fb-form-title">${esc(b.title)}</div>` : ""}
          ${fields.map((f) => `<label class="fb-field"><span>${FIELD[f].label}</span><input name="${f}" type="${FIELD[f].type}" autocomplete="${FIELD[f].auto}" ${f === "name" ? 'maxlength="80"' : ""}></label>`).join("")}
          ${needConsent ? `<label class="fb-consent"><input type="checkbox" name="consent" checked> <span>${esc(b.consent || ctx.consent)}</span></label>` : ""}
          <input class="fb-hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
          <button type="submit" class="fb-btn" style="background:${color(b.color, ctx.accent)}">${esc(b.button || "Gửi")}</button>
          <div class="fb-form-msg" role="status"></div>
        </form>`;
      }
      case "features": {
        const it = (b.items || []).map((l) => String(l).split("|").map((x) => x.trim())).filter((p) => p[0]);
        if (!it.length) return ctx.preview ? `<div class="fb-empty">Lợi ích dạng thẻ: chưa có dòng nào</div>` : "";
        return `<div class="fb-feat">${it.map((p) => {
          const icon = p.length >= 2 && Array.from(p[0]).length <= 2;
          const t = icon ? p[1] : p[0], d = (icon ? p.slice(2) : p.slice(1)).join(" | ");
          return `<div class="fb-feat-i"><div class="fb-feat-ic">${esc(icon ? p[0] : "✦")}</div><b>${esc(t || "")}</b>${d ? `<p>${esc(d)}</p>` : ""}</div>`;
        }).join("")}</div>`;
      }
      case "faq": {
        const qa = (b.items || []).map((l) => String(l).split("|")).filter((p) => p[0] && p[0].trim() && p.slice(1).join("|").trim());
        if (!qa.length) return ctx.preview ? `<div class="fb-empty">Câu hỏi thường gặp: mỗi dòng dạng Câu hỏi | Trả lời</div>` : "";
        return `<div class="fb-faq">${b.title ? `<h2 class="fb-h" style="text-align:${a}">${esc(b.title)}</h2>` : ""}${qa.map((p) => `<details><summary>${esc(p[0].trim())}</summary><div>${para(p.slice(1).join("|").trim())}</div></details>`).join("")}</div>`;
      }
      case "pricing": {
        const plans = (b.items || []).map((l) => String(l).split("|").map((x) => x.trim())).filter((p) => p[0] && p[1]);
        if (!plans.length) return ctx.preview ? `<div class="fb-empty">Bảng giá: mỗi dòng dạng Tên gói | Giá | Ý 1; Ý 2; Ý 3</div>` : "";
        const href = b.action === "next" ? ctx.nextUrl : b.action === "trial" ? "#dung-thu" : safeUrl(b.link);
        const hot = Math.round(Number(b.highlight) || 0);
        return `<div class="fb-plans">${plans.map((p, i) => `<div class="fb-plan${hot === i + 1 ? " hot" : ""}"><div class="fb-plan-n">${esc(p[0])}</div><div class="fb-plan-p">${esc(p[1])}</div>${p[2] ? `<ul class="fb-list">${p[2].split(";").map((x) => x.trim()).filter(Boolean).map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}<a class="fb-btn" href="${esc(href || "#")}" style="background:${color(b.color, ctx.accent)}">${esc(b.button || "Chọn gói này")}</a></div>`).join("")}</div>`;
      }
      case "sticky":
        return "";
      case "trial":
        // Tự đăng ký dùng thử app (chỉ trang của chủ nền tảng): điền email là có tài khoản, không cần hẹn gọi
        return `<form class="fb-form fb-trial" novalidate data-msg="${esc(b.message || "Xong rồi! Mình đã gửi thư tới email của bạn. Bấm nút trong thư để đặt mật khẩu và vào dùng ngay (xem cả mục Quảng cáo hoặc Spam nếu chưa thấy).")}">
          ${b.title ? `<div class="fb-form-title">${esc(b.title)}</div>` : ""}
          <label class="fb-field"><span>Họ tên</span><input name="name" type="text" autocomplete="name" maxlength="80"></label>
          <label class="fb-field"><span>Email</span><input name="email" type="email" autocomplete="email"></label>
          <input class="fb-hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
          <button type="submit" class="fb-btn" style="background:${color(b.color, ctx.accent)}">${esc(b.button || "Bắt đầu dùng thử miễn phí")}</button>
          <div class="fb-form-msg" role="status"></div>
        </form>`;
      case "order": {
        const price = Math.round(Number(b.price) || 0);
        const bump = Math.round(Number(b.bump_price) || 0);
        const fee = Math.max(0, Math.round(Number(b.ship_fee) || 0));
        return `<form class="fb-form fb-order" novalidate ${b.provision ? 'data-need-email="1"' : ""} data-block="${idx}" data-price="${price}" data-bump="${bump}" data-fee="${fee}" data-msg="${esc(b.message || "")}" data-upsell="${esc(b.upsell_text || "")}" data-skip="${skipN(b.upsell_skip)}">
          ${b.title ? `<div class="fb-form-title">${esc(b.title)}</div>` : ""}
          <div class="fb-order-item"><span>${esc(b.product || "Sản phẩm")}</span><span>${b.old_price ? `<s>${esc(vnd(b.old_price))}</s> ` : ""}<b>${vnd(price)}</b></span></div>
          ${b.allow_qty ? `<label class="fb-field fb-qty"><span>Số lượng</span><input name="qty" type="number" min="1" max="99" value="1" inputmode="numeric"></label>` : ""}
          <div class="fb-gop" hidden></div>
          <div class="fb-who">
          <label class="fb-field"><span>Họ tên</span><input name="name" type="text" autocomplete="name" maxlength="80"></label>
          <label class="fb-field"><span>Số điện thoại</span><input name="phone" type="tel" autocomplete="tel"></label>
          <label class="fb-field"><span>${b.provision ? "Email (để nhận tài khoản)" : "Email (để nhận xác nhận đơn và mã vận đơn)"}</span><input name="email" type="email" autocomplete="email"></label>
          ${b.need_address || b.cod ? `<label class="fb-field"><span>Địa chỉ nhận hàng</span><input name="address" type="text" autocomplete="street-address" maxlength="300"></label>` : ""}
          <label class="fb-field"><span>Ghi chú (không bắt buộc)</span><input name="note" type="text" maxlength="500"></label>
          </div>
          ${bump > 0 ? `<label class="fb-bump"><input type="checkbox" name="bump"> <span><b>Thêm ${esc(b.bump_product || "món kèm")} (${vnd(bump)})</b>${b.bump_text ? ` ${esc(b.bump_text)}` : ""}</span></label>` : ""}
          <div class="fb-who">
          ${b.allow_coupon ? `<label class="fb-field"><span>Mã giảm giá (nếu có)</span><input name="coupon" type="text" maxlength="40" autocomplete="off"></label>` : ""}
          ${b.cod && !b.provision ? `<div class="fb-pm" role="radiogroup" aria-label="Cách trả tiền"><label><input type="radio" name="pay" value="ck" checked> <span>Chuyển khoản, quét mã QR</span></label><label><input type="radio" name="pay" value="cod"> <span>Trả tiền khi nhận hàng</span></label></div>` : ""}
          <label class="fb-consent"><input type="checkbox" name="consent" checked> <span>${esc(b.consent || ctx.consent)}</span></label>
          ${fee ? `<div class="fb-ship"><span>Phí giao hàng</span><span>${vnd(fee)}</span></div>` : ""}
          </div>
          <input class="fb-hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
          <div class="fb-order-total"><span>Tổng:</span> <b>${vnd(price + fee)}</b></div>
          <button type="submit" class="fb-btn" style="background:${color(b.color, ctx.accent)}">${esc(b.button || "Đặt hàng")}</button>
          <div class="fb-form-msg" role="status"></div>
        </form>`;
      }
      case "spacer":
        return `<div style="height:${Math.min(200, Math.max(4, Number(b.h) || 24))}px"></div>`;
      default:
        return "";
    }
  }

  // Kiểu giao diện có sẵn: màu nền, chữ, màu nhấn, màu khối tối. Anh chỉ cần chọn một kiểu, có thể đổi riêng màu nhấn.
  const LOOKS = {
    xanh: { bg: "#f6faf4", fg: "#1d2a1f", accent: "#1f7a3a", dark: "#14301c" },
    toi: { bg: "#0f1512", fg: "#eef3ee", accent: "#f2b84b", dark: "#080c0a" },
    am: { bg: "#fff8ef", fg: "#33261b", accent: "#c2551d", dark: "#3a1d0d" },
  };
  const BGS = ["nhat", "mau", "toi", "anh"];
  const cssUrl = (u) => String(u).replace(/["'()\\\s]/g, (c) => ({ '"': "%22", "'": "%27", "(": "%28", ")": "%29", "\\": "%5C", " ": "%20" })[c]);
  // Gom các khối liền nhau cùng kiểu nền thành một dải. Trang chưa chọn nền nào mà mở đầu bằng tiêu đề thì phần đầu (tới form/đặt hàng đầu tiên) tự thành dải nổi bật.
  function sections(blocks) {
    const list = blocks.map((b, i) => ({ b, i, bg: BGS.includes(b.bg) ? b.bg : "", img: b.bg === "anh" ? safeUrl(b.bgimg) : "" }));
    list.splice(0, list.length, ...list.filter((x) => x.b.type !== "sticky"));
    if (list.length && list[0].b.type === "heading" && !list.some((x) => x.bg)) {
      for (const x of list) { if (x.b.type === "form" || x.b.type === "order") break; x.bg = "hero"; }
    }
    const out = [];
    for (const x of list) {
      const last = out[out.length - 1];
      if (last && last.bg === x.bg && last.img === x.img) last.items.push(x); else out.push({ bg: x.bg, img: x.img, items: [x] });
    }
    return out;
  }

  // Thanh Zalo / gọi điện dính đáy màn hình: đặt ngoài các dải để dính được suốt trang
  function stickyBar(blocks) {
    const b = blocks.find((x) => x.type === "sticky");
    if (!b) return "";
    const z = String(b.zalo || "").replace(/\D/g, ""), ph = String(b.phone || "").replace(/[^\d+]/g, "");
    const btns = [z ? `<a class="fb-btn" href="https://zalo.me/${z}" target="_blank" rel="noopener">${esc(b.label || "Nhắn Zalo")}</a>` : "", ph ? `<a class="fb-btn fb-btn-alt" href="tel:${esc(ph)}">${esc(b.call_label || "Gọi ngay")}</a>` : ""].join("");
    return btns ? `<div class="fb-sticky">${btns}</div>` : "";
  }

  // Chế độ trình dựng (chỉ trong /admin): mỗi khối bọc trong .fb-blk để chọn và thả được; thanh dính đáy chỉ hiện chỗ giữ chỗ
  const stickyPh = (blocks) => blocks.map((b, i) => (b.type === "sticky" ? `<div class="fb-blk" data-bi="${i}"><div class="fb-empty">📌 Thanh Zalo / gọi điện dính đáy màn hình (hiện ở cuối trang khách xem)</div></div>` : "")).join("");
  // Đi tới n bước nữa trong phễu (không vượt quá bước cuối). skip: số bước bỏ qua, vd. khách đã nhận ưu đãi thì bỏ qua trang ưu đãi nhẹ hơn
  const skipN = (v) => Math.max(0, Math.min(5, Math.round(Number(v) || 0)));
  const stepUrl = (data, n) => (data.step < data.total ? `?p=${encodeURIComponent(data.funnel)}&b=${Math.min(data.total, Number(data.step) + n)}` : "#");
  // Khách điền một lần, các bước sau của cùng phễu điền sẵn (chỉ trong tab đang mở, đóng tab là hết)
  const KH = ["name", "phone", "email", "address"];
  function keepWho(slug, p) { try { const o = {}; KH.forEach((k) => { if (p[k]) o[k] = p[k]; }); sessionStorage.setItem("td-kh-" + slug, JSON.stringify(o)); } catch (_) { /* không nhớ được thì khách tự điền */ } }
  function fillWho(slug, root) {
    try { const o = JSON.parse(sessionStorage.getItem("td-kh-" + slug) || "{}"); root.querySelectorAll(".fb-form").forEach((f) => KH.forEach((k) => { const el = f.elements[k]; if (el && !el.value && o[k]) el.value = o[k]; })); } catch (_) { /* bỏ qua */ }
  }
  // Đơn vừa đặt trong tab này: bước sau nhận ưu đãi thì cộng vào đơn đó, không điền lại; và luôn có đường xem lại mã thanh toán
  const DON = "td-don-";
  function keepDon(slug, j, step) { try { const o = getDon(slug); sessionStorage.setItem(DON + slug, JSON.stringify({ t: j.token, code: j.code, step: Math.min(step, o?.t === j.token ? o.step : step) })); } catch (_) { /* không nhớ được thì khách điền lại */ } }
  function getDon(slug) { try { const o = JSON.parse(sessionStorage.getItem(DON + slug) || "null"); return o && o.t ? o : null; } catch (_) { return null; } }
  function render(data, root, opts = {}) {
    const wrapB = (h, i) => (opts.builder ? `<div class="fb-blk" data-bi="${i}">${h}</div>` : h);
    if (!opts.preview && data && data.funnel) { refCode(data.funnel); adSource(data.funnel); if (data.pixels) loadPixels(data.pixels); }
    const t = data.theme || {};
    const L = LOOKS[t.look] || LOOKS.xanh;
    const accent = color(t.accent, L.accent);
    const ctx = {
      preview: !!opts.preview,
      accent,
      consent: `Tôi đồng ý nhận email từ ${data.shop || "shop"} (có thể huỷ bất cứ lúc nào).`,
      nextUrl: stepUrl(data, 1),
      stepUrl: (n) => stepUrl(data, n),
    };
    root.style.setProperty("--fb-bg", L.bg);
    root.style.setProperty("--fb-fg", L.fg);
    root.style.setProperty("--fb-accent", accent);
    root.style.setProperty("--fb-dark", L.dark);
    document.documentElement.style.setProperty("--fb-bg", L.bg);
    root.className = "fb-root " + (t.font === "serif" ? "fb-serif" : "fb-sans") + (t.width === "rong" ? " fb-wide" : "") + (LOOKS[t.look] === LOOKS.toi ? " fb-dark" : "");
    root.innerHTML = `<main class="fb-main">${sections(data.blocks || []).map((g) =>
      `<section class="fb-sec fb-bg-${g.bg || "none"}"${g.img ? ` style="background-image:url('${esc(cssUrl(g.img))}')"` : ""}><div class="fb-in">${g.items.map((x) => wrapB(block(x.b, ctx, x.i), x.i)).join("")}</div></section>`).join("")}</main>${opts.builder ? stickyPh(data.blocks || []) : stickyBar(data.blocks || [])}`;
    if (!opts.preview) document.title = data.title || data.name || "Lưu Văn Tuấn";
    bindCountdowns(root);
    bindForms(root, data, opts);
    bindOrders(root, data, opts);
    if (!opts.preview) fillWho(data.funnel, root);
    const don = opts.preview ? null : getDon(data.funnel);
    if (don && Number(data.step) > don.step) root.querySelector(".fb-main")?.insertAdjacentHTML("beforeend", `<p class="fb-don"><a href="/go/hoa-don/?t=${encodeURIComponent(don.t)}" target="_blank" rel="noopener">Đơn ${esc(don.code)}: xem lại đơn và cách trả tiền</a></p>`);
    // nút ở bảng giá (action "trial") cuộn tới ô dùng thử cuối trang
    const tr = [...root.querySelectorAll(".fb-trial")].pop(); if (tr) tr.id = "dung-thu";
    bindTrials(root, opts);
  }

  function bindTrials(root, opts) {
    root.querySelectorAll(".fb-trial").forEach((form) => {
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const msg = form.querySelector(".fb-form-msg"), btn = form.querySelector("button");
        const val = (n) => form.elements[n]?.value?.trim() || "";
        msg.className = "fb-form-msg";
        if (opts.preview) { msg.textContent = "Đây là bản xem trước, form không gửi đi."; return; }
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(val("email"))) { msg.textContent = "Bạn điền email cho đúng nhé."; msg.classList.add("err"); return; }
        btn.disabled = true;
        try {
          const r = await fetch(FN_TRIAL, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: val("name"), email: val("email"), website: val("website") }) });
          const j = await r.json().catch(() => ({}));
          if (!r.ok) throw new Error(j.error || "Chưa gửi được, bạn thử lại nhé.");
          form.innerHTML = `<div class="fb-done">${esc(form.dataset.msg)}</div>`;
        } catch (err) {
          msg.textContent = err.message; msg.classList.add("err");
          btn.disabled = false;
        }
      });
    });
  }

  function bindCountdowns(root) {
    const els = root.querySelectorAll(".fb-count");
    if (!els.length) return;
    const tick = () => els.forEach((el) => {
      let s = Math.max(0, Math.floor((Number(el.dataset.until) - Date.now()) / 1000));
      const d = Math.floor(s / 86400); s %= 86400;
      const p = (n) => String(n).padStart(2, "0");
      el.querySelector(".fb-count-time").textContent = (d ? d + " ngày " : "") + `${p(Math.floor(s / 3600))}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`;
    });
    tick();
    clearInterval(root._fbTimer);
    root._fbTimer = setInterval(tick, 1000);
  }

  // ===== Đo quảng cáo =====
  // Khách tới từ quảng cáo nào: đọc utm trên link (hoặc fbclid / ttclid), nhớ 30 ngày theo phễu
  function adSource(slug) {
    try {
      const k = "td-qc-" + slug, now = Date.now(), q = new URLSearchParams(location.search), g1 = (n) => (q.get(n) || "").trim().slice(0, 120);
      let s = g1("utm_source").toLowerCase().replace(/[^a-z0-9 ._-]/g, "").trim().slice(0, 40);
      if (/^(fb|facebook|ig|instagram|meta)$/.test(s) || (!s && q.has("fbclid"))) s = "facebook";
      else if (/^(tt|tiktok)$/.test(s) || (!s && q.has("ttclid"))) s = "tiktok";
      else if (/^(zl|zalo|zaloads)$/.test(s)) s = "zalo";
      if (s) { const v = { s, c: g1("utm_campaign"), a: g1("utm_content"), t: now }; localStorage.setItem(k, JSON.stringify(v)); return v; }
      const v = JSON.parse(localStorage.getItem(k) || "null");
      return v && now - v.t < 30 * 86400000 ? v : null;
    } catch (_) { return null; }
  }
  // Mã pixel của shop. Chỉ nạp script chính thức với mã đúng dạng, không bao giờ chạy đoạn mã do shop dán vào.
  // Người đang đăng nhập app hay trang quản trị thì không nạp: không tự đếm mình, script ngoài không chạy cạnh phiên đăng nhập.
  let px = {};
  function loadPixels(p) {
    try { if (localStorage.getItem("lvt-admin-auth") || localStorage.getItem("lvt-app-auth")) return; } catch (_) { return; }
    const add = (src) => { const s = document.createElement("script"); s.async = true; s.src = src; document.head.appendChild(s); };
    if (/^\d{10,20}$/.test(p.fb || "")) {
      const f = g.fbq = function () { f.callMethod ? f.callMethod.apply(f, arguments) : f.queue.push(arguments); };
      g._fbq = f; f.push = f; f.loaded = true; f.version = "2.0"; f.queue = [];
      add("https://connect.facebook.net/en_US/fbevents.js");
      f("init", p.fb); f("track", "PageView"); px.fb = true;
    }
    if (/^[A-Z0-9]{15,30}$/.test(p.tt || "")) {
      const t = g.ttq = g.ttq || []; g.TiktokAnalyticsObject = "ttq";
      t.methods = ["page", "track", "identify", "instances", "debug", "on", "off", "once", "ready", "alias", "group", "enableCookie", "disableCookie"];
      t.setAndDefer = (o, m) => { o[m] = function () { o.push([m].concat([].slice.call(arguments))); }; };
      t.methods.forEach((m) => t.setAndDefer(t, m));
      const u = "https://analytics.tiktok.com/i18n/pixel/events.js";
      t._i = { [p.tt]: [] }; t._i[p.tt]._u = u; t._t = { [p.tt]: +new Date() }; t._o = { [p.tt]: {} };
      add(u + "?sdkid=" + p.tt + "&lib=ttq"); t.page(); px.tt = true;
    }
    if (/^\d{10,25}$/.test(p.zl || "")) add("https://s.zzcdn.me/ztr/ztracker.js?id=" + p.zl);
  }
  // Báo có khách / có đơn. Lỗi hay chậm cũng không được cản khách: tối đa chờ 0,6 giây.
  function trackLead(data, who, order) {
    try {
      const val = order ? { value: Number(order.amount) || 0, currency: "VND" } : {};
      if (px.fb) g.fbq("track", order ? "InitiateCheckout" : "Lead", val);
      if (px.tt) g.ttq.track(order ? "PlaceAnOrder" : "SubmitForm", val);
      const s = adSource(data.funnel), jobs = [];
      if (s) jobs.push(fetch(SB_URL + "/rest/v1/rpc/td_ghi_nguon", { method: "POST", keepalive: true,
        headers: { "Content-Type": "application/json", apikey: SB_ANON },
        body: JSON.stringify({ p_slug: data.funnel, p_email: who.email || "", p_phone: who.phone || "", p_src: s.s, p_camp: s.c || null, p_ad: s.a || null }) }).catch(() => {}));
      if (px.fb || px.tt) jobs.push(new Promise((ok) => setTimeout(ok, 350)));
      return Promise.race([Promise.all(jobs), new Promise((ok) => setTimeout(ok, 600))]);
    } catch (_) { return Promise.resolve(); }
  }

  function bindForms(root, data, opts) {
    root.querySelectorAll(".fb-form:not(.fb-order)").forEach((form) => {
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const msg = form.querySelector(".fb-form-msg");
        const btn = form.querySelector("button");
        const val = (n) => form.elements[n]?.value?.trim() || "";
        const payload = {
          funnel: data.funnel, step: data.step, ref: refCode(data.funnel),
          name: val("name"), email: val("email"), phone: val("phone"), website: val("website"),
          consent: !!form.elements.consent?.checked,
        };
        msg.className = "fb-form-msg";
        if (opts.preview) { msg.textContent = "Đây là bản xem trước, form không gửi đi."; return; }
        if (!payload.email && !payload.phone) { msg.textContent = "Bạn để lại email hoặc số điện thoại nhé."; msg.classList.add("err"); return; }
        btn.disabled = true;
        try {
          const r = await fetch(FN + "/dang-ky", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
          const j = await r.json().catch(() => ({}));
          if (!r.ok) throw new Error(j.error || "Chưa gửi được, bạn thử lại nhé.");
          keepWho(data.funnel, payload);
          await trackLead(data, payload);
          if (form.dataset.after === "next" && data.step < data.total) {
            location.href = `?p=${encodeURIComponent(data.funnel)}&b=${data.step + 1}`;
            return;
          }
          form.innerHTML = `<div class="fb-done">${esc(form.dataset.msg)}</div>`;
        } catch (err) {
          msg.textContent = err.message; msg.classList.add("err");
          btn.disabled = false;
        }
      });
    });
  }

  function bindOrders(root, data, opts) {
    root.querySelectorAll(".fb-order").forEach((form) => {
      const price = Number(form.dataset.price) || 0;
      const totalEl = form.querySelector(".fb-order-total b");
      const qtyEl = form.elements.qty, bumpEl = form.elements.bump, bump = Number(form.dataset.bump) || 0;
      const fee = Number(form.dataset.fee) || 0;
      let don = opts.preview || form.dataset.needEmail ? null : getDon(data.funnel);
      if (don && Number(data.step) <= don.step) don = null;
      const upd = () => { totalEl.textContent = vnd(price * (qtyEl ? Math.max(1, Math.min(99, parseInt(qtyEl.value, 10) || 1)) : 1) + (bumpEl?.checked && !don ? bump : 0) + (don ? 0 : fee)); };
      const gop = () => {
        form.querySelectorAll(".fb-who").forEach((x) => { x.hidden = !!don; });
        const bl = form.querySelector(".fb-bump"); if (bl) bl.hidden = !!don;
        const g0 = form.querySelector(".fb-gop"); g0.hidden = !don;
        if (don) g0.innerHTML = `Món này cộng vào đơn <b>${esc(don.code)}</b> bạn vừa đặt, giao cùng một lần. Bạn không phải điền lại thông tin.`;
        form.querySelector(".fb-order-total span").textContent = don ? "Thêm vào đơn:" : "Tổng:";
        upd();
      };
      gop();
      qtyEl?.addEventListener("input", upd); bumpEl?.addEventListener("change", upd);
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const msg = form.querySelector(".fb-form-msg");
        const btn = form.querySelector("button");
        const val = (n) => form.elements[n]?.value?.trim() || "";
        const payload = {
          funnel: data.funnel, step: data.step, block: Number(form.dataset.block), ref: refCode(data.funnel),
          qty: qtyEl ? parseInt(qtyEl.value, 10) || 1 : 1,
          name: val("name"), phone: val("phone"), email: val("email"), address: val("address"), note: val("note"),
          website: val("website"), consent: !!form.elements.consent?.checked, bump: !!bumpEl?.checked, coupon: val("coupon"),
          pay: val("pay") || "ck", ...(don ? { don: don.t } : {}),
        };
        msg.className = "fb-form-msg";
        if (opts.preview) { msg.textContent = "Đây là bản xem trước, đơn không gửi đi."; return; }
        if (!don && (!payload.name || payload.phone.replace(/\D/g, "").length < 9)) { msg.textContent = "Bạn điền họ tên và số điện thoại nhé."; msg.classList.add("err"); return; }
        if (form.dataset.needEmail && !/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(payload.email)) { msg.textContent = "Bạn điền email để nhận tài khoản nhé."; msg.classList.add("err"); return; }
        if (!don && !/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(payload.email)) { msg.textContent = payload.email ? "Email chưa đúng, bạn xem lại nhé." : "Bạn điền email để nhận xác nhận đơn nhé."; msg.classList.add("err"); return; }
        if (!don && form.elements.address && !payload.address) { msg.textContent = "Bạn điền địa chỉ nhận hàng nhé."; msg.classList.add("err"); return; }
        btn.disabled = true;
        try {
          const r = await fetch((form.dataset.needEmail ? FN : FN_DON) + "/dat-hang", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
          const j = await r.json().catch(() => ({}));
          if (j.dien_lai) { don = null; gop(); }
          if (!r.ok || !j.code) throw new Error(j.error || "Chưa đặt được, bạn thử lại nhé.");
          if (!don) keepWho(data.funnel, payload);
          if (j.token) { keepDon(data.funnel, j, Number(data.step)); window.xemNoi?.("don", j.token); }
          if (j.cong === undefined || j.cong > 0) trackLead(data, payload, j.cong ? { ...j, amount: j.cong } : j);
          const next = form.dataset.upsell && data.step < data.total ? stepUrl(data, 1 + skipN(form.dataset.skip)) : "";
          form.outerHTML = payBox(j, form.dataset.msg, next ? `<a class="fb-btn fb-upsell" href="${next}">${esc(form.dataset.upsell)}</a>` : "");
        } catch (err) {
          msg.textContent = err.message; msg.classList.add("err");
          btn.disabled = false;
        }
      });
    });
    root.addEventListener("click", (e) => {
      const c = e.target.closest("[data-copy]");
      if (!c) return;
      navigator.clipboard?.writeText(c.dataset.copy).then(() => { c.textContent = "Đã chép"; setTimeout(() => (c.textContent = "Chép"), 1500); });
    });
  }

  function payBox(j, extra, upsell = "") {
    const p = j.pay;
    const qr = p ? qrUrl(p, j.amount, j.code) : "";
    const row = (k, v, copy) => `<div class="fb-pay-row"><span>${k}</span><b>${esc(v)}</b>${copy ? `<button type="button" class="fb-copy" data-copy="${esc(copy)}">Chép</button>` : ""}</div>`;
    return `<div class="fb-form fb-pay">
      <div class="fb-form-title">${j.gop ? `Đã thêm vào đơn ${esc(j.code)}` : `Đặt hàng xong, mã đơn ${esc(j.code)}`}</div>
      ${j.gop ? `<p>Đơn gồm: ${esc(j.product)}.</p>` : ""}
      ${j.cod ? `<p>Bạn trả <b>${esc(vnd(j.amount))}</b> cho người giao khi nhận hàng. Shop sẽ gọi số điện thoại của bạn nếu cần xác nhận.</p>`
      : p ? `<p>Bạn mở app ngân hàng, quét mã dưới đây để chuyển khoản. Số tiền và nội dung đã điền sẵn.${j.gop ? " Mã này tính cho cả đơn, thay mã trước." : ""}</p>
      ${qr ? `<div class="fb-qr"><img src="${esc(qr)}" alt="Mã QR chuyển khoản ${esc(vnd(j.amount))}" width="280" height="280"></div>` : ""}
      ${row("Số tiền", vnd(j.amount), String(Math.round(j.amount)))}
      ${row("Nội dung", j.code, j.code)}
      ${row("Số tài khoản", p.account, p.account)}
      ${row("Ngân hàng", p.bank_id)}
      ${p.holder ? row("Chủ tài khoản", p.holder) : ""}
      ${j.gop && j.cong ? `<p class="fb-pay-note">Nếu bạn vừa chuyển tiền theo mã trước rồi thì chỉ chuyển thêm <b>${esc(vnd(j.cong))}</b>, vẫn ghi nội dung ${esc(j.code)}.</p>` : ""}
      <p class="fb-pay-note">Nhớ giữ đúng nội dung <b>${esc(j.code)}</b> để shop nhận ra đơn của bạn. Shop xác nhận khi nhận được tiền.</p>`
      : `<p>Tổng tiền: <b>${esc(vnd(j.amount))}</b>. Shop sẽ liên hệ với bạn qua số điện thoại để xác nhận đơn.</p>`}
      ${extra ? `<p>${esc(extra)}</p>` : ""}
      ${Number(j.ship_fee) ? `<p class="fb-pay-note">Đã gồm phí giao hàng ${esc(vnd(j.ship_fee))}.</p>` : ""}
      ${Number(j.discount) ? `<p class="fb-pay-note">Đã giảm ${esc(vnd(j.discount))} nhờ mã giảm giá.</p>` : ""}
      ${j.confirm ? `<p class="fb-pay-note">Kiểm tra hộp thư để xác nhận nhận email nhé.</p>` : ""}
      ${j.token ? `<p class="fb-pay-note"><a href="/go/hoa-don/?t=${encodeURIComponent(j.token)}" target="_blank" rel="noopener">Xem đơn và tình trạng giao hàng</a> (nên lưu link này)</p>` : ""}
      ${upsell}
    </div>`;
  }

  g.FunnelRender = { render, FN, SB_URL };
})(window);
