// Hàm Supabase "thu-minh": Thư gửi chính mình (luuvantuan.com/thu-gui-chinh-minh/). verify_jwt = false, hàm tự kiểm.
//   POST /viet {ten,email,thu,ngay,nhan}   mã hoá, cất, gửi thư xác nhận; chưa xác nhận thì chưa gửi vào ngày hẹn
//   POST /xem | /xac-nhan {nhan} | /xoa | /lay-lai | /khong-phai {t}  theo link trong email (trang /thu-cua-toi/); không bao giờ trả nội dung thư
//   POST /gui-lai {email}             gửi lại link vào đúng hộp thư đó
//   POST /bao-tra                     SQL gọi khi Amazon báo thư bị trả về (hàm tu-dong/ses → thu_minh_tra): báo anh Tuấn một email, chỉ có con số
//   POST /toi-han                     pg_cron gọi khi có thư tới ngày (supabase/2027-01-01-thu-minh.sql)
// Secrets: THU_MINH_KHOA (khoá mã hoá, từ 32 ký tự; mất khoá là mất hết thư, đổi khoá là thư cũ không mở được), và bộ AWS_SES_* đã có của app Tự động.
// Chỉ gửi qua Amazon SES, không dùng Gmail dự phòng: gửi qua Gmail thì bản thư của khách nằm lại trong mục Đã gửi của anh Tuấn.
import { AwsClient } from "npm:aws4fetch@1.0.20";
import { cors, db, json } from "../_shared/common.ts";
import { moKhoa, type Khoa, type Thu } from "./loi.ts";
import { baoTra, guiLai, theoLink, toiHan, viet, type Dong, type Kho, type Kq } from "./xu-ly.ts";

const env = (k: string) => Deno.env.get(k) ?? "";
let aws: AwsClient | null = null;
const vung = env("AWS_SES_REGION") || "ap-southeast-1";
const ses = () => (aws ??= new AwsClient({ accessKeyId: env("AWS_SES_KEY_ID"), secretAccessKey: env("AWS_SES_SECRET"), region: vung, service: "ses" }));
async function gui(to: string, t: Thu) {
  const tu = (env("SES_FROM").match(/<([^>]+)>/)?.[1] ?? env("SES_FROM")).trim();
  const ten = btoa(String.fromCharCode(...new TextEncoder().encode("Thư gửi chính mình")));
  const r = await ses().fetch(`https://email.${vung}.amazonaws.com/v2/email/outbound-emails`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      FromEmailAddress: `=?UTF-8?B?${ten}?= <${tu}>`, Destination: { ToAddresses: [to] },
      Content: { Simple: { Subject: { Data: t.subject, Charset: "UTF-8" }, Body: { Text: { Data: t.text, Charset: "UTF-8" }, Html: { Data: t.html, Charset: "UTF-8" } } } },
      ...(env("SES_CONFIG_SET") ? { ConfigurationSetName: env("SES_CONFIG_SET") } : {}),
    }),
  });
  if (!r.ok) throw new Error(`ses ${r.status}: ${(await r.text()).slice(0, 150)}`);
  return ((await r.json().catch(() => ({}))) as { MessageId?: string }).MessageId;
}
// Địa chỉ từng trả thư về thì Amazon tự chặn: nhận thư rồi bỏ, không gửi. Gỡ ra trước khi gửi lại; không có tên trong danh sách thì thôi.
async function moChan(email: string) {
  const r = await ses().fetch(`https://email.${vung}.amazonaws.com/v2/email/suppression/addresses/${encodeURIComponent(email)}`, { method: "DELETE" });
  if (!r.ok && r.status !== 404) console.error("thu-minh mo-chan", r.status, (await r.text()).replace(/\S+@\S+/g, "(email)").slice(0, 200));
  else await r.body?.cancel();
}

const bang = () => db().from("thu_minh");
const can = <T>(r: { data: T; error: { message: string } | null }) => { if (r.error) throw new Error("db: " + r.error.message); return r.data; };
const kho: Kho = {
  async dem({ email_ma, ip_ma, ngay, tu, cho, chan }) {
    let q = bang().select("id", { count: "exact", head: true });
    if (email_ma) q = q.eq("email_ma", email_ma);
    if (ip_ma) q = q.eq("ip_ma", ip_ma);
    if (ngay) q = q.eq("ngay", ngay);
    if (tu) q = q.gte("created_at", tu);
    if (cho) q = q.is("gui_at", null).is("deleted_at", null);
    if (chan) q = q.not("khong_phai_at", "is", null);
    const r = await q; can(r); return r.count ?? 0;
  },
  async them(d) { can(await bang().insert(d)); },
  async doc(id) { return can(await bang().select("*").eq("id", id).maybeSingle()) as Dong | null; },
  async cua(email_ma) { return can(await bang().select("*").eq("email_ma", email_ma).not("goi", "is", null).order("ngay", { ascending: false }).limit(50)) as Dong[]; },
  async sua(id, x) { can(await bang().update(x).eq("id", id)); },
  async toiHan(so) { return (can(await db().rpc("thu_minh_lay", { p_so: so })) ?? []) as Dong[]; },
  async day() { return !!can(await db().rpc("thu_minh_day")); },
  async khach(email) { can(await db().rpc("thu_minh_khach", { p_email: email })); },
  async baoTra() {
    const so = Number(can(await db().rpc("thu_minh_bao_lay")) ?? 0), email: string[] = [];
    if (so) for (const a of (can(await db().from("profiles").select("id").eq("is_admin", true)) ?? []) as { id: string }[]) { const { data } = await db().auth.admin.getUserById(a.id); if (data.user?.email) email.push(data.user.email); }
    return { so, email };
  },
};

let khoa: Khoa | null = null;
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(req) });
  const ra = (k: Kq) => json(req, k.body, k.ma);
  if (req.method !== "POST") return ra({ ma: 405, body: { error: "khong" } });
  const viec = new URL(req.url).pathname.split("/").pop();
  try {
    if (!env("THU_MINH_KHOA") || !env("AWS_SES_KEY_ID") || !env("SES_FROM")) return ra({ ma: 503, body: { error: "chua-mo" } });
    khoa ??= await moKhoa(env("THU_MINH_KHOA"));
    const chu = await req.text();
    if (chu.length > 60_000) return ra({ ma: 413, body: { error: "dai" } });
    let x: Record<string, unknown> = {};
    try { x = JSON.parse(chu || "{}") ?? {}; } catch { return ra({ ma: 400, body: { error: "khong" } }); }
    const mt = { kho, khoa, gui, moChan, ip: (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() };
    if (viec === "viet") return ra(await viet(x, mt));
    if (viec === "xem" || viec === "xac-nhan" || viec === "xoa" || viec === "lay-lai" || viec === "khong-phai") return ra(await theoLink(viec, x, mt));
    if (viec === "gui-lai") return ra(await guiLai(x, mt));
    if (viec === "bao-tra") return ra(await baoTra(mt));
    if (viec === "toi-han") return ra(await toiHan(mt, Date.now() + 100_000));
    return ra({ ma: 404, body: { error: "khong" } });
  } catch (e) {
    console.error("thu-minh", viec, String(e).slice(0, 200)); // không bao giờ ghi lời thư hay email vào nhật ký
    return ra({ ma: 500, body: { error: "may-chu" } });
  }
});
