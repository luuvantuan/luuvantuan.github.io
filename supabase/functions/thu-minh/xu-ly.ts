// Các việc của "Thư gửi chính mình". Kho (cơ sở dữ liệu) và gửi thư đưa từ ngoài vào để thử được trên máy.
import { gonEmail, homNay, kiem, laEmail, QUAN_LY, thuBaoTra, thuLink, thuToi, thuXacNhan, type Khoa, type Thu } from "./loi.ts";

// Anh quyết 2/1/2027: thư đã gửi thì giữ thêm 30 ngày phòng khi bị trả về, rồi xoá hẳn lời thư, tên, email; trong 30 ngày đó khách tự bấm thì xoá ngay. Thư chưa gửi mà khách bấm xoá thì giữ 30 ngày để lấy lại rồi xoá hẳn (thu_minh_don trong SQL dọn cả hai, sửa số thì sửa cả hai nơi và chữ trên trang).
export const XOA_GIU_NGAY = 30;
// Anh quyết 2/1/2027: khách phải xác nhận từ email thì thư mới được giữ; quá 7 ngày không xác nhận thì xoá (thu_minh_don). Xác nhận mà còn tick "Nhận thư từ Tuấn" thì email vào danh sách Khách của app Tự động, nhãn thu-gui-chinh-minh.
// Giới hạn để kho và hạn mức gửi thư luôn đủ dùng
export const HAN = { emailNgay: 3, emailCho: 10, ipGio: 5, ipNgay: 10, gioCa: 60, ngayCa: 200, motNgayHen: 250, guiLaiPhut: 30 };

export type Dong = { id: string; goi: string | null; khoa: string; email_ma: string | null; ngay: string; created_at: string; xac_nhan_at: string | null; khong_phai_at: string | null; gui_at: string | null; deleted_at: string | null; gui_link_at: string; lan_loi: number; tra_at?: string | null; tra_so?: number };
export type Kho = {
  dem(loc: { email_ma?: string; ip_ma?: string; ngay?: string; tu?: string; cho?: boolean; chan?: boolean }): Promise<number>;
  them(d: Record<string, unknown>): Promise<void>;
  doc(id: string): Promise<Dong | null>;
  cua(email_ma: string): Promise<Dong[]>;
  sua(id: string, x: Record<string, unknown>): Promise<void>;
  toiHan(so: number): Promise<Dong[]>;
  /** Kho gần đầy thì ngừng nhận thư mới */
  day(): Promise<boolean>;
  /** Đưa email vào danh sách Khách (chỉ email và nhãn, không có lời thư hay ngày hẹn) */
  khach(email: string): Promise<void>;
  /** Số lá thư bị trả về mà chưa báo anh Tuấn (đánh dấu đã báo luôn), và email của anh */
  baoTra(): Promise<{ so: number; email: string[] }>;
};
export type Kq = { ma: number; body: Record<string, unknown> };
type Mt = { kho: Kho; khoa: Khoa; /** Trả về mã thư của Amazon, để tin trả về tìm đúng lá thư */ gui: (to: string, t: Thu) => Promise<string | void>; /** Gỡ email khỏi danh sách Amazon đang chặn (địa chỉ từng trả thư về) */ moChan?: (email: string) => Promise<void>; luc?: number; ip?: string };
const ok = (body: Record<string, unknown> = {}): Kq => ({ ma: 200, body: { ok: true, ...body } }), loi = (ma: number, error: string): Kq => ({ ma, body: { error } });
const truoc = (luc: number, gio: number) => new Date(luc - gio * 3600_000).toISOString();

