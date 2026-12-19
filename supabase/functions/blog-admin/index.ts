// Cầu nối cho trang quản trị blog luuvantuan.com/admin (thay hoc.luuvantuan.com/api/blog-admin trên Vercel).
// - Chỉ admin (profiles.is_admin) đã đăng nhập mật khẩu + mã Google Authenticator (aal2) mới dùng được.
// - GitHub token cất ở Storage riêng tư "blog-admin/github-token.txt", chỉ khoá service role đọc được;
//   trình duyệt không bao giờ nhận token.
//   /blog-admin/_status   GET  → { hasToken }
//   /blog-admin/_token    POST { token } → lưu GitHub token mới (kiểm quyền ghi trước)
//   /blog-admin/<đường dẫn GitHub API>  GET/PUT/DELETE → chuyển tới api.github.com
//   (riêng git/trees, git/commits: POST; git/refs/heads/main: PATCH, để lưu nhiều file trong 1 commit)
import { cors, json, db, checkAdmin } from "../_shared/common.ts";

const OWNER = "luuvantuan";
const REPO = "luuvantuan.github.io";
const R = `/repos/${OWNER}/${REPO}`;
const BUCKET = "blog-admin";
const TOKEN_FILE = "github-token.txt";

async function readToken(): Promise<string | null> {
  const env = Deno.env.get("BLOG_GITHUB_TOKEN");
  if (env) return env;
  const { data } = await db().storage.from(BUCKET).download(TOKEN_FILE);
  const t = data ? (await data.text()).trim() : "";
  return t || null;
}

async function saveToken(token: string) {
  await db().storage.createBucket(BUCKET, { public: false }).catch(() => {});
  const { error } = await db()
    .storage.from(BUCKET)
    .upload(TOKEN_FILE, new Blob([token], { type: "text/plain" }), { upsert: true, contentType: "text/plain" });
  if (error) throw new Error(error.message);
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

    if (path === "/_status" && req.method === "GET") return json(req, { hasToken: !!(await readToken()) });

    if (path === "/_token" && req.method === "POST") {
      const { token } = (await req.json().catch(() => ({}))) as { token?: string };
      const t = (token ?? "").trim();
      if (!/^(github_pat_|ghp_)[A-Za-z0-9_]+$/.test(t)) return json(req, { message: "Token không đúng dạng." }, 400);
      const res = await github(R, t);
      const repo = await res.json().catch(() => null);
      if (!res.ok) return json(req, { message: `Token chưa có quyền vào repo ${REPO}.` }, 400);
      if (repo?.permissions && !repo.permissions.push) return json(req, { message: "Token chỉ có quyền đọc. Cần Contents: Read and write." }, 400);
      if (Deno.env.get("BLOG_GITHUB_TOKEN")) return json(req, { message: "Máy chủ đang dùng BLOG_GITHUB_TOKEN trong Secrets của Supabase; đổi token ở đó." }, 409);
      await saveToken(t);
      return json(req, { ok: true });
    }

    const token = await readToken();
    if (!token) return json(req, { message: "Máy chủ chưa có GitHub token.", code: "no_token" }, 428);
    if (!allowed(path)) return json(req, { message: "Không được phép." }, 403);

    const gitWrite =
      (req.method === "POST" && (path === `${R}/git/trees` || path === `${R}/git/commits`)) ||
      (req.method === "PATCH" && path === `${R}/git/refs/heads/main`);
    if (!["GET", "PUT", "DELETE"].includes(req.method) && !gitWrite) return json(req, { message: "Không được phép." }, 405);

    const body = req.method === "GET" ? undefined : await req.text();
    const res = await github(path + url.search, token, { method: req.method, body: body || undefined });
    const text = await res.text();
    return new Response(text || null, {
      status: res.status === 204 ? 204 : res.status,
      headers: { ...cors(req), "Content-Type": "application/json", "Cache-Control": "no-store" },
    });
  } catch (e) {
    return json(req, { message: "Lỗi máy chủ: " + (e instanceof Error ? e.message : String(e)) }, 500);
  }
});
