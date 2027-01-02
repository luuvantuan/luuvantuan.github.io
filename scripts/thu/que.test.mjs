// node --test scripts/thu/que.test.mjs
import test from "node:test"; import assert from "node:assert/strict";
import { kiem, moKhoa, thuCu, thuQue, hoSo } from "../../supabase/functions/que/xu-ly.ts";
const luc = Date.parse("2027-01-02T03:00:00Z"), tot = { email: " An@Vi-Du.vn ", ten: "An {x}<b>", sinh: "1990-02-28", que: 11 }, q = { so: 11, ten: "Địa Thiên Thái", loi: "Đất trời giao hoà.", chuc: "Chúc bạn." };
test("kiểm dữ liệu", () => {
  assert.deepEqual(kiem(tot, luc), { email: "an@vi-du.vn", ten: "An x b", sinh: "1990-02-28", que: 11 });
  for (const [x, l] of [[{ email: "sai" }, "email"], [{ que: 65 }, "que"], [{ que: "x" }, "que"], [{ sinh: "2001-02-29" }, "ngay"], [{ sinh: "1800-01-01" }, "ngay"], [{ sinh: "2028-01-01" }, "ngay"], [{ sinh: "2011-01-03" }, "tuoi"]]) assert.equal(kiem({ ...tot, ...x }, luc), l);
  assert.equal(kiem({ ...tot, sinh: "2011-01-02" }, luc).sinh, "2011-01-02"); assert.equal(kiem({ ...tot, sinh: "" }, luc).sinh, "");
});
test("link có ký, không sửa được, hết hạn", async () => {
  const k = await moKhoa("a"), d = kiem(tot, luc), t = await k.the(d, luc);
  assert.deepEqual(await k.docThe(t, luc), { ...d, luc }); assert.equal(await k.docThe((t[5] === "A" ? "B" : "A") + t.slice(1), luc), null); assert.equal(await (await moKhoa("b")).docThe(t, luc), null);
  assert.equal(await k.docThe(t, luc + 40 * 86400_000), null); assert.equal(await k.docThe("", luc), null);
});
test("thư cũ không đè quẻ mới", () => { assert.ok(thuCu(luc, { que_luc: luc + 1 })); assert.ok(!thuCu(luc, { que_luc: luc })); assert.ok(!thuCu(luc, {})); assert.ok(!thuCu(luc, null)); });
test("thư nói rõ sẽ giữ gì, không chép chữ khách gõ", async () => {
  const t = thuQue(q, "abc.def"); for (const s of [t.text, t.html]) { assert.ok(s.includes("giu-que/#abc.def") && s.includes("ngày sinh") && s.includes("Đất trời giao hoà")); assert.ok(!s.includes("An x")); }
  assert.deepEqual(hoSo(kiem(tot, luc), q), { "sinh-nhat": "1990-02-28", que: "Địa Thiên Thái", "loi-chuc": "Chúc bạn." }); assert.ok(!("sinh-nhat" in hoSo(kiem({ ...tot, sinh: "" }, luc), q)));
});
