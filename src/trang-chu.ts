// Các ô trên trang chủ: thứ tự, ẩn hiện, tên, chữ. Sửa ở Quản trị → Trang chủ (ghi vào src/data/trang-chu.json).
import data from "./data/trang-chu.json";
import { slugify } from "./duong";

export type Khoi = {
  id: string; an?: boolean; ten?: string; chu?: string; nut?: string; // ô có sẵn: chữ sửa chỉ áp dụng cho trang tiếng Việt
  loai?: string; icon?: string; anh?: string; alt?: string; video?: string; link?: string; chiVi?: boolean; // ô tự viết
  duong?: string; seoTen?: string; seoMoTa?: string; bai?: string; // trang riêng: đường dẫn, tiêu đề và mô tả cho Google, bài giới thiệu
  mien?: string; // miền riêng là trang chính ("banhxecuocdoi.luuvantuan.com"), Worker ở cloudflare/banh-xe.js
  chiTrang?: boolean; // chỉ làm trang riêng cho người tìm trên Google, không hiện ở trang chủ
  me?: string; // mã ô mẹ ("tuoi-tho"): hai trang tự dẫn link sang nhau
  tro?: string; // công cụ đặt trong trang: "quan", "ran", "tang", "teo", "mau-banh-xe", "tin-sos", "thu-minh"
  capNhat?: string; // ngày sửa nội dung gần nhất, "2026-12-31"
  duongPhu?: string; // đường dẫn phụ, cách nhau bằng dấu phẩy ("bxcd, banhxecuocdoi"): scripts/chuyen-huong.mjs dẫn về trang riêng
};
export const CO_SAN = ["gioi-thieu", "sos", "bai-viet", "ho-so", "album", "tuoi-tho", "luu-but", "truong-xua", "cua-hang"];

/** Ô có sẵn có trang riêng (anh dặn 30/12/2026: mỗi mục trên menu một trang): đường dẫn cố định, và mỏ neo cũ ở trang chủ. */
export const TRANG_RIENG: Record<string, { duong: string; neo: string }> = {
  "tuoi-tho": { duong: "game-tuoi-tho", neo: "choi-game" },
  "luu-but": { duong: "luu-but", neo: "luu-but" },
  "truong-xua": { duong: "hoc-truc-tuyen", neo: "truong-xua" },
};
/** Trang riêng chỉ có tiếng Việt: ở ngôn ngữ khác, nút menu quay về đúng mục đó trên trang chủ. */
export const neoCua = (url: string) => Object.values(TRANG_RIENG).find((t) => url === `/${t.duong}/`)?.neo ?? "";
/** Mọi trang riêng. Ô có sẵn dù ẩn khỏi trang chủ thì trang riêng vẫn còn, để link đã gửi không hỏng. */
export const cacTrang = () => [
  ...cacKhoi(true, true).filter(coTrang),
  ...Object.keys(TRANG_RIENG).filter((id) => !cacKhoi(true, true).some((k) => k.id === id)).map((id) => (data.khoi as Khoi[]).find((k) => k.id === id) ?? { id }),
];

/** Ô có sẵn mà file lỡ thiếu thì tự thêm vào cuối, để không ô nào biến mất vì sửa nhầm. */
export function cacKhoi(vi: boolean, caTrang = false): Khoi[] {
  const ds = (data.khoi as Khoi[]).filter((k) => k && k.id && (CO_SAN.includes(k.id) || k.loai === "tu-viet"));
  const du = [...ds, ...CO_SAN.filter((id) => !ds.some((k) => k.id === id)).map((id) => ({ id }))];
  return du.filter((k) => !k.an && (caTrang || !k.chiTrang) && (vi || (!k.chiVi && k.id !== "sos")));
}
/** Nội dung mở đầu bằng một thẻ (<div>, <!doctype html>…) là mã HTML. */
export const laMa = (s = "") => /^\s*<(!doctype|!--|[a-z][\w-]*[\s/>])/i.test(s);

// Đường dẫn đẹp của từng ô tự viết: lấy từ tên ("Bánh xe cuộc đời" → banh-xe-cuoc-doi), không trùng bài blog hay trang có sẵn.
const DA_CO = [...CO_SAN, ...Object.values(TRANG_RIENG).map((t) => t.duong), "posts", "blog", "tag", "en", "es", "zh-hans", "zh-hant", "404", "huy-thu", "thu-cua-toi", "giu-que", "que", "admin", "app", "go", "fonts", "icons", "images", "videos", "chinh-sach-quyen-rieng", "dieu-khoan", "xoa-du-lieu", "goc-tuoi-tho", "choi-game", "ket-ban",
  ...Object.keys(import.meta.glob("./content/blog/*.{md,mdx}")).map((f) => f.split("/").pop()!.replace(/\.mdx?$/, ""))];
const duong = new Map<string, string>();
// Ô đã có đường dẫn riêng được giữ chỗ trước, để đổi thứ tự ô không làm đổi link
for (const k of [...(data.khoi as Khoi[])].filter((k) => k?.loai === "tu-viet").sort((a, b) => Number(!!b.duong) - Number(!!a.duong))) {
  const goc = slugify(k.duong || k.ten || "") || k.id;
  let s = goc;
  for (let i = 2; DA_CO.includes(s) || [...duong.values()].includes(s); i++) s = `${goc}-${i}`;
  duong.set(k.id, s);
}
export const duongO = (k: Khoi) => TRANG_RIENG[k.id]?.duong ?? duong.get(k.id) ?? k.id;
/** Địa chỉ chính của trang riêng: miền riêng nếu có, không thì đường dẫn trên luuvantuan.com. */
export const linkTrang = (k: Khoi) => (k.mien ? `https://${k.mien}/` : `/${duongO(k)}/`);
const chuTron = (s = "") => s.replace(/<(style|script|svg)[\s\S]*?<\/\1>|<!--[\s\S]*?-->|<[^>]+>/gi, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
/** Ô có trang riêng: mã HTML, video, hoặc chữ đủ dài. Ô vài dòng thì không, vì Google chê trang quá mỏng. */
export const coTrang = (k: Khoi) => k.id in TRANG_RIENG || k.loai === "tu-viet" && !!k.ten && (!!k.tro || laMa(k.chu) || !!maYoutube(k.video) || !!k.bai || (k.chu ?? "").length >= 300);
/** Mô tả cho Google: lời anh viết, không có thì tự rút từ bài giới thiệu hoặc nội dung. */
export function moTaO(k: Khoi): string {
  if (k.seoMoTa) return k.seoMoTa;
  const t = `${k.ten}. ${chuTron((k.bai || k.chu || "").replace(/^## .*$/gm, ""))}`.trim();
  return t.length <= 155 ? t : t.slice(0, 154).replace(/\s+\S*$/, "") + "…";
}
export const linkSach = (u = "") => (/^(https?:\/\/|\/(?!\/)|#|mailto:|tel:)/i.test(u.trim()) ? u.trim() : "");
export const maYoutube = (u = "") => u.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/))([\w-]{11})/)?.[1] ?? "";
