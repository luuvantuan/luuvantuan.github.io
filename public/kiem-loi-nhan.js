// Kiểm lời nhắn lưu bút trước khi gửi (anh Tuấn dặn 16/12/2026): ít nhất 100 ký tự không tính mặt cười, icon;
// phải có nghĩa, không spam. Supabase kiểm lại đúng các luật này (hàm public.luu_but_loi_nhan_loi), nên sửa ở đây
// thì sửa cả file supabase/2026-12-16-luu-but-loi-nhan.sql. Trả về mã lỗi hoặc "" khi hợp lệ.
(() => {
  if (window.kiemLoiNhan) return;
  const MIN = 100;
  const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2300}-\u{23FF}\u{2B00}-\u{2BFF}\u{FE00}-\u{FE0F}\u{200D}\u{20E3}\u{E0020}-\u{E007F}]/gu;
  const LINK = /(https?:\/\/|www\.|[\p{L}\p{N}-]+\.(com|net|org|vn|info|biz|xyz|top|io|me|co|shop|site|online|link|ly|club|vip|tk|ru|cn)(?![\p{L}\p{N}_])|[^@\s]+@[^@\s]+\.\p{L}{2,}|([0-9][ .-]?){9,})/iu;
  const SPAM = /\b(casino|nha cai|ca cuoc|ca do bong da|danh de|ghi lo|no hu|tai xiu|vay tien nhanh|vay online|viagra|porn|bitcoin|forex|kiem tien online|lam giau nhanh)\b/;
  const CJK = /[぀-ヿ㐀-鿿가-힯豈-﫿]/gu;
  const plain = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d");
  const count = (s, re) => (s.match(re) || []).length;

  // Lời nhắn sau khi bỏ mặt cười, icon và gộp khoảng trắng: dùng để đếm ký tự.
  const clean = (text) => {
    const nfc = String(text).normalize("NFC");
    const noIcon = window.matCuoi ? window.matCuoi.strip(nfc) : nfc;
    return noIcon.replace(EMOJI, "").replace(/\s+/g, " ").trim();
  };

  // dangGo = true: khách đang gõ, chỉ báo những lỗi đã thấy rõ (chưa xét độ dài và số từ).
  function kiem(text, dangGo) {
    const t = clean(text);
    if (!dangGo && [...t].length < MIN) return "ngan";
    if (LINK.test(t)) return "link";
    const low = t.toLowerCase();
    if (SPAM.test(plain(low))) return "spam";
    if (/([\p{L}\p{N}])\1{4,}/u.test(low) || /(\S)\1{11,}/u.test(t)) return "lap";
    const letters = count(t, /\p{L}/gu);
    if ([...t].length >= 20 && letters < 0.6 * count(t, /\S/gu)) return "chu";
    const up = count(t, /\p{Lu}/gu), lo = count(t, /\p{Ll}/gu);
    if (up + lo >= 30 && up > 0.7 * (up + lo)) return "hoa";
    if (count(t, CJK) >= 0.3 * letters) {
      // Chữ Trung, Nhật, Hàn không cách từ: chỉ cần đủ chữ khác nhau.
      return !dangGo && new Set(low.match(/\p{L}/gu)).size < 20 ? "tu" : "";
    }
    const words = low.split(/\P{L}+/u).filter(Boolean);
    if (!dangGo && (words.length < 12 || new Set(words).size < 0.4 * words.length)) return "tu";
    for (const w of words) {
      if ([...w].length > 25) return "chu";
      const p = plain(w);
      if (!/^[a-z]+$/.test(p)) continue;
      // Gõ bừa bàn phím: từ dài không có nguyên âm hoặc 6 phụ âm liền nhau (asdfghjk).
      if ((p.length >= 5 && !/[aeiouy]/.test(p)) || /[bcdfghjklmnpqrstvwxz]{6,}/.test(p)) return "chu";
    }
    return "";
  }

  window.kiemLoiNhan = { kiem, clean, len: (text) => [...clean(text)].length, MIN };
})();
