// Các ô trên trang chủ: thứ tự, ẩn hiện, tên, chữ. Sửa ở Quản trị → Trang chủ (ghi vào src/data/trang-chu.json).
import data from "./data/trang-chu.json";
import { slugify } from "./duong";

export type Khoi = {
  id: string; an?: boolean; ten?: string; chu?: string; nut?: string; // ô có sẵn: chữ sửa chỉ áp dụng cho trang tiếng Việt
  loai?: string; icon?: string; anh?: string; alt?: string; video?: string; link?: string; chiVi?: boolean; // ô tự viết
  duong?: string; seoTen?: string; seoMoTa?: string; bai?: string; // trang riêng: đường dẫn, tiêu đề và mô tả cho Google, bài giới thiệu
};
export const CO_SAN = ["gioi-thieu", "sos", "bai-viet", "ho-so", "album", "tuoi-tho", "luu-but", "truong-xua", "cua-hang"];

/** Ô có sẵn mà file lỡ thiếu thì tự thêm vào cuối, để không ô nào biến mất vì sửa nhầm. */
export function cacKhoi(vi: boolean): Khoi[] {
  const ds = (data.khoi as Khoi[]).filter((k) => k && k.id && (CO_SAN.includes(k.id) || k.loai === "tu-viet"));
  const du = [...ds, ...CO_SAN.filter((id) => !ds.some((k) => k.id === id)).map((id) => ({ id }))];
  return du.filter((k) => !k.an && (vi || (!k.chiVi && k.id !== "sos")));
}
/** Nội dung mở đầu bằng một thẻ (<div>, <!doctype html>…) là mã HTML. */
export const laMa = (s = "") => /^\s*<(!doctype|!--|[a-z][\w-]*[\s/>])/i.test(s);

// Đường dẫn đẹp của từng ô tự viết: lấy từ tên ("Bánh xe cuộc đời" → banh-xe-cuoc-doi), không trùng bài blog hay trang có sẵn.
const DA_CO = [...CO_SAN, "blog", "tag", "en", "es", "zh-hans", "zh-hant", "404", "huy-thu", "que", "admin", "app", "go", "fonts", "icons", "images", "videos", "chinh-sach-quyen-rieng", "dieu-khoan", "xoa-du-lieu", "goc-tuoi-tho", "choi-game", "ket-ban",
  ...Object.keys(import.meta.glob("./content/blog/*.{md,mdx}")).map((f) => f.split("/").pop()!.replace(/\.mdx?$/, ""))];
const duong = new Map<string, string>();
// Ô đã có đường dẫn riêng được giữ chỗ trước, để đổi thứ tự ô không làm đổi link
for (const k of [...(data.khoi as Khoi[])].filter((k) => k?.loai === "tu-viet").sort((a, b) => Number(!!b.duong) - Number(!!a.duong))) {
  const goc = slugify(k.duong || k.ten || "") || k.id;
  let s = goc;
  for (let i = 2; DA_CO.includes(s) || [...duong.values()].includes(s); i++) s = `${goc}-${i}`;
  duong.set(k.id, s);
}
export const duongO = (k: Khoi) => duong.get(k.id) ?? k.id;
const chuTron = (s = "") => s.replace(/<(style|script|svg)[\s\S]*?<\/\1>|<!--[\s\S]*?-->|<[^>]+>/gi, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
/** Ô có trang riêng: mã HTML, video, hoặc chữ đủ dài. Ô vài dòng thì không, vì Google chê trang quá mỏng. */
export const coTrang = (k: Khoi) => k.loai === "tu-viet" && !!k.ten && (laMa(k.chu) || !!maYoutube(k.video) || !!k.bai || (k.chu ?? "").length >= 300);
/** Mô tả cho Google: lời anh viết, không có thì tự rút từ bài giới thiệu hoặc nội dung. */
export function moTaO(k: Khoi): string {
  if (k.seoMoTa) return k.seoMoTa;
  const t = `${k.ten}. ${chuTron((k.bai || k.chu || "").replace(/^## .*$/gm, ""))}`.trim();
  return t.length <= 155 ? t : t.slice(0, 154).replace(/\s+\S*$/, "") + "…";
}
export const linkSach = (u = "") => (/^(https?:\/\/|\/(?!\/)|#|mailto:|tel:)/i.test(u.trim()) ? u.trim() : "");
export const maYoutube = (u = "") => u.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/))([\w-]{11})/)?.[1] ?? "";
