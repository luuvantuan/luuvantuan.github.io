// Các việc của "Thư gửi chính mình". Kho (cơ sở dữ liệu) và gửi thư đưa từ ngoài vào để thử được trên máy.
import { gonEmail, homNay, kiem, laEmail, QUAN_LY, thuLink, thuToi, thuXacNhan, type Khoa, type Thu } from "./loi.ts";

// Anh quyết: khách bấm xoá thư của mình thì giữ bao nhiêu ngày rồi mới xoá hẳn nội dung. 0 = xoá hẳn ngay.
export const XOA_GIU_NGAY = 0;
// Giới hạn để kho và hạn mức gửi thư luôn đủ dùng
export const HAN = { emailNgay: 3, emailCho: 10, ipGio: 5, ipNgay: 10, gioCa: 60, ngayCa: 200, motNgayHen: 250, guiLaiPhut: 30 };

export type Dong = { id: string; goi: string | null; khoa: string; email_ma: string | null; ngay: string; created_at: string; xac_nhan_at: string | null; gui_at: string | null; deleted_at: string | null; gui_link_at: string; lan_loi: number };
export type Kho = {
  dem(loc: { email_ma?: string; ip_ma?: string; ngay?: string; tu?: string; cho?: boolean }): Promise<number>;
  them(d: Record<string, unknown>): Promise<void>;
  doc(id: string): Promise<Dong | null>;
  cua(email_ma: string): Promise<Dong[]>;
  /** Sửa một dòng; neu: chỉ sửa khi các cột này đang rỗng. Trả về true khi có sửa. */
  sua(id: string, x: Record<string, unknown>, neu?: string[]): Promise<boolean>;
  toiHan(so: number): Promise<Dong[]>;
};
export type Kq = { ma: number; body: Record<string, unknown> };
type Mt = { kho: Kho; khoa: Khoa; gui: (to: string, t: Thu) => Promise<void>; luc?: number; ip?: string };
const ok = (body: Record<string, unknown> = {}): Kq => ({ ma: 200, body: { ok: true, ...body } }), loi = (ma: number, error: string): Kq => ({ ma, body: { error } });
const truoc = (luc: number, gio: number) => new Date(luc - gio * 3600_000).toISOString();

export async function viet(x: Record<string, unknown>, { kho, khoa, gui, luc = Date.now(), ip = "" }: Mt): Promise<Kq> {
  if (x.website) return ok(); // ô bẫy máy tự gửi
  const d = kiem(x, homNay(luc));
  if (typeof d === "string") return loi(400, d);
  const email_ma = await khoa.ma("email", d.email), ip_ma = ip ? await khoa.ma("ip", ip) : null, gio = truoc(luc, 1), ngay = truoc(luc, 24);
  const [e1, e2, i1, i2, c1, c2, h] = await Promise.all([
    kho.dem({ email_ma, tu: ngay }), kho.dem({ email_ma, cho: true }), ip_ma ? kho.dem({ ip_ma, tu: gio }) : 0, ip_ma ? kho.dem({ ip_ma, tu: ngay }) : 0,
    kho.dem({ tu: gio }), kho.dem({ tu: ngay }), kho.dem({ ngay: d.ngay, cho: true })]);
  if (e1 >= HAN.emailNgay || e2 >= HAN.emailCho || i1 >= HAN.ipGio || i2 >= HAN.ipNgay) return loi(429, "nhieu");
  if (c1 >= HAN.gioCa || c2 >= HAN.ngayCa) return loi(429, "dong");
  if (h >= HAN.motNgayHen) return loi(409, "kin");
  const id = crypto.randomUUID();
  await kho.them({ id, goi: await khoa.goi(id, { ten: d.ten, email: d.email, thu: d.thu, viet: homNay(luc) }), khoa: khoa.dau, email_ma, ip_ma, ngay: d.ngay });
  try { await gui(d.email, thuXacNhan(d.ngay, `${QUAN_LY}#${await khoa.the(id)}`)); }
  catch (e) {
    await kho.sua(id, { goi: null, email_ma: null, deleted_at: new Date(luc).toISOString(), loi: "khong gui duoc thu xac nhan" }); // thư chưa tới tay ai, không giữ lại
    console.error("thu-minh viet", String(e).slice(0, 200));
    return loi(502, "gui");
  }
  return ok();
}

