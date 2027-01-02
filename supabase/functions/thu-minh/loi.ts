// Phần lõi của "Thư gửi chính mình": kiểm thư, mã hoá, soạn thư. Không đụng mạng hay cơ sở dữ liệu, thử bằng scripts/thu/thu-minh.test.mjs.
export const SITE = "https://luuvantuan.com";
export const TRANG = `${SITE}/thu-gui-chinh-minh/`, QUAN_LY = `${SITE}/thu-cua-toi/`;
export const IT_NHAT = 20, NHIEU_NHAT = 5000, NGAY_IT = 30, NAM_NHIEU = 5;

const te = new TextEncoder(), td = new TextDecoder();
const b64 = (b: Uint8Array) => { let s = ""; for (const x of b) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
const ub64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** nhan: khách có tick "Nhận thư từ Tuấn" không */
export type Goi = { ten: string; email: string; thu: string; viet: string; nhan?: boolean };
/** Một khoá gốc sinh ra hai khoá con: một để mã hoá thư, một để làm mã một chiều (email, IP, link). */
export async function moKhoa(goc: string) {
  if (goc.trim().length < 32) throw new Error("khoa_ngan");
  const con = async (nhan: string) => new Uint8Array(await crypto.subtle.digest("SHA-256", te.encode(`thu-minh|${nhan}|${goc.trim()}`)));
  const aes = await crypto.subtle.importKey("raw", await con("thu"), "AES-GCM", false, ["encrypt", "decrypt"]);
  const mac = await crypto.subtle.importKey("raw", await con("ma"), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
  const ma = async (loai: string, s: string) => b64(new Uint8Array(await crypto.subtle.sign("HMAC", mac, te.encode(`${loai}|${s}`))));
  return {
    dau: (await ma("dau", "khoa")).slice(0, 10),
    ma,
    // id đi kèm làm dữ liệu xác thực: chép gói thư sang dòng khác thì không mở được
    async goi(id: string, g: Goi) {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      return b64(iv) + "." + b64(new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: te.encode(id) }, aes, te.encode(JSON.stringify(g)))));
    },
    async mo(id: string, s: string): Promise<Goi> {
      const [a, b] = s.split(".");
      return JSON.parse(td.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: ub64(a), additionalData: te.encode(id) }, aes, ub64(b))));
    },
    /** Thẻ = mã thư + chữ ký, không lưu ở đâu. "link": nằm trong email, chỉ chủ hộp thư có. "cuoi|<mã email>": nằm trong lá thư đã gửi. "sua": trả cho người vừa viết, chỉ dùng để thay lá gõ sai email. */
    async the(id: string, loai = "link") { return `${id}.${await ma(loai, id)}`; },
    async docThe(t: string, loai = "link"): Promise<string | null> {
      const m = /^([0-9a-f-]{36})\.([\w-]{43})$/.exec(t || "");
      if (!m) return null;
      try { return await crypto.subtle.verify("HMAC", mac, ub64(m[2]), te.encode(`${loai}|${m[1]}`)) ? m[1] : null; } catch { return null; }
    },
  };
}
export type Khoa = Awaited<ReturnType<typeof moKhoa>>;

/** Ngày hôm nay theo giờ Việt Nam, dạng 2027-01-01 */
export const homNay = (luc = Date.now()) => new Date(luc + 7 * 3600_000).toISOString().slice(0, 10);
export const ngayViet = (d: string) => d.slice(0, 10).split("-").reverse().join("/");
const cong = (d: string, ngay: number, nam = 0) => { const x = new Date(d + "T00:00:00Z"); x.setUTCFullYear(x.getUTCFullYear() + nam); x.setUTCDate(x.getUTCDate() + ngay); return x.toISOString().slice(0, 10); };
export const khoangNgay = (nay = homNay()) => ({ tu: cong(nay, NGAY_IT), den: cong(nay, 0, NAM_NHIEU) });
export const laEmail = (s: string) => s.length <= 200 && /^[^@\s,;<>"]+@[^@\s,;<>"]+\.[^@\s,;<>".]{2,}$/.test(s);
export const gonEmail = (s: string) => s.trim().toLowerCase();

export type Don = { ten: string; email: string; thu: string; ngay: string; nhan: boolean };
/** Trả về đơn đã gọn, hoặc mã lỗi. */
export function kiem(x: Record<string, unknown>, nay = homNay()): Don | string {
  const chu = (v: unknown) => (typeof v === "string" ? v : "");
  const ten = chu(x.ten).replace(/[\u0000-\u001f\u007f]+/g, " ").trim().slice(0, 60), email = gonEmail(chu(x.email)), thu = chu(x.thu).replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "").trim(), ngay = chu(x.ngay);
  if (!laEmail(email)) return "email";
  if ([...thu].length < IT_NHAT) return "ngan";
  if ([...thu].length > NHIEU_NHAT) return "dai";
  const { tu, den } = khoangNgay(nay);
  if (!/^\d{4}-\d\d-\d\d$/.test(ngay) || cong(ngay, 0) !== ngay || ngay < tu || ngay > den) return "ngay";
  return { ten, email, thu, ngay, nhan: x.nhan === true };
}

