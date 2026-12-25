// Các ô trên trang chủ: thứ tự, ẩn hiện, tên, chữ. Sửa ở Quản trị → Trang chủ (ghi vào src/data/trang-chu.json).
import data from "./data/trang-chu.json";

export type Khoi = {
  id: string; an?: boolean; ten?: string; chu?: string; nut?: string; // ô có sẵn: chữ sửa chỉ áp dụng cho trang tiếng Việt
  loai?: string; icon?: string; anh?: string; alt?: string; video?: string; link?: string; chiVi?: boolean; // ô tự viết
};
export const CO_SAN = ["gioi-thieu", "bai-viet", "ho-so", "album", "tuoi-tho", "luu-but", "truong-xua", "cua-hang"];

/** Ô có sẵn mà file lỡ thiếu thì tự thêm vào cuối, để không ô nào biến mất vì sửa nhầm. */
export function cacKhoi(vi: boolean): Khoi[] {
  const ds = (data.khoi as Khoi[]).filter((k) => k && k.id && (CO_SAN.includes(k.id) || k.loai === "tu-viet"));
  const du = [...ds, ...CO_SAN.filter((id) => !ds.some((k) => k.id === id)).map((id) => ({ id }))];
  return du.filter((k) => !k.an && (vi || !k.chiVi));
}
export const linkSach = (u = "") => (/^(https?:\/\/|\/(?!\/)|#|mailto:|tel:)/i.test(u.trim()) ? u.trim() : "");
export const maYoutube = (u = "") => u.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/))([\w-]{11})/)?.[1] ?? "";