export async function viet(x: Record<string, unknown>, { kho, khoa, gui, luc = Date.now(), ip = "" }: Mt): Promise<Kq> {
  if (x.website) return ok(); // ô bẫy máy tự gửi
  const d = kiem(x, homNay(luc));
  if (typeof d === "string") return loi(400, d);
  const email_ma = await khoa.ma("email", d.email), ip_ma = ip ? await khoa.ma("ip", ip) : null, gio = truoc(luc, 1), ngay = truoc(luc, 24);
  if (await kho.dem({ email_ma, chan: true })) return loi(403, "chan"); // chủ hộp thư này đã bảo đừng gửi
  const [e1, e2, i1, i2, c1, c2, h] = await Promise.all([
    kho.dem({ email_ma, tu: ngay }), kho.dem({ email_ma, cho: true }), ip_ma ? kho.dem({ ip_ma, tu: gio }) : 0, ip_ma ? kho.dem({ ip_ma, tu: ngay }) : 0,
    kho.dem({ tu: gio }), kho.dem({ tu: ngay }), kho.dem({ ngay: d.ngay, cho: true })]);
  if (e1 >= HAN.emailNgay || e2 >= HAN.emailCho || i1 >= HAN.ipGio || i2 >= HAN.ipNgay) return loi(429, "nhieu");
  if (c1 >= HAN.gioCa || c2 >= HAN.ngayCa) return loi(429, "dong");
  if (h >= HAN.motNgayHen) return loi(409, "kin");
  if (await kho.day()) return loi(503, "day");
  const id = crypto.randomUUID();
  await kho.them({ id, goi: await khoa.goi(id, { ten: d.ten, email: d.email, thu: d.thu, viet: homNay(luc), nhan: d.nhan }), khoa: khoa.dau, email_ma, ip_ma, ngay: d.ngay });
  try { await gui(d.email, thuXacNhan(d.ngay, await khoa.the(id), d.nhan)); }
  catch (e) {
    await kho.sua(id, { goi: null, email_ma: null, deleted_at: new Date(luc).toISOString(), loi: "khong gui duoc thu xac nhan" }); // thư chưa tới tay ai, không giữ lại
    console.error("thu-minh viet", String(e).slice(0, 200));
    return loi(502, "gui");
  }
  // Gõ sai email rồi sửa: lá mới đã giữ xong thì bỏ hẳn lá gửi nhầm, để người lạ không nhận được
  const cu = x.thay ? await khoa.docThe(String(x.thay), "sua") : null, d2 = cu ? await kho.doc(cu) : null;
  if (d2?.goi && !d2.gui_at) await kho.sua(d2.id, { goi: null, deleted_at: new Date(luc).toISOString(), ...(d2.khong_phai_at ? {} : { email_ma: null }) });
  return ok({ sua: await khoa.the(id, "sua") });
}

const tinh = (d: Dong) => (d.khong_phai_at ? "khong-phai" : d.gui_at ? "da-gui" : !d.goi ? "da-xoa" : d.deleted_at ? "cho-xoa" : d.xac_nhan_at ? "dang-cho" : "chua");
/** Xem, xác nhận, xoá, lấy lại, hoặc báo "không phải tôi viết" bằng link trong email. Không bao giờ trả lời thư ra ngoài. */
export async function theoLink(viec: "xem" | "xac-nhan" | "xoa" | "lay-lai" | "khong-phai", x: Record<string, unknown>, { kho, khoa, luc = Date.now() }: Mt): Promise<Kq> {
  // Link trong lá thư đã gửi mang theo mã một chiều của email (có ký): kho xoá sạch rồi mà người nhận vẫn báo "không phải tôi viết" được
  const [ma, ky, em] = String(x.t ?? "").split("."), id = await khoa.docThe(`${ma}.${ky}`, em ? `cuoi|${em}` : "link"), d = id ? await kho.doc(id) : null;
  if (!d) return loi(404, "link");
  const ma_em = em || d.email_ma, cuoi = !!d.gui_at && !!ma_em;
  const nay = new Date(luc).toISOString();
  let nhan: boolean | undefined;
  if (tinh(d) === "chua") {
    const g = await khoa.mo(d.id, d.goi!);
    nhan = !!g.nhan;
    if (viec === "xac-nhan") {
      await kho.sua(d.id, { xac_nhan_at: nay }); d.xac_nhan_at = nay;
      if (typeof x.nhan === "boolean" ? x.nhan : nhan) {
        // Lá thư đã giữ xong; danh sách Khách trục trặc thì thử lại, không làm hỏng lá thư
        for (let i = 0; i < 3; i++) { try { await kho.khach(g.email); break; } catch (e) { if (i === 2) console.error("thu-minh khach", String(e).replace(/\S+@\S+/g, "(email)").slice(0, 200)); } }
      }
    }
  }
  // Không phải tôi viết: xoá thư này và ngừng mọi thư tới địa chỉ này. Bấm nhầm thì "lấy lại" mở cả hai.
  if (!d.gui_at && viec === "khong-phai" && d.email_ma) { const x = { khong_phai_at: nay, deleted_at: d.deleted_at ?? nay }; await kho.sua(d.id, x); Object.assign(d, x); }
  if (cuoi && viec === "khong-phai" && !d.khong_phai_at) { const x = { khong_phai_at: nay, email_ma: ma_em, goi: null }; await kho.sua(d.id, x); Object.assign(d, x); }
  if (cuoi && viec === "lay-lai" && d.khong_phai_at) { const x = { khong_phai_at: null, ...(d.goi ? {} : { email_ma: null }) }; await kho.sua(d.id, x); Object.assign(d, x); }
  // Thư đã gửi: khách đã có bản trong hộp thư, bấm xoá là xoá ngay
  if (d.gui_at && viec === "xoa" && d.goi) { const x = { goi: null, ...(d.khong_phai_at ? {} : { email_ma: null }) }; await kho.sua(d.id, x); Object.assign(d, x); }
  if (!d.gui_at && viec === "xoa" && d.goi && !d.deleted_at) { await kho.sua(d.id, { deleted_at: nay }); d.deleted_at = nay; }
  if (!d.gui_at && viec === "lay-lai" && d.goi && d.deleted_at) { const x = { deleted_at: null, khong_phai_at: null }; await kho.sua(d.id, x); Object.assign(d, x); }
  const t = tinh(d);
  const han = (luc: string) => homNay(Date.parse(luc) + XOA_GIU_NGAY * 86400_000);
  return ok({ tinh: t, ngay: d.ngay, ...(d.goi && (t === "cho-xoa" || t === "khong-phai") ? { mat: han(d.deleted_at!) } : {}), ...(d.goi && t === "da-gui" ? { con: han(d.tra_at && d.tra_at > d.gui_at! ? d.tra_at : d.gui_at!) } : {}), ...(d.gui_at && (em || d.email_ma) ? { cuoi: true } : {}), ...(t === "chua" ? { nhan } : {}) });
}