// ===== Soạn thư. Thư xác nhận và thư gửi lại link không có tên hay chữ nào của người gõ: ai gõ nhầm email người lạ thì người ta cũng không nhận lời lẽ gì. =====
export type Thu = { subject: string; text: string; html: string };
const khung = (s: string) => `<div style="font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.6;color:#222;max-width:600px">${s}</div>`;
const p = (s: string) => `<p style="margin:0 0 14px">${s}</p>`;
const nut = (href: string, chu: string) => `<p style="margin:0 0 18px"><a href="${esc(href)}" style="display:inline-block;background:#0b2a7a;color:#fff;padding:12px 22px;text-decoration:none;font-weight:bold">${esc(chu)}</a></p>`;
/** the: thẻ của lá thư. Nút chính (#x.<thẻ>) xác nhận luôn khi mở; link thứ hai (#<thẻ>) chỉ mở trang để bỏ tick, xoá, hay báo không phải mình viết. */
export function thuXacNhan(ngay: string, the: string, nhan = false): Thu {
  const n = ngayViet(ngay), chinh = `${QUAN_LY}#x.${the}`, phu = `${QUAN_LY}#${the}`, a = `Một lá thư gửi chính mình vừa được hẹn gửi tới địa chỉ email này vào ngày ${n}. Bấm nút dưới đây để giữ lá thư tới ngày đó.`;
  const b = `${nhan ? "Ô Nhận thư từ Tuấn đang được tick, nên xác nhận xong thì email này cũng vào danh sách nhận thư của Tuấn. " : ""}Không xác nhận trong 7 ngày thì lá thư tự xoá.`;
  const c = `${nhan ? "Muốn bỏ tick, xoá lá thư" : "Muốn xoá lá thư"}, hoặc không phải bạn viết, thì mở`, d = "Bạn cất email này lại nhé, sau này muốn xoá lá thư thì mở lại từ đây.";
  return { subject: `Xác nhận lá thư gửi chính mình, hẹn ngày ${n}`, text: [a, `Xác nhận lá thư: ${chinh}`, b, `${c}: ${phu}`, d, TRANG].join("\n\n"), html: khung(p(a) + nut(chinh, "Xác nhận lá thư") + p(b) + p(`${c} <a href="${esc(phu)}">trang này</a>. ${d}`)) };
}
/** Thư báo anh Tuấn có thư bị trả về: chỉ có con số, không có email hay lời thư của khách */
export function thuBaoTra(so: number): Thu {
  const l = `${SITE}/admin/#/`, a = `Có ${so} lá thư gửi chính mình vừa bị hộp thư của khách trả về. Lá thư vẫn còn trong kho, mở Bảng tin để xem lý do và bấm Gửi lại.`;
  return { subject: `${so} lá thư gửi chính mình bị trả về`, text: `${a}\n\n${l}`, html: khung(p(a) + nut(l, "Mở Bảng tin")) };
}
export function thuLink(ds: { ngay: string; link: string; tinh: string }[]): Thu {
  const a = "Đây là những lá thư gửi chính mình của địa chỉ email này. Mở từng link để xác nhận, xoá, hoặc lấy lại thư vừa xoá.", dong = (x: typeof ds[number]) => `Hẹn ngày ${ngayViet(x.ngay)} (${x.tinh})`, c = "Không phải bạn yêu cầu thì cứ bỏ qua.";
  return { subject: "Các lá thư gửi chính mình của bạn", text: [a, ...ds.map((x) => `${dong(x)}: ${x.link}`), c].join("\n\n"), html: khung(p(a) + `<ul>${ds.map((x) => `<li style="margin:0 0 8px"><a href="${esc(x.link)}">${dong(x)}</a></li>`).join("")}</ul>` + p(c)) };
}
export function thuToi(g: Goi, link: string): Thu {
  const n = ngayViet(g.viet), chao = `${g.ten ? `Chào ${g.ten}. ` : ""}Ngày ${n}, bạn đã viết lá thư này cho chính mình, và hẹn hôm nay đọc lại.`;
  const ket = `Viết tiếp một lá cho mấy năm nữa: ${TRANG}`, giu = "Bạn giữ email này lại nhé: bản lưu mã hoá trong kho chỉ còn 30 ngày, rồi bị xoá hẳn.", xoa = "Muốn xoá ngay, hoặc không phải bạn viết, thì mở";
  return {
    subject: `Thư bạn viết cho mình ngày ${n}`,
    text: [chao, "-----", g.thu, "-----", giu, ket, `${xoa}: ${link}`].join("\n\n"),
    html: khung(p(esc(chao)) + `<div style="background:#fffbe9;border:1px solid #d9cfa8;padding:18px 20px;margin:0 0 18px">${esc(g.thu).replace(/\n/g, "<br>")}</div>` + p(`<a href="${TRANG}">Viết tiếp một lá cho mấy năm nữa</a>`) + `<p style="margin:0;font-size:13px;color:#666">${giu} ${xoa} <a href="${esc(link)}">trang này</a>.</p>`),
  };
}
