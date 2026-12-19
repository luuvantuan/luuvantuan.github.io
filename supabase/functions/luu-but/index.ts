// Lưu bút luuvantuan.com: các việc cần máy chủ (thay hoc.luuvantuan.com/api/luu-but* trên Vercel).
//   POST /luu-but/moi                 trang lưu bút gọi sau khi khách gửi: báo email cho admin (chỉ tên người viết)
//   POST /luu-but/gui-thu             từ /admin (Bearer token admin, đủ 2 lớp):
//        { kind: "reply", id, subject, body }   trả lời riêng một lưu bút
//        { kind: "preview" }                    đếm người nhận thư hàng loạt
//        { kind: "create", subject, body }      tạo một lần gửi hàng loạt → thu_id
//        { kind: "send", thu_id }               gửi tiếp tối đa BATCH thư; gọi lại tới khi remaining = 0
//        { kind: "status" }                     đã cài SMTP chưa
//   POST /luu-but/huy-thu?t=<token>   huỷ nhận thư (nút trên luuvantuan.com/huy-thu/ và List-Unsubscribe một chạm)
// Gửi thư qua SMTP. Cài trong Supabase → Edge Functions → Secrets:
//   SMTP_HOST (vd. smtp.gmail.com), SMTP_PORT (465), SMTP_USER, SMTP_PASS (mật khẩu ứng dụng), MAIL_FROM (tuỳ chọn)
import nodemailer from "npm:nodemailer@6.10.1";
import { cors, json, db, checkAdmin, esc } from "../_shared/common.ts";

const SITE = "https://luuvantuan.com";
const ADMIN_URL = `${SITE}/admin/#/luu-but`;
const FN_URL = `${Deno.env.get("SUPABASE_URL")}/functions/v1/luu-but`;
const FROM_NAME = "Lưu Văn Tuấn";
const BUCKET = "site-edits";
const MARK_FILE = "luu-but-notified.json";
const NOTIFY_GAP_MS = 10 * 60 * 1000;
const BATCH = 15;
const SEND_GAP_MS = 1500;
const MAX_PER_SEND = 400; // Gmail giới hạn khoảng 500 thư/ngày

// ===== Gửi thư =====
const env = (k: string) => Deno.env.get(k) ?? "";
const mailReady = () => !!(env("SMTP_HOST") && env("SMTP_USER") && env("SMTP_PASS"));
let transport: ReturnType<typeof nodemailer.createTransport> | null = null;
function getTransport() {
  if (!transport) {
    const port = Number(env("SMTP_PORT") || 465);
    transport = nodemailer.createTransport({
      host: env("SMTP_HOST"),
      port,
      secure: port === 465,
      auth: { user: env("SMTP_USER"), pass: env("SMTP_PASS") },
    });
  }
  return transport;
}
function fromAs(name: string) {
  const raw = env("MAIL_FROM") || env("SMTP_USER");
  const addr = raw.match(/<([^>]+)>/)?.[1] ?? raw.trim();
  return `"${name.replace(/["\\\r\n]/g, "")}" <${addr}>`;
}
type Mail = { to: string; subject: string; html: string; text: string; headers?: Record<string, string>; from?: string };
async function sendMail(m: Mail) {
  if (!mailReady()) throw new Error("smtp_missing");
  await getTransport().sendMail({ ...m, from: m.from || env("MAIL_FROM") || env("SMTP_USER") });
}

const fillName = (s: string, name: string) => s.replace(/\{ten\}/gi, name);
const bodyHtml = (text: string) => text.split(/\n{2,}/).map((p) => `<p>${esc(p).replace(/\n/g, "<br>")}</p>`).join("");
const isEmail = (s: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s) && s.length <= 200;
const unsubUrl = (t: string) => `${SITE}/huy-thu/?t=${encodeURIComponent(t)}`;
const unsubPostUrl = (t: string) => `${FN_URL}/huy-thu?t=${encodeURIComponent(t)}`;

// ===== Báo lưu bút mới =====
type Mark = { last: string; sentAt?: string };
async function readMark(): Promise<Mark | null | "error"> {
  const { data, error } = await db().storage.from(BUCKET).download(MARK_FILE);
  if (data) {
    try {
      const m = JSON.parse(await data.text()) as Mark;
      return typeof m.last === "string" ? m : null;
    } catch { return null; }
  }
  const e = error as unknown as { message?: string; status?: number; originalError?: { status?: number } } | null;
  const status = `${e?.message} ${e?.status ?? ""} ${e?.originalError?.status ?? ""}`;
  return /not.?found|404|400/i.test(status) ? null : "error";
}