const tinh = (d: Dong) => (d.deleted_at || !d.goi ? (d.gui_at ? "da-gui" : "da-xoa") : d.gui_at ? "da-gui" : d.xac_nhan_at ? "dang-cho" : "chua");
/** Xem, xác nhận hoặc xoá bằng link trong email. Không bao giờ trả lời thư ra ngoài. */
export async function theoLink(viec: "xem" | "xac-nhan" | "xoa", x: Record<string, unknown>, { kho, khoa, luc = Date.now() }: Mt): Promise<Kq> {
  const id = await khoa.docThe(String(x.t ?? "")), d = id ? await kho.doc(id) : null;
  if (!d) return loi(404, "link");
  const nay = new Date(luc).toISOString();
  if (viec === "xac-nhan" && tinh(d) === "chua") {
    // Xác nhận muộn hơn ngày hẹn thì thư đi ở lượt gửi kế tiếp
    if (await kho.sua(d.id, { xac_nhan_at: nay }, ["xac_nhan_at", "deleted_at"])) d.xac_nhan_at = nay;
  }
  if (viec === "xoa" && !d.deleted_at) {
    await kho.sua(d.id, { deleted_at: nay, ...(XOA_GIU_NGAY ? {} : { goi: null, email_ma: null }) });
    return ok({ tinh: "da-xoa", ngay: d.ngay });
  }
  return ok({ tinh: tinh(d), ngay: d.ngay });
}

/** Mất email xác nhận: gửi lại link vào đúng hộp thư đó. Trả lời giống nhau dù có thư hay không, để không ai dò được email của người khác. */
export async function guiLai(x: Record<string, unknown>, { kho, khoa, gui, luc = Date.now() }: Mt): Promise<Kq> {
  const email = gonEmail(String(x.email ?? ""));
  if (!laEmail(email)) return loi(400, "email");
  const ds = (await kho.cua(await khoa.ma("email", email))).filter((d) => ["chua", "dang-cho"].includes(tinh(d)));
  const moc = new Date(luc - HAN.guiLaiPhut * 60_000).toISOString();
  if (ds.length && ds.every((d) => d.gui_link_at < moc)) {
    await Promise.all(ds.map((d) => kho.sua(d.id, { gui_link_at: new Date(luc).toISOString() })));
    try { await gui(email, thuLink(await Promise.all(ds.map(async (d) => ({ ngay: d.ngay, link: `${QUAN_LY}#${await khoa.the(d.id)}`, xong: !!d.xac_nhan_at }))))); }
    catch (e) { console.error("thu-minh gui-lai", String(e).slice(0, 200)); }
  }
  return ok();
}

/** Gửi thư tới hạn. Ai gọi cũng được: chỉ gửi thư đã tới ngày, mỗi thư một lần. */
export async function toiHan({ kho, khoa, gui, luc = Date.now() }: Mt, hetGio = Infinity): Promise<Kq> {
  let xong = 0, hong = 0;
  for (const d of await kho.toiHan(50)) {
    if (Date.now() > hetGio) { await kho.sua(d.id, { dang_gui_at: null }); continue; }
    try {
      if (d.khoa !== khoa.dau) throw new Error("khoa THU_MINH_KHOA khac luc viet thu");
      const g = await khoa.mo(d.id, d.goi!);
      await gui(g.email, thuToi(g));
      xong++;
      // Thư đã đi rồi: ghi cho bằng được, nếu không lượt sau gửi trùng
      for (let i = 0; i < 3; i++) { try { await kho.sua(d.id, { gui_at: new Date(luc).toISOString(), dang_gui_at: null, loi: null }); break; } catch (e) { if (i === 2) console.error("thu-minh ghi", d.id, String(e).slice(0, 100)); } }
    } catch (e) {
      hong++;
      await kho.sua(d.id, { dang_gui_at: null, lan_loi: d.lan_loi + 1, loi: String(e).replace(/\S+@\S+/g, "(email)").slice(0, 200) });
    }
  }
  return ok({ xong, hong });
}
