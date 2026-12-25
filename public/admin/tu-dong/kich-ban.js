/*
 * Bộ máy chạy bot nhiều bước. Chạy y hệt ở hai nơi: khung "Thử bot" trong app và hàm Supabase bot-chat trả lời khách thật.
 * Hàm bot-chat đóng gói file này lúc triển khai: sửa ở đây thì đợi web cập nhật rồi triển khai lại hàm đó. Không dùng AI, không tốn phí.
 *
 * Bot cất trong td_bot_rules.reply dạng chữ JSON: {"kb":1,"ten":"…","buoc":[{id,loai,…}]}. Câu trả lời thường vẫn là chữ thường.
 *   loai: tin (chữ + nút), anh, hoi (xin tên / số / email / ghi chú), nhan (gắn, bỏ nhãn), re (rẽ hai nhánh), nguoi (gọi người thật, bot nghỉ)
 *   tiep: id bước kế, "ket" là dừng, để trống là bước ngay bên dưới. Nút: {chu, toi: den|link|goi, den, url, so}
 */
(() => {
  "use strict";
  const norm = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[đĐ]/g, "d").toLowerCase().replace(/\s+/g, " ").trim();
  function doc(reply) {
    if (!/^\s*\{\s*"kb"/.test(String(reply ?? ""))) return null;
    try { const k = JSON.parse(reply); return k && k.kb && Array.isArray(k.buoc) ? k : null; } catch { return null; }
  }
  const dien = (t, kh) => String(t ?? "").replace(/\{ten\}/gi, kh.name || "bạn").replace(/\{sdt\}/gi, kh.phone || "").replace(/\{email\}/gi, kh.email || "");
  const tim = (kb, id) => kb.buoc.findIndex((b) => b.id === id);
  const LOI_SAI = { phone: "Số này chưa đúng, bạn gửi lại giúp shop số điện thoại 10 chữ số nhé.", email: "Email này chưa đúng, bạn gửi lại giúp shop nhé.", name: "Bạn cho shop xin tên nhé.", note: "Bạn nhắn lại giúp shop nhé." };
  function hopLe(luu, text) {
    const t = String(text ?? "").trim();
    if (luu === "phone") { const m = t.replace(/[.\s()-]/g, "").match(/(?:\+?84|0)([35789]\d{8})(?!\d)/); return m ? "0" + m[1] : null; }
    if (luu === "email") { const m = t.match(/[^\s@<>"',;]+@[^\s@<>"',;]+\.[a-z]{2,}/i); return m ? m[0].toLowerCase().slice(0, 200) : null; }
    if (luu === "name") return t && t.length <= 80 && !/\d{5,}|https?:/.test(t) ? t : null;
    return t ? t.slice(0, 500) : null;
  }
  // Giờ Việt Nam, dạng phút trong ngày
  const phut = (now) => { const d = new Date(now + 7 * 3600_000); return d.getUTCHours() * 60 + d.getUTCMinutes(); };
  const gio = (s) => { const [h, m] = String(s || "0:0").split(":").map(Number); return (h || 0) * 60 + (m || 0); };
  function dung(b, kh, now) {
    if (b.khi === "co-sdt") return !!kh.phone;
    if (b.khi === "co-email") return !!kh.email;
    if (b.khi === "gio") { const p = phut(now), a = gio(b.tu), z = gio(b.den); return a <= z ? p >= a && p < z : p >= a || p < z; }
    return !!b.nhan && (kh.tags || []).includes(b.nhan);
  }
  const chuNut = (b) => (b.nut || []).filter((n) => String(n.chu || "").trim());
  const nutDen = (b) => chuNut(b).some((n) => n.toi !== "link" && n.toi !== "goi");
  /** Khách gõ chữ thay vì bấm: khớp tên nút, hoặc số thứ tự của nút. */
  function khopNut(b, text) {
    const t = norm(text), ds = chuNut(b); if (!t) return -1;
    const so = t.match(/^(\d{1,2})[.)]?$/); if (so && ds[so[1] - 1]) return Number(so[1]) - 1;
    let i = ds.findIndex((n) => norm(n.chu) === t); if (i >= 0) return i;
    i = ds.findIndex((n) => norm(n.chu).length >= 3 && ` ${t} `.includes(` ${norm(n.chu)} `)); return i;
  }
  /**
   * Chạy tiếp một bot. st null là bắt đầu; st {b, w: "nut"|"hoi", sai} là đang chờ khách. vao {text, nut} là thứ khách vừa gửi.
   * Trả về ra (các tin phải gửi), st (chờ tiếp ở đâu, null là xong), viec (gắn nhãn, lưu thông tin, gọi người), khop (false: khách nói chuyện khác).
   */
  function chay(kb, st, vao, khach, now = Date.now()) {
    const kh = { ...khach, tags: [...(khach.tags || [])] }, ra = [], viec = [];
    const ketqua = (s, khop = true) => ({ ra, st: s, viec, khop });
    const sau = (i) => { const t = kb.buoc[i].tiep; if (t === "ket") return -1; if (t) { const j = tim(kb, t); return j; } return i + 1 < kb.buoc.length ? i + 1 : -1; };
    const guiTin = (b) => ra.push({ text: dien(b.text, kh), b: b.id, nut: chuNut(b).map((n, i) => ({ i, chu: String(n.chu).trim().slice(0, 20), toi: n.toi === "link" || n.toi === "goi" ? n.toi : "den", url: n.url, so: n.so })) });
    let i = 0;
    if (st) {
      i = tim(kb, st.b); if (i < 0) return ketqua(null, false);
      const b = kb.buoc[i];
      if (st.w === "nut") {
        const k = Number.isInteger(vao?.nut) ? vao.nut : khopNut(b, vao?.text), n = chuNut(b)[k];
        if (!n || n.toi === "link" || n.toi === "goi") return ketqua(st, false);
        if (n.den === "ket") return ketqua(null);
        i = n.den ? tim(kb, n.den) : sau(i);
      } else {
        const boQua = /^(thoi|bo qua|khong|ko|huy)$/.test(norm(vao?.text)), v = boQua ? null : hopLe(b.luu, vao?.text);
        if (v === null && !boQua && (st.sai || 0) < 2) { ra.push({ text: dien(b.sai || LOI_SAI[b.luu] || LOI_SAI.note, kh), b: b.id, nut: [] }); return ketqua({ ...st, sai: (st.sai || 0) + 1 }); }
        if (v !== null) { if (b.luu !== "note") kh[b.luu] = v; viec.push({ k: "luu", truong: b.luu || "note", gia: v, hoi: String(b.text || "").slice(0, 120) }); }
        i = sau(i);
      }
    }
    for (let dem = 0; i >= 0 && i < kb.buoc.length && dem < 30; dem++) {
      const b = kb.buoc[i];
      if (b.loai === "tin") { if (String(b.text || "").trim()) guiTin(b); if (String(b.text || "").trim() && nutDen(b)) return ketqua({ b: b.id, w: "nut" }); }
      else if (b.loai === "anh") { if (/^(https:\/\/|\/images\/)\S+$/.test(b.url || "")) ra.push({ anh: b.url, text: "", b: b.id, nut: [] }); }
      else if (b.loai === "hoi") { ra.push({ text: dien(b.text, kh), b: b.id, nut: [] }); return ketqua({ b: b.id, w: "hoi" }); }
      else if (b.loai === "nhan") {
        const them = String(b.them || "").trim(), bo = String(b.bo || "").trim();
        if (them && !kh.tags.includes(them)) { kh.tags.push(them); viec.push({ k: "them", nhan: them }); }
        if (bo && kh.tags.includes(bo)) { kh.tags = kh.tags.filter((x) => x !== bo); viec.push({ k: "bo", nhan: bo }); }
      } else if (b.loai === "nguoi") {
        if (String(b.text || "").trim()) ra.push({ text: dien(b.text, kh), b: b.id, nut: [] });
        viec.push({ k: "nguoi", gio: Math.min(168, Math.max(1, Number(b.gio) || 12)) }); return ketqua(null);
      } else if (b.loai === "re") { const d = dung(b, kh, now) ? b.co : b.ko; if (d === "ket") return ketqua(null); i = d ? tim(kb, d) : sau(i); continue; }
      i = sau(i);
    }
    return ketqua(null);
  }
  /** Soát trước khi bật: trả về danh sách lỗi {b, loi}. */
  function soat(kb) {
    const loi = [], co = new Set(kb.buoc.map((b) => b.id)), den = (b, d, ten) => { if (d && d !== "ket" && !co.has(d)) loi.push({ b: b.id, loi: `${ten} trỏ tới bước đã xoá` }); };
    if (!kb.buoc.length) loi.push({ b: null, loi: "Bot chưa có bước nào" });
    for (const b of kb.buoc) {
      const chu = String(b.text || "").trim();
      if (["tin", "hoi"].includes(b.loai) && !chu) loi.push({ b: b.id, loi: "Chưa có lời nhắn" });
      if (/\[[^\]]*\]/.test(chu)) loi.push({ b: b.id, loi: "Còn chỗ [ ] chưa điền" });
      if (b.loai === "anh" && !/^(https:\/\/|\/images\/)\S+$/.test(b.url || "")) loi.push({ b: b.id, loi: "Chưa có ảnh" });
      if (b.loai === "nhan" && !b.them && !b.bo) loi.push({ b: b.id, loi: "Chưa chọn nhãn" });
      if (b.loai === "re" && (b.khi || "nhan") === "nhan" && !b.nhan) loi.push({ b: b.id, loi: "Chưa chọn nhãn để hỏi" });
      for (const n of chuNut(b)) {
        if (n.toi === "link" && !/^https:\/\/\S+$/.test(n.url || "")) loi.push({ b: b.id, loi: `Nút "${n.chu}" cần link bắt đầu bằng https://` });
        if (n.toi === "goi" && !/^(\+?84|0)\d{9}$/.test(String(n.so || "").replace(/\D/g, ""))) loi.push({ b: b.id, loi: `Nút "${n.chu}" chưa có số điện thoại đúng` });
        den(b, n.toi === "link" || n.toi === "goi" ? "" : n.den, `Nút "${n.chu}"`);
      }
      den(b, b.tiep, "Bước kế"); if (b.loai === "re") { den(b, b.co, "Nhánh Có"); den(b, b.ko, "Nhánh Không"); }
    }
    return loi;
  }
  /** Chọn câu trả lời theo từ khoá, giống nhau ở khung thử và ở hàm. */
  function chon(rules, text) {
    const t = ` ${norm(text)} `, tu = new Set(t.trim().split(" "));
    for (const r of rules) if (r.keywords?.some((k) => k && t.includes(norm(k)))) return r;
    for (const r of rules) if (r.keywords?.some((k) => { const w = norm(k).split(" ").filter(Boolean); return w.length >= 2 && w.every((x) => tu.has(x)); })) return r;
    return rules.find((r) => !r.keywords?.length) ?? null;
  }
  globalThis.KichBan = { norm, doc, chay, soat, chon, chuNut };
})();
