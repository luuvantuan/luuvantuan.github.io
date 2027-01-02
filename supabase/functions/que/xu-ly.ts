// Lõi của hàm "que": thẻ có ký, thư gửi quẻ, kiểm dữ liệu. Không đụng mạng hay cơ sở dữ liệu, thử bằng scripts/thu/que.test.mjs.
export const SITE = "https://luuvantuan.com", GIU = `${SITE}/giu-que/`, NHAN = "banh-xe-cuoc-doi", HAN_NGAY = 30;
const te = new TextEncoder(), td = new TextDecoder();
const b64 = (b: Uint8Array) => { let s = ""; for (const x of b) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
const ub64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export type Don = { email: string; ten: string; sinh: string; que: number };
export type Que = { so: number; ten: string; loi: string; chuc: string };
/** Tuổi tròn vào hôm nay (giờ Việt Nam) */
export function tuoi(sinh: string, luc = Date.now()) { const n = new Date(luc + 7 * 3600_000).toISOString().slice(0, 10); return +n.slice(0, 4) - +sinh.slice(0, 4) - (n.slice(5) < sinh.slice(5) ? 1 : 0); }
/** Trả về đơn đã gọn hoặc mã lỗi. Ngày sinh không bắt buộc; dưới 16 tuổi thì không nhận. */
export function kiem(x: Record<string, unknown>, luc = Date.now()): Don | string {
  const chu = (v: unknown) => (typeof v === "string" ? v : "");
  const email = chu(x.email).trim().toLowerCase(), ten = chu(x.ten).replace(/[\u0000-\u001f\u007f{}<>]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 60), sinh = chu(x.sinh), que = Number(x.que);
  if (email.length > 200 || !/^[^@\s,;<>"]+@[^@\s,;<>"]+\.[^@\s,;<>".]{2,}$/.test(email)) return "email";
  if (!Number.isInteger(que) || que < 1 || que > 64) return "que";
  if (sinh) {
    const d = new Date(sinh + "T00:00:00Z");
    if (!/^\d{4}-\d\d-\d\d$/.test(sinh) || isNaN(+d) || d.toISOString().slice(0, 10) !== sinh || tuoi(sinh, luc) > 120 || tuoi(sinh, luc) < 0) return "ngay";
    if (tuoi(sinh, luc) < 16) return "tuoi";
  }
  return { email, ten, sinh, que };
}

/** Khoá ký rút từ khoá máy chủ có sẵn của Supabase, không phải thêm Secret nào. */
export async function moKhoa(goc: string) {
  const k = await crypto.subtle.importKey("raw", await crypto.subtle.digest("SHA-256", te.encode(`que|${goc}`)), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
  return {
    ma: async (loai: string, s: string) => b64(new Uint8Array(await crypto.subtle.sign("HMAC", k, te.encode(`${loai}|${s}`)))),
    /** Mọi thứ khách điền nằm trong link của email, máy chủ chưa giữ gì cho tới khi khách bấm. */
    async the(d: Don, luc = Date.now()) { const s = b64(te.encode(JSON.stringify([d.email, d.ten, d.sinh, d.que, luc]))); return `${s}.${b64(new Uint8Array(await crypto.subtle.sign("HMAC", k, te.encode(`the|${s}`))))}`; },
    async docThe(t: string, luc = Date.now()): Promise<(Don & { luc: number }) | null> {
      const m = /^([\w-]{10,900})\.([\w-]{43})$/.exec(t);
      if (!m) return null;
      try {
        if (!(await crypto.subtle.verify("HMAC", k, ub64(m[2]), te.encode(`the|${m[1]}`)))) return null;
        const [email, ten, sinh, que, lam] = JSON.parse(td.decode(ub64(m[1])));
        return !(lam > 1e12) || luc - lam > HAN_NGAY * 86400_000 ? null : { email, ten, sinh, que, luc: lam };
      } catch { return null; }
    },
  };
}

/** Thư gửi quẻ. Không chép tên hay chữ nào khách gõ: ai gõ nhầm email người lạ thì họ cũng không nhận lời lẽ gì. */
export function thuQue(q: Que, the: string) {
  const link = `${GIU}#${the}`, p = (s: string) => `<p style="margin:0 0 14px">${s}</p>`;
  const a = "Đây là quẻ bạn vừa lắc ở Bánh xe cuộc đời:", b = "Bấm nút dưới đây thì Tuấn giữ quẻ này cùng tên, email và ngày sinh bạn đã điền, để viết riêng cho bạn vào những dịp đáng nhớ.", c = "Không bấm thì thôi, Tuấn không giữ gì cả. Nếu không phải bạn lắc quẻ này, cứ bỏ qua thư.";
  return {
    subject: `Quẻ của bạn: ${q.ten}`,
    text: [a, q.ten.toUpperCase(), q.loi, b, link, c, "Lưu Văn Tuấn"].join("\n\n"),
    html: `<div style="font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.6;color:#222;max-width:600px">${p(a)}<div style="border:3px double #b45309;background:#fffdf8;padding:18px 20px;margin:0 0 18px;text-align:center"><p style="margin:0 0 6px;font-size:22px;font-weight:bold;color:#b45309">${esc(q.ten)}</p><p style="margin:0">${esc(q.loi)}</p></div>${p(b)}<p style="margin:0 0 18px"><a href="${esc(link)}" style="display:inline-block;background:#b45309;color:#fff;padding:12px 22px;text-decoration:none;font-weight:bold">Giữ quẻ của tôi</a></p><p style="margin:0 0 14px;font-size:14px;color:#555">${c}</p>${p("Lưu Văn Tuấn")}</div>`,
  };
}
/** Link của thư cũ hơn lần đã giữ thì không được đè ngày sinh và quẻ mới. */
export const thuCu = (luc: number, meta: { que_luc?: number } | null | undefined) => luc < (meta?.que_luc ?? 0);
/** Những gì ghi vào hồ sơ khách (td_contacts.meta.rieng). Chiến dịch "Chúc mừng sinh nhật theo quẻ" đọc ba ô này. */
export const hoSo = (d: Don, q: Que): Record<string, string> => ({ ...(d.sinh ? { "sinh-nhat": d.sinh } : {}), que: q.ten, "loi-chuc": q.chuc });
