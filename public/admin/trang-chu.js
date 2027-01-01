/*
 * Quản trị → Trang chủ: kéo đổi thứ tự các ô, ẩn/hiện, sửa chữ, thêm ô mới, xoá vào thùng rác, khôi phục.
 * Ghi vào src/data/trang-chu.json (thứ tự, ô tự viết, thùng rác), hoso9x.json (hồ sơ, trường, album), cat-xet.json (nhạc), settings.json (menu, lời chào, tên trang, logo; phần này vẽ bằng caiDat trong admin.js).
 * Bấm "Lưu và đưa lên web" là một commit, GitHub Actions tự dựng lại trang. Không cần máy tính của anh hay Claude.
 */
window.TrangChuUI = (h) => {
  "use strict";
  const { $, $$, esc, app, shell, bindShell, getFile, commitChanges, b64ToText, toast, openDialog, closeDialog, openImageDialog, mediaSrc, mediaFallback, watchDeploy, deployHtml, caiDat } = h;
  const FILE = { tc: "src/data/trang-chu.json", hoso: "src/data/hoso9x.json", nhac: "src/data/cat-xet.json", sos: "src/data/sos.json", cd: "src/data/settings.json" }, NHAP = "lvt-trang-chu-nhap";
  // [tên mặc định, giải thích, có sửa được chữ và nút không]
  const CO = {
    "gioi-thieu": ["Lời giới thiệu", `Lời chào và logo sửa ở đầu trang này. <button type="button" class="btn small" data-mocd="cd-loi">Sửa lời chào</button>`], "bai-viet": ["Bài viết", `Tự lấy các bài đã đăng. Viết và sửa ở <a href="#/posts">Bài viết</a>.`],
    sos: ["SOS · Cứu trợ khẩn cấp", `Các số này hiện ở trang chủ và <a href="https://sos.luuvantuan.com/" target="_blank" rel="noopener">trang SOS</a>. Sửa số thì gọi thử hoặc xem báo chính thống trước.`, true],
    "ho-so": ["Hồ sơ 9x", "Chưa có dòng nào thì ô này tự ẩn trên web."], album: ["Album ảnh xưa", "Chưa có ảnh nào thì ô này tự ẩn trên web."],
    "tuoi-tho": ["Góc tuổi thơ", `Trò chơi, thú cưng, máy cát-xét. Danh sách nhạc của băng cát-xét ở dưới: link SoundCloud chính chủ, hoặc bài trong <a href="#/media">Thư viện Media</a> (mở bài, bấm Cho vào băng cát-xét).`], "luu-but": ["Lưu bút", `Duyệt lời nhắn ở <a href="#/luu-but">Lưu bút</a>.`],
    "truong-xua": ["Trường xưa", "Danh sách trường và lời mời học cùng.", true], "cua-hang": ["Cửa hàng", "Lời mời vào shop. Món hàng sửa ở Tự động hoá → Sản phẩm.", true],
  };
  const ICON = [["note", "Tờ ghi chú"], ["letter", "Lá thư"], ["notebook", "Quyển vở"], ["bag", "Cặp sách"], ["shop", "Cửa hàng"], ["camera", "Máy ảnh"], ["cassette", "Băng cát-xét"], ["game", "Trò chơi"], ["friends", "Bạn bè"], ["floppy", "Đĩa mềm"], ["lamp", "Đèn dầu"], ["sos", "Phao cứu sinh"]];
  // Danh sách con: [file, khoá, tên một dòng, các cột]
  const DS = {
    sos: ["sos", "so", "số khẩn cấp", [["so", "Số gọi", "114"], ["ten", "Tên"], ["khi", "Gọi khi nào"]]],
    "ho-so": ["hoso", "profile", "dòng", [["label", "Mục", "Quê"], ["value", "Nội dung", "Thanh Chương, Nghệ An"]]],
    album: ["hoso", "album", "ảnh", [["src", "Ảnh"], ["caption", "Chú thích"], ["year", "Năm"]]],
    "truong-xua": ["hoso", "schools", "trường", [["name", "Tên trường"], ["years", "Năm học", "1998-2003"], ["note", "Ghi chú", "lớp 5A"]]],
    "tuoi-tho": ["nhac", "bai", "bài nhạc", [["title", "Tên bài"], ["by", "Ca sĩ"], ["url", "Link nhạc", "https://soundcloud.com/… hoặc /music/ten-bai.mp3"]]],
  };
  let d, moc, sha, mo = "", ban = false;
  const chep = (x) => JSON.parse(JSON.stringify(x)), chuoi = (x) => JSON.stringify(x, null, 2) + "\n", ds = (id) => d[DS[id][0]][DS[id][1]];
  const ra = (f) => chuoi(f === "cd" ? caiDat.chuan(d.cd) : d[f]);
  const tenO = (k) => (CO[k.id] ? k.ten || CO[k.id][0] : k.ten || "Ô mới chưa đặt tên"), doi = () => Object.keys(FILE).filter((f) => ra(f) !== moc[f]);
  const laMa = (s) => /^\s*<(!doctype|!--|[a-z][\w-]*[\s/>])/i.test(s || "");
  // Hình mặc định của ô có sẵn (đúng với src/views/Home.astro)
  const MAC_DINH = { sos: "sos", "gioi-thieu": "lamp", "bai-viet": "notebook", "ho-so": "letter", album: "camera", "tuoi-tho": "cassette", "luu-but": "letter", "truong-xua": "bag", "cua-hang": "shop" };
  const oHinh = (k) => { const rieng = (k.icon || "").startsWith("/"), chon = rieng ? "anh" : k.icon || (CO[k.id] ? "" : "note");
    return `<div class="tc-hang"><label class="tc-f">Hình nhỏ<select class="input" data-k="icon">${CO[k.id] ? `<option value="">Mặc định (${ICON.find(([v]) => v === MAC_DINH[k.id])?.[1] || "có sẵn"})</option>` : ""}${rieng ? `<option value="${esc(k.icon)}" selected>Ảnh của anh</option>` : ""}${ICON.map(([v, t]) => `<option value="${v}" ${chon === v ? "selected" : ""}>${t}</option>`).join("")}</select></label>${rieng ? `<img src="${esc(mediaSrc(k.icon))}" alt="" width="40" height="40" style="object-fit:contain">` : ""}<button type="button" class="btn small" data-hinh>Tải hình của mình</button></div>`; };
  // Giống slugify ở src/duong.ts. Lưu lần đầu là chốt đường dẫn, sau này đổi tên ô thì link cũ vẫn chạy.
  const duongTu = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[đĐ]/g, "d").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  // Ô có sẵn có trang riêng, giống TRANG_RIENG ở src/trang-chu.ts
  const TRANG = { "tuoi-tho": "game-tuoi-tho", "luu-but": "luu-but", "truong-xua": "hoc-truc-tuyen" };
  const oSeo = (k) => `<details class="tc-seo" ${k.seoTen || k.seoMoTa || k.bai ? "open" : ""}><summary>Tìm trên Google (tự làm sẵn, anh sửa nếu muốn)</summary>
      ${TRANG[k.id] ? `<p class="hint">Ô này có trang riêng: <a href="https://luuvantuan.com/${TRANG[k.id]}/" target="_blank" rel="noopener">luuvantuan.com/${TRANG[k.id]}/</a></p>` : k.mien ? `<p class="hint">Trang chính của ô này là miền riêng: <a href="https://${esc(k.mien)}/" target="_blank" rel="noopener">${esc(k.mien)}</a>. Sửa ở đây, lưu xong khoảng 10 phút là miền đó đổi theo.</p>` : `<p class="hint">Ô có mã HTML, video hoặc bài dài tự có trang riêng: luuvantuan.com/${esc(duongTu(k.duong || k.ten) || "ten-o")}/</p>
      ${o("Đường dẫn (đổi thì link cũ đã gửi sẽ hỏng)", "duong", k.duong, `maxlength="80" placeholder="${esc(duongTu(k.ten))}"`)}`}
      ${o("Đường dẫn phụ, gõ vào cũng tới trang này (cách nhau bằng dấu phẩy)", "duongPhu", k.duongPhu, 'maxlength="160" placeholder="bxcd, banhxecuocdoi"')}
      ${o("Tiêu đề trên Google", "seoTen", k.seoTen, `maxlength="70" placeholder="${esc(k.ten || "")}"`)}
      <label class="tc-f">Mô tả trên Google<textarea class="textarea" data-k="seoMoTa" rows="2" maxlength="170" placeholder="Để trống là tự lấy từ nội dung">${esc(k.seoMoTa || "")}</textarea></label>
      <label class="tc-f">Bài viết ở trang riêng (cách một dòng trống là sang đoạn mới, ## đầu dòng là tiêu đề, ### là tiêu đề nhỏ hơn, - là gạch đầu dòng, 1. là đánh số, > là câu mẫu có nút Chép, **chữ** là in đậm, [chữ](link) là link)<textarea class="textarea" data-k="bai" rows="${k.chiTrang ? 16 : 5}">${esc(k.bai || "")}</textarea></label>
      <label class="tc-f">Ngày cập nhật, hiện cuối bài và báo cho Google (sửa nội dung nhiều thì đổi)<input class="input" type="date" data-k="capNhat" value="${esc(k.capNhat || "")}"></label>
      ${TRANG[k.id] ? `<div class="tc-hang"><button type="button" class="tc-anh lon" data-anh>${k.anh ? `<img src="${esc(mediaSrc(k.anh))}" alt="">` : "+ Ảnh"}</button><span class="hint">Ảnh hiện khi gửi link trang này</span>${k.anh ? `<button type="button" class="btn small" data-boanh>Gỡ ảnh</button>` : ""}</div>` : ""}</details>`;
  const maYt = (u) => /(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/))[\w-]{11}/.test(u || "");
  const linkOk = (u) => /^(https?:\/\/[^\s]+\.[^\s]+|\/(?!\/)|#|mailto:|tel:)/i.test(String(u || "").trim());

  function soat() { // chỗ chưa ổn thì chỉ đúng ô để anh sửa
    const l = caiDat.soat(d.cd); const co = (id, t) => l.push({ id, t });
    for (const k of d.tc.khoi) {
      if (!CO[k.id] && !k.an) {
        if (!k.ten?.trim()) co(k.id, "Ô mới chưa có tên");
        if (!(k.chu?.trim() || k.anh || k.video || k.nut || k.tro || (k.chiTrang && k.bai?.trim()))) co(k.id, `Ô "${tenO(k)}" chưa có nội dung`);
        if (k.video && !maYt(k.video)) co(k.id, `Ô "${tenO(k)}": link video phải là link YouTube`);
        if (k.nut && !linkOk(k.link)) co(k.id, `Ô "${tenO(k)}": nút "${k.nut}" chưa có link đúng`);
        if (k.link && !k.nut) co(k.id, `Ô "${tenO(k)}": có link nhưng chưa có chữ trên nút`);
      }
      if (!DS[k.id]) continue; const [, , ten, cot] = DS[k.id];
      ds(k.id).forEach((r, i) => {
        const thieu = cot.slice(0, k.id === "album" || k.id === "truong-xua" ? 1 : cot.length).find(([c]) => !String(r[c] || "").trim());
        if (thieu) co(k.id, `${tenO(k)}: ${ten} số ${i + 1} chưa có ${thieu[1].toLowerCase()}`);
        else if (k.id === "sos" && !/^\+?[\d .]{3,16}$/.test(r.so)) co(k.id, `${tenO(k)}: "${r.so}" không phải số điện thoại`);
        else if (k.id === "tuoi-tho" && !/^(https:\/\/(www\.|m\.|on\.)?soundcloud\.com\/|\/music\/[\w.-]+\.(mp3|m4a)$)/.test(r.url)) co(k.id, `${tenO(k)}: "${r.title}" phải dùng link https://soundcloud.com/… hoặc /music/ten-bai.mp3`);
      });
    }
    return l;
  }
  const luuNhap = () => { try { doi().length ? localStorage.setItem(NHAP, JSON.stringify({ d: { ...d, cd: caiDat.nhap(d.cd) }, sha })) : localStorage.removeItem(NHAP); } catch { /* máy không cho lưu nháp thì thôi */ } };
  function nutLuu() {
    luuNhap(); const n = doi().length, b = $("#tc-luu"); if (!b) return;
    b.disabled = !n || ban; $("#tc-tt").textContent = ban ? "Đang lưu…" : n ? "Có thay đổi chưa lưu" : "Đã khớp với web"; $("#tc-bo").hidden = !n || ban;
  }
  const o = (nhan, k, v, them = "") => `<label class="tc-f">${nhan}<input class="input" data-k="${k}" value="${esc(v || "")}" ${them}></label>`;
  function danhSach(id) {
    const [, , ten, cot] = DS[id], l = ds(id);
    return `<div class="tc-ds" data-ds="${id}">${l.map((r, i) => `<div class="tc-d" data-i="${i}"><button type="button" class="keo-tay d" aria-label="Kéo để đổi thứ tự">⠿</button>
      ${cot.map(([c, nhan, goi]) => (c === "src" ? `<button type="button" class="tc-anh" data-anhds title="Đổi ảnh">${r.src ? `<img src="${esc(mediaSrc(r.src))}" alt="">` : "Chọn ảnh"}</button>` : `<label class="tc-f">${nhan}<input class="input" data-c="${c}" value="${esc(r[c] || "")}" placeholder="${esc(goi || "")}"></label>`)).join("")}
      <button type="button" class="btn small danger" data-xoads>Xoá</button></div>`).join("") || `<p class="hint">Chưa có ${ten} nào.</p>`}</div>
      <button type="button" class="btn small" data-themds="${id}">+ Thêm ${ten}</button>`;
  }
  function than(k) {
    if (CO[k.id]) return `<p class="hint">${CO[k.id][1]}</p>${o("Tên ô trên web", "ten", k.ten, `maxlength="60" placeholder="${esc(CO[k.id][0])}"`)}
      ${oHinh(k)}
      ${CO[k.id][2] ? `<label class="tc-f">Lời mời<textarea class="textarea" data-k="chu" rows="2" maxlength="400" placeholder="Để trống là dùng lời có sẵn">${esc(k.chu || "")}</textarea></label>${o("Chữ trên nút", "nut", k.nut, 'maxlength="40" placeholder="Để trống là dùng chữ có sẵn"')}` : ""}
      ${DS[k.id] ? danhSach(k.id) : ""}${TRANG[k.id] ? oSeo(k) : ""}<p class="hint">Tên và lời sửa ở đây dùng cho trang tiếng Việt.</p>`;
    return `${o("Tên ô", "ten", k.ten, 'maxlength="60"')}${oHinh(k)}
      <label class="tc-f">Nội dung: gõ chữ (cách một dòng trống là sang đoạn mới) hoặc dán cả mã HTML<textarea class="textarea" data-k="chu" rows="${laMa(k.chu) ? 12 : 5}" ${laMa(k.chu) ? 'spellcheck="false" style="font-family:monospace;font-size:12px"' : ""}>${esc(k.chu || "")}</textarea></label>
      ${laMa(k.chu) ? `<p class="hint">Đang là mã HTML (${k.chu.length.toLocaleString("vi-VN")} ký tự), lên web sẽ chạy trong một khung riêng.${/<html[\s>]/i.test(k.chu) && !/<\/html>/i.test(k.chu) ? " <b>Mã này bị thiếu phần cuối, xoá ô này đi rồi dán lại cả mã.</b>" : ""}</p>` : ""}
      <div class="tc-hang"><button type="button" class="tc-anh lon" data-anh>${k.anh ? `<img src="${esc(mediaSrc(k.anh))}" alt="">` : "+ Ảnh"}</button>${k.anh ? `${o("Mô tả ảnh", "alt", k.alt, 'maxlength="160"')}<button type="button" class="btn small" data-boanh>Gỡ ảnh</button>` : ""}</div>
      ${o("Link video YouTube (không bắt buộc)", "video", k.video, 'placeholder="https://www.youtube.com/watch?v=…"')}
      <div class="tc-hang">${o("Chữ trên nút (không bắt buộc)", "nut", k.nut, 'maxlength="40"')}${o("Bấm nút thì mở", "link", k.link, 'placeholder="https://… hoặc /ten-bai/"')}</div>
      ${oSeo(k)}
      <label class="checkbox"><input type="checkbox" data-k="chiVi" ${k.chiVi ? "checked" : ""}> Chỉ hiện ở trang tiếng Việt</label>
      <label class="checkbox"><input type="checkbox" data-k="chiTrang" ${k.chiTrang ? "checked" : ""}> Chỉ làm trang riêng cho Google, không hiện ở trang chủ</label>`;
  }
  const RAC = { khoi: "Ô", profile: "Dòng hồ sơ", album: "Ảnh", schools: "Trường", bai: "Bài nhạc", so: "Số khẩn cấp" }, tenRac = (r) => r.v.ten || r.v.name || r.v.title || r.v.caption || (r.v.label && `${r.v.label}: ${r.v.value}`) || r.v.src?.split("/").pop() || "không tên";
  function ve() {
    const loi = soat(); $("#tc-ds").innerHTML = d.tc.khoi.map((k) => { const x = loi.filter((y) => y.id === k.id), rong = ["ho-so", "album"].includes(k.id) && !ds(k.id).length;
      return `<div class="card tc-o ${mo === k.id ? "mo" : ""} ${k.an ? "an" : ""}" data-id="${esc(k.id)}"><div class="tc-dau"><button type="button" class="keo-tay o" aria-label="Kéo để đổi thứ tự">⠿</button>
        <button type="button" class="tc-ten" data-mo aria-expanded="${mo === k.id}"><b>${esc(tenO(k))}</b><span>${k.an ? "Đang ẩn" : rong ? "Chưa có gì nên web tự ẩn" : CO[k.id] ? "" : k.chiTrang ? "Chỉ có trang riêng, không hiện ở trang chủ" : "Ô anh tự thêm"}</span></button>
        <label class="checkbox"><input type="checkbox" data-hien ${k.an ? "" : "checked"}> Hiện</label>${CO[k.id] ? "" : `<button type="button" class="btn small" data-chep>Nhân bản</button><button type="button" class="btn small danger" data-xoa>Xoá</button>`}</div>
        ${mo === k.id ? `<div class="tc-than">${than(k)}</div>` : ""}${x.length ? `<p class="tc-loi">${x.map((y) => esc(y.t)).join("<br>")}</p>` : ""}</div>`; }).join("");
    const rac = d.tc.rac; $("#tc-rac").innerHTML = `<details ${$("#tc-rac details")?.open ? "open" : ""}><summary>Thùng rác (${rac.length})</summary>${rac.map((r, i) => `<div class="tc-r"><span>${RAC[r.t] || ""}: <b>${esc(tenRac(r))}</b> · xoá ${new Date(r.luc).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" })}</span><button type="button" class="btn small" data-kp="${i}">Khôi phục</button></div>`).join("") || `<p class="hint">Trống.</p>`}</details>`;
    $$("#tc-ds img").forEach((i) => i.addEventListener("error", mediaFallback, { once: true }));
    $$(".tc-ds").forEach((b) => window.keoXep(b, { item: ".tc-d", tay: ".keo-tay.d", xong: (a, z) => { window.doiCho(ds(b.dataset.ds), a, z); ve(); } }));
    nutLuu();
  }
  const vutRac = (t, v) => d.tc.rac.unshift({ t, luc: new Date().toISOString(), v });

  const moCd = (id) => { const x = document.getElementById(id); x.open = true; x.scrollIntoView({ block: "start" }); };
  async function luu() {
    const l = soat(); if (l.length) { if (l[0].id.startsWith("cd-")) { moCd(l[0].id); return toast(l[0].t, true); } mo = l[0].id; ve(); $(`.tc-o[data-id="${CSS.escape(mo)}"]`)?.scrollIntoView({ block: "center" }); return toast(l[0].t, true); }
    for (const k of d.tc.khoi) if (k.loai && (k.duong || k.ten)) {
      const goc = duongTu(k.duong || k.ten); let s = goc; for (let i = 2; d.tc.khoi.some((x) => x !== k && x.duong === s); i++) s = `${goc}-${i}`;
      if (s) k.duong = s; else delete k.duong;
    }
    ban = true; nutLuu(); const f = doi(), gui = Object.fromEntries(f.map((x) => [x, ra(x)]));
    try {
      // Có ai (máy khác) vừa sửa cùng file thì dừng, không ghi đè
      for (const x of f) { const m = await getFile(FILE[x]).catch((e) => { if (e.status === 404) return { sha: "" }; throw e; }); if (m.sha !== sha[x]) throw new Error("Trang chủ vừa được sửa ở máy khác. Bản của anh vẫn giữ trên máy này, tải lại trang rồi chọn dùng bản nháp."); }
      if (f.includes("cd")) await caiDat.taiLogo(d.cd);
      const c = await commitChanges(f.map((x) => ({ path: FILE[x], content: gui[x] })), "Sửa trang chủ");
      for (const x of f) { moc[x] = gui[x]; sha[x] = (await getFile(FILE[x], c)).sha; }
      toast("Đã lưu. Web đổi sau 1 đến 2 phút."); watchDeploy(c);
    } catch (e) { toast("Chưa lưu được: " + e.message, true); } finally { ban = false; nutLuu(); }
  }
  async function mo_() {
    app.innerHTML = shell("trangchu", `<p class="boot">Đang tải trang chủ…</p>`); bindShell();
    let taiVe; try { taiVe = await Promise.all(Object.entries(FILE).map(async ([k, f]) => { const x = await getFile(f); return [k, JSON.parse(b64ToText(x.content)), x.sha]; })); }
    catch (e) { app.innerHTML = shell("trangchu", `<div class="empty">Không đọc được trang chủ: ${esc(e.message)}</div>`); return bindShell(); }
    if (location.hash !== "#/trang-chu") return;
    d = Object.fromEntries(taiVe.map(([k, v]) => [k, v])); sha = Object.fromEntries(taiVe.map(([k, , s]) => [k, s]));
    moc = Object.fromEntries(Object.keys(FILE).map((f) => [f, ra(f)]));
    d.tc.rac ||= []; for (const id of Object.keys(CO)) if (!d.tc.khoi.some((k) => k.id === id)) d.tc.khoi.push({ id });
    let n; try { n = JSON.parse(localStorage.getItem(NHAP) || "null"); } catch { n = null; }
    if (n?.d?.tc?.khoi && (JSON.stringify(n.sha) === JSON.stringify(sha) || confirm("Có bản nháp chưa lưu trên máy này, nhưng web đã đổi từ lúc đó. Dùng bản nháp? Bấm Huỷ là lấy bản đang trên web."))) { d = { ...d, ...n.d }; toast("Đã mở lại bản anh đang sửa dở"); }
    app.innerHTML = shell("trangchu", `<div id="deploy-slot">${deployHtml()}</div><div class="page-head"><h1>Trang chủ</h1></div>
      <p class="hint">Mọi thứ của trang chủ ở đây, sửa xong bấm Lưu một lần.</p><div id="tc-cd">${caiDat.html(d.cd)}</div>
      <div class="page-head tc-dau2"><h2>Các ô trên trang chủ</h2><button class="btn" type="button" id="tc-them">+ Thêm ô</button></div>
      <p class="hint">Nắm ⠿ kéo lên xuống để đổi chỗ. Bấm tên ô để sửa. Bỏ tick Hiện là ẩn khỏi web.</p><div id="tc-ds"></div><div class="card" id="tc-rac"></div>
      <div class="tc-duoi"><button class="btn primary" type="button" id="tc-luu">Lưu và đưa lên web</button><button class="btn" type="button" id="tc-bo" hidden>Bỏ thay đổi</button><span class="hint" id="tc-tt" role="status"></span><a class="btn" href="https://luuvantuan.com/" target="_blank" rel="noopener">Xem web</a></div>`);
    bindShell(); caiDat.gan(d.cd, $("#tc-cd"), nutLuu); ve();
    const B = $("#tc-ds"), kh = (e) => d.tc.khoi.find((k) => k.id === e.target.closest(".tc-o")?.dataset.id);
    window.keoXep(B, { item: ".tc-o", tay: ".keo-tay.o", xong: (a, z) => { window.doiCho(d.tc.khoi, a, z); ve(); } });
    B.addEventListener("input", (e) => {
      const k = kh(e), t = e.target; if (!k) return; const dong = t.closest(".tc-d");
      if (t.dataset.c && dong) ds(k.id)[+dong.dataset.i][t.dataset.c] = t.value;
      else if (t.dataset.k) { const v = t.type === "checkbox" ? t.checked : t.value; if (v) k[t.dataset.k] = v; else delete k[t.dataset.k]; if (t.dataset.k === "ten") $(".tc-ten b", t.closest(".tc-o")).textContent = tenO(k); }
      else return; nutLuu();
    });
    B.addEventListener("change", (e) => { if (e.target.matches('[data-k="icon"]')) return ve();
      // Chỉ vẽ lại khi chữ đổi thành mã HTML (hoặc ngược lại), kẻo đang gõ sang ô khác thì mất chữ
      if (e.target.matches('[data-k="chu"]')) { if (laMa(e.target.value) !== (e.target.getAttribute("spellcheck") === "false") && kh(e)?.loai) ve(); return; } if (!e.target.matches("[data-hien]")) return; const k = kh(e); if (e.target.checked) delete k.an; else k.an = true; ve(); });
    B.addEventListener("click", (e) => {
      const k = kh(e), c = (s) => e.target.closest(s); if (!k) return; const dong = c(".tc-d");
      if (c("[data-mocd]")) moCd(c("[data-mocd]").dataset.mocd);
      else if (c("[data-mo]")) { mo = mo === k.id ? "" : k.id; ve(); }
      else if (c("[data-chep]")) { const m = { ...chep(k), id: ma(), ten: (k.ten || "Ô") + " (bản sao)" }; delete m.duong; delete m.mien; delete m.duongPhu; delete m.tro; d.tc.khoi.splice(d.tc.khoi.indexOf(k) + 1, 0, m); mo = m.id; ve(); }
      else if (c("[data-xoa]")) { d.tc.khoi = d.tc.khoi.filter((x) => x !== k); vutRac("khoi", k); ve(); toast(`Đã bỏ "${tenO(k)}" vào thùng rác ở cuối trang`); }
      else if (c("[data-xoads]")) { const [v] = ds(k.id).splice(+dong.dataset.i, 1); if (Object.values(v).some((x) => String(x || "").trim())) vutRac(DS[k.id][1], v); ve(); }
      else if (c("[data-themds]")) { ds(k.id).push(Object.fromEntries(DS[k.id][3].map(([x]) => [x, ""]))); ve(); $$(".tc-d", B).at(-1)?.querySelector("input")?.focus(); }
      else if (c("[data-anhds]")) openImageDialog(null, (p, alt) => { const r = ds(k.id)[+dong.dataset.i]; r.src = p; r.caption ||= alt; ve(); });
      else if (c("[data-anh]")) openImageDialog(null, (p, alt) => { k.anh = p; k.alt ||= alt; ve(); });
      else if (c("[data-hinh]")) openImageDialog(null, (p) => { k.icon = p; ve(); });
      else if (c("[data-boanh]")) { delete k.anh; delete k.alt; ve(); }
    });
    $("#tc-rac").addEventListener("click", (e) => {
      const i = e.target.closest("[data-kp]")?.dataset.kp; if (i === undefined) return; const [r] = d.tc.rac.splice(+i, 1);
      if (r.t === "khoi") { d.tc.khoi.push(d.tc.khoi.some((k) => k.id === r.v.id) ? { ...r.v, id: ma() } : r.v); mo = d.tc.khoi.at(-1).id; }
      else { const id = Object.keys(DS).find((x) => DS[x][1] === r.t); ds(id).push(r.v); mo = id; }
      ve(); toast(`Đã đưa "${tenRac(r)}" về lại, nhớ bấm Lưu`);
    });
    $("#tc-them").addEventListener("click", () => {
      const f = openDialog("Thêm ô mới", `<div class="tc-mau">${[["chu", "Chữ", "Lời nhắn, thông báo"], ["anh", "Ảnh", "Một ảnh và vài dòng"], ["video", "Video", "Video YouTube của anh"], ["nut", "Nút mời", "Lời mời kèm nút bấm"], ["ma", "Mã HTML", "Dán mã vào là chạy"]].map(([v, t, g]) => `<button type="button" data-mau="${v}"><b>${t}</b><span>${g}</span></button>`).join("")}</div>`, `<button class="btn" value="cancel" formnovalidate>Đóng</button>`);
      f.addEventListener("click", (e) => { const m = e.target.closest("[data-mau]")?.dataset.mau; if (!m) return; const k = { id: ma(), loai: "tu-viet", icon: { chu: "note", anh: "camera", video: "cassette", nut: "letter", ma: "floppy" }[m] }; d.tc.khoi.unshift(k); mo = k.id; closeDialog(); ve();
        const x = $(`.tc-o[data-id="${k.id}"]`); x.scrollIntoView({ block: "center" }); $(`[data-k=ten]`, x).focus({ preventScroll: true }); if (m === "anh") $("[data-anh]", x).click(); if (m === "ma") $("[data-k=chu]", x).placeholder = "Dán mã HTML vào đây"; });
    });
    $("#tc-luu").addEventListener("click", luu);
    $("#tc-bo").addEventListener("click", () => { if (!confirm("Bỏ hết thay đổi chưa lưu, quay về bản đang trên web?")) return; try { localStorage.removeItem(NHAP); } catch { /* không sao */ } mo_(); });
  }
  const ma = () => "o-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  const st = document.createElement("style");
  st.textContent = `#tc-cd{display:grid;gap:8px}.tc-cd{padding:4px 12px}.tc-cd>summary{cursor:pointer;font-weight:600;padding:10px 0}.tc-dau2{margin-top:22px}.tc-dau2 h2{margin:0;font-size:20px}#tc-ds,.tc-ds{display:grid;gap:8px}.tc-o{padding:8px 12px}.tc-o.an .tc-ten{opacity:.5}.tc-dau{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.tc-ten{flex:1;min-width:130px;text-align:left;background:none;border:0;padding:8px 0;cursor:pointer;font:inherit;color:inherit}.tc-ten span{display:block;color:var(--muted);font-size:13px}.tc-than{display:grid;gap:12px;padding:10px 0 8px;border-top:1px solid #0001;margin-top:6px}.tc-than .hint{margin:0}.tc-f{display:grid;gap:4px;font-size:13px;flex:1;min-width:130px}.tc-hang,.tc-d{display:flex;gap:8px;flex-wrap:wrap;align-items:end}.tc-d{background:#00000008;border-radius:8px;padding:8px}.tc-anh{width:72px;height:56px;border:1px dashed #0004;border-radius:6px;background:#fff;cursor:pointer;overflow:hidden;padding:0;font-size:12px}.tc-anh.lon{width:150px;height:100px;font-size:14px}.tc-anh img{width:100%;height:100%;object-fit:cover}.tc-loi{color:var(--danger);font-size:13px;margin:4px 0}#tc-rac{padding:12px;margin:14px 0}#tc-rac summary{cursor:pointer;font-weight:600}.tc-r{display:flex;justify-content:space-between;gap:10px;align-items:center;padding:8px 0;border-top:1px solid #0001}.tc-duoi{position:sticky;bottom:0;display:flex;gap:10px;align-items:center;flex-wrap:wrap;background:var(--bg,#f6f3ee);padding:12px 0;z-index:3}.tc-duoi a{margin-left:auto}.tc-mau{display:grid;grid-template-columns:1fr 1fr;gap:10px}.tc-mau button{padding:14px;border:1px solid #0002;border-radius:10px;background:#fff;cursor:pointer;text-align:left;font:inherit}.tc-mau span{display:block;color:var(--muted);font-size:13px}`;
  document.head.append(st);
  window.addEventListener("beforeunload", (e) => { if (d && location.hash === "#/trang-chu" && doi().length) e.preventDefault(); });
  return { mo: mo_ };
};
