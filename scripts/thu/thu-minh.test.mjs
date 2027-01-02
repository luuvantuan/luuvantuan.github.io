// Thử phần máy chủ của "Thư gửi chính mình" bằng kho giả: node --test scripts/thu/thu-minh.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { moKhoa, kiem, khoangNgay, homNay, thuToi } from "../../supabase/functions/thu-minh/loi.ts";
import { viet, theoLink, guiLai, toiHan, HAN } from "../../supabase/functions/thu-minh/xu-ly.ts";

const LUC = Date.parse("2027-01-01T05:00:00Z"), THU = "Chào mình của năm sau, nhớ gọi cho mẹ nhé. <b>x</b>\n\nDòng hai.";
const don = (o = {}) => ({ ten: "Lan", email: "Lan@Example.com ", thu: THU, ngay: "2028-01-01", ...o });
async function dung() {
  const d = new Map(), thu = [];
  const kho = {
    d,
    async dem(l) { return [...d.values()].filter((r) => (!l.email_ma || r.email_ma === l.email_ma) && (!l.ip_ma || r.ip_ma === l.ip_ma) && (!l.ngay || r.ngay === l.ngay) && (!l.tu || r.created_at >= l.tu) && (!l.cho || (!r.gui_at && !r.deleted_at)) && (!l.chan || r.khong_phai_at)).length; },
    async them(r) { d.set(r.id, { created_at: new Date(mt.luc).toISOString(), gui_link_at: new Date(mt.luc).toISOString(), lan_loi: 0, khong_phai_at: null, gui_at: null, deleted_at: null, dang_gui_at: null, ...r }); },
    async doc(id) { return d.has(id) ? { ...d.get(id) } : null; },
    async day() { return !!mt.day; },
    async cua(e) { return [...d.values()].filter((r) => r.email_ma === e && r.goi).map((r) => ({ ...r })); },
    async sua(id, x) { Object.assign(d.get(id), x); },
    async toiHan(n) { const ds = [...d.values()].filter((r) => r.ngay <= homNay(mt.luc) && !r.gui_at && ![...d.values()].some((q) => q.email_ma === r.email_ma && q.khong_phai_at) && !r.deleted_at && r.goi && !r.dang_gui_at).slice(0, n); ds.forEach((r) => (r.dang_gui_at = "x")); return ds.map((r) => ({ ...r })); },
  };
  const mt = { kho, khoa: await moKhoa("a".repeat(40)), gui: async (to, t) => { thu.push({ to, ...t }); }, luc: LUC, ip: "1.2.3.4", thu };
  return mt;
}
const the = (t) => /#(\S+)/.exec(t.text)[1];