const TEN: Record<string, string> = { chua: "chưa xác nhận", "dang-cho": "đang chờ tới ngày", "da-gui": "đã gửi, bản lưu sắp tự xoá", "cho-xoa": "đang chờ xoá" };
/** Mất email xác nhận: gửi lại link vào đúng hộp thư đó. Trả lời giống nhau dù có thư hay không, để không ai dò được email của người khác. */
export async function guiLai(x: Record<string, unknown>, { kho, khoa, gui, luc = Date.now() }: Mt): Promise<Kq> {
  const email = gonEmail(String(x.email ?? ""));
  if (!laEmail(email)) return loi(400, "email");
  const ds = (await kho.cua(await khoa.ma("email", email))).filter((d) => d.goi && !d.khong_phai_at);
  const moc = new Date(luc - HAN.guiLaiPhut * 60_000).toISOString();
  if (ds.length && ds.every((d) => d.gui_link_at < moc)) {
    await Promise.all(ds.map((d) => kho.sua(d.id, { gui_link_at: new Date(luc).toISOString() })));
    try { await gui(email, thuLink(await Promise.all(ds.map(async (d) => ({ ngay: d.ngay, link: `${QUAN_LY}#${await khoa.the(d.id)}`, tinh: TEN[tinh(d)] }))))); }
    catch (e) { console.error("thu-minh gui-lai", String(e).slice(0, 200)); }
  }
  return ok();
}

/** Gửi thư tới hạn. Ai gọi cũng được: chỉ gửi thư đã tới ngày, mỗi thư một lần. */
export async function toiHan({ kho, khoa, gui, moChan, luc = Date.now() }: Mt, hetGio = Infinity): Promise<Kq> {
  let xong = 0, hong = 0;
  for (const d of await kho.toiHan(50)) {
    if (Date.now() > hetGio) { await kho.sua(d.id, { dang_gui_at: null }); continue; }
    try {
      if (d.khoa !== khoa.dau) throw new Error("khoa THU_MINH_KHOA khac luc viet thu");
      const g = await khoa.mo(d.id, d.goi!);
      if (d.tra_so && moChan) await moChan(g.email); // anh Tuấn bấm Gửi lại
      const ses_id = (await gui(g.email, thuToi(g, `${QUAN_LY}#${await khoa.the(d.id, `cuoi|${d.email_ma}`)}.${d.email_ma}`))) || null;
      xong++;
      // Thư đã đi rồi: ghi cho bằng được, nếu không lượt sau gửi trùng. Bản lưu còn 30 ngày, thu_minh_don xoá
      for (let i = 0; i < 3; i++) { try { await kho.sua(d.id, { gui_at: new Date(luc).toISOString(), ip_ma: null, dang_gui_at: null, loi: null, ses_id }); break; } catch (e) { if (i === 2) console.error("thu-minh ghi", d.id, String(e).slice(0, 100)); } }
    } catch (e) {
      hong++;
      await kho.sua(d.id, { dang_gui_at: null, lan_loi: d.lan_loi + 1, loi: String(e).replace(/\S+@\S+/g, "(email)").slice(0, 200) });
    }
  }
  return ok({ xong, hong });
}

/** Có thư bị trả về thì báo anh Tuấn một email. Ai gọi cũng được: chỉ gửi khi có thư chưa báo, mỗi giờ nhiều nhất một email (thu_minh_bao_lay). */
export async function baoTra({ kho, gui }: Mt): Promise<Kq> {
  const { so, email } = await kho.baoTra();
  if (so) for (const e of email) { try { await gui(e, thuBaoTra(so)); } catch (x) { console.error("thu-minh bao-tra", String(x).replace(/\S+@\S+/g, "(email)").slice(0, 200)); } }
  return ok();
}
