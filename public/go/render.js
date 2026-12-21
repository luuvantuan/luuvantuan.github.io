/*
 * Vẽ một bước của phễu từ dữ liệu khối (blocks). Dùng chung cho trang khách (/go/) và khung xem trước trong /admin/tu-dong/.
 * Không nhận HTML tự do: mọi chữ đều được thoát (escape) để không ai chèn mã vào trang.
 */
(function (g) {
  "use strict";
  const SB_URL = "https://gncrtwkdjihtwyfnudxw.supabase.co";
  const FN = SB_URL + "/functions/v1/tu-dong";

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

  function block(b, ctx) {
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
        const href = b.action === "next" ? ctx.nextUrl : safeUrl(b.link);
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
          ${needConsent ? `<label class="fb-consent"><input type="checkbox" name="consent"> <span>${esc(b.consent || "Tôi đồng ý nhận email từ Lưu Văn Tuấn (có thể huỷ bất cứ lúc nào).")}</span></label>` : ""}
          <input class="fb-hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
          <button type="submit" class="fb-btn" style="background:${color(b.color, ctx.accent)}">${esc(b.button || "Gửi")}</button>
          <div class="fb-form-msg" role="status"></div>
        </form>`;
      }
      case "spacer":
        return `<div style="height:${Math.min(200, Math.max(4, Number(b.h) || 24))}px"></div>`;
      default:
        return "";
    }
  }

  function render(data, root, opts = {}) {
    const t = data.theme || {};
    const accent = color(t.accent, "#1f7a3a");
    const ctx = {
      preview: !!opts.preview,
      accent,
      nextUrl: data.step < data.total ? `?p=${encodeURIComponent(data.funnel)}&b=${data.step + 1}` : "#",
    };
    root.style.setProperty("--fb-bg", color(t.bg, "#ffffff"));
    root.style.setProperty("--fb-fg", color(t.color, "#1c1c1c"));
    root.style.setProperty("--fb-accent", accent);
    root.className = "fb-root " + (t.font === "serif" ? "fb-serif" : "fb-sans") + (t.width === "rong" ? " fb-wide" : "");
    root.innerHTML = `<main class="fb-page">${(data.blocks || []).map((b) => block(b, ctx)).join("")}</main>`;
    if (!opts.preview) document.title = data.title || data.name || "Lưu Văn Tuấn";
    bindCountdowns(root);
    bindForms(root, data, opts);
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

  function bindForms(root, data, opts) {
    root.querySelectorAll(".fb-form").forEach((form) => {
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const msg = form.querySelector(".fb-form-msg");
        const btn = form.querySelector("button");
        const val = (n) => form.elements[n]?.value?.trim() || "";
        const payload = {
          funnel: data.funnel, step: data.step,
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

  g.FunnelRender = { render, FN, SB_URL };
})(window);