test("viết là giữ luôn, tới ngày thì gửi đúng một lần", async () => {
  const m = await dung();
  assert.equal((await viet(don(), m)).ma, 200);
  const r = [...m.kho.d.values()][0], cat = JSON.stringify(r);
  for (const c of ["Lan", "example", "gọi cho mẹ"]) assert.ok(!cat.includes(c), "kho không có chữ đọc được: " + c);
  assert.equal(m.thu[0].to, "lan@example.com");
  for (const c of ["Lan", "gọi cho mẹ"]) assert.ok(!(m.thu[0].html + m.thu[0].text + m.thu[0].subject).includes(c), "thư báo không mang chữ của khách");
  const t = the(m.thu[0]);
  const xem = await theoLink("xem", { t }, m); assert.deepEqual(xem.body, { ok: true, tinh: "dang-cho", ngay: "2028-01-01" });
  m.luc = Date.parse("2027-12-31T16:59:00Z"); await toiHan(m); assert.equal(m.thu.length, 1, "23:59 hôm trước giờ VN chưa gửi");
  m.luc = Date.parse("2027-12-31T17:01:00Z"); await toiHan(m); await toiHan(m); assert.equal(m.thu.length, 2);
  assert.ok(m.thu[1].text.includes("gọi cho mẹ") && m.thu[1].html.includes("&lt;b&gt;x") && m.thu[1].subject.includes("01/01/2027"));
  assert.equal((await theoLink("xem", { t }, m)).body.tinh, "da-gui");
  assert.deepEqual([r.goi, r.email_ma, r.ip_ma], [null, null, null], "gửi xong là xoá sạch"); assert.ok(r.gui_at && r.ngay, "còn dòng ngày tháng để đếm");
  assert.equal((await theoLink("lay-lai", { t }, m)).body.tinh, "da-gui"); await toiHan(m); assert.equal(m.thu.length, 2);
  m.luc += 86400_000; await guiLai({ email: "lan@example.com" }, m); assert.equal(m.thu.length, 2, "đã gửi thì không còn link nào để gửi lại");
});
test("xoá: không gửi nữa, lấy lại được, link giả không dùng được, hết hạn giữ thì mất hẳn", async () => {
  const m = await dung(); await viet(don(), m); const t = the(m.thu[0]);
  assert.equal((await theoLink("xoa", { t: t.slice(0, -2) + "AA" }, m)).ma, 404);
  assert.equal((await theoLink("xoa", { t: "vo-nghia" }, m)).ma, 404);
  assert.deepEqual((await theoLink("xoa", { t }, m)).body, { ok: true, tinh: "cho-xoa", ngay: "2028-01-01", mat: "2027-01-31" });
  const r = [...m.kho.d.values()][0]; assert.ok(r.goi && r.deleted_at);
  m.luc = Date.parse("2028-02-01T00:00:00Z"); await toiHan(m); assert.equal(m.thu.length, 1, "thư đã xoá không gửi");
  assert.equal((await theoLink("lay-lai", { t }, m)).body.tinh, "dang-cho"); await toiHan(m); assert.equal(m.thu.length, 2, "lấy lại thì gửi");
  assert.equal((await theoLink("xem", { t: the(m.thu[1]) }, m)).body.tinh, "da-gui", "link trong thư tới hạn mở đúng lá thư");
  Object.assign(r, { goi: null, email_ma: null, gui_at: null, deleted_at: "x" }); // thu_minh_don làm việc này với thư khách xoá quá 30 ngày
  assert.equal((await theoLink("lay-lai", { t }, m)).body.tinh, "da-xoa"); assert.equal((await theoLink("xoa", { t }, m)).body.tinh, "da-xoa");
});
test("chặn: email sai, thư ngắn, thư dài, ngày ngoài khoảng, ngày không có", () => {
  const n = "2027-01-01", k = (o) => kiem(don(o), n);
  assert.deepEqual(khoangNgay(n), { tu: "2027-01-31", den: "2032-01-01" });
  assert.equal(k({ email: "a@b" }), "email"); assert.equal(k({ email: "a@b.com,c@d.com" }), "email"); assert.equal(k({ email: "a@b.com\nBcc: x@y.com" }), "email");
  assert.equal(k({ thu: "ngắn" }), "ngan"); assert.equal(k({ thu: "a".repeat(5001) }), "dai");
  for (const d of ["2027-01-30", "2032-01-02", "2027-02-30", "x", ""]) assert.equal(k({ ngay: d }), "ngay", d);
  assert.equal(typeof k({ ngay: "2027-01-31" }), "object"); assert.equal(typeof kiem({}, n), "string"); assert.equal(typeof kiem({ thu: {}, email: [] }, n), "string");
});
test("giới hạn gửi dồn, ô bẫy, hỏng đường gửi", async () => {
  const m = await dung();
  for (let i = 0; i < HAN.emailNgay; i++) assert.equal((await viet(don(), m)).ma, 200);
  assert.equal((await viet(don(), m)).body.error, "nhieu");
  assert.equal((await viet(don({ email: "b@c.com" }), m)).ma, 200); assert.equal((await viet(don({ email: "c@c.com" }), m)).ma, 200);
  assert.equal((await viet(don({ email: "d@c.com" }), m)).body.error, "nhieu", "một máy 5 thư mỗi giờ");
  const so = m.kho.d.size; assert.equal((await viet(don({ website: "x", email: "e@c.com" }), { ...m, ip: "9" })).ma, 200); assert.equal(m.kho.d.size, so);
  const f = await dung(); f.day = true; assert.equal((await viet(don(), f)).body.error, "day"); assert.equal(f.kho.d.size, 0);
  const h = await dung(); h.gui = async () => { throw new Error("ses 400"); };
  assert.equal((await viet(don(), h)).ma, 502); assert.equal([...h.kho.d.values()][0].goi, null, "không gửi được thì không giữ thư");
});
test("sửa email gõ sai: lá mới thay lá cũ; thẻ sửa không dùng để xoá hay chặn được", async () => {
  const m = await dung(), k = await viet(don({ email: "sai@vidu.com" }), m), [cu] = [...m.kho.d.values()];
  assert.equal((await theoLink("khong-phai", { t: k.body.sua }, m)).ma, 404); assert.equal((await theoLink("xoa", { t: k.body.sua }, m)).ma, 404);
  await viet(don({ thay: the(m.thu[0]) }), m); assert.ok(cu.goi, "link trong email không thay được thẻ sửa");
  await viet(don({ thay: k.body.sua }), m); assert.equal(cu.goi, null); m.luc = Date.parse("2028-01-02T00:00:00Z"); await toiHan(m);
  assert.ok(m.thu.slice(3).every((t) => t.to === "lan@example.com")); assert.equal((await theoLink("lay-lai", { t: the(m.thu[0]) }, m)).body.tinh, "da-xoa");
});
test("gửi lại link: trả lời như nhau, không gửi dồn", async () => {
  const m = await dung(); await viet(don(), m);
  const co = await guiLai({ email: "lan@example.com" }, m), khong = await guiLai({ email: "la@la.com" }, m);
  assert.deepEqual(co, khong); assert.equal(m.thu.length, 1, "mới gửi link xong thì chưa gửi lại");
  m.luc += 31 * 60_000; await guiLai({ email: "LAN@example.com" }, m); await guiLai({ email: "lan@example.com" }, m);
  assert.equal(m.thu.length, 2); assert.equal((await theoLink("xem", { t: the(m.thu[1]) }, m)).body.tinh, "dang-cho");
});
test("không phải tôi viết: xoá thư, không nhận thư mới, không gửi thư khác tới địa chỉ đó; bấm nhầm thì mở lại được", async () => {
  const m = await dung(); await viet(don(), m); await viet(don({ ngay: "2028-02-01" }), m); const t = the(m.thu[0]);
  assert.deepEqual((await theoLink("khong-phai", { t }, m)).body, { ok: true, tinh: "khong-phai", ngay: "2028-01-01", mat: "2027-01-31" });
  assert.equal((await viet(don(), m)).body.error, "chan"); m.luc = Date.parse("2028-03-01T00:00:00Z"); await toiHan(m); assert.equal(m.thu.length, 2);
  assert.equal((await theoLink("lay-lai", { t }, m)).body.tinh, "dang-cho"); await toiHan(m); assert.equal(m.thu.length, 4);
  const k = await dung(); await viet(don(), k); const t2 = the(k.thu[0]); await theoLink("khong-phai", { t: t2 }, k); [...k.kho.d.values()][0].goi = null; // quá 30 ngày
  assert.deepEqual((await theoLink("lay-lai", { t: t2 }, k)).body, { ok: true, tinh: "khong-phai", ngay: "2028-01-01" });
});
test("lỗi lúc gửi thì thử lại, đổi khoá thì báo lỗi chứ không mất thư", async () => {
  const m = await dung(); await viet(don(), m); m.luc = Date.parse("2028-01-01T00:00:00Z");
  const gui = m.gui; m.gui = async () => { throw new Error("ses 500 lan@example.com"); }; await toiHan(m);
  const r = [...m.kho.d.values()][0]; assert.equal(r.lan_loi, 1); assert.ok(!r.loi.includes("lan@")); assert.ok(r.goi);
  m.gui = gui; const cu = m.khoa; m.khoa = await moKhoa("b".repeat(40)); await toiHan(m); assert.equal(r.lan_loi, 2); assert.equal(m.thu.length, 1);
  m.khoa = cu; await toiHan(m); assert.equal(m.thu.length, 2);
});
test("chép gói thư sang dòng khác thì không mở được; khoá ngắn bị từ chối", async () => {
  const k = await moKhoa("k".repeat(32)), g = await k.goi("id-1", { ten: "", email: "a@b.com", thu: "x", viet: "2027-01-01" });
  await assert.rejects(k.mo("id-2", g)); assert.equal((await k.mo("id-1", g)).thu, "x"); await assert.rejects(moKhoa("ngan"));
  assert.ok(!thuToi({ ten: "", email: "", thu: "x", viet: "2027-01-01" }, "https://x").text.startsWith("Chào ."));
});
test("lá thư đã gửi và đã xoá khỏi kho: người nhận nhầm vẫn chặn được, bấm nhầm thì mở lại; link cũ và link sửa bậy thì không", async () => {
  const m = await dung(); await viet(don(), m); m.luc = Date.parse("2028-01-01T01:00:00Z"); await toiHan(m);
  const cu = the(m.thu[0]), t = the(m.thu[1]), r = [...m.kho.d.values()][0];
  assert.equal(t.split(".").length, 3); assert.ok(m.thu[1].text.includes("không còn bản nào khác"));
  assert.deepEqual((await theoLink("xem", { t }, m)).body, { ok: true, tinh: "da-gui", ngay: "2028-01-01", cuoi: true });
  assert.equal((await theoLink("khong-phai", { t: cu }, m)).body.tinh, "da-gui"); assert.equal(r.khong_phai_at, null);
  const [a, b, e] = t.split("."); assert.equal((await theoLink("khong-phai", { t: `${a}.${b}.${"A" + e.slice(1)}x` }, m)).ma, 404); assert.equal((await theoLink("khong-phai", { t: `${a}.${b}` }, m)).ma, 404);
  assert.equal((await theoLink("khong-phai", { t }, m)).body.tinh, "khong-phai"); assert.equal((await viet(don({ ngay: "2029-01-01" }), m)).body.error, "chan");
  await theoLink("khong-phai", { t }, m); // bấm hai lần
  assert.equal((await theoLink("lay-lai", { t }, m)).body.tinh, "da-gui"); assert.equal(r.email_ma, null); assert.equal((await viet(don({ ngay: "2029-01-01" }), m)).ma, 200);
});
