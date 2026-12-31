/*
 * Quản trị → Sửa chữ: sửa chữ trên những trang làm bằng mã mà không phải nhìn thấy mã.
 * Trang SOS: chữ đã sửa nằm ở "chu" trong src/data/sos.json, trang sos.luuvantuan.com tự tải về và thay.
 * Ô mã HTML (Bánh xe cuộc đời…): thay thẳng trong src/data/trang-chu.json. Ba trang chính sách: thay thẳng trong public/<trang>/index.html.
 */
(() => {
  "use strict";
  const VIET = /[à-ỹĂăĐđĨĩŨũƠơƯưÀ-Ỹ]/, CHU = /\p{L}{2}/u;
  const TT = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", nbsp: "\u00a0" };
  const giaiHtml = (s) => s.replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (_, k) => TT[k]);
  const maHtml = (s) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]).replace(/\u00a0/g, "&nbsp;");
  const giaiJs = (s) => s.replace(/\\(u\{[\da-f]+\}|u[\da-f]{4}|x[\da-f]{2}|[\s\S])/gi, (_, k) => (/^[ux]./i.test(k) ? String.fromCodePoint(parseInt(k.replace(/[ux{}]/gi, ""), 16)) : { n: "\n", t: "\t", r: "" }[k] ?? k));
  const maJs = (s, q) => s.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").split(q).join("\\" + q).replace(/\$\{/g, q === "`" ? "\\${" : "${");

  // Bỏ khoảng trắng hai đầu khỏi đoạn [a, b)
  const gon = (s, a, b) => { while (a < b && /\s/.test(s[a])) a++; while (b > a && /\s/.test(s[b - 1])) b--; return [a, b]; };

  /** Tìm mọi đoạn chữ người đọc thấy: [{ a, b, q, chu }]. q là "" với chữ HTML, là dấu nháy với chữ trong mã chạy. */
  function tach(s) {
    const ra = [];
    const them = (a, b, q, loc) => { [a, b] = gon(s, a, b); const chu = q ? giaiJs(s.slice(a, b)) : giaiHtml(s.slice(a, b)); if (a < b && loc.test(chu)) ra.push({ a, b, q, chu }); };
    // Chữ nằm trong một chuỗi của mã chạy; chuỗi có thể lẫn thẻ HTML, và gộp nhiều câu ngăn bằng dấu |
    const trongChuoi = (a, b, q) => {
      let x = a; const doan = s.slice(a, b), dong = doan.indexOf(">"), mo = doan.indexOf("<");
      if (dong >= 0 && (mo < 0 || dong < mo) && /^[^<>]*["']\s*>|^>/.test(doan)) x = a + dong + 1; // đuôi của một thẻ bị cắt giữa chừng
      while (x < b) { let m = s.indexOf("<", x); if (m < 0 || m >= b) m = b; else if (!/[a-z/!]/i.test(s[m + 1] || "")) { const m2 = s.indexOf("<", m + 1); m = m2 < 0 || m2 >= b ? b : m2; } s.slice(x, m).split("|").reduce((k, c) => (them(k, k + c.length, q, VIET), k + c.length + 1), x); if (m >= b) break; const d = s.indexOf(">", m); if (d < 0 || d >= b) break; x = d + 1; }
    };
    const maChay = (i, het, dongNgoac) => { // trả về vị trí ngay sau đoạn mã; dongNgoac: đang ở trong ${ }
      let sau = 0, truoc = "";
      while (i < het) {
        const c = s[i];
        if (/\s/.test(c)) { i++; continue; }
        if (c === "/" && s[i + 1] === "/") { const n = s.indexOf("\n", i); i = n < 0 ? het : n; continue; }
        if (c === "/" && s[i + 1] === "*") { const n = s.indexOf("*/", i); i = n < 0 ? het : n + 2; continue; }
        if (c === '"' || c === "'") { let j = i + 1; while (j < het && s[j] !== c) j += s[j] === "\\" ? 2 : 1; trongChuoi(i + 1, j, c); i = j + 1; truoc = '"'; continue; }
        if (c === "`") {
          let j = i + 1, dau = j;
          while (j < het && s[j] !== "`") {
            if (s[j] === "\\") j += 2; else if (s[j] === "$" && s[j + 1] === "{") { trongChuoi(dau, j, "`"); j = maChay(j + 2, het, true); dau = j; } else j++;
          }
          trongChuoi(dau, j, "`"); i = j + 1; truoc = '"'; continue;
        }
        if (c === "/" && (!truoc || /[(,=:[!&|?{};+\-*%<>~^]/.test(truoc) || /\b(return|typeof|case|in|of)$/.test(s.slice(Math.max(0, i - 12), i).trimEnd()))) { // biểu thức chính quy
          let j = i + 1, lop = false; while (j < het && (lop || s[j] !== "/") && s[j] !== "\n") { if (s[j] === "\\") j++; else if (s[j] === "[") lop = true; else if (s[j] === "]") lop = false; j++; }
          i = j + 1; truoc = '"'; continue;
        }
        if (dongNgoac && c === "{") sau++; if (dongNgoac && c === "}" && !sau--) return i + 1;
        truoc = c; i++;
      }
      return i;
    };
    let i = 0;
    while (i < s.length) {
      if (s.startsWith("<!--", i)) { const n = s.indexOf("-->", i); i = n < 0 ? s.length : n + 3; continue; }
      if (/^<![a-z]/i.test(s.slice(i, i + 3))) { const n = s.indexOf(">", i); i = n < 0 ? s.length : n + 1; continue; }
      const the = s[i] === "<" && s.slice(i).match(/^<(\/?[a-z][\w-]*)(?:"[^"]*"|'[^']*'|[^'">])*>/i);
      if (the) {
        const ten = the[1].toLowerCase(); i += the[0].length;
        if (["script", "style", "svg", "head"].includes(ten)) {
          const d = s.slice(i).search(new RegExp(`</${ten}\\s*>`, "i")), het = d < 0 ? s.length : i + d;
          if (ten === "script" && !/type=["'](?!module|text\/javascript)/i.test(the[0])) maChay(i, het, false);
          i = het;
        }
        continue;
      }
      let n = s[i] === "<" ? i + 1 : i; while (n < s.length && s[n] !== "<") n++; them(i, n, "", CHU); i = n;
    }
    return ra;
  }
  /** Thay chữ: doi là { chữ cũ: chữ mới }. Chữ giống nhau ở nhiều nơi thì thay hết, vì mã thường dùng chính chữ đó để tìm nhau. */
  function thay(s, doi) {
    const ds = tach(s); let ra = "", dau = 0;
    for (const x of ds) { if (!Object.hasOwn(doi, x.chu)) continue; const m = doi[x.chu]; ra += s.slice(dau, x.a) + (x.q ? maJs(m, x.q) : maHtml(m)); dau = x.b; }
    ra += s.slice(dau);
    // Đọc lại bản mới: phải ra đúng từng ấy đoạn với đúng chữ mới, lệch là dừng, không ghi
    const moi = tach(ra), can = ds.map((x) => (Object.hasOwn(doi, x.chu) ? doi[x.chu] : x.chu));
    if (moi.length !== can.length || moi.some((x, k) => x.chu !== can[k])) throw new Error("Chữ này làm hỏng trang nên em chưa lưu. Anh thử bỏ dấu lạ rồi lưu lại.");
    return ra;
  }
  const may = { tach, thay };
  if (typeof window === "undefined") { globalThis.SuaChuMay = may; return; }
  window.SuaChuMay = may;

  window.SuaChuUI = (h) => {
    const { $, $$, esc, app, shell, bindShell, getFile, commitChanges, banCu, b64ToText, toast, watchDeploy, deployHtml } = h;
    const TC = "src/data/trang-chu.json", SOS = "src/data/sos.json", WEB_SOS = "https://sos.luuvantuan.com/";
    const khongDau = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase();
    const json = (o) => JSON.stringify(o, null, 2) + "\n", coNhap = () => { try { return !!localStorage.getItem("lvt-trang-chu-nhap"); } catch { return false; } };
    const thanSos = (html) => (html.match(/<main>[\s\S]*?<\/main>/)?.[0] ?? "").replace(/<div class="goi">[\s\S]*?<\/div>/, "");
    let trang = [], t = null, doi = {}, ban = false;
    // Chữ đang sửa dở giữ trên máy này, đổi trang hay tắt máy vẫn còn
    const khoaNhap = () => "lvt-sua-chu-" + t.id;
    const giuNhap = () => { try { nDoi() ? localStorage.setItem(khoaNhap(), JSON.stringify(doi)) : localStorage.removeItem(khoaNhap()); } catch { /* máy không cho lưu nháp thì thôi */ } };

    const layTrang = async () => {
      const f = await getFile(TC), d = JSON.parse(b64ToText(f.content));
      const o = d.khoi.filter((k) => k.loai === "tu-viet" && /^\s*<(!doctype|!--|[a-z][\w-]*[\s/>])/i.test(k.chu || "")).map((k) => ({ id: "o-" + k.id, ten: k.ten || "Ô mã HTML", file: TC, o: k.id, web: k.mien ? `https://${k.mien}/` : `https://luuvantuan.com/${k.duong || ""}/` }));
      const tinh = [["dieu-khoan", "Điều khoản sử dụng"], ["chinh-sach-quyen-rieng", "Chính sách quyền riêng tư"], ["xoa-du-lieu", "Xoá dữ liệu"]];
      return [...o, { id: "sos", ten: "Trang SOS", file: SOS, web: WEB_SOS }, ...tinh.map(([k, ten]) => ({ id: k, ten, file: `public/${k}/index.html`, web: `https://luuvantuan.com/${k}/` }))];
    };
    const laySrc = (x, text) => (x.o ? JSON.parse(text).khoi.find((k) => k.id === x.o)?.chu ?? "" : text);
    async function moTrang(x) {
      const f = await getFile(x.file), text = b64ToText(f.content); t = { ...x, sha: f.sha, text }; doi = {};
      if (x.id === "sos") {
        const html = thanSos(await fetch(WEB_SOS + "?" + Date.now()).then((r) => { if (!r.ok) throw new Error("trang SOS chưa mở được"); return r.text(); })), chu = JSON.parse(text).chu || {};
        t.ds = [...new Set(tach(html).map((c) => c.chu))].map((goc) => ({ goc, chu: chu[goc] ?? goc }));
      } else t.ds = [...new Set(tach(laySrc(x, text)).map((c) => c.chu))].map((goc) => ({ goc, chu: goc }));
      try { const n = JSON.parse(localStorage.getItem(khoaNhap()) || "{}"); for (const c of t.ds) if (typeof n[c.goc] === "string" && n[c.goc] !== c.chu) doi[c.goc] = n[c.goc]; } catch { /* nháp hỏng thì bỏ */ }
    }
    const nDoi = () => Object.keys(doi).length;
    const nut = () => { const b = $("#sc-luu"); if (!b) return; b.disabled = ban || !nDoi(); $("#sc-tt").textContent = ban ? "Đang lưu…" : nDoi() ? `${nDoi()} chỗ đã sửa, chưa lưu.` : ""; $("#sc-bo").hidden = !nDoi(); };
    const veDs = () => {
      const q = khongDau($("#sc-tim").value.trim()), ds = t.ds.map((x, i) => ({ ...x, i, nay: doi[x.goc] ?? x.chu })).filter((x) => !q || khongDau(x.nay).includes(q) || khongDau(x.goc).includes(q));
      $("#sc-ds").innerHTML = ds.map((x) => `<textarea class="textarea sc-o${Object.hasOwn(doi, x.goc) ? " doi" : ""}" data-i="${x.i}" rows="${Math.min(8, Math.max(1, Math.ceil(x.nay.length / 90) + x.nay.split("\n").length - 1))}" aria-label="Chữ ${x.i + 1}">${esc(x.nay)}</textarea>`).join("") || `<p class="hint">Không thấy chữ này. Thử gõ ít chữ hơn.</p>`;
    };
    const veTrang = () => {
      $$("#sc-trang .btn").forEach((b) => { const on = b.dataset.t === t?.id; b.classList.toggle("primary", on); b.setAttribute("aria-pressed", on); });
      $("#sc-than").innerHTML = `<div class="sc-dau"><input class="input" id="sc-tim" type="search" placeholder="Gõ vài chữ anh thấy trên trang để tìm" aria-label="Tìm chữ"><a class="btn" href="${esc(t.web)}" target="_blank" rel="noopener">Xem trang</a></div>
        <div id="sc-ds"></div>
        <div class="tc-duoi"><button class="btn primary" type="button" id="sc-luu">Lưu và đưa lên web</button><button class="btn" type="button" id="sc-bo" hidden>Bỏ thay đổi</button><button class="btn" type="button" id="sc-cu">Lấy lại bản cũ</button><span class="hint" id="sc-tt" role="status"></span></div><div id="sc-lich"></div>`;
      veDs(); nut();
      $("#sc-tim").addEventListener("input", veDs);
      $("#sc-ds").addEventListener("input", (e) => {
        const x = t.ds[e.target.dataset.i], v = e.target.value.replace(/\r/g, "").trim();
        if (!v || v === x.chu) delete doi[x.goc]; else doi[x.goc] = v; // để trống là giữ chữ cũ
        e.target.classList.toggle("doi", Object.hasOwn(doi, x.goc)); giuNhap(); nut();
      });
      $("#sc-bo").addEventListener("click", () => { if (!confirm("Bỏ hết chữ vừa sửa mà chưa lưu?")) return; doi = {}; giuNhap(); veDs(); nut(); });
      $("#sc-luu").addEventListener("click", luu); $("#sc-cu").addEventListener("click", moBanCu);
    };
    // Ghi một nội dung mới của trang đang mở
    async function ghi(lam, loi) {
      if (t.file !== t.file.replace("src/data/", "") && coNhap()) return toast("Anh đang sửa dở ở mục Trang chủ. Vào đó bấm Lưu hoặc Bỏ thay đổi trước đã.", true);
      ban = true; nut();
      try {
        const m = await getFile(t.file); if (m.sha !== t.sha) throw new Error("Trang này vừa được sửa ở chỗ khác. Anh tải lại trang rồi sửa lại nhé.");
        const moi = lam(t.text), c = await commitChanges([{ path: t.file, content: moi }], loi);
        doi = {}; giuNhap();
        toast(t.id === "sos" || t.o ? "Đã lưu. Trang đổi sau vài phút." : "Đã lưu. Web đổi sau 1 đến 2 phút."); watchDeploy(c);
        const q = $("#sc-tim").value, nay = t; if (nay.id === "sos") { t.text = moi; t.sha = (await getFile(t.file, c)).sha; const chu = JSON.parse(t.text).chu || {}; t.ds.forEach((x) => (x.chu = chu[x.goc] ?? x.goc)); }
        else await moTrang({ ...nay });
        veTrang(); $("#sc-tim").value = q; veDs();
      } catch (e) { toast("Chưa lưu được: " + e.message, true); } finally { ban = false; nut(); }
    }
    const luu = () => ghi((text) => {
      if (t.id === "sos") { const d = JSON.parse(text), chu = { ...d.chu, ...doi }; for (const k of Object.keys(chu)) if (chu[k] === k) delete chu[k]; return json({ ...d, chu }); }
      if (!t.o) return thay(text, doi);
      const d = JSON.parse(text), k = d.khoi.find((x) => x.id === t.o); k.chu = thay(k.chu, doi); return json(d);
    }, `Sửa chữ: ${t.ten}`);
    async function moBanCu() {
      const box = $("#sc-lich"); box.innerHTML = `<p class="hint">Đang tìm các bản cũ…</p>`;
      try {
        const nay = t.id === "sos" ? JSON.stringify(JSON.parse(t.text).chu || {}) : laySrc(t, t.text), ds = [], thay_ = new Set([nay]);
        for (const c of await banCu(t.file)) {
          const x = b64ToText((await getFile(t.file, c.sha)).content), v = t.id === "sos" ? JSON.stringify(JSON.parse(x).chu || {}) : laySrc(t, x);
          if (v && !thay_.has(v)) { thay_.add(v); ds.push({ luc: c.luc, v }); }
        }
        box.innerHTML = ds.length ? `<p class="hint">Bấm vào ngày để trang này quay về bản đó.</p><div class="sc-cu">${ds.map((x, i) => `<button class="btn small" type="button" data-cu="${i}">${esc(new Date(x.luc).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" }))}</button>`).join("")}</div>` : `<p class="hint">Trang này chưa có bản cũ nào khác.</p>`;
        box.onclick = (e) => {
          const x = ds[e.target.closest("[data-cu]")?.dataset.cu]; if (!x || !confirm("Đưa trang này về bản đó? Bản hiện giờ vẫn lấy lại được ở đây.")) return;
          ghi((text) => { if (t.id === "sos") return json({ ...JSON.parse(text), chu: JSON.parse(x.v) }); if (!t.o) return x.v; const d = JSON.parse(text); d.khoi.find((k) => k.id === t.o).chu = x.v; return json(d); }, `Lấy lại bản cũ: ${t.ten}`);
        };
      } catch (e) { box.innerHTML = `<p class="hint">Chưa đọc được bản cũ: ${esc(e.message)}</p>`; }
    }
    async function mo() {
      app.innerHTML = shell("suachu", `<div id="deploy-slot">${deployHtml()}</div><div class="page-head"><h1>Sửa chữ</h1></div><p class="hint">Chọn trang, tìm chữ muốn đổi, gõ chữ mới rồi bấm Lưu.</p><div id="sc-trang" class="sc-cu"></div><div id="sc-than"><p class="boot">Đang tải…</p></div>
        <style>.sc-cu{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0 14px}.sc-dau{display:flex;gap:8px;margin-bottom:10px}.sc-dau .input{flex:1;min-width:0}.sc-o{display:block;margin:0 0 8px;min-height:0;resize:vertical}.sc-o.doi{border-color:#2f9e55;box-shadow:0 0 0 1px #2f9e55}</style>`);
      bindShell(); t = null; doi = {};
      const chon = async (x) => {
        $("#sc-than").innerHTML = `<p class="boot">Đang tải…</p>`;
        try { await moTrang(x); if (location.hash.startsWith("#/sua-chu")) veTrang(); } catch (e) { if ($("#sc-than")) $("#sc-than").innerHTML = `<div class="empty">Chưa mở được: ${esc(e.message)}</div>`; }
      };
      try { trang = await layTrang(); } catch (e) { $("#sc-than").innerHTML = `<div class="empty">Chưa mở được: ${esc(e.message)}</div>`; return; }
      if (!location.hash.startsWith("#/sua-chu")) return;
      $("#sc-trang").innerHTML = trang.map((x) => `<button class="btn" type="button" data-t="${esc(x.id)}">${esc(x.ten)}</button>`).join("");
      $("#sc-trang").addEventListener("click", (e) => { const x = trang.find((k) => k.id === e.target.closest("[data-t]")?.dataset.t); if (x && !ban) chon(x); });
      const dau = location.hash.split("/")[2]; await chon(trang.find((x) => x.id === dau) || trang[0]);
    }
    return { mo };
  };
})();
