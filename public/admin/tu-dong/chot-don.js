/* Đọc tin nhắn chốt đơn của khách thành tên, số điện thoại, địa chỉ, món. Chạy ngay trên máy, không gửi đi đâu, không dùng AI.
   Chỉ điền giúp: người bán luôn xem lại trước khi lên đơn. Chỗ nào không chắc thì để trống, không đoán. */
(() => {
  // Bỏ dấu nhưng giữ nguyên độ dài, để vị trí tìm được dùng lại được trên câu gốc
  const bo = (s) => [...s].map((c) => { const k = c.normalize("NFD")[0].toLowerCase(); return k === "đ" ? "d" : k.length === c.length ? k : c; }).join("");
  const TINH = "ha noi|hai phong|da nang|can tho|hue|ho chi minh|sai gon|nghe an|ha tinh|thanh hoa|quang binh|quang tri|quang nam|quang ngai|quang ninh|binh dinh|phu yen|khanh hoa|nha trang|ninh thuan|binh thuan|gia lai|kon tum|dak lak|dac lac|dak nong|lam dong|da lat|binh phuoc|tay ninh|binh duong|dong nai|vung tau|long an|tien giang|ben tre|tra vinh|vinh long|dong thap|an giang|kien giang|hau giang|soc trang|bac lieu|ca mau|bac ninh|bac giang|bac kan|cao bang|lang son|lao cai|yen bai|ha giang|tuyen quang|thai nguyen|phu tho|vinh phuc|hoa binh|son la|lai chau|dien bien|hai duong|hung yen|ha nam|nam dinh|thai binh|ninh binh";
  const DC = new RegExp(`(?<![a-z])(so nha|so \\d|ngo|ngach|hem|duong|pho|thon|xom|ap|to \\d|to dan pho|khoi|khu|kdc|kcn|xa|phuong|p\\.? ?\\d|quan|q\\.? ?\\d|huyen|thi tran|thi xa|tp|tphcm|hcm|thanh pho|tinh|chung cu|toa|tang|sn|kdt|khu do thi|cho|truong|benh vien|trung tam|cong ty|hn|sg|${TINH})(?![a-z])`);
  const NHAN = [["ten", /^(ho va ten|ho ten|ten nguoi nhan|nguoi nhan|ten khach)\s*[:\-]?\s*|^ten\s*[:\-]\s*/], ["sdt", /^(so dien thoai|dien thoai|sdt|dt|so dt|phone|zalo)\s*[:\-]?\s*$/], ["dc", /^(dia chi nhan hang|dia chi giao hang|dia chi)\s*[:\-]?\s*|^(d\/c|dc|giao)\s*[:\-]\s*/], ["ghi", /^(ghi chu|luu y|note)\s*[:\-]\s*/]];
  const DV = "(?:hu|hop|goi|chai|lo|kg|ky|ki|can|lang|cai|chiec|bo|tui|thung|set|combo|lit|l|cuon|doi|cay|phan|binh)";
  // Những chữ có mặt thì chắc chắn không phải tên người
  const KHONG = /(?<![a-z])(so|sn|to|gia|bao nhieu|con hang|khong|shop|cam on|thanks?|alo|hello|nhe|nha|vang|oke?|mua|ship)(?![a-z])/;
  const sua = (s) => s.replace(/^[\s,.;:\-–|+]+|[\s,.;:\-–|+]+$/g, "").replace(/\s{2,}/g, " ");

  // Tìm món: khách hay gọi tắt ("mật ong" cho "Mật ong Nghệ An 500ml"), nên khớp phần đầu tên, ít nhất hai chữ hoặc cả tên
  function timMon(cau, sp) {
    let s = bo(cau); const ra = [];
    const ung = sp.flatMap((p) => {
      const w = bo(p.name.normalize("NFC")).split(/[^a-z0-9]+/).filter(Boolean), r = [];
      for (let n = w.length; n >= Math.min(2, w.length); n--) r.push({ p, n, het: n === w.length, w: w.slice(0, n) });
      return r;
    }).sort((a, b) => b.n - a.n || b.het - a.het);
    const mo = [];
    for (const u of ung) {
      if (ra.some((x) => x.p === u.p)) continue;
      const m = new RegExp(`(?<![a-z0-9])${u.w.join("[^a-z0-9]+")}(?![a-z0-9])`).exec(s); if (!m) continue;
      // tên món một chữ thì phải đúng cả dấu khi khách có gõ dấu ("ơi" không phải "Ổi")
      const goc = cau.slice(m.index, m.index + m[0].length).toLowerCase(); if (u.w.length === 1 && goc !== bo(goc) && goc !== u.p.name.normalize("NFC").toLowerCase().split(/[^\p{L}\d]+/u).filter(Boolean)[0]) continue;
      // hai sản phẩm cùng khớp đúng đoạn này như nhau thì không biết khách muốn món nào
      const cung = ung.filter((v) => v.p !== u.p && v.n === u.n && v.w.join() === u.w.join() && !ra.some((x) => x.p === v.p));
      let a = m.index, b = a + m[0].length, sl = 1;
      const tr = new RegExp(`(?<![\\d.])(\\d{1,3})\\s*(?:x\\s*)?(?:${DV}\\s+)?$`).exec(s.slice(0, a)), sau = new RegExp(`^\\s*(?:(?:x|sl|so luong|:|-|\\*)\\s*)*(\\d{1,3})(?![\\d.]|\\s*(?:k|ml|g|gr|gram|nghin)(?![a-z]))\\s*(?:${DV}(?![a-z]))?`).exec(s.slice(b));
      if (tr) { sl = Number(tr[1]); a = tr.index; } else if (sau) { sl = Number(sau[1]); b += sau[0].length; }
      if (cung.length && !u.het) mo.push([u.p, ...cung.map((v) => v.p)].map((p) => p.name)); else ra.push({ p: u.p, qty: Math.max(1, Math.min(999, sl)) });
      cau = cau.slice(0, a) + "\n".repeat(b - a) + cau.slice(b); s = bo(cau);
    }
    return { ra, mo, cau };
  }

  function docTin(tin, sp = []) {
    let s = String(tin || "").normalize("NFC").replace(/\r/g, "").slice(0, 3000);
    const kq = { name: "", phone: "", email: "", address: "", note: "", items: [], mo: [], cod: null };
    const k0 = bo(s);
    if (/(?<![a-z])(cod|nhan hang (roi )?(moi )?(tra|thanh toan)|(tra|thanh toan)( tien)? khi nhan)(?![a-z])/.test(k0)) kq.cod = true;
    else if (/(?<![a-z])(ck|chuyen khoan)(?![a-z])/.test(k0)) kq.cod = false;
    const cat = (re) => { const m = re.exec(bo(s)); if (m) s = s.slice(0, m.index) + "\n" + s.slice(m.index + m[0].length); return m; };
    const so = /(?<!\d)(?:\+?84|0)[\s.\-]?(?:3|5|7|8|9)(?:[\s.\-]?\d){8}(?!\d)/.exec(s);
    if (so) { kq.phone = so[0].replace(/\D/g, "").replace(/^84/, "0"); s = s.slice(0, so.index).replace(/(sđt|sdt|số điện thoại|so dien thoai|đt|dt|zalo|số|phone)\s*[:\-]?\s*$/iu, "") + "\n" + s.slice(so.index + so[0].length); }
    s = s.replace(/(?:(?<!\p{L})e?-?mail\s*(?:là|:|-)?\s*)?([^\s@,;:<>"()]+@[^\s@,;:<>"()]+\.[^\s@,;:<>"()]+)/giu, (_, e) => { kq.email ||= e.replace(/\.+$/, "").toLowerCase(); return "\n"; });
    const mon = timMon(s, sp); s = mon.cau; kq.items = mon.ra; kq.mo = mon.mo;
    while (cat(/(?<![a-z])(ship cod|cod|ck|chuyen khoan( truoc)?|nhan hang (roi )?(moi )?(tra|thanh toan)( tien)?|(tra|thanh toan)( tien)? khi nhan( hang)?)(?![a-z])/));
    // Chữ chỉ việc mua ("cho em lấy", "ship về", "gửi tới") không phải tên hay địa chỉ
    while (cat(/(?<![a-z])((ship|gui|giao)( hang)?( cho)?( em| chi| anh| minh)?( ve| den| toi| qua)|ve dia chi|(cho|ban) (em|minh|chi|anh|toi)( xin| dat| lay| mua| them)*|(em|minh|chi|anh|toi) (lay|mua|dat|chot)|chot( don)?|(?:lay|mua)(?=\s*(?:\n|\d|$))|dat(?=[ \t]*\d))(?![a-z])/));
    // "đặt" gõ đủ dấu là đặt hàng, không phải tên Đạt. Nhãn nằm giữa câu ("... Tên người nhận Quốc Bảo") thì tách ra dòng riêng
    s = s.replace(/(?<!\p{L})đặt(?!\p{L})/giu, "\n");
    for (const re of [/(?<![a-z])(ho va ten|ho ten|ten nguoi nhan|nguoi nhan|ten khach|dia chi|ghi chu)(?![a-z])/g, /(?<![a-z])(ten|giao|d\/c|dc|luu y)(?=\s*:)/g, /(?<=[.,]\s*)ten(?=\s)/g]) s = [...bo(s).matchAll(re)].reverse().reduce((t, m) => t.slice(0, m.index) + "\n" + t.slice(m.index), s);
    const dc = [], du = [], la = (x) => /^\p{L}[\p{L}\s.]*$/u.test(x) && x.split(/\s+/).length <= 5 && !DC.test(bo(x)) && !KHONG.test(bo(x));
    for (let d of s.split(/[\n|;]+/).map(sua).filter(Boolean)) {
      const lb = NHAN.find(([, r]) => r.test(bo(d)));
      if (lb) {
        const v = sua(d.slice(lb[1].exec(bo(d))[0].length));
        if (lb[0] === "ten") kq.name ||= v; else if (lb[0] === "dc") { if (v) dc.push(v); } else if (lb[0] === "ghi") kq.note = v;
        continue;
      }
      // "Nguyễn Văn A, 12 Lê Lợi, Vinh" hoặc "Lan 12 Lê Lợi": tên đứng trước địa chỉ
      const dau = d.split(",");
      const coDc = (x) => DC.test(bo(x)) || /^\d+[a-z]?(\/\d+)*\s+\p{L}/iu.test(x);
      if (!kq.name && dau.length > 1 && la(sua(dau[0])) && coDc(sua(dau.slice(1).join(",")))) { kq.name = sua(dau[0]); d = sua(dau.slice(1).join(",")); }
      else if (!kq.name) { const m = /^(\p{L}[\p{L}\s.]*?)[\s,]+(?=(?:số\s+)?\d)/u.exec(d); if (m && la(sua(m[1])) && m[1].split(/\s+/).length <= 4) { kq.name = sua(m[1]); d = sua(d.slice(m[0].length)); } }
      if (coDc(d)) dc.push(d); else du.push(d);
    }
    const ten = (x) => sua(x.replace(/^(dạ\s+|vâng\s+|chào shop\s*|shop ơi\s*)*((em|mình|chị|anh|tôi)\s+)?(tên là|tên|là)\s+/iu, ""));
    for (const d of du) { const v = ten(d); if (!kq.name && la(v) && !/^(dạ|ạ|và|với|hi)(\s|$)/iu.test(v) && v.length > 1) kq.name = v; }
    kq.name = ten(kq.name).replace(/\s+(ạ|nhé|nha)$/iu, "").slice(0, 80);
    kq.address = dc.join(", ").replace(/^(về|ở|tới|đến|qua|tại)\s+/iu, "").replace(/\s+(ạ|nhé|nha|nhá)$/iu, "").slice(0, 300);
    return kq;
  }
  const duoi = (p) => { const x = String(p || "").replace(/\D/g, ""); return x.length >= 9 ? x.slice(-9) : ""; };
  globalThis.ChotDon = { docTin, duoi };
})();
