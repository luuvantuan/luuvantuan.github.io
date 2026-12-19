// Cầu nối cho trang quản trị blog luuvantuan.com/admin (thay hoc.luuvantuan.com/api/blog-admin trên Vercel).
// - Chỉ admin (profiles.is_admin) đã đăng nhập mật khẩu + mã Google Authenticator (aal2) mới dùng được.
// - GitHub token nằm trong Secrets của Supabase (tên BLOG_GITHUB_TOKEN), trình duyệt không bao giờ nhận token.
//   Đổi token: Supabase → Edge Functions → Secrets → BLOG_GITHUB_TOKEN (trang quản trị không nhận token nữa).
//   Cách cũ (file Storage riêng tư "blog-admin/github-token.txt") chỉ còn dùng tạm khi chưa có Secret;
//   có Secret rồi thì lần mở /admin kế tiếp tự xoá file cũ.
//   /blog-admin/_status   GET  → { hasToken, source }
//   /blog-admin/<đường dẫn GitHub API>  GET/PUT/DELETE → chuyển tới api.github.com
//   (riêng git/trees, git/commits: POST; git/refs/heads/main: PATCH, để lưu nhiều file trong 1 commit)
import { cors, json, db, checkAdmin } from "../_shared/common.ts";

const OWNER = "luuvantuan";
const REPO = "luuvantuan.github.io";
const R = `/repos/${OWNER}/${REPO}`;
const BUCKET = "blog-admin";
const TOKEN_FILE = "github-token.txt";

async function readToken(): Promise<{ token: string; source: "secret" | "storage" } | null> {
  const env = (Deno.env.get("BLOG_GITHUB_TOKEN") ?? "").trim();
  if (env) return { token: env, source: "secret" };
  const { data } = await db().storage.from(BUCKET).download(TOKEN_FILE);
  const t = data ? (await data.text()).trim() : "";
  return t ? { token: t, source: "storage" } : null;
}

// Đã có Secret thì xoá bản cũ trong Storage (chỉ một file, không đụng gì khác).
async function dropOldFile() {
  await db().storage.from(BUCKET).remove([TOKEN_FILE]).catch(() => {});
}

const github = (path: string, token: string, init: RequestInit = {}) =>
  fetch("https://api.github.com" + path, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "luuvantuan-blog-admin",
      ...(init.body ? { "Content-Type": "application/json" } : {}),
    },
  });

function allowed(path: string) {
  let dec = path;
  try { dec = decodeURIComponent(path); } catch { return false; }
  if (dec.includes("..")) return false;
  return path === "/user" || path === R || path.startsWith(`${R}/`);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(req) });
  try {
    const who = await checkAdmin(req);
    if ("error" in who) return json(req, { message: who.error }, 401);

    const url = new URL(req.url);
    // Đường dẫn tới hàm có dạng /blog-admin/... (có thể kèm /functions/v1 phía trước).
    const path = url.pathname.replace(/^.*?\/blog-admin(?=\/|$)/, "") || "/";

    if (path === "/_status" && req.method === "GET") {
      const t = await readToken();
      if (t?.source === "secret") {
        // Chỉ xoá file cũ khi token trong Secret thật sự ghi được vào repo; Secret sai thì báo và dùng tạm file cũ.
        const res = await github(R, t.token);
        const repo = await res.json().catch(() => null);
        if (res.ok && repo?.permissions?.push) await dropOldFile();
        else {
          const { data } = await db().storage.from(BUCKET).download(TOKEN_FILE);
          const old = data ? (await data.text()).trim() : "";
          return json(req, { hasToken: !!old, source: old ? "storage" : null, secretBad: true });
        }
      }
      return json(req, { hasToken: !!t, source: t?.source ?? null });
    }

    if (path === "/_token") {
      return json(req, { message: "Token GitHub giờ nhập ở Supabase → Edge Functions → Secrets, tên BLOG_GITHUB_TOKEN." }, 410);
    }

    let tok = await readToken();
    if (tok?.source === "secret") {
      // Secret sai mà file cũ còn: dùng file cũ cho tới khi anh sửa Secret.
      const { data } = await db().storage.from(BUCKET).download(TOKEN_FILE);
      const old = data ? (await data.text()).trim() : "";
      if (old && old !== tok.token) {
        const chk = await github(R, tok.token);
        if (!chk.ok) tok = { token: old, source: "storage" };
      }
    }
    if (!tok) return json(req, { message: "Máy chủ chưa có GitHub token.", code: "no_token" }, 428);
    if (!allowed(path)) return json(req, { message: "Không được phép." }, 403);

    const gitWrite =
      (req.method === "POST" && (path === `${R}/git/trees` || path === `${R}/git/commits`)) ||
      (req.method === "PATCH" && path === `${R}/git/refs/heads/main`);
    if (!["GET", "PUT", "DELETE"].includes(req.method) && !gitWrite) return json(req, { message: "Không được phép." }, 405);

    const body = req.method === "GET" ? undefined : await req.text();
    const res = await github(path + url.search, tok.token, { method: req.method, body: body || undefined });
    const text = await res.text();
    return new Response(text || null, {
      status: res.status === 204 ? 204 : res.status,
      headers: { ...cors(req), "Content-Type": "application/json", "Cache-Control": "no-store" },
    });
  } catch (e) {
    return json(req, { message: "Lỗi máy chủ: " + (e instanceof Error ? e.message : String(e)) }, 500);
  }
});
