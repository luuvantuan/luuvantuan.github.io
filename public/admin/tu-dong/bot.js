/*
 * Mục Chatbot: danh sách câu trả lời, trình tạo bot nhiều bước, khung thử bot. Dùng ham (hàm chung của app.js) truyền vào.
 * Bot chạy bằng kich-ban.js, y hệt ở khung thử và ở hàm Supabase bot-chat. Không dùng AI, không tốn phí.
 */
window.BotUI = (h) => {
  "use strict";
  const { $, $$, esc, sb, W, shell, route, must, toast, modal, tagList, taiAnh, MODE } = h, KB = window.KichBan;
  const bayGio = () => new Date().toISOString();
  // Bot nhiều bước cần tin Facebook đi vào hàm bot-chat (hàm cũ chỉ biết trả lời một câu). Anh đồng ý một lần, máy này nhớ.
  const nhanMoi = async () => {
    const K = "td-bot-chat"; try { if (localStorage.getItem(K)) return true; } catch { /* không sao */ }
    if (!confirm("Bật bot nhiều bước lần đầu: tin nhắn Facebook gửi vào Trang sẽ do máy trả lời mới xử lý. Các câu trả lời một câu và trả lời bình luận vẫn chạy như cũ. Anh đồng ý chuyển chứ?")) return false;
    const j = await fetch(h.url + "/functions/v1/bot-chat/noi", { method: "POST" }).then((r) => r.json()).catch(() => ({}));
    if (!j.ok) { toast("Facebook chưa cho chuyển" + (j.loi ? `: ${j.loi}` : "") + ". Bot vẫn đang tắt, anh thử lại sau ít phút.", true); return false; }
    try { localStorage.setItem(K, "1"); } catch { /* không sao */ } return true;
  };
  const KENHS = [["tat-ca", "Messenger và Zalo"], ["messenger", "Chỉ Messenger"], ["zalo", "Chỉ Zalo"]];
  const LOAI = {
    tin: ["💬", "Lời nhắn", "Chữ, kèm nút bấm nếu cần"], anh: ["🖼", "Ảnh", "Gửi một tấm ảnh"], hoi: ["❓", "Xin thông tin", "Hỏi tên, số điện thoại, email"],
    re: ["🔀", "Rẽ nhánh", "Có hoặc Không thì đi khác nhau"], nhan: ["🏷", "Gắn nhãn", "Đánh dấu khách, chạy chiến dịch"], nguoi: ["🙋", "Gọi người thật", "Bot nghỉ, anh vào trả lời"],
  };
  const LUU = [["phone", "Số điện thoại"], ["email", "Email"], ["name", "Tên"], ["note", "Câu trả lời tự do (vào ghi chú)"]];
  const ma = () => Math.random().toString(36).slice(2, 7);
  const moiBuoc = (loai) => ({ tin: { text: "", nut: [] }, anh: { url: "" }, hoi: { text: "Bạn cho shop xin số điện thoại nhé.", luu: "phone" }, re: { khi: "nhan", nhan: "", co: "", ko: "" }, nhan: { them: "" }, nguoi: { text: "Bạn đợi shop một lát nhé, shop trả lời ngay khi thấy tin.", gio: 12 } })[loai];
  const buoc = (loai, them = {}) => ({ id: ma(), loai, ...moiBuoc(loai), ...them });

  // Mẫu có sẵn. Chỗ [ ] là chỗ anh điền, còn chỗ trống thì chưa cho bật
  const MAU = {
    trong: ["Bot trống", "Tự ghép từ đầu", () => ({ ten: "Bot mới", kw: [], buoc: [buoc("tin")] })],
    gia: ["Khách hỏi giá", "Báo giá, xin số điện thoại, gắn nhãn hoi-gia", () => {
      const xin = buoc("hoi", { text: "Bạn cho shop xin số điện thoại, shop gọi tư vấn nhé." }), nguoi = buoc("nguoi");
      return { ten: "Khách hỏi giá", kw: ["giá", "bao nhiêu"], buoc: [buoc("tin", { text: "Chào {ten}, giá [tên món] là [giá].", nut: [{ chu: "Tôi muốn mua", toi: "den", den: xin.id }, { chu: "Hỏi thêm", toi: "den", den: nguoi.id }] }), xin, buoc("nhan", { them: "hoi-gia" }), buoc("tin", { text: "Cảm ơn {ten}. Shop sẽ gọi số {sdt}.", tiep: "ket" }), nguoi] };
    }],
    chao: ["Chào khách, đưa menu", "Ba nút: xem hàng, hỏi giao hàng, gặp người", () => {
      const giao = buoc("tin", { text: "[Điền phí giao và thời gian giao hàng]", tiep: "ket" }), nguoi = buoc("nguoi");
      return { ten: "Chào khách", kw: ["bắt đầu", "chào shop", "hello", "alo"], buoc: [buoc("tin", { text: "Chào {ten}, bạn cần gì?", nut: [{ chu: "Xem hàng", toi: "link", url: "https://shop.luuvantuan.com/" }, { chu: "Hỏi giao hàng", toi: "den", den: giao.id }, { chu: "Gặp người thật", toi: "den", den: nguoi.id }] }), giao, nguoi] };
    }],
    gio: ["Ngoài giờ làm", "Trong giờ thì gọi anh, ngoài giờ thì xin số để gọi lại", () => {
      const xin = buoc("hoi", { text: "Giờ này shop nghỉ rồi. Bạn để lại số điện thoại, sáng mai shop gọi lại nhé." }), nguoi = buoc("nguoi");
      return { ten: "Ngoài giờ làm", kw: [], buoc: [buoc("re", { khi: "gio", tu: "08:00", den: "20:00", co: nguoi.id, ko: xin.id }), xin, buoc("tin", { text: "Shop đã ghi số {sdt}. Cảm ơn {ten}.", tiep: "ket" }), nguoi] };
    }],
  };
  const dong = (k) => JSON.stringify({ kb: 1, ...k });
  const tenRule = (r) => { const k = KB.doc(r.reply); return k ? k.ten || "Bot chưa đặt tên" : String(r.reply || "").trim().slice(0, 70) || "(chưa có câu trả lời)"; };
  const taiRule = () => must(sb.from("td_bot_rules").select("*").eq("workspace_id", W()).is("deleted_at", null).order("position").order("id"));

  // ===== Khung thử bot: nhắn như khách, không gửi đi đâu =====
  function khungThu(box, layRules, buocDau = null) {
    let st = null, rid = null, kh, dem = 0;
    box.innerHTML = `<div class="bt-may"><div class="bt-dau"><b>Thử bot</b><button type="button" class="btn sm" data-lai>Làm lại</button></div><div class="bt-tin" aria-live="polite"></div>
      <form class="bt-go"><input name="t" placeholder="Nhắn như khách…" autocomplete="off" aria-label="Tin thử"><button class="btn primary sm">Gửi</button></form></div>`;
    const tin = $(".bt-tin", box), them = (html, c = "") => { tin.insertAdjacentHTML("beforeend", `<div class="bt-b ${c}">${html}</div>`); tin.scrollTop = tin.scrollHeight; };
    const lai = () => { st = null; rid = null; kh = { name: "", phone: "", email: "", tags: [] }; tin.innerHTML = `<p class="muted">Chỉ là thử, không gửi cho ai và không lưu khách.</p>`; };
    const chuViec = (v) => ({ them: `Gắn nhãn ${v.nhan}`, bo: `Bỏ nhãn ${v.nhan}`, luu: `Lưu ${(LUU.find((x) => x[0] === v.truong) || ["", ""])[1].toLowerCase()}: ${v.gia}`, nguoi: `Bot nghỉ ${v.gio} giờ, anh có nhiệm vụ mới` })[v.k];
    function hien(o, r) {
      const lan = ++dem;
      for (const t of o.ra) {
        if (t.anh) { them(`<img src="${esc(t.anh)}" alt="Ảnh bot gửi">`); continue; }
        them(esc(t.text).replace(/\n/g, "<br>") + (t.nut.length ? `<div class="bt-nut">${t.nut.map((n) => n.toi === "den" ? `<button type="button" data-i="${n.i}" data-b="${esc(t.b)}" data-r="${esc(r.id)}">${esc(n.chu)}</button>` : `<span title="${esc(n.url || n.so || "")}">${n.toi === "goi" ? "📞" : "↗"} ${esc(n.chu)}</span>`).join("")}</div>` : ""));
      }
      for (const v of o.viec) { if (v.k === "luu" && v.truong !== "note") kh[v.truong] = v.gia; if (v.k === "them") kh.tags.push(v.nhan); if (v.k === "bo") kh.tags = kh.tags.filter((x) => x !== v.nhan); them(esc(chuViec(v)), "viec"); }
      st = o.st; rid = r.id; if (!st && lan === dem) them("Bot dừng ở đây", "viec");
    }
    const batDau = (r) => { const k = KB.doc(r.reply); hien(k ? KB.chay(k, null, null, kh) : { ra: [{ text: String(r.reply).replace(/\{ten\}/gi, "bạn"), nut: [] }], st: null, viec: r.add_tag ? [{ k: "them", nhan: r.add_tag }] : [] }, r); };
    function nhan(text, bam) {
      const rules = layRules(), r0 = rules.find((x) => String(x.id) === String(bam ? bam.r : rid)), k = r0 && KB.doc(r0.reply);
      them(esc(text), "toi");
      if (bam && k) { const o = KB.chay(k, { b: bam.b, w: "nut" }, { nut: bam.i }, kh); if (o.khop) return hien(o, r0); }
      if (st && k) { const o = KB.chay(k, st, { text }, kh); if (o.khop) return hien(o, r0); }
      const r = KB.chon(rules, text);
      if (r && (r.keywords?.length || !st)) return batDau(r);
      them(st ? "Khách chưa bấm nút: bot nhắc một lần, sau đó im để anh trả lời" : "Không có từ khoá nào khớp, bot im lặng", "viec");
    }
    $("[data-lai]", box).addEventListener("click", () => { lai(); buocDau?.(batDau); });
    $("form", box).addEventListener("submit", (e) => { e.preventDefault(); const t = e.target.t.value.trim(); if (!t) return; e.target.t.value = ""; nhan(t); });
    tin.addEventListener("click", (e) => { const b = e.target.closest("button[data-i]"); if (b) nhan(b.textContent, { i: Number(b.dataset.i), b: b.dataset.b, r: b.dataset.r }); });
    lai(); buocDau?.(batDau);
    return { lai: () => { lai(); buocDau?.(batDau); } };
  }

  // ===== Danh sách =====
  async function list() {
    const main = shell("bot", `<div class="head"><h1>Chatbot</h1><span class="row"><a class="btn" href="#/hop-thu?kenh=messenger">Xem tin nhắn</a><button class="btn primary" id="them">+ Thêm bot</button></span></div><p id="stt" class="muted">Đang kiểm tra kết nối…</p>
      <div class="bt-hai"><div><p class="muted">Khách nhắn có từ khoá nào thì bot đó trả lời, không cần gõ dấu. Nhiều bot cùng khớp thì bot nằm trên thắng. Kéo ⠿ để đổi thứ tự.</p><div id="rules" class="bt-ds">Đang tải…</div>
        <div class="head"><h2>Trả lời bình luận Facebook</h2><button class="btn" id="addc">+ Thêm luật bình luận</button></div>
        <p class="muted">Khách bình luận bài của Trang thì bot nhắn riêng cho họ, mỗi bình luận một lần.</p><div id="crules">Đang tải…</div>
        <form class="panel" id="bcf"><h3>Gửi tin cho người vừa nhắn</h3><p class="muted">Facebook chỉ cho nhắn người đã nhắn Trang trong 24 giờ qua, Zalo trong 48 giờ.</p>
          <label class="f">Kênh<select name="k"><option value="messenger">Messenger</option><option value="zalo">Zalo</option></select></label>
          <label class="f">Nội dung<textarea name="t" rows="3" required></textarea></label><button class="btn primary">Gửi</button></form></div><aside id="thu"></aside></div>`);
    let rules = await taiRule();
    khungThu($("#thu", main), () => rules.filter((r) => r.active && String(r.reply || "").trim()));
    const ve = () => {
      $("#rules", main).innerHTML = rules.length ? rules.map((r) => { const k = KB.doc(r.reply); return `<div class="bt-r" data-id="${r.id}"><button type="button" class="keo-tay" aria-label="Kéo để đổi thứ tự">⠿</button>
        <div class="bt-tt"><a href="#/bot/${r.id}" ${k ? "" : "data-sua"}><b>${esc(tenRule(r))}</b></a><div class="muted">${k ? `Bot ${k.buoc.length} bước` : "Trả lời một câu"} · ${r.keywords?.length ? esc(r.keywords.join(", ")) : "<b>khi không khớp từ khoá nào</b>"}${r.channel === "tat-ca" ? "" : " · " + esc(r.channel === "zalo" ? "Zalo" : "Messenger")}</div></div>
        <label class="chk"><input type="checkbox" data-bat ${r.active ? "checked" : ""}> Bật</label>
        <span class="bt-nn"><a class="btn sm" href="#/bot/${r.id}" ${k ? "" : "data-sua"}>Sửa</a><button type="button" class="btn sm" data-chep>Nhân bản</button><button type="button" class="btn sm danger" data-xoa>Xoá</button></span></div>`; }).join("") : `<div class="empty">Chưa có bot nào. Bấm "+ Thêm bot", chọn một mẫu rồi sửa chữ là chạy được.</div>`;
    };
    ve();
    const of = (e) => rules.find((r) => String(r.id) === e.target.closest(".bt-r")?.dataset.id);
    window.keoXep($("#rules", main), { item: ".bt-r", tay: ".keo-tay", xong: async (a, b) => {
      window.doiCho(rules, a, b); ve();
      for (const [i, r] of rules.entries()) if (r.position !== i + 1) { await must(sb.from("td_bot_rules").update({ position: i + 1 }).eq("id", r.id)); r.position = i + 1; }
      toast("Đã đổi thứ tự");
    } });
    const suaCau = (r) => modal(r ? "Sửa câu trả lời" : "Trả lời một câu", `<label class="f">Từ khoá, cách nhau bằng dấu phẩy<input name="kw" value="${esc((r?.keywords || []).join(", "))}" placeholder="giá, bao nhiêu"><small>Để trống là câu trả lời khi không khớp từ khoá nào, mỗi khách tối đa 6 giờ một lần.</small></label>
      <label class="f">Bot trả lời<textarea name="reply" rows="4" maxlength="1900" required>${esc(r?.reply || "")}</textarea><small>Gõ {ten} để gọi tên khách.</small></label>
      <div class="row"><label class="f">Kênh<select name="ch">${KENHS.map(([v, t]) => `<option value="${v}" ${(r?.channel || "tat-ca") === v ? "selected" : ""}>${t}</option>`).join("")}</select></label><label class="f grow">Gắn nhãn cho khách (không bắt buộc)<input data-nhan1 name="tag" value="${esc(r?.add_tag || "")}"></label></div>
      <label class="chk"><input type="checkbox" name="on" ${!r || r.active ? "checked" : ""}> Bật</label>`, async (m) => {
      const v = (n) => $(`[name=${n}]`, m), d = { keywords: tagList(v("kw").value), reply: v("reply").value.trim(), channel: v("ch").value, add_tag: v("tag").value.trim() || null, active: v("on").checked };
      if (/^\s*\{\s*"kb"/.test(d.reply)) { toast("Câu trả lời không được bắt đầu như vậy", true); return false; }
      if (d.active && /\[[^\]]*\]/.test(d.reply)) { toast("Còn chỗ [ ] chưa điền, điền xong mới bật được", true); return false; }
      await must(r ? sb.from("td_bot_rules").update(d).eq("id", r.id) : sb.from("td_bot_rules").insert({ ...d, workspace_id: W(), position: rules.length + 1 })); route();
    });
    $("#them", main).addEventListener("click", () => {
      const m = modal("Thêm bot", `<div class="bt-mau"><button type="button" data-m="mot"><b>Trả lời một câu</b><span>Có từ khoá thì trả lời ngay</span></button>${Object.entries(MAU).map(([k, [t, d]]) => `<button type="button" data-m="${k}"><b>${t}</b><span>${d}</span></button>`).join("")}</div>`, async () => false);
      $("button.primary", m).remove(); // chọn mẫu là đi luôn, không cần nút Lưu
      m.addEventListener("click", async (e) => {
        const k = e.target.closest("[data-m]")?.dataset.m; if (!k) return; m.remove();
        if (k === "mot") return suaCau();
        const { kw, ...kb } = MAU[k][2]();
        const r = await must(sb.from("td_bot_rules").insert({ workspace_id: W(), channel: "tat-ca", keywords: kw, reply: dong(kb), position: rules.length + 1, active: false }).select("id").single());
        location.hash = "#/bot/" + r.id;
      });
    });
    $("#rules", main).addEventListener("click", async (e) => {
      const r = of(e); if (!r) return;
      if (e.target.closest("[data-sua]")) { e.preventDefault(); suaCau(r); }
      if (e.target.closest("[data-chep]")) { const k = KB.doc(r.reply); await must(sb.from("td_bot_rules").insert({ workspace_id: W(), channel: r.channel, keywords: r.keywords, reply: k ? dong({ ...k, ten: (k.ten || "Bot") + " (bản sao)" }) : r.reply, add_tag: r.add_tag, position: rules.length + 1, active: false })); toast("Đã nhân bản, bản sao đang tắt"); route(); }
      if (e.target.closest("[data-xoa]") && confirm(`Bỏ "${tenRule(r)}" vào thùng rác? Lấy lại được ở Quản trị → Thùng rác.`)) { await must(sb.from("td_bot_rules").update({ deleted_at: bayGio() }).eq("id", r.id)); route(); }
    });
    $("#rules", main).addEventListener("change", async (e) => {
      if (!e.target.matches("[data-bat]")) return; const r = of(e), k = KB.doc(r.reply), loi = e.target.checked ? (k ? KB.soat(k).map((x) => x.loi) : [!String(r.reply || "").trim() && "Chưa có câu trả lời", /\[[^\]]*\]/.test(r.reply || "") && "Còn chỗ [ ] chưa điền"].filter(Boolean)) : [];
      if (loi.length) { e.target.checked = false; return toast(`Chưa bật được: ${loi[0]}`, true); }
      if (e.target.checked && k && !(await nhanMoi())) { e.target.checked = false; return; }
      await must(sb.from("td_bot_rules").update({ active: e.target.checked }).eq("id", r.id)); r.active = e.target.checked; toast(r.active ? "Bot đang chạy" : "Đã tắt bot");
    });
    sb.rpc("td_channels_list", { p_ws: W() }).then(({ data }) => {
      const on = (Array.isArray(data) ? data : []).filter((c) => c.status === "hoat-dong" && c.kind !== "google"), el = $("#stt", main); if (!el) return;
      el.innerHTML = on.length ? `<span class="pill ok">Đang nối</span> ${on.map((c) => `${c.kind === "zalo" ? "Zalo OA" : "Trang"} ${esc(c.name)}`).join(", ")}` : `<span class="pill warn">Chưa nối kênh nào</span> Vào <a href="#/ket-noi">Kết nối</a> để nối Trang Facebook hoặc Zalo OA. Trong lúc đó anh vẫn soạn và thử bot được.`;
    });

    const cr = await must(sb.from("td_comment_rules").select("*").eq("workspace_id", W()).is("deleted_at", null).order("position").order("id")), CB = $("#crules", main);
    const veC = () => { CB.innerHTML = cr.length ? cr.map((r) => `<form class="panel crule" data-id="${r.id}"><div class="row"><button type="button" class="keo-tay" aria-label="Kéo để đổi thứ tự">⠿</button><label class="f grow">Từ khoá trong bình luận (để trống là mọi bình luận)<input name="kw" value="${esc((r.keywords || []).join(", "))}"></label>
        <label class="f">Chỉ một bài viết (mã bài, không bắt buộc)<input name="post" value="${esc(r.post_id || "")}"></label><label class="chk"><input type="checkbox" name="on" ${r.active ? "checked" : ""}> Bật</label></div>
      <label class="f">Tin nhắn riêng<textarea name="dm" rows="3">${esc(r.dm_text)}</textarea></label>
      <label class="f">Trả lời công khai dưới bình luận (không bắt buộc)<input name="rep" value="${esc(r.reply_text)}"></label>
      <div class="row"><button class="btn primary sm">Lưu</button><button type="button" class="btn danger sm" data-cdel>Xoá</button></div></form>`).join("") : `<div class="empty">Chưa có luật nào.</div>`; };
    veC();
    window.keoXep(CB, { item: ".crule", tay: ".keo-tay", xong: async (a, b) => { window.doiCho(cr, a, b); veC(); for (const [i, r] of cr.entries()) if (r.position !== i + 1) { await must(sb.from("td_comment_rules").update({ position: i + 1 }).eq("id", r.id)); r.position = i + 1; } toast("Đã đổi thứ tự"); } });
    $("#addc", main).addEventListener("click", async () => { await must(sb.from("td_comment_rules").insert({ workspace_id: W(), position: cr.length + 1 })); route(); });
    CB.addEventListener("submit", async (e) => {
      e.preventDefault(); const f = e.target, d = { keywords: tagList($("[name=kw]", f).value), post_id: $("[name=post]", f).value.trim() || null, active: $("[name=on]", f).checked, dm_text: $("[name=dm]", f).value, reply_text: $("[name=rep]", f).value };
      if (d.active && !d.dm_text.trim() && !d.reply_text.trim()) return toast("Viết tin nhắn riêng hoặc câu trả lời công khai rồi mới bật", true);
      await must(sb.from("td_comment_rules").update(d).eq("id", f.dataset.id)); Object.assign(cr.find((x) => String(x.id) === f.dataset.id), d); toast("Đã lưu");
    });
    CB.addEventListener("click", async (e) => {
      if (!e.target.matches("[data-cdel]") || !confirm("Bỏ luật này vào thùng rác?")) return;
      await must(sb.from("td_comment_rules").update({ deleted_at: bayGio(), active: false }).eq("id", e.target.closest(".crule").dataset.id)); route();
    });
    $("#bcf", main).addEventListener("submit", async (e) => {
      e.preventDefault(); const f = e.target;
      if (!confirm("Gửi tin này cho mọi người vừa nhắn shop trên kênh đã chọn?")) return;
      try { const r = await h.fn("tin-hang-loat", { kenh: f.elements.k.value, text: f.elements.t.value }); toast(`Đã gửi ${r.ok}/${r.tong} người${r.loi ? `, ${r.loi} lỗi` : ""}`); f.reset(); }
      catch (err) { toast(err.message, true); }
    });
  }

  // ===== Trình tạo bot nhiều bước =====
  async function edit(id) {
    const main = shell("bot", `<p class="muted">Đang tải…</p>`);
    const rules = await taiRule(), r = rules.find((x) => String(x.id) === String(id)); let kb = r && KB.doc(r.reply);
    if (!kb) { location.hash = "#/bot"; return; }
    const khoaNhap = `kb-nhap-${r.id}`, daLuu = JSON.stringify([kb, r.keywords, r.channel]); let ls = null, mo = null;
    try { ls = JSON.parse(localStorage.getItem(khoaNhap)); } catch { /* bản nháp hỏng thì bỏ */ }
    const dangDo = ls && JSON.stringify(ls) !== daLuu && Array.isArray(ls[0]?.buoc);
    if (dangDo) [kb, r.keywords, r.channel] = ls;
    kb.rac = kb.rac || [];
    const [fu, nh, sp] = await Promise.all([
      sb.from("td_funnels").select("name, slug").eq("workspace_id", W()).eq("status", "chay").is("deleted_at", null).then((x) => x.data || []),
      sb.from("td_contacts").select("tags").eq("workspace_id", W()).is("deleted_at", null).limit(1000).then((x) => [...new Set((x.data || []).flatMap((c) => c.tags || []))].sort()),
      sb.from("td_products").select("name, slug").eq("workspace_id", W()).eq("sell", true).is("deleted_at", null).then((x) => x.data || []),
    ]);
    const links = [["https://shop.luuvantuan.com/", "Cửa hàng"], ...sp.map((x) => [`https://shop.luuvantuan.com/#/mon/${x.slug}`, x.name]), ...fu.map((f) => [`https://luuvantuan.com/go/?p=${f.slug}`, "Funnel " + f.name]), ["https://luuvantuan.com/", "Trang chủ"], ["https://truongxua.luuvantuan.com/", "Trang học"]];
    main.innerHTML = `<div class="head"><div class="row"><a class="btn sm" href="#/bot">← Chatbot</a><input id="ten" class="bt-ten" maxlength="80" aria-label="Tên bot" value="${esc(kb.ten || "")}"></div>
        <div class="row"><span id="tt"></span><button class="btn" id="tog">${r.active ? "Tắt bot" : "Bật bot"}</button><button class="btn primary" id="luu">Lưu</button></div></div>
      ${dangDo ? `<p class="panel">Đang mở bản anh sửa dở lần trước. <button class="btn sm" id="bo">Bỏ, lấy bản đã lưu</button></p>` : ""}
      <div class="row"><label class="f grow">Từ khoá mở bot, cách nhau bằng dấu phẩy (để trống là khi không khớp gì)<input id="kw" value="${esc((r.keywords || []).join(", "))}"></label><label class="f">Kênh<select id="ch">${KENHS.map(([v, t]) => `<option value="${v}" ${r.channel === v ? "selected" : ""}>${t}</option>`).join("")}</select></label></div>
      <div class="bt-ed"><div class="bt-kho"><h4>Thêm bước</h4>${Object.entries(LOAI).map(([k, [i, t, d]]) => `<button type="button" data-them="${k}" title="${d}"><span aria-hidden="true">${i}</span>${t}</button>`).join("")}<p class="muted">Bấm để thêm dưới bước đang mở.</p></div>
        <div><div id="buoc"></div><div id="rac"></div></div><aside id="thu"></aside></div>
      <datalist id="bt-nhan">${nh.map((t) => `<option value="${esc(t)}">`).join("")}</datalist><datalist id="bt-link">${links.map(([u, t]) => `<option value="${esc(u)}">${esc(t)}</option>`).join("")}</datalist>`;
    const B = $("#buoc", main), xem = khungThu($("#thu", main), () => [{ ...r, reply: dong(kb), keywords: tagList($("#kw", main)?.value || "") }, ...rules.filter((x) => x.id !== r.id && x.active)], (bd) => bd({ id: r.id, reply: dong(kb) }));
    let hen;
    const doi = (veLai = false) => { // mọi thay đổi: giữ bản nháp trên máy, thử lại từ đầu
      r.keywords = tagList($("#kw", main).value); r.channel = $("#ch", main).value; kb.ten = $("#ten", main).value;
      try { localStorage.setItem(khoaNhap, JSON.stringify([kb, r.keywords, r.channel])); } catch { /* máy chặn lưu */ }
      if (veLai) ve(); trangThai(); clearTimeout(hen); hen = setTimeout(() => xem.lai(), 400);
    };
    const chuaLuu = () => JSON.stringify([kb, r.keywords, r.channel]) !== moc; let moc = JSON.stringify([kb, r.keywords, r.channel]); if (dangDo) moc = "";
    const trangThai = () => { const l = KB.soat(kb); $("#tt", main).innerHTML = `${r.active ? `<span class="pill ok">Đang chạy</span>` : `<span class="pill">Đang tắt</span>`} ${l.length ? `<span class="pill warn">${l.length} chỗ cần sửa</span>` : ""} ${chuaLuu() ? `<span class="pill warn">Chưa lưu</span>` : ""}`;
      $$(".bt-c", B).forEach((c) => { const x = l.filter((y) => y.b === c.dataset.b); const e = $(".bt-loi", c); e.textContent = x.map((y) => y.loi).join(". "); e.hidden = !x.length; }); };
    const nhanB = (b) => `${LOAI[b.loai]?.[1] || b.loai}`, tomTat = (b) => ({ tin: b.text, hoi: b.text, nguoi: b.text, anh: b.url ? "Ảnh " + b.url.split("/").pop() : "", nhan: [b.them && "gắn " + b.them, b.bo && "bỏ " + b.bo].filter(Boolean).join(", "), re: { nhan: `Khách có nhãn ${b.nhan || "…"}?`, "co-sdt": "Đã có số điện thoại?", "co-email": "Đã có email?", gio: `Đang trong ${b.tu || "…"} đến ${b.den || "…"}?` }[b.khi || "nhan"] })[b.loai] || "";
    // Danh sách "đi tới đâu", dùng chung cho nút, nhánh và bước kế
    const den = (v, k, ten) => `<label class="f">${ten}<select data-k="${k}"><option value="">Bước ngay dưới</option>${kb.buoc.map((x, i) => `<option value="${x.id}" ${x.id === v ? "selected" : ""}>${i + 1}. ${esc(nhanB(x))}: ${esc(String(tomTat(x)).slice(0, 34))}</option>`).join("")}<option value="ket" ${v === "ket" ? "selected" : ""}>Dừng bot</option><option value="+">+ Tạo bước mới</option></select></label>`;
    const nutHtml = (n, j) => `<div class="bt-n" data-j="${j}"><button type="button" class="keo-tay" aria-label="Kéo để đổi thứ tự nút">⠿</button><label class="f">Chữ trên nút<input data-n="chu" maxlength="20" value="${esc(n.chu || "")}"></label><label class="f">Bấm thì<select data-n="toi"><option value="den">Đi tới bước</option><option value="link" ${n.toi === "link" ? "selected" : ""}>Mở link</option><option value="goi" ${n.toi === "goi" ? "selected" : ""}>Gọi điện</option></select></label>
      ${n.toi === "link" ? `<label class="f grow">Link<input data-n="url" list="bt-link" value="${esc(n.url || "")}" placeholder="https://… hoặc chọn sẵn"></label>` : n.toi === "goi" ? `<label class="f grow">Số điện thoại<input data-n="so" inputmode="tel" value="${esc(n.so || "")}"></label>` : den(n.den, "nut-den", "Tới")}<button type="button" class="btn sm danger" data-bonut aria-label="Bỏ nút">✕</button></div>`;
    function than(b) {
      const chu = (nhanh, hang = 3) => `<label class="f">${nhanh}<textarea data-k="text" rows="${hang}" maxlength="${b.nut?.length ? 640 : 1900}">${esc(b.text || "")}</textarea><small>Gõ {ten}, {sdt}, {email} để chèn thông tin của khách.</small></label>`;
      const ke = den(b.tiep, "tiep", "Xong thì đi tới");
      if (b.loai === "tin") return chu("Lời nhắn") + `<div class="bt-ns">${(b.nut || []).map(nutHtml).join("")}</div>${(b.nut || []).length < 10 ? `<button type="button" class="btn sm" data-themnut>+ Thêm nút</button>` : ""}${(b.nut || []).length > 3 ? `<p class="muted">Quá 3 nút thì Messenger hiện kiểu nút chọn nhanh, link ghi thành chữ.</p>` : ""}${(b.nut || []).some((n) => n.toi !== "link" && n.toi !== "goi") ? "" : ke}`;
      if (b.loai === "anh") return `<label class="f">Ảnh (link https:// hoặc chọn từ máy)<input data-k="url" value="${esc(b.url || "")}"></label>${MODE === "app" ? "" : `<input type="file" data-tep accept="image/jpeg,image/png,image/webp" aria-label="Chọn ảnh từ máy">`}${b.url ? `<img class="bt-anh" src="${esc(b.url)}" alt="Ảnh của bước này">` : ""}${ke}`;
      if (b.loai === "hoi") return chu("Câu hỏi", 2) + `<div class="row"><label class="f">Lưu câu trả lời vào<select data-k="luu">${LUU.map(([v, t]) => `<option value="${v}" ${(b.luu || "phone") === v ? "selected" : ""}>${t}</option>`).join("")}</select></label><label class="f grow">Trả lời sai thì nhắc (để trống dùng câu có sẵn)<input data-k="sai" maxlength="300" value="${esc(b.sai || "")}"></label></div><p class="muted">Sai hai lần, hoặc khách nhắn "bỏ qua", thì bot đi tiếp.</p>${ke}`;
      if (b.loai === "nhan") return `<div class="row"><label class="f grow">Gắn nhãn<input data-k="them" list="bt-nhan" maxlength="60" value="${esc(b.them || "")}"></label><label class="f grow">Bỏ nhãn<input data-k="bo" list="bt-nhan" maxlength="60" value="${esc(b.bo || "")}"></label></div><p class="muted">Chiến dịch bắt đầu bằng nhãn này sẽ tự chạy cho khách.</p>${ke}`;
      if (b.loai === "re") return `<label class="f">Hỏi điều gì<select data-k="khi" data-ve>${[["nhan", "Khách có nhãn"], ["co-sdt", "Khách đã có số điện thoại"], ["co-email", "Khách đã có email"], ["gio", "Đang trong giờ làm"]].map(([v, t]) => `<option value="${v}" ${(b.khi || "nhan") === v ? "selected" : ""}>${t}</option>`).join("")}</select></label>
        ${(b.khi || "nhan") === "nhan" ? `<label class="f">Nhãn<input data-k="nhan" list="bt-nhan" maxlength="60" value="${esc(b.nhan || "")}"></label>` : b.khi === "gio" ? `<div class="row"><label class="f">Từ<input type="time" data-k="tu" value="${esc(b.tu || "08:00")}"></label><label class="f">Đến<input type="time" data-k="den" value="${esc(b.den || "20:00")}"></label></div>` : ""}<div class="row">${den(b.co, "co", "Có thì tới")}${den(b.ko, "ko", "Không thì tới")}</div>`;
      return chu("Nhắn khách trước khi bot nghỉ", 2) + `<label class="f">Bot nghỉ mấy giờ<input type="number" min="1" max="168" data-k="gio" value="${esc(b.gio || 12)}"></label><p class="muted">Bot im trong thời gian đó và anh có thêm một nhiệm vụ. Bật bot lại sớm hơn ở Hộp thư.</p>`;
    }
    function ve() {
      B.innerHTML = kb.buoc.map((b, i) => `<div class="bt-c ${mo === b.id ? "mo" : ""}" data-b="${b.id}"><div class="bt-h"><button type="button" class="keo-tay buoc-tay" aria-label="Kéo để đổi thứ tự bước ${i + 1}">⠿</button><button type="button" class="bt-mo" aria-expanded="${mo === b.id}"><b>${i + 1}. ${LOAI[b.loai]?.[0] || ""} ${esc(nhanB(b))}</b><span>${esc(String(tomTat(b)).slice(0, 90))}</span></button>
        <button type="button" class="btn sm" data-chep>Nhân bản</button><button type="button" class="btn sm danger" data-xoa>Xoá</button></div><p class="bt-loi" hidden></p>${mo === b.id ? `<div class="bt-t">${than(b)}</div>` : ""}</div>`).join("") || `<div class="empty">Chưa có bước nào. Bấm một loại ở cột "Thêm bước".</div>`;
      $$(".bt-ns", B).forEach((x) => window.keoXep(x, { item: ".bt-n", tay: ".keo-tay", xong: (a, z) => { window.doiCho(cua(x).nut, a, z); doi(true); } }));
      $("#rac", main).innerHTML = kb.rac.length ? `<details class="panel"><summary>Bước đã xoá (${kb.rac.length})</summary>${kb.rac.map((b, i) => `<div class="row"><span class="grow">${LOAI[b.loai]?.[0] || ""} ${esc(nhanB(b))}: ${esc(String(tomTat(b)).slice(0, 80))}</span><button type="button" class="btn sm" data-lay="${i}">Lấy lại</button></div>`).join("")}</details>` : "";
      trangThai();
    }
    const cua = (el) => kb.buoc.find((b) => b.id === el.closest(".bt-c").dataset.b);
    const chen = (b) => { const i = kb.buoc.findIndex((x) => x.id === mo); kb.buoc.splice(i < 0 ? kb.buoc.length : i + 1, 0, b); mo = b.id; doi(true); $(`[data-b="${b.id}"]`, B)?.scrollIntoView({ block: "nearest" }); };
    window.keoXep(B, { item: ".bt-c", tay: ".buoc-tay", xong: (a, z) => { window.doiCho(kb.buoc, a, z); doi(true); } });
    $(".bt-kho", main).addEventListener("click", (e) => { const k = e.target.closest("[data-them]")?.dataset.them; if (k) chen(buoc(k)); });
    B.addEventListener("click", (e) => {
      const c = e.target.closest(".bt-c"); if (!c) return; const b = cua(c), t = (s) => e.target.closest(s);
      if (t(".bt-mo")) { mo = mo === b.id ? null : b.id; ve(); }
      else if (t("[data-chep]")) { const m = { ...structuredClone(b), id: ma() }; mo = b.id; chen(m); }
      else if (t("[data-xoa]")) { kb.buoc = kb.buoc.filter((x) => x !== b); kb.rac = [b, ...kb.rac].slice(0, 20); doi(true); toast("Đã xoá bước, lấy lại được ở cuối trang"); }
      else if (t("[data-themnut]")) { (b.nut ||= []).push({ chu: "", toi: "den", den: "" }); doi(true); $$(".bt-c.mo [data-n=chu]", B).at(-1)?.focus(); }
      else if (t("[data-bonut]")) { b.nut.splice(Number(t(".bt-n").dataset.j), 1); doi(true); }
    });
    B.addEventListener("input", (e) => {
      const el = e.target; if (el.type === "file" || el.tagName === "SELECT") return; const b = cua(el);
      if (el.dataset.n) b.nut[Number(el.closest(".bt-n").dataset.j)][el.dataset.n] = el.value; else if (el.dataset.k) b[el.dataset.k] = el.type === "number" ? Number(el.value) : el.value;
      const s = $(".bt-mo span", el.closest(".bt-c")); if (s) s.textContent = String(tomTat(b)).slice(0, 90); doi();
    });
    B.addEventListener("change", async (e) => {
      const el = e.target, b = cua(el);
      if (el.type === "file") { const f = el.files[0]; if (!f) return; try { b.url = await taiAnh(f, kb.ten || "bot", "bot"); doi(true); } catch (err) { toast(err.message, true); } return; }
      if (el.tagName !== "SELECT") return; const n = el.closest(".bt-n"), o = n ? b.nut[Number(n.dataset.j)] : b, k = el.dataset.n || (el.dataset.k === "nut-den" ? "den" : el.dataset.k);
      if (el.value === "+") { const m = buoc("tin"); kb.buoc.push(m); o[k] = m.id; toast("Đã tạo bước mới ở cuối, anh mở ra viết lời nhắn"); } else o[k] = el.value;
      if (k === "khi" && el.value === "gio") { b.tu ||= "08:00"; b.den ||= "20:00"; }
      doi(true);
    });
    $("#rac", main).addEventListener("click", (e) => { const i = e.target.dataset.lay; if (i === undefined) return; const [b] = kb.rac.splice(Number(i), 1); kb.buoc.push(b); mo = b.id; doi(true); toast("Đã lấy lại, bước nằm cuối danh sách"); });
    for (const x of ["#ten", "#kw", "#ch"]) $(x, main).addEventListener("input", () => doi());
    const luu = async (them = {}) => {
      const l = KB.soat(kb), bat = them.active ?? r.active;
      if (bat && l.length) { mo = l[0].b || mo; ve(); toast(`${them.active ? "Chưa bật được" : "Bot đang chạy nên chưa lưu được"}: ${l[0].loi}`, true); return false; }
      const dg = dong(kb); if (dg.length > 60000) { toast("Bot dài quá, anh tách thành hai bot nhé", true); return false; }
      await must(sb.from("td_bot_rules").update({ reply: dg, keywords: r.keywords, channel: r.channel, ...them }).eq("id", r.id)); Object.assign(r, them);
      try { localStorage.removeItem(khoaNhap); } catch { /* không sao */ } moc = JSON.stringify([kb, r.keywords, r.channel]); trangThai(); return true;
    };
    $("#luu", main).addEventListener("click", async () => { if (await luu()) toast(r.active ? "Đã lưu, khách thấy bản mới ngay" : "Đã lưu"); });
    $("#tog", main).addEventListener("click", async () => { const bat = !r.active; if (bat && !KB.soat(kb).length && !(await nhanMoi())) return; if (await luu({ active: bat })) { $("#tog", main).textContent = bat ? "Tắt bot" : "Bật bot"; toast(bat ? "Bot đang chạy" : "Đã tắt bot"); trangThai(); } });
    $("#bo", main)?.addEventListener("click", () => { try { localStorage.removeItem(khoaNhap); } catch { /* không sao */ } route(); });
    mo = kb.buoc[0]?.id || null; ve();
  }
  return { list, edit, tenRule, bot: (id) => (id ? edit(id) : list()) };
};
