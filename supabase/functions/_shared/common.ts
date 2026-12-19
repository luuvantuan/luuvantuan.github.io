// Dùng chung cho các hàm Supabase của luuvantuan.com (thay các máy chủ cũ trên Vercel).
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";

export const ORIGINS = ["https://luuvantuan.com", "https://www.luuvantuan.com", "http://localhost:4321"];

export function cors(req: Request): Record<string, string> {
  const origin = req.headers.get("origin") ?? "";
  return {
    "Access-Control-Allow-Origin": ORIGINS.includes(origin) ? origin : ORIGINS[0],
    "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type, apikey, x-client-info",
    "Access-Control-Max-Age": "600",
    Vary: "Origin",
  };
}

export const json = (req: Request, body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors(req), "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

let _db: SupabaseClient | null = null;
/** Khoá service role do Supabase tự cấp cho hàm, chỉ chạy trên máy chủ. */
export function db(): SupabaseClient {
  if (!_db) {
    _db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return _db;
}

function claims(jwt: string): Record<string, unknown> {
  try {
    const p = jwt.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(p + "=".repeat((4 - (p.length % 4)) % 4)), (c) => c.charCodeAt(0))));
  } catch {
    return {};
  }
}

/** Kiểm người gọi là admin (profiles.is_admin) đã đăng nhập đủ 2 lớp (aal2). Trả về lỗi hoặc id admin. */
export async function checkAdmin(req: Request): Promise<{ id: string } | { error: string }> {
  const auth = req.headers.get("authorization") ?? "";
  const jwt = auth.replace(/^Bearer\s+/i, "").trim();
  if (!jwt) return { error: "Chưa đăng nhập." };
  const { data, error } = await db().auth.getUser(jwt);
  if (error || !data.user) return { error: "Phiên đăng nhập đã hết hạn." };
  // getUser đã xác minh token; đọc mức đăng nhập trong phần thân token.
  if (claims(jwt).aal !== "aal2") return { error: "Cần nhập mã Google Authenticator." };
  const { data: p } = await db().from("profiles").select("is_admin").eq("id", data.user.id).maybeSingle();
  if (!p?.is_admin) return { error: "Tài khoản này không có quyền quản trị." };
  return { id: data.user.id };
}

export const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