async function notify(): Promise<number> {
  if (!mailReady()) return 0;
  const mark = await readMark();
  if (mark === "error") return 0;
  const since = mark?.last ?? new Date(Date.now() - 3600_000).toISOString();
  if (mark?.sentAt && Date.now() - new Date(mark.sentAt).getTime() < NOTIFY_GAP_MS) return 0;
  const { data: rows, error } = await db()
    .from("luu_but").select("name, created_at").eq("approved", false).gt("created_at", since)
    .order("created_at", { ascending: true }).limit(50);
  if (error || !rows?.length) return 0;

  const { data: admins } = await db().from("profiles").select("id").eq("is_admin", true);
  const emails: string[] = [];
  for (const a of admins ?? []) {
    const { data } = await db().auth.admin.getUserById(a.id);
    if (data.user?.email) emails.push(data.user.email);
  }
  if (!emails.length) return 0;

  const names = rows.map((r) => String(r.name ?? "").replace(/\s+/g, " ").trim().slice(0, 60) || "Một người bạn");
  const shown = names.slice(0, 10);
  const more = names.length - shown.length;
  const tail = more > 0 ? ` và ${more} người khác` : "";
  const subject = `Lưu bút mới chờ duyệt (${names.length})`;
  const text = `Có ${names.length} lưu bút mới ở luuvantuan.com đang chờ anh duyệt.\n\nNgười viết: ${shown.join(", ")}${tail}.\n\nVào Quản trị → Lưu bút để duyệt: ${ADMIN_URL}\n`;
  const html = `<p>Có <b>${names.length}</b> lưu bút mới ở luuvantuan.com đang chờ anh duyệt.</p><p>Người viết: ${shown.map(esc).join(", ")}${tail}.</p><p><a href="${ADMIN_URL}">Vào Quản trị → Lưu bút để duyệt</a></p>`;
  let sent = 0;
  for (const to of emails) {
    try { await sendMail({ to, subject, text, html }); sent++; } catch { /* thử lại lần sau */ }
  }
  if (!sent) return 0;
  const body = JSON.stringify({ last: rows[rows.length - 1].created_at, sentAt: new Date().toISOString() });
  const up = await db().storage.from(BUCKET).upload(MARK_FILE, body, { upsert: true, contentType: "application/json" });
  if (up.error) {
    await db().storage.createBucket(BUCKET, { public: false }).catch(() => {});
    await db().storage.from(BUCKET).upload(MARK_FILE, body, { upsert: true, contentType: "application/json" });
  }
  return sent;
}

// ===== Thư hàng loạt =====
async function recipients() {
  const { data, error } = await db()
    .from("luu_but").select("name, email, nhan_thu, huy_thu_at, approved, token, created_at")
    .not("email", "is", null).order("created_at", { ascending: false }).limit(5000);
  if (error) throw error;
  const stopped = new Set<string>();
  for (const r of data ?? []) if (r.huy_thu_at) stopped.add(String(r.email).toLowerCase());
  const out = new Map<string, { email: string; name: string; token: string }>();
  for (const r of data ?? []) {
    const key = String(r.email).toLowerCase();
    if (!r.nhan_thu || !r.approved || stopped.has(key) || out.has(key) || !isEmail(String(r.email))) continue;
    out.set(key, { email: key, name: String(r.name ?? "").trim().slice(0, 60) || "bạn", token: String(r.token) });
  }
  return [...out.values()];
}

async function unsubscribe(token: string): Promise<boolean> {
  if (!/^[0-9a-f-]{36}$/i.test(token)) return false;
  const { data } = await db().from("luu_but").select("email").eq("token", token).maybeSingle();
  if (!data?.email) return false;
  const { error } = await db()
    .from("luu_but").update({ huy_thu_at: new Date().toISOString(), nhan_thu: false })
    .ilike("email", String(data.email).replace(/[\\%_]/g, (c) => "\\" + c));
  return !error;
}

