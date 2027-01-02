// Hàm Supabase "que": gửi quẻ của Bánh xe cuộc đời về email, khách bấm trong email thì mới giữ. verify_jwt = false, hàm tự kiểm.
//   POST /gui {email, ten, sinh, que}   gửi quẻ kèm link có ký; không lưu tên, email hay ngày sinh
//   POST /giu {t}                       khách bấm trong email: vào danh sách Khách của app Tự động, nhãn banh-xe-cuoc-doi, ba trường riêng sinh-nhat, que, loi-chuc
// Thư sinh nhật do chiến dịch "Chúc mừng sinh nhật theo quẻ" của app Tự động gửi lúc 8 giờ sáng. Lời quẻ và lời chúc lấy từ luuvantuan.com/que.json (anh sửa ở Quản trị → Sửa chữ).
// Không cần Secret mới: dùng bộ AWS_SES_*, SES_FROM đã có.
import { AwsClient } from "npm:aws4fetch@1.0.20";
import { db } from "../_shared/common.ts";
import { hoSo, kiem, moKhoa, NHAN, SITE, thuCu, thuQue, type Que } from "./xu-ly.ts";

const env = (k: string) => Deno.env.get(k) ?? "";
// Ô Bánh xe chạy trong khung riêng (origin "null") nên mở cho mọi nơi; hàm không dùng cookie hay đăng nhập
const ra = (ma: number, body: Record<string, unknown>) => new Response(JSON.stringify(body), { status: ma, headers: { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Allow-Methods": "POST, OPTIONS", "Content-Type": "application/json", "Cache-Control": "no-store" } });
const can = <T>(r: { data: T; error: { message: string; code?: string } | null }) => { if (r.error) throw new Error("db: " + r.error.message); return r.data; };
const HAN = { email: 3, ip: 10, ca: 150 }, LOAI = "que-thu";

async function guiThu(to: string, t: { subject: string; text: string; html: string }) {
  const vung = env("AWS_SES_REGION") || "ap-southeast-1", tu = (env("SES_FROM").match(/<([^>]+)>/)?.[1] ?? env("SES_FROM")).trim();
  const ten = btoa(String.fromCharCode(...new TextEncoder().encode("Lưu Văn Tuấn"))), chu = (Data: string) => ({ Data, Charset: "UTF-8" });
  const r = await new AwsClient({ accessKeyId: env("AWS_SES_KEY_ID"), secretAccessKey: env("AWS_SES_SECRET"), region: vung, service: "ses" }).fetch(`https://email.${vung}.amazonaws.com/v2/email/outbound-emails`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ FromEmailAddress: `=?UTF-8?B?${ten}?= <${tu}>`, Destination: { ToAddresses: [to] }, Content: { Simple: { Subject: chu(t.subject), Body: { Text: chu(t.text), Html: chu(t.html) } } }, ...(env("SES_CONFIG_SET") ? { ConfigurationSetName: env("SES_CONFIG_SET") } : {}) }),
  });
  if (!r.ok) throw new Error(`ses ${r.status}`);
  await r.body?.cancel();
}
async function docQue(so: number): Promise<Que> {
  const q = ((await (await fetch(`${SITE}/que.json`)).json()) as Que[]).find((x) => x.so === so);
  if (!q?.chuc) throw new Error("que.json");
  return q;
}
async function shop(): Promise<number> { return (can(await db().from("td_workspaces").select("id").eq("plan", "chu-nen-tang").order("id").limit(1).single()) as { id: number }).id; }

async function gui(x: Record<string, unknown>, ip: string) {
  if (x.website) return ra(200, { ok: true }); // ô bẫy máy tự gửi
  const d = kiem(x);
  if (typeof d === "string") return ra(400, { error: d });
  const khoa = await moKhoa(env("SUPABASE_SERVICE_ROLE_KEY")), ws = await shop(), moc = new Date(Date.now() - 86400_000).toISOString();
  const email = await khoa.ma("email", d.email), may = await khoa.ma("ip", ip);
  // Sổ chống gửi dồn chỉ có mã một chiều, quá 1 ngày thì xoá trắng
  can(await db().from("td_events").update({ data: {} }).eq("workspace_id", ws).eq("kind", LOAI).lt("created_at", moc).neq("data", "{}"));
  const dem = async (loc: Record<string, string>) => { const r = await db().from("td_events").select("id", { count: "exact", head: true }).eq("workspace_id", ws).eq("kind", LOAI).gte("created_at", moc).contains("data", loc); can(r); return r.count ?? 0; };
  const [a, b, c] = await Promise.all([dem({ email }), dem({ may }), dem({})]);
  if (a >= HAN.email || b >= HAN.ip || c >= HAN.ca) return ra(429, { error: "nhieu" });
  const q = await docQue(d.que);
  can(await db().from("td_events").insert({ workspace_id: ws, contact_id: null, kind: LOAI, data: { email, may } }));
  await guiThu(d.email, thuQue(q, await khoa.the(d)));
  return ra(200, { ok: true });
}

async function giu(x: Record<string, unknown>) {
  const d = await (await moKhoa(env("SUPABASE_SERVICE_ROLE_KEY"))).docThe(String(x.t ?? ""));
  if (!d) return ra(404, { error: "link" });
  const q = await docQue(d.que), ws = await shop(), nay = new Date().toISOString(), rieng = hoSo(d, q);
  const tim = async () => can(await db().from("td_contacts").select("id, name, status, tags, meta").eq("workspace_id", ws).ilike("email", d.email.replace(/[\\%_]/g, (c) => "\\" + c)).maybeSingle());
  let c = await tim();
  if (!c) {
    const r = await db().from("td_contacts").insert({ workspace_id: ws, email: d.email, name: d.ten || null, status: "dang-nhan", tags: [NHAN], source: NHAN, consent_at: nay, confirmed_at: nay, meta: { rieng, que_luc: d.luc } });
    if (!r.error) return ra(200, { ok: true });
    if (r.error.code !== "23505") throw new Error("db: " + r.error.message);
    c = await tim(); // vừa có người khác ghi cùng email
  }
  if (thuCu(d.luc, c!.meta)) return ra(409, { error: "cu" });
  // Bấm trong email là đồng ý nhận thư, kể cả người từng huỷ, giống luật của app Tự động
  can(await db().from("td_contacts").update({
    deleted_at: null, tags: Array.from(new Set([...(c!.tags ?? []), NHAN])), meta: { ...(c!.meta ?? {}), que_luc: d.luc, rieng: { ...(c!.meta?.rieng ?? {}), ...rieng } },
    ...(d.ten && !c!.name ? { name: d.ten } : {}), ...(c!.status !== "dang-nhan" ? { status: "dang-nhan", consent_at: nay, confirmed_at: nay, unsub_at: null } : {}),
  }).eq("id", c!.id));
  return ra(200, { ok: true });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return ra(200, {});
  if (req.method !== "POST") return ra(405, { error: "khong" });
  const viec = new URL(req.url).pathname.split("/").pop();
  try {
    const chu = await req.text();
    if (chu.length > 4000) return ra(413, { error: "dai" });
    let x: Record<string, unknown>;
    try { x = JSON.parse(chu) ?? {}; } catch { return ra(400, { error: "khong" }); }
    if (viec === "gui") return await gui(x, (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim());
    if (viec === "giu") return await giu(x);
    return ra(404, { error: "khong" });
  } catch (e) {
    console.error("que", viec, String(e).replace(/\S+@\S+/g, "(email)").slice(0, 200)); // không ghi email hay ngày sinh vào nhật ký
    return ra(500, { error: "may-chu" });
  }
});