async function guiThu(req: Request, adminId: string): Promise<Response> {
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  if (b.kind === "status") return json(req, { mail: mailReady() });
  if (!mailReady()) return json(req, { error: "Chưa cài SMTP trong Supabase (Edge Functions → Secrets) nên chưa gửi được thư." }, 503);
  const subject = String(b.subject ?? "").replace(/[\r\n]+/g, " ").trim().slice(0, 200);
  const body = String(b.body ?? "").replace(/\r\n/g, "\n").trim().slice(0, 20000);

  if (b.kind === "reply") {
    if (!subject || !body) return json(req, { error: "Cần tiêu đề và nội dung." }, 400);
    const { data: row } = await db().from("luu_but").select("name, email, message").eq("id", Number(b.id)).maybeSingle();
    if (!row?.email || !isEmail(String(row.email))) return json(req, { error: "Lưu bút này không có email." }, 400);
    const name = String(row.name ?? "").trim().slice(0, 60) || "bạn";
    const text = fillName(body, name);
    const quote = String(row.message ?? "").slice(0, 1000);
    await sendMail({
      to: String(row.email),
      from: fromAs(FROM_NAME),
      subject: fillName(subject, name),
      text: `${text}\n\n---\nLưu bút bạn viết ở luuvantuan.com:\n${quote}\n`,
      html: `${bodyHtml(text)}<hr><p style="color:#666;font-size:13px">Lưu bút bạn viết ở luuvantuan.com:</p><blockquote style="color:#666;font-size:13px;white-space:pre-wrap">${esc(quote)}</blockquote>`,
    });
    return json(req, { ok: true, to: String(row.email) });
  }

  if (b.kind === "preview") return json(req, { total: (await recipients()).length, max: MAX_PER_SEND });

  if (b.kind === "create") {
    if (!subject || !body) return json(req, { error: "Cần tiêu đề và nội dung." }, 400);
    const total = (await recipients()).length;
    if (!total) return json(req, { error: "Chưa có ai tick nhận thư." }, 400);
    const { data, error } = await db().from("luu_but_thu").insert({ subject, body, created_by: adminId }).select("id").single();
    if (error) return json(req, { error: error.message }, 500);
    return json(req, { thu_id: data.id, total });
  }

  if (b.kind === "send") {
    const { data: thu } = await db().from("luu_but_thu").select("id, subject, body").eq("id", Number(b.thu_id)).maybeSingle();
    if (!thu) return json(req, { error: "Không thấy lần gửi này." }, 404);
    const { data: done } = await db().from("luu_but_thu_gui").select("email").eq("thu_id", thu.id).limit(10000);
    const sentSet = new Set((done ?? []).map((d) => d.email));
    if (sentSet.size >= MAX_PER_SEND) return json(req, { sent: 0, remaining: 0, capped: true, done: sentSet.size });
    const todo = (await recipients()).filter((r) => !sentSet.has(r.email)).slice(0, MAX_PER_SEND - sentSet.size);
    let sent = 0, failed = 0;
    const started = Date.now();
    for (const r of todo.slice(0, BATCH)) {
      if (Date.now() - started > 45_000) break;
      // Ghi trước rồi mới gửi: gọi lại không bao giờ gửi trùng (lỗi thì bỏ dòng ghi để lần sau thử lại).
      const markRow = await db().from("luu_but_thu_gui").insert({ thu_id: thu.id, email: r.email });
      if (markRow.error) continue;
      const text = fillName(String(thu.body), r.name);
      try {
        await sendMail({
          to: r.email,
          from: fromAs(FROM_NAME),
          subject: fillName(String(thu.subject), r.name),
          text: `${text}\n\n---\nBạn nhận thư này vì đã chọn "Nhận thư từ Tuấn" khi viết lưu bút ở luuvantuan.com.\nKhông muốn nhận nữa: ${unsubUrl(r.token)}\n`,
          html: `${bodyHtml(text)}<hr><p style="color:#666;font-size:13px">Bạn nhận thư này vì đã chọn "Nhận thư từ Tuấn" khi viết lưu bút ở luuvantuan.com. <a href="${unsubUrl(r.token)}">Không nhận thư nữa</a>.</p>`,
          headers: { "List-Unsubscribe": `<${unsubPostUrl(r.token)}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
        });
        sent++;
      } catch {
        failed++;
        await db().from("luu_but_thu_gui").delete().eq("thu_id", thu.id).eq("email", r.email);
      }
      await new Promise((res) => setTimeout(res, SEND_GAP_MS));
    }
    return json(req, { sent, failed, remaining: Math.max(0, todo.length - sent - failed), done: sentSet.size + sent });
  }

  return json(req, { error: "Yêu cầu không hợp lệ." }, 400);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(req) });
  const url = new URL(req.url);
  const path = url.pathname.replace(/^.*?\/luu-but(?=\/|$)/, "") || "/";
  try {
    if (req.method !== "POST") return json(req, { error: "Không được phép." }, 405);
    if (path === "/moi") return json(req, { ok: true, sent: await notify().catch(() => 0) });
    if (path === "/huy-thu") {
      const ok = await unsubscribe(url.searchParams.get("t") ?? "").catch(() => false);
      return json(req, { ok }, ok ? 200 : 404);
    }
    if (path === "/gui-thu") {
      const who = await checkAdmin(req);
      if ("error" in who) return json(req, { error: who.error }, 401);
      return await guiThu(req, who.id);
    }
    return json(req, { error: "Không thấy." }, 404);
  } catch (e) {
    return json(req, { error: "Lỗi máy chủ: " + (e instanceof Error ? e.message : String(e)) }, 500);
  }
});
